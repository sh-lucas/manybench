package main

import (
	"context"
	"database/sql"
	"flag"
	"fmt"
	"log"
	"math/rand"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"time"

	_ "github.com/go-sql-driver/mysql"
	_ "github.com/jackc/pgx/v5/stdlib"
	_ "modernc.org/sqlite"
)

const (
	numCategories = 50
	numUsers      = 5000
	numProducts   = 10000
	numOrders     = 50000
)

var (
	baseCategories = []string{
		"electronics", "books", "home", "sports", "clothing",
		"toys", "garden", "automotive", "music", "office",
	}
	regions = []string{"us-east", "us-west", "eu-west", "sa-east", "ap-south"}
	tiers   = []string{"free", "pro", "enterprise"}
	adjs    = []string{
		"Quantum", "Wireless", "Ergonomic", "Ceramic", "Portable",
		"Bluetooth", "Titanium", "Mechanical", "Ultra", "Precision",
		"Waterproof", "Modular", "Solar", "Acoustic", "Carbon",
		"Thermal", "Compact", "Magnetic", "Optical", "Digital",
	}
	nouns = []string{
		"Keyboard", "Headphones", "Monitor", "Speaker", "Backpack",
		"Thermos", "Lamp", "Router", "Camera", "Charger",
		"Sensor", "Microphone", "Stand", "Dock", "Adapter",
		"Notebook", "Scanner", "Controller", "Projector", "Watch",
	}
	descFragments = []string{
		"engineered for daily reliability with aerospace aluminum frame",
		"designed for low latency performance and silent operation",
		"features rapid charging battery and durable braided cable",
		"built for studio audio clarity and crisp dynamic range",
		"weather sealed enclosure suitable for outdoor adventure",
		"compact travel friendly profile with magnetic quick mount",
		"precision calibrated sensor array for accurate telemetry",
		"sustainable recycled materials with modular replacement parts",
	}
)

func main() {
	driver := flag.String("driver", envOr("DB_DRIVER", "sqlite"), "sqlite|postgres|mysql")
	dsn := flag.String("url", envOr("DATABASE_URL", "sqlite:///data/manybench.db"), "Database URL")
	schemaDir := flag.String("schemas", "schemas", "Directory containing sqlite.sql, postgres.sql, mysql.sql")
	reset := flag.Bool("reset", true, "Drop existing data before seeding")
	flag.Parse()

	start := time.Now()
	db, err := openDB(*driver, *dsn)
	if err != nil {
		log.Fatalf("open db: %v", err)
	}
	defer db.Close()

	ctx := context.Background()
	if err := db.PingContext(ctx); err != nil {
		log.Fatalf("ping db: %v", err)
	}

	if *reset {
		if err := dropTables(ctx, db, *driver); err != nil {
			log.Fatalf("drop tables: %v", err)
		}
	}

	schemaPath := filepath.Join(*schemaDir, *driver+".sql")
	schemaBytes, err := os.ReadFile(schemaPath)
	if err != nil {
		log.Fatalf("read schema %s: %v", schemaPath, err)
	}
	if err := execSchema(ctx, db, *driver, string(schemaBytes)); err != nil {
		log.Fatalf("exec schema: %v", err)
	}

	rng := rand.New(rand.NewSource(42))
	baseTime := time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC)

	if err := seedCategories(ctx, db, *driver, baseTime); err != nil {
		log.Fatalf("seed categories: %v", err)
	}
	if err := seedUsers(ctx, db, *driver, rng, baseTime); err != nil {
		log.Fatalf("seed users: %v", err)
	}
	if err := seedProducts(ctx, db, *driver, rng, baseTime); err != nil {
		log.Fatalf("seed products: %v", err)
	}
	if err := seedOrders(ctx, db, *driver, rng, baseTime); err != nil {
		log.Fatalf("seed orders: %v", err)
	}
	if err := analyze(ctx, db, *driver); err != nil {
		log.Fatalf("analyze: %v", err)
	}
	if err := checkpoint(ctx, db, *driver); err != nil {
		log.Printf("checkpoint note (%s): %v", *driver, err)
	}

	log.Printf("seeded %s (%d categories, %d users, %d products, %d orders) in %s",
		*driver, numCategories, numUsers, numProducts, numOrders, time.Since(start).Round(time.Millisecond))
}

func envOr(k, fallback string) string {
	if v := os.Getenv(k); v != "" {
		return v
	}
	return fallback
}

func openDB(driver, rawURL string) (*sql.DB, error) {
	switch driver {
	case "sqlite":
		path := strings.TrimPrefix(rawURL, "sqlite://")
		path = strings.TrimPrefix(path, "file:")
		if dir := filepath.Dir(path); dir != "" && dir != "." {
			if err := os.MkdirAll(dir, 0o755); err != nil {
				return nil, err
			}
		}
		db, err := sql.Open("sqlite", path)
		if err != nil {
			return nil, err
		}
		db.SetMaxOpenConns(1)
		for _, p := range []string{
			"PRAGMA journal_mode = WAL;",
			"PRAGMA synchronous = NORMAL;",
			"PRAGMA busy_timeout = 5000;",
			"PRAGMA foreign_keys = ON;",
			"PRAGMA cache_size = -16000;",
			"PRAGMA temp_store = MEMORY;",
			"PRAGMA mmap_size = 1073741824;",
			"PRAGMA wal_autocheckpoint = 0;",
			"PRAGMA journal_size_limit = 67108864;",
		} {
			if _, err := db.Exec(p); err != nil {
				return nil, fmt.Errorf("%s: %w", p, err)
			}
		}
		return db, nil
	case "postgres":
		return sql.Open("pgx", rawURL)
	case "mysql":
		dsn, err := mysqlURLToDSN(rawURL)
		if err != nil {
			return nil, err
		}
		return sql.Open("mysql", dsn)
	default:
		return nil, fmt.Errorf("unsupported driver: %s", driver)
	}
}

func mysqlURLToDSN(raw string) (string, error) {
	if !strings.HasPrefix(raw, "mysql://") {
		if !strings.Contains(raw, "multiStatements=true") {
			sep := "?"
			if strings.Contains(raw, "?") {
				sep = "&"
			}
			raw += sep + "parseTime=true&multiStatements=true"
		}
		return raw, nil
	}
	u, err := url.Parse(raw)
	if err != nil {
		return "", err
	}
	pass, _ := u.User.Password()
	user := u.User.Username()
	host := u.Host
	if !strings.Contains(host, ":") {
		host += ":3306"
	}
	dbName := strings.TrimPrefix(u.Path, "/")
	q := u.Query()
	q.Set("parseTime", "true")
	q.Set("multiStatements", "true")
	return fmt.Sprintf("%s:%s@tcp(%s)/%s?%s", user, pass, host, dbName, q.Encode()), nil
}

func dropTables(ctx context.Context, db *sql.DB, driver string) error {
	stmts := []string{
		"DROP TABLE IF EXISTS orders",
		"DROP TABLE IF EXISTS media_files",
		"DROP TABLE IF EXISTS products_fts",
		"DROP TABLE IF EXISTS products",
		"DROP TABLE IF EXISTS users",
		"DROP TABLE IF EXISTS categories",
	}
	if driver == "mysql" {
		if _, err := db.ExecContext(ctx, "SET FOREIGN_KEY_CHECKS = 0"); err != nil {
			return err
		}
		defer db.ExecContext(ctx, "SET FOREIGN_KEY_CHECKS = 1")
	}
	for _, s := range stmts {
		if driver != "sqlite" && strings.Contains(s, "products_fts") {
			continue
		}
		if _, err := db.ExecContext(ctx, s); err != nil {
			return fmt.Errorf("%s: %w", s, err)
		}
	}
	return nil
}

func execSchema(ctx context.Context, db *sql.DB, driver, schema string) error {
	if driver == "sqlite" || driver == "postgres" || driver == "mysql" {
		if _, err := db.ExecContext(ctx, schema); err != nil {
			return err
		}
		return nil
	}
	return fmt.Errorf("unsupported driver %s", driver)
}

func placeholder(driver string, idx int) string {
	if driver == "postgres" {
		return fmt.Sprintf("$%d", idx)
	}
	return "?"
}

func batchInsert(ctx context.Context, db *sql.DB, driver, table string, cols []string, rows [][]any, batchSize int) error {
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()

	colList := strings.Join(cols, ", ")
	for start := 0; start < len(rows); start += batchSize {
		end := start + batchSize
		if end > len(rows) {
			end = len(rows)
		}
		chunk := rows[start:end]
		var sb strings.Builder
		sb.WriteString("INSERT INTO ")
		sb.WriteString(table)
		sb.WriteString(" (")
		sb.WriteString(colList)
		sb.WriteString(") VALUES ")

		args := make([]any, 0, len(chunk)*len(cols))
		p := 1
		for i, r := range chunk {
			if i > 0 {
				sb.WriteString(",")
			}
			sb.WriteString("(")
			for j, v := range r {
				if j > 0 {
					sb.WriteString(",")
				}
				sb.WriteString(placeholder(driver, p))
				p++
				args = append(args, v)
			}
			sb.WriteString(")")
		}
		if _, err := tx.ExecContext(ctx, sb.String(), args...); err != nil {
			return fmt.Errorf("insert %s batch %d: %w", table, start, err)
		}
	}
	return tx.Commit()
}

func formatTime(driver string, t time.Time) any {
	if driver == "sqlite" {
		return t.UTC().Format(time.RFC3339)
	}
	return t.UTC()
}

func seedCategories(ctx context.Context, db *sql.DB, driver string, base time.Time) error {
	rows := make([][]any, 0, numCategories)
	for i := 1; i <= numCategories; i++ {
		var slug, name string
		if i <= len(baseCategories) {
			slug = baseCategories[i-1]
			name = strings.ToUpper(slug[:1]) + slug[1:]
		} else {
			slug = fmt.Sprintf("category-%02d", i)
			name = fmt.Sprintf("Category %02d", i)
		}
		rows = append(rows, []any{
			slug,
			name,
			fmt.Sprintf("Curated catalog items in %s", name),
			formatTime(driver, base.Add(time.Duration(i)*time.Hour)),
		})
	}
	return batchInsert(ctx, db, driver, "categories", []string{"slug", "name", "description", "created_at"}, rows, 50)
}

func seedUsers(ctx context.Context, db *sql.DB, driver string, rng *rand.Rand, base time.Time) error {
	rows := make([][]any, 0, numUsers)
	for i := 1; i <= numUsers; i++ {
		rows = append(rows, []any{
			fmt.Sprintf("user%05d@example.test", i),
			fmt.Sprintf("User %05d", i),
			regions[i%len(regions)],
			tiers[rng.Intn(len(tiers))],
			formatTime(driver, base.Add(time.Duration(i)*time.Minute)),
		})
	}
	return batchInsert(ctx, db, driver, "users", []string{"email", "name", "region", "tier", "created_at"}, rows, 500)
}

func seedProducts(ctx context.Context, db *sql.DB, driver string, rng *rand.Rand, base time.Time) error {
	rows := make([][]any, 0, numProducts)
	for i := 1; i <= numProducts; i++ {
		catID := ((i - 1) % numCategories) + 1
		a1 := adjs[rng.Intn(len(adjs))]
		a2 := adjs[rng.Intn(len(adjs))]
		n := nouns[rng.Intn(len(nouns))]
		f1 := descFragments[rng.Intn(len(descFragments))]
		f2 := descFragments[rng.Intn(len(descFragments))]
		name := fmt.Sprintf("%s %s %s %d", a1, a2, n, i)
		desc := fmt.Sprintf("%s %s; %s and %s.", a1, n, f1, f2)
		price := 500 + rng.Intn(249500)
		rows = append(rows, []any{
			catID,
			fmt.Sprintf("SKU-%06d", i),
			name,
			desc,
			price,
			1000000,
			"active",
			formatTime(driver, base.Add(time.Duration(i)*time.Minute)),
		})
	}
	return batchInsert(ctx, db, driver, "products",
		[]string{"category_id", "sku", "name", "description", "price_cents", "stock", "status", "created_at"},
		rows, 500)
}

func seedOrders(ctx context.Context, db *sql.DB, driver string, rng *rand.Rand, base time.Time) error {
	rows := make([][]any, 0, numOrders)
	for i := 1; i <= numOrders; i++ {
		userID := 1 + rng.Intn(numUsers)
		prodID := 1 + rng.Intn(numProducts)
		qty := 1 + rng.Intn(5)
		total := qty * (1000 + rng.Intn(50000))
		r := rng.Intn(100)
		status := "confirmed"
		if r >= 70 && r < 85 {
			status = "shipped"
		} else if r >= 85 && r < 95 {
			status = "pending"
		} else if r >= 95 {
			status = "cancelled"
		}
		rows = append(rows, []any{
			userID,
			prodID,
			qty,
			total,
			status,
			fmt.Sprintf("seed-order-%d", i),
			formatTime(driver, base.Add(time.Duration(rng.Intn(365*24*60))*time.Minute)),
		})
	}
	return batchInsert(ctx, db, driver, "orders",
		[]string{"user_id", "product_id", "quantity", "total_cents", "status", "notes", "created_at"},
		rows, 1000)
}

func analyze(ctx context.Context, db *sql.DB, driver string) error {
	switch driver {
	case "sqlite", "postgres":
		_, err := db.ExecContext(ctx, "ANALYZE")
		return err
	case "mysql":
		for _, t := range []string{"categories", "users", "products", "orders", "media_files"} {
			if _, err := db.ExecContext(ctx, "ANALYZE TABLE "+t); err != nil {
				return err
			}
		}
	}
	return nil
}

func checkpoint(ctx context.Context, db *sql.DB, driver string) error {
	switch driver {
	case "sqlite":
		_, err := db.ExecContext(ctx, "PRAGMA wal_checkpoint(TRUNCATE)")
		return err
	case "postgres":
		_, err := db.ExecContext(ctx, "CHECKPOINT")
		return err
	}
	return nil
}

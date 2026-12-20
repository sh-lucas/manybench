package db

import (
	"context"
	"database/sql"
	"embed"
	"fmt"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/go-sql-driver/mysql"
	_ "github.com/jackc/pgx/v5/stdlib"
	_ "modernc.org/sqlite"
)

//go:embed schema_sqlite.sql schema_postgres.sql schema_mysql.sql
var schemaFiles embed.FS

// Options configures the database connection pools.
type Options struct {
	Driver       string
	URL          string
	MaxConns     int
	BatchTx      bool
	BatchMaxSize int
	BatchMaxWait time.Duration
}

// DB owns the connection pool(s) used by the application. SQLite uses a
// single-connection writer pool and a separate read pool; Postgres and MySQL
// use a single shared pool.
type DB struct {
	Driver  string
	Writer  *sql.DB
	Reader  *sql.DB
	Batcher *WriteBatcher
}

const (
	sqliteReaderMaxConns = 8
	defaultMaxConns      = 25
)

// Open opens the configured database, applies SQLite pragmas when applicable,
// and runs the idempotent schema migration.
func Open(ctx context.Context, opts Options) (*DB, error) {
	driver := strings.ToLower(strings.TrimSpace(opts.Driver))
	if driver == "" {
		driver = "sqlite"
	}
	if opts.MaxConns <= 0 {
		opts.MaxConns = defaultMaxConns
	}

	var (
		d   *DB
		err error
	)
	switch driver {
	case "sqlite":
		d, err = openSQLite(ctx, opts.URL, opts.BatchTx, opts.BatchMaxSize, opts.BatchMaxWait)
	case "postgres":
		d, err = openPostgres(ctx, opts.URL, opts.MaxConns)
	case "mysql":
		d, err = openMySQL(ctx, opts.URL, opts.MaxConns)
	default:
		return nil, fmt.Errorf("unsupported DB_DRIVER %q", opts.Driver)
	}
	if err != nil {
		return nil, err
	}

	if err := d.migrate(ctx); err != nil {
		_ = d.Close()
		return nil, fmt.Errorf("schema migration: %w", err)
	}
	return d, nil
}

func openSQLite(ctx context.Context, rawURL string, batchTx bool, batchMaxSize int, batchMaxWait time.Duration) (*DB, error) {
	path, err := sqlitePath(rawURL)
	if err != nil {
		return nil, err
	}
	pathForDir := path
	if base, _, ok := strings.Cut(path, "?"); ok {
		pathForDir = base
	}
	if pathForDir != ":memory:" && !strings.HasPrefix(pathForDir, "file:") {
		if dir := filepath.Dir(pathForDir); dir != "" && dir != "." {
			if err := os.MkdirAll(dir, 0o755); err != nil {
				return nil, fmt.Errorf("create sqlite directory: %w", err)
			}
		}
	}

	writerDSN := sqliteDSN(path, true)
	readerDSN := sqliteDSN(path, false)

	writer, err := sql.Open("sqlite", writerDSN)
	if err != nil {
		return nil, fmt.Errorf("open sqlite writer: %w", err)
	}
	writer.SetMaxOpenConns(1)
	writer.SetMaxIdleConns(1)

	if err := writer.PingContext(ctx); err != nil {
		_ = writer.Close()
		return nil, fmt.Errorf("ping sqlite writer: %w", err)
	}

	// Apply the required tuning pragmas explicitly as well as via the DSN so
	// every fresh SQLite connection receives them.
	for _, pragma := range []string{
		"PRAGMA journal_mode = WAL;",
		"PRAGMA synchronous = NORMAL;",
		"PRAGMA busy_timeout = 5000;",
		"PRAGMA foreign_keys = ON;",
		"PRAGMA cache_size = -32000;",
		"PRAGMA temp_store = MEMORY;",
		"PRAGMA mmap_size = 1073741824;",
	} {
		if _, err := writer.ExecContext(ctx, pragma); err != nil {
			_ = writer.Close()
			return nil, fmt.Errorf("apply %s: %w", pragma, err)
		}
	}

	reader, err := sql.Open("sqlite", readerDSN)
	if err != nil {
		_ = writer.Close()
		return nil, fmt.Errorf("open sqlite reader: %w", err)
	}
	reader.SetMaxOpenConns(sqliteReaderMaxConns)
	reader.SetMaxIdleConns(sqliteReaderMaxConns)
	if err := reader.PingContext(ctx); err != nil {
		_ = reader.Close()
		_ = writer.Close()
		return nil, fmt.Errorf("ping sqlite reader: %w", err)
	}

	d := &DB{Driver: "sqlite", Writer: writer, Reader: reader}
	if batchTx {
		d.Batcher = NewWriteBatcher(writer, batchMaxSize, batchMaxWait)
	}
	return d, nil
}

func sqlitePath(rawURL string) (string, error) {
	raw := strings.TrimSpace(rawURL)
	if raw == "" {
		raw = "sqlite:///data/manybench.db"
	}
	if strings.HasPrefix(raw, "sqlite://") {
		raw = strings.TrimPrefix(raw, "sqlite://")
	}
	if strings.HasPrefix(raw, "sqlite:") {
		raw = strings.TrimPrefix(raw, "sqlite:")
	}
	if strings.HasPrefix(raw, "file:") {
		raw = strings.TrimPrefix(raw, "file:")
	}
	if raw == "" {
		return "", fmt.Errorf("empty sqlite path in DATABASE_URL")
	}
	return raw, nil
}

func sqliteDSN(path string, immediateTx bool) string {
	base, rawQuery, _ := strings.Cut(path, "?")
	q, err := url.ParseQuery(rawQuery)
	if err != nil {
		q = url.Values{}
	}
	for _, p := range []string{
		"journal_mode(WAL)",
		"synchronous(NORMAL)",
		"busy_timeout(5000)",
		"foreign_keys(ON)",
		"cache_size(-32000)",
		"temp_store(MEMORY)",
		"mmap_size(1073741824)",
	} {
		q.Add("_pragma", p)
	}
	if immediateTx {
		q.Set("_txlock", "immediate")
	}
	return base + "?" + q.Encode()
}

func openPostgres(ctx context.Context, rawURL string, maxConns int) (*DB, error) {
	db, err := sql.Open("pgx", rawURL)
	if err != nil {
		return nil, fmt.Errorf("open postgres: %w", err)
	}
	db.SetMaxOpenConns(maxConns)
	db.SetMaxIdleConns(maxConns)
	if err := db.PingContext(ctx); err != nil {
		_ = db.Close()
		return nil, fmt.Errorf("ping postgres: %w", err)
	}
	return &DB{Driver: "postgres", Writer: db, Reader: db}, nil
}

func openMySQL(ctx context.Context, rawURL string, maxConns int) (*DB, error) {
	dsn, err := mysqlURLToDSN(rawURL)
	if err != nil {
		return nil, err
	}
	db, err := sql.Open("mysql", dsn)
	if err != nil {
		return nil, fmt.Errorf("open mysql: %w", err)
	}
	db.SetMaxOpenConns(maxConns)
	db.SetMaxIdleConns(maxConns)
	if err := db.PingContext(ctx); err != nil {
		_ = db.Close()
		return nil, fmt.Errorf("ping mysql: %w", err)
	}
	return &DB{Driver: "mysql", Writer: db, Reader: db}, nil
}

func mysqlURLToDSN(raw string) (string, error) {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return "", fmt.Errorf("empty mysql DATABASE_URL")
	}
	if !strings.HasPrefix(raw, "mysql://") {
		cfg, err := mysql.ParseDSN(raw)
		if err != nil {
			return "", fmt.Errorf("parse mysql DSN: %w", err)
		}
		cfg.ParseTime = true
		cfg.Loc = time.UTC
		return cfg.FormatDSN(), nil
	}

	u, err := url.Parse(raw)
	if err != nil {
		return "", fmt.Errorf("parse mysql URL: %w", err)
	}
	host := u.Host
	if !strings.Contains(host, ":") {
		host += ":3306"
	}
	cfg := mysql.NewConfig()
	if u.User != nil {
		cfg.User = u.User.Username()
		cfg.Passwd, _ = u.User.Password()
	}
	cfg.Net = "tcp"
	cfg.Addr = host
	cfg.DBName = strings.TrimPrefix(u.Path, "/")
	cfg.ParseTime = true
	cfg.Loc = time.UTC
	if q := u.Query(); len(q) > 0 {
		cfg.Params = make(map[string]string, len(q))
		for k, vals := range q {
			if k == "parseTime" || k == "loc" || len(vals) == 0 {
				continue
			}
			cfg.Params[k] = vals[len(vals)-1]
		}
	}
	return cfg.FormatDSN(), nil
}

func (d *DB) migrate(ctx context.Context) error {
	schema, err := schemaFiles.ReadFile("schema_" + d.Driver + ".sql")
	if err != nil {
		return err
	}
	switch d.Driver {
	case "sqlite":
		// SQLite triggers contain semicolons, so execute the embedded schema as
		// one multi-statement script (supported by modernc.org/sqlite).
		_, err = d.Writer.ExecContext(ctx, string(schema))
		return err
	case "postgres", "mysql":
		for _, stmt := range splitStatements(string(schema)) {
			if _, err := d.Writer.ExecContext(ctx, stmt); err != nil {
				return fmt.Errorf("execute %.60q: %w", stmt, err)
			}
		}
		return nil
	default:
		return fmt.Errorf("unsupported driver %q", d.Driver)
	}
}

func splitStatements(schema string) []string {
	parts := strings.Split(schema, ";")
	stmts := make([]string, 0, len(parts))
	for _, p := range parts {
		p = strings.TrimSpace(p)
		if p != "" {
			stmts = append(stmts, p)
		}
	}
	return stmts
}

// Placeholder returns the dialect-specific bind parameter for index (1-based).
func (d *DB) Placeholder(index int) string {
	if d.Driver == "postgres" {
		return fmt.Sprintf("$%d", index)
	}
	return "?"
}

// BeginWrite starts a write transaction. On SQLite the writer DSN sets
// _txlock=immediate, so database/sql issues BEGIN IMMEDIATE.
func (d *DB) BeginWrite(ctx context.Context) (*sql.Tx, error) {
	return d.Writer.BeginTx(ctx, nil)
}

// TimeValue converts t to the value stored in created_at for this driver.
func (d *DB) TimeValue(t time.Time) any {
	if d.Driver == "sqlite" {
		return t.UTC().Format(time.RFC3339)
	}
	return t.UTC()
}

// Close closes all connection pools.
func (d *DB) Close() error {
	if d == nil {
		return nil
	}
	if d.Batcher != nil {
		d.Batcher.Close()
	}
	var firstErr error
	if d.Writer != nil {
		if err := d.Writer.Close(); err != nil && firstErr == nil {
			firstErr = err
		}
	}
	if d.Reader != nil && d.Reader != d.Writer {
		if err := d.Reader.Close(); err != nil && firstErr == nil {
			firstErr = err
		}
	}
	return firstErr
}

package main

import (
	"context"
	"database/sql"
	"embed"
	"fmt"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/go-sql-driver/mysql"
	_ "github.com/jackc/pgx/v5/stdlib"
	_ "modernc.org/sqlite"
)

//go:embed schema/sqlite.sql schema/postgres.sql schema/mysql.sql
var schemaFS embed.FS

const (
	defaultMaxConns             = 50
	defaultSQLiteSyncMode       = "NORMAL"
	defaultSQLiteCacheKB        = 16000
	defaultSQLiteReaderMaxConns = 4
	sqliteWALSizeLimitBytes     = 67108864
)

// App holds the database pools and runtime configuration for the SPA.
type App struct {
	db         *sql.DB // reader pool for sqlite, shared pool for postgres/mysql
	writer     *sql.DB // writer pool for sqlite (nil for postgres/mysql)
	driver     string
	uploadDir  string
	mockIOURL  string
	httpClient *http.Client

	readStmts  stmtCache
	writeStmts stmtCache

	checkpointDB   *sql.DB
	checkpointStop chan struct{}
	checkpointWG   sync.WaitGroup
	checkpointOnce sync.Once
}

// openDatabases opens the reader and writer pools (and checkpointer for sqlite).
// For sqlite, writer has MaxOpenConns=1 and reader has MaxOpenConns=SQLITE_READ_CONNS.
// For postgres/mysql, both point at the same pool with MaxOpenConns=maxConns.
func openDatabases(cfg config) (*App, error) {
	maxConns := cfg.DBMaxConns
	if maxConns <= 0 {
		maxConns = defaultMaxConns
	}
	switch cfg.Driver {
	case "sqlite":
		return openSQLite(cfg)
	case "postgres":
		connURL := postgresURLWithTLS(cfg.DatabaseURL, cfg.DBTLS)
		db, err := sql.Open("pgx", connURL)
		if err != nil {
			return nil, err
		}
		db.SetMaxOpenConns(maxConns)
		db.SetMaxIdleConns(maxConns)
		db.SetConnMaxLifetime(30 * time.Minute)
		return &App{db: db, driver: cfg.Driver}, nil
	case "mysql":
		dsn, err := mysqlURLToDSN(cfg.DatabaseURL, cfg.DBTLS)
		if err != nil {
			return nil, err
		}
		db, err := sql.Open("mysql", dsn)
		if err != nil {
			return nil, err
		}
		db.SetMaxOpenConns(maxConns)
		db.SetMaxIdleConns(maxConns)
		db.SetConnMaxLifetime(30 * time.Minute)
		return &App{db: db, driver: cfg.Driver}, nil
	default:
		return nil, fmt.Errorf("unsupported DB_DRIVER: %s", cfg.Driver)
	}
}

func normalizeSQLiteSyncMode(raw string) string {
	switch strings.ToUpper(strings.TrimSpace(raw)) {
	case "FULL":
		return "FULL"
	default:
		return defaultSQLiteSyncMode
	}
}

func sqlitePath(rawURL string) string {
	path := strings.TrimPrefix(rawURL, "sqlite://")
	path = strings.TrimPrefix(path, "sqlite:")
	path = strings.TrimPrefix(path, "file:")
	if idx := strings.IndexByte(path, '?'); idx >= 0 {
		path = path[:idx]
	}
	return path
}

func openSQLite(cfg config) (*App, error) {
	path := sqlitePath(cfg.DatabaseURL)
	if path == "" {
		path = "/data/manybench.db"
	}
	if path != ":memory:" {
		if dir := filepath.Dir(path); dir != "" && dir != "." {
			if err := os.MkdirAll(dir, 0o755); err != nil {
				return nil, err
			}
		}
	}

	syncMode := normalizeSQLiteSyncMode(cfg.SQLiteSyncMode)
	cacheKB := cfg.SQLiteCacheKB
	if cacheKB <= 0 {
		cacheKB = defaultSQLiteCacheKB
	}
	readConns := cfg.SQLiteReadConns
	if readConns <= 0 {
		readConns = defaultSQLiteReaderMaxConns
	}

	// Per-connection PRAGMAs applied by the modernc sqlite driver via DSN.
	// busy_timeout is first so subsequent pragmas wait instead of failing with SQLITE_BUSY.
	pragmas := []string{
		"_pragma=busy_timeout(5000)",
		"_pragma=journal_mode(WAL)",
		"_pragma=synchronous(" + syncMode + ")",
		"_pragma=foreign_keys(ON)",
		fmt.Sprintf("_pragma=cache_size(-%d)", cacheKB),
		"_pragma=temp_store(MEMORY)",
		"_pragma=mmap_size(1073741824)",
		"_pragma=wal_autocheckpoint(0)",
		fmt.Sprintf("_pragma=journal_size_limit(%d)", sqliteWALSizeLimitBytes),
	}
	dsn := "file:" + path + "?" + strings.Join(pragmas, "&")

	writer, err := sql.Open("sqlite", dsn+"&_txlock=immediate")
	if err != nil {
		return nil, err
	}
	writer.SetMaxOpenConns(1)
	writer.SetMaxIdleConns(1)
	writer.SetConnMaxLifetime(0)

	// Configure the database and verify pragmas on the writer connection.
	initPragmas := []string{
		"PRAGMA busy_timeout = 5000;",
		"PRAGMA journal_mode = WAL;",
		"PRAGMA synchronous = " + syncMode + ";",
		"PRAGMA foreign_keys = ON;",
		fmt.Sprintf("PRAGMA cache_size = -%d;", cacheKB),
		"PRAGMA temp_store = MEMORY;",
		"PRAGMA mmap_size = 1073741824;",
		"PRAGMA wal_autocheckpoint = 0;",
		fmt.Sprintf("PRAGMA journal_size_limit = %d;", sqliteWALSizeLimitBytes),
	}
	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()
	for _, p := range initPragmas {
		if _, err := writer.ExecContext(ctx, p); err != nil {
			writer.Close()
			return nil, fmt.Errorf("sqlite %s: %w", p, err)
		}
	}

	reader, err := sql.Open("sqlite", dsn)
	if err != nil {
		writer.Close()
		return nil, err
	}
	reader.SetMaxOpenConns(readConns)
	reader.SetMaxIdleConns(readConns)
	reader.SetConnMaxLifetime(0)

	app := &App{db: reader, writer: writer, driver: cfg.Driver}
	if cfg.SQLiteCheckpointIntervalMs > 0 && path != ":memory:" {
		cpDSN := "file:" + path + "?_pragma=busy_timeout(5000)"
		cpDB, err := sql.Open("sqlite", cpDSN)
		if err != nil {
			reader.Close()
			writer.Close()
			return nil, err
		}
		cpDB.SetMaxOpenConns(1)
		cpDB.SetMaxIdleConns(1)
		cpDB.SetConnMaxLifetime(0)
		if err := cpDB.PingContext(ctx); err != nil {
			cpDB.Close()
			reader.Close()
			writer.Close()
			return nil, err
		}
		app.checkpointDB = cpDB
		app.checkpointStop = make(chan struct{})
		interval := time.Duration(cfg.SQLiteCheckpointIntervalMs) * time.Millisecond
		app.checkpointWG.Add(1)
		go app.runCheckpointer(interval)
	}
	return app, nil
}

func (a *App) runCheckpointer(interval time.Duration) {
	defer a.checkpointWG.Done()
	ticker := time.NewTicker(interval)
	defer ticker.Stop()
	for {
		select {
		case <-ticker.C:
			ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
			_, _ = a.checkpointDB.ExecContext(ctx, "PRAGMA wal_checkpoint(PASSIVE)")
			cancel()
		case <-a.checkpointStop:
			return
		}
	}
}

func postgresURLWithTLS(rawURL string, dbTLS bool) string {
	u, err := url.Parse(rawURL)
	if err != nil || u.Scheme == "" {
		return rawURL
	}
	q := u.Query()
	if q.Get("sslmode") != "" {
		return rawURL
	}
	if dbTLS {
		q.Set("sslmode", "require")
	} else {
		q.Set("sslmode", "disable")
	}
	u.RawQuery = q.Encode()
	return u.String()
}

func mysqlURLToDSN(raw string, dbTLS bool) (string, error) {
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
		cfg.InterpolateParams = true
		if cfg.TLSConfig == "" {
			if dbTLS {
				cfg.TLSConfig = "skip-verify"
			} else {
				cfg.TLSConfig = "false"
			}
		}
		return cfg.FormatDSN(), nil
	}
	u, err := url.Parse(raw)
	if err != nil {
		return "", err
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
	cfg.InterpolateParams = true
	hasTLS := false
	if q := u.Query(); len(q) > 0 {
		for k, vals := range q {
			if len(vals) == 0 {
				continue
			}
			v := vals[len(vals)-1]
			switch k {
			case "parseTime", "loc":
				continue
			case "tls":
				cfg.TLSConfig = v
				hasTLS = true
			case "interpolateParams":
				if b, err := strconv.ParseBool(v); err == nil {
					cfg.InterpolateParams = b
				}
			default:
				if cfg.Params == nil {
					cfg.Params = make(map[string]string, len(q))
				}
				cfg.Params[k] = v
			}
		}
	}
	if !hasTLS {
		if dbTLS {
			cfg.TLSConfig = "skip-verify"
		} else {
			cfg.TLSConfig = "false"
		}
	}
	return cfg.FormatDSN(), nil
}

func (a *App) readDB() *sql.DB {
	return a.db
}

func (a *App) writeDB() *sql.DB {
	if a.writer != nil {
		return a.writer
	}
	return a.db
}

func (a *App) rebind(query string) string {
	if a.driver != "postgres" {
		return query
	}
	var b strings.Builder
	b.Grow(len(query) + 8)
	n := 1
	for i := 0; i < len(query); i++ {
		if query[i] == '?' {
			fmt.Fprintf(&b, "$%d", n)
			n++
		} else {
			b.WriteByte(query[i])
		}
	}
	return b.String()
}

func applySchema(ctx context.Context, writer *sql.DB, driver string) error {
	data, err := schemaFS.ReadFile("schema/" + driver + ".sql")
	if err != nil {
		return err
	}
	schema := string(data)
	if driver == "sqlite" {
		// modernc sqlite supports executing multiple statements including triggers.
		_, err := writer.ExecContext(ctx, schema)
		return err
	}
	// postgres/mysql: split statements and execute one by one.
	for _, stmt := range strings.Split(schema, ";") {
		stmt = strings.TrimSpace(stmt)
		if stmt == "" {
			continue
		}
		if _, err := writer.ExecContext(ctx, stmt); err != nil {
			return fmt.Errorf("schema statement failed: %w", err)
		}
	}
	return nil
}

// writeTx is a small abstraction that uses explicit BEGIN IMMEDIATE on sqlite
// and a regular database/sql transaction on postgres/mysql.
type writeTx struct {
	conn   *sql.Conn
	tx     *sql.Tx
	driver string
	done   bool
}

func (a *App) beginWriteTx(ctx context.Context) (*writeTx, error) {
	if a.driver == "sqlite" {
		conn, err := a.writeDB().Conn(ctx)
		if err != nil {
			return nil, err
		}
		if _, err := conn.ExecContext(ctx, "BEGIN IMMEDIATE"); err != nil {
			conn.Close()
			return nil, err
		}
		return &writeTx{conn: conn, driver: a.driver}, nil
	}
	tx, err := a.writeDB().BeginTx(ctx, nil)
	if err != nil {
		return nil, err
	}
	return &writeTx{tx: tx, driver: a.driver}, nil
}

func (t *writeTx) ExecContext(ctx context.Context, query string, args ...any) (sql.Result, error) {
	if t.conn != nil {
		return t.conn.ExecContext(ctx, query, args...)
	}
	if t.driver == "postgres" {
		query = rebindPostgres(query)
	}
	return t.tx.ExecContext(ctx, query, args...)
}

func (t *writeTx) QueryContext(ctx context.Context, query string, args ...any) (*sql.Rows, error) {
	if t.conn != nil {
		return t.conn.QueryContext(ctx, query, args...)
	}
	if t.driver == "postgres" {
		query = rebindPostgres(query)
	}
	return t.tx.QueryContext(ctx, query, args...)
}

func (t *writeTx) QueryRowContext(ctx context.Context, query string, args ...any) *sql.Row {
	if t.conn != nil {
		return t.conn.QueryRowContext(ctx, query, args...)
	}
	if t.driver == "postgres" {
		query = rebindPostgres(query)
	}
	return t.tx.QueryRowContext(ctx, query, args...)
}

func (t *writeTx) Commit() error {
	if t.done {
		return nil
	}
	t.done = true
	if t.conn != nil {
		_, err := t.conn.ExecContext(context.Background(), "COMMIT")
		t.conn.Close()
		return err
	}
	return t.tx.Commit()
}

func (t *writeTx) Rollback() error {
	if t.done {
		return nil
	}
	t.done = true
	if t.conn != nil {
		_, err := t.conn.ExecContext(context.Background(), "ROLLBACK")
		t.conn.Close()
		return err
	}
	return t.tx.Rollback()
}

func rebindPostgres(query string) string {
	var b strings.Builder
	b.Grow(len(query) + 8)
	n := 1
	for i := 0; i < len(query); i++ {
		if query[i] == '?' {
			fmt.Fprintf(&b, "$%d", n)
			n++
		} else {
			b.WriteByte(query[i])
		}
	}
	return b.String()
}

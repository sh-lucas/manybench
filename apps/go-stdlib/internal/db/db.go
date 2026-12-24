package db

import (
	"context"
	"database/sql"
	"embed"
	"fmt"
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

//go:embed schema_sqlite.sql schema_postgres.sql schema_mysql.sql
var schemaFiles embed.FS

// Options configures the database connection pools.
type Options struct {
	Driver               string
	URL                  string
	MaxConns             int
	TLS                  bool
	SQLiteSyncMode       string
	SQLiteCacheKB        int
	CheckpointIntervalMs int
	SQLiteReadConns      int
	BatchTx              bool
	BatchMaxSize         int
	BatchMaxWait         time.Duration
}

type stmtCache struct {
	mu    sync.RWMutex
	stmts map[string]*sql.Stmt
}

func (c *stmtCache) getOrPrepare(ctx context.Context, pool *sql.DB, query string) (*sql.Stmt, error) {
	c.mu.RLock()
	if st, ok := c.stmts[query]; ok {
		c.mu.RUnlock()
		return st, nil
	}
	c.mu.RUnlock()

	c.mu.Lock()
	defer c.mu.Unlock()
	if c.stmts == nil {
		c.stmts = make(map[string]*sql.Stmt, 16)
	}
	if st, ok := c.stmts[query]; ok {
		return st, nil
	}
	st, err := pool.PrepareContext(ctx, query)
	if err != nil {
		return nil, err
	}
	c.stmts[query] = st
	return st, nil
}

func (c *stmtCache) closeAll() {
	c.mu.Lock()
	defer c.mu.Unlock()
	for _, st := range c.stmts {
		_ = st.Close()
	}
	c.stmts = nil
}

// DB owns the connection pool(s) used by the application. SQLite uses a
// single-connection writer pool, a separate read pool, and an optional
// dedicated background checkpointer; Postgres and MySQL use a single shared pool.
type DB struct {
	Driver  string
	Writer  *sql.DB
	Reader  *sql.DB
	Batcher *WriteBatcher

	readStmts  stmtCache
	writeStmts stmtCache

	checkpointDB   *sql.DB
	checkpointStop chan struct{}
	checkpointWG   sync.WaitGroup
	checkpointOnce sync.Once
	sqlitePath     string
	sqliteDirPath  string
	sqliteSyncMode string
}

// QueryRead executes a read query, using a cached prepared statement for SQLite.
func (d *DB) QueryRead(ctx context.Context, query string, args ...any) (*sql.Rows, error) {
	if d.Driver == "sqlite" {
		st, err := d.readStmts.getOrPrepare(ctx, d.Reader, query)
		if err != nil {
			return nil, err
		}
		return st.QueryContext(ctx, args...)
	}
	return d.Reader.QueryContext(ctx, query, args...)
}

// QueryRowRead executes a single-row read query, using a cached prepared statement for SQLite.
func (d *DB) QueryRowRead(ctx context.Context, query string, args ...any) (*sql.Row, error) {
	if d.Driver == "sqlite" {
		st, err := d.readStmts.getOrPrepare(ctx, d.Reader, query)
		if err != nil {
			return nil, err
		}
		return st.QueryRowContext(ctx, args...), nil
	}
	return d.Reader.QueryRowContext(ctx, query, args...), nil
}

// QueryRowWrite executes a single-row write query, using a cached prepared statement for SQLite.
func (d *DB) QueryRowWrite(ctx context.Context, query string, args ...any) (*sql.Row, error) {
	if d.Driver == "sqlite" {
		st, err := d.writeStmts.getOrPrepare(ctx, d.Writer, query)
		if err != nil {
			return nil, err
		}
		return st.QueryRowContext(ctx, args...), nil
	}
	return d.Writer.QueryRowContext(ctx, query, args...), nil
}

// ExecWrite executes a write statement, using a cached prepared statement for SQLite.
func (d *DB) ExecWrite(ctx context.Context, query string, args ...any) (sql.Result, error) {
	if d.Driver == "sqlite" {
		st, err := d.writeStmts.getOrPrepare(ctx, d.Writer, query)
		if err != nil {
			return nil, err
		}
		return st.ExecContext(ctx, args...)
	}
	return d.Writer.ExecContext(ctx, query, args...)
}

const (
	defaultSQLiteReaderMaxConns = 4
	defaultSQLiteCacheKB        = 16000
	defaultSQLiteSyncMode       = "NORMAL"
	defaultMaxConns             = 50
	sqliteWALSizeLimitBytes     = 67108864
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
		d, err = openSQLite(ctx, opts)
	case "postgres":
		d, err = openPostgres(ctx, opts.URL, opts.MaxConns, opts.TLS)
	case "mysql":
		d, err = openMySQL(ctx, opts.URL, opts.MaxConns, opts.TLS)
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

	if driver == "sqlite" {
		if err := d.startCheckpointer(ctx, opts.CheckpointIntervalMs); err != nil {
			_ = d.Close()
			return nil, err
		}
		if opts.BatchTx {
			d.Batcher = NewWriteBatcher(d.Writer, opts.BatchMaxSize, opts.BatchMaxWait)
		}
	}
	return d, nil
}

func normalizeSQLiteSyncMode(raw string) string {
	switch strings.ToUpper(strings.TrimSpace(raw)) {
	case "FULL":
		return "FULL"
	default:
		return defaultSQLiteSyncMode
	}
}

func openSQLite(ctx context.Context, opts Options) (*DB, error) {
	path, err := sqlitePath(opts.URL)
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

	syncMode := normalizeSQLiteSyncMode(opts.SQLiteSyncMode)
	cacheKB := opts.SQLiteCacheKB
	if cacheKB <= 0 {
		cacheKB = defaultSQLiteCacheKB
	}
	readConns := opts.SQLiteReadConns
	if readConns <= 0 {
		readConns = defaultSQLiteReaderMaxConns
	}

	writerDSN := sqliteDSN(path, true, syncMode, cacheKB)
	readerDSN := sqliteDSN(path, false, syncMode, cacheKB)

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
		"PRAGMA busy_timeout = 5000;",
		"PRAGMA journal_mode = WAL;",
		"PRAGMA synchronous = " + syncMode + ";",
		"PRAGMA foreign_keys = ON;",
		fmt.Sprintf("PRAGMA cache_size = -%d;", cacheKB),
		"PRAGMA temp_store = MEMORY;",
		"PRAGMA mmap_size = 1073741824;",
		"PRAGMA wal_autocheckpoint = 0;",
		fmt.Sprintf("PRAGMA journal_size_limit = %d;", sqliteWALSizeLimitBytes),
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
	reader.SetMaxOpenConns(readConns)
	reader.SetMaxIdleConns(readConns)
	if err := reader.PingContext(ctx); err != nil {
		_ = reader.Close()
		_ = writer.Close()
		return nil, fmt.Errorf("ping sqlite reader: %w", err)
	}

	return &DB{
		Driver:         "sqlite",
		Writer:         writer,
		Reader:         reader,
		sqlitePath:     path,
		sqliteDirPath:  pathForDir,
		sqliteSyncMode: syncMode,
	}, nil
}

func (d *DB) startCheckpointer(ctx context.Context, intervalMs int) error {
	if intervalMs <= 0 || d.sqliteDirPath == ":memory:" {
		return nil
	}
	cpDSN := sqliteCheckpointerDSN(d.sqlitePath, normalizeSQLiteSyncMode(d.sqliteSyncMode))
	cpDB, err := sql.Open("sqlite", cpDSN)
	if err != nil {
		return fmt.Errorf("open sqlite checkpointer: %w", err)
	}
	cpDB.SetMaxOpenConns(1)
	cpDB.SetMaxIdleConns(1)
	if err := cpDB.PingContext(ctx); err != nil {
		_ = cpDB.Close()
		return fmt.Errorf("ping sqlite checkpointer: %w", err)
	}
	d.checkpointDB = cpDB
	d.checkpointStop = make(chan struct{})
	interval := time.Duration(intervalMs) * time.Millisecond
	d.checkpointWG.Add(1)
	go d.runCheckpointer(interval)
	return nil
}

func (d *DB) runCheckpointer(interval time.Duration) {
	defer d.checkpointWG.Done()
	ticker := time.NewTicker(interval)
	defer ticker.Stop()
	for {
		select {
		case <-ticker.C:
			ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
			_, _ = d.checkpointDB.ExecContext(ctx, "PRAGMA wal_checkpoint(PASSIVE)")
			cancel()
		case <-d.checkpointStop:
			return
		}
	}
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

func sqliteDSN(path string, immediateTx bool, syncMode string, cacheKB int) string {
	base, rawQuery, _ := strings.Cut(path, "?")
	q, err := url.ParseQuery(rawQuery)
	if err != nil {
		q = url.Values{}
	}
	for _, p := range []string{
		"busy_timeout(5000)",
		"journal_mode(WAL)",
		"synchronous(" + syncMode + ")",
		"foreign_keys(ON)",
		fmt.Sprintf("cache_size(-%d)", cacheKB),
		"temp_store(MEMORY)",
		"mmap_size(1073741824)",
		"wal_autocheckpoint(0)",
		fmt.Sprintf("journal_size_limit(%d)", sqliteWALSizeLimitBytes),
	} {
		q.Add("_pragma", p)
	}
	if immediateTx {
		q.Set("_txlock", "immediate")
	}
	return base + "?" + q.Encode()
}

func sqliteCheckpointerDSN(path, syncMode string) string {
	base, rawQuery, _ := strings.Cut(path, "?")
	q, err := url.ParseQuery(rawQuery)
	if err != nil {
		q = url.Values{}
	}
	q.Add("_pragma", "busy_timeout(5000)")
	q.Add("_pragma", "synchronous("+syncMode+")")
	q.Add("_pragma", fmt.Sprintf("journal_size_limit(%d)", sqliteWALSizeLimitBytes))
	return base + "?" + q.Encode()
}

func postgresURLWithTLS(rawURL string, dbTLS bool) string {
	u, err := url.Parse(rawURL)
	if err != nil || u.Scheme == "" {
		return rawURL
	}
	q := u.Query()
	if dbTLS {
		q.Set("sslmode", "require")
	} else {
		q.Set("sslmode", "disable")
	}
	u.RawQuery = q.Encode()
	return u.String()
}

func openPostgres(ctx context.Context, rawURL string, maxConns int, dbTLS bool) (*DB, error) {
	connURL := postgresURLWithTLS(rawURL, dbTLS)
	db, err := sql.Open("pgx", connURL)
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

func openMySQL(ctx context.Context, rawURL string, maxConns int, dbTLS bool) (*DB, error) {
	dsn, err := mysqlURLToDSN(rawURL, dbTLS)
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
		if dbTLS {
			cfg.TLSConfig = "skip-verify"
		} else {
			cfg.TLSConfig = "false"
		}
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
	cfg.InterpolateParams = true
	if q := u.Query(); len(q) > 0 {
		for k, vals := range q {
			if len(vals) == 0 {
				continue
			}
			v := vals[len(vals)-1]
			switch k {
			case "parseTime", "loc", "tls":
				continue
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
	if dbTLS {
		cfg.TLSConfig = "skip-verify"
	} else {
		cfg.TLSConfig = "false"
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

// Close closes all connection pools and stops background workers.
func (d *DB) Close() error {
	if d == nil {
		return nil
	}
	if d.Batcher != nil {
		d.Batcher.Close()
	}
	var firstErr error
	if d.checkpointStop != nil {
		d.checkpointOnce.Do(func() {
			close(d.checkpointStop)
			d.checkpointWG.Wait()
		})
	}
	d.readStmts.closeAll()
	d.writeStmts.closeAll()
	if d.checkpointDB != nil {
		if err := d.checkpointDB.Close(); err != nil && firstErr == nil {
			firstErr = err
		}
	}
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

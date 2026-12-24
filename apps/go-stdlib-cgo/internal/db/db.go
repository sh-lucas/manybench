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
	"sync"
	"time"

	"github.com/mattn/go-sqlite3"
)

//go:embed schema_sqlite.sql
var schemaFiles embed.FS

// Options configures the CGO SQLite connection pools.
type Options struct {
	Driver               string
	URL                  string
	SQLiteSyncMode       string
	SQLiteCacheKB        int
	CheckpointIntervalMs int
	SQLiteReadConns      int
	BatchTx              bool
	BatchMaxSize         int
	BatchMaxWait         time.Duration
}

// DB owns the SQLite connection pools, prepared statement caches, optional
// write batcher, and background checkpointer.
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
}

const (
	defaultSQLiteReaderMaxConns = 4
	defaultSQLiteCacheKB        = 16000
	defaultSQLiteSyncMode       = "NORMAL"
	sqliteWALSizeLimitBytes     = 67108864
)

var (
	driversMu         sync.Mutex
	registeredDrivers = make(map[string]string)
)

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

// PrepareRead returns a cached prepared statement on the reader pool.
func (d *DB) PrepareRead(ctx context.Context, query string) (*sql.Stmt, error) {
	return d.readStmts.getOrPrepare(ctx, d.Reader, query)
}

// PrepareWrite returns a cached prepared statement on the writer pool.
func (d *DB) PrepareWrite(ctx context.Context, query string) (*sql.Stmt, error) {
	return d.writeStmts.getOrPrepare(ctx, d.Writer, query)
}

func registerHookedDriver(pragmas []string) string {
	key := strings.Join(pragmas, "\n")
	driversMu.Lock()
	defer driversMu.Unlock()
	if name, ok := registeredDrivers[key]; ok {
		return name
	}
	name := fmt.Sprintf("sqlite3_mb_%d", len(registeredDrivers)+1)
	pragmasCopy := append([]string(nil), pragmas...)
	sql.Register(name, &sqlite3.SQLiteDriver{
		ConnectHook: func(conn *sqlite3.SQLiteConn) error {
			for _, p := range pragmasCopy {
				if _, err := conn.Exec(p, nil); err != nil {
					return fmt.Errorf("apply %s: %w", p, err)
				}
			}
			return nil
		},
	})
	registeredDrivers[key] = name
	return name
}

// Open opens the SQLite database via CGO libsqlite3, configures WAL/mmap/cache
// pragmas on every connection via ConnectHook, and runs the idempotent schema migration.
func Open(ctx context.Context, opts Options) (*DB, error) {
	driver := strings.ToLower(strings.TrimSpace(opts.Driver))
	if driver == "" {
		driver = "sqlite"
	}
	if driver != "sqlite" {
		return nil, fmt.Errorf("go-stdlib-cgo only supports DB_DRIVER=sqlite, got %q", opts.Driver)
	}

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

	writerPragmas := []string{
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
	readerPragmas := []string{
		"PRAGMA busy_timeout = 5000;",
		"PRAGMA foreign_keys = ON;",
		fmt.Sprintf("PRAGMA cache_size = -%d;", cacheKB),
		"PRAGMA temp_store = MEMORY;",
		"PRAGMA mmap_size = 1073741824;",
		"PRAGMA query_only = ON;",
	}

	writerDriver := registerHookedDriver(writerPragmas)
	readerDriver := registerHookedDriver(readerPragmas)

	writerDSN := sqliteDSN(path, true)
	readerDSN := sqliteDSN(path, false)

	writer, err := sql.Open(writerDriver, writerDSN)
	if err != nil {
		return nil, fmt.Errorf("open sqlite writer: %w", err)
	}
	writer.SetMaxOpenConns(1)
	writer.SetMaxIdleConns(1)
	writer.SetConnMaxLifetime(0)

	if err := writer.PingContext(ctx); err != nil {
		_ = writer.Close()
		return nil, fmt.Errorf("ping sqlite writer: %w", err)
	}

	reader, err := sql.Open(readerDriver, readerDSN)
	if err != nil {
		_ = writer.Close()
		return nil, fmt.Errorf("open sqlite reader: %w", err)
	}
	reader.SetMaxOpenConns(readConns)
	reader.SetMaxIdleConns(readConns)
	reader.SetConnMaxLifetime(0)
	if err := reader.PingContext(ctx); err != nil {
		_ = reader.Close()
		_ = writer.Close()
		return nil, fmt.Errorf("ping sqlite reader: %w", err)
	}

	d := &DB{Driver: "sqlite", Writer: writer, Reader: reader}
	if err := d.migrate(ctx); err != nil {
		_ = d.Close()
		return nil, fmt.Errorf("schema migration: %w", err)
	}

	if opts.CheckpointIntervalMs > 0 && pathForDir != ":memory:" {
		cpDriver := registerHookedDriver([]string{
			"PRAGMA busy_timeout = 5000;",
			"PRAGMA synchronous = " + syncMode + ";",
			fmt.Sprintf("PRAGMA journal_size_limit = %d;", sqliteWALSizeLimitBytes),
		})
		cpDB, err := sql.Open(cpDriver, sqliteDSN(path, false))
		if err != nil {
			_ = d.Close()
			return nil, fmt.Errorf("open sqlite checkpointer: %w", err)
		}
		cpDB.SetMaxOpenConns(1)
		cpDB.SetMaxIdleConns(1)
		cpDB.SetConnMaxLifetime(0)
		if err := cpDB.PingContext(ctx); err != nil {
			_ = cpDB.Close()
			_ = d.Close()
			return nil, fmt.Errorf("ping sqlite checkpointer: %w", err)
		}
		d.checkpointDB = cpDB
		d.checkpointStop = make(chan struct{})
		interval := time.Duration(opts.CheckpointIntervalMs) * time.Millisecond
		d.checkpointWG.Add(1)
		go d.runCheckpointer(interval)
	}

	if opts.BatchTx {
		d.Batcher = NewWriteBatcher(writer, opts.BatchMaxSize, opts.BatchMaxWait)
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

func sqliteDSN(path string, immediateTx bool) string {
	base, rawQuery, _ := strings.Cut(path, "?")
	q, err := url.ParseQuery(rawQuery)
	if err != nil {
		q = url.Values{}
	}
	if immediateTx {
		q.Set("_txlock", "immediate")
	}
	if len(q) == 0 {
		return base
	}
	return base + "?" + q.Encode()
}

func (d *DB) migrate(ctx context.Context) error {
	schema, err := schemaFiles.ReadFile("schema_sqlite.sql")
	if err != nil {
		return err
	}
	_, err = d.Writer.ExecContext(ctx, string(schema))
	return err
}

// BeginWrite starts a BEGIN IMMEDIATE write transaction.
func (d *DB) BeginWrite(ctx context.Context) (*sql.Tx, error) {
	return d.Writer.BeginTx(ctx, nil)
}

// TimeValue formats timestamps for SQLite storage.
func (d *DB) TimeValue(t time.Time) any {
	return t.UTC().Format(time.RFC3339)
}

// Close stops background workers, closes prepared statements, and closes pools.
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

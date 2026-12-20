package db

import (
	"context"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/go-sql-driver/mysql"
)

func TestOpenSQLitePoolsPragmasAndIdempotentMigration(t *testing.T) {
	ctx := context.Background()
	dbPath := filepath.Join(t.TempDir(), "nested", "test.db")
	opts := Options{
		Driver:               "sqlite",
		URL:                  "sqlite://" + dbPath,
		SQLiteSyncMode:       "FULL",
		SQLiteCacheKB:        16000,
		CheckpointIntervalMs: 25,
		SQLiteReadConns:      4,
	}

	database, err := Open(ctx, opts)
	if err != nil {
		t.Fatalf("open: %v", err)
	}

	if got := database.Writer.Stats().MaxOpenConnections; got != 1 {
		t.Fatalf("writer MaxOpenConns=%d, want 1", got)
	}
	if got := database.Reader.Stats().MaxOpenConnections; got != 4 {
		t.Fatalf("reader MaxOpenConns=%d, want 4", got)
	}
	if database.checkpointDB == nil {
		t.Fatal("expected dedicated checkpointer DB when CheckpointIntervalMs > 0")
	}

	var journalMode string
	if err := database.Writer.QueryRowContext(ctx, "PRAGMA journal_mode;").Scan(&journalMode); err != nil {
		t.Fatalf("query journal_mode: %v", err)
	}
	if journalMode != "wal" {
		t.Fatalf("journal_mode=%q, want wal", journalMode)
	}
	var syncMode int
	if err := database.Writer.QueryRowContext(ctx, "PRAGMA synchronous;").Scan(&syncMode); err != nil {
		t.Fatalf("query synchronous: %v", err)
	}
	if syncMode != 2 {
		t.Fatalf("synchronous=%d, want 2 (FULL)", syncMode)
	}
	var foreignKeys int
	if err := database.Reader.QueryRowContext(ctx, "PRAGMA foreign_keys;").Scan(&foreignKeys); err != nil {
		t.Fatalf("query foreign_keys: %v", err)
	}
	if foreignKeys != 1 {
		t.Fatalf("reader foreign_keys=%d, want 1", foreignKeys)
	}
	var busyTimeout int
	if err := database.Writer.QueryRowContext(ctx, "PRAGMA busy_timeout;").Scan(&busyTimeout); err != nil {
		t.Fatalf("query busy_timeout: %v", err)
	}
	if busyTimeout != 5000 {
		t.Fatalf("busy_timeout=%d, want 5000", busyTimeout)
	}
	var cacheSize int
	if err := database.Reader.QueryRowContext(ctx, "PRAGMA cache_size;").Scan(&cacheSize); err != nil {
		t.Fatalf("query cache_size: %v", err)
	}
	if cacheSize != -16000 {
		t.Fatalf("reader cache_size=%d, want -16000", cacheSize)
	}
	var walAuto int
	if err := database.Writer.QueryRowContext(ctx, "PRAGMA wal_autocheckpoint;").Scan(&walAuto); err != nil {
		t.Fatalf("query wal_autocheckpoint: %v", err)
	}
	if walAuto != 0 {
		t.Fatalf("wal_autocheckpoint=%d, want 0", walAuto)
	}
	var journalLimit int
	if err := database.Writer.QueryRowContext(ctx, "PRAGMA journal_size_limit;").Scan(&journalLimit); err != nil {
		t.Fatalf("query journal_size_limit: %v", err)
	}
	if journalLimit != sqliteWALSizeLimitBytes {
		t.Fatalf("journal_size_limit=%d, want %d", journalLimit, sqliteWALSizeLimitBytes)
	}

	// Let the background checkpointer run at least once before closing.
	time.Sleep(60 * time.Millisecond)

	if err := database.Close(); err != nil {
		t.Fatalf("close: %v", err)
	}

	// Opening an already migrated database with checkpointer disabled must succeed.
	reopened, err := Open(ctx, Options{Driver: "sqlite", URL: "sqlite://" + dbPath})
	if err != nil {
		t.Fatalf("reopen: %v", err)
	}
	defer reopened.Close()
	if reopened.checkpointDB != nil {
		t.Fatal("expected checkpointer disabled when CheckpointIntervalMs == 0")
	}
	if got := reopened.Reader.Stats().MaxOpenConnections; got != defaultSQLiteReaderMaxConns {
		t.Fatalf("default reader MaxOpenConns=%d, want %d", got, defaultSQLiteReaderMaxConns)
	}
	var count int
	if err := reopened.Reader.QueryRowContext(
		ctx, "SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name='products'",
	).Scan(&count); err != nil || count != 1 {
		t.Fatalf("products table count=%d err=%v", count, err)
	}
	var idxCount int
	if err := reopened.Reader.QueryRowContext(
		ctx, "SELECT COUNT(*) FROM sqlite_master WHERE type='index' AND name='idx_users_tier'",
	).Scan(&idxCount); err != nil || idxCount != 1 {
		t.Fatalf("idx_users_tier count=%d err=%v", idxCount, err)
	}
}

func TestMySQLURLToDSN(t *testing.T) {
	dsn, err := mysqlURLToDSN("mysql://user:pass@mysql:3306/manybench", false)
	if err != nil {
		t.Fatalf("mysqlURLToDSN(false): %v", err)
	}
	if strings.Contains(dsn, "multiStatements") {
		t.Fatalf("unexpected multiStatements in runtime DSN: %s", dsn)
	}
	cfg, err := mysql.ParseDSN(dsn)
	if err != nil {
		t.Fatalf("ParseDSN: %v", err)
	}
	if !cfg.InterpolateParams || !cfg.ParseTime || cfg.Loc != time.UTC || cfg.TLSConfig != "false" {
		t.Fatalf("unexpected cfg (dbTLS=false): %+v", cfg)
	}

	dsnTLS, err := mysqlURLToDSN("mysql://user:pass@mysql:3306/manybench", true)
	if err != nil {
		t.Fatalf("mysqlURLToDSN(true): %v", err)
	}
	cfgTLS, err := mysql.ParseDSN(dsnTLS)
	if err != nil {
		t.Fatalf("ParseDSN(true): %v", err)
	}
	if cfgTLS.TLSConfig != "skip-verify" || !cfgTLS.InterpolateParams {
		t.Fatalf("unexpected cfg (dbTLS=true): %+v", cfgTLS)
	}

	dsnExplicit, err := mysqlURLToDSN("mysql://user:pass@mysql:3306/manybench?tls=true", false)
	if err != nil {
		t.Fatalf("mysqlURLToDSN(explicit): %v", err)
	}
	cfgExplicit, err := mysql.ParseDSN(dsnExplicit)
	if err != nil {
		t.Fatalf("ParseDSN(explicit): %v", err)
	}
	if cfgExplicit.TLSConfig != "true" {
		t.Fatalf("expected explicit tls=true preserved, got %q", cfgExplicit.TLSConfig)
	}

	rawDSN, err := mysqlURLToDSN("user:pass@tcp(mysql:3306)/manybench", true)
	if err != nil {
		t.Fatalf("mysqlURLToDSN(raw): %v", err)
	}
	cfgRaw, err := mysql.ParseDSN(rawDSN)
	if err != nil {
		t.Fatalf("ParseDSN(raw): %v", err)
	}
	if !cfgRaw.InterpolateParams || !cfgRaw.ParseTime || cfgRaw.Loc != time.UTC || cfgRaw.TLSConfig != "skip-verify" {
		t.Fatalf("unexpected raw cfg: %+v", cfgRaw)
	}
}

func TestPostgresURLWithTLS(t *testing.T) {
	if got := postgresURLWithTLS("postgres://u:p@db:5432/mb", false); !strings.Contains(got, "sslmode=disable") {
		t.Fatalf("expected sslmode=disable, got %s", got)
	}
	if got := postgresURLWithTLS("postgres://u:p@db:5432/mb", true); !strings.Contains(got, "sslmode=require") {
		t.Fatalf("expected sslmode=require, got %s", got)
	}
	explicit := "postgres://u:p@db:5432/mb?sslmode=verify-full"
	if got := postgresURLWithTLS(explicit, false); got != explicit {
		t.Fatalf("expected explicit sslmode preserved, got %s", got)
	}
}

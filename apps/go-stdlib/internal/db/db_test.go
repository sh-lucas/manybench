package db

import (
	"context"
	"path/filepath"
	"testing"
)

func TestOpenSQLitePoolsPragmasAndIdempotentMigration(t *testing.T) {
	ctx := context.Background()
	dbPath := filepath.Join(t.TempDir(), "nested", "test.db")
	opts := Options{Driver: "sqlite", URL: "sqlite://" + dbPath}

	database, err := Open(ctx, opts)
	if err != nil {
		t.Fatalf("open: %v", err)
	}

	if got := database.Writer.Stats().MaxOpenConnections; got != 1 {
		t.Fatalf("writer MaxOpenConns=%d, want 1", got)
	}
	if got := database.Reader.Stats().MaxOpenConnections; got != sqliteReaderMaxConns {
		t.Fatalf("reader MaxOpenConns=%d, want %d", got, sqliteReaderMaxConns)
	}

	var journalMode string
	if err := database.Writer.QueryRowContext(ctx, "PRAGMA journal_mode;").Scan(&journalMode); err != nil {
		t.Fatalf("query journal_mode: %v", err)
	}
	if journalMode != "wal" {
		t.Fatalf("journal_mode=%q, want wal", journalMode)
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
	if err := database.Close(); err != nil {
		t.Fatalf("close: %v", err)
	}

	// Opening an already migrated database must succeed (idempotent schema).
	reopened, err := Open(ctx, opts)
	if err != nil {
		t.Fatalf("reopen: %v", err)
	}
	defer reopened.Close()
	var count int
	if err := reopened.Reader.QueryRowContext(
		ctx, "SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name='products'",
	).Scan(&count); err != nil || count != 1 {
		t.Fatalf("products table count=%d err=%v", count, err)
	}
}

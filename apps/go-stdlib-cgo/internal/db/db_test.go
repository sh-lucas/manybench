package db

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"path/filepath"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

func TestOpenSQLitePoolsPragmasQueryOnlyAndCheckpointer(t *testing.T) {
	ctx := context.Background()
	dbPath := filepath.Join(t.TempDir(), "nested", "test.db")
	opts := Options{
		Driver:               "sqlite",
		URL:                  "sqlite://" + dbPath,
		SQLiteSyncMode:       "FULL",
		SQLiteCacheKB:        16000,
		CheckpointIntervalMs: 25,
		SQLiteReadConns:      6,
	}

	database, err := Open(ctx, opts)
	if err != nil {
		t.Fatalf("open: %v", err)
	}

	if got := database.Writer.Stats().MaxOpenConnections; got != 1 {
		t.Fatalf("writer MaxOpenConns=%d, want 1", got)
	}
	if got := database.Reader.Stats().MaxOpenConnections; got != 6 {
		t.Fatalf("reader MaxOpenConns=%d, want 6", got)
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
	var tempStore int
	if err := database.Reader.QueryRowContext(ctx, "PRAGMA temp_store;").Scan(&tempStore); err != nil {
		t.Fatalf("query temp_store: %v", err)
	}
	if tempStore != 2 {
		t.Fatalf("reader temp_store=%d, want 2 (MEMORY)", tempStore)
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
	var cpSync, cpJournalLimit int
	if err := database.checkpointDB.QueryRowContext(ctx, "PRAGMA synchronous;").Scan(&cpSync); err != nil {
		t.Fatalf("query checkpointer synchronous: %v", err)
	}
	if cpSync != 2 {
		t.Fatalf("checkpointer synchronous=%d, want 2 (FULL)", cpSync)
	}
	if err := database.checkpointDB.QueryRowContext(ctx, "PRAGMA journal_size_limit;").Scan(&cpJournalLimit); err != nil {
		t.Fatalf("query checkpointer journal_size_limit: %v", err)
	}
	if cpJournalLimit != sqliteWALSizeLimitBytes {
		t.Fatalf("checkpointer journal_size_limit=%d, want %d", cpJournalLimit, sqliteWALSizeLimitBytes)
	}

	// Reader pool must enforce query_only=ON.
	var queryOnly int
	if err := database.Reader.QueryRowContext(ctx, "PRAGMA query_only;").Scan(&queryOnly); err != nil {
		t.Fatalf("query query_only: %v", err)
	}
	if queryOnly != 1 {
		t.Fatalf("reader query_only=%d, want 1", queryOnly)
	}
	if _, err := database.Reader.ExecContext(ctx, `INSERT INTO categories (slug, name, description, created_at) VALUES ('ro', 'RO', 'ro', '2026-01-01T00:00:00Z')`); err == nil {
		t.Fatal("expected write on reader pool to fail under query_only=ON")
	}

	// Let the background checkpointer tick at least once.
	time.Sleep(60 * time.Millisecond)

	if err := database.Close(); err != nil {
		t.Fatalf("close: %v", err)
	}

	// Reopening with default options must use defaultSQLiteReaderMaxConns (4)
	// and disable checkpointer when CheckpointIntervalMs == 0.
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
	var idxCount int
	if err := reopened.Reader.QueryRowContext(
		ctx, "SELECT COUNT(*) FROM sqlite_master WHERE type='index' AND name='idx_users_tier'",
	).Scan(&idxCount); err != nil || idxCount != 1 {
		t.Fatalf("idx_users_tier count=%d err=%v", idxCount, err)
	}

	// Repeated Open() calls with identical pragmas must reuse registered SQL drivers.
	driversMu.Lock()
	driversBefore := len(registeredDrivers)
	driversMu.Unlock()

	for i := 0; i < 3; i++ {
		db2, err := Open(ctx, Options{
			Driver:               "sqlite",
			URL:                  "sqlite://" + dbPath,
			SQLiteSyncMode:       "FULL",
			CheckpointIntervalMs: 50,
		})
		if err != nil {
			t.Fatalf("repeat open %d: %v", i, err)
		}
		_ = db2.Close()
	}

	driversMu.Lock()
	driversAfter := len(registeredDrivers)
	driversMu.Unlock()
	if driversAfter != driversBefore {
		t.Fatalf("driver registration leaked: before=%d after=%d", driversBefore, driversAfter)
	}
}

func TestWriteBatcherCloseDrainsQueuedItems(t *testing.T) {
	ctx := context.Background()
	dbPath := filepath.Join(t.TempDir(), "batch-close.db")
	database, err := Open(ctx, Options{
		Driver:       "sqlite",
		URL:          "sqlite://" + dbPath,
		BatchTx:      true,
		BatchMaxSize: 4,
		BatchMaxWait: 20 * time.Millisecond,
	})
	if err != nil {
		t.Fatalf("open: %v", err)
	}
	defer database.Close()

	if _, err := database.Writer.ExecContext(ctx, `CREATE TABLE IF NOT EXISTS drain_test (id INTEGER PRIMARY KEY AUTOINCREMENT, val INTEGER)`); err != nil {
		t.Fatalf("create table: %v", err)
	}

	const total = 20
	var (
		wg        sync.WaitGroup
		succeeded atomic.Int32
		enqueued  = make(chan struct{}, total)
	)
	for i := 0; i < total; i++ {
		wg.Add(1)
		go func(v int) {
			defer wg.Done()
			enqueued <- struct{}{}
			err := database.Batcher.Do(ctx, func(txCtx context.Context, tx *sql.Tx) error {
				_, execErr := tx.ExecContext(txCtx, `INSERT INTO drain_test (val) VALUES (?)`, v)
				return execErr
			})
			if err == nil {
				succeeded.Add(1)
			} else if !errors.Is(err, errBatcherClosed) {
				t.Errorf("unexpected error: %v", err)
			}
		}(i)
	}

	for i := 0; i < total; i++ {
		<-enqueued
	}
	doneClose := make(chan struct{})
	go func() {
		database.Batcher.Close()
		close(doneClose)
	}()

	select {
	case <-doneClose:
	case <-time.After(5 * time.Second):
		t.Fatal("WriteBatcher.Close() hung while draining")
	}
	wg.Wait()

	if err := database.Batcher.Do(ctx, func(txCtx context.Context, tx *sql.Tx) error { return nil }); !errors.Is(err, errBatcherClosed) {
		t.Fatalf("Do after Close got err=%v, want errBatcherClosed", err)
	}

	var rows int
	if err := database.Reader.QueryRowContext(ctx, `SELECT COUNT(*) FROM drain_test`).Scan(&rows); err != nil {
		t.Fatalf("count rows: %v", err)
	}
	if rows != int(succeeded.Load()) {
		t.Fatalf("db rows=%d != succeeded=%d", rows, succeeded.Load())
	}
}

func TestWriteBatcherCancelledItemDoesNotCorruptSiblings(t *testing.T) {
	ctx := context.Background()
	dbPath := filepath.Join(t.TempDir(), "batch-cancel.db")
	database, err := Open(ctx, Options{
		Driver:       "sqlite",
		URL:          "sqlite://" + dbPath,
		BatchTx:      true,
		BatchMaxSize: 8,
		BatchMaxWait: 30 * time.Millisecond,
	})
	if err != nil {
		t.Fatalf("open: %v", err)
	}
	defer database.Close()

	if _, err := database.Writer.ExecContext(ctx, `CREATE TABLE IF NOT EXISTS cancel_test (name TEXT PRIMARY KEY)`); err != nil {
		t.Fatalf("create table: %v", err)
	}

	cancelCtx, cancelFn := context.WithCancel(ctx)
	defer cancelFn()

	var wg sync.WaitGroup
	siblingErrs := make([]error, 4)

	for i := 0; i < 2; i++ {
		wg.Add(1)
		go func(idx int) {
			defer wg.Done()
			siblingErrs[idx] = database.Batcher.Do(ctx, func(txCtx context.Context, tx *sql.Tx) error {
				_, err := tx.ExecContext(txCtx, `INSERT INTO cancel_test (name) VALUES (?)`, fmt.Sprintf("good-%d", idx))
				return err
			})
		}(i)
	}

	wg.Add(1)
	var midErr error
	go func() {
		defer wg.Done()
		midErr = database.Batcher.Do(cancelCtx, func(txCtx context.Context, tx *sql.Tx) error {
			cancelFn()
			_, err := tx.ExecContext(txCtx, `INSERT INTO cancel_test (name) VALUES ('mid-cancel')`)
			return err
		})
	}()

	for i := 2; i < 4; i++ {
		wg.Add(1)
		go func(idx int) {
			defer wg.Done()
			siblingErrs[idx] = database.Batcher.Do(ctx, func(txCtx context.Context, tx *sql.Tx) error {
				_, err := tx.ExecContext(txCtx, `INSERT INTO cancel_test (name) VALUES (?)`, fmt.Sprintf("good-%d", idx))
				return err
			})
		}(i)
	}

	wg.Wait()

	if !errors.Is(midErr, context.Canceled) && midErr != nil {
		t.Fatalf("mid-cancel unexpected err: %v", midErr)
	}
	for i, err := range siblingErrs {
		if err != nil {
			t.Fatalf("sibling %d failed due to peer cancellation: %v", i, err)
		}
	}

	for i := 0; i < 4; i++ {
		var count int
		if err := database.Reader.QueryRowContext(ctx, `SELECT COUNT(*) FROM cancel_test WHERE name = ?`, fmt.Sprintf("good-%d", i)).Scan(&count); err != nil || count != 1 {
			t.Fatalf("expected good-%d committed, count=%d err=%v", i, count, err)
		}
	}
}

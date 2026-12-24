package main

import (
	"context"
	"errors"
	"log"
	"net/http"
	"net/url"
	"os"
	"os/signal"
	"strconv"
	"syscall"
	"time"

	"manybench-go-stdlib/internal/db"
	"manybench-go-stdlib/internal/handlers"
)

func envOr(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}

func parseIntEnv(key string, fallback int) int {
	raw := os.Getenv(key)
	if raw == "" {
		return fallback
	}
	n, err := strconv.Atoi(raw)
	if err != nil {
		return fallback
	}
	return n
}

func parsePositiveIntEnv(key string, fallback int) int {
	n := parseIntEnv(key, fallback)
	if n <= 0 {
		return fallback
	}
	return n
}

func parseNonNegativeIntEnv(key string, fallback int) int {
	n := parseIntEnv(key, fallback)
	if n < 0 {
		return fallback
	}
	return n
}

func main() {
	port := envOr("PORT", "8080")
	driver := envOr("DB_DRIVER", "sqlite")
	databaseURL := envOr("DATABASE_URL", "sqlite:///data/manybench.db")
	uploadDir := envOr("UPLOAD_DIR", "/data/uploads")
	mockIOURL := envOr("MOCK_IO_URL", "http://mock-io:8081/authorize")

	dbTLS := envOr("DB_TLS", "false") == "true"
	sqliteSyncMode := envOr("SQLITE_SYNC_MODE", "NORMAL")
	sqliteCacheKB := parsePositiveIntEnv("SQLITE_CACHE_KB", 16000)
	sqliteCheckpointIntervalMs := parseNonNegativeIntEnv("SQLITE_CHECKPOINT_INTERVAL_MS", 5000)
	sqliteReadConns := parsePositiveIntEnv("SQLITE_READ_CONNS", 4)

	batchTx := envOr("SQLITE_BATCH_TX", "false") == "true"
	batchMaxSize := parsePositiveIntEnv("SQLITE_BATCH_MAX_SIZE", 32)
	batchMaxWaitUs := parsePositiveIntEnv("SQLITE_BATCH_MAX_WAIT_US", 1000)

	if u, err := url.Parse(mockIOURL); err != nil || u.Scheme == "" || u.Host == "" {
		log.Fatalf("invalid MOCK_IO_URL %q", mockIOURL)
	}
	if err := os.MkdirAll(uploadDir, 0o755); err != nil {
		log.Fatalf("create upload dir: %v", err)
	}

	startupCtx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	database, err := db.Open(startupCtx, db.Options{
		Driver:               driver,
		URL:                  databaseURL,
		MaxConns:             parsePositiveIntEnv("DB_MAX_CONNS", 50),
		TLS:                  dbTLS,
		SQLiteSyncMode:       sqliteSyncMode,
		SQLiteCacheKB:        sqliteCacheKB,
		CheckpointIntervalMs: sqliteCheckpointIntervalMs,
		SQLiteReadConns:      sqliteReadConns,
		BatchTx:              batchTx,
		BatchMaxSize:         batchMaxSize,
		BatchMaxWait:         time.Duration(batchMaxWaitUs) * time.Microsecond,
	})
	cancel()
	if err != nil {
		log.Fatalf("open database: %v", err)
	}
	defer database.Close()

	app := handlers.New(database, uploadDir, mockIOURL)
	srv := &http.Server{
		Addr:              "0.0.0.0:" + port,
		Handler:           app.Routes(),
		ReadHeaderTimeout: 10 * time.Second,
		IdleTimeout:       120 * time.Second,
		WriteTimeout:      120 * time.Second,
	}

	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	go func() {
		log.Printf("go-stdlib server listening on :%s (db=%s)", port, driver)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Fatalf("http server: %v", err)
		}
	}()

	<-ctx.Done()
	shutdownCtx, shutdownCancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer shutdownCancel()
	if err := srv.Shutdown(shutdownCtx); err != nil {
		log.Printf("shutdown: %v", err)
	}
}

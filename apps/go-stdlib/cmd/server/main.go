package main

import (
	"context"
	"errors"
	"log"
	"net/http"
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

func parseMaxConns() int {
	raw := envOr("DB_MAX_CONNS", "25")
	n, err := strconv.Atoi(raw)
	if err != nil || n <= 0 {
		return 25
	}
	return n
}

func main() {
	port := envOr("PORT", "8080")
	driver := envOr("DB_DRIVER", "sqlite")
	databaseURL := envOr("DATABASE_URL", "sqlite:///data/manybench.db")
	uploadDir := envOr("UPLOAD_DIR", "/data/uploads")
	mockIOURL := envOr("MOCK_IO_URL", "http://mock-io:8081/authorize")

	batchTx := envOr("SQLITE_BATCH_TX", "false") == "true"
	batchMaxSize, _ := strconv.Atoi(envOr("SQLITE_BATCH_MAX_SIZE", "32"))
	batchMaxWaitUs, _ := strconv.Atoi(envOr("SQLITE_BATCH_MAX_WAIT_US", "1000"))

	startupCtx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	database, err := db.Open(startupCtx, db.Options{
		Driver:       driver,
		URL:          databaseURL,
		MaxConns:     parseMaxConns(),
		BatchTx:      batchTx,
		BatchMaxSize: batchMaxSize,
		BatchMaxWait: time.Duration(batchMaxWaitUs) * time.Microsecond,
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

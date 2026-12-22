package main

import (
	"context"
	"log"
	"net/http"
	"os"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"
)

type config struct {
	Port                       string
	Driver                     string
	DatabaseURL                string
	UploadDir                  string
	MockIOURL                  string
	DBMaxConns                 int
	DBTLS                      bool
	SQLiteSyncMode             string
	SQLiteCacheKB              int
	SQLiteCheckpointIntervalMs int
	SQLiteReadConns            int
}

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
	v, err := strconv.Atoi(raw)
	if err != nil {
		return fallback
	}
	return v
}

func parsePositiveIntEnv(key string, fallback int) int {
	v := parseIntEnv(key, fallback)
	if v <= 0 {
		return fallback
	}
	return v
}

func parseNonNegativeIntEnv(key string, fallback int) int {
	v := parseIntEnv(key, fallback)
	if v < 0 {
		return fallback
	}
	return v
}

func loadConfig() config {
	return config{
		Port:                       envOr("PORT", "8080"),
		Driver:                     envOr("DB_DRIVER", "sqlite"),
		DatabaseURL:                envOr("DATABASE_URL", "sqlite:///data/manybench.db"),
		UploadDir:                  envOr("UPLOAD_DIR", "/data/uploads"),
		MockIOURL:                  envOr("MOCK_IO_URL", "http://mock-io:8081/authorize"),
		DBMaxConns:                 parsePositiveIntEnv("DB_MAX_CONNS", 50),
		DBTLS:                      envOr("DB_TLS", "false") == "true",
		SQLiteSyncMode:             envOr("SQLITE_SYNC_MODE", "NORMAL"),
		SQLiteCacheKB:              parsePositiveIntEnv("SQLITE_CACHE_KB", 16000),
		SQLiteCheckpointIntervalMs: parseNonNegativeIntEnv("SQLITE_CHECKPOINT_INTERVAL_MS", 5000),
		SQLiteReadConns:            parsePositiveIntEnv("SQLITE_READ_CONNS", 4),
	}
}

func newApp(cfg config) (*App, error) {
	app, err := openDatabases(cfg)
	if err != nil {
		return nil, err
	}
	writePool := app.writeDB()

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	if err := applySchema(ctx, writePool, cfg.Driver); err != nil {
		app.Close()
		return nil, err
	}

	transport := &http.Transport{
		Proxy:                 http.ProxyFromEnvironment,
		MaxIdleConns:          128,
		MaxIdleConnsPerHost:   64,
		MaxConnsPerHost:       0,
		IdleConnTimeout:       90 * time.Second,
		TLSHandshakeTimeout:   5 * time.Second,
		ExpectContinueTimeout: 1 * time.Second,
		DisableCompression:    true,
	}
	app.uploadDir = cfg.UploadDir
	app.mockIOURL = cfg.MockIOURL
	app.httpClient = &http.Client{Transport: transport, Timeout: 15 * time.Second}
	return app, nil
}

func (a *App) Close() {
	if a.checkpointStop != nil {
		a.checkpointOnce.Do(func() {
			close(a.checkpointStop)
			a.checkpointWG.Wait()
		})
	}
	a.readStmts.closeAll()
	a.writeStmts.closeAll()
	if a.checkpointDB != nil {
		a.checkpointDB.Close()
	}
	if a.writer != nil {
		a.writer.Close()
	}
	if a.db != nil {
		a.db.Close()
	}
}

func newRouter(app *App) *gin.Engine {
	gin.SetMode(gin.ReleaseMode)
	r := gin.New()
	r.Use(gin.Recovery())
	_ = r.SetTrustedProxies(nil)
	app.registerRoutes(r)
	return r
}

func main() {
	cfg := loadConfig()
	app, err := newApp(cfg)
	if err != nil {
		log.Fatalf("startup failed: %v", err)
	}
	defer app.Close()

	router := newRouter(app)
	srv := &http.Server{
		Addr:              "0.0.0.0:" + cfg.Port,
		Handler:           router,
		ReadHeaderTimeout: 5 * time.Second,
		IdleTimeout:       120 * time.Second,
	}
	log.Printf("go-gin stack listening on %s (db=%s)", srv.Addr, cfg.Driver)
	if err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
		log.Fatalf("server error: %v", err)
	}
}

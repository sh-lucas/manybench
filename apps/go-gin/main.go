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
	Port        string
	Driver      string
	DatabaseURL string
	UploadDir   string
	MockIOURL   string
	DBMaxConns  int
}

func envOr(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}

func loadConfig() config {
	maxConns := 25
	if raw := os.Getenv("DB_MAX_CONNS"); raw != "" {
		if v, err := strconv.Atoi(raw); err == nil && v > 0 {
			maxConns = v
		}
	}
	return config{
		Port:        envOr("PORT", "8080"),
		Driver:      envOr("DB_DRIVER", "sqlite"),
		DatabaseURL: envOr("DATABASE_URL", "sqlite:///data/manybench.db"),
		UploadDir:   envOr("UPLOAD_DIR", "/data/uploads"),
		MockIOURL:   envOr("MOCK_IO_URL", "http://mock-io:8081/authorize"),
		DBMaxConns:  maxConns,
	}
}

func newApp(cfg config) (*App, error) {
	reader, writer, err := openDatabases(cfg.Driver, cfg.DatabaseURL, cfg.DBMaxConns)
	if err != nil {
		return nil, err
	}
	writePool := reader
	if writer != nil {
		writePool = writer
	}

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	if err := applySchema(ctx, writePool, cfg.Driver); err != nil {
		reader.Close()
		if writer != nil {
			writer.Close()
		}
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
	return &App{
		db:         reader,
		writer:     writer,
		driver:     cfg.Driver,
		uploadDir:  cfg.UploadDir,
		mockIOURL:  cfg.MockIOURL,
		httpClient: &http.Client{Transport: transport, Timeout: 15 * time.Second},
	}, nil
}

func (a *App) Close() {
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

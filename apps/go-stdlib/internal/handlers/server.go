package handlers

import (
	"encoding/json"
	"fmt"
	"net"
	"net/http"
	"net/url"
	"os"
	"strconv"
	"strings"
	"time"

	"manybench-go-stdlib/internal/db"
)

// Server holds the application dependencies and HTTP handlers.
type Server struct {
	db            *db.DB
	uploadDir     string
	mockIOBaseURL *url.URL
	mockIOErr     error
	httpClient    *http.Client
}

// New creates a Server with the given database and runtime configuration.
func New(database *db.DB, uploadDir, mockIOURL string) *Server {
	if uploadDir == "" {
		uploadDir = "/data/uploads"
	}
	if mockIOURL == "" {
		mockIOURL = "http://mock-io:8081/authorize"
	}
	_ = os.MkdirAll(uploadDir, 0o755)

	parsedMockIO, mockIOErr := url.Parse(mockIOURL)
	if mockIOErr == nil && (parsedMockIO.Scheme == "" || parsedMockIO.Host == "") {
		mockIOErr = fmt.Errorf("invalid mock IO URL")
	}

	transport := &http.Transport{
		Proxy: http.ProxyFromEnvironment,
		DialContext: (&net.Dialer{
			Timeout:   5 * time.Second,
			KeepAlive: 30 * time.Second,
		}).DialContext,
		ForceAttemptHTTP2:     true,
		MaxIdleConns:          512,
		MaxIdleConnsPerHost:   256,
		IdleConnTimeout:       90 * time.Second,
		TLSHandshakeTimeout:   5 * time.Second,
		ExpectContinueTimeout: 1 * time.Second,
		DisableCompression:    true,
	}

	return &Server{
		db:            database,
		uploadDir:     uploadDir,
		mockIOBaseURL: parsedMockIO,
		mockIOErr:     mockIOErr,
		httpClient:    &http.Client{Transport: transport, Timeout: 30 * time.Second},
	}
}

// Routes returns the HTTP handler with every API route registered.
func (s *Server) Routes() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /health", s.handleHealth)
	mux.HandleFunc("GET /api/products", s.handleListProducts)
	mux.HandleFunc("POST /api/products", s.handleCreateProduct)
	mux.HandleFunc("GET /api/products/search", s.handleSearchProducts)
	mux.HandleFunc("GET /api/products/{id}", s.handleGetProduct)
	mux.HandleFunc("PUT /api/products/{id}", s.handleUpdateProduct)
	mux.HandleFunc("DELETE /api/products/{id}", s.handleDeleteProduct)
	mux.HandleFunc("POST /api/orders", s.handleCreateOrder)
	mux.HandleFunc("POST /api/orders/with-io", s.handleCreateOrderWithIO)
	mux.HandleFunc("GET /api/reports/orders", s.handleReportOrders)
	mux.HandleFunc("GET /api/reports/analytics", s.handleReportAnalytics)
	mux.HandleFunc("GET /api/reports/top-products", s.handleReportTopProducts)
	mux.HandleFunc("GET /api/exports/orders.csv", s.handleExportOrdersCSV)
	mux.HandleFunc("POST /api/uploads", s.handleUpload)
	mux.HandleFunc("DELETE /api/uploads/{id}", s.handleDeleteUpload)
	return mux
}

func (s *Server) handleHealth(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, struct {
		Status string `json:"status"`
		Stack  string `json:"stack"`
		DB     string `json:"db"`
	}{
		Status: "ok",
		Stack:  "go-stdlib",
		DB:     s.db.Driver,
	})
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func writeError(w http.ResponseWriter, status int, msg string) {
	writeJSON(w, status, struct {
		Error string `json:"error"`
	}{Error: msg})
}

func parseLimit(r *http.Request, def, max int) int {
	raw := r.URL.Query().Get("limit")
	if raw == "" {
		return def
	}
	v, err := strconv.Atoi(raw)
	if err != nil || v <= 0 {
		return def
	}
	if v > max {
		return max
	}
	return v
}

func parseClampedLimit(r *http.Request, def, min, max int) int {
	raw := r.URL.Query().Get("limit")
	if raw == "" {
		return def
	}
	v, err := strconv.Atoi(raw)
	if err != nil {
		return def
	}
	if v < min {
		return min
	}
	if v > max {
		return max
	}
	return v
}

func parseOffset(r *http.Request) int {
	raw := r.URL.Query().Get("offset")
	if raw == "" {
		return 0
	}
	v, err := strconv.Atoi(raw)
	if err != nil || v < 0 {
		return 0
	}
	return v
}

func queryString(r *http.Request, name, def string) string {
	v := r.URL.Query().Get(name)
	if v == "" {
		return def
	}
	return v
}

func parseID(raw string) (int64, bool) {
	id, err := strconv.ParseInt(raw, 10, 64)
	if err != nil || id <= 0 {
		return 0, false
	}
	return id, true
}

func formatTimestamp(v any) string {
	switch t := v.(type) {
	case time.Time:
		return t.UTC().Format(time.RFC3339Nano)
	case string:
		return t
	case []byte:
		return string(t)
	case nil:
		return ""
	default:
		return fmt.Sprint(t)
	}
}

func (s *Server) responseTime(t time.Time) string {
	if s.db.Driver == "sqlite" {
		return t.UTC().Format(time.RFC3339)
	}
	return t.UTC().Format(time.RFC3339Nano)
}

func (s *Server) nowValue(t time.Time) any {
	return s.db.TimeValue(t)
}

func placeholderRange(d *db.DB, start, count int) string {
	parts := make([]string, count)
	for i := 0; i < count; i++ {
		parts[i] = d.Placeholder(start + i)
	}
	return strings.Join(parts, ", ")
}

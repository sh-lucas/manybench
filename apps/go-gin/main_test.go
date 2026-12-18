package main

import (
	"bytes"
	"crypto/sha256"
	"encoding/csv"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
)

type testEnv struct {
	app        *App
	router     http.Handler
	uploadDir  string
	mockServer *httptest.Server
	mockMu     sync.Mutex
	mockCalls  int
	lastDelay  string
}

func newTestEnv(t *testing.T) *testEnv {
	t.Helper()
	dir := t.TempDir()
	uploadDir := filepath.Join(dir, "uploads")
	dbPath := filepath.Join(dir, "test.db")

	env := &testEnv{uploadDir: uploadDir}
	env.mockServer = httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/authorize" {
			http.NotFound(w, r)
			return
		}
		env.mockMu.Lock()
		env.mockCalls++
		env.lastDelay = r.URL.Query().Get("delay_ms")
		call := env.mockCalls
		env.mockMu.Unlock()

		w.Header().Set("Content-Type", "application/json")
		fmt.Fprintf(w, `{"approved":true,"auth_code":"AUTH-%08d"}`, call)
	}))

	app, err := newApp(config{
		Port:        "0",
		Driver:      "sqlite",
		DatabaseURL: "sqlite://" + dbPath,
		UploadDir:   uploadDir,
		MockIOURL:   env.mockServer.URL + "/authorize",
		DBMaxConns:  25,
	})
	if err != nil {
		env.mockServer.Close()
		t.Fatalf("newApp: %v", err)
	}
	t.Cleanup(func() {
		app.Close()
		env.mockServer.Close()
	})
	env.app = app
	env.router = newRouter(app)

	seedSQL := []string{
		`INSERT INTO categories (id, slug, name, description, created_at) VALUES
			(1, 'electronics', 'Electronics', 'Curated catalog items in Electronics', '2026-01-01T00:00:00Z'),
			(2, 'books', 'Books', 'Curated catalog items in Books', '2026-01-01T01:00:00Z')`,
		`INSERT INTO users (id, email, name, region, tier, created_at) VALUES
			(1, 'user00001@example.test', 'User 00001', 'us-east', 'pro', '2026-01-01T00:00:00Z'),
			(2, 'user00002@example.test', 'User 00002', 'us-west', 'free', '2026-01-01T00:00:00Z')`,
		`INSERT INTO products (id, category_id, sku, name, description, price_cents, stock, status, created_at) VALUES
			(1, 1, 'SKU-000001', 'Quantum Keyboard', 'waterproof bluetooth gadget with mechanical switches', 1000, 10, 'active', '2026-01-01T00:00:00Z'),
			(2, 1, 'SKU-000002', 'Wireless Mouse', 'ergonomic optical mouse for daily reliability', 500, 5, 'active', '2026-01-01T00:00:00Z'),
			(3, 2, 'SKU-000003', 'Paperback Novel', 'fiction book printed on recycled paper', 700, 20, 'active', '2026-01-01T00:00:00Z')`,
		`INSERT INTO orders (id, user_id, product_id, quantity, total_cents, status, notes, created_at) VALUES
			(1, 1, 1, 2, 2000, 'confirmed', 'seed-order-1', '2026-01-02T00:00:00Z'),
			(2, 1, 1, 1, 1000, 'shipped', 'seed-order-2', '2026-01-03T00:00:00Z'),
			(3, 1, 2, 3, 1500, 'confirmed', 'seed-order-3', '2026-01-04T00:00:00Z'),
			(4, 2, 1, 1, 1000, 'confirmed', 'seed-order-4', '2026-01-05T00:00:00Z')`,
	}
	for _, q := range seedSQL {
		if _, err := app.writeDB().ExecContext(t.Context(), q); err != nil {
			t.Fatalf("seed: %v", err)
		}
	}
	return env
}

func (e *testEnv) do(t *testing.T, method, path, contentType string, body []byte, headers map[string]string) *httptest.ResponseRecorder {
	t.Helper()
	req := httptest.NewRequest(method, path, bytes.NewReader(body))
	if contentType != "" {
		req.Header.Set("Content-Type", contentType)
	}
	for k, v := range headers {
		req.Header.Set(k, v)
	}
	rr := httptest.NewRecorder()
	e.router.ServeHTTP(rr, req)
	return rr
}

func decodeMap(t *testing.T, rr *httptest.ResponseRecorder) map[string]any {
	t.Helper()
	var m map[string]any
	if err := json.Unmarshal(rr.Body.Bytes(), &m); err != nil {
		t.Fatalf("invalid JSON %q: %v", rr.Body.String(), err)
	}
	return m
}

func TestHealth(t *testing.T) {
	env := newTestEnv(t)
	rr := env.do(t, http.MethodGet, "/health", "", nil, nil)
	if rr.Code != http.StatusOK {
		t.Fatalf("health status=%d body=%s", rr.Code, rr.Body.String())
	}
	m := decodeMap(t, rr)
	if m["status"] != "ok" || m["stack"] != "go-gin" || m["db"] != "sqlite" {
		t.Fatalf("unexpected health payload: %v", m)
	}
	if ct := rr.Header().Get("Content-Type"); !strings.Contains(ct, "application/json") {
		t.Fatalf("health content-type=%q", ct)
	}
}

func TestProductsCRUDAndSearch(t *testing.T) {
	env := newTestEnv(t)

	// GET single
	rr := env.do(t, http.MethodGet, "/api/products/1", "", nil, nil)
	if rr.Code != http.StatusOK {
		t.Fatalf("get product status=%d body=%s", rr.Code, rr.Body.String())
	}
	m := decodeMap(t, rr)
	if m["sku"] != "SKU-000001" || m["name"] != "Quantum Keyboard" || m["created_at"] == "" {
		t.Fatalf("unexpected product: %v", m)
	}
	// GET missing
	rr = env.do(t, http.MethodGet, "/api/products/99999", "", nil, nil)
	if rr.Code != http.StatusNotFound {
		t.Fatalf("missing product status=%d", rr.Code)
	}

	// List
	rr = env.do(t, http.MethodGet, "/api/products?limit=2&offset=1", "", nil, nil)
	if rr.Code != http.StatusOK {
		t.Fatalf("list status=%d body=%s", rr.Code, rr.Body.String())
	}
	var list struct {
		Items  []Product `json:"items"`
		Limit  int       `json:"limit"`
		Offset int       `json:"offset"`
	}
	if err := json.Unmarshal(rr.Body.Bytes(), &list); err != nil {
		t.Fatalf("list decode: %v", err)
	}
	if len(list.Items) != 2 || list.Limit != 2 || list.Offset != 1 || list.Items[0].ID != 2 || list.Items[1].ID != 3 {
		t.Fatalf("unexpected list: %+v", list)
	}

	// Create
	createBody := []byte(`{"category_id":1,"sku":"SKU-TEST-1","name":"Zephyr Test Widget","description":"synthetic quantum gadget for tests","price_cents":2500,"stock":100,"status":"active"}`)
	rr = env.do(t, http.MethodPost, "/api/products", "application/json", createBody, nil)
	if rr.Code != http.StatusCreated {
		t.Fatalf("create status=%d body=%s", rr.Code, rr.Body.String())
	}
	var created Product
	if err := json.Unmarshal(rr.Body.Bytes(), &created); err != nil || created.ID == 0 {
		t.Fatalf("create response invalid: %s", rr.Body.String())
	}
	if created.SKU != "SKU-TEST-1" || created.PriceCents != 2500 || created.CreatedAt == "" {
		t.Fatalf("unexpected created product: %+v", created)
	}

	// Search (FTS trigger should index newly inserted product)
	rr = env.do(t, http.MethodGet, "/api/products/search?q=zephyr&limit=10", "", nil, nil)
	if rr.Code != http.StatusOK {
		t.Fatalf("search status=%d body=%s", rr.Code, rr.Body.String())
	}
	var search struct {
		Items []Product `json:"items"`
		Query string    `json:"query"`
		Count int       `json:"count"`
	}
	if err := json.Unmarshal(rr.Body.Bytes(), &search); err != nil {
		t.Fatalf("search decode: %v", err)
	}
	if search.Count != len(search.Items) || search.Count != 1 || search.Query != "zephyr" || search.Items[0].ID != created.ID {
		t.Fatalf("unexpected search result: %+v", search)
	}

	// Search seeded term
	rr = env.do(t, http.MethodGet, "/api/products/search?q=quantum%20keyboard&limit=10", "", nil, nil)
	if rr.Code != http.StatusOK {
		t.Fatalf("search2 status=%d body=%s", rr.Code, rr.Body.String())
	}
	if err := json.Unmarshal(rr.Body.Bytes(), &search); err != nil || search.Count == 0 {
		t.Fatalf("expected seeded FTS results: %s", rr.Body.String())
	}

	// Empty and punctuation queries
	rr = env.do(t, http.MethodGet, "/api/products/search?q=", "", nil, nil)
	if rr.Code != http.StatusBadRequest {
		t.Fatalf("empty q status=%d", rr.Code)
	}
	rr = env.do(t, http.MethodGet, "/api/products/search?q=%21%21%3F%3F", "", nil, nil)
	if rr.Code != http.StatusOK {
		t.Fatalf("punctuation q status=%d body=%s", rr.Code, rr.Body.String())
	}

	// Update
	updateBody := []byte(`{"name":"Zephyr Widget v2","description":"updated synthetic gadget","price_cents":2999,"stock":50,"status":"active"}`)
	rr = env.do(t, http.MethodPut, fmt.Sprintf("/api/products/%d", created.ID), "application/json", updateBody, nil)
	if rr.Code != http.StatusOK {
		t.Fatalf("update status=%d body=%s", rr.Code, rr.Body.String())
	}
	var updated Product
	if err := json.Unmarshal(rr.Body.Bytes(), &updated); err != nil {
		t.Fatalf("update decode: %v", err)
	}
	if updated.Name != "Zephyr Widget v2" || updated.PriceCents != 2999 || updated.Stock != 50 {
		t.Fatalf("unexpected updated product: %+v", updated)
	}
	rr = env.do(t, http.MethodPut, "/api/products/99999", "application/json", updateBody, nil)
	if rr.Code != http.StatusNotFound {
		t.Fatalf("update missing status=%d", rr.Code)
	}

	// Delete
	rr = env.do(t, http.MethodDelete, fmt.Sprintf("/api/products/%d", created.ID), "", nil, nil)
	if rr.Code != http.StatusNoContent {
		t.Fatalf("delete status=%d body=%s", rr.Code, rr.Body.String())
	}
	rr = env.do(t, http.MethodGet, fmt.Sprintf("/api/products/%d", created.ID), "", nil, nil)
	if rr.Code != http.StatusNotFound {
		t.Fatalf("get deleted status=%d", rr.Code)
	}
	rr = env.do(t, http.MethodDelete, fmt.Sprintf("/api/products/%d", created.ID), "", nil, nil)
	if rr.Code != http.StatusNotFound {
		t.Fatalf("delete missing status=%d", rr.Code)
	}
}

func TestOrdersTransactional(t *testing.T) {
	env := newTestEnv(t)

	rr := env.do(t, http.MethodPost, "/api/orders", "application/json",
		[]byte(`{"user_id":1,"product_id":1,"quantity":3,"notes":"bench"}`), nil)
	if rr.Code != http.StatusCreated {
		t.Fatalf("create order status=%d body=%s", rr.Code, rr.Body.String())
	}
	var order Order
	if err := json.Unmarshal(rr.Body.Bytes(), &order); err != nil {
		t.Fatalf("order decode: %v", err)
	}
	if order.ID == 0 || order.TotalCents != 3000 || order.Status != "confirmed" || order.Notes != "bench" {
		t.Fatalf("unexpected order: %+v", order)
	}

	// Stock decremented atomically (initial 10, bought 3 -> 7)
	rr = env.do(t, http.MethodGet, "/api/products/1", "", nil, nil)
	var p Product
	_ = json.Unmarshal(rr.Body.Bytes(), &p)
	if p.Stock != 7 {
		t.Fatalf("stock expected 7, got %d", p.Stock)
	}

	// Insufficient stock -> 409, stock unchanged
	rr = env.do(t, http.MethodPost, "/api/orders", "application/json",
		[]byte(`{"user_id":1,"product_id":1,"quantity":100,"notes":"too many"}`), nil)
	if rr.Code != http.StatusConflict {
		t.Fatalf("insufficient stock status=%d body=%s", rr.Code, rr.Body.String())
	}
	rr = env.do(t, http.MethodGet, "/api/products/1", "", nil, nil)
	_ = json.Unmarshal(rr.Body.Bytes(), &p)
	if p.Stock != 7 {
		t.Fatalf("stock changed on conflict: %d", p.Stock)
	}

	// Missing product -> 404
	rr = env.do(t, http.MethodPost, "/api/orders", "application/json",
		[]byte(`{"user_id":1,"product_id":99999,"quantity":1,"notes":"missing"}`), nil)
	if rr.Code != http.StatusNotFound {
		t.Fatalf("missing product order status=%d body=%s", rr.Code, rr.Body.String())
	}
	// Invalid quantity -> 400
	rr = env.do(t, http.MethodPost, "/api/orders", "application/json",
		[]byte(`{"user_id":1,"product_id":1,"quantity":0}`), nil)
	if rr.Code != http.StatusBadRequest {
		t.Fatalf("quantity 0 status=%d", rr.Code)
	}
}

func TestOrdersWithIO(t *testing.T) {
	env := newTestEnv(t)

	rr := env.do(t, http.MethodPost, "/api/orders/with-io", "application/json",
		[]byte(`{"user_id":1,"product_id":2,"quantity":2,"delay_ms":5}`), nil)
	if rr.Code != http.StatusCreated {
		t.Fatalf("with-io status=%d body=%s", rr.Code, rr.Body.String())
	}
	var order Order
	if err := json.Unmarshal(rr.Body.Bytes(), &order); err != nil {
		t.Fatalf("with-io decode: %v", err)
	}
	if order.TotalCents != 1000 || order.Notes != "auth:AUTH-00000001" || order.Status != "confirmed" {
		t.Fatalf("unexpected with-io order: %+v", order)
	}
	env.mockMu.Lock()
	if env.lastDelay != "5" || env.mockCalls != 1 {
		t.Fatalf("mock io delay=%q calls=%d", env.lastDelay, env.mockCalls)
	}
	env.mockMu.Unlock()

	// Stock decremented (5 -> 3)
	rr = env.do(t, http.MethodGet, "/api/products/2", "", nil, nil)
	var p Product
	_ = json.Unmarshal(rr.Body.Bytes(), &p)
	if p.Stock != 3 {
		t.Fatalf("stock expected 3, got %d", p.Stock)
	}

	// Default delay_ms=25 and clamping to 5000
	rr = env.do(t, http.MethodPost, "/api/orders/with-io", "application/json",
		[]byte(`{"user_id":1,"product_id":2,"quantity":1}`), nil)
	if rr.Code != http.StatusCreated {
		t.Fatalf("with-io default status=%d body=%s", rr.Code, rr.Body.String())
	}
	env.mockMu.Lock()
	if env.lastDelay != "25" {
		t.Fatalf("expected default delay 25, got %q", env.lastDelay)
	}
	env.mockMu.Unlock()

	rr = env.do(t, http.MethodPost, "/api/orders/with-io", "application/json",
		[]byte(`{"user_id":1,"product_id":2,"quantity":1,"delay_ms":99999}`), nil)
	if rr.Code != http.StatusCreated {
		t.Fatalf("with-io clamp status=%d body=%s", rr.Code, rr.Body.String())
	}
	env.mockMu.Lock()
	if env.lastDelay != "5000" {
		t.Fatalf("expected clamped delay 5000, got %q", env.lastDelay)
	}
	callsBefore := env.mockCalls
	env.mockMu.Unlock()

	// Missing product should fail before calling mock IO and leave stock intact.
	rr = env.do(t, http.MethodPost, "/api/orders/with-io", "application/json",
		[]byte(`{"user_id":1,"product_id":99999,"quantity":1,"delay_ms":1}`), nil)
	if rr.Code != http.StatusNotFound {
		t.Fatalf("with-io missing product status=%d", rr.Code)
	}
	env.mockMu.Lock()
	if env.mockCalls != callsBefore {
		t.Fatalf("mock IO called for missing product")
	}
	env.mockMu.Unlock()
}

func TestOrderReport(t *testing.T) {
	env := newTestEnv(t)
	rr := env.do(t, http.MethodGet, "/api/reports/orders?region=us-east&category_slug=electronics&status=confirmed&limit=20&offset=0", "", nil, nil)
	if rr.Code != http.StatusOK {
		t.Fatalf("report status=%d body=%s", rr.Code, rr.Body.String())
	}
	var res struct {
		Items  []ReportItem `json:"items"`
		Count  int          `json:"count"`
		Limit  int          `json:"limit"`
		Offset int          `json:"offset"`
	}
	if err := json.Unmarshal(rr.Body.Bytes(), &res); err != nil {
		t.Fatalf("report decode: %v", err)
	}
	if len(res.Items) != 2 || res.Count != 2 || res.Limit != 20 || res.Offset != 0 {
		t.Fatalf("unexpected report envelope: %+v", res)
	}
	if res.Items[0].ProductPriceCents != 1000 || res.Items[1].ProductPriceCents != 500 {
		t.Fatalf("report not sorted by price desc: %+v", res.Items)
	}
	for _, it := range res.Items {
		if it.UserRegion != "us-east" || it.CategorySlug != "electronics" || it.Status != "confirmed" || it.OrderCreatedAt == "" {
			t.Fatalf("report filter/field mismatch: %+v", it)
		}
	}
	if res.Items[0].UserID != 1 || res.Items[0].ProductSKU != "SKU-000001" || res.Items[0].CategoryID != 1 {
		t.Fatalf("report join fields mismatch: %+v", res.Items[0])
	}

	// Status filter shipped returns the one shipped order.
	rr = env.do(t, http.MethodGet, "/api/reports/orders?region=us-east&category_slug=electronics&status=shipped&limit=50&offset=0", "", nil, nil)
	if rr.Code != http.StatusOK {
		t.Fatalf("report shipped status=%d", rr.Code)
	}
	if err := json.Unmarshal(rr.Body.Bytes(), &res); err != nil {
		t.Fatalf("report2 decode: %v", err)
	}
	if res.Count != 1 || res.Items[0].OrderID != 2 || res.Items[0].Status != "shipped" {
		t.Fatalf("unexpected shipped report: %+v", res)
	}
}

func TestCSVExport(t *testing.T) {
	env := newTestEnv(t)
	rr := env.do(t, http.MethodGet, "/api/exports/orders.csv?limit=10", "", nil, nil)
	if rr.Code != http.StatusOK {
		t.Fatalf("csv status=%d body=%s", rr.Code, rr.Body.String())
	}
	if ct := rr.Header().Get("Content-Type"); !strings.Contains(ct, "text/csv") {
		t.Fatalf("csv content-type=%q", ct)
	}
	if cd := rr.Header().Get("Content-Disposition"); !strings.Contains(cd, `attachment`) || !strings.Contains(cd, `orders.csv`) {
		t.Fatalf("csv content-disposition=%q", cd)
	}
	records, err := csv.NewReader(strings.NewReader(rr.Body.String())).ReadAll()
	if err != nil {
		t.Fatalf("csv parse: %v", err)
	}
	if len(records) != 5 {
		t.Fatalf("expected header + 4 rows, got %d", len(records))
	}
	wantHeader := []string{"order_id", "user_email", "user_region", "category_slug", "product_sku", "product_name", "quantity", "total_cents", "status", "created_at"}
	if strings.Join(records[0], ",") != strings.Join(wantHeader, ",") {
		t.Fatalf("unexpected header: %v", records[0])
	}
	if records[1][0] != "1" || records[1][1] != "user00001@example.test" || records[1][2] != "us-east" || records[1][3] != "electronics" || records[1][4] != "SKU-000001" {
		t.Fatalf("unexpected first row: %v", records[1])
	}
	// Ordered by o.id ASC
	for i := 1; i < len(records); i++ {
		if records[i][0] != fmt.Sprintf("%d", i) {
			t.Fatalf("csv not ordered by id asc: %v", records[i])
		}
	}

	// Limit is honored.
	rr = env.do(t, http.MethodGet, "/api/exports/orders.csv?limit=2", "", nil, nil)
	records, err = csv.NewReader(strings.NewReader(rr.Body.String())).ReadAll()
	if err != nil || len(records) != 3 {
		t.Fatalf("limited csv parse err=%v rows=%d", err, len(records))
	}
}

func TestUploads(t *testing.T) {
	env := newTestEnv(t)
	payload := bytes.Repeat([]byte{0x89, 'P', 'N', 'G', 1, 2, 3, 4}, 4096)
	sum := sha256.Sum256(payload)
	wantHash := hex.EncodeToString(sum[:])

	rr := env.do(t, http.MethodPost, "/api/uploads", "image/png", payload, map[string]string{"X-Filename": "verify.png"})
	if rr.Code != http.StatusCreated {
		t.Fatalf("upload status=%d body=%s", rr.Code, rr.Body.String())
	}
	var up struct {
		ID          int64  `json:"id"`
		Filename    string `json:"filename"`
		ContentType string `json:"content_type"`
		SizeBytes   int64  `json:"size_bytes"`
		SHA256      string `json:"sha256"`
	}
	if err := json.Unmarshal(rr.Body.Bytes(), &up); err != nil {
		t.Fatalf("upload decode: %v", err)
	}
	if up.ID == 0 || up.Filename != "verify.png" || up.ContentType != "image/png" || up.SizeBytes != int64(len(payload)) || up.SHA256 != wantHash {
		t.Fatalf("unexpected upload response: %+v", up)
	}

	// Verify file on disk matches payload.
	var storagePath string
	if err := env.app.writeDB().QueryRow("SELECT storage_path FROM media_files WHERE id = ?", up.ID).Scan(&storagePath); err != nil {
		t.Fatalf("query storage_path: %v", err)
	}
	if !strings.HasPrefix(storagePath, env.uploadDir) {
		t.Fatalf("storage path %q outside upload dir %q", storagePath, env.uploadDir)
	}
	onDisk, err := os.ReadFile(storagePath)
	if err != nil || !bytes.Equal(onDisk, payload) {
		t.Fatalf("stored upload mismatch err=%v len=%d", err, len(onDisk))
	}

	// Delete upload -> 204, file and row removed.
	rr = env.do(t, http.MethodDelete, fmt.Sprintf("/api/uploads/%d", up.ID), "", nil, nil)
	if rr.Code != http.StatusNoContent {
		t.Fatalf("delete upload status=%d body=%s", rr.Code, rr.Body.String())
	}
	if _, err := os.Stat(storagePath); !os.IsNotExist(err) {
		t.Fatalf("file still exists after delete: %v", err)
	}
	var count int
	if err := env.app.writeDB().QueryRow("SELECT COUNT(*) FROM media_files WHERE id = ?", up.ID).Scan(&count); err != nil || count != 0 {
		t.Fatalf("media row still exists count=%d err=%v", count, err)
	}
	rr = env.do(t, http.MethodDelete, fmt.Sprintf("/api/uploads/%d", up.ID), "", nil, nil)
	if rr.Code != http.StatusNotFound {
		t.Fatalf("delete missing upload status=%d", rr.Code)
	}

	// Default filename and content type.
	rr = env.do(t, http.MethodPost, "/api/uploads", "application/octet-stream", []byte("abc"), nil)
	if rr.Code != http.StatusCreated {
		t.Fatalf("upload default status=%d body=%s", rr.Code, rr.Body.String())
	}
	var up2 struct {
		Filename    string `json:"filename"`
		ContentType string `json:"content_type"`
	}
	_ = json.Unmarshal(rr.Body.Bytes(), &up2)
	if up2.Filename != "upload.bin" || up2.ContentType != "application/octet-stream" {
		t.Fatalf("unexpected defaults: %+v", up2)
	}

	// Oversize upload rejected with 413.
	oversize := bytes.Repeat([]byte{0xAA}, maxUploadBytes+1)
	rr = env.do(t, http.MethodPost, "/api/uploads", "application/octet-stream", oversize, nil)
	if rr.Code != http.StatusRequestEntityTooLarge {
		t.Fatalf("oversize upload status=%d", rr.Code)
	}
}

func TestSQLitePragmasAndPools(t *testing.T) {
	env := newTestEnv(t)
	if got := env.app.writeDB().Stats().MaxOpenConnections; got != 1 {
		t.Fatalf("sqlite writer MaxOpenConns=%d want 1", got)
	}
	if got := env.app.readDB().Stats().MaxOpenConnections; got != 8 {
		t.Fatalf("sqlite reader MaxOpenConns=%d want 8", got)
	}
	var journal string
	if err := env.app.readDB().QueryRow("PRAGMA journal_mode").Scan(&journal); err != nil {
		t.Fatalf("pragma journal_mode: %v", err)
	}
	if strings.ToLower(journal) != "wal" {
		t.Fatalf("journal_mode=%q want wal", journal)
	}
	var fk int
	if err := env.app.readDB().QueryRow("PRAGMA foreign_keys").Scan(&fk); err != nil || fk != 1 {
		t.Fatalf("foreign_keys=%d err=%v", fk, err)
	}
	var busy int
	if err := env.app.readDB().QueryRow("PRAGMA busy_timeout").Scan(&busy); err != nil || busy != 5000 {
		t.Fatalf("busy_timeout=%d err=%v", busy, err)
	}
	var tempStore int
	if err := env.app.readDB().QueryRow("PRAGMA temp_store").Scan(&tempStore); err != nil || tempStore != 2 {
		t.Fatalf("temp_store=%d err=%v", tempStore, err)
	}
}

func TestConcurrentOrders(t *testing.T) {
	env := newTestEnv(t)
	// Product 2 has stock 5; issue 20 concurrent quantity=1 orders.
	// Exactly 5 must succeed and the rest must get 409, with final stock 0.
	const workers = 20
	var wg sync.WaitGroup
	results := make(chan int, workers)
	start := make(chan struct{})
	for i := 0; i < workers; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			<-start
			body := []byte(`{"user_id":1,"product_id":2,"quantity":1,"notes":"concurrent"}`)
			req := httptest.NewRequest(http.MethodPost, "/api/orders", bytes.NewReader(body))
			req.Header.Set("Content-Type", "application/json")
			rr := httptest.NewRecorder()
			env.router.ServeHTTP(rr, req)
			results <- rr.Code
		}()
	}
	close(start)
	wg.Wait()
	close(results)

	okCount, conflictCount := 0, 0
	for code := range results {
		switch code {
		case http.StatusCreated:
			okCount++
		case http.StatusConflict:
			conflictCount++
		default:
			t.Fatalf("unexpected status %d", code)
		}
	}
	if okCount != 5 || conflictCount != workers-5 {
		t.Fatalf("ok=%d conflict=%d want 5/%d", okCount, conflictCount, workers-5)
	}
	rr := env.do(t, http.MethodGet, "/api/products/2", "", nil, nil)
	var p Product
	_ = json.Unmarshal(rr.Body.Bytes(), &p)
	if p.Stock != 0 {
		t.Fatalf("final stock=%d want 0", p.Stock)
	}
}

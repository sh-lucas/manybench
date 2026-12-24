package handlers_test

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/csv"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"manybench-go-stdlib/internal/db"
	"manybench-go-stdlib/internal/handlers"
)

type testEnv struct {
	t          *testing.T
	db         *db.DB
	api        *httptest.Server
	uploadDir  string
	mockURL    string
	mockStatus atomic.Int32
	mockCalls  atomic.Int32
	lastDelay  atomic.Int64
}

func newTestEnv(t *testing.T) *testEnv {
	t.Helper()
	dir := t.TempDir()
	dbPath := filepath.Join(dir, "manybench-test.db")

	ctx := context.Background()
	database, err := db.Open(ctx, db.Options{
		Driver:   "sqlite",
		URL:      "sqlite://" + dbPath,
		MaxConns: 25,
	})
	if err != nil {
		t.Fatalf("open test db: %v", err)
	}
	t.Cleanup(func() { _ = database.Close() })

	env := &testEnv{
		t:         t,
		db:        database,
		uploadDir: filepath.Join(dir, "uploads"),
	}
	env.mockStatus.Store(http.StatusOK)

	var authSeq atomic.Int64
	mock := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/authorize" {
			http.NotFound(w, r)
			return
		}
		env.mockCalls.Add(1)
		if status := int(env.mockStatus.Load()); status != http.StatusOK {
			w.WriteHeader(status)
			fmt.Fprintf(w, `{"error":"mock failure"}`)
			return
		}
		delay := 25
		if raw := r.URL.Query().Get("delay_ms"); raw != "" {
			if v, err := fmt.Sscanf(raw, "%d", &delay); err != nil || v != 1 {
				delay = 25
			}
		}
		if delay < 0 {
			delay = 0
		}
		env.lastDelay.Store(int64(delay))
		if delay > 0 {
			timer := time.NewTimer(time.Duration(delay) * time.Millisecond)
			select {
			case <-timer.C:
			case <-r.Context().Done():
				timer.Stop()
				return
			}
		}
		seq := authSeq.Add(1)
		w.Header().Set("Content-Type", "application/json")
		fmt.Fprintf(w, `{"approved":true,"auth_code":"AUTH-%08d"}`, seq)
	}))
	t.Cleanup(mock.Close)
	env.mockURL = mock.URL + "/authorize"

	app := handlers.New(database, env.uploadDir, env.mockURL)
	api := httptest.NewServer(app.Routes())
	t.Cleanup(api.Close)
	env.api = api

	seedTestData(t, database)
	return env
}

func seedTestData(t *testing.T, database *db.DB) {
	t.Helper()
	ctx := context.Background()
	stmts := []struct {
		query string
		args  []any
	}{
		{
			query: `INSERT INTO categories (id, slug, name, description, created_at) VALUES
				(1, 'electronics', 'Electronics', 'Curated electronics', '2026-01-01T00:00:00Z'),
				(2, 'books', 'Books', 'Curated books', '2026-01-01T01:00:00Z')`,
		},
		{
			query: `INSERT INTO users (id, email, name, region, tier, created_at) VALUES
				(1, 'user1@example.test', 'User One', 'us-east', 'pro', '2026-01-01T00:00:00Z'),
				(2, 'user2@example.test', 'User Two', 'eu-west', 'free', '2026-01-01T00:00:00Z')`,
		},
		{
			query: `INSERT INTO products
				(id, category_id, sku, name, description, price_cents, stock, status, created_at) VALUES
				(1, 1, 'SKU-000001', 'Quantum Wireless Keyboard',
				 'Mechanical keyboard with wireless bluetooth and quiet switches',
				 1999, 10, 'active', '2026-01-01T00:00:00Z'),
				(2, 1, 'SKU-000002', 'Ceramic Thermos',
				 'Insulated ceramic thermos for hot coffee and tea',
				 5000, 3, 'active', '2026-01-01T00:00:00Z'),
				(3, 2, 'SKU-000003', 'Dialectics of Computing',
				 'A dense book about systems and software',
				 2500, 7, 'active', '2026-01-01T00:00:00Z')`,
		},
		{
			query: `INSERT INTO orders
				(id, user_id, product_id, quantity, total_cents, status, notes, created_at) VALUES
				(1, 1, 1, 2, 3998, 'confirmed', 'seed-order-1', '2026-01-02T00:00:00Z'),
				(2, 1, 2, 1, 5000, 'confirmed', 'seed-order-2', '2026-01-03T00:00:00Z'),
				(3, 2, 1, 1, 1999, 'confirmed', 'seed-order-3', '2026-01-03T00:00:00Z'),
				(4, 1, 1, 3, 5997, 'confirmed', 'seed-order-4', '2026-01-04T00:00:00Z')`,
		},
	}
	for _, stmt := range stmts {
		if _, err := database.Writer.ExecContext(ctx, stmt.query, stmt.args...); err != nil {
			t.Fatalf("seed db: %v", err)
		}
	}
}

func (e *testEnv) do(method, path string, body []byte, headers map[string]string) (*http.Response, []byte) {
	e.t.Helper()
	var reader io.Reader
	if body != nil {
		reader = bytes.NewReader(body)
	}
	req, err := http.NewRequest(method, e.api.URL+path, reader)
	if err != nil {
		e.t.Fatalf("new request: %v", err)
	}
	for k, v := range headers {
		req.Header.Set(k, v)
	}
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		e.t.Fatalf("%s %s: %v", method, path, err)
	}
	defer resp.Body.Close()
	data, err := io.ReadAll(resp.Body)
	if err != nil {
		e.t.Fatalf("read body: %v", err)
	}
	return resp, data
}

func decodeBody[T any](t *testing.T, body []byte) T {
	t.Helper()
	var out T
	if err := json.Unmarshal(body, &out); err != nil {
		t.Fatalf("decode json %q: %v", string(body), err)
	}
	return out
}

func TestHealth(t *testing.T) {
	env := newTestEnv(t)
	resp, body := env.do("GET", "/health", nil, nil)
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("status=%d body=%s", resp.StatusCode, body)
	}
	if ct := resp.Header.Get("Content-Type"); !strings.Contains(ct, "application/json") {
		t.Fatalf("Content-Type=%q", ct)
	}
	got := decodeBody[map[string]any](t, body)
	if got["status"] != "ok" || got["stack"] != "go-stdlib" || got["db"] != "sqlite" {
		t.Fatalf("unexpected health response: %s", body)
	}
}

func TestProductCRUD(t *testing.T) {
	env := newTestEnv(t)

	// Get seeded product.
	resp, body := env.do("GET", "/api/products/1", nil, nil)
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("get product status=%d body=%s", resp.StatusCode, body)
	}
	p := decodeBody[handlers.Product](t, body)
	if p.ID != 1 || p.SKU != "SKU-000001" || p.PriceCents != 1999 || p.Stock != 10 || p.Status != "active" {
		t.Fatalf("unexpected product: %+v", p)
	}
	if p.CreatedAt == "" {
		t.Fatal("created_at should not be empty")
	}

	// Paginated list.
	resp, body = env.do("GET", "/api/products?limit=2&offset=1", nil, nil)
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("list status=%d body=%s", resp.StatusCode, body)
	}
	list := decodeBody[struct {
		Items  []handlers.Product `json:"items"`
		Limit  int                `json:"limit"`
		Offset int                `json:"offset"`
	}](t, body)
	if len(list.Items) != 2 || list.Items[0].ID != 2 || list.Items[1].ID != 3 || list.Limit != 2 || list.Offset != 1 {
		t.Fatalf("unexpected list: %+v", list)
	}

	// Limit is capped at 100.
	resp, body = env.do("GET", "/api/products?limit=500", nil, nil)
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("capped list status=%d body=%s", resp.StatusCode, body)
	}
	capped := decodeBody[struct {
		Limit int `json:"limit"`
	}](t, body)
	if capped.Limit != 100 {
		t.Fatalf("expected max limit 100, got %d", capped.Limit)
	}

	// Create.
	createBody := []byte(`{"category_id":1,"sku":"SKU-NEW-1","name":"Widget","description":"Desc","price_cents":2500,"stock":100,"status":"active"}`)
	resp, body = env.do("POST", "/api/products", createBody, map[string]string{"Content-Type": "application/json"})
	if resp.StatusCode != http.StatusCreated {
		t.Fatalf("create status=%d body=%s", resp.StatusCode, body)
	}
	created := decodeBody[handlers.Product](t, body)
	if created.ID == 0 || created.SKU != "SKU-NEW-1" || created.Name != "Widget" || created.PriceCents != 2500 || created.CreatedAt == "" {
		t.Fatalf("unexpected created product: %+v", created)
	}

	// Update.
	updateBody := []byte(`{"name":"Widget 2","description":"Updated","price_cents":2999,"stock":50,"status":"active"}`)
	resp, body = env.do("PUT", fmt.Sprintf("/api/products/%d", created.ID), updateBody, map[string]string{"Content-Type": "application/json"})
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("update status=%d body=%s", resp.StatusCode, body)
	}
	updated := decodeBody[handlers.Product](t, body)
	if updated.ID != created.ID || updated.Name != "Widget 2" || updated.Description != "Updated" || updated.PriceCents != 2999 || updated.Stock != 50 {
		t.Fatalf("unexpected updated product: %+v", updated)
	}

	// Delete.
	resp, body = env.do("DELETE", fmt.Sprintf("/api/products/%d", created.ID), nil, nil)
	if resp.StatusCode != http.StatusNoContent {
		t.Fatalf("delete status=%d body=%s", resp.StatusCode, body)
	}
	resp, _ = env.do("GET", fmt.Sprintf("/api/products/%d", created.ID), nil, nil)
	if resp.StatusCode != http.StatusNotFound {
		t.Fatalf("expected 404 after delete, got %d", resp.StatusCode)
	}
	resp, _ = env.do("DELETE", fmt.Sprintf("/api/products/%d", created.ID), nil, nil)
	if resp.StatusCode != http.StatusNotFound {
		t.Fatalf("expected 404 deleting missing product, got %d", resp.StatusCode)
	}
	resp, _ = env.do("PUT", "/api/products/999999", updateBody, map[string]string{"Content-Type": "application/json"})
	if resp.StatusCode != http.StatusNotFound {
		t.Fatalf("expected 404 updating missing product, got %d", resp.StatusCode)
	}
	resp, _ = env.do("POST", "/api/products", []byte(`{bad json`), map[string]string{"Content-Type": "application/json"})
	if resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("expected 400 for invalid JSON, got %d", resp.StatusCode)
	}
}

func TestProductSearch(t *testing.T) {
	env := newTestEnv(t)

	resp, body := env.do("GET", "/api/products/search?q=quantum%20keyboard&limit=10", nil, nil)
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("search status=%d body=%s", resp.StatusCode, body)
	}
	result := decodeBody[struct {
		Items []handlers.Product `json:"items"`
		Query string             `json:"query"`
		Count int                `json:"count"`
	}](t, body)
	if result.Count != len(result.Items) || len(result.Items) == 0 {
		t.Fatalf("unexpected search results: %s", body)
	}
	if result.Query != "quantum keyboard" {
		t.Fatalf("query echo=%q", result.Query)
	}
	found := false
	for _, item := range result.Items {
		if item.ID == 1 {
			found = true
		}
	}
	if !found {
		t.Fatalf("expected product 1 in search results: %+v", result.Items)
	}

	// Punctuation must not cause an FTS5 syntax error.
	resp, body = env.do("GET", "/api/products/search?q=quantum%2C%20keyboard%21&limit=5", nil, nil)
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("punctuation search status=%d body=%s", resp.StatusCode, body)
	}
	punct := decodeBody[struct {
		Items []handlers.Product `json:"items"`
		Count int                `json:"count"`
	}](t, body)
	if punct.Count == 0 {
		t.Fatalf("expected punctuation query to still match: %s", body)
	}

	// Only-punctuation query must be safe and return no results.
	resp, body = env.do("GET", "/api/products/search?q=...%21%21", nil, nil)
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("punctuation-only search status=%d body=%s", resp.StatusCode, body)
	}
	emptyPunct := decodeBody[struct {
		Items []handlers.Product `json:"items"`
		Count int                `json:"count"`
	}](t, body)
	if emptyPunct.Count != 0 || len(emptyPunct.Items) != 0 {
		t.Fatalf("expected no results for punctuation-only query: %s", body)
	}

	resp, _ = env.do("GET", "/api/products/search?q=", nil, nil)
	if resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("expected 400 for empty q, got %d", resp.StatusCode)
	}
	resp, _ = env.do("GET", "/api/products/search?q=%20%20", nil, nil)
	if resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("expected 400 for blank q, got %d", resp.StatusCode)
	}
}

func TestOrdersTransaction(t *testing.T) {
	env := newTestEnv(t)

	orderBody := []byte(`{"user_id":1,"product_id":1,"quantity":2,"notes":"bench-order"}`)
	resp, body := env.do("POST", "/api/orders", orderBody, map[string]string{"Content-Type": "application/json"})
	if resp.StatusCode != http.StatusCreated {
		t.Fatalf("create order status=%d body=%s", resp.StatusCode, body)
	}
	order := decodeBody[handlers.Order](t, body)
	if order.ID == 0 || order.UserID != 1 || order.ProductID != 1 || order.Quantity != 2 ||
		order.TotalCents != 3998 || order.Status != "confirmed" || order.Notes != "bench-order" || order.CreatedAt == "" {
		t.Fatalf("unexpected order: %+v", order)
	}

	_, productBody := env.do("GET", "/api/products/1", nil, nil)
	product := decodeBody[handlers.Product](t, productBody)
	if product.Stock != 8 {
		t.Fatalf("expected stock 8 after order, got %d", product.Stock)
	}

	// Insufficient stock rolls back without changing stock.
	resp, _ = env.do("POST", "/api/orders", []byte(`{"user_id":1,"product_id":2,"quantity":99}`), map[string]string{"Content-Type": "application/json"})
	if resp.StatusCode != http.StatusConflict {
		t.Fatalf("expected 409 for insufficient stock, got %d", resp.StatusCode)
	}
	_, productBody = env.do("GET", "/api/products/2", nil, nil)
	if decodeBody[handlers.Product](t, productBody).Stock != 3 {
		t.Fatal("stock changed on failed transaction")
	}

	resp, _ = env.do("POST", "/api/orders", []byte(`{"user_id":1,"product_id":99999,"quantity":1}`), map[string]string{"Content-Type": "application/json"})
	if resp.StatusCode != http.StatusNotFound {
		t.Fatalf("expected 404 for missing product, got %d", resp.StatusCode)
	}
	resp, _ = env.do("POST", "/api/orders", []byte(`{"user_id":1,"product_id":1,"quantity":0}`), map[string]string{"Content-Type": "application/json"})
	if resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("expected 400 for quantity 0, got %d", resp.StatusCode)
	}
}

func TestConcurrentOrdersNeverOversell(t *testing.T) {
	env := newTestEnv(t)
	// Product 3 has stock 7. Issue 20 concurrent single-unit orders.
	const attempts = 20
	var wg sync.WaitGroup
	var created, conflict, other atomic.Int32
	for i := 0; i < attempts; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			body := []byte(`{"user_id":1,"product_id":3,"quantity":1,"notes":"concurrent"}`)
			req, err := http.NewRequest(http.MethodPost, env.api.URL+"/api/orders", bytes.NewReader(body))
			if err != nil {
				other.Add(1)
				return
			}
			req.Header.Set("Content-Type", "application/json")
			resp, err := http.DefaultClient.Do(req)
			if err != nil {
				other.Add(1)
				return
			}
			_, _ = io.Copy(io.Discard, resp.Body)
			resp.Body.Close()
			switch resp.StatusCode {
			case http.StatusCreated:
				created.Add(1)
			case http.StatusConflict:
				conflict.Add(1)
			default:
				other.Add(1)
			}
		}()
	}
	wg.Wait()
	if created.Load() != 7 || conflict.Load() != attempts-7 || other.Load() != 0 {
		t.Fatalf("created=%d conflict=%d other=%d", created.Load(), conflict.Load(), other.Load())
	}
	_, productBody := env.do("GET", "/api/products/3", nil, nil)
	product := decodeBody[handlers.Product](t, productBody)
	if product.Stock != 0 {
		t.Fatalf("expected final stock 0, got %d", product.Stock)
	}
}

func TestReportOrders(t *testing.T) {
	env := newTestEnv(t)

	resp, body := env.do("GET", "/api/reports/orders", nil, nil)
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("report status=%d body=%s", resp.StatusCode, body)
	}
	report := decodeBody[struct {
		Items  []handlers.ReportOrder `json:"items"`
		Count  int                    `json:"count"`
		Limit  int                    `json:"limit"`
		Offset int                    `json:"offset"`
	}](t, body)
	if report.Count != 3 || len(report.Items) != 3 || report.Limit != 50 || report.Offset != 0 {
		t.Fatalf("unexpected report envelope: %+v", report)
	}
	// Sorted by product price DESC, then order created_at DESC.
	if report.Items[0].OrderID != 2 || report.Items[0].ProductPriceCents != 5000 {
		t.Fatalf("expected highest priced order first: %+v", report.Items[0])
	}
	if report.Items[1].OrderID != 4 || report.Items[2].OrderID != 1 {
		t.Fatalf("expected tie-break by created_at DESC: %+v", report.Items)
	}
	for _, item := range report.Items {
		if item.UserRegion != "us-east" || item.CategorySlug != "electronics" || item.Status != "confirmed" {
			t.Fatalf("filter mismatch: %+v", item)
		}
		if item.UserName == "" || item.ProductSKU == "" || item.ProductName == "" || item.CategoryName == "" || item.OrderCreatedAt == "" {
			t.Fatalf("missing joined fields: %+v", item)
		}
	}

	resp, body = env.do("GET", "/api/reports/orders?region=eu-west&category_slug=electronics&status=confirmed&limit=10&offset=0", nil, nil)
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("filtered report status=%d body=%s", resp.StatusCode, body)
	}
	filtered := decodeBody[struct {
		Items []handlers.ReportOrder `json:"items"`
		Count int                    `json:"count"`
	}](t, body)
	if filtered.Count != 1 || filtered.Items[0].OrderID != 3 || filtered.Items[0].UserName != "User Two" {
		t.Fatalf("unexpected filtered report: %s", body)
	}

	resp, body = env.do("GET", "/api/reports/orders?limit=1&offset=1", nil, nil)
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("offset report status=%d body=%s", resp.StatusCode, body)
	}
	paged := decodeBody[struct {
		Items  []handlers.ReportOrder `json:"items"`
		Limit  int                    `json:"limit"`
		Offset int                    `json:"offset"`
	}](t, body)
	if len(paged.Items) != 1 || paged.Items[0].OrderID != 4 || paged.Limit != 1 || paged.Offset != 1 {
		t.Fatalf("unexpected paged report: %+v", paged)
	}
}

func TestReportAnalyticsAndTopProducts(t *testing.T) {
	env := newTestEnv(t)

	// Add enterprise users, a books order, and a cancelled order to exercise filters & window ranking.
	ctx := context.Background()
	for _, q := range []string{
		`INSERT INTO users (id, email, name, region, tier, created_at) VALUES
			(3, 'ent1@example.test', 'Ent One', 'us-east', 'enterprise', '2026-01-01T00:00:00Z'),
			(4, 'ent2@example.test', 'Ent Two', 'us-east', 'enterprise', '2026-01-01T00:00:00Z')`,
		`INSERT INTO orders (id, user_id, product_id, quantity, total_cents, status, notes, created_at) VALUES
			(5, 3, 2, 1, 5000, 'confirmed', 'ent-1', '2026-01-05T00:00:00Z'),
			(6, 4, 1, 2, 3000, 'shipped',   'ent-2', '2026-01-06T00:00:00Z'),
			(7, 3, 3, 2, 5000, 'confirmed', 'ent-3', '2026-01-07T00:00:00Z'),
			(8, 3, 3, 5, 9999, 'cancelled', 'ent-4', '2026-01-08T00:00:00Z')`,
	} {
		if _, err := env.db.Writer.ExecContext(ctx, q); err != nil {
			t.Fatalf("seed analytics data: %v", err)
		}
	}

	// Default analytics: region=us-east, status=confirmed.
	// Electronics (id=1): orders 1(u1,q=2,3998), 2(u1,q=1,5000), 4(u1,q=3,5997), 5(u3,q=1,5000) -> count=4, units=7, rev=19995, avg=4999, buyers=2
	// Books (id=2): order 7(u3,q=2,5000) -> count=1, units=2, rev=5000, avg=5000, buyers=1
	resp, body := env.do("GET", "/api/reports/analytics", nil, nil)
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("analytics status=%d body=%s", resp.StatusCode, body)
	}
	analytics := decodeBody[struct {
		Region     string                       `json:"region"`
		Status     string                       `json:"status"`
		Categories []handlers.AnalyticsCategory `json:"categories"`
		Count      int                          `json:"count"`
	}](t, body)
	if analytics.Region != "us-east" || analytics.Status != "confirmed" || analytics.Count != 2 || len(analytics.Categories) != 2 {
		t.Fatalf("unexpected analytics envelope: %+v", analytics)
	}
	c0 := analytics.Categories[0]
	if c0.CategoryID != 1 || c0.CategorySlug != "electronics" || c0.OrderCount != 4 || c0.TotalUnits != 7 ||
		c0.TotalRevenueCents != 19995 || c0.AvgOrderCents != 4999 || c0.UniqueBuyers != 2 {
		t.Fatalf("unexpected electronics analytics: %+v", c0)
	}
	c1 := analytics.Categories[1]
	if c1.CategoryID != 2 || c1.CategorySlug != "books" || c1.OrderCount != 1 || c1.TotalRevenueCents != 5000 || c1.UniqueBuyers != 1 {
		t.Fatalf("unexpected books analytics: %+v", c1)
	}

	// Empty analytics must encode [] not null.
	resp, body = env.do("GET", "/api/reports/analytics?region=ap-south&status=confirmed", nil, nil)
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("empty analytics status=%d body=%s", resp.StatusCode, body)
	}
	if !strings.Contains(string(body), `"categories":[]`) {
		t.Fatalf("expected empty array for categories, got %s", body)
	}

	// Default top-products: tier=enterprise, limit=20 (status IN ('confirmed','shipped')).
	// Product 2 (cat 1): 5000 (rank 1, share 62.5%)
	// Product 3 (cat 2): 5000 (rank 1, share 100.0%)
	// Product 1 (cat 1): 3000 (rank 2, share 37.5%)
	resp, body = env.do("GET", "/api/reports/top-products", nil, nil)
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("top-products status=%d body=%s", resp.StatusCode, body)
	}
	top := decodeBody[struct {
		Tier  string                `json:"tier"`
		Limit int                   `json:"limit"`
		Items []handlers.TopProduct `json:"items"`
		Count int                   `json:"count"`
	}](t, body)
	if top.Tier != "enterprise" || top.Limit != 20 || top.Count != 3 || len(top.Items) != 3 {
		t.Fatalf("unexpected top-products envelope: %+v", top)
	}
	if top.Items[0].ProductID != 2 || top.Items[0].CategoryRank != 1 || top.Items[0].CategorySharePct != 62.5 {
		t.Fatalf("unexpected item[0]: %+v", top.Items[0])
	}
	if top.Items[1].ProductID != 3 || top.Items[1].CategoryRank != 1 || top.Items[1].CategorySharePct != 100 {
		t.Fatalf("unexpected item[1]: %+v", top.Items[1])
	}
	if top.Items[2].ProductID != 1 || top.Items[2].CategoryRank != 2 || top.Items[2].CategorySharePct != 37.5 {
		t.Fatalf("unexpected item[2]: %+v", top.Items[2])
	}

	// Limit clamping 1..100.
	resp, body = env.do("GET", "/api/reports/top-products?tier=enterprise&limit=0", nil, nil)
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("top-products limit=0 status=%d", resp.StatusCode)
	}
	clampedLow := decodeBody[struct {
		Limit int `json:"limit"`
		Count int `json:"count"`
	}](t, body)
	if clampedLow.Limit != 1 || clampedLow.Count != 1 {
		t.Fatalf("expected limit clamped to 1, got %+v", clampedLow)
	}
	resp, body = env.do("GET", "/api/reports/top-products?tier=enterprise&limit=500", nil, nil)
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("top-products limit=500 status=%d", resp.StatusCode)
	}
	if got := decodeBody[struct{ Limit int `json:"limit"` }](t, body).Limit; got != 100 {
		t.Fatalf("expected limit clamped to 100, got %d", got)
	}

	// Empty top-products must encode [] not null.
	resp, body = env.do("GET", "/api/reports/top-products?tier=unknown", nil, nil)
	if resp.StatusCode != http.StatusOK || !strings.Contains(string(body), `"items":[]`) {
		t.Fatalf("expected empty items array, status=%d body=%s", resp.StatusCode, body)
	}
}

func TestCSVExport(t *testing.T) {
	env := newTestEnv(t)
	resp, body := env.do("GET", "/api/exports/orders.csv?limit=2", nil, nil)
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("csv status=%d body=%s", resp.StatusCode, body)
	}
	if ct := resp.Header.Get("Content-Type"); !strings.Contains(ct, "text/csv") {
		t.Fatalf("Content-Type=%q", ct)
	}
	if cd := resp.Header.Get("Content-Disposition"); !strings.Contains(cd, `filename="orders.csv"`) {
		t.Fatalf("Content-Disposition=%q", cd)
	}

	reader := csv.NewReader(bytes.NewReader(body))
	records, err := reader.ReadAll()
	if err != nil {
		t.Fatalf("parse csv: %v", err)
	}
	if len(records) != 3 {
		t.Fatalf("expected header + 2 rows, got %d: %q", len(records), records)
	}
	wantHeader := []string{
		"order_id", "user_email", "user_region", "category_slug",
		"product_sku", "product_name", "quantity", "total_cents",
		"status", "created_at",
	}
	if strings.Join(records[0], ",") != strings.Join(wantHeader, ",") {
		t.Fatalf("header=%q want=%q", records[0], wantHeader)
	}
	if records[1][0] != "1" || records[1][1] != "user1@example.test" || records[1][2] != "us-east" ||
		records[1][3] != "electronics" || records[1][4] != "SKU-000001" || records[1][6] != "2" ||
		records[1][7] != "3998" || records[1][8] != "confirmed" {
		t.Fatalf("unexpected first csv row: %q", records[1])
	}
	if records[2][0] != "2" || records[2][6] != "1" || records[2][7] != "5000" {
		t.Fatalf("unexpected second csv row: %q", records[2])
	}
}

func TestUploads(t *testing.T) {
	env := newTestEnv(t)
	payload := bytes.Repeat([]byte{0x89, 'P', 'N', 'G', 1, 2, 3, 4}, 256)
	sum := sha256.Sum256(payload)
	wantHash := hex.EncodeToString(sum[:])

	resp, body := env.do("POST", "/api/uploads", payload, map[string]string{
		"Content-Type": "image/png",
		"X-Filename":   "photo.png",
	})
	if resp.StatusCode != http.StatusCreated {
		t.Fatalf("upload status=%d body=%s", resp.StatusCode, body)
	}
	result := decodeBody[handlers.UploadResult](t, body)
	if result.ID == 0 || result.Filename != "photo.png" || result.ContentType != "image/png" ||
		result.SizeBytes != int64(len(payload)) || result.SHA256 != wantHash {
		t.Fatalf("unexpected upload response: %+v", result)
	}

	entries, err := os.ReadDir(env.uploadDir)
	if err != nil {
		t.Fatalf("read upload dir: %v", err)
	}
	if len(entries) != 1 || !strings.HasSuffix(entries[0].Name(), ".bin") {
		t.Fatalf("unexpected upload directory entries: %v", entries)
	}
	storedBytes, err := os.ReadFile(filepath.Join(env.uploadDir, entries[0].Name()))
	if err != nil {
		t.Fatalf("read stored upload: %v", err)
	}
	if !bytes.Equal(storedBytes, payload) {
		t.Fatal("stored upload bytes do not match payload")
	}

	// Verify DB metadata row exists.
	var count int
	if err := env.db.Reader.QueryRowContext(
		context.Background(),
		"SELECT COUNT(*) FROM media_files WHERE id = ?", result.ID,
	).Scan(&count); err != nil || count != 1 {
		t.Fatalf("media_files count=%d err=%v", count, err)
	}

	resp, body = env.do("DELETE", fmt.Sprintf("/api/uploads/%d", result.ID), nil, nil)
	if resp.StatusCode != http.StatusNoContent {
		t.Fatalf("delete upload status=%d body=%s", resp.StatusCode, body)
	}
	entries, err = os.ReadDir(env.uploadDir)
	if err != nil {
		t.Fatalf("read upload dir after delete: %v", err)
	}
	if len(entries) != 0 {
		t.Fatalf("expected upload file removed, got %v", entries)
	}
	resp, _ = env.do("DELETE", fmt.Sprintf("/api/uploads/%d", result.ID), nil, nil)
	if resp.StatusCode != http.StatusNotFound {
		t.Fatalf("expected 404 deleting missing upload, got %d", resp.StatusCode)
	}

	// Default headers.
	resp, body = env.do("POST", "/api/uploads", []byte("hello"), nil)
	if resp.StatusCode != http.StatusCreated {
		t.Fatalf("default upload status=%d body=%s", resp.StatusCode, body)
	}
	plain := decodeBody[handlers.UploadResult](t, body)
	if plain.Filename != "upload.bin" || plain.ContentType != "application/octet-stream" {
		t.Fatalf("unexpected defaults: %+v", plain)
	}

	// Missing file on disk is ignored during delete.
	entries, _ = os.ReadDir(env.uploadDir)
	for _, entry := range entries {
		_ = os.Remove(filepath.Join(env.uploadDir, entry.Name()))
	}
	resp, _ = env.do("DELETE", fmt.Sprintf("/api/uploads/%d", plain.ID), nil, nil)
	if resp.StatusCode != http.StatusNoContent {
		t.Fatalf("expected delete to ignore missing file, got %d", resp.StatusCode)
	}

	// Oversize upload (> 10 MB) rejected with 413 (known Content-Length and streaming) and leaves no file behind.
	oversize := bytes.Repeat([]byte{0xAA}, 10*1024*1024+1)
	resp, _ = env.do("POST", "/api/uploads", oversize, map[string]string{
		"Content-Type": "application/octet-stream",
		"X-Filename":   "too-big.bin",
	})
	if resp.StatusCode != http.StatusRequestEntityTooLarge {
		t.Fatalf("oversize upload status=%d want 413", resp.StatusCode)
	}
	streamReq, err := http.NewRequest(http.MethodPost, env.api.URL+"/api/uploads", struct{ io.Reader }{bytes.NewReader(oversize)})
	if err != nil {
		t.Fatalf("new streaming request: %v", err)
	}
	streamReq.ContentLength = -1
	streamReq.Header.Set("Content-Type", "application/octet-stream")
	streamResp, err := http.DefaultClient.Do(streamReq)
	if err != nil {
		t.Fatalf("streaming oversize request: %v", err)
	}
	_, _ = io.Copy(io.Discard, streamResp.Body)
	streamResp.Body.Close()
	if streamResp.StatusCode != http.StatusRequestEntityTooLarge {
		t.Fatalf("streaming oversize upload status=%d want 413", streamResp.StatusCode)
	}
	entries, _ = os.ReadDir(env.uploadDir)
	if len(entries) != 0 {
		t.Fatalf("expected no leftover file after oversize upload, got %v", entries)
	}
}

func TestOrdersWithIO(t *testing.T) {
	env := newTestEnv(t)

	start := time.Now()
	resp, body := env.do("POST", "/api/orders/with-io",
		[]byte(`{"user_id":1,"product_id":1,"quantity":2,"delay_ms":30}`),
		map[string]string{"Content-Type": "application/json"},
	)
	elapsed := time.Since(start)
	if resp.StatusCode != http.StatusCreated {
		t.Fatalf("with-io status=%d body=%s", resp.StatusCode, body)
	}
	order := decodeBody[handlers.Order](t, body)
	if order.Notes != "auth:AUTH-00000001" || order.TotalCents != 3998 || order.Status != "confirmed" || order.ID == 0 {
		t.Fatalf("unexpected order: %+v", order)
	}
	if elapsed < 25*time.Millisecond {
		t.Fatalf("expected mock IO delay, elapsed=%s", elapsed)
	}
	if env.mockCalls.Load() != 1 || env.lastDelay.Load() != 30 {
		t.Fatalf("mock calls=%d delay=%d", env.mockCalls.Load(), env.lastDelay.Load())
	}

	_, productBody := env.do("GET", "/api/products/1", nil, nil)
	if stock := decodeBody[handlers.Product](t, productBody).Stock; stock != 8 {
		t.Fatalf("expected stock 8, got %d", stock)
	}

	// Missing delay_ms defaults to 25.
	resp, body = env.do("POST", "/api/orders/with-io",
		[]byte(`{"user_id":1,"product_id":2,"quantity":1}`),
		map[string]string{"Content-Type": "application/json"},
	)
	if resp.StatusCode != http.StatusCreated {
		t.Fatalf("default delay status=%d body=%s", resp.StatusCode, body)
	}
	if env.lastDelay.Load() != 25 {
		t.Fatalf("expected default delay 25, got %d", env.lastDelay.Load())
	}

	// Negative delay is clamped to 0.
	resp, body = env.do("POST", "/api/orders/with-io",
		[]byte(`{"user_id":1,"product_id":2,"quantity":1,"delay_ms":-10}`),
		map[string]string{"Content-Type": "application/json"},
	)
	if resp.StatusCode != http.StatusCreated {
		t.Fatalf("negative delay status=%d body=%s", resp.StatusCode, body)
	}
	if env.lastDelay.Load() != 0 {
		t.Fatalf("expected clamped delay 0, got %d", env.lastDelay.Load())
	}

	// Insufficient stock fails before calling external I/O.
	callsBefore := env.mockCalls.Load()
	resp, _ = env.do("POST", "/api/orders/with-io",
		[]byte(`{"user_id":1,"product_id":2,"quantity":99,"delay_ms":10}`),
		map[string]string{"Content-Type": "application/json"},
	)
	if resp.StatusCode != http.StatusConflict {
		t.Fatalf("expected 409 for insufficient stock, got %d", resp.StatusCode)
	}
	if env.mockCalls.Load() != callsBefore {
		t.Fatal("mock IO should not be called when stock check fails")
	}

	// Missing product fails before calling external I/O.
	resp, _ = env.do("POST", "/api/orders/with-io",
		[]byte(`{"user_id":1,"product_id":99999,"quantity":1,"delay_ms":10}`),
		map[string]string{"Content-Type": "application/json"},
	)
	if resp.StatusCode != http.StatusNotFound {
		t.Fatalf("expected 404 for missing product, got %d", resp.StatusCode)
	}
	if env.mockCalls.Load() != callsBefore {
		t.Fatal("mock IO should not be called for missing product")
	}

	// Mock IO returning HTTP 500 must return 502 and roll back stock decrement.
	_, beforeBody := env.do("GET", "/api/products/1", nil, nil)
	stockBefore := decodeBody[handlers.Product](t, beforeBody).Stock

	env.mockStatus.Store(http.StatusInternalServerError)
	resp, _ = env.do("POST", "/api/orders/with-io",
		[]byte(`{"user_id":1,"product_id":1,"quantity":2,"delay_ms":1}`),
		map[string]string{"Content-Type": "application/json"},
	)
	env.mockStatus.Store(http.StatusOK)
	if resp.StatusCode != http.StatusBadGateway {
		t.Fatalf("expected 502 on mock IO 500, got %d", resp.StatusCode)
	}
	_, afterBody := env.do("GET", "/api/products/1", nil, nil)
	if stockAfter := decodeBody[handlers.Product](t, afterBody).Stock; stockAfter != stockBefore {
		t.Fatalf("stock not restored after mock IO 500: before=%d after=%d", stockBefore, stockAfter)
	}
}

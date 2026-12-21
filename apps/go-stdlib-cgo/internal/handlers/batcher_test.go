package handlers

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"sync"
	"testing"
	"time"

	"manybench-go-stdlib-cgo/internal/db"
)

func TestSQLiteBatchTxPerRequestIsolation(t *testing.T) {
	tmp := t.TempDir()
	dbPath := filepath.Join(tmp, "batch.db")
	database, err := db.Open(context.Background(), db.Options{
		Driver:       "sqlite",
		URL:          "sqlite://" + dbPath,
		BatchTx:      true,
		BatchMaxSize: 16,
		BatchMaxWait: 10 * time.Millisecond,
	})
	if err != nil {
		t.Fatalf("open db: %v", err)
	}
	defer database.Close()

	// Seed category, user, and two products (one with limited stock=3).
	_, err = database.Writer.Exec(`
		INSERT INTO categories (id, slug, name, description, created_at) VALUES (1, 'electronics', 'Electronics', 'desc', '2026-01-01T00:00:00Z');
		INSERT INTO users (id, email, name, region, tier, created_at) VALUES (1, 'u@example.com', 'User', 'us-east', 'pro', '2026-01-01T00:00:00Z');
		INSERT INTO products (id, category_id, sku, name, description, price_cents, stock, status, created_at) VALUES (1, 1, 'SKU-1', 'Item 1', 'desc', 1000, 3, 'active', '2026-01-01T00:00:00Z');
		INSERT INTO products (id, category_id, sku, name, description, price_cents, stock, status, created_at) VALUES (2, 1, 'SKU-2', 'Item 2', 'desc', 2000, 100, 'active', '2026-01-01T00:00:00Z');
	`)
	if err != nil {
		t.Fatalf("seed: %v", err)
	}

	srv := New(database, filepath.Join(tmp, "uploads"), "http://127.0.0.1:1/unused")
	ts := httptest.NewServer(srv.Routes())
	defer ts.Close()

	type reqSpec struct {
		productID int
		qty       int
	}
	// Fire 5 requests for product 1 (stock=3 -> 3 must succeed, 2 must get 409),
	// 2 requests for missing product 999 (must get 404),
	// and 3 requests for product 2 (all 3 must get 201) — concurrently in one batch window.
	specs := []reqSpec{
		{1, 1}, {1, 1}, {999, 1}, {1, 1}, {2, 1}, {1, 1}, {999, 1}, {2, 1}, {1, 1}, {2, 1},
	}

	codes := make([]int, len(specs))
	var wg sync.WaitGroup
	for i, sp := range specs {
		wg.Add(1)
		go func(idx int, s reqSpec) {
			defer wg.Done()
			payload, _ := json.Marshal(map[string]any{
				"user_id":    1,
				"product_id": s.productID,
				"quantity":   s.qty,
				"notes":      "batch-test",
			})
			resp, err := http.Post(ts.URL+"/api/orders", "application/json", bytes.NewReader(payload))
			if err != nil {
				t.Errorf("req %d failed: %v", idx, err)
				return
			}
			defer resp.Body.Close()
			codes[idx] = resp.StatusCode
		}(i, sp)
	}
	wg.Wait()

	var okCount, conflictCount, notFoundCount int
	for _, c := range codes {
		switch c {
		case http.StatusCreated:
			okCount++
		case http.StatusConflict:
			conflictCount++
		case http.StatusNotFound:
			notFoundCount++
		default:
			t.Fatalf("unexpected status code %d (all=%v)", c, codes)
		}
	}
	if okCount != 6 || conflictCount != 2 || notFoundCount != 2 {
		t.Fatalf("expected 6x201, 2x409, 2x404; got %dx201, %dx409, %dx404 (codes=%v)",
			okCount, conflictCount, notFoundCount, codes)
	}

	var p1Stock, p2Stock, orderCount int
	_ = database.Reader.QueryRow("SELECT stock FROM products WHERE id = 1").Scan(&p1Stock)
	_ = database.Reader.QueryRow("SELECT stock FROM products WHERE id = 2").Scan(&p2Stock)
	_ = database.Reader.QueryRow("SELECT COUNT(*) FROM orders").Scan(&orderCount)

	if p1Stock != 0 || p2Stock != 97 || orderCount != 6 {
		t.Fatalf("unexpected DB state: p1Stock=%d (want 0), p2Stock=%d (want 97), orders=%d (want 6)",
			p1Stock, p2Stock, orderCount)
	}
}

package main

import (
	"bytes"
	"crypto/sha256"
	"encoding/csv"
	"encoding/hex"
	"encoding/json"
	"flag"
	"fmt"
	"io"
	"log"
	"net/http"
	"strings"
	"time"
)

func main() {
	baseURL := flag.String("url", "http://127.0.0.1:8080", "Base URL of running stack")
	flag.Parse()

	c := &http.Client{Timeout: 30 * time.Second}
	base := strings.TrimRight(*baseURL, "/")

	checkHealth(c, base)
	checkCRUD(c, base)
	checkFTS(c, base)
	checkTxOrder(c, base)
	checkJoinReport(c, base)
	checkCSVExport(c, base)
	checkUpload(c, base)
	checkIOInTx(c, base)

	fmt.Println("ALL CONTRACT CHECKS PASSED")
}

func mustDo(c *http.Client, method, url, contentType string, body []byte, extraHeaders map[string]string) (*http.Response, []byte) {
	req, err := http.NewRequest(method, url, bytes.NewReader(body))
	if err != nil {
		log.Fatalf("%s %s: %v", method, url, err)
	}
	if contentType != "" {
		req.Header.Set("Content-Type", contentType)
	}
	for k, v := range extraHeaders {
		req.Header.Set(k, v)
	}
	resp, err := c.Do(req)
	if err != nil {
		log.Fatalf("%s %s: %v", method, url, err)
	}
	defer resp.Body.Close()
	data, err := io.ReadAll(resp.Body)
	if err != nil {
		log.Fatalf("%s %s read body: %v", method, url, err)
	}
	return resp, data
}

func checkHealth(c *http.Client, base string) {
	resp, body := mustDo(c, "GET", base+"/health", "", nil, nil)
	if resp.StatusCode != 200 {
		log.Fatalf("GET /health status=%d body=%s", resp.StatusCode, body)
	}
	var m map[string]any
	if err := json.Unmarshal(body, &m); err != nil || m["status"] != "ok" {
		log.Fatalf("GET /health invalid json: %s", body)
	}
	fmt.Printf("[OK] /health -> stack=%v db=%v\n", m["stack"], m["db"])
}

func checkCRUD(c *http.Client, base string) {
	// Read seeded product 1
	resp, body := mustDo(c, "GET", base+"/api/products/1", "", nil, nil)
	if resp.StatusCode != 200 {
		log.Fatalf("GET /api/products/1 status=%d body=%s", resp.StatusCode, body)
	}

	// Paginated list
	resp, body = mustDo(c, "GET", base+"/api/products?limit=5&offset=0", "", nil, nil)
	if resp.StatusCode != 200 {
		log.Fatalf("GET /api/products status=%d body=%s", resp.StatusCode, body)
	}
	var list struct {
		Items []map[string]any `json:"items"`
	}
	if err := json.Unmarshal(body, &list); err != nil || len(list.Items) != 5 {
		log.Fatalf("GET /api/products expected 5 items, got %d: %s", len(list.Items), body)
	}

	// Create
	sku := fmt.Sprintf("VERIFY-%d", time.Now().UnixNano())
	payload := fmt.Sprintf(`{"category_id":1,"sku":"%s","name":"Verify Quantum Gadget","description":"Verify waterproof bluetooth gadget","price_cents":12345,"stock":50,"status":"active"}`, sku)
	resp, body = mustDo(c, "POST", base+"/api/products", "application/json", []byte(payload), nil)
	if resp.StatusCode != 201 {
		log.Fatalf("POST /api/products status=%d body=%s", resp.StatusCode, body)
	}
	var created struct {
		ID int64 `json:"id"`
	}
	if err := json.Unmarshal(body, &created); err != nil || created.ID == 0 {
		log.Fatalf("POST /api/products missing id: %s", body)
	}

	// Update
	upd := `{"name":"Verify Quantum Gadget v2","description":"Updated description","price_cents":23456,"stock":40,"status":"active"}`
	resp, body = mustDo(c, "PUT", fmt.Sprintf("%s/api/products/%d", base, created.ID), "application/json", []byte(upd), nil)
	if resp.StatusCode != 200 {
		log.Fatalf("PUT /api/products/%d status=%d body=%s", created.ID, resp.StatusCode, body)
	}

	// Delete
	resp, body = mustDo(c, "DELETE", fmt.Sprintf("%s/api/products/%d", base, created.ID), "", nil, nil)
	if resp.StatusCode != 204 {
		log.Fatalf("DELETE /api/products/%d status=%d body=%s", created.ID, resp.StatusCode, body)
	}

	// Verify 404 after delete
	resp, _ = mustDo(c, "GET", fmt.Sprintf("%s/api/products/%d", base, created.ID), "", nil, nil)
	if resp.StatusCode != 404 {
		log.Fatalf("GET deleted product expected 404, got %d", resp.StatusCode)
	}
	fmt.Println("[OK] CRUD /api/products (GET, list, POST, PUT, DELETE, 404)")
}

func checkFTS(c *http.Client, base string) {
	resp, body := mustDo(c, "GET", base+"/api/products/search?q=quantum%20keyboard&limit=10", "", nil, nil)
	if resp.StatusCode != 200 {
		log.Fatalf("GET /api/products/search status=%d body=%s", resp.StatusCode, body)
	}
	var res struct {
		Items []map[string]any `json:"items"`
		Count int              `json:"count"`
	}
	if err := json.Unmarshal(body, &res); err != nil || len(res.Items) == 0 {
		log.Fatalf("FTS search returned no items: %s", body)
	}
	fmt.Printf("[OK] FTS /api/products/search -> %d items\n", len(res.Items))
}

func checkTxOrder(c *http.Client, base string) {
	// Read stock before
	_, bBefore := mustDo(c, "GET", base+"/api/products/2", "", nil, nil)
	var pBefore struct {
		Stock      int `json:"stock"`
		PriceCents int `json:"price_cents"`
	}
	json.Unmarshal(bBefore, &pBefore)

	resp, body := mustDo(c, "POST", base+"/api/orders", "application/json", []byte(`{"user_id":1,"product_id":2,"quantity":3,"notes":"verify-tx"}`), nil)
	if resp.StatusCode != 201 {
		log.Fatalf("POST /api/orders status=%d body=%s", resp.StatusCode, body)
	}
	var order struct {
		ID         int64 `json:"id"`
		TotalCents int   `json:"total_cents"`
	}
	if err := json.Unmarshal(body, &order); err != nil || order.ID == 0 || order.TotalCents != pBefore.PriceCents*3 {
		log.Fatalf("POST /api/orders unexpected response: %s (expected total=%d)", body, pBefore.PriceCents*3)
	}

	_, bAfter := mustDo(c, "GET", base+"/api/products/2", "", nil, nil)
	var pAfter struct {
		Stock int `json:"stock"`
	}
	json.Unmarshal(bAfter, &pAfter)
	if pAfter.Stock != pBefore.Stock-3 {
		log.Fatalf("stock did not decrement atomically: before=%d after=%d", pBefore.Stock, pAfter.Stock)
	}
	fmt.Printf("[OK] TX /api/orders -> order_id=%d stock %d -> %d\n", order.ID, pBefore.Stock, pAfter.Stock)
}

func checkJoinReport(c *http.Client, base string) {
	resp, body := mustDo(c, "GET", base+"/api/reports/orders?region=us-east&category_slug=electronics&status=confirmed&limit=20&offset=0", "", nil, nil)
	if resp.StatusCode != 200 {
		log.Fatalf("GET /api/reports/orders status=%d body=%s", resp.StatusCode, body)
	}
	var res struct {
		Items []struct {
			UserRegion        string `json:"user_region"`
			CategorySlug      string `json:"category_slug"`
			Status            string `json:"status"`
			ProductPriceCents int    `json:"product_price_cents"`
		} `json:"items"`
	}
	if err := json.Unmarshal(body, &res); err != nil || len(res.Items) == 0 {
		log.Fatalf("join report empty or invalid: %s", body)
	}
	prevPrice := 1<<31 - 1
	for _, it := range res.Items {
		if it.UserRegion != "us-east" || it.CategorySlug != "electronics" || it.Status != "confirmed" {
			log.Fatalf("join report filter mismatch: %+v", it)
		}
		if it.ProductPriceCents > prevPrice {
			log.Fatalf("join report not sorted by product_price_cents DESC: %d > %d", it.ProductPriceCents, prevPrice)
		}
		prevPrice = it.ProductPriceCents
	}
	fmt.Printf("[OK] 4-table JOIN /api/reports/orders -> %d items, sorted DESC\n", len(res.Items))
}

func checkCSVExport(c *http.Client, base string) {
	resp, body := mustDo(c, "GET", base+"/api/exports/orders.csv?limit=100", "", nil, nil)
	if resp.StatusCode != 200 {
		log.Fatalf("GET /api/exports/orders.csv status=%d body=%s", resp.StatusCode, body)
	}
	ct := resp.Header.Get("Content-Type")
	if !strings.Contains(ct, "text/csv") {
		log.Fatalf("CSV unexpected Content-Type: %s", ct)
	}
	r := csv.NewReader(bytes.NewReader(body))
	records, err := r.ReadAll()
	if err != nil || len(records) != 101 {
		log.Fatalf("CSV parse error=%v rows=%d (expected 101 incl header)", err, len(records))
	}
	fmt.Printf("[OK] CSV /api/exports/orders.csv -> %d rows (%d bytes)\n", len(records)-1, len(body))
}

func checkUpload(c *http.Client, base string) {
	payload := bytes.Repeat([]byte{0x89, 'P', 'N', 'G', 1, 2, 3, 4}, 4096) // 32 KB
	sum := sha256.Sum256(payload)
	wantHash := hex.EncodeToString(sum[:])

	resp, body := mustDo(c, "POST", base+"/api/uploads", "image/png", payload, map[string]string{"X-Filename": "verify.png"})
	if resp.StatusCode != 201 {
		log.Fatalf("POST /api/uploads status=%d body=%s", resp.StatusCode, body)
	}
	var up struct {
		ID        int64  `json:"id"`
		SizeBytes int64  `json:"size_bytes"`
		SHA256    string `json:"sha256"`
	}
	if err := json.Unmarshal(body, &up); err != nil || up.ID == 0 || up.SHA256 != wantHash || up.SizeBytes != int64(len(payload)) {
		log.Fatalf("POST /api/uploads mismatch: got=%s want_hash=%s", body, wantHash)
	}
	resp, _ = mustDo(c, "DELETE", fmt.Sprintf("%s/api/uploads/%d", base, up.ID), "", nil, nil)
	if resp.StatusCode != 204 {
		log.Fatalf("DELETE /api/uploads/%d status=%d", up.ID, resp.StatusCode)
	}
	fmt.Printf("[OK] Upload /api/uploads -> id=%d sha256=%s... deleted\n", up.ID, up.SHA256[:12])
}

func checkIOInTx(c *http.Client, base string) {
	t0 := time.Now()
	resp, body := mustDo(c, "POST", base+"/api/orders/with-io", "application/json", []byte(`{"user_id":1,"product_id":3,"quantity":1,"delay_ms":30}`), nil)
	dt := time.Since(t0)
	if resp.StatusCode != 201 {
		log.Fatalf("POST /api/orders/with-io status=%d body=%s", resp.StatusCode, body)
	}
	if dt < 25*time.Millisecond {
		log.Fatalf("POST /api/orders/with-io returned too fast (%s); mock I/O delay not executed", dt)
	}
	fmt.Printf("[OK] IO-in-TX /api/orders/with-io -> %s\n", dt.Round(time.Millisecond))
}

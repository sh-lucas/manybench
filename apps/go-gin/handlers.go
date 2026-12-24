package main

import (
	"bufio"
	"crypto/rand"
	"crypto/sha256"
	"database/sql"
	"encoding/csv"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"
)

const maxUploadBytes = 10 << 20

func (a *App) registerRoutes(r *gin.Engine) {
	r.GET("/health", a.handleHealth)

	r.GET("/api/products", a.handleListProducts)
	r.POST("/api/products", a.handleCreateProduct)
	r.GET("/api/products/search", a.handleSearchProducts)
	r.GET("/api/products/:id", a.handleGetProduct)
	r.PUT("/api/products/:id", a.handleUpdateProduct)
	r.DELETE("/api/products/:id", a.handleDeleteProduct)

	r.POST("/api/orders", a.handleCreateOrder)
	r.POST("/api/orders/with-io", a.handleCreateOrderWithIO)

	r.GET("/api/reports/orders", a.handleOrderReport)
	r.GET("/api/reports/analytics", a.handleAnalyticsReport)
	r.GET("/api/reports/top-products", a.handleTopProductsReport)
	r.GET("/api/exports/orders.csv", a.handleExportOrdersCSV)

	r.POST("/api/uploads", a.handleUpload)
	r.DELETE("/api/uploads/:id", a.handleDeleteUpload)
}

func (a *App) handleHealth(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{
		"status": "ok",
		"stack":  "go-gin",
		"db":     a.driver,
	})
}

func parseID(c *gin.Context) (int64, bool) {
	id, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err != nil || id <= 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid id"})
		return 0, false
	}
	return id, true
}

func (a *App) getProductByID(c *gin.Context, id int64) (Product, error) {
	row := a.queryRowRead(c.Request.Context(),
		a.rebind("SELECT "+productCols+" FROM products WHERE id = ?"), id)
	return scanProduct(row)
}

func (a *App) handleGetProduct(c *gin.Context) {
	id, ok := parseID(c)
	if !ok {
		return
	}
	p, err := a.getProductByID(c, id)
	if errors.Is(err, sql.ErrNoRows) {
		c.JSON(http.StatusNotFound, gin.H{"error": "product not found"})
		return
	}
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to load product"})
		return
	}
	c.JSON(http.StatusOK, p)
}

func (a *App) handleListProducts(c *gin.Context) {
	limit := clampInt(parseIntDefault(c.Query("limit"), 20), 1, 100)
	offset := parseIntDefault(c.Query("offset"), 0)
	if offset < 0 {
		offset = 0
	}
	rows, err := a.queryRead(c.Request.Context(),
		a.rebind("SELECT "+productCols+" FROM products ORDER BY id ASC LIMIT ? OFFSET ?"),
		limit, offset)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to list products"})
		return
	}
	defer rows.Close()

	items := make([]Product, 0, limit)
	for rows.Next() {
		p, err := scanProduct(rows)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to scan products"})
			return
		}
		items = append(items, p)
	}
	if err := rows.Err(); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to list products"})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"items":  items,
		"limit":  limit,
		"offset": offset,
	})
}

type productCreateInput struct {
	CategoryID  int64  `json:"category_id"`
	SKU         string `json:"sku"`
	Name        string `json:"name"`
	Description string `json:"description"`
	PriceCents  int64  `json:"price_cents"`
	Stock       int64  `json:"stock"`
	Status      string `json:"status"`
}

func (a *App) handleCreateProduct(c *gin.Context) {
	var in productCreateInput
	if err := c.ShouldBindJSON(&in); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid request body"})
		return
	}
	if in.Status == "" {
		in.Status = "active"
	}
	now := time.Now().UTC()
	query := a.rebind("INSERT INTO products (category_id, sku, name, description, price_cents, stock, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
	id, err := insertReturningID(c.Request.Context(), a.writeExecer(), a.driver, query,
		in.CategoryID, in.SKU, in.Name, in.Description, in.PriceCents, in.Stock, in.Status, a.timeValue(now))
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to create product"})
		return
	}
	p := Product{
		ID:          id,
		CategoryID:  in.CategoryID,
		SKU:         in.SKU,
		Name:        in.Name,
		Description: in.Description,
		PriceCents:  in.PriceCents,
		Stock:       in.Stock,
		Status:      in.Status,
		CreatedAt:   now.Format(time.RFC3339),
	}
	c.JSON(http.StatusCreated, p)
}

type productUpdateInput struct {
	Name        string `json:"name"`
	Description string `json:"description"`
	PriceCents  int64  `json:"price_cents"`
	Stock       int64  `json:"stock"`
	Status      string `json:"status"`
}

func (a *App) handleUpdateProduct(c *gin.Context) {
	id, ok := parseID(c)
	if !ok {
		return
	}
	var in productUpdateInput
	if err := c.ShouldBindJSON(&in); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid request body"})
		return
	}
	ctx := c.Request.Context()
	if in.Status == "" {
		in.Status = "active"
	}
	var p Product
	var err error
	if a.driver == "mysql" {
		_, err = a.writeExecer().ExecContext(ctx,
			"UPDATE products SET name = ?, description = ?, price_cents = ?, stock = ?, status = ? WHERE id = ?",
			in.Name, in.Description, in.PriceCents, in.Stock, in.Status, id)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to update product"})
			return
		}
		row := a.writeExecer().QueryRowContext(ctx,
			"SELECT "+productCols+" FROM products WHERE id = ?", id)
		p, err = scanProduct(row)
	} else {
		row := a.writeExecer().QueryRowContext(ctx,
			a.rebind("UPDATE products SET name = ?, description = ?, price_cents = ?, stock = ?, status = ? WHERE id = ? RETURNING "+productCols),
			in.Name, in.Description, in.PriceCents, in.Stock, in.Status, id)
		p, err = scanProduct(row)
	}
	if errors.Is(err, sql.ErrNoRows) {
		c.JSON(http.StatusNotFound, gin.H{"error": "product not found"})
		return
	}
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to update product"})
		return
	}
	c.JSON(http.StatusOK, p)
}

func (a *App) handleDeleteProduct(c *gin.Context) {
	id, ok := parseID(c)
	if !ok {
		return
	}
	res, err := a.writeExecer().ExecContext(c.Request.Context(),
		a.rebind("DELETE FROM products WHERE id = ?"), id)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to delete product"})
		return
	}
	n, err := res.RowsAffected()
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to delete product"})
		return
	}
	if n == 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": "product not found"})
		return
	}
	c.Status(http.StatusNoContent)
}

func (a *App) handleSearchProducts(c *gin.Context) {
	q := c.Query("q")
	if q == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "query parameter q is required"})
		return
	}
	limit := clampInt(parseIntDefault(c.Query("limit"), 20), 1, 100)
	items := make([]Product, 0)

	var (
		rows *sql.Rows
		err  error
	)
	ctx := c.Request.Context()
	switch a.driver {
	case "sqlite":
		match := sanitizeFTSQuery(q)
		if match == "" {
			c.JSON(http.StatusOK, gin.H{"items": items, "query": q, "count": 0})
			return
		}
		rows, err = a.queryRead(ctx,
			"SELECT p.id, p.category_id, p.sku, p.name, p.description, p.price_cents, p.stock, p.status, p.created_at "+
				"FROM products_fts f JOIN products p ON p.id = f.rowid "+
				"WHERE products_fts MATCH ? ORDER BY bm25(products_fts) LIMIT ?",
			match, limit)
	case "postgres":
		rows, err = a.queryRead(ctx,
			a.rebind("SELECT "+productCols+" FROM products, plainto_tsquery('english', ?) AS q "+
				"WHERE search_tsv @@ q "+
				"ORDER BY ts_rank(search_tsv, q) DESC LIMIT ?"),
			q, limit)
	case "mysql":
		rows, err = a.queryRead(ctx,
			"SELECT "+productCols+" FROM products "+
				"WHERE MATCH(name, description) AGAINST(? IN NATURAL LANGUAGE MODE) LIMIT ?",
			q, limit)
	default:
		c.JSON(http.StatusInternalServerError, gin.H{"error": "unsupported driver"})
		return
	}
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "search failed"})
		return
	}
	defer rows.Close()
	for rows.Next() {
		p, err := scanProduct(rows)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to scan products"})
			return
		}
		items = append(items, p)
	}
	if err := rows.Err(); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "search failed"})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"items": items,
		"query": q,
		"count": len(items),
	})
}

type orderInput struct {
	UserID    int64  `json:"user_id"`
	ProductID int64  `json:"product_id"`
	Quantity  int64  `json:"quantity"`
	Notes     string `json:"notes"`
}

func (a *App) lockProductInTx(ctx *gin.Context, tx *writeTx, productID int64) (int64, int64, error) {
	q := "SELECT price_cents, stock FROM products WHERE id = ?"
	if a.driver != "sqlite" {
		q += " FOR UPDATE"
	}
	var price, stock int64
	err := tx.QueryRowContext(ctx.Request.Context(), q, productID).Scan(&price, &stock)
	return price, stock, err
}

func (a *App) handleCreateOrder(c *gin.Context) {
	var in orderInput
	if err := c.ShouldBindJSON(&in); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid request body"})
		return
	}
	if in.Quantity < 1 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "quantity must be >= 1"})
		return
	}
	ctx := c.Request.Context()
	tx, err := a.beginWriteTx(ctx)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to begin transaction"})
		return
	}
	defer tx.Rollback()

	price, stock, err := a.lockProductInTx(c, tx, in.ProductID)
	if errors.Is(err, sql.ErrNoRows) {
		c.JSON(http.StatusNotFound, gin.H{"error": "product not found"})
		return
	}
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to lock product"})
		return
	}
	if stock < in.Quantity {
		c.JSON(http.StatusConflict, gin.H{"error": "insufficient stock"})
		return
	}
	if _, err := tx.ExecContext(ctx, "UPDATE products SET stock = stock - ? WHERE id = ?", in.Quantity, in.ProductID); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to decrement stock"})
		return
	}
	total := price * in.Quantity
	now := time.Now().UTC()
	query := "INSERT INTO orders (user_id, product_id, quantity, total_cents, status, notes, created_at) VALUES (?, ?, ?, ?, 'confirmed', ?, ?)"
	id, err := insertReturningID(ctx, tx, a.driver, query,
		in.UserID, in.ProductID, in.Quantity, total, in.Notes, a.timeValue(now))
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to create order"})
		return
	}
	if err := tx.Commit(); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to commit transaction"})
		return
	}
	order := Order{
		ID:         id,
		UserID:     in.UserID,
		ProductID:  in.ProductID,
		Quantity:   in.Quantity,
		TotalCents: total,
		Status:     "confirmed",
		Notes:      in.Notes,
		CreatedAt:  now.Format(time.RFC3339),
	}
	c.JSON(http.StatusCreated, order)
}

type orderWithIOInput struct {
	UserID    int64 `json:"user_id"`
	ProductID int64 `json:"product_id"`
	Quantity  int64 `json:"quantity"`
	DelayMS   *int  `json:"delay_ms"`
}

func (a *App) handleCreateOrderWithIO(c *gin.Context) {
	var in orderWithIOInput
	if err := c.ShouldBindJSON(&in); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid request body"})
		return
	}
	if in.Quantity < 1 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "quantity must be >= 1"})
		return
	}
	delayMs := 25
	if in.DelayMS != nil {
		delayMs = *in.DelayMS
	}
	delayMs = clampInt(delayMs, 0, 5000)

	ctx := c.Request.Context()
	tx, err := a.beginWriteTx(ctx)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to begin transaction"})
		return
	}
	defer tx.Rollback()

	price, stock, err := a.lockProductInTx(c, tx, in.ProductID)
	if errors.Is(err, sql.ErrNoRows) {
		c.JSON(http.StatusNotFound, gin.H{"error": "product not found"})
		return
	}
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to lock product"})
		return
	}
	if stock < in.Quantity {
		c.JSON(http.StatusConflict, gin.H{"error": "insufficient stock"})
		return
	}
	if _, err := tx.ExecContext(ctx, "UPDATE products SET stock = stock - ? WHERE id = ?", in.Quantity, in.ProductID); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to decrement stock"})
		return
	}

	// Perform the external HTTP call while the write transaction is still open.
	u := *a.mockIOURL
	q := u.Query()
	q.Set("delay_ms", strconv.Itoa(delayMs))
	u.RawQuery = q.Encode()

	req, err := http.NewRequestWithContext(ctx, http.MethodGet, u.String(), nil)
	if err != nil {
		c.JSON(http.StatusBadGateway, gin.H{"error": "failed to create mock io request"})
		return
	}
	resp, err := a.httpClient.Do(req)
	if err != nil {
		c.JSON(http.StatusBadGateway, gin.H{"error": "mock io request failed"})
		return
	}
	body, readErr := io.ReadAll(io.LimitReader(resp.Body, 1<<20))
	resp.Body.Close()
	if readErr != nil {
		c.JSON(http.StatusBadGateway, gin.H{"error": "failed to read mock io response"})
		return
	}
	if resp.StatusCode != http.StatusOK {
		c.JSON(http.StatusBadGateway, gin.H{"error": fmt.Sprintf("mock io returned status %d", resp.StatusCode)})
		return
	}
	var auth struct {
		AuthCode string `json:"auth_code"`
	}
	if err := json.Unmarshal(body, &auth); err != nil || auth.AuthCode == "" {
		c.JSON(http.StatusBadGateway, gin.H{"error": "invalid mock io response"})
		return
	}

	notes := "auth:" + auth.AuthCode
	total := price * in.Quantity
	now := time.Now().UTC()
	query := "INSERT INTO orders (user_id, product_id, quantity, total_cents, status, notes, created_at) VALUES (?, ?, ?, ?, 'confirmed', ?, ?)"
	id, err := insertReturningID(ctx, tx, a.driver, query,
		in.UserID, in.ProductID, in.Quantity, total, notes, a.timeValue(now))
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to insert order"})
		return
	}
	if err := tx.Commit(); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to commit transaction"})
		return
	}
	order := Order{
		ID:         id,
		UserID:     in.UserID,
		ProductID:  in.ProductID,
		Quantity:   in.Quantity,
		TotalCents: total,
		Status:     "confirmed",
		Notes:      notes,
		CreatedAt:  now.Format(time.RFC3339),
	}
	c.JSON(http.StatusCreated, order)
}

type ReportItem struct {
	OrderID           int64  `json:"order_id"`
	Quantity          int64  `json:"quantity"`
	TotalCents        int64  `json:"total_cents"`
	Status            string `json:"status"`
	OrderCreatedAt    string `json:"order_created_at"`
	UserID            int64  `json:"user_id"`
	UserName          string `json:"user_name"`
	UserRegion        string `json:"user_region"`
	ProductID         int64  `json:"product_id"`
	ProductSKU        string `json:"product_sku"`
	ProductName       string `json:"product_name"`
	ProductPriceCents int64  `json:"product_price_cents"`
	CategoryID        int64  `json:"category_id"`
	CategorySlug      string `json:"category_slug"`
	CategoryName      string `json:"category_name"`
}

func (a *App) handleOrderReport(c *gin.Context) {
	region := c.DefaultQuery("region", "us-east")
	categorySlug := c.DefaultQuery("category_slug", "electronics")
	status := c.DefaultQuery("status", "confirmed")
	limit := clampInt(parseIntDefault(c.Query("limit"), 50), 1, 200)
	offset := parseIntDefault(c.Query("offset"), 0)
	if offset < 0 {
		offset = 0
	}

	query := `SELECT
		o.id,
		o.quantity,
		o.total_cents,
		o.status,
		o.created_at,
		u.id,
		u.name,
		u.region,
		p.id,
		p.sku,
		p.name,
		p.price_cents,
		c.id,
		c.slug,
		c.name
	FROM orders o
	INNER JOIN users u ON o.user_id = u.id
	INNER JOIN products p ON o.product_id = p.id
	INNER JOIN categories c ON p.category_id = c.id
	WHERE u.region = ?
	  AND c.slug = ?
	  AND o.status = ?
	ORDER BY p.price_cents DESC, o.created_at DESC
	LIMIT ? OFFSET ?`

	rows, err := a.queryRead(c.Request.Context(), a.rebind(query),
		region, categorySlug, status, limit, offset)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to run report query"})
		return
	}
	defer rows.Close()

	items := make([]ReportItem, 0, limit)
	for rows.Next() {
		var it ReportItem
		var createdAt flexTime
		if err := rows.Scan(
			&it.OrderID,
			&it.Quantity,
			&it.TotalCents,
			&it.Status,
			&createdAt,
			&it.UserID,
			&it.UserName,
			&it.UserRegion,
			&it.ProductID,
			&it.ProductSKU,
			&it.ProductName,
			&it.ProductPriceCents,
			&it.CategoryID,
			&it.CategorySlug,
			&it.CategoryName,
		); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to scan report rows"})
			return
		}
		it.OrderCreatedAt = createdAt.String()
		items = append(items, it)
	}
	if err := rows.Err(); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to run report query"})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"items":  items,
		"count":  len(items),
		"limit":  limit,
		"offset": offset,
	})
}

type AnalyticsCategory struct {
	CategoryID        int64  `json:"category_id"`
	CategorySlug      string `json:"category_slug"`
	CategoryName      string `json:"category_name"`
	OrderCount        int64  `json:"order_count"`
	TotalUnits        int64  `json:"total_units"`
	TotalRevenueCents int64  `json:"total_revenue_cents"`
	AvgOrderCents     int64  `json:"avg_order_cents"`
	UniqueBuyers      int64  `json:"unique_buyers"`
}

func (a *App) handleAnalyticsReport(c *gin.Context) {
	region := c.DefaultQuery("region", "us-east")
	status := c.DefaultQuery("status", "confirmed")

	var avgExpr string
	switch a.driver {
	case "postgres":
		avgExpr = "CAST(ROUND(AVG(o.total_cents)) AS BIGINT)"
	case "mysql":
		avgExpr = "CAST(ROUND(AVG(o.total_cents)) AS SIGNED)"
	default:
		avgExpr = "CAST(ROUND(AVG(o.total_cents)) AS INTEGER)"
	}

	query := fmt.Sprintf(`SELECT
		c.id AS category_id,
		c.slug AS category_slug,
		c.name AS category_name,
		COUNT(*) AS order_count,
		SUM(o.quantity) AS total_units,
		SUM(o.total_cents) AS total_revenue_cents,
		%s AS avg_order_cents,
		COUNT(DISTINCT o.user_id) AS unique_buyers
	FROM orders o
	INNER JOIN users u ON o.user_id = u.id
	INNER JOIN products p ON o.product_id = p.id
	INNER JOIN categories c ON p.category_id = c.id
	WHERE u.region = ?
	  AND o.status = ?
	GROUP BY c.id, c.slug, c.name
	ORDER BY total_revenue_cents DESC, c.id ASC
	LIMIT 10`, avgExpr)

	rows, err := a.queryRead(c.Request.Context(), a.rebind(query), region, status)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to run analytics query"})
		return
	}
	defer rows.Close()

	categories := make([]AnalyticsCategory, 0, 10)
	for rows.Next() {
		var cat AnalyticsCategory
		if err := rows.Scan(
			&cat.CategoryID,
			&cat.CategorySlug,
			&cat.CategoryName,
			&cat.OrderCount,
			&cat.TotalUnits,
			&cat.TotalRevenueCents,
			&cat.AvgOrderCents,
			&cat.UniqueBuyers,
		); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to scan analytics rows"})
			return
		}
		categories = append(categories, cat)
	}
	if err := rows.Err(); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to run analytics query"})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"region":     region,
		"status":     status,
		"categories": categories,
		"count":      len(categories),
	})
}

type TopProduct struct {
	ProductID         int64   `json:"product_id"`
	ProductSKU        string  `json:"product_sku"`
	ProductName       string  `json:"product_name"`
	CategoryID        int64   `json:"category_id"`
	CategorySlug      string  `json:"category_slug"`
	OrderCount        int64   `json:"order_count"`
	TotalUnits        int64   `json:"total_units"`
	TotalRevenueCents int64   `json:"total_revenue_cents"`
	CategoryRank      int64   `json:"category_rank"`
	CategorySharePct  float64 `json:"category_share_pct"`
}

func (a *App) handleTopProductsReport(c *gin.Context) {
	tier := c.DefaultQuery("tier", "enterprise")
	limit := clampInt(parseIntDefault(c.Query("limit"), 20), 1, 100)

	var shareExpr string
	switch a.driver {
	case "postgres":
		shareExpr = "ROUND((total_revenue_cents * 100.0 / SUM(total_revenue_cents) OVER (PARTITION BY category_id))::numeric, 2)::float8"
	case "mysql":
		shareExpr = "CAST(ROUND(total_revenue_cents * 100.0 / SUM(total_revenue_cents) OVER (PARTITION BY category_id), 2) AS DOUBLE)"
	default:
		shareExpr = "ROUND(total_revenue_cents * 100.0 / SUM(total_revenue_cents) OVER (PARTITION BY category_id), 2)"
	}

	query := fmt.Sprintf(`WITH product_sales AS (
		SELECT
			p.id AS product_id,
			p.sku AS product_sku,
			p.name AS product_name,
			c.id AS category_id,
			c.slug AS category_slug,
			COUNT(*) AS order_count,
			SUM(o.quantity) AS total_units,
			SUM(o.total_cents) AS total_revenue_cents
		FROM orders o
		INNER JOIN users u ON o.user_id = u.id
		INNER JOIN products p ON o.product_id = p.id
		INNER JOIN categories c ON p.category_id = c.id
		WHERE u.tier = ?
		  AND o.status IN ('confirmed', 'shipped')
		GROUP BY p.id, p.sku, p.name, c.id, c.slug
	),
	ranked AS (
		SELECT
			product_id, product_sku, product_name, category_id, category_slug,
			order_count, total_units, total_revenue_cents,
			RANK() OVER (PARTITION BY category_id ORDER BY total_revenue_cents DESC, product_id ASC) AS category_rank,
			%s AS category_share_pct
		FROM product_sales
	)
	SELECT
		product_id, product_sku, product_name, category_id, category_slug,
		order_count, total_units, total_revenue_cents, category_rank, category_share_pct
	FROM ranked
	ORDER BY total_revenue_cents DESC, product_id ASC
	LIMIT ?`, shareExpr)

	rows, err := a.queryRead(c.Request.Context(), a.rebind(query), tier, limit)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to run top-products query"})
		return
	}
	defer rows.Close()

	items := make([]TopProduct, 0, limit)
	for rows.Next() {
		var it TopProduct
		if err := rows.Scan(
			&it.ProductID,
			&it.ProductSKU,
			&it.ProductName,
			&it.CategoryID,
			&it.CategorySlug,
			&it.OrderCount,
			&it.TotalUnits,
			&it.TotalRevenueCents,
			&it.CategoryRank,
			&it.CategorySharePct,
		); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to scan top-products rows"})
			return
		}
		items = append(items, it)
	}
	if err := rows.Err(); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to run top-products query"})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"tier":  tier,
		"limit": limit,
		"items": items,
		"count": len(items),
	})
}

func (a *App) handleExportOrdersCSV(c *gin.Context) {
	limit := clampInt(parseIntDefault(c.Query("limit"), 50000), 1, 100000)
	query := `SELECT
		o.id,
		u.email,
		u.region,
		c.slug,
		p.sku,
		p.name,
		o.quantity,
		o.total_cents,
		o.status,
		o.created_at
	FROM orders o
	INNER JOIN users u ON o.user_id = u.id
	INNER JOIN products p ON o.product_id = p.id
	INNER JOIN categories c ON p.category_id = c.id
	ORDER BY o.id ASC
	LIMIT ?`

	rows, err := a.queryRead(c.Request.Context(), a.rebind(query), limit)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to export orders"})
		return
	}
	defer rows.Close()

	c.Header("Content-Type", "text/csv; charset=utf-8")
	c.Header("Content-Disposition", `attachment; filename="orders.csv"`)
	c.Header("Cache-Control", "private, no-store")
	c.Status(http.StatusOK)

	bw := bufio.NewWriterSize(c.Writer, 64*1024)
	cw := csv.NewWriter(bw)

	if err := cw.Write([]string{
		"order_id", "user_email", "user_region", "category_slug", "product_sku",
		"product_name", "quantity", "total_cents", "status", "created_at",
	}); err != nil {
		log.Printf("csv export header error: %v", err)
		return
	}

	rec := make([]string, 10)
	for rows.Next() {
		var (
			orderID      int64
			userEmail    string
			userRegion   string
			categorySlug string
			productSKU   string
			productName  string
			quantity     int64
			totalCents   int64
			status       string
			createdAt    flexTime
		)
		if err := rows.Scan(
			&orderID,
			&userEmail,
			&userRegion,
			&categorySlug,
			&productSKU,
			&productName,
			&quantity,
			&totalCents,
			&status,
			&createdAt,
		); err != nil {
			log.Printf("csv export scan error: %v", err)
			break
		}
		rec[0] = strconv.FormatInt(orderID, 10)
		rec[1] = userEmail
		rec[2] = userRegion
		rec[3] = categorySlug
		rec[4] = productSKU
		rec[5] = productName
		rec[6] = strconv.FormatInt(quantity, 10)
		rec[7] = strconv.FormatInt(totalCents, 10)
		rec[8] = status
		rec[9] = createdAt.String()
		if err := cw.Write(rec); err != nil {
			log.Printf("csv export write error: %v", err)
			break
		}
	}
	if err := rows.Err(); err != nil && !errors.Is(err, sql.ErrNoRows) {
		log.Printf("csv export rows error: %v", err)
	}
	cw.Flush()
	if err := cw.Error(); err != nil {
		log.Printf("csv export flush error: %v", err)
	}
	if err := bw.Flush(); err != nil {
		log.Printf("csv export buffer flush error: %v", err)
	}
}

func (a *App) handleUpload(c *gin.Context) {
	if c.Request.ContentLength > maxUploadBytes {
		c.JSON(http.StatusRequestEntityTooLarge, gin.H{"error": "file too large"})
		return
	}

	filename := c.GetHeader("X-Filename")
	if filename == "" {
		filename = "upload.bin"
	}
	contentType := c.GetHeader("Content-Type")
	if contentType == "" {
		contentType = "application/octet-stream"
	}

	idBytes := make([]byte, 16)
	if _, err := rand.Read(idBytes); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to generate upload id"})
		return
	}
	uniqueID := hex.EncodeToString(idBytes)

	storagePath := filepath.Join(a.uploadDir, uniqueID+".bin")
	f, err := os.OpenFile(storagePath, os.O_CREATE|os.O_WRONLY|os.O_TRUNC, 0o644)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to write upload"})
		return
	}

	hasher := sha256.New()
	sizeBytes, copyErr := io.Copy(
		io.MultiWriter(f, hasher),
		io.LimitReader(c.Request.Body, maxUploadBytes+1),
	)
	closeErr := f.Close()
	if copyErr != nil || closeErr != nil {
		_ = os.Remove(storagePath)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to write upload"})
		return
	}
	if sizeBytes > maxUploadBytes {
		_ = os.Remove(storagePath)
		c.JSON(http.StatusRequestEntityTooLarge, gin.H{"error": "file too large"})
		return
	}

	digest := hex.EncodeToString(hasher.Sum(nil))
	now := time.Now().UTC()
	query := a.rebind("INSERT INTO media_files (filename, content_type, size_bytes, sha256, storage_path, created_at) VALUES (?, ?, ?, ?, ?, ?)")
	id, err := insertReturningID(c.Request.Context(), a.writeExecer(), a.driver, query,
		filename, contentType, sizeBytes, digest, storagePath, a.timeValue(now))
	if err != nil {
		_ = os.Remove(storagePath)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to save upload metadata"})
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"id":           id,
		"filename":     filename,
		"content_type": contentType,
		"size_bytes":   sizeBytes,
		"sha256":       digest,
	})
}

func (a *App) handleDeleteUpload(c *gin.Context) {
	id, ok := parseID(c)
	if !ok {
		return
	}
	ctx := c.Request.Context()
	var storagePath string
	if a.driver == "mysql" {
		err := a.queryRowRead(ctx, "SELECT storage_path FROM media_files WHERE id = ?", id).Scan(&storagePath)
		if errors.Is(err, sql.ErrNoRows) {
			c.JSON(http.StatusNotFound, gin.H{"error": "upload not found"})
			return
		}
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to load upload"})
			return
		}
		res, err := a.writeExecer().ExecContext(ctx, "DELETE FROM media_files WHERE id = ?", id)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to delete upload"})
			return
		}
		if n, err := res.RowsAffected(); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to delete upload"})
			return
		} else if n == 0 {
			c.JSON(http.StatusNotFound, gin.H{"error": "upload not found"})
			return
		}
	} else {
		err := a.writeExecer().QueryRowContext(ctx,
			a.rebind("DELETE FROM media_files WHERE id = ? RETURNING storage_path"), id).Scan(&storagePath)
		if errors.Is(err, sql.ErrNoRows) {
			c.JSON(http.StatusNotFound, gin.H{"error": "upload not found"})
			return
		}
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to delete upload"})
			return
		}
	}
	if err := os.Remove(storagePath); err != nil && !os.IsNotExist(err) {
		log.Printf("delete upload file %s: %v", storagePath, err)
	}
	c.Status(http.StatusNoContent)
}

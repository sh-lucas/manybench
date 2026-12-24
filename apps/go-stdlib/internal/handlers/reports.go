package handlers

import (
	"bufio"
	"database/sql"
	"encoding/csv"
	"fmt"
	"log"
	"net/http"
	"strconv"
)

func (s *Server) handleReportOrders(w http.ResponseWriter, r *http.Request) {
	region := queryString(r, "region", "us-east")
	categorySlug := queryString(r, "category_slug", "electronics")
	status := queryString(r, "status", "confirmed")
	limit := parseLimit(r, 50, 200)
	offset := parseOffset(r)

	query := fmt.Sprintf(`
		SELECT
			o.id AS order_id,
			o.quantity,
			o.total_cents,
			o.status,
			o.created_at AS order_created_at,
			u.id AS user_id,
			u.name AS user_name,
			u.region AS user_region,
			p.id AS product_id,
			p.sku AS product_sku,
			p.name AS product_name,
			p.price_cents AS product_price_cents,
			c.id AS category_id,
			c.slug AS category_slug,
			c.name AS category_name
		FROM orders o
		INNER JOIN users u ON o.user_id = u.id
		INNER JOIN products p ON o.product_id = p.id
		INNER JOIN categories c ON p.category_id = c.id
		WHERE u.region = %s
		  AND c.slug = %s
		  AND o.status = %s
		ORDER BY p.price_cents DESC, o.created_at DESC
		LIMIT %s OFFSET %s`,
		s.db.Placeholder(1),
		s.db.Placeholder(2),
		s.db.Placeholder(3),
		s.db.Placeholder(4),
		s.db.Placeholder(5),
	)

	rows, err := s.db.QueryRead(
		r.Context(), query,
		region, categorySlug, status, limit, offset,
	)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to run report query")
		return
	}
	defer rows.Close()

	items := make([]ReportOrder, 0, limit)
	for rows.Next() {
		var item ReportOrder
		var createdAt any
		if err := rows.Scan(
			&item.OrderID,
			&item.Quantity,
			&item.TotalCents,
			&item.Status,
			&createdAt,
			&item.UserID,
			&item.UserName,
			&item.UserRegion,
			&item.ProductID,
			&item.ProductSKU,
			&item.ProductName,
			&item.ProductPriceCents,
			&item.CategoryID,
			&item.CategorySlug,
			&item.CategoryName,
		); err != nil {
			writeError(w, http.StatusInternalServerError, "failed to scan report rows")
			return
		}
		item.OrderCreatedAt = formatTimestamp(createdAt)
		items = append(items, item)
	}
	if err := rows.Err(); err != nil {
		writeError(w, http.StatusInternalServerError, "failed to run report query")
		return
	}

	writeJSON(w, http.StatusOK, struct {
		Items  []ReportOrder `json:"items"`
		Count  int           `json:"count"`
		Limit  int           `json:"limit"`
		Offset int           `json:"offset"`
	}{Items: items, Count: len(items), Limit: limit, Offset: offset})
}

func (s *Server) handleReportAnalytics(w http.ResponseWriter, r *http.Request) {
	region := queryString(r, "region", "us-east")
	status := queryString(r, "status", "confirmed")

	var avgExpr string
	switch s.db.Driver {
	case "postgres":
		avgExpr = "CAST(ROUND(AVG(o.total_cents)) AS BIGINT)"
	case "mysql":
		avgExpr = "CAST(ROUND(AVG(o.total_cents)) AS SIGNED)"
	default:
		avgExpr = "CAST(ROUND(AVG(o.total_cents)) AS INTEGER)"
	}

	query := fmt.Sprintf(`
		SELECT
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
		WHERE u.region = %s
		  AND o.status = %s
		GROUP BY c.id, c.slug, c.name
		ORDER BY total_revenue_cents DESC, c.id ASC
		LIMIT 10`,
		avgExpr,
		s.db.Placeholder(1),
		s.db.Placeholder(2),
	)

	rows, err := s.db.QueryRead(r.Context(), query, region, status)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to run analytics query")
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
			writeError(w, http.StatusInternalServerError, "failed to scan analytics rows")
			return
		}
		categories = append(categories, cat)
	}
	if err := rows.Err(); err != nil {
		writeError(w, http.StatusInternalServerError, "failed to run analytics query")
		return
	}

	writeJSON(w, http.StatusOK, struct {
		Region     string              `json:"region"`
		Status     string              `json:"status"`
		Categories []AnalyticsCategory `json:"categories"`
		Count      int                 `json:"count"`
	}{Region: region, Status: status, Categories: categories, Count: len(categories)})
}

func (s *Server) handleReportTopProducts(w http.ResponseWriter, r *http.Request) {
	tier := queryString(r, "tier", "enterprise")
	limit := parseClampedLimit(r, 20, 1, 100)

	var shareExpr string
	switch s.db.Driver {
	case "postgres":
		shareExpr = "ROUND((total_revenue_cents * 100.0 / SUM(total_revenue_cents) OVER (PARTITION BY category_id))::numeric, 2)::float8"
	case "mysql":
		shareExpr = "CAST(ROUND(total_revenue_cents * 100.0 / SUM(total_revenue_cents) OVER (PARTITION BY category_id), 2) AS DOUBLE)"
	default:
		shareExpr = "ROUND(total_revenue_cents * 100.0 / SUM(total_revenue_cents) OVER (PARTITION BY category_id), 2)"
	}

	query := fmt.Sprintf(`
		WITH product_sales AS (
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
			WHERE u.tier = %s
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
		LIMIT %s`,
		s.db.Placeholder(1),
		shareExpr,
		s.db.Placeholder(2),
	)

	rows, err := s.db.QueryRead(r.Context(), query, tier, limit)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to run top-products query")
		return
	}
	defer rows.Close()

	items := make([]TopProduct, 0, limit)
	for rows.Next() {
		var item TopProduct
		if err := rows.Scan(
			&item.ProductID,
			&item.ProductSKU,
			&item.ProductName,
			&item.CategoryID,
			&item.CategorySlug,
			&item.OrderCount,
			&item.TotalUnits,
			&item.TotalRevenueCents,
			&item.CategoryRank,
			&item.CategorySharePct,
		); err != nil {
			writeError(w, http.StatusInternalServerError, "failed to scan top-products rows")
			return
		}
		items = append(items, item)
	}
	if err := rows.Err(); err != nil {
		writeError(w, http.StatusInternalServerError, "failed to run top-products query")
		return
	}

	writeJSON(w, http.StatusOK, struct {
		Tier  string       `json:"tier"`
		Limit int          `json:"limit"`
		Items []TopProduct `json:"items"`
		Count int          `json:"count"`
	}{Tier: tier, Limit: limit, Items: items, Count: len(items)})
}

func (s *Server) handleExportOrdersCSV(w http.ResponseWriter, r *http.Request) {
	limit := parseLimit(r, 50000, 100000)
	query := fmt.Sprintf(`
		SELECT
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
		LIMIT %s`,
		s.db.Placeholder(1),
	)
	rows, err := s.db.QueryRead(r.Context(), query, limit)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to export orders")
		return
	}
	defer rows.Close()

	w.Header().Set("Content-Type", "text/csv; charset=utf-8")
	w.Header().Set("Content-Disposition", `attachment; filename="orders.csv"`)
	w.Header().Set("Cache-Control", "private, no-store")
	w.WriteHeader(http.StatusOK)

	bw := bufio.NewWriterSize(w, 64*1024)
	cw := csv.NewWriter(bw)
	if err := cw.Write([]string{
		"order_id",
		"user_email",
		"user_region",
		"category_slug",
		"product_sku",
		"product_name",
		"quantity",
		"total_cents",
		"status",
		"created_at",
	}); err != nil {
		return
	}

	rec := make([]string, 10)
	for rows.Next() {
		var (
			orderID, quantity, totalCents int64
			email, region, slug           string
			sku, productName, status      string
			createdAt                     any
		)
		if err := rows.Scan(
			&orderID,
			&email,
			&region,
			&slug,
			&sku,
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
		rec[1] = email
		rec[2] = region
		rec[3] = slug
		rec[4] = sku
		rec[5] = productName
		rec[6] = strconv.FormatInt(quantity, 10)
		rec[7] = strconv.FormatInt(totalCents, 10)
		rec[8] = status
		rec[9] = formatTimestamp(createdAt)
		if err := cw.Write(rec); err != nil {
			break
		}
	}
	if err := rows.Err(); err != nil && err != sql.ErrNoRows {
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

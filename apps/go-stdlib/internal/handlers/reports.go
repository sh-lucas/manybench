package handlers

import (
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

	rows, err := s.db.Reader.QueryContext(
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
	rows, err := s.db.Reader.QueryContext(r.Context(), query, limit)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to export orders")
		return
	}
	defer rows.Close()

	w.Header().Set("Content-Type", "text/csv; charset=utf-8")
	w.Header().Set("Content-Disposition", `attachment; filename="orders.csv"`)
	w.Header().Set("Cache-Control", "private, no-store")
	w.WriteHeader(http.StatusOK)

	cw := csv.NewWriter(w)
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
		if err := cw.Write([]string{
			strconv.FormatInt(orderID, 10),
			email,
			region,
			slug,
			sku,
			productName,
			strconv.FormatInt(quantity, 10),
			strconv.FormatInt(totalCents, 10),
			status,
			formatTimestamp(createdAt),
		}); err != nil {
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
}

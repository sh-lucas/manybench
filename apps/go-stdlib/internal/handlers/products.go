package handlers

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"strings"
	"time"
	"unicode"
)

const productColumns = `id, category_id, sku, name, description, price_cents, stock, status, created_at`

type rowScanner interface {
	Scan(dest ...any) error
}

func scanProduct(sc rowScanner) (Product, error) {
	var p Product
	var createdAt any
	err := sc.Scan(
		&p.ID,
		&p.CategoryID,
		&p.SKU,
		&p.Name,
		&p.Description,
		&p.PriceCents,
		&p.Stock,
		&p.Status,
		&createdAt,
	)
	if err != nil {
		return Product{}, err
	}
	p.CreatedAt = formatTimestamp(createdAt)
	return p, nil
}

func (s *Server) getProduct(ctx context.Context, id int64) (Product, error) {
	query := fmt.Sprintf("SELECT %s FROM products WHERE id = %s", productColumns, s.db.Placeholder(1))
	row, err := s.db.QueryRowRead(ctx, query, id)
	if err != nil {
		return Product{}, err
	}
	return scanProduct(row)
}

func (s *Server) handleGetProduct(w http.ResponseWriter, r *http.Request) {
	id, ok := parseID(r.PathValue("id"))
	if !ok {
		writeError(w, http.StatusNotFound, "product not found")
		return
	}
	p, err := s.getProduct(r.Context(), id)
	if errors.Is(err, sql.ErrNoRows) {
		writeError(w, http.StatusNotFound, "product not found")
		return
	}
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to load product")
		return
	}
	writeJSON(w, http.StatusOK, p)
}

func (s *Server) handleListProducts(w http.ResponseWriter, r *http.Request) {
	limit := parseLimit(r, 20, 100)
	offset := parseOffset(r)
	query := fmt.Sprintf(
		"SELECT %s FROM products ORDER BY id ASC LIMIT %s OFFSET %s",
		productColumns, s.db.Placeholder(1), s.db.Placeholder(2),
	)
	rows, err := s.db.QueryRead(r.Context(), query, limit, offset)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to list products")
		return
	}
	defer rows.Close()

	items := make([]Product, 0, limit)
	for rows.Next() {
		p, err := scanProduct(rows)
		if err != nil {
			writeError(w, http.StatusInternalServerError, "failed to scan products")
			return
		}
		items = append(items, p)
	}
	if err := rows.Err(); err != nil {
		writeError(w, http.StatusInternalServerError, "failed to list products")
		return
	}
	writeJSON(w, http.StatusOK, struct {
		Items  []Product `json:"items"`
		Limit  int       `json:"limit"`
		Offset int       `json:"offset"`
	}{Items: items, Limit: limit, Offset: offset})
}

func (s *Server) handleCreateProduct(w http.ResponseWriter, r *http.Request) {
	var in ProductInput
	if err := json.NewDecoder(r.Body).Decode(&in); err != nil {
		writeError(w, http.StatusBadRequest, "invalid request body")
		return
	}
	if in.Status == "" {
		in.Status = "active"
	}

	now := time.Now().UTC()
	query := fmt.Sprintf(
		`INSERT INTO products (category_id, sku, name, description, price_cents, stock, status, created_at)
		 VALUES (%s)`,
		placeholderRange(s.db, 1, 8),
	)
	args := []any{
		in.CategoryID, in.SKU, in.Name, in.Description,
		in.PriceCents, in.Stock, in.Status, s.nowValue(now),
	}

	var id int64
	if s.db.Batcher != nil {
		err := s.db.Batcher.Do(r.Context(), func(txCtx context.Context, tx *sql.Tx) error {
			return tx.QueryRowContext(txCtx, query+" RETURNING id", args...).Scan(&id)
		})
		if err != nil {
			writeError(w, http.StatusInternalServerError, "failed to create product")
			return
		}
	} else if s.db.Driver == "mysql" {
		res, err := s.db.Writer.ExecContext(r.Context(), query, args...)
		if err != nil {
			writeError(w, http.StatusInternalServerError, "failed to create product")
			return
		}
		id, err = res.LastInsertId()
		if err != nil {
			writeError(w, http.StatusInternalServerError, "failed to create product")
			return
		}
	} else {
		row, err := s.db.QueryRowWrite(r.Context(), query+" RETURNING id", args...)
		if err != nil || row.Scan(&id) != nil {
			writeError(w, http.StatusInternalServerError, "failed to create product")
			return
		}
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
		CreatedAt:   s.responseTime(now),
	}
	writeJSON(w, http.StatusCreated, p)
}

func (s *Server) handleUpdateProduct(w http.ResponseWriter, r *http.Request) {
	id, ok := parseID(r.PathValue("id"))
	if !ok {
		writeError(w, http.StatusNotFound, "product not found")
		return
	}
	var in ProductUpdateInput
	if err := json.NewDecoder(r.Body).Decode(&in); err != nil {
		writeError(w, http.StatusBadRequest, "invalid request body")
		return
	}
	if in.Status == "" {
		in.Status = "active"
	}

	query := fmt.Sprintf(
		`UPDATE products
		 SET name = %s, description = %s, price_cents = %s, stock = %s, status = %s
		 WHERE id = %s`,
		s.db.Placeholder(1),
		s.db.Placeholder(2),
		s.db.Placeholder(3),
		s.db.Placeholder(4),
		s.db.Placeholder(5),
		s.db.Placeholder(6),
	)
	var (
		p   Product
		err error
	)
	if s.db.Batcher != nil {
		err = s.db.Batcher.Do(r.Context(), func(txCtx context.Context, tx *sql.Tx) error {
			var scanErr error
			p, scanErr = scanProduct(tx.QueryRowContext(
				txCtx, query+" RETURNING "+productColumns,
				in.Name, in.Description, in.PriceCents, in.Stock, in.Status, id,
			))
			return scanErr
		})
	} else if s.db.Driver == "mysql" {
		if _, err = s.db.Writer.ExecContext(
			r.Context(), query,
			in.Name, in.Description, in.PriceCents, in.Stock, in.Status, id,
		); err != nil {
			writeError(w, http.StatusInternalServerError, "failed to update product")
			return
		}
		p, err = s.getProduct(r.Context(), id)
	} else {
		var row *sql.Row
		row, err = s.db.QueryRowWrite(
			r.Context(), query+" RETURNING "+productColumns,
			in.Name, in.Description, in.PriceCents, in.Stock, in.Status, id,
		)
		if err == nil {
			p, err = scanProduct(row)
		}
	}
	if errors.Is(err, sql.ErrNoRows) {
		writeError(w, http.StatusNotFound, "product not found")
		return
	}
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to load product")
		return
	}
	writeJSON(w, http.StatusOK, p)
}

func (s *Server) handleDeleteProduct(w http.ResponseWriter, r *http.Request) {
	id, ok := parseID(r.PathValue("id"))
	if !ok {
		writeError(w, http.StatusNotFound, "product not found")
		return
	}
	query := fmt.Sprintf("DELETE FROM products WHERE id = %s", s.db.Placeholder(1))
	var (
		affected int64
		err      error
	)
	if s.db.Batcher != nil {
		err = s.db.Batcher.Do(r.Context(), func(txCtx context.Context, tx *sql.Tx) error {
			res, execErr := tx.ExecContext(txCtx, query, id)
			if execErr != nil {
				return execErr
			}
			affected, execErr = res.RowsAffected()
			return execErr
		})
	} else {
		var res sql.Result
		res, err = s.db.ExecWrite(r.Context(), query, id)
		if err == nil {
			affected, err = res.RowsAffected()
		}
	}
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to delete product")
		return
	}
	if affected == 0 {
		writeError(w, http.StatusNotFound, "product not found")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (s *Server) handleSearchProducts(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query().Get("q")
	if strings.TrimSpace(q) == "" {
		writeError(w, http.StatusBadRequest, "query parameter q is required")
		return
	}
	limit := parseLimit(r, 20, 100)

	var (
		rows *sql.Rows
		err  error
	)
	switch s.db.Driver {
	case "sqlite":
		tokens := ftsTokens(q)
		if len(tokens) == 0 {
			writeJSON(w, http.StatusOK, struct {
				Items []Product `json:"items"`
				Query string    `json:"query"`
				Count int       `json:"count"`
			}{Items: []Product{}, Query: q, Count: 0})
			return
		}
		ftsQuery := buildFTSQuery(tokens)
		rows, err = s.db.QueryRead(
			r.Context(),
			`SELECT p.id, p.category_id, p.sku, p.name, p.description, p.price_cents, p.stock, p.status, p.created_at
			 FROM products_fts f JOIN products p ON p.id = f.rowid
			 WHERE products_fts MATCH ? ORDER BY bm25(products_fts) LIMIT ?`,
			ftsQuery, limit,
		)
	case "postgres":
		query := fmt.Sprintf(
			`SELECT %s FROM products, plainto_tsquery('english', %s) AS q
			 WHERE search_tsv @@ q
			 ORDER BY ts_rank(search_tsv, q) DESC
			 LIMIT %s`,
			productColumns, s.db.Placeholder(1), s.db.Placeholder(2),
		)
		rows, err = s.db.Reader.QueryContext(r.Context(), query, q, limit)
	case "mysql":
		query := fmt.Sprintf(
			`SELECT %s FROM products
			 WHERE MATCH(name, description) AGAINST(%s IN NATURAL LANGUAGE MODE)
			 LIMIT %s`,
			productColumns, s.db.Placeholder(1), s.db.Placeholder(2),
		)
		rows, err = s.db.Reader.QueryContext(r.Context(), query, q, limit)
	default:
		writeError(w, http.StatusInternalServerError, "unsupported database driver")
		return
	}
	if err != nil {
		writeError(w, http.StatusInternalServerError, "search failed")
		return
	}
	defer rows.Close()

	items := make([]Product, 0, limit)
	for rows.Next() {
		p, err := scanProduct(rows)
		if err != nil {
			writeError(w, http.StatusInternalServerError, "failed to scan products")
			return
		}
		items = append(items, p)
	}
	if err := rows.Err(); err != nil {
		writeError(w, http.StatusInternalServerError, "search failed")
		return
	}
	writeJSON(w, http.StatusOK, struct {
		Items []Product `json:"items"`
		Query string    `json:"query"`
		Count int       `json:"count"`
	}{Items: items, Query: q, Count: len(items)})
}

func ftsTokens(q string) []string {
	fields := strings.FieldsFunc(q, func(r rune) bool {
		return !unicode.IsLetter(r) && !unicode.IsDigit(r)
	})
	tokens := make([]string, 0, len(fields))
	for _, f := range fields {
		if f != "" {
			tokens = append(tokens, f)
		}
	}
	return tokens
}

func buildFTSQuery(tokens []string) string {
	quoted := make([]string, 0, len(tokens))
	for _, tok := range tokens {
		quoted = append(quoted, `"`+tok+`"`)
	}
	return strings.Join(quoted, " ")
}

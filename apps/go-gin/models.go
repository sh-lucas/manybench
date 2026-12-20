package main

import (
	"context"
	"database/sql"
	"fmt"
	"strconv"
	"strings"
	"time"
	"unicode"
)

type Product struct {
	ID          int64  `json:"id"`
	CategoryID  int64  `json:"category_id"`
	SKU         string `json:"sku"`
	Name        string `json:"name"`
	Description string `json:"description"`
	PriceCents  int64  `json:"price_cents"`
	Stock       int64  `json:"stock"`
	Status      string `json:"status"`
	CreatedAt   string `json:"created_at"`
}

type Order struct {
	ID         int64  `json:"id"`
	UserID     int64  `json:"user_id"`
	ProductID  int64  `json:"product_id"`
	Quantity   int64  `json:"quantity"`
	TotalCents int64  `json:"total_cents"`
	Status     string `json:"status"`
	Notes      string `json:"notes"`
	CreatedAt  string `json:"created_at"`
}

// flexTime scans timestamps returned as time.Time (postgres/mysql) or as
// strings (sqlite) and renders them consistently as RFC3339 UTC strings.
type flexTime struct {
	value string
}

func (f *flexTime) Scan(src any) error {
	switch v := src.(type) {
	case nil:
		f.value = ""
	case time.Time:
		f.value = v.UTC().Format(time.RFC3339)
	case string:
		f.setString(v)
	case []byte:
		f.setString(string(v))
	case int64:
		f.value = time.Unix(v, 0).UTC().Format(time.RFC3339)
	default:
		return fmt.Errorf("unsupported time value type %T", src)
	}
	return nil
}

func isRFC3339UTC(s string) bool {
	if len(s) != 20 || s[4] != '-' || s[7] != '-' || s[10] != 'T' || s[13] != ':' || s[16] != ':' || s[19] != 'Z' {
		return false
	}
	for _, i := range [...]int{0, 1, 2, 3, 5, 6, 8, 9, 11, 12, 14, 15, 17, 18} {
		if s[i] < '0' || s[i] > '9' {
			return false
		}
	}
	return true
}

func (f *flexTime) setString(s string) {
	if isRFC3339UTC(s) {
		f.value = s
		return
	}
	layouts := []string{
		time.RFC3339Nano,
		time.RFC3339,
		"2006-01-02 15:04:05.999999999-07:00",
		"2006-01-02 15:04:05.999999999Z07:00",
		"2006-01-02 15:04:05.999999999",
		"2006-01-02 15:04:05",
		"2006-01-02T15:04:05.999999999",
		"2006-01-02",
	}
	for _, layout := range layouts {
		if t, err := time.Parse(layout, s); err == nil {
			f.value = t.UTC().Format(time.RFC3339)
			return
		}
	}
	f.value = s
}

func (f flexTime) String() string {
	return f.value
}

func (a *App) timeValue(t time.Time) any {
	if a.driver == "sqlite" {
		return t.UTC().Format(time.RFC3339)
	}
	return t.UTC()
}

const productCols = "id, category_id, sku, name, description, price_cents, stock, status, created_at"

type rowScanner interface {
	Scan(dest ...any) error
}

func scanProduct(s rowScanner) (Product, error) {
	var p Product
	var createdAt flexTime
	err := s.Scan(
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
	p.CreatedAt = createdAt.String()
	return p, nil
}

type queryExecer interface {
	ExecContext(ctx context.Context, query string, args ...any) (sql.Result, error)
	QueryRowContext(ctx context.Context, query string, args ...any) *sql.Row
}

func insertReturningID(ctx context.Context, qe queryExecer, driver, query string, args ...any) (int64, error) {
	if driver == "postgres" {
		var id int64
		if err := qe.QueryRowContext(ctx, query+" RETURNING id", args...).Scan(&id); err != nil {
			return 0, err
		}
		return id, nil
	}
	res, err := qe.ExecContext(ctx, query, args...)
	if err != nil {
		return 0, err
	}
	return res.LastInsertId()
}

func parseIntDefault(raw string, def int) int {
	if raw == "" {
		return def
	}
	v, err := strconv.Atoi(raw)
	if err != nil {
		return def
	}
	return v
}

func clampInt(v, min, max int) int {
	if v < min {
		return min
	}
	if v > max {
		return max
	}
	return v
}

// sanitizeFTSQuery turns free-form user input into a safe FTS5 MATCH query.
// Every alphanumeric token is double-quoted, avoiding FTS5 syntax errors from
// punctuation while retaining natural AND semantics between terms.
func sanitizeFTSQuery(q string) string {
	fields := strings.Fields(q)
	tokens := make([]string, 0, len(fields))
	for _, field := range fields {
		var b strings.Builder
		for _, r := range field {
			if unicode.IsLetter(r) || unicode.IsDigit(r) {
				b.WriteRune(r)
			}
		}
		if b.Len() > 0 {
			tok := strings.ReplaceAll(b.String(), `"`, `""`)
			tokens = append(tokens, `"`+tok+`"`)
		}
	}
	return strings.Join(tokens, " ")
}

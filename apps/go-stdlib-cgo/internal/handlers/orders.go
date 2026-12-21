package handlers

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strconv"
	"time"
)

const (
	sqlLockProduct    = `SELECT price_cents, stock FROM products WHERE id = ?`
	sqlDecrementStock = `UPDATE products SET stock = stock - ? WHERE id = ?`
	sqlInsertOrder    = `INSERT INTO orders (user_id, product_id, quantity, total_cents, status, notes, created_at)
		VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING id`
)

var (
	errProductNotFound   = errors.New("product not found")
	errInsufficientStock = errors.New("insufficient stock")
)

func (s *Server) createOrderInTx(ctx context.Context, tx *sql.Tx, in OrderInput) (Order, error) {
	var priceCents, stock int64
	err := tx.QueryRowContext(ctx, sqlLockProduct, in.ProductID).Scan(&priceCents, &stock)
	if errors.Is(err, sql.ErrNoRows) {
		return Order{}, errProductNotFound
	}
	if err != nil {
		return Order{}, fmt.Errorf("failed to lock product: %w", err)
	}
	if stock < in.Quantity {
		return Order{}, errInsufficientStock
	}
	if _, err := tx.ExecContext(ctx, sqlDecrementStock, in.Quantity, in.ProductID); err != nil {
		return Order{}, fmt.Errorf("failed to decrement stock: %w", err)
	}

	now := time.Now().UTC()
	totalCents := priceCents * in.Quantity
	var orderID int64
	if err := tx.QueryRowContext(
		ctx, sqlInsertOrder,
		in.UserID, in.ProductID, in.Quantity, totalCents,
		"confirmed", in.Notes, s.nowValue(now),
	).Scan(&orderID); err != nil {
		return Order{}, fmt.Errorf("failed to insert order: %w", err)
	}

	return Order{
		ID:         orderID,
		UserID:     in.UserID,
		ProductID:  in.ProductID,
		Quantity:   in.Quantity,
		TotalCents: totalCents,
		Status:     "confirmed",
		Notes:      in.Notes,
		CreatedAt:  s.responseTime(now),
	}, nil
}

func (s *Server) handleCreateOrder(w http.ResponseWriter, r *http.Request) {
	var in OrderInput
	if err := json.NewDecoder(r.Body).Decode(&in); err != nil {
		writeError(w, http.StatusBadRequest, "invalid request body")
		return
	}
	if in.Quantity < 1 {
		writeError(w, http.StatusBadRequest, "quantity must be at least 1")
		return
	}

	var (
		order Order
		err   error
	)
	if s.db.Batcher != nil {
		err = s.db.Batcher.Do(r.Context(), func(tx *sql.Tx) error {
			var opErr error
			order, opErr = s.createOrderInTx(r.Context(), tx, in)
			return opErr
		})
	} else {
		var tx *sql.Tx
		tx, err = s.db.BeginWrite(r.Context())
		if err != nil {
			writeError(w, http.StatusInternalServerError, "failed to begin transaction")
			return
		}
		order, err = s.createOrderInTx(r.Context(), tx, in)
		if err != nil {
			_ = tx.Rollback()
		} else if commitErr := tx.Commit(); commitErr != nil {
			err = commitErr
		}
	}

	if errors.Is(err, errProductNotFound) {
		writeError(w, http.StatusNotFound, "product not found")
		return
	}
	if errors.Is(err, errInsufficientStock) {
		writeError(w, http.StatusConflict, "insufficient stock")
		return
	}
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to create order")
		return
	}

	writeJSON(w, http.StatusCreated, order)
}

type mockIOResponse struct {
	Approved bool   `json:"approved"`
	AuthCode string `json:"auth_code"`
}

func (s *Server) handleCreateOrderWithIO(w http.ResponseWriter, r *http.Request) {
	var in OrderWithIOInput
	if err := json.NewDecoder(r.Body).Decode(&in); err != nil {
		writeError(w, http.StatusBadRequest, "invalid request body")
		return
	}
	if in.Quantity < 1 {
		writeError(w, http.StatusBadRequest, "quantity must be at least 1")
		return
	}
	delayMs := 25
	if in.DelayMs != nil {
		delayMs = *in.DelayMs
	}
	if delayMs < 0 {
		delayMs = 0
	}
	if delayMs > 5000 {
		delayMs = 5000
	}

	tx, err := s.db.BeginWrite(r.Context())
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to begin transaction")
		return
	}
	committed := false
	defer func() {
		if !committed {
			_ = tx.Rollback()
		}
	}()

	var priceCents, stock int64
	err = tx.QueryRowContext(r.Context(), sqlLockProduct, in.ProductID).Scan(&priceCents, &stock)
	if errors.Is(err, sql.ErrNoRows) {
		_ = tx.Rollback()
		writeError(w, http.StatusNotFound, "product not found")
		return
	}
	if err != nil {
		_ = tx.Rollback()
		writeError(w, http.StatusInternalServerError, "failed to lock product")
		return
	}
	if stock < in.Quantity {
		_ = tx.Rollback()
		writeError(w, http.StatusConflict, "insufficient stock")
		return
	}
	if _, err := tx.ExecContext(r.Context(), sqlDecrementStock, in.Quantity, in.ProductID); err != nil {
		_ = tx.Rollback()
		writeError(w, http.StatusInternalServerError, "failed to decrement stock")
		return
	}

	// Keep the SQLite write transaction open across the external HTTP call.
	authCode, err := s.callMockIO(r, delayMs)
	if err != nil {
		_ = tx.Rollback()
		writeError(w, http.StatusBadGateway, err.Error())
		return
	}

	now := time.Now().UTC()
	totalCents := priceCents * in.Quantity
	notes := "auth:" + authCode
	var orderID int64
	if err := tx.QueryRowContext(
		r.Context(), sqlInsertOrder,
		in.UserID, in.ProductID, in.Quantity, totalCents,
		"confirmed", notes, s.nowValue(now),
	).Scan(&orderID); err != nil {
		_ = tx.Rollback()
		writeError(w, http.StatusInternalServerError, "failed to insert order")
		return
	}
	if err := tx.Commit(); err != nil {
		writeError(w, http.StatusInternalServerError, "failed to commit transaction")
		return
	}
	committed = true

	writeJSON(w, http.StatusCreated, Order{
		ID:         orderID,
		UserID:     in.UserID,
		ProductID:  in.ProductID,
		Quantity:   in.Quantity,
		TotalCents: totalCents,
		Status:     "confirmed",
		Notes:      notes,
		CreatedAt:  s.responseTime(now),
	})
}

func (s *Server) callMockIO(r *http.Request, delayMs int) (string, error) {
	u, err := url.Parse(s.mockIOURL)
	if err != nil {
		return "", fmt.Errorf("invalid mock IO URL")
	}
	q := u.Query()
	q.Set("delay_ms", strconv.Itoa(delayMs))
	u.RawQuery = q.Encode()

	req, err := http.NewRequestWithContext(r.Context(), http.MethodGet, u.String(), nil)
	if err != nil {
		return "", fmt.Errorf("failed to create mock IO request")
	}

	resp, err := s.httpClient.Do(req)
	if err != nil {
		return "", fmt.Errorf("mock IO request failed")
	}
	body, readErr := io.ReadAll(io.LimitReader(resp.Body, 1<<20))
	_ = resp.Body.Close()
	if readErr != nil {
		return "", fmt.Errorf("failed to read mock IO response")
	}
	if resp.StatusCode != http.StatusOK {
		return "", fmt.Errorf("mock IO returned status %d", resp.StatusCode)
	}

	var parsed mockIOResponse
	if err := json.Unmarshal(body, &parsed); err != nil || parsed.AuthCode == "" {
		return "", fmt.Errorf("invalid mock IO response")
	}
	return parsed.AuthCode, nil
}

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

func (s *Server) lockProduct(ctx context.Context, tx *sql.Tx, productID int64) (priceCents, stock int64, err error) {
	query := fmt.Sprintf(
		"SELECT price_cents, stock FROM products WHERE id = %s",
		s.db.Placeholder(1),
	)
	if s.db.Driver != "sqlite" {
		query += " FOR UPDATE"
	}
	err = tx.QueryRowContext(ctx, query, productID).Scan(&priceCents, &stock)
	return priceCents, stock, err
}

func (s *Server) decrementStock(ctx context.Context, tx *sql.Tx, productID, quantity int64) error {
	query := fmt.Sprintf(
		"UPDATE products SET stock = stock - %s WHERE id = %s",
		s.db.Placeholder(1), s.db.Placeholder(2),
	)
	_, err := tx.ExecContext(ctx, query, quantity, productID)
	return err
}

func (s *Server) insertOrder(
	ctx context.Context,
	tx *sql.Tx,
	userID, productID, quantity, totalCents int64,
	status, notes string,
	createdAt time.Time,
) (int64, error) {
	query := fmt.Sprintf(
		`INSERT INTO orders (user_id, product_id, quantity, total_cents, status, notes, created_at)
		 VALUES (%s)`,
		placeholderRange(s.db, 1, 7),
	)
	args := []any{
		userID, productID, quantity, totalCents, status, notes, s.nowValue(createdAt),
	}
	if s.db.Driver == "mysql" {
		res, err := tx.ExecContext(ctx, query, args...)
		if err != nil {
			return 0, err
		}
		return res.LastInsertId()
	}
	var id int64
	err := tx.QueryRowContext(ctx, query+" RETURNING id", args...).Scan(&id)
	return id, err
}

var (
	errProductNotFound   = errors.New("product not found")
	errInsufficientStock = errors.New("insufficient stock")
)

func (s *Server) createOrderInTx(ctx context.Context, tx *sql.Tx, in OrderInput) (Order, error) {
	priceCents, stock, err := s.lockProduct(ctx, tx, in.ProductID)
	if errors.Is(err, sql.ErrNoRows) {
		return Order{}, errProductNotFound
	}
	if err != nil {
		return Order{}, fmt.Errorf("failed to lock product: %w", err)
	}
	if stock < in.Quantity {
		return Order{}, errInsufficientStock
	}
	if err := s.decrementStock(ctx, tx, in.ProductID, in.Quantity); err != nil {
		return Order{}, fmt.Errorf("failed to decrement stock: %w", err)
	}

	now := time.Now().UTC()
	totalCents := priceCents * in.Quantity
	orderID, err := s.insertOrder(
		ctx, tx,
		in.UserID, in.ProductID, in.Quantity, totalCents,
		"confirmed", in.Notes, now,
	)
	if err != nil {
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

	// The write transaction is opened before any locking or external I/O.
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

	priceCents, stock, err := s.lockProduct(r.Context(), tx, in.ProductID)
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
	if err := s.decrementStock(r.Context(), tx, in.ProductID, in.Quantity); err != nil {
		_ = tx.Rollback()
		writeError(w, http.StatusInternalServerError, "failed to decrement stock")
		return
	}

	// Keep the transaction open across the external authorization call.
	authCode, err := s.callMockIO(r, delayMs)
	if err != nil {
		_ = tx.Rollback()
		writeError(w, http.StatusBadGateway, err.Error())
		return
	}

	now := time.Now().UTC()
	totalCents := priceCents * in.Quantity
	notes := "auth:" + authCode
	orderID, err := s.insertOrder(
		r.Context(), tx,
		in.UserID, in.ProductID, in.Quantity, totalCents,
		"confirmed", notes, now,
	)
	if err != nil {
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

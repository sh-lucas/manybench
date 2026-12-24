package main

import (
	"context"
	"database/sql"
	"sync"
)

// stmtCache keeps prepared statements for SQLite, mirroring apps/go-stdlib so
// that go-gin vs go-stdlib compares the frameworks and not statement reuse.
// pgx and go-sql-driver already handle this for Postgres and MySQL.
type stmtCache struct {
	mu    sync.RWMutex
	stmts map[string]*sql.Stmt
}

func (c *stmtCache) get(ctx context.Context, pool *sql.DB, query string) (*sql.Stmt, error) {
	c.mu.RLock()
	st, ok := c.stmts[query]
	c.mu.RUnlock()
	if ok {
		return st, nil
	}

	c.mu.Lock()
	defer c.mu.Unlock()
	if st, ok := c.stmts[query]; ok {
		return st, nil
	}
	st, err := pool.PrepareContext(ctx, query)
	if err != nil {
		return nil, err
	}
	if c.stmts == nil {
		c.stmts = make(map[string]*sql.Stmt, 16)
	}
	c.stmts[query] = st
	return st, nil
}

func (c *stmtCache) closeAll() {
	c.mu.Lock()
	defer c.mu.Unlock()
	for _, st := range c.stmts {
		_ = st.Close()
	}
	c.stmts = nil
}

func (a *App) queryRead(ctx context.Context, query string, args ...any) (*sql.Rows, error) {
	if a.driver == "sqlite" {
		st, err := a.readStmts.get(ctx, a.db, query)
		if err != nil {
			return nil, err
		}
		return st.QueryContext(ctx, args...)
	}
	return a.db.QueryContext(ctx, query, args...)
}

func (a *App) queryRowRead(ctx context.Context, query string, args ...any) *sql.Row {
	if a.driver == "sqlite" {
		if st, err := a.readStmts.get(ctx, a.db, query); err == nil {
			return st.QueryRowContext(ctx, args...)
		}
		// Fall through: the direct query reports the prepare error via Row.Scan.
	}
	return a.db.QueryRowContext(ctx, query, args...)
}

// cachedWriter is the SQLite writer with prepared single-statement caching.
type cachedWriter struct {
	*sql.DB
	stmts *stmtCache
}

func (w cachedWriter) ExecContext(ctx context.Context, query string, args ...any) (sql.Result, error) {
	st, err := w.stmts.get(ctx, w.DB, query)
	if err != nil {
		return nil, err
	}
	return st.ExecContext(ctx, args...)
}

func (w cachedWriter) QueryRowContext(ctx context.Context, query string, args ...any) *sql.Row {
	if st, err := w.stmts.get(ctx, w.DB, query); err == nil {
		return st.QueryRowContext(ctx, args...)
	}
	return w.DB.QueryRowContext(ctx, query, args...)
}

func (a *App) writeExecer() queryExecer {
	if a.driver == "sqlite" {
		return cachedWriter{DB: a.writer, stmts: &a.writeStmts}
	}
	return a.writeDB()
}

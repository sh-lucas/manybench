package main

import (
	"context"
	"database/sql"
	"embed"
	"fmt"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"time"

	_ "github.com/go-sql-driver/mysql"
	_ "github.com/jackc/pgx/v5/stdlib"
	_ "modernc.org/sqlite"
)

//go:embed schema/sqlite.sql schema/postgres.sql schema/mysql.sql
var schemaFS embed.FS

// App holds the database pools and runtime configuration for the SPA.
type App struct {
	db         *sql.DB // reader pool for sqlite, shared pool for postgres/mysql
	writer     *sql.DB // writer pool for sqlite (nil for postgres/mysql)
	driver     string
	uploadDir  string
	mockIOURL  string
	httpClient *http.Client
}

// openDatabases opens the reader and writer pools.
// For sqlite, writer has MaxOpenConns=1 and reader has MaxOpenConns=8.
// For postgres/mysql, both point at the same pool with MaxOpenConns=maxConns.
func openDatabases(driver, rawURL string, maxConns int) (*sql.DB, *sql.DB, error) {
	switch driver {
	case "sqlite":
		return openSQLite(rawURL)
	case "postgres":
		db, err := sql.Open("pgx", rawURL)
		if err != nil {
			return nil, nil, err
		}
		if maxConns <= 0 {
			maxConns = 25
		}
		db.SetMaxOpenConns(maxConns)
		db.SetMaxIdleConns(maxConns)
		db.SetConnMaxLifetime(30 * time.Minute)
		return db, nil, nil
	case "mysql":
		dsn, err := mysqlURLToDSN(rawURL)
		if err != nil {
			return nil, nil, err
		}
		db, err := sql.Open("mysql", dsn)
		if err != nil {
			return nil, nil, err
		}
		if maxConns <= 0 {
			maxConns = 25
		}
		db.SetMaxOpenConns(maxConns)
		db.SetMaxIdleConns(maxConns)
		db.SetConnMaxLifetime(30 * time.Minute)
		return db, nil, nil
	default:
		return nil, nil, fmt.Errorf("unsupported DB_DRIVER: %s", driver)
	}
}

func sqlitePath(rawURL string) string {
	path := strings.TrimPrefix(rawURL, "sqlite://")
	path = strings.TrimPrefix(path, "sqlite:")
	path = strings.TrimPrefix(path, "file:")
	if idx := strings.IndexByte(path, '?'); idx >= 0 {
		path = path[:idx]
	}
	return path
}

func openSQLite(rawURL string) (*sql.DB, *sql.DB, error) {
	path := sqlitePath(rawURL)
	if path == "" {
		path = "/data/manybench.db"
	}
	if dir := filepath.Dir(path); dir != "" && dir != "." {
		if err := os.MkdirAll(dir, 0o755); err != nil {
			return nil, nil, err
		}
	}

	// Per-connection PRAGMAs applied by the modernc sqlite driver via DSN.
	// journal_mode=WAL is persistent at the database level and is also set below.
	pragmas := []string{
		"_pragma=busy_timeout(5000)",
		"_pragma=synchronous(NORMAL)",
		"_pragma=foreign_keys(ON)",
		"_pragma=cache_size(-32000)",
		"_pragma=temp_store(MEMORY)",
		"_pragma=mmap_size(1073741824)",
	}
	dsn := "file:" + path + "?" + strings.Join(pragmas, "&")

	writer, err := sql.Open("sqlite", dsn+"&_txlock=immediate")
	if err != nil {
		return nil, nil, err
	}
	writer.SetMaxOpenConns(1)
	writer.SetMaxIdleConns(1)
	writer.SetConnMaxLifetime(0)

	reader, err := sql.Open("sqlite", dsn)
	if err != nil {
		writer.Close()
		return nil, nil, err
	}
	reader.SetMaxOpenConns(8)
	reader.SetMaxIdleConns(8)
	reader.SetConnMaxLifetime(0)

	// Configure the database and verify pragmas on the writer connection.
	initPragmas := []string{
		"PRAGMA journal_mode = WAL;",
		"PRAGMA synchronous = NORMAL;",
		"PRAGMA busy_timeout = 5000;",
		"PRAGMA foreign_keys = ON;",
		"PRAGMA cache_size = -32000;",
		"PRAGMA temp_store = MEMORY;",
		"PRAGMA mmap_size = 1073741824;",
	}
	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()
	for _, p := range initPragmas {
		if _, err := writer.ExecContext(ctx, p); err != nil {
			writer.Close()
			reader.Close()
			return nil, nil, fmt.Errorf("sqlite %s: %w", p, err)
		}
	}
	return reader, writer, nil
}

func mysqlURLToDSN(raw string) (string, error) {
	if !strings.HasPrefix(raw, "mysql://") {
		sep := "?"
		if strings.Contains(raw, "?") {
			sep = "&"
		}
		if !strings.Contains(raw, "parseTime=") {
			raw += sep + "parseTime=true"
			sep = "&"
		}
		if !strings.Contains(raw, "multiStatements=") {
			raw += sep + "multiStatements=true"
		}
		return raw, nil
	}
	u, err := url.Parse(raw)
	if err != nil {
		return "", err
	}
	pass, _ := u.User.Password()
	user := u.User.Username()
	host := u.Host
	if !strings.Contains(host, ":") {
		host += ":3306"
	}
	dbName := strings.TrimPrefix(u.Path, "/")
	q := u.Query()
	q.Set("parseTime", "true")
	q.Set("multiStatements", "true")
	return fmt.Sprintf("%s:%s@tcp(%s)/%s?%s", user, pass, host, dbName, q.Encode()), nil
}

func (a *App) readDB() *sql.DB {
	return a.db
}

func (a *App) writeDB() *sql.DB {
	if a.writer != nil {
		return a.writer
	}
	return a.db
}

func (a *App) rebind(query string) string {
	if a.driver != "postgres" {
		return query
	}
	var b strings.Builder
	b.Grow(len(query) + 8)
	n := 1
	for i := 0; i < len(query); i++ {
		if query[i] == '?' {
			fmt.Fprintf(&b, "$%d", n)
			n++
		} else {
			b.WriteByte(query[i])
		}
	}
	return b.String()
}

func applySchema(ctx context.Context, writer *sql.DB, driver string) error {
	data, err := schemaFS.ReadFile("schema/" + driver + ".sql")
	if err != nil {
		return err
	}
	schema := string(data)
	if driver == "sqlite" {
		// modernc sqlite supports executing multiple statements including triggers.
		_, err := writer.ExecContext(ctx, schema)
		return err
	}
	// postgres/mysql: split statements and execute one by one.
	for _, stmt := range strings.Split(schema, ";") {
		stmt = strings.TrimSpace(stmt)
		if stmt == "" {
			continue
		}
		if _, err := writer.ExecContext(ctx, stmt); err != nil {
			return fmt.Errorf("schema statement failed: %w", err)
		}
	}
	return nil
}

// writeTx is a small abstraction that uses explicit BEGIN IMMEDIATE on sqlite
// and a regular database/sql transaction on postgres/mysql.
type writeTx struct {
	conn   *sql.Conn
	tx     *sql.Tx
	driver string
	done   bool
}

func (a *App) beginWriteTx(ctx context.Context) (*writeTx, error) {
	if a.driver == "sqlite" {
		conn, err := a.writeDB().Conn(ctx)
		if err != nil {
			return nil, err
		}
		if _, err := conn.ExecContext(ctx, "BEGIN IMMEDIATE"); err != nil {
			conn.Close()
			return nil, err
		}
		return &writeTx{conn: conn, driver: a.driver}, nil
	}
	tx, err := a.writeDB().BeginTx(ctx, nil)
	if err != nil {
		return nil, err
	}
	return &writeTx{tx: tx, driver: a.driver}, nil
}

func (t *writeTx) ExecContext(ctx context.Context, query string, args ...any) (sql.Result, error) {
	if t.conn != nil {
		return t.conn.ExecContext(ctx, query, args...)
	}
	if t.driver == "postgres" {
		query = rebindPostgres(query)
	}
	return t.tx.ExecContext(ctx, query, args...)
}

func (t *writeTx) QueryContext(ctx context.Context, query string, args ...any) (*sql.Rows, error) {
	if t.conn != nil {
		return t.conn.QueryContext(ctx, query, args...)
	}
	if t.driver == "postgres" {
		query = rebindPostgres(query)
	}
	return t.tx.QueryContext(ctx, query, args...)
}

func (t *writeTx) QueryRowContext(ctx context.Context, query string, args ...any) *sql.Row {
	if t.conn != nil {
		return t.conn.QueryRowContext(ctx, query, args...)
	}
	if t.driver == "postgres" {
		query = rebindPostgres(query)
	}
	return t.tx.QueryRowContext(ctx, query, args...)
}

func (t *writeTx) Commit() error {
	if t.done {
		return nil
	}
	t.done = true
	if t.conn != nil {
		_, err := t.conn.ExecContext(context.Background(), "COMMIT")
		t.conn.Close()
		return err
	}
	return t.tx.Commit()
}

func (t *writeTx) Rollback() error {
	if t.done {
		return nil
	}
	t.done = true
	if t.conn != nil {
		_, err := t.conn.ExecContext(context.Background(), "ROLLBACK")
		t.conn.Close()
		return err
	}
	return t.tx.Rollback()
}

func rebindPostgres(query string) string {
	var b strings.Builder
	b.Grow(len(query) + 8)
	n := 1
	for i := 0; i < len(query); i++ {
		if query[i] == '?' {
			fmt.Fprintf(&b, "$%d", n)
			n++
		} else {
			b.WriteByte(query[i])
		}
	}
	return b.String()
}

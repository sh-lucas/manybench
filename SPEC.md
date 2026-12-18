# ManyBench API & Benchmark Specification

All 6 application stacks MUST implement this exact HTTP API contract, database schema, and behavioral semantics so benchmarks are strictly apples-to-apples.

## 1. Environment Variables

Every application binary/container MUST accept:

| Variable | Default | Description |
|---|---|---|
| `PORT` | `8080` | HTTP listen port (`0.0.0.0:$PORT`) |
| `DB_DRIVER` | `sqlite` | One of `sqlite`, `postgres`, `mysql` |
| `DATABASE_URL` | `sqlite:///data/manybench.db` | Connection URI (`sqlite:///path/to.db`, `postgres://user:pass@host:5432/db?sslmode=disable`, `mysql://user:pass@host:3306/db`) |
| `UPLOAD_DIR` | `/data/uploads` | Directory where uploaded image bytes are written |
| `MOCK_IO_URL` | `http://mock-io:8081/authorize` | External mock HTTP service called inside `POST /api/orders/with-io` |
| `DB_MAX_CONNS` | `25` | Max DB pool connections for Postgres/MySQL (SQLite uses WAL + tuned reader/writer pool) |

## 2. Database Configuration (Parity Rules)

- **SQLite**: MUST configure on open:
  - `PRAGMA journal_mode = WAL;`
  - `PRAGMA synchronous = NORMAL;`
  - `PRAGMA busy_timeout = 5000;`
  - `PRAGMA foreign_keys = ON;`
  - `PRAGMA cache_size = -32000;`
  - `PRAGMA temp_store = MEMORY;`
  - Write transactions MUST use `BEGIN IMMEDIATE` so write lock acquisition respects `busy_timeout` immediately rather than deadlocking mid-transaction.
- **PostgreSQL / MySQL**:
  - Use connection pooling with max connections = `DB_MAX_CONNS` (default 25).
  - Transactional order writes MUST lock the product row with `SELECT price_cents, stock FROM products WHERE id = ? FOR UPDATE` before decrementing stock.
- **Schema Auto-Migration**:
  - Apps should ensure schema tables exist on startup (idempotent `CREATE TABLE IF NOT EXISTS` / Flyway) using the exact schema in `schemas/{sqlite,postgres,mysql}.sql`.

## 3. Data Model (5 Tables)

1. `categories (id, slug, name, description, created_at)` — seeded with 50 rows
2. `users (id, email, name, region, tier, created_at)` — seeded with 5,000 rows
3. `products (id, category_id, sku, name, description, price_cents, stock, status, created_at)` — seeded with 10,000 rows
4. `orders (id, user_id, product_id, quantity, total_cents, status, notes, created_at)` — seeded with 50,000 rows
5. `media_files (id, filename, content_type, size_bytes, sha256, storage_path, created_at)`

Canonical schemas live in `schemas/sqlite.sql`, `schemas/postgres.sql`, and `schemas/mysql.sql`.

## 4. Exact HTTP Endpoints

All JSON responses use `Content-Type: application/json`.

### 4.1 Health Check
- `GET /health`
- Response `200 OK`:
  ```json
  {"status":"ok","stack":"<stack-name>","db":"<db-driver>"}
  ```

### 4.2 Simple CRUD (Products)
- `GET /api/products/:id`
  - Returns `200 OK` with single product JSON:
    `{"id":1,"category_id":1,"sku":"SKU-00001","name":"...","description":"...","price_cents":1999,"stock":1000000,"status":"active","created_at":"..."}`
  - `404` if not found.
- `GET /api/products?limit=20&offset=0`
  - Default `limit=20` (max `100`), `offset=0`. Ordered by `id ASC`.
  - Returns `200 OK`: `{"items":[...],"limit":20,"offset":0}`.
- `POST /api/products`
  - Request JSON: `{"category_id":1,"sku":"SKU-NEW-1","name":"Widget","description":"Desc","price_cents":2500,"stock":100,"status":"active"}`
  - Inserts row, returns `201 Created` with created product JSON (including `id`).
- `PUT /api/products/:id`
  - Request JSON: `{"name":"Widget 2","description":"Updated","price_cents":2999,"stock":50,"status":"active"}`
  - Updates row, returns `200 OK` with updated product JSON (`404` if not found).
- `DELETE /api/products/:id`
  - Deletes row (returns `204 No Content`, or `404` if not found).

### 4.3 Full-Text Search
- `GET /api/products/search?q=<query>&limit=20`
  - Default `limit=20` (max `100`). If `q` is empty, return `400 Bad Request`.
  - DB-specific full-text engine:
    - **SQLite**: `SELECT p.* FROM products_fts f JOIN products p ON p.id = f.rowid WHERE products_fts MATCH ? ORDER BY bm25(products_fts) LIMIT ?` (sanitize/quote user input for FTS5 safety so punctuation doesn't error).
    - **PostgreSQL**: `SELECT * FROM products WHERE to_tsvector('english', name || ' ' || description) @@ plainto_tsquery('english', $1) ORDER BY ts_rank(to_tsvector('english', name || ' ' || description), plainto_tsquery('english', $1)) DESC LIMIT $2`
    - **MySQL**: `SELECT * FROM products WHERE MATCH(name, description) AGAINST(? IN NATURAL LANGUAGE MODE) LIMIT ?`
  - Response `200 OK`: `{"items":[...],"query":"...","count":N}`

### 4.4 Concurrent Transactional Writes (Orders)
- `POST /api/orders`
  - Request JSON: `{"user_id":1,"product_id":1,"quantity":1,"notes":"bench"}` (`quantity >= 1`)
  - MUST execute inside a single ACID database transaction:
    1. Read product `price_cents` and `stock` (with `FOR UPDATE` on PG/MySQL; `BEGIN IMMEDIATE` on SQLite). If product not found -> rollback & `404`.
    2. Validate `stock >= quantity`. If insufficient -> rollback & `409 Conflict`.
    3. `UPDATE products SET stock = stock - ? WHERE id = ?`
    4. Compute `total_cents = price_cents * quantity` and `INSERT INTO orders (user_id, product_id, quantity, total_cents, status, notes, created_at) VALUES (..., 'confirmed', ...)`
    5. Commit transaction.
  - Response `201 Created`: `{"id":...,"user_id":...,"product_id":...,"quantity":...,"total_cents":...,"status":"confirmed","notes":"...","created_at":"..."}`

### 4.5 Complex 4-Table Join Read (Filter on Users+Categories+Orders, Sort on Products+Orders)
- `GET /api/reports/orders?region=us-east&category_slug=electronics&status=confirmed&limit=50&offset=0`
  - Defaults: `region="us-east"`, `category_slug="electronics"`, `status="confirmed"`, `limit=50` (max `200`), `offset=0`.
  - Exact SQL semantics:
    ```sql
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
    WHERE u.region = ?
      AND c.slug = ?
      AND o.status = ?
    ORDER BY p.price_cents DESC, o.created_at DESC
    LIMIT ? OFFSET ?
    ```
  - Response `200 OK`: `{"items":[...],"count":N,"limit":50,"offset":0}`

### 4.6 Large Read (Streaming Giant CSV)
- `GET /api/exports/orders.csv?limit=50000`
  - Default `limit=50000` (max `100000`).
  - Response `200 OK`, `Content-Type: text/csv; charset=utf-8`, `Content-Disposition: attachment; filename="orders.csv"`.
  - Header line:
    `order_id,user_email,user_region,category_slug,product_sku,product_name,quantity,total_cents,status,created_at`
  - Streams rows from a 4-table join (`orders` JOIN `users`, `products`, `categories` ordered by `o.id ASC LIMIT ?`) directly to the HTTP response stream without buffering the entire CSV in RAM when possible.

### 4.7 Heavy Write (Binary Image Upload)
- `POST /api/uploads`
  - Accepts raw binary body (`Content-Type: image/png` or `application/octet-stream`, up to 10 MB). Optional header `X-Filename` (default `upload.bin`).
  - Computes SHA-256 hex digest of the uploaded bytes, writes bytes to `${UPLOAD_DIR}/<unique-id>.bin` (creating dir if needed), inserts metadata into `media_files`, returns `201 Created`:
    `{"id":...,"filename":"...","content_type":"...","size_bytes":...,"sha256":"..."}`
- `DELETE /api/uploads/:id`
  - Removes file from disk (ignoring missing file) and deletes row from `media_files`, returns `204 No Content` (`404` if row not found).

### 4.8 I/O Inside a Database Transaction (SQLite Contention Showcase)
- `POST /api/orders/with-io`
  - Request JSON: `{"user_id":1,"product_id":1,"quantity":1,"delay_ms":25}` (default `delay_ms=25`, clamped `0..5000`).
  - MUST open a write transaction FIRST (`BEGIN IMMEDIATE` on SQLite, `BEGIN` on PG/MySQL):
    1. Lock/read product (`SELECT price_cents, stock FROM products WHERE id = ? [FOR UPDATE]`), verify `stock >= quantity`.
    2. Decrement product stock (`UPDATE products SET stock = stock - ? WHERE id = ?`).
    3. **While the transaction is STILL OPEN**, perform an HTTP `GET ${MOCK_IO_URL}?delay_ms=${delay_ms}` call (using keep-alive HTTP client) and verify HTTP 200.
    4. Insert order into `orders` with `notes = 'auth:' + auth_code`.
    5. Commit transaction.
  - Response `201 Created` with order JSON.

## 5. Benchmark Scenarios

Every stack+DB combination is tested across 8 scenarios (with warmup + measured run + cgroup v2 CPU/RAM capture):

1. `crud_read` — `GET /api/products/:random_id` (concurrency 32, 15s)
2. `crud_write` — `POST /api/products` + `PUT` mix (concurrency 16, 15s)
3. `fts_search` — `GET /api/products/search?q=<rotating_term>&limit=20` (concurrency 24, 15s)
4. `tx_orders` — `POST /api/orders` concurrent transactional stock decrement + order insert across random products (concurrency 24, 15s)
5. `join_report` — `GET /api/reports/orders?region=...&category_slug=...&status=confirmed&limit=50` (concurrency 16, 15s)
6. `csv_export` — `GET /api/exports/orders.csv?limit=50000` (concurrency 4, 20s)
7. `image_upload` — `POST /api/uploads` with 256 KB PNG payload (concurrency 8, 15s)
8. `io_in_tx` — `POST /api/orders/with-io` with `delay_ms=25` (concurrency 24, 15s)

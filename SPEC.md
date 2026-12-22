# ManyBench API & Benchmark Specification

All application stacks MUST implement this exact HTTP API contract, database schema, and behavioral semantics so benchmarks are strictly apples-to-apples.

## 1. Environment Variables

Every application binary/container MUST accept:

| Variable | Default | Description |
|---|---|---|
| `PORT` | `8080` | HTTP listen port (`0.0.0.0:$PORT`) |
| `DB_DRIVER` | `sqlite` | One of `sqlite`, `postgres`, `mysql` |
| `DATABASE_URL` | `sqlite:///data/manybench.db` | Connection URI (`sqlite:///path/to.db`, `postgres://user:pass@host:5432/db?sslmode=disable`, `mysql://user:pass@host:3306/db`) |
| `UPLOAD_DIR` | `/data/uploads` | Directory where uploaded image bytes are written |
| `MOCK_IO_URL` | `http://mock-io:8081/authorize` | External mock HTTP service called inside `POST /api/orders/with-io` |
| `DB_MAX_CONNS` | `50` | Max DB pool connections for Postgres/MySQL (higher pool avoids connection starvation under concurrency + network RTT) |
| `DB_TLS` | `false` | Set `true` to enable TLS on Postgres/MySQL client connections; `false` explicitly disables silent client-side TLS on loopback |
| `SQLITE_SYNC_MODE` | `NORMAL` | `NORMAL` (WAL buffered, async-equivalent) or `FULL` (strict per-commit fsync) |
| `SQLITE_CACHE_KB` | `16000` | SQLite page cache size in KiB (`PRAGMA cache_size = -<KB>`), kept modest while relying on `mmap_size = 1 GB` |
| `SQLITE_CHECKPOINT_INTERVAL_MS` | `5000` | Background `PRAGMA wal_checkpoint(PASSIVE)` cadence on a dedicated connection (`0` disables timer) |
| `SQLITE_READ_CONNS` | `4` | Reader pool size for SQLite (tuned for 1.0 vCPU to avoid cache thrashing while preserving read concurrency) |

## 2. Database Configuration (v3 Fairness & Checkpoint Parity Rules)

- **Consistent WAL/Redo Budget (~64 MB) & Out-of-Band Checkpoints**:
  - **SQLite**: MUST configure on open:
    - `PRAGMA journal_mode = WAL;`
    - `PRAGMA synchronous = NORMAL;` (or `FULL` when `SQLITE_SYNC_MODE=FULL`)
    - `PRAGMA busy_timeout = 5000;`
    - `PRAGMA foreign_keys = ON;`
    - `PRAGMA cache_size = -16000;` (via `SQLITE_CACHE_KB`, modest cache + large `mmap`)
    - `PRAGMA temp_store = MEMORY;`
    - `PRAGMA mmap_size = 1073741824;` (1 GB)
    - `PRAGMA wal_autocheckpoint = 0;` (disable inline writer-blocking 4 MB checkpoints)
    - `PRAGMA journal_size_limit = 67108864;` (64 MB WAL cap)
    - Dedicated background checkpointer running `PRAGMA wal_checkpoint(PASSIVE)` every `SQLITE_CHECKPOINT_INTERVAL_MS` (5 s) so checkpoints run concurrently with writers, matching Postgres `checkpointer` and MySQL `page_cleaner`.
    - Write transactions MUST use `BEGIN IMMEDIATE`.
    - `products_au` FTS5 trigger MUST fire only `AFTER UPDATE OF name, description ON products WHEN old.name IS NOT new.name OR old.description IS NOT new.description`.
  - **PostgreSQL 17**:
    - `shared_buffers=256MB`, `effective_cache_size=512MB`, `work_mem=8MB`, `random_page_cost=1.5`, `max_parallel_workers_per_gather=0`, `jit=off`, `max_connections=150`, `max_wal_size=64MB`, `min_wal_size=32MB`, `checkpoint_timeout=30s`.
    - `random_page_cost=1.5` avoids the generic-plan `Index Scan` regression on skewed columns (`o.status='confirmed'` = 70% of rows) that previously penalized prepared-statement drivers (`sqlx`, `pgx`, `pg`) by ~40% on `analytics_report` vs unnamed queries (TypeORM).
    - Durable mode: `synchronous_commit=on`; Async mode: `synchronous_commit=off`.
    - Stored generated `search_tsv TSVECTOR` column + GIN index so `ts_rank()` does not re-tokenize every matched row.
    - Connection pooling with `DB_MAX_CONNS` (default 50) and prepared statement caching.
  - **MySQL 8.4**:
    - `--skip-log-bin` (single-node parity with Postgres's single WAL; avoids double-fsync XA 2PC), `--performance-schema=OFF`, `--mysqlx=0`, `--skip-name-resolve`, `--innodb-buffer-pool-size=256M`, `--innodb-redo-log-capacity=64M`, `--sort-buffer-size=2M`, `--join-buffer-size=2M`, `--tmp-table-size=16M`, `--max-heap-table-size=16M`, `--temptable-max-ram=128M`, `--max-connections=150`.
    - Durable mode: `--innodb-flush-log-at-trx-commit=1`; Async mode: `--innodb-flush-log-at-trx-commit=2`.
    - Client drivers MUST explicitly disable TLS when `DB_TLS=false`, enable TLS when `DB_TLS=true`, and avoid 3-RTT prepare/execute/close penalties (`InterpolateParams=true` in Go, JDBC statement/session caching in Java).
  - **Schema Auto-Migration**:
    - Apps should ensure schema tables exist on startup (idempotent `CREATE TABLE IF NOT EXISTS`) using the exact schema in `schemas/{sqlite,postgres,mysql}.sql`.

- **Fairness rules for comparing results**:
  - Same tuning for every stack on the same DB (statement caching, pool sizes, lockfiles).
  - Headline comparisons use each DB as it is typically deployed (`db_mode=durable`): SQLite WAL + `synchronous=NORMAL`, PostgreSQL `synchronous_commit=on`, MySQL `flush_log_at_trx_commit=1`. Equal-durability comparisons are a separate view.
  - `SQLITE_BATCH_TX` (application-level group commit) is an optimization, not typical usage, and never leads a headline.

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
    - **PostgreSQL**: `SELECT id, category_id, sku, name, description, price_cents, stock, status, created_at FROM products, plainto_tsquery('english', $1) AS q WHERE search_tsv @@ q ORDER BY ts_rank(search_tsv, q) DESC LIMIT $2`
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

### 4.5b Complex Read: Multi-Table Aggregation (`analytics_report`)
- `GET /api/reports/analytics?region=us-east&status=confirmed`
  - Defaults: `region="us-east"`, `status="confirmed"`.
  - Exact SQL semantics:
    ```sql
    SELECT
      c.id AS category_id,
      c.slug AS category_slug,
      c.name AS category_name,
      COUNT(*) AS order_count,
      SUM(o.quantity) AS total_units,
      SUM(o.total_cents) AS total_revenue_cents,
      CAST(ROUND(AVG(o.total_cents)) AS INTEGER) AS avg_order_cents,
      COUNT(DISTINCT o.user_id) AS unique_buyers
    FROM orders o
    INNER JOIN users u ON o.user_id = u.id
    INNER JOIN products p ON o.product_id = p.id
    INNER JOIN categories c ON p.category_id = c.id
    WHERE u.region = ?
      AND o.status = ?
    GROUP BY c.id, c.slug, c.name
    ORDER BY total_revenue_cents DESC, c.id ASC
    LIMIT 10
    ```
  - Response `200 OK`: `{"region":"us-east","status":"confirmed","categories":[...],"count":N}`

### 4.5c Complex Read: CTE + Window Function Ranking (`top_products`)
- `GET /api/reports/top-products?tier=enterprise&limit=20`
  - Defaults: `tier="enterprise"`, `limit=20` (clamped `1..100`).
  - Exact SQL semantics:
    ```sql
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
      WHERE u.tier = ?
        AND o.status IN ('confirmed', 'shipped')
      GROUP BY p.id, p.sku, p.name, c.id, c.slug
    ),
    ranked AS (
      SELECT
        product_id, product_sku, product_name, category_id, category_slug,
        order_count, total_units, total_revenue_cents,
        RANK() OVER (PARTITION BY category_id ORDER BY total_revenue_cents DESC, product_id ASC) AS category_rank,
        ROUND(total_revenue_cents * 100.0 / SUM(total_revenue_cents) OVER (PARTITION BY category_id), 2) AS category_share_pct
      FROM product_sales
    )
    SELECT * FROM ranked
    ORDER BY total_revenue_cents DESC, product_id ASC
    LIMIT ?
    ```
  - Response `200 OK`: `{"tier":"enterprise","limit":20,"items":[...],"count":N}`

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

## 5. Benchmark Scenarios (11 Total)

Every stack+DB combination is tested across 10 focused scenarios + 1 general mixed workload (read-only first, then clean-DB `mixed_workload`, then write/upload scenarios):

1. `crud_read` — `GET /api/products/:random_id` (concurrency 32, 12s)
2. `fts_search` — `GET /api/products/search?q=<rotating_term>&limit=20` (concurrency 24, 12s)
3. `join_report` — `GET /api/reports/orders?region=...&category_slug=...&status=confirmed&limit=50` (concurrency 16, 12s)
4. `analytics_report` — `GET /api/reports/analytics?region=...&status=confirmed` (concurrency 16, 12s)
5. `top_products` — `GET /api/reports/top-products?tier=...&limit=20` (concurrency 16, 12s)
6. `csv_export` — `GET /api/exports/orders.csv?limit=50000` (concurrency 4, 20s)
7. `crud_write` — `POST /api/products` + `PUT` mix (concurrency 16, 12s)
8. `tx_orders` — `POST /api/orders` concurrent transactional stock decrement + order insert (concurrency 24, 12s)
9. `io_in_tx` — `POST /api/orders/with-io` with `delay_ms=25` (concurrency 24, 12s)
10. `image_upload` — `POST /api/uploads` with 256 KB PNG payload (concurrency 8, 12s)
11. `mixed_workload` — General production OLTP mix (concurrency 32, 30s, warmup 5s, freshly seeded DB; **90% simple OLTP + 10% search/analytical**):
    - **75% Reads**: 45% `GET /api/products/:id`, 20% `GET /api/products?limit=20&offset=N`, 6% `GET /api/products/search`, 2.5% `GET /api/reports/orders`, 1.0% `GET /api/reports/analytics`, 0.5% `GET /api/reports/top-products`
    - **15% Writes (inserts)**: 10% `POST /api/orders` (ACID TX), 5% `POST /api/products`
    - **10% Updates**: 10% `PUT /api/products/:id`
    - Reports overall metrics plus per-bucket sub-metrics (`read_small`, `read_complex`, `write`, `update`).

## 6. Deployment Topologies

1. **`sidecar` (`1000m` shared Pod, `127.0.0.1`)**: API + DB sidecar share a single `1.0 vCPU` cgroup (`PodLevelResources`). SQLite also tested at `500m` and `1000m`.
2. **`k8s-pod` (2 isolated Pods via K8s Service ClusterIP, `500m + 500m`, plain TCP)**: Separate API and DB Deployments crossing Pod veth + CNI bridge + kube-proxy.
3. **`k8s-gke-sim` (2 isolated Pods via K8s Service ClusterIP, `500m + 500m`, TLS + `tc netem` ~0.6 ms RTT)**: Simulates two separate-node containers in GKE / Cloud SQL within the same region.

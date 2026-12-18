# ManyBench — Full Benchmark Report

**28 configurations · 213 measured scenario runs · 0 request errors · ARM64 K3s with exact cgroup v2 CPU/RAM telemetry**

This report benchmarks **6 production-style backend stacks** (plus a **MongoDB 8 bonus stack**) across **4 databases** (`SQLite`, `PostgreSQL 17`, `MySQL 8.4`, `MongoDB 8`), **3 network paths** (cluster loopback, direct HTTPS over Tailscale ~23 ms RTT, and remote WAN via Cloudflare Edge ~166 ms RTT), **resource scaling** (`0.5 vCPU` vs `1.0 vCPU` for embedded SQLite), and **DB transport security** (PostgreSQL plain vs TLS `sslmode=require`) on a constrained **2-vCPU ARM64 Kubernetes (K3s)** host.

Every single stack implements the exact same HTTP contract (`SPEC.md`), runs against an identically seeded **65,050-row** dataset (50 categories, 5,000 users, 10,000 products, 50,000 orders), and passed an automated black-box contract verifier (`bench/cmd/verify`) prior to benchmarking.

---

## 1. Executive Summary & Headline Findings

1. **SQLite vs PostgreSQL depends sharply on *simple* vs *complex* queries — and on whether I/O happens inside transactions:**
   - **Simple reads (`crud_read`)**: Embedded SQLite at **half the CPU budget (`0.5 vCPU`)** beats PostgreSQL (`0.5 API + 0.5 DB = 1.0 vCPU`) by **2.2× on Rust** (7,092 vs 3,173 RPS) and **1.4× on Node Express** (2,185 vs 1,587 RPS). At equal total CPU (`1.0 vCPU`), `rust-poem + SQLite` reaches **11,053 RPS (3.5× Postgres)** at just **64.4 µs CPU/req** and **25 MB RAM**.
   - **Complex read-only queries (`join_report`, `fts_search`)**: Native C SQLite (`better-sqlite3` in Node) crushes `0.5 vCPU` PostgreSQL by **3.7×** on 4-table joins (470 vs 126 RPS at `500m`; **894 RPS / 7.1×** at `1000m`) and **2.0×–4.5×** on full-text search — zero wire serialization or TCP round-trips.
   - **Streaming huge exports (`csv_export`, 50,000 rows ≈ 6.2 MB)**: PostgreSQL wins on Rust (**3.4 vs 0.4 RPS** at `500m`) and Go (**2.5 vs 0.9 RPS**), because PG executes the join in its own `0.5 vCPU` while the API streams in parallel (and Rust's `sqlx-sqlite` pays per-row async channel overhead).
   - **I/O inside a write transaction (`io_in_tx`, 25 ms HTTP call while TX is open)**: **SQLite collapses to ~36.8 RPS** across *all* languages — even when doubled to `1.0 vCPU` — hitting the exact theoretical single-writer limit (`1000 ms / ~27 ms ≈ 37 RPS`) with only `0.03–0.09` CPU cores used. **PostgreSQL scales 14.7× higher (541 RPS)** and **MySQL scales 8.9× higher (329 RPS)** via MVCC row-level locking.
2. **SQLite driver architecture matters more than language on heavy SQLite queries:**
   - On `crud_read` (`500m`), `rust-poem` (**7,092 RPS**) beats `go-stdlib` (**3,654 RPS**) and `node-express` (**2,185 RPS**).
   - On heavy SQLite engine queries (`fts_search`, `join_report`), **`node-express` (`better-sqlite3`, synchronous native C) beats BOTH `rust-poem` (`sqlx-sqlite` async threadpool) and `go-stdlib` (`modernc.org/sqlite`, pure-Go transpiled SQLite)** — e.g., `join_report` at `1000m`: Node **894 RPS** vs Rust **500 RPS** vs Go **402 RPS**!
3. **PostgreSQL 17 beats MySQL 8.4 across every single workload under `0.5 vCPU`:**
   - `crud_write` (strict durability + FTS index): **5.2× faster** (1,164 vs 207–223 RPS)
   - `fts_search`: **2.6× faster** (305 vs 113–119 RPS)
   - `csv_export`: **2.4× faster** (3.4 vs 1.4 RPS)
   - `io_in_tx`: **1.7× faster** (541 vs 329 RPS)
   - `tx_orders`: **1.65× faster** (701 vs 425 RPS)
   - Peak DB memory: **202–451 MB** (Postgres) vs **581–849 MB** (MySQL 8.4).
4. **MongoDB 8 shines on simple writes & atomic doc updates, collapses on relational joins:**
   - Beats PostgreSQL & MySQL on `crud_write` (**590 RPS**) and `tx_orders` (**457 RPS**), matches Postgres on `io_in_tx` (**295 RPS**).
   - Collapses on 4-collection `$lookup` joins (`join_report`: **16.1 RPS**, p50 = 944 ms — **7.8× slower than Postgres, 29× slower than SQLite**) and timed out completing a single 50k-row `$lookup` CSV export within 20 s (`0.495` DB cores saturated).
5. **Framework & runtime taxes under `0.5 vCPU`:**
   - **Go `net/http` vs `gin`**: virtually indistinguishable (~1–5% variance on CRUD, TX, joins, CSV, I/O-in-TX).
   - **Node `Express` vs `NestJS + TypeORM`**: Express is **~2.0× faster** on simple CRUD (`2,185` vs `1,105` RPS on SQLite; `1,587` vs `754` RPS on Postgres) using **2.5–3× less RAM** (`52–56 MB` vs `113–194 MB`), narrowing to ~12–15% on DB-bound joins/FTS.
   - **Java 25 + Spring Boot 4 + Hibernate JPA**: Under `0.5 vCPU`, cold C2 JIT warmup causes a **5× throughput penalty** (`crud_read`: `174` cold → **`931 RPS`** warmed on Postgres; `110` cold → **`547 RPS`** warmed on MySQL). Once warm, Java matches Node Express on writes (`574 RPS`), beats Node Express on `tx_orders` (`599` vs `410 RPS`), and posts the **highest Postgres `join_report` throughput of all stacks (`139.4 RPS`)** via `JdbcTemplate` — at the cost of **304–322 MB** baseline RAM (vs **5.5 MB** Rust and **11 MB** Go).
6. **Real network latency masks throughput gaps — but NOT CPU efficiency:**
   - Over a **23 ms RTT Tailscale HTTPS** link, the `3.25×` loopback `crud_read` gap between Rust, Go, and Node Express compresses to **12%** (`1,343` vs `1,328` vs `1,191 RPS`), because `32 / 23 ms ≈ 1,390 RPS` bounds concurrency. However, Rust consumes only **0.253 cores (209 µs/req)** vs Go **0.362 cores (303 µs/req)** vs Node **0.421 cores (394 µs/req)** — meaning Rust keeps ~50% CPU headroom while Node approaches throttling.
   - Over **Cloudflare Edge** (`wan-cf`, ~166 ms RTT), Cloudflare automatically cached `.csv` responses at the edge (`csv_export` hit **5.6–5.8 RPS / 34 MB/s** with `0.000–0.026` origin API cores!).
7. **PostgreSQL TLS (`sslmode=require`) costs 13–20% throughput on chatty workloads on ARM64:**
   - `crud_read`: `3,703` → `3,231 RPS` (**-12.8%**, `+23.3%` CPU/req).
   - `tx_orders` (multi-statement TX): `686` → `549 RPS` (**-20.0%**, `+20.1%` CPU/req).
   - `csv_export` (streaming): `2.5` → `2.4 RPS` (**-4.0%**).

---

## 2. Methodology & Host Verification

### Infrastructure & Resource Caps
- **Host**: Single-node ARM64 (`aarch64`) Linux VPS running NixOS + K3s (`v1.35.8+k3s1`, `containerd`, cgroup v2), **2 vCPU**, **11 GiB RAM**, Btrfs disk.
- **Noise isolation**: Non-essential cluster workloads were scaled to `0` during all measurements so the node stayed quiet (`~9 GiB` free RAM).
- **Hard cgroup v2 container limits**:
  - API container: `500m` CPU (`0.5 vCPU`) and `512Mi` RAM (`768Mi` with `-XX:MaxRAMPercentage=65.0` for `java-spring`).
  - SQLite scaling runs: `1000m` CPU (`1.0 vCPU`, matching the combined `0.5 API + 0.5 DB` budget of external DB runs).
  - External DB container (`postgres:17-alpine`, `mysql:8.4`, `mongo:8`): `500m` CPU (`0.5 vCPU`), `1Gi` RAM, disk-backed `emptyDir` (real disk I/O, not `tmpfs`).
- **Telemetry**: Custom dependency-free Go collector (`bench/cmd/cgsnap`) reads `/sys/fs/cgroup/kubepods.slice/.../cpu.stat`, `memory.current`, `memory.peak`, and host `/proc/stat` **strictly before and after the measured window** (excluding warmup).
- **VM non-saturation verified**: Across all **213 runs**, host VM CPU never exceeded **79.4%** on any `500m` run (and peaked at **86.0%** during `1000m` SQLite runs). Every CPU-bound stack hit its own container cgroup limit (`~0.44–0.48` cores on `500m` limits), never the VM ceiling.
- **Note on `api_mem_peak_mb`**: Linux cgroup v2 `memory.peak` is cumulative over a pod's lifetime and includes kernel page cache. During `image_upload` (writing hundreds of 256 KB files to `/data/uploads`), page cache pushes `memory.peak` to the container limit (`~513 MiB` / `~769 MiB`) and stays there for `io_in_tx`. For true process memory footprints, compare `crud_read` / `join_report` peaks prior to `image_upload`.

### Workloads (8 Scenarios, Identical 65,050-Row Deterministic Seed)

| Scenario | Endpoint | Concurrency | Duration | What it Stress-Tests |
|---|---|---:|---:|---|
| `crud_read` | `GET /api/products/:id` | 32 | 12s | Point PK lookup, HTTP router, JSON serialization |
| `crud_write` | `POST` + `PUT /api/products` | 16 | 12s | Simple writes, unique & FTS index maintenance |
| `fts_search` | `GET /api/products/search?q=...` | 24 | 12s | Full-text search (FTS5 / GIN `tsvector` / MySQL `FULLTEXT` / Mongo `$text`) |
| `tx_orders` | `POST /api/orders` | 24 | 12s | Concurrent ACID TXs (row lock + stock decrement + order insert) |
| `join_report` | `GET /api/reports/orders?...` | 16 | 12s | 4-table `JOIN`, cross-table filter (`users`+`categories`+`orders`) & sort (`products.price_cents DESC`) |
| `csv_export` | `GET /api/exports/orders.csv?limit=50000` | 4 | 20s | Large streaming read (~6.2 MB CSV, 50k joined rows) |
| `image_upload` | `POST /api/uploads` (256 KB PNG) | 8 | 12s | Heavy binary write, SHA-256 hashing, disk write, metadata insert |
| `io_in_tx` | `POST /api/orders/with-io` (`delay_ms=25`) | 24 | 12s | Real HTTP call (`mock-io`) held **inside an open DB write transaction** |

---

## 3. SQLite vs PostgreSQL 17: Simple Queries vs Complex Queries

This head-to-head comparison isolates **Simple Queries** vs **Complex Queries** on loopback, showing SQLite at both **`0.5 vCPU`** (half total CPU) and **`1.0 vCPU`** (equal total CPU budget to `0.5 API + 0.5 Postgres`).

### 3.1 Simple Queries Only (`crud_read`, `crud_write`)

| Stack | DB & Cap | `crud_read` RPS | `crud_read` p50 | `crud_read` CPU µs/req | `crud_write` RPS | `crud_write` p50 | `crud_write` CPU µs/req | API Mem (MB) |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| **rust-poem** | SQLite `500m` | **7,091.8** | 2.78 ms | **70.5** | 1,051.3 | 9.36 ms | **388.9** | 25.2 |
| **rust-poem** | SQLite `1000m` | **11,052.9** | **2.63 ms** | **64.4** | 1,056.1 | 9.31 ms | **382.7** | 25.3 |
| **rust-poem** | Postgres `500m+500m` | 3,172.6 | 8.27 ms | 246.6 | **1,163.8** | 12.24 ms | 544.3 | **5.5** (+242 DB) |
| **go-stdlib** | SQLite `500m` | 3,654.3 | 3.67 ms | 137.4 | 879.2 | 6.95 ms | 566.2 | 49.1 |
| **go-stdlib** | SQLite `1000m` | **7,244.8** | 3.61 ms | 134.0 | 1,062.9 | **6.54 ms** | 586.8 | 48.6 |
| **go-stdlib** | Postgres `500m+500m` | 3,703.3 | 7.14 ms | 243.7 | **1,096.8** | 12.68 ms | 708.1 | 11.4 (+350 DB) |
| **node-express** | SQLite `500m` | 2,184.6 | 8.49 ms | 230.6 | 815.9 | 9.06 ms | 588.1 | 52.1 |
| **node-express** | SQLite `1000m` | **3,607.3** | 8.07 ms | 219.8 | **979.9** | 8.74 ms | 581.8 | 56.0 |
| **node-express** | Postgres `500m+500m` | 1,586.8 | 14.37 ms | 517.9 | 574.3 | 21.05 ms | 1,413.9 | 55.6 (+350 DB) |
| **node-nestjs** | SQLite `500m` | **1,105.4** | 14.85 ms | 455.6 | **442.2** | 17.97 ms | 1,133.7 | 144.3 |
| **node-nestjs** | Postgres `500m+500m` | 753.7 | 34.60 ms | 924.0 | 328.7 | 43.10 ms | 2,583.5 | 113.1 (+451 DB) |
| **java-spring** | Postgres `500m+500m` (warm) | 930.6 | 19.34 ms | 756.4 | 574.0 | 22.37 ms | 1,403.0 | 310.4 (+451 DB) |

**Simple-query verdict**:
- On **simple point reads (`crud_read`)**, SQLite wins across every language at equal CPU budget (`1.0 vCPU`) by **1.96×–3.48×** and cuts CPU/req by **45–74%** because it avoids TCP sockets, kernel context switches, and wire protocol framing.
- On **simple writes (`crud_write`)**, Rust and Go on SQLite (`~1,050–1,063 RPS` at `1000m`) hit SQLite's single-writer WAL ceiling and trail PostgreSQL slightly (`1,097–1,164 RPS`), while on Node (`express` / `nestjs`), SQLite still beats Postgres by **1.35×–1.71×** because avoiding async network round-trips saves more JS event-loop CPU than WAL serialization costs!

### 3.2 Complex Queries Only (`join_report`, `fts_search`, `csv_export`, `tx_orders`, `io_in_tx`)

| Stack | DB & Cap | `join_report` (4-table) | `fts_search` | `csv_export` (50k rows) | `tx_orders` (ACID) | `io_in_tx` (25ms I/O) |
|---|---|---:|---:|---:|---:|---:|
| **rust-poem** | SQLite `500m` | 253.1 RPS (84.5 ms) | 298.9 RPS | 0.4 RPS (8.12 s) | 833.5 RPS | 36.8 RPS (639 ms) |
| **rust-poem** | SQLite `1000m` | 499.9 RPS (24.9 ms) | 444.6 RPS | 1.0 RPS (3.94 s) | **840.2 RPS** | 36.6 RPS (640 ms) |
| **rust-poem** | Postgres `500m+500m` | 111.2 RPS (119.8 ms) | 164.3 RPS | **3.4 RPS (1.10 s)** | 700.9 RPS | **541.0 RPS (43.0 ms)** |
| **go-stdlib** | SQLite `500m` | 202.0 RPS (89.2 ms) | 166.5 RPS | 0.9 RPS (3.99 s) | 697.8 RPS | 36.8 RPS (451 ms) |
| **go-stdlib** | SQLite `1000m` | 401.7 RPS (28.5 ms) | 275.0 RPS | 2.0 RPS (1.96 s) | **836.7 RPS** | 36.7 RPS (449 ms) |
| **go-stdlib** | Postgres `500m+500m` | 104.7 RPS (117.0 ms) | **304.6 RPS** | **2.5 RPS (1.49 s)** | 686.3 RPS | **513.2 RPS (43.9 ms)** |
| **node-express** | SQLite `500m` | 469.6 RPS (17.7 ms) | 375.8 RPS | 1.1 RPS (3.50 s) | 794.0 RPS | 35.8 RPS (656 ms) |
| **node-express** | SQLite `1000m` | **894.3 RPS (16.7 ms)** | **833.6 RPS** | **2.3 RPS (1.70 s)** | 818.1 RPS | 35.7 RPS (660 ms) |
| **node-express** | Postgres `500m+500m` | 125.8 RPS (107.1 ms) | 184.7 RPS | 1.0 RPS (3.51 s) | 410.1 RPS | **298.8 RPS (73.9 ms)** |
| **node-nestjs** | SQLite `500m` | 400.2 RPS (20.6 ms) | 313.4 RPS | 1.1 RPS (3.49 s) | 739.6 RPS | 35.7 RPS (652 ms) |
| **node-nestjs** | Postgres `500m+500m` | 131.2 RPS (109.3 ms) | 144.5 RPS | 0.7 RPS (4.94 s) | 461.8 RPS | **310.1 RPS (69.3 ms)** |
| **java-spring** | Postgres `500m+500m` (warm) | 139.4 RPS (103.8 ms) | 181.2 RPS | 2.5 RPS (1.60 s) | 598.7 RPS | **277.9 RPS (79.1 ms)** |

**Complex-query verdict**:
- **Complex read-only joins & FTS (`join_report`, `fts_search`)**: SQLite with native C bindings (`better-sqlite3`, `sqlx-sqlite`) **beats `500m` Postgres by 2×–7×**! Under `500m` Postgres, the DB container itself saturates at `0.44–0.47 cores`, capping *every* stack around `105–139 RPS` on the 4-table join regardless of language.
- **Short concurrent ACID writes (`tx_orders`)**: Surprisingly, SQLite WAL with `BEGIN IMMEDIATE` and zero network latency (`794–840 RPS`) **still beats `500m` Postgres (`410–701 RPS`)** when transactions are short (~1 ms)! Every Postgres transaction pays 5 sequential network round-trips (`BEGIN`, `SELECT FOR UPDATE`, `UPDATE`, `INSERT`, `COMMIT`) plus MVCC tuple overhead.
- **Large streaming exports (`csv_export`)**: Postgres beats SQLite on compiled stacks (`3.4` vs `1.0 RPS` on Rust; `2.5` vs `2.0 RPS` on Go) because Postgres runs the join in a separate process while the API formats CSV concurrently.
- **I/O inside transactions (`io_in_tx`)**: The **decisive failure mode of SQLite**. Holding a single global write lock across a 25 ms external HTTP call caps throughput at **36.8 RPS** regardless of CPU (`500m` or `1000m`) or language. PostgreSQL's row-level locking (`FOR UPDATE`) scales to **541 RPS (14.7× higher)** with p50 latency **15× lower** (43 ms vs 639 ms).

---

## 4. SQLite Scaling (`0.5 vCPU` → `1.0 vCPU`)

Doubling the SQLite API container from `500m` to `1000m` (giving it the exact same `1.0 vCPU` total budget as `500m API + 500m external DB`) clearly separates CPU-bound vs lock-bound workloads:

| Scenario | `rust-poem` (`500m → 1000m`) | `go-stdlib` (`500m → 1000m`) | `node-express` (`500m → 1000m`) | Bottleneck at `1000m` |
|---|---|---|---|---|
| `crud_read` | 7,092 → **11,053** (`1.56×`) | 3,654 → **7,245** (`1.98×`) | 2,185 → **3,607** (`1.65×`) | CPU / single JS event loop (Node) |
| `fts_search` | 299 → **445** (`1.49×`) | 167 → **275** (`1.65×`) | 376 → **834** (`2.22×`) | CPU (FTS5 scoring) |
| `join_report` | 253 → **500** (`1.98×`) | 202 → **402** (`1.99×`) | 470 → **894** (`1.90×`) | CPU (in-process 4-table join) |
| `csv_export` | 0.4 → **1.0** (`2.50×`) | 0.9 → **2.0** (`2.22×`) | 1.1 → **2.3** (`2.09×`) | CPU (join + CSV formatting) |
| `crud_write` | 1,051 → 1,056 (`1.00×`) | 879 → 1,063 (`1.21×`) | 816 → 980 (`1.20×`) | **SQLite WAL single-writer ceiling** |
| `tx_orders` | 834 → 840 (`1.01×`) | 698 → 837 (`1.20×`) | 794 → 818 (`1.03×`) | **SQLite WAL single-writer ceiling (~835 RPS)** |
| `io_in_tx` | 36.8 → 36.6 (`0.99×`) | 36.8 → 36.7 (`1.00×`) | 35.8 → 35.7 (`1.00×`) | **Global write lock held during 25 ms I/O** |

---

## 5. Database Engine Comparison (SQLite vs PostgreSQL 17 vs MySQL 8.4 vs MongoDB 8)

All runs below are loopback with `500m` API + `500m` DB (or `500m` combined for SQLite):

### 5.1 Compiled Stacks (`go-stdlib` & `rust-poem`) across SQLite, PostgreSQL 17, MySQL 8.4

| Scenario | `rust` SQLite | `rust` Postgres | `rust` MySQL | `go` SQLite | `go` Postgres | `go` MySQL |
|---|---:|---:|---:|---:|---:|---:|
| `crud_read` | **7,091.8** | 3,172.6 | 2,574.9 | 3,654.3 | **3,703.3** | 2,687.0 |
| `crud_write` | 1,051.3 | **1,163.8** | 207.1 | 879.2 | **1,096.8** | 223.4 |
| `fts_search` | **298.9** | 164.3 | 118.9 | 166.5 | **304.6** | 112.5 |
| `tx_orders` | **833.5** | 700.9 | 424.6 | **697.8** | 686.3 | 414.1 |
| `join_report` | **253.1** | 111.2 | 74.7 | **202.0** | 104.7 | 73.6 |
| `csv_export` | 0.4 | **3.4** | 1.4 | 0.9 | **2.5** | 1.4 |
| `image_upload` | **212.8** | 207.6 | 146.8 | 255.4 | **301.1** | 191.9 |
| `io_in_tx` | 36.8 | **541.0** | 329.2 | 36.8 | **513.2** | 294.3 |
| **DB Mem Peak** | 0 MB | 202–350 MB | 689–728 MB | 0 MB | 350 MB | 581–635 MB |

### 5.2 Node Express across All 4 Databases (Including Bonus MongoDB 8)

| Scenario | SQLite (`500m`) | PostgreSQL 17 (`500m+500m`) | MongoDB 8 (`500m+500m`) | Winner |
|---|---:|---:|---:|---|
| `crud_read` | **2,184.6** (231 µs) | 1,586.8 (518 µs) | 769.9 (959 µs) | SQLite (`2.8×` vs Mongo) |
| `crud_write` | **815.9** (588 µs) | 574.3 (1,414 µs) | 590.0 (1,475 µs) | SQLite; **Mongo beats PG** |
| `fts_search` | **375.8** (1,340 µs) | 184.7 (3,329 µs) | 38.8 (16,752 µs) | SQLite (`9.7×` vs Mongo) |
| `tx_orders` | **794.0** (629 µs) | 410.1 (2,052 µs) | 456.5 (1,926 µs) | SQLite; **Mongo beats PG (+11%)** |
| `join_report` | **469.6** (1,069 µs) | 125.8 (5,383 µs) | 16.1 (51,020 µs) | SQLite (`29×` vs Mongo) |
| `csv_export` | **1.1** (3.50 s) | 1.0 (3.51 s) | **0.0** (>20 s timeout) | SQLite / Postgres |
| `image_upload` | **177.3** | 166.7 | 173.2 | Tie (disk/SHA-256 bound) |
| `io_in_tx` | 35.8 (656 ms) | **298.8** (73.9 ms) | 295.2 (73.8 ms) | Postgres / Mongo (`8.3×` vs SQLite) |

*Note on MySQL 8.4 `crud_write` (`~207–223 RPS`)*: With durable `innodb_flush_log_at_trx_commit=1` and a `FULLTEXT` index on `products`, InnoDB's synchronous redo flush + FTS sync queue creates a ~5× write penalty relative to PostgreSQL 17's WAL + GIN fast-update pending list.

---

## 6. Language, Framework & Driver Deep Dive

### 6.1 Go `net/http` vs Go `gin` (Isolated on SQLite `500m` Loopback)

| Scenario | `go-stdlib` RPS | `go-gin` RPS | Delta | `go-stdlib` µs/req | `go-gin` µs/req |
|---|---:|---:|---:|---:|---:|
| `crud_read` | 3,654.3 | 3,703.1 | +1.3% | 137.4 | 135.4 |
| `crud_write` | 879.2 | 904.8 | +2.9% | 566.2 | 550.7 |
| `fts_search` | 166.5 | 108.7 | -34.7% | 3,033.9 | 4,641.2 |
| `tx_orders` | 697.8 | 740.2 | +6.1% | 716.0 | 677.8 |
| `join_report` | 202.0 | 195.1 | -3.4% | 2,497.6 | 2,582.6 |
| `csv_export` | 0.9 | 1.0 | +11% | 527,526 | 500,086 |
| `io_in_tx` | 36.8 | 36.6 | -0.5% | 1,251.2 | 1,290.2 |

**Takeaway**: Standard library `net/http` (Go 1.27 `ServeMux`) and `gin` (ReleaseMode, no access logger) have **negligible framework difference** (within run-to-run noise on CRUD, transactions, joins, and CSV). The `fts_search` delta stems from subtle FTS query construction rather than router overhead.

### 6.2 Node `Express` vs Node `NestJS + TypeORM` (`500m` Loopback)

| Scenario | Express (SQLite) | NestJS (SQLite) | NestJS Overhead | Express (PG) | NestJS (PG) | NestJS Overhead |
|---|---:|---:|---:|---:|---:|---:|
| `crud_read` | 2,184.6 | 1,105.4 | **-49.4%** | 1,586.8 | 753.7 | **-52.5%** |
| `crud_write` | 815.9 | 442.2 | **-45.8%** | 574.3 | 328.7 | **-42.8%** |
| `fts_search` | 375.8 | 313.4 | -16.6% | 184.7 | 144.5 | -21.8% |
| `tx_orders` | 794.0 | 739.6 | -6.9% | 410.1 | 461.8 | +12.6% |
| `join_report` | 469.6 | 400.2 | -14.8% | 125.8 | 131.2 | +4.3% |
| `csv_export` | 1.1 | 1.1 | 0% | 1.0 | 0.7 | -30.0% |
| `io_in_tx` | 35.8 | 35.7 | -0.3% | 298.8 | 310.1 | +3.8% |
| **API Mem Peak** | 52–96 MB | 144–222 MB | **+2.5× RAM** | 56–74 MB | 113–134 MB | **+2.0× RAM** |

**Takeaway**: NestJS + TypeORM costs **~45–52% throughput and ~2–2.5× memory** on simple CRUD endpoints (DI container, pipes, entity hydration), but once queries become DB-bound (`join_report`, `tx_orders`, `io_in_tx`), **the framework tax disappears**.

### 6.3 Java 25 + Spring Boot 4.1.1: The Cold vs Warm JVM Effect under `0.5 vCPU`

| Scenario | Postgres Cold (5s warmup) | Postgres Warm (15s+ warmup) | Speedup | MySQL Cold (15s warmup) | MySQL Warm (steady-state) | Speedup |
|---|---:|---:|---:|---:|---:|---:|
| `crud_read` | 173.6 RPS | **930.6 RPS** | **5.36×** | 110.3 RPS | **547.0 RPS** | **4.96×** |
| `crud_write` | 133.1 RPS | **574.0 RPS** | **4.31×** | 93.7 RPS | **192.3 RPS** | **2.05×** |
| `tx_orders` | 198.8 RPS | **598.7 RPS** | **3.01×** | 146.1 RPS | **298.7 RPS** | **2.04×** |
| `io_in_tx` | 156.4 RPS | **277.9 RPS** | **1.78×** | 121.5 RPS | **199.2 RPS** | **1.64×** |
| `join_report` | 135.2 RPS | **139.4 RPS** | 1.03× | 82.6 RPS | — | — |
| `csv_export` | 2.5 RPS | **2.5 RPS** | 1.00× | 1.3 RPS | — | — |

**Critical operational lesson for Kubernetes `500m` pods**: Under a strict `0.5 vCPU` CFS quota, HotSpot's C2 JIT compiler competes with request threads and takes **20–40 seconds of active traffic** to reach peak performance — causing **3×–5× lower throughput** right after pod rollout/autoscaling! Once warm, Java 25 Spring Boot 4 is very competitive (`599 RPS` on `tx_orders`, `#1` on Postgres `join_report` at `139.4 RPS`, tied with Go on `csv_export` at `2.5 RPS`), though its memory footprint (`~310 MB` steady-state, `680 MB` during streaming CSV) is **25×–55× larger** than Go/Rust.

### 6.4 SQLite Driver Implementation Surprises
- **`modernc.org/sqlite` (Go)** is pure-Go transpiled C (`CGO_ENABLED=0`) — super clean static `scratch` binaries, **3,654 RPS** on simple reads, but ~2× slower CPU throughput inside SQLite's query engine (`fts_search`, `join_report`) than native C SQLite.
- **`better-sqlite3` (Node)** runs native compiled ARM64 C SQLite synchronously in-process — beating both Go and Rust on `fts_search` (`834 RPS` at `1000m`) and `join_report` (`894 RPS` at `1000m`).
- **`sqlx-sqlite` (Rust)** wraps native C SQLite behind a background worker thread + async channel per row — unbeatable on single-row queries (`11,053 RPS` at `1000m`, `64.4 µs/req`), but slower on 50,000-row streaming exports (`0.4–1.0 RPS`) due to per-row cross-thread channel hops (where `rusqlite` in `spawn_blocking` batching would be faster).

---

## 7. Loopback vs Real Network (Tailscale HTTPS vs Remote WAN + Cloudflare)

### 7.1 `crud_read` & `join_report` Across Network Paths (`500m` API)

| Stack + DB | Loopback RPS (p50) | Tailscale HTTPS ~23ms RPS (p50) | Remote WAN + CF ~166ms RPS (p50) | Tailscale API Cores (`crud_read`) |
|---|---|---|---|---:|
| **rust-poem + SQLite** | 7,091.8 (2.78 ms) | **1,343.4** (22.94 ms) | **183.9** (166.24 ms) | **0.253** (209 µs/req) |
| **go-stdlib + SQLite** | 3,654.3 (3.67 ms) | 1,327.9 (23.01 ms) | — | 0.362 (303 µs/req) |
| **node-express + SQLite** | 2,184.6 (8.49 ms) | 1,191.0 (24.06 ms) | — | 0.421 (394 µs/req) |
| **go-stdlib + Postgres** | 3,703.3 (7.14 ms) | 1,279.8 (23.81 ms) | 178.7 (167.66 ms) | 0.281 (+0.133 DB) |
| **java-spring + Postgres** | 930.6 warm (19.3 ms) | 184.6* (158.3 ms) | — | 0.419 (+0.037 DB) |

*\*On Tailscale, 23 ms RTT reduced warmup request count during the 15 s window, keeping Java in C1/C2 transition during `crud_read` — a real-world demonstration of how WAN latency prolongs JVM warmup under tight CPU quotas.*

### 7.2 Key Real-Network Insights
- **Throughput compression vs CPU headroom**: Over 23 ms RTT with 32 concurrent connections, Little's Law caps max RPS near `32 / 0.023s ≈ 1,390 RPS`. Rust (`1,343`), Go (`1,328`), and Node Express (`1,191`) look nearly identical in RPS, **but Rust uses 40% less CPU than Node** (`0.253` vs `0.421` cores), allowing far higher multi-tenant density or burst concurrency.
- **Bandwidth ceiling on uploads (`image_upload`)**: Over Tailscale WAN, every stack converged at **44–45 RPS** (~11.5 MB/s ≈ 92 Mbps uplink ceiling) with p50 = `165–173 ms`.
- **Cloudflare Edge caching surprise on `.csv` (`wan-cf`)**: Both `rust-poem + SQLite` (`5.75 RPS`, `34.28 MB/s`, `719 MB` in 20 s, `api_cores = 0.026`) and `go-stdlib + Postgres` (`5.60 RPS`, `33.39 MB/s`, `api_cores = 0.000`, `db_cores = 0.006`) were **automatically cached by Cloudflare Edge** because `.csv` is a default-cacheable file extension when no `Cache-Control: private, no-store` header is set! Always set explicit `Cache-Control: no-store` on dynamic authenticated CSV exports behind a CDN.
- **Server-side lock bottlenecks ignore WAN latency**: Even at 166 ms WAN RTT (`wan-cf`), `rust-poem + SQLite` `io_in_tx` stayed pinned at **35.4 RPS** (`p50 = 645 ms`), whereas `go-stdlib + Postgres` reached **112.0 RPS** (`p50 = 200 ms`).

---

## 8. PostgreSQL Internal Plain vs TLS (`sslmode=require`)

Measured on `go-stdlib + PostgreSQL 17` (`500m` API + `500m` DB, ARM64 loopback):

| Scenario | Plain (`sslmode=disable`) | TLS (`sslmode=require`) | RPS Delta | CPU µs/req Plain → TLS | CPU Cost Delta |
|---|---:|---:|---:|---:|---:|
| `crud_read` | 3,703.3 RPS | 3,231.0 RPS | **-12.8%** | 243.7 → 300.6 µs | **+23.3%** |
| `crud_write` | 1,096.8 RPS | 994.7 RPS | **-9.3%** | 708.1 → 743.1 µs | +4.9% |
| `tx_orders` | 686.3 RPS | 548.7 RPS | **-20.0%** | 1,090.0 → 1,309.0 µs | **+20.1%** |
| `join_report` | 104.7 RPS | 99.3 RPS | -5.2% | 5,465.6 → 6,307.3 µs | +15.4% |
| `csv_export` | 2.5 RPS | 2.4 RPS | -4.0% | 341,739 → 359,923 µs | +5.3% |

**Takeaway**: On persistent pooled connections (no per-request TLS handshake), record-layer AES-GCM encryption adds **~5–23% CPU/req** depending on round-trip density, hitting chatty multi-statement transactions (`tx_orders`: -20%) hardest while barely touching heavy joins or bulk streams (-4 to -5%).

---

## 9. CPU Efficiency Ranking (`total_cpu_usec_per_req`) & Practical Decision Guide

Lower `µs CPU / req` = more requests per vCPU dollar:

| Workload | Most CPU-Efficient (`500m` Loopback) | Runner-Up | Highest Cost (`500m` Loopback) |
|---|---|---|---|
| `crud_read` | `rust-poem + SQLite` (**70.5 µs**) | `go-gin + SQLite` (135.4 µs) | `java-spring + MySQL` warm (1,438 µs) |
| `crud_write` | `rust-poem + SQLite` (**388.9 µs**) | `rust-poem + PG` (544.3 µs) | `java-spring + MySQL` warm (3,641 µs) |
| `fts_search` | `node-express + SQLite` (**1,340 µs**) | `node-nestjs + SQLite` (1,615 µs) | `node-express + MongoDB` (16,752 µs) |
| `tx_orders` | `rust-poem + SQLite` (**516.7 µs**) | `node-express + SQLite` (629.2 µs) | `java-spring + MySQL` warm (2,860 µs) |
| `join_report` | `node-express + SQLite` (**1,069 µs**) | `node-nestjs + SQLite` (1,263 µs) | `node-express + MongoDB` (51,020 µs) |
| `csv_export` | `rust-poem + PG` (**245.7 ms**) | `go-stdlib + PG` (341.7 ms) | `node-express + MongoDB` (>20s timeout) |
| `image_upload` | `go-stdlib + SQLite` (**885.0 µs**) | `go-stdlib + PG` (1,131 µs) | `java-spring + MySQL` (6,435 µs) |
| `io_in_tx` | `rust-poem + PG` (**1,203 µs**, 541 RPS) | `go-stdlib + PG` (1,498 µs, 513 RPS) | `java-spring + MySQL` warm (4,070 µs) |

### Practical Recommendations for Resource-Constrained Deployments (`<= 1 vCPU`)
1. **Read-heavy, single-node apps with short writes**: **Rust or Go + embedded SQLite (WAL, `BEGIN IMMEDIATE`, split reader/writer pools)** delivers the highest throughput per core and smallest memory footprint (25–50 MB) — **provided you NEVER perform network I/O inside a write transaction**.
2. **General-purpose multi-writer / SaaS apps**: **Go (`net/http` or `gin`) or Rust + PostgreSQL 17** is the most balanced stack — tiny memory footprint (`5–15 MB` API), instant cold start (no JIT warmup cliff), 14× higher concurrent TX+I/O scalability than SQLite, and 1.6×–5× faster than MySQL 8.4.
3. **Node.js ecosystems**: Plain **Express** gives ~2× the CRUD throughput and half the memory of **NestJS + TypeORM**, but if your endpoints are predominantly complex DB queries, NestJS's architectural ergonomics cost only ~10–15% RPS.
4. **Java / Spring Boot on `0.5 vCPU`**: Avoid `500m` CPU limits if pods autoscale frequently (20–40 s JIT warmup penalty), or use GraalVM Native Image / CRaC / higher startup CPU burst limits (`1–2 vCPU` burst). Once warm, `JdbcTemplate` + HikariCP matches or beats Go/Rust on DB-bound joins.
5. **MongoDB 8**: Great fit for write-heavy document workloads and atomic single-document updates (`crud_write`, `tx_orders`), poor fit for normalized multi-collection `$lookup` joins or bulk analytical exports.

---

*Complete raw JSON telemetry (213 files), CSV export (`results/summary.csv`), and full per-scenario tables (`results/TABLES.md`) are committed in this repository.*

# ManyBench — Full Benchmark Report (v2: Shared 1.0 vCPU Parity)

**29 configurations · 200 measured scenario runs · ARM64 K3s with exact cgroup v2 Pod + Container telemetry (`anon` vs `file` RAM) · VM peak 89.8% (zero host saturation)**

This report benchmarks **7 production-style backend stacks** across **4 databases** (`SQLite WAL + mmap 1GB`, `PostgreSQL 17`, `MySQL 8.4`, `MongoDB 8 Replica Set ACID`), **durability & batching modes** (strict durable vs relaxed async group commit vs SQLite `SAVEPOINT` batch TX), **DB transport security** (PostgreSQL plain vs TLS `sslmode=require`), **SQLite CPU scaling** (`500m` vs `1000m`), and **WAN via Cloudflare Edge** (driven from **GitHub Actions `ubuntu-24.04`** with `Cache-Control: private, no-store` -> `cf-cache-status: BYPASS`).

### Methodology Guarantees (v2 Fairness Audit Fixes)
- **Exact 1.0 vCPU shared budget (`PodLevelResources`):** External DBs run as native Kubernetes sidecar containers (`restartPolicy: Always`) inside the same Pod as the API, sharing a single **`1000m` (`1.0 vCPU`)** cgroup v2 quota — eliminating idle-CPU waste from rigid `500m + 500m` splits and giving direct 1:1 parity against `SQLite 1000m`.
- **Freshly seeded 65,050-row DB per stack:** Every single deployment runs an automated `initContainer` seeder (`-reset=true`) before the API starts — zero leftover rows or index bloat across stacks.
- **Read-only-first scenario order:** `crud_read` → `fts_search` → `join_report` → `csv_export` → `crud_write` → `tx_orders` → `io_in_tx` → `image_upload` (uploads last so page cache never pollutes earlier runs, and writes never mutate FTS/join datasets).
- **SQL round-trip parity:** Single-query streaming CSV across every stack (including `pg-query-stream` / `stmt.iterate()` / `mysql2` stream in `node-express`) and matching `INSERT`/`UPDATE ... RETURNING` round-trips across Go, Rust, and Node.
- **Honest timeout & window telemetry:** Loopback runs execute `cgsnap` + `loadgen` + `cgsnap` in a single SSH invocation (eliminating SSH window dilution), `loadgen` reports uncompleted in-flight timeouts as errors (4 errors on MongoDB `csv_export`), and `cgsnap` reports `memory.stat` `anon` RSS separately from `mmap`/page cache.
- **Quiet host verified:** All user cluster workloads (`minecraft`, `plinth`, `agyx`, `bitprep`, `checkup`, `hello-world`) were paused during measurements (`9.1 GiB` free RAM). Across all 200 runs, host VM CPU peaked at **89.8%** (never saturated).

---

## 1. Headline Findings

1. **Shared `1.0 vCPU` + clean DBs completely removed earlier anomalies:**
   - `go-stdlib` vs `go-gin` on SQLite `fts_search` are now **identical (`392.3` vs `392.1 RPS`, 0.05% delta)** — confirming the v1 `-34.7%` gap was state drift from `crud_write`.
   - All Postgres stacks on `fts_search` converged cleanly on the real GIN ceiling (`285.6–340.2 RPS` with DB using `0.81–0.91` cores of the shared `1.0 vCPU`).
2. **SQLite (`mmap=1GB`) dominates reads & joins; Postgres 17 wins concurrent writes & I/O-in-TX:**
   - **Reads & Joins (`1000m` equal CPU):** `rust-poem + SQLite` hits **10,997 RPS** on `crud_read` (**2.5×** Postgres `4,402 RPS`, `64.2 µs/req`, `4.6 MB` anon RAM). `node-express + SQLite` (`better-sqlite3` native C) hits **893 RPS** on 4-table `join_report` (**3.3×** Postgres `272 RPS`) and **904 RPS** on `fts_search` (`node-nestjs` hits **910 RPS**).
   - **Writes & Short TXs (`1000m`):** Durable Postgres (`1,489 RPS` Go / `1,403 RPS` Rust on `crud_write`; `1,082 RPS` Rust on `tx_orders`) now **beats standard SQLite** (`1,168 / 1,101` `crud_write`; `802–832` `tx_orders`).
   - **Matching durability (`postgres-async`, `synchronous_commit=off` ≈ SQLite WAL `NORMAL`):** Rust + Postgres async jumps to **2,482 RPS** on `crud_write` (2.25× standard SQLite), **1,326 RPS** on `tx_orders`, and **800 RPS** on `io_in_tx` (**22.5×** SQLite's `35.6 RPS`).
3. **SQLite Batch TX (`SAVEPOINT` per HTTP request) doubles SQLite write throughput cleanly:**
   - Grouping concurrent writes into one `BEGIN IMMEDIATE` (1 ms max wait, max 32 ops) with individual `SAVEPOINT` rollback preserves exact per-request HTTP error codes (`404`/`409`) without hacks:
   - `rust-poem`: `crud_write` **1,101 → 2,021 RPS (+84%)**, `tx_orders` **802 → 1,728 RPS (+115%, 2.15×)** (beating even `postgres-async` `1,326 RPS`!).
   - `go-stdlib`: `crud_write` **1,168 → 1,695 RPS (+45%)**, `tx_orders` **824 → 1,321 RPS (+60%)**.
   - As expected, `io_in_tx` stays pinned at **35–36 RPS** (external HTTP cannot share the global SQLite write lock).
4. **MySQL 8.4's write cliff was its default double `fsync` (InnoDB redo + binlog):**
   - Under durable defaults (`flush=1` + `sync_binlog=1`), `crud_write` stalls at **213–277 RPS**.
   - With `mysql-async` (`flush=2` + `sync_binlog=0`), Rust jumps **5.74×** (`243 → 1,392 RPS`), Go jumps **4.85×** (`257 → 1,245 RPS`), `tx_orders` hits `1,050 RPS`, and `io_in_tx` hits `709 RPS` — still behind Postgres async (`2,482 / 1,326 / 800`) and using **2–3× more RAM** (`~580–710 MB` vs `~150–310 MB`).
5. **MongoDB 8 with real 1-node Replica Set (`rs0`) ACID transactions trails Postgres everywhere:**
   - Replacing standalone updates with real `session.withTransaction()`: `tx_orders` drops to **251.8 RPS** (**2.47× slower** than Express+Postgres `621.4 RPS`), `io_in_tx` is **182.9 RPS** (**2.2× slower** than Express+Postgres `405.0 RPS`, though still **5.3× faster** than SQLite), `crud_write` is **372.4 RPS**, `join_report` is **35.2 RPS** (**6.7× slower** than Postgres), and 50k-row `$lookup` `csv_export` timed out (**0 completed, 4 errors**).
6. **GitHub Actions WAN (`wan-cf`, ~200 ms RTT via Cloudflare) with `cf-cache-status: BYPASS`:**
   - Adding `Cache-Control: private, no-store` prevented edge caching (`csv_export`: `2.2 RPS` Go+Postgres vs `0.9 RPS` Rust+SQLite hitting origin directly).
   - `io_in_tx` over ~200 ms WAN still shows a **3.2×** gap (`107.8` Go+PG vs `33.8 RPS` Rust+SQLite).

---

## 2. Head-to-Head at Equal 1.0 vCPU (`1000m` Shared Pod vs SQLite `1000m`)

### 2.1 Read-Heavy Workloads (Clean Seeded DB, Read-Only First)

| Stack | DB (`1000m`) | `crud_read` RPS | `crud_read` µs/req | `fts_search` RPS | `join_report` RPS | `csv_export` RPS (p50) | API Anon / DB RAM |
|---|---|---:|---:|---:|---:|---:|---:|
| **rust-poem** | SQLite (`mmap 1GB`) | **10,997.1** | **64.2** | 588.8 | 672.5 | 0.8 (4.27 s) | 4.6 MB / 0 |
| **go-stdlib** | SQLite (`mmap 1GB`) | 7,513.6 | 130.5 | 392.3 | 617.7 | 2.5 (1.55 s) | 10.4 MB / 0 |
| **go-gin** | SQLite (`mmap 1GB`) | 6,978.2 | 139.4 | 392.1 | 597.0 | 2.6 (1.43 s) | 9.4 MB / 0 |
| **node-express** | SQLite (`mmap 1GB`) | 3,617.3 | 224.6 | 904.2 | **893.1** | 2.8 (1.40 s) | 47.4 MB / 0 |
| **node-nestjs** | SQLite (`mmap 1GB`) | 2,223.6 | 402.0 | **910.4** | 819.5 | 2.4 (1.65 s) | 143.9 MB / 0 |
| **rust-poem** | PostgreSQL 17 | **4,401.5** | 223.3 | **340.2** | **271.6** | **4.7 (0.84 s)** | **3.0 MB** / 189 MB |
| **go-stdlib** | PostgreSQL 17 | 4,286.5 | 230.4 | 285.6 | 252.6 | 3.0 (1.30 s) | 8.1 MB / 160 MB |
| **node-express** | PostgreSQL 17 | 2,090.1 | 468.6 | 292.8 | 236.4 | 1.8 (2.03 s) | 78.5 MB / 187 MB |
| **node-nestjs** | PostgreSQL 17 | 1,376.9 | 725.3 | 309.5 | 219.1 | 1.9 (1.96 s) | 162.0 MB / 187 MB |
| **java-spring** | PostgreSQL 17 (warm) | 1,021.2 | 1,019.2 | 194.7 | 254.5 | 3.1 (1.19 s) | 470.3 MB / 220 MB |
| **rust-poem** | MySQL 8.4 | 3,580.2 | 275.7 | 318.7 | 165.2 | 1.9 (1.75 s) | 3.5 MB / 659 MB |
| **go-stdlib** | MySQL 8.4 | 2,989.9 | 332.6 | 294.0 | 157.3 | 1.9 (2.04 s) | 7.7 MB / 578 MB |
| **node-express** | MySQL 8.4 | 2,769.8 | 356.3 | 291.9 | 157.1 | 1.6 (2.34 s) | 110.4 MB / 577 MB |
| **node-nestjs** | MySQL 8.4 | 1,788.1 | 555.3 | 294.5 | 153.2 | 1.4 (2.43 s) | 150.9 MB / 577 MB |
| **java-spring** | MySQL 8.4 (warm) | 544.0 | 1,925.6 | 159.7 | 134.2 | 1.5 (2.59 s) | 488.5 MB / 596 MB |
| **node-express-mongo** | MongoDB 8 (RS ACID) | 875.9 | 1,161.8 | 111.4 | 35.2 | 0.0 (timeout, 4 err) | 139.1 MB / 518 MB |

### 2.2 Write & Transactional Workloads: Durable vs Async Group Commit vs SQLite Batch TX (`1000m`)

| Stack | DB & Mode (`1000m`) | `crud_write` RPS (p50) | `tx_orders` RPS (p50) | `io_in_tx` RPS (p50) | `image_upload` RPS (p50) |
|---|---|---:|---:|---:|---:|
| **rust-poem** | SQLite `NORMAL` | 1,100.5 (7.0 ms) | 801.9 (14.1 ms) | 35.6 (639 ms) | 253.6 (13.0 ms) |
| **rust-poem** | **SQLite Batch TX (`SAVEPOINT`)** | **2,020.8 (5.1 ms)** | **1,727.6 (7.5 ms)** | 35.4 (637 ms) | — |
| **rust-poem** | PostgreSQL 17 durable (`commit=on`) | 1,402.9 (10.8 ms) | 1,082.2 (21.6 ms) | 573.9 (40.3 ms) | 223.3 (16.6 ms) |
| **rust-poem** | **PostgreSQL 17 async (`commit=off`)** | **2,481.6 (4.6 ms)** | **1,325.9 (13.4 ms)** | **799.5 (29.2 ms)** | 308.5 (14.0 ms) |
| **rust-poem** | MySQL 8.4 durable (`flush=1`) | 242.7 (63.3 ms) | 626.3 (36.2 ms) | 378.3 (59.8 ms) | 162.5 (30.1 ms) |
| **rust-poem** | **MySQL 8.4 async (`flush=2, binlog=0`)** | **1,392.1 (8.3 ms)** | **1,050.3 (16.3 ms)** | **708.7 (29.9 ms)** | 271.4 (13.5 ms) |
| **go-stdlib** | SQLite `NORMAL` | 1,167.6 (6.7 ms) | 823.5 (12.5 ms) | 36.6 (398 ms) | 237.5 (14.6 ms) |
| **go-stdlib** | **SQLite Batch TX (`SAVEPOINT`)** | **1,694.6 (6.4 ms)** | **1,320.8 (11.8 ms)** | 36.2 (456 ms) | — |
| **go-stdlib** | PostgreSQL 17 durable (`commit=on`) | 1,489.4 (10.2 ms) | 960.4 (23.4 ms) | 569.6 (40.9 ms) | **315.5 (10.7 ms)** |
| **go-stdlib** | **PostgreSQL 17 async (`commit=off`)** | **2,443.0 (4.6 ms)** | **1,100.3 (16.0 ms)** | **779.5 (29.6 ms)** | 269.6 (6.9 ms) |
| **go-stdlib** | MySQL 8.4 durable (`flush=1`) | 256.5 (61.5 ms) | 554.6 (40.1 ms) | 352.5 (64.2 ms) | 196.3 (23.3 ms) |
| **go-stdlib** | **MySQL 8.4 async (`flush=2, binlog=0`)** | **1,245.1 (9.2 ms)** | **849.6 (21.1 ms)** | **633.6 (33.7 ms)** | 286.0 (8.5 ms) |
| **node-express** | SQLite `NORMAL` | 1,023.8 (8.0 ms) | 830.2 (13.5 ms) | 34.7 (651 ms) | 260.1 (10.9 ms) |
| **node-express** | PostgreSQL 17 durable | 1,149.3 (13.1 ms) | 621.4 (35.4 ms) | 405.0 (56.2 ms) | 194.1 (15.7 ms) |
| **node-express** | MySQL 8.4 durable | 276.7 (56.4 ms) | 469.7 (46.6 ms) | 273.6 (79.8 ms) | 162.8 (30.5 ms) |
| **node-express-mongo** | MongoDB 8 (RS ACID) | 372.4 (38.4 ms) | 251.8 (93.6 ms) | 182.9 (121.9 ms) | 143.8 (42.5 ms) |

---

## 3. SQLite Scaling (`500m` → `1000m`), TLS & GitHub Actions WAN

### 3.1 SQLite `500m` → `1000m` (`mmap_size = 1GB`)

| Scenario | `rust-poem` (`500m → 1000m`) | `go-stdlib` (`500m → 1000m`) | `node-express` (`500m → 1000m`) | Scaling Bottleneck |
|---|---|---|---|---|
| `crud_read` | 7,201 → **10,997** (`1.53×`) | 3,790 → **7,514** (`1.98×`) | 2,214 → **3,617** (`1.63×`) | CPU / single event loop (Node) |
| `fts_search` | 310 → **589** (`1.90×`) | 200 → **392** (`1.96×`) | 478 → **904** (`1.89×`) | CPU (FTS5 BM25) |
| `join_report` | 345 → **673** (`1.95×`) | 301 → **618** (`2.05×`) | 483 → **893** (`1.85×`) | CPU (4-table join) |
| `csv_export` | 0.4 → **0.8** (`2.00×`) | 1.2 → **2.5** (`2.08×`) | 1.4 → **2.8** (`2.00×`) | CPU (join + streaming CSV) |
| `crud_write` | 1,090 → 1,101 (`1.01×`) | 755 → 1,168 (`1.55×`) | 735 → 1,024 (`1.39×`) | WAL single-writer lock (`~1.1k RPS`) |
| `tx_orders` | 790 → 802 (`1.02×`) | 635 → 824 (`1.30×`) | 793 → 830 (`1.05×`) | WAL single-writer lock (`~820 RPS`) |
| `io_in_tx` | 35.2 → 35.6 (`1.01×`) | 36.8 → 36.6 (`0.99×`) | 34.7 → 34.7 (`1.00×`) | Global write lock during 25 ms HTTP |

### 3.2 PostgreSQL 17 Plain vs TLS (`sslmode=require`, `go-stdlib`, `1000m` Shared Pod)

| Scenario | Plain RPS | TLS RPS | RPS Delta | CPU µs/req Plain → TLS | CPU Delta |
|---|---:|---:|---:|---:|---:|
| `crud_read` | 4,286.5 | 3,498.3 | **-18.4%** | 230.4 → 283.1 µs | **+22.9%** |
| `crud_write` | 1,489.4 | 1,368.2 | -8.1% | 532.0 → 586.2 µs | +10.2% |
| `tx_orders` | 960.4 | 811.6 | **-15.5%** | 1,010.9 → 1,247.7 µs | **+23.4%** |
| `join_report` | 252.6 | 243.4 | -3.6% | 4,011.9 → 4,178.7 µs | +4.2% |
| `csv_export` | 3.0 | 2.6 | -13.3% | 329.7 → 378.1 ms | +14.7% |

### 3.3 Remote WAN via Cloudflare (`wan-cf`, GitHub Actions `ubuntu-24.04` Load Generator, `cf-cache-status: BYPASS`)

| Scenario | `rust-poem + SQLite` (`1000m` WAN) | `go-stdlib + Postgres` (`1000m` WAN) | Key Observation |
|---|---:|---:|---|
| `crud_read` | 136.6 RPS (217 ms, 0.040 cores) | 144.0 RPS (200 ms, 0.059 API + 0.070 DB) | ~200 ms RTT bounds concurrency 32 |
| `join_report` | 79.4 RPS (181 ms, 0.145 cores) | 64.2 RPS (226 ms, 0.049 API + 0.238 DB) | SQLite saves ~45 ms server time |
| `csv_export` | 0.9 RPS (3.72 s, 0.964 cores) | **2.2 RPS (1.62 s, 0.364 + 0.336 cores)** | `Cache-Control: private, no-store` -> `BYPASS` |
| `tx_orders` | 100.5 RPS (212 ms) | 100.7 RPS (221 ms) | RTT masks loopback difference |
| `io_in_tx` | 33.8 RPS (644 ms) | **107.8 RPS (206 ms)** | **3.2×** PG advantage survives ~200 ms WAN |
| `image_upload` | 22.8 RPS (314 ms) | 15.8 RPS (296 ms) | WAN upload + Cloudflare TLS ceiling |

---

*All 200 raw JSON telemetry files (`results/raw/`), CSV export (`results/summary.csv`), Markdown tables (`results/TABLES.md`), and interactive web report (`docs/`, with Print/Save-as-PDF support) are committed in this repository.*

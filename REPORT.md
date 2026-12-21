# ManyBench — Full Benchmark Report (v3: Checkpoint Parity, Fair Drivers, Complex Reads, Mixed Workload & 2-Pod GKE Network)

**45 configurations · 410 measured scenario runs · ARM64 K3s with cgroup v2 Pod + Container telemetry · Peak VM CPU 90.7% (zero host saturation) · 0 errors across all 407 SQL runs**

This v3 report resolves every major fairness distortion discovered in v2 across **SQLite**, **PostgreSQL 17**, **MySQL 8.4**, and **MongoDB 8**, adds **2 complex analytical read endpoints** (`analytics_report` multi-table aggregation + `top_products` CTE/window functions), introduces a **30-second general `mixed_workload`** (70% reads / 20% writes / 10% updates), pairs **strict durability (`FULL`/`on`/`flush=1`)** and **async durability (`NORMAL`/`off`/`flush=2`)** honestly, and adds **isolated 2-Pod Kubernetes networking (`k8s-pod` & `k8s-gke-sim` with TLS + `tc netem 0.6ms` RTT)** alongside `sidecar 1000m` and `SQLite 500m`.

---

## 1. Key v3 Fairness Fixes Applied (Empirical Root Causes)

1. **Consistent WAL/Redo Budget (~64 MB) & Out-of-Band Checkpoints:**
   - **SQLite:** `PRAGMA wal_autocheckpoint = 0`, `PRAGMA journal_size_limit = 67108864` (64 MB), modest page cache (`cache_size = -16000` = 16 MB) + `mmap_size = 1GB`, and a **dedicated background checkpointer connection** running `PRAGMA wal_checkpoint(PASSIVE)` every 5 s (non-blocking for writers, matching Postgres `checkpointer` and MySQL `page_cleaner`). Added `SQLITE_SYNC_MODE=FULL` to compare strict per-commit durability directly against Postgres `synchronous_commit=on` and MySQL `flush=1`.
   - **PostgreSQL 17:** `max_wal_size=64MB`, `min_wal_size=32MB`, `checkpoint_timeout=30s`, `random_page_cost=1.1`, `max_connections=150` (API pool `DB_MAX_CONNS=50`).
   - **MySQL 8.4:** `--skip-log-bin` (single-node parity with Postgres's single WAL, eliminating XA 2PC double-fsync), `--performance-schema=OFF`, `--mysqlx=0`, `--skip-name-resolve`, `--innodb-redo-log-capacity=64M`, `--sort-buffer-size=2M`, `--join-buffer-size=2M`, `--tmp-table-size=16M`, `--temptable-max-ram=128M`, `--max-connections=150`.
2. **Schema & Query Parity (Production Idioms):**
   - **SQLite:** Fixed `products_au` trigger (`AFTER UPDATE OF name, description ON products WHEN old.name IS NOT new.name OR old.description IS NOT new.description`) so stock decrements in `tx_orders` no longer re-index FTS5 inside the global write lock.
   - **PostgreSQL:** Replaced expression GIN index with a stored generated column `search_tsv TSVECTOR GENERATED ALWAYS AS (...) STORED` + `GIN(search_tsv)` so `ts_rank()` no longer re-tokenizes every matched row on CPU.
   - **Driver fixes (keeping `modernc.org/sqlite` in Go and `sqlx` in Rust):** Disabled silent loopback TLS on MySQL in Rust `sqlx` and Java JDBC (controlled explicitly via `DB_TLS`); enabled `InterpolateParams=true` in Go MySQL (eliminating 3 TCP round-trips per query); added HikariCP/MySQL JDBC caching + `@DynamicUpdate` (preserving PG HOT updates) + real JDBC streaming CSV + removed read-only `@Transactional` round-trips in `java-spring`; added prepared statement caching (`better-sqlite3`) and named prepared statements (`pg`) in `node-express`; replaced TypeORM `findOneBy`+`save` double-SELECT and guarded SQLite writes with `runSqliteWriteExclusive` in `node-nestjs`; used static `mb_sp` savepoints in SQLite batchers and positional `&str` CSV decoding in `rust-poem`.

---

## 2. Headline Findings

1. **MySQL 8.4 was heavily handicapped by bugs in v2 — in v3 it beats PostgreSQL 17 on simple OLTP, while Postgres dominates analytical SQL:**
   - MySQL RAM dropped nearly in half (**~600–659 MB → 330–338 MB**).
   - `crud_read` (`1000m` sidecar): **MySQL `4,487 RPS` (Rust) / `4,477 RPS` (Go)** beats Postgres (`3,809` / `3,882 RPS`, **+15–18%**).
   - `crud_write` (durable): Rust MySQL jumped **3.7×** (`243 → 896 RPS`), Go MySQL jumped **3.6×** (`257 → 922 RPS`).
   - `tx_orders`: Durable MySQL (`1,018` Rust / `971` Go) matches/edges durable Postgres (`1,001` / `932`); async MySQL (`1,417` Rust / `1,210` Go) beats async Postgres (`1,158` / `1,059`); and in 2-Pod `k8s-gke-sim`, MySQL (`626` Rust / `602` Go) beats Postgres (`478` / `509`) by **+18–31%**.
   - `java-spring + MySQL` `crud_read` nearly doubled (**`544 → 1,050 RPS`**), matching `java-spring + Postgres` (`1,034 RPS`).
   - **Where Postgres still crushes MySQL:** complex/analytical SQL — `fts_search` (**4.4×**, `1,430` vs `328`), `top_products` window functions (**4.4×**, `17.0` vs `3.9`), `analytics_report` (**1.8×**, `27.3` vs `14.8`), `csv_export` (**2.4×**, `5.0` vs `2.1`), and therefore `mixed_workload` (**2.6×**, `216` vs `83 RPS`).
2. **With fair checkpoints & FTS trigger, SQLite shines on reads, writes, AND mixed workloads — and `Batch FULL` beats durable Postgres with identical strict fsync durability:**
   - **Mixed Workload (`mixed_workload`, 30s, 70% reads / 20% writes / 10% updates):** **`node-express + SQLite 1000m` (`better-sqlite3` C + stmt cache) is #1 overall at `287.2 RPS` (`p99 = 323 ms`)**, followed by `node-nestjs + SQLite` (`273.1 RPS`, `p99 = 320 ms`), ahead of all Postgres `1000m` sidecars (`207–220 RPS`, `p99 = 1.8–2.1 s`).
   - Even **`node-express + SQLite 500m`** (half a core!) achieves **`165.7 RPS`** (`p99 = 504 ms`), outperforming every 2-Pod Postgres (`105–130 RPS`) and every `1000m` MySQL (`60–88 RPS`).
   - **Honest Durability Pairing (`1000m`):**
     - **Async/Buffered (`NORMAL` vs `PG off` vs `MySQL flush=2`):** Unbatched SQLite `tx_orders` hits `1,400–1,489 RPS` (Go/Node), beating `PG async` (`1,059–1,158`). With SAVEPOINT Batch TX, SQLite hits **`2,661 RPS` (`crud_write`, Rust)** and **`2,621 RPS` (`tx_orders`, Go)** — **2.3× faster than `PG async`**.
     - **Strict Durable (`FULL` vs `PG on` vs `MySQL flush=1`):** Unbatched `SQLite FULL` drops to **`216–226 RPS`** (single-writer fsync per commit, no group commit). Adding SAVEPOINT Batch TX (`batch-full` = true group commit) jumps **6.7–8.1×** to **`1,490 RPS` (`crud_write`) / `1,840 RPS` (`tx_orders`)** with `p99 = 17.7–22.3 ms`, beating strict durable Postgres (`1,240 / 1,001 RPS`).
   - **Where SQLite still hits hard structural walls:** `io_in_tx` remains locked at **`29–38 RPS`** across all modes (single global write lock during 25 ms external HTTP), vs **`433–566 RPS`** durable / **`710–789 RPS`** async on Postgres & MySQL. Also `rust-poem` (`sqlx-sqlite`) stays at `0.9 RPS` on `csv_export` due to `sqlx`'s per-row cross-thread channel.
3. **2-Pod K8s / GKE Simulation (`500m + 500m` + TLS + `0.6 ms` RTT) shows the real cost of splitting API & DB across Kubernetes Pods:**
   - Moving Postgres from `sidecar 1000m` → `k8s-pod 500m+500m` → `k8s-gke-sim 500m+500m (TLS + 0.6ms)` cuts `rust-poem` `crud_read` (`3,809 → 2,797 → 2,072 RPS`), `tx_orders` (`1,001 → 594 → 478 RPS`), and `mixed_workload` (`216 → 113 → 115 RPS`).
   - Two compounding factors are visible in cgroup telemetry: (a) **rigid 500m/500m Pod split** caps DB at `0.50` cores on analytical/mixed queries while API uses only `0.02–0.10` cores; (b) **Pod networking + TLS + 0.6 ms RTT** adds CPU & round-trip overhead on multi-query OLTP (`tx_orders` drops another `-16%` to `-20%` from `k8s-pod` to `k8s-gke-sim`).
4. **PostgreSQL stored `search_tsv` transformed FTS:** `rust-poem + PG` `fts_search` jumped **4.2×** (`340 → 1,430 RPS`), taking the #1 FTS spot overall ahead of SQLite (`1,012 RPS` Node / `685 RPS` Rust).
5. **MongoDB 8 RS ACID (`1000m` sidecar):** Trailed all 3 SQL engines across every workload (`mixed_workload = 20.7 RPS`, `analytics_report = 1.3 RPS`, `top_products = 0.0 RPS` / 16 timeouts, `csv_export = 0.0 RPS` / connection reset under heavy `$lookup` pressure).

---

## 3. General Mixed Workload (`mixed_workload` — 30s, Concurrency 32, 70% Reads / 20% Writes / 10% Updates)

| Stack | DB / Mode | Topology | CPU Budget | Total RPS | Overall p50 / p99 (ms) | `read_small` p50 | `read_complex` p50 | `write` p50 | `update` p50 | API + DB Cores |
|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|
| **node-express** | SQLite `NORMAL` | sidecar | `1000m` | **287.2** | 99.5 / **322.7** | 97.4 ms | 104.5 ms | 97.7 ms | 89.1 ms | 0.95 + 0.00 |
| **node-nestjs** | SQLite `NORMAL` | sidecar | `1000m` | 273.1 | 105.0 / **320.4** | 103.7 ms | 111.0 ms | 103.9 ms | 102.9 ms | 0.96 + 0.00 |
| **go-gin** | PostgreSQL 17 durable | sidecar | `1000m` | 220.4 | 41.9 / 1,969.9 | 5.7 ms | 88.9 ms | 94.8 ms | 85.2 ms | 0.08 + 0.92 |
| **node-express** | PostgreSQL 17 durable | sidecar | `1000m` | 218.2 | 48.5 / 1,810.3 | 8.0 ms | 96.1 ms | 100.1 ms | 91.1 ms | 0.13 + 0.88 |
| **rust-poem** | PostgreSQL 17 durable | sidecar | `1000m` | 216.2 | **28.8** / 1,985.4 | **5.6 ms** | **77.0 ms** | 87.1 ms | 74.0 ms | 0.05 + 0.94 |
| **go-stdlib** | PostgreSQL 17 TLS | sidecar | `1000m` | 209.6 | 46.5 / 2,066.4 | 7.1 ms | 95.9 ms | 96.3 ms | 78.1 ms | 0.08 + 0.92 |
| **go-stdlib** | PostgreSQL 17 durable | sidecar | `1000m` | 207.9 | 42.1 / 2,088.3 | **5.3 ms** | 90.1 ms | 92.8 ms | 81.1 ms | 0.07 + 0.93 |
| **rust-poem** | SQLite `FULL` / `NORMAL` | sidecar | `1000m` | 200.3 / 194.8 | 103.7 / 971.6 | 81.4 ms | 135.5 ms | 163.2 ms | 162.9 ms | 0.99 + 0.00 |
| **node-express** | SQLite `NORMAL` (`500m`) | sidecar | `500m` | **165.7** | 188.4 / 504.2 | 180.6 ms | 198.9 ms | 182.1 ms | 194.6 ms | 0.48 + 0.00 |
| **java-spring** | PostgreSQL 17 (warm) | sidecar | `1000m` | 143.5 | 73.1 / 2,672.0 | 12.9 ms | 112.5 ms | 140.7 ms | 126.5 ms | 0.35 + 0.65 |
| **node-express** | PostgreSQL 17 durable | `k8s-pod` | `500m+500m` | 130.4 | 94.2 / 3,204.4 | 15.1 ms | 128.8 ms | 205.8 ms | 180.8 ms | 0.09 + 0.50 |
| **node-express** | PostgreSQL 17 durable | `k8s-gke-sim` | `500m+500m` | 127.7 | 98.4 / 3,007.6 | 15.7 ms | 164.0 ms | 209.8 ms | 183.6 ms | 0.10 + 0.50 |
| **go-stdlib** | PostgreSQL 17 durable | `k8s-pod` / `gke` | `500m+500m` | 124.6 / 104.9 | 100.0 / 3,160–3,813 | 9.8 / 12.0 ms | 151 / 198 ms | 240 / 207 ms | 202 / 190 ms | 0.05 + 0.50 |
| **rust-poem** | PostgreSQL 17 durable | `k8s-pod` / `gke` | `500m+500m` | 112.8 / 114.5 | 84.7 / 3,893–4,013 | 7.3 / 8.5 ms | 115 / 119 ms | 196 / 198 ms | 183 / 123 ms | 0.03 + 0.50 |
| **go-stdlib** | SQLite `NORMAL` (`1000m`) | sidecar | `1000m` | 109.6 | 105.7 / 1,951.2 | 190.3 ms | 367.0 ms | 4.5 ms | 6.3 ms | 1.00 + 0.00 |
| **rust-poem** | SQLite `NORMAL` (`500m`) | sidecar | `500m` | 108.7 | 205.1 / 1,889.8 | 291.7 ms | 384.4 ms | 44.0 ms | 43.7 ms | 0.50 + 0.00 |
| **go-stdlib** | MySQL 8.4 durable | sidecar | `1000m` | 86.7 | 69.8 / 6,568.5 | 6.2 ms | 167.0 ms | 90.2 ms | 113.4 ms | 0.03 + 0.95 |
| **rust-poem** | MySQL 8.4 durable | sidecar | `1000m` | 83.4 | 67.5 / 7,750.8 | 10.9 ms | 174.3 ms | 83.0 ms | 123.9 ms | 0.02 + 0.93 |
| **java-spring** | MySQL 8.4 (warm) | sidecar | `1000m` | 60.0 | 109.1 / 9,372.7 | 18.0 ms | 204.7 ms | 151.5 ms | 215.5 ms | 0.23 + 0.73 |
| **rust-poem** | MySQL 8.4 durable | `k8s-pod` / `gke` | `500m+500m` | 43.0 / 45.0 | 128–159 / 12.5–13.3 s | 20.6 / 17.5 ms | 355 / 283 ms | 242 / 226 ms | 466 / 308 ms | 0.01 + 0.50 |
| **node-express-mongo** | MongoDB 8 RS ACID | sidecar | `1000m` | 20.7 | 339.1 / 17,610.5 | 206.0 ms | 1,184.1 ms | 895.5 ms | 298.8 ms | 0.06 + 0.95 |

---

## 4. Head-to-Head Reads & Complex Analytical SQL (`1000m` Shared Sidecar)

| Stack | DB (`1000m`) | `crud_read` | `fts_search` | `join_report` | `analytics_report` | `top_products` | `csv_export` | API Anon / DB RAM |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| **rust-poem** | SQLite | **11,078.0** | 684.5 | 646.0 | 47.3 | 9.8 | 0.9 | 6.3 MB / 0 |
| **go-stdlib** | SQLite | 7,504.8 | 455.2 | 597.2 | 28.9 | 6.2 | 2.9 | 10.8 MB / 0 |
| **go-gin** | SQLite | 7,016.0 | 443.8 | 571.1 | 28.6 | 6.0 | 2.8 | 10.4 MB / 0 |
| **node-express** | SQLite | 4,367.6 | 1,012.2 | **969.0** | **62.9** | 16.0 | 2.1 | 49.6 MB / 0 |
| **node-nestjs** | SQLite | 2,188.9 | 964.6 | 776.3 | 57.0 | 15.9 | 2.4 | 145.4 MB / 0 |
| **rust-poem** | PostgreSQL 17 | 3,808.9 | **1,430.1** | 258.2 | 27.3 | 17.0 | **5.0** | **3.4 MB** / 258 MB |
| **go-stdlib** | PostgreSQL 17 | 3,881.8 | 1,310.1 | 241.5 | 25.2 | 16.5 | 3.4 | 8.1 MB / 209 MB |
| **go-gin** | PostgreSQL 17 | 3,787.4 | 1,259.6 | 233.6 | 25.4 | 17.0 | 3.2 | 9.9 MB / 212 MB |
| **node-express** | PostgreSQL 17 | 2,712.3 | 905.7 | 235.3 | 23.8 | **18.5** | 1.9 | 70.2 MB / 224 MB |
| **node-nestjs** | PostgreSQL 17 | 1,313.6 | 862.3 | 193.4 | 36.7 | 18.3 | 1.9 | 164.7 MB / 223 MB |
| **java-spring** | PostgreSQL 17 (warm) | 1,033.5 | 578.2 | 180.0 | 21.7 | 16.7 | 3.4 | 461.4 MB / 226 MB |
| **rust-poem** | MySQL 8.4 | **4,487.4** | 327.7 | 165.3 | 14.8 | 3.9 | 2.1 | **3.2 MB** / 331 MB |
| **go-stdlib** | MySQL 8.4 | 4,477.0 | 316.3 | 160.4 | 15.1 | 4.3 | 1.9 | 7.8 MB / 331 MB |
| **go-gin** | MySQL 8.4 | 4,330.1 | 314.0 | 160.8 | 14.8 | 4.0 | 1.8 | 8.1 MB / 338 MB |
| **node-express** | MySQL 8.4 | 2,542.6 | 300.7 | 159.9 | 14.1 | 3.8 | 1.6 | 123.0 MB / 337 MB |
| **node-nestjs** | MySQL 8.4 | 1,909.9 | 307.7 | 155.4 | 14.2 | 4.0 | 1.4 | 151.6 MB / 330 MB |
| **java-spring** | MySQL 8.4 (warm) | 1,049.9 | 187.1 | 138.5 | 13.7 | 3.6 | 1.8 | 487.1 MB / 331 MB |
| **node-express-mongo** | MongoDB 8 (RS ACID) | 779.8 | 108.1 | 35.8 | 1.3 | 0.0 (16 err) | 0.0 (err) | 126.5 MB / 239 MB |

---

## 5. Writes & Durability Parity (`1000m` Shared Sidecar)

| Durability Tier | Stack | DB & Mode | `crud_write` RPS | `tx_orders` RPS | `io_in_tx` RPS | `image_upload` RPS |
|---|---|---|---:|---:|---:|---:|
| **Strict Durable** (per-commit fsync) | **rust-poem** | SQLite `FULL` (unbatched) | 221.1 | 226.0 | 32.3 | 135.4 |
| **Strict Durable** (per-commit fsync) | **rust-poem** | **SQLite `batch-full` (SAVEPOINT group commit)** | **1,489.6** | **1,839.9** | 29.1 | — |
| **Strict Durable** (per-commit fsync) | **go-stdlib** | **SQLite `batch-full` (SAVEPOINT group commit)** | 1,416.4 | 1,800.9 | 32.5 | — |
| **Strict Durable** (per-commit fsync) | **rust-poem** | PostgreSQL 17 (`synchronous_commit=on`) | 1,240.3 | 1,001.2 | **566.4** | 249.9 |
| **Strict Durable** (per-commit fsync) | **go-stdlib** | PostgreSQL 17 (`synchronous_commit=on`) | 1,351.6 | 932.1 | 534.4 | 223.2 |
| **Strict Durable** (per-commit fsync) | **rust-poem** | MySQL 8.4 (`flush=1`, no binlog) | 895.9 | 1,018.0 | 519.6 | 196.2 |
| **Strict Durable** (per-commit fsync) | **go-stdlib** | MySQL 8.4 (`flush=1`, no binlog) | 922.4 | 971.1 | 525.9 | 250.6 |
| **Async / WAL-Buffered** | **rust-poem** | SQLite `NORMAL` (bg checkpoint) | 1,373.2 | 1,009.4 | 31.9 | 259.2 |
| **Async / WAL-Buffered** | **go-stdlib** | SQLite `NORMAL` (bg checkpoint) | 1,302.8 | 1,399.6 | 34.5 | 295.7 |
| **Async / WAL-Buffered** | **node-express** | SQLite `NORMAL` (bg checkpoint) | 1,234.6 | 1,489.1 | 36.3 | 300.9 |
| **Async / WAL-Buffered** | **rust-poem** | **SQLite `batch` (`NORMAL` + SAVEPOINT)** | **2,661.2** | 2,148.2 | 36.3 | — |
| **Async / WAL-Buffered** | **go-stdlib** | **SQLite `batch` (`NORMAL` + SAVEPOINT)** | 2,216.7 | **2,620.8** | 34.1 | — |
| **Async / WAL-Buffered** | **rust-poem** | PostgreSQL 17 (`synchronous_commit=off`) | 1,999.8 | 1,157.7 | **789.1** | 298.1 |
| **Async / WAL-Buffered** | **go-stdlib** | PostgreSQL 17 (`synchronous_commit=off`) | 2,267.4 | 1,058.8 | 754.5 | **335.1** |
| **Async / WAL-Buffered** | **rust-poem** | MySQL 8.4 (`flush=2`, no binlog) | 1,228.0 | 1,417.3 | 709.5 | 268.1 |
| **Async / WAL-Buffered** | **go-stdlib** | MySQL 8.4 (`flush=2`, no binlog) | 1,602.6 | 1,209.6 | 716.9 | 245.6 |

---

## 6. Network & Topology Ladder: In-Process SQLite (`500m`/`1000m`) vs Sidecar (`1000m`) vs 2-Pod K8s (`k8s-pod` & `k8s-gke-sim`, `500m+500m`)

| Stack | Config / Topology | `crud_read` | `fts_search` | `join_report` | `analytics` | `top_products` | `mixed` | `crud_write` | `tx_orders` | `io_in_tx` |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **rust-poem** | SQLite `1000m` (in-process) | **11,078.0** | 684.5 | **646.0** | **47.3** | 9.8 | 194.8 | **1,373.2** | 1,009.4 | 31.9 |
| **rust-poem** | SQLite `500m` (half CPU!) | 7,086.1 | 339.2 | 338.6 | 23.7 | 4.3 | 108.7 | 1,067.0 | **1,211.3** | 32.2 |
| **rust-poem** | PG `sidecar 1000m` (`127.0.0.1`) | 3,808.9 | **1,430.1** | 258.2 | 27.3 | **17.0** | **216.2** | 1,240.3 | 1,001.2 | **566.4** |
| **rust-poem** | PG `k8s-pod 500m+500m` (Service) | 2,796.8 | 878.8 | 137.0 | 17.1 | 7.7 | 112.8 | 1,066.8 | 593.5 | 523.4 |
| **rust-poem** | PG `k8s-gke-sim 500m+500m` (TLS+0.6ms) | 2,071.5 | 756.0 | 138.8 | 16.8 | 8.2 | 114.5 | 923.8 | 477.7 | 452.1 |
| **rust-poem** | MySQL `sidecar 1000m` (`127.0.0.1`) | 4,487.4 | 327.7 | 165.3 | 14.8 | 3.9 | 83.4 | 895.9 | 1,018.0 | 519.6 |
| **rust-poem** | MySQL `k8s-pod 500m+500m` (Service) | 3,611.6 | 173.0 | 86.7 | 7.2 | 0.6 | 43.0 | 643.4 | 797.3 | 504.4 |
| **rust-poem** | MySQL `k8s-gke-sim 500m+500m` (TLS+0.6ms) | 2,686.4 | 162.5 | 85.2 | 6.8 | 1.1 | 45.0 | 520.9 | 626.4 | 432.6 |
| **go-stdlib** | SQLite `1000m` (in-process) | **7,504.8** | 455.2 | **597.2** | **28.9** | 6.2 | 109.6 | 1,302.8 | **1,399.6** | 34.5 |
| **go-stdlib** | SQLite `500m` (half CPU!) | 3,897.2 | 225.4 | 294.4 | 14.2 | 2.9 | 70.0 | 937.3 | 495.6 | 37.8 |
| **go-stdlib** | PG `sidecar 1000m` (`127.0.0.1`) | 3,881.8 | **1,310.1** | 241.5 | 25.2 | **16.5** | 207.9 | **1,351.6** | 932.1 | **534.4** |
| **go-stdlib** | PG `sidecar 1000m TLS` | 3,345.2 | 865.9 | 237.7 | 25.1 | 15.9 | **209.6** | 1,290.4 | 765.1 | — |
| **go-stdlib** | PG `k8s-pod 500m+500m` (Service) | 3,650.0 | 1,013.3 | 132.6 | 13.4 | 8.0 | 124.6 | 1,248.6 | 608.3 | 529.0 |
| **go-stdlib** | PG `k8s-gke-sim 500m+500m` (TLS+0.6ms) | 3,157.4 | 922.9 | 129.0 | 13.3 | 7.3 | 104.9 | 1,201.1 | 509.1 | 441.7 |
| **go-stdlib** | MySQL `sidecar 1000m` (`127.0.0.1`) | 4,477.0 | 316.3 | 160.4 | 15.1 | 4.3 | 86.7 | 922.4 | 971.1 | 525.9 |
| **go-stdlib** | MySQL `k8s-pod 500m+500m` (Service) | 4,009.9 | 170.9 | 85.6 | 6.3 | 0.5 | 38.6 | 819.0 | 733.4 | 514.2 |
| **go-stdlib** | MySQL `k8s-gke-sim 500m+500m` (TLS+0.6ms) | 3,300.2 | 163.2 | 83.1 | 7.2 | 0.5 | 41.7 | 764.4 | 602.2 | 468.1 |
| **node-express** | SQLite `1000m` (in-process) | **4,367.6** | 1,012.2 | **969.0** | **62.9** | 16.0 | **287.2** | **1,234.6** | **1,489.1** | 36.3 |
| **node-express** | SQLite `500m` (half CPU!) | 2,718.5 | 524.4 | 493.2 | 30.3 | 7.2 | 165.7 | 906.0 | 1,153.6 | 35.8 |
| **node-express** | PG `sidecar 1000m` (`127.0.0.1`) | 2,712.3 | 905.7 | 235.3 | 23.8 | **18.5** | 218.2 | 1,217.5 | 769.2 | **417.2** |
| **node-express** | PG `k8s-pod 500m+500m` (Service) | 1,662.3 | **1,053.2** | 143.8 | 12.2 | 8.3 | 130.4 | 1,081.9 | 584.2 | 346.9 |
| **node-express** | PG `k8s-gke-sim 500m+500m` (TLS+0.6ms) | 1,343.6 | 934.5 | 144.2 | 11.9 | 7.9 | 127.7 | 1,019.9 | 468.9 | 309.7 |

---

## 7. Saturation & Bottleneck Audit

- **Read & analytical scenarios (`crud_read`, `fts_search`, `join_report`, `analytics_report`, `top_products`, `csv_export`, `mixed_workload`):** Saturated CPU limits cleanly across stacks (`0.95–1.00` cores on `1000m` sidecars; `0.48–0.52` cores on `500m` DB Pods in 2-Pod mode and `500m` SQLite Pods).
- **SQLite pure writes (`crud_write`, `tx_orders`, `io_in_tx`):** Intentionally bounded by SQLite's **single global write lock** (`0.36–0.63` cores in `NORMAL`/`batch`, `0.16–0.22` cores in unbatched `FULL` waiting on per-commit `fsync`, `0.03–0.09` cores in `io_in_tx` waiting on the 25 ms external HTTP call).
- **Postgres & MySQL `DB_MAX_CONNS=50` (server `max_connections=150`):** Zero connection-pool starvation under concurrency 32 + `k8s-gke-sim` RTT; `db` container saturated its `500m` quota cleanly on every 2-Pod workload except `image_upload` (disk/API bound).

---

*All 410 raw JSON telemetry files (`results/raw/`), CSV export (`results/summary.csv`), Markdown tables (`results/TABLES.md`), and web dataset (`docs/data.js`) are committed in this repository.*

# ManyBench — Full Benchmark Report (v4: Native C SQLite Drivers, Planner Parity & Realistic Mixed Workload)

**55 configurations · 480 scenarios (14 configurations re-measured after the parity & bug-fix audit on single-process warmup + jitter-free `netem`; the remaining 41 keep their v4 / 3-run median data) · ARM64 K3s with cgroup v2 Pod + Container telemetry · Peak VM CPU 92.4% (2 vCPU node shared with the load generator) · 0 errors across all 469 SQL runs**

> **Post-audit re-run (14 configs):** After fixing `sqlx` `test_before_acquire(true)` (extra `PING` per query in `rust-poem`), adding SQLite `-O3` flags to `rust-poem`, migrating `java-spring` hot paths from JPA to `JdbcTemplate` + streaming uploads, isolating SQLite reads in `node-nestjs`, fixing `go-gin`'s SQLite `ExecContext` statement cache & streaming uploads, optimizing MongoDB `$lookup` projections, removing `tc netem` jitter in `k8s-gke-sim`, and switching `loadgen` to single-process warmup + fair FTS5 `PUT`s, the 14 most affected configs were re-measured on `oracle`:
> - **`rust-poem`**: PG loopback `crud_read` **3,910 → 4,502 RPS (+15%)**, `mixed_workload` **650 → 688 RPS (+6%)**, `tx_orders` **995 → 1,076 RPS (+8%)**; MySQL loopback `crud_read` **4,518 → 5,204 RPS (+15%)**; PG `k8s-gke-sim` `crud_read` **2,015 → 2,452 RPS (+22%)**; MySQL `k8s-gke-sim` `crud_write` **521 → 730 RPS (+40%)**; SQLite `sqlx` `crud_read` **10,329 → 13,005 RPS (+26%)**, `fts_search` **+49%**, `csv_export` **0.8 → 1.8 RPS (+112%)**.
> - **`java-spring`**: PG loopback `crud_write` **490 → 1,063 RPS (+117%)**, `tx_orders` **392 → 809 RPS (+106%)**, `fts_search` **590 → 977 RPS (+66%)**, `mixed_workload` **367 → 472 RPS (+29%)**; MySQL loopback `tx_orders` **+87%**, `crud_write` **+63%**, `mixed_workload` **+41%**.
> - **`node-nestjs`**: SQLite `crud_read` **2,266 → 4,387 RPS (+94%)**, `crud_write` **+35%**, `tx_orders` **+27%**, `mixed_workload` **774 → 816 RPS (+6%)**; PG `top_products` **18.7 RPS** (overall leader).
> - **`go-gin`**: SQLite `image_upload` **264 → 350 RPS (+32%)**, `crud_write` **+19%**, `mixed_workload` **473 → 534 RPS (+13%)**.
> - **`node-express-mongo`**: `top_products` went from **0.0 RPS (16 timeouts) → 1.3 RPS (0 errors)**, `crud_write` **94 → 392 RPS (+316%, 0 errors)**, `mixed_workload` **73 → 123 RPS (+70%)**; `csv_export` still timed out on 50k docs (8 errors) and `io_in_tx` had 5 clean `409` WriteConflicts.
> - **`k8s-gke-sim` PG (jitter-free)**: `go-stdlib` (**351.0**), `node-express` (**350.4**), and `rust-poem` (**338.5**) now converge within ~4% on `mixed_workload` at the `500m` Postgres ceiling. See `results/TABLES.md` and the interactive dashboard for all updated numbers.

This v4 report builds directly on v3's checkpoint, schema, and 2-Pod K8s/GKE parity work to resolve the remaining fairness anomalies and add **native C SQLite driver stacks** for Rust and Go:
1. Adds **`apps/rust-poem-rusqlite`** (Rust + Poem 3 + `rusqlite 0.44` bundled C SQLite) and **`apps/go-stdlib-cgo`** (Go 1.27 `net/http` + `mattn/go-sqlite3` C driver) compiled with the exact same `-O3` SQLite flags used by `better-sqlite3`, enabling a clean apples-to-apples driver comparison against `sqlx-sqlite` and pure-Go `modernc.org/sqlite`.
2. Fixes the **PostgreSQL 17 generic-plan planner trap** that let TypeORM (`node-nestjs`) beat prepared-statement drivers (`rust-poem`, `go-stdlib`, `node-express`) on `analytics_report` in v3 (`random_page_cost=1.1 → 1.5`, `max_parallel_workers_per_gather=0`, `jit=off`).
3. Tunes **SQLite read concurrency (`SQLITE_READ_CONNS=4`)** for `1 vCPU` pods and adds a SQLite-only prepared statement cache to `apps/go-stdlib` (`modernc.org/sqlite`).
4. Rebalances **`mixed_workload`** to a realistic OLTP-dominant production profile: **75% reads (65% simple [45% PK GET + 20% paginated list] + 10% complex [6% FTS + 2.5% join + 1.0% analytics + 0.5% top-products]) / 15% writes (10% ACID orders + 5% product insert) / 10% updates (`PUT`)** — i.e., **90% simple OLTP + 10% search/analytical**.

---

## 1. Root-Cause Audit & v4 Fairness Fixes

### A. Why `node-nestjs + PostgreSQL` Beat Rust/Go/Express on `analytics_report` in v3
Inspecting `EXPLAIN (ANALYZE, BUFFERS)` directly against PostgreSQL 17 on the benchmark node revealed a classic prepared-statement generic-plan cliff:
- The `analytics_report` query filters `o.status = $1` where `'confirmed'` matches **70% of the 50,000 orders**.
- Prepared-statement drivers (`sqlx`, `pgx`, `pg` named statements) switch to PostgreSQL's **generic plan** after 5 executions. With unknown `$1`, the planner assumes uniform selectivity (~25%), and under v3's aggressive `random_page_cost = 1.1`, it preferred a non-bitmap `Index Scan` on `idx_orders_status_created` — scanning **35,937 shared buffer hits in 40.1 ms**.
- TypeORM (`node-nestjs`) sends unnamed queries, so PostgreSQL always built a **custom plan** knowing `'confirmed'` is 70% of the table (**12,510 buffers, 26.7 ms**).
- **Fix (`k8s/api-deploy.sh`):** Set `random_page_cost=1.5`, `max_parallel_workers_per_gather=0` (eliminates parallel worker launch overhead on a `1.0 vCPU` pod), and `jit=off` (eliminates LLVM JIT spikes on short queries). The generic plan now selects a `Bitmap Heap Scan` (**1,525 shared buffer hits, 25.8 ms**), aligning every PostgreSQL stack at **39.5–43.6 RPS** (`rust-poem` **43.6**, `go-gin` **43.2**, `node-express` **42.6**, `java-spring` **42.6**, `go-stdlib` **42.5**, `node-nestjs` **39.5**) with zero regression on other endpoints.

### B. Native C SQLite Driver Parity & Read-Pool Sizing
In v3, `node-express` (`better-sqlite3`) beat `rust-poem` (`sqlx-sqlite`) and `go-stdlib` (`modernc.org/sqlite`) on SQLite reads and mixed workloads for three distinct reasons verified via `PRAGMA compile_options` and profiling:
1. **C compile flags:** `better-sqlite3` ships SQLite 3.53 compiled with `-O3 -DSQLITE_DEFAULT_MEMSTATUS=0 -DSQLITE_OMIT_PROGRESS_CALLBACK -DSQLITE_OMIT_SHARED_CACHE -DSQLITE_THREADSAFE=2`. Both `rust-poem-rusqlite` and `go-stdlib-cgo` now build C SQLite with the same optimization flags (`MAX_MMAP_SIZE=1GB`, FTS5, foreign keys).
2. **Driver architecture:** `sqlx-sqlite` routes every row through a per-row cross-thread channel (`csv_export = 0.9 RPS`); `rust-poem-rusqlite` uses a `Semaphore`-bounded `ReadPool` + `spawn_blocking` + `prepare_cached` and streams CSV in **64 KB chunks** (**11.2 RPS**, **12.4×** faster). `modernc.org/sqlite` is pure-Go transpiled CGo-free code; adding a prepared statement cache to `apps/go-stdlib` lifted its `crud_read` from `7,505 → 10,048 RPS` (+34%), while `go-stdlib-cgo` (`mattn/go-sqlite3`) isolates the exact native C vs pure-Go gap (**2.2–2.4×** faster on `fts_search`, `analytics_report`, and `top_products`).
3. **1 vCPU cache thrashing:** Reducing `SQLITE_READ_CONNS` from `8 → 4` eliminated L1/L2 page-cache contention on a single core across all SQLite stacks.

### C. Carried-Forward v3 Engine Parity Baseline
- **Consistent ~64 MB WAL/Redo budget & non-blocking background checkpoints** across SQLite (`wal_autocheckpoint=0`, `journal_size_limit=64MB`, 5 s `PASSIVE` checkpointer), PostgreSQL 17 (`max_wal_size=64MB`, `checkpoint_timeout=30s`), and MySQL 8.4 (`--skip-log-bin`, `--innodb-redo-log-capacity=64M`, `--performance-schema=OFF`).
- **Schema parity:** SQLite `products_au` FTS5 trigger fires only on `UPDATE OF name, description`; PostgreSQL uses stored generated `search_tsv TSVECTOR` + `GIN(search_tsv)`; MySQL uses `FULLTEXT` and Go `InterpolateParams=true`; explicit `DB_TLS` control across all drivers.

---

## 2. Headline Findings

> **How to read this:** "typical usage" means SQLite WAL + `NORMAL`, and PostgreSQL/MySQL with fsync per commit. `NORMAL` can lose the last commits on power loss (without corrupting the DB). SQLite `FULL` and `batch` rows are extra data points, not the recommended reading: `batch` needs group-commit code in the application.
>
> **³ = median of 3 runs** in shuffled order (2026-12-22, 11 configurations, 0 errors). Every other row is still one run from the original v4 round.

1. **SQLite with a native C driver leads `mixed_workload` and reads in typical usage, and the three C drivers are close:**
   - `mixed_workload`: `rust-poem-rusqlite` **904 RPS** (runs 855–910), `go-stdlib-cgo` **856** (807–873), `node-express` **847** (813–880). The ranges overlap, so this is a tie, not a podium. Best PostgreSQL is **650** (`rust-poem`) and best MySQL is about **300**.
   - `rust-poem-rusqlite` leads `crud_read` (**15,774 RPS**, likely host-bound), `join_report` (**1,340**) and `csv_export` (**11.2**, 2.2× `rust-poem + PG`). `fts_search` is a tie with `go-stdlib-cgo` (1,399 vs 1,374).
   - The pure-Go driver (`modernc`) stays near **470 RPS** on `mixed_workload`, below PostgreSQL (609–617 with the same Go stacks). Driver choice matters more than language here.
   - `go-gin` and `go-stdlib` now perform the same on SQLite (`crud_read` 9,688 vs 9,922; `mixed_workload` 473 vs 470). The old 30% gap was a missing statement cache, not the framework.
   - **SQLite `tx_orders` cannot rank drivers.** The same config varied by up to 72% between runs (`go-stdlib`: 758, 1,035, 1,502), with the CPU at 0.3–0.7 cores and stalls of about 2 s. Disk stalls are the likely cause (not confirmed). The old single run put `rust-poem` at 656; its median is 1,482.
   - At `500m`, SQLite (`node-express` 504, `rust-poem-rusqlite` 472, `go-stdlib-cgo` 432 RPS) still beats every 2-Pod PostgreSQL (310–385 RPS).
2. **PostgreSQL 17 is the undisputed networked-DB king for mixed workloads and analytical SQL — and planner parity restored fair language rankings:**
   - On `mixed_workload` (`1000m` sidecar durable), PostgreSQL hits **649.6 RPS** (`rust-poem`), **616.7 RPS** (`go-gin`), **608.8 RPS** (`go-stdlib`), **589.5 RPS** (`node-express`), **477.0 RPS** (`node-nestjs`), and **367.2 RPS** (`java-spring`) — **2.0–2.2× faster than MySQL 8.4** with the same stack (`281–303 RPS`) and **8.9× faster than MongoDB 8** (`72.7 RPS`).
   - With `random_page_cost=1.5`, `rust-poem + PG` `analytics_report` jumped **+60%** (`27.3 → 43.6 RPS`) and `go-stdlib + PG TLS` `fts_search` overhead dropped from `-34%` to **`-9.3%`** (`1,314.6 → 1,192.4 RPS`).
3. **Where SQLite still hits a hard wall & where MySQL 8.4 still wins:**
   - **SQLite `io_in_tx`:** Locked at **29–38 RPS** across every driver and mode (single global write lock held across a 25 ms external HTTP call), vs **535–554 RPS** durable (Rust/Go) / **752–773 RPS** async on PostgreSQL and **526–544 RPS** durable / **710–717 RPS** async on MySQL.
   - **SQLite strict `FULL` without batching:** Drops to **212–230 RPS** on `crud_write` and `tx_orders` (single-writer fsync per commit). Enabling SAVEPOINT group commit (`batch-full`) recovers **7.3–9.4×** to **1,622.6 / 2,159.6 RPS** (`rust-poem-rusqlite`, `p99 = 16.2 / 18.8 ms`), beating strict durable Postgres (`1,298.9 / 994.7 RPS`).
   - **MySQL 8.4 strengths:** Beats PostgreSQL 17 on pure PK `crud_read` (**4,518** vs **3,910 RPS**, +16% Rust; **4,300** vs **3,972 RPS**, +8% Gin; the 3 runs never overlapped), async `tx_orders` (**1,417** vs **1,223 RPS**), and 2-Pod `k8s-gke-sim` `tx_orders` (**626** vs **471 RPS**, +33% Rust; **602** vs **473 RPS**, +27% Go). Loses 2–4× on FTS, analytics, window functions, and mixed workloads.
4. **2-Pod Kubernetes / GKE Simulation (`500m + 500m`, TLS + `0.6 ms` RTT):**
   - Splitting API and DB across two `500m` Pods cuts `rust-poem + PG` `mixed_workload` from **649.6 → 372.1 (`k8s-pod`) → 310.0 (`k8s-gke-sim`) RPS**, and `tx_orders` from **994.7 → 649.3 → 470.9 RPS**. Two effects compound: the rigid `500m` DB quota caps DB-heavy queries while the API container idles at `0.06` cores, and TLS + `0.6 ms` RTT penalizes multi-round-trip transactions by another `-25%` to `-28%`.
5. **MongoDB 8 RS ACID (`1000m` sidecar):** Reached **72.7 RPS** on the rebalanced v4 `mixed_workload` (`p99 = 1,622 ms`), still trailing every SQL engine (`147–960 RPS`), and recorded errors/timeouts on `crud_write` (387), `top_products` (16), and `csv_export` (358) under `$lookup` pressure.

---

### Local check: what the API ↔ DB network costs by itself

Measured with `bench/scripts/run-local.sh` (x86 laptop on AC power, `go-stdlib`, median of 3 shuffled runs). API and DB always share **one** CPU quota and the load generator runs on other cores, so only the network path changes. Absolute RPS is not comparable with the ARM cluster tables.

| Topology (typical durability) | `crud_read` RPS | `mixed_workload` RPS | `tx_orders` RPS | `crud_read` p50, 1 client | `tx_orders` p50, 1 client |
|---|---:|---:|---:|---:|---:|
| SQLite embedded (WAL + `NORMAL`) | 46,024 | 1,061 | 4,369 | 0.05 ms | 0.20 ms |
| PostgreSQL sidecar (loopback) | 17,878 | 1,286 | 2,742 | 0.08 ms | 1.25 ms |
| PostgreSQL, other container, no added delay | 17,080 | 1,339 | 2,737 | 0.08 ms | 1.27 ms |
| PostgreSQL, 0.5 ms RTT | 17,179 | 1,277 | 2,615 | 0.73 ms | 4.32 ms |
| PostgreSQL, 2 ms RTT | 12,870 | 1,221 | 1,853 | 2.34 ms | 12.12 ms |

- **RTT hurts latency first, throughput later.** With one client, 0.5 ms RTT makes an order 3.4× slower. With 24 clients the CPU is still the limit, so throughput drops only 5%; at 2 ms it drops 32%.
- The large 2-Pod drop in the cluster tables (`mixed_workload` 650 → 372 RPS) is therefore mostly the `500m + 500m` CPU split, not the network. TLS was not part of this local test.
- `go-stdlib` uses the pure-Go SQLite driver, the slowest one on complex reads, so PostgreSQL leading `mixed_workload` here does not apply to the C drivers.

## 3. SQLite Driver Showdown (`1000m` In-Process, `SQLITE_READ_CONNS=4`)

Pure apples-to-apples comparison on identical schema, PRAGMAs, 64 MB WAL budget, and background checkpointer:

| Stack | SQLite Driver | `crud_read` | `fts_search` | `join_report` | `analytics` | `top_products` | `csv_export` | `mixed` (`NORMAL` / `batch-full`) | `tx_orders` (`NORMAL` / `batch` / `batch-full`) | API Anon RAM |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **rust-poem-rusqlite** ³ | `rusqlite 0.44` (C, `-O3`) | **15,773.6** | **1,399.0** | **1,340.4** | 63.7 | 15.6 | **11.2** | **904.4 / 960.3** | 1,357.0 / **3,099.0** / **2,159.6** | 4.1 MB |
| **go-stdlib-cgo** ³ | `mattn/go-sqlite3` (C, `-O3`) | 11,235.6 | 1,374.3 | 997.4 | **65.2** | 15.9 | 3.9 | 856.5 / 917.1 | 1,355.6 / 2,632.7 / 1,827.1 | 8.1 MB |
| **node-express** ³ | `better-sqlite3` (C, `-O3`) | 4,422.4 | 1,144.1 | 992.8 | 63.0 | **16.2** | 2.2 | 846.9 / — | 1,728.6 / — / — | 41.4 MB |
| **node-nestjs** | `better-sqlite3` + TypeORM | 2,265.9 | 1,063.2 | 834.4 | 61.9 | 15.8 | 2.4 | 773.5 / — | — | 138.9 MB |
| **rust-poem** ³ | `sqlx-sqlite` (C, async channel) | 10,328.6 | 867.2 | 677.8 | 49.7 | 10.5 | 0.8 | 704.0 / 805.7 | 1,482.0 / 2,108.0 / 1,845.0 | **3.5 MB** |
| **go-stdlib** ³ | `modernc.org/sqlite` (pure Go + stmt cache) | 9,922.2 | 560.2 | 637.4 | 29.6 | 6.5 | 2.9 | 469.6 / 449.5 | **1,035.0** / 1,969.1 / 1,812.0 | 9.5 MB |
| **go-gin** ³ | `modernc.org/sqlite` (pure Go) | 9,688.1 | 544.1 | 639.9 | 29.6 | 6.4 | 2.8 | 472.6 / — | — | 10.0 MB |

---

## 4. General Mixed Workload (`mixed_workload` — 30s, Concurrency 32, 75% Reads [65% Simple + 10% Complex] / 15% Writes / 10% Updates)

| Stack | DB / Mode | Topology | CPU Budget | Total RPS | Overall p50 / p99 (ms) | `read_small` p50 | `read_complex` p50 | `write` p50 | `update` p50 | API + DB Cores |
|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|
| **rust-poem-rusqlite** | SQLite `batch-full` (strict fsync) | in-process | `1000m` | **960.3** | 24.9 / **169.5** | 24.2 ms | 33.4 ms | 24.0 ms | 23.9 ms | 0.98 + 0.00 |
| **go-stdlib-cgo** | SQLite `batch-full` (strict fsync) | in-process | `1000m` | 917.1 | 22.1 / 207.2 | 16.1 ms | 31.4 ms | 29.8 ms | 30.7 ms | 0.99 + 0.00 |
| **rust-poem-rusqlite** ³ | SQLite `NORMAL` | in-process | `1000m` | 904.4 | 21.3 / 191.5 | 25.8 ms | 43.1 ms | 4.5 ms | 4.4 ms | 0.98 + 0.00 |
| **go-stdlib-cgo** ³ | SQLite `NORMAL` | in-process | `1000m` | 856.5 | 14.4 / 272.6 | 17.6 ms | 39.6 ms | 5.4 ms | 4.6 ms | 0.99 + 0.00 |
| **node-express** ³ | SQLite `NORMAL` | in-process | `1000m` | 846.9 | 20.0 / 173.5 | 19.6 ms | 25.4 ms | 19.9 ms | 19.3 ms | 0.89 + 0.00 |
| **rust-poem** | SQLite `batch-full` (`sqlx`) | in-process | `1000m` | 805.7 | 27.3 / 215.1 | 21.8 ms | 35.6 ms | 37.9 ms | 37.6 ms | 0.99 + 0.00 |
| **node-nestjs** | SQLite `NORMAL` | in-process | `1000m` | 773.5 | 22.6 / 213.6 | 22.4 ms | 25.1 ms | 22.6 ms | 22.4 ms | 0.91 + 0.00 |
| **rust-poem** ³ | SQLite `NORMAL` (`sqlx`) | in-process | `1000m` | 704.0 | 36.5 / 235.9 | 43.1 ms | 53.3 ms | 5.7 ms | 5.7 ms | 0.99 + 0.00 |
| **rust-poem-rusqlite** | SQLite `FULL` (unbatched) | in-process | `1000m` | 674.4 | **2.1** / 245.8 | **1.1 ms** | **4.1 ms** | 170.1 ms | 170.9 ms | 0.77 + 0.00 |
| **go-stdlib-cgo** | SQLite `FULL` (unbatched) | in-process | `1000m` | 654.1 | **1.9** / 567.0 | **0.9 ms** | 4.5 ms | 132.0 ms | 122.1 ms | 0.86 + 0.00 |
| **rust-poem** ³ | PostgreSQL 17 durable | sidecar | `1000m` | **649.6** | 14.9 / 678.8 | 5.2 ms | 34.2 ms | 78.1 ms | 65.2 ms | 0.10 + 0.89 |
| **go-gin** ³ | PostgreSQL 17 durable | sidecar | `1000m` | 616.7 | 19.0 / 584.6 | 6.4 ms | 39.4 ms | 85.0 ms | 69.1 ms | 0.17 + 0.82 |
| **go-stdlib** ³ | PostgreSQL 17 durable | sidecar | `1000m` | 608.8 | 17.1 / 688.9 | 5.9 ms | 41.3 ms | 82.3 ms | 68.5 ms | 0.15 + 0.84 |
| **node-express** | PostgreSQL 17 durable | sidecar | `1000m` | 589.5 | 22.2 / 684.4 | 8.9 ms | 50.5 ms | 85.1 ms | 69.8 ms | 0.25 + 0.75 |
| **go-stdlib** | PostgreSQL 17 TLS | sidecar | `1000m` | 567.5 | 19.6 / 740.9 | 6.7 ms | 52.0 ms | 88.0 ms | 65.7 ms | 0.15 + 0.84 |
| **node-express** | SQLite `NORMAL` (`500m`) | in-process | `500m` | **504.4** | 55.7 / 273.9 | 52.6 ms | 62.3 ms | 55.1 ms | 47.6 ms | 0.49 + 0.00 |
| **node-nestjs** | PostgreSQL 17 durable | sidecar | `1000m` | 477.0 | 44.0 / 646.9 | 19.9 ms | 50.5 ms | 108.9 ms | 82.7 ms | 0.32 + 0.67 |
| **go-gin** ³ | SQLite `NORMAL` (`modernc`) | in-process | `1000m` | 472.6 | 28.3 / 534.9 | 46.2 ms | 76.4 ms | 2.0 ms | 2.5 ms | 0.98 + 0.00 |
| **rust-poem-rusqlite** | SQLite `NORMAL` (`500m`) | in-process | `500m` | 471.9 | 74.1 / 391.4 | 82.6 ms | 92.0 ms | 5.3 ms | 5.5 ms | 0.50 + 0.00 |
| **go-stdlib** ³ | SQLite `NORMAL` (`modernc`) | in-process | `1000m` | 469.6 | 31.3 / 598.5 | 41.8 ms | 62.6 ms | 3.5 ms | 3.1 ms | 0.99 + 0.00 |
| **go-stdlib-cgo** | SQLite `NORMAL` (`500m`) | in-process | `500m` | 432.3 | 22.5 / 502.7 | 74.0 ms | 92.6 ms | 5.8 ms | 6.2 ms | 0.50 + 0.00 |
| **node-express** | PostgreSQL 17 durable | `k8s-gke-sim` | `500m+500m` | 384.7 | 61.2 / 714.5 | 17.7 ms | 76.7 ms | 121.0 ms | 96.0 ms | 0.21 + 0.49 |
| **rust-poem** | PostgreSQL 17 durable | `k8s-pod` / `gke` | `500m+500m` | 372.1 / 310.0 | 35.7 / 993–1,366 | 7.8 / 8.5 ms | 66.6 / 82.7 ms | 131 / 172 ms | 110 / 107 ms | 0.06 + 0.50 |
| **java-spring** | PostgreSQL 17 (warm) | sidecar | `1000m` | 367.2 | 56.7 / 509.9 | 29.5 ms | 62.1 ms | 182.7 ms | 135.3 ms | 0.51 + 0.49 |
| **go-stdlib** | PostgreSQL 17 durable | `k8s-pod` / `gke` | `500m+500m` | 360.3 / 326.8 | 39.8 / 936–1,264 | 8.0 / 8.9 ms | 82.1 / 86.8 ms | 142 / 123 ms | 113 / 105 ms | 0.10 + 0.50 |
| **go-stdlib** | MySQL 8.4 durable | sidecar | `1000m` | 303.1 | 34.0 / 1,856.7 | 5.2 ms | 119.0 ms | 81.2 ms | 114.3 ms | 0.08 + 0.92 |
| **rust-poem** ³ | MySQL 8.4 durable | sidecar | `1000m` | 300.8 | 24.5 / 2,053.1 | 5.2 ms | 112.1 ms | 75.4 ms | 122.5 ms | 0.06 + 0.93 |
| **go-gin** ³ | MySQL 8.4 durable | sidecar | `1000m` | **289.8** | 29.5 / 2,000.4 | 5.3 ms | 111.8 ms | 79.8 ms | 114.1 ms | 0.09 + 0.91 |
| **node-express** | MySQL 8.4 durable | sidecar | `1000m` | 281.1 | 36.0 / 1,908.5 | 7.9 ms | 124.1 ms | 94.5 ms | 133.2 ms | 0.16 + 0.84 |
| **go-stdlib** | MySQL 8.4 durable | `k8s-pod` / `gke` | `500m+500m` | 166.4 / 169.1 | 81 / 2,809–2,978 | 7.1 / 8.3 ms | 197 / 201 ms | 198 / 193 ms | 302 / 295 ms | 0.05 + 0.50 |
| **java-spring** | MySQL 8.4 (warm) | sidecar | `1000m` | 165.4 | 103.5 / 1,945.0 | 68.1 ms | 186.4 ms | 271.1 ms | 273.7 ms | 0.49 + 0.51 |
| **rust-poem** | MySQL 8.4 durable | `k8s-pod` / `gke` | `500m+500m` | 165.3 / 147.1 | 63–86 / 3,010–3,030 | 9.6 / 9.0 ms | 175 / 208 ms | 193 / 193 ms | 334 / 305 ms | 0.03 + 0.50 |
| **node-express-mongo** | MongoDB 8 RS ACID | sidecar | `1000m` | 72.7 | 110.7 / 1,622.0 | 94.8 ms | 428.8 ms | 399.3 ms | 131.6 ms | 0.10 + 0.90 |

---

## 5. Head-to-Head Reads & Complex Analytical SQL (`1000m` Shared Sidecar / In-Process)

| Stack | DB (`1000m`) | `crud_read` | `fts_search` | `join_report` | `analytics_report` | `top_products` | `csv_export` | API Anon / DB RAM (`crud_read`) |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| **rust-poem-rusqlite** ³ | SQLite (C `rusqlite`) | **15,773.6** | **1,399.0** | **1,340.4** | 63.7 | 15.6 | **11.2** | 4.1 MB / 0 |
| **go-stdlib-cgo** ³ | SQLite (C `mattn`) | 11,235.6 | 1,374.3 | 997.4 | **65.2** | 15.9 | 3.9 | 8.1 MB / 0 |
| **node-express** ³ | SQLite (C `better-sqlite3`) | 4,422.4 | 1,144.1 | 992.8 | 63.0 | 16.2 | 2.2 | 41.4 MB / 0 |
| **node-nestjs** | SQLite (C + TypeORM) | 2,265.9 | 1,063.2 | 834.4 | 61.9 | 15.8 | 2.4 | 138.9 MB / 0 |
| **rust-poem** ³ | SQLite (`sqlx-sqlite`) | 10,328.6 | 867.2 | 677.8 | 49.7 | 10.5 | 0.8 | 3.5 MB / 0 |
| **go-stdlib** ³ | SQLite (`modernc` + cache) | 9,922.2 | 560.2 | 637.4 | 29.6 | 6.5 | 2.9 | 9.5 MB / 0 |
| **go-gin** ³ | SQLite (`modernc`) | 9,688.1 | 544.1 | 639.9 | 29.6 | 6.4 | 2.8 | 10.0 MB / 0 |
| **rust-poem** ³ | PostgreSQL 17 | 3,909.7 | 1,315.0 | 261.6 | 42.8 | 17.1 | 5.1 | **3.2 MB** / 252 MB |
| **go-stdlib** ³ | PostgreSQL 17 | 4,059.3 | 1,286.0 | 241.3 | 41.4 | 16.3 | 3.3 | 8.1 MB / 208 MB |
| **go-gin** ³ | PostgreSQL 17 | 3,971.6 | 1,239.3 | 239.1 | 42.1 | 16.6 | 3.2 | 9.1 MB / 222 MB |
| **node-express** | PostgreSQL 17 | 2,771.5 | 1,018.7 | 238.1 | 42.6 | 17.2 | 2.0 | 74.5 MB / 222 MB |
| **node-nestjs** | PostgreSQL 17 | 1,377.0 | 881.5 | 213.8 | 39.5 | **17.8** | 1.9 | 161.5 MB / 222 MB |
| **java-spring** | PostgreSQL 17 (warm) | 1,063.6 | 589.7 | 196.5 | 42.6 | 15.8 | 3.4 | 449.1 MB / 231 MB |
| **rust-poem** ³ | MySQL 8.4 | **4,518.4** | 331.5 | 169.6 | 14.9 | 3.9 | 2.1 | **3.0 MB** / 322 MB |
| **go-stdlib** | MySQL 8.4 | 4,477.0 | 316.3 | 160.4 | 15.1 | 4.3 | 1.9 | 7.8 MB / 331 MB |
| **go-gin** ³ | MySQL 8.4 | 4,299.5 | 311.6 | 158.9 | 14.8 | 3.8 | 1.9 | 7.9 MB / 320 MB |
| **node-express** | MySQL 8.4 | 2,542.6 | 300.7 | 159.9 | 14.1 | 3.8 | 1.6 | 123.0 MB / 337 MB |
| **node-nestjs** | MySQL 8.4 | 1,909.9 | 307.7 | 155.4 | 14.2 | 4.0 | 1.4 | 151.6 MB / 330 MB |
| **java-spring** | MySQL 8.4 (warm) | 1,049.9 | 187.1 | 138.5 | 13.7 | 3.6 | 1.8 | 487.1 MB / 331 MB |
| **node-express-mongo** | MongoDB 8 (RS ACID) | 779.8 | 108.1 | 35.8 | 1.3 | 0.0 (16 err) | 0.0 (358 err) | 126.5 MB / 239 MB |

---

## 6. Writes & Durability Parity (`1000m` Shared Sidecar / In-Process)

| Durability Tier | Stack | DB & Mode | `crud_write` RPS | `tx_orders` RPS | `io_in_tx` RPS | `image_upload` RPS | `mixed` RPS |
|---|---|---|---:|---:|---:|---:|---:|
| **Strict Durable** (per-commit fsync) | **rust-poem-rusqlite** | SQLite `FULL` (unbatched) | 221.6 | 230.1 | 31.7 | 130.1 | 674.4 |
| **Strict Durable** (per-commit fsync) | **go-stdlib-cgo** | SQLite `FULL` (unbatched) | 214.0 | 220.1 | 32.7 | 134.7 | 654.1 |
| **Strict Durable** (per-commit fsync) | **rust-poem-rusqlite** | **SQLite `batch-full` (SAVEPOINT group commit)** | **1,622.6** | **2,159.6** | 29.2 | — | **960.3** |
| **Strict Durable** (per-commit fsync) | **go-stdlib-cgo** | **SQLite `batch-full` (SAVEPOINT group commit)** | 1,509.8 | 1,827.1 | 32.9 | — | 917.1 |
| **Strict Durable** (per-commit fsync) | **rust-poem** | SQLite `batch-full` (`sqlx`) | 1,461.3 | 1,845.0 | 31.7 | — | 805.7 |
| **Strict Durable** (per-commit fsync) | **go-stdlib** | SQLite `batch-full` (`modernc`) | 1,431.5 | 1,812.0 | 32.9 | — | 449.5 |
| **Strict Durable** (per-commit fsync) | **rust-poem** ³ | PostgreSQL 17 (`synchronous_commit=on`) | 1,298.9 | 994.7 | **554.0** | 226.2 | 649.6 |
| **Strict Durable** (per-commit fsync) | **go-stdlib** ³ | PostgreSQL 17 (`synchronous_commit=on`) | 1,334.6 | 919.6 | 534.7 | **242.1** | 608.8 |
| **Strict Durable** (per-commit fsync) | **rust-poem** ³ | MySQL 8.4 (`flush=1`, no binlog) | 905.0 | 1,060.8 | 543.8 | 208.5 | 300.8 |
| **Strict Durable** (per-commit fsync) | **go-stdlib** | MySQL 8.4 (`flush=1`, no binlog) | 922.4 | 971.1 | 525.9 | 250.6 | 303.1 |
| **Async / WAL-Buffered** | **rust-poem-rusqlite** ³ | SQLite `NORMAL` (bg checkpoint) | 1,427.8 | 1,357.0 | 36.7 | 239.4 | 904.4 |
| **Async / WAL-Buffered** | **go-stdlib-cgo** ³ | SQLite `NORMAL` (bg checkpoint) | 1,541.4 | 1,355.6 | 37.8 | 214.6 | 856.5 |
| **Async / WAL-Buffered** | **node-express** ³ | SQLite `NORMAL` (bg checkpoint) | 1,332.2 | 1,728.6 | 36.1 | 239.2 | 846.9 |
| **Async / WAL-Buffered** | **go-stdlib** ³ | SQLite `NORMAL` (`modernc`) | 1,324.8 | 1,035.0 | 37.6 | 218.5 | 469.6 |
| **Async / WAL-Buffered** | **rust-poem-rusqlite** | **SQLite `batch` (`NORMAL` + SAVEPOINT)** | **3,160.6** | **3,099.0** | 36.5 | — | **955.0** |
| **Async / WAL-Buffered** | **go-stdlib-cgo** | **SQLite `batch` (`NORMAL` + SAVEPOINT)** | 2,488.0 | 2,632.7 | 37.8 | — | 878.4 |
| **Async / WAL-Buffered** | **rust-poem** | SQLite `batch` (`sqlx`) | 2,386.0 | 2,108.0 | 36.7 | — | 678.2 |
| **Async / WAL-Buffered** | **go-stdlib** | SQLite `batch` (`modernc`) | 2,507.0 | 1,969.1 | 37.8 | — | 470.1 |
| **Async / WAL-Buffered** | **rust-poem** | PostgreSQL 17 (`synchronous_commit=off`) | 2,138.1 | 1,222.8 | **773.4** | 249.7 | 618.4 |
| **Async / WAL-Buffered** | **go-stdlib** | PostgreSQL 17 (`synchronous_commit=off`) | 2,306.8 | 1,077.8 | 751.7 | **466.5** | 616.0 |
| **Async / WAL-Buffered** | **rust-poem** | MySQL 8.4 (`flush=2`, no binlog) | 1,228.0 | 1,417.3 | 709.5 | 268.1 | 322.9 |
| **Async / WAL-Buffered** | **go-stdlib** | MySQL 8.4 (`flush=2`, no binlog) | 1,602.6 | 1,209.6 | 716.9 | 245.6 | 312.4 |

---

## 7. Network & Topology Ladder: In-Process SQLite (`500m`/`1000m`) vs Sidecar (`1000m`) vs 2-Pod K8s (`k8s-pod` & `k8s-gke-sim`, `500m+500m`)

| Stack | Config / Topology | `crud_read` | `fts_search` | `join_report` | `analytics` | `top_products` | `csv_export` | `mixed` | `crud_write` | `tx_orders` | `io_in_tx` |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **rust-poem-rusqlite** ³ | SQLite `1000m` (in-process C) | **15,773.6** | **1,399.0** | **1,340.4** | **63.7** | 15.6 | **11.2** | **904.4** | 1,427.8 | 1,357.0 | 36.7 |
| **rust-poem-rusqlite** | SQLite `500m` (half CPU!) | 10,681.4 | 688.1 | 642.7 | 30.8 | 7.0 | 5.6 | 471.9 | 1,234.0 | 1,280.7 | 36.6 |
| **rust-poem** ³ | SQLite `1000m` (`sqlx`) | 10,328.6 | 867.2 | 677.8 | 49.7 | 10.5 | 0.8 | 704.0 | 1,392.7 | 1,482.0 | 32.3 |
| **rust-poem** ³ | PG `sidecar 1000m` (`127.0.0.1`) | 3,909.7 | 1,315.0 | 261.6 | 42.8 | **17.1** | 5.1 | 649.6 | 1,298.9 | 994.7 | **554.0** |
| **rust-poem** | PG `k8s-pod 500m+500m` (Service) | 2,813.6 | 882.6 | 136.8 | 20.3 | 8.1 | 4.0 | 372.1 | 1,108.2 | 649.3 | 526.0 |
| **rust-poem** | PG `k8s-gke-sim 500m+500m` (TLS+0.6ms) | 2,015.4 | 756.2 | 136.3 | 19.7 | 7.4 | 3.8 | 310.0 | 880.9 | 470.9 | 432.1 |
| **rust-poem** ³ | MySQL `sidecar 1000m` (`127.0.0.1`) | 4,518.4 | 331.5 | 169.6 | 14.9 | 3.9 | 2.1 | 300.8 | 905.0 | 1,060.8 | 543.8 |
| **rust-poem** | MySQL `k8s-pod 500m+500m` (Service) | 3,611.6 | 173.0 | 86.7 | 7.3 | 0.6 | 1.3 | 165.3 | 643.4 | 797.3 | 504.4 |
| **rust-poem** | MySQL `k8s-gke-sim 500m+500m` (TLS+0.6ms) | 2,686.4 | 162.5 | 85.2 | 6.8 | 1.1 | 1.1 | 147.1 | 520.9 | 626.4 | 432.6 |
| **go-stdlib-cgo** ³ | SQLite `1000m` (in-process C) | **11,235.6** | **1,374.3** | **997.4** | **65.2** | 15.9 | **3.9** | **856.5** | 1,541.4 | 1,355.6 | 37.8 |
| **go-stdlib-cgo** | SQLite `500m` (half CPU!) | 7,245.4 | 684.2 | 496.6 | 32.2 | 7.8 | 1.9 | 432.3 | 948.0 | 703.1 | 37.8 |
| **go-stdlib** ³ | SQLite `1000m` (`modernc` + cache) | 9,922.2 | 560.2 | 637.4 | 29.6 | 6.5 | 2.9 | 469.6 | 1,324.8 | 1,035.0 | 37.6 |
| **go-stdlib** ³ | PG `sidecar 1000m` (`127.0.0.1`) | 4,059.3 | 1,286.0 | 241.3 | 41.4 | **16.3** | 3.3 | 608.8 | 1,334.6 | 919.6 | **534.7** |
| **go-stdlib** | PG `sidecar 1000m TLS` | 3,447.5 | 1,192.4 | 237.7 | 41.0 | 16.3 | — | 567.5 | 1,327.2 | 773.5 | — |
| **go-stdlib** | PG `k8s-pod 500m+500m` (Service) | 3,652.0 | 995.3 | 134.3 | 20.2 | 7.6 | 3.0 | 360.3 | 1,177.2 | 630.7 | 513.5 |
| **go-stdlib** | PG `k8s-gke-sim 500m+500m` (TLS+0.6ms) | 3,106.0 | 899.4 | 129.8 | 18.4 | 7.2 | 2.7 | 326.8 | 1,036.7 | 473.2 | 445.4 |
| **go-stdlib** | MySQL `sidecar 1000m` (`127.0.0.1`) | 4,477.0 | 316.3 | 160.4 | 15.1 | 4.3 | 1.9 | 303.1 | 922.4 | 971.1 | 525.9 |
| **go-stdlib** | MySQL `k8s-pod 500m+500m` (Service) | 4,009.9 | 170.9 | 85.6 | 6.3 | 0.5 | 1.3 | 166.4 | 819.0 | 733.4 | 514.2 |
| **go-stdlib** | MySQL `k8s-gke-sim 500m+500m` (TLS+0.6ms) | 3,300.3 | 163.2 | 83.1 | 7.3 | 0.5 | 1.1 | 169.1 | 764.4 | 602.2 | 468.1 |
| **node-express** ³ | SQLite `1000m` (in-process C) | **4,422.4** | **1,144.1** | **992.8** | **63.0** | 16.2 | **2.2** | **846.9** | 1,332.2 | 1,728.6 | 36.1 |
| **node-express** | SQLite `500m` (half CPU!) | 2,718.5 | 524.4 | 493.3 | 30.3 | 7.3 | 1.1 | 504.4 | 906.0 | 1,153.6 | 35.8 |
| **node-express** | PG `sidecar 1000m` (`127.0.0.1`) | 2,771.5 | 1,018.7 | 238.1 | 42.6 | **17.2** | 2.0 | 589.5 | 1,156.2 | 797.0 | **428.3** |
| **node-express** | PG `k8s-pod 500m+500m` (Service) | 1,696.5 | 1,059.9 | 143.7 | 21.8 | 8.4 | 1.0 | 367.3 | 1,075.1 | 611.7 | 360.3 |
| **node-express** | PG `k8s-gke-sim 500m+500m` (TLS+0.6ms) | 1,402.7 | 939.8 | 144.6 | 19.1 | 8.2 | 0.8 | 384.7 | 929.1 | 461.6 | 296.6 |

---

## 8. Saturation & Bottleneck Audit

- **Host headroom:** Peak VM CPU was **93.2%** (**2 vCPU** ARM64 Neoverse-N1 node, all background workloads stopped during runs), with zero SQL errors across all 469 SQL runs. The load generator runs on the same node, so the fastest `crud_read` results are likely host-bound: `rust-poem-rusqlite` used only 0.64 of its 1.0 core while the VM sat at 90.4%. Read those as lower bounds.
- **Noise between runs** (11 configs × 3 runs, spread = (max − min) / median): the typical scenario varies **3.6%**. Reads and reports mostly stay under 6%, `mixed_workload` between 2% and 18%, and SQLite `tx_orders` reaches **72%**. As a rule of thumb, treat gaps under 10% on reads and under 20% on mixed/writes as ties; for SQLite `tx_orders` even that is optimistic.
- **`image_upload` is not comparable across rounds:** the medians came out up to 25% below the old single runs, in most but not all configs. Compare only rows marked ³ with each other.
- **Read, analytical, and mixed scenarios:** Cleanly saturated cgroup limits (`0.89–1.00` cores on `1000m` pods; `0.48–0.52` cores on `500m` SQLite and 2-Pod DB pods).
- **SQLite pure writes (`crud_write`, `tx_orders`, `io_in_tx`):** Intentionally bounded by SQLite's **single global write lock** (`0.16–0.22` cores in unbatched `FULL` waiting on `fsync`, `0.03–0.09` cores in `io_in_tx` waiting on the 25 ms external HTTP call).
- **PostgreSQL & MySQL connection pooling (`DB_MAX_CONNS=50`, server `max_connections=150`):** Zero connection-pool starvation under concurrency 32 + `k8s-gke-sim` RTT.

---

*All 480 raw JSON telemetry files (`results/raw/`), CSV export (`results/summary.csv`), Markdown tables (`results/TABLES.md`), and web dataset (`docs/data.js`) are committed in this repository.*

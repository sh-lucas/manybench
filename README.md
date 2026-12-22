# ManyBench

Multi-language, multi-database HTTP API benchmark suite designed for **resource-constrained Kubernetes deployments** (`1.0 vCPU` shared sidecar Pod, `500m + 500m` isolated 2-Pod K8s/GKE network simulation with TLS + `tc netem 0.6ms` RTT, and `500m` SQLite baseline) with exact **cgroup v2 Pod & container CPU/RAM telemetry** across **11 real-world workloads** (55 configs, 480 measured runs).

🌐 **Interactive report & charts**: [sh-lucas.github.io/manybench](https://sh-lucas.github.io/manybench/)  
👉 **Read the complete v4 analysis and findings in [`REPORT.md`](REPORT.md)**  
📊 **Full raw data & tables**: [`results/TABLES.md`](results/TABLES.md) · [`results/summary.csv`](results/summary.csv) · [`results/raw/`](results/raw/)

---

## Stacks Benchmarked

| Stack | Language / Runtime | Framework & DB Layer | Supported DBs |
|---|---|---|---|
| [`apps/rust-poem-rusqlite`](apps/rust-poem-rusqlite) | Rust (edition 2024) | Poem 3 + `rusqlite 0.44` (bundled C SQLite, `-O3`, `prepare_cached`, chunked CSV) | SQLite |
| [`apps/rust-poem`](apps/rust-poem) | Rust (edition 2024) | Poem 3 + SQLx 0.8 + Tokio | SQLite, PostgreSQL 17, MySQL 8.4 |
| [`apps/go-stdlib-cgo`](apps/go-stdlib-cgo) | Go 1.27 (`CGO_ENABLED=1`) | `net/http` (`ServeMux`) + `mattn/go-sqlite3` (C SQLite, `-O3`, stmt cache) | SQLite |
| [`apps/go-stdlib`](apps/go-stdlib) | Go 1.27 | `net/http` (`ServeMux`) + `modernc.org/sqlite` (pure Go + stmt cache) / `pgx` / `go-sql-driver` | SQLite, PostgreSQL 17, MySQL 8.4 |
| [`apps/go-gin`](apps/go-gin) | Go 1.27 | Gin (`ReleaseMode`) | SQLite, PostgreSQL 17, MySQL 8.4 |
| [`apps/node-express`](apps/node-express) | Node.js 24 (TS) | Express 5 + `better-sqlite3` / `pg` / `mysql2` | SQLite, PostgreSQL 17, MySQL 8.4 |
| [`apps/node-nestjs`](apps/node-nestjs) | Node.js 24 (TS) | NestJS 10 + TypeORM 0.3 | SQLite, PostgreSQL 17, MySQL 8.4 |
| [`apps/java-spring`](apps/java-spring) | Java 25 (Temurin) | Spring Boot 4.1.1 + Spring Data JPA + HikariCP + `JdbcTemplate` | PostgreSQL 17, MySQL 8.4 |
| [`apps/node-express-mongo`](apps/node-express-mongo) | Node.js 24 (TS) | Express 5 + official `mongodb` driver | MongoDB 8 (bonus) |

## Workloads (`SPEC.md`)

All stacks implement the exact same REST contract against a deterministic **65,050-row** e-commerce dataset (50 categories, 5,000 users, 10,000 products, 50,000 orders) verified before every run by [`bench/cmd/verify`](bench/cmd/verify):

1. `crud_read` — Simple PK lookup (`GET /api/products/:id`)
2. `fts_search` — Native full-text search (SQLite FTS5, Postgres stored `search_tsv` GIN, MySQL `FULLTEXT`, Mongo `$text`)
3. `join_report` — 4-table join with cross-table filtering and sorting (`GET /api/reports/orders`)
4. `analytics_report` — 4-table `GROUP BY` revenue/buyer aggregation (`GET /api/reports/analytics`)
5. `top_products` — CTE + Window Function (`RANK()` + category revenue share) (`GET /api/reports/top-products`)
6. `csv_export` — 50,000-row streaming CSV export (`GET /api/exports/orders.csv`)
7. `mixed_workload` — 30s realistic production mix (90% simple OLTP + 10% search/analytical): 75% reads (65% simple [45% PK GET + 20% paginated list] + 10% complex [6% FTS + 2.5% join + 1.0% analytics + 0.5% top-products]), 15% writes (10% ACID orders + 5% product insert), 10% updates (`PUT`), with per-bucket latency breakdown
8. `crud_write` — Simple create/update mix (`POST`/`PUT /api/products`)
9. `tx_orders` — Concurrent ACID transactions (stock lock + decrement + order insert)
10. `io_in_tx` — Real external HTTP call (`mock-io`, 25 ms delay) held inside an open write transaction (`POST /api/orders/with-io`)
11. `image_upload` — 256 KB binary upload with SHA-256 hashing + disk persistence (`POST /api/uploads`)

## Headline Numbers (v4, Equal `1.0 vCPU` In-Process / Sidecar vs 2-Pod GKE Simulation)

Best stack per column. 11 configurations are the median of 3 runs, the rest a single run; [REPORT.md](REPORT.md) marks which and explains the noise.

| Scenario | SQLite `1000m` (`NORMAL` / `Batch`) | SQLite `FULL` (`raw` / `Batch FULL`) | PostgreSQL 17 (`sidecar 1000m` dur / async) | PostgreSQL 17 (`k8s-gke-sim 500m+500m`) | MySQL 8.4 (`sidecar 1000m` dur / async) | MongoDB 8 (`1000m` RS ACID) |
|---|---|---|---|---|---|---|
| `mixed_workload` | 904.4 / **955.0 RPS** (`rusqlite`) | 674.4 / **960.3 RPS** (`rusqlite`) | 649.6 / 618.4 RPS (`rust`) | 384.7 RPS (`express`) | 303.1 / 322.9 RPS (`go`/`rust`) | 72.7 RPS |
| `crud_read` | **15,774 RPS** (`rusqlite`) | — | 4,059 RPS (`go`) | 3,106 RPS (`go`) | 4,518 RPS (`rust`) | 780 RPS |
| `fts_search` | **1,399 RPS** (`rusqlite`) | — | 1,315 RPS (`rust`) | 940 RPS (`express`) | 332 RPS (`rust`) | 108 RPS |
| `join_report` | **1,340 RPS** (`rusqlite`) | — | 262 RPS (`rust`) | 145 RPS (`express`) | 170 RPS (`rust`) | 36 RPS |
| `analytics_report` | **65.2 RPS** (`go-cgo`) | — | 42.8 RPS (`rust`) | 19.7 RPS (`rust`) | 15.1 RPS (`go`) | 1.3 RPS |
| `top_products` | 16.2 RPS (`node-express`) | — | **17.8 RPS** (`nestjs`) | 8.2 RPS (`express`) | 4.3 RPS (`go`) | 0.0 RPS (timeout) |
| `csv_export` | **11.2 RPS** (`rusqlite`) | — | 5.1 RPS (`rust`) | 3.8 RPS (`rust`) | 2.1 RPS (`rust`) | 0.0 RPS (err) |
| `crud_write` | 1,541 / **3,161 RPS** (`go-cgo`/`rusqlite`) | 222 / **1,623 RPS** (`rusqlite`) | 1,352 / 2,307 RPS (`gin`/`go`) | 1,037 RPS (`go`) | 929 / 1,603 RPS (`gin`/`go`) | 94 RPS (387 err) |
| `tx_orders` | 1,729 / **3,099 RPS** (`express`/`rusqlite`) | 230 / **2,160 RPS** (`rusqlite`) | 995 / 1,223 RPS (`rust`) | 473 RPS (`go`) | 1,061 / 1,417 RPS (`rust`) | 253 RPS |
| `io_in_tx` | 37.8 / 37.8 RPS (lock wall) | 32.8 / 32.9 RPS | 554 / **773 RPS** (`rust`) | 445 RPS (`go`) | 544 / 717 RPS (`rust`/`go`) | 177 RPS |
| `image_upload` | 264 RPS (`gin`) | 152 RPS (`go`) | 253 / **467 RPS** (`express`/`go`) | 274 RPS (`go`) | 251 / 268 RPS (`go`/`rust`) | 135 RPS |

## Repository Layout

```text
├── SPEC.md                 # Shared HTTP contract & DB parity rules (v4)
├── REPORT.md               # Detailed v4 analysis, driver showdown & architecture guide
├── schemas/                # Canonical DDL for sqlite, postgres, mysql
├── apps/                   # 8 SQL stacks (incl. rusqlite & Go CGO) + MongoDB bonus stack
├── bench/
│   ├── cmd/loadgen/        # High-precision Go HTTP load generator
│   ├── cmd/seeder/         # Deterministic 65,050-row DB seeder
│   ├── cmd/verify/         # Black-box contract verifier
│   ├── cmd/mock-io/        # Low-overhead mock external HTTP service
│   ├── cmd/cgsnap/         # Cgroup v2 CPU/RAM + /proc/stat collector
│   └── scripts/            # Suite runner, metric combiner, aggregator & web data builder
├── k8s/                    # K3s deployment manifests (shared 1000m Pods, 2-Pod K8s/GKE-sim, TLS/async/batch)
├── results/                # 480 raw JSON telemetry runs, summary.csv & TABLES.md
├── docs/                   # Interactive GitHub Pages dashboard (v4)
└── .github/workflows/      # Native ARM64 image builds + GitHub Actions WAN loadgen
```

## Running Locally

```bash
# Build shared benchmark binaries
cd bench
go build -o bin/seeder ./cmd/seeder
go build -o bin/mock-io ./cmd/mock-io
go build -o bin/verify ./cmd/verify
go build -o bin/loadgen ./cmd/loadgen
cd ..

# Seed a local SQLite database and verify any running stack
./bench/bin/seeder -driver sqlite -url sqlite:///tmp/manybench.db -schemas schemas
./bench/bin/verify -url http://127.0.0.1:8080
./bench/bin/loadgen -url http://127.0.0.1:8080 -scenario crud_read -concurrency 32 -duration 15s
```

### Measuring the network cost between API and DB

In the K8s topologies, moving the DB to another Pod also splits the CPU quota (`1000m` shared → `500m + 500m`), so their gap mixes both effects. `run-local.sh` (rootless podman) isolates the network: API and DB always share one CPU quota, the load generator runs on other cores, and only the network path changes. Runs are repeated in shuffled order on a fresh DB.

```bash
podman build -t mb-local/go-stdlib apps/go-stdlib
# <stack>:<db>:<mode>:<net>, where net is "lo" (sidecar/embedded) or an RTT between containers
bench/scripts/run-local.sh /tmp/arch \
  go-stdlib:sqlite:batch-full:lo go-stdlib:postgres:durable:lo \
  go-stdlib:postgres:durable:0ms go-stdlib:postgres:durable:0.5ms go-stdlib:postgres:durable:2ms
```

`bench/scripts/median.py` collapses repeated cluster runs into the median run plus its spread.

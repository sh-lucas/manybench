# ManyBench

Multi-language, multi-database HTTP API benchmark suite designed for **resource-constrained Kubernetes deployments** (`1.0 vCPU` shared sidecar Pod, `500m + 500m` isolated 2-Pod K8s/GKE network simulation with TLS + `tc netem 0.6ms` RTT, and `500m` SQLite baseline) with exact **cgroup v2 Pod & container CPU/RAM telemetry** across **11 real-world workloads** (45 configs, 410 measured runs).

🌐 **Interactive report & charts**: [sh-lucas.github.io/manybench](https://sh-lucas.github.io/manybench/)  
👉 **Read the complete analysis and findings in [`REPORT.md`](REPORT.md)**  
📊 **Full raw data & tables**: [`results/TABLES.md`](results/TABLES.md) · [`results/summary.csv`](results/summary.csv) · [`results/raw/`](results/raw/)

---

## Stacks Benchmarked

| Stack | Language / Runtime | Framework & DB Layer | Supported DBs |
|---|---|---|---|
| [`apps/rust-poem`](apps/rust-poem) | Rust (edition 2024) | Poem 3 + SQLx 0.8 + Tokio | SQLite, PostgreSQL 17, MySQL 8.4 |
| [`apps/go-stdlib`](apps/go-stdlib) | Go 1.27 | `net/http` (`ServeMux`) + `modernc.org/sqlite` / `pgx` / `go-sql-driver` | SQLite, PostgreSQL 17, MySQL 8.4 |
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
7. `mixed_workload` — 30s general production mix: 70% reads (45% small + 25% complex), 20% writes (14% ACID orders + 6% product insert), 10% updates (`PUT`), with per-bucket latency breakdown
8. `crud_write` — Simple create/update mix (`POST`/`PUT /api/products`)
9. `tx_orders` — Concurrent ACID transactions (stock lock + decrement + order insert)
10. `io_in_tx` — Real external HTTP call (`mock-io`, 25 ms delay) held inside an open write transaction (`POST /api/orders/with-io`)
11. `image_upload` — 256 KB binary upload with SHA-256 hashing + disk persistence (`POST /api/uploads`)

## Headline Numbers (v3, Equal `1.0 vCPU` Sidecar vs 2-Pod GKE Simulation)

| Scenario | SQLite `1000m` (`NORMAL` / `Batch`) | SQLite `FULL` (`raw` / `Batch FULL`) | PostgreSQL 17 (`sidecar 1000m` dur / async) | PostgreSQL 17 (`k8s-gke-sim 500m+500m`) | MySQL 8.4 (`sidecar 1000m` dur / async) | MongoDB 8 (`1000m` RS ACID) |
|---|---|---|---|---|---|---|
| `mixed_workload` | **287.2 RPS** (`node-express`) | 200.3 / 191.9 RPS (`rust`) | 220.4 / 212.6 RPS | 127.7 RPS (`express`) | 86.7 / 87.7 RPS (`go`) | 20.7 RPS |
| `crud_read` | **11,078 RPS** (`rust-poem`) | — | 3,882 RPS (`go`) | 3,157 RPS (`go`) | 4,487 RPS (`rust`) | 780 RPS |
| `fts_search` | 1,012 RPS (`node-express`) | — | **1,430 RPS** (`rust`) | 935 RPS (`express`) | 328 RPS (`rust`) | 108 RPS |
| `join_report` | **969 RPS** (`node-express`) | — | 258 RPS (`rust`) | 144 RPS (`express`) | 165 RPS (`rust`) | 36 RPS |
| `analytics_report` | **62.9 RPS** (`node-express`) | — | 36.7 RPS (`nestjs`) | 16.8 RPS (`rust`) | 15.1 RPS (`go`) | 1.3 RPS |
| `top_products` | 16.0 RPS (`node-express`) | — | **18.5 RPS** (`express`) | 8.2 RPS (`rust`) | 4.3 RPS (`go`) | 0.0 RPS (timeout) |
| `csv_export` | 2.9 RPS (`go-stdlib`) | — | **5.0 RPS** (`rust`) | 3.9 RPS (`rust`) | 2.1 RPS (`rust`) | 0.0 RPS (err) |
| `crud_write` | 1,373 / **2,661 RPS** (`rust`) | 221 / **1,490 RPS** (`rust`) | 1,352 / 2,267 RPS (`go`) | 1,201 RPS (`go`) | 922 / 1,603 RPS (`go`) | 94 RPS |
| `tx_orders` | 1,489 / **2,621 RPS** (`node`/`go`) | 226 / **1,840 RPS** (`rust`) | 1,001 / 1,158 RPS (`rust`) | 509 RPS (`go`) | 1,018 / 1,417 RPS (`rust`) | 253 RPS |
| `io_in_tx` | 36.3 / 36.3 RPS (lock wall) | 33.2 / 32.5 RPS | 566 / **789 RPS** (`rust`) | 452 RPS (`rust`) | 526 / 717 RPS (`go`) | 177 RPS |
| `image_upload` | 301 RPS (`node-express`) | 135 RPS (`rust`) | 250 / **335 RPS** (`rust`/`go`) | 210 RPS (`rust`) | 251 / 268 RPS (`go`/`rust`) | 135 RPS |

## Repository Layout

```text
├── SPEC.md                 # Shared HTTP contract & DB parity rules
├── REPORT.md               # Detailed analysis, charts & architecture guide
├── schemas/                # Canonical DDL for sqlite, postgres, mysql
├── apps/                   # 6 primary stacks + MongoDB bonus stack
├── bench/
│   ├── cmd/loadgen/        # High-precision Go HTTP load generator
│   ├── cmd/seeder/         # Deterministic 65,050-row DB seeder
│   ├── cmd/verify/         # Black-box contract verifier
│   ├── cmd/mock-io/        # Low-overhead mock external HTTP service
│   ├── cmd/cgsnap/         # Cgroup v2 CPU/RAM + /proc/stat collector
│   └── scripts/            # Suite runner, metric combiner & aggregator
├── k8s/                    # K3s deployment manifests (shared 1000m Pods, sidecars, TLS/async/batch)
├── results/                # 200 raw JSON telemetry runs, summary.csv & TABLES.md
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

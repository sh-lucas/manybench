# ManyBench

Multi-language, multi-database HTTP API benchmark suite designed for **resource-constrained Kubernetes deployments** (`0.5 vCPU` API + `0.5 vCPU` DB on a `2 vCPU` ARM64 node), with exact **cgroup v2 CPU/RAM telemetry** (`cpu_usec_per_req`, CFS throttling, host `/proc/stat` verification) across **8 real-world workloads**.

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
2. `crud_write` — Simple create/update mix (`POST`/`PUT /api/products`)
3. `fts_search` — Native full-text search (SQLite FTS5, Postgres GIN `tsvector`, MySQL `FULLTEXT`, Mongo `$text`)
4. `tx_orders` — Concurrent ACID transactions (stock lock + decrement + order insert)
5. `join_report` — 4-table join with cross-table filtering and sorting (`GET /api/reports/orders`)
6. `csv_export` — 50,000-row streaming CSV export (`GET /api/exports/orders.csv`)
7. `image_upload` — 256 KB binary upload with SHA-256 hashing + disk persistence (`POST /api/uploads`)
8. `io_in_tx` — Real external HTTP call (`mock-io`, 25 ms delay) held inside an open write transaction (`POST /api/orders/with-io`)

## Headline Numbers (Loopback, `0.5 vCPU` API + `0.5 vCPU` DB)

| Scenario | Top SQLite (`500m` / `1000m`) | Top PostgreSQL 17 (`500m+500m`) | Top MySQL 8.4 (`500m+500m`) | MongoDB 8 (`500m+500m`) |
|---|---|---|---|---|
| `crud_read` | **7,092 / 11,053 RPS** (`rust-poem`) | 3,703 RPS (`go-stdlib`) | 2,687 RPS (`go-stdlib`) | 770 RPS |
| `crud_write` | 1,051 / 1,063 RPS (`rust` / `go`) | **1,164 RPS** (`rust-poem`) | 223 RPS (`go-stdlib`) | 590 RPS |
| `fts_search` | **376 / 834 RPS** (`node-express`) | 305 RPS (`go-stdlib`) | 119 RPS (`rust-poem`) | 39 RPS |
| `tx_orders` | **834 / 840 RPS** (`rust-poem`) | 701 RPS (`rust-poem`) | 425 RPS (`rust-poem`) | 457 RPS |
| `join_report` | **470 / 894 RPS** (`node-express`) | 139 RPS (`java-spring`) | 83 RPS (`java-spring`) | 16 RPS |
| `csv_export` | 1.1 / 2.3 RPS (`node-express`) | **3.4 RPS** (`rust-poem`) | 1.4 RPS (`rust` / `go`) | 0.0 RPS (timeout) |
| `io_in_tx` | 36.8 / 36.7 RPS (lock ceiling) | **541 RPS** (`rust-poem`) | 329 RPS (`rust-poem`) | 295 RPS |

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
├── k8s/                    # K3s deployment manifests (500m caps, TLS overlay)
├── results/                # 213 raw JSON telemetry runs, summary.csv & TABLES.md
└── .github/workflows/      # Native ARM64 image builds -> GHCR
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

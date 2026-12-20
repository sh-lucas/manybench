# ManyBench

Multi-language, multi-database HTTP API benchmark suite designed for **resource-constrained Kubernetes deployments** (**`1.0 vCPU` shared Pod** via K8s `PodLevelResources` + native sidecar DBs on a `2 vCPU` ARM64 node), with exact **cgroup v2 Pod & container CPU/RAM telemetry** (`cpu_usec_per_req`, `anon` vs `file` RAM, CFS throttling, host `/proc/stat` verification) across **8 real-world workloads**.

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

## Headline Numbers (Loopback, Equal `1.0 vCPU` Total Budget)

| Scenario | SQLite (`1000m`, `mmap 1GB`) | SQLite Batch TX (`SAVEPOINT`) | PostgreSQL 17 (`1000m` durable / async) | MySQL 8.4 (`1000m` durable / async) | MongoDB 8 (RS ACID, `1000m`) |
|---|---|---|---|---|---|
| `crud_read` | **10,997 RPS** (`rust-poem`) | — | 4,402 RPS (`rust-poem`) | 3,580 RPS (`rust-poem`) | 876 RPS |
| `fts_search` | **910 RPS** (`node-nestjs`) | — | 340 RPS (`rust-poem`) | 319 RPS (`rust-poem`) | 111 RPS |
| `join_report` | **893 RPS** (`node-express`) | — | 272 RPS (`rust-poem`) | 165 RPS (`rust-poem`) | 35 RPS |
| `csv_export` | 2.8 RPS (`node-express`) | — | **4.7 RPS** (`rust-poem`) | 1.9 RPS (`rust` / `go`) | 0.0 RPS (timeout, 4 err) |
| `crud_write` | 1,168 RPS (`go-stdlib`) | 2,021 RPS (`rust-poem`) | 1,489 / **2,482 RPS** (`go` / `rust`) | 277 / 1,392 RPS (`express` / `rust`) | 372 RPS |
| `tx_orders` | 832 RPS (`go-gin`) | **1,728 RPS** (`rust-poem`) | 1,082 / 1,326 RPS (`rust-poem`) | 626 / 1,050 RPS (`rust-poem`) | 252 RPS |
| `io_in_tx` | 36.7 RPS (lock ceiling) | 36.2 RPS (lock ceiling) | 574 / **800 RPS** (`rust-poem`) | 378 / 709 RPS (`rust-poem`) | 183 RPS |
| `image_upload` | 278 RPS (`go-gin`) | — | **316 RPS** (`go-stdlib`) | 196 / 286 RPS (`go-stdlib`) | 144 RPS |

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

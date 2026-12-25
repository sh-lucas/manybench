#!/usr/bin/env python3
"""Build docs/data.js directly from all raw JSON files in results/raw/."""
import glob
import json
import os
from datetime import datetime, timezone

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
RAW_GLOB = os.path.join(ROOT, "results", "raw", "*", "*.json")
OUT_JS = os.path.join(ROOT, "docs", "data.js")


def derive_arch(db_name: str, topology: str, cpu_limit: str) -> str:
    if db_name == "sqlite":
        return "in-process-500m" if cpu_limit == "500m" else "in-process-1000m"
    if topology == "k8s-pod":
        return "k8s-pod"
    if topology == "k8s-gke-sim":
        return "k8s-gke-sim"
    return "sidecar-1000m"


def derive_durability_tier(db_name: str, db_mode: str) -> str:
    if db_name == "sqlite":
        return "strict" if db_mode in ("full", "batch-full") else "async"
    return "async" if db_mode == "async" else "strict"


def extract_runs():
    runs = []
    for path in sorted(glob.glob(RAW_GLOB)):
        with open(path, encoding="utf-8") as f:
            d = json.load(f)
        m = d.get("meta", {})
        ld = d.get("load", {})
        tl = d.get("telemetry", {})
        api = tl.get("api") or {}
        db = tl.get("db") or {}
        pod = tl.get("pod") or {}

        label = m.get("label", os.path.basename(os.path.dirname(path)))
        stack = m.get("stack", "")
        db_name = m.get("db", "")
        db_mode = m.get("db_mode", "durable")
        topology = m.get("topology", "sidecar")
        net = m.get("net", "")
        cpu_limit = m.get("cpu_limit", "")
        shared_pod = bool(m.get("shared_pod", True))
        scenario = ld.get("scenario", os.path.splitext(os.path.basename(path))[0])

        arch = derive_arch(db_name, topology, cpu_limit)
        durability_tier = derive_durability_tier(db_name, db_mode)
        is_batch = db_mode in ("batch", "batch-full")

        dur = float(ld.get("duration_sec", 0) or 0)
        win = float(tl.get("window_sec", 0) or 0)
        total_reqs = int(ld.get("total_reqs", 0) or 0)
        success_reqs = int(ld.get("success_reqs", 0) or 0)
        rep = d.get("repeats") or {}
        error_reqs = int(ld.get("error_reqs", 0) or 0)

        flags = []
        if success_reqs == 0:
            flags.append("all_errors")
        elif error_reqs > 0:
            flags.append("partial_errors")
        if db_mode == "async":
            flags.append("async_commit")
        if db_mode == "batch":
            flags.append("sqlite_batch")
        if db_mode == "full":
            flags.append("sqlite_full")
        if db_mode == "batch-full":
            flags.append("sqlite_batch_full")
        if db_mode == "tls" or net == "loopback-tls" or topology == "k8s-gke-sim":
            flags.append("tls_enabled")

        has_ok = success_reqs > 0
        api_cpu_us = api.get("cpu_usec_per_req") if has_ok else None
        db_cpu_us = (db.get("cpu_usec_per_req") if db else 0) if has_ok else None
        total_cpu_us = tl.get("total_cpu_usec_per_req") if has_ok else None

        runs.append(
            {
                "label": label,
                "stack": stack,
                "db": db_name,
                "db_mode": db_mode,
                "durability_tier": durability_tier,
                "is_batch": is_batch,
                "topology": topology,
                "arch": arch,
                "net": net,
                "cpu_limit": cpu_limit,
                "shared_pod": shared_pod,
                "scenario": scenario,
                "concurrency": int(ld.get("concurrency", 0) or 0),
                "duration_sec": round(dur, 3),
                "window_sec": round(win, 3),
                "total_reqs": total_reqs,
                "success_reqs": success_reqs,
                "error_reqs": error_reqs,
                "rps": float(ld.get("success_rps", 0) or 0),
                "success_rps": float(ld.get("success_rps", 0) or 0),
                "bytes_read": int(ld.get("bytes_read", 0) or 0),
                "mb_per_sec": float(ld.get("mb_per_sec", 0) or 0),
                "mean_ms": float(ld.get("latency_ms_mean", 0) or 0),
                "p50_ms": float(ld.get("latency_ms_p50", 0) or 0),
                "p90_ms": float(ld.get("latency_ms_p90", 0) or 0),
                "p95_ms": float(ld.get("latency_ms_p95", 0) or 0),
                "p99_ms": float(ld.get("latency_ms_p99", 0) or 0),
                "max_ms": float(ld.get("latency_ms_max", 0) or 0),
                "api_cores": float(api.get("avg_cores", 0) or 0),
                "api_throttled_pct": float(api.get("throttled_pct", 0) or 0),
                "api_cpu_us_per_req": api_cpu_us,
                "api_mem_cur_mb": float(api.get("mem_current_mb", 0) or 0),
                "api_mem_anon_mb": float(api.get("mem_anon_mb", 0) or 0),
                "api_mem_file_mb": float(api.get("mem_file_mb", 0) or 0),
                "api_mem_peak_mb": float(api.get("mem_peak_mb", 0) or 0),
                "api_user_us": int(api.get("user_usec", 0) or 0),
                "api_sys_us": int(api.get("system_usec", 0) or 0),
                "db_cores": float(db.get("avg_cores", 0) or 0) if db else 0.0,
                "db_throttled_pct": float(db.get("throttled_pct", 0) or 0) if db else 0.0,
                "db_cpu_us_per_req": db_cpu_us,
                "db_mem_cur_mb": float(db.get("mem_current_mb", 0) or 0) if db else 0.0,
                "db_mem_anon_mb": float(db.get("mem_anon_mb", 0) or 0) if db else 0.0,
                "db_mem_peak_mb": float(db.get("mem_peak_mb", 0) or 0) if db else 0.0,
                "db_user_us": int(db.get("user_usec", 0) or 0) if db else 0,
                "db_sys_us": int(db.get("system_usec", 0) or 0) if db else 0,
                "pod_throttled_pct": float(pod.get("throttled_pct", 0) or 0) if pod else 0.0,
                "total_cpu_us_per_req": total_cpu_us,
                "vm_cpu_pct": float(tl.get("vm_cpu_pct", 0) or 0),
                "status_counts": ld.get("status_counts", {}),
                "breakdown": ld.get("breakdown") or {},
                "flags": flags,
                "repeats": rep.get("n", 1),
                "rps_min": rep.get("rps_min"),
                "rps_max": rep.get("rps_max"),
            }
        )
    return runs


def main():
    runs = extract_runs()
    labels = sorted(set(r["label"] for r in runs))
    max_vm = max((r["vm_cpu_pct"] for r in runs), default=0.0)
    sql_runs = [r for r in runs if r["db"] != "mongodb"]
    sql_errors = sum(r["error_reqs"] for r in sql_runs)

    payload = {
        "meta": {
            "version": "v4",
            "generated_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "total_configs": len(labels),
            "total_runs": len(runs),
            "sql_runs": len(sql_runs),
            "sql_errors": sql_errors,
            "max_vm_cpu_pct": round(max_vm, 2),
            "host": {
                "arch": "ARM64 (aarch64)",
                "os": "NixOS + K3s v1.35.8 (cgroup v2, PodLevelResources)",
                "cpu": f"2 vCPU (pico da VM: {max_vm:.1f}%; gerador de carga no mesmo nó)",
                "ram": "11 GiB RAM",
                "disk": "Btrfs real (sem tmpfs)",
            },
            "limits": {
                "pod_shared": "1.0 vCPU (1000m) compartilhado no mesmo Pod (API + DB sidecar) — paridade direta com SQLite 1000m",
                "two_pod": "2 Pods separados: 500m API + 500m DB via Service K8s (k8s-pod) e com TLS + tc netem 0,6ms RTT (k8s-gke-sim)",
                "wal_parity": "WAL/redo ~64 MB + checkpoint assíncrono em background nos 3 bancos SQL; PG random_page_cost=1.5 + jit=off + parallel=0; MySQL sem binlog",
                "durability": "Durável estrito (fsync/commit: SQLite FULL/Batch-FULL, PG on, MySQL flush=1) vs Async/WAL (SQLite NORMAL/Batch, PG off, MySQL flush=2)",
                "pool": "Pool 50 conexões (server max=150); SQLite WAL + mmap=1GB + cache 16MB + 4 leitores + checkpointer 5s + prepared stmt cache",
            },
            "dataset": {
                "total_rows": 65050,
                "tables": [
                    {"name": "categories", "rows": 50},
                    {"name": "users", "rows": 5000},
                    {"name": "products", "rows": 10000},
                    {"name": "orders", "rows": 50000},
                    {"name": "media_files", "rows": 0},
                ],
            },
        },
        "scenarios": [
            {
                "id": "mixed_workload",
                "name": "Carga mista realista",
                "short": "Mixed 75/15/10",
                "group": "mixed",
                "endpoint": "75% reads (65% simples + 10% complex) · 15% writes · 10% updates",
                "concurrency": 32,
                "duration": "30s",
                "focus": "Simulação OLTP de produção (90% simples + 10% busca/analítico) em base limpa",
            },
            {
                "id": "crud_read",
                "name": "Leitura por PK",
                "short": "CRUD Read",
                "group": "oltp",
                "endpoint": "GET /api/products/:id",
                "concurrency": 32,
                "duration": "12s",
                "focus": "Lookup indexado + serialização JSON",
            },
            {
                "id": "crud_write",
                "name": "Escrita simples",
                "short": "CRUD Write",
                "group": "oltp",
                "endpoint": "POST + PUT /api/products",
                "concurrency": 16,
                "duration": "12s",
                "focus": "Insert/update + índice FTS",
            },
            {
                "id": "tx_orders",
                "name": "Transação ACID",
                "short": "TX Orders",
                "group": "oltp",
                "endpoint": "POST /api/orders",
                "concurrency": 24,
                "duration": "12s",
                "focus": "Lock de estoque + pedido multi-operação",
            },
            {
                "id": "fts_search",
                "name": "Busca textual",
                "short": "FTS Search",
                "group": "analytical",
                "endpoint": "GET /api/products/search?q=",
                "concurrency": 24,
                "duration": "12s",
                "focus": "FTS5 / GIN search_tsv / FULLTEXT / $text",
            },
            {
                "id": "join_report",
                "name": "Join 4 tabelas",
                "short": "Join 4x",
                "group": "analytical",
                "endpoint": "GET /api/reports/orders",
                "concurrency": 16,
                "duration": "12s",
                "focus": "JOIN 4 tabelas, filtro e ordenação",
            },
            {
                "id": "analytics_report",
                "name": "Agregação multi-tabela",
                "short": "Analytics",
                "group": "analytical",
                "endpoint": "GET /api/reports/analytics",
                "concurrency": 16,
                "duration": "12s",
                "focus": "GROUP BY e agregações sobre 50k pedidos",
            },
            {
                "id": "top_products",
                "name": "Ranking CTE + Window",
                "short": "Top Products",
                "group": "analytical",
                "endpoint": "GET /api/reports/top-products",
                "concurrency": 16,
                "duration": "12s",
                "focus": "CTE + window functions por categoria",
            },
            {
                "id": "csv_export",
                "name": "Exportação CSV 50k",
                "short": "CSV 50k",
                "group": "analytical",
                "endpoint": "GET /api/exports/orders.csv",
                "concurrency": 4,
                "duration": "20s",
                "focus": "Streaming ~6,2 MB de 50k linhas",
            },
            {
                "id": "io_in_tx",
                "name": "HTTP na transação",
                "short": "I/O in TX",
                "group": "io",
                "endpoint": "POST /api/orders/with-io",
                "concurrency": 24,
                "duration": "12s",
                "focus": "Chamada HTTP 25ms com transação aberta",
            },
            {
                "id": "image_upload",
                "name": "Upload binário 256KB",
                "short": "Upload 256KB",
                "group": "io",
                "endpoint": "POST /api/uploads",
                "concurrency": 8,
                "duration": "12s",
                "focus": "PNG 256KB + SHA-256 + disco",
            },
        ],
        "topologies": [
            {
                "id": "in-process-500m",
                "name": "SQLite 500m",
                "short": "SQLite 500m",
                "cpu": "500m",
                "net": "Embarcado (0 saltos)",
                "color": "#7b9ec7",
                "desc": "Banco no mesmo processo da API com apenas 0,5 vCPU.",
            },
            {
                "id": "in-process-1000m",
                "name": "SQLite 1000m",
                "short": "SQLite 1000m",
                "cpu": "1000m",
                "net": "Embarcado (0 saltos)",
                "color": "#4f83cc",
                "desc": "Banco no mesmo processo da API com 1,0 vCPU.",
            },
            {
                "id": "sidecar-1000m",
                "name": "Sidecar 1000m",
                "short": "Sidecar 1000m",
                "cpu": "1000m shared",
                "net": "127.0.0.1 (mesmo Pod)",
                "color": "#3ca37c",
                "desc": "API e DB em containers no mesmo Pod dividindo 1,0 vCPU dinamicamente.",
            },
            {
                "id": "k8s-pod",
                "name": "2-Pod K8s",
                "short": "2-Pod K8s",
                "cpu": "500m + 500m",
                "net": "Service intra-cluster",
                "color": "#c98b3c",
                "desc": "API e DB em Pods separados (cota rígida 500m/500m) via rede K8s.",
            },
            {
                "id": "k8s-gke-sim",
                "name": "2-Pod GKE-sim",
                "short": "2-Pod GKE-sim",
                "cpu": "500m + 500m",
                "net": "Service + TLS + 0,6ms RTT",
                "color": "#c86455",
                "desc": "2 Pods separados com TLS obrigatório e latência sintética de 0,6ms (cloud gerenciado).",
            },
        ],
        "networks": [
            {"id": "loopback", "name": "Loopback (mesmo Pod)", "rtt": "< 0,1 ms", "desc": "API ↔ DB via 127.0.0.1 ou embarcado no mesmo Pod (1000m ou 500m)."},
            {"id": "loopback-tls", "name": "Loopback + TLS", "rtt": "< 0,2 ms", "desc": "Sidecar 1000m com sslmode=require para isolar o custo puro de criptografia."},
            {"id": "k8s-pod", "name": "2-Pod K8s Service", "rtt": "~0,2 ms", "desc": "Containers em Pods isolados (500m + 500m) via rede de cluster K8s."},
            {"id": "k8s-gke-sim", "name": "2-Pod GKE-sim (TLS + 0,6ms)", "rtt": "~0,8 ms", "desc": "2 Pods (500m + 500m) com TLS + tc netem 0,6ms simulando Cloud SQL/RDS na mesma zona."},
        ],
        "databases": [
            {
                "id": "sqlite",
                "name": "SQLite",
                "color": "#4f83cc",
                "config": "WAL + mmap 1GB + cache 16MB + 4 leitores + checkpointer 5s (+ FULL / Batch SAVEPOINT)",
                "pros": [
                    "Com drivers C nativos (rusqlite / mattn CGO), lidera quase tudo: 15.774 RPS read, 1.399 FTS, 1.340 join, 65,2 analytics, 11,2 CSV e 904 RPS no mixed_workload em uso típico (p99 191ms).",
                    "Batch-FULL (SAVEPOINT) chega a 2.160 RPS em tx_orders com fsync estrito — 2,2× acima do Postgres durável.",
                    "Sem processo extra: 4,1–8,5 MB RAM anon em Rust/Go; mesmo com 500m supera PG 2-Pod no mixed.",
                ],
                "cons": [
                    "Escritor único trava io_in_tx em 29–38 RPS em qualquer driver ou modo.",
                    "FULL sem batch cai para ~220 RPS (1 fsync por commit).",
                    "Single-node; escolha do driver muda 2–12× o resultado (C nativo vs modernc Go puro vs canal sqlx).",
                ],
            },
            {
                "id": "postgres",
                "name": "PostgreSQL 17",
                "color": "#3ca37c",
                "config": "postgres:17-alpine, WAL 64MB, random_page_cost=1.5, jit=off, search_tsv STORED + GIN, pool 50",
                "pros": [
                    "Líder em concorrência multi-escritor (io_in_tx: 554 durável / 773 async), FTS (1.409 RPS) e top_products (18,7 RPS).",
                    "Com random_page_cost=1.5 e sem test_before_acquire no sqlx, analytics fica em ~40–43 RPS e mixed chegou a 688 RPS (2,2× acima do MySQL).",
                    "Consumo moderado de RAM (~200–255 MB).",
                ],
                "cons": [
                    "Em OLTP simples (crud_read), fica ~13% atrás do MySQL 8.4 (4.502 vs 5.204 RPS).",
                    "Em 2-Pod 500m+500m, a cota rígida corta analíticas e mixed quase pela metade (688 → 339–351 RPS).",
                ],
            },
            {
                "id": "mysql",
                "name": "MySQL 8.4",
                "color": "#c98b3c",
                "config": "mysql:8.4, sem binlog (paridade single-node), redo 64MB, perf_schema off",
                "pros": [
                    "Vence Postgres em OLTP simples: crud_read (5.204 vs 4.502 RPS), tx_orders async (1.417 vs 1.223) e 2-Pod GKE tx_orders (671 vs 480).",
                    "RAM ~330 MB com performance_schema desativado.",
                ],
                "cons": [
                    "Fica muito atrás do Postgres em SQL analítico: FTS (4,3× menor), top_products (4,3×), analytics (2,9×), CSV (2,5×) e mixed_workload (2,2× menor: 316 vs 688 RPS).",
                    "p99 no mixed_workload fica em 1,7–2,3s (vs ~590–700ms no Postgres e ~170–220ms no SQLite C).",
                ],
            },
            {
                "id": "mongodb",
                "name": "MongoDB 8",
                "color": "#8c78bd",
                "config": "mongo:8 Replica Set (rs0) com transações ACID reais",
                "pros": [
                    "Suporta transações multi-documento reais sem lock global de escrita (io_in_tx supera SQLite: 181 vs ~38 RPS).",
                    "Após projetar campos mínimos nos $lookup e corrigir transações, crud_write (392 RPS) e top_products (1,3 RPS) rodam com 0 erros.",
                ],
                "cons": [
                    "Último colocado em todos os cenários relacionais e mistos (123,3 RPS no mixed_workload).",
                    "csv_export em 50k docs com 3 $lookup ainda falha por timeout (8 erros) e io_in_tx teve 5 WriteConflict (409) sob contenção.",
                ],
            },
        ],
        "stacks": [
            {
                "id": "rust-poem-rusqlite",
                "name": "Rust · Poem + rusqlite (C)",
                "short": "Rust rusqlite",
                "family": "rust",
                "runtime": "Rust 2024, Poem 3, rusqlite 0.44 (C -O3)",
                "color": "#d95f36",
                "pros": [
                    "Lidera crud_read (15.586), join_report (1.366), csv_export (11,2, cerca de 6× o sqlx otimizado), tx_orders (1.860) e batch writes (3.161 / 3.099 RPS). No mixed (833) e no FTS (1.402) empata com os outros drivers C.",
                    "Apenas 4,1 MB RAM anon em leitura; elimina o gargalo de canal por linha do sqlx-sqlite.",
                ],
                "cons": [
                    "Apenas SQLite embarcado (single-node); trava em ~36 RPS no io_in_tx.",
                ],
            },
            {
                "id": "go-stdlib-cgo",
                "name": "Go · net/http + CGO SQLite (C)",
                "short": "Go CGO",
                "family": "go",
                "runtime": "Go 1.27, mattn/go-sqlite3 (C -O3) + stmt cache",
                "color": "#2f7fb8",
                "pros": [
                    "2,2–2,4× mais rápido que modernc (Go puro) em FTS (1.374), analytics (65,2) e top_products (15,9), e 1,8× no mixed_workload (856 em uso típico).",
                    "8,1 MB RAM anon; empata com Node better-sqlite3 em mixed, analytics e top_products.",
                ],
                "cons": [
                    "Exige CGO/gcc na compilação e libc em runtime (debian-slim em vez de scratch); apenas SQLite.",
                ],
            },
            {
                "id": "rust-poem",
                "name": "Rust · Poem + SQLx",
                "short": "Rust SQLx",
                "family": "rust",
                "runtime": "Rust 2024, Tokio, SQLx 0.8 (SQLite/PG/MySQL)",
                "color": "#c8714a",
                "pros": [
                    "Lidera PG e MySQL: 688 RPS no PG mixed, 4.502 PG read, 1.409 PG FTS, 5.204 MySQL read, 5,0 PG CSV, 773 io_in_tx async.",
                    "Menor RAM anônima: 3,0–3,5 MB.",
                ],
                "cons": [
                    "No SQLite, mesmo com -O3 e sem test_before_acquire (13.005 read / 756 mixed), o canal async por linha do sqlx-sqlite limita CSV a 1,8 RPS (~6× atrás do rusqlite).",
                ],
            },
            {
                "id": "go-stdlib",
                "name": "Go · net/http (modernc/pgx)",
                "short": "Go stdlib",
                "family": "go",
                "runtime": "Go 1.27, pgx, go-sql-driver, modernc/sqlite",
                "color": "#4b9ac2",
                "pros": [
                    "Empata com Rust em PG/MySQL (4.059 PG read, 1.286 PG FTS, 609 PG mixed, 4.477 MySQL read) e lidera em 2-Pod GKE read/write.",
                    "Binário estático puro (CGO=0); com cache de statements, SQLite read fica em 9.922 RPS.",
                ],
                "cons": [
                    "modernc.org/sqlite (Go puro) ainda é ~2× mais lento que C nativo em joins/analytics/mixed SQLite (470 vs 856 RPS CGO).",
                ],
            },
            {
                "id": "go-gin",
                "name": "Go · Gin",
                "short": "Go Gin",
                "family": "go",
                "runtime": "Go 1.27, Gin Release (modernc/pgx/mysql)",
                "color": "#5db3b8",
                "pros": [
                    "Empate com Go stdlib em SQLite, PG e MySQL (473 / 617 / 290 no mixed).",
                ],
                "cons": [
                    "Usa modernc no SQLite, ~2× mais lento que C nativo em consultas pesadas.",
                ],
            },
            {
                "id": "node-express",
                "name": "Node · Express 5",
                "short": "Node Express",
                "family": "node",
                "runtime": "Node 24, better-sqlite3 (C), pg, mysql2",
                "color": "#6ba866",
                "pros": [
                    "Empata com Rust e Go em C no mixed_workload SQLite (847 RPS, p99 174ms) e forte em 500m (504 RPS); encosta em Go/Rust no PG mixed (590 RPS).",
                ],
                "cons": [
                    "Event loop limita CRUD simples de alto RPS (~30–70% abaixo de Go/Rust) e bloqueia sob queries pesadas síncronas (top_products p99 6,9s).",
                ],
            },
            {
                "id": "node-nestjs",
                "name": "Node · NestJS",
                "short": "Node NestJS",
                "family": "node",
                "runtime": "Node 24, NestJS 10, TypeORM 0.3",
                "color": "#a8739e",
                "pros": [
                    "816 RPS no SQLite mixed e 4.387 RPS no SQLite read (com reader dedicado + better-sqlite3); lidera top_products PG (18,7 RPS).",
                ],
                "cons": [
                    "Framework + TypeORM ainda deixam PG mixed -31% atrás do Rust (474 vs 688) e consomem 2–3× mais RAM que Express.",
                ],
            },
            {
                "id": "java-spring",
                "name": "Java 25 · Spring",
                "short": "Java Spring",
                "family": "java",
                "runtime": "Temurin 25, Spring Boot 4 (JdbcTemplate, aquecido)",
                "color": "#bfa04a",
                "pros": [
                    "Após migrar hot paths de JPA para JdbcTemplate: 472 RPS no PG mixed (+29%), 1.063 crud_write (+117%), 809 tx_orders (+106%) e 977 FTS (+66%).",
                ],
                "cons": [
                    "Maior pegada de memória (~449–487 MB anon) e menor throughput em crud_read simples (1.446 PG / 1.287 MySQL).",
                ],
            },
            {
                "id": "node-express-mongo",
                "name": "Node · Mongo",
                "short": "Express Mongo",
                "family": "node",
                "runtime": "Node 24, mongodb driver",
                "color": "#8c78bd",
                "pros": [
                    "Transações ACID multi-documento validadas no Replica Set; crud_write (392 RPS) e top_products (1,3 RPS) sem erros após projeção enxuta nos $lookup.",
                ],
                "cons": [
                    "Gargalo severo em $lookup multi-coleção e agregações complexas (123,3 RPS no mixed; csv_export ainda dá timeout em 50k docs).",
                ],
            },
        ],
        "caveats": [
            {
                "id": "sqlite-driver-gap",
                "severity": "media",
                "title": "Driver SQLite muda o resultado em 2× a 12× na mesma linguagem",
                "affected": "Go (CGO vs modernc) e Rust (rusqlite vs sqlx)",
                "detail": "Compilar libsqlite3 em C nativo com flags de produção (-O3, MEMSTATUS=0, OMIT_PROGRESS_CALLBACK) e sem canal async por linha deu +82% no mixed_workload em Go (470 → 856 RPS) e cerca de 13× no CSV em Rust (0,8 → 11,2 RPS).",
                "fix": "Para SQLite em produção em Rust/Go, prefira rusqlite ou mattn/go-sqlite3 (CGO) se puder compilar com C.",
            },
            {
                "id": "two-pod-split",
                "severity": "alta",
                "title": "Queda em 2-Pod combina rede/TLS + cota rígida 500m/500m",
                "affected": "k8s-pod e k8s-gke-sim (PG e MySQL)",
                "detail": "No sidecar 1000m o banco usa até ~0,90 cores enquanto a API usa 0,10. Em 2 Pods (500m+500m), o DB bate no teto de 0,50 cores em analíticas/mixed enquanto a API fica ociosa — compare k8s-pod vs k8s-gke-sim para isolar o efeito puro de TLS + 0,6ms RTT.",
                "fix": "Em produção, dimensione CPU do DB de forma independente da API.",
            },
            {
                "id": "durability-parity",
                "severity": "media",
                "title": "Uso típico não tem a mesma durabilidade em todos os bancos",
                "affected": "crud_write, tx_orders, io_in_tx, mixed_workload",
                "detail": "Os gráficos abrem no uso típico: SQLite em WAL + NORMAL, Postgres e MySQL com fsync por commit. Em NORMAL, uma queda de energia pode perder os últimos commits, sem corromper o banco. Com fsync nos dois lados, o SQLite sem batch cai para ~220 RPS em escrita; o batch-FULL depende de agrupar commits no código da aplicação.",
                "fix": "Troque para Com fsync ou Sem fsync para comparar garantias iguais.",
            },
            {
                "id": "sqlite-io-wall",
                "severity": "media",
                "title": "I/O externo dentro da transação trava o SQLite",
                "affected": "Todos os drivers e modos SQLite (io_in_tx)",
                "detail": "Com 25ms de HTTP dentro da transação, o lock único de escrita limita SQLite a 29–38 RPS mesmo em rusqlite, CGO ou Batch TX.",
                "fix": "Nunca mantenha chamadas de rede abertas dentro de uma transação SQLite.",
            },
            {
                "id": "mongo-errors",
                "severity": "alta",
                "title": "MongoDB 8 ainda falha no csv_export sob 1000m",
                "affected": "node-express-mongo (csv_export, io_in_tx)",
                "detail": "Após projeção mínima nos $lookup e correção de transações, top_products (1,3 RPS) e crud_write (392 RPS) zeraram erros, mas csv_export (50k docs com 3 $lookup) ainda teve 8 timeouts e io_in_tx teve 5 WriteConflict (409) sem retry de HTTP externo.",
                "fix": "Modelagem orientada a documentos exige desnormalização para evitar $lookup pesado em exportações de 50k linhas.",
            },
            {
                "id": "shared-host",
                "severity": "media",
                "title": "Gerador de carga divide os 2 vCPU com a API",
                "affected": "crud_read nas stacks mais rápidas",
                "detail": f"O nó tem 2 vCPU e o loadgen roda nele. A VM chegou a {max_vm:.1f}% enquanto o pod do rusqlite usava só 0,64 dos 1,0 core em crud_read: o teto ali pode ser a máquina, não a API.",
                "fix": "Leia o crud_read das stacks mais rápidas como piso. bench/scripts/run-local.sh separa os núcleos do gerador.",
            },
            {
                "id": "single-run",
                "severity": "media",
                "title": "11 configurações têm 3 rodadas; as outras 44, só uma",
                "affected": "Todos os cenários, sobretudo tx_orders com SQLite",
                "detail": "Onde há 3 rodadas, o número é a mediana e o tooltip mostra a faixa. A variação típica foi de 3,6%, mas tx_orders com SQLite variou até 72% na mesma configuração (go-stdlib: 758, 1.035 e 1.502 RPS), provavelmente por pausas do disco. image_upload ficou até 25% abaixo da rodada antiga, então não compare uploads entre rodadas.",
                "fix": "Trate como empate diferenças abaixo de 10% em leitura e de 20% em misto e escrita. Não use tx_orders para ranquear drivers SQLite.",
            },
        ],
        "runs": runs,
    }

    os.makedirs(os.path.dirname(OUT_JS), exist_ok=True)
    with open(OUT_JS, "w", encoding="utf-8") as f:
        f.write("// Auto-generated by bench/scripts/build-web-data.py from results/raw/\n")
        f.write("window.MANYBENCH_DATA = ")
        json.dump(payload, f, ensure_ascii=False, separators=(",", ":"))
        f.write(";\n")
    print(f"Wrote {OUT_JS} ({len(runs)} runs, {len(labels)} configs, max_vm={max_vm:.1f}%, {os.path.getsize(OUT_JS):,} bytes)")


if __name__ == "__main__":
    main()

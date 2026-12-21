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
            "version": "v3",
            "generated_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "total_configs": len(labels),
            "total_runs": len(runs),
            "sql_runs": len(sql_runs),
            "sql_errors": sql_errors,
            "max_vm_cpu_pct": round(max_vm, 2),
            "host": {
                "arch": "ARM64 (aarch64)",
                "os": "NixOS + K3s v1.35.8 (cgroup v2, PodLevelResources)",
                "cpu": f"2 vCPU (pico da VM: {max_vm:.1f}%, sem saturação)",
                "ram": "11 GiB RAM",
                "disk": "Btrfs real (sem tmpfs)",
            },
            "limits": {
                "pod_shared": "1.0 vCPU (1000m) compartilhado no mesmo Pod (API + DB sidecar) — paridade direta com SQLite 1000m",
                "two_pod": "2 Pods separados: 500m API + 500m DB via Service K8s (k8s-pod) e com TLS + tc netem 0,6ms RTT (k8s-gke-sim)",
                "wal_parity": "WAL/redo ~64 MB + checkpoint assíncrono em background nos 3 bancos SQL; MySQL sem binlog (paridade single-node)",
                "durability": "Durável estrito (fsync/commit: SQLite FULL/Batch-FULL, PG on, MySQL flush=1) vs Async/WAL (SQLite NORMAL/Batch, PG off, MySQL flush=2)",
                "pool": "Pool 50 conexões (server max=150); SQLite WAL + mmap=1GB + cache 16MB + checkpointer 5s",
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
                "short": "Mixed 70/20/10",
                "group": "mixed",
                "endpoint": "70% reads · 20% writes · 10% updates",
                "concurrency": 32,
                "duration": "30s",
                "focus": "Simulação geral de produção em banco limpo (warmup 5s)",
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
                "config": "WAL + mmap 1GB + cache 16MB + checkpointer 5s (+ FULL / Batch SAVEPOINT)",
                "pros": [
                    "Líder em leitura (11.078 RPS Rust), join/analytics (969 / 63 RPS Node) e mixed_workload (287 RPS, p99 323ms).",
                    "Batch-FULL (SAVEPOINT) faz 1.840 RPS em tx_orders com fsync estrito, batendo Postgres durável.",
                    "Sem processo extra: 6–11 MB RAM anon em Rust/Go; até com 500m vence PG 2-Pod no mixed.",
                ],
                "cons": [
                    "Escritor único trava io_in_tx em 29–38 RPS em qualquer modo.",
                    "FULL sem batch cai para ~220 RPS (1 fsync por commit).",
                    "Single-node; depende muito do driver (better-sqlite3 C vs modernc Go vs canal sqlx).",
                ],
            },
            {
                "id": "postgres",
                "name": "PostgreSQL 17",
                "color": "#3ca37c",
                "config": "postgres:17-alpine, WAL 64MB, search_tsv STORED + GIN, pool 50",
                "pros": [
                    "Líder geral em FTS (1.430 RPS), top_products (18,5 RPS), CSV 50k (5,0 RPS) e io_in_tx (566 durável / 789 async).",
                    "2–4× acima do MySQL em consultas analíticas e 2,6× no mixed_workload (216 vs 83 RPS).",
                    "Consumo moderado de RAM (~210–260 MB).",
                ],
                "cons": [
                    "Em OLTP simples (crud_read e tx_orders), ficou atrás do MySQL 8.4 na v3.",
                    "Em 2-Pod 500m+500m, a cota rígida corta analíticas e mixed quase pela metade.",
                ],
            },
            {
                "id": "mysql",
                "name": "MySQL 8.4",
                "color": "#c98b3c",
                "config": "mysql:8.4, sem binlog (paridade single-node), redo 64MB, perf_schema off",
                "pros": [
                    "Vence Postgres em OLTP simples: crud_read (4.487 vs 3.809 RPS), tx_orders async (1.417 vs 1.158) e 2-Pod GKE tx_orders (+18–31%).",
                    "RAM caiu quase pela metade na v3 (~330 MB).",
                ],
                "cons": [
                    "Fica muito atrás do Postgres em SQL analítico: FTS (4,4× menor), top_products (4,4×), CSV (2,4×) e mixed_workload (2,6×).",
                    "p99 no mixed_workload sobe para 6,5–7,8s (vs ~1,9s no Postgres).",
                ],
            },
            {
                "id": "mongodb",
                "name": "MongoDB 8",
                "color": "#8c78bd",
                "config": "mongo:8 Replica Set (rs0) com transações ACID reais",
                "pros": [
                    "Suporta transações multi-documento reais sem lock global de escrita (io_in_tx supera SQLite).",
                ],
                "cons": [
                    "Último colocado em todos os cenários relacionais e mistos (20,7 RPS no mixed_workload).",
                    "Erros/timeouts sob $lookup pesado (top_products, csv_export) e 387 erros em crud_write.",
                ],
            },
        ],
        "stacks": [
            {
                "id": "rust-poem",
                "name": "Rust · Poem",
                "short": "Rust",
                "family": "rust",
                "runtime": "Rust 2024, Tokio, SQLx",
                "color": "#c8714a",
                "pros": [
                    "Líder em leitura pura (11.078 SQLite / 4.487 MySQL), FTS PG (1.430), CSV PG (5,0) e io_in_tx (789).",
                    "Menor RAM anônima: 3,2–6,3 MB.",
                ],
                "cons": [
                    "sqlx-sqlite usa canal async por linha: CSV SQLite fica em 0,9 RPS e mixed SQLite atrás do Node.",
                ],
            },
            {
                "id": "go-stdlib",
                "name": "Go · net/http",
                "short": "Go stdlib",
                "family": "go",
                "runtime": "Go 1.27, pgx, modernc/sqlite",
                "color": "#4b9ac2",
                "pros": [
                    "Empata com Rust em PG/MySQL (3.882 / 4.477 read) e lidera em 2-Pod GKE read/write.",
                    "8–11 MB RAM anon; Batch TX no SQLite chega a 2.621 RPS em tx_orders.",
                ],
                "cons": [
                    "modernc.org/sqlite (Go puro) é mais lento que C nativo em joins/analytics/mixed no SQLite (110 vs 287 RPS Node).",
                ],
            },
            {
                "id": "go-gin",
                "name": "Go · Gin",
                "short": "Go Gin",
                "family": "go",
                "runtime": "Go 1.27, Gin Release",
                "color": "#5db3b8",
                "pros": [
                    "Empate técnico com Go stdlib em PG, MySQL e SQLite (diferença <5% na maioria dos cenários; 220 RPS no PG mixed).",
                ],
                "cons": [
                    "Overhead mínimo (~3–6%) aparece apenas em leitura pura no limite da CPU.",
                ],
            },
            {
                "id": "node-express",
                "name": "Node · Express 5",
                "short": "Node Express",
                "family": "node",
                "runtime": "Node 24, better-sqlite3, pg, mysql2",
                "color": "#6ba866",
                "pros": [
                    "#1 geral no mixed_workload (287 RPS SQLite 1000m, p99 323ms) e líder em join/analytics/FTS no SQLite.",
                    "Em queries DB-bound no Postgres (mixed, top_products), empata com Go e Rust.",
                ],
                "cons": [
                    "Event loop limita CRUD simples de alto RPS (~30–40% abaixo de Go/Rust em PG/MySQL).",
                ],
            },
            {
                "id": "node-nestjs",
                "name": "Node · NestJS",
                "short": "Node NestJS",
                "family": "node",
                "runtime": "Node 24, NestJS 10, TypeORM",
                "color": "#a8739e",
                "pros": [
                    "2º geral no mixed_workload SQLite (273 RPS); em cargas DB-bound encosta no Express.",
                ],
                "cons": [
                    "Framework + ORM reduzem CRUD simples em 25–52% e usam 2–3× mais RAM que Express (~145–165 MB).",
                ],
            },
            {
                "id": "java-spring",
                "name": "Java 25 · Spring",
                "short": "Java Spring",
                "family": "java",
                "runtime": "Temurin 25, Spring Boot 4 (aquecido)",
                "color": "#bfa04a",
                "pros": [
                    "Com JDBC/streaming ajustado, dobrou MySQL read (1.050 RPS) e faz 3,4 RPS em CSV PG (empate com Go).",
                ],
                "cons": [
                    "Maior pegada de memória (~460–487 MB anon) e 3–4× menos RPS que Go/Rust em CRUD leve.",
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
                    "Transações ACID multi-documento validadas no Replica Set.",
                ],
                "cons": [
                    "Gargalo severo em $lookup multi-coleção e agregações complexas.",
                ],
            },
        ],
        "caveats": [
            {
                "id": "two-pod-split",
                "severity": "alta",
                "title": "Queda em 2-Pod combina rede/TLS + cota rígida 500m/500m",
                "affected": "k8s-pod e k8s-gke-sim (PG e MySQL)",
                "detail": "No sidecar 1000m o banco usa até ~0,95 cores enquanto a API usa 0,05. Em 2 Pods (500m+500m), o DB bate no teto de 0,50 cores em analíticas/mixed enquanto a API fica ociosa — por isso compare k8s-pod vs k8s-gke-sim para isolar o efeito puro de TLS + 0,6ms RTT.",
                "fix": "Em produção, dimensione CPU do DB de forma independente da API.",
            },
            {
                "id": "durability-parity",
                "severity": "media",
                "title": "Compare durável estrito com estrito, e async com async",
                "affected": "crud_write, tx_orders, io_in_tx",
                "detail": "SQLite padrão usa synchronous=NORMAL (sem fsync por commit), equivalente ao Postgres async (off) e MySQL async (flush=2). O equivalente durável estrito do SQLite é FULL / Batch-FULL.",
                "fix": "Use o bloco de Durabilidade ou o filtro de modo no Explorador.",
            },
            {
                "id": "sqlite-io-wall",
                "severity": "media",
                "title": "I/O externo dentro da transação trava o SQLite",
                "affected": "Todos os modos SQLite (io_in_tx)",
                "detail": "Com 25ms de HTTP dentro da transação, o lock único de escrita limita SQLite a 29–38 RPS mesmo com Batch TX ou 1000m.",
                "fix": "Nunca mantenha chamadas de rede abertas dentro de uma transação SQLite.",
            },
            {
                "id": "mongo-errors",
                "severity": "alta",
                "title": "MongoDB 8 teve erros em 3 cenários sob 1000m",
                "affected": "node-express-mongo (top_products, csv_export, crud_write)",
                "detail": "top_products (16 timeouts) e csv_export (358 resets) falharam sob $lookup em 50k pedidos; crud_write teve 387 erros em 1.520 reqs.",
                "fix": "Modelagem orientada a documentos exige desnormalização para evitar $lookup pesado.",
            },
            {
                "id": "single-run",
                "severity": "baixa",
                "title": "Rodada única por cenário (0 erros nos 407 runs SQL)",
                "affected": "45 configurações · VM pico 90,7%",
                "detail": "Todos os 407 runs SQL concluíram com 0 erros e banco limpo por stack, mas variações abaixo de ~5% ficam dentro do ruído de uma rodada única.",
                "fix": "Trate diferenças menores que 5% como empate técnico.",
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

#!/usr/bin/env python3
"""Build docs/data.js directly from all raw JSON files in results/raw/."""
import glob
import json
import os
from datetime import datetime, timezone

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
RAW_GLOB = os.path.join(ROOT, "results", "raw", "*", "*.json")
OUT_JS = os.path.join(ROOT, "docs", "data.js")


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

        is_warm = label.endswith("_warm")
        is_cold_jvm = stack == "java-spring" and not is_warm

        dur = float(ld.get("duration_sec", 0) or 0)
        win = float(tl.get("window_sec", 0) or 0)
        total_reqs = int(ld.get("total_reqs", 0) or 0)
        success_reqs = int(ld.get("success_reqs", 0) or 0)
        error_reqs = int(ld.get("error_reqs", 0) or 0)

        flags = []
        if total_reqs == 0:
            flags.append("timeout_zero_reqs")
        if is_cold_jvm:
            flags.append("jvm_cold")
        if db_mode == "async":
            flags.append("async_commit")
        if db_mode == "batch":
            flags.append("sqlite_batch_tx")
        if db_mode == "tls" or net == "loopback-tls":
            flags.append("tls_enabled")

        api_cpu_us = api.get("cpu_usec_per_req") if total_reqs > 0 else None
        db_cpu_us = (db.get("cpu_usec_per_req") if db else 0) if total_reqs > 0 else None
        total_cpu_us = tl.get("total_cpu_usec_per_req") if total_reqs > 0 else None

        runs.append(
            {
                "label": label,
                "stack": stack,
                "db": db_name,
                "db_mode": db_mode,
                "topology": topology,
                "net": net,
                "cpu_limit": cpu_limit,
                "shared_pod": shared_pod,
                "warm": is_warm,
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

    payload = {
        "meta": {
            "generated_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "total_configs": len(labels),
            "total_runs": len(runs),
            "max_vm_cpu_pct": round(max_vm, 2),
            "host": {
                "arch": "ARM64 (aarch64)",
                "os": "NixOS + K3s v1.35.8 (cgroup v2, PodLevelResources)",
                "cpu": "2 vCPU (máx. VM observado: " + f"{max_vm:.1f}%)",
                "ram": "11 GiB RAM (~9,1 GiB livres com apps pausados)",
                "disk": "Btrfs (disco real, sem tmpfs)",
            },
            "limits": {
                "pod_shared": "1.0 vCPU (1000m) compartilhado no mesmo Pod (API + DB sidecar) — paridade 1:1 com SQLite 1000m",
                "sqlite_scale": "0.5 vCPU (500m) vs 1.0 vCPU (1000m) + variante Batch TX (SAVEPOINT)",
                "db_modes": "Durável estrito (PG synchronous_commit=on, MySQL flush=1) vs Relaxado/Async (PG off, MySQL flush=2 + sync_binlog=0)",
                "db_pool": "25 conexões (PG/MySQL/Mongo RS); SQLite WAL + mmap=1GB + pool leitor/escritor",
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
                "id": "crud_read",
                "name": "Leitura simples",
                "short": "CRUD Read",
                "endpoint": "GET /api/products/:id",
                "concurrency": 32,
                "duration": "12s",
                "focus": "PK lookup e JSON (read-only)",
            },
            {
                "id": "fts_search",
                "name": "Busca textual",
                "short": "FTS Search",
                "endpoint": "GET /api/products/search?q=",
                "concurrency": 24,
                "duration": "12s",
                "focus": "FTS5 / GIN / FULLTEXT / $text (banco limpo)",
            },
            {
                "id": "join_report",
                "name": "Relatório 4 tabelas",
                "short": "Join 4x",
                "endpoint": "GET /api/reports/orders",
                "concurrency": 16,
                "duration": "12s",
                "focus": "JOIN 4 tabelas, filtro e sort (banco limpo)",
            },
            {
                "id": "csv_export",
                "name": "Exportação CSV 50k",
                "short": "CSV 50k",
                "endpoint": "GET /api/exports/orders.csv",
                "concurrency": 4,
                "duration": "20s",
                "focus": "Streaming único ~6,2 MB (Cache-Control: no-store)",
            },
            {
                "id": "crud_write",
                "name": "Escrita simples",
                "short": "CRUD Write",
                "endpoint": "POST + PUT /api/products",
                "concurrency": 16,
                "duration": "12s",
                "focus": "Insert/update (round-trips iguais) + índice FTS",
            },
            {
                "id": "tx_orders",
                "name": "Transação de pedido",
                "short": "TX Orders",
                "endpoint": "POST /api/orders",
                "concurrency": 24,
                "duration": "12s",
                "focus": "Lock de estoque + insert ACID multi-operação",
            },
            {
                "id": "io_in_tx",
                "name": "HTTP na transação",
                "short": "I/O in TX",
                "endpoint": "POST /api/orders/with-io",
                "concurrency": 24,
                "duration": "12s",
                "focus": "HTTP 25 ms com transação ACID aberta",
            },
            {
                "id": "image_upload",
                "name": "Upload binário",
                "short": "Upload 256KB",
                "endpoint": "POST /api/uploads",
                "concurrency": 8,
                "duration": "12s",
                "focus": "PNG 256 KB, SHA-256 e disco (por último)",
            },
        ],
        "databases": [
            {
                "id": "sqlite",
                "name": "SQLite (WAL + mmap 1GB)",
                "color": "#5b9cf6",
                "config": "Embarcado, WAL, synchronous=NORMAL, cache 32 MB, mmap=1 GB (+ variante Batch TX SAVEPOINT)",
                "pros": [
                    "Líder absoluto em leitura (10.997 RPS Rust), FTS (910 RPS NestJS / 904 Express) e join 4x (893 RPS Express).",
                    "Com Batch TX (SAVEPOINT por request), salta para 2.021 RPS em crud_write (+84%) e 1.728 RPS em tx_orders (2,15×).",
                    "Menor pegada de memória: 4,6 a 10 MB anon RSS em Rust/Go sem processo extra.",
                ],
                "cons": [
                    "Escritor único global: I/O de 25 ms dentro da transação trava todas as linguagens em ~35–37 RPS.",
                    "Sem Batch TX, escrita concorrente satura em ~800–1.170 RPS e perde para Postgres 1000m compartilhado.",
                    "Single-node; performance de queries pesadas depende fortemente do driver (C nativo vs Go puro vs canal async).",
                ],
                "best_for": "Apps single-node focados em leitura, joins rápidos e escritas curtas sem I/O dentro da transação.",
            },
            {
                "id": "postgres",
                "name": "PostgreSQL 17",
                "color": "#34c78e",
                "config": "postgres:17-alpine, Pod compartilhado 1000m (durável synchronous_commit=on, async=off e TLS)",
                "pros": [
                    "Com 1000m compartilhado, venceu MySQL 8.4 em quase todos os cenários e dobrou join/FTS vs 500m isolado.",
                    "Em modo async (synchronous_commit=off, análogo ao SQLite NORMAL), bateu 2.482 RPS em crud_write e 800 RPS em io_in_tx (22,5× SQLite).",
                    "Líder em CSV 50k (4,7 RPS em Rust) e RAM bem abaixo do MySQL (~150–310 MB vs ~580–710 MB).",
                ],
                "cons": [
                    "Em leitura simples e join, ainda fica atrás do SQLite embarcado por pagar round-trips TCP/protocolo.",
                    "TLS interno (sslmode=require) custou -18,4% em leitura e -15,5% em tx_orders em ARM64.",
                ],
                "best_for": "Padrão mais equilibrado para SaaS, múltiplas réplicas e escrita concorrente com I/O.",
            },
            {
                "id": "mysql",
                "name": "MySQL 8.4",
                "color": "#e5a03b",
                "config": "mysql:8.4, Pod compartilhado 1000m (durável flush=1+sync_binlog=1 e async flush=2+sync_binlog=0)",
                "pros": [
                    "Em modo async (flush=2 + sync_binlog=0), escrita simples saltou 5,74× (243 → 1.392 RPS) e io_in_tx chegou a 709 RPS.",
                    "Em 1000m compartilhado, empatou perto do Postgres em FTS (319 vs 340 RPS) e foi muito bem no Express crud_read (2.770 RPS).",
                ],
                "cons": [
                    "No padrão durável (duplo fsync: InnoDB redo + binlog), crud_write cai para 213–277 RPS.",
                    "Maior consumo de memória entre todos os bancos (~580–710 MB) e join 4x ~1,6× abaixo do Postgres.",
                ],
                "best_for": "Ambientes MySQL existentes; se puder ajustar durabilidade/binlog, o gargalo de escrita some.",
            },
            {
                "id": "mongodb",
                "name": "MongoDB 8 (RS ACID)",
                "color": "#a78bfa",
                "config": "mongo:8 --replSet rs0 (1 nó), Pod compartilhado 1000m, session.withTransaction()",
                "pros": [
                    "Agora testado com transações ACID multi-documento reais (Replica Set de 1 nó) e lock real em io_in_tx (183 RPS, 5,3× SQLite).",
                    "Zero erros em 7 dos 8 cenários.",
                ],
                "cons": [
                    "Com ACID + oplog reais, ficou atrás do Postgres em tudo: 2,5× menor em tx_orders (252 vs 621 RPS) e 3,1× menor em crud_write (372 vs 1.149).",
                    "Join 4 coleções ($lookup) ficou em 35,2 RPS (6,7× abaixo do PG) e CSV 50k deu timeout em 20s (4 erros).",
                ],
                "best_for": "Documentos desnormalizados sem joins multi-coleção nem transações pesadas.",
            },
        ],
        "stacks": [
            {
                "id": "rust-poem",
                "name": "Rust + Poem",
                "short": "Rust Poem",
                "runtime": "Rust 2024, Tokio, SQLx 0.8",
                "color": "#f07c3e",
                "pros": [
                    "Líder em crud_read (10.997 RPS SQLite / 4.402 PG), csv_export PG (4,7 RPS), tx_orders (1.728 sqlite-batch / 1.326 pg-async) e io_in_tx (800 RPS).",
                    "Menor RAM anônima da API: apenas 3,0 MB no Postgres e 4,6 MB no SQLite.",
                ],
                "cons": [
                    "sqlx-sqlite usa canal async por linha: csv_export no SQLite ficou em 0,8 RPS (vs 2,8 no Express).",
                    "Perde para better-sqlite3 em FTS e join no SQLite.",
                ],
            },
            {
                "id": "go-stdlib",
                "name": "Go + net/http",
                "short": "Go stdlib",
                "runtime": "Go 1.27, modernc/sqlite, pgx",
                "color": "#45b3e8",
                "pros": [
                    "Excelente custo-benefício em tudo: 8–10 MB RAM anon, 7.514 RPS SQLite read, 4.287 PG read, #1 em image_upload (316 RPS) e crud_write PG durável (1.489 RPS).",
                    "Batch TX elevou escrita SQLite para 1.695 RPS (+45%) e tx_orders para 1.321 RPS (+60%).",
                ],
                "cons": [
                    "modernc.org/sqlite (Go puro) ainda é ~2,3× mais lento que better-sqlite3 em FTS no SQLite (392 vs 904 RPS).",
                ],
            },
            {
                "id": "go-gin",
                "name": "Go + Gin",
                "short": "Go Gin",
                "runtime": "Go 1.27, Gin ReleaseMode",
                "color": "#26c0d3",
                "pros": [
                    "Empate técnico absoluto com net/http em banco limpo: fts_search 392,1 vs 392,3 RPS (0,05%), join 597 vs 618, CSV 2,6 vs 2,5.",
                    "Mesma pegada de RAM (~9,4 MB anon).",
                ],
                "cons": [
                    "Testado apenas em SQLite 1000m (controle de roteador); ~7% abaixo do stdlib em crud_read puro.",
                ],
            },
            {
                "id": "node-express",
                "name": "Node + Express 5",
                "short": "Node Express",
                "runtime": "Node 24, better-sqlite3, pg-query-stream, mysql2",
                "color": "#84cc46",
                "pros": [
                    "better-sqlite3 (C nativo + mmap 1GB) lidera join_report (893 RPS), fts_search (904 RPS) e csv_export SQLite (2,8 RPS).",
                    "Com streaming único e round-trips corrigidos, dobrou crud_write no PG (1.149 RPS) e bateu 2.770 RPS em MySQL crud_read.",
                ],
                "cons": [
                    "Event loop single-threaded limita leitura simples (3.617 RPS SQLite 1000m vs 10.997 Rust).",
                    "Gasta ~2× mais CPU/req que Rust/Go em transações concorrentes no Postgres.",
                ],
            },
            {
                "id": "node-nestjs",
                "name": "Node + NestJS",
                "short": "Node NestJS",
                "runtime": "Node 24, NestJS 10, TypeORM",
                "color": "#e066a6",
                "pros": [
                    "Liderou fts_search no SQLite (910 RPS via query raw em better-sqlite3) e empatou com Express em queries DB-bound no PG/MySQL.",
                ],
                "cons": [
                    "Custo de framework/ORM (ValidationPipe + TypeORM) reduz CRUD simples em 35–57% e consome ~144–162 MB anon (2–3× Express).",
                ],
            },
            {
                "id": "java-spring",
                "name": "Java 25 + Spring",
                "short": "Java Spring",
                "runtime": "Temurin 25, Spring Boot 4, JPA/JdbcTemplate",
                "color": "#e5b83b",
                "pros": [
                    "Depois de aquecida, bateu Go e Node em join_report no Postgres (254,5 RPS via JdbcTemplate) e csv_export (3,1 RPS).",
                ],
                "cons": [
                    "Cold start C2 JIT custa 2,4× em leitura (430 frio → 1.021 warm); em escritas JPA/Hibernate fica em 472 RPS.",
                    "Maior pegada de memória: ~470–730 MB anon RSS da JVM.",
                ],
            },
            {
                "id": "node-express-mongo",
                "name": "Express + Mongo",
                "short": "Express Mongo",
                "runtime": "Node 24, mongodb driver (Replica Set ACID)",
                "color": "#a78bfa",
                "pros": [
                    "Transações ACID multi-documento reais funcionando com 0 erros em 7 de 8 cenários.",
                ],
                "cons": [
                    "Ficou em último nos cenários relacionais (35 RPS join, timeout no CSV 50k) e atrás do Postgres em escrita e TX com ACID real.",
                ],
            },
        ],
        "networks": [
            {"id": "loopback", "name": "Cluster Loopback", "rtt": "< 1 ms", "desc": "Loadgen no mesmo nó K3s (cgsnap + loadgen na mesma sessão SSH, sem diluição)."},
            {"id": "loopback-tls", "name": "Loopback + PG TLS", "rtt": "< 1 ms", "desc": "Go + Postgres 1000m compartilhado com sslmode=require (AES-GCM)."},
            {"id": "wan-cf", "name": "WAN + Cloudflare (GitHub CI)", "rtt": "~200 ms", "desc": "Loadgen rodando no GitHub Actions (ubuntu-24.04) via Cloudflare (cf-cache-status: BYPASS no CSV)."},
        ],
        "caveats": [
            {
                "id": "mongo-csv-timeout",
                "severity": "alta",
                "title": "MongoDB 8 deu timeout no CSV 50k (>20s)",
                "affected": "node-express-mongo (csv_export)",
                "detail": "4 requisições concorrentes de $lookup em 4 coleções sobre 50.000 pedidos saturaram o Pod de 1000m (db=0,836 cores) sem concluir nenhuma resposta em 20s. Agora contabilizado honestamente como 4 erros e CPU/req=N/A.",
                "fix": "Para exports em MongoDB, desnormalizar campos no documento de pedido em vez de usar $lookup em tempo de leitura.",
            },
            {
                "id": "shared-pod-localhost",
                "severity": "media",
                "title": "Pod compartilhado comunica API ↔ DB via localhost",
                "affected": "Todos os runs de Postgres, MySQL e MongoDB em 1000m",
                "detail": "Colocar API + DB no mesmo Pod (PodLevelResources 1000m) garante paridade exata de 1.0 vCPU com SQLite 1000m, mas remove o salto de rede entre nós/Service (TCP loopback em vez de kube-proxy/VXLAN).",
                "fix": "Em produção multi-nó com DB gerenciado, some ~0,3 a 2 ms de RTT por round-trip SQL.",
            },
            {
                "id": "durability-modes",
                "severity": "media",
                "title": "Compare durável com durável e async com SQLite NORMAL",
                "affected": "crud_write, tx_orders, io_in_tx",
                "detail": "SQLite WAL com synchronous=NORMAL não faz fsync por commit; o equivalente direto no Postgres é postgres-async (synchronous_commit=off) e no MySQL é mysql-async (flush=2 + sync_binlog=0). Ambas as variantes estão medidas lado a lado.",
                "fix": "Use os filtros do Explorador para comparar durável vs async conforme o requisito de RPO do seu sistema.",
            },
            {
                "id": "sqlite-batch-tradeoff",
                "severity": "baixa",
                "title": "SQLite Batch TX (SAVEPOINT) troca latência em baixa carga por vazão",
                "affected": "rust-poem / go-stdlib (sqlite-batch)",
                "detail": "Agrupa escritas concorrentes numa janela de até 1 ms (máx. 32 ops) em 1 BEGIN IMMEDIATE com SAVEPOINT individual para preservar erros HTTP por request. Dobra tx_orders, mas não resolve io_in_tx (~36 RPS) e soma até 1 ms em carga unitária.",
                "fix": "Indicado apenas para cargas com escritas concorrentes curtas em single-node.",
            },
            {
                "id": "single-run-variance",
                "severity": "baixa",
                "title": "Rodada única de 12s (20s no CSV) por cenário",
                "affected": "Todas as 29 configurações",
                "detail": "Todas as rodadas passaram em banco zerado, ordem read-only-first, sem saturação da VM (máx. 89,8%) e sem diluição de janela, mas pequenas oscilações (<5%, ex. Btrfs flush em image_upload) podem ocorrer em rodada única.",
                "fix": "Diferenças abaixo de 5% devem ser tratadas como empate técnico.",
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

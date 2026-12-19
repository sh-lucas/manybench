#!/usr/bin/env python3
"""Build docs/data.js directly from all 213 raw JSON files in results/raw/."""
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

        label = m.get("label", os.path.basename(os.path.dirname(path)))
        stack = m.get("stack", "")
        db_name = m.get("db", "")
        net = m.get("net", "")
        cpu_limit = m.get("cpu_limit", "")
        scenario = ld.get("scenario", os.path.splitext(os.path.basename(path))[0])

        is_warm = label.endswith("_warm")
        is_cold_jvm = stack == "java-spring" and not is_warm

        dur = float(ld.get("duration_sec", 0) or 0)
        win = float(tl.get("window_sec", 0) or 0)
        total_reqs = int(ld.get("total_reqs", 0) or 0)
        success_reqs = int(ld.get("success_reqs", 0) or 0)

        flags = []
        if total_reqs == 0:
            flags.append("timeout_zero_reqs")
        if net == "wan-cf" and scenario == "csv_export":
            flags.append("cdn_cached")
        if is_cold_jvm:
            flags.append("jvm_cold")
        if db_name == "mongodb" and scenario in ("tx_orders", "io_in_tx"):
            flags.append("no_acid_tx")
        if dur > 0 and (win / dur) > 1.25:
            flags.append("window_diluted")
        if (api.get("mem_peak_mb", 0) or 0) > 500 and (
            scenario in ("image_upload", "io_in_tx") or is_warm
        ):
            flags.append("page_cache_mem_peak")
        if label == "go-stdlib_postgres_loopback_500m" and scenario == "fts_search":
            flags.append("fts_state_drift")
        if label == "go-gin_sqlite_loopback_500m" and scenario == "fts_search":
            flags.append("fts_anomaly")

        api_cpu_us = api.get("cpu_usec_per_req", 0) if total_reqs > 0 else None
        db_cpu_us = (
            (db.get("cpu_usec_per_req", 0) if db else 0) if total_reqs > 0 else None
        )
        total_cpu_us = tl.get("total_cpu_usec_per_req", 0) if total_reqs > 0 else None

        runs.append(
            {
                "label": label,
                "stack": stack,
                "db": db_name,
                "net": net,
                "cpu_limit": cpu_limit,
                "warm": is_warm,
                "scenario": scenario,
                "concurrency": int(ld.get("concurrency", 0) or 0),
                "duration_sec": round(dur, 3),
                "window_sec": round(win, 3),
                "total_reqs": total_reqs,
                "success_reqs": success_reqs,
                "error_reqs": int(ld.get("error_reqs", 0) or 0),
                "rps": float(ld.get("rps", 0) or 0),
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
                "api_mem_peak_mb": float(api.get("mem_peak_mb", 0) or 0),
                "api_user_us": int(api.get("user_usec", 0) or 0),
                "api_sys_us": int(api.get("system_usec", 0) or 0),
                "db_cores": float(db.get("avg_cores", 0) or 0) if db else 0.0,
                "db_throttled_pct": float(db.get("throttled_pct", 0) or 0)
                if db
                else 0.0,
                "db_cpu_us_per_req": db_cpu_us,
                "db_mem_cur_mb": float(db.get("mem_current_mb", 0) or 0) if db else 0.0,
                "db_mem_peak_mb": float(db.get("mem_peak_mb", 0) or 0) if db else 0.0,
                "db_user_us": int(db.get("user_usec", 0) or 0) if db else 0,
                "db_sys_us": int(db.get("system_usec", 0) or 0) if db else 0,
                "total_cpu_us_per_req": total_cpu_us,
                "raw_total_cpu_us_per_req": float(
                    tl.get("total_cpu_usec_per_req", 0) or 0
                ),
                "vm_cpu_pct": float(tl.get("vm_cpu_pct", 0) or 0),
                "status_counts": ld.get("status_counts", {}),
                "flags": flags,
            }
        )
    return runs


def main():
    runs = extract_runs()
    labels = sorted(set(r["label"] for r in runs))

    payload = {
        "meta": {
            "generated_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "total_configs": len(labels),
            "total_runs": len(runs),
            "host": {
                "arch": "ARM64 (aarch64)",
                "os": "NixOS + K3s v1.35.8 (cgroup v2)",
                "cpu": "2 vCPU",
                "ram": "11 GiB RAM (~9 GiB livres)",
                "disk": "Btrfs (disco real, sem tmpfs)",
            },
            "limits": {
                "api_default": "0.5 vCPU (500m), 512 MiB RAM (Java: 768 MiB)",
                "api_sqlite_scale": "1.0 vCPU (1000m) no teste de escala do SQLite",
                "db_external": "0.5 vCPU (500m), 1 GiB RAM",
                "db_pool": "25 conexões (externos); SQLite WAL com pool leitor/escritor",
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
                "focus": "PK lookup e JSON",
            },
            {
                "id": "crud_write",
                "name": "Escrita simples",
                "short": "CRUD Write",
                "endpoint": "POST + PUT /api/products",
                "concurrency": 16,
                "duration": "12s",
                "focus": "Insert/update e índice FTS",
            },
            {
                "id": "fts_search",
                "name": "Busca textual",
                "short": "FTS Search",
                "endpoint": "GET /api/products/search?q=",
                "concurrency": 24,
                "duration": "12s",
                "focus": "FTS5 / GIN / FULLTEXT / $text",
            },
            {
                "id": "tx_orders",
                "name": "Transação de pedido",
                "short": "TX Orders",
                "endpoint": "POST /api/orders",
                "concurrency": 24,
                "duration": "12s",
                "focus": "Lock de estoque + insert ACID",
            },
            {
                "id": "join_report",
                "name": "Relatório 4 tabelas",
                "short": "Join 4x",
                "endpoint": "GET /api/reports/orders",
                "concurrency": 16,
                "duration": "12s",
                "focus": "JOIN 4 tabelas, filtro e sort",
            },
            {
                "id": "csv_export",
                "name": "Exportação CSV 50k",
                "short": "CSV 50k",
                "endpoint": "GET /api/exports/orders.csv",
                "concurrency": 4,
                "duration": "20s",
                "focus": "Streaming ~6,2 MB (50k linhas)",
            },
            {
                "id": "image_upload",
                "name": "Upload binário",
                "short": "Upload 256KB",
                "endpoint": "POST /api/uploads",
                "concurrency": 8,
                "duration": "12s",
                "focus": "PNG 256 KB, SHA-256 e disco",
            },
            {
                "id": "io_in_tx",
                "name": "HTTP na transação",
                "short": "I/O in TX",
                "endpoint": "POST /api/orders/with-io",
                "concurrency": 24,
                "duration": "12s",
                "focus": "HTTP 25 ms antes do commit",
            },
        ],
        "databases": [
            {
                "id": "sqlite",
                "name": "SQLite (WAL)",
                "color": "#5b9cf6",
                "config": "Embarcado, WAL, synchronous=NORMAL, cache 32 MB",
                "pros": [
                    "Maior vazão em leituras e joins (sem rede nem serialização TCP).",
                    "Zero processo extra; app completa fica em 25 a 56 MB de RAM.",
                    "Em 1.0 vCPU, entrega 3,5× mais RPS em leitura e 7× em join que Postgres 0.5 vCPU.",
                ],
                "cons": [
                    "Escritor único global: I/O de 25 ms na transação trava em 36,8 RPS mesmo em 1.0 vCPU.",
                    "Escrita concorrente satura perto de 840 a 1.060 RPS.",
                    "Single-node; performance pesada depende muito do driver.",
                ],
                "best_for": "Apps single-node focados em leitura e escritas curtas, sem I/O dentro da transação.",
            },
            {
                "id": "postgres",
                "name": "PostgreSQL 17",
                "color": "#34c78e",
                "config": "postgres:17-alpine, 500m CPU, 1 GiB RAM, synchronous_commit=on",
                "pros": [
                    "Venceu MySQL 8.4 em todos os 8 cenários (até 5,2× em escrita com FTS).",
                    "Escala 14,7× mais que SQLite em io_in_tx (541 vs 36,8 RPS) via lock por linha.",
                    "Usa metade da RAM do MySQL (202 a 451 MB) e vai bem em CSV paralelo.",
                ],
                "cons": [
                    "Paga múltiplos round-trips TCP em transações curtas.",
                    "Em 0.5 vCPU, satura em 105 a 139 RPS no join de 4 tabelas.",
                    "TLS interno custa 13% a 20% em rotas com muitas queries pequenas.",
                ],
                "best_for": "Padrão seguro para SaaS, múltiplas réplicas e escrita concorrente.",
            },
            {
                "id": "mysql",
                "name": "MySQL 8.4",
                "color": "#e5a03b",
                "config": "mysql:8.4, 500m CPU, 1 GiB RAM, flush_log_at_trx_commit=1",
                "pros": [
                    "Estável em concorrência transacional com I/O (329 RPS em io_in_tx).",
                    "Sem erros em nenhuma combinação testada.",
                ],
                "cons": [
                    "Ficou atrás do Postgres 17 nos 8 cenários.",
                    "Escrita com durabilidade estrita e FULLTEXT caiu para 207 a 223 RPS.",
                    "Maior consumo de RAM: 581 a 849 MB de pico.",
                ],
                "best_for": "Projetos presos a legado MySQL; em 0.5 vCPU, Postgres rendeu mais por menos RAM.",
            },
            {
                "id": "mongodb",
                "name": "MongoDB 8",
                "color": "#a78bfa",
                "config": "mongo:8 standalone, 500m CPU, 1 GiB RAM (Express)",
                "pros": [
                    "Rápido em escrita simples (590 RPS) e update atômico de 1 documento (457 RPS).",
                    "Empatou com Postgres em io_in_tx no Express (295 RPS), mas sem ACID.",
                ],
                "cons": [
                    "Join com $lookup em 4 coleções caiu para 16,1 RPS (p50 de 944 ms).",
                    "Busca textual ficou em 38,8 RPS; CSV de 50k linhas deu timeout (>20s).",
                    "Rodou standalone (sem Replica Set), sem transação ACID multi-documento.",
                ],
                "best_for": "Modelos desnormalizados sem joins pesados.",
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
                    "Menor CPU/req (64 µs em leitura) e menor RAM (4,2 MB no Postgres, 25 MB no SQLite).",
                    "Líder em CRUD Read no SQLite (11.053 RPS em 1000m) e CSV no Postgres (3,4 RPS).",
                    "No Tailscale, entrega o mesmo RPS com 40% menos CPU que Express.",
                ],
                "cons": [
                    "sqlx-sqlite usa canal async por linha: CSV no SQLite caiu para 0,4 RPS.",
                    "Perde para better-sqlite3 em join e FTS no SQLite.",
                ],
            },
            {
                "id": "go-stdlib",
                "name": "Go + net/http",
                "short": "Go stdlib",
                "runtime": "Go 1.27, modernc/sqlite, pgx",
                "color": "#45b3e8",
                "pros": [
                    "Muito equilibrado: 8 a 14 MB de RAM, arranque imediato, líder em Read no Postgres (3.703 RPS) e MySQL (2.687 RPS).",
                    "Melhor eficiência em upload binário com SHA-256 (885 µs/req).",
                ],
                "cons": [
                    "modernc.org/sqlite (Go puro) é cerca de 2× mais lento que C nativo em joins e FTS no SQLite.",
                ],
            },
            {
                "id": "go-gin",
                "name": "Go + Gin",
                "short": "Go Gin",
                "runtime": "Go 1.27, Gin ReleaseMode",
                "color": "#26c0d3",
                "pros": [
                    "Empata com net/http (1% a 6% de variação em CRUD, TX, Join e CSV).",
                    "Mesma pegada de memória (~48 MB no SQLite).",
                ],
                "cons": [
                    "Testado só em SQLite 500m (para isolar o roteador).",
                    "Caiu 34,7% em fts_search vs stdlib mesmo com SQL idêntico (retestar).",
                ],
            },
            {
                "id": "node-express",
                "name": "Node + Express 5",
                "short": "Node Express",
                "runtime": "Node 24, better-sqlite3, pg",
                "color": "#84cc46",
                "pros": [
                    "better-sqlite3 (C nativo) venceu Rust e Go em join (894 RPS em 1000m) e FTS (834 RPS) no SQLite.",
                    "2× mais rápido e metade da RAM do NestJS em CRUD simples (~52 MB).",
                ],
                "cons": [
                    "Event loop single-threaded limita leitura simples em 1000m (3.607 RPS).",
                    "No Postgres concorrente, gasta ~2× mais CPU/req que Go e Rust. Não rodou em MySQL.",
                ],
            },
            {
                "id": "node-nestjs",
                "name": "Node + NestJS",
                "short": "Node NestJS",
                "runtime": "Node 24, NestJS 10, TypeORM",
                "color": "#e066a6",
                "pros": [
                    "Quando o gargalo vai para o banco (join, tx_orders, io_in_tx), empata com Express.",
                    "Mantém ótimo ritmo em joins no SQLite (400 RPS em 500m).",
                ],
                "cons": [
                    "Custa 43% a 52% menos RPS e 2× mais RAM (110 a 143 MB) em CRUD simples.",
                    "CSV no Postgres ficou em 0,7 RPS.",
                ],
            },
            {
                "id": "java-spring",
                "name": "Java 25 + Spring",
                "short": "Java Spring",
                "runtime": "Temurin 25, Spring Boot 4, JPA/JDBC",
                "color": "#e5b83b",
                "pros": [
                    "Depois de aquecida, liderou join_report no Postgres (139,4 RPS) e bateu Express em tx_orders (599 vs 410 RPS).",
                    "Empatou com Go no CSV do Postgres (2,5 RPS).",
                ],
                "cons": [
                    "Sob 0.5 vCPU, C2 JIT leva 20 a 40s para aquecer (queda de 3× a 5,4× frio).",
                    "Consome 304 a 405 MB de RAM (25× a 55× acima de Go/Rust). Não rodou em SQLite.",
                ],
            },
            {
                "id": "node-express-mongo",
                "name": "Express + Mongo",
                "short": "Express Mongo",
                "runtime": "Node 24, driver mongodb",
                "color": "#a78bfa",
                "pros": [
                    "Bom em escrita simples (590 RPS) e update atômico de um documento.",
                ],
                "cons": [
                    "Sofre em $lookup multi-coleção e não teve transação ACID real em standalone.",
                ],
            },
        ],
        "networks": [
            {"id": "loopback", "name": "Cluster Loopback", "rtt": "< 1 ms", "desc": "Loadgen no mesmo nó K3s contra o ClusterIP."},
            {"id": "loopback-tls", "name": "Loopback + PG TLS", "rtt": "< 1 ms", "desc": "Go + Postgres com sslmode=require (AES-GCM)."},
            {"id": "tailscale", "name": "Tailscale HTTPS", "rtt": "~23 ms", "desc": "HTTPS direto na origem sobre túnel Tailscale."},
            {"id": "wan-cf", "name": "WAN + Cloudflare", "rtt": "~166 ms", "desc": "Cliente remoto via internet passando pela Cloudflare."},
        ],
        "caveats": [
            {
                "id": "mongo-no-acid",
                "severity": "alta",
                "title": "MongoDB 8 rodou standalone (sem ACID multi-documento)",
                "affected": "node-express-mongo (tx_orders, io_in_tx)",
                "detail": "Sem Replica Set (--replSet), usou findOneAndUpdate + insertOne com rollback manual. Não segura lock de transação durante o HTTP de 25 ms.",
                "fix": "Subir Replica Set de 1 nó e usar session.withTransaction().",
            },
            {
                "id": "sqlite-sync-normal",
                "severity": "alta",
                "title": "Durabilidade diferente entre SQLite e Postgres/MySQL",
                "affected": "crud_write, tx_orders, io_in_tx",
                "detail": "SQLite usou synchronous=NORMAL (sem fsync por commit no WAL). Postgres (synchronous_commit=on) e MySQL (flush_log_at_trx_commit=1 + sync_binlog=1) fizeram fsync a cada transação.",
                "fix": "Rodar comparativo extra com SQLite synchronous=FULL ou Postgres synchronous_commit=off.",
            },
            {
                "id": "db-state-drift",
                "severity": "alta",
                "title": "Estado do banco mudou no meio da suíte",
                "affected": "fts_search (go-stdlib + Postgres: 304,6 RPS)",
                "detail": "crud_write sobrescreveu produtos 1..10.000 antes do fts_search, e o pod do Postgres foi reaproveitado entre stacks. Com menos matches, o FTS do Go ficou artificialmente rápido (em pod limpo no Tailscale fez 117 RPS).",
                "fix": "Re-seedar o banco antes de cada stack e rodar cenários read-only antes dos de escrita.",
            },
            {
                "id": "mongo-timeout-zero",
                "severity": "media",
                "title": "Timeout do MongoDB em csv_export registrado como 0 erros",
                "affected": "node-express-mongo (csv_export)",
                "detail": "Nenhuma requisição terminou em 20s (total_reqs=0). O loadgen ignorou erros após fim do contexto e o combine-metrics dividiu a CPU por 1, gerando 13,5s/req fictícios.",
                "fix": "Contar timeouts em voo como erro no loadgen e gravar CPU/req como null quando total_reqs=0.",
            },
            {
                "id": "window-dilution",
                "severity": "media",
                "title": "Janela de telemetria maior que a carga dilui avg_cores",
                "affected": "Todas as runs (10 a 20% loopback; 33 a 55% wan-cf)",
                "detail": "Snapshots cgroup via SSH adicionam 1 a 5s ociosos em window_sec, subestimando avg_cores e vm_cpu_pct. Já cpu_usec_per_req continua correto.",
                "fix": "Usar duration_sec no denominador de avg_cores ou disparar cgsnap sem SSH intermediário.",
            },
            {
                "id": "cloudflare-cache",
                "severity": "media",
                "title": "Cloudflare cacheou .csv automaticamente em wan-cf",
                "affected": "wan-cf (csv_export)",
                "detail": "Sem Cache-Control: no-store, a borda serviu o CSV (5,6 a 5,8 RPS com ~0% CPU na origem). Mediu CDN, não a API.",
                "fix": "Enviar Cache-Control: private, no-store em rotas dinâmicas.",
            },
            {
                "id": "go-gin-fts",
                "severity": "baixa",
                "title": "Queda de 34,7% do go-gin em fts_search não vem do SQL",
                "affected": "go-gin_sqlite_loopback_500m (fts_search)",
                "detail": "Query FTS5, sanitização, driver modernc v1.50.1 e pool são iguais ao go-stdlib. Provável diferença de estado após crud_write ou ruído de rodada única.",
                "fix": "Retestar ambos em banco limpo com 3 repetições.",
            },
            {
                "id": "matrix-gaps",
                "severity": "baixa",
                "title": "Matriz parcial, durações diferentes e rodada única",
                "affected": "4 configs parciais, wan-cf em 10s, Java frio no Tailscale",
                "detail": "Loopback/Tailscale rodaram 12s, wan-cf 10s. Quatro configs não têm os 8 cenários, Java no Tailscale rodou frio e não houve repetições para margem de erro.",
                "fix": "Padronizar 15s, aquecer JVM antes de WAN, fechar lacunas e rodar 3 repetições.",
            },
            {
                "id": "mem-peak-pagecache",
                "severity": "baixa",
                "title": "memory.peak acumula page cache de uploads",
                "affected": "api_mem_peak_mb após image_upload",
                "detail": "Gravar arquivos de 256 KB cola memory.peak no limite do container (513/769 MiB) para os testes seguintes. Aqui exibimos mem_current_mb por padrão.",
                "fix": "Usar memory.current (ou anon RSS) e rodar image_upload por último.",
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
    print(f"Wrote {OUT_JS} ({len(runs)} runs, {len(labels)} configs, {os.path.getsize(OUT_JS):,} bytes)")


if __name__ == "__main__":
    main()

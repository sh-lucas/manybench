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

        # Detect warm vs cold JVM runs
        is_warm = label.endswith("_warm")
        is_cold_jvm = stack == "java-spring" and not is_warm

        dur = float(ld.get("duration_sec", 0) or 0)
        win = float(tl.get("window_sec", 0) or 0)
        total_reqs = int(ld.get("total_reqs", 0) or 0)
        success_reqs = int(ld.get("success_reqs", 0) or 0)

        # Compute clean flags for methodological transparency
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

        # When 0 requests completed (timeout), cpu_usec_per_req from combine-metrics.py
        # divided by max(1, 0) = 1. Preserve raw value AND mark cleanly as null for per-req charts.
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
                "os": "NixOS + K3s v1.35.8 (containerd, cgroup v2)",
                "cpu": "2 vCPU",
                "ram": "11 GiB RAM (~9 GiB livres durante testes)",
                "disk": "Btrfs (emptyDir em disco real, sem tmpfs)",
            },
            "limits": {
                "api_default": "0.5 vCPU (500m) · 512 MiB RAM (Java: 768 MiB, MaxRAMPercentage=65%)",
                "api_sqlite_scale": "1.0 vCPU (1000m) · orçamento total igual a 0.5 API + 0.5 DB",
                "db_external": "0.5 vCPU (500m) · 1 GiB RAM (PostgreSQL 17, MySQL 8.4, MongoDB 8)",
                "db_pool": "DB_MAX_CONNS=25 para bancos externos; SQLite com WAL + pool leitor/escritor separado",
            },
            "dataset": {
                "total_rows": 65050,
                "tables": [
                    {"name": "categories", "rows": 50, "desc": "Categorias de produtos"},
                    {"name": "users", "rows": 5000, "desc": "Usuários distribuídos em 5 regiões"},
                    {"name": "products", "rows": 10000, "desc": "Produtos com preço, estoque e índice textual"},
                    {"name": "orders", "rows": 50000, "desc": "Pedidos históricos ligando usuários e produtos"},
                    {"name": "media_files", "rows": 0, "desc": "Metadados de imagens enviadas (populada em runtime)"},
                ],
            },
        },
        "scenarios": [
            {
                "id": "crud_read",
                "name": "Leitura Simples (PK)",
                "short": "CRUD Read",
                "endpoint": "GET /api/products/:id",
                "concurrency": 32,
                "duration": "12s (10s WAN)",
                "group": "Simples",
                "desc": "Busca de 1 produto por ID aleatório (1..10.000). Mede roteamento HTTP, acesso simples por chave primária e serialização JSON.",
            },
            {
                "id": "crud_write",
                "name": "Escrita Simples (Mix)",
                "short": "CRUD Write",
                "endpoint": "POST + PUT /api/products",
                "concurrency": 16,
                "duration": "12s",
                "group": "Simples",
                "desc": "Alterna 50% criação e 50% atualização de produtos. Testa escrita simples, restrição UNIQUE (SKU) e atualização do índice de busca textual.",
            },
            {
                "id": "fts_search",
                "name": "Busca Textual (FTS)",
                "short": "FTS Search",
                "endpoint": "GET /api/products/search?q=...",
                "concurrency": 24,
                "duration": "12s (10s WAN)",
                "group": "Complexa",
                "desc": "Pesquisa de texto completo com ranqueamento: SQLite FTS5 (BM25), Postgres GIN tsvector (ts_rank), MySQL FULLTEXT e MongoDB $text.",
            },
            {
                "id": "tx_orders",
                "name": "Pedidos em Transação",
                "short": "TX Orders",
                "endpoint": "POST /api/orders",
                "concurrency": 24,
                "duration": "12s (10s WAN)",
                "group": "Transacional",
                "desc": "Escrita concorrente: trava produto (FOR UPDATE ou BEGIN IMMEDIATE), valida estoque, decrementa e insere pedido na mesma transação.",
            },
            {
                "id": "join_report",
                "name": "Relatório com 4 Tabelas",
                "short": "Join 4x",
                "endpoint": "GET /api/reports/orders?...",
                "concurrency": 16,
                "duration": "12s (10s WAN)",
                "group": "Complexa",
                "desc": "JOIN entre 4 tabelas (orders, users, products, categories) com filtro em 3 delas e ordenação por preço + data (50 linhas).",
            },
            {
                "id": "csv_export",
                "name": "Exportação CSV (50k)",
                "short": "CSV 50k",
                "endpoint": "GET /api/exports/orders.csv?limit=50000",
                "concurrency": 4,
                "duration": "20s",
                "group": "Streaming",
                "desc": "Leitura pesada em streaming de 50.000 linhas com JOIN de 4 tabelas (~6,2 MB por resposta), sem segurar tudo em RAM.",
            },
            {
                "id": "image_upload",
                "name": "Upload Binário (256 KB)",
                "short": "Upload 256KB",
                "endpoint": "POST /api/uploads",
                "concurrency": 8,
                "duration": "12s",
                "group": "I/O Disco",
                "desc": "Recebe PNG de 256 KB, calcula hash SHA-256, grava em disco real e salva metadados na tabela media_files.",
            },
            {
                "id": "io_in_tx",
                "name": "HTTP dentro da Transação",
                "short": "I/O in TX",
                "endpoint": "POST /api/orders/with-io (25 ms)",
                "concurrency": 24,
                "duration": "12s (10s WAN)",
                "group": "Transacional",
                "desc": "Abre transação de escrita, reserva estoque e chama um serviço HTTP externo (25 ms) ANTES do commit. Expõe o limite de lock global do SQLite.",
            },
        ],
        "databases": [
            {
                "id": "sqlite",
                "name": "SQLite (WAL)",
                "color": "#60a5fa",
                "config": "Embarcado na API · WAL, synchronous=NORMAL, cache 32 MB, BEGIN IMMEDIATE",
                "pros": [
                    "Menor latência e maior vazão em leituras simples e joins (zero rede, zero TCP/serialização).",
                    "Zero RAM extra de banco separado; container completo fica em 25–56 MB (Rust/Go/Express).",
                    "Com 1.0 vCPU total (mesmo orçamento de 0.5 API + 0.5 DB), entrega até 3,5× mais RPS em CRUD Read e 7× mais em Join 4x do que Postgres 0.5 vCPU.",
                ],
                "cons": [
                    "Escritor único global: qualquer I/O dentro de transação (25 ms) trava o banco inteiro em ~36,8 RPS — dobrar CPU não ajuda nada.",
                    "Escritas concorrentes saturam em ~840–1.060 RPS independentemente da CPU.",
                    "Não escala horizontalmente em múltiplas réplicas sem replicação externa; desempenho pesado varia muito conforme o driver da linguagem.",
                ],
                "best_for": "Apps single-node focados em leitura, painéis, ferramentas internas, edge e APIs com escritas curtas sem I/O dentro de transação.",
            },
            {
                "id": "postgres",
                "name": "PostgreSQL 17",
                "color": "#34d399",
                "config": "postgres:17-alpine · 0.5 vCPU / 1 GiB · shared_buffers=256MB, synchronous_commit=on",
                "pros": [
                    "Venceu o MySQL 8.4 em TODOS os 8 cenários com 0.5 vCPU (até 5,2× em escrita com FTS e 2,6× em busca textual).",
                    "Escala 14,7× mais que SQLite quando há I/O dentro da transação (541 vs 36,8 RPS) graças a lock por linha (MVCC).",
                    "Usa menos da metade da RAM do MySQL (202–451 MB vs 581–849 MB) e brilha em streaming de CSV paralelo (3,4 RPS com Rust).",
                ],
                "cons": [
                    "Cada transação curta paga vários round-trips TCP entre API e banco, perdendo para SQLite embarcado em leituras simples e joins com 0.5 vCPU.",
                    "Sob 0.5 vCPU, o próprio banco satura rápido em JOINs de 4 tabelas (teto de ~105–139 RPS para qualquer linguagem).",
                    "TLS interno (sslmode=require) custa 13–20% de vazão em rotas muito conversadoras (CRUD Read / TX Orders) em ARM64.",
                ],
                "best_for": "Escolha padrão para SaaS, multi-réplica e sistemas com concorrência real de escrita, relatórios SQL e segurança transacional.",
            },
            {
                "id": "mysql",
                "name": "MySQL 8.4",
                "color": "#f59e0b",
                "config": "mysql:8.4 · 0.5 vCPU / 1 GiB · innodb_buffer_pool=256M, flush_log_at_trx_commit=1",
                "pros": [
                    "Estável e previsível em concorrência transacional com I/O (329 RPS em io_in_tx — 8,9× acima do SQLite).",
                    "Comportamento consistente entre stacks compiladas e Node/Java sem erros em nenhuma execução.",
                ],
                "cons": [
                    "Ficou atrás do PostgreSQL 17 em 100% dos testes sob 0.5 vCPU.",
                    "Escrita simples com durabilidade estrita + índice FULLTEXT caiu para 207–223 RPS (5,2× atrás do Postgres).",
                    "Maior consumo de memória entre todos os bancos testados: 581–849 MB de pico em um limite de 1 GiB.",
                ],
                "best_for": "Apenas quando já existe dependência forte de legado/ecossistema MySQL; em ambiente enxuto de 0.5 vCPU, Postgres 17 entregou mais por menos RAM.",
            },
            {
                "id": "mongodb",
                "name": "MongoDB 8 (Bônus)",
                "color": "#a78bfa",
                "config": "mongo:8 standalone · 0.5 vCPU / 1 GiB · testado com node-express-mongo",
                "pros": [
                    "Ótimo em escritas de documento simples (590 RPS em crud_write) e atualizações atômicas em um único documento (457 RPS em tx_orders, acima do Postgres com Express).",
                    "Não bloqueia o banco durante chamadas externas (295 RPS em io_in_tx, empatando com Postgres no Express — porém sem transação ACID real).",
                ],
                "cons": [
                    "Desabou em joins relacionais ($lookup em 4 coleções): 16,1 RPS e p50 de 944 ms (7,8× mais lento que Postgres e 29× mais lento que SQLite).",
                    "Busca textual ($text) ficou em 38,8 RPS (4,8× abaixo do Postgres) e a exportação CSV de 50k linhas deu timeout total (>20s, 0 concluídas).",
                    "Ressalva importante: rodou em modo standalone (sem Replica Set), então tx_orders/io_in_tx usaram compensação manual em vez de transação ACID multi-documento.",
                ],
                "best_for": "Modelos orientados a documento com poucas junções e escritas independentes — nunca como substituto direto de esquema relacional normalizado.",
            },
        ],
        "stacks": [
            {
                "id": "rust-poem",
                "name": "Rust + Poem + SQLx",
                "short": "Rust Poem",
                "runtime": "Rust (ed. 2024) · Tokio",
                "drivers": "SQLx 0.8 (SQLite, PG, MySQL)",
                "color": "#f97316",
                "pros": [
                    "Campeão absoluto de eficiência de CPU e RAM: 5,5 MB de RAM com Postgres, 25 MB com SQLite e apenas 64–70 µs de CPU/req em leitura simples.",
                    "Maior vazão em SQLite Read (7.092 RPS em 500m / 11.053 RPS em 1000m) e no streaming CSV com Postgres (3,4 RPS).",
                    "Em rede real (Tailscale 23 ms), entrega o mesmo teto de RPS usando 40% menos CPU que Node Express (sobra margem para picos).",
                ],
                "cons": [
                    "Driver sqlx-sqlite usa canal assíncrono por linha em thread separada: em CSV de 50k linhas no SQLite caiu para 0,4 RPS (pior que Go e Node).",
                    "Em consultas SQLite pesadas (join_report/fts_search), perde para o binding C síncrono do Node (better-sqlite3).",
                ],
            },
            {
                "id": "go-stdlib",
                "name": "Go + net/http",
                "short": "Go stdlib",
                "runtime": "Go 1.27 (binário estático)",
                "drivers": "modernc.org/sqlite, pgx, go-sql-driver",
                "color": "#38bdf8",
                "pros": [
                    "Excelente equilíbrio geral: 9–14 MB de RAM com bancos externos, arranque instantâneo, zero warmup e líder em CRUD Read no Postgres (3.703 RPS) e MySQL (2.687 RPS).",
                    "Melhor eficiência de CPU em upload binário (SHA-256 + disco): 885 µs/req.",
                    "Sem frameworks pesados; código simples e previsível sob throttling de 0.5 vCPU.",
                ],
                "cons": [
                    "Driver modernc.org/sqlite (C transpilado para Go puro) entrega ~2× menos desempenho em queries pesadas dentro do motor SQLite (joins/FTS) do que SQLite em C nativo.",
                ],
            },
            {
                "id": "go-gin",
                "name": "Go + Gin",
                "short": "Go Gin",
                "runtime": "Go 1.27 · Gin (ReleaseMode)",
                "drivers": "modernc.org/sqlite (isolado em 500m)",
                "color": "#06b6d4",
                "pros": [
                    "Empate técnico com Go stdlib (~1–6% de variação em CRUD, TX, Join, CSV e I/O-in-TX) — ergonomia de framework quase de graça.",
                    "Mesmo consumo de memória do Go stdlib (~49 MB com SQLite).",
                ],
                "cons": [
                    "Testado apenas em SQLite 500m (propositalmente, para isolar o overhead do roteador).",
                    "Mostrou uma queda anômala de -34,7% em fts_search vs go-stdlib mesmo usando SQL idêntico (ponto marcado para reteste).",
                ],
            },
            {
                "id": "node-express",
                "name": "Node 24 + Express 5",
                "short": "Node Express",
                "runtime": "Node.js 24 (TypeScript)",
                "drivers": "better-sqlite3 (C nativo), pg, mysql2",
                "color": "#84cc16",
                "pros": [
                    "Surpresa positiva no SQLite pesado: better-sqlite3 (C nativo síncrono) venceu Rust e Go em join_report (470 RPS em 500m / 894 RPS em 1000m) e fts_search (376 / 834 RPS).",
                    "~2× mais rápido e 2–2,5× menos RAM (52–56 MB) do que NestJS+TypeORM em endpoints simples de CRUD.",
                ],
                "cons": [
                    "Event loop single-threaded limita escalabilidade de leituras simples em 1000m (3.607 RPS vs 11.053 Rust e 7.245 Go).",
                    "Com Postgres sob alta concorrência (tx_orders / io_in_tx), consome ~2–2,5× mais CPU/req que Go e Rust. Não foi testado contra MySQL.",
                ],
            },
            {
                "id": "node-nestjs",
                "name": "Node 24 + NestJS + TypeORM",
                "short": "Node NestJS",
                "runtime": "Node.js 24 · NestJS 10",
                "drivers": "TypeORM 0.3 + pg-query-stream",
                "color": "#ec4899",
                "pros": [
                    "Quando o gargalo passa para o banco (join_report, tx_orders, io_in_tx no Postgres/MySQL), a diferença para o Express quase desaparece (chegou até a empatar/passar ligeiramente no Postgres).",
                    "Ainda aproveita better-sqlite3 em joins pesados no SQLite (400 RPS em 500m, batendo Go e Rust).",
                ],
                "cons": [
                    "Custo claro em CRUD simples: -43% a -52% menos RPS e 2–2,5× mais RAM (110–194 MB) que Express por causa de DI, pipes e hidratação de entidades do ORM.",
                    "Streaming CSV no Postgres ficou em 0,7 RPS (mais lento das stacks SQL).",
                ],
            },
            {
                "id": "java-spring",
                "name": "Java 25 + Spring Boot 4",
                "short": "Java Spring",
                "runtime": "Temurin Java 25 (JVM HotSpot)",
                "drivers": "Spring Data JPA + HikariCP + JdbcTemplate",
                "color": "#eab308",
                "pros": [
                    "Depois de aquecida (warm), a JVM é muito competitiva: liderou o join_report no Postgres (139,4 RPS via JdbcTemplate), bateu Express em tx_orders (599 vs 410 RPS) e empatou com Go no CSV (2,5 RPS).",
                    "Latência estável quando o C2 JIT termina de compilar as rotas quentes.",
                ],
                "cons": [
                    "Penalidade severa de arranque frio sob 0.5 vCPU: C2 JIT disputa CPU com requisições e entrega 3×–5,4× menos vazão nos primeiros 20–40s (174 → 931 RPS no Postgres).",
                    "Consumo de RAM 25×–55× maior que Go/Rust (304–405 MB em regime normal, chegando a 680+ MB em CSV), exigindo limite de 768 MiB. Não testado em SQLite.",
                ],
            },
            {
                "id": "node-express-mongo",
                "name": "Node + Express + MongoDB",
                "short": "Express Mongo",
                "runtime": "Node.js 24 (TypeScript)",
                "drivers": "Driver oficial mongodb",
                "color": "#a78bfa",
                "pros": [
                    "Simples e rápido para CRUD de escrita e atualização atômica de um documento.",
                ],
                "cons": [
                    "Sofre severamente em consultas que exigem $lookup multi-coleção (join_report e csv_export) e não executa transações ACID multi-documento em modo standalone.",
                ],
            },
        ],
        "networks": [
            {
                "id": "loopback",
                "name": "Cluster Loopback",
                "rtt": "< 1 ms",
                "desc": "Loadgen rodando no mesmo nó K3s contra o ClusterIP interno. Isola o custo puro de CPU, memória e banco sem latência de rede externa.",
            },
            {
                "id": "loopback-tls",
                "name": "Loopback + PG TLS",
                "rtt": "< 1 ms (AES-GCM)",
                "desc": "Mesmo caminho interno, ativando TLS (sslmode=require) entre a API Go e o PostgreSQL 17 para medir o imposto da criptografia no ARM64.",
            },
            {
                "id": "tailscale",
                "name": "Tailscale HTTPS",
                "rtt": "~23 ms",
                "desc": "Tráfego real criptografado via túnel Tailscale + HTTPS direto na origem. Mostra como RTT real comprime diferenças de RPS mas preserva a vantagem de CPU.",
            },
            {
                "id": "wan-cf",
                "name": "WAN + Cloudflare Edge",
                "rtt": "~166 ms",
                "desc": "Cliente remoto via internet pública passando pela borda da Cloudflare. Expôs o cache automático de arquivos .csv na CDN.",
            },
        ],
        "caveats": [
            {
                "id": "mongo-no-acid",
                "severity": "alta",
                "title": "MongoDB 8 rodou em modo standalone (sem transação ACID multi-documento)",
                "affected": "node-express-mongo · tx_orders e io_in_tx",
                "detail": "O manifesto k8s/mongodb.yaml sobe mongo:8 sem Replica Set. Por isso, tx_orders e io_in_tx usam findOneAndUpdate + insertOne com compensação manual em caso de erro — NÃO mantêm uma transação ACID aberta durante a chamada HTTP de 25 ms. A comparação com Postgres/MySQL/SQLite nesses dois cenários não é 1:1.",
                "fix": "Subir MongoDB como Replica Set de 1 nó (--replSet rs0) e usar session.withTransaction() para comparação ACID justa.",
            },
            {
                "id": "sqlite-sync-normal",
                "severity": "alta",
                "title": "Assimetria de durabilidade em disco (SQLite NORMAL vs Postgres/MySQL fsync por commit)",
                "affected": "crud_write, tx_orders, io_in_tx (SQLite vs Postgres vs MySQL)",
                "detail": "SQLite usou PRAGMA synchronous=NORMAL (em WAL não faz fsync a cada commit, apenas nos checkpoints). Postgres usou synchronous_commit=on e MySQL usou innodb_flush_log_at_trx_commit=1 (+ sync_binlog=1 padrão do MySQL 8.4). Isso favorece SQLite nas escritas curtas e penaliza fortemente o MySQL 8.4 em crud_write.",
                "fix": "Documentar o tradeoff claramente ou rodar uma bateria extra comparando SQLite synchronous=FULL vs Postgres synchronous_commit=off/on e MySQL com binlog desligado/ajustado.",
            },
            {
                "id": "db-state-drift",
                "severity": "alta",
                "title": "Estado do banco mutado durante a suíte (crud_write altera products antes do fts_search)",
                "affected": "fts_search (especialmente go-stdlib_postgres_loopback: 304,6 RPS vs 117–185 RPS nos demais)",
                "detail": "O cenário crud_write insere milhares de produtos novos e sobrescreve os produtos 1..10.000 com 'Updated wireless ergonomic product' ANTES do fts_search rodar. Além disso, os picos de RAM do Postgres (202→350→451 MB) indicam reuso do mesmo pod entre stacks sem re-seed. Com menos linhas casando com os termos originais, o Postgres FTS de go-stdlib ficou artificialmente mais rápido (1.707 µs/req no DB vs 3.205–4.367 µs/req em pods limpos).",
                "fix": "Re-seedar (ou restaurar snapshot limpo do banco) antes de cada stack e rodar cenários read-only (crud_read, fts_search, join_report, csv_export) ANTES dos cenários de escrita.",
            },
            {
                "id": "mongo-timeout-zero",
                "severity": "media",
                "title": "Timeout do MongoDB em csv_export registrado como '0 erros' e CPU/req artificial",
                "affected": "node-express-mongo_mongodb_loopback_500m · csv_export",
                "detail": "Nenhuma das 4 requisições de CSV de 50k linhas terminou em 20s (total_reqs=0). Como loadgen descarta erros quando o contexto expira, reportou error_reqs=0 (fazendo o relatório dizer '0 erros no geral'). Depois, combine-metrics.py dividiu 13,57s de CPU por max(1, 0)=1, gerando um valor fictício de 13.568.459 µs/req.",
                "fix": "Contar timeouts de requisições em voo ao fim do teste como erros no loadgen e gravar cpu_usec_per_req como null/N/A quando success_reqs == 0. (Neste painel, já tratamos o caso como timeout/N/A.)",
            },
            {
                "id": "window-dilution",
                "severity": "media",
                "title": "Janela de telemetria (window_sec) maior que a carga (duration_sec) dilui avg_cores e vm_cpu_pct",
                "affected": "Todas as execuções (10–20% em loopback; 33–55% em wan-cf)",
                "detail": "Os snapshots cgroup via SSH antes/depois do loadgen somam 1–5s ociosos à janela (ex.: 10s de carga em wan-cf com window_sec de 13,5–15,5s). Como avg_cores divide o uso de CPU por window_sec, médias de cores e % da VM ficam subestimadas. Já cpu_usec_per_req (CPU total ÷ reqs) permanece fiel.",
                "fix": "Disparar cgsnap exatamente no início/fim da fase medida dentro do próprio orquestrador ou usar duration_sec como denominador de avg_cores.",
            },
            {
                "id": "cloudflare-cache",
                "severity": "media",
                "title": "Cloudflare Edge fez cache automático da rota .csv em wan-cf",
                "affected": "rust-poem_sqlite_wan-cf e go-stdlib_postgres_wan-cf · csv_export",
                "detail": "Como a resposta de /api/exports/orders.csv não enviava Cache-Control: private, no-store, a Cloudflare serviu a maioria das respostas da borda (api_cores entre 0,000 e 0,026). Os 5,6–5,8 RPS (34 MB/s) medem o cache da CDN, não a origem.",
                "fix": "Adicionar Cache-Control: no-store em todas as rotas dinâmicas (especialmente exports .csv) antes de testar atrás de CDN.",
            },
            {
                "id": "go-gin-fts",
                "severity": "baixa",
                "title": "Queda de -34,7% do go-gin vs go-stdlib em fts_search não vem da query FTS",
                "affected": "go-gin_sqlite_loopback_500m (108,7 RPS) vs go-stdlib (166,5 RPS)",
                "detail": "O REPORT.md atribuiu a diferença a uma construção sutil da query FTS, mas a auditoria do código mostra SQL FTS5, sanitização de tokens, driver modernc.org/sqlite v1.50.1 e pool (8 leitores) idênticos. Provável causa: diferença de estado do DB após crud_write ou variação de execução única.",
                "fix": "Retestar go-gin e go-stdlib em banco recém-criado com 3 repetições para confirmar empate real.",
            },
            {
                "id": "matrix-gaps",
                "severity": "baixa",
                "title": "Matriz parcial, durações diferentes e execuções únicas (sem repetição)",
                "affected": "4 configs parciais, wan-cf em 10s, Java frio no Tailscale, 1 rodada por cenário",
                "detail": "Loopback/Tailscale rodaram 12s (SPEC previa 15s) e wan-cf rodou 10s. Quatro configs não têm todos os 8 cenários (PG-TLS: 5/8, Java MySQL warm: 4/8, WAN-CF: 6/8). Java no Tailscale rodou frio (184,6 RPS vs 930,6 quente no loopback). Também não há múltiplas repetições para desvio padrão, e no loopback o loadgen divide a VM de 2 vCPU com a API (pico de 86% na VM em 1000m).",
                "fix": "Padronizar duração (15s), aquecer a JVM antes de testes WAN, completar cenários faltantes e rodar pelo menos 3 repetições por cenário.",
            },
            {
                "id": "mem-peak-pagecache",
                "severity": "baixa",
                "title": "memory.peak do cgroup acumula page cache de uploads e não reseta entre cenários",
                "affected": "api_mem_peak_mb em image_upload, io_in_tx e execuções Java warm",
                "detail": "Gravar arquivos de 256 KB no image_upload enche o page cache do kernel até o teto do container (513 MiB / 769 MiB), deixando api_mem_peak_mb colado no limite nos cenários seguintes do mesmo pod. Para ver o consumo real do processo, prefira a métrica mem_current_mb (disponível neste painel!).",
                "fix": "Registrar memory.current (ou anon/RSS em memory.stat) separado do file cache e reiniciar ou isolar o cenário image_upload por último.",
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

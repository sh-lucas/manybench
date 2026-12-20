#!/usr/bin/env python3
"""Aggregate all results/raw/*/*.json files into CSV and Markdown summary tables."""
import csv
import glob
import json
import os
from collections import defaultdict

SCENARIO_ORDER = [
    "mixed_workload",
    "crud_read",
    "fts_search",
    "join_report",
    "analytics_report",
    "top_products",
    "csv_export",
    "crud_write",
    "tx_orders",
    "io_in_tx",
    "image_upload",
]


def load_all(root="results/raw"):
    rows = []
    for path in sorted(glob.glob(os.path.join(root, "*", "*.json"))):
        with open(path) as f:
            d = json.load(f)
        meta = d.get("meta", {})
        load = d.get("load", {})
        tel = d.get("telemetry", {})
        api = tel.get("api") or {}
        db = tel.get("db") or {}
        pod = tel.get("pod") or {}
        rows.append({
            "label": meta.get("label", os.path.basename(os.path.dirname(path))),
            "stack": meta.get("stack", ""),
            "db": meta.get("db", ""),
            "db_mode": meta.get("db_mode", "durable"),
            "topology": meta.get("topology", "sidecar"),
            "net": meta.get("net", ""),
            "cpu_limit": meta.get("cpu_limit", ""),
            "scenario": load.get("scenario", os.path.splitext(os.path.basename(path))[0]),
            "concurrency": load.get("concurrency", 0),
            "duration_sec": load.get("duration_sec", 0),
            "total_reqs": load.get("total_reqs", 0),
            "success_reqs": load.get("success_reqs", 0),
            "error_reqs": load.get("error_reqs", 0),
            "rps": load.get("success_rps", 0),
            "mb_per_sec": load.get("mb_per_sec", 0),
            "p50_ms": load.get("latency_ms_p50", 0),
            "p95_ms": load.get("latency_ms_p95", 0),
            "p99_ms": load.get("latency_ms_p99", 0),
            "api_cores": api.get("avg_cores", 0),
            "api_throttled_pct": api.get("throttled_pct", 0),
            "api_cpu_us_per_req": api.get("cpu_usec_per_req"),
            "api_mem_cur_mb": api.get("mem_current_mb", 0),
            "api_mem_anon_mb": api.get("mem_anon_mb", 0),
            "api_mem_peak_mb": api.get("mem_peak_mb", 0),
            "db_cores": db.get("avg_cores", 0),
            "db_throttled_pct": db.get("throttled_pct", 0),
            "db_cpu_us_per_req": db.get("cpu_usec_per_req"),
            "db_mem_cur_mb": db.get("mem_current_mb", 0),
            "db_mem_anon_mb": db.get("mem_anon_mb", 0),
            "db_mem_peak_mb": db.get("mem_peak_mb", 0),
            "pod_throttled_pct": pod.get("throttled_pct", 0),
            "total_cpu_us_per_req": tel.get("total_cpu_usec_per_req"),
            "vm_cpu_pct": tel.get("vm_cpu_pct", 0),
        })
    return rows


def write_csv(rows, out_path="results/summary.csv"):
    if not rows:
        return
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    with open(out_path, "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
        w.writeheader()
        w.writerows(rows)


def fmt_opt(val, fmt=".1f"):
    return "N/A" if val is None else format(val, fmt)


def write_markdown(rows, out_path="results/TABLES.md"):
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    by_scenario = defaultdict(list)
    for r in rows:
        by_scenario[r["scenario"]].append(r)

    lines = ["# ManyBench Aggregated Results\n"]
    for sc in SCENARIO_ORDER:
        items = by_scenario.get(sc, [])
        if not items:
            continue
        items.sort(key=lambda x: (-x["rps"], x["p50_ms"]))
        lines.append(f"\n## Scenario: `{sc}`\n")
        lines.append("| Run | Stack | DB | Mode | Net | Pod Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Anon (MB) | DB Mem (MB) | VM CPU % | Errs |")
        lines.append("|---|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|")
        for r in items:
            lines.append(
                f"| `{r['label']}` | {r['stack']} | {r['db']} | {r['db_mode']} | {r['net']} | {r['cpu_limit']} "
                f"| {r['rps']:.1f} | {r['p50_ms']:.2f} | {r['p99_ms']:.2f} "
                f"| {r['api_cores']:.3f} | {r['db_cores']:.3f} | {fmt_opt(r['total_cpu_us_per_req'])} "
                f"| {r['api_mem_anon_mb']:.1f} | {r['db_mem_cur_mb']:.1f} | {r['vm_cpu_pct']:.1f}% | {r['error_reqs']} |"
            )

    with open(out_path, "w") as f:
        f.write("\n".join(lines) + "\n")


def main():
    rows = load_all()
    write_csv(rows)
    write_markdown(rows)
    print(f"Aggregated {len(rows)} scenario runs -> results/summary.csv & results/TABLES.md")


if __name__ == "__main__":
    main()

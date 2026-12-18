#!/usr/bin/env python3
"""Combine loadgen JSON output with before/after cgroup v2 snapshots into a single metric record."""
import json
import sys


def delta_container(before_c, after_c, elapsed_sec, total_reqs):
    if not before_c or not after_c:
        return None
    b = before_c.get("cpu_stat", {})
    a = after_c.get("cpu_stat", {})
    usage_us = max(0, a.get("usage_usec", 0) - b.get("usage_usec", 0))
    user_us = max(0, a.get("user_usec", 0) - b.get("user_usec", 0))
    sys_us = max(0, a.get("system_usec", 0) - b.get("system_usec", 0))
    nr_periods = max(0, a.get("nr_periods", 0) - b.get("nr_periods", 0))
    nr_throttled = max(0, a.get("nr_throttled", 0) - b.get("nr_throttled", 0))
    throttled_us = max(0, a.get("throttled_usec", 0) - b.get("throttled_usec", 0))

    avg_cores = usage_us / (elapsed_sec * 1_000_000) if elapsed_sec > 0 else 0.0
    cpu_us_per_req = usage_us / total_reqs if total_reqs > 0 else 0.0
    throttled_pct = (nr_throttled / nr_periods * 100.0) if nr_periods > 0 else 0.0
    mem_mb = (after_c.get("memory_current_bytes") or 0) / (1024 * 1024)
    mem_peak_mb = (after_c.get("memory_peak_bytes") or 0) / (1024 * 1024)

    return {
        "usage_usec": usage_us,
        "user_usec": user_us,
        "system_usec": sys_us,
        "avg_cores": round(avg_cores, 4),
        "cpu_usec_per_req": round(cpu_us_per_req, 2),
        "nr_periods": nr_periods,
        "nr_throttled": nr_throttled,
        "throttled_pct": round(throttled_pct, 2),
        "throttled_usec": throttled_us,
        "mem_current_mb": round(mem_mb, 2),
        "mem_peak_mb": round(mem_peak_mb, 2),
    }


def main():
    if len(sys.argv) < 7:
        print("usage: combine-metrics.py <loadgen.json> <api_before> <api_after> <db_before> <db_after> <out.json> [meta_json]", file=sys.stderr)
        sys.exit(1)

    with open(sys.argv[1]) as f:
        load = json.load(f)
    with open(sys.argv[2]) as f:
        api_b = json.load(f)
    with open(sys.argv[3]) as f:
        api_a = json.load(f)
    db_b = json.load(open(sys.argv[4])) if sys.argv[4] != "none" else {}
    db_a = json.load(open(sys.argv[5])) if sys.argv[5] != "none" else {}
    out_path = sys.argv[6]
    meta = json.loads(sys.argv[7]) if len(sys.argv) > 7 else {}

    elapsed_sec = (api_a["timestamp_ns"] - api_b["timestamp_ns"]) / 1e9
    if elapsed_sec <= 0:
        elapsed_sec = load.get("duration_sec", 1.0)
    total_reqs = max(1, load.get("success_reqs", 0) or load.get("total_reqs", 0))

    api_m = delta_container(api_b.get("container"), api_a.get("container"), elapsed_sec, total_reqs)
    db_m = delta_container(db_b.get("container"), db_a.get("container"), elapsed_sec, total_reqs)

    hb = api_b.get("host_cpu", {})
    ha = api_a.get("host_cpu", {})
    dt_total = max(1, ha.get("total_jiffies", 0) - hb.get("total_jiffies", 0))
    dt_busy = max(0, ha.get("busy_jiffies", 0) - hb.get("busy_jiffies", 0))
    vm_cpu_pct = round((dt_busy / dt_total) * 100.0, 2)

    total_cpu_us_per_req = 0.0
    if api_m:
        total_cpu_us_per_req += api_m["cpu_usec_per_req"]
    if db_m:
        total_cpu_us_per_req += db_m["cpu_usec_per_req"]

    combined = {
        "meta": meta,
        "load": load,
        "telemetry": {
            "window_sec": round(elapsed_sec, 3),
            "vm_cpu_pct": vm_cpu_pct,
            "api": api_m,
            "db": db_m,
            "total_cpu_usec_per_req": round(total_cpu_us_per_req, 2),
        },
    }
    with open(out_path, "w") as f:
        json.dump(combined, f, indent=2)
    print(f"{load['scenario']:14s} rps={load['success_rps']:8.1f} p50={load['latency_ms_p50']:7.2f}ms p99={load['latency_ms_p99']:7.2f}ms api_cores={api_m['avg_cores'] if api_m else 0:.3f} db_cores={db_m['avg_cores'] if db_m else 0:.3f} cpu_us/req={total_cpu_us_per_req:8.1f} vm={vm_cpu_pct:5.1f}% err={load['error_reqs']}")


if __name__ == "__main__":
    main()

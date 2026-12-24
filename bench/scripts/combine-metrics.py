#!/usr/bin/env python3
"""Combine loadgen JSON output with before/after cgroup v2 snapshots into a single metric record."""
import json
import sys


def delta_container(before_c, after_c, cores_denom_sec, total_reqs):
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

    avg_cores = usage_us / (cores_denom_sec * 1_000_000) if cores_denom_sec > 0 else 0.0
    cpu_us_per_req = round(usage_us / total_reqs, 2) if total_reqs > 0 else None
    throttled_pct = (nr_throttled / nr_periods * 100.0) if nr_periods > 0 else 0.0
    mem_mb = (after_c.get("memory_current_bytes") or 0) / (1024 * 1024)
    mem_peak_mb = (after_c.get("memory_peak_bytes") or 0) / (1024 * 1024)
    mem_anon_mb = (after_c.get("memory_anon_bytes") or 0) / (1024 * 1024)
    mem_file_mb = (after_c.get("memory_file_bytes") or 0) / (1024 * 1024)

    return {
        "usage_usec": usage_us,
        "user_usec": user_us,
        "system_usec": sys_us,
        "avg_cores": round(avg_cores, 4),
        "cpu_usec_per_req": cpu_us_per_req,
        "nr_periods": nr_periods,
        "nr_throttled": nr_throttled,
        "throttled_pct": round(throttled_pct, 2),
        "throttled_usec": throttled_us,
        "mem_current_mb": round(mem_mb, 2),
        "mem_peak_mb": round(mem_peak_mb, 2),
        "mem_anon_mb": round(mem_anon_mb, 2),
        "mem_file_mb": round(mem_file_mb, 2),
    }


def main():
    if len(sys.argv) < 7:
        print(
            "usage: combine-metrics.py <loadgen.json> <api_before> <api_after> <db_before|shared|none> <db_after|shared|none> <out.json> [meta_json]",
            file=sys.stderr,
        )
        sys.exit(1)

    with open(sys.argv[1]) as f:
        load = json.load(f)
    with open(sys.argv[2]) as f:
        snap_b = json.load(f)
    with open(sys.argv[3]) as f:
        snap_a = json.load(f)

    db_b_arg = sys.argv[4]
    db_a_arg = sys.argv[5]
    out_path = sys.argv[6]
    meta = json.loads(sys.argv[7]) if len(sys.argv) > 7 else {}

    window_sec = (snap_a["timestamp_ns"] - snap_b["timestamp_ns"]) / 1e9
    load_dur = float(load.get("duration_sec") or 0.0)
    if window_sec <= 0 or (load_dur > 0 and window_sec < load_dur * 0.5):
        window_sec = load_dur if load_dur > 0 else 1.0

    # Use the exact cgroup snapshot interval continuously so avg_cores matches
    # the [snap_b, snap_a] usage_usec delta without a discontinuous threshold cliff.
    cores_denom_sec = window_sec

    completed_reqs = int(load.get("success_reqs", 0) or 0)

    if db_b_arg == "shared":
        api_b_c = (snap_b.get("containers") or {}).get("api") or snap_b.get("container")
        api_a_c = (snap_a.get("containers") or {}).get("api") or snap_a.get("container")
        db_b_c = (snap_b.get("containers") or {}).get("db")
        db_a_c = (snap_a.get("containers") or {}).get("db")
        pod_b_c = snap_b.get("pod")
        pod_a_c = snap_a.get("pod")
    else:
        api_b_c = snap_b.get("container")
        api_a_c = snap_a.get("container")
        db_b = json.load(open(db_b_arg)) if db_b_arg != "none" else {}
        db_a = json.load(open(db_a_arg)) if db_a_arg != "none" else {}
        db_b_c = db_b.get("container")
        db_a_c = db_a.get("container")
        pod_b_c = snap_b.get("pod")
        pod_a_c = snap_a.get("pod")

    api_m = delta_container(api_b_c, api_a_c, cores_denom_sec, completed_reqs)
    db_m = delta_container(db_b_c, db_a_c, cores_denom_sec, completed_reqs)
    pod_m = delta_container(pod_b_c, pod_a_c, cores_denom_sec, completed_reqs)

    hb = snap_b.get("host_cpu", {})
    ha = snap_a.get("host_cpu", {})
    dt_total = max(1, ha.get("total_jiffies", 0) - hb.get("total_jiffies", 0))
    dt_busy = max(0, ha.get("busy_jiffies", 0) - hb.get("busy_jiffies", 0))
    vm_cpu_pct = round((dt_busy / dt_total) * 100.0, 2)

    if completed_reqs > 0 and (
        (api_m and api_m["cpu_usec_per_req"] is not None)
        or (db_m and db_m["cpu_usec_per_req"] is not None)
    ):
        total_cpu_us = 0.0
        if api_m and api_m["cpu_usec_per_req"] is not None:
            total_cpu_us += api_m["cpu_usec_per_req"]
        if db_m and db_m["cpu_usec_per_req"] is not None:
            total_cpu_us += db_m["cpu_usec_per_req"]
        total_cpu_us_per_req = round(total_cpu_us, 2)
    else:
        total_cpu_us_per_req = None

    combined = {
        "meta": meta,
        "load": load,
        "telemetry": {
            "window_sec": round(window_sec, 3),
            "cores_denom_sec": round(cores_denom_sec, 3),
            "vm_cpu_pct": vm_cpu_pct,
            "api": api_m,
            "db": db_m,
            "pod": pod_m,
            "total_cpu_usec_per_req": total_cpu_us_per_req,
        },
    }
    with open(out_path, "w") as f:
        json.dump(combined, f, indent=2)

    cpu_str = f"{total_cpu_us_per_req:8.1f}" if total_cpu_us_per_req is not None else "     N/A"
    pod_thr = f"{pod_m['throttled_pct']:5.1f}%" if pod_m else "  N/A "
    print(
        f"{load['scenario']:14s} rps={load['success_rps']:8.1f} "
        f"p50={load['latency_ms_p50']:7.2f}ms p99={load['latency_ms_p99']:7.2f}ms "
        f"api={api_m['avg_cores'] if api_m else 0:.3f} db={db_m['avg_cores'] if db_m else 0:.3f} "
        f"pod_thr={pod_thr} cpu_us/req={cpu_str} vm={vm_cpu_pct:5.1f}% err={load['error_reqs']}"
    )


if __name__ == "__main__":
    main()

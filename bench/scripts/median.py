#!/usr/bin/env python3
"""Collapse repeated runs into the median run per scenario.

usage: median.py <reps_dir> [out_dir=results/raw]

Reads <reps_dir>/<rep>/<label>/<scenario>.json and writes the run with the median
success RPS to <out_dir>/<label>/<scenario>.json, adding a "repeats" block with
the spread. Whole runs are kept so RPS, latency and CPU stay consistent.
"""
import glob
import json
import os
import sys
from collections import defaultdict


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    reps_dir = sys.argv[1]
    out_dir = sys.argv[2] if len(sys.argv) > 2 else "results/raw"

    groups = defaultdict(list)
    for path in sorted(glob.glob(os.path.join(reps_dir, "*", "*", "*.json"))):
        label, name = path.split(os.sep)[-2:]
        with open(path) as f:
            groups[(label, name)].append(json.load(f))
    if not groups:
        sys.exit(f"no runs found in {reps_dir}/<rep>/<label>/<scenario>.json")

    for (label, name), runs in sorted(groups.items()):
        runs.sort(key=lambda r: r["load"]["success_rps"])
        rps = [r["load"]["success_rps"] for r in runs]
        # Lower middle when even, so the published number is always a real run.
        pick = runs[(len(runs) - 1) // 2]
        mid = pick["load"]["success_rps"]
        spread = round((rps[-1] - rps[0]) / mid * 100, 1) if mid else None
        pick["repeats"] = {"n": len(runs), "rps_min": rps[0], "rps_max": rps[-1], "spread_pct": spread}
        os.makedirs(os.path.join(out_dir, label), exist_ok=True)
        with open(os.path.join(out_dir, label, name), "w") as f:
            json.dump(pick, f, indent=2)
        print(f"{label:55s} {name[:-5]:17s} n={len(runs)} median={mid:10.1f} spread={spread}%")


if __name__ == "__main__":
    main()

#!/usr/bin/env bash
set -euo pipefail

# Collects exact cgroup v2 CPU/memory stats for a Kubernetes pod container + host /proc/stat.
# Designed to run directly on the K3s Linux node (cgroup v2).
# Usage: ./bench/scripts/cgroup-snapshot.sh <namespace> <label_selector> [container_name]

NS="${1:?namespace required}"
SELECTOR="${2:?label selector required (e.g. app=manybench-api)}"
CONTAINER="${3:-}"
KUBECTL="${KUBECTL:-k3s kubectl}"

POD_JSON="$($KUBECTL -n "$NS" get pods -l "$SELECTOR" --field-selector=status.phase=Running -o json)"

python3 - "$POD_JSON" "$CONTAINER" <<'PY'
import glob, json, os, sys, time

data = json.loads(sys.argv[1])
want_container = sys.argv[2]

def read_proc_stat():
    with open("/proc/stat") as f:
        for line in f:
            if line.startswith("cpu "):
                parts = [int(x) for x in line.split()[1:]]
                idle = parts[3] + (parts[4] if len(parts) > 4 else 0)
                total = sum(parts)
                return {"total_jiffies": total, "idle_jiffies": idle, "busy_jiffies": total - idle}
    return {}

out = {
    "timestamp_ns": time.time_ns(),
    "host_cpu": read_proc_stat(),
    "container": None,
}

items = data.get("items", [])
if not items:
    print(json.dumps(out))
    sys.exit(0)

pod = items[0]
pod_uid = pod["metadata"]["uid"].replace("-", "_")
statuses = pod.get("status", {}).get("containerStatuses", [])
cid = None
cname = None
for st in statuses:
    if want_container and st.get("name") != want_container:
        continue
    raw_id = st.get("containerID", "")
    if "://" in raw_id:
        cid = raw_id.split("://", 1)[1]
        cname = st.get("name")
        break

if not cid:
    print(json.dumps(out))
    sys.exit(0)

# Locate container cgroup directory under /sys/fs/cgroup/kubepods.slice
patterns = [
    f"/sys/fs/cgroup/kubepods.slice/*/kubepods-*-pod{pod_uid}.slice/*{cid}*",
    f"/sys/fs/cgroup/kubepods.slice/kubepods-*-pod{pod_uid}.slice/*{cid}*",
    f"/sys/fs/cgroup/kubepods.slice/*/*{cid}*",
]
cg_dir = None
for pat in patterns:
    matches = glob.glob(pat)
    for m in matches:
        if os.path.isdir(m) and os.path.exists(os.path.join(m, "cpu.stat")):
            cg_dir = m
            break
    if cg_dir:
        break

def parse_kv(path):
    res = {}
    if not os.path.exists(path):
        return res
    with open(path) as f:
        for line in f:
            parts = line.strip().split()
            if len(parts) == 2:
                try:
                    res[parts[0]] = int(parts[1])
                except ValueError:
                    res[parts[0]] = parts[1]
    return res

def read_int(path):
    if not os.path.exists(path):
        return None
    with open(path) as f:
        return int(f.read().strip())

if cg_dir:
    out["container"] = {
        "pod": pod["metadata"]["name"],
        "name": cname,
        "cgroup": cg_dir,
        "cpu_stat": parse_kv(os.path.join(cg_dir, "cpu.stat")),
        "memory_current_bytes": read_int(os.path.join(cg_dir, "memory.current")),
        "memory_peak_bytes": read_int(os.path.join(cg_dir, "memory.peak")),
    }

print(json.dumps(out))
PY

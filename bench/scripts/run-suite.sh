#!/usr/bin/env bash
set -euo pipefail

# Runs the full 8-scenario benchmark suite against a target URL while collecting
# exact cgroup v2 CPU/memory stats from the K3s host.
#
# Required env vars:
#   STACK          e.g. go-stdlib
#   DB_DRIVER      sqlite | postgres | mysql
#   NET_MODE       loopback | tailscale | wan-cf | cloudflare
#   CPU_LIMIT      e.g. 500m or 1000m
#   TARGET_URL     e.g. http://10.43.x.x:8080 or https://bench.example.com
#   LOADGEN_BIN    path to loadgen binary on the generator host
# Optional env vars:
#   LOADGEN_SSH    if set (e.g. "oracle" or "wan-cf"), run loadgen via ssh on that host
#   HOST_HEADER    optional Host header for loadgen
#   RESOLVE_ADDR   optional dial override (e.g. 100.x.x.x:443)
#   INSECURE_TLS   "true" to pass -insecure to loadgen
#   ORACLE_SSH     ssh target for K3s node cgroup snapshots (default "oracle", or "local" if running on oracle)
#   OUT_DIR        output directory (default results/raw/<label>)
#   SCENARIOS      space-separated list (default: all 8)
#   DURATION       duration per scenario (default 15s)
#   WARMUP         warmup per scenario (default 3s)

STACK="${STACK:?STACK required}"
DB_DRIVER="${DB_DRIVER:?DB_DRIVER required}"
NET_MODE="${NET_MODE:?NET_MODE required}"
CPU_LIMIT="${CPU_LIMIT:-500m}"
TARGET_URL="${TARGET_URL:?TARGET_URL required}"
LOADGEN_BIN="${LOADGEN_BIN:?LOADGEN_BIN required}"
LOADGEN_SSH="${LOADGEN_SSH:-}"
HOST_HEADER="${HOST_HEADER:-}"
RESOLVE_ADDR="${RESOLVE_ADDR:-}"
INSECURE_TLS="${INSECURE_TLS:-false}"
ORACLE_SSH="${ORACLE_SSH:-oracle}"
DURATION="${DURATION:-15s}"
WARMUP="${WARMUP:-3s}"
SCENARIOS="${SCENARIOS:-crud_read crud_write fts_search tx_orders join_report csv_export image_upload io_in_tx}"

LABEL="${RUN_LABEL:-${STACK}_${DB_DRIVER}_${NET_MODE}_${CPU_LIMIT}}"
OUT_DIR="${OUT_DIR:-results/raw/${LABEL}}"
mkdir -p "$OUT_DIR"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

snapshot_cgroup() {
  local selector="$1"
  local out_file="$2"
  if [ "$ORACLE_SSH" = "local" ]; then
    "${SCRIPT_DIR}/cgroup-snapshot.sh" manybench "$selector" > "$out_file"
  else
    ssh "$ORACLE_SSH" "bash -s -- manybench '$selector'" < "${SCRIPT_DIR}/cgroup-snapshot.sh" > "$out_file"
  fi
}

cleanup_uploads() {
  # Remove uploaded files inside the API container between runs so disk never fills
  if [ "$ORACLE_SSH" = "local" ]; then
    k3s kubectl -n manybench exec deploy/manybench-api -- sh -c 'rm -rf /data/uploads/* 2>/dev/null || true' >/dev/null 2>&1 || true
  else
    ssh "$ORACLE_SSH" "k3s kubectl -n manybench exec deploy/manybench-api -- sh -c 'rm -rf /data/uploads/* 2>/dev/null || true'" >/dev/null 2>&1 || true
  fi
}

concurrency_for() {
  case "$1" in
    crud_read)    echo 32 ;;
    crud_write)   echo 16 ;;
    fts_search)   echo 24 ;;
    tx_orders)    echo 24 ;;
    join_report)  echo 16 ;;
    csv_export)   echo 4 ;;
    image_upload) echo 8 ;;
    io_in_tx)     echo 24 ;;
    *)            echo 16 ;;
  esac
}

duration_for() {
  case "$1" in
    csv_export) echo 20s ;;
    *)          echo "$DURATION" ;;
  esac
}

echo "=== Running suite: ${LABEL} (target=${TARGET_URL}) ==="

for sc in $SCENARIOS; do
  CONC="$(concurrency_for "$sc")"
  DUR="$(duration_for "$sc")"

  EXTRA_ARGS=()
  [ -n "$HOST_HEADER" ] && EXTRA_ARGS+=("-host" "$HOST_HEADER")
  [ -n "$RESOLVE_ADDR" ] && EXTRA_ARGS+=("-resolve" "$RESOLVE_ADDR")
  [ "$INSECURE_TLS" = "true" ] && EXTRA_ARGS+=("-insecure")

  TMP_LOAD="$(mktemp)"
  TMP_API_B="$(mktemp)"
  TMP_API_A="$(mktemp)"
  TMP_DB_B="$(mktemp)"
  TMP_DB_A="$(mktemp)"

  # Warmup FIRST (outside cgroup measurement window!)
  if [ -n "$LOADGEN_SSH" ]; then
    ssh "$LOADGEN_SSH" "$LOADGEN_BIN" -url "$TARGET_URL" -scenario "$sc" -concurrency "$CONC" -warmup 0s -duration "$WARMUP" "${EXTRA_ARGS[@]}" >/dev/null
  else
    "$LOADGEN_BIN" -url "$TARGET_URL" -scenario "$sc" -concurrency "$CONC" -warmup 0s -duration "$WARMUP" "${EXTRA_ARGS[@]}" >/dev/null
  fi

  # Snapshot BEFORE
  snapshot_cgroup "app=manybench-api" "$TMP_API_B"
  if [ "$DB_DRIVER" = "postgres" ] || [ "$DB_DRIVER" = "mysql" ] || [ "$DB_DRIVER" = "mongodb" ]; then
    snapshot_cgroup "app=${DB_DRIVER}" "$TMP_DB_B"
  fi

  # Measured run (warmup=0s because warmup just completed!)
  if [ -n "$LOADGEN_SSH" ]; then
    ssh "$LOADGEN_SSH" "$LOADGEN_BIN" -url "$TARGET_URL" -scenario "$sc" -concurrency "$CONC" -warmup 0s -duration "$DUR" "${EXTRA_ARGS[@]}" > "$TMP_LOAD"
  else
    "$LOADGEN_BIN" -url "$TARGET_URL" -scenario "$sc" -concurrency "$CONC" -warmup 0s -duration "$DUR" "${EXTRA_ARGS[@]}" > "$TMP_LOAD"
  fi

  # Snapshot AFTER
  snapshot_cgroup "app=manybench-api" "$TMP_API_A"
  if [ "$DB_DRIVER" = "postgres" ] || [ "$DB_DRIVER" = "mysql" ] || [ "$DB_DRIVER" = "mongodb" ]; then
    snapshot_cgroup "app=${DB_DRIVER}" "$TMP_DB_A"
    DB_B_ARG="$TMP_DB_B"
    DB_A_ARG="$TMP_DB_A"
  else
    DB_B_ARG="none"
    DB_A_ARG="none"
  fi

  META_JSON=$(printf '{"stack":"%s","db":"%s","net":"%s","cpu_limit":"%s","label":"%s"}' "$STACK" "$DB_DRIVER" "$NET_MODE" "$CPU_LIMIT" "$LABEL")
  python3 "${SCRIPT_DIR}/combine-metrics.py" "$TMP_LOAD" "$TMP_API_B" "$TMP_API_A" "$DB_B_ARG" "$DB_A_ARG" "${OUT_DIR}/${sc}.json" "$META_JSON"

  rm -f "$TMP_LOAD" "$TMP_API_B" "$TMP_API_A" "$TMP_DB_B" "$TMP_DB_A"

  if [ "$sc" = "image_upload" ]; then
    cleanup_uploads
  fi
done

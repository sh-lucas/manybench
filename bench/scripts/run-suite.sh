#!/usr/bin/env bash
set -euo pipefail

# Runs the 8-scenario benchmark suite in read-only-first order with exact
# cgroup v2 telemetry (API, DB sidecar, and shared Pod quota) and zero SSH
# dilution on loopback runs.
#
# Required env vars:
#   STACK          e.g. go-stdlib
#   DB_DRIVER      sqlite | postgres | mysql | mongodb
#   NET_MODE       loopback | loopback-tls | tailscale | wan-cf
#   CPU_LIMIT      e.g. 1000m or 500m
#   TARGET_URL     e.g. http://10.43.x.x:8080 or https://bench.sh-lucas.dev
#   LOADGEN_BIN    path to loadgen binary on the generator host
# Optional env vars:
#   DB_MODE        durable | async | tls | batch (default durable)
#   SHARED_POD     "true" (default) when DB runs as sidecar in manybench-api pod
#   LOADGEN_SSH    if set (e.g. "oracle"), run loadgen via ssh on that host
#   ORACLE_SSH     ssh target for K3s node cgroup snapshots (default "oracle", or "local")
#   CGSNAP_BIN     path to cgsnap binary on oracle (default /tmp/manybench/cgsnap)
#   HOST_HEADER    optional Host header for loadgen
#   RESOLVE_ADDR   optional dial override
#   INSECURE_TLS   "true" to pass -insecure to loadgen
#   RUN_LABEL      custom label (default ${STACK}_${DB_DRIVER}[_${DB_MODE}]_${NET_MODE}_${CPU_LIMIT})
#   OUT_DIR        output directory (default results/raw/<label>)
#   SCENARIOS      space-separated list (default: read-only first, writes after, uploads last)
#   DURATION       duration per scenario (default 15s)
#   WARMUP         warmup per scenario (default 5s)

STACK="${STACK:?STACK required}"
DB_DRIVER="${DB_DRIVER:?DB_DRIVER required}"
DB_MODE="${DB_MODE:-durable}"
NET_MODE="${NET_MODE:?NET_MODE required}"
CPU_LIMIT="${CPU_LIMIT:-1000m}"
SHARED_POD="${SHARED_POD:-true}"
TARGET_URL="${TARGET_URL:?TARGET_URL required}"
LOADGEN_BIN="${LOADGEN_BIN:?LOADGEN_BIN required}"
LOADGEN_SSH="${LOADGEN_SSH:-}"
ORACLE_SSH="${ORACLE_SSH:-oracle}"
CGSNAP_BIN="${CGSNAP_BIN:-/tmp/manybench/cgsnap}"
HOST_HEADER="${HOST_HEADER:-}"
RESOLVE_ADDR="${RESOLVE_ADDR:-}"
INSECURE_TLS="${INSECURE_TLS:-false}"
DURATION="${DURATION:-15s}"
WARMUP="${WARMUP:-5s}"

# Read-only scenarios run FIRST (clean seeded DB), writes AFTER, uploads LAST (no page cache leak).
SCENARIOS="${SCENARIOS:-crud_read fts_search join_report csv_export crud_write tx_orders io_in_tx image_upload}"

if [ -n "${RUN_LABEL:-}" ]; then
  LABEL="$RUN_LABEL"
elif [ "$DB_MODE" != "durable" ]; then
  LABEL="${STACK}_${DB_DRIVER}-${DB_MODE}_${NET_MODE}_${CPU_LIMIT}"
else
  LABEL="${STACK}_${DB_DRIVER}_${NET_MODE}_${CPU_LIMIT}"
fi

OUT_DIR="${OUT_DIR:-results/raw/${LABEL}}"
mkdir -p "$OUT_DIR"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

cleanup_uploads() {
  if [ "$ORACLE_SSH" = "local" ]; then
    k3s kubectl -n manybench exec deploy/manybench-api -c api -- sh -c 'rm -rf /data/uploads/* 2>/dev/null || true' >/dev/null 2>&1 || true
  else
    ssh "$ORACLE_SSH" "k3s kubectl -n manybench exec deploy/manybench-api -c api -- sh -c 'rm -rf /data/uploads/* 2>/dev/null || true'" >/dev/null 2>&1 || true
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

echo "=== Running suite: ${LABEL} (target=${TARGET_URL}, shared_pod=${SHARED_POD}, db_mode=${DB_MODE}) ==="

for sc in $SCENARIOS; do
  CONC="$(concurrency_for "$sc")"
  DUR="$(duration_for "$sc")"

  EXTRA_ARGS=""
  [ -n "$HOST_HEADER" ] && EXTRA_ARGS+=" -host '$HOST_HEADER'"
  [ -n "$RESOLVE_ADDR" ] && EXTRA_ARGS+=" -resolve '$RESOLVE_ADDR'"
  [ "$INSECURE_TLS" = "true" ] && EXTRA_ARGS+=" -insecure"

  TMP_LOAD="$(mktemp)"
  TMP_SNAP_B="$(mktemp)"
  TMP_SNAP_A="$(mktemp)"

  # Fast path: loadgen and cgsnap both run on ORACLE_SSH in ONE single SSH
  # invocation so window_sec matches duration_sec with <150ms overhead!
  if [ "$LOADGEN_SSH" = "$ORACLE_SSH" ] && [ "$ORACLE_SSH" != "local" ]; then
    REMOTE_PREFIX="/tmp/manybench/run_${sc}_$$"
    ssh "$ORACLE_SSH" "set -euo pipefail
      ${LOADGEN_BIN} -url '${TARGET_URL}' -scenario '${sc}' -concurrency ${CONC} -warmup 0s -duration '${WARMUP}' ${EXTRA_ARGS} >/dev/null
      ${CGSNAP_BIN} -ns manybench -selector app=manybench-api -all > '${REMOTE_PREFIX}_b.json'
      ${LOADGEN_BIN} -url '${TARGET_URL}' -scenario '${sc}' -concurrency ${CONC} -warmup 0s -duration '${DUR}' ${EXTRA_ARGS} > '${REMOTE_PREFIX}_load.json'
      ${CGSNAP_BIN} -ns manybench -selector app=manybench-api -all > '${REMOTE_PREFIX}_a.json'
    "
    scp -q "${ORACLE_SSH}:${REMOTE_PREFIX}_load.json" "$TMP_LOAD"
    scp -q "${ORACLE_SSH}:${REMOTE_PREFIX}_b.json" "$TMP_SNAP_B"
    scp -q "${ORACLE_SSH}:${REMOTE_PREFIX}_a.json" "$TMP_SNAP_A"
    ssh "$ORACLE_SSH" "rm -f '${REMOTE_PREFIX}_load.json' '${REMOTE_PREFIX}_b.json' '${REMOTE_PREFIX}_a.json'"
  else
    # Separate generator host (e.g., local Tailscale)
    if [ -n "$LOADGEN_SSH" ]; then
      ssh "$LOADGEN_SSH" "${LOADGEN_BIN} -url '${TARGET_URL}' -scenario '${sc}' -concurrency ${CONC} -warmup 0s -duration '${WARMUP}' ${EXTRA_ARGS}" >/dev/null
    else
      eval "${LOADGEN_BIN} -url '${TARGET_URL}' -scenario '${sc}' -concurrency ${CONC} -warmup 0s -duration '${WARMUP}' ${EXTRA_ARGS}" >/dev/null
    fi

    ssh "$ORACLE_SSH" "${CGSNAP_BIN} -ns manybench -selector app=manybench-api -all" > "$TMP_SNAP_B"

    if [ -n "$LOADGEN_SSH" ]; then
      ssh "$LOADGEN_SSH" "${LOADGEN_BIN} -url '${TARGET_URL}' -scenario '${sc}' -concurrency ${CONC} -warmup 0s -duration '${DUR}' ${EXTRA_ARGS}" > "$TMP_LOAD"
    else
      eval "${LOADGEN_BIN} -url '${TARGET_URL}' -scenario '${sc}' -concurrency ${CONC} -warmup 0s -duration '${DUR}' ${EXTRA_ARGS}" > "$TMP_LOAD"
    fi

    ssh "$ORACLE_SSH" "${CGSNAP_BIN} -ns manybench -selector app=manybench-api -all" > "$TMP_SNAP_A"
  fi

  META_JSON=$(printf '{"stack":"%s","db":"%s","db_mode":"%s","net":"%s","cpu_limit":"%s","shared_pod":%s,"label":"%s"}' \
    "$STACK" "$DB_DRIVER" "$DB_MODE" "$NET_MODE" "$CPU_LIMIT" "$SHARED_POD" "$LABEL")

  DB_ARG="none"
  if [ "$SHARED_POD" = "true" ]; then
    DB_ARG="shared"
  fi
  python3 "${SCRIPT_DIR}/combine-metrics.py" "$TMP_LOAD" "$TMP_SNAP_B" "$TMP_SNAP_A" "$DB_ARG" "$DB_ARG" "${OUT_DIR}/${sc}.json" "$META_JSON"

  rm -f "$TMP_LOAD" "$TMP_SNAP_B" "$TMP_SNAP_A"

  if [ "$sc" = "image_upload" ]; then
    cleanup_uploads
  fi
done

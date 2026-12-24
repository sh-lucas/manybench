#!/usr/bin/env bash
set -euo pipefail

# Runs the v3 11-scenario benchmark suite in clean-DB-first order with exact
# cgroup v2 telemetry for BOTH shared sidecar Pods AND 2-Pod isolated DB setups.
#
# Required env vars:
#   STACK          e.g. go-stdlib
#   DB_DRIVER      sqlite | postgres | mysql | mongodb
#   NET_MODE       loopback | k8s-pod | k8s-gke-sim | loopback-tls | wan-cf
#   CPU_LIMIT      e.g. 1000m, 500m, or 500m+500m
#   TARGET_URL     e.g. http://10.43.x.x:8080 or https://bench.sh-lucas.dev
#   LOADGEN_BIN    path to loadgen binary on the generator host
# Optional env vars:
#   DB_MODE        durable | async | full | batch | batch-full | tls (default durable)
#   TOPOLOGY       sidecar | k8s-pod | k8s-gke-sim (default sidecar)
#   SHARED_POD     "true" (sidecar/sqlite) or "false" (separate manybench-db Pod)
#   LOADGEN_SSH    if set (e.g. "oracle"), run loadgen via ssh on that host
#   ORACLE_SSH     ssh target for K3s node cgroup snapshots (default "oracle", or "local")
#   CGSNAP_BIN     path to cgsnap binary on oracle (default /tmp/manybench/cgsnap)
#   HOST_HEADER    optional Host header for loadgen
#   RESOLVE_ADDR   optional dial override
#   INSECURE_TLS   "true" to pass -insecure to loadgen
#   RUN_LABEL      custom label
#   OUT_DIR        output directory (default results/raw/<label>)
#   SCENARIOS      space-separated list (default: read-only first, mixed_workload on clean DB, writes after, uploads last)
#   DURATION       duration per standard scenario (default 12s)
#   MIXED_DURATION duration for mixed_workload (default 30s)
#   WARMUP         warmup per scenario (default 3s)
#   MIXED_WARMUP   warmup for mixed_workload (default 5s)

STACK="${STACK:?STACK required}"
DB_DRIVER="${DB_DRIVER:?DB_DRIVER required}"
DB_MODE="${DB_MODE:-durable}"
TOPOLOGY="${TOPOLOGY:-sidecar}"
NET_MODE="${NET_MODE:?NET_MODE required}"
CPU_LIMIT="${CPU_LIMIT:-1000m}"
if [ -z "${SHARED_POD:-}" ]; then
  if [ "$TOPOLOGY" = "sidecar" ]; then
    SHARED_POD="true"
  else
    SHARED_POD="false"
  fi
fi
TARGET_URL="${TARGET_URL:?TARGET_URL required}"
LOADGEN_BIN="${LOADGEN_BIN:?LOADGEN_BIN required}"
LOADGEN_SSH="${LOADGEN_SSH:-}"
ORACLE_SSH="${ORACLE_SSH:-oracle}"
CGSNAP_BIN="${CGSNAP_BIN:-/tmp/manybench/cgsnap}"
HOST_HEADER="${HOST_HEADER:-}"
RESOLVE_ADDR="${RESOLVE_ADDR:-}"
INSECURE_TLS="${INSECURE_TLS:-false}"
DURATION_EXPLICIT="${DURATION:+true}"
DURATION="${DURATION:-12s}"
MIXED_DURATION="${MIXED_DURATION:-30s}"
WARMUP="${WARMUP:-3s}"
MIXED_WARMUP="${MIXED_WARMUP:-5s}"

LOCAL_TMP_FILES=()
ACTIVE_REMOTE_PREFIX=""

cleanup_tmp() {
  if [ "${#LOCAL_TMP_FILES[@]}" -gt 0 ]; then
    rm -f "${LOCAL_TMP_FILES[@]}" 2>/dev/null || true
  fi
  if [ -n "${ACTIVE_REMOTE_PREFIX:-}" ] && [ "$ORACLE_SSH" != "local" ]; then
    ssh "$ORACLE_SSH" "rm -f $(printf '%q ' "${ACTIVE_REMOTE_PREFIX}_load.json" "${ACTIVE_REMOTE_PREFIX}_b.json" "${ACTIVE_REMOTE_PREFIX}_a.json" "${ACTIVE_REMOTE_PREFIX}_dbb.json" "${ACTIVE_REMOTE_PREFIX}_dba.json")" 2>/dev/null || true
  fi
}
trap cleanup_tmp EXIT

# Clean-DB read-only scenarios FIRST, then mixed_workload on the exact clean 65,050-row DB,
# then pure write scenarios, uploads last.
SCENARIOS="${SCENARIOS:-crud_read fts_search join_report analytics_report top_products csv_export mixed_workload crud_write tx_orders io_in_tx image_upload}"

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
    crud_read)        echo 32 ;;
    crud_write)       echo 16 ;;
    fts_search)       echo 24 ;;
    tx_orders)        echo 24 ;;
    join_report)      echo 16 ;;
    analytics_report) echo 16 ;;
    top_products)     echo 16 ;;
    csv_export)       echo 4 ;;
    image_upload)     echo 8 ;;
    io_in_tx)         echo 24 ;;
    mixed_workload)   echo 32 ;;
    *)                echo 16 ;;
  esac
}

duration_for() {
  case "$1" in
    csv_export)
      if [ "${DURATION_EXPLICIT:-}" = "true" ]; then
        echo "$DURATION"
      else
        echo 20s
      fi
      ;;
    mixed_workload) echo "$MIXED_DURATION" ;;
    *)              echo "$DURATION" ;;
  esac
}

warmup_for() {
  case "$1" in
    mixed_workload) echo "$MIXED_WARMUP" ;;
    *)              echo "$WARMUP" ;;
  esac
}

run_cgsnap() {
  if [ "$ORACLE_SSH" = "local" ]; then
    "$CGSNAP_BIN" "$@"
  else
    local cmd
    printf -v cmd '%q ' "$CGSNAP_BIN" "$@"
    ssh "$ORACLE_SSH" "$cmd"
  fi
}

echo "=== Running suite: ${LABEL} (target=${TARGET_URL}, topology=${TOPOLOGY}, shared_pod=${SHARED_POD}, db_mode=${DB_MODE}) ==="

for sc in $SCENARIOS; do
  CONC="$(concurrency_for "$sc")"
  DUR="$(duration_for "$sc")"
  WRM="$(warmup_for "$sc")"

  EXTRA_ARR=()
  [ -n "$HOST_HEADER" ] && EXTRA_ARR+=(-host "$HOST_HEADER")
  [ -n "$RESOLVE_ADDR" ] && EXTRA_ARR+=(-resolve "$RESOLVE_ADDR")
  [ "$INSECURE_TLS" = "true" ] && EXTRA_ARR+=(-insecure)

  TMP_LOAD="$(mktemp)"
  TMP_SNAP_B="$(mktemp)"
  TMP_SNAP_A="$(mktemp)"
  TMP_DB_B="$(mktemp)"
  TMP_DB_A="$(mktemp)"
  LOCAL_TMP_FILES=("$TMP_LOAD" "$TMP_SNAP_B" "$TMP_SNAP_A" "$TMP_DB_B" "$TMP_DB_A")

  if [ "$LOADGEN_SSH" = "$ORACLE_SSH" ] && [ "$ORACLE_SSH" != "local" ]; then
    REMOTE_PREFIX="/tmp/manybench/run_${sc}_$$"
    ACTIVE_REMOTE_PREFIX="$REMOTE_PREFIX"
    if [ "$SHARED_POD" = "true" ]; then
      BEFORE_CMD="$(printf '%q ' "$CGSNAP_BIN" -ns manybench -selector app=manybench-api -all)> $(printf '%q' "${REMOTE_PREFIX}_b.json")"
      AFTER_CMD="$(printf '%q ' "$CGSNAP_BIN" -ns manybench -selector app=manybench-api -all)> $(printf '%q' "${REMOTE_PREFIX}_a.json")"
      DB_B_ARG="shared"
      DB_A_ARG="shared"
    else
      BEFORE_CMD="$(printf '%q ' "$CGSNAP_BIN" -ns manybench -selector app=manybench-api -container api)> $(printf '%q' "${REMOTE_PREFIX}_b.json") && $(printf '%q ' "$CGSNAP_BIN" -ns manybench -selector app=manybench-db -container db)> $(printf '%q' "${REMOTE_PREFIX}_dbb.json")"
      AFTER_CMD="$(printf '%q ' "$CGSNAP_BIN" -ns manybench -selector app=manybench-api -container api)> $(printf '%q' "${REMOTE_PREFIX}_a.json") && $(printf '%q ' "$CGSNAP_BIN" -ns manybench -selector app=manybench-db -container db)> $(printf '%q' "${REMOTE_PREFIX}_dba.json")"
      DB_B_ARG="$TMP_DB_B"
      DB_A_ARG="$TMP_DB_A"
    fi
    LOAD_ARGS=("$LOADGEN_BIN" -url "$TARGET_URL" -scenario "$sc" -concurrency "$CONC" -warmup "$WRM" -duration "$DUR" -before-cmd "$BEFORE_CMD" -after-cmd "$AFTER_CMD" ${EXTRA_ARR[@]+"${EXTRA_ARR[@]}"})
    printf -v REMOTE_CMD '%q ' "${LOAD_ARGS[@]}"
    ssh "$ORACLE_SSH" "set -euo pipefail; ${REMOTE_CMD}> $(printf '%q' "${REMOTE_PREFIX}_load.json")"
    scp -q "${ORACLE_SSH}:${REMOTE_PREFIX}_load.json" "$TMP_LOAD"
    scp -q "${ORACLE_SSH}:${REMOTE_PREFIX}_b.json" "$TMP_SNAP_B"
    scp -q "${ORACLE_SSH}:${REMOTE_PREFIX}_a.json" "$TMP_SNAP_A"
    if [ "$SHARED_POD" != "true" ]; then
      scp -q "${ORACLE_SSH}:${REMOTE_PREFIX}_dbb.json" "$TMP_DB_B"
      scp -q "${ORACLE_SSH}:${REMOTE_PREFIX}_dba.json" "$TMP_DB_A"
    fi
    ssh "$ORACLE_SSH" "rm -f $(printf '%q ' "${REMOTE_PREFIX}_load.json" "${REMOTE_PREFIX}_b.json" "${REMOTE_PREFIX}_a.json" "${REMOTE_PREFIX}_dbb.json" "${REMOTE_PREFIX}_dba.json")"
    ACTIVE_REMOTE_PREFIX=""
  elif [ "$ORACLE_SSH" = "local" ] && [ -z "$LOADGEN_SSH" ]; then
    if [ "$SHARED_POD" = "true" ]; then
      BEFORE_CMD="$(printf '%q ' "$CGSNAP_BIN" -ns manybench -selector app=manybench-api -all)> $(printf '%q' "$TMP_SNAP_B")"
      AFTER_CMD="$(printf '%q ' "$CGSNAP_BIN" -ns manybench -selector app=manybench-api -all)> $(printf '%q' "$TMP_SNAP_A")"
      DB_B_ARG="shared"
      DB_A_ARG="shared"
    else
      BEFORE_CMD="$(printf '%q ' "$CGSNAP_BIN" -ns manybench -selector app=manybench-api -container api)> $(printf '%q' "$TMP_SNAP_B") && $(printf '%q ' "$CGSNAP_BIN" -ns manybench -selector app=manybench-db -container db)> $(printf '%q' "$TMP_DB_B")"
      AFTER_CMD="$(printf '%q ' "$CGSNAP_BIN" -ns manybench -selector app=manybench-api -container api)> $(printf '%q' "$TMP_SNAP_A") && $(printf '%q ' "$CGSNAP_BIN" -ns manybench -selector app=manybench-db -container db)> $(printf '%q' "$TMP_DB_A")"
      DB_B_ARG="$TMP_DB_B"
      DB_A_ARG="$TMP_DB_A"
    fi
    "$LOADGEN_BIN" -url "$TARGET_URL" -scenario "$sc" -concurrency "$CONC" -warmup "$WRM" -duration "$DUR" \
      -before-cmd "$BEFORE_CMD" -after-cmd "$AFTER_CMD" ${EXTRA_ARR[@]+"${EXTRA_ARR[@]}"} > "$TMP_LOAD"
  elif [ -z "$LOADGEN_SSH" ]; then
    # Local loadgen targeting remote K3s node: still single-process loadgen with SSH cgsnap hooks.
    if [ "$SHARED_POD" = "true" ]; then
      printf -v SNAP_API_CMD '%q ' "$CGSNAP_BIN" -ns manybench -selector app=manybench-api -all
      BEFORE_CMD="$(printf '%q ' ssh "$ORACLE_SSH" "$SNAP_API_CMD")> $(printf '%q' "$TMP_SNAP_B")"
      AFTER_CMD="$(printf '%q ' ssh "$ORACLE_SSH" "$SNAP_API_CMD")> $(printf '%q' "$TMP_SNAP_A")"
      DB_B_ARG="shared"
      DB_A_ARG="shared"
    else
      printf -v SNAP_API_CMD '%q ' "$CGSNAP_BIN" -ns manybench -selector app=manybench-api -container api
      printf -v SNAP_DB_CMD '%q ' "$CGSNAP_BIN" -ns manybench -selector app=manybench-db -container db
      BEFORE_CMD="$(printf '%q ' ssh "$ORACLE_SSH" "$SNAP_API_CMD")> $(printf '%q' "$TMP_SNAP_B") && $(printf '%q ' ssh "$ORACLE_SSH" "$SNAP_DB_CMD")> $(printf '%q' "$TMP_DB_B")"
      AFTER_CMD="$(printf '%q ' ssh "$ORACLE_SSH" "$SNAP_API_CMD")> $(printf '%q' "$TMP_SNAP_A") && $(printf '%q ' ssh "$ORACLE_SSH" "$SNAP_DB_CMD")> $(printf '%q' "$TMP_DB_A")"
      DB_B_ARG="$TMP_DB_B"
      DB_A_ARG="$TMP_DB_A"
    fi
    "$LOADGEN_BIN" -url "$TARGET_URL" -scenario "$sc" -concurrency "$CONC" -warmup "$WRM" -duration "$DUR" \
      -before-cmd "$BEFORE_CMD" -after-cmd "$AFTER_CMD" ${EXTRA_ARR[@]+"${EXTRA_ARR[@]}"} > "$TMP_LOAD"
  else
    # Fallback when LOADGEN_SSH != ORACLE_SSH (two distinct hosts)
    WARM_ARGS=("$LOADGEN_BIN" -url "$TARGET_URL" -scenario "$sc" -concurrency "$CONC" -warmup 0s -duration "$WRM" ${EXTRA_ARR[@]+"${EXTRA_ARR[@]}"})
    printf -v WARM_CMD '%q ' "${WARM_ARGS[@]}"
    ssh "$LOADGEN_SSH" "$WARM_CMD" >/dev/null

    if [ "$SHARED_POD" = "true" ]; then
      run_cgsnap -ns manybench -selector app=manybench-api -all > "$TMP_SNAP_B"
      DB_B_ARG="shared"
      DB_A_ARG="shared"
    else
      run_cgsnap -ns manybench -selector app=manybench-api -container api > "$TMP_SNAP_B"
      run_cgsnap -ns manybench -selector app=manybench-db -container db > "$TMP_DB_B"
      DB_B_ARG="$TMP_DB_B"
      DB_A_ARG="$TMP_DB_A"
    fi

    MEAS_ARGS=("$LOADGEN_BIN" -url "$TARGET_URL" -scenario "$sc" -concurrency "$CONC" -warmup 0s -duration "$DUR" ${EXTRA_ARR[@]+"${EXTRA_ARR[@]}"})
    printf -v MEAS_CMD '%q ' "${MEAS_ARGS[@]}"
    ssh "$LOADGEN_SSH" "$MEAS_CMD" > "$TMP_LOAD"

    if [ "$SHARED_POD" = "true" ]; then
      run_cgsnap -ns manybench -selector app=manybench-api -all > "$TMP_SNAP_A"
    else
      run_cgsnap -ns manybench -selector app=manybench-api -container api > "$TMP_SNAP_A"
      run_cgsnap -ns manybench -selector app=manybench-db -container db > "$TMP_DB_A"
    fi
  fi

  META_JSON=$(printf '{"stack":"%s","db":"%s","db_mode":"%s","topology":"%s","net":"%s","cpu_limit":"%s","shared_pod":%s,"label":"%s"}' \
    "$STACK" "$DB_DRIVER" "$DB_MODE" "$TOPOLOGY" "$NET_MODE" "$CPU_LIMIT" "$SHARED_POD" "$LABEL")

  python3 "${SCRIPT_DIR}/combine-metrics.py" "$TMP_LOAD" "$TMP_SNAP_B" "$TMP_SNAP_A" "$DB_B_ARG" "$DB_A_ARG" "${OUT_DIR}/${sc}.json" "$META_JSON"

  rm -f "$TMP_LOAD" "$TMP_SNAP_B" "$TMP_SNAP_A" "$TMP_DB_B" "$TMP_DB_A"
  LOCAL_TMP_FILES=()

  if [ "$sc" = "image_upload" ]; then
    cleanup_uploads
  fi
done

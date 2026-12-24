#!/usr/bin/env bash
set -Eeuo pipefail

# Local architecture benchmark (rootless podman) that isolates the cost of the
# API <-> DB network from CPU limits and from the load generator:
#
#   - API and DB always share ONE CPU quota (same systemd slice), in every topology,
#     so sidecar vs network differs only by the network path.
#   - The load generator runs on other cores, outside that quota.
#   - Every (config, repetition) gets a freshly seeded DB; order is shuffled per round.
#   - Scenarios of one run share that DB, so keep write-only ones last: rows added by
#     tx_orders make the reports inside mixed_workload slower, punishing faster writers.
#
# On a laptop, run it plugged in: on battery the same config can be ~3x slower.
#
# Usage: run-local.sh <out_dir> <config>...
#   config = <stack>:<db>:<mode>:<net>
#     stack: image mb-local/<stack> (podman build -t mb-local/<stack> apps/<stack>)
#     db:    sqlite | postgres | mysql
#     mode:  sqlite: durable (NORMAL) | full | batch | batch-full ; others: durable | async
#     net:   lo (embedded/sidecar) or an RTT such as 0ms, 0.5ms, 2ms (separate containers)
#
# Env: REPEATS=3 DURATION=5s WARMUP=1s SCENARIOS="crud_read mixed_workload tx_orders"
#      CONCURRENCY=<per scenario> (use 1 to see per-request latency)
#      CPU_QUOTA=100% APP_CPUS=0,2 LOAD_CPUS=4-9 VERIFY=false

OUT="${1:?out_dir}"; shift
[ $# -gt 0 ] || { echo "no configs given" >&2; exit 1; }
REPEATS="${REPEATS:-3}" DURATION="${DURATION:-5s}" WARMUP="${WARMUP:-1s}"
SCENARIOS="${SCENARIOS:-crud_read mixed_workload tx_orders}"
CPU_QUOTA="${CPU_QUOTA:-100%}"
NCPU="$(nproc)"
if [ -z "${APP_CPUS:-}" ]; then
  if [ "$NCPU" -ge 3 ]; then
    APP_CPUS="0,2"
  else
    APP_CPUS="0"
  fi
fi
if [ -z "${LOAD_CPUS:-}" ]; then
  if [ "$NCPU" -ge 10 ]; then
    LOAD_CPUS="4-9"
  elif [ "$NCPU" -ge 5 ]; then
    LOAD_CPUS="4-$((NCPU - 1))"
  elif [ "$NCPU" -eq 4 ]; then
    LOAD_CPUS="1,3"
  elif [ "$NCPU" -ge 2 ]; then
    LOAD_CPUS="1"
  else
    LOAD_CPUS="0"
  fi
fi

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
# On disk, next to the container volumes: on tmpfs SQLite would get free fsyncs.
WORK="$(mktemp -d -p "${XDG_CACHE_HOME:-$HOME/.cache}" manybench.XXXXXX)"
NET=mblocal SLICE=mblocal.slice
mkdir -p "$OUT"

(cd "$ROOT/bench" && CGO_ENABLED=0 go build -o "$WORK/" ./cmd/loadgen ./cmd/seeder ./cmd/verify ./cmd/mock-io)
# The rootless netns resets PATH and remounts /run (NixOS profiles), so pass real paths.
real() { readlink -f "$(command -v "$1")"; }
in_net() { local c; c="$(real "$1")"; shift; podman unshare --rootless-netns "$c" "$@"; }
# In order: a sidecar app lives in the DB's network namespace, so the DB goes last.
down() {
  podman rm -f -v -i -t 1 mblocal-app >/dev/null
  podman rm -f -v -i -t 1 mblocal-db >/dev/null
}
cleanup() {
  down || true
  podman rm -f -t 1 mblocal-mock >/dev/null 2>&1 || true
  podman network rm "$NET" >/dev/null 2>&1 || true
  systemctl --user stop "$SLICE" >/dev/null 2>&1 || true
  podman unshare rm -rf "$WORK"
}
on_battery() { grep -qs Discharging /sys/class/power_supply/BAT*/status; }
if on_battery && [ "${ALLOW_BATTERY:-false}" != true ]; then
  echo "running on battery: CPU limits would distort results (ALLOW_BATTERY=true to force)" >&2; exit 1
fi
trap cleanup EXIT
trap 'echo "FAILED at line $LINENO (${cfg:-setup} rep=${rep:-0})" >&2' ERR
ip_of() { podman inspect -f "{{(index .NetworkSettings.Networks \"$NET\").IPAddress}}" "$1"; }
pin() { podman unshare taskset -acp "${2:-$APP_CPUS}" "$(podman inspect -f '{{.State.Pid}}' "$1")" >/dev/null; }

podman network create --ignore "$NET" >/dev/null
systemctl --user set-property --runtime "$SLICE" CPUQuota="$CPU_QUOTA"
podman run -d --name mblocal-mock --network "$NET" --entrypoint /mock-io \
  -v "$WORK/mock-io:/mock-io:ro" docker.io/library/postgres:17-alpine >/dev/null
pin mblocal-mock "$LOAD_CPUS"
MOCK_IP="$(ip_of mblocal-mock)"

start_db() { # db mode
  local common=(-d --name mblocal-db --network "$NET" --cgroup-parent "$SLICE")
  case "$1" in
    postgres)
      podman run "${common[@]}" -e POSTGRES_USER=manybench -e POSTGRES_PASSWORD=manybench -e POSTGRES_DB=manybench \
        docker.io/library/postgres:17-alpine -c shared_buffers=256MB -c effective_cache_size=512MB -c work_mem=8MB \
        -c random_page_cost=1.5 -c max_parallel_workers_per_gather=0 -c jit=off -c max_connections=150 \
        -c max_wal_size="${PG_MAX_WAL:-64MB}" -c min_wal_size=32MB -c checkpoint_timeout="${PG_CKPT:-30s}" \
        -c synchronous_commit="$([ "$2" = async ] && echo off || echo on)" >/dev/null
      ;;
    mysql)
      local buf="${MYSQL_BUF:-2M}" tmp="${MYSQL_TMP:-16M}"
      podman run "${common[@]}" -e MYSQL_ROOT_PASSWORD=root -e MYSQL_USER=manybench -e MYSQL_PASSWORD=manybench -e MYSQL_DATABASE=manybench \
        docker.io/library/mysql:8.4 --skip-log-bin --performance-schema=OFF --mysqlx=0 --skip-name-resolve \
        --innodb-buffer-pool-size=256M --innodb-redo-log-capacity=64M --innodb-flush-method=O_DIRECT \
        --sort-buffer-size="$buf" --join-buffer-size="$buf" --tmp-table-size="$tmp" --max-heap-table-size="$tmp" \
        --temptable-max-ram=128M --max-connections=150 \
        --innodb-flush-log-at-trx-commit="$([ "$2" = async ] && echo 2 || echo 1)" >/dev/null
      ;;
    *)
      echo "unsupported DB driver in start_db: $1 (expected postgres or mysql)" >&2
      return 1
      ;;
  esac
  pin mblocal-db
}

run_one() { # config rep
  local stack db mode net url app_ip app_net db_ip
  IFS=: read -r stack db mode net <<<"$1"
  down
  local envs=(-e PORT=8080 -e DB_DRIVER="$db" -e DB_TLS=false -e DB_MAX_CONNS=50 -e UPLOAD_DIR=/tmp/uploads
              -e MOCK_IO_URL="http://$MOCK_IP:8081/authorize") vol=()
  if [ "$db" = sqlite ]; then
    app_net="$NET"
    [ -d "$WORK/seed" ] || { mkdir "$WORK/seed"; "$WORK/seeder" -driver sqlite -url "sqlite://$WORK/seed/b.db" -schemas "$ROOT/schemas" 2>/dev/null; }
    podman unshare rm -rf "$WORK/data"; cp -r "$WORK/seed" "$WORK/data"
    vol=(-v "$WORK/data:/data")
    envs+=(-e DATABASE_URL=sqlite:///data/b.db -e SQLITE_READ_CONNS=4)
    case "$mode" in *full) envs+=(-e SQLITE_SYNC_MODE=FULL) ;; esac
    case "$mode" in batch*) envs+=(-e SQLITE_BATCH_TX=true) ;; esac
  else
    start_db "$db" "$mode"
    db_ip="$(ip_of mblocal-db)"
    url="$db://manybench:manybench@$db_ip:$([ "$db" = postgres ] && echo 5432/manybench?sslmode=disable || echo 3306/manybench)"
    local ok=0
    for _ in $(seq 60); do
      if in_net "$WORK/seeder" -driver "$db" -url "$url" -schemas "$ROOT/schemas" >"$WORK/seed.log" 2>&1; then ok=1; break; fi
      sleep 1
    done
    [ "$ok" = 1 ] || { cat "$WORK/seed.log" >&2; return 1; }
    if [ "$net" = lo ]; then
      app_net="container:mblocal-db"; url="${url/$db_ip/127.0.0.1}"
    else
      app_net="$NET"
    fi
    envs+=(-e DATABASE_URL="$url")
  fi
  podman run -d --name mblocal-app --network "$app_net" --cgroup-parent "$SLICE" "${envs[@]}" "${vol[@]}" "mb-local/$stack" >/dev/null
  pin mblocal-app
  if [ "$app_net" = "$NET" ]; then app_ip="$(ip_of mblocal-app)"; else app_ip="$db_ip"; fi
  local target="http://$app_ip:8080" up=0
  for _ in $(seq 60); do in_net curl -sf "$target/health" >/dev/null && { up=1; break; }; sleep 0.3; done
  [ "$up" = 1 ] || { podman logs mblocal-app >&2; return 1; }
  if [ "${VERIFY:-false}" = true ]; then
    in_net "$WORK/verify" -url "$target" | tail -1
    return
  fi
  # All delay goes on DB->API egress towards the API only, so 'net' is the full RTT
  # and client traffic is untouched.
  if [ "$net" != lo ] && [ "$net" != 0ms ]; then
    podman unshare nsenter -n -t "$(podman inspect -f '{{.State.Pid}}' mblocal-db)" \
      "$(real tc)" qdisc add dev eth0 root netem delay "$net" limit 100000
  fi
  local sc c
  for sc in $SCENARIOS; do
    case "$sc" in
      crud_read|mixed_workload) c=32 ;;
      tx_orders|io_in_tx|fts_search) c=24 ;;
      image_upload) c=8 ;;
      csv_export) c=4 ;;
      *) c=16 ;;
    esac
    c="${CONCURRENCY:-$c}"
    in_net taskset -c "$LOAD_CPUS" "$WORK/loadgen" -url "$target" -scenario "$sc" -concurrency "$c" \
      -warmup "$WARMUP" -duration "$DURATION" -out "$OUT/${1//:/_}.$sc.$2.json" >/dev/null
  done
}

for rep in $(seq "$REPEATS"); do
  for cfg in $(shuf -e "$@"); do
    # Called bare on purpose: "run_one || ..." would disable set -e inside it.
    run_one "$cfg" "$rep"
    ! on_battery || [ "${ALLOW_BATTERY:-false}" = true ] || { echo "power lost during $cfg rep=$rep, discard it" >&2; exit 1; }
    echo "ok rep=$rep $cfg"
  done
done

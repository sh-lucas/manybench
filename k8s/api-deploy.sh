#!/usr/bin/env bash
set -euo pipefail

# Render and apply ManyBench Deployment(s) + Service(s) for v3 benchmarks.
#
# Topologies:
#   sidecar     (default) — API + DB sidecar sharing 1.0 vCPU (PodLevelResources) over 127.0.0.1
#   k8s-pod               — 2 isolated Pods (500m API + 500m DB) over K8s Service ClusterIP (plain TCP)
#   k8s-gke-sim           — 2 isolated Pods (500m API + 500m DB) over K8s Service + TLS + tc netem 0.6ms RTT
#
# Usage:
#   ./k8s/api-deploy.sh <stack> <db_driver> [cpu_limit] [mem_limit] [db_mode] [topology]
#
#   stack:     go-stdlib | go-stdlib-cgo | go-gin | rust-poem | rust-poem-rusqlite | node-express | node-nestjs | java-spring | node-express-mongo
#   db_driver: sqlite | postgres | mysql | mongodb
#   cpu_limit: e.g. 1000m (default) or 500m (for sidecar/sqlite; in 2-pod mode, API and DB each get 500m unless overridden)
#   mem_limit: Pod memory limit (auto if empty)
#   db_mode:   durable (default) | async | full (SQLite sync=FULL) | batch (SQLite batch NORMAL) | batch-full (SQLite batch FULL) | tls
#   topology:  sidecar (default) | k8s-pod | k8s-gke-sim

STACK="${1:?stack required}"
DB_DRIVER="${2:?db_driver required (sqlite|postgres|mysql|mongodb)}"
CPU_LIMIT="${3:-1000m}"
MEM_LIMIT="${4:-}"
DB_MODE="${5:-durable}"
TOPOLOGY="${6:-sidecar}"

IMAGE_OWNER="${IMAGE_OWNER:-sh-lucas}"
IMAGE_TAG="${IMAGE_TAG:-latest}"
KUBECTL="${KUBECTL:-k3s kubectl}"
DB_MAX_CONNS="${DB_MAX_CONNS:-50}"
SQLITE_CACHE_KB="${SQLITE_CACHE_KB:-16000}"
SQLITE_CHECKPOINT_INTERVAL_MS="${SQLITE_CHECKPOINT_INTERVAL_MS:-5000}"
SQLITE_READ_CONNS="${SQLITE_READ_CONNS:-4}"
NETEM_DELAY="${NETEM_DELAY:-0.6ms}"
NETEM_JITTER="${NETEM_JITTER:-0ms}"

IMAGE="ghcr.io/${IMAGE_OWNER}/manybench/${STACK}:${IMAGE_TAG}"
SEEDER_IMAGE="ghcr.io/${IMAGE_OWNER}/manybench/seeder:${IMAGE_TAG}"

if [ "$DB_DRIVER" = "sqlite" ] && [ "$TOPOLOGY" != "sidecar" ]; then
  echo "SQLite only supports topology=sidecar (in-process), got ${TOPOLOGY}" >&2
  exit 1
fi

DB_TLS="false"
if [ "$DB_MODE" = "tls" ] || [ "$TOPOLOGY" = "k8s-gke-sim" ]; then
  DB_TLS="true"
fi

SQLITE_SYNC_MODE="NORMAL"
if [ "$DB_MODE" = "full" ] || [ "$DB_MODE" = "batch-full" ]; then
  SQLITE_SYNC_MODE="FULL"
fi

EXTRA_API_ENV=""
if [ "$STACK" = "java-spring" ]; then
  EXTRA_API_ENV+="
            - name: JAVA_TOOL_OPTIONS
              value: \"-Xms320m -Xmx512m -XX:+UseG1GC\""
fi

if [ "$DB_DRIVER" = "sqlite" ]; then
  EXTRA_API_ENV+="
            - name: SQLITE_SYNC_MODE
              value: \"${SQLITE_SYNC_MODE}\"
            - name: SQLITE_CACHE_KB
              value: \"${SQLITE_CACHE_KB}\"
            - name: SQLITE_CHECKPOINT_INTERVAL_MS
              value: \"${SQLITE_CHECKPOINT_INTERVAL_MS}\"
            - name: SQLITE_READ_CONNS
              value: \"${SQLITE_READ_CONNS}\""
  if [ "$DB_MODE" = "batch" ] || [ "$DB_MODE" = "batch-full" ]; then
    EXTRA_API_ENV+="
            - name: SQLITE_BATCH_TX
              value: \"true\"
            - name: SQLITE_BATCH_MAX_SIZE
              value: \"32\"
            - name: SQLITE_BATCH_MAX_WAIT_US
              value: \"1000\""
  fi
fi

# Always clean up any previous deployments cleanly
$KUBECTL -n manybench delete deployment manybench-api manybench-db --ignore-not-found=true --wait=true
$KUBECTL -n manybench delete service manybench-db --ignore-not-found=true

# Build DB-specific server args & URLs
DB_HOST="127.0.0.1"
if [ "$TOPOLOGY" != "sidecar" ]; then
  DB_HOST="manybench-db.manybench.svc.cluster.local"
fi

PG_COMMIT_VAL="on"
if [ "$DB_MODE" = "async" ]; then
  PG_COMMIT_VAL="off"
fi

PG_URL_PARAMS="sslmode=disable"
PG_SSL_ARGS=""
PG_CERT_INIT=""
PG_CERT_MOUNT=""
PG_CERT_VOL=""
if [ "$DB_DRIVER" = "postgres" ] && [ "$DB_TLS" = "true" ]; then
  PG_URL_PARAMS="sslmode=require"
  PG_SSL_ARGS="
            - \"-c\"
            - \"ssl=on\"
            - \"-c\"
            - \"ssl_cert_file=/certs/server.crt\"
            - \"-c\"
            - \"ssl_key_file=/certs/server.key\""
  PG_CERT_INIT=$(cat <<CERTEOF
        - name: gen-certs
          image: alpine:3.21
          command:
            - sh
            - -c
            - |
              apk add --no-cache openssl >/dev/null
              openssl req -new -x509 -days 7 -nodes -text -out /certs/server.crt -keyout /certs/server.key -subj "/CN=${DB_HOST}"
              chown 70:70 /certs/server.key /certs/server.crt
              chmod 600 /certs/server.key
          volumeMounts:
            - name: certs
              mountPath: /certs
CERTEOF
)
  PG_CERT_MOUNT="
            - name: certs
              mountPath: /certs"
  PG_CERT_VOL="
        - name: certs
          emptyDir: {}"
fi

MYSQL_FLUSH_VAL="1"
if [ "$DB_MODE" = "async" ]; then
  MYSQL_FLUSH_VAL="2"
fi
MYSQL_SSL_ARGS=""
if [ "$DB_DRIVER" = "mysql" ] && [ "$DB_TLS" = "true" ]; then
  MYSQL_SSL_ARGS="
            - \"--require-secure-transport=ON\""
fi

case "$DB_DRIVER" in
  sqlite)
    DATABASE_URL="sqlite:///data/manybench.db"
    SEED_URL="${DATABASE_URL}"
    ;;
  postgres)
    DATABASE_URL="postgres://manybench:manybench@${DB_HOST}:5432/manybench?${PG_URL_PARAMS}"
    SEED_URL="${DATABASE_URL}"
    ;;
  mysql)
    DATABASE_URL="mysql://manybench:manybench@${DB_HOST}:3306/manybench"
    if [ "$DB_TLS" = "true" ]; then
      SEED_URL="${DATABASE_URL}?tls=skip-verify"
    else
      SEED_URL="${DATABASE_URL}"
    fi
    ;;
  mongodb)
    DATABASE_URL="mongodb://${DB_HOST}:27017/manybench?replicaSet=rs0"
    SEED_URL="${DATABASE_URL}"
    ;;
  *)
    echo "Unsupported DB_DRIVER: $DB_DRIVER" >&2
    exit 1
    ;;
esac

# Helper blocks for DB containers (shared between sidecar and standalone Deployment)
render_db_container() {
  local is_sidecar="$1"
  local restart_line=""
  local res_block=""
  local port_block=""
  if [ "$is_sidecar" = "true" ]; then
    restart_line="          restartPolicy: Always"
  else
    res_block="          resources:
            requests:
              cpu: \"200m\"
              memory: \"256Mi\"
            limits:
              cpu: \"${DB_POD_CPU}\"
              memory: \"${DB_POD_MEM}\""
  fi

  case "$DB_DRIVER" in
    postgres)
      [ "$is_sidecar" = "false" ] && port_block="          ports:
            - containerPort: 5432"
      cat <<EOF
        - name: db
          image: postgres:17-alpine
${restart_line}
${port_block}
${res_block}
          args:
            - "-c"
            - "shared_buffers=256MB"
            - "-c"
            - "effective_cache_size=512MB"
            - "-c"
            - "work_mem=8MB"
            - "-c"
            - "random_page_cost=1.5"
            - "-c"
            - "max_parallel_workers_per_gather=0"
            - "-c"
            - "jit=off"
            - "-c"
            - "max_connections=150"
            - "-c"
            - "max_wal_size=64MB"
            - "-c"
            - "min_wal_size=32MB"
            - "-c"
            - "checkpoint_timeout=30s"
            - "-c"
            - "synchronous_commit=${PG_COMMIT_VAL}"${PG_SSL_ARGS}
          env:
            - name: POSTGRES_USER
              value: manybench
            - name: POSTGRES_PASSWORD
              value: manybench
            - name: POSTGRES_DB
              value: manybench
          readinessProbe:
            exec:
              command: ["pg_isready", "-h", "127.0.0.1", "-U", "manybench", "-d", "manybench"]
            initialDelaySeconds: 2
            periodSeconds: 2
          volumeMounts:
            - name: dbdata
              mountPath: /var/lib/postgresql/data${PG_CERT_MOUNT}
EOF
      ;;
    mysql)
      [ "$is_sidecar" = "false" ] && port_block="          ports:
            - containerPort: 3306"
      cat <<EOF
        - name: db
          image: mysql:8.4
${restart_line}
${port_block}
${res_block}
          args:
            - "--skip-log-bin"
            - "--performance-schema=OFF"
            - "--mysqlx=0"
            - "--skip-name-resolve"
            - "--innodb-buffer-pool-size=256M"
            - "--innodb-redo-log-capacity=64M"
            - "--innodb-flush-method=O_DIRECT"
            - "--sort-buffer-size=2M"
            - "--join-buffer-size=2M"
            - "--tmp-table-size=16M"
            - "--max-heap-table-size=16M"
            - "--temptable-max-ram=128M"
            - "--max-connections=150"
            - "--innodb-flush-log-at-trx-commit=${MYSQL_FLUSH_VAL}"${MYSQL_SSL_ARGS}
          env:
            - name: MYSQL_ROOT_PASSWORD
              value: manybenchroot
            - name: MYSQL_DATABASE
              value: manybench
            - name: MYSQL_USER
              value: manybench
            - name: MYSQL_PASSWORD
              value: manybench
          readinessProbe:
            exec:
              command: ["mysqladmin", "ping", "-h", "127.0.0.1", "-umanybench", "-pmanybench"]
            initialDelaySeconds: 8
            periodSeconds: 3
          volumeMounts:
            - name: dbdata
              mountPath: /var/lib/mysql
EOF
      ;;
    mongodb)
      [ "$is_sidecar" = "false" ] && port_block="          ports:
            - containerPort: 27017"
      cat <<EOF
        - name: db
          image: mongo:8
${restart_line}
${port_block}
${res_block}
          args:
            - "--replSet"
            - "rs0"
            - "--bind_ip_all"
            - "--wiredTigerCacheSizeGB"
            - "0.35"
          readinessProbe:
            exec:
              command:
                - mongosh
                - --quiet
                - --eval
                - "try { const h = db.hello(); if (h.isWritablePrimary) quit(0); quit(1); } catch(e) { quit(1); }"
            initialDelaySeconds: 3
            periodSeconds: 2
            timeoutSeconds: 5
          lifecycle:
            postStart:
              exec:
                command:
                  - sh
                  - -c
                  - "for i in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20; do mongosh --quiet --eval \"try { rs.status(); } catch(e) { rs.initiate({_id:'rs0', members:[{_id:0, host:'${DB_HOST}:27017'}]}); }\" >/dev/null 2>&1 && break; sleep 1; done"
          volumeMounts:
            - name: dbdata
              mountPath: /data/db
EOF
      ;;
  esac
}

render_seed_init() {
  if [ "$DB_DRIVER" = "sqlite" ]; then
    cat <<EOF
        - name: seed-sqlite
          image: ${SEEDER_IMAGE}
          imagePullPolicy: Always
          args: ["-driver", "sqlite", "-url", "${SEED_URL}", "-reset=true"]
          volumeMounts:
            - name: data
              mountPath: /data
EOF
  elif [ "$DB_DRIVER" = "mongodb" ]; then
    cat <<EOF
        - name: seed-db
          image: ${IMAGE}
          imagePullPolicy: Always
          command: ["node", "dist/seed.js"]
          env:
            - name: DATABASE_URL
              value: "${SEED_URL}"
EOF
  else
    cat <<EOF
        - name: seed-db
          image: ${SEEDER_IMAGE}
          imagePullPolicy: Always
          args: ["-driver", "${DB_DRIVER}", "-url", "${SEED_URL}", "-reset=true"]
EOF
  fi
}

if [ "$TOPOLOGY" = "sidecar" ]; then
  if [ -z "$MEM_LIMIT" ]; then
    if [ "$DB_DRIVER" = "sqlite" ]; then
      MEM_LIMIT="512Mi"
    elif [ "$STACK" = "java-spring" ]; then
      MEM_LIMIT="1792Mi"
    else
      MEM_LIMIT="1536Mi"
    fi
  fi

  EXTRA_VOLUMES=""
  if [ "$DB_DRIVER" != "sqlite" ]; then
    EXTRA_VOLUMES="
        - name: dbdata
          emptyDir: {}${PG_CERT_VOL}"
  fi

  DB_SIDECAR_YAML=""
  if [ "$DB_DRIVER" != "sqlite" ]; then
    DB_SIDECAR_YAML="$(render_db_container true)"
  fi
  SEED_INIT_YAML="$(render_seed_init)"

  cat <<YAML | $KUBECTL apply -f -
apiVersion: apps/v1
kind: Deployment
metadata:
  name: manybench-api
  namespace: manybench
  labels:
    app: manybench-api
    stack: ${STACK}
    db: ${DB_DRIVER}
    db_mode: ${DB_MODE}
    topology: sidecar
spec:
  replicas: 1
  strategy:
    type: Recreate
  selector:
    matchLabels:
      app: manybench-api
  template:
    metadata:
      labels:
        app: manybench-api
        stack: ${STACK}
        db: ${DB_DRIVER}
        db_mode: ${DB_MODE}
        topology: sidecar
    spec:
      resources:
        requests:
          cpu: "200m"
          memory: "256Mi"
        limits:
          cpu: "${CPU_LIMIT}"
          memory: "${MEM_LIMIT}"
      initContainers:
${PG_CERT_INIT}
${DB_SIDECAR_YAML}
${SEED_INIT_YAML}
      containers:
        - name: api
          image: ${IMAGE}
          imagePullPolicy: Always
          ports:
            - containerPort: 8080
          env:
            - name: PORT
              value: "8080"
            - name: DB_DRIVER
              value: "${DB_DRIVER}"
            - name: DATABASE_URL
              value: "${DATABASE_URL}"
            - name: UPLOAD_DIR
              value: "/data/uploads"
            - name: MOCK_IO_URL
              value: "http://mock-io.manybench.svc.cluster.local:8081/authorize"
            - name: DB_MAX_CONNS
              value: "${DB_MAX_CONNS}"
            - name: DB_TLS
              value: "${DB_TLS}"${EXTRA_API_ENV}
          readinessProbe:
            httpGet:
              path: /health
              port: 8080
            initialDelaySeconds: 2
            periodSeconds: 2
            failureThreshold: 60
          volumeMounts:
            - name: data
              mountPath: /data
      volumes:
        - name: data
          emptyDir: {}${EXTRA_VOLUMES}
---
apiVersion: v1
kind: Service
metadata:
  name: manybench-api
  namespace: manybench
spec:
  selector:
    app: manybench-api
  ports:
    - name: http
      port: 8080
      targetPort: 8080
YAML

  $KUBECTL -n manybench rollout status deployment/manybench-api --timeout=300s
  exit 0
fi

# ==================== 2-POD ISOLATED TOPOLOGY (k8s-pod / k8s-gke-sim) ====================
API_POD_CPU="${API_POD_CPU:-500m}"
DB_POD_CPU="${DB_POD_CPU:-500m}"
DB_POD_MEM="${DB_POD_MEM:-1280Mi}"
if [ "$STACK" = "java-spring" ]; then
  API_POD_MEM="${API_POD_MEM:-1024Mi}"
else
  API_POD_MEM="${API_POD_MEM:-512Mi}"
fi

DB_PORT=5432
case "$DB_DRIVER" in
  postgres) DB_PORT=5432 ;;
  mysql)    DB_PORT=3306 ;;
  mongodb)  DB_PORT=27017 ;;
esac

NETEM_INIT=""
if [ "$TOPOLOGY" = "k8s-gke-sim" ]; then
  if [ -z "$NETEM_JITTER" ] || [ "$NETEM_JITTER" = "0ms" ] || [ "$NETEM_JITTER" = "0" ]; then
    NETEM_CMD="tc qdisc replace dev eth0 root netem delay ${NETEM_DELAY} limit 100000"
  else
    NETEM_CMD="tc qdisc replace dev eth0 root netem delay ${NETEM_DELAY} ${NETEM_JITTER} limit 100000"
  fi
  NETEM_INIT=$(cat <<NETEOF
        - name: netem-delay
          image: alpine:3.21
          securityContext:
            capabilities:
              add: ["NET_ADMIN"]
          command:
            - sh
            - -c
            - |
              apk add --no-cache iproute2 >/dev/null
              ${NETEM_CMD}
              tc qdisc show dev eth0
NETEOF
)
fi

DB_SVC_PUBLISH=""
if [ "$DB_DRIVER" = "mongodb" ]; then
  DB_SVC_PUBLISH="
  publishNotReadyAddresses: true"
fi

DB_INIT_BLOCK=""
if [ -n "$PG_CERT_INIT" ] || [ -n "$NETEM_INIT" ]; then
  DB_INIT_BLOCK="      initContainers:
${PG_CERT_INIT}
${NETEM_INIT}"
fi

DB_CONTAINER_YAML="$(render_db_container false)"

cat <<YAML | $KUBECTL apply -f -
apiVersion: apps/v1
kind: Deployment
metadata:
  name: manybench-db
  namespace: manybench
  labels:
    app: manybench-db
    db: ${DB_DRIVER}
    db_mode: ${DB_MODE}
    topology: ${TOPOLOGY}
spec:
  replicas: 1
  strategy:
    type: Recreate
  selector:
    matchLabels:
      app: manybench-db
  template:
    metadata:
      labels:
        app: manybench-db
        db: ${DB_DRIVER}
        db_mode: ${DB_MODE}
        topology: ${TOPOLOGY}
    spec:
${DB_INIT_BLOCK}
      containers:
${DB_CONTAINER_YAML}
      volumes:
        - name: dbdata
          emptyDir: {}${PG_CERT_VOL}
---
apiVersion: v1
kind: Service
metadata:
  name: manybench-db
  namespace: manybench
spec:${DB_SVC_PUBLISH}
  selector:
    app: manybench-db
  ports:
    - name: db
      port: ${DB_PORT}
      targetPort: ${DB_PORT}
YAML

$KUBECTL -n manybench rollout status deployment/manybench-db --timeout=300s

SEED_INIT_YAML="$(render_seed_init)"

cat <<YAML | $KUBECTL apply -f -
apiVersion: apps/v1
kind: Deployment
metadata:
  name: manybench-api
  namespace: manybench
  labels:
    app: manybench-api
    stack: ${STACK}
    db: ${DB_DRIVER}
    db_mode: ${DB_MODE}
    topology: ${TOPOLOGY}
spec:
  replicas: 1
  strategy:
    type: Recreate
  selector:
    matchLabels:
      app: manybench-api
  template:
    metadata:
      labels:
        app: manybench-api
        stack: ${STACK}
        db: ${DB_DRIVER}
        db_mode: ${DB_MODE}
        topology: ${TOPOLOGY}
    spec:
      initContainers:
${SEED_INIT_YAML}
      containers:
        - name: api
          image: ${IMAGE}
          imagePullPolicy: Always
          ports:
            - containerPort: 8080
          resources:
            requests:
              cpu: "200m"
              memory: "128Mi"
            limits:
              cpu: "${API_POD_CPU}"
              memory: "${API_POD_MEM}"
          env:
            - name: PORT
              value: "8080"
            - name: DB_DRIVER
              value: "${DB_DRIVER}"
            - name: DATABASE_URL
              value: "${DATABASE_URL}"
            - name: UPLOAD_DIR
              value: "/data/uploads"
            - name: MOCK_IO_URL
              value: "http://mock-io.manybench.svc.cluster.local:8081/authorize"
            - name: DB_MAX_CONNS
              value: "${DB_MAX_CONNS}"
            - name: DB_TLS
              value: "${DB_TLS}"${EXTRA_API_ENV}
          readinessProbe:
            httpGet:
              path: /health
              port: 8080
            initialDelaySeconds: 2
            periodSeconds: 2
            failureThreshold: 60
          volumeMounts:
            - name: data
              mountPath: /data
      volumes:
        - name: data
          emptyDir: {}
---
apiVersion: v1
kind: Service
metadata:
  name: manybench-api
  namespace: manybench
spec:
  selector:
    app: manybench-api
  ports:
    - name: http
      port: 8080
      targetPort: 8080
YAML

$KUBECTL -n manybench rollout status deployment/manybench-api --timeout=300s

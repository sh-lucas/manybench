#!/usr/bin/env bash
set -euo pipefail

# Render and apply the manybench-api Deployment + Service.
#
# Supports Pod-level shared CPU limits (K8s 1.35 PodLevelResources) + native
# sidecar DB containers so API + DB share the exact same 1.0 vCPU quota AND
# every deploy starts from a freshly seeded 65,050-row database.
#
# Usage:
#   ./k8s/api-deploy.sh <stack> <db_driver> [cpu_limit] [mem_limit] [db_mode]
#
#   stack:     go-stdlib | go-gin | rust-poem | node-express | node-nestjs | java-spring | node-express-mongo
#   db_driver: sqlite | postgres | mysql | mongodb
#   cpu_limit: e.g. 1000m (default) or 500m
#   mem_limit: Pod memory limit (default auto: 512Mi sqlite, 1536Mi ext DB, 1792Mi java-spring)
#   db_mode:   durable (default) | async (PG synchronous_commit=off / MySQL flush=2+sync_binlog=0) | tls (PG ssl=on) | batch (SQLite batch TX)

STACK="${1:?stack required}"
DB_DRIVER="${2:?db_driver required (sqlite|postgres|mysql|mongodb)}"
CPU_LIMIT="${3:-1000m}"
MEM_LIMIT="${4:-}"
DB_MODE="${5:-durable}"

IMAGE_OWNER="${IMAGE_OWNER:-sh-lucas}"
KUBECTL="${KUBECTL:-k3s kubectl}"

IMAGE="ghcr.io/${IMAGE_OWNER}/manybench/${STACK}:latest"
SEEDER_IMAGE="ghcr.io/${IMAGE_OWNER}/manybench/seeder:latest"

if [ -z "$MEM_LIMIT" ]; then
  if [ "$DB_DRIVER" = "sqlite" ]; then
    MEM_LIMIT="512Mi"
  elif [ "$STACK" = "java-spring" ]; then
    MEM_LIMIT="1792Mi"
  else
    MEM_LIMIT="1536Mi"
  fi
fi

EXTRA_API_ENV=""
EXTRA_VOLUMES=""
INIT_CONTAINERS=""

if [ "$STACK" = "java-spring" ]; then
  EXTRA_API_ENV+="
            - name: JAVA_TOOL_OPTIONS
              value: \"-Xms320m -Xmx512m -XX:+UseG1GC\""
fi

case "$DB_DRIVER" in
  sqlite)
    DATABASE_URL="sqlite:///data/manybench.db"
    if [ "$DB_MODE" = "batch" ]; then
      EXTRA_API_ENV+="
            - name: SQLITE_BATCH_TX
              value: \"true\"
            - name: SQLITE_BATCH_MAX_SIZE
              value: \"32\"
            - name: SQLITE_BATCH_MAX_WAIT_US
              value: \"1000\""
    fi
    INIT_CONTAINERS=$(cat <<EOF
      initContainers:
        - name: seed-sqlite
          image: ${SEEDER_IMAGE}
          imagePullPolicy: Always
          args: ["-driver", "sqlite", "-url", "sqlite:///data/manybench.db", "-reset=true"]
          volumeMounts:
            - name: data
              mountPath: /data
EOF
)
    ;;

  postgres)
    PG_SSL_ARGS=""
    PG_COMMIT_VAL="on"
    PG_URL_PARAMS="sslmode=disable"
    PG_CERT_INIT=""
    PG_CERT_MOUNT=""

    if [ "$DB_MODE" = "async" ]; then
      PG_COMMIT_VAL="off"
    elif [ "$DB_MODE" = "tls" ]; then
      PG_URL_PARAMS="sslmode=require"
      PG_SSL_ARGS="
            - \"-c\"
            - \"ssl=on\"
            - \"-c\"
            - \"ssl_cert_file=/certs/server.crt\"
            - \"-c\"
            - \"ssl_key_file=/certs/server.key\""
      PG_CERT_INIT=$(cat <<'CERTEOF'
        - name: gen-certs
          image: alpine:3.21
          command:
            - sh
            - -c
            - |
              apk add --no-cache openssl >/dev/null
              openssl req -new -x509 -days 7 -nodes -text -out /certs/server.crt -keyout /certs/server.key -subj "/CN=localhost"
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
      EXTRA_VOLUMES+="
        - name: certs
          emptyDir: {}"
    fi

    DATABASE_URL="postgres://manybench:manybench@127.0.0.1:5432/manybench?${PG_URL_PARAMS}"
    EXTRA_VOLUMES+="
        - name: dbdata
          emptyDir: {}"

    INIT_CONTAINERS=$(cat <<EOF
      initContainers:
${PG_CERT_INIT}
        - name: db
          image: postgres:17-alpine
          restartPolicy: Always
          args:
            - "-c"
            - "shared_buffers=256MB"
            - "-c"
            - "effective_cache_size=512MB"
            - "-c"
            - "work_mem=8MB"
            - "-c"
            - "max_connections=100"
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
        - name: seed-db
          image: ${SEEDER_IMAGE}
          imagePullPolicy: Always
          args: ["-driver", "postgres", "-url", "${DATABASE_URL}", "-reset=true"]
EOF
)
    ;;

  mysql)
    MYSQL_DURABILITY_ARGS="
            - \"--innodb-flush-log-at-trx-commit=1\""
    if [ "$DB_MODE" = "async" ]; then
      MYSQL_DURABILITY_ARGS="
            - \"--innodb-flush-log-at-trx-commit=2\"
            - \"--sync-binlog=0\""
    fi

    DATABASE_URL="mysql://manybench:manybench@127.0.0.1:3306/manybench"
    EXTRA_VOLUMES+="
        - name: dbdata
          emptyDir: {}"

    INIT_CONTAINERS=$(cat <<EOF
      initContainers:
        - name: db
          image: mysql:8.4
          restartPolicy: Always
          args:
            - "--innodb-buffer-pool-size=256M"
            - "--max-connections=100"${MYSQL_DURABILITY_ARGS}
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
        - name: seed-db
          image: ${SEEDER_IMAGE}
          imagePullPolicy: Always
          args: ["-driver", "mysql", "-url", "${DATABASE_URL}", "-reset=true"]
EOF
)
    ;;

  mongodb)
    DATABASE_URL="mongodb://127.0.0.1:27017/manybench?replicaSet=rs0"
    EXTRA_VOLUMES+="
        - name: dbdata
          emptyDir: {}"

    INIT_CONTAINERS=$(cat <<EOF
      initContainers:
        - name: db
          image: mongo:8
          restartPolicy: Always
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
                  - |
                    for i in $(seq 1 30); do
                      mongosh --quiet --eval "try { rs.status(); } catch(e) { rs.initiate({_id:'rs0', members:[{_id:0, host:'127.0.0.1:27017'}]}); }" >/dev/null 2>&1 && break
                      sleep 1
                    done
          volumeMounts:
            - name: dbdata
              mountPath: /data/db
        - name: seed-db
          image: ${IMAGE}
          imagePullPolicy: Always
          command: ["node", "dist/seed.js"]
          env:
            - name: DATABASE_URL
              value: "${DATABASE_URL}"
EOF
)
    ;;

  *)
    echo "Unsupported DB_DRIVER: $DB_DRIVER" >&2
    exit 1
    ;;
esac

$KUBECTL -n manybench delete deployment manybench-api --ignore-not-found=true --wait=true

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
    spec:
      resources:
        requests:
          cpu: "200m"
          memory: "256Mi"
        limits:
          cpu: "${CPU_LIMIT}"
          memory: "${MEM_LIMIT}"
${INIT_CONTAINERS}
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
              value: "25"${EXTRA_API_ENV}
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

#!/usr/bin/env bash
set -euo pipefail

# Render and apply the manybench-api Deployment + Service.
# Usage: ./k8s/api-deploy.sh <stack> <db_driver> [cpu_limit] [mem_limit] [extra_pg_params]
# Example: ./k8s/api-deploy.sh go-stdlib sqlite 500m 512Mi
# Example: ./k8s/api-deploy.sh java-spring postgres 500m 768Mi

STACK="${1:?stack required (go-stdlib|go-gin|rust-poem|node-express|node-nestjs|java-spring)}"
DB_DRIVER="${2:?db_driver required (sqlite|postgres|mysql)}"
CPU_LIMIT="${3:-500m}"
MEM_LIMIT="${4:-512Mi}"
PG_PARAMS="${5:-sslmode=disable}"
IMAGE_OWNER="${IMAGE_OWNER:-sh-lucas}"
KUBECTL="${KUBECTL:-k3s kubectl}"

IMAGE="ghcr.io/${IMAGE_OWNER}/manybench/${STACK}:latest"
SEEDER_IMAGE="ghcr.io/${IMAGE_OWNER}/manybench/seeder:latest"

case "$DB_DRIVER" in
  sqlite)
    DATABASE_URL="sqlite:///data/manybench.db"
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
    DATABASE_URL="postgres://manybench:manybench@postgres.manybench.svc.cluster.local:5432/manybench?${PG_PARAMS}"
    INIT_CONTAINERS=""
    ;;
  mysql)
    DATABASE_URL="mysql://manybench:manybench@mysql.manybench.svc.cluster.local:3306/manybench"
    INIT_CONTAINERS=""
    ;;
  mongodb)
    DATABASE_URL="mongodb://mongodb.manybench.svc.cluster.local:27017/manybench"
    INIT_CONTAINERS=""
    ;;
  *)
    echo "Unsupported DB_DRIVER: $DB_DRIVER" >&2
    exit 1
    ;;
esac

JAVA_OPTS_ENV=""
if [ "$STACK" = "java-spring" ]; then
  JAVA_OPTS_ENV=$(cat <<EOF
            - name: JAVA_TOOL_OPTIONS
              value: "-XX:MaxRAMPercentage=65.0 -XX:InitialRAMPercentage=40.0 -XX:+UseG1GC"
EOF
)
fi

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
    spec:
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
              value: "25"
${JAVA_OPTS_ENV}
          resources:
            requests:
              cpu: "100m"
              memory: "128Mi"
            limits:
              cpu: "${CPU_LIMIT}"
              memory: "${MEM_LIMIT}"
          readinessProbe:
            httpGet:
              path: /health
              port: 8080
            initialDelaySeconds: 2
            periodSeconds: 2
            failureThreshold: 45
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

$KUBECTL -n manybench rollout status deployment/manybench-api --timeout=180s

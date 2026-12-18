#!/usr/bin/env bash
set -euo pipefail
NS="${1:?namespace required}"
SELECTOR="${2:?label selector required}"
CONTAINER="${3:-}"
CGSNAP="${CGSNAP_BIN:-/tmp/manybench/cgsnap-arm64}"
exec "$CGSNAP" -ns "$NS" -selector "$SELECTOR" -container "$CONTAINER"

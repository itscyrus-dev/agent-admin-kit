#!/bin/sh
set -eu

WEB_PORT="${WEB_PORT:-8080}"
API_PORT="${API_PORT:-4000}"
MODE_LABEL="${DOCKER_MODE_LABEL:-Docker}"
PUBLIC_API_URL="${PUBLIC_API_URL:-http://127.0.0.1:${API_PORT}/api/v1}"

cat <<EOF
============================================================
  Agent Admin Kit (${MODE_LABEL}) is ready!
  Frontend (Web) : http://127.0.0.1:${WEB_PORT}
  Backend  (API) : ${PUBLIC_API_URL}
  Health Check   : ${PUBLIC_API_URL}/health
============================================================
EOF

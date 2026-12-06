#!/bin/sh
set -eu

WEB_PORT="${WEB_PORT:-8080}"
API_PORT="${API_PORT:-4000}"
MODE_LABEL="${DOCKER_MODE_LABEL:-Docker}"

cat <<EOF
============================================================
  Agent Admin Kit (${MODE_LABEL}) is ready!
  Frontend (Web) : http://127.0.0.1:${WEB_PORT}
  Backend  (API) : http://127.0.0.1:${API_PORT}/api/v1
  Health Check   : http://127.0.0.1:${API_PORT}/api/v1/health
  Demo Accounts  : super / admin / viewer (password: 123456)
============================================================
EOF

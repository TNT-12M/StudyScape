#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

if [ -f run/server.pid ]; then
  pid="$(cat run/server.pid 2>/dev/null || true)"
  if [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null; then
    kill "$pid"
    echo "stopped key server (pid $pid)"
  fi
  rm -f run/server.pid
else
  echo "no pid file"
fi

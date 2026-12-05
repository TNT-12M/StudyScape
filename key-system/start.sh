#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
umask 077

mkdir -p data keys logs run

if [ -f run/server.pid ]; then
  old_pid="$(cat run/server.pid 2>/dev/null || true)"
  if [ -n "$old_pid" ] && kill -0 "$old_pid" 2>/dev/null \
     && ps -p "$old_pid" -o args= 2>/dev/null | grep -q 'server.py'; then
    echo "key server already running (pid $old_pid)"
    exit 0
  fi
  rm -f run/server.pid
fi

nohup /usr/bin/python3 server.py >> logs/server.log 2>&1 &
pid=$!
echo "$pid" > run/server.pid
sleep 1

if kill -0 "$pid" 2>/dev/null; then
  echo "key server started (pid $pid) on port ${KEY_SERVER_PORT:-8093}"
else
  echo "key server failed to start" >&2
  tail -n 30 logs/server.log >&2 || true
  rm -f run/server.pid
  exit 1
fi

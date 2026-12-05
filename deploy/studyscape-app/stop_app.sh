#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

if [ -f run/app.pid ]; then
  pid="$(cat run/app.pid 2>/dev/null || true)"
  if [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null; then
    kill "$pid"
    echo "stopped StudyScape app (pid $pid)"
  fi
  rm -f run/app.pid
fi

rm -f runtime/secure/knowledge_actions.php
echo "removed decrypted knowledge module"

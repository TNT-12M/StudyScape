#!/usr/bin/env bash
set -euo pipefail
umask 077
cd "$(dirname "$0")"

mkdir -p runtime/secure runtime/sessions logs run

if [ -f run/app.pid ]; then
  old_pid="$(cat run/app.pid 2>/dev/null || true)"
  if [ -n "$old_pid" ] && kill -0 "$old_pid" 2>/dev/null; then
    echo "StudyScape app already running (pid $old_pid)"
    exit 0
  fi
  rm -f run/app.pid
fi

TOKEN="${1:-}"
if [ -z "$TOKEN" ]; then
  read -r -s -p "3-minute source-decrypt key: " TOKEN
  echo
fi

rm -f runtime/secure/knowledge_actions.php
python3 unlock_source.py "$TOKEN" \
  --blob secure/knowledge_actions.enc \
  --output runtime/secure/knowledge_actions.php \
  --public-key public_key.b64

export PASSWORD_KEY_FILE="$PWD/runtime/ss_password.bin"
export QUESTIONS_DB_PATH="$PWD/data/study_questions.db"

nohup ./php/php -c php.ini -S 0.0.0.0:8082 -t public router.php >> logs/app.log 2>&1 &
pid=$!
echo "$pid" > run/app.pid
sleep 1

if kill -0 "$pid" 2>/dev/null; then
  echo "StudyScape app started (pid $pid): http://192.168.9.126:8082/StudyScape/"
  echo "Source module decrypted to runtime/secure/knowledge_actions.php (0600)."
else
  echo "StudyScape app failed to start" >&2
  tail -n 40 logs/app.log >&2 || true
  rm -f run/app.pid
  exit 1
fi

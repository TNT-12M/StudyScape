#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

mkdir -p runtime/sessions logs
chmod +x php/php 2>/dev/null || true

export PASSWORD_KEY_FILE="$PWD/runtime/ss_password.bin"
export QUESTIONS_DB_PATH="$PWD/data/study_questions.db"

exec ./php/php -c php.ini \
  -d session.save_path="$PWD/runtime/sessions" \
  -d error_log="$PWD/logs/php-error.log" \
  -S 0.0.0.0:8082 -t public router.php

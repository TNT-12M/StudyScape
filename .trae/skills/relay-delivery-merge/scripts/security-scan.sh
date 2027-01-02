#!/usr/bin/env bash
# Heuristic security scan for a StudyScape relay branch diff.
# Prints CANDIDATE added lines (backdoors / exfiltration / dangerous calls / secrets)
# for HUMAN review. Pattern hits are not a verdict; context matters.
# Usage: bash security-scan.sh <base-sha> <target-ref>
set -u

BASE="${1:-}"
TARGET="${2:-}"
if [ -z "$BASE" ] || [ -z "$TARGET" ]; then
  echo "usage: bash security-scan.sh <base-sha> <target-ref>" >&2
  exit 2
fi

ROOT="$(git rev-parse --show-toplevel 2>/dev/null)" || { echo "not a git repo" >&2; exit 2; }
cd "$ROOT" || exit 2

echo "================ RANGE: $BASE..$TARGET ================"
echo "---- commits ----"
git --no-pager log --oneline "$BASE..$TARGET" | head -40
echo
echo "---- changed files (name + status) ----"
git --no-pager diff --name-status "$BASE" "$TARGET" | head -200
echo
echo "---- diffstat ----"
git --no-pager diff --stat "$BASE" "$TARGET" | tail -30
echo

DIFF="$(git --no-pager diff --unified=0 --no-color "$BASE" "$TARGET")"

echo "================ CANDIDATE ADDED LINES (manual review) ================"
printf '%s\n' "$DIFF" | awk '
  /^\+\+\+ / { f=$2; sub(/^b\//,"",f); next }
  /^@@/ { if (match($0,/\+[0-9]+/)) { ln=substr($0,RSTART+1,RLENGTH-1)+0 } next }
  /^\\/ { next }
  /^\+/ {
    txt=substr($0,2)
    line=ln; ln++
    if (txt ~ /^[[:space:]]*$/) next
    low=tolower(txt)

    if ((txt ~ /\$_(GET|POST|REQUEST|COOKIE|FILES)/) && (txt ~ /(eval|assert|system|exec|shell_exec|passthru|proc_open|popen|file_put_contents|fwrite|fopen|include|require|unlink|move_uploaded_file|copy|file_get_contents)/)) {
      if (c_sg < 50) { print "[SUPERGLOBAL->SINK] " f ":" line ": " txt; c_sg++ }
    }
    dyn = 0
    if (txt ~ /(eval[[:space:]]*\(|assert[[:space:]]*\(|create_function[[:space:]]*\(|preg_replace[[:space:]]*\([^,]*['"'"'"][^'"'"']*e[^'"'"']*['"'"'"]|(^|[^a-zA-Z_])(system|shell_exec|passthru|proc_open|popen)[[:space:]]*\()/) dyn = 1
    # bare exec() is a shell sink, but $db->exec() / Class::exec() are SQL/object calls
    if (txt ~ /(^|[^a-zA-Z_])exec[[:space:]]*\(/ && txt !~ /(->|::)[[:space:]]*exec[[:space:]]*\(/) dyn = 1
    if (dyn) {
      if (c_exec < 50) { print "[DYN-EXEC] " f ":" line ": " txt; c_exec++ }
    }
    if (txt ~ /(base64_decode|gzinflate|gzuncompress|str_rot13|hex2bin|convert_uudecode)/) {
      if (c_ob < 40) { print "[OBFUSC/DECODE] " f ":" line ": " txt; c_ob++ }
    }
    if (txt ~ /(fsockopen|pfsockopen|stream_socket_client|curl_init|curl_setopt[[:space:]]*\([^,]+,[[:space:]]*CURLOPT_URL|file_get_contents[[:space:]]*\([[:space:]]*['"'"'"]https?:|fopen[[:space:]]*\([[:space:]]*['"'"'"]https?:|new[[:space:]]+GuzzleHttp|GuzzleHttp\\Client|new[[:space:]]+\\\\?GuzzleHttp)/) {
      if (c_net < 50) { print "[OUTBOUND/HTTP] " f ":" line ": " txt; c_net++ }
    }
    if (txt ~ /(fetch[[:space:]]*\([[:space:]]*['"'"'"]https?:|new[[:space:]]+XMLHttpRequest|\.open[[:space:]]*\([[:space:]]*['"'"'"]?(GET|POST)|new[[:space:]]+WebSocket|sendBeacon[[:space:]]*\()/) {
      if (c_fe < 40) { print "[FRONTEND-NET] " f ":" line ": " txt; c_fe++ }
    }
    if (txt ~ /(move_uploaded_file|file_put_contents[[:space:]]*\([[:space:]]*\$|fwrite[[:space:]]*\([[:space:]]*\$|move_uploaded_file|\$_(FILES))/) {
      if (c_up < 40) { print "[FILE-WRITE/UPLOAD] " f ":" line ": " txt; c_up++ }
    }
    if (low ~ /(password|passwd|pwd|secret|api[_-]?key|access[_-]?key|token|private[_-]?key)[^a-z0-9]/ && low ~ /(=|=>|:)[[:space:]]*['"'"'"][^'"'"'"]{4,}['"'"'"]/) {
      if (c_sec < 40) { print "[HARDCODED-SECRET?] " f ":" line ": " txt; c_sec++ }
    }
    if (txt ~ /-----BEGIN [A-Z ]*PRIVATE KEY-----/) {
      print "[PRIVATE-KEY] " f ":" line ": " txt; c_key++
    }
    if (txt ~ /(eval[[:space:]]*\([[:space:]]*(base64|gzinflate|str_rot13|\$_(GET|POST|REQUEST))|\$_(GET|POST|REQUEST)\[[^]]*\][[:space:]]*\()/) {
      if (c_back < 20) { print "[LIKELY-WEBSHELL] " f ":" line ": " txt; c_back++ }
    }
  }
'

echo
echo "================ URLS / DOMAINS ON ADDED LINES ================"
printf '%s\n' "$DIFF" | grep '^+' | grep -v '^+++' \
  | grep -oE 'https?://[A-Za-z0-9._~:/?#@!$&()*+,;=%-]+' \
  | sed -E 's#(https?://[^/]+).*#\1#' | sort | uniq -c | sort -rn | head -50
echo
echo "---- bare domains / IPs on added lines (candidate outbound targets) ----"
printf '%s\n' "$DIFF" | grep '^+' | grep -v '^+++' \
  | grep -oE '\b([0-9]{1,3}\.){3}[0-9]{1,3}\b|[A-Za-z0-9.-]+\.(cn|com|net|org|io|cc|ai|top|xyz|me|info|ru|tk|ml|ga|cf|gitea\.|github\.com|gitee\.com)[A-Za-z0-9./_-]*' \
  | sort | uniq -c | sort -rn | head -60
echo
echo "================ SENSITIVE TOUCHED FILENAMES ================"
git --no-pager diff --name-only "$BASE" "$TARGET" \
  | grep -E '(^|/)(\.github/workflows/|.*deploy.*|.*nginx.*|\.htaccess|composer\.(json|lock)|package(-lock)?\.json|pnpm-lock\.yaml|\.env|Dockerfile|docker-compose|.*\.sh$|.*\.py$)' \
  | head -60 || echo "(none)"
echo
echo "================ git diff --check ================"
git --no-pager diff --check "$BASE" "$TARGET" | head -30 || true
echo
echo "Scan complete. Hits are candidates only; inspect surrounding code before judging."

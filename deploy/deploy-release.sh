#!/usr/bin/env bash
#
# StudyScape 按 release tag 部署 —— 只部署已发布的版本
#
# 用法:
#   sudo ./deploy/deploy-release.sh v0.2.0
#   sudo ./deploy/deploy-release.sh v0.2.0 --no-build      # 跳过前端构建（只改后端时）
#   sudo ./deploy/deploy-release.sh v0.2.0 --skip-health   # 跳过健康检查（不推荐）
#   sudo ./deploy/deploy-release.sh v0.2.0 --no-backup     # 跳过数据库快照（回滚脚本内部使用）
#
# 可覆盖的环境变量:
#   APP_DIR=/var/www/StudyScape/public   仓库工作目录（nginx root）
#   BACKUP_DIR=/var/backups/studyscape   数据库备份目录
#   BASE_URL=http://127.0.0.1            健康检查用的站点地址
#   SERVICES="php8.3-fpm nginx"          部署后 reload 的服务
#   DB_FILES="exam.db questions.db"      相对 APP_DIR 的数据库文件名
#   NO_BUILD=1 / SKIP_HEALTH=1           与同名参数等价（供 rollback.sh 复用）
#
# 行为: 备份数据库 → checkout tag → 构建前端 → reload 服务 → 健康检查
#       一旦切换代码之后出错，自动回滚到上一个 tag 并 reload，退出码非 0
#
set -euo pipefail

TAG="${1:-}"
[ -n "$TAG" ] || { echo "用法: $0 <tag> [--no-build] [--skip-health] [--no-backup]" >&2; exit 2; }
shift

BUILD="${BUILD:-1}"
HEALTH="${HEALTH:-1}"
BACKUP="${BACKUP:-1}"
for arg in "$@"; do
  case "$arg" in
    --no-build)    BUILD=0 ;;
    --skip-health) HEALTH=0 ;;
    --no-backup)   BACKUP=0 ;;
    -h|--help)     sed -n '2,26p' "$0"; exit 0 ;;
    *) echo "未知参数: $arg" >&2; exit 2 ;;
  esac
done
[ "${NO_BUILD:-0}" = "1" ] && BUILD=0
[ "${SKIP_HEALTH:-0}" = "1" ] && HEALTH=0

APP_DIR="${APP_DIR:-/var/www/StudyScape/public}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/studyscape}"
BASE_URL="${BASE_URL:-http://127.0.0.1}"
SERVICES="${SERVICES:-php8.3-fpm nginx}"
DB_FILES="${DB_FILES:-exam.db questions.db}"
KEEP="${KEEP:-14}"
STATE_FILE="$BACKUP_DIR/.deploy-state"
STAMP="$(date +%F-%H%M%S)"
HEALTH_TRIES="${HEALTH_TRIES:-10}"
HEALTH_SLEEP="${HEALTH_SLEEP:-3}"

# 部署过程的三个状态位，供退出钩子决定是否回滚
CODE_SWITCHED=0
ROLLED_BACK=0
COMPLETED=0

log() { printf '[%s] %s\n' "$(date +%H:%M:%S)" "$*"; }
die() { printf '错误: %s\n' "$*" >&2; exit "${2:-1}"; }

reload_services() {
  for svc in $SERVICES; do
    if command -v systemctl >/dev/null 2>&1; then
      systemctl reload "$svc" 2>/dev/null || systemctl restart "$svc" 2>/dev/null || log "警告: $svc 重启失败"
      log "reload $svc"
    else
      log "无 systemctl，需要手工重启服务: $svc"
    fi
  done
}

restore_previous() {
  [ "$CODE_SWITCHED" = 1 ] || return 0
  [ "$ROLLED_BACK" = 1 ] && return 0
  ROLLED_BACK=1
  if [ -n "${PREV_TAG:-}" ]; then
    log "回滚到上一个 tag: $PREV_TAG"
    git checkout --detach "$PREV_TAG" || log "严重: 回滚 checkout 失败，需人工介入"
  else
    log "没有可用的上一个 tag，回滚到部署前的 HEAD ${CUR_REF:0:8}"
    git checkout --detach "$CUR_REF" || log "严重: 回滚 checkout 失败，需人工介入"
  fi
  reload_services
}

# 任何在切换代码之后的失败（含 die）都会走到这里自动回滚
on_exit() {
  local rc=$?
  if [ "$COMPLETED" != 1 ] && [ "$CODE_SWITCHED" = 1 ] && [ "$rc" != 0 ]; then
    log "部署未完成即退出（exit=$rc），执行自动回滚"
    restore_previous
    log "本次快照前缀 $BACKUP_DIR/*-$STAMP.db，必要时用 rollback.sh --db 恢复"
  fi
  return $rc
}
trap on_exit EXIT

cd "$APP_DIR" 2>/dev/null || die "APP_DIR 不存在: $APP_DIR" 4
[ -d .git ] || die "$APP_DIR 不是 git 仓库" 4

# fetch 失败不阻断（离线或网络抖动时，本地已有该 tag 也能部署）
git fetch --tags --prune origin 2>/dev/null || log "警告: git fetch origin 失败，改用本地已有 tag"
git rev-parse -q --verify "refs/tags/$TAG^{commit}" >/dev/null \
  || die "tag 不存在: $TAG（先确认 release 已发布并 git fetch --tags）" 3

CUR_REF="$(git rev-parse HEAD)"
PREV_TAG=""
[ -f "$STATE_FILE" ] && PREV_TAG="$(sed -n '1p' "$STATE_FILE")"
[ -n "$PREV_TAG" ] || PREV_TAG="$(git describe --tags --abbrev=0 "$CUR_REF" 2>/dev/null || true)"
log "部署目标 $TAG（上一个 tag: ${PREV_TAG:-未知}，当前 HEAD ${CUR_REF:0:8}）"

# ---------- 1. 备份数据库（备份拿不到就中止，且此时还没动线上代码） ----------
mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR" 2>/dev/null || true
if [ "$BACKUP" = 1 ]; then
  BACKED_UP=0
  for db in $DB_FILES; do
    [ -f "$db" ] || { log "跳过不存在的数据库: $db"; continue; }
    dest="$BACKUP_DIR/${db%.db}-$STAMP.db"
    DB_PREFIX="${db%.db}"
    if command -v sqlite3 >/dev/null 2>&1; then
      sqlite3 "$db" ".backup '$dest'" 2>/dev/null || { log "sqlite3 .backup 不可用，改用文件快照"; rm -f "$dest" 2>/dev/null || true; }
    fi
    if [ ! -s "$dest" ]; then
      command -v sqlite3 >/dev/null 2>&1 && sqlite3 "$db" 'PRAGMA wal_checkpoint(TRUNCATE);' 2>/dev/null || true
      cp -a "$db" "$dest" || die "无法备份 $db 到 $dest（目录权限/磁盘？）" 5
      [ -f "$db-wal" ] && cp -a "$db-wal" "$dest-wal" || true
      [ -f "$db-shm" ] && cp -a "$db-shm" "$dest-shm" || true
    fi
    [ -s "$dest" ] || die "备份文件为空: $dest，中止部署（尚未改动线上代码）" 5
    chmod 600 "$dest" 2>/dev/null || true
    log "已备份 $db → $dest ($(wc -c < "$dest") bytes)"
    BACKED_UP=1
  done
  [ "$BACKED_UP" = 1 ] || log "警告: 未找到任何数据库文件，跳过快照"
  # 只保留最近 KEEP 份
  ls -1t "$BACKUP_DIR"/*.db 2>/dev/null | tail -n +$((KEEP + 1)) | xargs -r rm -f
else
  log "跳过数据库快照（--no-backup）"
fi

# ---------- 2. 切换代码 ----------
# 只看已跟踪文件：数据库等在服务器上本来就是未跟踪的
[ -z "$(git status --porcelain --untracked-files=no)" ] \
  || die "工作区有未提交改动（已跟踪文件），先处理再部署: $(git status --porcelain --untracked-files=no | head -n 3 | tr '\n' ' ')" 6
git checkout --detach "$TAG"
CODE_SWITCHED=1
log "已切到 $(git rev-parse --short HEAD)"

# ---------- 3. 构建前端 ----------
if [ "$BUILD" = 1 ] && [ -d vue-naive-admin ]; then
  ( cd vue-naive-admin && npm ci && npm run build )
  log "前端已构建"
else
  log "跳过前端构建"
fi

reload_services

# ---------- 4. 健康检查 ----------
check_once() {
  local body code
  body="$(curl -s -m 15 "$BASE_URL/api.php?action=public_overview" || true)"
  printf '%s' "$body" | grep -q '"success":true' || return 1
  code="$(curl -s -o /dev/null -m 15 -w '%{http_code}' "$BASE_URL/StudyScape/" || echo 000)"
  [ "$code" = 200 ] || return 1
  return 0
}

if [ "$HEALTH" = 1 ]; then
  OK=0
  for i in $(seq 1 "$HEALTH_TRIES"); do
    sleep "$HEALTH_SLEEP"
    if check_once; then OK=1; log "健康检查通过（第 $i 次探测）"; break; fi
    log "健康检查未通过（第 $i 次），继续等待…"
  done
  if [ "$OK" != 1 ]; then
    restore_previous
    die "部署 $TAG 失败：站点健康检查不通过，已回滚到 ${PREV_TAG:-部署前 HEAD}。数据库快照在 $BACKUP_DIR" 7
  fi
else
  log "已跳过健康检查（--skip-health）"
fi

# ---------- 5. 记录状态 ----------
printf '%s\n%s\n' "$TAG" "${PREV_TAG:-}" > "$STATE_FILE" || log "警告: 状态文件写入失败 $STATE_FILE"
COMPLETED=1
log "部署完成: $TAG（$(git rev-parse --short HEAD)）"
log "状态已写入 $STATE_FILE；数据库快照目录 $BACKUP_DIR"
log "收尾: 站点后台发一条更新公告，并关闭对应 PR/议题"

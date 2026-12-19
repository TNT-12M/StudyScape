#!/usr/bin/env bash
#
# StudyScape 回滚
#
# 用法:
#   sudo ./deploy/rollback.sh                 # 回滚到上一次部署的 tag（读部署状态文件）
#   sudo ./deploy/rollback.sh v0.1.0          # 回滚到指定 tag
#   sudo ./deploy/rollback.sh --list          # 列出可用 tag 与数据库快照
#   sudo ./deploy/rollback.sh v0.1.0 --db exam-2026-12-19-083000.db
#                                             # 代码回滚 + 用指定快照恢复数据库（需输入 RESTORE 确认）
#
# 环境变量与 deploy-release.sh 一致: APP_DIR / BACKUP_DIR / DB_FILES / BASE_URL / SERVICES
#
set -euo pipefail

APP_DIR="${APP_DIR:-/var/www/StudyScape/public}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/studyscape}"
DB_FILES="${DB_FILES:-exam.db questions.db}"
HERE="$(cd "$(dirname "$0")" && pwd)"
STATE_FILE="$BACKUP_DIR/.deploy-state"

log() { printf '[%s] %s\n' "$(date +%H:%M:%S)" "$*"; }

TARGET=""
SNAP=""
while [ $# -gt 0 ]; do
  case "$1" in
    --db)      SNAP="${2:-}"; [ -n "$SNAP" ] || { echo "--db 需要跟快照文件名" >&2; exit 2; }; shift 2 ;;
    --list)    TARGET="LIST"; shift ;;
    -h|--help) sed -n '2,17p' "$0"; exit 0 ;;
    -*)        echo "未知参数: $1" >&2; exit 2 ;;
    *)         TARGET="$1"; shift ;;
  esac
done

cd "$APP_DIR"

# ---------- 列出可回滚的东西 ----------
if [ "$TARGET" = "LIST" ]; then
  echo "可用 tag:"
  git fetch --tags --prune origin 2>/dev/null || true
  git tag --sort=-creatordate | head -n 20 | sed 's/^/  /'
  echo
  echo "数据库快照（$BACKUP_DIR）:"
  if [ -d "$BACKUP_DIR" ]; then ls -1t "$BACKUP_DIR"/*.db 2>/dev/null | head -n 20 | sed 's/^/  /' || log '  (无)'; else echo '  (目录不存在)'; fi
  echo
  echo -n '当前部署状态: '
  if [ -f "$STATE_FILE" ]; then tr '\n' ' ' < "$STATE_FILE"; echo; else echo '未记录'; fi
  exit 0
fi

# ---------- 确定目标 tag ----------
if [ -z "$TARGET" ]; then
  [ -f "$STATE_FILE" ] || { echo "没有部署状态文件 $STATE_FILE，请显式指定 tag" >&2; exit 3; }
  TARGET="$(sed -n '2p' "$STATE_FILE")"
  [ -n "$TARGET" ] || { echo "状态文件里没有上一个 tag，请显式指定" >&2; exit 3; }
  log "回滚目标（来自部署状态）: $TARGET"
fi

git fetch --tags --prune origin 2>/dev/null || true
git rev-parse -q --verify "refs/tags/$TARGET^{commit}" >/dev/null \
  || { echo "tag 不存在: $TARGET（可用 --list 查看）" >&2; exit 4; }

# ---------- 可选：恢复数据库快照 ----------
if [ -n "$SNAP" ]; then
  case "$SNAP" in
    /*) src="$SNAP" ;;
    *)  src="$BACKUP_DIR/$SNAP" ;;
  esac
  [ -f "$src" ] || { echo "快照不存在: $src" >&2; exit 5; }

  base="$(basename "$src")"
  DEST=""
  for db in $DB_FILES; do
    case "$base" in
      "${db%.db}"-*) DEST="$db"; break ;;
    esac
  done
  [ -n "$DEST" ] || { echo "无法从快照名推断目标库（应为 <库名>-时间.db），请手工恢复: $base" >&2; exit 6; }

  echo "即将用快照覆盖线上数据库："
  echo "  $src  →  $DEST"
  printf '确认执行请输入 RESTORE ：'
  read -r CONFIRM
  [ "${CONFIRM:-}" = "RESTORE" ] || { echo "已取消。"; exit 7; }

  STAMP="$(date +%F-%H%M%S)"
  if [ -f "$DEST" ]; then
    cp -a "$DEST" "$BACKUP_DIR/${DEST%.db}-pre-rollback-$STAMP.db"
    log "覆盖前的线上库已存为 $BACKUP_DIR/${DEST%.db}-pre-rollback-$STAMP.db"
  fi
  rm -f "$DEST-wal" "$DEST-shm"
  cp -a "$src" "$DEST"
  chown --reference="$APP_DIR" "$DEST" 2>/dev/null || true
  chmod 660 "$DEST" 2>/dev/null || true
  log "数据库 $DEST 已恢复"
fi

# ---------- 代码回滚（复用部署脚本：切换 tag、构建、reload、健康检查） ----------
log "开始代码回滚 → $TARGET"
exec bash "$HERE/deploy-release.sh" "$TARGET"

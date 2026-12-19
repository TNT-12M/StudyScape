#!/usr/bin/env bash
#
# deploy-release.sh / rollback.sh 的离线自测
#
# 用法: ./deploy/selftest.sh
# 不会碰真实站点：在临时目录里建一个假 git 仓库 + 假数据库文件跑全流程。
#
set -uo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
T="$(mktemp -d /tmp/studyscape-selftest.XXXXXX)"
trap 'rm -rf "$T"' EXIT
PASS=0
FAIL=0

check() { # check <用例名> <期望片段> <实际输出>
  if printf '%s' "$3" | grep -q "$2"; then
    echo "  ok   $1"; PASS=$((PASS + 1))
  else
    echo "  FAIL $1  (未匹配: $2)"; echo "$3" | sed 's/^/       /'; FAIL=$((FAIL + 1))
  fi
}

mkdir -p "$T/app/deploy"
cp "$HERE/deploy-release.sh" "$HERE/rollback.sh" "$T/app/deploy/"
cd "$T/app"
git init -q .
git config user.email selftest@local; git config user.name selftest
printf 'v1\n' > start-demo.sh
git add -A; git commit -qm v1; git tag v0.1.0
printf 'v2\n' >> start-demo.sh; git add -A; git commit -qm v2; git tag v0.2.0
printf 'OLD-DB' > exam.db                       # 模拟线上未跟踪的数据库
printf 'OLD-Q'  > questions.db
mkdir -p "$T/backups"
printf 'SNAP-DATA' > "$T/backups/exam-2026-01-01-000000.db"
git checkout -q --detach v0.1.0

export APP_DIR="$T/app" BACKUP_DIR="$T/backups" SERVICES='' NO_BUILD=1 SKIP_HEALTH=1

echo "== T1 正常部署（存在未跟踪数据库时不应误判工作区脏） =="
out="$(bash deploy/deploy-release.sh v0.2.0 2>&1)"
check "部署成功并写状态" '部署完成: v0.2.0' "$out"
check "已生成数据库快照" '已备份 exam.db' "$out"
check "HEAD 落在目标 tag" 'v0.2.0' "$(git describe --tags 2>/dev/null)"

echo "== T2 rollback --list =="
out="$(bash deploy/rollback.sh --list 2>&1)"
check "列出 tag" 'v0.1.0' "$out"
check "列出快照" 'exam-2026-01-01-000000.db' "$out"

echo "== T3 无参回滚到上一个 tag =="
out="$(bash deploy/rollback.sh 2>&1)"
check "回到 v0.1.0" '部署完成: v0.1.0' "$out"
check "HEAD=v0.1.0" 'v0.1.0' "$(git describe --tags 2>/dev/null)"

echo "== T4 回滚 + 恢复数据库快照（输入 RESTORE） =="
out="$(printf 'RESTORE\n' | bash deploy/rollback.sh v0.2.0 --db exam-2026-01-01-000000.db 2>&1)"
check "覆盖前先存 pre-rollback 副本" 'pre-rollback' "$out"
check "数据库已恢复为快照内容" 'SNAP-DATA' "$(cat exam.db)"

echo "== T5 确认词不对时中止，不改库 =="
printf 'OLD-DB' > exam.db
out="$(printf 'no\n' | bash deploy/rollback.sh v0.1.0 --db exam-2026-01-01-000000.db 2>&1)"
check "提示已取消" '已取消' "$out"
check "数据库未被改动" 'OLD-DB' "$(cat exam.db)"

echo "== T6 tag 不存在时安全退出 =="
out="$(bash deploy/deploy-release.sh v9.9.9 --no-build --skip-health 2>&1)"
check "报错 tag 不存在" 'tag 不存在: v9.9.9' "$out"

echo "== T7 已跟踪文件有未提交改动时拒绝部署 =="
printf 'dirty\n' >> start-demo.sh
out="$(bash deploy/deploy-release.sh v0.1.0 --no-build --skip-health 2>&1)"
check "拒绝部署" '工作区有未提交改动' "$out"
git checkout -q -- start-demo.sh

echo "== T8 切换代码后健康检查失败 → 自动回滚且不污染状态文件 =="
git checkout -q --detach v0.2.0
printf 'v3\n' >> start-demo.sh; git add -A; git commit -qm v3; git tag v0.3.0
git checkout -q --detach v0.2.0
out="$(SKIP_HEALTH=0 HEALTH_TRIES=2 HEALTH_SLEEP=1 BASE_URL=http://127.0.0.1:9 NO_BUILD=1 \
      bash deploy/deploy-release.sh v0.3.0 2>&1)"
check "触发自动回滚" '自动回滚\|已回滚到' "$out"
check "回到上一个 tag" 'v0.2.0' "$(git describe --tags 2>/dev/null)"
check "状态文件未被失败部署写坏" 'v0.2.0' "$(sed -n '1p' "$T/backups/.deploy-state")"

echo
echo "结果: 通过 $PASS, 失败 $FAIL"
[ "$FAIL" -eq 0 ] || exit 1

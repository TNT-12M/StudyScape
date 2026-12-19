# 发布流程 · Release SOP

> 配套 [CONTRIBUTING.md](../CONTRIBUTING.md)。**线上只部署 release tag 的产物**，出问题就回滚到上一个 tag。

## 0. 前置

```bash
git fetch --all --prune
git switch main && git pull --ff-only      # 只允许快进，绝不 reset/rebase
gh auth status                             # 或 git remote 带 token
```

## 1. 确认合并内容

```bash
PREV_TAG=$(git describe --tags --abbrev=0 2>/dev/null || echo "")
git log --oneline ${PREV_TAG:+$PREV_TAG..}HEAD       # 本次要发的全部提交
git diff --stat ${PREV_TAG:-main} HEAD
```

`CHANGELOG.md` 的 `[Unreleased]` 必须已经覆盖这些提交，缺条目先补一个 `docs:` PR。

## 2. 定版本号

| 情况 | 递增 |
|---|---|
| 只有 bug 修复 | `v0.1.1`（patch） |
| 新增功能、向后兼容 | `v0.2.0`（minor） |
| 接口/数据结构不兼容、需人工迁移 | `v1.0.0`（major） |

## 3. 打 tag

```bash
git tag -a v0.1.0 -m "v0.1.0 — 基线版本：确立分支/PR/release 交付流程"
git push origin v0.1.0                     # 只推 tag，不推 main
```

## 4. 建 Release

```bash
gh release create v0.1.0 \
  --target main \
  --title "v0.1.0" \
  --notes-file <(sed -n '/## \[0.1.0\]/,/^## \[/p' CHANGELOG.md | head -n -1)
```

Release 说明必须含三节：**本次变更** / **升级步骤**（有无迁移、有无新环境变量）/ **回滚方法**。

## 5. 部署到线上

```bash
ssh <deploy-user>@103.79.186.6
cd /var/www/StudyScape/public

sudo -u www-data sqlite3 exam.db ".backup '/var/backups/studyscape/exam-$(date +%F-%H%M).db'"   # 先备份！
git fetch --tags && git checkout v0.1.0
cd vue-naive-admin && npm ci && npm run build            # 产物覆盖 public/StudyScape
sudo systemctl reload php8.3-fpm nginx
```

## 6. 上线验证（缺一不可）

```bash
curl -s 'http://103.79.186.6/api.php?action=public_overview' | head -c 200
curl -s 'http://103.79.186.6/api.php?action=question_stats'   | head -c 200
curl -s -o /dev/null -w '%{http_code}\n' 'http://103.79.186.6/StudyScape/'
tail -n 50 /var/log/nginx/error.log
```

再手工点一遍本次改动涉及的页面（登录、题库列表、组卷、资料下载、知识点、会员激活）。后台 `security_scan_status` 与 `admin_access_stats` 看有没有异常爬升。

## 7. 回滚

```bash
cd /var/www/StudyScape/public
git checkout v0.1.0                      # 上一个稳定 tag
cd vue-naive-admin && npm ci && npm run build
sudo systemctl reload php8.3-fpm nginx
# 若涉及数据库迁移，用第 5 步的备份恢复
```

## 8. 收尾

- 把 `CHANGELOG.md` 的 `[Unreleased]` 清空；
- `gh release edit <tag> --draft=false`；
- 通知反馈/issue 提问者版本号；
- 平台内发一条公告（管理员后台「公告」或 `admin_announcement_*`），让用户知道升级了什么。

---

## 禁止清单

- ❌ `git push origin main`、`git push --force`、改写已推送历史
- ❌ 直接在服务器上改代码热修
- ❌ 用 root 账号调 `clear_users` / `reset_db` / 手改 DB 数据
- ❌ 没打 tag 就上线

# 参与开发 · StudyScape 贡献规范

本仓库所有改动一律走 **分支 → Pull Request → Release**。`main` 是唯一集成线。

---

## 两条铁律

**1. 修改以 Release 交付**
任何代码改动必须先经 PR 合入 `main`，再打 tag 发 GitHub Release。线上（`x9b1.cc` / `103.79.186.6`）只部署**某个 release tag 的产物**。

- 不直接改服务器上的文件、数据库、Nginx/PHP-FPM 配置；
- 不通过管理后台/root 账号去手改线上数据来"临时修复"；
- 需要数据订正时，订正脚本也进仓库、随 release 发布，执行前留备份。

**2. 不暴力推主分支**

| 禁止 | 说明 |
|---|---|
| `git push origin main` | `main` 只接受 PR 的 merge commit |
| `git push --force` / `--force-with-lease` | 任何分支都不强推，`main` 绝对禁止 |
| `rebase` / `reset` 改写已推送的历史 | 已推出去就只往后补 commit |
| 一次 PR 混入无关改动 | 一个 PR 解决一件事，顺手改动另开分支 |
| 提交大文件/密钥 | 见「安全红线」 |

---

## 分支与提交

- 分支名：`feat/xxx`、`fix/xxx`、`refactor/xxx`、`docs/xxx`、`chore/xxx`、`perf/xxx`，一律小写短横线。
- 提交信息沿用仓库现有风格（Conventional Commits）：

  ```
  fix(db): 历史数据规范化改为仅执行一次，避免每次请求全表扫描
  feat(member): 激活码改为 20 位短码并兼容旧长码
  ```

  常用 scope：`db` `questions` `knowledge` `materials` `member` `dashboard` `auth` `ocr` `frontend` `deploy` `docs`。
- 描述用中文，说清「为什么改」而不只是「改了什么」。

## PR 自查清单

提 PR 前逐条确认（模板已内置，勾完再发）：

1. 从最新 `origin/main` 切分支，没有 force push；
2. 本地跑通：后端 `php -l` 无语法错、接口手工验证通过、前端 `npm run build` 成功；
3. 涉及 UI 的改动附截图或录屏；
4. 改了数据库结构 → 附迁移代码与回滚说明；
5. `CHANGELOG.md` 的 `[Unreleased]` 加了条目；
6. 没有新增绕过 CSRF / 权限校验的白名单（确需添加要在 PR 里单独说明）；
7. 关联的反馈/issue 编号写在描述里。

---

## 代码规范

**后端（`public/php/`）**

- 入口 `public/api.php` 只做 bootstrap + require 顺序，新逻辑进 `php/core/`（基础设施）或 `php/modules/`（业务），文件名保留序号前缀以维持加载顺序。
- 新接口一律在 `php/modules/20_action_router.php` 的 `switch ($action)` 里加 `case`，并在开头做权限判定：读接口 `isLoggedIn()`，管理操作 `requireAdmin()` / `requireRoot()`。
- SQL 一律预处理参数化（`dbQuery`/`dbFetchOne` 传参），**禁止字符串拼接**——历史上 `question_search` 的注入就是这么修的。
- 用户输入走 `sanitizeInput()` / `validate*()`；`jsonOut()` 统一返回结构。
- 不在仓库里写死密钥、口令、路径；配置读 `server.env`（模板 `server.env.example`）。

**前端（`vue-naive-admin/`）**

- Naive UI 组件**必须显式导入并注册**（`NTag` 未注册导致的 `ReferenceError` 是真实事故），新增组件后要在页面里实际点开验证。
- 接口调用统一走 `src/api/php.js` / `php-modules.js`，不要在组件里散落 `fetch`。
- 构建产物落到 `public/StudyScape/`，提交前确认产物与源码同批更新。

**Python（OCR / bridge）**

- `ocr_bridge/`、`exam_pipeline.py` 保持零第三方依赖能跑起来的路径；改协议要同时改 server 与 client 并在 PR 里说明兼容窗口。

---

## 发布流程（摘要）

```bash
git switch -c fix/xxx origin/main     # 1 切分支
# ...改代码 + 本地验证 + 更新 CHANGELOG...
git push -u origin fix/xxx            # 2 推分支（绝不推 main）
gh pr create --base main --head fix/xxx ...   # 3 开 PR，评审后合并
gh pr merge --delete-branch           # 4 合并
git switch main && git pull           # 5 回到 main
# 6 打 tag + 发 release → 见 docs/RELEASE.md
```

版本号按 SemVer：修 bug `patch`，加功能 `minor`，破坏性变更/接口不兼容 `major`。完整 SOP、部署与回滚步骤见 **[docs/RELEASE.md](docs/RELEASE.md)**。

---

## 安全红线

- 后台的 `clear_users`、`reset_db` 等破坏性接口**不得在开发/调试中调用**，需要清理数据先备份 `exam.db` + `questions.db` 再走脚本。
- 不提交：`ocr_bridge/bridge_key.txt`、`server.env`、`security.env`、`runtime/ss_password.bin`、任何 `.db` 生产副本、PAT/密码。`.gitignore` 已覆盖一部分，提交前 `git status` 再确认一遍。
- 密码相关逻辑（`encryptPassword` / `passwordMatches`）改动必须在 PR 里单独标注并说明兼容性。
- 演示账号口令、开发者邮箱等只出现在部署文档的必要处，不要写进前端可见文案。

---

## 本地环境速查

```bash
# 前端
cd vue-naive-admin && npm install && npm run dev      # 开发
cd vue-naive-admin && npm run build                   # 构建

# 后端（PHP 8.1+，需要 sqlite3 / curl / gd / mbstring / libsodium）
php -S 127.0.0.1:8082 router.php                      # 或 start-demo.sh

# 语法检查
find public/php -name '*.php' -exec php -l {} \; | grep -v 'No syntax errors'
```

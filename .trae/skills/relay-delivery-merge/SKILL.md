---
name: relay-delivery-merge
description: Quick security scan of relay/REQ delivery branches then approved merge to main and push. Use when user shares relay/REQ-XXXX screenshots or asks 拉取审核/确认合入/后门违规外联扫描. Do not use for ordinary feature coding.
---

# Relay 交付分支：快审 → 确认 → 合入 main → 推送

面向 StudyScape 仓库（TNT-12M/StudyScape）中继交付分支 `relay/REQ-XXXX` 的标准收尾流程。
用户通常只给交付平台截图（含分支名与短 SHA），要求拉到本地做**简单安全扫描**（重点：后门、违规外联、明显重大错误），
**看到报告并明确确认后**才允许合入主干并推送。

## 不可违背的红线

1. **两阶段停顿**：先出中文审核报告并停下等用户明确说"确认合入"。未获确认，禁止 merge、commit、push、改远端。
2. **不碰主工作区的未跟踪文件**：`.trae/`、`docs/需求分析与开发排期.md` 以及任何用户本地文件必须原样保留；所有合并在**临时 git worktree** 中进行。
3. **推送以远端 ref 实际移动为准**：不能只看 push 退出码。推送后必须比对本地 HEAD 与 `origin/main`（或 `git ls-remote`）完全相等才算成功；若非 fast-forward 或远端出现新提交，立即停止并报告，禁止强推。
4. **生产机 `120.79.161.207` 禁止任何直连变更**（部署走 git 推送 + 运维拉取）。本技能只操作 GitHub 与本地 git。
5. 不在本地执行生产构建、不提交构建产物（项目约定由服务器构建）；只做语法/静态级验证。

## 环境事实（本机 Windows + Git Bash）

- GitHub 22 端口被封，所有网络 git 操作（fetch/push/ls-remote）必须加：
  ```bash
  git -c core.sshCommand="ssh -p 443 -o HostName=ssh.github.com -i C:/Users/HUAWEI/.ssh/id_ed25519_studyscape_deploy -o IdentitiesOnly=yes" <cmd>
  ```
- 大合并时 pre-commit 的 `npx lint-staged` 会挂死并留下破损索引。提交/合并前：
  ```bash
  export SKIP_SIMPLE_GIT_HOOKS=1 GIT_MERGE_AUTOEDIT=no
  ```
- PHP 解释器：`D:\php-8.2.33\php.exe`（`php -l <file>`）。
- 临时 worktree 建在 Git Bash 的 `/tmp`（实际映射到用户 Temp），路径写入 `/tmp/ss-merge-wt-path.txt` 供跨命令读取。

## 流程

### 1. 冻结目标并拉取

- 从截图记录分支名与短 SHA（如 `relay/REQ-0008` @ `be52888`）。
- 用上面的 443 sshCommand 执行 `git fetch origin --prune`（全量 fetch 可能较慢，临时 pack 在增长即正常，勿中途杀）。
- 核对 `git rev-parse --short origin/relay/REQ-XXXX` 与截图 SHA 前缀一致；不一致先报告差异。
- 记录固定基准：`BASE=$(git merge-base origin/main origin/relay/REQ-XXXX)`、`TARGET=origin/relay/REQ-XXXX`，审核报告写死这两个 SHA。
- **先判是否已被平台/他人合入**：`git merge-base --is-ancestor origin/relay/REQ-XXXX origin/main` 成立说明远端 main 已含该分支（中继平台审核通过后常由 `xuebu202512` 等账号自动 merge）。此时没有"再合入分支"的动作，但必须 `git show --stat <merge-sha>` 看 merge 实际改了什么：历史上多次出现 merge **只把交付 zip 加进 `deliveries/`（归档），修复源码并未进入 main 树**。用 `git cat-file -e origin/main:<关键新文件>` / `git show origin/main:<文件> | grep <标志>` 确认修复是否真在树里，并在报告中明确"分支已合但仅归档"。

### 2. 审核内容（快审，不做深度代码评审）

按 `quick-pr-review` 技能的标准执行，重点是安全与重大错误，忽略风格问题。可运行辅助脚本输出候选行（仅启发式，需人工判读，不是判决）：

```bash
bash .trae/skills/relay-delivery-merge/scripts/security-scan.sh <base-sha> origin/relay/REQ-XXXX
```

必看清单：

- **违规外联/数据外泄**：新增的 `curl`/`wget`/`file_get_contents`/`fopen('http...')`/`fsockopen`/`stream_socket_client`/Guzzle 目标域名或 IP；硬编码的陌生服务器、webhook、DNS/HTTP 回传；前端 `fetch`/`XMLHttpRequest`/`new WebSocket`/`navigator.sendBeacon` 指向非本项目域名。
- **后门/Webshell**：`eval`、`assert`、`create_function`、`preg_replace /e`、`system`、`exec`、`shell_exec`、`passthru`、`proc_open`、`popen` 中拼接 `$_GET/$_POST/$_REQUEST/$_COOKIE`；`base64_decode`/`gzinflate`/`str_rot13`/`hex2bin` 链式混淆；任意文件写入/上传 `.php`、路径穿越；硬编码万能密码/隐藏账号/鉴权短路（如 `if($pwd==='...')`、直接 `$_SESSION['role']='root'`）。
- **敏感信息**：私钥头 `-----BEGIN ... PRIVATE KEY-----`、明文密码/token/AK/SK、`.env`、数据库文件进入 diff（交付 zip 内的示例配置除外，需注明）。
- **危险的仓库/部署改动**：`.github/workflows/*`、部署脚本、`nginx`/`.htaccess`、`composer.json`/`package.json` 的 `postinstall` 等钩子、新增远程依赖。
- **明显重大错误**：
  - 对每个变更的 PHP 文件跑 `php -l`（在临时 worktree 中）；
  - `git diff --check` 查冲突标记/空白错误；全树搜索真实冲突标记 `<<<<<<<`/`>>>>>>>`（vendor 内 markdown 的 `====` 分隔线是历史遗留，不算）；
  - 迁移号唯一：`public/php` 下所有 `_runOnce($db, N)` 的 N 不得重复（重复会静默跳过迁移）；
  - 新增 `require/include` 相对层级、前端 `@/` 导入路径、路由注册是否成立；
  - 明显的重复函数定义、调用参数与重构后的函数签名不匹配。
- **交付包形态**：若分支只在 `deliveries/` 增加 zip 而未改源码（常见于 relay 交付），明确说明"源码未合入主干，实际修复需部署 zip 覆盖"，由用户决定是否仍合入归档。审核 zip 内代码的方法：`git archive <ref> deliveries/REQ-XXXX | tar -x -C <tmp>` 取出 zip；Windows 中继包常用反斜杠路径且文件名为 GBK，Git Bash 的 `unzip` 可能报错，用 Python `zipfile` 解压（文件名无 UTF-8 标志位时 `encode('cp437').decode('gbk')`，路径分隔符 `chr(92)` 统一替换为 `/`）。注意不同 REQ 可能挂**字节完全相同的同一个累积包**（比对 md5），审一次即可，但要分别说明每个 REQ 的诉求是否真在包内（如纯文案/`lang` 类诉求可能基线早已满足）。
- **审增量而非整文件**：zip 内多为整文件替换版。建一个基线 worktree（包说明里写的 base SHA），把包 `cp -rf` 覆盖进去后 `git add -A && git diff --cached` 得到真实交付增量，再对增量跑模式扫描；同时建一个 `origin/main` 的 worktree 覆盖同一包，对比两份 diffstat——若覆盖最新 main 的差异明显更大，说明包基线陈旧、覆盖部署会回退新功能，必须逐 hunk 核对（典型：只取包的语义改动，保留 main 更新的同名文件）。

### 3. 出报告并停顿

中文报告包含：固定的 base/target SHA、提交列表、变更文件与规模、按 **阻断 / 重要 / 提示** 分级的发现（给文件:行号与证据片段）、做过的检查与局限、明确的"快审标准下是否可合入"结论。
然后等待用户明确确认（例如"确认合入"）。用户未确认前停在这里。

### 4. 确认后：临时 worktree 合入

```bash
WT=$(mktemp -d /tmp/ss-merge-XXXXXX)
echo "$WT" > /tmp/ss-merge-wt-path.txt
git worktree add --detach "$WT" origin/main
cd "$WT"
export SKIP_SIMPLE_GIT_HOOKS=1 GIT_MERGE_AUTOEDIT=no
git merge --no-ff origin/relay/REQ-XXXX -m "Merge relay/REQ-XXXX: <一句话内容>"
```

多个已批准分支按时间顺序逐个 merge（新出现的超集分支可能已包含旧分支全部游戏/UI 提交，先用 `git merge-base --is-ancestor` 判重，避免重复合）。

### 5. 冲突处置 playbook（本仓库反复出现的模式）

- **CHANGELOG.md 级联冲突**：通常两侧各自追加。逐 hunk 确认是追加后保留两侧（删除标记行）；若某侧改写了既有行，先读原文再决定，不得盲目全留。
- **数据库迁移号撞车**：新分支的 `_runOnce($db, N)` 与已占用 N 冲突时，把新迁移改号为全树未占用的更大序号（迁移均为 `CREATE TABLE IF NOT EXISTS`/`PRAGMA` 存在性检查，幂等，改号安全），并在提交信息/报告中记录新旧号映射。**必须对最新 `origin/main` 全树复核，不能只看交付基线**：交付包可能基于较早 main，之后合入的功能分支（如 `19_games.php` 游戏轮次）已经占用同号。真实案例：安全包 `05_db_schema.php` 新增 v57 错题本补建 / v58 自评清理，而最新 main 的 `19_games.php` 已用 v57（小岛第10轮）/v58（第11轮），直接覆盖会导致同号两条迁移其一被静默跳过；应改为当前全树最大号 +1（即 v59/v60）。
- **重叠 UI 文件（学生端移动端打磨、红点等已上线功能 vs 旧 base 的视觉重设计）**：`layouts/user/index.vue`、`components/AttemptTable.vue`、`QuestionCard.vue`、`ResultPanel.vue`、`courses/detail.vue`、`courses/index.vue`、`dashboard/index.vue`、`study-today/index.vue` 等优先 `--ours` 保 HEAD；新功能的独立页面/后端模块/路由作为新文件自动合入；`layouts/user/nav.js` 手工补新路由入口（如 `/app/free-paper`、`/app/crazy`）。
- **重构类分支（抽公共 utils）**：共享 util 文件与调用点可整体 `--theirs`，但必须核对导出与所有调用点参数一致（例：`waitTranscode(jobId, transcodeStatus)` 两参、`formatSize`/`isPlayableMediaUrl` 等导出存在）；导航类文件若 HEAD 是数据驱动新结构则保留 `--ours`。
- 每解决一批：`git add`，确认 `git diff --name-only --diff-filter=U` 输出为空（注意不要被 shell 里 `grep -q` 的退出码逻辑误判为"有未解决文件"，以该命令的真实输出为准）。

### 6. 推送前总验证

- `git diff --check`；全树无真实冲突标记。
- 每个合入分支都是 HEAD 祖先：`git merge-base --is-ancestor origin/relay/REQ-XXXX HEAD`。
- 迁移号唯一；关键新增/改动 PHP 文件 `php -l` 全过。
- 新 Vue 页面的 `@/` 导入与路由可解析（静态核对即可，不跑完整构建）。
- worktree `git status --short` 干净。

### 7. 推送并验证远端 ref 移动

```bash
git -c core.sshCommand="ssh -p 443 -o HostName=ssh.github.com -i C:/Users/HUAWEI/.ssh/id_ed25519_studyscape_deploy -o IdentitiesOnly=yes" \
  push origin HEAD:refs/heads/main
# 必须复验：
git -c core.sshCommand="<同上>" fetch origin main
[ "$(git rev-parse HEAD)" = "$(git rev-parse origin/main)" ] && echo PUSH_VERIFIED
```

若推送被拒（non-fast-forward，说明运维或他人推了新提交）：停止，报告远端新情况，禁止 force push，由用户决定 rebase/重新合并方案。

### 8. 对齐本地主工作区并清理

- 回仓库根目录 `d:/lian/120.79.161.207`，`git merge --ff-only origin/main`。
- 若 `public/php/core/19_games.php` 等出现幻影 CRLF 导致 ff 失败：`git checkout origin/main -- public/php/core/19_games.php` 后重试 ff。
- 再次确认 `git status --short` 只剩用户原有未跟踪项（`.trae/`、`docs/需求分析与开发排期.md`）。
- 移除临时 worktree：
  ```bash
  WT=$(cat /tmp/ss-merge-wt-path.txt)
  git worktree remove --force "$WT"
  git worktree prune
  ```
  任何 `rm -rf "$VAR"` 前必须 `test -n "$VAR" && test "$VAR" != "/"` 防空变量。

### 9. 中文收尾报告

列出：合入的分支与 merge commit、关键冲突决策（特别是迁移改号映射、UI 取舍、手工补的导航项）、推送区间旧→新 SHA 与 `PUSH_VERIFIED` 证据、部署提醒（新依赖如 `three` 需服务器 `npm install` 后构建；relay zip 类交付需按交付说明覆盖部署）、临时 worktree 已清理。

## 参考

- 安全快审的通用标准与"未授权不合入"原则同 `quick-pr-review` 技能。
- 本技能只固化本仓库反复验证过的操作路径；具体安全判据以当次 diff 证据为准，启发式扫描脚本的命中行必须人工判读，不得把脚本输出直接当结论。

# 更新日志 · Changelog

本文件遵循 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/) 格式，版本号遵循 [语义化版本](https://semver.org/lang/zh-CN/)。

规则：每次改动在自己的 PR 里往 `[Unreleased]` 追加一行；发 release 时把 `[Unreleased]` 的内容剪切到新版本号下并写上日期。**线上只部署已发布的版本。**

分类：`新增 Added` / `变更 Changed` / `修复 Fixed` / `移除 Removed` / `安全 Security`。

---

## [Unreleased]

### 修复

- 全新安装无法启动（issue #7）：`exam.db` 打开改为允许创建（`SQLITE3_OPEN_CREATE`）、ATTACH 题库前自动建 `data/` 目录、`questions` 表不存在时跳过列补齐与索引创建（索引与补列改为按实际 schema 定位，不再写死 `qdb.`）。已有数据库的行为逐条不变。

### 新增

- 协作规范 `CONTRIBUTING.md`、发布流程 `docs/RELEASE.md`、PR 模板；本更新日志。
- 部署脚本 `deploy/deploy-release.sh`（按 tag 部署：快照数据库 → 切 tag → 构建 → reload → 健康检查，失败自动回滚）与 `deploy/rollback.sh`（回滚，可选连数据库快照一起恢复）。

### 安全

- 初始 root 不再硬编码口令：`06_db_utils.php` 里补建 `lian` 时改为读环境变量 `INITIAL_ADMIN_PASSWORD`，未设置则随机生成 20 位口令并写入 `runtime/initial-admin-credentials.txt`（0600，不入库）。同步删除 `START-HERE.md` 中印出的管理员明文口令。

## [0.1.0] - 2026-12-19

首个基线版本：把 2026-12-19 之前的 `main`（`a7db146`）标记为 v0.1.0。此后所有改动一律「分支 → PR → release」交付，不再直接推主分支或直接改线上。

### 包含（基线内近期已上线的改动）

- 修复(math)：裸 LaTeX 与混合定界符的公式渲染（`a7db146`）
- 修复(db)：历史数据规范化改为仅执行一次，避免十万级题目每次请求全表扫描导致接口卡顿（`05578e6`）
- 修复(dashboard)：题目/资料分布去掉 `LIMIT 8`，修正圆环图遗漏与占比偏差（`9239917`）
- 修复(questions)：题库列表题干摘要正确渲染公式（`9ea3418`）
- 新增(dashboard)：看板增设资料/下载/刷题/在线统计与月度总结（`3f10ce3`）
- 新增(member)：激活码改为 20 位短码并兼容旧长码（`22f124f`）

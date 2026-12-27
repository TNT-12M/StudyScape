# 性能专项记录（需求 #17）

方法：在本地测试库上对真实 SQL 跑 `EXPLAIN QUERY PLAN`，只依据扫描结果和索引使用情况做修改；无法在本机复现的生产环境指标（TTFB、OCR 超时、带宽）保持开放，不编造数字。

## 1. 查询计划与索引

| 查询 | 修改前 | 修改后 |
| --- | --- | --- |
| 按难度抽题 `WHERE education_level=? AND subject=? AND difficulty=?` | 只用 `(subject, education_level)`，难度在内存过滤 | 走 `idx_questions_practice_diff(education_level, subject, difficulty)` 覆盖索引 |
| 在线人数 `last_seen_at >= now-5min` | 全表扫描 users | 走 `idx_users_last_seen(last_seen_at)` |
| 后台课程进度 `WHERE course_id=? ORDER BY updated_at DESC` | 借用 user 索引 + 临时排序 | 走 `idx_lesson_progress_course(course_id, updated_at DESC)`，无临时排序 |
| 课程视频鉴权 `WHERE video_token=?` | 无索引 | 走 `idx_lessons_video_token` |
| 审核队列 `status + entity_type` | 无索引 | 走 `idx_audit_items_status` / `idx_audit_items_entity` |
| 贡献榜 `source IN (...) GROUP BY user_id` | 只用 source 索引 + 临时分组 | 增加 `idx_point_logs_user_source(user_id, source)`，减少分组临时表 |
| 通知列表 `WHERE user_id=? ORDER BY id DESC` | user 索引 + 临时排序 | 增加 `idx_notifications_user_id(user_id, id DESC)` |

索引通过版本化迁移添加（v24/v25），对老库与全新安装都幂等。

## 2. 代码层优化

- **配置读取**：`platformSetting()` 加请求内缓存，后台保存后主动 `platformSettingFlush()`，避免一次请求反复查 `app_settings`。
- **排行榜 N+1**：原来每行再查一次 VIP 状态（最多 100 次查询），改为在排行榜 SQL 里直接取 `is_member/member_until` 用纯函数判断。
- **课程视频鉴权**：非 VIP 课程在查用户信息之前直接放行；VIP 课程用 `video_token` 索引 + 计数查询判断试看序号，不再用行值子查询。
- **壁纸体积**：用户投稿统一重编码为 JPEG，宽度超过 1920px 时先等比缩放（质量 82），兼顾全屏清晰度与首屏/存储开销。
- **壁纸目录**：投稿列表只返回最近 20 条“我的投稿”，审核列表上限 100 条，避免无限增长。

## 3. 并发与正确性

- 积分、VIP 的读改写放进 `BEGIN IMMEDIATE`，避免并发发放互相覆盖。
- 每日限额改成条件自增（`WHERE count < limit`），刷题在创建作答前占位、失败退还，下载在真正输出前占位；并发下不会超额。
- 审核完成状态加 `status='pending'` 条件，只有一个管理员能改成功。

## 4. 仍然存在的性能边界

| 项 | 原因 / 建议 |
| --- | --- |
| 题干/解析关键词搜索 `LIKE '%x%'` | 无法用普通索引；数据量继续增长时应上 SQLite FTS5（trigram 适合中文）或外部搜索。本次未做，避免在 11 万级题库上引入同步触发器风险。 |
| `ORDER BY RANDOM()` 抽题 | 随机排序必须扫完候选集；已用覆盖索引把候选集压到「学段 + 科目 + 难度」范围。 |
| HLS 分片鉴权 | 每个分片都会做一次可见性校验；已加索引并让非 VIP 课程提前返回。 |
| 首页/资料页大图 | 建议运营上传 ≤1920px、压缩后的图片；前端仍应加 `loading="lazy"`。 |
| SQLite 写并发 | WAL + 30s busy timeout，批量导入与前台写入仍会串行等待。 |
| 生产 TTFB / OCR 超时 | 需要线上基线数据，本地无法复现。 |

## 5. 13.6 万题真实数据压测（2026-12-27）

方法：把 136,239 条真实题目 NDJSON 导入隔离 SQLite 库（331 MB），对核心 SQL 跑 `EXPLAIN QUERY PLAN` 与 5 次平均耗时，只依据实测结果做改动；线上 TTFB 等指标仍需在生产基线验证。

| 查询 | 优化前 | 优化后 | 手段 |
| --- | --- | --- | --- |
| `education_level + quality` 分页筛选 | 16.63 ms（`idx_questions_quality`，回表过滤学段） | 0.24 ms | 迁移 v43：`qdb.idx_questions_level_quality(education_level, quality)` |
| PK 取题 `game_pk_questions`（count=10，30 次随机 `OFFSET`） | ~1753 ms（30 次大 OFFSET 逐题回表） | ~23 ms（查询本身） | 随机起点连续取 `count*6` 候选 + `shuffle`，末尾不足时从头补齐 |
| `get_subjects` 学段去重 | 7.79 ms | 0.04 ms | `ANALYZE` 后优化器改用 `(education_level, subject)` 覆盖索引范围搜索 |

未采用的方案：包含 `options` 大字段的覆盖索引 `idx_questions_pk_draw(education_level, question_type, options)` 增加约 24 MB 索引体积，但优化器未选用、耗时仍约 48 ms；题干 `LIKE '%x%'` 搜索仍按第 4 节说明保持现状，不引入 FTS5 同步触发器风险。

迁移 v43 使用 `CREATE INDEX IF NOT EXISTS qdb.idx_questions_level_quality ON questions(...)`：索引名带 schema 前缀、表名不带，与仓库既有 qdb 索引写法一致；并通过 `pragma_database_list` 判断 qdb 是否附加，兼容同库兜底环境。

## 6. 复现

```bash
# 查询计划
python _tmp/explain_plans.py   # 本地测试库，需 exam.db 与 data/study_questions.db

# 回归
pwsh -File _gh/ss/platform-e2e.ps1
pwsh -File _gh/ss/quota-e2e.ps1
pwsh -File _gh/ss/course-e2e.ps1
cd vue-naive-admin && npm run build
```

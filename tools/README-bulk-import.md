# tools/bulk_import.py — 题库 JSON 服务器端批量导入

## 解决什么问题

`import_questions_json`（HTTP 接口）每插一题都要执行
`WHERE content=? AND subject=? AND education_level=?` 查重。`questions.content` 没有索引，
同科目同学段的上万行要逐条比对全文；库到 10 万+ 行时实测约 **1 题/秒**，
批量导入几万题要跑十几小时。（PR #3 已加 `idx_questions_dedup` 表达式索引缓解此问题。）

本工具在服务器本地跑，绕过 HTTP 与逐行查重：

1. 一次全表扫描建 `(subject, education_level, content)` 的 md5 集合
2. 读目录下的 JSON 分片，过滤已存在与批内重复
3. 分批 `executemany` + `COMMIT` 写入，列口径与 `import_questions_json` 一致
   （含 `normalizeQuestionContent` 等价实现、`政治/道法 → 道德与法治` 科目归一）

实测：10 万行基数、导入 43,109 题耗时 < 1 秒；重复执行第二次「新写入 0」，幂等安全。

## 用法

```bash
# 1) 干跑，只统计不写库
python3 tools/bulk_import.py --src /path/to/shards

# 2) 正式写入（先自动备份 questions.db，含 -wal / -shm）
python3 tools/bulk_import.py --src /path/to/shards --apply

# 库不在默认位置时显式指定
python3 tools/bulk_import.py --src /path/to/shards --apply --qdb /data/StudyScape/questions.db
```

分片格式（与前端「导入题库 JSON」一致）：

```json
{
  "subject": "物理",
  "education_level": "senior",
  "category": "single",
  "questions": [
    { "subject": "物理", "education_level": "senior", "question_type": "single",
      "category": "single", "content": "<p>题干…</p>",
      "options": ["A．…", "B．…"], "correct_answer": "A",
      "explanation": "<p>解析…</p>", "difficulty": 3, "points": 2 }
  ]
}
```

`manifest.json` / `index.json` 会被自动跳过；没有 `questions` 数组的文件忽略。

## 参数

| 参数 | 说明 |
|---|---|
| `--src` | 分片目录（必填） |
| `--apply` | 真正写入；不加为干跑 |
| `--qdb` | questions.db 路径（默认按 `QUESTIONS_DB_PATH` → `/data/StudyScape/questions.db` → 项目 `data/questions.db` 探测） |
| `--commit` | 每多少行提交一次，默认 2000 |
| `--limit` | 只处理前 N 题，用于试跑 |
| `--no-backup` | 跳过自动备份（不建议） |

## 回滚

写入前会生成 `questions.db.bak-YYYYmmdd-HHMMSS`（连同 `-wal`/`-shm`）。回滚：

```bash
# 停站
cp questions.db.bak-<时间戳> questions.db
cp questions.db.bak-<时间戳>-wal questions.db-wal 2>/dev/null || true
# 起站
```

## 已知边界（与线上行为一致，不是本工具的问题）

- 查重键是 `(subject, education_level, content)`，**不含选项**。通用题干（如「下列说法正确的是（　）」）配不同选项的多道题，只有第一道会入库——这与 `import_questions_json` 完全一致。若要收全，需要改站点查重语义，请另开 PR 讨论。
- 工具不做权限校验、不做输入 sanitize，仅供服务器运维本地使用。

<?php

error_reporting(E_ALL);
ini_set('display_errors', '0');

require_once __DIR__ . '/php/core/00_bootstrap.php';
require_once __DIR__ . '/php/core/02_session.php';
require_once __DIR__ . '/php/core/04_config_and_auth.php';
require_once __DIR__ . '/php/core/05_db_schema.php';
require_once __DIR__ . '/php/core/12_user_and_db.php';
require_once __DIR__ . '/php/core/11_auth.php';
require_once __DIR__ . '/php/core/03_security_scan.php';
require_once __DIR__ . '/php/core/06_db_utils.php';
require_once __DIR__ . '/php/core/10_json_and_sanitize.php';
require_once __DIR__ . '/php/core/21_router_helpers.php';  // 资料上传复用站内同一套家里云存储链路
require_once __DIR__ . '/php/modules/23_question_api.php';
require_once __DIR__ . '/php/modules/40_material_api.php';   // 外部 API · 资料通道（material_*）

function questionApiResponse(int $status, bool $success, string $message, $data = null, int $cacheSeconds = 0): void {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header($cacheSeconds > 0 ? "Cache-Control: public, max-age={$cacheSeconds}" : 'Cache-Control: no-store');
    echo json_encode(['success' => $success, 'message' => $message, 'data' => $data], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function questionApiPublicStats(SQLite3 $db, int $ttl = 60): array {
    $path = studyscape_root() . '/runtime/cache/public_stats.json';
    $mtime = @filemtime($path);
    if ($mtime !== false && $mtime >= time() - $ttl) {
        $cached = json_decode((string)@file_get_contents($path), true);
        if (is_array($cached)) return $cached;
    }

    $data = [
        'online_users' => (int)(dbFetchOne($db, "SELECT COUNT(*) AS c FROM users WHERE last_seen_at IS NOT NULL AND last_seen_at >= datetime('now','-10 minutes')")['c'] ?? 0),
        'questions' => [
            'total' => (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM questions')['c'] ?? 0),
            'subjects' => (int)(dbFetchOne($db, "SELECT COUNT(DISTINCT subject) AS c FROM questions WHERE subject IS NOT NULL AND subject <> ''")['c'] ?? 0),
        ],
        'materials' => [
            'total' => (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM materials')['c'] ?? 0),
            'downloads' => (int)(dbFetchOne($db, 'SELECT COALESCE(SUM(downloads), 0) AS c FROM materials')['c'] ?? 0),
        ],
        'practice' => [
            'questions_answered' => (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM exam_answers')['c'] ?? 0),
            'attempts' => (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM exam_attempts')['c'] ?? 0),
        ],
        'online_window_minutes' => 10,
        'cached_seconds' => $ttl,
    ];

    $dir = dirname($path);
    if ((is_dir($dir) || @mkdir($dir, 0750, true)) && ($json = json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)) !== false) {
        $tmp = @tempnam($dir, 'public_stats.');
        if ($tmp !== false && (@file_put_contents($tmp, $json, LOCK_EX) === false || !@rename($tmp, $path))) @unlink($tmp);
    }
    return $data;
}

function questionApiMarkdown(): string {
    return <<<'MD'
# StudyScape 题库 API

题库业务接口支持以下两种 Bearer 鉴权方式；凭据无效或缺失时返回 HTTP `401`，凭据有效但缺少接口权限时返回 HTTP `403`。

## 公开站点统计（无需鉴权）

- 地址：`GET https://x9b1.cc/question-api.php?action=stats`
- 普通用户、软件和脚本均可直接调用，无需登录 Token 或 API Key
- 数据最多缓存 60 秒
- 仅返回可公开的聚合数据：最近 10 分钟在线用户数、题目总数和科目数、资料总数和累计下载数、刷题量和练习次数
- 不返回用户总数、待处理反馈、今日/近 7 日浏览量或访客数，也不返回用户、IP 等明细

```bash
curl "https://x9b1.cc/question-api.php?action=stats"
```

```json
{
  "success": true,
  "message": "公开统计获取成功",
  "data": {
    "online_users": 0,
    "questions": { "total": 136000, "subjects": 9 },
    "materials": { "total": 5162, "downloads": 110 },
    "practice": { "questions_answered": 184, "attempts": 26 },
    "online_window_minutes": 10,
    "cached_seconds": 60
  }
}
```

## 方式 A：root 账号登录 Token

直接向题库 API 提交 JSON 用户名和密码：

```bash
curl -X POST "https://x9b1.cc/question-api.php?action=login" \
  -H "Content-Type: application/json" \
  -d '{"username":"YOUR_ROOT_USERNAME","password":"YOUR_PASSWORD"}'
```

登录成功响应：

```json
{
  "success": true,
  "message": "登录成功，请在接下来的请求中携带此 Token",
  "data": {
    "token_type": "Bearer",
    "token": "YOUR_LOGIN_TOKEN",
    "expires_at": "2027-01-26 12:00:00 UTC",
    "session": {
      "user_id": 1,
      "username": "YOUR_ROOT_USERNAME",
      "role": "root",
      "is_admin": true,
      "is_initial_root": true,
      "permissions": ["question_view", "question_edit", "question_import", "material_manage", "knowledge_manage", "question.read", "question.create", "question.update", "question.delete"]
    }
  }
}
```

登录失败仍返回 HTTP `200`，响应中 `success` 为 `false`，并包含统一的用户名或密码错误/限流提示。不要从失败响应判断账号是否存在。

后续请求携带返回的 Token：

```bash
curl -H "Authorization: Bearer YOUR_LOGIN_TOKEN" \
  "https://x9b1.cc/question-api.php?action=questions&page=1&page_size=100"
```

登录 Token 的权限在每次请求时按用户当前角色实时计算，不会把权限复制到令牌表。按当前角色规则，仅 `root` 拥有 `question.*` 权限，因此只有 root 登录 Token 可以操作题库 CRUD；用户被禁用、令牌被撤销或过期后立即失效。

兼容入口 `POST https://x9b1.cc/api.php`（表单字段 `action=api_login`、`username`、`password`）仍可使用，并与本接口复用同一登录签发机制。

## 方式 B：后台签发的 API Key

root 可在后台签发以 `ssq_` 开头的 API Key，并动态配置 `question.read`、`question.create`、`question.update`、`question.delete` 权限。API Key 的权限在每次请求时读取后台当前授权，停用或修改权限会实时生效。使用方式：

```bash
curl -H "Authorization: Bearer ssq_..." \
  "https://x9b1.cc/question-api.php?action=questions"
```

## 权限要求

| 接口 | 所需权限 |
|---|---|
| `GET https://x9b1.cc/question-api.php?action=questions` | `question.read` |
| `POST https://x9b1.cc/question-api.php` | `question.create` |
| `POST https://x9b1.cc/question-api.php?action=update` | `question.update` |
| `POST https://x9b1.cc/question-api.php?action=delete` | `question.delete` |

## 分页查询与搜索题目

- 地址：`GET https://x9b1.cc/question-api.php?action=questions`
- 默认第 1 页，每页 100 题
- `page_size` 最小 1、最大 1000

可传参数：

| 参数 | 说明 |
|---|---|
| page | 页码，默认 1 |
| page_size | 每页题数，默认 100，最大 1000 |
| keyword | 搜索题干、答案和解析 |
| subject | 按科目精确筛选 |
| education_level | 按学段筛选：`junior` 或 `senior` |
| question_type | 按题型精确筛选 |
| category | 按分类精确筛选 |
| difficulty | 按难度筛选：1-5 |
| quality | 按质量筛选：`good`、`poor` 或 `trash` |
| id | 查看指定 ID 的单道题；传入后忽略其他筛选参数 |

示例：

```bash
curl -H "Authorization: Bearer ssq_..." \
  "https://x9b1.cc/question-api.php?action=questions&page=2&page_size=50&subject=数学&keyword=函数"
```

查看单道题：

```bash
curl -H "Authorization: Bearer ssq_..." \
  "https://x9b1.cc/question-api.php?action=questions&id=123"
```

分页响应包含 `questions` 和 `pagination`，其中 `pagination` 提供 `page`、`page_size`、`total` 和 `total_pages`。题目数据包含 `quality`、`quality_flags`、`quality_scanned_at`、`tags`、`remark`、`frequency`、`textbook_version`、`textbook_unit`、`textbook_chapter` 等元数据。

## 批量更新题目属性

- 地址：`POST https://x9b1.cc/question-api.php?action=update`
- Content-Type：`application/json`
- `updates` 每项必须包含正整数 `id`，并至少包含一个可更新字段
- 可更新字段：`subject`、`question_type`、`category`、`education_level`、`difficulty`、`points`、`quality`、`quality_flags`、`remark`、`frequency`、`textbook_version`、`textbook_unit`、`textbook_chapter`、`tags`
- `quality` 只能是 `good`（正常）、`poor`（有瑕疵）或 `trash`（严重问题）
- `quality_flags` 必须是字符串数组，语义为替换该题的全部质量标签；可传空数组清除旧标签，最多 30 项
- `tags` 必须是字符串数组，语义为替换该题的全部标签；空字符串会被忽略，重复标签会去重

```json
{
  "updates": [
    {
      "id": 123,
      "difficulty": 3,
      "quality": "good",
      "quality_flags": [],
      "frequency": 12,
      "remark": "期中常考",
      "tags": ["函数", "单调性"]
    }
  ]
}
```

响应中的 `updated`、`not_found` 和 `errors` 分别表示更新成功数、不存在题目数和逐条校验错误。请求在同一事务中执行；校验不通过的更新项不会影响其他有效项。

## 批量删除题目

- 地址：`POST https://x9b1.cc/question-api.php?action=delete`
- Content-Type：`application/json`
- `question_ids` 必须是正整数数组
- 单次最多提交 100 个题目 ID，重复 ID 会自动去重
- 删除会同步清理该题的试卷关联、作答记录、标签、知识点、错题本、课程和 AI 会话关联
- 每次通过鉴权的删除请求都会创建独立审计记录；API Key 请求还会累计调用次数。审计包括成功、部分题目不存在、参数非法、超过 100 条、JSON 错误和 Content-Type 错误，并记录鉴权凭据标识快照、IP、请求 ID、成功删除 ID、不存在 ID、状态、错误及时间

```json
{
  "question_ids": [123, 456, 789]
}
```

响应中的 `request_log_id` 是删除审计记录 ID，`deleted_ids` 和 `not_found_ids` 分别列出实际删除及不存在的题目。

## 批量上传题目

- 地址：`POST https://x9b1.cc/question-api.php`
- Content-Type：`application/json`
- 单次请求上限：52 MB

```json
{
  "questions": [
    {
      "subject": "数学",
      "question_type": "single",
      "content": "1 + 1 = ?",
      "correct_answer": "B",
      "education_level": "junior",
      "options": ["1", "2", "3", "4"],
      "category": "single",
      "difficulty": 1,
      "points": 2,
      "explanation": "基础加法"
    }
  ]
}
```

## 字段

| 字段 | 必填 | 说明 |
|---|---|---|
| subject | 是 | 科目 |
| question_type | 是 | 题型 |
| content | 是 | 题干 |
| correct_answer | 是 | 正确答案；字符串或可编码为 JSON 的值 |
| education_level | 否 | `junior`（默认）或 `senior` |
| options | 否 | 选项数组 |
| category | 否 | 默认与 `question_type` 相同 |
| difficulty | 否 | 1-5 的整数，默认 1 |
| points | 否 | 大于等于 0，默认 1 |
| explanation | 否 | 解析 |

重复的“题干 + 科目 + 学段”会跳过。响应中的 `inserted`、`skipped` 和 `errors` 分别表示新增数、重复跳过数和逐条校验错误。使用 API Key 时，只要 Bearer 鉴权通过，每次 POST 都会累计一次调用次数，包括 JSON 或载荷错误的请求；登录 Token 仅更新最后使用时间。

## 分页查询与搜索资料

- 地址：`GET /question-api.php?action=materials`
- 默认第 1 页，每页 50 条，`page_size` 最小 1、最大 200

可传参数：

| 参数 | 说明 |
|---|---|
| page / page_size | 分页 |
| subject | 按科目精确筛选 |
| education_level | 按学段筛选：`junior` 或 `senior` |
| access_level | 按可见性筛选：`free` 或 `vip` |
| category_id | 按资料分类 ID 筛选 |
| keyword | 搜索文件名与简介（中文需 URL 编码） |
| sha256 | 按成品或源文件 SHA256 精确反查（核验落库用） |

响应包含 `materials` 与 `pagination`。每条资料带 `id`、`filename`、`size`、`mime_type`、`subject`、`education_level`、`category_id`、`access_level`、`sha256`、`source_sha256`、`downloads`、`description`、`remark`、`source_note`、`audit_status`、`uploaded_at`。

## 批量上传资料

- 地址：`POST /question-api.php?action=materials`
- Content-Type：`multipart/form-data`（不是 JSON）
- 文件字段：`files[]`（多个）或 `file`（单个），单次最多 10 个，单文件最大 50 MB
- 允许扩展名：`pdf`、`doc`、`docx`、`txt`、`md`、`xls`、`xlsx`、`ppt`、`pptx`；**压缩包（zip/rar/7z）不接受**，解压需要人工确认，请走后台「资料管理」或先解压再逐个上传

整批共用的表单字段：

| 字段 | 必填 | 说明 |
|---|---|---|
| education_level | 是 | `junior` 或 `senior` |
| subject | 否 | 科目 |
| description | 否 | 简介，最长 300 字 |
| remark | 否 | 备注，最长 200 字 |
| category_id | 否 | 资料分类 ID，必须存在且与学段匹配 |
| access_level | 否 | `free`（默认）或 `vip` |
| filename | 否 | 仅单文件时生效，覆盖显示名（扩展名始终以实际文件为准） |

```bash
curl -H "Authorization: Bearer ssq_..." \
  -F "files[]=@讲义-力学.pdf" -F "files[]=@讲义-电学.pdf" \
  -F education_level=senior -F subject=物理 -F access_level=vip \
  "https://你的域名/question-api.php?action=materials"
```

说明：

- 与站内上传走**同一条存储链路**：家里云存储 → PDF 自动加平台水印 → 源/成品双 SHA256 校验，校验失败自动回滚删除，不会产生半成品
- 按文件 SHA256 幂等：内容相同的资料重复上传计 `skipped`（不再传第二次），脚本可安全断点续传
- `source_note` 自动记录来源密钥（`api_key:ID:名称`），`uploaded_by` 归属密钥创建人
- 逐文件独立处理：`uploaded`、`skipped`、`errors`（含 index 与文件名）、`items`（每项 material_id/状态）

## 批量更新资料元数据

- 地址：`POST /question-api.php?action=material_meta`
- Content-Type：`application/json`
- `updates` 每项必须包含正整数 `id`；单次最多 100 条
- 可更新字段：`subject`、`description`、`remark`、`source_note`、`education_level`、`access_level`、`category_id`（只改元数据，不触碰文件本体）

```json
{
  "updates": [
    { "id": 6, "access_level": "free", "remark": "改判免费" },
    { "id": 7, "education_level": "junior" }
  ]
}
```

响应中的 `updated`、`not_found` 和 `errors` 分别表示更新成功数、不存在资料数和逐条校验错误；校验不通过的项不影响其他有效项。

## 响应示例

```json
{
  "success": true,
  "message": "批量上传完成",
  "data": {
    "inserted": 1,
    "skipped": 0,
    "errors": []
  }
}
```
MD;
}

$method = strtoupper((string)($_SERVER['REQUEST_METHOD'] ?? 'GET'));
if ($method === 'GET' && (string)($_GET['action'] ?? '') === 'stats') {
    try {
        questionApiResponse(200, true, '公开统计获取成功', questionApiPublicStats($db), 60);
    } catch (Throwable $e) {
        error_log('public stats query failed: ' . $e->getMessage());
        questionApiResponse(500, false, '公开统计获取失败，请稍后重试');
    }
}
if ($method === 'GET' && (string)($_GET['action'] ?? '') === 'questions') {
    $apiKey = questionApiAuthenticate($db);
    if (!$apiKey) {
        header('WWW-Authenticate: Bearer');
        questionApiResponse(401, false, '登录 Token/API Key 错误、已失效或缺失');
    }
    questionApiRequirePermission($apiKey, 'question.read');
    try {
        $data = questionApiGetQuestions($db, $_GET);
        if (array_key_exists('question', $data) && $data['question'] === null) questionApiResponse(404, false, '题目不存在');
        questionApiResponse(200, true, '题库数据获取成功', $data);
    } catch (Throwable $e) {
        error_log('question api query failed: ' . $e->getMessage());
        questionApiResponse(500, false, '题库数据获取失败，请稍后重试');
    }
}

// GET ?action=materials —— 资料列表（只读，供脚本核验落库结果）
if ($method === 'GET' && (string)($_GET['action'] ?? '') === 'materials') {
    if (!questionApiAuthenticate($db)) {
        header('WWW-Authenticate: Bearer');
        questionApiResponse(401, false, 'API 密钥错误、未启用或缺失');
    }
    try {
        questionApiResponse(200, true, '资料数据获取成功', materialApiList($db, $_GET));
    } catch (Throwable $e) {
        error_log('material api query failed: ' . $e->getMessage());
        questionApiResponse(500, false, '资料数据获取失败，请稍后重试');
    }
}

if ($method === 'GET') {
    $markdown = questionApiMarkdown();
    if (isset($_GET['download']) && (string)$_GET['download'] === '1') {
        header('Content-Type: text/markdown; charset=utf-8');
        header('Content-Disposition: attachment; filename="studyscape-question-api.md"');
        header('X-Content-Type-Options: nosniff');
        echo $markdown;
        exit;
    }
    header('Content-Type: text/html; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
    $escaped = htmlspecialchars($markdown, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    echo '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>StudyScape 题库 API 文档</title><style>body{max-width:960px;margin:40px auto;padding:0 20px;font:16px/1.7 system-ui,sans-serif;color:#1f2937}h1{color:#111827}pre{padding:24px;overflow:auto;background:#f3f4f6;border-radius:10px;white-space:pre-wrap}a{color:#2563eb}</style></head><body><h1>StudyScape 题库 API</h1><p><a href="?download=1">下载 Markdown 文档</a></p><pre>' . $escaped . '</pre></body></html>';
    exit;
}

if ($method !== 'POST') {
    header('Allow: GET, POST');
    questionApiResponse(405, false, '仅支持 GET 和 POST');
}

$action = trim((string)($_GET['action'] ?? ''));
if ($action === 'login') {
    $contentType = strtolower(trim(explode(';', (string)($_SERVER['CONTENT_TYPE'] ?? ''))[0]));
    if ($contentType !== 'application/json') questionApiResponse(415, false, 'Content-Type 必须是 application/json');
    $raw = file_get_contents('php://input');
    $credentials = json_decode($raw === false ? '' : $raw, true);
    if (json_last_error() !== JSON_ERROR_NONE || !is_array($credentials)) questionApiResponse(400, false, 'JSON 格式无效');
    $result = issueApiLoginToken($db, (string)($credentials['username'] ?? ''), (string)($credentials['password'] ?? ''));
    if (!$result['success']) questionApiResponse(200, false, $result['message'], $result['data']);
    questionApiResponse(200, true, '登录成功，请在接下来的请求中携带此 Token', $result['data']);
}

$apiKey = questionApiAuthenticate($db);
if (!$apiKey) {
    header('WWW-Authenticate: Bearer');
    questionApiResponse(401, false, '登录 Token/API Key 错误、已失效或缺失');
}

$requiredPermissions = [
    '' => 'question.create',
    'update' => 'question.update',
    'delete' => 'question.delete',
];
if (isset($requiredPermissions[$action])) questionApiRequirePermission($apiKey, $requiredPermissions[$action]);

// POST ?action=materials —— 资料上传走 multipart/form-data，
// 必须在下方的 application/json 强制校验之前分流，否则会被 415 挡掉。
if ($action === 'materials') {
    try {
        materialApiUpload($db, $apiKey);
    } catch (Throwable $e) {
        error_log('material api upload failed: ' . $e->getMessage());
        questionApiResponse(500, false, '资料上传失败，请稍后重试');
    }
}

$contentType = strtolower(trim(explode(';', (string)($_SERVER['CONTENT_TYPE'] ?? ''))[0]));
if ($contentType !== 'application/json') {
    if ($action === 'delete') {
        $logId = questionApiLogRejectedDelete($db, $apiKey, [], 'Content-Type 必须是 application/json');
        questionApiResponse(415, false, 'Content-Type 必须是 application/json', ['request_log_id' => $logId]);
    }
    questionApiResponse(415, false, 'Content-Type 必须是 application/json');
}

$raw = file_get_contents('php://input');
$payload = json_decode($raw === false ? '' : $raw, true);
if (json_last_error() !== JSON_ERROR_NONE || !is_array($payload)) {
    if ($action === 'delete') {
        $logId = questionApiLogRejectedDelete($db, $apiKey, [], 'JSON 格式无效');
        questionApiResponse(400, false, 'JSON 格式无效', ['request_log_id' => $logId]);
    }
    questionApiResponse(400, false, 'JSON 格式无效');
}

if ($action === 'delete') {
    if (!isset($payload['question_ids']) || !is_array($payload['question_ids'])) {
        $logId = questionApiLogRejectedDelete($db, $apiKey, $payload['question_ids'] ?? null, 'question_ids 必须是数组');
        questionApiResponse(400, false, 'question_ids 必须是数组', ['request_log_id' => $logId]);
    }
    if (!$payload['question_ids']) {
        $logId = questionApiLogRejectedDelete($db, $apiKey, [], 'question_ids 不能为空');
        questionApiResponse(400, false, 'question_ids 不能为空', ['request_log_id' => $logId]);
    }
    if (count($payload['question_ids']) > 100) {
        $logId = questionApiLogRejectedDelete($db, $apiKey, $payload['question_ids'], '单次最多删除 100 道题目');
        questionApiResponse(422, false, '单次最多删除 100 道题目', ['request_log_id' => $logId]);
    }
    try {
        $result = questionApiBatchDelete($db, $payload['question_ids'], $apiKey);
        questionApiResponse(200, true, '批量删除完成', $result);
    } catch (InvalidArgumentException $e) {
        $logId = questionApiLogRejectedDelete($db, $apiKey, $payload['question_ids'], $e->getMessage());
        questionApiResponse(422, false, $e->getMessage(), ['request_log_id' => $logId]);
    } catch (Throwable $e) {
        error_log('question api batch delete failed: ' . $e->getMessage());
        questionApiResponse(500, false, '题目删除失败，请稍后重试');
    }
}

if ($action === 'update') {
    if (!isset($payload['updates']) || !is_array($payload['updates'])) questionApiResponse(400, false, 'updates 必须是数组');
    if (!$payload['updates']) questionApiResponse(400, false, 'updates 不能为空');
    try {
        $result = questionApiBatchUpdate($db, $payload['updates']);
        if ($result['updated'] === 0 && $result['not_found'] === 0 && $result['errors']) {
            questionApiResponse(422, false, '所有更新项均未通过校验', $result);
        }
        questionApiResponse(200, true, '批量更新完成', $result);
    } catch (Throwable $e) {
        error_log('question api batch update failed: ' . $e->getMessage());
        questionApiResponse(500, false, '题目更新失败，请稍后重试');
    }
}
if ($action === 'material_meta') {
    try {
        $result = materialApiMetaUpdate($db, $payload);
        if ($result['updated'] === 0 && $result['not_found'] === 0 && $result['errors']) {
            questionApiResponse(422, false, '所有更新项均未通过校验', $result);
        }
        questionApiResponse(200, true, '资料元数据更新完成', $result);
    } catch (Throwable $e) {
        error_log('material api meta update failed: ' . $e->getMessage());
        questionApiResponse(500, false, '资料元数据更新失败，请稍后重试');
    }
}
if ($action !== '') questionApiResponse(404, false, '不支持的 action');

if (!isset($payload['questions']) || !is_array($payload['questions'])) questionApiResponse(400, false, 'questions 必须是数组');
if (!$payload['questions']) questionApiResponse(400, false, 'questions 不能为空');

try {
    $result = questionApiBatchInsert($db, $payload['questions']);
    if ($result['inserted'] === 0 && $result['skipped'] === 0 && $result['errors']) {
        questionApiResponse(422, false, '所有题目均未通过校验', $result);
    }
    questionApiResponse(200, true, '批量上传完成', $result);
} catch (Throwable $e) {
    error_log('question api batch insert failed: ' . $e->getMessage());
    questionApiResponse(500, false, '题目入库失败，请稍后重试');
}

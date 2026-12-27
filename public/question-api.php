<?php

error_reporting(E_ALL);
ini_set('display_errors', '0');

require_once __DIR__ . '/php/core/00_bootstrap.php';
require_once __DIR__ . '/php/core/04_config_and_auth.php';
require_once __DIR__ . '/php/core/05_db_schema.php';
require_once __DIR__ . '/php/core/12_user_and_db.php';
require_once __DIR__ . '/php/core/03_security_scan.php';
require_once __DIR__ . '/php/core/06_db_utils.php';
require_once __DIR__ . '/php/core/10_json_and_sanitize.php';
require_once __DIR__ . '/php/modules/23_question_api.php';

function questionApiResponse(int $status, bool $success, string $message, $data = null): void {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode(['success' => $success, 'message' => $message, 'data' => $data], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function questionApiMarkdown(): string {
    return <<<'MD'
# StudyScape 题库 API

所有业务接口均使用 `Authorization: Bearer ssq_...` 鉴权。有效密钥缺少接口所需权限时返回 HTTP `403`。

权限要求：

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
- 每次通过鉴权的删除请求都会计入 API Key 调用次数，并创建独立审计记录；包括成功、部分题目不存在、参数非法、超过 100 条、JSON 错误和 Content-Type 错误，记录密钥、IP、请求 ID、成功删除 ID、不存在 ID、状态、错误及时间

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

重复的“题干 + 科目 + 学段”会跳过。响应中的 `inserted`、`skipped` 和 `errors` 分别表示新增数、重复跳过数和逐条校验错误。只要 Bearer 密钥鉴权通过，每次 POST 都会累计一次调用次数，包括 JSON 或载荷错误的请求。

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
if ($method === 'GET' && (string)($_GET['action'] ?? '') === 'questions') {
    $apiKey = questionApiAuthenticate($db);
    if (!$apiKey) {
        header('WWW-Authenticate: Bearer');
        questionApiResponse(401, false, 'API 密钥错误、未启用或缺失');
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

$apiKey = questionApiAuthenticate($db);
if (!$apiKey) {
    header('WWW-Authenticate: Bearer');
    questionApiResponse(401, false, 'API 密钥错误、未启用或缺失');
}

$action = trim((string)($_GET['action'] ?? ''));
$requiredPermissions = [
    '' => 'question.create',
    'update' => 'question.update',
    'delete' => 'question.delete',
];
if (isset($requiredPermissions[$action])) questionApiRequirePermission($apiKey, $requiredPermissions[$action]);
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

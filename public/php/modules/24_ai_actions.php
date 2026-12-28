<?php
/** AI 答疑 actions。 */

function aiActionHandles(string $action): bool {
    return in_array($action, [
        'ai_status', 'ai_conversations', 'ai_conversation', 'ai_conversation_create',
        'ai_conversation_delete', 'ai_chat', 'ai_agent_plan', 'admin_ai_config', 'admin_ai_config_save',
        'admin_ai_models',
    ], true);
}

function aiRequireMethod(string $method): void {
    if (strtoupper((string)($_SERVER['REQUEST_METHOD'] ?? 'GET')) !== $method) {
        jsonOut(false, '请使用 ' . $method);
    }
}

function aiChatFail(string $message): void {
    header('Content-Type: application/x-ndjson; charset=utf-8');
    header('Cache-Control: no-cache, no-store');
    aiNdjson(['type' => 'error', 'message' => $message]);
    exit;
}

/* ===== ai_agent_plan · AI 悬浮球规划助手 =====
 * 协议（NDJSON 行，与 ai_chat 同款流式风格）：
 *   {type:"meta", mode:"ai"|"local"}            起始帧（ai=模型生成，local=本地规划降级）
 *   {type:"delta", delta:"..."}                 文本增量（仅 mode=ai）
 *   {type:"done"}                               结束帧
 *   {type:"error", message:"..."}               失败帧（前端会降级为本地建议）
 * 输出约定：AI 被要求只输出严格 JSON {"reply":string,"cards":array,"actions":array}，
 * 其中 actions 只能引用白名单动作（navigate/open_knowledge/open_course/open_material/
 * search_materials/start_practice/open_exam/checkin/gamification_tips），前端
 * action-registry.js 会二次白名单校验并拒绝越权执行，写操作必须用户显式确认。
 * 权限：登录即可用，不要求 VIP、不消耗 ai_usage_daily 配额（规划走 study_today 本地数据）。
 */

function aiAgentAllowedActions(): array {
    return [
        'navigate' => ['path' => 'string'],
        'open_knowledge' => ['id' => 'int'],
        'open_course' => ['id' => 'int'],
        'open_material' => ['id' => 'int', 'keyword' => 'string'],
        'search_materials' => ['keyword' => 'string'],
        'start_practice' => ['subject' => 'string', 'count' => 'int'],
        'open_exam' => ['id' => 'int'],
        'checkin' => [],
        'gamification_tips' => ['mode' => 'string'],
    ];
}

/** 过滤 AI 产出的 actions/cards，仅保留白名单动作与合法参数（纵深防御第二层） */
function aiAgentSanitizeActions(array $items): array {
    $allowed = aiAgentAllowedActions();
    $safePath = '/^\/app(?:\/[\w\-.:\/]*)?$/';
    $out = [];
    foreach ($items as $item) {
        if (!is_array($item)) continue;
        $name = trim((string)($item['action'] ?? $item['name'] ?? ''));
        if ($name === '' || !isset($allowed[$name]) || count($out) >= 6) continue;
        $args = [];
        $rejected = false;
        foreach ($allowed[$name] as $key => $type) {
            $v = $item['args'][$key] ?? $item[$key] ?? null;
            if ($v === null || $v === '') continue;
            if ($type === 'int') {
                $n = (int)$v;
                if ($n <= 0) { $rejected = true; break; }
                $v = $n;
            } else {
                $v = mb_substr(trim((string)$v), 0, 80, 'UTF-8');
                if ($v === '') { $rejected = true; break; }
                // navigate.path 只允许站内 /app 路径（与前端 SAFE_PATH 同口径）
                if ($key === 'path' && !preg_match($safePath, $v)) { $rejected = true; break; }
            }
            $args[$key] = $v;
        }
        // navigate 动作必须带合法 path；其他动作参数非法时整体拒绝
        if ($rejected) continue;
        if ($name === 'navigate' && !isset($args['path'])) continue;
        $out[] = ['action' => $name, 'args' => $args];
    }
    return $out;
}

/** 过滤 cards：仅 task/navigate/material/confirm 四类，文本限长 */
function aiAgentSanitizeCards(array $items): array {
    $kinds = ['task', 'navigate', 'material', 'confirm'];
    $out = [];
    foreach ($items as $c) {
        if (!is_array($c) || count($out) >= 4) continue;
        $kind = trim((string)($c['kind'] ?? $c['type'] ?? ''));
        if ($kind === '' || !in_array($kind, $kinds, true)) continue;
        $out[] = [
            'kind' => $kind,
            'title' => mb_substr(trim((string)($c['title'] ?? '')), 0, 60, 'UTF-8'),
            'hint' => mb_substr(trim((string)($c['hint'] ?? $c['desc'] ?? '')), 0, 200, 'UTF-8'),
            'items' => array_slice(is_array($c['items'] ?? null) ? $c['items'] : [], 0, 6),
            'action' => trim((string)($c['action'] ?? '')),
            'args' => is_array($c['args'] ?? null) ? $c['args'] : [],
        ];
    }
    return $out;
}

/** 登录即可用的本地规划：直接聚合 study_today 口径数据，生成建议卡（不调 AI、不耗配额） */
function aiAgentLocalPlan($db, int $uid, string $message): void {
    aiNdjson(['type' => 'meta', 'mode' => 'local']);

    $dueCount = (int)(dbFetchOne($db,
        "SELECT COUNT(*) AS c FROM knowledge_learning_state s
         JOIN knowledge_points kp ON kp.id=s.knowledge_point_id
         WHERE s.user_id=? AND kp.status='published'
           AND s.next_review_at IS NOT NULL AND s.next_review_at <= datetime('now')", [$uid])['c'] ?? 0);
    $wrongPending = (int)(studyWrongBookStats($db, $uid)['pending'] ?? 0);
    $checkin = dbFetchOne($db,
        "SELECT 1 AS x FROM game_checkins WHERE user_id=? AND game_key='island' AND checkin_date=?",
        [$uid, studyChinaDate()]);
    $streak = function_exists('gameIslandStreak') ? (int)gameIslandStreak($db, $uid) : 0;

    $items = [];
    if ($dueCount > 0) $items[] = ['label' => "待复习知识点 {$dueCount} 个", 'action' => 'navigate', 'args' => ['path' => '/app/knowledge']];
    if ($wrongPending > 0) $items[] = ['label' => "错题本待攻克 {$wrongPending} 题", 'action' => 'navigate', 'args' => ['path' => '/app/knowledge/wrong']];
    if (empty($checkin)) $items[] = ['label' => "连续 {$streak} 天，今天还没签到", 'action' => 'checkin', 'args' => []];
    $items[] = ['label' => '来一组混合练习保持手感', 'action' => 'start_practice', 'args' => ['count' => 10]];

    $reply = "我是你的学习小助手（当前为本地建议模式）。";
    if ($message !== '' && preg_match('/资料|素材|recommend/iu', $message)) {
        $reply = '可以在资料中心搜索你需要的资料，我帮你直接打开。';
        aiNdjson(['type' => 'action', 'actions' => [['action' => 'navigate', 'args' => ['path' => '/app/materials']]]]);
    } else {
        $reply .= $dueCount > 0 || $wrongPending > 0
            ? '先处理到期复习和错题，再保持刷题手感。'
            : '今天节奏不错，做一组练习巩固一下。';
    }
    aiNdjson(['type' => 'delta', 'delta' => $reply]);
    aiNdjson(['type' => 'card', 'cards' => [['kind' => 'task', 'title' => '今日学习建议', 'items' => $items]]]);
    aiNdjson(['type' => 'done']);
    exit;
}

/** ai_agent_plan · 悬浮球规划（优先 AI JSON 输出，未配置/失败降级本地规划） */
function aiAgentPlan($db, int $uid): void {
    $message = trim((string)($_POST['message'] ?? ''));
    if (mb_strlen($message, 'UTF-8') > AI_MESSAGE_MAX_LENGTH) {
        aiChatFail('消息不能超过2000个字符');
    }
    $contextRaw = (string)($_POST['context'] ?? '');
    $ctxPath = '';
    if ($contextRaw !== '' && strlen($contextRaw) <= 4000) {
        $decoded = json_decode($contextRaw, true);
        if (is_array($decoded)) {
            $ctxPath = mb_substr(trim((string)($decoded['route']['path'] ?? $decoded['page_state']['hash_path'] ?? '')), 0, 200, 'UTF-8');
        }
    }

    $config = aiConfig();
    if ($config['api_key'] === '' || !function_exists('curl_init')) {
        aiAgentLocalPlan($db, $uid, $message); // 未配置 AI：本地规划，不耗配额
    }

    // 学习快照（与 study_today 同口径的轻量版），作为规划依据
    $dueCount = (int)(dbFetchOne($db,
        "SELECT COUNT(*) AS c FROM knowledge_learning_state s
         JOIN knowledge_points kp ON kp.id=s.knowledge_point_id
         WHERE s.user_id=? AND kp.status='published'
           AND s.next_review_at IS NOT NULL AND s.next_review_at <= datetime('now')", [$uid])['c'] ?? 0);
    $wrongPending = (int)(studyWrongBookStats($db, $uid)['pending'] ?? 0);
    $checked = dbFetchOne($db,
        "SELECT 1 AS x FROM game_checkins WHERE user_id=? AND game_key='island' AND checkin_date=?",
        [$uid, studyChinaDate()]) ? '是' : '否';
    $streak = function_exists('gameIslandStreak') ? (int)gameIslandStreak($db, $uid) : 0;

    $snapshot = "用户当前页面路径：{$ctxPath}\n"
        . "今日数据：到期复习知识点 {$dueCount} 个；错题本待攻克 {$wrongPending} 题；"
        . "今日已签到：{$checked}（连续 {$streak} 天）。\n";

    $allowedList = implode('/', array_keys(aiAgentAllowedActions()));
    $instructions = "你是学境 StudyScape 的学习助手，根据用户消息和今日学习快照给出简短建议（120字以内），"
        . "并输出可执行动作。只输出一个严格 JSON 对象，不要 markdown 代码块，不要多余文字，格式：\n"
        . '{"reply":"建议文本","cards":[{"kind":"task","title":"今日学习建议","items":[{"label":"...","action":"动作名","args":{}}]}],"actions":[{"action":"动作名","args":{}}]}\n'
        . "动作名只能是：{$allowedList}。args 参数规范：navigate 需 path（仅 /app 开头的站内路径）；"
        . "open_knowledge/open_course/open_exam 需 id（正整数）；search_materials 需 keyword；"
        . "start_practice 可带 subject/count；checkin 与 gamification_tips 无参数。"
        . "不要编造页面里不存在的路径。今日快照：\n{$snapshot}";

    aiNdjson(['type' => 'meta', 'mode' => 'ai']);
    if (session_status() === PHP_SESSION_ACTIVE) session_write_close();
    while (ob_get_level() > 0) @ob_end_flush();
    header('Content-Type: application/x-ndjson; charset=utf-8');
    header('Cache-Control: no-cache, no-store');
    header('X-Accel-Buffering: no');

    // 缓冲式收集 AI 输出（规划是整段 JSON，无需逐字流式），失败降级本地规划
    $full = '';
    $result = aiAgentStreamResponse($instructions, [
        ['role' => 'user', 'content' => $message !== '' ? $message : '今天我该做什么？'],
    ], static function (string $delta) use (&$full): void {
        $full .= $delta;
    });

    if ($result['ok'] && $full !== '') {
        $decoded = json_decode(trim($full, "```json \n\t\r"), true);
        $plan = is_array($decoded) ? $decoded : (is_array($decoded['data'] ?? null) ? $decoded['data'] : null);
        if ($plan !== null) {
            $reply = mb_substr(trim((string)($plan['reply'] ?? '')), 0, 600, 'UTF-8');
            if ($reply === '') $reply = '这是我给你的建议。';
            aiNdjson(['type' => 'delta', 'delta' => $reply]);
            $cards = aiAgentSanitizeCards(is_array($plan['cards'] ?? null) ? $plan['cards'] : []);
            foreach ($cards as $card) aiNdjson(['type' => 'card', 'cards' => [$card]]);
            $actions = aiAgentSanitizeActions(is_array($plan['actions'] ?? null) ? $plan['actions'] : []);
            if ($actions !== []) aiNdjson(['type' => 'action', 'actions' => $actions]);
            aiNdjson(['type' => 'done']);
            exit;
        }
        // JSON 解析失败：把原文当纯文本回复，附本地建议卡
        aiNdjson(['type' => 'delta', 'delta' => mb_substr($full, 0, 600, 'UTF-8')]);
        aiAgentLocalCards($db, $uid);
        aiNdjson(['type' => 'done']);
        exit;
    }

    // AI 上游失败：降级为纯本地规划（前端拿到完整建议而不是报错）
    aiAgentLocalPlan($db, $uid, $message);
}

/** 通用流式请求（复用上游 Responses API 协议），与 aiStreamResponse 同构但 instructions 自定义 */
function aiAgentStreamResponse(string $instructions, array $messages, callable $onDelta): array {
    $config = aiConfig();
    $payload = json_encode([
        'model' => $config['model'],
        'instructions' => $instructions,
        'input' => $messages,
        'stream' => true,
    ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if ($payload === false) return ['ok' => false, 'message' => 'AI 请求编码失败'];

    $buffer = '';
    $completed = false;
    $upstreamError = '';
    $handleEvent = static function (string $line) use (&$completed, &$upstreamError, $onDelta): void {
        $line = trim($line);
        if ($line === '' || !str_starts_with($line, 'data:')) return;
        $data = trim(substr($line, 5));
        if ($data === '' || $data === '[DONE]') return;
        $event = json_decode($data, true);
        if (!is_array($event)) return;
        $type = (string)($event['type'] ?? '');
        if ($type === 'response.output_text.delta') {
            $delta = (string)($event['delta'] ?? '');
            if ($delta !== '') $onDelta($delta);
        } elseif ($type === 'response.completed') {
            $completed = true;
        } elseif ($type === 'error' || $type === 'response.failed') {
            $upstreamError = (string)($event['error']['message'] ?? $event['response']['error']['message'] ?? 'AI 上游处理失败');
        }
    };

    $ch = curl_init($config['base_url'] . '/responses');
    curl_setopt_array($ch, [
        CURLOPT_POST => true,
        CURLOPT_POSTFIELDS => $payload,
        CURLOPT_HTTPHEADER => [
            'Authorization: Bearer ' . $config['api_key'],
            'Content-Type: application/json',
            'Accept: text/event-stream',
        ],
        CURLOPT_RETURNTRANSFER => false,
        CURLOPT_CONNECTTIMEOUT => 10,
        CURLOPT_TIMEOUT => 60,
        CURLOPT_TCP_KEEPALIVE => 1,
        CURLOPT_WRITEFUNCTION => static function ($curl, string $chunk) use (&$buffer, $handleEvent): int {
            $buffer .= $chunk;
            while (($pos = strpos($buffer, "\n")) !== false) {
                $line = substr($buffer, 0, $pos);
                $buffer = substr($buffer, $pos + 1);
                $handleEvent($line);
            }
            return strlen($chunk);
        },
    ]);
    $ok = curl_exec($ch);
    if ($buffer !== '') $handleEvent($buffer);
    $status = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $curlError = curl_error($ch);
    curl_close($ch);

    if ($ok === false) return ['ok' => false, 'message' => $curlError !== '' ? 'AI 网络请求失败：' . $curlError : 'AI 网络请求失败'];
    if ($status < 200 || $status >= 300) return ['ok' => false, 'message' => 'AI 上游返回 HTTP ' . $status];
    if ($upstreamError !== '') return ['ok' => false, 'message' => $upstreamError];
    if (!$completed) return ['ok' => false, 'message' => 'AI 上游响应未完整结束'];
    return ['ok' => true, 'message' => ''];
}

/** 只发今日建议卡（供 AI 输出异常时补发），不重复发 meta/done */
function aiAgentLocalCards($db, int $uid): void {
    $dueCount = (int)(dbFetchOne($db,
        "SELECT COUNT(*) AS c FROM knowledge_learning_state s
         JOIN knowledge_points kp ON kp.id=s.knowledge_point_id
         WHERE s.user_id=? AND kp.status='published'
           AND s.next_review_at IS NOT NULL AND s.next_review_at <= datetime('now')", [$uid])['c'] ?? 0);
    $wrongPending = (int)(studyWrongBookStats($db, $uid)['pending'] ?? 0);
    $checkin = dbFetchOne($db,
        "SELECT 1 AS x FROM game_checkins WHERE user_id=? AND game_key='island' AND checkin_date=?",
        [$uid, studyChinaDate()]);
    $streak = function_exists('gameIslandStreak') ? (int)gameIslandStreak($db, $uid) : 0;
    $items = [];
    if ($dueCount > 0) $items[] = ['label' => "待复习知识点 {$dueCount} 个", 'action' => 'navigate', 'args' => ['path' => '/app/knowledge']];
    if ($wrongPending > 0) $items[] = ['label' => "错题本待攻克 {$wrongPending} 题", 'action' => 'navigate', 'args' => ['path' => '/app/knowledge/wrong']];
    if (empty($checkin)) $items[] = ['label' => "连续 {$streak} 天，今天还没签到", 'action' => 'checkin', 'args' => []];
    $items[] = ['label' => '来一组混合练习保持手感', 'action' => 'start_practice', 'args' => ['count' => 10]];
    aiNdjson(['type' => 'card', 'cards' => [['kind' => 'task', 'title' => '今日学习建议', 'items' => $items]]]);
}

function aiRollbackChatAttempt($db, int $uid, int $conversationId, int $messageId, string $usageDate): void {
    try {
        $db->exec('BEGIN IMMEDIATE');
        dbQuery($db, "DELETE FROM ai_messages WHERE id=? AND conversation_id=? AND user_id=? AND role='user'", [$messageId, $conversationId, $uid]);
        dbQuery($db, 'UPDATE ai_usage_daily SET used_count=MAX(0, used_count-1), updated_at=CURRENT_TIMESTAMP WHERE user_id=? AND usage_date=?', [$uid, $usageDate]);
        dbQuery($db, 'UPDATE ai_conversations SET updated_at=CURRENT_TIMESTAMP WHERE id=? AND user_id=?', [$conversationId, $uid]);
        $db->exec('COMMIT');
    } catch (Throwable $e) {
        try { $db->exec('ROLLBACK'); } catch (Throwable $ignored) {}
        error_log('ai attempt rollback failed: ' . $e->getMessage());
    }
}

function aiMaskedApiKey(string $key): string {
    $length = strlen($key);
    if ($length === 0) return '';
    if ($length <= 8) return str_repeat('*', $length);
    return substr($key, 0, 4) . str_repeat('*', min(12, $length - 8)) . substr($key, -4);
}

function aiModelsRequest(string $baseUrl, string $apiKey): array {
    if (!function_exists('curl_init')) return ['ok' => false, 'message' => '服务器未启用 cURL'];
    $ch = curl_init(rtrim($baseUrl, '/') . '/models');
    curl_setopt_array($ch, [
        CURLOPT_HTTPGET => true,
        CURLOPT_HTTPHEADER => ['Authorization: Bearer ' . $apiKey, 'Accept: application/json'],
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CONNECTTIMEOUT => 10,
        CURLOPT_TIMEOUT => 30,
        CURLOPT_FOLLOWLOCATION => false,
        CURLOPT_MAXREDIRS => 0,
    ]);
    $body = curl_exec($ch);
    $status = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    if ($body === false || $status < 200 || $status >= 300) {
        return ['ok' => false, 'message' => $status > 0 ? '模型服务返回 HTTP ' . $status : '模型服务网络请求失败'];
    }
    $decoded = json_decode($body, true);
    if (!is_array($decoded)) return ['ok' => false, 'message' => '模型服务返回格式无效'];
    $items = isset($decoded['data']) && is_array($decoded['data']) ? $decoded['data'] : $decoded;
    $models = [];
    foreach ($items as $item) {
        $id = is_array($item) ? trim((string)($item['id'] ?? '')) : trim((string)$item);
        if ($id !== '' && strlen($id) <= AI_MODEL_MAX_LENGTH) $models[$id] = true;
    }
    $models = array_keys($models);
    sort($models, SORT_STRING);
    return ['ok' => true, 'models' => $models];
}

function aiAction($db, string $action): void {
    $adminRead = $action === 'admin_ai_config';
    $adminWrite = in_array($action, ['admin_ai_config_save', 'admin_ai_models'], true);
    $read = in_array($action, ['ai_status', 'ai_conversations', 'ai_conversation'], true);
    if ($adminRead || $adminWrite) {
        aiRequireMethod($adminRead ? 'GET' : 'POST');
        $uid = requireRoot();
    } elseif ($action === 'ai_chat') {
        if (strtoupper((string)($_SERVER['REQUEST_METHOD'] ?? 'GET')) !== 'POST') aiChatFail('请使用 POST');
        if (!isLoggedIn()) aiChatFail('请先登录');
        $uid = (int)getUid();
        if (empty(platformVipInfo($uid)['active'])) aiChatFail('仅有效 VIP 可使用 AI 答疑');
    } elseif ($action === 'ai_agent_plan') {
        if (strtoupper((string)($_SERVER['REQUEST_METHOD'] ?? 'GET')) !== 'POST') aiChatFail('请使用 POST');
        if (!isLoggedIn()) aiChatFail('请先登录');
        $uid = (int)getUid();
    } else {
        aiRequireMethod($read ? 'GET' : 'POST');
        $uid = aiRequireVip();
    }

    switch ($action) {
        case 'admin_ai_config': {
            $config = aiConfig();
            [$startUtc, $endUtc] = chinaTodayUtcBounds();
            $stats = dbFetchOne($db, "SELECT COUNT(*) AS success_count, COUNT(DISTINCT user_id) AS user_count
                FROM ai_messages WHERE role='assistant' AND created_at>=? AND created_at<?", [$startUtc, $endUtc]) ?: [];
            jsonOut(true, '', [
                'configured' => $config['api_key'] !== '',
                'api_key_masked' => aiMaskedApiKey($config['api_key']),
                'base_url' => $config['base_url'],
                'model' => $config['model'],
                'today_success_count' => (int)($stats['success_count'] ?? 0),
                'today_user_count' => (int)($stats['user_count'] ?? 0),
                'usage_date' => platformChinaDate(),
            ]);
            break;
        }

        case 'admin_ai_config_save': {
            $apiKey = trim((string)($_POST['api_key'] ?? ''));
            $baseUrl = trim((string)($_POST['base_url'] ?? ''));
            $model = trim((string)($_POST['model'] ?? ''));
            if (strlen($apiKey) > AI_API_KEY_MAX_LENGTH) jsonOut(false, 'API key 过长');
            if ($baseUrl === '' || strlen($baseUrl) > AI_BASE_URL_MAX_LENGTH) jsonOut(false, 'Base URL 长度无效');
            if ($model === '' || mb_strlen($model, 'UTF-8') > AI_MODEL_MAX_LENGTH) jsonOut(false, '模型名称长度无效');
            $parts = parse_url($baseUrl);
            if ($parts === false || !in_array(strtolower((string)($parts['scheme'] ?? '')), ['http', 'https'], true)
                || empty($parts['host']) || isset($parts['user']) || isset($parts['pass'])) {
                jsonOut(false, 'Base URL 必须是有效的 http(s) 地址');
            }
            $baseUrl = rtrim($baseUrl, '/');
            $settings = aiSettings();
            $encrypted = (string)($settings['api_key_encrypted'] ?? '');
            if ($apiKey !== '') $encrypted = aiEncryptApiKey($apiKey);
            dbQuery($db, "INSERT INTO ai_settings(id, api_key_encrypted, base_url, model, updated_by, updated_at)
                VALUES(1,?,?,?,?,CURRENT_TIMESTAMP)
                ON CONFLICT(id) DO UPDATE SET api_key_encrypted=excluded.api_key_encrypted,
                    base_url=excluded.base_url, model=excluded.model, updated_by=excluded.updated_by,
                    updated_at=CURRENT_TIMESTAMP", [$encrypted, $baseUrl, $model, $uid]);
            $config = aiConfig();
            jsonOut(true, 'AI 配置已保存', [
                'configured' => $config['api_key'] !== '',
                'api_key_masked' => aiMaskedApiKey($config['api_key']),
                'base_url' => $config['base_url'],
                'model' => $config['model'],
            ]);
            break;
        }

        case 'admin_ai_models': {
            $apiKey = trim((string)($_POST['api_key'] ?? ''));
            $baseUrl = trim((string)($_POST['base_url'] ?? ''));
            if (strlen($apiKey) > AI_API_KEY_MAX_LENGTH) jsonOut(false, 'API key 过长');
            if ($baseUrl === '') $baseUrl = aiConfig()['base_url'];
            if (strlen($baseUrl) > AI_BASE_URL_MAX_LENGTH) jsonOut(false, 'Base URL 过长');
            $parts = parse_url($baseUrl);
            if ($parts === false || !in_array(strtolower((string)($parts['scheme'] ?? '')), ['http', 'https'], true)
                || empty($parts['host']) || isset($parts['user']) || isset($parts['pass'])) {
                jsonOut(false, 'Base URL 必须是有效的 http(s) 地址');
            }
            if ($apiKey === '') $apiKey = aiConfig()['api_key'];
            if ($apiKey === '') jsonOut(false, '请先配置 API key');
            $result = aiModelsRequest($baseUrl, $apiKey);
            if (!$result['ok']) jsonOut(false, $result['message']);
            jsonOut(true, '', ['models' => $result['models']]);
            break;
        }

        case 'ai_status': {
            $date = platformChinaDate();
            $used = (int)(dbFetchOne($db, 'SELECT used_count FROM ai_usage_daily WHERE user_id=? AND usage_date=?', [$uid, $date])['used_count'] ?? 0);
            $config = aiConfig();
            jsonOut(true, '', [
                'available' => $config['api_key'] !== '',
                'daily_limit' => AI_DAILY_LIMIT,
                'used_count' => $used,
                'remaining' => max(0, AI_DAILY_LIMIT - $used),
                'usage_date' => $date,
                'model' => $config['model'],
            ]);
            break;
        }

        case 'ai_conversations': {
            $rows = dbFetchAll($db, "SELECT c.id, c.question_id, c.source, c.title, c.created_at, c.updated_at,
                    (SELECT content FROM ai_messages m WHERE m.conversation_id=c.id ORDER BY m.id DESC LIMIT 1) AS last_message,
                    (SELECT COUNT(*) FROM ai_messages m WHERE m.conversation_id=c.id) AS message_count
                FROM ai_conversations c WHERE c.user_id=? ORDER BY c.updated_at DESC, c.id DESC", [$uid]);
            foreach ($rows as &$row) {
                $row['id'] = (int)$row['id'];
                $row['question_id'] = (int)$row['question_id'];
                $row['message_count'] = (int)$row['message_count'];
                $row['created_at'] = platformUtcToChina($row['created_at']);
                $row['updated_at'] = platformUtcToChina($row['updated_at']);
            }
            unset($row);
            jsonOut(true, '', ['conversations' => $rows]);
            break;
        }

        case 'ai_conversation': {
            $id = (int)($_GET['id'] ?? 0);
            $conversation = aiConversationOwned($id, $uid);
            if (!$conversation) jsonOut(false, '会话不存在');
            $question = aiQuestion((int)$conversation['question_id']);
            if (!$question) jsonOut(false, '关联题目不存在');
            $messages = dbFetchAll($db, 'SELECT id, role, content, created_at FROM ai_messages WHERE conversation_id=? AND user_id=? ORDER BY id ASC', [$id, $uid]);
            foreach ($messages as &$message) {
                $message['id'] = (int)$message['id'];
                $message['created_at'] = platformUtcToChina($message['created_at']);
            }
            unset($message);
            $conversation['id'] = (int)$conversation['id'];
            $conversation['user_id'] = (int)$conversation['user_id'];
            $conversation['question_id'] = (int)$conversation['question_id'];
            $conversation['created_at'] = platformUtcToChina($conversation['created_at']);
            $conversation['updated_at'] = platformUtcToChina($conversation['updated_at']);
            jsonOut(true, '', ['conversation' => $conversation, 'question' => $question, 'messages' => $messages]);
            break;
        }

        case 'ai_conversation_create': {
            $questionId = (int)($_POST['question_id'] ?? 0);
            $question = aiQuestion($questionId);
            if (!$question) jsonOut(false, '题目不存在');
            $source = trim((string)($_POST['source'] ?? ''));
            if (mb_strlen($source, 'UTF-8') > 100) jsonOut(false, '来源不能超过100个字符');
            $plain = trim(strip_tags((string)($question['content'] ?? '')));
            $title = mb_substr($plain !== '' ? $plain : ('题目 Q' . $questionId), 0, 80, 'UTF-8');
            dbQuery($db, 'INSERT INTO ai_conversations(user_id, question_id, source, title) VALUES(?,?,?,?)', [$uid, $questionId, $source, $title]);
            $id = (int)$db->lastInsertRowID();
            jsonOut(true, '会话已创建', ['id' => $id, 'question_id' => $questionId, 'source' => $source, 'title' => $title]);
            break;
        }

        case 'ai_conversation_delete': {
            $id = (int)($_POST['id'] ?? 0);
            if (!aiConversationOwned($id, $uid)) jsonOut(false, '会话不存在');
            $db->exec('BEGIN IMMEDIATE');
            try {
                dbQuery($db, 'DELETE FROM ai_messages WHERE conversation_id=? AND user_id=?', [$id, $uid]);
                dbQuery($db, 'DELETE FROM ai_conversations WHERE id=? AND user_id=?', [$id, $uid]);
                $db->exec('COMMIT');
            } catch (Throwable $e) {
                try { $db->exec('ROLLBACK'); } catch (Throwable $ignored) {}
                throw $e;
            }
            jsonOut(true, '会话已删除');
            break;
        }

        case 'ai_chat': {
            $conversationId = (int)($_POST['conversation_id'] ?? 0);
            $message = trim((string)($_POST['message'] ?? ''));
            if ($message === '') aiChatFail('消息不能为空');
            if (mb_strlen($message, 'UTF-8') > AI_MESSAGE_MAX_LENGTH) aiChatFail('消息不能超过2000个字符');
            $conversation = aiConversationOwned($conversationId, $uid);
            if (!$conversation) aiChatFail('会话不存在');
            $question = aiQuestion((int)$conversation['question_id']);
            if (!$question) aiChatFail('关联题目不存在');

            $usageDate = platformChinaDate();
            $db->exec('BEGIN IMMEDIATE');
            try {
                $usage = dbFetchOne($db, 'SELECT used_count FROM ai_usage_daily WHERE user_id=? AND usage_date=?', [$uid, $usageDate]);
                $used = (int)($usage['used_count'] ?? 0);
                if ($used >= AI_DAILY_LIMIT) {
                    $db->exec('ROLLBACK');
                    aiChatFail('今日 AI 答疑次数已用完');
                }
                if ($usage) {
                    dbQuery($db, 'UPDATE ai_usage_daily SET used_count=used_count+1, updated_at=CURRENT_TIMESTAMP WHERE user_id=? AND usage_date=?', [$uid, $usageDate]);
                } else {
                    dbQuery($db, 'INSERT INTO ai_usage_daily(user_id, usage_date, used_count) VALUES(?,?,1)', [$uid, $usageDate]);
                }
                dbQuery($db, "INSERT INTO ai_messages(conversation_id,user_id,role,content) VALUES(?,?,'user',?)", [$conversationId, $uid, $message]);
                $userMessageId = (int)$db->lastInsertRowID();
                dbQuery($db, 'UPDATE ai_conversations SET updated_at=CURRENT_TIMESTAMP WHERE id=? AND user_id=?', [$conversationId, $uid]);
                $db->exec('COMMIT');
                $used++;
            } catch (Throwable $e) {
                try { $db->exec('ROLLBACK'); } catch (Throwable $ignored) {}
                error_log('ai usage/message transaction failed: ' . $e->getMessage());
                aiChatFail('AI 请求创建失败，请稍后重试');
            }

            $context = aiContextMessages($conversationId);
            if (session_status() === PHP_SESSION_ACTIVE) session_write_close();
            while (ob_get_level() > 0) @ob_end_flush();
            header('Content-Type: application/x-ndjson; charset=utf-8');
            header('Cache-Control: no-cache, no-store');
            header('X-Accel-Buffering: no');
            aiNdjson(['type' => 'meta', 'conversation_id' => $conversationId, 'used_count' => $used, 'remaining' => max(0, AI_DAILY_LIMIT - $used)]);

            $assistant = '';
            $result = aiStreamResponse($question, $context, static function (string $delta) use (&$assistant): void {
                $assistant .= $delta;
                aiNdjson(['type' => 'delta', 'delta' => $delta]);
            });
            if (!$result['ok']) {
                aiRollbackChatAttempt($db, $uid, $conversationId, $userMessageId, $usageDate);
                aiNdjson(['type' => 'error', 'message' => $result['message'], 'remaining' => max(0, AI_DAILY_LIMIT - $used + 1)]);
                exit;
            }
            if ($assistant === '') {
                aiRollbackChatAttempt($db, $uid, $conversationId, $userMessageId, $usageDate);
                aiNdjson(['type' => 'error', 'message' => 'AI 未返回有效内容', 'remaining' => max(0, AI_DAILY_LIMIT - $used + 1)]);
                exit;
            }
            try {
                dbQuery($db, "INSERT INTO ai_messages(conversation_id,user_id,role,content) VALUES(?,?,'assistant',?)", [$conversationId, $uid, $assistant]);
                dbQuery($db, 'UPDATE ai_conversations SET updated_at=CURRENT_TIMESTAMP WHERE id=? AND user_id=?', [$conversationId, $uid]);
                $messageId = (int)$db->lastInsertRowID();
                aiNdjson(['type' => 'done', 'message_id' => $messageId]);
            } catch (Throwable $e) {
                error_log('ai assistant save failed: ' . $e->getMessage());
                aiRollbackChatAttempt($db, $uid, $conversationId, $userMessageId, $usageDate);
                aiNdjson(['type' => 'error', 'message' => '回答保存失败，请稍后重试', 'remaining' => max(0, AI_DAILY_LIMIT - $used + 1)]);
            }
            exit;
        }

        case 'ai_agent_plan': {
            aiAgentPlan($db, $uid);
            break;
        }
    }
}

<?php
/** AI 答疑 actions。 */

function aiActionHandles(string $action): bool {
    return in_array($action, [
        'ai_status', 'ai_conversations', 'ai_conversation', 'ai_conversation_create',
        'ai_conversation_delete', 'ai_chat', 'admin_ai_config', 'admin_ai_config_save',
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
    }
}

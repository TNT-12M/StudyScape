<?php
/** AI 答疑 actions。 */

function aiActionHandles(string $action): bool {
    return in_array($action, [
        'ai_status', 'ai_conversations', 'ai_conversation', 'ai_conversation_create',
        'ai_conversation_delete', 'ai_chat',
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

function aiAction($db, string $action): void {
    $read = in_array($action, ['ai_status', 'ai_conversations', 'ai_conversation'], true);
    if ($action === 'ai_chat') {
        if (strtoupper((string)($_SERVER['REQUEST_METHOD'] ?? 'GET')) !== 'POST') aiChatFail('请使用 POST');
        if (!isLoggedIn()) aiChatFail('请先登录');
        $uid = (int)getUid();
        if (empty(platformVipInfo($uid)['active'])) aiChatFail('仅有效 VIP 可使用 AI 答疑');
    } else {
        aiRequireMethod($read ? 'GET' : 'POST');
        $uid = aiRequireVip();
    }

    switch ($action) {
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

<?php
/**
 * AI 答疑底座：数据结构、配置、上下文与 Responses API 流式客户端。
 */

_runOnce($db, 33, 'AI 答疑：会话、消息与每日用量', function () use ($db) {
    $db->exec("CREATE TABLE IF NOT EXISTS ai_conversations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        question_id INTEGER NOT NULL,
        source TEXT NOT NULL DEFAULT '',
        title TEXT NOT NULL DEFAULT '',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_ai_conversations_user ON ai_conversations(user_id, updated_at DESC, id DESC)");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_ai_conversations_question ON ai_conversations(question_id)");

    $db->exec("CREATE TABLE IF NOT EXISTS ai_messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        conversation_id INTEGER NOT NULL,
        user_id INTEGER NOT NULL,
        role TEXT NOT NULL,
        content TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_ai_messages_conversation ON ai_messages(conversation_id, id ASC)");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_ai_messages_user ON ai_messages(user_id, created_at DESC)");

    $db->exec("CREATE TABLE IF NOT EXISTS ai_usage_daily (
        user_id INTEGER NOT NULL,
        usage_date TEXT NOT NULL,
        used_count INTEGER NOT NULL DEFAULT 0,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(user_id, usage_date)
    )");
    $db->exec("CREATE UNIQUE INDEX IF NOT EXISTS idx_ai_usage_user_date ON ai_usage_daily(user_id, usage_date)");
});

_runOnce($db, 34, 'AI 答疑：管理配置', function () use ($db) {
    $db->exec("CREATE TABLE IF NOT EXISTS ai_settings (
        id INTEGER PRIMARY KEY CHECK(id=1),
        api_key_encrypted TEXT NOT NULL DEFAULT '',
        base_url TEXT NOT NULL DEFAULT '',
        model TEXT NOT NULL DEFAULT '',
        updated_by INTEGER,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )");
    $db->exec("INSERT OR IGNORE INTO ai_settings(id, api_key_encrypted, base_url, model) VALUES(1, '', '', '')");
});

_runOnce($db, 57, 'AI 助手：开关、VIP 策略与输出 token 额度', function () use ($db) {
    $settingsColumns = [
        'enabled' => 'INTEGER NOT NULL DEFAULT 1',
        'vip_required' => 'INTEGER NOT NULL DEFAULT 1',
        'user_daily_tokens' => 'INTEGER NOT NULL DEFAULT 500',
        'vip_daily_tokens' => 'INTEGER NOT NULL DEFAULT 1000',
    ];
    foreach ($settingsColumns as $column => $definition) {
        if (!tableHasColumn($db, 'ai_settings', $column)) {
            $db->exec("ALTER TABLE ai_settings ADD COLUMN {$column} {$definition}");
        }
    }
    if (!tableHasColumn($db, 'ai_usage_daily', 'output_tokens')) {
        $db->exec('ALTER TABLE ai_usage_daily ADD COLUMN output_tokens INTEGER NOT NULL DEFAULT 0');
    }
});

const AI_DAILY_LIMIT = 10;
const AI_MESSAGE_MAX_LENGTH = 2000;
const AI_CONTEXT_MAX_MESSAGES = 20;
const AI_CONTEXT_MAX_LENGTH = 24000;
const AI_API_KEY_MAX_LENGTH = 4096;
const AI_BASE_URL_MAX_LENGTH = 2048;
const AI_MODEL_MAX_LENGTH = 200;
const AI_KEY_CIPHERTEXT_PREFIX = 'v1:';

function aiEncryptionKey(): string {
    return sodium_crypto_generichash(
        'studyscape.ai.api-key.v1',
        loadPasswordKey(),
        SODIUM_CRYPTO_SECRETBOX_KEYBYTES
    );
}

function aiEncryptApiKey(string $apiKey): string {
    $nonce = random_bytes(SODIUM_CRYPTO_SECRETBOX_NONCEBYTES);
    $ciphertext = sodium_crypto_secretbox($apiKey, $nonce, aiEncryptionKey());
    return AI_KEY_CIPHERTEXT_PREFIX . base64_encode($nonce . $ciphertext);
}

function aiDecryptApiKey(string $encrypted): string {
    if ($encrypted === '') return '';
    if (!str_starts_with($encrypted, AI_KEY_CIPHERTEXT_PREFIX)) {
        throw new RuntimeException('AI API key 密文版本无效');
    }
    $packed = base64_decode(substr($encrypted, strlen(AI_KEY_CIPHERTEXT_PREFIX)), true);
    if ($packed === false || strlen($packed) <= SODIUM_CRYPTO_SECRETBOX_NONCEBYTES) {
        throw new RuntimeException('AI API key 密文格式无效');
    }
    $nonce = substr($packed, 0, SODIUM_CRYPTO_SECRETBOX_NONCEBYTES);
    $plaintext = sodium_crypto_secretbox_open(
        substr($packed, SODIUM_CRYPTO_SECRETBOX_NONCEBYTES),
        $nonce,
        aiEncryptionKey()
    );
    if ($plaintext === false) throw new RuntimeException('AI API key 密文无法解密');
    return $plaintext;
}

function aiSettings(): array {
    global $db;
    return dbFetchOne($db, 'SELECT api_key_encrypted, base_url, model, enabled, vip_required, user_daily_tokens, vip_daily_tokens, updated_by, updated_at FROM ai_settings WHERE id=1') ?: [];
}

function aiConfig(): array {
    $envKey = getenv('AI_API_KEY');
    $envBaseUrl = getenv('AI_BASE_URL');
    $envModel = getenv('AI_MODEL');
    $settings = aiSettings();
    $key = '';
    if ((string)($settings['api_key_encrypted'] ?? '') !== '') {
        try {
            $key = trim(aiDecryptApiKey((string)$settings['api_key_encrypted']));
        } catch (Throwable $e) {
            $key = '';
        }
    }
    if ($key === '') $key = $envKey === false ? '' : trim($envKey);
    $baseUrl = trim((string)($settings['base_url'] ?? ''));
    if ($baseUrl === '') $baseUrl = $envBaseUrl === false ? '' : trim($envBaseUrl);
    if ($baseUrl === '') $baseUrl = 'https://ai.88wk.org/v1';
    $model = trim((string)($settings['model'] ?? ''));
    if ($model === '') $model = $envModel === false ? '' : trim($envModel);
    if ($model === '') $model = 'gpt-6.1-sol';
    return [
        'api_key' => $key,
        'base_url' => rtrim($baseUrl, '/'),
        'model' => $model,
        'enabled' => (int)($settings['enabled'] ?? 1) === 1,
        'vip_required' => (int)($settings['vip_required'] ?? 1) === 1,
        'user_daily_tokens' => max(1, (int)($settings['user_daily_tokens'] ?? 500)),
        'vip_daily_tokens' => max(1, (int)($settings['vip_daily_tokens'] ?? 1000)),
    ];
}

function aiDailyTokenLimit(int $uid): int {
    $config = aiConfig();
    $vip = function_exists('platformVipInfo') ? platformVipInfo($uid) : ['active' => false];
    return !empty($vip['active']) ? $config['vip_daily_tokens'] : $config['user_daily_tokens'];
}

function aiOutputTokenCount(string $text, int $reported = 0): int {
    if ($reported > 0) return $reported;
    return max(1, (int)ceil(mb_strlen($text, 'UTF-8') / 2));
}

function aiRequireVip(): int {
    if (!isLoggedIn()) jsonOut(false, '请先登录');
    $uid = (int)getUid();
    if (empty(platformVipInfo($uid)['active'])) jsonOut(false, '仅有效 VIP 可使用 AI 答疑');
    return $uid;
}

function aiConversationOwned(int $conversationId, int $uid): ?array {
    global $db;
    if ($conversationId <= 0) return null;
    return dbFetchOne($db, 'SELECT * FROM ai_conversations WHERE id=? AND user_id=?', [$conversationId, $uid]);
}

function aiQuestion(int $questionId): ?array {
    global $db;
    if ($questionId <= 0) return null;
    return dbFetchOne($db, 'SELECT * FROM qdb.questions WHERE id=?', [$questionId]);
}

function aiQuestionPrompt(array $question): string {
    $json = json_encode($question, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    return "你是面向中国学生的耐心答疑老师。必须使用中文循序渐进地答疑，并严格基于下方题目的完整原始数据。先帮助学生识别已知条件和解题思路，再按需展开步骤；可以举一反三，但不得伪造题目条件、答案、知识点或来源。如果题目信息不足或原始数据内部矛盾，必须明确指出。不要声称看到了未提供的图片或材料。\n\n题目完整原始数据（JSON）：\n" . $json;
}

function aiContextMessages(int $conversationId): array {
    global $db;
    $rows = dbFetchAll($db, 'SELECT role, content FROM ai_messages WHERE conversation_id=? ORDER BY id DESC LIMIT ?', [$conversationId, AI_CONTEXT_MAX_MESSAGES]);
    $rows = array_reverse($rows);
    $selected = [];
    $total = 0;
    for ($i = count($rows) - 1; $i >= 0; $i--) {
        $content = (string)$rows[$i]['content'];
        $length = mb_strlen($content, 'UTF-8');
        if ($total + $length > AI_CONTEXT_MAX_LENGTH) {
            $remaining = AI_CONTEXT_MAX_LENGTH - $total;
            if ($remaining > 0) {
                $content = mb_substr($content, max(0, $length - $remaining), $remaining, 'UTF-8');
                array_unshift($selected, ['role' => (string)$rows[$i]['role'], 'content' => $content]);
            }
            break;
        }
        array_unshift($selected, ['role' => (string)$rows[$i]['role'], 'content' => $content]);
        $total += $length;
    }
    return $selected;
}

function aiNdjson(array $row): void {
    echo json_encode($row, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . "\n";
    if (function_exists('ob_flush')) @ob_flush();
    @flush();
}

function aiStreamResponse(array $question, array $messages, callable $onDelta): array {
    $config = aiConfig();
    if ($config['api_key'] === '') return ['ok' => false, 'message' => 'AI 服务未配置'];
    if (!function_exists('curl_init')) return ['ok' => false, 'message' => '服务器未启用 cURL'];

    $payload = json_encode([
        'model' => $config['model'],
        'instructions' => aiQuestionPrompt($question),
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
        CURLOPT_TIMEOUT => 180,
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

function aiStreamAssistantResponse(string $instructions, array $input, callable $onDelta, int $maxOutputTokens = 0): array {
    $config = aiConfig();
    if (!$config['enabled']) return ['ok' => false, 'message' => 'AI 功能当前已关闭'];
    if ($config['api_key'] === '') return ['ok' => false, 'message' => 'AI 服务未配置'];
    if (!function_exists('curl_init')) return ['ok' => false, 'message' => '服务器未启用 cURL'];

    $request = [
        'model' => $config['model'],
        'instructions' => $instructions,
        'input' => $input,
        'stream' => true,
    ];
    if ($maxOutputTokens > 0) $request['max_output_tokens'] = $maxOutputTokens;
    $payload = json_encode($request, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if ($payload === false) return ['ok' => false, 'message' => 'AI 请求编码失败'];

    $buffer = '';
    $assistant = '';
    $completed = false;
    $outputTokens = 0;
    $upstreamError = '';
    $handleEvent = static function (string $line) use (&$completed, &$outputTokens, &$upstreamError, $onDelta, &$assistant): void {
        $line = trim($line);
        if ($line === '' || !str_starts_with($line, 'data:')) return;
        $data = trim(substr($line, 5));
        if ($data === '' || $data === '[DONE]') return;
        $event = json_decode($data, true);
        if (!is_array($event)) return;
        $type = (string)($event['type'] ?? '');
        if ($type === 'response.output_text.delta') {
            $delta = (string)($event['delta'] ?? '');
            if ($delta !== '') {
                $assistant .= $delta;
                $onDelta($delta);
            }
        } elseif ($type === 'response.completed') {
            $completed = true;
            $outputTokens = (int)($event['response']['usage']['output_tokens'] ?? $event['usage']['output_tokens'] ?? 0);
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
        CURLOPT_TIMEOUT => 180,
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
    return ['ok' => true, 'message' => '', 'output_tokens' => aiOutputTokenCount($assistant, $outputTokens), 'assistant' => $assistant];
}

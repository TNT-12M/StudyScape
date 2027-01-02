<?php
/**
 * /api.php 入口闸门（在会话 / 数据库 / 安全扫描之前执行）
 *
 * 背景：
 *   以前未识别的 action 也会走完整个 bootstrap（session_start、SQLite 迁移、伪 Cron 日志扫描），
 *   最后才返回 HTTP 200 的「未知操作」。对只读探测/扫描器来说，这类请求可能被同步日志扫描
 *   或数据库锁拖住，直到 Nginx 600s 超时才断开，白占 PHP-FPM worker 与连接。
 *
 * 本闸门做四件事：
 *   1. action 白名单校验（唯一事实来源 core/23_action_registry.php）：
 *        缺少 action        → 400 missing_action
 *        格式不合法          → 400 invalid_action
 *        未识别 action       → 404 unknown_action（不建会话、不连库、不触发扫描）
 *        探测过于频繁        → 429 too_many_requests（按 IP 固定窗口限流）
 *   2. 每 IP 并发上限（API_MAX_CONCURRENT_PER_IP，默认 8）：用 flock 槽位占位，
 *      请求结束/进程退出自动释放，避免慢请求占满 PHP-FPM worker。
 *   3. 慢请求日志：耗时超过 SLOW_REQUEST_LOG_MS（默认 2000ms）写入
 *      runtime/logs/slow-requests.log（JSONL），记录 action / 状态码 / 耗时 / 峰值内存。
 *   4. 普通接口 CPU 执行时间兜底（API_MAX_EXECUTION_TIME，默认 120s；长任务 action 豁免）。
 */

require_once __DIR__ . '/23_action_registry.php';

$GLOBALS['_ss_req_started_at'] = microtime(true);
$GLOBALS['_ss_gate_action'] = '';
$GLOBALS['_ss_gate_result'] = '';
$GLOBALS['_ss_gate_slots'] = [];

if (!function_exists('studyscapeGateClientIp')) {
    /** 限流/日志使用的客户端 IP：只取 TCP 对端地址，不信任可伪造的 X-Forwarded-For */
    function studyscapeGateClientIp(): string {
        $ip = trim((string)($_SERVER['REMOTE_ADDR'] ?? ''));
        return $ip !== '' ? $ip : '0.0.0.0';
    }
}

if (!function_exists('studyscapeGateJson')) {
    /** 立即输出结构化 JSON 并结束请求（闸门阶段不依赖 jsonOut / $_SESSION） */
    function studyscapeGateJson(int $status, string $code, string $message, array $extra = []): void {
        if (!headers_sent()) {
            http_response_code($status);
            header('Content-Type: application/json; charset=utf-8');
            header('Cache-Control: no-store, no-cache, must-revalidate');
            header('X-Content-Type-Options: nosniff');
            if ($status === 429) {
                header('Retry-After: ' . max(1, (int)($extra['retry_after'] ?? 60)));
            }
        }
        $payload = [
            'success' => false,
            'code' => $code,
            'message' => $message,
            'data' => null,
        ];
        if (isset($extra['retry_after'])) {
            $payload['retry_after'] = max(1, (int)$extra['retry_after']);
        }
        echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }
}

if (!function_exists('studyscapeGateLog')) {
    /** 追加 JSONL 日志到 runtime/logs/；目录不可写时退回 PHP error_log */
    function studyscapeGateLog(string $filename, array $record): void {
        $record = ['time' => date('c')] + $record;
        $line = json_encode($record, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        if ($line === false) return;
        $dir = studyscape_root() . '/runtime/logs';
        if (!is_dir($dir) && !@mkdir($dir, 0750, true) && !is_dir($dir)) {
            @error_log('[studyscape-gate] ' . $line);
            return;
        }
        @file_put_contents($dir . '/' . $filename, $line . "\n", FILE_APPEND | LOCK_EX);
    }
}

if (!function_exists('studyscapeGateCounterHit')) {
    /**
     * 固定窗口计数器（按 IP 分文件，flock 串行化）
     * 返回 ['allowed'=>bool, 'count'=>int, 'retry_after'=>int]
     * 运行目录不可写时 fail-open（只放行不限流），保证不影响正常业务。
     */
    function studyscapeGateCounterHit(string $bucket, int $limit, int $window): array {
        $failOpen = ['allowed' => true, 'count' => 0, 'retry_after' => 0];
        $dir = studyscape_root() . '/runtime/cache/action_gate';
        if (!is_dir($dir) && !@mkdir($dir, 0750, true) && !is_dir($dir)) return $failOpen;

        // 低概率清理 1 天前的旧计数器文件，避免被大量伪造 IP 撑满目录
        if (random_int(1, 200) === 1) {
            foreach ((array)glob($dir . '/*.json') as $old) {
                $mtime = @filemtime($old);
                if ($mtime !== false && $mtime < time() - 86400) @unlink($old);
            }
        }

        $file = $dir . '/' . preg_replace('/[^a-zA-Z0-9_.-]/', '_', $bucket) . '.json';
        $fp = @fopen($file, 'c+');
        if (!$fp) return $failOpen;

        $allowed = true;
        $count = 0;
        $retryAfter = 0;
        try {
            if (@flock($fp, LOCK_EX)) {
                rewind($fp);
                $raw = stream_get_contents($fp);
                $data = $raw !== false && $raw !== '' ? json_decode($raw, true) : null;
                $now = time();
                $start = is_array($data) ? (int)($data['start'] ?? 0) : 0;
                $cnt = is_array($data) ? (int)($data['count'] ?? 0) : 0;
                if ($start <= 0 || $now - $start >= $window) {
                    $start = $now;
                    $cnt = 0;
                }
                $cnt++;
                if ($cnt > $limit) {
                    $allowed = false;
                    $retryAfter = max(1, $window - ($now - $start));
                }
                $count = $cnt;
                ftruncate($fp, 0);
                rewind($fp);
                fwrite($fp, json_encode(['start' => $start, 'count' => $cnt, 'updated' => $now]));
                fflush($fp);
                @flock($fp, LOCK_UN);
            }
        } finally {
            @fclose($fp);
        }
        return ['allowed' => $allowed, 'count' => $count, 'retry_after' => $retryAfter];
    }
}

if (!function_exists('studyscapeGateAcquireSlot')) {
    /**
     * 每 IP 并发槽位：对第 0..N-1 个锁文件尝试非阻塞独占锁。
     * 锁句柄保存在 $GLOBALS 中，请求结束（含 exit）时进程关闭文件自动释放，不会产生脏计数。
     */
    function studyscapeGateAcquireSlot(string $ip, int $max): bool {
        if ($max <= 0) return true;
        $dir = studyscape_root() . '/runtime/cache/action_gate/conc';
        if (!is_dir($dir) && !@mkdir($dir, 0750, true) && !is_dir($dir)) return true;
        $base = $dir . '/' . substr(hash('sha256', $ip), 0, 24);
        for ($i = 0; $i < $max; $i++) {
            $fp = @fopen($base . '.' . $i . '.lock', 'c');
            if (!$fp) continue;
            if (@flock($fp, LOCK_EX | LOCK_NB)) {
                $GLOBALS['_ss_gate_slots'][] = $fp;
                return true;
            }
            @fclose($fp);
        }
        return false;
    }
}

if (!function_exists('studyscapeGateSlowLog')) {
    /** 请求结束（正常/异常/exit）时统一记录慢请求 */
    function studyscapeGateSlowLog(): void {
        $t0 = $GLOBALS['_ss_req_started_at'] ?? null;
        if (!is_float($t0) && !is_int($t0)) return;
        $threshold = envInt('SLOW_REQUEST_LOG_MS', 2000);
        if ($threshold <= 0) return;
        $ms = (int)round((microtime(true) - (float)$t0) * 1000);
        if ($ms < $threshold) return;
        $status = http_response_code();
        $uid = 0;
        if (isset($_SESSION) && is_array($_SESSION)) $uid = (int)($_SESSION['uid'] ?? 0);
        studyscapeGateLog('slow-requests.log', [
            'event' => 'slow_request',
            'ms' => $ms,
            'method' => (string)($_SERVER['REQUEST_METHOD'] ?? ''),
            'action' => (string)($GLOBALS['_ss_gate_action'] ?? ''),
            'result' => (string)($GLOBALS['_ss_gate_result'] ?? ''),
            'status' => $status === false ? 200 : (int)$status,
            'ip' => studyscapeGateClientIp(),
            'path' => (string)(parse_url((string)($_SERVER['REQUEST_URI'] ?? ''), PHP_URL_PATH) ?? ''),
            'uid' => $uid,
            'peak_mb' => round(memory_get_peak_usage(true) / 1048576, 1),
        ]);
    }
}

register_shutdown_function('studyscapeGateSlowLog');

// ===================== 1. action 读取与白名单校验 =====================
$rawAction = $_POST['action'] ?? $_GET['action'] ?? '';
if (!is_string($rawAction)) {
    $GLOBALS['_ss_gate_result'] = 'invalid_action';
    studyscapeGateJson(400, 'invalid_action', 'action 参数格式不正确');
}
$action = trim($rawAction);
$GLOBALS['_ss_gate_action'] = $action;

if ($action === '') {
    $GLOBALS['_ss_gate_result'] = 'missing_action';
    studyscapeGateJson(400, 'missing_action', '缺少 action 参数，请通过 ?action=xxx 或表单字段 action 指定接口');
}
if (!preg_match('/^[a-z][a-z0-9_]{1,63}$/', $action)) {
    $GLOBALS['_ss_gate_result'] = 'invalid_action';
    studyscapeGateJson(400, 'invalid_action', 'action 参数格式不正确');
}

$actionRegistry = require __DIR__ . '/23_action_registry.php';
$actionWhitelist = $actionRegistry['actions'] ?? [];
$longRunningActions = $actionRegistry['long_running'] ?? [];

if (!isset($actionWhitelist[$action])) {
    // 未知 action：按 IP 固定窗口限流 + 抽样记日志，立即 404（不建会话、不连库、不触发扫描）
    $ip = studyscapeGateClientIp();
    $limit = max(1, envInt('API_BAD_ACTION_LIMIT', 30));
    $window = max(10, envInt('API_BAD_ACTION_WINDOW', 60));
    $hit = studyscapeGateCounterHit('bad_' . substr(hash('sha256', $ip), 0, 32), $limit, $window);
    $GLOBALS['_ss_gate_result'] = 'unknown_action';

    // 每个窗口只在首次与触达上限时记日志，避免被扫描器刷爆磁盘
    if ($hit['count'] === 1 || $hit['count'] === $limit + 1) {
        studyscapeGateLog('action-probes.log', [
            'event' => 'unknown_action',
            'ip' => $ip,
            'action' => substr($action, 0, 64),
            'method' => (string)($_SERVER['REQUEST_METHOD'] ?? ''),
            'path' => (string)(parse_url((string)($_SERVER['REQUEST_URI'] ?? ''), PHP_URL_PATH) ?? ''),
            'ua' => substr((string)($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 160),
            'window_count' => $hit['count'],
        ]);
    }
    if (!$hit['allowed']) {
        studyscapeGateJson(429, 'too_many_requests', '请求过于频繁，请稍后重试', ['retry_after' => $hit['retry_after']]);
    }
    studyscapeGateJson(404, 'unknown_action', '未知接口 action：' . $action);
}

// ===================== 2. 每 IP 并发上限 =====================
$maxConcurrent = envInt('API_MAX_CONCURRENT_PER_IP', 8);
if ($maxConcurrent > 0 && !studyscapeGateAcquireSlot(studyscapeGateClientIp(), $maxConcurrent)) {
    $GLOBALS['_ss_gate_result'] = 'too_many_concurrent';
    studyscapeGateJson(429, 'too_many_concurrent', '当前请求过多，请稍后重试', ['retry_after' => 5]);
}

// ===================== 3. 普通接口 CPU 执行时间兜底 =====================
// 仅对直接访问 /api.php 的普通 action 生效；长任务 action 与 /upload.php 入口保持原有上限。
if (!isset($longRunningActions[$action])
    && basename((string)($_SERVER['SCRIPT_FILENAME'] ?? '')) === 'api.php') {
    $apiMaxExec = envInt('API_MAX_EXECUTION_TIME', 120);
    if ($apiMaxExec > 0) @set_time_limit($apiMaxExec);
}

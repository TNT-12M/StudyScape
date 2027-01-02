<?php

function chinaTodayUtcBounds(): array {
    $china = new DateTimeZone('Asia/Shanghai');
    $utc = new DateTimeZone('UTC');
    $start = new DateTimeImmutable('today', $china);
    $end = $start->modify('+1 day');
    return [$start->setTimezone($utc)->format('Y-m-d H:i:s'), $end->setTimezone($utc)->format('Y-m-d H:i:s')];
}

// 当前自然月（北京时间）的 UTC 起止时间
function currentMonthUtcBounds(): array {
    $china = new DateTimeZone('Asia/Shanghai');
    $utc = new DateTimeZone('UTC');
    $start = new DateTimeImmutable('first day of this month midnight', $china);
    $end = new DateTimeImmutable('first day of next month midnight', $china);
    return [$start->setTimezone($utc)->format('Y-m-d H:i:s'), $end->setTimezone($utc)->format('Y-m-d H:i:s')];
}

function createAuthorizationNotification(int $targetUid, string $type, string $label): void {
    global $db;
    // issue #5：通知目标不再按用户名 'lian' 查（初始 root 身份已收敛到 is_initial_root 字段，
    // 按名字查会在账号缺失/异常时静默丢失通知）。改为通知所有在职 root，初始 root 排前。
    $target = dbFetchOne($db, "SELECT username FROM users WHERE id=?", [$targetUid]);
    if (!$target) return;
    $roots = dbFetchAll($db, "SELECT id FROM users WHERE (is_initial_root=1 OR role='root') AND is_active=1 ORDER BY is_initial_root DESC");
    if (!$roots) return;
    $operator = (string)($_SESSION['username'] ?? '管理员');
    $title = '授权动态';
    $body = sprintf('%s 将用户 %s %s。', $operator, (string)$target['username'], $label);
    try {
        foreach ($roots as $rootRow) {
            $rootId = (int)$rootRow['id'];
            if ($rootId === $targetUid) continue; // 不给被操作对象自己发
            dbQuery($db, "INSERT INTO notifications(user_id,type,title,body,related_id,audience) VALUES(?,?,?,?,?,?)", [$rootId, $type, $title, $body, $targetUid, 'admin']);
        }
    } catch (Throwable $e) {
        error_log('authorization notification failed: ' . $e->getMessage());
    }
}

// 个人通知（站内通知，不写公告表）
function notifyUser(int $targetUid, string $type, string $title, string $body, int $relatedId = 0, string $audience = 'user'): void {
    global $db;
    if ($targetUid <= 0) return;
    $audience = $audience === 'admin' ? 'admin' : 'user';
    try {
        dbQuery($db, "INSERT INTO notifications(user_id,type,title,body,related_id,audience) VALUES(?,?,?,?,?,?)",
            [$targetUid, $type, $title, $body, $relatedId > 0 ? $relatedId : null, $audience]);
    } catch (Throwable $e) {
        error_log('notifyUser failed: ' . $e->getMessage());
    }
}

// 通知所有 root（内容管理员上传后提醒审核用）
function notifyRoots(string $type, string $title, string $body, int $relatedId = 0): int {
    global $db;
    $count = 0;
    try {
        $rows = dbFetchAll($db, "SELECT id FROM users WHERE role='root' AND is_active=1");
        foreach ($rows as $row) {
            notifyUser((int)$row['id'], $type, $title, $body, $relatedId, 'admin');
            $count++;
        }
    } catch (Throwable $e) {
        error_log('notifyRoots failed: ' . $e->getMessage());
    }
    return $count;
}

// 内容管理员上传内容后提醒 root（站内通知，不写公告）
function notifyRootsOnContentUpload(string $title, string $body, int $relatedId = 0): void {
    $me = currentUser();
    if (!is_array($me) || ($me['role'] ?? '') !== 'content_admin') return;
    notifyRoots('content_upload', $title, $body, $relatedId);
}

// app_settings 键值读写（引导弹窗等站点级配置）
function appSettingGet(string $key, string $default = ''): string {
    global $db;
    try {
        $row = dbFetchOne($db, "SELECT v FROM app_settings WHERE k=?", [$key]);
        return $row ? (string)$row['v'] : $default;
    } catch (Throwable $_) {
        return $default;
    }
}

function appSettingSet(string $key, string $value): void {
    global $db;
    try {
        dbQuery($db, "INSERT INTO app_settings(k,v,updated_at) VALUES(?,?,CURRENT_TIMESTAMP)
            ON CONFLICT(k) DO UPDATE SET v=excluded.v, updated_at=CURRENT_TIMESTAMP", [$key, $value]);
    } catch (Throwable $e) {
        error_log('appSettingSet failed: ' . $e->getMessage());
    }
}

function invalidateSession() {
    $_SESSION = [];
    if (ini_get('session.use_cookies')) {
        $params = session_get_cookie_params();
        // 使用与签发时一致的 HttpOnly / Secure / SameSite 属性过期 Cookie，确保浏览器真正删除。
        setcookie(session_name(), '', [
            'expires'  => time() - 42000,
            'path'     => $params['path'] ?: '/',
            'domain'   => $params['domain'] ?? '',
            'secure'   => (bool)($params['secure'] ?? false),
            'httponly' => (bool)($params['httponly'] ?? true),
            'samesite' => ($params['samesite'] ?? '') ?: 'Lax',
        ]);
        unset($_COOKIE[session_name()]);
    }
    session_destroy();
}

function getUid() {
    return $_SESSION['user_id'] ?? null;
}

// SQLite CURRENT_TIMESTAMP 使用 UTC 保存；用户界面统一显示中国标准时间。
function formatDbUtcTimestamp($value) {
    if ($value === null || $value === '') return $value;

    $utc = new DateTimeZone('UTC');
    $china = new DateTimeZone('Asia/Shanghai');
    $dt = DateTimeImmutable::createFromFormat('!Y-m-d H:i:s', (string)$value, $utc);
    if (!$dt) return $value;

    return $dt->setTimezone($china)->format('Y-m-d H:i:s');
}

function formatUserTimestamps(array $user): array {
    foreach (['created_at', 'last_login'] as $field) {
        if (array_key_exists($field, $user)) {
            $user[$field] = formatDbUtcTimestamp($user[$field]);
        }
    }
    return $user;
}

// ===== P0-A6: 管理员操作审计日志 =====
function log_admin_action(string $action, $target_uid = null): void {
    $logDir = __DIR__ . '/../../../data/logs';
    if (!is_dir($logDir)) @mkdir($logDir, 0755, true);
    $line = json_encode([
        'time'       => gmdate('Y-m-d H:i:s'),
        'action'     => $action,
        'admin_id'   => $_SESSION['user_id'] ?? null,
        'admin_name' => $_SESSION['username'] ?? null,
        'target_uid' => $target_uid,
        'ip'         => $_SERVER['REMOTE_ADDR'] ?? '',
        'ua'         => $_SERVER['HTTP_USER_AGENT'] ?? ''
    ], JSON_UNESCAPED_UNICODE);
    @file_put_contents($logDir . '/admin_access.log', $line . PHP_EOL, FILE_APPEND);
}

// ===== P0-A4: 登录限流（Session + IP 文件双通道） =====
// 设计原则：优先放行正常用户的手滑输错，仅对"明显是机器/脚本在乱试"的行为加锁。
// 判定维度：① 5 分钟内同 IP 累计失败次数（兜底）② 60 秒内突发失败次数 ③ 5 分钟内尝试的不同用户名数（枚举特征）
define('LOGIN_THROTTLE_SESSION_MAX', 10);    // 会话级：累计 10 次失败才短锁
define('LOGIN_THROTTLE_SESSION_LOCK', 60);   // 会话级：仅锁 60 秒，避免正常用户被长时间拦在门外
define('LOGIN_THROTTLE_IP_MAX', 30);         // IP 级：5 分钟内累计 30 次失败（兜底阈值，明显高于正常手滑）
define('LOGIN_THROTTLE_IP_LOCK', 300);       // IP 级：锁 5 分钟（原 30 分钟过重）
define('LOGIN_THROTTLE_BURST_WINDOW', 60);   // 突发判定窗口：60 秒
define('LOGIN_THROTTLE_BURST_MAX', 8);       // 60 秒内失败 8 次 → 判定为脚本爆破
define('LOGIN_THROTTLE_USER_DIVERSITY_MAX', 8); // 5 分钟内尝试 8 个不同用户名 → 判定为账号枚举

// 邮箱验证码发码防护常量
define('EMAIL_CODE_DAILY_MAX', 15);           // 每邮箱每用途每天最多 15 次
define('EMAIL_CODE_IP_HOURLY_MAX', 10);       // 每 IP 每小时总共最多 10 次发码请求
define('EMAIL_CODE_IP_DIVERSITY_MAX', 5);     // 每 IP 在窗口内发往不同邮箱最多 5 个
define('EMAIL_CODE_IP_DIVERSITY_WINDOW', 3600); // 去重窗口 1 小时

function loginThrottleIpFile(): string {
    $ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
    $safeIp = preg_replace('/[^a-fA-F0-9.:_-]/', '_', $ip);
    $logDir = __DIR__ . '/../../../data/logs';
    if (!is_dir($logDir)) @mkdir($logDir, 0755, true);
    return $logDir . '/login_throttle_' . $safeIp . '.json';
}

function checkLoginThrottle(): bool {
    // 会话级检查
    if (!empty($_SESSION['login_lock_until']) && time() < $_SESSION['login_lock_until']) {
        return false;
    }
    // IP 级检查
    $file = loginThrottleIpFile();
    if (is_file($file)) {
        $raw = @json_decode(@file_get_contents($file), true);
        if (is_array($raw)) {
            if (!empty($raw['lock_until']) && time() < $raw['lock_until']) return false;
        }
    }
    return true;
}

// 获取当前登录失败状态（剩余次数、是否锁定、锁定剩余秒数）
function getLoginThrottleStatus(): array {
    $sessionFail = (int)($_SESSION['login_fail_count'] ?? 0);
    $sessionLockLeft = 0;
    if (!empty($_SESSION['login_lock_until'])) {
        $sessionLockLeft = max(0, (int)$_SESSION['login_lock_until'] - time());
    }
    $ipFail = 0;
    $ipLockLeft = 0;
    $file = loginThrottleIpFile();
    if (is_file($file)) {
        $raw = @json_decode(@file_get_contents($file), true);
        if (is_array($raw)) {
            $now = time();
            $fails = is_array($raw['fails'] ?? null) ? $raw['fails'] : [];
            $fails = array_values(array_filter($fails, function ($t) use ($now) {
                return ($now - $t) < 300;
            }));
            $ipFail = count($fails);
            if (!empty($raw['lock_until'])) {
                $ipLockLeft = max(0, (int)$raw['lock_until'] - $now);
            }
        }
    }
    $sessionRemaining = max(0, LOGIN_THROTTLE_SESSION_MAX - $sessionFail);
    $ipRemaining = max(0, LOGIN_THROTTLE_IP_MAX - $ipFail);
    $remaining = min($sessionRemaining, $ipRemaining);
    $lockLeft = max($sessionLockLeft, $ipLockLeft);
    return [
        'remaining' => $remaining,
        'lock_left' => $lockLeft,
        'locked' => $lockLeft > 0,
    ];
}

function recordLoginFail(?string $username = null): void {
    // 会话级计数：仅当累计失败达到阈值才短时间锁定，避免手滑一两次就被拦
    $_SESSION['login_fail_count'] = ($_SESSION['login_fail_count'] ?? 0) + 1;
    if ($_SESSION['login_fail_count'] >= LOGIN_THROTTLE_SESSION_MAX) {
        $_SESSION['login_lock_until'] = time() + LOGIN_THROTTLE_SESSION_LOCK;
    }
    // IP 级（文件）：记录失败时间点与尝试过的用户名，用于行为判定
    $file = loginThrottleIpFile();
    $now  = time();
    $data = ['fails' => [], 'usernames' => [], 'lock_until' => 0];
    if (is_file($file)) {
        $raw = @json_decode(@file_get_contents($file), true);
        if (is_array($raw)) {
            $data = array_replace($data, $raw);
            if (!is_array($data['fails'] ?? null)) $data['fails'] = [];
            if (!is_array($data['usernames'] ?? null)) $data['usernames'] = [];
        }
    }
    // 清理过期记录（5 分钟内）
    $data['fails'] = array_values(array_filter($data['fails'], function ($t) use ($now) {
        return ($now - $t) < 300;
    }));
    foreach ($data['usernames'] as $name => $t) {
        if (($now - (int)$t) >= 300) unset($data['usernames'][$name]);
    }
    $data['fails'][] = $now;
    if ($username !== null && $username !== '') {
        $data['usernames'][$username] = $now;
    }

    // 行为判定：突发高频（脚本爆破特征）或 用户名离散度高（枚举特征）才判定为明显恶意
    $burst = 0;
    foreach ($data['fails'] as $t) {
        if (($now - $t) < LOGIN_THROTTLE_BURST_WINDOW) $burst++;
    }
    $distinctUsers = count($data['usernames']);
    $obviousAttack = ($burst >= LOGIN_THROTTLE_BURST_MAX)
        || ($distinctUsers >= LOGIN_THROTTLE_USER_DIVERSITY_MAX);

    if (count($data['fails']) >= LOGIN_THROTTLE_IP_MAX || $obviousAttack) {
        $data['lock_until'] = $now + LOGIN_THROTTLE_IP_LOCK;
    }
    @file_put_contents($file, json_encode($data, JSON_UNESCAPED_UNICODE));
}

function clearLoginFail(): void {
    $_SESSION['login_fail_count'] = 0;
    unset($_SESSION['login_lock_until']);
    $file = loginThrottleIpFile();
    if (is_file($file)) @unlink($file);
}

function issueApiLoginToken(SQLite3 $db, string $username, string $password): array {
    $username = trim($username);
    if (!checkLoginThrottle()) {
        recordLoginFail($username);
        $status = getLoginThrottleStatus();
        $mins = (int)ceil($status['lock_left'] / 60);
        return ['success' => false, 'message' => "登录尝试次数过多，请 {$mins} 分钟后再试", 'data' => ['throttle' => $status]];
    }

    $user = null;
    if ($username !== '' && $password !== '') {
        $user = dbFetchOne($db, 'SELECT * FROM users WHERE username=?', [$username]);
    }
    if (!$user || !passwordMatches((string)$user['password'], $password) || !(int)$user['is_active']) {
        recordLoginFail($username);
        $status = getLoginThrottleStatus();
        $message = $status['locked']
            ? '登录尝试次数过多，请 ' . (int)ceil($status['lock_left'] / 60) . ' 分钟后再试'
            : "用户名或密码错误，还可尝试 {$status['remaining']} 次";
        return ['success' => false, 'message' => $message, 'data' => ['throttle' => $status]];
    }

    if (passwordNeedsRehash((string)$user['password'])) {
        dbQuery($db, 'UPDATE users SET password=? WHERE id=?', [encryptPassword($password), (int)$user['id']]);
    }
    clearLoginFail();
    $role = (string)($user['role'] ?? '') !== '' ? (string)$user['role'] : ((int)($user['is_admin'] ?? 0) ? 'root' : 'user');
    do {
        $token = rtrim(strtr(base64_encode(random_bytes(32)), '+/', '-_'), '=');
    } while (str_starts_with($token, 'ssq_'));
    $expiresAt = gmdate('Y-m-d H:i:s', time() + 30 * 86400);
    $userId = (int)$user['id'];
    dbQuery($db, 'DELETE FROM api_login_tokens WHERE user_id=? AND (expires_at<=CURRENT_TIMESTAMP OR revoked_at IS NOT NULL)', [$userId]);
    dbQuery($db, 'INSERT INTO api_login_tokens(user_id, token_hash, expires_at) VALUES(?, ?, ?)', [$userId, hash('sha256', $token), $expiresAt]);
    dbQuery($db, 'DELETE FROM api_login_tokens WHERE user_id=? AND revoked_at IS NULL AND expires_at>CURRENT_TIMESTAMP AND id NOT IN (SELECT id FROM api_login_tokens WHERE user_id=? AND revoked_at IS NULL AND expires_at>CURRENT_TIMESTAMP ORDER BY created_at DESC, id DESC LIMIT 5)', [$userId, $userId]);
    dbQuery($db, 'UPDATE users SET last_login=CURRENT_TIMESTAMP, last_login_ip=?, last_login_time=? WHERE id=?', [
        $_SERVER['REMOTE_ADDR'] ?? '',
        date('Y-m-d H:i:s'),
        $userId,
    ]);
    if (function_exists('platformStatsBump')) platformStatsBump('user_login');

    return ['success' => true, 'message' => '登录成功', 'data' => [
        'token_type' => 'Bearer',
        'token' => $token,
        'expires_at' => $expiresAt . ' UTC',
        'session' => [
            'user_id' => $userId,
            'username' => (string)$user['username'],
            'role' => $role,
            'is_admin' => in_array($role, ['root', 'content_admin'], true),
            'is_initial_root' => (bool)($user['is_initial_root'] ?? false),
            'permissions' => contentPermissions($role),
        ],
    ]];
}

// SQLite 操作
function dbQuery($db, $sql, $params = []) {
    $stmt = $db->prepare($sql);
    if ($stmt === false) {
        throw new Exception("SQL准备失败: " . $db->lastErrorMsg());
    }
    foreach ($params as $k => $v) {
        $stmt->bindValue($k + 1, $v);
    }
    $result = $stmt->execute();
    if ($result === false) {
        throw new Exception("SQL执行失败: " . $db->lastErrorMsg());
    }
    return $result;
}

function dbFetchAll($db, $sql, $params = []) {
    $res = dbQuery($db, $sql, $params);
    $list = [];
    while ($row = $res->fetchArray(SQLITE3_ASSOC)) {
        $list[] = $row;
    }
    return $list;
}

function dbFetchOne($db, $sql, $params = []) {
    $arr = dbFetchAll($db, $sql, $params);
    return $arr[0] ?? null;
}

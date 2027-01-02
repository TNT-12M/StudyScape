<?php

// 内联只读动作（访问统计 / 站点图标）不写会话：先释放 session 锁，避免占用并发请求
if (isset($action) && in_array((string)$action, ['record_visit', 'site_icon', 'qr_image'], true) && session_status() === PHP_SESSION_ACTIVE) {
    $ssInlUid = (int)($_SESSION['user_id'] ?? 0);
    if ($ssInlUid > 0 && time() - (int)($_SESSION['presence_at'] ?? 0) >= 60) {
        $_SESSION['presence_at'] = time();
        $GLOBALS['ss_presence_uid'] = $ssInlUid;
    }
    session_write_close();
    unset($ssInlUid);
}

function recordSiteVisit(): void {
    global $db;
    if (siteStatBlockedAction((string)($_POST['action'] ?? $_GET['action'] ?? ''))) return;
    try {
        $date = siteStatDate();
        $visitor = ensureVisitorCookie();
        $hash = siteVisitorHash($visitor, $date);
        if (!siteRateAllowed('visit:' . substr($hash, 0, 48), 2, 60)) return;
        $db->exec('BEGIN IMMEDIATE');
        // PV：每次访问都累加
        $db->exec("INSERT INTO site_visit_daily(stat_date, uv_count, pv_count, updated_at) VALUES('" . SQLite3::escapeString($date) . "', 0, 1, CURRENT_TIMESTAMP) ON CONFLICT(stat_date) DO UPDATE SET pv_count=pv_count+1, updated_at=CURRENT_TIMESTAMP");
        // UV：同一访客当天只计一次
        $stmt = $db->prepare('INSERT OR IGNORE INTO site_visit_daily_visitors(stat_date, visitor_hash) VALUES(?, ?)');
        $stmt->bindValue(1, $date, SQLITE3_TEXT);
        $stmt->bindValue(2, $hash, SQLITE3_TEXT);
        $stmt->execute();
        if ($db->changes() > 0) {
            $db->exec("INSERT INTO site_visit_daily(stat_date, uv_count, updated_at) VALUES('" . SQLite3::escapeString($date) . "', 1, CURRENT_TIMESTAMP) ON CONFLICT(stat_date) DO UPDATE SET uv_count=uv_count+1, updated_at=CURRENT_TIMESTAMP");
        }
        $db->exec('COMMIT');
    } catch (Throwable $e) {
        try { $db->exec('ROLLBACK'); } catch (Throwable $ignored) {}
        error_log('site visit failed: ' . $e->getMessage());
    }
}

// 记录登录用户的最近活跃时间（60 秒内只写一次，用于在线人数统计）
function touchUserPresence(): void {
    global $db;
    // 只读接口已提前释放会话锁：活跃时间已在释放前写入 $_SESSION，这里只需补一次落库
    if (!empty($GLOBALS['ss_presence_uid'])) {
        $earlyUid = (int)$GLOBALS['ss_presence_uid'];
        $GLOBALS['ss_presence_uid'] = 0;
        try {
            dbQuery($db, 'UPDATE users SET last_seen_at=CURRENT_TIMESTAMP WHERE id=?', [$earlyUid]);
        } catch (Throwable $e) {
            error_log('touch presence failed: ' . $e->getMessage());
        }
        return;
    }
    $uid = (int)($_SESSION['uid'] ?? 0);
    if ($uid <= 0) return;
    $now = time();
    if ($now - (int)($_SESSION['presence_at'] ?? 0) < 60) return;
    $_SESSION['presence_at'] = $now;
    try {
        dbQuery($db, 'UPDATE users SET last_seen_at=CURRENT_TIMESTAMP WHERE id=?', [$uid]);
    } catch (Throwable $e) {
        error_log('touch presence failed: ' . $e->getMessage());
    }
}

// 验证码图片
if ($action === 'record_visit') {
    recordSiteVisit();
    jsonOut(true, '', ['recorded' => true, 'stat_date' => siteStatDate()]);
}

// 群聊/公众号二维码图片（存放在项目 data/qr 目录，仅允许固定 key）
if ($action === 'qr_image') {
    $key = (string)($_GET['key'] ?? '');
    if (!in_array($key, ['wechat-group', 'official-account'], true)) {
        http_response_code(404);
        exit;
    }
    $qrDir = dirname(dirname(dirname(__DIR__))) . '/data/qr';
    $matches = glob($qrDir . '/' . $key . '.*') ?: [];
    $path = $matches[0] ?? '';
    $info = $path !== '' ? @getimagesize($path) : false;
    if (!$info) {
        http_response_code(404);
        exit;
    }
    header('Content-Type: ' . $info['mime']);
    header('Content-Length: ' . (int)filesize($path));
    header('Cache-Control: no-cache, max-age=0, must-revalidate');
    header('X-Content-Type-Options: nosniff');
    readfile($path);
    exit;
}

// 全站站点图标（存放在项目 data/branding 目录，上传后全站生效）
if ($action === 'site_icon') {
    $iconDir = dirname(dirname(dirname(__DIR__))) . '/data/branding';
    $matches = glob($iconDir . '/site-icon.*') ?: [];
    $path = $matches[0] ?? '';
    $info = $path !== '' ? @getimagesize($path) : false;
    if (!$info) {
        http_response_code(404);
        exit;
    }
    $iconMtime = @filemtime($path) ?: time();
    $iconEtag = '"' . dechex($iconMtime) . '-' . (int)filesize($path) . '"';
    // 图标很少变化：允许浏览器缓存（带 v= 版本号时一年 immutable）；避免每次进入学境都重复拉取图标
    $iconHasVersion = isset($_GET['v']) && (string)$_GET['v'] !== '';
    header('Content-Type: ' . $info['mime']);
    header('ETag: ' . $iconEtag);
    header('Cache-Control: ' . ($iconHasVersion ? 'public, max-age=31536000, immutable' : 'public, max-age=86400'));
    if (trim((string)($_SERVER['HTTP_IF_NONE_MATCH'] ?? '')) === $iconEtag) {
        http_response_code(304);
        exit;
    }
    header('Content-Length: ' . (int)filesize($path));
    header('X-Content-Type-Options: nosniff');
    readfile($path);
    exit;
}

// 用户头像（上传后由 GD 重新编码为 256×256 JPEG，存放于 data/avatars）
if ($action === 'avatar_image') {
    $uid = (int)($_GET['uid'] ?? 0);
    $token = (string)($_GET['f'] ?? '');
    $avatarDir = dirname(dirname(dirname(__DIR__))) . '/data/avatars';
    $avatarPath = '';
    if ($token !== '' && preg_match('/^[0-9a-f]{32}$/', $token)) {
        $avatarPath = $avatarDir . '/' . $token . '.jpg';
    } elseif ($uid > 0) {
        // 兼容旧版按 uid 命名的头像
        $avatarPath = $avatarDir . '/' . $uid . '.jpg';
    }
    if ($avatarPath === '' || !is_file($avatarPath)) {
        http_response_code(404);
        exit;
    }
    header('Content-Type: image/jpeg');
    header('Content-Length: ' . (int)filesize($avatarPath));
    header('X-Content-Type-Options: nosniff');
    header('Cache-Control: public, max-age=86400, immutable');
    readfile($avatarPath);
    exit;
}

if ($action === 'captcha') {
    try {
        $builder = createCaptcha();
        // 用较强的抗 OCR 配置: buildAgainstOCR 自带扭曲 + 干扰线 + 噪点
        $builder->buildAgainstOCR(150, 50);
        // 降低颜色对比度, 让 OCR 更难识别; 背景 220, 文字偏深灰
        $builder->setBackgroundColor(220, 220, 220);
        $builder->setTextColor(50, 50, 50);
        $builder->setLineColor(160, 160, 160);
        // ★ Gregwar output() 不发 Content-Type, 必须显式发; 默认 jpeg (见 CaptchaBuilder::$imageType)
        header('Content-Type: image/' . $builder->getImageType());
        $builder->output();
    } catch (\Throwable $e) {
        // Gregwar 依赖 GD 扩展 + TTF 字体, 失败时回退到旧版简单验证码
        header("Content-type: image/png");
        $code = $_SESSION['captcha_code'] ?? 'ERROR';
        $im = imagecreate(150, 50);
        $bg = imagecolorallocate($im, 220, 220, 220);
        $txtcolor = imagecolorallocate($im, 50, 50, 50);
        $linecolor = imagecolorallocate($im, 160, 160, 160);
        for ($i = 0; $i < 3; $i++) {
            imageline($im, 0, random_int(0, 50), 150, random_int(0, 50), $linecolor);
        }
        for ($i = 0; $i < 30; $i++) {
            imagesetpixel($im, random_int(0, 150), random_int(0, 50), $linecolor);
        }
        imagestring($im, 5, 40, 14, $code, $txtcolor);
        imagepng($im);
        imagedestroy($im);
    }
    exit;
}

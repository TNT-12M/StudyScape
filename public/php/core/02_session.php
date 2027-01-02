<?php
// ===== 会话 Cookie 安全加固 =====
// 登录态只通过 HttpOnly Cookie 提交给 PHP；脚本无法读取会话标识。
// HTTPS 由 PHP 直连或反向代理终止时都启用 Secure；代理未传 X-Forwarded-Proto 时
// 可用 SESSION_COOKIE_SECURE=true 显式开启。本地纯 HTTP 联调不可强制 Secure。
function studyscapeIsHttps(): bool {
    $https = (!empty($_SERVER['HTTPS']) && strtolower((string)$_SERVER['HTTPS']) !== 'off')
        || (int)($_SERVER['SERVER_PORT'] ?? 0) === 443;
    if (!$https && !empty($_SERVER['HTTP_X_FORWARDED_PROTO'])) {
        $forwardedProto = strtolower(trim(explode(',', (string)$_SERVER['HTTP_X_FORWARDED_PROTO'])[0]));
        $https = $forwardedProto === 'https';
    }
    return $https || envBool('SESSION_COOKIE_SECURE', false);
}

// 禁止把会话标识写进 URL，并拒绝服务端未签发的 Session ID（防会话固定）。
ini_set('session.use_only_cookies', '1');
ini_set('session.use_strict_mode', '1');
session_set_cookie_params([
    'lifetime' => 0,
    'path'     => '/',
    'httponly' => true,
    'samesite' => 'Lax',
    'secure'   => studyscapeIsHttps(),
]);
session_start();

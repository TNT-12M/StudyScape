<?php
/**
 * 会员激活码 —— 工具函数
 *
 * 依赖（在 api.php 中已先加载）：
 *   04_config_and_auth.php  loadPasswordKey()
 *   12_user_and_db.php      dbQuery / dbFetchOne（业务层用，本文件不直接依赖）
 *
 * 激活码密文格式（base64url，无 padding）：
 *   iv(16) . hmac(32) . ciphertext
 *   明文 = JSON: { uid, nick, mail, dur, cid, nonce }
 *   密钥 = sha256(loadPasswordKey() . "member_code")  32 字节
 */

// 派生会员专用密钥（32 字节，AES-256）
function memberKey(): string {
    static $key = null;
    if ($key === null) {
        $key = hash('sha256', loadPasswordKey() . 'member_code', true);
    }
    return $key;
}

function memberBase64UrlEncode(string $data): string {
    return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
}

function memberBase64UrlDecode(string $data): ?string {
    $pad = strlen($data) % 4;
    if ($pad) $data .= str_repeat('=', 4 - $pad);
    $raw = base64_decode(strtr($data, '-_', '+/'), true);
    return $raw === false ? null : $raw;
}

// 加密生成激活码密文
function memberEncryptCode(array $payload): string {
    $json = json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if ($json === false) {
        throw new RuntimeException('会员码明文序列化失败');
    }
    $key = memberKey();
    $iv = random_bytes(16);
    $cipher = openssl_encrypt($json, 'aes-256-cbc', $key, OPENSSL_RAW_DATA, $iv);
    if ($cipher === false) {
        throw new RuntimeException('会员码加密失败');
    }
    $sig = hash_hmac('sha256', $iv . $cipher, $key, true);
    return memberBase64UrlEncode($iv . $sig . $cipher);
}

// 解密校验激活码，失败返回 null
function memberDecryptCode(string $code): ?array {
    $code = trim($code);
    if ($code === '') return null;
    $raw = memberBase64UrlDecode($code);
    if ($raw === null || strlen($raw) < 48) return null; // 16 iv + 32 sig = 48
    $iv = substr($raw, 0, 16);
    $sig = substr($raw, 16, 32);
    $cipher = substr($raw, 48);
    $key = memberKey();
    $expected = hash_hmac('sha256', $iv . $cipher, $key, true);
    if (!hash_equals($expected, $sig)) return null;
    $json = openssl_decrypt($cipher, 'aes-256-cbc', $key, OPENSSL_RAW_DATA, $iv);
    if ($json === false) return null;
    $data = json_decode($json, true);
    if (!is_array($data)) return null;
    return $data;
}

// 当前 UTC 时间字符串（与 SQLite CURRENT_TIMESTAMP 一致）
function memberNowUtc(): string {
    return gmdate('Y-m-d H:i:s');
}

// UTC 时间加天数
function memberAddDaysUtc(string $utc, int $days): string {
    $ts = strtotime($utc . ' UTC');
    if ($ts === false) $ts = time();
    return gmdate('Y-m-d H:i:s', $ts + $days * 86400);
}

// 判断用户是否为有效会员（DB 存 UTC）
function memberIsActive($user): bool {
    if (!is_array($user)) return false;
    if (empty($user['is_member'])) return false;
    if (empty($user['member_until'])) return false;
    $ts = strtotime($user['member_until'] . ' UTC');
    return $ts !== false && $ts >= time();
}

// 站点根 URL（用于生成邮件确认链接），优先环境变量，否则推断
function appSiteUrl(): string {
    $env = getenv('SITE_URL');
    if ($env === false) $env = getenv('APP_URL');
    if ($env !== false && trim($env) !== '') {
        return rtrim(trim($env), '/');
    }
    $host = $_SERVER['HTTP_HOST'] ?? 'x9b1.cc';
    $scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'https';
    return $scheme . '://' . $host;
}

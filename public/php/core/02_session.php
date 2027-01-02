<?php
// ===== P0-A3: Session 安全加固 =====
$secure = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off');
session_set_cookie_params([
    'lifetime' => 0,
    'path'     => '/',
    'httponly' => true,
    'samesite' => 'Lax',
    'secure'   => $secure,
]);
session_start();

// 只读接口：会话已建立（含 csrf_token）且无需回写会话时，读完立刻释放 session 文件锁，
// 避免并发读接口在 session_start() 处串行排队（进入学境时 6+ 个首屏请求同时发出）。
// 会话活跃时间（presence_at）在释放前顺手写一次，再由 api.php 里的 touchUserPresence() 落库。
$_ssEarlyAction = (string)($_POST['action'] ?? $_GET['action'] ?? '');
if ($_ssEarlyAction !== '' && isset($_SESSION['csrf_token']) && sessionLockReleaseAction($_ssEarlyAction)) {
    $_ssEarlyUid = (int)($_SESSION['user_id'] ?? 0);
    if ($_ssEarlyUid > 0) {
        $ssNow = time();
        if ($ssNow - (int)($_SESSION['presence_at'] ?? 0) >= 60) {
            $_SESSION['presence_at'] = $ssNow;
            $GLOBALS['ss_presence_uid'] = $_ssEarlyUid;
        }
    }
    session_write_close();
}
unset($_ssEarlyAction, $_ssEarlyUid, $ssNow);

<?php
/**
 * 蛋仔实验室 · 操作录像上传 / 下载
 *
 * 微信内置浏览器会拦截 <a download href="blob:...">，生成一个 0 字节的同名文件。
 * 因此微信/手机端改为先把录像上传到学习台，再用普通 HTTP 链接下载。
 * 文件保存在项目根目录 runtime/lab_recordings（不在 Web 根内），
 * 下载地址使用 128 位随机 token 作为不可猜测凭证。
 */

function labRecordingActionHandles(string $action): bool {
    return in_array($action, ['lab_record_upload', 'lab_record_download'], true);
}

function labRecordingDir(): string {
    return studyscape_root() . '/runtime/lab_recordings';
}

function labRecordingCleanName(string $name, string $ext): string {
    $name = trim(str_replace(["\r", "\n", "\0"], '', $name));
    $name = preg_replace('/[\\\\\/:*?"<>|]+/u', '_', $name) ?? '';
    $name = trim((string)$name, ". \t");
    if ($name === '') $name = '蛋仔实验室_操作录像';
    if (!preg_match('/\.(webm|mp4)$/i', $name)) $name .= '.' . $ext;
    if (mb_strlen($name) > 120) {
        $base = mb_substr($name, 0, 110);
        $name = $base . '.' . $ext;
    }
    return $name;
}

function labRecordingAction($db, string $action): void {
    $dir = labRecordingDir();
    if ($action === 'lab_record_upload') {
        if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') jsonOut(false, '请求方式不正确');
        if (!isLoggedIn()) jsonOut(false, '请先登录后再导出录像');
        $uid = (int)getUid();
        if (!siteRateAllowed('lab_record_upload_' . $uid, 20, 3600)) jsonOut(false, '导出录像过于频繁，请稍后再试');
        $file = $_FILES['file'] ?? null;
        if (!is_array($file) || !isset($file['tmp_name']) || ($file['error'] ?? UPLOAD_ERR_NO_FILE) === UPLOAD_ERR_NO_FILE) {
            jsonOut(false, '没有收到录像文件，请重试');
        }
        $err = (int)($file['error'] ?? UPLOAD_ERR_OK);
        if ($err !== UPLOAD_ERR_OK) {
            $msg = in_array($err, [UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE], true)
                ? '录像超过 50MB 上限，请缩短实验录制后重试'
                : '录像上传中断，请重试';
            jsonOut(false, $msg);
        }
        $tmp = (string)$file['tmp_name'];
        if (!is_file($tmp) || !is_uploaded_file($tmp)) jsonOut(false, '没有收到录像文件，请重试');
        $size = (int)filesize($tmp);
        if ($size <= 0) jsonOut(false, '录像数据为空，请重新录制');
        if ($size > 50 * 1024 * 1024) jsonOut(false, '录像超过 50MB 上限，请缩短实验录制后重试');

        $fh = @fopen($tmp, 'rb');
        $head = $fh ? (string)fread($fh, 32) : '';
        if ($fh) fclose($fh);
        $ext = '';
        if (substr($head, 0, 4) === "\x1A\x45\xDF\xA3") $ext = 'webm';
        elseif (substr($head, 4, 4) === 'ftyp') $ext = 'mp4';
        if ($ext === '') jsonOut(false, '录像格式无法识别，仅支持 WebM / MP4');

        if (!is_dir($dir) && !@mkdir($dir, 0755, true) && !is_dir($dir)) jsonOut(false, '录像存储目录不可写');
        $writable = is_writable($dir);
        if (!$writable) {
            // Windows 下 PHP 的 is_writable 偶尔对实际可写目录返回 false，落一次探针文件确认真实写权限。
            $probe = $dir . DIRECTORY_SEPARATOR . '.write_probe_' . bin2hex(random_bytes(4));
            if (@file_put_contents($probe, '') !== false) {
                @unlink($probe);
                $writable = true;
            }
        }
        if (!$writable) jsonOut(false, '录像存储目录不可写');

        $token = bin2hex(random_bytes(16));
        $stored = $token . '.' . $ext;
        if (!@move_uploaded_file($tmp, $dir . DIRECTORY_SEPARATOR . $stored)) jsonOut(false, '保存录像失败，请重试');

        // 顺手清理 7 天前的临时录像，避免占用空间（失败不影响本次导出）
        foreach ((array)@glob($dir . DIRECTORY_SEPARATOR . '*.{webm,mp4}', GLOB_BRACE) as $old) {
            if (is_string($old) && is_file($old) && @filemtime($old) < time() - 7 * 86400) @unlink($old);
        }

        $name = labRecordingCleanName((string)($_POST['name'] ?? ''), $ext);
        $url = '/api.php?action=lab_record_download&token=' . $token . '&name=' . rawurlencode($name);
        jsonOut(true, '录像已保存', [
            'token' => $token,
            'url' => $url,
            'name' => $name,
            'size' => $size,
            'mime' => $ext === 'mp4' ? 'video/mp4' : 'video/webm',
        ]);
    }

    // ---------- 下载 ----------
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    if (!in_array($method, ['GET', 'HEAD'], true)) {
        http_response_code(405);
        header('Allow: GET, HEAD');
        exit;
    }
    $token = (string)($_GET['token'] ?? '');
    if (!preg_match('/^[a-f0-9]{32}$/', $token)) {
        http_response_code(404);
        header('Content-Type: text/plain; charset=utf-8');
        echo '录像不存在或已过期';
        exit;
    }
    $path = '';
    $ext = '';
    foreach (['webm', 'mp4'] as $candidate) {
        $try = $dir . DIRECTORY_SEPARATOR . $token . '.' . $candidate;
        if (is_file($try)) { $path = $try; $ext = $candidate; break; }
    }
    if ($path === '') {
        http_response_code(404);
        header('Content-Type: text/plain; charset=utf-8');
        echo '录像不存在或已过期';
        exit;
    }
    $size = (int)filesize($path);
    if ($size <= 0) {
        http_response_code(404);
        header('Content-Type: text/plain; charset=utf-8');
        echo '录像文件为空，请重新录制';
        exit;
    }
    $inline = (string)($_GET['inline'] ?? '') === '1';
    $rawName = (string)($_GET['name'] ?? '');
    $name = labRecordingCleanName($rawName, $ext);
    $asciiName = 'lab-recording.' . $ext;
    $mime = $ext === 'mp4' ? 'video/mp4' : 'video/webm';

    $start = 0;
    $end = $size - 1;
    $status = 200;
    $range = (string)($_SERVER['HTTP_RANGE'] ?? '');
    if ($range !== '' && preg_match('/^bytes=(\d*)-(\d*)$/', trim($range), $m)) {
        if ($m[1] === '' && $m[2] === '') {
            http_response_code(416);
            header('Content-Range: bytes */' . $size);
            exit;
        }
        if ($m[1] === '') {
            $suffix = (int)$m[2];
            $start = max(0, $size - $suffix);
        } else {
            $start = (int)$m[1];
            if ($m[2] !== '') $end = min($end, (int)$m[2]);
        }
        if ($start > $end || $start >= $size) {
            http_response_code(416);
            header('Content-Range: bytes */' . $size);
            exit;
        }
        $status = 206;
    }
    $length = $end - $start + 1;

    if (session_status() === PHP_SESSION_ACTIVE) session_write_close();
    @set_time_limit(0);
    http_response_code($status);
    header('Content-Type: ' . $mime);
    header('Content-Length: ' . $length);
    header('Content-Disposition: ' . ($inline ? 'inline' : 'attachment') . '; filename="' . $asciiName . '"; filename*=UTF-8\'\'' . rawurlencode($name));
    header('Accept-Ranges: bytes');
    header('Cache-Control: private, max-age=0, no-store');
    header('X-Content-Type-Options: nosniff');
    if ($status === 206) header('Content-Range: bytes ' . $start . '-' . $end . '/' . $size);
    if ($method === 'HEAD') exit;

    $fh = @fopen($path, 'rb');
    if (!$fh) exit;
    fseek($fh, $start);
    $remaining = $length;
    while ($remaining > 0 && !feof($fh)) {
        $chunk = fread($fh, (int)min(65536, $remaining));
        if ($chunk === false || $chunk === '') break;
        echo $chunk;
        $remaining -= strlen($chunk);
        @flush();
    }
    fclose($fh);
    exit;
}

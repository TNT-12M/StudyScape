<?php
// ===================== 家里云存储 bridge 辅助函数 =====================
// bridge HTTP 接口走 localhost:1201 (Python asyncio HTTP server)
if (!function_exists('_bridge_storage')) {
    /**
     * 调家里云 bridge HTTP 接口（存储相关）
     * @param string $path   如 '/storage/store'
     * @param array  $body   JSON body
     * @return array ['ok'=>bool, 'status'=>int, 'data'=>array, 'error'=>string]
     */
    /**
     * 调用家里云存储桥。
     * @param int $retries 仅对“连接失败/超时”等传输层错误重试；业务错误不重试
     *                     （避免对耗时的 PDF 渲染重复触发）
     */
    function _bridge_storage(string $path, array $body, int $retries = 0, int $timeout = 190): array {
        $url = "http://127.0.0.1:1201{$path}";
        $json = json_encode($body, JSON_UNESCAPED_UNICODE);
        $last = ['ok' => false, 'status' => 0, 'data' => [], 'error' => 'curl 失败'];
        $attempts = max(1, $retries + 1);
        for ($i = 0; $i < $attempts; $i++) {
            $ch = curl_init($url);
            curl_setopt_array($ch, [
                CURLOPT_POST           => true,
                CURLOPT_POSTFIELDS     => $json,
                CURLOPT_HTTPHEADER     => ['Content-Type: application/json'],
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_TIMEOUT        => $timeout,  // PDF 水印渲染可能需要数分钟
                CURLOPT_CONNECTTIMEOUT => 10,
                CURLOPT_TCP_KEEPALIVE  => 1,
            ]);
            $resp = curl_exec($ch);
            $httpCode = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
            $err = curl_error($ch);
            curl_close($ch);

            // 传输层失败（无 HTTP 响应）：可安全重试
            if ($resp === false || $httpCode === 0) {
                $last = ['ok' => false, 'status' => 0, 'data' => [], 'error' => $err ?: '存储桥连接失败'];
                if ($i < $attempts - 1) usleep(800000 * ($i + 1));
                continue;
            }
            $data = json_decode($resp, true) ?: [];
            $bridgeOk = ($httpCode >= 200 && $httpCode < 300) && !empty($data['ok']);
            return ['ok' => $bridgeOk, 'status' => $httpCode, 'data' => $data, 'error' => $data['error'] ?? ''];
        }
        return $last;
    }

    function _bridge_storage_download(array $body, string $tmpPath, string $expectedSha = ''): array {
        $fh = @fopen($tmpPath, 'w+b');
        if (!$fh) return ['ok' => false, 'status' => 0, 'error' => '无法创建下载临时文件'];

        $headers = [];
        $ch = curl_init('http://127.0.0.1:1201/storage/retrieve');
        curl_setopt_array($ch, [
            CURLOPT_POST => true,
            CURLOPT_POSTFIELDS => json_encode($body, JSON_UNESCAPED_UNICODE),
            CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
            CURLOPT_FILE => $fh,
            CURLOPT_HEADERFUNCTION => static function ($curl, string $line) use (&$headers): int {
                $pos = strpos($line, ':');
                if ($pos !== false) {
                    $headers[strtolower(trim(substr($line, 0, $pos)))] = trim(substr($line, $pos + 1));
                }
                return strlen($line);
            },
            CURLOPT_TIMEOUT => 190,
            CURLOPT_CONNECTTIMEOUT => 5,
        ]);
        $ok = curl_exec($ch);
        $status = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $error = curl_error($ch);
        curl_close($ch);
        fflush($fh);
        fclose($fh);

        if ($ok === false || $status < 200 || $status >= 300) {
            @unlink($tmpPath);
            return ['ok' => false, 'status' => $status, 'error' => $error ?: "存储后端返回 HTTP {$status}"];
        }

        $actualSize = (int)(filesize($tmpPath) ?: 0);
        $headerSize = filter_var($headers['x-storage-size'] ?? null, FILTER_VALIDATE_INT);
        $headerSha = strtolower((string)($headers['x-storage-sha256'] ?? ''));
        $actualSha = hash_file('sha256', $tmpPath);
        if ($headerSize === false || $headerSize < 0 || $actualSize !== $headerSize
            || !preg_match('/^[a-f0-9]{64}$/', $headerSha) || !hash_equals($headerSha, $actualSha)
            || ($expectedSha !== '' && !hash_equals(strtolower($expectedSha), $actualSha))) {
            @unlink($tmpPath);
            return ['ok' => false, 'status' => 502, 'error' => '下载文件大小或 SHA256 校验失败'];
        }
        return ['ok' => true, 'status' => $status, 'size' => $actualSize, 'sha256' => $actualSha];
    }

    /** 文件 → base64 + SHA256 */
    function _file_b64_sha(string $absPath): array {
        $raw = file_get_contents($absPath);
        return [base64_encode($raw), hash('sha256', $raw), strlen($raw)];
    }

    /**
     * 流式下载：从桥边读边发给用户，不落地 tmp，消除"双重传输"。
     * 桥 /storage/retrieve 已是 HTTP 流式 + X-Storage-* 响应头。
     * 边下边累计 SHA256，结束写入日志（不在下载前阻塞校验）。
     * @return bool 是否成功开始并完整输出
     */
    function _bridge_storage_stream(array $body, string $filename, ?int &$outSize, ?string &$outSha): bool {
        $headers = [];
        $sent = 0;
        $hashCtx = hash_init('sha256');
        $httpCode = 0;
        $ch = curl_init('http://127.0.0.1:1201/storage/retrieve');
        curl_setopt_array($ch, [
            CURLOPT_POST => true,
            CURLOPT_POSTFIELDS => json_encode($body, JSON_UNESCAPED_UNICODE),
            CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
            CURLOPT_HEADERFUNCTION => static function ($curl, string $line) use (&$headers): int {
                $pos = strpos($line, ':');
                if ($pos !== false) {
                    $headers[strtolower(trim(substr($line, 0, $pos)))] = trim(substr($line, $pos + 1));
                }
                return strlen($line);
            },
            CURLOPT_WRITEFUNCTION => static function ($curl, string $data) use (&$sent, &$hashCtx, &$headers, $filename, &$httpCode): int {
                if ($httpCode === 0) $httpCode = (int)curl_getinfo($curl, CURLINFO_HTTP_CODE);
                if ($httpCode < 200 || $httpCode >= 300) {
                    return 0; // 后端错误，中止，不输出错误页字节
                }
                if ($sent === 0) {
                    // 首个 body 块到达时，PHP 尚未 flush，可安全设置响应头
                    $size = $headers['x-storage-size'] ?? null;
                    if ($size !== null && $size !== '') header('Content-Length: ' . (int)$size);
                    header('Content-Type: application/octet-stream');
                    header('X-Content-Type-Options: nosniff');
                    // 关闭 nginx 对 FastCGI 响应的缓冲，边收边发，显著降低“开始下载”的等待
                    header('X-Accel-Buffering: no');
                    header('Cache-Control: no-store, no-cache, must-revalidate');
                    header('Pragma: no-cache');
                    if (preg_match('/MSIE|Trident|Edge/i', $_SERVER['HTTP_USER_AGENT'] ?? '')) {
                        header('Content-Disposition: attachment; filename="' . rawurlencode($filename) . '"');
                    } else {
                        header('Content-Disposition: attachment; filename="' . str_replace('"', '', $filename) . '"; filename*=UTF-8\'\'' . rawurlencode($filename));
                    }
                }
                echo $data;
                hash_update($hashCtx, $data);
                $sent += strlen($data);
                if (connection_status() !== 0) return 0;
                if (function_exists('ob_flush')) @ob_flush();
                @flush();
                return strlen($data);
            },
            CURLOPT_TIMEOUT => 0,
            CURLOPT_CONNECTTIMEOUT => 5,
            CURLOPT_BUFFERSIZE => 262144,
            CURLOPT_TCP_KEEPALIVE => 1,
            // 30 秒内低于 1KB/s 视为卡死，及时中断，避免用户端长时间空等
            CURLOPT_LOW_SPEED_LIMIT => 1024,
            CURLOPT_LOW_SPEED_TIME => 30,
        ]);
        // 关闭 PHP 自身输出缓冲，确保首块立即下发
        while (ob_get_level() > 0) { @ob_end_flush(); }
        $ok = curl_exec($ch);
        $status = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);
        $outSize = $sent;
        $outSha = hash_final($hashCtx, false);
        return $ok !== false && $status >= 200 && $status < 300 && $sent > 0;
    }
}

// ===================== 压缩包解压 helper（顶级函数，material_upload / material_extract 共用）=====================
// 参数: $f = $_FILES['file'] 数组; $realName = 原始文件名; $ext = strtolower(pathinfo(...))
// 逻辑: move -> 解压到 materials/tmp_extract/{token}/ -> 返回清单 (jsonOut 直接 exit)
if (!function_exists('_material_extract_archive')) {
    function _material_extract_archive(array $f, string $realName, string $ext): void {
        $matDir = __DIR__ . '/../../../materials';
        $tmpRoot = $matDir . '/tmp_extract';
        if (!is_dir($tmpRoot)) @mkdir($tmpRoot, 0755, true);
        $token = 'ext_' . bin2hex(random_bytes(8));
        $tmpDir = $tmpRoot . '/' . $token;
        if (!@mkdir($tmpDir, 0750, true)) jsonOut(false, '临时目录创建失败');

        $absPath = (string)($f['tmp_name'] ?? '');
        $archiveStored = $matDir . '/tmp_extract/' . $token . '.' . $ext;
        if (!move_uploaded_file($absPath, $archiveStored)) jsonOut(false, '压缩包保存失败');

        $okExt = ['pdf','doc','docx','txt','md','xls','xlsx','ppt','pptx','jpg','jpeg','png','gif','webp','bmp'];
        $files = [];

        // ZIP: PHP ZipArchive（宝塔通常装了 ext-zip）
        if ($ext === 'zip' && class_exists('ZipArchive')) {
            $za = new ZipArchive();
            $res = $za->open($archiveStored);
            if ($res === true) {
                for ($i = 0; $i < $za->numFiles; $i++) {
                    $name = $za->getNameIndex($i);
                    if ($name === false || str_ends_with($name, '/')) continue;
                    if (str_contains($name, '..') || str_starts_with($name, '/')) continue;  // 路径穿越防护
                    $ze = strtolower(pathinfo($name, PATHINFO_EXTENSION));
                    if (!in_array($ze, $okExt, true)) continue;
                    $za->extractTo($tmpDir, [$name]);
                    $bn = basename($name);
                    $dst = $tmpDir . '/' . $bn;
                    if (!file_exists($dst)) continue;
                    $stat = $za->statIndex($i);
                    $files[] = ['filename' => $bn, 'size' => (int)($stat['size'] ?? (filesize($dst) ?: 0)), 'can_import' => true];
                }
                $za->close();
            }
        }
        // RAR / 7Z / 其他: shell 命令 fallback
        elseif ($ext === 'rar') {
            @shell_exec('unrar x -o+ -y -idq ' . escapeshellarg($archiveStored) . ' ' . escapeshellarg($tmpDir . '/'));
        } else {
            @shell_exec('unzip -o ' . escapeshellarg($archiveStored) . ' -d ' . escapeshellarg($tmpDir) . ' 2>/dev/null');
        }

        // shell 解压的: 扫描目录收集（包括嵌套子目录 → 扁平化）
        if (count($files) === 0) {
            foreach (glob($tmpDir . '/**/*', GLOB_BRACE) as $fp) {
                if (!is_file($fp)) continue;
                $bn = basename($fp);
                if ($bn === basename($archiveStored)) continue;
                $ze = strtolower(pathinfo($bn, PATHINFO_EXTENSION));
                if (!in_array($ze, $okExt, true)) continue;
                if (dirname($fp) !== $tmpDir) @rename($fp, $tmpDir . '/' . $bn);
                $files[] = ['filename' => $bn, 'size' => (int)(filesize($fp) ?: 0), 'can_import' => true];
            }
        }

        // 同 basename 去重
        $seenF = [];
        $files = array_values(array_filter($files, function ($f) use (&$seenF) {
            if (isset($seenF[$f['filename']])) return false;
            $seenF[$f['filename']] = true; return true;
        }));

        @unlink($archiveStored);  // 清源压缩包

        if (count($files) === 0) {
            @rmdir($tmpDir);
            jsonOut(false, '压缩包里没有找到可导入的文件（仅支持: ' . implode('/', $okExt) . '）');
        }

        @file_put_contents($tmpDir . '/.meta', json_encode(['created' => time(), 'archive_name' => $realName], JSON_UNESCAPED_UNICODE));

        jsonOut(true, '解压成功，共 ' . count($files) . ' 个可导入文件', [
            'token' => $token,
            'tmp_dir' => $tmpDir,
            'files' => $files,
            'education_level_default' => validateEducationLevel($_POST['education_level'] ?? 'junior'),
            'subject_default' => sanitizeInput($_POST['subject'] ?? ''),
        ]);
    }
}

// ===================== API处理 =====================

// ===== 统一滑动验证码校验辅助函数（纯无状态 phgors/gocaptcha）=====
// 答案存 session['captcha_block_'.$purpose]，成功后清防重放
function authSlideVerify(string $purpose, bool $clearOnSuccess = true): bool {
    if (!class_exists(\Phgors\GoCaptcha\Slide\SlideValidator::class)) return false;
    $sessionKey = 'captcha_block_' . $purpose;
    $block = $_SESSION[$sessionKey] ?? null;
    if (!$block) return false;
    $offsetX = (int)($_POST['captcha_r'] ?? 0);
    $offsetY = (int)($_POST['captcha_y'] ?? 0);
    if ($offsetX <= 0) return false;
    $valid = \Phgors\GoCaptcha\Slide\SlideValidator::validate($block, $offsetX, $offsetY, 6);
    if ($valid) {
        if ($clearOnSuccess) unset($_SESSION[$sessionKey]);
    } else {
        unset($_SESSION[$sessionKey]);
    }
    return $valid;
}

// 弹窗式 captcha_verify 成功后在 session 里打一个 passed 标记（10min 有效）
// 默认一次性消耗；$consume=false 时只校验不消耗（供 send_email_code 等前置步骤复用）
function checkCaptchaPassed(string $purpose, bool $consume = true): bool {
    $key = 'captcha_passed_' . $purpose;
    if (empty($_SESSION[$key])) return false;
    if (time() - (int)$_SESSION[$key] > 600) {
        unset($_SESSION[$key]);
        return false;
    }
    if ($consume) {
        unset($_SESSION[$key]); // 一次性消耗
    }
    return true;
}

// ===== 构建 phgors/gocaptcha SlideCaptcha =====
function buildGoSlideCaptcha(int $imgW, int $imgH): \Phgors\GoCaptcha\Slide\SlideCaptcha {
    $tileSets = array_map(
        fn($dir) => new \Phgors\GoCaptcha\Slide\GraphImage("$dir/overlay.png", "$dir/mask.png", "$dir/shadow.png"),
        \Phgors\GoCaptcha\Assets\DefaultAssets::tileSets()
    );
    return \Phgors\GoCaptcha\Slide\SlideBuilder::make()
        ->setBackgrounds(\Phgors\GoCaptcha\Assets\DefaultAssets::backgrounds())
        ->setGraphs($tileSets)
        ->setOptions(
            (new \Phgors\GoCaptcha\Slide\SlideOptions())
                ->withImageSize(new \Phgors\GoCaptcha\Base\Size($imgW, $imgH))
                ->withRangeGraphSize(new \Phgors\GoCaptcha\Base\RangeVal(44, 44))
        )
        ->build();
}

// 确保壁纸目录存在且可写，返回绝对路径；失败返回 false
function ensureWallpaperDir() {
    $root = dirname(dirname(dirname(__DIR__)));
    // 主目录：public/admin/assets/wallpapers（前端构建产物一起托管）
    $primary = $root . '/public/admin/assets/wallpapers';
    if (ensureWritableDir($primary)) return $primary;
    // 备选：public/assets/wallpapers（兼容一些 Nginx 只映射 public/ 的环境）
    $fallback = $root . '/public/assets/wallpapers';
    if (ensureWritableDir($fallback)) return $fallback;
    // 都不行，返回 false
    return false;
}

function ensureWritableDir(string $dir): bool {
    if (is_dir($dir)) return is_writable($dir);
    // 尝试 755（更宽松，公网机 Nginx/Apache 子进程通常需要 group 写）
    // 再尝试 0777 + chmod 兜底
    if (@mkdir($dir, 0755, true)) {
        @chmod($dir, 0775);
        return true;
    }
    // 上一级不存在也可能导致失败，再用 error_get_last 记录
    $e = error_get_last();
    error_log('ensureWritableDir mkdir failed: ' . $dir . ' — ' . ($e['message'] ?? 'unknown'));
    return false;
}

// zxf/captcha makeSlideData() 返回 3× bg_height 高的合成图（第一行=带缺口背景, 第二行=滑块填充, 第三行=完整背景）
// 但前端 SlideCaptcha 只需要第一行（带缺口的完整背景）作为 background-image，所以裁前 bg_height 行再返回
function zxfSlideBgCrop(string $dataUri, int $targetW, int $targetH): string {
    $commaPos = strpos($dataUri, ',');
    if ($commaPos === false) return $dataUri;
    $prefix = substr($dataUri, 0, $commaPos + 1);
    $raw = base64_decode(substr($dataUri, $commaPos + 1));
    if ($raw === false || $raw === '') return $dataUri;
    $src = @imagecreatefromstring($raw);
    if (!$src) return $dataUri;
    $crop = imagecreatetruecolor($targetW, $targetH);
    imagealphablending($crop, false);
    imagesavealpha($crop, true);
    imagecopy($crop, $src, 0, 0, 0, 0, $targetW, $targetH);
    imagedestroy($src);
    ob_start();
    $fmt = preg_match('#data:image/(png|webp);base64#i', $prefix, $m) ? strtolower($m[1]) : 'png';
    if ($fmt === 'webp' && function_exists('imagewebp')) imagewebp($crop, null, 85);
    else imagepng($crop, null, 6);
    $blob = ob_get_clean();
    imagedestroy($crop);
    return $prefix . base64_encode($blob);
}

if ($action) {
    try {
        // root 管理题库 API 密钥
        if (questionApiActionHandles((string)$action)) {
            questionApiAdminAction($db, (string)$action);
            exit;
        }
        // AI 答疑接口必须在 platform 分发之前注册，不进入下面的巨型 switch
        if (aiActionHandles((string)$action)) {
            aiAction($db, (string)$action);
            exit;
        }
        // 平台运营接口（platform_* / admin_platform_*）在统一分发器里处理，不进入下面的巨型 switch
        if (platformActionHandles((string)$action)) {
            platformAction($db, (string)$action);
            exit;
        }
        if (courseActionHandles((string)$action)) {
            courseAction($db, (string)$action);
            exit;
        }
        if (communityActionHandles((string)$action)) {
            communityAction($db, (string)$action);
            exit;
        }
        if (gameActionHandles((string)$action)) {
            gameAction($db, (string)$action);
            exit;
        }
        switch ($action) {
            // ==================== 滑动验证码生成（auth 通用，purpose 区分 session） ====================
            // purpose: register | forgot_email | reset
            case 'auth_captcha':
                $purpose = trim((string)($_GET['purpose'] ?? $_POST['purpose'] ?? 'register'));
                if (!in_array($purpose, ['register', 'forgot_email', 'reset'], true)) $purpose = 'register';
                $ip = getClientIp();
                $uid = isLoggedIn() ? (int)getUid() : 0;
                if (!siteRateAllowed('auth_captcha_ip_' . $ip, 10, 300)) jsonOut(false, '验证码获取过于频繁');
                if ($uid > 0 && !siteRateAllowed('auth_captcha_user_' . $uid, 15, 300)) jsonOut(false, '验证码获取过于频繁');

                if (!class_exists(\Phgors\GoCaptcha\Slide\SlideBuilder::class)) jsonOut(false, '服务器验证码组件未就绪（gocaptcha missing）');
                if (!function_exists('imagecreatefromjpeg')) jsonOut(false, '服务器 GD 未支持 JPEG（imagecreatefromjpeg missing）');
                if (!function_exists('imagecreatefrompng')) jsonOut(false, '服务器 GD 未支持 PNG（imagecreatefrompng missing）');

                try {
                    $captcha = buildGoSlideCaptcha(310, 150);
                    $data = $captcha->generate();
                    $block = $data->getBlock();
                    $_SESSION['captcha_block_' . $purpose] = $block->toArray();
                    $arr = $data->toArray();
                } catch (\Throwable $e) {
                    error_log('auth_captcha gocaptcha generate: ' . $e->getMessage() . ' at ' . $e->getFile() . ':' . $e->getLine());
                    jsonOut(false, '验证码生成异常: ' . $e->getMessage() . ' @ ' . basename($e->getFile()) . ':' . $e->getLine());
                }

                jsonOut(true, '', [
                    'purpose'    => $purpose,
                    'bg_image'   => $arr['masterImage'],
                    'tile_image' => $arr['tileImage'],
                    'bg_width'   => 310,
                    'bg_height'  => 150,
                    'mark_width' => $block->getWidth(),
                    'mark_height'=> $block->getHeight(),
                    'pos_y'      => $block->getY(),
                    'expires_in' => 600,
                ]);
                break;

            // ==================== 弹窗式滑动验证码校验（前端点击按钮弹出验证码，提交即一次性校验）====================
            case 'captcha_verify':
                if ($_SERVER['REQUEST_METHOD'] !== 'POST') jsonOut(false, '请使用 POST');
                $purpose = trim((string)($_POST['purpose'] ?? ''));
                if (!in_array($purpose, ['register', 'forgot_email', 'reset', 'checkin'], true)) jsonOut(false, '非法用途');
                $ip = getClientIp();
                $uid = isLoggedIn() ? (int)getUid() : 0;
                if (!siteRateAllowed('captcha_verify_ip_' . $ip, 10, 300)) jsonOut(false, '验证过于频繁');
                if ($uid > 0 && !siteRateAllowed('captcha_verify_user_' . $uid, 15, 300)) jsonOut(false, '验证过于频繁');
                if (!authSlideVerify($purpose, clearOnSuccess: true)) jsonOut(false, '滑动验证未通过，请重试');
                // 校验通过：打 passed 标记（10min 有效，一次性消耗，业务接口检查）
                $_SESSION['captcha_passed_' . $purpose] = time();
                jsonOut(true, '验证通过');
                break;

            // ==================== 找回密码: 邮箱 → 用户名自动匹配 ====================
            case 'lookup_reset_email':
                $email = sanitizeInput($_POST['email'] ?? '');
                if (!validateEmail($email)) jsonOut(false, '邮箱格式不正确');
                // 滑动验证码校验（zxf/captcha, session_prefix=auth_forgot_email）
                if (!checkCaptchaPassed('forgot_email')) jsonOut(false, '请先完成滑动验证');
                $u = dbFetchOne($db, 'SELECT username, nickname FROM users WHERE email=?', [$email]);
                if (!$u) jsonOut(false, '该邮箱未注册，请确认后再试');
                jsonOut(true, '请确认是该账号', [
                    'username' => $u['username'],
                    'nickname' => $u['nickname'] ?? '',
                ]);

            // ==================== 发送邮箱验证码 ====================
            case 'send_email_code':
                $email = sanitizeInput($_POST['email'] ?? '');
                $purpose = sanitizeInput($_POST['purpose'] ?? 'register'); // register | reset
                $ip = getClientIp();

                // --- 第一层：基础格式 ---
                if (!in_array($purpose, ['register', 'reset'], true)) {
                    jsonOut(false, '非法用途');
                }
                if (empty($email)) {
                    jsonOut(false, '请填写邮箱');
                }
                if (!validateEmail($email)) {
                    jsonOut(false, '邮箱格式不正确');
                }

                // --- 第二层：IP 级总频率 ---
                if (!checkEmailIpRate($ip)) {
                    jsonOut(false, '请求过于频繁，请稍后再试');
                }

                // --- 第三层：滑动验证码校验（只校验不消耗，把一次性消费留给 register/reset） ---
                if ($purpose === 'register') {
                    if (!checkCaptchaPassed('register', false)) jsonOut(false, '请先完成滑动验证');
                }

                // --- 第四层：per-IP 去重邮箱检查（防轮换伪造邮箱绕过 per-email 冷却） ---
                $div = checkEmailIpDiversity($ip, $email);
                if (!$div['ok']) {
                    error_log("send_email_code blocked by diversity limit: ip={$ip} count={$div['unique_count']}");
                    jsonOut(false, '当前 IP 在短时间内尝试注册过多不同邮箱，请稍后再试');
                }

                // --- 第五层：reset 用途专属检查 ---
                if ($purpose === 'reset') {
                    // 不枚举邮箱（统一返回成功，但月度限流仍然生效）
                    if (!canResetPassword($email)) {
                        jsonOut(false, '该邮箱本月重置密码次数已达上限（5次），请下月再试');
                    }
                }

                // --- 第六层：register 用途专属检查 ---
                if ($purpose === 'register') {
                    $exist = dbFetchOne($db, "SELECT id FROM users WHERE email=?", [$email]);
                    if ($exist) {
                        jsonOut(false, '该邮箱已被注册');
                    }
                    if (!canSendRegisterEmailCode($email)) {
                        jsonOut(false, '该邮箱本月注册验证码发送次数已达上限（10次），请下月再试');
                    }
                }

                // --- 第七层：邮箱每日上限 ---
                $daily = canSendEmailCodeDaily($email, $purpose);
                if (!$daily['ok']) {
                    jsonOut(false, '该邮箱今日验证码发送次数已达上限，请明日再试');
                }

                // --- 第八层：60 秒冷却 ---
                if (!canSendEmailCode($email, $purpose)) {
                    jsonOut(false, '验证码发送太频繁，请 60 秒后再试');
                }

                // 生成验证码并发送
                $code = generateEmailCode();
                $purposeText = $purpose === 'register' ? '注册账号' : '重置密码';
                $subject = "【学境StudyScape】{$purposeText}验证码";
                $body = "尊敬的用户，您好！\n\n"
                    . "您正在学境 StudyScape 进行「{$purposeText}」操作。\n"
                    . "您的验证码为： {$code}\n\n"
                    . "验证码 5 分钟内有效，为了您的账号安全，请勿将验证码告知他人。\n"
                    . "如非本人操作，请忽略此邮件，您的账号不会受到任何影响。\n\n"
                    . "此邮件由系统自动发送，请勿直接回复。\n\n"
                    . "学境 StudyScape 团队\n"
                    . date('Y年m月d日');

                [$ok, $err] = smtpSendMail($email, $subject, $body);
                if (!$ok) {
                    error_log("SMTP 发送失败 [{$email}]: {$err}");
                    jsonOut(false, '邮件发送失败，请稍后重试');
                }

                saveEmailCode($email, $code, $purpose);
                jsonOut(true, '验证码已发送，请注意查收');
                break;

            // ==================== 用户注册 ====================
            case 'register':
                $username = validateUsername((string)($_POST['username'] ?? ''));
                $email = sanitizeInput($_POST['email'] ?? '');
                $password = $_POST['password'] ?? '';
                $emailCode = trim($_POST['email_code'] ?? '');
                $identityType = trim((string)($_POST['identity_type'] ?? ''));
                if ($identityType !== '' && !in_array($identityType, platformIdentityOptions(), true)) {
                    jsonOut(false, '身份选项无效');
                }

                if (empty($username) || empty($email) || empty($password) || empty($emailCode)) {
                    jsonOut(false, "请完整填写注册信息+验证码");
                }
                // 滑动验证码最终校验（一次性消费；send_email_code 只校验不消耗）
                if (!checkCaptchaPassed('register')) jsonOut(false, '请先完成滑动验证');

                if (!validateEmail($email)) {
                    jsonOut(false, "邮箱格式不正确");
                }

                $exist = dbFetchOne($db, "SELECT id FROM users WHERE username=? OR email=?", [$username, $email]);
                if ($exist) {
                    jsonOut(false, "用户名或邮箱已被注册");
                }

                // 校验邮箱验证码（验证码只可使用一次，校验成功即标记已用）
                if (!verifyEmailCode($email, $emailCode, 'register')) {
                    jsonOut(false, "邮箱验证码错误或已过期");
                }

                // 初始 root 已在启动迁移阶段固定创建为 lian，普通注册不再自动升权。
                dbQuery($db, "INSERT INTO users(username, email, password, role, is_initial_root, is_approved, is_admin, is_active, email_verified, last_login_ip, last_login_time, identity_type) VALUES(?, ?, ?, 'user', 0, 1, 0, 1, 1, ?, ?, ?)",
                    [$username, $email, encryptPassword($password), $_SERVER['REMOTE_ADDR'] ?? '', date('Y-m-d H:i:s'), $identityType]);
                platformStatsBump('user_registered');
                jsonOut(true, "注册成功，可直接登录");
                break;

            // ==================== API 登录（无 PHP 会话） ====================
            case 'api_login':
                if ($_SERVER['REQUEST_METHOD'] !== 'POST') jsonOut(false, '请使用 POST');
                if (!checkLoginThrottle()) {
                    recordLoginFail();
                    $status = getLoginThrottleStatus();
                    $mins = (int)ceil($status['lock_left'] / 60);
                    jsonOut(false, "登录尝试次数过多，请 {$mins} 分钟后再试", ['throttle' => $status]);
                }

                $username = trim((string)($_POST['username'] ?? ''));
                $password = (string)($_POST['password'] ?? '');
                $u = null;
                if ($username !== '' && $password !== '') {
                    $u = dbFetchOne($db, "SELECT * FROM users WHERE username=?", [$username]);
                }
                if (!$u || !passwordMatches((string)$u['password'], $password)) {
                    recordLoginFail($username);
                    $status = getLoginThrottleStatus();
                    $msg = $status['locked']
                        ? "登录尝试次数过多，请 " . (int)ceil($status['lock_left'] / 60) . " 分钟后再试"
                        : "用户名或密码错误，还可尝试 {$status['remaining']} 次";
                    jsonOut(false, $msg, ['throttle' => $status]);
                }
                if (!(int)$u['is_active']) {
                    recordLoginFail($username);
                    jsonOut(false, '账号已被禁用，请联系管理员');
                }
                if (passwordNeedsRehash((string)$u['password'])) {
                    dbQuery($db, "UPDATE users SET password=? WHERE id=?", [encryptPassword($password), (int)$u['id']]);
                }

                clearLoginFail();
                $role = $u['username'] === 'lian' ? 'root' : (string)($u['role'] ?? 'user');
                $token = rtrim(strtr(base64_encode(random_bytes(32)), '+/', '-_'), '=');
                $tokenHash = hash('sha256', $token);
                $expiresAt = gmdate('Y-m-d H:i:s', time() + 30 * 86400);
                $userId = (int)$u['id'];
                dbQuery($db, "DELETE FROM api_login_tokens WHERE user_id=? AND (expires_at<=CURRENT_TIMESTAMP OR revoked_at IS NOT NULL)", [$userId]);
                dbQuery($db, "INSERT INTO api_login_tokens(user_id, token_hash, expires_at) VALUES(?, ?, ?)", [$userId, $tokenHash, $expiresAt]);
                dbQuery($db, "DELETE FROM api_login_tokens WHERE user_id=? AND revoked_at IS NULL AND expires_at>CURRENT_TIMESTAMP AND id NOT IN (SELECT id FROM api_login_tokens WHERE user_id=? AND revoked_at IS NULL AND expires_at>CURRENT_TIMESTAMP ORDER BY created_at DESC, id DESC LIMIT 5)", [$userId, $userId]);
                dbQuery($db, "UPDATE users SET last_login=CURRENT_TIMESTAMP, last_login_ip=?, last_login_time=? WHERE id=?", [
                    $_SERVER['REMOTE_ADDR'] ?? '',
                    date('Y-m-d H:i:s'),
                    $userId
                ]);
                platformStatsBump('user_login');
                jsonOut(true, '登录成功', [
                    'token_type' => 'Bearer',
                    'token' => $token,
                    'expires_at' => $expiresAt . ' UTC',
                    'session' => [
                        'user_id' => $userId,
                        'username' => (string)$u['username'],
                        'role' => $role,
                        'is_admin' => in_array($role, ['root', 'content_admin'], true),
                        'is_initial_root' => $u['username'] === 'lian' || (bool)($u['is_initial_root'] ?? false),
                        'permissions' => contentPermissions($role),
                    ],
                ]);
                break;

            // ==================== 用户登录（P0-A3+A4：登录限流+会话再生） ====================
            case 'login':
                // 先限流（统一错误信息，不枚举）
                if (!checkLoginThrottle()) {
                    recordLoginFail(); // 记一次，避免重置计时
                    $status = getLoginThrottleStatus();
                    $mins = (int)ceil($status['lock_left'] / 60);
                    jsonOut(false, "登录尝试次数过多，请 {$mins} 分钟后再试", [
                        'throttle' => $status,
                    ]);
                }
                $username = trim((string)($_POST['username'] ?? ''));
                $password = $_POST['password'] ?? '';
                
                if (empty($username) || empty($password)) {
                    recordLoginFail($username);
                    $status = getLoginThrottleStatus();
                    jsonOut(false, "用户名或密码错误，还可尝试 {$status['remaining']} 次", [
                        'throttle' => $status,
                    ]);
                }
                // 快速校验用户名格式（失败也算一次错误尝试，防止枚举）
                // 允许中英文、数字、下划线、emoji，以及邮箱登录的 @ 和 .
                if (!preg_match('/^[\x{4e00}-\x{9fa5}a-zA-Z0-9_@.\x{1F300}-\x{1FAFF}\x{2600}-\x{27BF}]+$/u', $username)) {
                    recordLoginFail($username);
                    $status = getLoginThrottleStatus();
                    $msg = $status['locked']
                        ? "登录尝试次数过多，请 " . (int)ceil($status['lock_left'] / 60) . " 分钟后再试"
                        : "用户名或密码错误，还可尝试 {$status['remaining']} 次";
                    jsonOut(false, $msg, ['throttle' => $status]);
                }
                
                $u = dbFetchOne($db, "SELECT * FROM users WHERE username=?", [$username]);
                
                if (!$u || !passwordMatches((string)$u['password'], $password)) {
                    recordLoginFail($username);
                    $status = getLoginThrottleStatus();
                    $msg = $status['locked']
                        ? "登录尝试次数过多，请 " . (int)ceil($status['lock_left'] / 60) . " 分钟后再试"
                        : "用户名或密码错误，还可尝试 {$status['remaining']} 次";
                    jsonOut(false, $msg, ['throttle' => $status]);
                }
                // 兼容历史账号：验证成功后把可逆密文/明文升级为单向哈希
                if (passwordNeedsRehash((string)$u['password'])) {
                    dbQuery($db, "UPDATE users SET password=? WHERE id=?", [encryptPassword($password), (int)$u['id']]);
                }

                if (!$u['is_active']) {
                    recordLoginFail($username);
                    $status = getLoginThrottleStatus();
                    jsonOut(false, "账号已被禁用，请联系管理员", ['throttle' => $status]);
                }

                // 注册审批已取消：历史账号即使保存为未审批状态，也不再阻止登录或自动升权。
                // 账号是否可用仅由 is_active 控制，管理员身份仅由 is_admin 控制。

                // 登录成功：会话再生 + 清限流 + 写 session
                session_regenerate_id(true);
                clearLoginFail();

                $_SESSION['user_id'] = $u['id'];
                $_SESSION['username'] = $u['username'];
                $_SESSION['role'] = $u['username'] === 'lian' ? 'root' : ($u['role'] ?? ((int)$u['is_admin'] ? 'root' : 'user'));
                $_SESSION['is_admin'] = in_array($_SESSION['role'], ['root', 'content_admin'], true);
                $_SESSION['is_approved'] = (bool)$u['is_approved'];

                // 管理员登录时生成会话指纹，绑定 UA+IP，防止 Session 劫持/伪造
                if ($_SESSION['is_admin']) {
                    $_SESSION['admin_fp'] = generateAdminFingerprint();
                }
                
                dbQuery($db, "UPDATE users SET last_login=CURRENT_TIMESTAMP, last_login_ip=?, last_login_time=? WHERE id=?", [
                    $_SERVER['REMOTE_ADDR'] ?? '',
                    date('Y-m-d H:i:s'),
                    $u['id']
                ]);

                platformStatsBump('user_login');
                jsonOut(true, "登录成功", [
                    'user' => [
                        'id' => $u['id'],
                        'username' => $u['username'],
                        'email' => $u['email'],
                        'nickname' => $u['nickname'] ?? null,
                        'avatar' => $u['avatar'] ?? null,
                        'gender' => $u['gender'] ?? 'secret',
                        'grade' => $u['grade'] ?? null,
                        'role' => $_SESSION['role'],
                        'is_initial_root' => (bool)($u['is_initial_root'] ?? false),
                        'is_admin' => in_array($_SESSION['role'], ['root', 'content_admin'], true),
                        'is_approved' => (bool)$u['is_approved']
                    ]
                ]);
                break;

            // ==================== 重置密码 ====================
            case 'reset_password':
                $email = sanitizeInput($_POST['email'] ?? '');
                $emailCode = trim($_POST['email_code'] ?? '');
                $newPassword = $_POST['new_password'] ?? '';
                $captcha = strtoupper(trim($_POST['captcha'] ?? ''));

                if (empty($email) || empty($emailCode) || empty($newPassword)) {
                    jsonOut(false, '请完整填写所有信息');
                }

                // 滑动验证码校验（reset purpose，与 lookup 的 forgot_email 隔离）
                if (!checkCaptchaPassed('reset')) jsonOut(false, '请先完成滑动验证');

                if (!validateEmail($email)) {
                    jsonOut(false, '邮箱格式不正确');
                }

                // 查找用户：仅靠邮箱（前端已自动匹配显示用户名）
                $u = dbFetchOne($db, "SELECT * FROM users WHERE email=?", [$email]);
                if (!$u) {
                    // 统一提示，避免枚举
                    jsonOut(false, '该邮箱未注册');
                }

                // 校验邮箱验证码（一次性）
                if (!verifyEmailCode($email, $emailCode, 'reset')) {
                    jsonOut(false, '邮箱验证码错误或已过期');
                }

                // 密码强度校验（至少6位）
                if (strlen($newPassword) < 6) {
                    jsonOut(false, '密码长度不能少于 6 位');
                }

                // 更新密码
                dbQuery($db, "UPDATE users SET password=? WHERE id=?", [encryptPassword($newPassword), (int)$u['id']]);

                // 登出该用户所有会话（简单起见，只清除当前会话中的用户信息）
                jsonOut(true, '密码重置成功，请使用新密码登录');
                break;

            // ==================== 退出登录 ====================
            case 'logout':
                if (strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') jsonOut(false, '请使用 POST 退出登录');
                $_SESSION = [];
                session_destroy();
                jsonOut(true, "已退出登录");
                break;

            // ==================== 首页公开概览（未登录即可访问，访客展示平台信息） ====================
            case 'public_overview':
                $cachedOverview = publicOverviewCacheRead();
                if ($cachedOverview !== null) jsonOut(true, '', $cachedOverview);

                $typeLabels = [
                    'single'   => '单选题',
                    'multiple' => '多选题',
                    'fill'     => '填空题',
                    'essay'    => '简答题'
                ];
                // 1) 统计
                $question_count = (int)(dbFetchOne($db, "SELECT COUNT(*) AS c FROM questions")['c'] ?? 0);
                $row = dbFetchOne($db, "SELECT COUNT(*) AS c FROM papers WHERE is_published=1");
                $published_paper_count = (int)($row['c'] ?? 0);
                $row = dbFetchOne($db, "SELECT COUNT(*) AS c FROM materials");
                $material_count = (int)($row['c'] ?? 0);

                // 2) 题型分布
                $rows = dbFetchAll($db, "SELECT question_type, COUNT(*) AS c FROM questions GROUP BY question_type ORDER BY c DESC");
                $types = [];
                foreach ($rows as $r) {
                    $types[] = [
                        'key'   => $r['question_type'],
                        'label' => $typeLabels[$r['question_type']] ?? $r['question_type'],
                        'count' => (int)$r['c']
                    ];
                }
                // 补全没出现的题型为 0
                foreach ($typeLabels as $k => $l) {
                    $found = false;
                    foreach ($types as $t) { if ($t['key'] === $k) { $found = true; break; } }
                    if (!$found) $types[] = ['key' => $k, 'label' => $l, 'count' => 0];
                }

                // 3) 科目列表与题目按科目分布共用一次聚合
                $allSubjectRows = dbFetchAll($db, "SELECT subject, COUNT(*) AS c FROM questions WHERE subject IS NOT NULL GROUP BY subject ORDER BY subject ASC");
                $subject_count = count($allSubjectRows);
                $subjectRows = array_values(array_filter($allSubjectRows, static fn($r) => $r['subject'] !== ''));
                $subjects = array_column($subjectRows, 'subject');
                $bySubjectRows = $subjectRows;
                usort($bySubjectRows, static fn($a, $b) => (int)$b['c'] <=> (int)$a['c']);
                $bySubject = array_map(function($r){
                    return ['subject' => $r['subject'], 'count' => (int)$r['c']];
                }, $bySubjectRows);

                // 4) 已发布试卷（最多 6 份，按 id 倒序 = 最近发布）
                // 注意：papers 表没有 subject 列，科目从关联题目中派生（取该试卷题量最多的科目）
                $rows = dbFetchAll($db, "SELECT p.id, p.name, p.description, p.duration_minutes, p.created_at,
                                                 COUNT(pq.question_id) AS question_count,
                                                 (SELECT q2.subject
                                                    FROM paper_questions pq2 JOIN questions q2 ON q2.id=pq2.question_id
                                                   WHERE pq2.paper_id=p.id
                                                   GROUP BY q2.subject ORDER BY COUNT(*) DESC, q2.subject ASC LIMIT 1) AS subject
                                          FROM papers p LEFT JOIN paper_questions pq ON pq.paper_id=p.id
                                          WHERE p.is_published=1
                                          GROUP BY p.id, p.name, p.description, p.duration_minutes, p.created_at
                                          ORDER BY p.id DESC LIMIT 6");
                $papers = array_map(static function($r) {
                    return [
                        'id' => (int)$r['id'],
                        'name' => $r['name'],
                        'description' => $r['description'],
                        'subject' => $r['subject'] ?? null,
                        'duration_minutes' => (int)$r['duration_minutes'],
                        'question_count' => (int)$r['question_count'],
                        'created_at' => $r['created_at']
                    ];
                }, $rows);

                // 6) 资料按科目统计（可选，丰富展示）
                $rows = dbFetchAll($db, "SELECT subject, COUNT(*) AS c FROM materials GROUP BY subject ORDER BY c DESC LIMIT 8");
                $materials = array_map(function($r){
                    return ['subject' => $r['subject'] ?: '未分类', 'count' => (int)$r['c']];
                }, $rows);

                $overviewData = [
                    'stats' => [
                        'question_count'        => $question_count,
                        'subject_count'         => $subject_count,
                        'published_paper_count' => $published_paper_count,
                        'material_count'        => $material_count
                    ],
                    'types'            => $types,
                    'by_subject'       => $bySubject,
                    'subjects'         => $subjects,
                    'published_papers' => $papers,
                    'materials'        => $materials
                ];
                publicOverviewCacheWrite($overviewData);
                jsonOut(true, '', $overviewData);
                break;

            // ==================== 检查会话 ====================
            case 'check_session':
                if (isLoggedIn()) {
                    $u = dbFetchOne($db, "SELECT id, username, email, nickname, avatar, gender, grade, role, is_initial_root, is_admin, is_approved, is_active, is_member, member_until, points, vip_source, identity_type, avatar_frame, created_at, last_login FROM users WHERE id=?", [getUid()]);
                    if ($u && (int)$u['is_active']) {
                        $u['role'] = $u['username'] === 'lian' ? 'root' : ($u['role'] ?? ((int)$u['is_admin'] ? 'root' : 'user'));
                        $u['is_initial_root'] = $u['username'] === 'lian' ? 1 : (int)($u['is_initial_root'] ?? 0);
                        $u['is_admin'] = in_array($u['role'], ['root', 'content_admin'], true) ? 1 : 0;
                        $_SESSION['username'] = $u['username'];
                        $_SESSION['role'] = $u['role'];
                        $_SESSION['is_admin'] = (bool)$u['is_admin'];
                        $_SESSION['is_approved'] = (bool)$u['is_approved'];
                        // 管理员会话必须通过指纹校验，否则撤销管理员状态（防止 Session 伪造）
                        if ((bool)$u['is_admin'] && !verifyAdminFingerprint()) {
                            $_SESSION['is_admin'] = false;
                            $_SESSION['role'] = 'user';
                            $u['is_admin'] = 0;
                            $u['role'] = 'user';
                        }
                        // 会员状态：动态判断是否在有效期内（过期自动失效）
                        $u['is_member'] = memberIsActive($u) ? 1 : 0;
                        $u['member_until'] = !empty($u['member_until']) ? formatDbUtcTimestamp($u['member_until']) : null;
                        jsonOut(true, "", ['user' => formatUserTimestamps($u)]);
                    }
                    invalidateSession();
                }
                jsonOut(false, "未登录");
                break;

            // ============================================================
            // 会员激活码
            // ============================================================

            // 后台：用户下拉选项（搜索用）
            case 'member_user_options':
                requireRoot();
                $rows = dbFetchAll($db, "SELECT id, username, nickname, email FROM users WHERE is_active=1 ORDER BY id DESC");
                $list = [];
                foreach ($rows as $r) {
                    $name = trim($r['nickname'] ?: $r['username']);
                    $label = $name;
                    if (!empty($r['email'])) $label .= '（' . $r['email'] . '）';
                    $list[] = ['id' => (int)$r['id'], 'username' => $r['username'], 'nickname' => $r['nickname'], 'email' => $r['email'], 'label' => $label];
                }
                jsonOut(true, '', ['items' => $list]);
                break;

            // 后台：生成激活码
            case 'member_generate':
                requireRoot();
                $userId = (int)($_POST['user_id'] ?? 0);
                $durationDays = (int)($_POST['duration_days'] ?? 0);
                $codeExpireHours = (int)($_POST['code_expire_hours'] ?? 0);
                if ($userId <= 0) jsonOut(false, '请选择用户');
                if ($durationDays <= 0) jsonOut(false, '会员有效时长必须大于 0');
                if ($codeExpireHours <= 0) jsonOut(false, '激活码有效期必须大于 0');
                $u = dbFetchOne($db, "SELECT id, username, nickname, email, is_active FROM users WHERE id=?", [$userId]);
                if (!$u) jsonOut(false, '用户不存在');
                if (!(int)$u['is_active']) jsonOut(false, '该用户已被禁用，无法生成激活码');
                if (empty(trim($u['email']))) jsonOut(false, '该用户没有邮箱，无法生成激活码');
                $nickname = trim($u['nickname'] ?: $u['username']);
                $email = trim($u['email']);

                $now = memberNowUtc();
                $codeExpiresAt = gmdate('Y-m-d H:i:s', strtotime($now . ' UTC') + $codeExpireHours * 3600);
                // 生成 20 位随机短码（绑定信息以 member_codes 表为准），冲突则重试
                $code = '';
                for ($i = 0; $i < 5; $i++) {
                    $candidate = memberGenerateShortCode();
                    if (!dbFetchOne($db, "SELECT id FROM member_codes WHERE code=?", [$candidate])) {
                        $code = $candidate;
                        break;
                    }
                }
                if ($code === '') jsonOut(false, '激活码生成失败，请重试');
                dbQuery($db, "INSERT INTO member_codes (code, user_id, nickname, email, duration_days, code_expires_at, status, created_by, created_at) VALUES (?,?,?,?,?,?,0,?,?)",
                    [$code, $userId, $nickname, $email, $durationDays, $codeExpiresAt, getUid(), $now]);
                $codeId = (int)$db->lastInsertRowID();
                log_admin_action('member_generate', $userId);
                jsonOut(true, '生成成功', ['code_id' => $codeId, 'code' => $code, 'display' => memberFormatCode($code), 'nickname' => $nickname, 'email' => $email]);
                break;

            // 后台：激活码列表
            case 'member_list':
                requireRoot();
                $statusFilter = isset($_POST['status']) && $_POST['status'] !== '' ? (int)$_POST['status'] : null;
                $sql = "SELECT mc.*, u.username AS bound_username FROM member_codes mc LEFT JOIN users u ON u.id = mc.user_id";
                $params = [];
                if ($statusFilter !== null) { $sql .= " WHERE mc.status=?"; $params[] = $statusFilter; }
                $sql .= " ORDER BY mc.id DESC";
                $rows = dbFetchAll($db, $sql, $params);
                foreach ($rows as &$r) {
                    $r['created_at'] = formatDbUtcTimestamp($r['created_at'] ?? null);
                    $r['activated_at'] = !empty($r['activated_at']) ? formatDbUtcTimestamp($r['activated_at']) : null;
                    $r['code_expires_at'] = formatDbUtcTimestamp($r['code_expires_at'] ?? null);
                    $r['expired'] = ((int)$r['status'] === 0) && !empty($r['code_expires_at']) && (strtotime($r['code_expires_at'] . ' UTC') < time());
                }
                unset($r);
                jsonOut(true, '', ['items' => $rows]);
                break;

            // 后台：作废激活码
            case 'member_revoke':
                requireRoot();
                $codeId = (int)($_POST['code_id'] ?? 0);
                if ($codeId <= 0) jsonOut(false, '参数错误');
                $row = dbFetchOne($db, "SELECT status FROM member_codes WHERE id=?", [$codeId]);
                if (!$row) jsonOut(false, '激活码不存在');
                if ((int)$row['status'] !== 0) jsonOut(false, '该激活码已激活或已作废，无法作废');
                dbQuery($db, "UPDATE member_codes SET status=2 WHERE id=? AND status=0", [$codeId]);
                log_admin_action('member_revoke', $codeId);
                jsonOut(true, '已作废');
                break;

            // 学生：填码 → 发确认邮件（必须登录，且登录邮箱 == 码内邮箱）
            case 'member_request':
                if (!isLoggedIn()) jsonOut(false, '请先登录');
                $uid = (int)getUid();
                $code = trim((string)($_POST['code'] ?? ''));
                if ($code === '') jsonOut(false, '请输入激活码');
                if (!siteRateAllowed('member_req_user_' . $uid, 1, 60)) jsonOut(false, '操作过于频繁，请稍后再试');

                // 优先按短码查库；查不到再兼容旧版长密文码
                $row = null;
                if (strlen($code) <= 40) {
                    $norm = memberNormalizeCode($code);
                    if ($norm !== '') {
                        $row = dbFetchOne($db, "SELECT id, status, code_expires_at, user_id, duration_days, nickname, email FROM member_codes WHERE code=?", [$norm]);
                    }
                }
                if (!$row) {
                    $legacy = memberDecryptCode($code);
                    $legacyId = $legacy !== null ? (int)($legacy['cid'] ?? 0) : 0;
                    if ($legacyId > 0) {
                        $row = dbFetchOne($db, "SELECT id, status, code_expires_at, user_id, duration_days, nickname, email FROM member_codes WHERE id=?", [$legacyId]);
                    }
                }
                if (!$row) jsonOut(false, '激活码无效或已被篡改');
                $codeId = (int)$row['id'];
                $boundEmail = trim((string)($row['email'] ?? ''));
                if ($boundEmail === '') jsonOut(false, '激活码无效');

                $me = dbFetchOne($db, "SELECT email, is_member, member_until FROM users WHERE id=?", [$uid]);
                if (!$me) jsonOut(false, '用户不存在');
                // 第一层校验：登录邮箱必须 == 码内邮箱
                if (strcasecmp(trim($me['email']), $boundEmail) !== 0) {
                    jsonOut(false, '此激活码不属于你的账号');
                }
                // 已是有效会员
                if (memberIsActive($me)) jsonOut(false, '你已经是会员，无需重复激活');

                $status = (int)$row['status'];
                if ($status === 1) jsonOut(false, '该激活码已被使用');
                if ($status === 2) jsonOut(false, '该激活码已作废');
                if (!empty($row['code_expires_at']) && strtotime($row['code_expires_at'] . ' UTC') < time()) {
                    jsonOut(false, '该激活码已过期');
                }

                // 生成一次性确认 token
                $token = bin2hex(random_bytes(16));
                $now = memberNowUtc();
                $expiresAt = gmdate('Y-m-d H:i:s', time() + 86400); // 24h
                $dur = (int)$row['duration_days'];
                dbQuery($db, "INSERT INTO member_email_tokens (token, code_id, user_id, email, nickname, duration_days, status, expires_at, created_at) VALUES (?,?,?,?,?,?,0,?,?)",
                    [$token, $codeId, (int)$row['user_id'], $boundEmail, $row['nickname'] ?? '', $dur, $expiresAt, $now]);

                // 发确认邮件（hash 路由；确认页在顶层 /member/confirm，public 不要求登录）
                $siteUrl = appSiteUrl();
                $confirmUrl = $siteUrl . '/StudyScape/#/member/confirm?token=' . urlencode($token);
                $nick = htmlspecialchars($row['nickname'] ?: $boundEmail, ENT_QUOTES, 'UTF-8');
                $urlSafe = htmlspecialchars($confirmUrl, ENT_QUOTES, 'UTF-8');
                $subject = '【StudyScape】会员激活确认';
                $body = '<div style="max-width:520px;margin:0 auto;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#1f2937;">'
                      . '<h2 style="font-size:20px;margin:0 0 12px;">会员激活确认</h2>'
                      . '<p style="margin:0 0 10px;">你好 ' . $nick . '：</p>'
                      . '<p style="margin:0 0 16px;">你正在激活 StudyScape 会员（<b>' . $dur . ' 天</b>）。请点击下方按钮确认激活：</p>'
                      . '<p style="margin:0 0 16px;"><a href="' . $urlSafe . '" style="display:inline-block;padding:12px 28px;background:#2563eb;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:600;">确认激活会员</a></p>'
                      . '<p style="margin:0 0 8px;font-size:13px;color:#6b7280;">若按钮无法点击，请复制以下链接到浏览器打开：</p>'
                      . '<p style="margin:0 0 16px;font-size:13px;word-break:break-all;"><a href="' . $urlSafe . '" style="color:#2563eb;">' . $urlSafe . '</a></p>'
                      . '<p style="margin:0 0 8px;font-size:13px;color:#6b7280;">链接 24 小时内有效，仅可使用一次。点击后在新页面点击「确认激活」即可生效。</p>'
                      . '<p style="margin:0;font-size:13px;color:#6b7280;">如果不是你本人操作，请忽略此邮件。</p>'
                      . '</div>';
                $send = smtpSendMail($boundEmail, $subject, $body, true);
                if (empty($send[0])) {
                    dbQuery($db, "DELETE FROM member_email_tokens WHERE token=?", [$token]);
                    jsonOut(false, '确认邮件发送失败，请稍后重试');
                }
                jsonOut(true, '确认邮件已发送至 ' . $boundEmail . '，请查收邮件并点击链接完成激活', ['email' => $boundEmail]);
                break;

            // 邮件确认落地页：点「确认激活」按钮 → 生效（token 即凭证，不依赖登录态）
            case 'member_confirm':
                $token = trim((string)($_POST['token'] ?? $_GET['token'] ?? ''));
                if ($token === '') jsonOut(false, '缺少确认令牌');
                if (!siteRateAllowed('member_confirm_ip_' . getClientIp(), 10, 60)) jsonOut(false, '操作过于频繁');
                $t = dbFetchOne($db, "SELECT * FROM member_email_tokens WHERE token=?", [$token]);
                if (!$t) jsonOut(false, '确认链接无效或已被使用');
                if ((int)$t['status'] !== 0) jsonOut(false, '确认链接已失效');
                if (!empty($t['expires_at']) && strtotime($t['expires_at'] . ' UTC') < time()) {
                    jsonOut(false, '确认链接已过期');
                }
                $codeId = (int)$t['code_id'];
                $code = dbFetchOne($db, "SELECT * FROM member_codes WHERE id=?", [$codeId]);
                if (!$code || (int)$code['status'] !== 0) {
                    jsonOut(false, '该激活码已被使用或作废');
                }
                $dur = (int)$code['duration_days'];
                $userId = (int)$code['user_id'];
                $now = memberNowUtc();
                $memberUntil = gmdate('Y-m-d H:i:s', time() + $dur * 86400);

                $db->exec('BEGIN');
                try {
                    dbQuery($db, "UPDATE member_email_tokens SET status=1, used_at=? WHERE token=? AND status=0", [$now, $token]);
                    if ($db->changes() === 0) { $db->exec('ROLLBACK'); jsonOut(false, '确认链接已失效'); }
                    dbQuery($db, "UPDATE member_codes SET status=1, activated_at=?, activated_by=? WHERE id=? AND status=0", [$now, $userId, $codeId]);
                    if ($db->changes() === 0) { $db->exec('ROLLBACK'); jsonOut(false, '该激活码已被使用'); }
                    dbQuery($db, "UPDATE users SET is_member=1, member_until=? WHERE id=?", [$memberUntil, $userId]);
                    $db->exec('COMMIT');
                } catch (\Throwable $e) {
                    $db->exec('ROLLBACK');
                    jsonOut(false, '激活失败，请重试');
                }
                log_admin_action('member_activate', $userId);
                jsonOut(true, '恭喜你成为会员！', ['member_until' => formatDbUtcTimestamp($memberUntil), 'duration_days' => $dur]);
                break;

            // 学生/确认页预览：根据 token 返回绑定信息（不激活，仅展示）
            case 'member_confirm_preview':
                $token = trim((string)($_POST['token'] ?? $_GET['token'] ?? ''));
                if ($token === '') jsonOut(false, '缺少确认令牌');
                $t = dbFetchOne($db, "SELECT token, code_id, email, nickname, duration_days, status, expires_at FROM member_email_tokens WHERE token=?", [$token]);
                if (!$t) jsonOut(false, '确认链接无效或已被使用');
                if ((int)$t['status'] !== 0) jsonOut(false, '确认链接已失效');
                if (!empty($t['expires_at']) && strtotime($t['expires_at'] . ' UTC') < time()) {
                    jsonOut(false, '确认链接已过期');
                }
                jsonOut(true, '', [
                    'nickname' => $t['nickname'],
                    'email' => $t['email'],
                    'duration_days' => (int)$t['duration_days'],
                ]);
                break;

            // ============================================================
            // 每日签到 —— 读状态（登录即可）
            // ============================================================
            case 'checkin_status':
                if (!isLoggedIn()) jsonOut(false, '请先登录');
                $uid = (int)getUid();
                $tz = new DateTimeZone('Asia/Shanghai');
                $today = new DateTimeImmutable('today', $tz);
                $todayStr = $today->format('Y-m-d');
                $prevDay = $today->modify('-1 day')->format('Y-m-d');

                $user = dbFetchOne($db, 'SELECT points FROM users WHERE id=?', [$uid]);
                $points = (int)($user['points'] ?? 0);

                $todayRecord = dbFetchOne($db, 'SELECT id, points_awarded, streak_days FROM checkin_records WHERE user_id=? AND checkin_date=?', [$uid, $todayStr]);
                $yesterdayRecord = dbFetchOne($db, 'SELECT streak_days FROM checkin_records WHERE user_id=? AND checkin_date=?', [$uid, $prevDay]);

                $checkedInToday = !!$todayRecord;
                $streak = $checkedInToday
                    ? (int)($todayRecord['streak_days'] ?? 1)
                    : (!!$yesterdayRecord ? (int)($yesterdayRecord['streak_days'] ?? 1) : 0);

                $totalCheckins = (int)dbFetchOne($db, 'SELECT COUNT(*) AS c FROM checkin_records WHERE user_id=?', [$uid])['c'];
                $lastRow = dbFetchOne($db, 'SELECT checkin_date FROM checkin_records WHERE user_id=? ORDER BY checkin_date DESC LIMIT 1', [$uid]);

                // 下一次签到可用时间（明天 00:00 Asia/Shanghai）
                $availableAt = null;
                if ($checkedInToday) {
                    $next = new DateTimeImmutable('tomorrow midnight', $tz);
                    $availableAt = $next->getTimestamp();
                }

                jsonOut(true, '', [
                    'checked_in_today'    => $checkedInToday,
                    'points'              => $points,
                    'streak'              => $streak,
                    'total_checkins'      => $totalCheckins,
                    'last_checkin_date'   => $lastRow['checkin_date'] ?? null,
                    'available_at'        => $availableAt,
                    'points_awarded_today' => $checkedInToday ? (int)($todayRecord['points_awarded'] ?? 0) : 0,
                    'next_bonus'          => $checkedInToday ? min($streak + 1, 7) : min($streak + 1, 7), // 下一天预期连胜（封顶 7）
                ]);
                break;

            // ============================================================
            // 每日签到 —— 生成滑动拼图验证码（仅登录用户，IP 限流）
            // ============================================================
            case 'checkin_captcha':
                if (!isLoggedIn()) jsonOut(false, '请先登录');
                $ip = getClientIp();
                if (!siteRateAllowed('checkin_captcha_ip_' . $ip, 8, 300)) jsonOut(false, '验证码获取过于频繁，请稍后再试');
                $uid = (int)getUid();
                if (!siteRateAllowed('checkin_captcha_user_' . $uid, 10, 300)) jsonOut(false, '验证码获取过于频繁，请稍后再试');

                try {
                    $captcha = buildGoSlideCaptcha(310, 150);
                    $data = $captcha->generate();
                    $block = $data->getBlock();
                    $_SESSION['captcha_block_checkin'] = $block->toArray();
                    $arr = $data->toArray();
                } catch (\Throwable $e) {
                    error_log('checkin_captcha gocaptcha generate: ' . $e->getMessage());
                    jsonOut(false, '验证码生成失败，请刷新重试');
                }

                jsonOut(true, '', [
                    'bg_image'    => $arr['masterImage'],
                    'tile_image'  => $arr['tileImage'],
                    'bg_width'    => 310,
                    'bg_height'   => 150,
                    'mark_width'  => $block->getWidth(),
                    'mark_height' => $block->getHeight(),
                    'pos_y'       => $block->getY(),
                    'expires_in'  => 600,
                ]);
                break;

            // ============================================================
            // 每日签到 —— 提交滑动验证码 + 发放积分
            // ============================================================
            case 'checkin_submit':
                if (!isLoggedIn()) jsonOut(false, '请先登录');
                $uid = (int)getUid();
                $ip = getClientIp();

                // 限流：单用户 3 次/5 分钟，单 IP 10 次/5 分钟
                if (!siteRateAllowed('checkin_submit_user_' . $uid, 3, 300)) jsonOut(false, '签到尝试过于频繁，请稍后再试');
                if (!siteRateAllowed('checkin_submit_ip_' . $ip, 10, 300)) jsonOut(false, '签到尝试过于频繁，请稍后再试');

                // gocaptcha 纯无状态校验
                if (!checkCaptchaPassed('checkin')) jsonOut(false, '请先完成滑动验证');

                // 幂等签到（UNIQUE 约束兜底）
                $tz = new DateTimeZone('Asia/Shanghai');
                $todayStr = (new DateTimeImmutable('today', $tz))->format('Y-m-d');
                $prevDay = (new DateTimeImmutable('yesterday', $tz))->format('Y-m-d');

                $todayExists = dbFetchOne($db, 'SELECT id FROM checkin_records WHERE user_id=? AND checkin_date=?', [$uid, $todayStr]);
                if ($todayExists) jsonOut(false, '今天已经签到过了，明天再来吧');

                $yesterdayRow = dbFetchOne($db, 'SELECT streak_days FROM checkin_records WHERE user_id=? AND checkin_date=?', [$uid, $prevDay]);
                $streak = $yesterdayRow ? (int)($yesterdayRow['streak_days'] ?? 0) + 1 : 1;
                $effectiveStreak = min($streak, 7);
                $award = 5 + ($effectiveStreak - 1) * 3;

                try {
                    $db->exec('BEGIN IMMEDIATE');
                    dbQuery($db, 'INSERT INTO checkin_records(user_id, checkin_date, points_awarded, streak_days, captcha_token) VALUES(?,?,?,?,?)', [
                        $uid, $todayStr, $award, $streak, substr(bin2hex(random_bytes(8)), 0, 16),
                    ]);
                    // 积分统一走流水（不直接改 users.points）
                    platformPointChange($uid, $award, '每日签到', 'checkin', 'checkin', 0, $uid, false);
                    $db->exec('COMMIT');
                } catch (Throwable $e) {
                    try { $db->exec('ROLLBACK'); } catch (Throwable $_) {}
                    if (str_contains($e->getMessage(), 'UNIQUE')) {
                        jsonOut(false, '今天已经签到过了，明天再来吧');
                    }
                    error_log('checkin_submit failed: ' . $e->getMessage());
                    jsonOut(false, '签到失败，请稍后重试');
                }

                // 连续签到奖励 VIP（天数/周期都来自后台配置）
                $vipGranted = null;
                $vipDays = platformSettingInt('platform.vip_checkin_days', 14);
                $vipStreak = platformSettingInt('platform.vip_checkin_streak', 30);
                if ($vipDays > 0 && $vipStreak > 0 && $streak % $vipStreak === 0) {
                    try {
                        $vipGranted = platformVipGrant($uid, $vipDays, 'checkin', $uid, "连续签到 {$streak} 天奖励");
                        notifyUser($uid, 'vip', '连续签到奖励', "连续签到 {$streak} 天，已获得 {$vipDays} 天 VIP！");
                    } catch (Throwable $e) {
                        error_log('checkin vip reward failed: ' . $e->getMessage());
                    }
                }
                $user = dbFetchOne($db, 'SELECT points FROM users WHERE id=?', [$uid]);
                platformStatsBump('checkin');
                jsonOut(true, '签到成功，获得 ' . $award . ' 积分！' . ($vipGranted ? " 连续签到 {$streak} 天，额外获得 {$vipDays} 天 VIP！" : ''), [
                    'awarded'      => $award,
                    'streak'       => $streak,
                    'total_points' => (int)($user['points'] ?? 0),
                    'next_bonus'   => min($streak + 1, 7),
                    'vip_granted'  => $vipGranted,
                ]);
                break;

            // ==================== 上传头像（所有登录用户；严格校验 + 重编码压缩） ====================
            case 'avatar_upload':
                if (!isLoggedIn()) jsonOut(false, '请先登录');
                $uid = (int)getUid();
                $file = $_FILES['file'] ?? null;
                if (!is_array($file)) {
                    jsonOut(false, '图片超过服务器允许的上传大小（' . ini_get('upload_max_filesize') . '），请压缩后重试');
                }
                $uploadErr = (int)($file['error'] ?? UPLOAD_ERR_NO_FILE);
                if ($uploadErr !== UPLOAD_ERR_OK) {
                    $uploadErrMessages = [
                        UPLOAD_ERR_INI_SIZE => '图片超过服务器允许的上传大小（' . ini_get('upload_max_filesize') . '），请压缩后重试',
                        UPLOAD_ERR_FORM_SIZE => '图片超过允许的上传大小，请压缩后重试',
                        UPLOAD_ERR_PARTIAL => '图片上传不完整，请重试',
                        UPLOAD_ERR_NO_FILE => '请选择要上传的头像图片',
                    ];
                    jsonOut(false, $uploadErrMessages[$uploadErr] ?? '图片上传失败，请重试');
                }
                $fileSize = (int)($file['size'] ?? 0);
                if ($fileSize <= 0) jsonOut(false, '头像文件为空');
                if ($fileSize > 2 * 1024 * 1024) jsonOut(false, '头像图片不能超过 2MB');
                $tmp = (string)($file['tmp_name'] ?? '');
                if ($tmp === '' || !is_uploaded_file($tmp)) jsonOut(false, '上传文件无效');
                $info = @getimagesize($tmp);
                $allowTypes = [IMAGETYPE_JPEG => true, IMAGETYPE_PNG => true, IMAGETYPE_WEBP => true];
                if (!$info || !isset($allowTypes[$info[2] ?? 0])) jsonOut(false, '仅支持 JPG / PNG / WEBP 格式的头像');
                $width = (int)($info[0] ?? 0);
                $height = (int)($info[1] ?? 0);
                if ($width < 32 || $height < 32) jsonOut(false, '头像尺寸太小，至少 32×32');
                if ($width > 4096 || $height > 4096 || $width * $height > 16000000) jsonOut(false, '头像尺寸过大，最大 4096×4096');
                $raw = @file_get_contents($tmp);
                if ($raw === false || $raw === '') jsonOut(false, '头像读取失败');
                if (!function_exists('imagecreatefromstring') || !function_exists('imagejpeg')) {
                    jsonOut(false, '服务器未启用 GD 扩展，暂时无法处理头像，请联系管理员');
                }
                // 真实解码校验：伪造扩展名、损坏文件、夹带脚本都会在这里被拒绝
                $img = @imagecreatefromstring($raw);
                unset($raw);
                if (!$img) jsonOut(false, '图片内容无效或已损坏');
                $decodedW = imagesx($img);
                $decodedH = imagesy($img);
                if ($decodedW !== $width || $decodedH !== $height) {
                    imagedestroy($img);
                    jsonOut(false, '图片内容校验失败，请更换图片');
                }
                // 居中裁成正方形并压缩到 256×256 JPEG（约 10-30KB，显示清晰不糊）
                $side = min($decodedW, $decodedH);
                $srcX = (int)(($decodedW - $side) / 2);
                $srcY = (int)(($decodedH - $side) / 2);
                $targetSize = 256;
                $canvasImg = imagecreatetruecolor($targetSize, $targetSize);
                $whiteBg = imagecolorallocate($canvasImg, 255, 255, 255);
                imagefilledrectangle($canvasImg, 0, 0, $targetSize, $targetSize, $whiteBg);
                imagecopyresampled($canvasImg, $img, 0, 0, $srcX, $srcY, $targetSize, $targetSize, $side, $side);
                imagedestroy($img);
                $avatarDir = dirname(dirname(dirname(__DIR__))) . '/data/avatars';
                if (!is_dir($avatarDir) && !@mkdir($avatarDir, 0750, true) && !is_dir($avatarDir)) {
                    imagedestroy($canvasImg);
                    jsonOut(false, '头像目录创建失败，请检查 data 目录权限');
                }
                // 清理旧头像文件（随机文件名，避免在 URL 中暴露用户 ID）
                $oldAvatarRow = dbFetchOne($db, 'SELECT avatar FROM users WHERE id=?', [$uid]);
                $oldAvatarValue = (string)($oldAvatarRow['avatar'] ?? '');
                if (preg_match('#avatar_image&f=([0-9a-f]{32})#', $oldAvatarValue, $mOld)) {
                    @unlink($avatarDir . '/' . $mOld[1] . '.jpg');
                }
                @unlink($avatarDir . '/' . $uid . '.jpg');
                $avatarToken = bin2hex(random_bytes(16));
                $avatarPath = $avatarDir . '/' . $avatarToken . '.jpg';
                $savedOk = @imagejpeg($canvasImg, $avatarPath, 82);
                imagedestroy($canvasImg);
                if (!$savedOk) jsonOut(false, '头像保存失败，请检查服务器目录权限');
                @chmod($avatarPath, 0644);
                // 重新编码后再读取一次尺寸，确保落盘文件确实是图片
                $savedInfo = @getimagesize($avatarPath);
                if (!$savedInfo || ($savedInfo['mime'] ?? '') !== 'image/jpeg') {
                    @unlink($avatarPath);
                    jsonOut(false, '头像保存校验失败，请重试');
                }
                $avatarUrl = '/api.php?action=avatar_image&f=' . $avatarToken;
                dbQuery($db, 'UPDATE users SET avatar=? WHERE id=?', [$avatarUrl, $uid]);
                jsonOut(true, '头像已上传', ['avatar' => $avatarUrl]);
                break;

            // ==================== 更新当前用户资料 ====================
            case 'update_profile':
                if (strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') jsonOut(false, '请使用 POST 更新资料');
                if (!isLoggedIn()) jsonOut(false, '请先登录');
                $uid = (int)getUid();
                $nickname = profileNickname((string)($_POST['nickname'] ?? ''));
                $avatar = profileAvatar((string)($_POST['avatar'] ?? ''));
                $gender = profileGender((string)($_POST['gender'] ?? 'secret'));
                $grade = profileGrade((string)($_POST['grade'] ?? ''));

                // 用户名修改（可选）
                $newUsername = trim((string)($_POST['username'] ?? ''));
                $currentUser = dbFetchOne($db, 'SELECT username, avatar FROM users WHERE id=?', [$uid]);
                $usernameChanged = false;
                if ($newUsername !== '' && $currentUser && $newUsername !== $currentUser['username']) {
                    // root 账号用户名不可修改
                    if ($currentUser['username'] === 'lian') {
                        jsonOut(false, 'root 账号用户名不可修改');
                    }
                    // 校验格式
                    $newUsername = validateUsername($newUsername);
                    // 检查本月修改次数（自然月，最多 5 次）
                    [$monthStart, $monthEnd] = currentMonthUtcBounds();
                    $changeCount = (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM username_change_log WHERE user_id=? AND created_at>=? AND created_at<?', [$uid, $monthStart, $monthEnd])['c'] ?? 0);
                    if ($changeCount >= 5) {
                        jsonOut(false, '本月修改用户名次数已达上限（每月最多 5 次），请下月再试');
                    }
                    // 检查重名
                    $exist = dbFetchOne($db, 'SELECT id FROM users WHERE username=?', [$newUsername]);
                    if ($exist) {
                        jsonOut(false, '该用户名已被占用');
                    }
                    // 执行修改 + 记录日志
                    $db->exec('BEGIN IMMEDIATE');
                    try {
                        dbQuery($db, 'UPDATE users SET username=? WHERE id=?', [$newUsername, $uid]);
                        dbQuery($db, 'INSERT INTO username_change_log(user_id, old_username, new_username) VALUES(?,?,?)', [$uid, $currentUser['username'], $newUsername]);
                        $db->exec('COMMIT');
                        $usernameChanged = true;
                    } catch (Throwable $e) {
                        @$db->exec('ROLLBACK');
                        jsonOut(false, '用户名修改失败：' . $e->getMessage());
                    }
                }

                // nickname 为 null 表示前端没传 (不再改昵称), 保持原值
                $setParts = ['avatar=?', 'gender=?', 'grade=?'];
                $params = [$avatar, $gender, $grade];
                if ($nickname !== null) {
                    $setParts[] = 'nickname=?';
                    $params[] = $nickname;
                }
                $params[] = $uid;
                dbQuery($db, 'UPDATE users SET ' . implode(', ', $setParts) . ' WHERE id=?', $params);
                // 改为外链头像时清理服务器上的本地上传文件，避免闲置占用空间
                $avatarIsLocal = preg_match('#^/api\\.php\\?action=avatar_image&(?:f=[0-9a-f]{32}|uid=\\d+&v=\\d+)$#', (string)$avatar);
                if (!$avatarIsLocal) {
                    $avatarDirCleanup = dirname(dirname(dirname(__DIR__))) . '/data/avatars';
                    $oldAvatarValue = (string)($currentUser['avatar'] ?? '');
                    if (preg_match('#avatar_image&f=([0-9a-f]{32})#', $oldAvatarValue, $mOld)) {
                        @unlink($avatarDirCleanup . '/' . $mOld[1] . '.jpg');
                    }
                    @unlink($avatarDirCleanup . '/' . $uid . '.jpg');
                }
                $updated = dbFetchOne($db, "SELECT id, username, email, nickname, avatar, gender, grade, role, is_initial_root, is_admin, is_approved, is_active, created_at, last_login FROM users WHERE id=?", [$uid]);
                if (!$updated || !(int)$updated['is_active']) jsonOut(false, '用户资料更新失败');
                $updated['role'] = $updated['username'] === 'lian' ? 'root' : ($updated['role'] ?? ((int)$updated['is_admin'] ? 'root' : 'user'));
                $updated['is_initial_root'] = $updated['username'] === 'lian' ? 1 : (int)($updated['is_initial_root'] ?? 0);
                $updated['is_admin'] = in_array($updated['role'], ['root', 'content_admin'], true) ? 1 : 0;
                $_SESSION['username'] = $updated['username'];
                $_SESSION['role'] = $updated['role'];
                $_SESSION['is_admin'] = (bool)$updated['is_admin'];
                $_SESSION['is_approved'] = (bool)$updated['is_approved'];
                // 返回本月剩余修改次数
                [$monthStart, $monthEnd] = currentMonthUtcBounds();
                $changeCount = (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM username_change_log WHERE user_id=? AND created_at>=? AND created_at<?', [$uid, $monthStart, $monthEnd])['c'] ?? 0);
                jsonOut(true, $usernameChanged ? '资料已保存，用户名已更新' : '资料已保存', [
                    'user' => formatUserTimestamps($updated),
                    'username_change_remaining' => max(0, 5 - $changeCount),
                ]);
                break;

            // ==================== 修改当前用户密码 ====================
            case 'change_password':
                if (strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') jsonOut(false, '请使用 POST');
                if (!isLoggedIn()) jsonOut(false, '请先登录');
                $uid = (int)getUid();
                $oldPassword = (string)($_POST['old_password'] ?? '');
                $newPassword = (string)($_POST['new_password'] ?? '');
                $confirmPassword = (string)($_POST['confirm_password'] ?? '');

                if (empty($oldPassword) || empty($newPassword) || empty($confirmPassword)) {
                    jsonOut(false, '请完整填写所有密码字段');
                }
                if ($newPassword !== $confirmPassword) {
                    jsonOut(false, '两次输入的新密码不一致');
                }
                if (strlen($newPassword) < 6) {
                    jsonOut(false, '新密码至少 6 位');
                }
                if ($newPassword === $oldPassword) {
                    jsonOut(false, '新密码不能与旧密码相同');
                }

                // 验证旧密码
                $userRow = dbFetchOne($db, 'SELECT password, username FROM users WHERE id=?', [$uid]);
                if (!$userRow) jsonOut(false, '用户不存在');
                $storedPwd = $userRow['password'] ?? '';
                if (!passwordMatches((string)$storedPwd, $oldPassword)) {
                    jsonOut(false, '旧密码不正确');
                }

                // 更新密码
                $encryptedNew = encryptPassword($newPassword);
                dbQuery($db, 'UPDATE users SET password=? WHERE id=?', [$encryptedNew, $uid]);

                // 修改密码后，重新生成 session id 并刷新管理员指纹
                session_regenerate_id(true);
                $_SESSION['user_id'] = $uid;
                if (!empty($_SESSION['is_admin']) && $_SESSION['is_admin']) {
                    $_SESSION['admin_fp'] = generateAdminFingerprint();
                }

                jsonOut(true, '密码修改成功');
                break;

            // ==================== 用户控制台 ====================
            case 'get_dashboard':
                if (!isLoggedIn()) jsonOut(false, "请先登录");
                $uid = getUid();
                // 不返回 password 字段
                $user = dbFetchOne($db, "SELECT id, username, email, nickname, avatar, gender, grade, role, is_initial_root, is_admin, is_approved, is_active, created_at, last_login FROM users WHERE id=?", [$uid]);
                $rootDashboard = isRoot();
                $examSql = $rootDashboard
                    ? "SELECT json_content FROM exam_data WHERE type='exam'"
                    : "SELECT json_content FROM exam_data WHERE type='exam' AND json_valid(json_content) AND (json_extract(json_content, '$.user_id')=? OR json_extract(json_content, '$.user.id')=?)";
                $examList = dbFetchAll($db, $examSql, $rootDashboard ? [] : [$uid, $uid]);
                $examCount = count($examList);
                $resultSql = $rootDashboard
                    ? "SELECT json_content FROM exam_data WHERE type='result'"
                    : "SELECT json_content FROM exam_data WHERE type='result' AND json_valid(json_content) AND (json_extract(json_content, '$.user_id')=? OR json_extract(json_content, '$.user.id')=?)";
                $resList = dbFetchAll($db, $resultSql, $rootDashboard ? [] : [$uid, $uid]);
                $submitCount = count($resList);
                jsonOut(true, "", [
                    'user' => formatUserTimestamps($user),
                    'stats' => [
                        'exam_count' => $examCount,
                        'submitted_count' => $submitCount
                    ],
                    'recent_results' => array_map(function ($r) {
                        return json_decode($r['json_content'], true);
                    }, $resList)
                ]);
                break;

            // ==================== 用户反馈 ====================
            case 'feedback_submit':
                if (!isLoggedIn()) jsonOut(false, '请先登录');
                $uid = (int)getUid();
                $content = trim((string)($_POST['content'] ?? ''));
                $contact = trim((string)($_POST['contact'] ?? ''));
                // 过滤 HTML/PHP 标签，防止 XSS
                $content = strip_tags($content);
                $contact = strip_tags($contact);
                if ($content === '' || mb_strlen($content, 'UTF-8') < 2) jsonOut(false, '反馈内容至少 2 个字符');
                if (mb_strlen($content, 'UTF-8') > 300) jsonOut(false, '反馈内容不能超过 300 个字符');
                if (mb_strlen($contact, 'UTF-8') > 50) jsonOut(false, '联系方式不能超过 50 个字符');
                // 禁止纯特殊符号 / 控制字符
                if (preg_match('/[\\x00-\\x1F\\x7F]/u', $content)) jsonOut(false, '反馈内容包含非法字符');
                if (preg_match('/[\\x00-\\x1F\\x7F]/u', $contact)) jsonOut(false, '联系方式包含非法字符');
                $user = currentUser();
                [$dayStart, $dayEnd] = chinaTodayUtcBounds();
                try {
                    $db->exec('BEGIN IMMEDIATE');
                    if (!$user || !in_array($user['role'], ['root', 'content_admin'], true)) {
                        $count = (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM user_feedback WHERE user_id=? AND created_at>=? AND created_at<?', [$uid, $dayStart, $dayEnd])['c'] ?? 0);
                        if ($count >= 2) {
                            $db->exec('ROLLBACK');
                            jsonOut(false, '每位用户每天最多提交 2 条反馈，请明天再试');
                        }
                    }
                    dbQuery($db, 'INSERT INTO user_feedback(user_id, content, contact) VALUES(?,?,?)', [$uid, $content, $contact]);
                    $feedbackId = (int)$db->lastInsertRowID();
                    $db->exec('COMMIT');
                } catch (Throwable $e) {
                    try { $db->exec('ROLLBACK'); } catch (Throwable $ignored) {}
                    jsonOut(false, '反馈提交失败：' . $e->getMessage());
                }
                jsonOut(true, '反馈已提交', ['id' => $feedbackId]);
                break;

            case 'feedback_list_mine':
                if (!isLoggedIn()) jsonOut(false, '请先登录');
                $uid = (int)getUid();
                $page = max(1, (int)($_POST['page'] ?? $_GET['page'] ?? 1));
                $size = max(1, min(50, (int)($_POST['page_size'] ?? $_GET['page_size'] ?? 20)));
                $total = (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM user_feedback WHERE user_id=?', [$uid])['c'] ?? 0);
                $items = dbFetchAll($db, 'SELECT id, content, contact, status, reply_content, replied_at, created_at, updated_at FROM user_feedback WHERE user_id=? ORDER BY id DESC LIMIT ? OFFSET ?', [$uid, $size, ($page - 1) * $size]);
                // 附带多轮回复，用户端直接展示完整对话
                $threads = [];
                if ($items) {
                    $ids = array_map('intval', array_column($items, 'id'));
                    $ph = implode(',', array_fill(0, count($ids), '?'));
                    $replies = dbFetchAll($db, "SELECT id, feedback_id, author_id, author_role, content, created_at FROM feedback_replies WHERE feedback_id IN ($ph) ORDER BY id ASC", $ids);
                    foreach ($replies as $r) {
                        $r['created_at'] = formatDbUtcTimestamp($r['created_at']);
                        $threads[(int)$r['feedback_id']][] = $r;
                    }
                }
                foreach ($items as &$item) {
                    foreach (['created_at', 'updated_at', 'replied_at'] as $field) if ($item[$field] !== null) $item[$field] = formatDbUtcTimestamp($item[$field]);
                    $item['replies'] = $threads[(int)$item['id']] ?? [];
                    $item['user_rounds'] = count(array_filter($item['replies'], function ($r) { return $r['author_role'] === 'user'; }));
                    $item['reply_rounds'] = count(array_filter($item['replies'], function ($r) { return $r['author_role'] === 'admin'; }));
                }
                unset($item);
                jsonOut(true, '', ['items' => $items, 'pagination' => ['page' => $page, 'page_size' => $size, 'total' => $total]]);
                break;

            // ---------- 反馈多轮回复（用户/root 均可；5 轮上限 + 用户 10 分钟间隔） ----------
            case 'feedback_reply':
                if (!isLoggedIn()) jsonOut(false, '请先登录');
                $uid = (int)getUid();
                $me = currentUser();
                $id = (int)($_POST['id'] ?? 0);
                $content = trim(strip_tags((string)($_POST['content'] ?? '')));
                if ($id <= 0) jsonOut(false, '参数错误');
                if ($content === '' || mb_strlen($content, 'UTF-8') < 2) jsonOut(false, '回复内容至少 2 个字符');
                if (mb_strlen($content, 'UTF-8') > 500) jsonOut(false, '单条回复不能超过 500 个字符');
                if (preg_match('/[\\x00-\\x1F\\x7F]/u', $content)) jsonOut(false, '回复内容包含非法字符');
                $fb = dbFetchOne($db, 'SELECT id, user_id, status, created_at FROM user_feedback WHERE id=?', [$id]);
                if (!$fb) jsonOut(false, '反馈不存在');
                $isRootReply = (($me['role'] ?? '') === 'root');
                if (!$isRootReply && (int)$fb['user_id'] !== $uid) jsonOut(false, '无权回复该反馈');
                $authorRole = $isRootReply ? 'admin' : 'user';
                $mineCount = (int)(dbFetchOne($db, "SELECT COUNT(*) AS c FROM feedback_replies WHERE feedback_id=? AND author_role=?", [$id, $authorRole])['c'] ?? 0);
                if ($mineCount >= 5) jsonOut(false, '该反馈的往返回复已达 5 轮上限，请等待进一步处理');
                if ($authorRole === 'user') {
                    // 用户两次发言至少间隔 10 分钟（首次以反馈提交时间为基准）
                    $last = dbFetchOne($db, "SELECT MAX(created_at) AS last_at FROM feedback_replies WHERE feedback_id=? AND author_role='user'", [$id]);
                    $baseline = ($last['last_at'] ?? '') ?: (string)$fb['created_at'];
                    if ($baseline !== '') {
                        $wait = 600 - (time() - strtotime($baseline . ' UTC'));
                        if ($wait > 0) jsonOut(false, '两次回复需间隔 10 分钟，请 ' . (int)ceil($wait / 60) . ' 分钟后再试');
                    }
                }
                dbQuery($db, 'INSERT INTO feedback_replies(feedback_id, author_id, author_role, content) VALUES(?,?,?,?)', [$id, $uid, $authorRole, $content]);
                $replyId = (int)$db->lastInsertRowID();
                $snippet = mb_substr($content, 0, 80, 'UTF-8');
                if ($authorRole === 'user') {
                    dbQuery($db, "UPDATE user_feedback SET status='processing', updated_at=CURRENT_TIMESTAMP WHERE id=?", [$id]);
                    notifyRoots('feedback_reply', '用户回复了反馈 #' . $id, $snippet, $id);
                } else {
                    dbQuery($db, 'UPDATE user_feedback SET reply_content=?, replied_by=?, replied_at=CURRENT_TIMESTAMP, updated_at=CURRENT_TIMESTAMP WHERE id=?', [$content, $uid, $id]);
                    notifyUser((int)$fb['user_id'], 'feedback_reply', '开发者回复了你的反馈', $snippet, $id);
                    log_admin_action('reply_feedback', $id);
                }
                jsonOut(true, '回复已发送', ['reply' => [
                    'id' => $replyId, 'author_id' => $uid, 'author_role' => $authorRole,
                    'content' => $content, 'created_at' => formatDbUtcTimestamp(gmdate('Y-m-d H:i:s')),
                ]]);
                break;

            // ---------- 反馈完整对话（用户看自己的 / root 看全部） ----------
            case 'feedback_thread':
                if (!isLoggedIn()) jsonOut(false, '请先登录');
                $uid = (int)getUid();
                $me = currentUser();
                $id = (int)($_POST['id'] ?? 0);
                if ($id <= 0) jsonOut(false, '参数错误');
                $fb = dbFetchOne($db, 'SELECT id, user_id, content, contact, status, admin_note, reply_content, created_at, updated_at FROM user_feedback WHERE id=?', [$id]);
                if (!$fb) jsonOut(false, '反馈不存在');
                if ((($me['role'] ?? '') !== 'root') && (int)$fb['user_id'] !== $uid) jsonOut(false, '无权查看该反馈');
                $rows = dbFetchAll($db, 'SELECT id, author_id, author_role, content, created_at FROM feedback_replies WHERE feedback_id=? ORDER BY id ASC', [$id]);
                foreach ($rows as &$row) $row['created_at'] = formatDbUtcTimestamp($row['created_at']);
                unset($row);
                foreach (['created_at', 'updated_at'] as $f) if ($fb[$f] !== null) $fb[$f] = formatDbUtcTimestamp($fb[$f]);
                jsonOut(true, '', ['feedback' => $fb, 'replies' => $rows]);
                break;

            case 'admin_feedback_list':
                $adminUid = requireRoot();
                $page = max(1, (int)($_POST['page'] ?? 1));
                $size = max(1, min(100, (int)($_POST['page_size'] ?? 20)));
                $status = trim((string)($_POST['status'] ?? ''));
                $keyword = trim((string)($_POST['keyword'] ?? ''));
                $where = [isAdmin() ? '1=1' : "COALESCE(audit_status,'approved')='approved'"]; $args = [];
                if (in_array($status, ['open', 'processing', 'resolved', 'closed'], true)) { $where[] = 'f.status=?'; $args[] = $status; }
                if ($keyword !== '') { $where[] = '(f.content LIKE ? OR f.contact LIKE ? OR u.username LIKE ?)'; $like = '%' . $keyword . '%'; array_push($args, $like, $like, $like); }
                $whereSql = implode(' AND ', $where);
                $total = (int)(dbFetchOne($db, "SELECT COUNT(*) AS c FROM user_feedback f JOIN users u ON u.id=f.user_id WHERE $whereSql", $args)['c'] ?? 0);
                $items = dbFetchAll($db, "SELECT f.id, f.user_id, u.username, f.content, f.contact, f.status, f.admin_note, f.reply_content, f.replied_at, f.handled_by, f.handled_at, f.created_at, f.updated_at,
                    (SELECT COUNT(*) FROM feedback_replies r WHERE r.feedback_id=f.id) AS reply_count
                    FROM user_feedback f LEFT JOIN users u ON u.id=f.user_id WHERE $whereSql ORDER BY f.id DESC LIMIT ? OFFSET ?", array_merge($args, [$size, ($page - 1) * $size]));
                foreach ($items as &$item) {
                    foreach (['created_at', 'updated_at', 'handled_at', 'replied_at'] as $field) if ($item[$field] !== null) $item[$field] = formatDbUtcTimestamp($item[$field]);
                }
                unset($item);
                log_admin_action('list_feedback', $adminUid);
                jsonOut(true, '', ['items' => $items, 'pagination' => ['page' => $page, 'page_size' => $size, 'total' => $total]]);
                break;

            case 'admin_feedback_update':
                $adminUid = requireRoot();
                $id = (int)($_POST['id'] ?? 0);
                $actionName = trim((string)($_POST['feedback_action'] ?? $_POST['action_type'] ?? ''));
                $status = trim((string)($_POST['status'] ?? ''));
                $note = trim(strip_tags((string)($_POST['admin_note'] ?? '')));
                $replyContent = trim(strip_tags((string)($_POST['reply_content'] ?? '')));
                if ($id <= 0 || mb_strlen($note, 'UTF-8') > 500 || mb_strlen($replyContent, 'UTF-8') > 500) jsonOut(false, '参数无效、备注或回复过长');
                $feedback = dbFetchOne($db, 'SELECT id, user_id, status FROM user_feedback WHERE id=?', [$id]);
                if (!$feedback) jsonOut(false, '反馈不存在');
                if ($actionName === 'adopt') {
                    $status = 'resolved';
                    $replyText = $replyContent !== '' ? $replyContent : '感谢您的建议，我们已采纳。';
                    dbQuery($db, 'UPDATE user_feedback SET status=?, admin_note=?, reply_content=?, replied_by=?, replied_at=CURRENT_TIMESTAMP, handled_by=?, handled_at=CURRENT_TIMESTAMP, updated_at=CURRENT_TIMESTAMP WHERE id=?', [$status, $note, $replyText, $adminUid, $adminUid, $id]);
                    dbQuery($db, 'INSERT INTO feedback_replies(feedback_id, author_id, author_role, content) VALUES(?,?,?,?)', [$id, $adminUid, 'admin', $replyText]);
                    notifyUser((int)$feedback['user_id'], 'feedback_reply', '开发者回复了你的反馈', mb_substr($replyText, 0, 80, 'UTF-8'), $id);
                } elseif ($actionName === 'ignore') {
                    $status = 'closed';
                    dbQuery($db, 'UPDATE user_feedback SET status=?, admin_note=?, reply_content=NULL, replied_by=NULL, replied_at=NULL, handled_by=?, handled_at=CURRENT_TIMESTAMP, updated_at=CURRENT_TIMESTAMP WHERE id=?', [$status, $note, $adminUid, $id]);
                } elseif ($actionName === 'reopen') {
                    $status = 'open';
                    dbQuery($db, 'UPDATE user_feedback SET status=?, reply_content=NULL, replied_by=NULL, replied_at=NULL, handled_by=?, handled_at=CURRENT_TIMESTAMP, updated_at=CURRENT_TIMESTAMP WHERE id=?', [$status, $adminUid, $id]);
                } elseif (in_array($status, ['open', 'closed'], true)) {
                    dbQuery($db, 'UPDATE user_feedback SET status=?, admin_note=?, handled_by=?, handled_at=CURRENT_TIMESTAMP, updated_at=CURRENT_TIMESTAMP WHERE id=?', [$status, $note, $adminUid, $id]);
                } elseif ($status === 'resolved') {
                    jsonOut(false, '请使用“采纳并回复”按钮完成采纳');
                } else {
                    jsonOut(false, '反馈操作无效');
                }
                log_admin_action('update_feedback_' . ($actionName ?: $status), $id);
                jsonOut(true, '反馈状态已更新');
                break;

            case 'notification_list':
            case 'notification_unread_count':
                if (!isLoggedIn()) jsonOut(false, '请先登录');
                $uid = (int)getUid();
                $scope = (string)($_POST['scope'] ?? $_GET['scope'] ?? 'user');
                if ($scope === 'admin') {
                    $me = currentUser();
                    if (!in_array($me['role'] ?? '', ['root', 'content_admin'], true)) jsonOut(false, '无权查看后台通知');
                } else {
                    $scope = 'user';
                }
                // 未读数 = 当前场景的个人通知（排除旧的公告通知） + 未读的已发布公告
                $personalUnread = (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM notifications WHERE user_id=? AND audience=? AND read_at IS NULL AND type <> ?', [$uid, $scope, 'announcement'])['c'] ?? 0);
                $announcementUnread = (int)(dbFetchOne($db, "
                    SELECT COUNT(*) AS c FROM announcements a
                    WHERE a.is_published = 1
                      AND NOT EXISTS (
                        SELECT 1 FROM announcement_reads ar
                        WHERE ar.user_id = ? AND ar.announcement_id = a.id
                      )
                ", [$uid])['c'] ?? 0);
                $unread = $personalUnread + $announcementUnread;
                if ($action === 'notification_unread_count') jsonOut(true, '', ['unread_count' => $unread]);

                $page = max(1, (int)($_POST['page'] ?? $_GET['page'] ?? 1));
                $size = max(1, min(50, (int)($_POST['page_size'] ?? $_GET['page_size'] ?? 20)));

                // 合并个人通知和公告，用 UNION ALL + 外层排序分页
                // 注意：排除 notifications 里 type='announcement' 的旧数据
                // 公告统一从 announcements 表动态读取，避免重复显示
                $items = dbFetchAll($db, "
                    SELECT id, type, title, body, related_id, read_at, created_at
                    FROM (
                        SELECT id, type, title, body, related_id, read_at, created_at
                        FROM notifications
                        WHERE user_id = ? AND audience = ? AND type <> 'announcement'

                        UNION ALL

                        SELECT
                            a.id * -1 AS id,
                            'announcement' AS type,
                            a.title,
                            a.content AS body,
                            a.id AS related_id,
                            ar.read_at,
                            a.published_at AS created_at
                        FROM announcements a
                        LEFT JOIN announcement_reads ar
                          ON ar.announcement_id = a.id AND ar.user_id = ?
                        WHERE a.is_published = 1
                    ) combined
                    ORDER BY datetime(created_at) DESC, id DESC
                    LIMIT ? OFFSET ?
                ", [$uid, $scope, $uid, $size, ($page - 1) * $size]);

                foreach ($items as &$item) {
                    foreach (['read_at', 'created_at'] as $field) {
                        if ($item[$field] !== null) $item[$field] = formatDbUtcTimestamp($item[$field]);
                    }
                    // id 为负数表示是公告，转回正数（保持唯一标识）
                    $item['id'] = (int)$item['id'];
                }
                unset($item);
                jsonOut(true, '', ['items' => $items, 'unread_count' => $unread]);
                break;

            case 'notification_mark_read':
                if (!isLoggedIn()) jsonOut(false, '请先登录');
                $uid = (int)(getUid());
                $scope = (string)($_POST['scope'] ?? 'user');
                if ($scope === 'admin') {
                    $me = currentUser();
                    if (!in_array($me['role'] ?? '', ['root', 'content_admin'], true)) jsonOut(false, '无权操作后台通知');
                } else {
                    $scope = 'user';
                }
                $id = (int)($_POST['id'] ?? 0);
                if ($id > 0) {
                    // 正 id 是个人通知
                    dbQuery($db, 'UPDATE notifications SET read_at=CURRENT_TIMESTAMP WHERE id=? AND user_id=? AND audience=?', [$id, $uid, $scope]);
                } elseif ($id < 0) {
                    // 负 id 是公告（related_id 是公告 id），插入已读记录
                    $announcementId = (int)($_POST['related_id'] ?? 0);
                    if ($announcementId > 0) {
                        dbQuery($db, 'INSERT OR IGNORE INTO announcement_reads(user_id, announcement_id, read_at) VALUES(?, ?, CURRENT_TIMESTAMP)', [$uid, $announcementId]);
                    }
                } else {
                    // 全部已读：个人通知（排除旧公告通知） + 所有已发布公告
                    dbQuery($db, 'UPDATE notifications SET read_at=CURRENT_TIMESTAMP WHERE user_id=? AND audience=? AND read_at IS NULL AND type <> ?', [$uid, $scope, 'announcement']);
                    dbQuery($db, "
                        INSERT OR IGNORE INTO announcement_reads(user_id, announcement_id, read_at)
                        SELECT ?, id, CURRENT_TIMESTAMP FROM announcements WHERE is_published = 1
                    ", [$uid]);
                }
                jsonOut(true, '通知已读');
                break;

            case 'notification_clear':
                if (!isLoggedIn()) jsonOut(false, '请先登录');
                $uid = (int)(getUid());
                $scope = (string)($_POST['scope'] ?? 'user');
                if ($scope === 'admin') {
                    $me = currentUser();
                    if (!in_array($me['role'] ?? '', ['root', 'content_admin'], true)) jsonOut(false, '无权操作后台通知');
                } else {
                    $scope = 'user';
                }
                // 按 id 删除单条个人通知（正 id）
                $id = (int)($_POST['id'] ?? 0);
                if ($id > 0) {
                    // 只能删自己的当前场景通知 (type <> 'announcement')
                    $cnt = dbQuery($db, 'DELETE FROM notifications WHERE id=? AND user_id=? AND audience=? AND type <> ?', [$id, $uid, $scope, 'announcement']);
                    jsonOut(true, '已删除', ['deleted' => $cnt ?: 0]);
                } else {
                    // 清空当前场景的个人通知 (公告一律不动)
                    $cnt = dbQuery($db, 'DELETE FROM notifications WHERE user_id=? AND audience=? AND type <> ?', [$uid, $scope, 'announcement']);
                    jsonOut(true, '通知已清空', ['deleted' => $cnt ?: 0]);
                }
                break;

            // ==================== 用户个性化设置（壁纸 / 引导） ====================
            case 'user_settings_get':
                if (!isLoggedIn()) jsonOut(false, '请先登录');
                $uid = (int)getUid();
                $row = dbFetchOne($db, 'SELECT wallpaper, guide_seen FROM user_settings WHERE user_id=?', [$uid]);
                jsonOut(true, '', [
                    'wallpaper'  => (string)($row['wallpaper'] ?? ''),
                    'guide_seen' => (int)($row['guide_seen'] ?? 0),
                ]);
                break;

            case 'user_settings_save':
                if (!isLoggedIn()) jsonOut(false, '请先登录');
                $uid = (int)getUid();
                $wallpaper = (string)($_POST['wallpaper'] ?? '');
                // 允许空（默认）+ 内置 wallpaper-N + 管理员上传的 user_xxx
                if ($wallpaper !== '') {
                    if (!preg_match('/^(wallpaper-[1-9][0-9]*|user_[a-f0-9]{8,})$/', $wallpaper)) {
                        jsonOut(false, '壁纸参数无效');
                    }
                    // 双保险：检查文件真实存在于 wallpapers 目录
                    // 同时查主目录和备选目录，确保 upload 存到哪个 save 都能找到
                    $wpRoot = dirname(dirname(dirname(__DIR__)));
                    $primary = $wpRoot . '/public/admin/assets/wallpapers';
                    $fallback = $wpRoot . '/public/assets/wallpapers';
                    $targetFile = null;
                    $wallpaperDir = null;
                    foreach ([$primary, $fallback] as $dir) {
                        $candidate = $dir . '/' . $wallpaper . '.jpg';
                        if (is_file($candidate)) {
                            $targetFile = $candidate;
                            $wallpaperDir = $dir;
                            break;
                        }
                    }
                    if ($targetFile === null) jsonOut(false, '壁纸文件不存在，请刷新列表后重试');
                    // 防路径穿越双保险
                    $rp = realpath($targetFile);
                    if ($rp === false || !str_starts_with($rp, realpath($wallpaperDir) . DIRECTORY_SEPARATOR)) {
                        jsonOut(false, '非法路径');
                    }
                }
                dbQuery($db, "INSERT INTO user_settings(user_id, wallpaper, updated_at) VALUES(?,?,CURRENT_TIMESTAMP)
                    ON CONFLICT(user_id) DO UPDATE SET wallpaper=excluded.wallpaper, updated_at=CURRENT_TIMESTAMP", [$uid, $wallpaper]);
                jsonOut(true, '壁纸已保存', ['wallpaper' => $wallpaper]);
                break;

            // ---------- 首次登录引导（读配置 + 标记已看） ----------
            case 'user_guide_state':
                if (!isLoggedIn()) jsonOut(false, '请先登录');
                $uid = (int)getUid();
                $row = dbFetchOne($db, 'SELECT guide_seen FROM user_settings WHERE user_id=?', [$uid]);
                $steps = json_decode(appSettingGet('guide_steps', '[]'), true);
                if (!is_array($steps) || !$steps) {
                    $steps = [
                        ['title' => '在线刷题', 'content' => '按学科和学段选择题目，提交后自动判分，错题可回看解析。'],
                        ['title' => '资料中心', 'content' => '下载的 PDF 会自动带上「学境」水印与官网二维码，方便转发给同学。'],
                        ['title' => '开发者反馈', 'content' => '遇到题目错误或功能建议，直接在这里留言，开发者会回复你。'],
                    ];
                }
                jsonOut(true, '', [
                    'enabled'    => appSettingGet('guide_enabled', '1') === '1',
                    'steps'      => $steps,
                    'video_url'  => appSettingGet('guide_video_url', ''),
                    'seen'       => (int)($row['guide_seen'] ?? 0) === 1,
                ]);
                break;

            case 'user_guide_done':
                if (!isLoggedIn()) jsonOut(false, '请先登录');
                $uid = (int)getUid();
                dbQuery($db, "INSERT INTO user_settings(user_id, guide_seen, updated_at) VALUES(?,1,CURRENT_TIMESTAMP)
                    ON CONFLICT(user_id) DO UPDATE SET guide_seen=1, updated_at=CURRENT_TIMESTAMP", [$uid]);
                jsonOut(true, '已记录引导完成');
                break;

            // ---------- 引导配置（仅 root） ----------
            case 'admin_guide_get':
                requireRoot();
                $steps = json_decode(appSettingGet('guide_steps', '[]'), true);
                jsonOut(true, '', [
                    'enabled'   => appSettingGet('guide_enabled', '1') === '1',
                    'steps'     => is_array($steps) ? $steps : [],
                    'video_url' => appSettingGet('guide_video_url', ''),
                ]);
                break;

            case 'admin_guide_save':
                requireRoot();
                $enabled = ((string)($_POST['enabled'] ?? '1')) === '1' ? '1' : '0';
                $videoUrl = trim((string)($_POST['video_url'] ?? ''));
                if ($videoUrl !== '' && (!filter_var($videoUrl, FILTER_VALIDATE_URL) || !preg_match('#^https?://#i', $videoUrl))) {
                    jsonOut(false, '引导视频链接必须是 http/https 地址');
                }
                $rawSteps = $_POST['steps'] ?? '[]';
                $steps = is_array($rawSteps) ? $rawSteps : json_decode((string)$rawSteps, true);
                $clean = [];
                if (is_array($steps)) {
                    foreach ($steps as $step) {
                        $title = trim(strip_tags((string)($step['title'] ?? '')));
                        $content = trim(strip_tags((string)($step['content'] ?? '')));
                        if ($title === '' && $content === '') continue;
                        if (mb_strlen($title, 'UTF-8') > 40 || mb_strlen($content, 'UTF-8') > 200) jsonOut(false, '引导步骤标题最多 40 字、内容最多 200 字');
                        $clean[] = ['title' => $title, 'content' => $content];
                        if (count($clean) >= 5) break;
                    }
                }
                appSettingSet('guide_enabled', $enabled);
                appSettingSet('guide_steps', json_encode($clean, JSON_UNESCAPED_UNICODE));
                appSettingSet('guide_video_url', $videoUrl);
                log_admin_action('save_guide_config');
                jsonOut(true, '引导配置已保存');
                break;

            // ---------- 群聊/公众号二维码上传（仅 root，存服务器 data/qr 目录） ----------
            case 'admin_qr_upload':
                requireRoot();
                $qrKey = (string)($_POST['key'] ?? '');
                if (!in_array($qrKey, ['wechat-group', 'official-account'], true)) jsonOut(false, '二维码类型无效');
                $qrFile = $_FILES['file'] ?? null;
                if (!is_array($qrFile)) jsonOut(false, '图片超过服务器允许的上传大小（' . ini_get('upload_max_filesize') . '），请压缩后重试');
                $qrErr = (int)($qrFile['error'] ?? UPLOAD_ERR_NO_FILE);
                if ($qrErr === UPLOAD_ERR_INI_SIZE || $qrErr === UPLOAD_ERR_FORM_SIZE) {
                    jsonOut(false, '图片超过服务器允许的上传大小（' . ini_get('upload_max_filesize') . '），请压缩后重试');
                }
                if ($qrErr !== UPLOAD_ERR_OK) jsonOut(false, '请选择要上传的二维码图片');
                if ((int)($qrFile['size'] ?? 0) <= 0 || (int)$qrFile['size'] > 2 * 1024 * 1024) jsonOut(false, '二维码图片不能为空且不能超过 2MB');
                $qrInfo = @getimagesize($qrFile['tmp_name']);
                $qrMimeMap = ['image/png' => 'png', 'image/jpeg' => 'jpg', 'image/webp' => 'webp'];
                $qrMime = $qrInfo['mime'] ?? '';
                if (!$qrInfo || !isset($qrMimeMap[$qrMime])) jsonOut(false, '仅支持 PNG / JPG / WEBP 图片');
                if (($qrInfo[0] ?? 0) < 200 || ($qrInfo[1] ?? 0) < 200) jsonOut(false, '二维码图片尺寸过小，建议 600×600 以上');
                $qrDir = dirname(dirname(dirname(__DIR__))) . '/data/qr';
                if (!is_dir($qrDir) && !@mkdir($qrDir, 0750, true) && !is_dir($qrDir)) jsonOut(false, '二维码目录创建失败，请检查 data 目录权限');
                foreach (glob($qrDir . '/' . $qrKey . '.*') ?: [] as $qrOld) @unlink($qrOld);
                $qrPath = $qrDir . '/' . $qrKey . '.' . $qrMimeMap[$qrMime];
                if (!move_uploaded_file($qrFile['tmp_name'], $qrPath)) jsonOut(false, '二维码保存失败，请检查服务器目录权限');
                @chmod($qrPath, 0644);
                log_admin_action('upload_qr_' . $qrKey);
                jsonOut(true, '二维码已上传', [
                    'key' => $qrKey,
                    'url' => '/api.php?action=qr_image&key=' . $qrKey,
                    'version' => (int)filemtime($qrPath),
                ]);
                break;

            // ---------- 全站站点图标上传（仅 root，存服务器 data/branding 目录） ----------
            case 'admin_site_icon_upload':
                requireRoot();
                $iconFile = $_FILES['file'] ?? null;
                if (!is_array($iconFile)) jsonOut(false, '图片超过服务器允许的上传大小（' . ini_get('upload_max_filesize') . '），请压缩后重试');
                $iconErr = (int)($iconFile['error'] ?? UPLOAD_ERR_NO_FILE);
                if ($iconErr === UPLOAD_ERR_INI_SIZE || $iconErr === UPLOAD_ERR_FORM_SIZE) {
                    jsonOut(false, '图片超过服务器允许的上传大小（' . ini_get('upload_max_filesize') . '），请压缩后重试');
                }
                if ($iconErr !== UPLOAD_ERR_OK) jsonOut(false, '请选择要上传的图标图片');
                if (!is_uploaded_file($iconFile['tmp_name'])) jsonOut(false, '非法的上传请求');
                if ((int)($iconFile['size'] ?? 0) <= 0 || (int)$iconFile['size'] > 2 * 1024 * 1024) jsonOut(false, '图标图片不能为空且不能超过 2MB');
                $iconInfo = @getimagesize($iconFile['tmp_name']);
                $iconMimeMap = ['image/png' => 'png', 'image/jpeg' => 'jpg', 'image/webp' => 'webp'];
                $iconMime = $iconInfo['mime'] ?? '';
                if (!$iconInfo || !isset($iconMimeMap[$iconMime])) jsonOut(false, '仅支持 PNG / JPG / WEBP 图片');
                $iconW = (int)($iconInfo[0] ?? 0);
                $iconH = (int)($iconInfo[1] ?? 0);
                if ($iconW < 64 || $iconH < 64) jsonOut(false, '图标尺寸过小，请上传 64×64 以上的图片');
                if ($iconW > 4096 || $iconH > 4096 || $iconW * $iconH > 16000000) jsonOut(false, '图标尺寸过大，请控制在 4096×4096 以内');
                if (!function_exists('imagecreatefromstring')) jsonOut(false, '服务器未启用 GD 扩展，无法处理图标');
                $iconSrc = @imagecreatefromstring(@file_get_contents($iconFile['tmp_name']));
                if (!$iconSrc) jsonOut(false, '图片内容校验失败，请更换图片后重试');
                $srcW = imagesx($iconSrc);
                $srcH = imagesy($iconSrc);
                if ($srcW !== $iconW || $srcH !== $iconH) {
                    imagedestroy($iconSrc);
                    jsonOut(false, '图片内容校验失败，请更换图片后重试');
                }
                // 居中裁成正方形并重新编码为 256×256 PNG，丢弃 EXIF 与任何附加数据
                $side = min($srcW, $srcH);
                $sx = (int)(($srcW - $side) / 2);
                $sy = (int)(($srcH - $side) / 2);
                $iconDst = imagecreatetruecolor(256, 256);
                imagealphablending($iconDst, false);
                imagesavealpha($iconDst, true);
                $iconTransparent = imagecolorallocatealpha($iconDst, 0, 0, 0, 127);
                imagefilledrectangle($iconDst, 0, 0, 255, 255, $iconTransparent);
                imagecopyresampled($iconDst, $iconSrc, 0, 0, $sx, $sy, 256, 256, $side, $side);
                imagedestroy($iconSrc);
                $iconDir = dirname(dirname(dirname(__DIR__))) . '/data/branding';
                if (!is_dir($iconDir) && !@mkdir($iconDir, 0750, true) && !is_dir($iconDir)) {
                    imagedestroy($iconDst);
                    jsonOut(false, '图标目录创建失败，请检查 data 目录权限');
                }
                foreach (glob($iconDir . '/site-icon.*') ?: [] as $iconOld) @unlink($iconOld);
                $iconPath = $iconDir . '/site-icon.png';
                if (!@imagepng($iconDst, $iconPath, 6)) {
                    imagedestroy($iconDst);
                    jsonOut(false, '图标保存失败，请检查服务器目录权限');
                }
                imagedestroy($iconDst);
                @chmod($iconPath, 0644);
                $iconCheck = @getimagesize($iconPath);
                if (!$iconCheck || ($iconCheck['mime'] ?? '') !== 'image/png') jsonOut(false, '图标校验失败，请重试');
                log_admin_action('upload_site_icon');
                jsonOut(true, '网站图标已更新，全站立即生效', [
                    'url' => '/api.php?action=site_icon',
                    'version' => (int)filemtime($iconPath),
                ]);
                break;

            // ---------- 壁纸：列出（登录即可，用于个人资料页选壁纸） ----------
            case 'admin_wallpaper_list':
                // 登录即可看列表（用户选自己壁纸需要）；上传/删除才需要管理员
                if (!isLoggedIn()) jsonOut(false, '请先登录');

                // 内置壁纸（静态文件，文件名不带扩展名，前端拼接 .jpg）
                $builtIn = [
                    ['id' => 'builtin-0', 'filename' => '', 'display_name' => '默认深色', 'is_builtin' => true],
                    ['id' => 'builtin-1', 'filename' => 'wallpaper-1', 'display_name' => '壁纸 1', 'is_builtin' => true],
                    ['id' => 'builtin-2', 'filename' => 'wallpaper-2', 'display_name' => '壁纸 2', 'is_builtin' => true],
                    ['id' => 'builtin-3', 'filename' => 'wallpaper-3', 'display_name' => '壁纸 3', 'is_builtin' => true],
                    ['id' => 'builtin-4', 'filename' => 'wallpaper-4', 'display_name' => '壁纸 4', 'is_builtin' => true],
                ];

                // 管理员上传的壁纸（DB）
                $rows = dbFetchAll($db, 'SELECT id, filename, display_name, file_size, width, height, created_at FROM site_wallpapers ORDER BY id DESC');
                $uploads = [];
                foreach ($rows as $r) {
                    $uploads[] = [
                        'id' => (int)$r['id'],
                        'filename' => (string)$r['filename'],
                        'display_name' => (string)($r['display_name'] ?: $r['filename']),
                        'file_size' => (int)$r['file_size'],
                        'width' => $r['width'] !== null ? (int)$r['width'] : null,
                        'height' => $r['height'] !== null ? (int)$r['height'] : null,
                        'created_at' => formatDbUtcTimestamp($r['created_at'] ?? ''),
                        'is_builtin' => false,
                    ];
                }

                jsonOut(true, '', [
                    'built_in' => $builtIn,
                    'uploads'  => $uploads,
                    'wallpapers_dir' => 'assets/wallpapers',
                ]);
                break;

            // ---------- 壁纸：管理员上传（服务端硬拦截 requireAdmin） ----------
            case 'admin_wallpaper_upload':
                requireAdmin(); // 硬校验：非管理员直接 jsonOut 退出，前端隐藏也没用

                $displayName = trim((string)($_POST['display_name'] ?? ''));
                if (mb_strlen($displayName, 'UTF-8') > 60) jsonOut(false, '壁纸名称不能超过 60 字');
                $file = $_FILES['file'] ?? null;
                if (!is_array($file)) jsonOut(false, '图片超过服务器允许的上传大小（' . ini_get('upload_max_filesize') . '），请压缩后重试');
                $err = (int)($file['error'] ?? UPLOAD_ERR_NO_FILE);
                if ($err === UPLOAD_ERR_INI_SIZE || $err === UPLOAD_ERR_FORM_SIZE) {
                    jsonOut(false, '图片超过服务器允许的上传大小（' . ini_get('upload_max_filesize') . '），请压缩后重试');
                }
                if ($err !== UPLOAD_ERR_OK) jsonOut(false, '请选择要上传的图片');
                if (!is_uploaded_file($file['tmp_name'])) jsonOut(false, '非法的上传请求');
                $size = (int)($file['size'] ?? 0);
                if ($size <= 0 || $size > 5 * 1024 * 1024) jsonOut(false, '图片不能为空且不能超过 5MB');

                // 真实解码校验（防止伪造扩展名）
                if (!function_exists('imagecreatefromstring')) jsonOut(false, '服务器未启用 GD 扩展');
                $raw = @file_get_contents($file['tmp_name']);
                if ($raw === false || $raw === '') jsonOut(false, '图片读取失败');
                $img = @imagecreatefromstring($raw);
                unset($raw);
                if (!$img) jsonOut(false, '图片内容无效或已损坏（仅支持 JPG/PNG/WEBP）');

                $w = imagesx($img);
                $h = imagesy($img);
                if ($w < 200 || $h < 100) { imagedestroy($img); jsonOut(false, '壁纸尺寸过小，至少 200×100'); }
                if ($w > 4096 || $h > 4096 || $w * $h > 16000000) {
                    imagedestroy($img); jsonOut(false, '壁纸尺寸过大，请控制在 4096×4096 以内');
                }

                // 重新编码为 JPEG（丢弃 EXIF/元数据，防路径穿越+安全）
                $wallpaperDir = ensureWallpaperDir();
                if ($wallpaperDir === false) {
                    imagedestroy($img);
                    jsonOut(false, '壁纸目录创建失败，请联系服务器管理员检查 public/admin/assets/ 目录权限');
                }
                // 随机文件名，不带扩展名（前端拼接 .jpg）
                $baseName = 'user_' . bin2hex(random_bytes(8));
                $targetPath = $wallpaperDir . '/' . $baseName . '.jpg';
                $canvas = imagecreatetruecolor($w, $h);
                $white = imagecolorallocate($canvas, 255, 255, 255);
                imagefilledrectangle($canvas, 0, 0, $w - 1, $h - 1, $white);
                imagecopy($canvas, $img, 0, 0, 0, 0, $w, $h);
                imagedestroy($img);
                $saved = @imagejpeg($canvas, $targetPath, 85);
                imagedestroy($canvas);
                if (!$saved) jsonOut(false, '壁纸保存失败，请检查服务器目录权限');
                @chmod($targetPath, 0644);

                // 落盘后再校验一次文件真实存在 + 是图片
                if (!@getimagesize($targetPath)) {
                    @unlink($targetPath);
                    jsonOut(false, '壁纸保存校验失败，请重试');
                }
                $finalSize = (int)filesize($targetPath);

                dbQuery($db, 'INSERT INTO site_wallpapers(filename, display_name, uploader_id, file_size, width, height) VALUES(?,?,?,?,?,?)', [
                    $baseName, $displayName, (int)getUid(), $finalSize, $w, $h,
                ]);
                $newId = (int)$db->lastInsertRowid();
                log_admin_action('upload_wallpaper');

                jsonOut(true, '壁纸上传成功', [
                    'id'   => $newId,
                    'filename' => $baseName,
                    'display_name' => $displayName,
                    'width' => $w,
                    'height' => $h,
                    'file_size' => $finalSize,
                ]);
                break;

            // ---------- 壁纸：管理员删除（服务端硬拦截 requireAdmin） ----------
            case 'admin_wallpaper_delete':
                requireAdmin(); // 硬拦截

                $id = (int)($_POST['id'] ?? 0);
                if ($id <= 0) jsonOut(false, '参数无效');
                $row = dbFetchOne($db, 'SELECT id, filename FROM site_wallpapers WHERE id=?', [$id]);
                if (!$row) jsonOut(false, '壁纸不存在或已删除');
                $filename = (string)$row['filename'];
                // 只允许删除 DB 记录对应的（内置的不在 DB 里，删不到）
                // DB 存的 filename 不带 .jpg（upload 时 baseName = user_xxx）
                if (!preg_match('/^user_[a-f0-9]+$/', $filename)) {
                    jsonOut(false, '内置壁纸不可删除');
                }
                // 双目录查找：主目录 + 备选目录（文件带 .jpg 扩展名）
                $wpRoot = dirname(dirname(dirname(__DIR__)));
                $primary = $wpRoot . '/public/admin/assets/wallpapers';
                $fallback = $wpRoot . '/public/assets/wallpapers';
                $filePath = null;
                $wallpaperDir = null;
                foreach ([$primary, $fallback] as $dir) {
                    $candidate = $dir . '/' . $filename . '.jpg';
                    if (is_file($candidate)) {
                        $filePath = $candidate;
                        $wallpaperDir = $dir;
                        break;
                    }
                }
                // 即使找不到文件也删 DB（文件可能手动被清理），但仍需校验路径安全
                if ($filePath !== null) {
                    $rp = realpath($filePath);
                    if ($rp === false || !str_starts_with($rp, realpath($wallpaperDir) . DIRECTORY_SEPARATOR)) {
                        jsonOut(false, '非法路径');
                    }
                }
                dbQuery($db, 'DELETE FROM site_wallpapers WHERE id=?', [$id]);
                if ($filePath !== null) @unlink($filePath);
                log_admin_action('delete_wallpaper');
                jsonOut(true, '壁纸已删除', ['id' => $id]);
                break;

            // ---------- 公告管理（仅 root） ----------
            // ===== 作文素材：API/手动模式 + 手动素材管理 =====
            case 'writing_material_public':
                if (!getUid()) jsonOut(false, '请先登录');
                $wmMode = appSettingGet('writing_material_mode', 'api') === 'manual' ? 'manual' : 'api';
                $wmPayload = ['mode' => $wmMode, 'zh' => null, 'en' => null];
                if ($wmMode === 'manual') {
                    $wmDay = (int)date('Ymd');
                    foreach (['zh', 'en'] as $wmLang) {
                        $wmRows = dbFetchAll($db, 'SELECT id, content, translation, author FROM writing_materials WHERE lang=? AND is_active=1 ORDER BY id ASC', [$wmLang]);
                        if ($wmRows) {
                            $wmRow = $wmRows[$wmDay % count($wmRows)];
                            $wmPayload[$wmLang] = [
                                'content' => (string)$wmRow['content'],
                                'translation' => (string)$wmRow['translation'],
                                'author' => (string)$wmRow['author'],
                            ];
                        }
                    }
                }
                jsonOut(true, '', $wmPayload);
                break;

            // 作文素材库：用户端浏览全部已发布素材（分页 + 语言 + 关键词）
            case 'writing_material_list':
                if (!getUid()) jsonOut(false, '请先登录');
                $wmLang = trim((string)($_POST['lang'] ?? $_GET['lang'] ?? ''));
                if (!in_array($wmLang, ['zh', 'en'], true)) $wmLang = '';
                $wmKeyword = sanitizeInput($_POST['keyword'] ?? $_GET['keyword'] ?? '');
                $wmPage = max(1, (int)($_POST['page'] ?? $_GET['page'] ?? 1));
                $wmSize = max(1, min(50, (int)($_POST['page_size'] ?? $_GET['page_size'] ?? 20)));
                $wmWhere = ['is_active=1']; $wmArgs = [];
                if ($wmLang !== '') { $wmWhere[] = 'lang=?'; $wmArgs[] = $wmLang; }
                if ($wmKeyword !== '') { $wmWhere[] = '(content LIKE ? OR translation LIKE ? OR author LIKE ?)'; $wmArgs[] = "%{$wmKeyword}%"; $wmArgs[] = "%{$wmKeyword}%"; $wmArgs[] = "%{$wmKeyword}%"; }
                $wmWhereSql = implode(' AND ', $wmWhere);
                $wmTotal = (int)(dbFetchOne($db, "SELECT COUNT(*) AS c FROM writing_materials WHERE {$wmWhereSql}", $wmArgs)['c'] ?? 0);
                $wmRows = dbFetchAll($db, "SELECT id, lang, content, translation, author, created_at FROM writing_materials WHERE {$wmWhereSql} ORDER BY id DESC LIMIT ? OFFSET ?", array_merge($wmArgs, [$wmSize, ($wmPage - 1) * $wmSize]));
                foreach ($wmRows as &$wmRow) {
                    $wmRow['created_at'] = formatDbUtcTimestamp($wmRow['created_at'] ?? '');
                }
                unset($wmRow);
                jsonOut(true, '', [
                    'items' => $wmRows,
                    'total' => $wmTotal,
                    'page' => $wmPage,
                    'page_size' => $wmSize,
                    'mode' => appSettingGet('writing_material_mode', 'api') === 'manual' ? 'manual' : 'api',
                ]);
                break;

            case 'admin_writing_material_list':
                requireRoot();
                $wmItems = dbFetchAll($db, 'SELECT id, lang, content, translation, author, is_active, created_at, updated_at FROM writing_materials ORDER BY id DESC');
                foreach ($wmItems as &$wmItem) {
                    $wmItem['is_active'] = (bool)$wmItem['is_active'];
                    foreach (['created_at', 'updated_at'] as $wmField) {
                        if ($wmItem[$wmField] !== null) $wmItem[$wmField] = formatDbUtcTimestamp($wmItem[$wmField]);
                    }
                }
                unset($wmItem);
                jsonOut(true, '', [
                    'items' => $wmItems,
                    'mode' => appSettingGet('writing_material_mode', 'api') === 'manual' ? 'manual' : 'api',
                ]);
                break;

            case 'admin_writing_material_save':
                $wmAdminUid = requireRoot();
                $wmId = (int)($_POST['id'] ?? 0);
                $wmLang = trim((string)($_POST['lang'] ?? 'zh')) === 'en' ? 'en' : 'zh';
                $wmContent = trim((string)($_POST['content'] ?? ''));
                $wmTranslation = trim((string)($_POST['translation'] ?? ''));
                $wmAuthor = trim((string)($_POST['author'] ?? ''));
                $wmActive = (int)($_POST['is_active'] ?? 1) ? 1 : 0;
                if ($wmContent === '') jsonOut(false, '素材内容不能为空');
                if (mb_strlen($wmContent) > 2000) jsonOut(false, '素材内容不能超过 2000 字');
                if (mb_strlen($wmTranslation) > 2000) jsonOut(false, '译文不能超过 2000 字');
                if (mb_strlen($wmAuthor) > 60) jsonOut(false, '出处不能超过 60 字');
                if ($wmId > 0) {
                    if (!dbFetchOne($db, 'SELECT id FROM writing_materials WHERE id=?', [$wmId])) jsonOut(false, '素材不存在');
                    dbQuery($db, 'UPDATE writing_materials SET lang=?, content=?, translation=?, author=?, is_active=?, updated_at=CURRENT_TIMESTAMP WHERE id=?', [$wmLang, $wmContent, $wmTranslation, $wmAuthor, $wmActive, $wmId]);
                    log_admin_action('update_writing_material', $wmAdminUid, ['id' => $wmId]);
                    jsonOut(true, '素材已更新', ['id' => $wmId]);
                }
                dbQuery($db, 'INSERT INTO writing_materials(lang, content, translation, author, is_active, created_by) VALUES(?, ?, ?, ?, ?, ?)', [$wmLang, $wmContent, $wmTranslation, $wmAuthor, $wmActive, $wmAdminUid]);
                $wmNewId = (int)$db->lastInsertRowID();
                log_admin_action('create_writing_material', $wmAdminUid, ['id' => $wmNewId]);
                jsonOut(true, '素材已添加', ['id' => $wmNewId]);
                break;

            case 'admin_writing_material_delete':
                $wmAdminUid = requireRoot();
                $wmDelId = (int)($_POST['id'] ?? 0);
                if ($wmDelId <= 0) jsonOut(false, '参数错误');
                dbQuery($db, 'DELETE FROM writing_materials WHERE id=?', [$wmDelId]);
                log_admin_action('delete_writing_material', $wmAdminUid, ['id' => $wmDelId]);
                jsonOut(true, '素材已删除');
                break;

            case 'admin_writing_material_mode':
                $wmAdminUid = requireRoot();
                $wmNewMode = trim((string)($_POST['mode'] ?? 'api')) === 'manual' ? 'manual' : 'api';
                appSettingSet('writing_material_mode', $wmNewMode);
                log_admin_action('set_writing_material_mode', $wmAdminUid, ['mode' => $wmNewMode]);
                jsonOut(true, $wmNewMode === 'manual' ? '已切换为手动素材' : '已切换为调用 API');
                break;

            case 'admin_announcement_list':
                $adminUid = requireRoot();
                $page = max(1, (int)($_POST['page'] ?? 1));
                $size = max(1, min(100, (int)($_POST['page_size'] ?? 20)));
                $status = trim((string)($_POST['status'] ?? ''));
                $where = ['1=1']; $args = [];
                if ($status === 'published') { $where[] = 'is_published=1'; }
                elseif ($status === 'draft') { $where[] = 'is_published=0'; }
                $whereSql = implode(' AND ', $where);
                $total = (int)(dbFetchOne($db, "SELECT COUNT(*) AS c FROM announcements WHERE $whereSql", $args)['c'] ?? 0);
                $items = dbFetchAll($db, "SELECT a.id, a.title, a.content, a.is_published, a.published_at, a.created_by, u.username AS creator_name, a.created_at, a.updated_at FROM announcements a LEFT JOIN users u ON u.id=a.created_by WHERE $whereSql ORDER BY a.id DESC LIMIT ? OFFSET ?", array_merge($args, [$size, ($page - 1) * $size]));
                foreach ($items as &$item) {
                    $item['is_published'] = (bool)$item['is_published'];
                    foreach (['published_at', 'created_at', 'updated_at'] as $field) if ($item[$field] !== null) $item[$field] = formatDbUtcTimestamp($item[$field]);
                }
                unset($item);
                log_admin_action('list_announcements', $adminUid);
                jsonOut(true, '', ['items' => $items, 'pagination' => ['page' => $page, 'page_size' => $size, 'total' => $total]]);
                break;

            case 'admin_announcement_create':
                $adminUid = requireRoot();
                $title = trim((string)($_POST['title'] ?? ''));
                $content = trim((string)($_POST['content'] ?? ''));
                if ($title === '' || mb_strlen($title) > 100) jsonOut(false, '标题不能为空且不超过 100 字');
                if (mb_strlen($content) > 10000) jsonOut(false, '内容不能超过 10000 字');
                dbQuery($db, 'INSERT INTO announcements(title, content, is_published, created_by) VALUES(?, ?, 0, ?)', [$title, $content, $adminUid]);
                $aid = (int)$db->lastInsertRowID();
                log_admin_action('create_announcement', $adminUid, ['id' => $aid, 'title' => $title]);
                jsonOut(true, '公告已创建', ['id' => $aid]);
                break;

            case 'admin_announcement_update':
                $adminUid = requireRoot();
                $id = (int)($_POST['id'] ?? 0);
                $title = trim((string)($_POST['title'] ?? ''));
                $content = trim((string)($_POST['content'] ?? ''));
                if ($id <= 0) jsonOut(false, '参数错误');
                if ($title === '' || mb_strlen($title) > 100) jsonOut(false, '标题不能为空且不超过 100 字');
                if (mb_strlen($content) > 10000) jsonOut(false, '内容不能超过 10000 字');
                $ann = dbFetchOne($db, 'SELECT id, is_published FROM announcements WHERE id=?', [$id]);
                if (!$ann) jsonOut(false, '公告不存在');
                if ($ann['is_published']) jsonOut(false, '已发布的公告不能修改');
                dbQuery($db, 'UPDATE announcements SET title=?, content=?, updated_at=CURRENT_TIMESTAMP WHERE id=?', [$title, $content, $id]);
                log_admin_action('update_announcement', $adminUid, ['id' => $id]);
                jsonOut(true, '公告已更新');
                break;

            case 'admin_announcement_delete':
                $adminUid = requireRoot();
                $id = (int)($_POST['id'] ?? 0);
                if ($id <= 0) jsonOut(false, '参数错误');
                $ann = dbFetchOne($db, 'SELECT id, is_published FROM announcements WHERE id=?', [$id]);
                if (!$ann) jsonOut(false, '公告不存在');
                dbQuery($db, 'DELETE FROM announcements WHERE id=?', [$id]);
                log_admin_action('delete_announcement', $adminUid, ['id' => $id]);
                jsonOut(true, '公告已删除');
                break;

            case 'admin_announcement_publish':
                $adminUid = requireRoot();
                $id = (int)($_POST['id'] ?? 0);
                if ($id <= 0) jsonOut(false, '参数错误');
                $ann = dbFetchOne($db, 'SELECT id, title, content, is_published FROM announcements WHERE id=?', [$id]);
                if (!$ann) jsonOut(false, '公告不存在');
                if ($ann['is_published']) jsonOut(false, '该公告已发布');

                // 标记为已发布（公告是全局的，通过 notification_list 动态合并展示，
                // 不再给每个用户物理插入通知记录，新注册用户也能看到历史公告）
                dbQuery($db, 'UPDATE announcements SET is_published=1, published_at=CURRENT_TIMESTAMP, updated_at=CURRENT_TIMESTAMP WHERE id=?', [$id]);
                $userCount = (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM users WHERE is_active=1')['c'] ?? 0);
                log_admin_action('publish_announcement', $adminUid, ['id' => $id, 'active_users' => $userCount]);
                jsonOut(true, "公告已发布，所有用户均可在通知中心查看", ['active_users' => $userCount]);
                break;

            case 'admin_access_stats':
                requireAdmin();
                $tz = new DateTimeZone('Asia/Shanghai');
                $today = new DateTimeImmutable('now', $tz);
                $metrics = [
                    'question_count' => (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM questions')['c'] ?? 0),
                    'subject_count' => (int)(dbFetchOne($db, 'SELECT COUNT(DISTINCT subject) AS c FROM questions')['c'] ?? 0),
                    'material_count' => (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM materials')['c'] ?? 0),
                ];
                if (isRoot()) {
                    $metrics = array_merge($metrics, [
                        'user_count' => (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM users')['c'] ?? 0),
                        'active_count' => (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM users WHERE is_active=1')['c'] ?? 0),
                        'published_paper_count' => (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM papers WHERE is_published=1')['c'] ?? 0),
                        'download_count' => (int)(dbFetchOne($db, 'SELECT COALESCE(SUM(downloads),0) AS c FROM materials')['c'] ?? 0),
                    ]);
                }
                $trend = [];
                $todayUv = 0; $todayPv = 0; $uv7d = 0; $pv7d = 0; $uvPeriod = 0; $pvPeriod = 0; $monthSummary = []; $peak = ['date' => null, 'uv' => 0];
                // 题库分布（科目维度）
                $bySubjectRows = dbFetchAll($db, 'SELECT subject, COUNT(*) AS c FROM questions GROUP BY subject ORDER BY c DESC');
                $by_subject = [];
                foreach ($bySubjectRows as $r) {
                    $by_subject[] = ['subject' => $r['subject'] ?: '未分类', 'count' => (int)$r['c']];
                }
                // 题库分布（题型维度）
                $byTypeRows = dbFetchAll($db, "SELECT question_type, COUNT(*) AS c FROM questions GROUP BY question_type");
                $typeLabels = ['single' => '单选题', 'multiple' => '多选题', 'judge' => '判断题', 'fill' => '填空题'];
                $by_type = [];
                foreach ($byTypeRows as $r) {
                    $by_type[] = ['type' => $r['question_type'], 'label' => $typeLabels[$r['question_type']] ?? $r['question_type'], 'count' => (int)$r['c']];
                }
                // 资料分布（科目维度）
                $matSubjRows = dbFetchAll($db, 'SELECT subject, COUNT(*) AS c FROM materials GROUP BY subject ORDER BY c DESC');
                $material_by_subject = [];
                foreach ($matSubjRows as $r) {
                    $material_by_subject[] = ['subject' => $r['subject'] ?: '未分类', 'count' => (int)$r['c']];
                }
                $days = (int)($_POST['days'] ?? 7);
                if (!in_array($days, [7, 30, 90], true)) $days = 7;
                if (isRoot()) {
                    for ($i = $days - 1; $i >= 0; $i--) {
                        $date = $today->modify('-' . $i . ' days')->format('Y-m-d');
                        $row = dbFetchOne($db, 'SELECT uv_count, pv_count FROM site_visit_daily WHERE stat_date=?', [$date]);
                        $trend[] = ['date' => $date, 'label' => substr($date, 5), 'uv' => (int)($row['uv_count'] ?? 0), 'pv' => (int)($row['pv_count'] ?? 0)];
                    }
                    $lastPoint = $trend[$days - 1] ?? ['uv' => 0, 'pv' => 0];
                    $todayUv = (int)$lastPoint['uv'];
                    $todayPv = (int)$lastPoint['pv'];
                    $uvPeriod = array_sum(array_column($trend, 'uv'));
                    $pvPeriod = array_sum(array_column($trend, 'pv'));
                    $last7 = array_slice($trend, -7);
                    $uv7d = array_sum(array_column($last7, 'uv'));
                    $pv7d = array_sum(array_column($last7, 'pv'));
                    foreach ($trend as $point) { if ((int)$point['uv'] > (int)$peak['uv']) $peak = $point; }
                    $open = dbFetchOne($db, "SELECT COUNT(*) AS c FROM user_feedback WHERE status IN ('open','processing')");
                    $metrics['feedback_open_count'] = (int)($open['c'] ?? 0);
                    $metrics['attempt_count'] = (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM exam_attempts')['c'] ?? 0);
                    $metrics['answer_count'] = (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM exam_answers')['c'] ?? 0);
                    $metrics['online_count'] = (int)(dbFetchOne($db, "SELECT COUNT(*) AS c FROM users WHERE last_seen_at IS NOT NULL AND last_seen_at >= datetime('now','-10 minutes')")['c'] ?? 0);
                    $monthStart = $today->format('Y-m-01');
                    $monthPv = (int)(dbFetchOne($db, 'SELECT COALESCE(SUM(pv_count),0) AS c FROM site_visit_daily WHERE stat_date >= ?', [$monthStart])['c'] ?? 0);
                    $monthUv = (int)(dbFetchOne($db, 'SELECT COALESCE(SUM(uv_count),0) AS c FROM site_visit_daily WHERE stat_date >= ?', [$monthStart])['c'] ?? 0);
                    $monthNewUsers = (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM users WHERE date(created_at) >= ?', [$monthStart])['c'] ?? 0);
                    $monthAnswers = (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM exam_answers a JOIN exam_attempts t ON t.id=a.attempt_id WHERE date(t.started_at) >= ?', [$monthStart])['c'] ?? 0);
                    $monthSummary = ['month' => $today->format('Y-m'), 'pv' => $monthPv, 'uv' => $monthUv, 'new_users' => $monthNewUsers, 'answers' => $monthAnswers];
                }
                jsonOut(true, '', array_merge($metrics, ['timezone' => 'Asia/Shanghai', 'days' => $days, 'today' => ['date' => $today->format('Y-m-d'), 'uv' => $todayUv, 'pv' => $todayPv], 'summary' => ['uv_7d' => $uv7d, 'pv_7d' => $pv7d, 'uv_period' => $uvPeriod, 'pv_period' => $pvPeriod, 'average_uv' => round($uvPeriod / $days, 2), 'peak_uv' => (int)$peak['uv'], 'peak_date' => $peak['date']], 'month_summary' => $monthSummary, 'trend' => $trend, 'by_subject' => $by_subject, 'by_type' => $by_type, 'material_by_subject' => $material_by_subject]));
                break;

            // ==================== 安全监控 ====================
            case 'security_scan_status':
                requireAdmin();
                $lastScan = dbFetchOne($db, "SELECT * FROM security_scan_log WHERE scan_type='nginx_log' ORDER BY id DESC LIMIT 1");
                $ipCount = dbFetchOne($db, "SELECT COUNT(*) AS c FROM security_ips WHERE risk_level IN ('high','medium')");
                $highCount = dbFetchOne($db, "SELECT COUNT(*) AS c FROM security_ips WHERE risk_level='high'");
                $totalIpCount = dbFetchOne($db, "SELECT COUNT(*) AS c FROM security_ips");
                jsonOut(true, '', [
                    'last_scan' => $lastScan,
                    'total_abnormal' => (int)($ipCount['c'] ?? 0),
                    'high_risk' => (int)($highCount['c'] ?? 0),
                    'total_ip_count' => (int)($totalIpCount['c'] ?? 0),
                ]);
                break;

            case 'security_scan_force':
                requireAdmin();
                $result = triggerSecurityScan(true);
                $lastScan = dbFetchOne($db, "SELECT * FROM security_scan_log WHERE scan_type='nginx_log' ORDER BY id DESC LIMIT 1");

                // 额外的调试信息（帮助排查启动问题）
                $debug = [
                    'os' => PHP_OS,
                    'php_os' => PHP_OS_FAMILY ?? 'unknown',
                    'python3_path' => '',
                    'python3_version' => '',
                    'script_exists' => file_exists(dirname(dirname(dirname(__DIR__))) . '/security/log_monitor.py'),
                    'log_exists' => file_exists('/www/wwwlogs/120.79.161.207.log'),
                    'db_exists' => file_exists(dirname(dirname(dirname(__DIR__))) . '/exam.db'),
                    'functions' => [
                        'popen' => function_exists('popen'),
                        'pclose' => function_exists('pclose'),
                        'shell_exec' => function_exists('shell_exec'),
                        'exec' => function_exists('exec'),
                        'proc_open' => function_exists('proc_open'),
                    ],
                ];

                // 测试 python3 是否可用
                $pythonBin = 'python3';
                if (function_exists('shell_exec')) {
                    $pythonPath = @shell_exec('which python3 2>/dev/null || which python 2>/dev/null');
                    $debug['python3_path'] = trim($pythonPath ?? '');
                    $ver = @shell_exec('python3 --version 2>&1');
                    if (!$ver) $ver = @shell_exec('python --version 2>&1');
                    $debug['python3_version'] = trim($ver ?? '');
                }

                jsonOut($result['success'], $result['message'], [
                    'last_scan' => $lastScan,
                    'scan_id' => $result['scan_id'],
                    'skipped' => $result['skipped'],
                    'launch_info' => $result['message'],
                    'debug' => $debug,
                ]);
                break;

            // 快速扫描（纯 PHP 模式，同步执行，秒级出结果）
            case 'security_scan_quick':
                requireAdmin();
                $logPath = '/www/wwwlogs/120.79.161.207.log';
                $envFile = dirname(dirname(dirname(__DIR__))) . '/security.env';
                if (file_exists($envFile)) {
                    $envLines = file($envFile, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
                    foreach ($envLines as $line) {
                        if (str_starts_with(trim($line), '#')) continue;
                        if (str_starts_with($line, 'NGINX_LOG_PATH=')) {
                            $logPath = trim(substr($line, 15));
                        }
                    }
                }

                // 先插入一条 running 记录
                dbQuery($db, "INSERT INTO security_scan_log(scan_type, started_at, status) VALUES('nginx_log', ?, 'running')", [
                    date('Y-m-d H:i:s')
                ]);
                $scanId = $db->lastInsertRowID();

                $result = phpSecurityScan($logPath, $scanId);
                $lastScan = dbFetchOne($db, "SELECT * FROM security_scan_log WHERE id=?", [$scanId]);

                // 异步触发地理位置补全（后台 Python 脚本，不阻塞返回）
                _triggerGeoLookup();

                jsonOut($result['success'], $result['message'], [
                    'last_scan' => $lastScan,
                    'scan_id' => $scanId,
                    'mode' => 'php',
                ]);
                break;

            // 安全扫描自检：检查环境、路径是否正确
            case 'security_scan_check':
                requireAdmin();
                $logPath = '/www/wwwlogs/120.79.161.207.log';
                $envFile = dirname(dirname(dirname(__DIR__))) . '/security.env';
                if (file_exists($envFile)) {
                    $envLines = file($envFile, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
                    foreach ($envLines as $line) {
                        if (str_starts_with(trim($line), '#')) continue;
                        if (str_starts_with($line, 'NGINX_LOG_PATH=')) {
                            $logPath = trim(substr($line, 15));
                        }
                    }
                }
                $dbPath = dirname(dirname(dirname(__DIR__))) . '/exam.db';
                $scriptPath = dirname(dirname(dirname(__DIR__))) . '/security/log_monitor.py';
                $pythonBin = strtoupper(substr(PHP_OS, 0, 3)) === 'WIN' ? 'python' : 'python3';

                $checks = [
                    'log_path' => $logPath,
                    'log_exists' => file_exists($logPath),
                    'log_size' => file_exists($logPath) ? filesize($logPath) : 0,
                    'script_path' => $scriptPath,
                    'script_exists' => file_exists($scriptPath),
                    'db_path' => $dbPath,
                    'db_exists' => file_exists($dbPath),
                    'php_os' => PHP_OS,
                    'python_bin' => $pythonBin,
                    'popen_available' => function_exists('popen'),
                    'shell_exec_available' => function_exists('shell_exec'),
                    'python_version' => '',
                ];

                // 尝试检测 python 是否可用
                if (function_exists('shell_exec')) {
                    $ver = @shell_exec($pythonBin . ' --version 2>&1');
                    $checks['python_version'] = trim($ver ?: '');
                }

                jsonOut(true, '', $checks);
                break;

            case 'security_ip_list':
                requireAdmin();
                $page = max(1, (int)($_POST['page'] ?? 1));
                $pageSize = min(100, max(10, (int)($_POST['page_size'] ?? 20)));
                $offset = ($page - 1) * $pageSize;
                $risk = $_POST['risk_level'] ?? '';

                $where = "WHERE risk_level IN ('high','medium')";
                $params = [];
                if ($risk === 'high' || $risk === 'medium') {
                    $where = "WHERE risk_level=?";
                    $params[] = $risk;
                } elseif ($risk === 'all') {
                    $where = '';
                    $params = [];
                }

                $totalRow = dbFetchOne($db, "SELECT COUNT(*) AS c FROM security_ips $where", $params);
                $total = (int)($totalRow['c'] ?? 0);

                $rows = dbFetchAll($db, "SELECT * FROM security_ips $where ORDER BY api_count DESC LIMIT ? OFFSET ?", array_merge($params, [$pageSize, $offset]));

                // 关联用户（通过 last_login_ip 匹配）
                $ips = array_column($rows, 'ip');
                $userMap = [];

                // 检测哪些 IP 已在 Nginx 封禁列表中（用统一 helper 自动探测路径）
                $bannedIps = [];
                $banConf = _getBanFilePath();
                if (is_readable($banConf)) {
                    $content = @file_get_contents($banConf);
                    if ($content !== false) {
                        if (preg_match_all('/deny\s+([0-9a-fA-F.:]+)\s*;/', $content, $m)) {
                            $bannedIps = array_flip($m[1]);
                        }
                    }
                }
                if ($ips) {
                    $placeholders = implode(',', array_fill(0, count($ips), '?'));
                    $userRows = dbFetchAll($db, "SELECT id, username, nickname, email, last_login_ip FROM users WHERE last_login_ip IN ($placeholders)", $ips);
                    foreach ($userRows as $u) {
                        $ip = $u['last_login_ip'];
                        if (!isset($userMap[$ip])) $userMap[$ip] = [];
                        $userMap[$ip][] = [
                            'id' => (int)$u['id'],
                            'username' => $u['username'],
                            'nickname' => $u['nickname'] ?? '',
                            'email' => $u['email'] ?? '',
                        ];
                    }
                }

                $list = [];
                foreach ($rows as $r) {
                    $scenarios = [];
                    if (!empty($r['scenarios'])) {
                        $decoded = json_decode($r['scenarios'], true);
                        if (is_array($decoded)) $scenarios = $decoded;
                    }
                    $list[] = [
                        'id' => (int)$r['id'],
                        'ip' => $r['ip'],
                        'api_count' => (int)$r['api_count'],
                        'scan_count' => (int)$r['scan_count'],
                        'total_count' => (int)$r['total_count'],
                        'status_404' => (int)$r['status_404'],
                        'risk_level' => $r['risk_level'],
                        'location' => $r['location'] ?? '',
                        'last_seen' => $r['last_seen'] ?? '',
                        'first_detected' => $r['first_detected'] ?? '',
                        'scenarios' => $scenarios,
                        'users' => $userMap[$r['ip']] ?? [],
                        'banned' => isset($bannedIps[$r['ip']]),
                    ];
                }

                jsonOut(true, '', [
                    'list' => $list,
                    'total' => $total,
                    'page' => $page,
                    'page_size' => $pageSize,
                ]);
                break;

            // ==================== 安全: 封禁 IP ====================
            case 'security_ip_ban':
                requireAdmin();
                $ip = trim((string)($_POST['ip'] ?? ''));
                if ($ip === '') jsonOut(false, '请提供 IP');
                $result = securityBanIp($ip);
                jsonOut($result['ok'], $result['message']);
                break;

            // ==================== 安全: 解封 IP ====================
            case 'security_ip_unban':
                requireAdmin();
                $ip = trim((string)($_POST['ip'] ?? ''));
                if ($ip === '') jsonOut(false, '请提供 IP');
                $result = securityUnbanIp($ip);
                jsonOut($result['ok'], $result['message']);
                break;

            // ==================== 安全: 查看某个 IP 的请求日志 ====================
            case 'security_ip_logs':
                requireAdmin();
                $ip = trim((string)($_POST['ip'] ?? ''));
                if ($ip === '') jsonOut(false, '请提供 IP');
                $limit = min(2000, max(10, (int)($_POST['limit'] ?? 500)));
                $result = securityGetIpLogs($ip, $limit);
                jsonOut(true, '', $result);
                break;

            // ==================== 题库质量质检 ====================
            case 'quality_scan_all':
                requireAdmin();
                $stats = qualityBulkScan($db);
                jsonOut(true, '质检完成', ['stats' => $stats]);
                break;

            case 'quality_trash':
                requireAdmin();
                $qid = (int)($_POST['question_id'] ?? 0);
                $reason = trim((string)($_POST['reason'] ?? ''));
                if ($qid <= 0) jsonOut(false, '无效题目 ID');
                $ok = qualityTrashQuestion($db, $qid, (int)($_SESSION['user_id'] ?? 0), $reason);
                if ($ok) {
                    publicOverviewCacheInvalidate();
                    jsonOut(true, '已移入回收站');
                } else jsonOut(false, '移入失败');
                break;

            case 'quality_restore':
                requireAdmin();
                $tid = (int)($_POST['trash_id'] ?? 0);
                if ($tid <= 0) jsonOut(false, '无效回收站 ID');
                $ok = qualityRestoreQuestion($db, $tid, (int)($_SESSION['user_id'] ?? 0));
                if ($ok) {
                    publicOverviewCacheInvalidate();
                    jsonOut(true, '已恢复');
                } else jsonOut(false, '恢复失败');
                break;

            case 'quality_trash_list':
                requireAdmin();
                $page = max(1, (int)($_POST['page'] ?? 1));
                $pageSize = min(100, max(10, (int)($_POST['page_size'] ?? 20)));
                $offset = ($page - 1) * $pageSize;
                $rows = dbFetchAll("SELECT * FROM trash_questions ORDER BY id DESC LIMIT $pageSize OFFSET $offset");
                $total = dbFetchOne("SELECT COUNT(*) FROM trash_questions")[0];
                jsonOut(true, '', ['items' => $rows, 'total' => (int)$total, 'page' => $page, 'page_size' => $pageSize]);
                break;

            // ==================== OCR 批次审核 ====================
            case 'ocr_batch_create':
                $uid = requireContentPermission('question_import');
                if (empty($_FILES['file']) || $_FILES['file']['error'] !== UPLOAD_ERR_OK) jsonOut(false, '请选择有效文件');
                $file = $_FILES['file'];
                $ext = strtolower(pathinfo((string)$file['name'], PATHINFO_EXTENSION));
                if (!in_array($ext, ['pdf', 'jpg', 'jpeg', 'png', 'webp', 'bmp', 'tiff'], true)) jsonOut(false, '仅支持 PDF 或图片文件');
                if ((int)$file['size'] > 50 * 1024 * 1024) jsonOut(false, '文件不能超过 50MB');

                // ===== 第 1 层防线: 磁盘余量熔断（< 500MB 停止接收）=====
                $diskFree = @disk_free_space(__DIR__ . '/../../../');
                if ($diskFree !== false && $diskFree < 500 * 1024 * 1024) {
                    jsonOut(false, '服务器磁盘空间不足（剩余 ' . round($diskFree / 1024 / 1024) . ' MB），请清理后再上传');
                }

                // ===== 第 2 层防线: 排队队列熔断（> 200 条 queued 暂停接收）=====
                $queuedCount = (int)dbFetchOne($db, "SELECT COUNT(*) FROM ocr_import_batches WHERE status IN ('queued','running')")[0];
                if ($queuedCount > 200) {
                    jsonOut(false, "OCR 队列积压严重（当前排队 $queuedCount 条），请等处理完再上传");
                }

                // ===== 第 3 层防线: 同用户 + 同文件 MD5 去重 =====
                // 先存临时文件才能算 hash，所以先 move 再 hash
                $level = validateEducationLevel($_POST['education_level'] ?? 'junior');
                $subject = normalizeSubject(sanitizeInput($_POST['subject'] ?? ''));
                $dir = __DIR__ . '/../../../data/ocr_batches';
                if (!is_dir($dir)) @mkdir($dir, 0750, true);
                $stored = 'ocr_' . bin2hex(random_bytes(16)) . '.' . $ext;
                $path = $dir . DIRECTORY_SEPARATOR . $stored;
                if (!move_uploaded_file($file['tmp_name'], $path)) jsonOut(false, 'OCR 文件保存失败');

                // 算文件 hash（用 tmp_name 已经 move 了，所以算 $path）
                $fileHash = @hash_file('sha256', $path) ?: '';
                $fileSize = filesize($path) ?: (int)$file['size'];

                if ($fileHash) {
                    // 同用户 24h 内有相同 hash 且未完成 → 拒绝
                    $dup = dbFetchOne($db, "SELECT id, status, file_name FROM ocr_import_batches WHERE created_by=? AND file_hash=? AND status NOT IN ('completed','failed') AND created_at > datetime('now','-24 hours') LIMIT 1", [$uid, $fileHash]);
                    if ($dup) {
                        @unlink($path); // 删掉刚存的重复文件
                        jsonOut(false, "文件与您 ID={$dup['id']} 的「{$dup['file_name']}」重复（状态:{$dup['status']}），请等处理完或去重后再传");
                    }
                    // 同文件 24h 内其他人传过且已完成 → 直接复用那条记录的结果（不重复 OCR）
                    $doneDup = dbFetchOne($db, "SELECT id, status, file_name FROM ocr_import_batches WHERE file_hash=? AND status='completed' AND created_at > datetime('now','-24 hours') LIMIT 1", [$fileHash]);
                    if ($doneDup) {
                        @unlink($path);
                        jsonOut(false, "该文件 24 小时内已由其他用户上传并处理完成（批次 ID={$doneDup['id']}，文件名:{$doneDup['file_name']}），无需重复提交");
                    }
                }

                // ===== 第 4 层防线: 前端防连点 token（同一用户 5s 内只能提交 1 次）=====
                $recent = dbFetchOne($db, "SELECT id FROM ocr_import_batches WHERE created_by=? AND created_at > datetime('now','-5 seconds') LIMIT 1", [$uid]);
                if ($recent) {
                    @unlink($path);
                    jsonOut(false, '您的提交过于频繁，请 5 秒后再试');
                }

                $resultName = $stored . '.json';
                dbQuery($db, 'INSERT INTO ocr_import_batches(file_name, stored_name, file_hash, file_size, subject, education_level, created_by, status) VALUES(?,?,?,?,?,?,?,\'queued\')', [(string)$file['name'], $stored, $fileHash, $fileSize, $subject, $level, $uid]);
                $batchId = (int)$db->lastInsertRowID();
                $batch = dbFetchOne($db, 'SELECT * FROM ocr_import_batches WHERE id=?', [$batchId]);
                startOcrWorker($batch ?: ['id' => $batchId, 'stored_name' => $stored, 'subject' => $subject, 'education_level' => $level]);
                jsonOut(true, '文件已上传，OCR 处理中', ['batch_id' => $batchId, 'status' => 'running']);
                break;

            // ==================== 直接导入已有 JSON（跳过 OCR） ====================
            case 'ocr_batch_import_json':
                $uid = requireContentPermission('question_import');
                if (empty($_FILES['file']) || $_FILES['file']['error'] !== UPLOAD_ERR_OK) jsonOut(false, '请选择 JSON 文件');
                $file = $_FILES['file'];
                $ext = strtolower(pathinfo((string)$file['name'], PATHINFO_EXTENSION));
                if ($ext !== 'json') jsonOut(false, '仅支持 .json 文件');
                if ((int)$file['size'] > 20 * 1024 * 1024) jsonOut(false, 'JSON 不能超过 20MB');

                $raw = @file_get_contents((string)$file['tmp_name']);
                if ($raw === '' || $raw === false) jsonOut(false, 'JSON 文件读取失败');
                $data = json_decode($raw, true);
                if (!is_array($data)) jsonOut(false, 'JSON 格式无效');

                $subject = normalizeSubject(sanitizeInput($_POST['subject'] ?? ($data['subject'] ?? '')));
                $level = validateEducationLevel($_POST['education_level'] ?? ($data['education_level'] ?? 'junior'));
                $paperName = sanitizeInput($_POST['paper_name'] ?? ($data['paper_name'] ?? pathinfo((string)$file['name'], PATHINFO_FILENAME)));

                $rawQuestions = null;
                $resultRoot = $data;
                if (isset($data['questions']) && is_array($data['questions'])) {
                    $rawQuestions = $data['questions'];
                } elseif (isset($data['result_json']['questions']) && is_array($data['result_json']['questions'])) {
                    $resultRoot = $data['result_json'];
                    $rawQuestions = $data['result_json']['questions'];
                } elseif (isset($data['data']['result_json']['questions']) && is_array($data['data']['result_json']['questions'])) {
                    $resultRoot = $data['data']['result_json'];
                    $rawQuestions = $data['data']['result_json']['questions'];
                }
                if (!$rawQuestions) jsonOut(false, 'JSON 中未找到 questions 数组');

                $questions = [];
                foreach ($rawQuestions as $idx => $q) {
                    if (!is_array($q)) continue;
                    $content = trim((string)($q['question_content'] ?? $q['content'] ?? ''));
                    $options = is_array($q['question_options'] ?? null)
                        ? array_values(array_filter(array_map('strval', $q['question_options'])))
                        : (is_array($q['options'] ?? null)
                            ? array_values(array_filter(array_map('strval', $q['options'])))
                            : []);
                    $qtype = (string)($q['question_type'] ?? $q['type'] ?? '');
                    $answer = (string)($q['answer'] ?? $q['correct_answer'] ?? '');
                    $resolve = (string)($q['resolve'] ?? $q['explanation'] ?? '');
                    $qid = (string)($q['question_id'] ?? $q['source_qid'] ?? ($idx + 1));
                    $difficulty = (int)($q['difficulty'] ?? 3);
                    $points = (int)($q['points'] ?? 1);
                    $typeMap = [
                        '单选题' => 'single', '单选' => 'single',
                        '多选题' => 'multiple', '多选' => 'multiple',
                        '判断题' => 'judge', '判断' => 'judge',
                        '填空题' => 'fill', '填空' => 'fill',
                        '简答题' => 'essay', '简答' => 'essay', '解答题' => 'essay', '解答' => 'essay',
                        '选择题' => count($options) >= 4 ? 'single' : 'choice',
                    ];
                    $qtype = $typeMap[$qtype] ?? ($qtype ?: 'single');
                    if ($content === '') continue;
                    $questions[] = [
                        'source_qid' => $qid,
                        'question_type' => $qtype,
                        'content' => $content,
                        'options' => $options,
                        'correct_answer' => $answer,
                        'explanation' => $resolve,
                        'difficulty' => max(1, min(5, $difficulty)),
                        'points' => max(0, $points),
                        'included' => $q['included'] ?? true,
                        'images' => is_array($q['images'] ?? null)
                            ? $q['images']
                            : (is_array($q['question_images'] ?? null)
                                ? array_map(static function ($image) { return ['base64' => $image]; }, $q['question_images'])
                                : []),
                        'question_image_candidates' => is_array($q['question_image_candidates'] ?? null) ? $q['question_image_candidates'] : [],
                    ];
                }
                if (!$questions) jsonOut(false, 'JSON 中没有有效题目');

                $reviewData = ['questions' => $questions];
                if (isset($resultRoot['ocr_risk']) && is_array($resultRoot['ocr_risk'])) {
                    $reviewData['ocr_risk'] = $resultRoot['ocr_risk'];
                }
                $reviewJson = json_encode($reviewData, JSON_UNESCAPED_UNICODE);
                $dir = __DIR__ . '/../../../data/ocr_batches';
                if (!is_dir($dir)) @mkdir($dir, 0750, true);
                $stored = 'ocr_import_' . bin2hex(random_bytes(16)) . '.json';
                file_put_contents($dir . DIRECTORY_SEPARATOR . $stored, $reviewJson);

                dbQuery($db, 'INSERT INTO ocr_import_batches(file_name, stored_name, subject, education_level, created_by, status, result_json) VALUES(?,?,?,?,?,\'review\',?)', [$paperName, $stored, $subject, $level, $uid, $reviewJson]);
                $batchId = (int)$db->lastInsertRowID();
                jsonOut(true, "已导入 " . count($questions) . " 道题目，进入审核", ['batch_id' => $batchId, 'status' => 'review', 'question_count' => count($questions)]);
                break;

            case 'ocr_batch_list':
                requireContentPermission('question_import');
                // ★ 自动清理 committed/failed 旧记录 (10 分钟节流, 同一 worker 内)
                ocrCleanupBatches();

                $page = max(1, (int)($_POST['page'] ?? $_GET['page'] ?? 1));
                $size = max(1, min(50, (int)($_POST['page_size'] ?? $_GET['page_size'] ?? 20)));
                $total = (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM ocr_import_batches')['c'] ?? 0);
                // ★ 去掉 json_extract(result_json) — 对大 result_json (可能含 base64 图片) 很慢
                //    改用轻量的长度估算来算 question_count (list 只需个大概)
                $items = dbFetchAll($db, 'SELECT id, file_name, stored_name, status, subject, education_level, bridge_job_id, error_message, retry_count, created_at, updated_at, finished_at, result_json FROM ocr_import_batches ORDER BY id DESC LIMIT ? OFFSET ?', [$size, ($page - 1) * $size]);
                foreach ($items as &$item) {
                    $item = ocrRefreshBatch($item);
                    // 轻量算 question_count: 从 result_json 里快速 count questions 数组长度
                    $raw = (string)($item['result_json'] ?? '');
                    $item['question_count'] = 0;
                    if ($raw !== '' && $raw !== 'null') {
                        $decoded = json_decode($raw, true);
                        if (is_array($decoded)) {
                            // 兼容两种格式: {"questions":[...]} 或 直接数组
                            if (isset($decoded['questions']) && is_array($decoded['questions'])) {
                                $item['question_count'] = count($decoded['questions']);
                            } else {
                                $item['question_count'] = count($decoded);
                            }
                        }
                    }
                    unset($item['result_json'], $item['stored_name']);
                }
                unset($item);
                jsonOut(true, '', ['items' => $items, 'pagination' => ['page' => $page, 'page_size' => $size, 'total' => $total]]);
                break;

            case 'ocr_batch_get':
                requireContentPermission('question_import');
                $id = (int)($_POST['batch_id'] ?? $_GET['batch_id'] ?? 0);
                $batch = dbFetchOne($db, 'SELECT id, file_name, stored_name, status, subject, education_level, bridge_job_id, result_json, error_message, retry_count, created_at, updated_at, finished_at FROM ocr_import_batches WHERE id=?', [$id]);
                if (!$batch) jsonOut(false, 'OCR 批次不存在');
                $batch = ocrRefreshBatch($batch);
                $batch['result'] = $batch['result_json'] ? json_decode($batch['result_json'], true) : null;
                unset($batch['result_json'], $batch['stored_name']);
                jsonOut(true, '', ['batch' => $batch]);
                break;

            case 'ocr_batch_retry':
                $uid = requireContentPermission('question_import');
                $id = (int)($_POST['batch_id'] ?? 0);
                $batch = dbFetchOne($db, 'SELECT * FROM ocr_import_batches WHERE id=?', [$id]);
                if (!$batch) jsonOut(false, 'OCR 批次不存在');
                if (!in_array($batch['status'], ['failed', 'queued'], true)) jsonOut(false, '当前状态不可重试');
                dbQuery($db, 'UPDATE ocr_import_batches SET status=\'queued\', retry_count=retry_count+1, error_message=NULL, updated_at=CURRENT_TIMESTAMP WHERE id=?', [$id]);
                $retryBatch = dbFetchOne($db, 'SELECT * FROM ocr_import_batches WHERE id=?', [$id]);
                if ($retryBatch) startOcrWorker($retryBatch);
                jsonOut(true, '已重新排队', ['batch_id' => $id, 'status' => 'queued']);
                break;

            case 'ocr_batch_delete':
                requireContentPermission('question_import');
                $id = (int)($_POST['batch_id'] ?? 0);
                $batch = dbFetchOne($db, 'SELECT stored_name FROM ocr_import_batches WHERE id=?', [$id]);
                if (!$batch) jsonOut(false, 'OCR 批次不存在');
                @unlink(__DIR__ . '/../../../data/ocr_batches/' . basename((string)$batch['stored_name']));
                dbQuery($db, 'DELETE FROM ocr_import_batches WHERE id=?', [$id]);
                jsonOut(true, 'OCR 批次已删除');
                break;

            case 'ocr_batch_set_meta':
                // 审核时标记批次学科/学段 (commit 时 questions 继承批次的 subject/education_level)
                requireContentPermission('question_import');
                $id = (int)($_POST['batch_id'] ?? 0);
                $subject = normalizeSubject(sanitizeInput($_POST['subject'] ?? ''));
                $level = validateEducationLevel($_POST['education_level'] ?? '', '');
                if ($id <= 0) jsonOut(false, '批次 ID 无效');
                $batch = dbFetchOne($db, 'SELECT id FROM ocr_import_batches WHERE id=?', [$id]);
                if (!$batch) jsonOut(false, '批次不存在');
                $fields = []; $params = [];
                if ($subject !== '')   { $fields[] = 'subject=?';   $params[] = $subject; }
                if ($level !== '')     { $fields[] = 'education_level=?'; $params[] = $level; }
                if (!$fields) jsonOut(false, '至少填写学科或学段');
                $params[] = $id;
                dbQuery($db, 'UPDATE ocr_import_batches SET ' . implode(', ', $fields) . ', updated_at=CURRENT_TIMESTAMP WHERE id=?', $params);
                jsonOut(true, '批次标签已更新', ['subject' => $subject, 'education_level' => $level]);
                break;

            case 'ocr_batch_commit':
                requireContentPermission('question_import');
                // ★ 入库后顺便清理旧 committed 记录
                ocrCleanupBatches();

                $id = (int)($_POST['batch_id'] ?? 0);
                $json = (string)($_POST['result_json'] ?? '');
                $batch = dbFetchOne($db, 'SELECT * FROM ocr_import_batches WHERE id=?', [$id]);
                if (!$batch) jsonOut(false, 'OCR 批次不存在');
                if ($batch['status'] === 'committed') jsonOut(false, '该批次已入库');
                $data = json_decode($json !== '' ? $json : (string)$batch['result_json'], true);
                if (!is_array($data)) jsonOut(false, '审核数据格式无效');
                $questions = is_array($data['questions'] ?? null) ? $data['questions'] : [];
                $hasNewImageContract = array_key_exists('ocr_risk', $data);
                foreach ($questions as $q) {
                    if (!is_array($q)) continue;
                    if (array_key_exists('question_image_candidates', $q)) $hasNewImageContract = true;
                    if (($q['included'] ?? true) === false) continue;
                    if (!is_array($q['question_image_candidates'] ?? null)) continue;
                    foreach ($q['question_image_candidates'] as $candidate) {
                        if (!is_array($candidate) || !in_array((string)($candidate['decision'] ?? 'pending'), ['keep', 'remove'], true)) {
                            jsonOut(false, '存在未决定的候选图片，请逐图选择保留或移除');
                        }
                    }
                }
                if ($hasNewImageContract && !empty($data['ocr_risk']['requires_review']) && ($data['ocr_risk']['review_confirmed'] ?? false) !== true) {
                    jsonOut(false, '该批次需要人工复核，请确认已检查所有候选图片');
                }

                $validateQuestionImage = static function ($value, $questionLabel) {
                    $value = trim((string)$value);
                    $payload = $value;
                    if (str_starts_with(strtolower($value), 'data:')) {
                        if (!preg_match('#^data:image/(png|jpeg|webp|bmp);base64,([A-Za-z0-9+/]*={0,2})$#i', $value, $matches)) {
                            jsonOut(false, "{$questionLabel}包含无效图片，仅支持 png/jpeg/webp/bmp data URI");
                        }
                        $payload = $matches[2];
                    }
                    if ($payload === '' || strlen($payload) % 4 !== 0 || !preg_match('#^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$#', $payload)) {
                        jsonOut(false, "{$questionLabel}包含无效的 base64 图片");
                    }
                    $decoded = base64_decode($payload, true);
                    if ($decoded === false) jsonOut(false, "{$questionLabel}包含无效的 base64 图片");
                    if (strlen($decoded) > 8 * 1024 * 1024) jsonOut(false, "{$questionLabel}单张图片不能超过 8MB");
                    return [$value, hash('sha256', $decoded)];
                };

                $kept = [];
                foreach ($questions as $questionIndex => $q) {
                    if (!is_array($q) || ($q['included'] ?? true) === false) continue;
                    $content = trim((string)($q['content'] ?? $q['text'] ?? ''));
                    if ($content === '' || mb_strlen($content) > 100000) continue;
                    $options = is_array($q['options'] ?? null) ? array_values(array_filter(array_map('strval', $q['options']))) : [];
                    $questionImages = [];
                    $imageHashes = [];
                    $questionLabel = '第 ' . ($questionIndex + 1) . ' 题';
                    if (is_array($q['images'] ?? null)) {
                        foreach ($q['images'] as $img) {
                            $decision = is_array($img) ? (string)($img['decision'] ?? 'accepted') : 'accepted';
                            if ($decision !== 'accepted') continue;
                            $imageValue = is_array($img) ? ($img['base64'] ?? '') : $img;
                            [$validatedImage, $imageHash] = $validateQuestionImage($imageValue, $questionLabel);
                            if (isset($imageHashes[$imageHash])) continue;
                            $imageHashes[$imageHash] = true;
                            $questionImages[] = $validatedImage;
                        }
                    }
                    if (is_array($q['question_image_candidates'] ?? null)) {
                        foreach ($q['question_image_candidates'] as $candidate) {
                            if (!is_array($candidate) || ($candidate['decision'] ?? '') !== 'keep') continue;
                            [$validatedImage, $imageHash] = $validateQuestionImage($candidate['base64'] ?? '', $questionLabel);
                            if (isset($imageHashes[$imageHash])) continue;
                            $imageHashes[$imageHash] = true;
                            $questionImages[] = $validatedImage;
                        }
                    }
                    if (count($questionImages) > 12) jsonOut(false, "{$questionLabel}图片不能超过 12 张");
                    $kept[] = ['question_id' => (string)($q['source_qid'] ?? count($kept) + 1), 'question_type' => (string)($q['question_type'] ?? 'single'), 'question_content' => $content, 'question_options' => $options, 'question_images' => $questionImages, 'answer' => (string)($q['correct_answer'] ?? ''), 'resolve' => (string)($q['explanation'] ?? ''), 'difficulty' => max(1, min(5, (int)($q['difficulty'] ?? 3))), 'points' => max(0, (float)($q['points'] ?? 1)), 'is_html' => !empty($q['is_html']) ? 1 : 0, 'subject' => $batch['subject'], 'education_level' => $batch['education_level']];
                }
                if (!$kept) jsonOut(false, '没有可入库的题目');
                $importData = ['paper_name' => $batch['file_name'], 'subject' => $batch['subject'], 'education_level' => $batch['education_level'], 'questions' => $kept];
                $normalized = [];
                importExtractQuestions($importData, $batch['subject'] ?: '综合', $normalized, $batch['education_level'] ?: '');
                $inserted = 0; $skipped = 0;
                foreach ($normalized as &$q) {
                    // 从源头清洗 OCR 题号前缀
                    $q['content'] = normalizeQuestionContent($q['content'] ?? '');
                    $exists = dbFetchOne($db, 'SELECT id FROM questions WHERE content=? AND subject=? AND education_level=? AND length(content)=length(?) LIMIT 1', [$q['content'], $q['subject'], $q['education_level'], $q['content']]);
                    if ($exists) { $skipped++; continue; }
                    $opts = !empty($q['options']) ? json_encode($q['options'], JSON_UNESCAPED_UNICODE) : null;
                    dbQuery($db, 'INSERT INTO questions(subject, question_type, category, education_level, content, options, correct_answer, explanation, difficulty, points, is_html, match_key, source_qid) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)', [$q['subject'], $q['question_type'], $q['category'] ?? $q['question_type'], $q['education_level'], $q['content'], $opts, $q['correct_answer'] ?? '', $q['explanation'] ?? '', $q['difficulty'] ?? 3, $q['points'] ?? 1, !empty($q['is_html']) ? 1 : 0, '', $q['_pcvl_qid'] ?? '']);
                    $inserted++;
                }
                unset($q);
                dbQuery($db, 'UPDATE ocr_import_batches SET status=\'committed\', result_json=?, updated_at=CURRENT_TIMESTAMP, finished_at=CURRENT_TIMESTAMP WHERE id=?', [json_encode($data, JSON_UNESCAPED_UNICODE), $id]);
                if ($inserted > 0) {
                    publicOverviewCacheInvalidate();
                    notifyRootsOnContentUpload('内容管理员完成 OCR 入库', "OCR 批次 #{$id} 本次入库 {$inserted} 道题目，请抽空确认。", $id);
                }
                jsonOut(true, '审核题目已入库', ['inserted' => $inserted, 'skipped' => $skipped, 'total' => count($kept)]);
                break;

            // ==================== OCR 导出: AI 提示词纯文本 ====================
            case 'ocr_batch_export':
                requireContentPermission('question_import');
                $id = (int)($_POST['batch_id'] ?? $_GET['batch_id'] ?? 0);
                $batch = dbFetchOne($db, 'SELECT id, file_name, result_json, status FROM ocr_import_batches WHERE id=?', [$id]);
                if (!$batch) jsonOut(false, 'OCR 批次不存在');
                $data = json_decode($batch['result_json'] ?? '', true);
                $questions = $data['questions'] ?? [];
                if (!$questions) jsonOut(false, '该批次还没有识别结果');

                $paperName = pathinfo((string)$batch['file_name'], PATHINFO_FILENAME);

                // 组装 export_input (bridge_server 传给家里云 PDF 生成脚本)
                $exportInput = [
                    'paper_name' => $paperName,
                    'subject' => $data['subject'] ?? '',
                    'questions' => $questions,
                ];

                // ① 提交给 bridge_server (公网机本机)
                $bridgePort = 1201;
                $ch = curl_init("http://127.0.0.1:{$bridgePort}/export_pdf");
                curl_setopt_array($ch, [
                    CURLOPT_POST => true,
                    CURLOPT_POSTFIELDS => json_encode(['export_input' => $exportInput], JSON_UNESCAPED_UNICODE),
                    CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
                    CURLOPT_RETURNTRANSFER => true,
                    CURLOPT_TIMEOUT => 10,
                ]);
                $resp = curl_exec($ch);
                $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
                curl_close($ch);

                if ($httpCode !== 202) jsonOut(false, 'Bridge 提交失败: ' . $resp);
                $submit = json_decode($resp, true);
                $jobId = $submit['job_id'] ?? '';
                if (!$jobId) jsonOut(false, 'Bridge 返回异常');

                // ② 轮询状态 (最多 60s)
                $pdfCacheDir = __DIR__ . '/../../../ocr_bridge/_pdf_cache';
                $pdfPath = $pdfCacheDir . "/{$jobId}.pdf";

                for ($i = 0; $i < 30; $i++) {
                    // 文件存在 = 家里云已经生成好 + bridge_server 落盘了
                    if (file_exists($pdfPath) && filesize($pdfPath) > 100) {
                        break;
                    }

                    $ch2 = curl_init("http://127.0.0.1:{$bridgePort}/status/{$jobId}");
                    curl_setopt_array($ch2, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 5]);
                    $sresp = curl_exec($ch2);
                    $scode = curl_getinfo($ch2, CURLINFO_HTTP_CODE);
                    curl_close($ch2);

                    if ($scode === 200) {
                        $s = json_decode($sresp, true);
                        $sstatus = $s['status'] ?? '';
                        if ($sstatus === 'failed') jsonOut(false, 'PDF 生成失败: ' . ($s['error'] ?? 'unknown'));
                    }

                    usleep(2000000); // 2s
                }

                // ③ 读 PDF 输出给浏览器
                if (!file_exists($pdfPath)) {
                    jsonOut(false, 'PDF 生成超时, 请稍后重试');
                }

                $pdfRaw = file_get_contents($pdfPath);
                $filename = "{$paperName}_AI提示词_" . date('Ymd_His') . ".pdf";

                header('Content-Type: application/pdf');
                header('Content-Disposition: attachment; filename="' . rawurlencode($filename) . '"');
                header('Content-Length: ' . strlen($pdfRaw));
                header('Cache-Control: no-cache, must-revalidate');
                echo $pdfRaw;
                exit;

            // ==================== 危险操作已移除 ====================
            case 'admin_danger_challenge':
            case 'clear_users':
            case 'reset_db':
                jsonOut(false, '功能已移除');
                break;

            // ==================== 管理员面板（不返回密码） ====================
            case 'get_admin_panel':
                requireRoot();
                $users = dbFetchAll($db, "SELECT id, username, email, role, is_initial_root, is_admin, is_approved, is_active, created_at, last_login FROM users ORDER BY id DESC");
                $users = array_map('formatUserTimestamps', $users);
                $userTotal = dbFetchOne($db, "SELECT count(*) as c FROM users")['c'];
                $activeTotal = dbFetchOne($db, "SELECT count(*) as c FROM users WHERE is_active=1")['c'];
                jsonOut(true, "", [
                    'users' => $users,
                    'stats' => ['user_count' => $userTotal, 'active_count' => $activeTotal, 'pending_count' => 0]
                ]);
                break;

            // ==================== 兼容旧客户端：注册审批已取消 ====================
            case 'approve_user':
                if (!isLoggedIn()) jsonOut(false, "请先登录");
                requireRoot();
                $uid = (int)$_POST['user_id'];
                dbQuery($db, "UPDATE users SET is_approved=1 WHERE id=?", [$uid]);
                jsonOut(true, "注册后无需审批，账号已保持可用");
                break;

            case 'reject_user':
                if (!isLoggedIn()) jsonOut(false, "请先登录");
                requireRoot();
                jsonOut(false, "注册审批已取消，请使用启用/禁用管理账号");
                break;

            // ==================== 启用/禁用用户 ====================
            case 'toggle_user':
                $operator = requireRoot();
                $uid = (int)($_POST['user_id'] ?? 0);
                $target = dbFetchOne($db, "SELECT id, username, role, is_initial_root, is_active FROM users WHERE id=?", [$uid]);
                if (!$target) jsonOut(false, '用户不存在');
                if ((int)$target['is_initial_root'] === 1 || $target['username'] === 'lian') jsonOut(false, '初始 root 不可禁用');
                if ($target['role'] === 'root' && !isInitialRoot()) jsonOut(false, '只有初始 lian 可以禁用其他 root');
                dbQuery($db, "UPDATE users SET is_active = CASE WHEN is_active=1 THEN 0 ELSE 1 END WHERE id=?", [$uid]);
                log_admin_action('toggle_user', $uid);
                jsonOut(true, "状态已更新");
                break;

            // ==================== 创建 root（仅初始 lian） ====================
            case 'create_admin':
            case 'create_root':
                requireRoot();
                if (!isInitialRoot()) jsonOut(false, '仅初始 lian 可以创建 root');
                $username = sanitizeInput($_POST['username'] ?? '');
                $email = sanitizeInput($_POST['email'] ?? '');
                $password = (string)($_POST['password'] ?? '');
                if ($username === '' || $email === '' || $password === '' || !validateEmail($email) || strlen($password) < 4) jsonOut(false, '创建信息无效');
                if (dbFetchOne($db, "SELECT id FROM users WHERE username=? OR email=?", [$username, $email])) jsonOut(false, '用户名或邮箱已存在');
                dbQuery($db, "INSERT INTO users(username,email,password,role,is_initial_root,is_admin,is_approved,is_active) VALUES(?,?,?,'root',0,1,1,1)", [$username, $email, encryptPassword($password)]);
                $newRootId = (int)$db->lastInsertRowID();
                createAuthorizationNotification($newRootId, 'root', '已创建为 root');
                log_admin_action('create_root', $newRootId);
                jsonOut(true, 'root 创建成功');
                break;

            // ==================== root 后台直接创建账号（普通用户/内容管理员/root） ====================
            case 'admin_create_user':
                $operator = requireRoot();
                $username = validateUsername((string)($_POST['username'] ?? ''));
                $email = sanitizeInput($_POST['email'] ?? '');
                $password = (string)($_POST['password'] ?? '');
                $role = (string)($_POST['role'] ?? 'user');
                if ($username === '' || $email === '' || $password === '') jsonOut(false, '请完整填写用户名、邮箱和初始密码');
                if (!validateEmail($email)) jsonOut(false, '邮箱格式不正确');
                if (strlen($password) < 6) jsonOut(false, '初始密码至少 6 位');
                if (!in_array($role, ['user', 'content_admin', 'root'], true)) jsonOut(false, '角色无效');
                if ($role === 'root' && !isInitialRoot()) jsonOut(false, '仅初始 lian 可以创建 root 账号');
                if (dbFetchOne($db, "SELECT id FROM users WHERE username=? OR email=?", [$username, $email])) jsonOut(false, '用户名或邮箱已存在');
                $isAdmin = $role === 'user' ? 0 : 1;
                dbQuery($db, "INSERT INTO users(username,email,password,role,is_initial_root,is_admin,is_approved,is_active) VALUES(?,?,?,?,0,?,1,1)",
                    [$username, $email, encryptPassword($password), $role, $isAdmin]);
                $newId = (int)$db->lastInsertRowID();
                notifyUser($newId, 'account_created', '账号已创建', '管理员为你创建了学境账号，用户名为 ' . $username . '，请使用初始密码登录后及时修改。', $newId);
                log_admin_action('admin_create_user_' . $role, $newId);
                jsonOut(true, '账号创建成功', ['user_id' => $newId, 'username' => $username, 'role' => $role]);
                break;

            // ==================== 授权/撤销角色 ====================
            case 'grant_root':
                requireRoot();
                if (!isInitialRoot()) jsonOut(false, '仅初始 lian 可以授权 root');
                $uid = (int)($_POST['user_id'] ?? 0);
                $target = dbFetchOne($db, "SELECT id, username, role FROM users WHERE id=?", [$uid]);
                if (!$target) jsonOut(false, '用户不存在');
                dbQuery($db, "UPDATE users SET role='root', is_admin=1 WHERE id=? AND username<>'lian'", [$uid]);
                createAuthorizationNotification($uid, 'root', '已授予 root 权限');
                jsonOut(true, '已授予 root 权限');
                break;
            case 'revoke_root':
                requireRoot();
                if (!isInitialRoot()) jsonOut(false, '仅初始 lian 可以撤销 root');
                $uid = (int)($_POST['user_id'] ?? 0);
                $target = dbFetchOne($db, "SELECT id, username, role, is_initial_root FROM users WHERE id=?", [$uid]);
                if (!$target) jsonOut(false, '用户不存在');
                if ((int)$target['is_initial_root'] === 1 || $target['username'] === 'lian') jsonOut(false, '初始 root 不可撤销');
                dbQuery($db, "UPDATE users SET role='user', is_admin=0 WHERE id=?", [$uid]);
                createAuthorizationNotification($uid, 'root_revoked', 'root 权限已撤销');
                jsonOut(true, '已撤销 root 权限');
                break;
            case 'grant_content_admin':
                requireRoot();
                $uid = (int)($_POST['user_id'] ?? 0);
                $target = dbFetchOne($db, "SELECT id, username, role FROM users WHERE id=?", [$uid]);
                if (!$target) jsonOut(false, '用户不存在');
                if ($target['role'] === 'root') jsonOut(false, 'root 无需授予内容管理员权限');
                dbQuery($db, "UPDATE users SET role='content_admin', is_admin=0 WHERE id=?", [$uid]);
                createAuthorizationNotification($uid, 'content_admin', '已授予内容管理员权限');
                jsonOut(true, '已授予内容管理员权限');
                break;
            case 'revoke_content_admin':
                requireRoot();
                $uid = (int)($_POST['user_id'] ?? 0);
                $target = dbFetchOne($db, "SELECT id, username, role FROM users WHERE id=?", [$uid]);
                if (!$target) jsonOut(false, '用户不存在');
                dbQuery($db, "UPDATE users SET role='user', is_admin=0 WHERE id=? AND role='content_admin'", [$uid]);
                createAuthorizationNotification($uid, 'content_admin_revoked', '内容管理员权限已撤销');
                jsonOut(true, '已撤销内容管理员权限');
                break;

            // 兼容旧客户端：旧“设为管理员”不再允许绕过 root 授权规则。
            case 'make_admin':
                jsonOut(false, '请使用 root 授权功能');
                break;

            // ==================== 删除用户 ====================
            case 'delete_user':
                requireRoot();
                $uid = (int)($_POST['user_id'] ?? 0);
                $target = dbFetchOne($db, "SELECT id, username, role, is_initial_root FROM users WHERE id=?", [$uid]);
                if (!$target) jsonOut(false, '用户不存在');
                if ((int)$target['is_initial_root'] === 1 || $target['username'] === 'lian') jsonOut(false, '初始 root 不可删除');
                if ($target['role'] === 'root' && !isInitialRoot()) jsonOut(false, '只有初始 lian 可以删除其他 root');
                dbQuery($db, "DELETE FROM users WHERE id=?", [$uid]);
                log_admin_action('delete_user', $uid);
                jsonOut(true, "用户已删除");
                break;

            // =====================================================
            // ============== 题目管理模块 =========================
            // =====================================================

            // ---------- 题库统计 ----------
            case 'question_stats':
                if (!isLoggedIn()) jsonOut(false, "请先登录");
                $total = (int)dbFetchOne($db, "SELECT COUNT(*) AS c FROM questions")['c'];
                $bySubject = dbFetchAll($db, "SELECT subject, COUNT(*) AS c FROM questions GROUP BY subject ORDER BY c DESC");
                $byType = dbFetchAll($db, "SELECT question_type, COUNT(*) AS c FROM questions GROUP BY question_type");
                $typeLabels = [
                    'single' => '单选题', 'multiple' => '多选题',
                    'judge' => '判断题', 'fill' => '填空题'
                ];
                $typeData = [];
                foreach ($byType as $r) {
                    $typeData[] = [
                        'type' => $r['question_type'],
                        'label' => $typeLabels[$r['question_type']] ?? $r['question_type'],
                        'count' => (int)$r['c']
                    ];
                }
                $subjData = [];
                foreach ($bySubject as $r) {
                    $subjData[] = ['subject' => $r['subject'], 'count' => (int)$r['c']];
                }
                jsonOut(true, "", [
                    'total' => $total,
                    'by_subject' => $subjData,
                    'by_type' => $typeData
                ]);
                break;

            // ---------- 科目列表 ----------
            case 'get_subjects':
                if (!isLoggedIn()) jsonOut(false, "请先登录");
                $level = validateEducationLevel($_POST['education_level'] ?? $_GET['education_level'] ?? '', '');
                $sql = $level !== '' ? "SELECT DISTINCT subject FROM questions WHERE education_level=? ORDER BY subject ASC" : "SELECT DISTINCT subject FROM questions ORDER BY subject ASC";
                $rows = dbFetchAll($db, $sql, $level !== '' ? [$level] : []);
                $subjects = array_map(function($r){ return $r['subject']; }, $rows);
                jsonOut(true, "", ['subjects' => $subjects]);
                break;

            // ---------- 题目列表（分页+筛选） ----------
            case 'list_questions':
                if (!isLoggedIn()) jsonOut(false, "请先登录");

                $subject   = isset($_GET['subject'])   ? sanitizeInput($_GET['subject'])   : (isset($_POST['subject'])   ? sanitizeInput($_POST['subject'])   : '');
                $qtype     = isset($_GET['qtype'])     ? sanitizeInput($_GET['qtype'])     : (isset($_POST['qtype'])     ? sanitizeInput($_POST['qtype'])     : '');
                $keyword   = isset($_GET['keyword'])   ? sanitizeInput($_GET['keyword'])   : (isset($_POST['keyword'])   ? sanitizeInput($_POST['keyword'])   : '');
                $educationLevel = validateEducationLevel($_GET['education_level'] ?? $_POST['education_level'] ?? '', '');
                // 仅在“题目管理”范围（scope=manage_all）要求内容管理员权限；
                // 普通用户只能浏览题目，不能通过伪造 scope 进入管理数据范围。
                $scope = isset($_GET['scope']) ? (string)$_GET['scope'] : (isset($_POST['scope']) ? (string)$_POST['scope'] : '');
                if ($scope === 'manage_all') requireContentPermission('question_view');

                $category  = validateQuestionCategory($_GET['category'] ?? $_POST['category'] ?? '', '');
                $quality   = trim((string)($_GET['quality'] ?? $_POST['quality'] ?? ''));
                if (!in_array($quality, ['', 'good', 'poor', 'trash', 'problem'], true)) $quality = '';
                // 需求 #19/#18：难度、标签、考频、教材单元筛选
                $difficulty = (int)($_GET['difficulty'] ?? $_POST['difficulty'] ?? 0);
                if ($difficulty < 1 || $difficulty > 3) $difficulty = 0;
                $frequencyMin = max(0, (int)($_GET['frequency_min'] ?? $_POST['frequency_min'] ?? 0));
                $tagName = sanitizeInput($_GET['tag'] ?? $_POST['tag'] ?? '');
                $textbookUnit = sanitizeInput($_GET['textbook_unit'] ?? $_POST['textbook_unit'] ?? '');
                $page      = max(1, (int)($_GET['page']   ?? $_POST['page']   ?? 1));
                $page_size = max(1, min(100, (int)($_GET['page_size'] ?? $_POST['page_size'] ?? 10)));

                $where = [];
                $params = [];
                if ($subject !== '') { $where[] = 'subject = ?'; $params[] = $subject; }
                if ($qtype !== '')   { $where[] = 'question_type = ?'; $params[] = $qtype; }
                if ($educationLevel !== '') { $where[] = 'education_level = ?'; $params[] = $educationLevel; }
                if ($category !== '') { $where[] = 'category = ?'; $params[] = $category; }
                if ($quality === 'problem') { $where[] = "quality IN ('poor', 'trash')"; }
                elseif ($quality !== '') { $where[] = 'quality = ?'; $params[] = $quality; }
                if ($difficulty > 0) { $where[] = 'difficulty = ?'; $params[] = $difficulty; }
                if ($frequencyMin > 0) { $where[] = 'COALESCE(frequency,0) >= ?'; $params[] = $frequencyMin; }
                if ($tagName !== '') { $where[] = 'id IN (SELECT qt.question_id FROM question_tags qt JOIN tags t ON t.id=qt.tag_id WHERE t.name=?)'; $params[] = $tagName; }
                if ($textbookUnit !== '') { $where[] = 'textbook_unit = ?'; $params[] = $textbookUnit; }
                if ($keyword !== '')  { $where[] = '(content LIKE ? OR explanation LIKE ?)'; $params[] = "%$keyword%"; $params[] = "%$keyword%"; }
                $whereSql = $where ? ('WHERE ' . implode(' AND ', $where)) : '';

                $total = (int)dbFetchOne($db, "SELECT COUNT(*) AS c FROM questions $whereSql", $params)['c'];
                $offset = ($page - 1) * $page_size;
                $rows = dbFetchAll($db, "SELECT id, subject, question_type, category, education_level, content, options, correct_answer, explanation, difficulty, points, created_at, is_html, quality, quality_flags, quality_scanned_at, remark, frequency, textbook_version, textbook_unit, textbook_chapter FROM questions $whereSql ORDER BY id DESC LIMIT ? OFFSET ?", array_merge($params, [$page_size, $offset]));

                // 反序列化 options
                $items = array_map(function($r){
                    $r['options']     = $r['options'] ? json_decode($r['options'], true) : null;
                    $r['quality_flags'] = $r['quality_flags'] ? json_decode($r['quality_flags'], true) : [];
                    $r['difficulty']  = (int)$r['difficulty'];
                    $r['points']      = (float)$r['points'];
                    $r['is_html']     = !empty($r['is_html']) ? 1 : 0;
                    if (!isAdmin()) {
                        unset($r['correct_answer'], $r['explanation']);
                    }
                    $r = decorateQuestion($r);
                    return $r;
                }, $rows);

                jsonOut(true, "", [
                    'items' => $items,
                    'total' => $total,
                    'page' => $page,
                    'page_size' => $page_size,
                    'total_pages' => (int)ceil($total / $page_size)
                ]);
                break;

            // ---------- 题目搜索（快捷搜索） ----------
            case 'question_search':
                if (!isLoggedIn()) jsonOut(false, "请先登录");
                $keyword = trim($_POST['keyword'] ?? $_GET['keyword'] ?? '');
                $subject = trim($_POST['subject'] ?? $_GET['subject'] ?? '');
                $limit   = max(1, min(100, (int)($_POST['limit'] ?? $_GET['limit'] ?? 50)));
                $educationLevel = validateEducationLevel($_POST['education_level'] ?? $_GET['education_level'] ?? '', '');

                $where = [];
                $params = [];
                if ($keyword !== '') {
                    $where[] = '(content LIKE ? OR explanation LIKE ?)';
                    $params[] = "%{$keyword}%";
                    $params[] = "%{$keyword}%";
                }
                if ($subject !== '') {
                    $where[] = 'subject = ?';
                    $params[] = $subject;
                }
                if ($educationLevel !== '') {
                    $where[] = 'education_level = ?';
                    $params[] = $educationLevel;
                }
                $whereSql = $where ? ('WHERE ' . implode(' AND ', $where)) : '';

                $rows = dbFetchAll($db, "SELECT id, subject, question_type, content, difficulty, points, created_at
                    FROM questions {$whereSql} ORDER BY id DESC LIMIT ?", array_merge($params, [$limit]));

                $items = array_map(function($r){
                    $r['difficulty'] = (int)$r['difficulty'];
                    $r['points']     = (float)$r['points'];
                    // 普通用户不返回答案/解析相关
                    if (!isAdmin()) {
                        // content 里可能含答案，这里至少确保不泄露 explanation
                    }
                    return $r;
                }, $rows);

                jsonOut(true, "", ['items' => $items]);
                break;

            // ---------- 题目详情 ----------
            case 'get_question':
                if (!isLoggedIn()) jsonOut(false, "请先登录");
                $qid = (int)($_GET['id'] ?? $_POST['id'] ?? 0);
                if ($qid <= 0) jsonOut(false, "题目ID无效");
                $row = dbFetchOne($db, "SELECT * FROM questions WHERE id=?", [$qid]);
                if (!$row) jsonOut(false, "题目不存在");
                $row['options']    = $row['options'] ? json_decode($row['options'], true) : null;
                $row['difficulty'] = (int)$row['difficulty'];
                $row['points']     = (float)$row['points'];
                $row['is_html']    = !empty($row['is_html']) ? 1 : 0;
                $row = decorateQuestion($row);
                if (!isAdmin()) {
                    unset($row['correct_answer'], $row['explanation']);
                }
                jsonOut(true, "", ['question' => $row]);
                break;

            // ---------- 新增题目 ----------
            case 'add_question':
                if (!isLoggedIn()) jsonOut(false, "请先登录");
                requireContentPermission('question_edit');

                $subject     = normalizeSubject(sanitizeInput($_POST['subject'] ?? ''));
                $qtype       = sanitizeInput($_POST['question_type'] ?? '');
                $content     = sanitizeHtmlContent($_POST['content'] ?? '');
                $optionsRaw  = $_POST['options'] ?? '[]';
                $answer      = sanitizeInput($_POST['correct_answer'] ?? '');
                $explanation = sanitizeHtmlContent($_POST['explanation'] ?? '');
                $difficulty  = (int)($_POST['difficulty'] ?? 1);
                $points      = (float)($_POST['points'] ?? 1.0);
                $rawEducationLevel = trim((string)($_POST['education_level'] ?? ''));
                if ($rawEducationLevel === '') jsonOut(false, '请选择所属学段');
                $educationLevel = validateEducationLevel($rawEducationLevel);
                $category = validateQuestionCategory($_POST['category'] ?? $qtype, $qtype);

                // 校验
                $validTypes = ['single', 'multiple', 'judge', 'fill', 'multi_fill', 'short'];
                if ($subject === '' || $qtype === '' || $content === '' || $answer === '') {
                    jsonOut(false, "科目、题型、题干、答案均不能为空");
                }
                if (!in_array($qtype, $validTypes, true)) {
                    jsonOut(false, "题型不合法，仅支持: " . implode('/', $validTypes));
                }
                if ($difficulty < 1 || $difficulty > 5) $difficulty = 1;
                if ($points < 0) $points = 0;

                // 选项校验：非填空题必须至少2个选项
                $options = json_decode($optionsRaw, true);
                if (!is_array($options)) {
                    jsonOut(false, "选项数据格式错误，需为JSON数组");
                }
                if ($qtype !== 'fill') {
                    $optFiltered = array_values(array_filter($options, function($o){
                        return is_string($o) && trim($o) !== '';
                    }));
                    if (count($optFiltered) < 2) {
                        jsonOut(false, "选择题/判断题至少需要2个非空选项");
                    }
                    $options = $optFiltered;
                } else {
                    // 填空题无选项
                    $options = null;
                }

                $content = normalizeQuestionContent($content);
                $optionsJson = $options ? json_encode($options, JSON_UNESCAPED_UNICODE) : null;
                $isHtml = preg_match('/<[a-z][\s\S]*>/i', $content) ? 1 : 0;
                dbQuery($db, "INSERT INTO questions (subject, question_type, category, education_level, content, options, correct_answer, explanation, difficulty, points, is_html) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                    [$subject, $qtype, $category, $educationLevel, $content, $optionsJson, $answer, $explanation, $difficulty, $points, $isHtml]);
                $newId = (int)$db->lastInsertRowID();
                publicOverviewCacheInvalidate();
                jsonOut(true, "题目已保存", ['id' => $newId]);
                break;

            // ---------- 修改题目 ----------
            case 'update_question':
                if (!isLoggedIn()) jsonOut(false, "请先登录");
                requireContentPermission('question_edit');

                $qid = (int)($_POST['id'] ?? 0);
                if ($qid <= 0) jsonOut(false, "题目ID无效");
                $existing = dbFetchOne($db, "SELECT id FROM questions WHERE id=?", [$qid]);
                if (!$existing) jsonOut(false, "题目不存在");
                $usedInAttempts = (int)(dbFetchOne($db, "SELECT COUNT(*) AS c FROM exam_answers WHERE question_id=?", [$qid])['c'] ?? 0);
                if ($usedInAttempts > 0) jsonOut(false, '题目已有作答记录，不能修改');

                $subject     = normalizeSubject(sanitizeInput($_POST['subject'] ?? ''));
                $qtype       = sanitizeInput($_POST['question_type'] ?? '');
                $content     = sanitizeHtmlContent($_POST['content'] ?? '');
                $optionsRaw  = $_POST['options'] ?? '[]';
                $answer      = sanitizeInput($_POST['correct_answer'] ?? '');
                $explanation = sanitizeHtmlContent($_POST['explanation'] ?? '');
                $difficulty  = (int)($_POST['difficulty'] ?? 1);
                $points      = (float)($_POST['points'] ?? 1.0);
                $rawEducationLevel = trim((string)($_POST['education_level'] ?? ''));
                if ($rawEducationLevel === '') jsonOut(false, '请选择所属学段');
                $educationLevel = validateEducationLevel($rawEducationLevel);
                $category = validateQuestionCategory($_POST['category'] ?? $qtype, $qtype);

                $validTypes = ['single', 'multiple', 'judge', 'fill', 'multi_fill', 'short'];
                if ($subject === '' || $qtype === '' || $content === '' || $answer === '') {
                    jsonOut(false, "科目、题型、题干、答案均不能为空");
                }
                if (!in_array($qtype, $validTypes, true)) {
                    jsonOut(false, "题型不合法");
                }
                if ($difficulty < 1 || $difficulty > 5) $difficulty = 1;
                if ($points < 0) $points = 0;

                $options = json_decode($optionsRaw, true);
                if (!is_array($options)) {
                    jsonOut(false, "选项数据格式错误，需为JSON数组");
                }
                if ($qtype !== 'fill') {
                    $optFiltered = array_values(array_filter($options, function($o){
                        return is_string($o) && trim($o) !== '';
                    }));
                    if (count($optFiltered) < 2) {
                        jsonOut(false, "选择题/判断题至少需要2个非空选项");
                    }
                    $options = $optFiltered;
                } else {
                    $options = null;
                }

                $optionsJson = $options ? json_encode($options, JSON_UNESCAPED_UNICODE) : null;
                $isHtml = preg_match('/<[a-z][\s\S]*>/i', $content) ? 1 : 0;
                dbQuery($db, "UPDATE questions SET subject=?, question_type=?, category=?, education_level=?, content=?, options=?, correct_answer=?, explanation=?, difficulty=?, points=?, is_html=?, updated_at=CURRENT_TIMESTAMP WHERE id=?",
                    [$subject, $qtype, $category, $educationLevel, $content, $optionsJson, $answer, $explanation, $difficulty, $points, $isHtml, $qid]);
                publicOverviewCacheInvalidate();
                jsonOut(true, "题目已更新");
                break;

            // ---------- 删除题目 ----------
            case 'delete_question':
                if (!isLoggedIn()) jsonOut(false, "请先登录");
                requireContentPermission('question_edit');
                $qid = (int)($_POST['id'] ?? 0);
                if ($qid <= 0) jsonOut(false, "题目ID无效");
                if (!dbFetchOne($db, "SELECT id FROM questions WHERE id=?", [$qid])) jsonOut(false, "题目不存在");
                try {
                    $db->exec('BEGIN IMMEDIATE');
                    dbQuery($db, "DELETE FROM paper_questions WHERE question_id=?", [$qid]);
                    dbQuery($db, "DELETE FROM exam_answers WHERE question_id=?", [$qid]);
                    dbQuery($db, "DELETE FROM exam_attempts WHERE id NOT IN (SELECT DISTINCT attempt_id FROM exam_answers)", []);
                    dbQuery($db, "DELETE FROM questions WHERE id=?", [$qid]);
                    $db->exec('COMMIT');
                } catch (Exception $e) {
                    @$db->exec('ROLLBACK');
                    jsonOut(false, "删除失败：" . $e->getMessage());
                }
                publicOverviewCacheInvalidate();
                jsonOut(true, "题目及关联记录已删除");
                break;

            // ---------- 批量移动学段 ----------
            case 'bulk_move_questions':
                requireContentPermission('question_edit');
                $ids = json_decode($_POST['ids'] ?? '[]', true);
                if (!is_array($ids) || count($ids) < 1 || count($ids) > 500) jsonOut(false, '请选择1-500道题目');
                $ids = array_values(array_unique(array_filter(array_map('intval', $ids), fn($id) => $id > 0)));
                if (!$ids) jsonOut(false, '题目ID无效');
                $level = validateEducationLevel($_POST['education_level'] ?? '', '');
                $in = implode(',', array_fill(0, count($ids), '?'));
                $params = array_merge([$level], $ids);
                dbQuery($db, "UPDATE questions SET education_level=?, updated_at=CURRENT_TIMESTAMP WHERE id IN ($in)", $params);
                publicOverviewCacheInvalidate();
                jsonOut(true, '批量移动学段成功', ['updated' => $db->changes()]);
                break;

            // ---------- 批量修改分类 ----------
            case 'bulk_update_question_category':
                requireContentPermission('question_edit');
                $ids = json_decode($_POST['ids'] ?? '[]', true);
                if (!is_array($ids) || count($ids) < 1 || count($ids) > 500) jsonOut(false, '请选择1-500道题目');
                $ids = array_values(array_unique(array_filter(array_map('intval', $ids), fn($id) => $id > 0)));
                if (!$ids) jsonOut(false, '题目ID无效');
                $category = validateQuestionCategory($_POST['category'] ?? '', '');
                $in = implode(',', array_fill(0, count($ids), '?'));
                dbQuery($db, "UPDATE questions SET category=?, updated_at=CURRENT_TIMESTAMP WHERE id IN ($in)", array_merge([$category], $ids));
                publicOverviewCacheInvalidate();
                jsonOut(true, '批量修改分类成功', ['updated' => $db->changes()]);
                break;

            case 'bulk_update_question_subject':
                requireContentPermission('question_edit');
                $ids = json_decode($_POST['ids'] ?? '[]', true);
                if (!is_array($ids) || count($ids) < 1 || count($ids) > 500) jsonOut(false, '请选择1-500道题目');
                $ids = array_values(array_unique(array_filter(array_map('intval', $ids), fn($id) => $id > 0)));
                if (!$ids) jsonOut(false, '题目ID无效');
                $subject = trim((string)($_POST['subject'] ?? ''));
                if ($subject === '') jsonOut(false, '学科不能为空');
                $subject = normalizeSubject($subject);
                $in = implode(',', array_fill(0, count($ids), '?'));
                dbQuery($db, "UPDATE questions SET subject=?, updated_at=CURRENT_TIMESTAMP WHERE id IN ($in)", array_merge([$subject], $ids));
                publicOverviewCacheInvalidate();
                jsonOut(true, '批量修改学科成功', ['updated' => $db->changes()]);
                break;

            // ---------- 批量删除题目及其关联记录 ----------
            case 'bulk_delete_questions':
                requireContentPermission('question_edit');
                $ids = json_decode($_POST['ids'] ?? '[]', true);
                if (!is_array($ids) || count($ids) < 1 || count($ids) > 500) jsonOut(false, '请选择1-500道题目');
                $ids = array_values(array_unique(array_filter(array_map('intval', $ids), fn($id) => $id > 0)));
                if (!$ids) jsonOut(false, '题目ID无效');
                $in = implode(',', array_fill(0, count($ids), '?'));
                try {
                    $db->exec('BEGIN IMMEDIATE');
                    dbQuery($db, "DELETE FROM paper_questions WHERE question_id IN ($in)", $ids);
                    dbQuery($db, "DELETE FROM exam_answers WHERE question_id IN ($in)", $ids);
                    dbQuery($db, "DELETE FROM exam_attempts WHERE id NOT IN (SELECT DISTINCT attempt_id FROM exam_answers)", []);
                    dbQuery($db, "DELETE FROM questions WHERE id IN ($in)", $ids);
                    $db->exec('COMMIT');
                } catch (Exception $e) {
                    @$db->exec('ROLLBACK');
                    jsonOut(false, '批量删除失败：' . $e->getMessage());
                }
                publicOverviewCacheInvalidate();
                jsonOut(true, '题目及关联记录已批量删除', ['deleted' => count($ids)]);
                break;

            // ---------- 特殊题库 JSON 导入（远程图片落盘） ----------
            case 'get_special_import_progress':
                if (!isLoggedIn()) jsonOut(false, '请先登录');
                $uid = requireContentPermission('question_import');
                $jobId = strtolower(trim((string)($_POST['job_id'] ?? $_GET['job_id'] ?? '')));
                try {
                    $job = specialImportReadJob($jobId);
                } catch (InvalidArgumentException $error) {
                    jsonOut(false, $error->getMessage());
                }
                if (!$job || (int)($job['owner_id'] ?? 0) !== (int)$uid) jsonOut(false, '导入任务不存在');
                jsonOut(true, '', ['progress' => $job]);
                break;

            case 'import_special_questions_json':
                if (!isLoggedIn()) jsonOut(false, '请先登录');
                $uid = requireContentPermission('question_import');
                $jobId = strtolower(trim((string)($_POST['job_id'] ?? '')));
                try {
                    specialImportJobPath($jobId);
                } catch (InvalidArgumentException $error) {
                    jsonOut(false, $error->getMessage());
                }
                $rawJson = (string)($_POST['json_data'] ?? '');
                if (trim($rawJson) === '') jsonOut(false, '请提供特殊题目 JSON 数据');
                $data = json_decode($rawJson, true);
                if (!is_array($data) || !isset($data['questions']) || !is_array($data['questions'])) jsonOut(false, 'JSON 格式不正确：缺少 questions 数组');
                $questionTotal = count($data['questions']);
                if ($questionTotal < 1 || $questionTotal > 10000) jsonOut(false, '单次仅允许导入 1-10000 道题目');

                specialImportCleanupJobs();
                $progress = specialImportWriteJob($jobId, [
                    'owner_id' => (int)$uid, 'question_total' => $questionTotal,
                    'status' => 'running', 'stage' => 'initializing', 'percent' => 1,
                    'message' => '正在分析题目和图片',
                ]);
                ignore_user_abort(true);
                if (session_status() === PHP_SESSION_ACTIVE) session_write_close();

                $subject = normalizeSubject(sanitizeInput($_POST['subject'] ?? ''));
                if ($subject === '') {
                    $subjectName = trim((string)($data['filters']['subject']['name'] ?? ''));
                    $subject = normalizeSubject(preg_replace('/^(小学|初中|高中)\s*[·・•\-]\s*/u', '', $subjectName));
                }
                if ($subject === '') $subject = '综合';
                $rawLevel = trim((string)($_POST['education_level'] ?? ''));
                if ($rawLevel === '') {
                    $stage = (string)($data['filters']['subject']['stage'] ?? ($data['filters']['subject']['name'] ?? ''));
                    $rawLevel = str_contains($stage, '高中') ? 'senior' : 'junior';
                }
                $educationLevel = validateEducationLevel($rawLevel);
                $categoryOverride = validateQuestionCategory($_POST['category'] ?? '', '');
                $imageDir = dirname(__DIR__, 2) . '/question-images';
                $createdFiles = [];
                $imageCache = [];
                $stats = ['inserted' => 0, 'skipped' => 0, 'errors' => 0, 'images_downloaded' => 0, 'images_reused' => 0, 'images_failed' => 0];
                $errorDetails = [];
                $preparedQuestions = [];

                try {
                    $allImageUrls = [];
                    foreach ($data['questions'] as $source) {
                        if (!is_array($source)) continue;
                        $content = (string)($source['stem_html'] ?? ($source['stem_text'] ?? ''));
                        $urls = is_array($source['image_urls'] ?? null) ? $source['image_urls'] : [];
                        $urls = array_merge($urls, specialQuestionExtractImageUrls($content));
                        foreach (specialQuestionNormalizeOptions($source['options'] ?? []) as $option) {
                            $urls = array_merge($urls, specialQuestionExtractImageUrls($option));
                        }
                        $allImageUrls = array_merge($allImageUrls, $urls);
                    }
                    $allImageUrls = array_values(array_unique(array_filter(array_map('trim', $allImageUrls))));
                    $progress = specialImportWriteJob($jobId, [
                        'stage' => 'downloading_images', 'image_total' => count($allImageUrls),
                        'percent' => count($allImageUrls) ? 5 : 45,
                        'message' => count($allImageUrls) ? '正在下载并处理题目图片' : '题目中没有需要下载的图片',
                    ]);
                    $downloadBatch = specialQuestionDownloadImages($allImageUrls, $imageDir, 4, function (string $url, string $status, ?array $saved, string $error) use ($jobId, &$progress, &$stats): void {
                        $progress['images_processed']++;
                        if ($status === 'downloaded') $stats['images_downloaded']++;
                        elseif ($status === 'reused') $stats['images_reused']++;
                        else $stats['images_failed']++;
                        $imageTotal = max(1, (int)$progress['image_total']);
                        $progress = specialImportWriteJob($jobId, [
                            'images_processed' => $progress['images_processed'],
                            'images_downloaded' => $stats['images_downloaded'],
                            'images_reused' => $stats['images_reused'],
                            'images_failed' => $stats['images_failed'],
                            'percent' => min(45, 5 + (int)floor(40 * $progress['images_processed'] / $imageTotal)),
                            'message' => "正在处理图片 {$progress['images_processed']} / {$progress['image_total']}",
                        ]);
                    });
                    foreach ($downloadBatch['results'] as $imageUrl => $saved) {
                        $imageCache[$imageUrl] = '/question-images/' . basename($saved['path']);
                        if ($saved['created']) $createdFiles[] = $saved['path'];
                    }

                    $progress = specialImportWriteJob($jobId, ['stage' => 'preparing_questions', 'percent' => 48, 'message' => '正在校验和整理题目']);
                    foreach ($data['questions'] as $index => $source) {
                        try {
                            if (!is_array($source)) throw new RuntimeException('题目不是对象');
                            $sourceId = trim((string)($source['id'] ?? ''));
                            $content = trim((string)($source['stem_html'] ?? ($source['stem_text'] ?? '')));
                            if ($content === '') throw new RuntimeException('题干为空');
                            $urls = is_array($source['image_urls'] ?? null) ? $source['image_urls'] : [];
                            $urls = array_merge($urls, specialQuestionExtractImageUrls($content));
                            $urls = array_values(array_unique(array_filter(array_map('trim', $urls))));
                            foreach ($urls as $imageUrl) {
                                if (!isset($imageCache[$imageUrl])) throw new RuntimeException($downloadBatch['errors'][$imageUrl] ?? '图片下载失败');
                            }
                            $content = specialQuestionReplaceImages($content, $imageCache);
                            foreach ($urls as $imageUrl) {
                                $content = str_replace([$imageUrl, htmlspecialchars($imageUrl, ENT_QUOTES | ENT_HTML5, 'UTF-8')], $imageCache[$imageUrl], $content);
                            }
                            if (preg_match('/<img\b[^>]*\bsrc\s*=\s*["\']https?:\/\//iu', $content)) throw new RuntimeException('题干仍包含未成功处理的远程图片');

                            $type = specialQuestionType($source);
                            $category = $categoryOverride !== '' ? $categoryOverride : $type;
                            $options = array_map(
                                static fn(string $option): string => specialQuestionReplaceImages($option, $imageCache),
                                specialQuestionNormalizeOptions($source['options'] ?? [])
                            );
                            $answer = $source['answer'] ?? '';
                            if (is_array($answer)) $answer = implode('、', array_map('strval', $answer));
                            $answer = trim((string)$answer);
                            $explanation = trim((string)($source['explanation'] ?? ($source['analysis'] ?? '')));
                            $rawDifficulty = (float)($source['difficulty'] ?? 0.5);
                            $difficulty = $rawDifficulty <= 1 ? max(1, min(5, (int)round(1 + $rawDifficulty * 4))) : max(1, min(5, (int)round($rawDifficulty)));
                            $content = normalizeQuestionContent(sanitizeHtmlContent($content));
                            $explanation = $explanation !== '' ? sanitizeHtmlContent($explanation) : '';
                            $preparedQuestions[] = [$sourceId, $content, $type, $category, $options, $answer, $explanation, $difficulty];
                        } catch (Throwable $questionError) {
                            $stats['errors']++;
                            if (count($errorDetails) < 20) $errorDetails[] = '第 ' . ($index + 1) . ' 题：' . $questionError->getMessage();
                        }
                    }
                    if (!$preparedQuestions && $stats['errors'] > 0) throw new RuntimeException($errorDetails[0] ?? '没有题目可以导入');

                    $questionsProcessed = $stats['errors'];
                    $progress = specialImportWriteJob($jobId, [
                        'stage' => 'importing_questions', 'questions_processed' => $questionsProcessed,
                        'errors' => $stats['errors'], 'error_details' => $errorDetails,
                        'percent' => min(98, 50 + (int)floor(48 * $questionsProcessed / $questionTotal)),
                        'message' => "正在写入题目 {$questionsProcessed} / {$questionTotal}",
                    ]);
                    $db->exec('BEGIN IMMEDIATE');
                    $matchKey = 'special_' . hash('sha256', (string)($data['source'] ?? '') . '|' . $subject . '|' . $educationLevel);
                    foreach ($preparedQuestions as [$sourceId, $content, $type, $category, $options, $answer, $explanation, $difficulty]) {
                        $dup = dbFetchOne($db, 'SELECT id FROM questions WHERE content=? AND subject=? AND education_level=? AND length(content)=length(?) LIMIT 1', [$content, $subject, $educationLevel, $content]);
                        if ($dup) {
                            $stats['skipped']++;
                        } else {
                            $optionsJson = $options ? json_encode($options, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) : null;
                            dbQuery($db, 'INSERT INTO questions (subject, question_type, category, education_level, content, options, correct_answer, explanation, difficulty, points, is_html, match_key, source_qid) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
                                [$subject, $type, $category, $educationLevel, $content, $optionsJson, $answer, $explanation ?: null, $difficulty, 1.0, 1, $matchKey, $sourceId]);
                            $stats['inserted']++;
                        }
                        $questionsProcessed++;
                        $progress = specialImportWriteJob($jobId, [
                            'questions_processed' => $questionsProcessed, 'inserted' => $stats['inserted'],
                            'skipped' => $stats['skipped'], 'errors' => $stats['errors'],
                            'percent' => min(98, 50 + (int)floor(48 * $questionsProcessed / $questionTotal)),
                            'message' => "正在写入题目 {$questionsProcessed} / {$questionTotal}",
                        ]);
                    }
                    $db->exec('COMMIT');
                } catch (Throwable $importError) {
                    @$db->exec('ROLLBACK');
                    foreach ($createdFiles as $createdFile) @unlink($createdFile);
                    $failureDetails = $errorDetails;
                    if (count($failureDetails) < 20) $failureDetails[] = $importError->getMessage();
                    specialImportWriteJob($jobId, [
                        'status' => 'failed', 'stage' => 'failed', 'inserted' => $stats['inserted'],
                        'skipped' => $stats['skipped'], 'errors' => $stats['errors'],
                        'images_downloaded' => $stats['images_downloaded'], 'images_reused' => $stats['images_reused'],
                        'images_failed' => $stats['images_failed'], 'message' => '特殊题目导入失败：' . $importError->getMessage(),
                        'error_details' => $failureDetails,
                    ]);
                    jsonOut(false, '特殊题目导入失败：' . $importError->getMessage(), ['stats' => $stats, 'errors' => $errorDetails]);
                }
                if ($stats['inserted'] > 0) {
                    publicOverviewCacheInvalidate();
                    notifyRootsOnContentUpload('内容管理员导入了特殊题目', "本次导入新增 {$stats['inserted']} 道（{$subject}），请抽空确认。", 0);
                }
                $message = "导入完成：新增 {$stats['inserted']} / 重复跳过 {$stats['skipped']} / 失败 {$stats['errors']} / 新图片 {$stats['images_downloaded']}";
                specialImportWriteJob($jobId, [
                    'status' => 'completed', 'stage' => 'completed', 'questions_processed' => $questionTotal,
                    'inserted' => $stats['inserted'], 'skipped' => $stats['skipped'], 'errors' => $stats['errors'],
                    'images_downloaded' => $stats['images_downloaded'], 'images_reused' => $stats['images_reused'],
                    'images_failed' => $stats['images_failed'], 'percent' => 100, 'message' => $message,
                    'error_details' => $errorDetails,
                ]);
                jsonOut(true, $message, ['stats' => $stats, 'errors' => $errorDetails, 'subject' => $subject, 'education_level' => $educationLevel]);
                break;

            // ---------- 批量导入（兼容 import_exam.json 结构） ----------
            case 'import_questions_json':
                if (!isLoggedIn()) jsonOut(false, "请先登录");
                requireContentPermission('question_import');

                $rawJson = $_POST['json_data'] ?? '';
                if (trim($rawJson) === '') jsonOut(false, "请提供JSON数据");
                $data = json_decode($rawJson, true);
                if (!is_array($data)) jsonOut(false, "JSON解析失败: " . json_last_error_msg());

                $subjectOverride = normalizeSubject(sanitizeInput($_POST['subject'] ?? ''));
                $rawEducationLevel = trim((string)($_POST['education_level'] ?? ''));
                // OCR 流水线适配：优先用 JSON 中的 education_level，其次用用户选择
                if ($rawEducationLevel === '') {
                    if (!empty($data['education_level'])) {
                        $rawEducationLevel = trim((string)$data['education_level']);
                    }
                }
                if ($rawEducationLevel === '') {
                    // 从 questions 数组里检测
                    if (isset($data['questions']) && is_array($data['questions'])) {
                        foreach ($data['questions'] as $q) {
                            if (!empty($q['education_level'])) {
                                $rawEducationLevel = trim((string)$q['education_level']);
                                break;
                            }
                        }
                    }
                }
                if ($rawEducationLevel === '') $rawEducationLevel = 'junior';
                $educationLevel = validateEducationLevel($rawEducationLevel);
                $categoryOverride = validateQuestionCategory($_POST['category'] ?? '', '');

                // 自动识别科目
                $subjectMap = [
                    '生物' => '生物', '化学' => '化学', '物理' => '物理',
                    '数学' => '数学', '英语' => '英语', '语文' => '语文',
                    '历史' => '历史', '地理' => '地理', '政治' => '政治',
                    '信息技术' => '信息技术', '计算机' => '信息技术',
                    '道德与法治' => '道德与法治', '道法' => '道德与法治'
                ];
                $detectedSubject = $subjectOverride;
                if ($detectedSubject === '') {
                    $title = $data['试卷名称'] ?? $data['title'] ?? $data['paper_name'] ?? $data['match_key'] ?? '';
                    foreach ($subjectMap as $k => $v) {
                        if (str_contains($title, $k)) { $detectedSubject = $v; break; }
                    }
                    // 也从 questions 数组的 subject 字段检测
                    if ($detectedSubject === '' && isset($data['subject'])) {
                        $detectedSubject = trim($data['subject']);
                    }
                    if ($detectedSubject === '') $detectedSubject = '综合';
                }

                $questions = [];
                importExtractQuestions($data, $detectedSubject, $questions, $rawEducationLevel);

                // OCR 流水线适配：提取 match_key 并归一化，用于题目-答案精准匹配
                // 归一化：去掉"答案/试卷/真题/原卷完整版"等后缀，使题目和答案文件的 match_key 一致
                $rawMatchKey = '';
                if (!empty($data['match_key'])) {
                    $rawMatchKey = trim((string)$data['match_key']);
                } elseif (!empty($data['paper_name'])) {
                    $rawMatchKey = trim((string)$data['paper_name']);
                }
                $matchKey = generateMatchKey($rawMatchKey !== '' ? $rawMatchKey : 'import_' . count($questions), $rawMatchKey);

                foreach ($questions as &$importQuestion) {
                    $importQuestion['education_level'] = $educationLevel;
                    $importQuestion['match_key'] = $matchKey;
                    $importQuestion['category'] = $categoryOverride !== ''
                        ? $categoryOverride
                        : validateQuestionCategory($importQuestion['category'] ?? ($importQuestion['question_type'] ?? 'single'), 'single');
                }
                unset($importQuestion);

                $stats = ['inserted' => 0, 'skipped' => 0, 'errors' => 0, 'updated' => 0, 'answer_matched' => 0, 'skip_no_match' => 0, 'skip_dup' => 0];
                foreach ($questions as $q) {
                    try {
                        $pcvlQid = (string)($q['_pcvl_qid'] ?? '');
                        $newAns = $q['correct_answer'] ?? '';
                        $newExp = $q['explanation'] ?? '';
                        $hasAnswer = ($newAns !== '' || $newExp);
                        $qMatchKey = $q['match_key'] ?? '';

                        // OCR 流水线适配：答案文件按 match_key + source_qid 精准匹配已有题目
                        $isAnswerOnly = trim($q['content'] ?? '') === '' || ($pcvlQid !== '' && mb_strlen(trim($q['content'] ?? '')) <= 30 && $hasAnswer);
                        if ($isAnswerOnly) {
                            if ($hasAnswer && $pcvlQid !== '') {
                                // 优先用 match_key + source_qid 精准匹配（OCR 流水线新方案）
                                $match = null;
                                if ($qMatchKey !== '') {
                                    $match = dbFetchOne($db,
                                        "SELECT id, correct_answer, explanation FROM questions
                                         WHERE match_key=? AND source_qid=? LIMIT 1",
                                        [$qMatchKey, (string)$pcvlQid]);
                                }
                                // 兜底1：用 source_qid 跨 match_key 匹配（同科目同学段同题号）
                                if (!$match && $pcvlQid !== '') {
                                    $match = dbFetchOne($db,
                                        "SELECT id, correct_answer, explanation, match_key FROM questions
                                         WHERE subject=? AND education_level=? AND source_qid=?
                                         LIMIT 1",
                                        [$q['subject'], $q['education_level'], (string)$pcvlQid]);
                                }
                                // 兜底2：按顺序匹配同科目同学段无答案的题（兼容旧逻辑）
                                if (!$match) {
                                    $match = dbFetchOne($db,
                                        "SELECT id, correct_answer, explanation FROM questions
                                         WHERE subject=? AND education_level=?
                                         AND (correct_answer IS NULL OR trim(correct_answer)='')
                                         ORDER BY id ASC LIMIT 1",
                                        [$q['subject'], $q['education_level']]);
                                }
                                if ($match) {
                                    $updParts = []; $updArgs = [];
                                    if ($newAns !== '' && trim($match['correct_answer'] ?? '') === '') {
                                        $updParts[] = 'correct_answer = ?'; $updArgs[] = $newAns;
                                    }
                                    if ($newExp && trim($match['explanation'] ?? '') === '') {
                                        $updParts[] = 'explanation = ?'; $updArgs[] = $newExp;
                                    }
                                    if (!empty($updParts)) {
                                        $updArgs[] = (int)$match['id'];
                                        dbQuery($db, "UPDATE questions SET " . implode(', ', $updParts) . " WHERE id = ?", $updArgs);
                                        $stats['updated']++;
                                        $stats['answer_matched']++;
                                    } else {
                                        $stats['skipped']++;
                                        $stats['skip_dup']++;
                                    }
                                } else {
                                    $stats['skipped']++;
                                    $stats['skip_no_match']++;
                                }
                            } else {
                                $stats['skipped']++;
                                $stats['skip_no_match']++;
                            }
                            continue;
                        }
                        // 查重：相同题干 + 科目 + 学段
                        $dup = dbFetchOne($db, "SELECT id, correct_answer, explanation FROM questions WHERE content=? AND subject=? AND education_level=? AND length(content)=length(?) LIMIT 1",
                            [$q['content'], $q['subject'], $q['education_level'], $q['content']]);
                        if ($dup) {
                            // 如果新导入的数据有答案而旧数据没有，更新答案
                            $needUpdate = false;
                            $newAns = $q['correct_answer'] ?? '';
                            $newExp = $q['explanation'] ?? '';
                            if ($newAns !== '' && trim($dup['correct_answer'] ?? '') === '') {
                                $needUpdate = true;
                            }
                            if ($newExp && trim($dup['explanation'] ?? '') === '') {
                                $needUpdate = true;
                            }
                            if ($needUpdate) {
                                $updParts = [];
                                $updArgs = [];
                                if ($newAns !== '' && trim($dup['correct_answer'] ?? '') === '') {
                                    $updParts[] = 'correct_answer = ?';
                                    $updArgs[] = $newAns;
                                }
                                if ($newExp && trim($dup['explanation'] ?? '') === '') {
                                    $updParts[] = 'explanation = ?';
                                    $updArgs[] = $newExp;
                                }
                                if (!empty($updParts)) {
                                    $updArgs[] = (int)$dup['id'];
                                    dbQuery($db, "UPDATE questions SET " . implode(', ', $updParts) . " WHERE id = ?", $updArgs);
                                    $stats['updated']++;
                                } else {
                                    $stats['skipped']++;
                                }
                            } else {
                                $stats['skipped']++;
                            }
                            continue;
                        }
                        $optionsJson = !empty($q['options']) ? json_encode($q['options'], JSON_UNESCAPED_UNICODE) : null;
                        $isHtml = !empty($q['is_html']) ? 1 : 0;
                        $sourceQid = (string)($q['_pcvl_qid'] ?? '');
                        $qMk = $q['match_key'] ?? '';
                        $q['content'] = normalizeQuestionContent($q['content'] ?? '');
                        dbQuery($db, "INSERT INTO questions (subject, question_type, category, education_level, content, options, correct_answer, explanation, difficulty, points, is_html, match_key, source_qid) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                            [$q['subject'], $q['question_type'], $q['category'], $q['education_level'], $q['content'], $optionsJson, $q['correct_answer'], $q['explanation'] ?? null, $q['difficulty'], $q['points'], $isHtml, $qMk, $sourceQid]);
                        $stats['inserted']++;
                    } catch (Exception $ex) {
                        $stats['errors']++;
                    }
                }
                $skipDetail = '';
                if (!empty($stats['skip_no_match']) && $stats['skip_no_match'] > 0) {
                    $skipDetail .= "（{$stats['skip_no_match']}条答案未匹配到题目，请先导入题目文件）";
                }
                if (!empty($stats['skip_dup']) && $stats['skip_dup'] > 0) {
                    $skipDetail .= "（{$stats['skip_dup']}条已有答案，重复跳过）";
                }
                $msg = "导入完成: 新增 {$stats['inserted']} / 更新 {$stats['updated']} / 跳过 {$stats['skipped']} / 失败 {$stats['errors']}{$skipDetail}";
                if (($stats['inserted'] + $stats['updated']) > 0) {
                    publicOverviewCacheInvalidate();
                    notifyRootsOnContentUpload('内容管理员导入了题目', "本次导入新增 {$stats['inserted']} 道、更新 {$stats['updated']} 道（{$detectedSubject}），请抽空确认。", 0);
                }
                jsonOut(true, $msg, [
                    'stats' => $stats,
                    'subject' => $detectedSubject,
                    'parsed_count' => count($questions),
                    'match_key' => $matchKey
                ]);
                break;

            // ============== P1-B1：组卷（管理员） =================
            // =====================================================

            // ---------- 试卷列表 ----------
            case 'paper_list':
                if (!isLoggedIn()) jsonOut(false, "请先登录");
                if (isRoot()) {
                    $rows = dbFetchAll($db, "SELECT * FROM papers ORDER BY id DESC");
                } else {
                    $rows = dbFetchAll($db, "SELECT * FROM papers WHERE is_published=1 ORDER BY id DESC");
                }
                foreach ($rows as &$r) {
                    $r['duration_minutes'] = (int)$r['duration_minutes'];
                    $r['is_published'] = (int)$r['is_published'];
                    $r['created_by'] = $r['created_by'] ? (int)$r['created_by'] : null;
                    $cnt = dbFetchOne($db, "SELECT COUNT(*) AS c FROM paper_questions WHERE paper_id=?", [(int)$r['id']]);
                    $r['question_count'] = (int)($cnt['c'] ?? 0);
                }
                jsonOut(true, "", ['papers' => $rows]);
                break;

            // ---------- 试卷详情（含关联题目） ----------
            case 'paper_get':
                if (!isLoggedIn()) jsonOut(false, "请先登录");
                $pid = (int)($_POST['id'] ?? $_GET['id'] ?? 0);
                if ($pid <= 0) jsonOut(false, "试卷ID无效");
                $paper = dbFetchOne($db, "SELECT * FROM papers WHERE id=?", [$pid]);
                if (!$paper) jsonOut(false, "试卷不存在");

                // 只有 root 可以查看草稿，其他用户只能查看已发布试卷。
                if (!isRoot() && !(int)$paper['is_published']) {
                    jsonOut(false, "试卷不存在或未发布");
                }

                $paper['duration_minutes'] = (int)$paper['duration_minutes'];
                $paper['is_published'] = (int)$paper['is_published'];

                // 关联题目（按 sort_order 排序；学生端不传 correct_answer，管理员传）
                $pq = dbFetchAll($db,
                    "SELECT pq.question_id, pq.sort_order, pq.points
                     FROM paper_questions pq
                     WHERE pq.paper_id=?
                     ORDER BY pq.sort_order ASC, pq.id ASC",
                    [$pid]
                );
                $question_ids = array_column($pq, 'question_id');
                $questionsById = [];
                if ($question_ids) {
                    $in = implode(',', array_fill(0, count($question_ids), '?'));
                    $qrows = dbFetchAll($db, "SELECT * FROM questions WHERE id IN ($in)", $question_ids);
                    foreach ($qrows as $q) {
                        $q['options']    = $q['options'] ? json_decode($q['options'], true) : null;
                        $q['difficulty'] = (int)$q['difficulty'];
                        $q['points']     = (float)$q['points'];
                        $q = decorateQuestion($q);
                        // 非 root 端不返回正确答案与解析。
                        if (!isRoot()) unset($q['correct_answer'], $q['explanation']);
                        $questionsById[(int)$q['id']] = $q;
                    }
                }
                $questions = [];
                foreach ($pq as $link) {
                    $qid = (int)$link['question_id'];
                    if (!isset($questionsById[$qid])) continue;
                    $item = $questionsById[$qid];
                    $item['paper_points'] = (float)$link['points'];
                    $item['sort_order'] = (int)$link['sort_order'];
                    $questions[] = $item;
                }
                jsonOut(true, "", ['paper' => $paper, 'questions' => $questions]);
                break;

            // ---------- 新建 / 更新试卷（同时重建关联） ----------
            case 'paper_save':
                if (!isLoggedIn()) jsonOut(false, "请先登录");
                requireRoot();

                $pid        = (int)($_POST['paper_id'] ?? 0);
                $name       = trim(sanitizeInput($_POST['name'] ?? ''));
                $desc       = sanitizeInput($_POST['description'] ?? '');
                $duration   = (int)($_POST['duration_minutes'] ?? 0);
                $qidsRaw    = $_POST['question_ids'] ?? ''; // JSON 数组：[{id, points}] 或 [id,id,...]

                if ($name === '') jsonOut(false, "试卷名称不能为空");
                if ($duration <= 0) jsonOut(false, "考试时长必须大于0分钟");

                $qids = json_decode($qidsRaw, true);
                if (!is_array($qids) || count($qids) === 0) jsonOut(false, "请至少选择一道题目");

                // 归一化：支持两种结构
                $normalized = [];
                $idx = 0;
                foreach ($qids as $entry) {
                    if (is_array($entry) && isset($entry['id'])) {
                        $id = (int)$entry['id'];
                        $pts = isset($entry['points']) ? (float)$entry['points'] : 1.0;
                    } else {
                        $id = (int)$entry;
                        $pts = 1.0;
                    }
                    if ($id <= 0) continue;
                    if (array_key_exists($id, array_column($normalized, 'id', 'id'))) jsonOut(false, '试卷中不能重复选择同一道题');
                    $normalized[] = ['id' => $id, 'points' => $pts, 'sort' => $idx++];
                }
                if (count($normalized) === 0) jsonOut(false, "请至少选择一道有效题目");

                // 校验题目都存在
                $idList = array_column($normalized, 'id');
                $in = implode(',', array_fill(0, count($idList), '?'));
                $existRows = dbFetchAll($db, "SELECT id FROM questions WHERE id IN ($in)", $idList);
                if (count($existRows) !== count($idList)) {
                    jsonOut(false, "部分题目不存在，请刷新后重试");
                }

                if ($pid > 0) {
                    if (!dbFetchOne($db, "SELECT id FROM papers WHERE id=?", [$pid])) {
                        jsonOut(false, "试卷不存在，请刷新后重试");
                    }
                    $attemptCount = (int)(dbFetchOne($db, "SELECT COUNT(*) AS c FROM exam_attempts WHERE paper_id=?", [$pid])['c'] ?? 0);
                    if ($attemptCount > 0) jsonOut(false, "此试卷已有作答记录，不能修改题目");
                }
                try {
                    $db->exec('BEGIN');
                    if ($pid > 0) {
                        // 更新
                        dbQuery($db,
                            "UPDATE papers SET name=?, description=?, duration_minutes=?, updated_at=CURRENT_TIMESTAMP WHERE id=?",
                            [$name, $desc, $duration, $pid]
                        );
                        dbQuery($db, "DELETE FROM paper_questions WHERE paper_id=?", [$pid]);
                    } else {
                        dbQuery($db,
                            "INSERT INTO papers(name, description, duration_minutes, is_published, created_by) VALUES(?,?,?,0,?)",
                            [$name, $desc, $duration, getUid()]
                        );
                        $pid = (int)$db->lastInsertRowID();
                    }
                    foreach ($normalized as $n) {
                        dbQuery($db,
                            "INSERT INTO paper_questions(paper_id, question_id, sort_order, points) VALUES(?,?,?,?)",
                            [$pid, $n['id'], $n['sort'], $n['points']]
                        );
                    }
                    $db->exec('COMMIT');
                } catch (Exception $e) {
                    @$db->exec('ROLLBACK');
                    jsonOut(false, "保存失败：" . $e->getMessage());
                }
                publicOverviewCacheInvalidate();
                jsonOut(true, "试卷已保存", ['paper_id' => $pid]);
                break;

            // ---------- 发布 / 下架 / 删除 ----------
            case 'paper_publish':
                if (!isLoggedIn()) jsonOut(false, "请先登录");
                requireRoot();
                $pid = (int)($_POST['paper_id'] ?? 0);
                if ($pid <= 0) jsonOut(false, "试卷ID无效");
                if (!dbFetchOne($db, "SELECT id FROM papers WHERE id=?", [$pid])) jsonOut(false, "试卷不存在，请刷新后重试");
                // 必须至少有1道题
                $cnt = (int)dbFetchOne($db, "SELECT COUNT(*) AS c FROM paper_questions WHERE paper_id=?", [$pid])['c'];
                if ($cnt <= 0) jsonOut(false, "请先添加至少一道题目再发布");
                dbQuery($db, "UPDATE papers SET is_published=1, updated_at=CURRENT_TIMESTAMP WHERE id=?", [$pid]);
                $published = dbFetchOne($db, "SELECT is_published FROM papers WHERE id=?", [$pid]);
                if (!$published || (int)$published['is_published'] !== 1) jsonOut(false, "发布失败，请稍后重试");
                publicOverviewCacheInvalidate();
                jsonOut(true, "已发布", ['paper_id' => $pid]);
                break;

            case 'paper_unpublish':
                if (!isLoggedIn()) jsonOut(false, "请先登录");
                requireRoot();
                $pid = (int)($_POST['paper_id'] ?? 0);
                if ($pid <= 0) jsonOut(false, "试卷ID无效");
                if (!dbFetchOne($db, "SELECT id FROM papers WHERE id=?", [$pid])) jsonOut(false, "试卷不存在，请刷新后重试");
                // 若已有已提交的 attempt，不允许下架（避免学生做了一半看不到）
                $cnt = (int)dbFetchOne($db, "SELECT COUNT(*) AS c FROM exam_attempts WHERE paper_id=? AND status='submitted'", [$pid])['c'];
                if ($cnt > 0) jsonOut(false, "已有学生完成此试卷，无法下架");
                dbQuery($db, "UPDATE papers SET is_published=0, updated_at=CURRENT_TIMESTAMP WHERE id=?", [$pid]);
                publicOverviewCacheInvalidate();
                jsonOut(true, "已下架");
                break;

            case 'paper_delete':
                if (!isLoggedIn()) jsonOut(false, "请先登录");
                requireRoot();
                $pid = (int)($_POST['paper_id'] ?? 0);
                if ($pid <= 0) jsonOut(false, "试卷ID无效");
                if (!dbFetchOne($db, "SELECT id FROM papers WHERE id=?", [$pid])) jsonOut(false, "试卷不存在，请刷新后重试");
                try {
                    $db->exec('BEGIN');
                    // 删除学生作答记录（含答案明细）
                    $attemptIds = array_column(dbFetchAll($db, "SELECT id FROM exam_attempts WHERE paper_id=?", [$pid]), 'id');
                    if (!empty($attemptIds)) {
                        $idsPlaceholders = implode(',', array_fill(0, count($attemptIds), '?'));
                        dbQuery($db, "DELETE FROM exam_answers WHERE attempt_id IN ($idsPlaceholders)", $attemptIds);
                        dbQuery($db, "DELETE FROM exam_attempts WHERE paper_id=?", [$pid]);
                    }
                    dbQuery($db, "DELETE FROM paper_questions WHERE paper_id=?", [$pid]);
                    dbQuery($db, "DELETE FROM papers WHERE id=?", [$pid]);
                    $db->exec('COMMIT');
                } catch (Exception $e) {
                    @$db->exec('ROLLBACK');
                    jsonOut(false, "删除失败：" . $e->getMessage());
                }
                publicOverviewCacheInvalidate();
                jsonOut(true, "已删除");
                break;

            // =====================================================
            // ============== P1-B1：学生组卷答题 ===================
            // =====================================================

            // ---------- 开始考试（创建 attempt，返回题目） ----------
            case 'attempt_start_exam':
                if (!isLoggedIn()) jsonOut(false, "请先登录");
                $uid = getUid();
                $pid = (int)($_POST['paper_id'] ?? 0);
                if ($pid <= 0) jsonOut(false, "试卷ID无效");

                $paper = dbFetchOne($db, "SELECT * FROM papers WHERE id=?", [$pid]);
                if (!$paper || !(int)$paper['is_published']) jsonOut(false, "试卷不存在或未发布");

                $links = dbFetchAll($db,
                    "SELECT question_id, sort_order, points FROM paper_questions WHERE paper_id=? ORDER BY sort_order ASC, id ASC",
                    [$pid]
                );
                if (!$links) jsonOut(false, "此试卷暂无题目");

                $duration = (int)$paper['duration_minutes'];
                try {
                    $db->exec('BEGIN');
                    dbQuery($db,
                        "INSERT INTO exam_attempts(attempt_type, paper_id, user_id, duration_minutes, status) VALUES('exam',?,?,?, 'in_progress')",
                        [$pid, $uid, $duration]
                    );
                    $aid = (int)$db->lastInsertRowID();

                    // 预插每题作答行（student_answer 先 NULL），便于 attempt_get 直接读
                    $qids = array_column($links, 'question_id');
                    foreach ($qids as $qid) {
                        dbQuery($db,
                            "INSERT INTO exam_answers(attempt_id, question_id) VALUES(?, ?)",
                            [$aid, (int)$qid]
                        );
                    }
                    $db->exec('COMMIT');
                } catch (Exception $e) {
                    @$db->exec('ROLLBACK');
                    jsonOut(false, "开始失败：" . $e->getMessage());
                }
                platformStatsBump('exam_started');

                $questions = examB_loadQuestionsForStudent($db, $links);
                $attempt = examB_getAttemptRow($db, $aid);
                jsonOut(true, "", [
                    'attempt_id' => $aid,
                    'paper'      => examB_sanitizePaper($paper),
                    'attempt'    => $attempt,
                    'questions'  => $questions,
                ]);
                break;

            // ---------- 获取 attempt（继续做 / 看草稿） ----------
            case 'attempt_get':
                if (!isLoggedIn()) jsonOut(false, "请先登录");
                $uid = getUid();
                $aid = (int)($_POST['attempt_id'] ?? 0);
                if ($aid <= 0) jsonOut(false, "参数错误");
                $att = dbFetchOne($db, "SELECT * FROM exam_attempts WHERE id=? AND user_id=?", [$aid, $uid]);
                if (!$att) jsonOut(false, "无权限或作答不存在");

                if ($att['status'] === 'submitted') {
                    // 已提交：走 attempt_result 逻辑
                    jsonOut(true, "", examB_buildResult($db, $aid, $uid, true));
                    break;
                }

                // 进行中：获取题目 + 本人作答草稿（不含 correct_answer）
                $paper = null;
                if ($att['paper_id']) {
                    $paper = examB_sanitizePaper(dbFetchOne($db, "SELECT * FROM papers WHERE id=?", [(int)$att['paper_id']]));
                    $links = dbFetchAll($db,
                        "SELECT question_id, sort_order, points FROM paper_questions WHERE paper_id=? ORDER BY sort_order ASC, id ASC",
                        [(int)$att['paper_id']]
                    );
                } else {
                    // practice 场景：从 exam_answers 按 id 排序读 question_id
                    $ans = dbFetchAll($db, "SELECT id, question_id FROM exam_answers WHERE attempt_id=? ORDER BY id ASC", [$aid]);
                    $links = array_map(function ($r) { return ['question_id' => (int)$r['question_id'], 'sort_order' => (int)$r['id'], 'points' => 0.0]; }, $ans);
                }
                $questions = examB_loadQuestionsForStudent($db, $links);

                // 填写作答草稿
                $ansRows = dbFetchAll($db, "SELECT question_id, student_answer FROM exam_answers WHERE attempt_id=?", [$aid]);
                $ansMap = [];
                foreach ($ansRows as $a) { $ansMap[(int)$a['question_id']] = $a['student_answer']; }
                foreach ($questions as &$q) {
                    $q['student_answer'] = $ansMap[(int)$q['id']] ?? null;
                }
                jsonOut(true, "", [
                    'attempt_id' => $aid,
                    'paper'      => $paper,
                    'attempt'    => examB_getAttemptRow($db, $aid),
                    'questions'  => $questions,
                ]);
                break;

            // ---------- 提交作答（B1 通用 + B2 practice 复用） ----------
            case 'attempt_submit':
                if (!isLoggedIn()) jsonOut(false, "请先登录");
                $uid = getUid();
                $aid = (int)($_POST['attempt_id'] ?? 0);
                if ($aid <= 0) jsonOut(false, "参数错误");

                $att = dbFetchOne($db, "SELECT * FROM exam_attempts WHERE id=? AND user_id=?", [$aid, $uid]);
                if (!$att) jsonOut(false, "无权限或作答不存在");
                if ($att['status'] === 'submitted') jsonOut(false, "已提交，不可重复提交");

                $answersRaw = $_POST['answers'] ?? '';
                $answers = json_decode($answersRaw, true);
                if (!is_array($answers)) {
                    // 也兼容 FormData 里每个 question_id_x（但方案要求统一 JSON，这里做兜底）
                    $answers = [];
                    foreach ($_POST as $k => $v) {
                        if (str_starts_with($k, 'answer_')) {
                            $qid = (int)substr($k, 7);
                            if ($qid > 0) $answers[] = ['question_id' => $qid, 'student_answer' => $v];
                        }
                    }
                }

                $allowedQuestionPoints = examB_attemptQuestionPoints($db, $att);
                $answerMap = [];
                foreach ($answers as $entry) {
                    if (!is_array($entry) || !isset($entry['question_id'])) continue;
                    $qid = (int)$entry['question_id'];
                    if (!array_key_exists($qid, $allowedQuestionPoints)) jsonOut(false, '提交中包含不属于本次作答的题目');
                    $sa = $entry['student_answer'] ?? '';
                    $answerMap[$qid] = is_array($sa) ? json_encode($sa, JSON_UNESCAPED_UNICODE) : (string)$sa;
                }

                // ===== 时长校验（服务端） =====
                $duration = (int)$att['duration_minutes'];
                $overdue = false;
                if ($duration > 0) {
                    $start = strtotime($att['started_at']);
                    $now = time();
                    $limit = $start + $duration * 60 + 60; // 60s 宽限
                    if ($now > $limit) $overdue = true;
                }

                try {
                    $db->exec('BEGIN');
                    $nowDT = gmdate('Y-m-d H:i:s');
                    // 写每题作答；题号已在事务外按本次 attempt 白名单校验。
                    foreach ($answerMap as $qid => $sa) {
                        dbQuery($db,
                            "UPDATE exam_answers SET student_answer=? WHERE attempt_id=? AND question_id=?",
                            [$sa, $aid, $qid]
                        );
                    }
                    // 标记已提交
                    dbQuery($db,
                        "UPDATE exam_attempts SET status='submitted', submitted_at=? WHERE id=?",
                        [$nowDT, $aid]
                    );
                    $db->exec('COMMIT');
                } catch (Exception $e) {
                    @$db->exec('ROLLBACK');
                    jsonOut(false, "提交失败：" . $e->getMessage());
                }

                // ★ 自动判题（事务外跑，不影响提交结果）
                try {
                    examB_runAutoGrade($db, $aid);
                } catch (Exception $e) { /* 自动判失败不阻断 */ }

                $msg = $overdue ? "已超时，系统强制提交（以提交时间为准）" : "提交成功";
                jsonOut(true, $msg, ['attempt_id' => $aid, 'overdue' => $overdue]);
                break;
            case 'attempt_result':
                if (!isLoggedIn()) jsonOut(false, "请先登录");
                $uid = getUid();
                $aid = (int)($_POST['attempt_id'] ?? $_GET['attempt_id'] ?? 0);
                if ($aid <= 0) jsonOut(false, "参数错误");
                $att = dbFetchOne($db, "SELECT * FROM exam_attempts WHERE id=? AND user_id=?", [$aid, $uid]);
                if (!$att) jsonOut(false, "无权限或作答不存在");
                if ($att['status'] !== 'submitted') jsonOut(false, "尚未提交，请先完成作答");

                // ★ 回填：如果还没自动判，现在跑一次（兼容旧 attempt）
                $autoCount = (int)dbFetchOne($db, "SELECT COUNT(*) FROM exam_answers WHERE attempt_id=? AND auto_correct IS NOT NULL", [$aid])['COUNT(*)'];
                if ($autoCount === 0) {
                    try { examB_runAutoGrade($db, $aid); } catch (Exception $e) {}
                }

                jsonOut(true, "", examB_buildResult($db, $aid, $uid, true));
                break;

            // ---------- 学生自评 ----------
            case 'attempt_self_grade':
                if (!isLoggedIn()) jsonOut(false, "请先登录");
                $uid = getUid();
                $aid = (int)($_POST['attempt_id'] ?? 0);
                if ($aid <= 0) jsonOut(false, "参数错误");
                $att = dbFetchOne($db, "SELECT * FROM exam_attempts WHERE id=? AND user_id=?", [$aid, $uid]);
                if (!$att) jsonOut(false, "无权限或作答不存在");
                if ($att['status'] !== 'submitted') jsonOut(false, "尚未提交，无法自评");

                $gradesRaw = $_POST['grades'] ?? '';
                $grades = json_decode($gradesRaw, true);
                if (!is_array($grades) || count($grades) === 0) jsonOut(false, "请提供自评数据");

                $nowDT = gmdate('Y-m-d H:i:s');
                $total = 0.0;
                $allowedQuestionPoints = examB_attemptQuestionPoints($db, $att);
                $gradeMap = [];
                foreach ($grades as $g) {
                    if (!is_array($g) || !isset($g['question_id'])) continue;
                    $qid = (int)$g['question_id'];
                    if (!array_key_exists($qid, $allowedQuestionPoints)) jsonOut(false, '自评中包含不属于本次作答的题目');
                    $corr = isset($g['self_correct']) ? (int)$g['self_correct'] : null;
                    $score = isset($g['self_score']) ? (float)$g['self_score'] : null;
                    if ($corr !== null && $corr !== 0 && $corr !== 1) $corr = null;
                    if ($score !== null && ($score < 0 || $score > $allowedQuestionPoints[$qid])) jsonOut(false, '自评分数超出题目分值');
                    $gradeMap[$qid] = ['correct' => $corr, 'score' => $score];
                }
                try {
                    $db->exec('BEGIN');
                    foreach ($gradeMap as $qid => $grade) {
                        $corr = $grade['correct'];
                        $score = $grade['score'];
                        dbQuery($db,
                            "UPDATE exam_answers SET self_correct=?, self_score=?, judged_at=? WHERE attempt_id=? AND question_id=?",
                            [$corr, $score, $nowDT, $aid, $qid]
                        );
                        if ($score !== null) $total += $score;
                    }
                    dbQuery($db, "UPDATE exam_attempts SET self_score_total=? WHERE id=?", [$total, $aid]);
                    $db->exec('COMMIT');
                } catch (Exception $e) {
                    @$db->exec('ROLLBACK');
                    jsonOut(false, "自评失败：" . $e->getMessage());
                }
                jsonOut(true, "已保存自评", ['attempt_id' => $aid, 'self_score_total' => $total]);
                break;

            // ---------- 我的 attempt 历史（B1+B2 共用） ----------
            case 'attempt_list_mine':
                if (!isLoggedIn()) jsonOut(false, "请先登录");
                $uid = getUid();
                $rows = dbFetchAll($db, "SELECT * FROM exam_attempts WHERE user_id=? ORDER BY id DESC LIMIT 200", [$uid]);
                $list = [];
                foreach ($rows as $r) {
                    $r['duration_minutes'] = (int)$r['duration_minutes'];
                    $r['paper_id'] = $r['paper_id'] ? (int)$r['paper_id'] : null;
                    $r['self_score_total'] = $r['self_score_total'] !== null ? (float)$r['self_score_total'] : null;
                    if ($r['paper_id']) {
                        $pname = dbFetchOne($db, "SELECT name FROM papers WHERE id=?", [$r['paper_id']]);
                        $r['paper_name'] = $pname ? $pname['name'] : '（已删除试卷）';
                    } else {
                        $r['paper_name'] = '自由刷题';
                        // 找出刷题用的科目（从首题 subject）
                        $sq = dbFetchOne($db,
                            "SELECT q.subject FROM exam_answers ea JOIN questions q ON q.id=ea.question_id WHERE ea.attempt_id=? LIMIT 1",
                            [(int)$r['id']]
                        );
                        $r['subject'] = $sq ? $sq['subject'] : '综合';
                    }
                    $cnt = dbFetchOne($db, "SELECT COUNT(*) AS c FROM exam_answers WHERE attempt_id=?", [(int)$r['id']]);
                    $r['question_count'] = (int)($cnt['c'] ?? 0);
                    $list[] = $r;
                }
                jsonOut(true, "", ['attempts' => $list]);
                break;

            // =====================================================
            // ============== P1-B2：自由刷题（学生） ==============
            // =====================================================

            // ---------- 有题的科目列表 ----------
            case 'practice_subjects':
                if (!isLoggedIn()) jsonOut(false, "请先登录");
                $rawLevel = trim((string)($_POST['education_level'] ?? $_GET['education_level'] ?? ''));
                if ($rawLevel === '') jsonOut(false, '请先选择学段');
                $level = validateEducationLevel($rawLevel);
                $rows = dbFetchAll($db, "SELECT DISTINCT subject FROM questions WHERE education_level=? ORDER BY subject ASC", [$level]);
                $subjects = array_map(function($r){ return $r['subject']; }, $rows);
                jsonOut(true, "", ['subjects' => $subjects, 'education_level' => $level]);
                break;

            // ---------- 开始自由刷题 ----------
            case 'practice_start':
                if (!isLoggedIn()) jsonOut(false, "请先登录");
                $uid = getUid();
                $rawEducationLevel = trim((string)($_POST['education_level'] ?? ''));
                if ($rawEducationLevel === '') jsonOut(false, '请先选择学段');
                $educationLevel = validateEducationLevel($rawEducationLevel);
                $subject = sanitizeInput($_POST['subject'] ?? '');
                $count   = (int)($_POST['count'] ?? 10);
                $dur     = (int)($_POST['duration_minutes'] ?? 0);
                $difficulty = (int)($_POST['difficulty'] ?? 0);
                // 指定题目（举一反三 / 课程联动练习）：最多 50 道，去重后练习
                $customIds = $_POST['question_ids'] ?? '';
                $customIdList = [];
                if ($customIds !== '' && $customIds !== null) {
                    $decoded = is_array($customIds) ? $customIds : json_decode((string)$customIds, true);
                    if (!is_array($decoded)) $decoded = explode(',', (string)$customIds);
                    foreach ($decoded as $v) {
                        $v = (int)$v;
                        if ($v > 0 && !in_array($v, $customIdList, true)) $customIdList[] = $v;
                    }
                    $customIdList = array_slice($customIdList, 0, 50);
                    if (!$customIdList) jsonOut(false, '指定题目列表无效');
                }

                if ($subject === '') jsonOut(false, "请选择科目");
                if ($count < 1 || $count > 50) jsonOut(false, "题目数量必须在1-50之间");
                if ($dur < 0) $dur = 0;
                if ($difficulty < 0 || $difficulty > 3) $difficulty = 0;

                if ($customIdList) {
                    $in = implode(',', array_fill(0, count($customIdList), '?'));
                    $rows = dbFetchAll($db,
                        "SELECT id FROM questions WHERE id IN ({$in}) AND education_level=? AND subject=?",
                        array_merge($customIdList, [$educationLevel, $subject])
                    );
                    if (!$rows) jsonOut(false, "指定的题目不存在或不属于该学段/科目");
                } elseif ($difficulty > 0) {
                    $rows = dbFetchAll($db,
                        "SELECT id FROM questions WHERE education_level=? AND subject=? AND difficulty=? ORDER BY RANDOM() LIMIT ?",
                        [$educationLevel, $subject, $difficulty, $count]
                    );
                } else {
                    $rows = dbFetchAll($db,
                        "SELECT id FROM questions WHERE education_level=? AND subject=? ORDER BY RANDOM() LIMIT ?",
                        [$educationLevel, $subject, $count]
                    );
                }
                if (!$rows) jsonOut(false, "该科目暂无题目");

                // 所有校验都通过后才占用配额；失败路径不扣次数
                platformQuotaGate((int)$uid, 'practice');
                $practiceQuota = platformQuotaInfo((int)$uid, 'practice');
                $practiceQuotaReserved = false;
                if (platformSetting('platform.quota_practice_mode', 'start') !== 'submit') {
                    if (!platformQuotaConsume((int)$uid, 'practice', !$practiceQuota['exempt'])) {
                        jsonOut(false, '今日刷题次数已用完，请明天再来或开通 VIP');
                    }
                    $practiceQuotaReserved = true;
                }

                try {
                    $db->exec('BEGIN');
                    dbQuery($db,
                        "INSERT INTO exam_attempts(attempt_type, paper_id, user_id, duration_minutes, status) VALUES('practice', NULL, ?, ?, 'in_progress')",
                        [$uid, $dur]
                    );
                    $aid = (int)$db->lastInsertRowID();
                    foreach ($rows as $r) {
                        dbQuery($db, "INSERT INTO exam_answers(attempt_id, question_id) VALUES(?, ?)", [$aid, (int)$r['id']]);
                    }
                    $db->exec('COMMIT');
                } catch (Exception $e) {
                    @$db->exec('ROLLBACK');
                    if ($practiceQuotaReserved) platformQuotaRefund((int)$uid, 'practice');
                    jsonOut(false, "开始失败：" . $e->getMessage());
                }
                platformStatsBump('practice_started');

                // 返回题目（不含 correct_answer）
                $ids = array_column($rows, 'id');
                $in = implode(',', array_fill(0, count($ids), '?'));
                // 保持抽题顺序（按 ids 数组顺序恢复）
                $qById = [];
                $idOrder = $ids;
                $qrows = dbFetchAll($db, "SELECT * FROM questions WHERE id IN ($in)", $ids);
                foreach ($qrows as $q) {
                    $q['options']    = $q['options'] ? json_decode($q['options'], true) : null;
                    $q['difficulty'] = (int)$q['difficulty'];
                    $q['points']     = (float)$q['points'];
                    $q = decorateQuestion($q);
                    unset($q['correct_answer'], $q['explanation']);
                    $qById[(int)$q['id']] = $q;
                }
                $questions = [];
                foreach ($idOrder as $id) {
                    if (isset($qById[(int)$id])) $questions[] = $qById[(int)$id];
                }
                jsonOut(true, "", [
                    'attempt_id' => $aid,
                    'attempt'    => examB_getAttemptRow($db, $aid),
                    'subject'    => $subject,
                    'questions'  => $questions,
                ]);
                break;

            // ---------- 自由刷题提交（复用 attempt_submit，兼容 B2 不限时时长） ----------
            case 'practice_submit':
                // 直接复用 attempt_submit（时长校验已覆盖 duration=0 的不限时场景）
                // 只是参数名与 attempt_submit 相同；这里做个薄壳
                $_POST['attempt_id'] = $_POST['attempt_id'] ?? '';
                $_POST['answers']    = $_POST['answers'] ?? '';
                $uid = null;
                if (!isLoggedIn()) jsonOut(false, "请先登录");
                $uid = getUid();
                $aid = (int)($_POST['attempt_id'] ?? 0);
                if ($aid <= 0) jsonOut(false, "参数错误");
                $att = dbFetchOne($db, "SELECT * FROM exam_attempts WHERE id=? AND user_id=?", [$aid, $uid]);
                if (!$att) jsonOut(false, "无权限或作答不存在");
                if ($att['attempt_type'] !== 'practice') jsonOut(false, "此作答非自由刷题，请走考试提交流程");
                if ($att['status'] === 'submitted') jsonOut(false, "已提交，不可重复提交");
                if (platformSetting('platform.quota_practice_mode', 'start') === 'submit') {
                    platformQuotaGate((int)$uid, 'practice');
                }

                $answersRaw = $_POST['answers'] ?? '';
                $answers = json_decode($answersRaw, true);
                if (!is_array($answers)) {
                    $answers = [];
                    foreach ($_POST as $k => $v) {
                        if (str_starts_with($k, 'answer_')) {
                            $qid = (int)substr($k, 7);
                            if ($qid > 0) $answers[] = ['question_id' => $qid, 'student_answer' => $v];
                        }
                    }
                }
                $allowedQuestionPoints = examB_attemptQuestionPoints($db, $att);
                $answerMap = [];
                foreach ($answers as $entry) {
                    if (!is_array($entry) || !isset($entry['question_id'])) continue;
                    $qid = (int)$entry['question_id'];
                    if (!array_key_exists($qid, $allowedQuestionPoints)) jsonOut(false, '提交中包含不属于本次作答的题目');
                    $sa = $entry['student_answer'] ?? '';
                    $answerMap[$qid] = is_array($sa) ? json_encode($sa, JSON_UNESCAPED_UNICODE) : (string)$sa;
                }
                // B2 时长校验：duration>0 才校验
                $duration = (int)$att['duration_minutes'];
                $overdue = false;
                if ($duration > 0) {
                    $start = strtotime($att['started_at']);
                    if ((time() - $start) > $duration * 60 + 60) $overdue = true;
                }

                try {
                    $db->exec('BEGIN');
                    $nowDT = gmdate('Y-m-d H:i:s');
                    foreach ($answerMap as $qid => $sa) {
                        dbQuery($db,
                            "UPDATE exam_answers SET student_answer=? WHERE attempt_id=? AND question_id=?",
                            [$sa, $aid, $qid]
                        );
                    }
                    dbQuery($db,
                        "UPDATE exam_attempts SET status='submitted', submitted_at=? WHERE id=?",
                        [$nowDT, $aid]
                    );
                    $db->exec('COMMIT');
                } catch (Exception $e) {
                    @$db->exec('ROLLBACK');
                    jsonOut(false, "提交失败：" . $e->getMessage());
                }

                // ★ 自动判题
                try {
                    examB_runAutoGrade($db, $aid);
                } catch (Exception $e) {}
                if (platformSetting('platform.quota_practice_mode', 'start') === 'submit') {
                    $submitQuota = platformQuotaInfo((int)$uid, 'practice');
                    if (!platformQuotaConsume((int)$uid, 'practice', !$submitQuota['exempt'])) {
                        error_log('practice submit quota race: user ' . $uid . ' over daily limit');
                    }
                }

                $msg = $overdue ? "已超时，系统强制提交" : "提交成功";
                jsonOut(true, $msg, ['attempt_id' => $aid, 'overdue' => $overdue]);
                break;

            // ---------- 自由刷题结果 / 自评（别名复用 attempt_result / attempt_self_grade） ----------
            case 'practice_result':
                // 直接复用 attempt_result 逻辑
                if (!isLoggedIn()) jsonOut(false, "请先登录");
                $uid = getUid();
                $aid = (int)($_POST['attempt_id'] ?? $_GET['attempt_id'] ?? 0);
                if ($aid <= 0) jsonOut(false, "参数错误");
                $att = dbFetchOne($db, "SELECT * FROM exam_attempts WHERE id=? AND user_id=?", [$aid, $uid]);
                if (!$att) jsonOut(false, "无权限或作答不存在");
                if ($att['attempt_type'] !== 'practice') jsonOut(false, "此作答不是自由刷题，请走考试结果流程");
                if ($att['status'] !== 'submitted') jsonOut(false, "尚未提交，请先完成作答");
                jsonOut(true, "", examB_buildResult($db, $aid, $uid, false));
                break;

            case 'practice_self_grade':
                // 与 attempt_self_grade 完全同构（attempt_type 由 attempt_id 自行判断）
                if (!isLoggedIn()) jsonOut(false, "请先登录");
                $uid = getUid();
                $aid = (int)($_POST['attempt_id'] ?? 0);
                if ($aid <= 0) jsonOut(false, "参数错误");
                $att = dbFetchOne($db, "SELECT * FROM exam_attempts WHERE id=? AND user_id=?", [$aid, $uid]);
                if (!$att) jsonOut(false, "无权限或作答不存在");
                if ($att['status'] !== 'submitted') jsonOut(false, "尚未提交，无法自评");
                $gradesRaw = $_POST['grades'] ?? '';
                $grades = json_decode($gradesRaw, true);
                if (!is_array($grades) || count($grades) === 0) jsonOut(false, "请提供自评数据");
                $nowDT = gmdate('Y-m-d H:i:s');
                $total = 0.0;
                $allowedQuestionPoints = examB_attemptQuestionPoints($db, $att);
                $gradeMap = [];
                foreach ($grades as $g) {
                    if (!is_array($g) || !isset($g['question_id'])) continue;
                    $qid = (int)$g['question_id'];
                    if (!array_key_exists($qid, $allowedQuestionPoints)) jsonOut(false, '自评中包含不属于本次作答的题目');
                    $corr = isset($g['self_correct']) ? (int)$g['self_correct'] : null;
                    $score = isset($g['self_score']) ? (float)$g['self_score'] : null;
                    if ($corr !== null && $corr !== 0 && $corr !== 1) $corr = null;
                    if ($score !== null && ($score < 0 || $score > $allowedQuestionPoints[$qid])) jsonOut(false, '自评分数超出题目分值');
                    $gradeMap[$qid] = ['correct' => $corr, 'score' => $score];
                }
                try {
                    $db->exec('BEGIN');
                    foreach ($gradeMap as $qid => $grade) {
                        $corr = $grade['correct'];
                        $score = $grade['score'];
                        dbQuery($db,
                            "UPDATE exam_answers SET self_correct=?, self_score=?, judged_at=? WHERE attempt_id=? AND question_id=?",
                            [$corr, $score, $nowDT, $aid, $qid]
                        );
                        if ($score !== null) $total += $score;
                    }
                    dbQuery($db, "UPDATE exam_attempts SET self_score_total=? WHERE id=?", [$total, $aid]);
                    $db->exec('COMMIT');
                } catch (Exception $e) {
                    @$db->exec('ROLLBACK');
                    jsonOut(false, "自评失败：" . $e->getMessage());
                }
                jsonOut(true, "已保存自评", ['attempt_id' => $aid, 'self_score_total' => $total]);
                break;

            // =====================================================
            // ============== P2-C：资料下载 ======================
            // =====================================================

            // ---------- 资料列表（登录即可；按 subject/category/keyword 过滤） ----------
            case 'material_list':
                if (!isLoggedIn()) jsonOut(false, "请先登录");
                $subject = sanitizeInput($_POST['subject'] ?? $_GET['subject'] ?? '');
                $keyword = sanitizeInput($_POST['keyword'] ?? $_GET['keyword'] ?? '');
                $educationLevel = validateEducationLevel($_POST['education_level'] ?? $_GET['education_level'] ?? '', '');
                $categoryId = isset($_POST['category_id']) ? (int)$_POST['category_id'] : (isset($_GET['category_id']) ? (int)$_GET['category_id'] : 0);
                $page = max(1, (int)($_POST['page'] ?? $_GET['page'] ?? 1));
                $pageSize = (int)($_POST['page_size'] ?? $_GET['page_size'] ?? 0);
                if ($pageSize <= 0) $pageSize = 0; // 0 表示不分页
                // 管理员在资料中心可选择"全部学段"查看所有资料（不再强制必须选具体学段）；
                // 若需限制学段仅用于筛选，空值即代表跨学段浏览。
                $where = ['1=1']; $args = [];
                if ($educationLevel !== '') { $where[] = 'education_level=?'; $args[] = $educationLevel; }
                if ($subject !== '') { $where[] = "subject=?"; $args[] = $subject; }
                if ($categoryId > 0) { $where[] = 'category_id=?'; $args[] = $categoryId; }
                if ($keyword !== '') { $where[] = "(filename LIKE ? OR description LIKE ?)"; $args[] = "%$keyword%"; $args[] = "%$keyword%"; }
                $wSql = implode(' AND ', $where);

                // 总数
                $totalRow = dbFetchOne($db, "SELECT COUNT(*) AS c FROM materials WHERE $wSql", $args);
                $total = (int)($totalRow['c'] ?? 0);

                $limitSql = ''; $limitArgs = [];
                if ($pageSize > 0) {
                    $offset = ($page - 1) * $pageSize;
                    $limitSql = " LIMIT ? OFFSET ?";
                    $limitArgs = [$pageSize, $offset];
                }

                $rows = dbFetchAll($db, "SELECT id, filename, file_size, mime_type, subject, description, uploaded_at, updated_at, downloads, education_level, category_id, access_level, remark, source_note, audit_status FROM materials WHERE $wSql ORDER BY id DESC{$limitSql}", array_merge($args, $limitArgs));
                // 科目选项跟随学段/分类过滤，避免选择高中后仍出现初中科目
                $subjectWhere = ["subject IS NOT NULL AND subject <> ''"];
                $subjectArgs = [];
                if ($educationLevel !== '') { $subjectWhere[] = 'education_level=?'; $subjectArgs[] = $educationLevel; }
                if ($categoryId > 0) { $subjectWhere[] = 'category_id=?'; $subjectArgs[] = $categoryId; }
                $subjects = dbFetchAll($db, 'SELECT DISTINCT subject FROM materials WHERE ' . implode(' AND ', $subjectWhere) . ' ORDER BY subject ASC', $subjectArgs);
                // 分类列表：如果选了学段就只返回该学段的分类
                $catWhere = ''; $catArgs = [];
                if ($educationLevel !== '') { $catWhere = 'WHERE education_level=?'; $catArgs[] = $educationLevel; }
                $categories = dbFetchAll($db, "SELECT id, name, education_level, sort_order FROM material_categories {$catWhere} ORDER BY sort_order ASC, id ASC", $catArgs);
                $materialAccess = platformMaterialAccessInfo((int)getUid(), ['access_level' => 'vip']);
                foreach ($rows as &$r) {
                    $r['file_size'] = (int)$r['file_size'];
                    $r['downloads'] = (int)$r['downloads'];
                    $r['access_level'] = ($r['access_level'] ?? 'free') === 'vip' ? 'vip' : 'free';
                    $r['needs_vip'] = $r['access_level'] === 'vip' && !$materialAccess['vip_active'] && !$materialAccess['is_admin'];
                    $r['can_download'] = !$r['needs_vip'] || $materialAccess['free_remaining'] > 0;
                    // 保持 UTC 字符串，由前端根据本地时区转换显示
                }
                unset($r);
                jsonOut(true, "", [
                    'materials' => $rows,
                    'subjects' => array_column($subjects, 'subject'),
                    'categories' => $categories,
                    'education_levels' => ['junior', 'senior'],
                    'can_upload' => isAdmin(),
                    'total' => $total,
                    'page' => $page,
                    'page_size' => $pageSize > 0 ? $pageSize : $total,
                    'access' => $materialAccess,
                ]);
                break;

            // ---------- 管理员上传 ----------
            case 'material_upload':
                if (!isLoggedIn()) jsonOut(false, "请先登录");
                requireContentPermission('material_manage');
                if (empty($_FILES['file'])) jsonOut(false, "请选择文件");
                $f = $_FILES['file'];
                if (!is_uploaded_file($f['tmp_name']) || $f['error'] !== UPLOAD_ERR_OK) {
                    jsonOut(false, "文件上传失败，错误码：" . ($f['error'] ?? 'unknown'));
                }
                // 50MB
                $max = 50 * 1024 * 1024;
                if ((int)$f['size'] > $max) jsonOut(false, "文件超过 50MB 上限");
                // 扩展名白名单（以实际上传文件为准，防止伪造）
                $allowedExts = ['pdf','doc','docx','txt','md','xls','xlsx','ppt','pptx','zip','rar','7z'];
                $archiveExts = ['zip','rar','7z'];  // 压缩包要自动解压
                $realName = (string)$f['name'];
                $ext = strtolower(pathinfo($realName, PATHINFO_EXTENSION));
                if (!in_array($ext, $allowedExts, true)) {
                    jsonOut(false, "不允许的扩展名：$ext。仅允许：" . implode('/', $allowedExts));
                }

                // ===== 压缩包走解压流程（两步：extract → 前端展示 → confirm 入库）=====
                if (in_array($ext, $archiveExts, true)) {
                    _material_extract_archive($f, $realName, $ext);  // 调顶级函数（内部 jsonOut exit）
                }
                // 显示文件名：优先用前端传入的 filename，否则用原始文件名
                $customName = trim((string)($_POST['filename'] ?? ''));
                $origName = $customName !== '' ? $customName : $realName;
                // 确保扩展名一致（安全：扩展名始终以实际上传文件为准）
                $origExt = strtolower(pathinfo($origName, PATHINFO_EXTENSION));
                if ($origExt !== $ext) {
                    $origName = preg_replace('/\.[^.]+$/', '', $origName) . '.' . $ext;
                }
                // MIME 粗略过滤（不强制，仅做参考）
                $mime = '';
                if (function_exists('finfo_open')) {
                    $finfo = @finfo_open(FILEINFO_MIME_TYPE);
                    if ($finfo) {
                        $mime = @finfo_file($finfo, $f['tmp_name']);
                        @finfo_close($finfo);
                    }
                }
                if (!$mime && function_exists('mime_content_type')) {
                    $mime = @mime_content_type($f['tmp_name']);
                }
                if (!$mime) {
                    $cmd = sprintf('file --mime-type -b %s', escapeshellarg($f['tmp_name']));
                    $mime = trim((string)@shell_exec($cmd));
                }

                $subject = sanitizeInput($_POST['subject'] ?? '');
                $desc    = sanitizeInput($_POST['description'] ?? '');
                $categoryId = (int)($_POST['category_id'] ?? 0);
                $rawEducationLevel = trim((string)($_POST['education_level'] ?? ''));
                if ($rawEducationLevel === '') jsonOut(false, '请选择所属学段');
                $educationLevel = validateEducationLevel($rawEducationLevel);

                // 安全存储文件名
                $matDir = __DIR__ . '/../../../materials';
                // 用 CSPRNG 而不是 uniqid：时间可预测，且更不容易撞名
                $stored = 'mat_' . bin2hex(random_bytes(16)) . '.' . $ext;
                $stored = preg_replace('/[^A-Za-z0-9._-]/', '', $stored);

                // ===== 所有资料统一走 bridge；PDF 成功加平台水印后才发布 =====
                [$fileB64, $sourceSha, $sourceSize] = _file_b64_sha($f['tmp_name']);
                $isPdf = $ext === 'pdf';
                $bridgeRes = _bridge_storage('/storage/store', [
                    'stored_name' => $stored,
                    'sha256' => $sourceSha,
                    'size' => $sourceSize,
                    'mime' => $mime,
                    'file_b64' => $fileB64,
                    'watermark_platform' => $isPdf,
                    'title' => $origName,
                ]);
                @unlink($f['tmp_name']);

                if (!$bridgeRes['ok']) {
                    $err = $bridgeRes['error'] ?: '家里云存储失败';
                    if (str_contains($err, 'worker offline')) jsonOut(false, "家里云存储未上线，请检查 bridge-client");
                    jsonOut(false, ($isPdf ? 'PDF 平台水印生成失败，原件未发布：' : '存储到家里云失败：') . $err);
                }

                $data = $bridgeRes['data'];
                $homeSourceSha = (string)($data['source_sha256'] ?? '');
                $finalSha = (string)($data['sha256'] ?? '');
                $finalSize = (int)($data['size'] ?? 0);
                $watermarkVersion = (int)($data['watermark_version'] ?? 0);
                if ($homeSourceSha === '' || !hash_equals($sourceSha, $homeSourceSha)) {
                    _bridge_storage('/storage/delete', ['stored_name' => $stored, 'storage_scope' => 'material']);
                    jsonOut(false, "源文件传输校验失败 (source={$sourceSha} home_source={$homeSourceSha})");
                }
                if ($finalSha === '' || $finalSize <= 0 || ($isPdf && $watermarkVersion !== 1)) {
                    _bridge_storage('/storage/delete', ['stored_name' => $stored, 'storage_scope' => 'material']);
                    jsonOut(false, '平台版文件校验失败，资料未入库');
                }

                $watermarkStatus = $isPdf ? 'ready' : 'not_applicable';
                dbQuery($db,
                    "INSERT INTO materials(filename, stored_name, file_path, file_size, mime_type, subject, description, uploaded_by, education_level, category_id, sha256, source_sha256, storage_node, revision, platform_watermark_version, platform_watermark_status, platform_watermarked_at, processing_error) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,1,?,?,CASE WHEN ?='ready' THEN CURRENT_TIMESTAMP ELSE NULL END,NULL)",
                    [$origName, $stored, '', $finalSize, $mime, $subject, $desc, getUid(), $educationLevel, $categoryId > 0 ? $categoryId : null, $finalSha, $sourceSha, 'home', $isPdf ? 1 : null, $watermarkStatus, $watermarkStatus]
                );
                $newId = (int)$db->lastInsertRowID();
                publicOverviewCacheInvalidate();
                notifyRootsOnContentUpload('内容管理员上传了新资料', '「' . $origName . '」已上传，请抽空确认内容与分类。', $newId);
                jsonOut(true, "上传成功（家里云存储）", [
                    'material_id' => $newId, 'filename' => $origName,
                    'size' => $finalSize, 'source_sha256' => $sourceSha,
                    'sha256' => $finalSha, 'watermark_version' => $watermarkVersion,
                    'education_level' => $educationLevel,
                ]);
                break;

            // ---------- 压缩包解压入口（独立上传走此 case, material_upload 里也调同函数）----------
            case 'material_extract':
                requireContentPermission('material_manage');
                if (empty($_FILES['file']) || $_FILES['file']['error'] !== UPLOAD_ERR_OK) jsonOut(false, '请上传压缩包');
                $f = $_FILES['file'];
                $ext = strtolower(pathinfo((string)$f['name'], PATHINFO_EXTENSION));
                if (!in_array($ext, ['zip','rar','7z'], true)) jsonOut(false, '仅支持 zip/rar/7z');
                _material_extract_archive($f, (string)$f['name'], $ext);  // 内部 jsonOut exit
                break;

            // ---------- 批量确认入库（前端展示后调此接口）----------
            case 'material_batch_confirm':
                requireContentPermission('material_manage');
                $token = trim((string)($_POST['token'] ?? ''));
                if ($token === '' || !preg_match('/^ext_[a-f0-9]{16}$/', $token)) jsonOut(false, 'token 无效');
                $tmpDir = __DIR__ . '/../../../materials/tmp_extract/' . $token;
                if (!is_dir($tmpDir)) jsonOut(false, '临时目录已过期，请重新上传');

                $meta = json_decode(@file_get_contents($tmpDir . '/.meta') ?: '', true);
                $items = json_decode($_POST['items'] ?? '[]', true);
                if (!is_array($items) || !count($items)) jsonOut(false, '没有选中任何文件');

                $matDir = __DIR__ . '/../../../materials';
                $okExt = ['pdf','doc','docx','txt','md','xls','xlsx','ppt','pptx','jpg','jpeg','png','gif','webp','bmp'];
                $uploadedBy = getUid();
                $successCount = 0;
                $errors = [];

                foreach ($items as $idx => $it) {
                    $filename = sanitizeInput((string)($it['filename'] ?? ''));
                    if ($filename === '' || preg_match('/[\/\\\\]/', $filename)) { $errors[] = "第 $idx 项文件名非法"; continue; }
                    $src = $tmpDir . '/' . $filename;
                    if (!is_file($src)) { $errors[] = "文件丢失: $filename"; continue; }
                    $ext = strtolower(pathinfo($filename, PATHINFO_EXTENSION));
                    if (!in_array($ext, $okExt, true)) { $errors[] = "扩展名不支持: $filename"; continue; }

                    $level = validateEducationLevel($it['education_level'] ?? 'junior');
                    $subject = sanitizeInput($it['subject'] ?? '');
                    $categoryId = (int)($it['category_id'] ?? 0);
                    $desc = sanitizeInput($it['description'] ?? '');

                    $mime = '';
                    if (function_exists('finfo_open')) {
                        $finfo = @finfo_open(FILEINFO_MIME_TYPE);
                        if ($finfo) { $mime = @finfo_file($finfo, $src); @finfo_close($finfo); }
                    }

                    $stored = 'mat_' . bin2hex(random_bytes(8)) . '.' . $ext;
                    $stored = preg_replace('/[^A-Za-z0-9._-]/', '', $stored);
                    try {
                        [$fileB64, $sourceSha, $sourceSize] = _file_b64_sha($src);
                    } catch (Throwable $e) {
                        $errors[] = "读取失败: $filename ({$e->getMessage()})";
                        continue;
                    }
                    $isPdf = $ext === 'pdf';
                    $bridgeRes = _bridge_storage('/storage/store', [
                        'stored_name' => $stored, 'sha256' => $sourceSha,
                        'size' => $sourceSize, 'mime' => $mime, 'file_b64' => $fileB64,
                        'watermark_platform' => $isPdf, 'title' => $filename,
                    ]);
                    if (!$bridgeRes['ok']) {
                        $errors[] = ($isPdf ? "PDF 水印失败" : "远端存储失败") . ": $filename ({$bridgeRes['error']})";
                        continue;
                    }
                    $data = $bridgeRes['data'];
                    $homeSourceSha = (string)($data['source_sha256'] ?? '');
                    $finalSha = (string)($data['sha256'] ?? '');
                    $finalSize = (int)($data['size'] ?? 0);
                    $watermarkVersion = (int)($data['watermark_version'] ?? 0);
                    if ($homeSourceSha === '' || !hash_equals($sourceSha, $homeSourceSha) || $finalSha === '' || $finalSize <= 0 || ($isPdf && $watermarkVersion !== 1)) {
                        _bridge_storage('/storage/delete', ['stored_name' => $stored, 'storage_scope' => 'material']);
                        $errors[] = "远端校验失败: $filename";
                        continue;
                    }
                    $watermarkStatus = $isPdf ? 'ready' : 'not_applicable';
                    try {
                        dbQuery($db,
                            "INSERT INTO materials(filename, stored_name, file_path, file_size, mime_type, subject, description, uploaded_by, education_level, category_id, sha256, source_sha256, storage_node, revision, platform_watermark_version, platform_watermark_status, platform_watermarked_at, processing_error) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,1,?,?,CASE WHEN ?='ready' THEN CURRENT_TIMESTAMP ELSE NULL END,NULL)",
                            [$filename, $stored, '', $finalSize, $mime, $subject, $desc, $uploadedBy, $level, $categoryId > 0 ? $categoryId : null, $finalSha, $sourceSha, 'home', $isPdf ? 1 : null, $watermarkStatus, $watermarkStatus]
                        );
                        @unlink($src);
                        $successCount++;
                    } catch (Throwable $e) {
                        _bridge_storage('/storage/delete', ['stored_name' => $stored, 'storage_scope' => 'material']);
                        $errors[] = "入库失败: $filename ({$e->getMessage()})";
                    }
                }

                // 成功项已删除；失败项连同元数据保留，便于修正后重试
                $remaining = array_values(array_filter(glob($tmpDir . '/*') ?: [], function($path) {
                    return is_file($path) && basename($path) !== '.meta';
                }));
                if (!$remaining) {
                    @unlink($tmpDir . '/.meta');
                    @rmdir($tmpDir);
                }

                // 顺便清其他过期的 tmp_extract 目录（>24h）
                foreach (glob(__DIR__ . '/../../../materials/tmp_extract/*/.meta') as $mf) {
                    $m = json_decode(@file_get_contents($mf) ?: '', true);
                    if (isset($m['created']) && time() - (int)$m['created'] > 86400) {
                        $oldDir = dirname($mf);
                        foreach (glob($oldDir . '/*') as $og) @unlink($og);
                        @rmdir($oldDir);
                    }
                }

                if ($successCount > 0) {
                    publicOverviewCacheInvalidate();
                    notifyRootsOnContentUpload('内容管理员批量上传了资料', "本次批量入库 $successCount 个文件，请抽空确认。", 0);
                }
                jsonOut(true, "批量入库完成：成功 $successCount 个" . ($errors ? '，' . count($errors) . ' 个跳过' : ''), [
                    'success_count' => $successCount,
                    'errors' => $errors,
                ]);
                break;

            // ---------- 管理员编辑资料元数据 ----------
            case 'material_update':
                requireContentPermission('material_manage');
                $id = (int)($_POST['id'] ?? 0);
                if ($id <= 0) jsonOut(false, '参数错误');
                if (!dbFetchOne($db, 'SELECT id FROM materials WHERE id=?', [$id])) jsonOut(false, '资料不存在');
                $filename = trim((string)($_POST['filename'] ?? ''));
                $subject = sanitizeInput($_POST['subject'] ?? '');
                $desc = sanitizeInput($_POST['description'] ?? '');
                $categoryId = (int)($_POST['category_id'] ?? 0);
                $rawEducationLevel = trim((string)($_POST['education_level'] ?? ''));
                if ($rawEducationLevel === '') jsonOut(false, '请选择所属学段');
                $educationLevel = validateEducationLevel($rawEducationLevel);
                if ($filename === '') jsonOut(false, '文件名不能为空');
                dbQuery($db, 'UPDATE materials SET filename=?, subject=?, description=?, education_level=?, category_id=?, updated_at=CURRENT_TIMESTAMP WHERE id=?', [$filename, $subject, $desc, $educationLevel, $categoryId > 0 ? $categoryId : null, $id]);
                publicOverviewCacheInvalidate();
                jsonOut(true, '资料信息已更新');
                break;

            // ---------- 管理员删除 ----------
            case 'material_delete':
                if (!isLoggedIn()) jsonOut(false, "请先登录");
                requireContentPermission('material_manage');
                $id = (int)($_POST['id'] ?? 0);
                if ($id <= 0) jsonOut(false, "参数错误");
                $mat = dbFetchOne($db, "SELECT * FROM materials WHERE id=?", [$id]);
                if (!$mat) jsonOut(false, "资料不存在");
                $absPath = __DIR__ . '/../../../' . trim(str_replace('/', DIRECTORY_SEPARATOR, $mat['file_path']), '\\/');
                try {
                    $db->exec('BEGIN');
                    dbQuery($db, "DELETE FROM materials WHERE id=?", [$id]);
                    if (file_exists($absPath)) @unlink($absPath);
                    $db->exec('COMMIT');
                } catch (Exception $e) {
                    @$db->exec('ROLLBACK');
                    jsonOut(false, "删除失败：" . $e->getMessage());
                }
                publicOverviewCacheInvalidate();
                jsonOut(true, "已删除");
                break;

            // ---------- 资料分类列表 ----------
            case 'material_category_list':
                if (!isLoggedIn()) jsonOut(false, "请先登录");
                $educationLevel = validateEducationLevel($_POST['education_level'] ?? $_GET['education_level'] ?? '', '');
                $where = []; $args = [];
                if ($educationLevel !== '') { $where[] = 'education_level=?'; $args[] = $educationLevel; }
                $wSql = $where ? ('WHERE ' . implode(' AND ', $where)) : '';
                $rows = dbFetchAll($db, "SELECT id, name, education_level, sort_order FROM material_categories {$wSql} ORDER BY sort_order ASC, id ASC", $args);
                foreach ($rows as &$r) {
                    $r['id'] = (int)$r['id'];
                    $r['sort_order'] = (int)$r['sort_order'];
                    // 每个分类下的资料数量
                    $cnt = dbFetchOne($db, "SELECT COUNT(*) AS c FROM materials WHERE category_id=?", [$r['id']]);
                    $r['material_count'] = (int)($cnt['c'] ?? 0);
                }
                unset($r);
                jsonOut(true, "", ['categories' => $rows]);
                break;

            // ---------- 资料分类新增 ----------
            case 'material_category_add':
                if (!isLoggedIn()) jsonOut(false, "请先登录");
                requireContentPermission('material_manage');
                $name = trim(preg_replace('/\s+/u', ' ', (string)($_POST['name'] ?? '')));
                $educationLevel = validateEducationLevel($_POST['education_level'] ?? 'junior');
                $sortOrder = (int)($_POST['sort_order'] ?? 0);
                if ($name === '') jsonOut(false, "分类名称不能为空");
                // 同一学段内名称不能重复（DB UNIQUE 索引兜底，这里提前给出友好提示）
                $exist = dbFetchOne($db, "SELECT id FROM material_categories WHERE name=? AND education_level=?", [$name, $educationLevel]);
                if ($exist) jsonOut(false, "该学段下已有同名分类");
                try {
                    dbQuery($db, "INSERT INTO material_categories(name, education_level, sort_order) VALUES(?,?,?)", [$name, $educationLevel, $sortOrder]);
                } catch (Exception $e) {
                    if (stripos($e->getMessage(), 'UNIQUE constraint') !== false) {
                        jsonOut(false, "该学段下已有同名分类");
                    }
                    throw $e;
                }
                jsonOut(true, "分类已创建", ['id' => (int)$db->lastInsertRowID()]);
                break;

            // ---------- 资料分类编辑 ----------
            case 'material_category_update':
                if (!isLoggedIn()) jsonOut(false, "请先登录");
                requireContentPermission('material_manage');
                $id = (int)($_POST['id'] ?? 0);
                $name = trim(preg_replace('/\s+/u', ' ', (string)($_POST['name'] ?? '')));
                $sortOrder = (int)($_POST['sort_order'] ?? 0);
                if ($id <= 0) jsonOut(false, "参数错误");
                if ($name === '') jsonOut(false, "分类名称不能为空");
                $cat = dbFetchOne($db, "SELECT * FROM material_categories WHERE id=?", [$id]);
                if (!$cat) jsonOut(false, "分类不存在");
                // 检查重名
                $exist = dbFetchOne($db, "SELECT id FROM material_categories WHERE name=? AND education_level=? AND id<>?", [$name, $cat['education_level'], $id]);
                if ($exist) jsonOut(false, "该学段下已有同名分类");
                try {
                    dbQuery($db, "UPDATE material_categories SET name=?, sort_order=? WHERE id=?", [$name, $sortOrder, $id]);
                } catch (Exception $e) {
                    if (stripos($e->getMessage(), 'UNIQUE constraint') !== false) {
                        jsonOut(false, "该学段下已有同名分类");
                    }
                    throw $e;
                }
                jsonOut(true, "分类已更新");
                break;

            // ---------- 资料分类删除 ----------
            case 'material_category_delete':
                if (!isLoggedIn()) jsonOut(false, "请先登录");
                requireContentPermission('material_manage');
                $id = (int)($_POST['id'] ?? 0);
                if ($id <= 0) jsonOut(false, "参数错误");
                $cat = dbFetchOne($db, "SELECT * FROM material_categories WHERE id=?", [$id]);
                if (!$cat) jsonOut(false, "分类不存在");
                // 有资料的分类不能删
                $cnt = (int)dbFetchOne($db, "SELECT COUNT(*) AS c FROM materials WHERE category_id=?", [$id])['c'];
                if ($cnt > 0) jsonOut(false, "该分类下还有 {$cnt} 份资料，无法删除");
                dbQuery($db, "DELETE FROM material_categories WHERE id=?", [$id]);
                jsonOut(true, "分类已删除");
                break;

            // ---------- 资料需求反馈：用户提交 ----------
            case 'material_request_submit':
                if (!isLoggedIn()) jsonOut(false, "请先登录");
                $uid = (int)getUid();
                $title = trim(strip_tags((string)($_POST['title'] ?? '')));
                $content = trim(strip_tags((string)($_POST['content'] ?? '')));
                $educationLevel = validateEducationLevel($_POST['education_level'] ?? '', '');
                $subject = trim(strip_tags((string)($_POST['subject'] ?? '')));
                $contact = trim(strip_tags((string)($_POST['contact'] ?? '')));
                if ($content === '' || mb_strlen($content, 'UTF-8') < 2) jsonOut(false, '需求描述至少 2 个字符');
                if (mb_strlen($content, 'UTF-8') > 500) jsonOut(false, '需求描述不能超过 500 个字符');
                if (mb_strlen($title, 'UTF-8') > 50) jsonOut(false, '标题不能超过 50 个字符');
                if (mb_strlen($subject, 'UTF-8') > 30) jsonOut(false, '科目不能超过 30 个字符');
                if (mb_strlen($contact, 'UTF-8') > 50) jsonOut(false, '联系方式不能超过 50 个字符');
                if (preg_match('/[\x00-\x1F\x7F]/u', $content)) jsonOut(false, '内容包含非法字符');
                $user = currentUser();
                [$dayStart, $dayEnd] = chinaTodayUtcBounds();
                try {
                    $db->exec('BEGIN IMMEDIATE');
                    if (!$user || !in_array($user['role'], ['root', 'content_admin'], true)) {
                        $count = (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM material_requests WHERE user_id=? AND created_at>=? AND created_at<?', [$uid, $dayStart, $dayEnd])['c'] ?? 0);
                        if ($count >= 5) {
                            $db->exec('ROLLBACK');
                            jsonOut(false, '每位用户每天最多提交 5 条资料需求，请明天再试');
                        }
                    }
                    dbQuery($db,
                        'INSERT INTO material_requests(user_id, title, content, education_level, subject, contact) VALUES(?,?,?,?,?,?)',
                        [$uid, $title, $content, $educationLevel, $subject, $contact]
                    );
                    $newId = (int)$db->lastInsertRowID();
                    $db->exec('COMMIT');
                } catch (Throwable $e) {
                    try { $db->exec('ROLLBACK'); } catch (Throwable $ignored) {}
                    jsonOut(false, '提交失败：' . $e->getMessage());
                }
                jsonOut(true, '需求已提交，我们会尽快处理', ['id' => $newId]);
                break;

            // ---------- 资料需求反馈：我的列表 ----------
            case 'material_request_list_mine':
                if (!isLoggedIn()) jsonOut(false, "请先登录");
                $uid = (int)getUid();
                $page = max(1, (int)($_POST['page'] ?? $_GET['page'] ?? 1));
                $size = max(1, min(50, (int)($_POST['page_size'] ?? $_GET['page_size'] ?? 20)));
                $total = (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM material_requests WHERE user_id=?', [$uid])['c'] ?? 0);
                $items = dbFetchAll($db,
                    'SELECT id, title, content, education_level, subject, contact, status, admin_note, handled_at, created_at, updated_at FROM material_requests WHERE user_id=? ORDER BY id DESC LIMIT ? OFFSET ?',
                    [$uid, $size, ($page - 1) * $size]
                );
                foreach ($items as &$item) {
                    foreach (['created_at', 'updated_at', 'handled_at'] as $field) if ($item[$field] !== null) $item[$field] = formatDbUtcTimestamp($item[$field]);
                }
                unset($item);
                jsonOut(true, '', ['items' => $items, 'pagination' => ['page' => $page, 'page_size' => $size, 'total' => $total]]);
                break;

            // ---------- 资料需求反馈：管理员列表 ----------
            case 'admin_material_request_list':
                $adminUid = requireContentPermission('material_manage');
                $page = max(1, (int)($_POST['page'] ?? 1));
                $size = max(1, min(100, (int)($_POST['page_size'] ?? 20)));
                $status = trim((string)($_POST['status'] ?? ''));
                $keyword = trim((string)($_POST['keyword'] ?? ''));
                $educationLevel = validateEducationLevel($_POST['education_level'] ?? '', '');
                $where = ['1=1']; $args = [];
                if (in_array($status, ['pending', 'processing', 'fulfilled', 'rejected'], true)) { $where[] = 'r.status=?'; $args[] = $status; }
                if ($educationLevel !== '') { $where[] = 'r.education_level=?'; $args[] = $educationLevel; }
                if ($keyword !== '') {
                    $where[] = '(r.title LIKE ? OR r.content LIKE ? OR r.subject LIKE ? OR u.username LIKE ?)';
                    $like = '%' . $keyword . '%';
                    array_push($args, $like, $like, $like, $like);
                }
                $whereSql = implode(' AND ', $where);
                $total = (int)(dbFetchOne($db, "SELECT COUNT(*) AS c FROM material_requests r JOIN users u ON u.id=r.user_id WHERE $whereSql", $args)['c'] ?? 0);
                $items = dbFetchAll($db,
                    "SELECT r.id, r.user_id, u.username, r.title, r.content, r.education_level, r.subject, r.contact, r.status, r.admin_note, r.handled_by, r.handled_at, r.created_at, r.updated_at
                     FROM material_requests r LEFT JOIN users u ON u.id=r.user_id
                     WHERE $whereSql ORDER BY r.id DESC LIMIT ? OFFSET ?",
                    array_merge($args, [$size, ($page - 1) * $size])
                );
                foreach ($items as &$item) {
                    foreach (['created_at', 'updated_at', 'handled_at'] as $field) if ($item[$field] !== null) $item[$field] = formatDbUtcTimestamp($item[$field]);
                }
                unset($item);
                log_admin_action('list_material_requests', $adminUid);
                jsonOut(true, '', ['items' => $items, 'pagination' => ['page' => $page, 'page_size' => $size, 'total' => $total]]);
                break;

            // ---------- 资料需求反馈：管理员处理 ----------
            case 'admin_material_request_update':
                $adminUid = requireContentPermission('material_manage');
                $id = (int)($_POST['id'] ?? 0);
                $action = trim((string)($_POST['request_action'] ?? ''));
                $note = trim(strip_tags((string)($_POST['admin_note'] ?? '')));
                if ($id <= 0 || mb_strlen($note, 'UTF-8') > 500) jsonOut(false, '参数无效或备注过长');
                $req = dbFetchOne($db, 'SELECT id, status FROM material_requests WHERE id=?', [$id]);
                if (!$req) jsonOut(false, '需求不存在');
                $status = $req['status'];
                switch ($action) {
                    case 'fulfill':
                        $status = 'fulfilled';
                        dbQuery($db,
                            'UPDATE material_requests SET status=?, admin_note=?, handled_by=?, handled_at=CURRENT_TIMESTAMP, updated_at=CURRENT_TIMESTAMP WHERE id=?',
                            [$status, $note, $adminUid, $id]
                        );
                        break;
                    case 'reject':
                        $status = 'rejected';
                        dbQuery($db,
                            'UPDATE material_requests SET status=?, admin_note=?, handled_by=?, handled_at=CURRENT_TIMESTAMP, updated_at=CURRENT_TIMESTAMP WHERE id=?',
                            [$status, $note, $adminUid, $id]
                        );
                        break;
                    case 'processing':
                        $status = 'processing';
                        dbQuery($db,
                            'UPDATE material_requests SET status=?, admin_note=?, handled_by=?, handled_at=CURRENT_TIMESTAMP, updated_at=CURRENT_TIMESTAMP WHERE id=?',
                            [$status, $note, $adminUid, $id]
                        );
                        break;
                    case 'reopen':
                        $status = 'pending';
                        dbQuery($db,
                            'UPDATE material_requests SET status=?, handled_by=NULL, handled_at=NULL, updated_at=CURRENT_TIMESTAMP WHERE id=?',
                            [$status, $id]
                        );
                        break;
                    default:
                        jsonOut(false, '操作无效');
                }
                log_admin_action('update_material_request_' . $action, $id);
                jsonOut(true, '状态已更新');
                break;

            // ---------- 申请下载 token（登录即可；一次性；5 分钟有效） ----------
            case 'material_get_token':
                if (!isLoggedIn()) jsonOut(false, "请先登录");
                platformQuotaGate((int)getUid(), 'download');
                $id = (int)($_POST['id'] ?? 0);
                if ($id <= 0) jsonOut(false, "参数错误");
                $mat = dbFetchOne($db, "SELECT * FROM materials WHERE id=?", [$id]);
                if (!$mat) jsonOut(false, "资料不存在");
                $uid = (int)getUid();
                $access = platformMaterialAccessInfo($uid, $mat);
                if (!$access['allowed']) {
                    jsonOut(false, "该资料为 VIP 资料，免费份数已用完，开通 VIP 后可下载", ['access' => $access]);
                }
                $user = dbFetchOne($db, "SELECT id, username FROM users WHERE id=?", [$uid]);
                if (!$user || trim((string)$user['username']) === '') jsonOut(false, '无法读取当前用户身份，请重新登录');
                $username = (string)$user['username'];
                $isPdf = strtolower(pathinfo((string)$mat['filename'], PATHINFO_EXTENSION)) === 'pdf'
                    || strtolower((string)($mat['mime_type'] ?? '')) === 'application/pdf';
                $variantName = '';
                $variantSha = '';
                if ($isPdf) {
                    if (($mat['storage_node'] ?? '') !== 'home'
                        || ($mat['platform_watermark_status'] ?? '') !== 'ready'
                        || (int)($mat['platform_watermark_version'] ?? 0) !== 1) {
                        jsonOut(false, '该 PDF 尚未完成平台水印处理，暂不可下载');
                    }
                    $revision = max(1, (int)($mat['revision'] ?? 1));
                    $identityHash = hash('sha256', $id . '|' . $revision . '|' . $uid . '|' . $username);
                    $expectedVariant = 'matv_' . substr($identityHash, 0, 40) . '.pdf';
                    $variant = dbFetchOne($db,
                        'SELECT variant_name, sha256, file_size FROM material_download_variants WHERE material_id=? AND user_id=? AND username=? AND material_revision=?',
                        [$id, $uid, $username, $revision]
                    );
                    if ($variant) {
                        // 校验已有专属文件；连接类错误（status=0）时信任数据库记录，避免把临时网络抖动
                        // 误判为“文件失效”而反复重新渲染
                        $inspect = _bridge_storage('/storage/inspect', [
                            'stored_name' => $variant['variant_name'], 'storage_scope' => 'variant',
                        ], 2, 30);
                        $inspectData = $inspect['data'];
                        $sizeOk = (int)($inspectData['size'] ?? 0) === (int)$variant['file_size'];
                        $shaOk = hash_equals((string)$variant['sha256'], (string)($inspectData['sha256'] ?? ''));
                        if (($inspect['ok'] && $sizeOk && $shaOk) || (int)$inspect['status'] === 0) {
                            $variantName = (string)$variant['variant_name'];
                            $variantSha = (string)$variant['sha256'];
                        }
                    }
                    if ($variantName === '') {
                        // 并发防护：同一用户对同一资料只允许一个渲染任务，其余请求等待复用结果
                        $lockFile = sys_get_temp_dir() . '/ss_variant_' . substr($identityHash, 0, 24) . '.lock';
                        $lk = @fopen($lockFile, 'c');
                        $locked = $lk ? flock($lk, LOCK_EX | LOCK_NB) : false;
                        if (!$locked) {
                            // 已有请求在渲染：最多等 30 秒复用其结果
                            for ($w = 0; $w < 30; $w++) {
                                sleep(1);
                                $again = dbFetchOne($db,
                                    'SELECT variant_name, sha256, file_size FROM material_download_variants WHERE material_id=? AND user_id=? AND username=? AND material_revision=?',
                                    [$id, $uid, $username, $revision]);
                                if ($again && (string)$again['variant_name'] === $expectedVariant) {
                                    $variantName = (string)$again['variant_name'];
                                    $variantSha = (string)$again['sha256'];
                                    break;
                                }
                            }
                            if ($lk) fclose($lk);
                            if ($variantName === '') {
                                jsonOut(false, '专属水印文件正在生成中，请稍候几秒后重试');
                            }
                        } else {
                            $variantName = $expectedVariant;
                            // 传输层错误重试 1 次（每次渲染可能耗时较久，不做多次重复渲染）
                            $variantRes = _bridge_storage('/storage/prepare-variant', [
                                'stored_name' => $mat['stored_name'], 'variant_name' => $variantName,
                                'username' => $username, 'user_id' => $uid,
                            ], 1, 190);
                            if (!$variantRes['ok']) {
                                flock($lk, LOCK_UN);
                                fclose($lk);
                                $reason = $variantRes['error'] ?: ($variantRes['status'] === 0 ? '存储桥连接超时' : '存储后端不可用');
                                jsonOut(false, "服务端准备专属水印文件失败：{$reason}。请稍后重试，若连续失败请联系管理员。");
                            }
                            $variantData = $variantRes['data'];
                            $variantSha = (string)($variantData['sha256'] ?? '');
                            $variantSize = (int)($variantData['size'] ?? 0);
                            if ($variantSha === '' || $variantSize <= 0 || ($variantData['variant_name'] ?? '') !== $variantName) {
                                flock($lk, LOCK_UN);
                                fclose($lk);
                                jsonOut(false, '服务端专属水印文件校验失败，请稍后重试');
                            }
                            dbQuery($db,
                                "INSERT INTO material_download_variants(material_id,user_id,username,material_revision,variant_name,sha256,file_size) VALUES(?,?,?,?,?,?,?) ON CONFLICT(material_id,user_id,username,material_revision) DO UPDATE SET variant_name=excluded.variant_name,sha256=excluded.sha256,file_size=excluded.file_size,updated_at=CURRENT_TIMESTAMP",
                                [$id, $uid, $username, $revision, $variantName, $variantSha, $variantSize]
                            );
                            flock($lk, LOCK_UN);
                            fclose($lk);
                        }
                    }
                }
                if (!isset($_SESSION['download_tokens']) || !is_array($_SESSION['download_tokens'])) {
                    $_SESSION['download_tokens'] = [];
                }
                // 清理过期 token
                $now = time();
                foreach ($_SESSION['download_tokens'] as $t => $info) {
                    if ($info['expires'] < $now) unset($_SESSION['download_tokens'][$t]);
                }
                $token = bin2hex(random_bytes(16));
                $_SESSION['download_tokens'][$token] = [
                    'material_id' => (int)$mat['id'],
                    'filename' => $mat['filename'],
                    'stored_name' => $mat['stored_name'],
                    'file_path' => $mat['file_path'],
                    'is_pdf' => $isPdf,
                    'variant_name' => $variantName,
                    'variant_sha256' => $variantSha,
                    'username' => $username,
                    'expires' => $now + 300, // 5 分钟
                    'uid' => $uid,
                    'access_level' => (string)($mat['access_level'] ?? 'free'),
                ];
                jsonOut(true, "", ['download_token' => $token]);
                break;

            // ---------- 下载直链（GET 携带 token；一次性消耗；过期失效） ----------
            case 'material_download':
                // GET 直链：用 $_GET 取
                $token = (string)($_GET['token'] ?? $_POST['token'] ?? '');
                if ($token === '' || !isset($_SESSION['download_tokens']) || !isset($_SESSION['download_tokens'][$token])) {
                    http_response_code(403);
                    $http_status = 403;
                    $title = '下载链接已失效';
                    $message = '您的下载链接无效或已过期，请返回资料中心重新获取。';
                    include __DIR__ . '/../../error.php';
                    exit;
                }
                $info = $_SESSION['download_tokens'][$token];
                if (!is_array($info) || ($info['expires'] ?? 0) < time()) {
                    unset($_SESSION['download_tokens'][$token]);
                    http_response_code(410);
                    $http_status = 410;
                    $title = '下载链接已过期';
                    $message = '您的下载链接已过期，请返回资料中心重新获取。';
                    include __DIR__ . '/../../error.php';
                    exit;
                }
                if (!isLoggedIn() || getUid() !== (int)($info['uid'] ?? 0)) {
                    http_response_code(403);
                    $http_status = 403;
                    $title = '下载链接不属于您';
                    $message = '当前登录用户与下载链接不匹配，请重新登录后在资料中心获取。';
                    include __DIR__ . '/../../error.php';
                    exit;
                }
                $tokenUser = dbFetchOne($db, 'SELECT username FROM users WHERE id=?', [(int)getUid()]);
                if (!$tokenUser || !hash_equals((string)($info['username'] ?? ''), (string)$tokenUser['username'])) {
                    unset($_SESSION['download_tokens'][$token]);
                    http_response_code(409);
                    $http_status = 409;
                    $title = '用户身份已变化';
                    $message = '用户名已变化，请返回资料中心重新生成专属水印文件。';
                    include __DIR__ . '/../../error.php';
                    exit;
                }
                $quotaInfo = platformQuotaInfo((int)getUid(), 'download');
                if (!$quotaInfo['exempt'] && (int)$quotaInfo['remaining'] <= 0) {
                    http_response_code(429);
                    $http_status = 429;
                    $title = '今日下载次数已用完';
                    $message = '普通用户每日下载有限额，明天再来或开通 VIP 享受更多次数。';
                    include __DIR__ . '/../../error.php';
                    exit;
                }
                // ★ token 不一次性消费 — 留 5 分钟宽限让 iOS Safari 重试/预检
                // unset($_SESSION['download_tokens'][$token]);  // 之前注释掉, 改为过期自动清理

                // ===== 先查 DB 拿到 stored_name + sha256 =====
                $mid = (int)($info['material_id'] ?? 0);
                $storedName = (string)($info['stored_name'] ?? '');
                $expectedSha = '';
                $node = '';
                if ($mid > 0) {
                    $row = dbFetchOne($db, "SELECT stored_name, sha256, storage_node FROM materials WHERE id=?", [$mid]);
                    if ($row) {
                        $storedName = $row['stored_name'];
                        $expectedSha = $row['sha256'] ?? '';
                        $node = $row['storage_node'] ?? '';
                    }
                }
                if ($storedName === '') {
                    http_response_code(404);
                    include __DIR__ . '/../../error.php';
                    exit;
                }

                $isPdf = !empty($info['is_pdf']);
                if ($isPdf) {
                    $storedName = (string)($info['variant_name'] ?? '');
                    $expectedSha = (string)($info['variant_sha256'] ?? '');
                    if ($storedName === '' || $expectedSha === '') {
                        http_response_code(409);
                        $title = '专属水印文件未就绪';
                        $message = '请返回资料中心重新获取下载链接。';
                        include __DIR__ . '/../../error.php';
                        exit;
                    }
                }

                // 非 PDF 保留历史本地兼容；PDF 只允许从 variant scope 获取
                $matDir = __DIR__ . '/../../../materials';
                $localAbs = $matDir . DIRECTORY_SEPARATOR . $storedName;
                $useLocal = !$isPdf && ($node === '' || $node === 'local') && is_file($localAbs);
                $filename = (string)($info['filename'] ?? 'download');

                // 下载时再校验一次 VIP/免费份数，防止先生成多个 token 再一起下载
                $accessNow = platformMaterialAccessInfo((int)getUid(), ['access_level' => (string)($info['access_level'] ?? 'free')]);
                if (!$accessNow['allowed']) {
                    http_response_code(403);
                    $http_status = 403;
                    $title = 'VIP 资料';
                    $message = '免费份数已用完，开通 VIP 后可下载该资料。';
                    include __DIR__ . '/../../error.php';
                    exit;
                }

                // 到这里文件/专属水印已就绪，才真正消耗今日下载额度与免费份数
                if (!platformQuotaConsume((int)getUid(), 'download', !$quotaInfo['exempt'])) {
                    http_response_code(429);
                    $http_status = 429;
                    $title = '今日下载次数已用完';
                    $message = '普通用户每日下载有限额，明天再来或开通 VIP 享受更多次数。';
                    include __DIR__ . '/../../error.php';
                    exit;
                }
                platformStatsBump('material_downloaded');
                if ($accessNow['needs_vip']) {
                    platformMaterialRecordAccess((int)getUid(), (int)($info['material_id'] ?? 0), 'free');
                }

                if (!$useLocal) {
                    // 流式直传：边从桥读边发给用户，不落地 tmp，立即开始下载
                    if ($mid > 0) {
                        dbQuery($db, "UPDATE materials SET downloads = COALESCE(downloads,0) + 1 WHERE id=?", [$mid]);
                    }
                    $sentSize = null; $sentSha = null;
                    $okStream = _bridge_storage_stream([
                        'stored_name' => $storedName,
                        'storage_scope' => $isPdf ? 'variant' : 'material',
                    ], $filename, $sentSize, $sentSha);
                    if (!$okStream && (int)$sentSize === 0) {
                        // 尚未输出任何字节，可安全报错
                        http_response_code(502);
                        $http_status = 502;
                        $title = '存储后端暂不可用';
                        $message = '家里云存储暂不可用或文件不存在，请稍后重试。';
                        include __DIR__ . '/../../error.php';
                    }
                    exit;
                }

                // 本地路径：保留原样输出
                $contentLen = filesize($localAbs);
                if ($mid > 0) {
                    dbQuery($db, "UPDATE materials SET downloads = COALESCE(downloads,0) + 1 WHERE id=?", [$mid]);
                }
                header('Content-Type: application/octet-stream');
                header('Accept-Ranges: bytes');
                header('X-Content-Type-Options: nosniff');
                header('Content-Length: ' . $contentLen);
                if (preg_match('/MSIE|Trident|Edge/i', $_SERVER['HTTP_USER_AGENT'] ?? '')) {
                    header('Content-Disposition: attachment; filename="' . rawurlencode($filename) . '"');
                } else {
                    header('Content-Disposition: attachment; filename="' . str_replace('"', '', $filename) . '"; filename*=UTF-8\'\'' . rawurlencode($filename));
                }
                header('Cache-Control: no-store, no-cache, must-revalidate');
                header('Pragma: no-cache');
                $fh = fopen($localAbs, 'rb');
                if ($fh) {
                    while (!feof($fh)) { echo fread($fh, 65536); if (connection_status() !== 0) break; }
                    fclose($fh);
                }
                exit;

            // ==================== 知识点学习（学生端） ====================
            case 'knowledge_filter_options': knowledgeActionFilterOptions($db); break;
            case 'knowledge_list':           knowledgeActionList($db); break;
            case 'knowledge_detail':         knowledgeActionDetail($db); break;
            case 'knowledge_submit_answer':  knowledgeActionSubmitAnswer($db); break;
            case 'knowledge_wrong_questions': knowledgeActionWrongQuestions($db); break;
            case 'wrong_book_add':      wrongBookAdd($db); break;
            case 'wrong_book_add_all':  wrongBookAddAll($db); break;
            case 'wrong_book_list':     wrongBookList($db); break;
            case 'wrong_book_remove':   wrongBookRemove($db); break;
            case 'knowledge_explanation_list':   knowledgeActionExplanationList($db); break;
            case 'knowledge_explanation_submit': knowledgeActionExplanationSubmit($db); break;
            case 'knowledge_my_explanations':    knowledgeActionMyExplanations($db); break;
            case 'knowledge_upload_media':       knowledgeActionUploadMedia($db); break;
            case 'knowledge_media':              knowledgeActionMediaStream($db); break;
            case 'knowledge_media_ticket':       knowledgeActionMediaTicket($db); break;

            // ==================== 知识点学习（内容管理员） ====================
            case 'admin_knowledge_list':   adminKnowledgeActionList($db); break;
            case 'admin_knowledge_get':    adminKnowledgeActionGet($db); break;
            case 'admin_knowledge_save':   adminKnowledgeActionSave($db); break;
            case 'admin_knowledge_publish': adminKnowledgeActionPublish($db); break;
            case 'admin_knowledge_explanation_list':   adminKnowledgeActionExplanationList($db); break;
            case 'admin_knowledge_explanation_review': adminKnowledgeActionExplanationReview($db); break;

            // ==================== 默认 ====================
            default:
                jsonOut(false, "未知操作");
        }
    } catch (Throwable $e) {
        // 详细信息只进日志；普通用户看到通用提示，管理员保留可排查的摘要
        error_log('action ' . (string)($action ?? '') . ' failed: ' . $e->getMessage() . ' at ' . $e->getFile() . ':' . $e->getLine());
        $detail = isAdmin() ? '：' . $e->getMessage() : '';
        jsonOut(false, '服务器异常，请稍后重试' . $detail);
    }
    exit;
}

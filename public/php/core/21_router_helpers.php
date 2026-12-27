<?php
/**
 * 路由辅助函数：存储桥、压缩包解压、滑动验证码、可写目录检查。
 * 从 20_action_router.php 抽离，由 api.php 在分派入口之前加载。
 * 注意：__DIR__ 层级与原 modules/ 目录一致，相对路径无需调整。
 */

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

    /** 文件 → base64 + SHA256 */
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

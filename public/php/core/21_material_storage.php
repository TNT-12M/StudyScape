<?php
// ===================== 家里云存储 bridge 辅助函数（唯一实现）=====================
// bridge HTTP 接口走 localhost:1201 (Python asyncio HTTP server)
//
// 本文件从 modules/20_action_router.php 原样抽出，目的：让 `api.php`（站内 session 通道）
// 与 `question-api.php`（外部 Bearer 通道）共用同一套存储链路，避免两份实现漂移。
// 加载位置：api.php 与 question-api.php 都在各自业务模块之前 require 本文件。
// 保留 function_exists 守卫：即使某个入口漏掉 require（或有旧脚本自行加载 router），
// 也不会出现「重复声明致命错误」，只会退回 router 内的历史行为。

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

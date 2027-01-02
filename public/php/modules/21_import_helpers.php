<?php
// =====================================================
// ============== 特殊题库导入辅助函数 =================
// =====================================================
function specialImportJobDirectory(): string {
    return dirname(__DIR__) . '/runtime/special-import-jobs';
}

function specialImportJobPath(string $jobId): string {
    if (!preg_match('/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i', $jobId)) {
        throw new InvalidArgumentException('导入任务 ID 无效');
    }
    return specialImportJobDirectory() . '/' . strtolower($jobId) . '.json';
}

function specialImportCleanupJobs(): void {
    $dir = specialImportJobDirectory();
    if (!is_dir($dir) && !@mkdir($dir, 0750, true) && !is_dir($dir)) {
        throw new RuntimeException('导入进度目录创建失败');
    }
    $expiresAt = time() - 86400;
    foreach (glob($dir . '/*.json') ?: [] as $path) {
        if ((int)@filemtime($path) < $expiresAt) @unlink($path);
    }
}

function specialImportWriteJob(string $jobId, array $state): array {
    $path = specialImportJobPath($jobId);
    $dir = dirname($path);
    if (!is_dir($dir) && !@mkdir($dir, 0750, true) && !is_dir($dir)) {
        throw new RuntimeException('导入进度目录创建失败');
    }
    $defaults = [
        'owner_id' => 0, 'status' => 'running', 'stage' => 'initializing',
        'question_total' => 0, 'questions_processed' => 0, 'inserted' => 0,
        'skipped' => 0, 'errors' => 0, 'image_total' => 0,
        'images_processed' => 0, 'images_downloaded' => 0, 'images_reused' => 0,
        'images_failed' => 0, 'percent' => 0, 'message' => '正在初始化导入任务',
        'error_details' => [], 'updated_at' => date('c'),
    ];
    $current = [];
    if (is_file($path)) {
        $decoded = json_decode((string)@file_get_contents($path), true);
        if (is_array($decoded)) $current = $decoded;
    }
    $next = array_merge($defaults, $current, $state, ['updated_at' => date('c')]);
    $json = json_encode($next, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if ($json === false) throw new RuntimeException('导入进度序列化失败');
    $tmp = @tempnam($dir, '.special-import-');
    if ($tmp === false || @file_put_contents($tmp, $json, LOCK_EX) === false || !@rename($tmp, $path)) {
        if ($tmp !== false) @unlink($tmp);
        throw new RuntimeException('导入进度写入失败');
    }
    @chmod($path, 0640);
    return $next;
}

function specialImportReadJob(string $jobId): ?array {
    $path = specialImportJobPath($jobId);
    if (!is_file($path)) return null;
    $state = json_decode((string)@file_get_contents($path), true);
    return is_array($state) ? $state : null;
}

function specialQuestionIsPublicIp(string $ip): bool {
    return filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE) !== false;
}

function specialQuestionResolveHost(string $host): array {
    static $cache = [];
    if (array_key_exists($host, $cache)) return $cache[$host];
    if (filter_var($host, FILTER_VALIDATE_IP)) {
        return $cache[$host] = specialQuestionIsPublicIp($host) ? [$host] : [];
    }
    $ips = [];
    $canAlarm = function_exists('pcntl_async_signals') && function_exists('pcntl_signal') && function_exists('pcntl_alarm');
    if ($canAlarm) {
        pcntl_async_signals(true);
        pcntl_signal(SIGALRM, static function (): void { throw new RuntimeException('图片域名解析超时'); });
        pcntl_alarm(3);
    }
    try {
        if (function_exists('dns_get_record')) {
            $records = @dns_get_record($host, DNS_A | DNS_AAAA) ?: [];
            foreach ($records as $record) {
                $ip = $record['ip'] ?? ($record['ipv6'] ?? '');
                if ($ip !== '') $ips[] = $ip;
            }
        }
        if (!$ips) {
            $ip = @gethostbyname($host);
            if ($ip !== $host) $ips[] = $ip;
        }
    } finally {
        if ($canAlarm) {
            pcntl_alarm(0);
            pcntl_signal(SIGALRM, SIG_DFL);
        }
    }
    $ips = array_values(array_unique($ips));
    foreach ($ips as $ip) {
        if (!specialQuestionIsPublicIp($ip)) return $cache[$host] = [];
    }
    return $cache[$host] = $ips;
}

function specialQuestionValidateImageUrl(string $url): array {
    $url = html_entity_decode(trim($url), ENT_QUOTES | ENT_HTML5, 'UTF-8');
    $parts = parse_url($url);
    if (!$parts || strtolower((string)($parts['scheme'] ?? '')) !== 'https' || empty($parts['host']) || isset($parts['user']) || isset($parts['pass'])) {
        throw new RuntimeException('图片地址必须是公开 HTTPS URL');
    }
    $host = strtolower(rtrim((string)$parts['host'], '.'));
    if ((int)($parts['port'] ?? 443) !== 443) throw new RuntimeException('图片地址仅允许 HTTPS 标准端口');
    $ips = specialQuestionResolveHost($host);
    if (!$ips) throw new RuntimeException('图片域名无法解析到公网地址');
    return [$url, $host, $ips[0]];
}

function specialQuestionSaveDownloadedImage(string $tmp, string $targetDir): array {
    $info = @getimagesize($tmp);
    $mime = strtolower((string)($info['mime'] ?? ''));
    $allowed = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/gif' => 'gif', 'image/webp' => 'webp'];
    if (!$info || !isset($allowed[$mime]) || (int)$info[0] < 1 || (int)$info[1] < 1 || ((int)$info[0] * (int)$info[1]) > 40000000) {
        @unlink($tmp);
        throw new RuntimeException('下载内容不是有效图片或图片尺寸过大');
    }
    if (!is_dir($targetDir) && !@mkdir($targetDir, 0755, true) && !is_dir($targetDir)) {
        @unlink($tmp);
        throw new RuntimeException('题目图片目录创建失败');
    }
    $hash = hash_file('sha256', $tmp);
    $target = $targetDir . '/' . $hash . '.' . $allowed[$mime];
    if (is_file($target)) {
        @unlink($tmp);
        return ['path' => $target, 'created' => false];
    }
    $saved = false;
    if ($mime !== 'image/gif' && function_exists('imagecreatefromstring')) {
        $raw = @file_get_contents($tmp);
        $src = $raw !== false ? @imagecreatefromstring($raw) : false;
        if ($src) {
            $width = imagesx($src); $height = imagesy($src);
            $scale = min(1, 1800 / max($width, $height));
            $newWidth = max(1, (int)round($width * $scale));
            $newHeight = max(1, (int)round($height * $scale));
            $canvas = imagecreatetruecolor($newWidth, $newHeight);
            if ($mime === 'image/png' || $mime === 'image/webp') {
                imagealphablending($canvas, false); imagesavealpha($canvas, true);
                imagefill($canvas, 0, 0, imagecolorallocatealpha($canvas, 0, 0, 0, 127));
            }
            imagecopyresampled($canvas, $src, 0, 0, 0, 0, $newWidth, $newHeight, $width, $height);
            if ($mime === 'image/jpeg' && function_exists('imagejpeg')) $saved = @imagejpeg($canvas, $target, 84);
            elseif ($mime === 'image/png' && function_exists('imagepng')) $saved = @imagepng($canvas, $target, 7);
            elseif ($mime === 'image/webp' && function_exists('imagewebp')) $saved = @imagewebp($canvas, $target, 84);
            imagedestroy($canvas); imagedestroy($src);
        }
    }
    if (!$saved) $saved = @rename($tmp, $target);
    if (is_file($tmp)) @unlink($tmp);
    if (!$saved || !is_file($target)) throw new RuntimeException('题目图片保存失败');
    return ['path' => $target, 'created' => true];
}

function specialQuestionDownloadImages(array $urls, string $targetDir, int $concurrency = 4, ?callable $progressCallback = null): array {
    $urls = array_values(array_unique(array_filter(array_map('trim', $urls))));
    $concurrency = max(1, min(4, $concurrency));
    $results = []; $errors = []; $queue = [];
    $report = static function (string $url, string $status, ?array $saved = null, string $error = '') use ($progressCallback): void {
        if ($progressCallback !== null) $progressCallback($url, $status, $saved, $error);
    };
    foreach ($urls as $url) {
        try {
            [$normalizedUrl, $host, $ip] = specialQuestionValidateImageUrl($url);
            $queue[] = ['key' => $url, 'url' => $normalizedUrl, 'host' => $host, 'ip' => $ip];
        } catch (Throwable $error) {
            $errors[$url] = $error->getMessage();
            $report($url, 'failed', null, $error->getMessage());
        }
    }
    if (!$queue) return ['results' => $results, 'errors' => $errors];
    $multi = curl_multi_init();
    if (defined('CURLMOPT_MAX_TOTAL_CONNECTIONS')) curl_multi_setopt($multi, CURLMOPT_MAX_TOTAL_CONNECTIONS, $concurrency);
    if (defined('CURLMOPT_MAX_HOST_CONNECTIONS')) curl_multi_setopt($multi, CURLMOPT_MAX_HOST_CONNECTIONS, 2);
    while ($queue) {
        $batch = array_splice($queue, 0, $concurrency);
        $states = [];
        foreach ($batch as $item) {
            $tmp = tempnam(sys_get_temp_dir(), 'sqimg_');
            $fh = $tmp !== false ? @fopen($tmp, 'w+b') : false;
            if (!$fh) {
                if ($tmp !== false) @unlink($tmp);
                $errors[$item['key']] = '无法创建图片临时文件';
                $report($item['key'], 'failed', null, $errors[$item['key']]);
                continue;
            }
            $state = (object)['item' => $item, 'tmp' => $tmp, 'fh' => $fh, 'size' => 0, 'limit' => 8 * 1024 * 1024];
            $ch = curl_init($item['url']);
            curl_setopt_array($ch, [
                CURLOPT_FOLLOWLOCATION => false, CURLOPT_CONNECTTIMEOUT => 5, CURLOPT_TIMEOUT => 20,
                CURLOPT_USERAGENT => 'StudyScape-Question-Importer/1.0', CURLOPT_SSL_VERIFYPEER => true,
                CURLOPT_SSL_VERIFYHOST => 2, CURLOPT_PROTOCOLS => CURLPROTO_HTTPS,
                CURLOPT_RESOLVE => ["{$item['host']}:443:{$item['ip']}"],
                CURLOPT_WRITEFUNCTION => static function ($curl, string $chunk) use ($state): int {
                    $length = strlen($chunk);
                    if ($state->size + $length > $state->limit) return 0;
                    $written = fwrite($state->fh, $chunk);
                    if ($written === false) return 0;
                    $state->size += $written;
                    return $written;
                },
            ]);
            $states[] = [$ch, $state];
            curl_multi_add_handle($multi, $ch);
        }
        $status = CURLM_OK;
        do {
            $status = curl_multi_exec($multi, $running);
            if ($running) curl_multi_select($multi, 1.0);
        } while ($running && $status === CURLM_OK);
        foreach ($states as [$ch, $state]) {
            $httpStatus = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
            $curlError = curl_error($ch);
            curl_multi_remove_handle($multi, $ch); curl_close($ch); fclose($state->fh);
            $key = $state->item['key'];
            if ($status !== CURLM_OK || $curlError !== '' || $httpStatus < 200 || $httpStatus >= 300 || $state->size < 1) {
                @unlink($state->tmp);
                $errors[$key] = $state->size >= $state->limit ? '图片超过 8MB 限制' : ('图片下载失败' . ($curlError ? "：{$curlError}" : "（HTTP {$httpStatus}）"));
                $report($key, 'failed', null, $errors[$key]);
                continue;
            }
            try {
                $results[$key] = specialQuestionSaveDownloadedImage($state->tmp, $targetDir);
                $report($key, $results[$key]['created'] ? 'downloaded' : 'reused', $results[$key]);
            } catch (Throwable $error) {
                $errors[$key] = $error->getMessage();
                $report($key, 'failed', null, $error->getMessage());
            }
        }
        if ($queue) usleep(100000);
    }
    curl_multi_close($multi);
    return ['results' => $results, 'errors' => $errors];
}


function specialQuestionType(array $question): string {
    $options = $question['options'] ?? [];
    $answer = $question['answer'] ?? '';
    $answerText = is_array($answer) ? implode('', array_map('strval', $answer)) : trim((string)$answer);
    if (is_array($options) && count($options) > 0) {
        if (preg_match('/^[A-Z]$/i', $answerText)) return 'single';
        if (preg_match('/^[A-Z]{2,}$/i', str_replace([',', '、', ' '], '', $answerText))) return 'multiple';
        return 'single';
    }
    $text = (string)($question['stem_text'] ?? '');
    $typeId = (string)($question['question_type_id'] ?? '');
    if ($typeId === '600108' || preg_match('/填空|默写|补写|按原文/', $text)) return 'fill';
    if (preg_match('/^判断题[：:]/u', trim($text))) return 'judge';
    return 'short';
}

function specialQuestionNormalizeOptions($options): array {
    if (!is_array($options)) return [];
    $result = [];
    foreach ($options as $key => $value) {
        if (is_array($value)) $value = $value['content'] ?? ($value['text'] ?? '');
        $value = trim((string)$value);
        if ($value === '') continue;
        if (!is_int($key) && !preg_match('/^[A-Z][\.、]\s*/u', $value)) $value = strtoupper((string)$key) . '. ' . $value;
        $result[] = $value;
    }
    return $result;
}

function specialQuestionExtractImageUrls(string $html): array {
    $urls = [];
    if (preg_match_all('/<img\b[^>]*\bsrc\s*=\s*(["\'])(.*?)\1/isu', $html, $matches)) {
        $urls = array_merge($urls, $matches[2]);
    }
    if (preg_match_all('/\[图片\s*[:：]\s*`?(https:\/\/[^\s`<>"\'\]）】]+)/iu', $html, $matches)) {
        $urls = array_merge($urls, $matches[1]);
    }
    return array_values(array_unique(array_filter(array_map('trim', $urls))));
}

function specialQuestionReplaceImages(string $html, array $imageCache): string {
    $failed = '（图片加载失败）';
    $html = preg_replace_callback('/<img\b[^>]*\bsrc\s*=\s*(["\'])(https:\/\/.*?)\1[^>]*>/isu', static function (array $match) use ($imageCache, $failed): string {
        $url = html_entity_decode(trim($match[2]), ENT_QUOTES | ENT_HTML5, 'UTF-8');
        if (!isset($imageCache[$url])) return $failed;
        return '<img src="' . htmlspecialchars($imageCache[$url], ENT_QUOTES | ENT_HTML5, 'UTF-8') . '" style="max-width:100%;height:auto;">';
    }, $html) ?? $html;
    return preg_replace_callback('/\[图片\s*[:：]\s*`?(https:\/\/[^\s`<>"\'\]）】]+)`?\s*\]?`?/iu', static function (array $match) use ($imageCache, $failed): string {
        $url = html_entity_decode(trim($match[1]), ENT_QUOTES | ENT_HTML5, 'UTF-8');
        if (!isset($imageCache[$url])) return $failed;
        return '<img src="' . htmlspecialchars($imageCache[$url], ENT_QUOTES | ENT_HTML5, 'UTF-8') . '" style="max-width:100%;height:auto;">';
    }, $html) ?? $html;
}

// =====================================================
// ============== 批量导入辅助函数 =====================
// =====================================================
// 兼容 import_exam.json 结构：
//   {试卷名称, 第I卷选择题: {题目列表:[{题号,题干,选项:{A:..}, 答案}]},
//    第II卷非选择题:{题目列表:[{题号,题干,分值,小问:[{小问序号,问题,参考答案}]}]}}
// 也支持扁平数组：[{subject, question_type, content, options, correct_answer, explanation, ...}]
function importExtractQuestions(array $data, string $subject, array &$questions, string $educationLevel = ''): void {
    // 模式0a：PaperCutter-VL 包装格式（{match_key, paper_name, subject, education_level, questions: [...]}）
    if (isset($data['questions']) && is_array($data['questions'])) {
        // 从包装层提取科目（覆盖"综合"默认值）
        if (!empty($data['subject']) && ($subject === '' || $subject === '综合')) {
            $subject = trim($data['subject']);
        }
        // 从包装层提取学段 (覆盖空)
        if ($educationLevel === '' && !empty($data['education_level'])) {
            $educationLevel = trim($data['education_level']);
        }
        $data = $data['questions'];
    }
    // 模式0b：PaperCutter-VL 扁平格式（含 question_id/question_content/question_options/question_images 等）
    if (pcvl_isPaperCutterVL($data)) {
        $pcvlSubject = $subject !== '' ? $subject : pcvl_detectSubject($data);
        $pcvlLevel = $educationLevel !== '' ? $educationLevel : pcvl_detectLevel($data);
        pcvlConvertPaperCutterVL($data, $pcvlSubject, $questions, $pcvlLevel);
        return;
    }
    // 模式1：扁平数组（每条已是标准结构）
    if (isset($data[0]) && is_array($data[0]) && (isset($data[0]['content']) || isset($data[0]['题干']))) {
        foreach ($data as $q) {
            $questions[] = importNormalizeFlat($q, $subject);
        }
        return;
    }
    // 模式2：按"卷"分组（import_exam.json 标准结构）
    foreach ($data as $key => $section) {
        if (!is_array($section) || !isset($section['题目列表'])) continue;
        if (!is_string($key)) continue;
        $isChoice    = str_contains($key, '选择');
        $isNonChoice = str_contains($key, '非选择') || str_contains($key, '主观') || str_contains($key, '填空') || str_contains($key, '简答');
        $defaultPts  = $section['小题分值'] ?? 2;
        $list = $section['题目列表'];
        foreach ($list as $q) {
            if (isset($q['小问'])) {
                // 非选择题：每个小问拆为独立题目
                importBuildNonChoice($q, $subject, $questions);
            } elseif ($isChoice || isset($q['选项'])) {
                $questions[] = importBuildChoice($q, $subject, (float)$defaultPts);
            } elseif ($isNonChoice) {
                importBuildNonChoice($q, $subject, $questions);
            }
        }
    }
}

function importNormalizeFlat(array $q, string $subject): array {
    $type = $q['question_type'] ?? ($q['题型'] ?? 'single');
    $options = $q['options'] ?? ($q['选项'] ?? null);
    if (is_array($options) && !isset($options[0])) {
        // 关联数组 {A:..,B:..} → 索引数组 ['A. ..','B. ..']
        $arr = [];
        foreach ($options as $k => $v) { $arr[] = strtoupper($k) . '. ' . $v; }
        $options = $arr;
    }
    $answer = $q['correct_answer'] ?? ($q['answer'] ?? ($q['答案'] ?? ($q['参考答案'] ?? '')));
    if (is_array($options) && is_string($answer) && strlen($answer) > 0) {
        $letter = strtoupper(trim($answer));
        // 若只填了字母，扩展为 "A. 选项内容"
        if (strlen($letter) === 1 && preg_match('/^[A-Z]$/', $letter)) {
            foreach ($options as $opt) {
                if (str_starts_with($opt, $letter . '.')) { $answer = $opt; break; }
            }
        }
    }
    return [
        'subject'        => normalizeSubject($q['subject'] ?? $subject),
        'question_type'  => $type,
        'category'       => $q['category'] ?? $type,
        'education_level'=> $q['education_level'] ?? 'junior',
        'content'        => $q['content'] ?? ($q['题干'] ?? ''),
        'options'        => $options,
        'correct_answer' => $answer,
        'explanation'    => $q['explanation'] ?? ($q['resolve'] ?? ($q['解析'] ?? null)),
        'difficulty'     => importEstimateDifficulty($q['content'] ?? ($q['题干'] ?? '')),
        'points'         => (float)($q['points'] ?? 1.0)
    ];
}

function importBuildChoice(array $q, string $subject, float $defaultPts): array {
    $rawOptions = $q['选项'] ?? [];
    $letters    = array_keys($rawOptions);
    $count      = count($rawOptions);
    if ($count === 2)       $type = 'judge';
    elseif ($count === 4)  $type = 'single';
    else                   $type = 'multiple';
    $optionArray = [];
    foreach ($rawOptions as $letter => $text) {
        $optionArray[] = strtoupper($letter) . '. ' . $text;
    }
    $answerLetter = strtoupper($q['答案'] ?? '');
    $correctText  = $answerLetter;
    foreach ($rawOptions as $letter => $text) {
        if (strtoupper($letter) === $answerLetter) {
            $correctText = strtoupper($letter) . '. ' . $text;
            break;
        }
    }
    return [
        'subject'        => $subject,
        'question_type'  => $type,
        'category'       => $q['category'] ?? $type,
        'education_level'=> $q['education_level'] ?? 'junior',
        'content'        => $q['题干'] ?? '',
        'options'        => $optionArray,
        'correct_answer' => $correctText,
        'explanation'    => $q['解析'] ?? null,
        'difficulty'     => importEstimateDifficulty($q['题干'] ?? ''),
        'points'         => (float)($q['分值'] ?? $defaultPts)
    ];
}

function importBuildNonChoice(array $q, string $subject, array &$questions): void {
    $background   = $q['题干'] ?? '';
    $totalPoints  = (float)($q['分值'] ?? 5);
    $subQuestions = $q['小问'] ?? [];
    $count        = count($subQuestions);
    $perSub       = $count > 0 ? round($totalPoints / $count, 1) : $totalPoints;
    foreach ($subQuestions as $sub) {
        $qText = $sub['问题'] ?? '';
        $ref   = $sub['参考答案'] ?? '';
        $subNo = $sub['小问序号'] ?? '';
        $content = $background;
        if ($subNo !== '') $content .= "\n\n" . $subNo . ' ';
        $content .= $qText;
        $questions[] = [
            'subject'        => $subject,
            'question_type'  => 'fill',
            'category'       => 'fill',
            'education_level'=> $q['education_level'] ?? 'junior',
            'content'        => $content,
            'options'        => null,
            'correct_answer' => $ref,
            'explanation'    => $ref,
            'difficulty'     => importEstimateDifficulty($background . $qText),
            'points'         => $perSub
        ];
    }
    // 没有小问结构，整题作为一道填空
    if (empty($subQuestions)) {
        $ref = $q['参考答案'] ?? ($q['答案'] ?? '');
        $questions[] = [
            'subject'        => $subject,
            'question_type'  => 'fill',
            'content'        => $background,
            'options'        => null,
            'correct_answer' => $ref,
            'explanation'    => $ref,
            'difficulty'     => importEstimateDifficulty($background),
            'points'         => $totalPoints
        ];
    }
}

function importEstimateDifficulty(string $text): int {
    $len = mb_strlen($text);
    if ($len < 50)  return 1;
    if ($len < 150) return 2;
    if ($len < 300) return 3;
    if ($len < 500) return 4;
    return 5;
}


// =====================================================
// ======== P1-B 模块：公共帮助函数 ====================
// =====================================================

/**
 * 学生端加载 questions：统一处理 options JSON、去掉 correct_answer / explanation
 * 输入 $links: [[question_id, sort_order, points], ...]
 */
function examB_loadQuestionsForStudent($db, array $links): array {
    $ids = array_filter(array_column($links, 'question_id'));
    if (!$ids) return [];
    $in = implode(',', array_fill(0, count($ids), '?'));
    $qrows = dbFetchAll($db, "SELECT * FROM questions WHERE id IN ($in)", $ids);
    $byId = [];
    foreach ($qrows as $q) {
        $q['options']    = $q['options'] ? json_decode($q['options'], true) : null;
        $q['difficulty'] = (int)$q['difficulty'];
        $q['points']     = (float)$q['points'];
        // 答题中：永不返回 correct_answer / explanation
        unset($q['correct_answer'], $q['explanation']);
        $byId[(int)$q['id']] = $q;
    }
    $result = [];
    foreach ($links as $link) {
        $qid = (int)($link['question_id'] ?? 0);
        if (!isset($byId[$qid])) continue;
        $item = $byId[$qid];
        if (isset($link['points'])) $item['paper_points'] = (float)$link['points'];
        $result[] = $item;
    }
    return $result;
}

/**
 * 学生端加载 questions：**带正确答案**（仅用于结果页）
 */
function examB_loadQuestionsWithAnswer($db, array $qids): array {
    $ids = array_values(array_filter(array_map('intval', $qids)));
    if (!$ids) return [];
    $in = implode(',', array_fill(0, count($ids), '?'));
    $qrows = dbFetchAll($db, "SELECT * FROM questions WHERE id IN ($in)", $ids);
    $byId = [];
    foreach ($qrows as $q) {
        $q['options']        = $q['options'] ? json_decode($q['options'], true) : null;
        $q['difficulty']     = (int)$q['difficulty'];
        $q['points']         = (float)$q['points'];
        $q['correct_answer'] = $q['correct_answer'] ?? '';
        $byId[(int)$q['id']] = $q;
    }
    $out = [];
    foreach ($ids as $id) { if (isset($byId[$id])) $out[] = $byId[$id]; }
    return $out;
}

function examB_sanitizePaper($paper): ?array {
    if (!$paper) return null;
    $paper['duration_minutes'] = (int)$paper['duration_minutes'];
    $paper['is_published'] = (int)$paper['is_published'];
    $paper['created_by'] = $paper['created_by'] ? (int)$paper['created_by'] : null;
    return $paper;
}

function examB_getAttemptRow($db, int $aid): ?array {
    $r = dbFetchOne($db, "SELECT * FROM exam_attempts WHERE id=?", [$aid]);
    if (!$r) return null;
    $r['duration_minutes'] = (int)$r['duration_minutes'];
    $r['paper_id'] = $r['paper_id'] ? (int)$r['paper_id'] : null;
    $r['self_score_total'] = $r['self_score_total'] !== null ? (float)$r['self_score_total'] : null;
    return $r;
}

/**
 * 返回本次作答允许出现的题目及其最高自评分值。
 * 这张白名单同时用于提交答案和自评，避免客户端伪造题号或分数。
 */
/**
 * 自动判题：对比 student_answer vs correct_answer
 *
 * 返回 [auto_correct, auto_score, 'graded'|'skipped'|'invalid']：
 *   auto_correct: 1=对, 0=错, null=无法判
 *   auto_score:   该题自动判分 (points 或 0)
 *   status:       graded=已判, skipped=主观题跳过, invalid=缺答案/缺作答
 *
 * 可自动判的题型:
 *   single (单选) — student_answer='A' vs correct_answer='A'
 *   multiple (多选) — 排序后 JSON 数组对比
 *   judge (判断) — 'T'/'F' vs correct_answer
 *   fill (填空) — 字符串规范化后对比
 *
 * 不可自动判: short (简答), fill 无标准答案时
 */
function examB_autoGrade(string $qtype, string $studentAnswer, ?string $correctAnswer, float $points): array {
    // 1. 没学生答案 → 未作答，自动判 0 分
    if ($studentAnswer === '' || $studentAnswer === null || $studentAnswer === '[]') {
        return [0, 0.0, 'graded'];
    }
    // 2. 题库没有 correct_answer → 无法自动判
    if ($correctAnswer === null || $correctAnswer === '') {
        return [null, null, 'skipped'];
    }

    // 3. 按题型判
    switch ($qtype) {
        case 'single':
        case 'judge':
            // 单选 A/B/C/D 或 T/F — 大小写不敏感 + trim
            $sa = strtoupper(trim($studentAnswer));
            $ca = strtoupper(trim($correctAnswer));
            // correct_answer 可能是 'A' 或带括号 '(A)'
            $ca = preg_replace('/[^A-ZTF]/', '', $ca);
            $ok = ($sa === $ca && $sa !== '');
            return [$ok ? 1 : 0, $ok ? $points : 0.0, 'graded'];

        case 'multiple':
        case 'multi':
            // 多选 — JSON 数组字符串，对比排序后的字母集合
            $saArr = json_decode($studentAnswer, true);
            $caArr = json_decode($correctAnswer, true);
            if (!is_array($saArr) || !is_array($caArr)) {
                // 不是 JSON 数组，退化到字符串对比
                $saArr = array_filter(array_map('trim', explode(',', strtoupper($studentAnswer))));
                $caArr = array_filter(array_map('trim', explode(',', strtoupper($correctAnswer))));
            }
            sort($saArr);
            sort($caArr);
            $ok = ($saArr === $caArr && count($saArr) > 0);
            return [$ok ? 1 : 0, $ok ? $points : 0.0, 'graded'];

        case 'fill':
        case 'multi_fill':
            // 填空 — 规范化后字符串对比（trim + 统一空白 + 大小写）
            $normalize = function ($s) {
                $s = mb_strtolower(trim((string)$s));
                $s = preg_replace('/\s+/', '', $s); // 删所有空白
                return $s;
            };
            $sa = $normalize($studentAnswer);
            $ca = $normalize($correctAnswer);
            // 多选题可能也是 JSON 数组
            $saArr = json_decode($studentAnswer, true);
            $caArr = json_decode($correctAnswer, true);
            if (is_array($saArr) && is_array($caArr)) {
                $saArr = array_map($normalize, $saArr);
                $caArr = array_map($normalize, $caArr);
                sort($saArr); sort($caArr);
                $ok = ($saArr === $caArr && count($saArr) > 0);
            } else {
                $ok = ($sa !== '' && $sa === $ca);
            }
            return [$ok ? 1 : 0, $ok ? $points : 0.0, 'graded'];

        case 'short':
        default:
            // 简答题 — 不自动判（除非答案非常简单）
            return [null, null, 'skipped'];
    }
}

/**
 * 对某次 attempt 所有答案跑自动判题，写入 auto_correct/auto_score
 * 返回自动判的统计信息。
 */
function examB_runAutoGrade($db, int $aid): array {
    $ansRows = dbFetchAll($db, "SELECT ea.id, ea.question_id, ea.student_answer, q.question_type, q.correct_answer, COALESCE(q.points, 1.0) AS points FROM exam_answers ea JOIN questions q ON q.id=ea.question_id WHERE ea.attempt_id=?", [$aid]);
    // 组卷考试必须按 paper_questions.points（本次试卷设定的分值）判分，
    // 而不是题库默认分值；自由刷题/疯狂刷题没有试卷，examB_attemptQuestionPoints 会回退到题库分值。
    $attempt = dbFetchOne($db, "SELECT * FROM exam_attempts WHERE id=?", [$aid]);
    $attemptPoints = $attempt ? examB_attemptQuestionPoints($db, $attempt) : [];
    $nowDT = gmdate('Y-m-d H:i:s');
    $totalGraded = 0;
    $totalCorrect = 0;
    $totalScore = 0.0;
    foreach ($ansRows as $row) {
        $qid = (int)$row['question_id'];
        $sa = (string)($row['student_answer'] ?? '');
        $qtype = $row['question_type'];
        $ca = $row['correct_answer'];
        $points = array_key_exists($qid, $attemptPoints) ? (float)$attemptPoints[$qid] : (float)$row['points'];
        [$autoCorrect, $autoScore, $status] = examB_autoGrade($qtype, $sa, $ca, $points);
        dbQuery($db, "UPDATE exam_answers SET auto_correct=?, auto_score=?, judged_at=? WHERE id=?",
            [$autoCorrect !== null ? (int)$autoCorrect : null,
             $autoScore !== null ? (float)$autoScore : null,
             $nowDT, (int)$row['id']]);
        if ($autoCorrect !== null) {
            $totalGraded++;
            if ($autoCorrect === 1) {
                $totalCorrect++;
                $totalScore += $autoScore;
            }
        }
    }
    return ['graded' => $totalGraded, 'correct' => $totalCorrect, 'score' => $totalScore];
}

function examB_attemptQuestionPoints($db, array $attempt): array {
    if (!empty($attempt['paper_id'])) {
        $rows = dbFetchAll($db, "SELECT question_id, points FROM paper_questions WHERE paper_id=?", [(int)$attempt['paper_id']]);
        $points = [];
        foreach ($rows as $row) $points[(int)$row['question_id']] = max(0.0, (float)$row['points']);
        return $points;
    }
    // 疯狂刷题从「我的试卷」启动时，用 point_overrides 保存该试卷的自定义分值；
    // 普通自由刷题没有覆盖值，继续使用题库默认分值。
    $overrides = [];
    if (!empty($attempt['point_overrides'])) {
        $decoded = json_decode((string)$attempt['point_overrides'], true);
        if (is_array($decoded)) $overrides = $decoded;
    }
    $rows = dbFetchAll($db, "SELECT ea.question_id, COALESCE(q.points, 1.0) AS points FROM exam_answers ea LEFT JOIN questions q ON q.id=ea.question_id WHERE ea.attempt_id=?", [(int)$attempt['id']]);
    $points = [];
    foreach ($rows as $row) {
        $qid = (int)$row['question_id'];
        $raw = array_key_exists($qid, $overrides) ? (float)$overrides[$qid] : (float)$row['points'];
        $points[$qid] = max(0.0, $raw);
    }
    return $points;
}

/**
 * 构建提交后的结果页 payload（供 attempt_result / practice_result 调用）
 * $isExam: true=组卷（含试卷信息 + paper_points）；false=自由刷题
 */
function examB_buildResult($db, int $aid, int $uid, bool $isExam): array {
    $attempt = examB_getAttemptRow($db, $aid);
    $paper = null;
    $questionsOrdered = [];
    if ($attempt['paper_id']) {
        $paper = examB_sanitizePaper(dbFetchOne($db, "SELECT * FROM papers WHERE id=?", [(int)$attempt['paper_id']]));
        $links = dbFetchAll($db,
            "SELECT question_id, sort_order, points FROM paper_questions WHERE paper_id=? ORDER BY sort_order ASC, id ASC",
            [(int)$attempt['paper_id']]
        );
        $ids = array_column($links, 'question_id');
        $questionsById = [];
        foreach (examB_loadQuestionsWithAnswer($db, $ids) as $q) { $questionsById[(int)$q['id']] = $q; }
        foreach ($links as $link) {
            $qid = (int)$link['question_id'];
            if (!isset($questionsById[$qid])) continue;
            $item = $questionsById[$qid];
            $item['paper_points'] = (float)$link['points'];
            $item['sort_order'] = (int)$link['sort_order'];
            $questionsOrdered[] = $item;
        }
    } else {
        // practice：按 exam_answers 写入顺序
        $pointOverrides = [];
        if (!empty($attempt['point_overrides'])) {
            $decodedOverrides = json_decode((string)$attempt['point_overrides'], true);
            if (is_array($decodedOverrides)) $pointOverrides = $decodedOverrides;
        }
        $ans = dbFetchAll($db, "SELECT id, question_id FROM exam_answers WHERE attempt_id=? ORDER BY id ASC", [$aid]);
        $ids = array_column($ans, 'question_id');
        $questionsById = [];
        foreach (examB_loadQuestionsWithAnswer($db, $ids) as $q) { $questionsById[(int)$q['id']] = $q; }
        foreach ($ans as $row) {
            $qid = (int)$row['question_id'];
            if (isset($questionsById[$qid])) {
                $item = $questionsById[$qid];
                // 沿用来源试卷自定义分值（仅当有覆盖时设置 paper_points，后续 max_points 会优先取它）。
                if (array_key_exists($qid, $pointOverrides)) {
                    $item['paper_points'] = max(0.0, (float)$pointOverrides[$qid]);
                }
                $questionsOrdered[] = $item;
            }
        }
    }

    // 读取作答 + 自评 + 自动判
    $ansRows = dbFetchAll($db, "SELECT question_id, student_answer, self_correct, self_score, auto_correct, auto_score, judged_at FROM exam_answers WHERE attempt_id=?", [$aid]);
    $ansMap = [];
    foreach ($ansRows as $a) {
        $qid = (int)$a['question_id'];
        $a['self_correct']   = $a['self_correct']   !== null ? (int)$a['self_correct']   : null;
        $a['self_score']     = $a['self_score']     !== null ? (float)$a['self_score']   : null;
        $a['auto_correct']   = $a['auto_correct']   !== null ? (int)$a['auto_correct']   : null;
        $a['auto_score']     = $a['auto_score']     !== null ? (float)$a['auto_score']   : null;
        $ansMap[$qid] = $a;
    }

    $maxPossible = 0.0;
    $answeredCount = 0;
    $graded = 0;   // 已自评题数（仅主观题：未自动判分且 self_correct 非空）
    $correctCount = 0;  // 自评正确数（仅主观题）
    $selfScoreTotal = 0.0; // 自评总分（仅主观题）
    $selfScoreGraded = 0;  // 有自评分的题数（仅主观题）
    $autoGraded = 0;    // 已自动判题数
    $autoCorrect = 0;   // 自动判正确数
    $autoWrong = 0;     // 自动判错误数
    $autoScoreTotal = 0.0; // 自动判得分合计
    $autoMaxScore = 0.0;   // 自动判题目满分合计
    foreach ($questionsOrdered as &$q) {
        $qid = (int)$q['id'];
        $a = $ansMap[$qid] ?? null;
        $sa = $a['student_answer'] ?? null;
        // 多空 / 多选：如果是 JSON 数组字符串，返回数组（便于前端渲染）
        if (is_string($sa) && in_array($q['question_type'], ['multi_fill', 'fill', 'multi'], true)) {
            $dec = json_decode($sa, true);
            if (json_last_error() === JSON_ERROR_NONE && is_array($dec)) $sa = $dec;
        }
        $q['student_answer'] = $sa;
        $q['self_correct']   = $a['self_correct'] ?? null;
        $q['self_score']     = $a['self_score'] ?? null;
        $q['auto_correct']   = $a['auto_correct'] ?? null;
        $q['auto_score']     = $a['auto_score'] ?? null;
        $q['judged_at']      = $a['judged_at'] ?? null;
        $q['max_points']     = (float)($q['paper_points'] ?? $q['points'] ?? 1.0);
        $maxPossible += $q['max_points'];
        if ($sa !== null && $sa !== '' && $sa !== []) $answeredCount++;

        // 系统已自动判分的客观题只认自动判分结果：不再展示、不再统计自评，
        // 即使旧数据里残留 self_correct / self_score 也不参与汇总。
        if ($q['auto_correct'] !== null) {
            $q['self_correct'] = null;
            $q['self_score'] = null;
            $autoGraded++;
            $autoMaxScore += $q['max_points'];
            if ($q['auto_correct'] === 1) {
                $autoCorrect++;
                $autoScoreTotal += $q['auto_score'] ?? 0.0;
            } else {
                $autoWrong++;
            }
        }
        else {
            // 主观题 / 无标准答案题：才允许并统计学生自评
            if ($q['self_correct'] !== null) {
                $graded++;
                if ($q['self_correct'] === 1) $correctCount++;
            }
            if ($q['self_score'] !== null) {
                $selfScoreGraded++;
                $selfScoreTotal += (float)$q['self_score'];
            }
        }
    }
    unset($q);

    return [
        'attempt'           => $attempt,
        'paper'             => $paper,
        'questions'         => $questionsOrdered,
        'summary'           => [
            'total_count'       => count($questionsOrdered),
            'answered_count'    => $answeredCount,
            'graded_count'      => $graded,
            'correct_count'     => $correctCount,
            'max_possible'      => $maxPossible,
            'self_score_total'  => $selfScoreGraded > 0 ? round($selfScoreTotal, 1) : null,
            // ★ 自动判统计
            'auto_graded_count' => $autoGraded,
            'auto_correct_count'=> $autoCorrect,
            'auto_wrong_count'  => $autoWrong,
            'auto_score_total'  => round($autoScoreTotal, 1),
            'auto_max_score'    => round($autoMaxScore, 1),
        ],
    ];
}

/**
 * 保存学生自评（考试 / 自由刷题共用）。
 *
 * 只有「未被系统自动判分」的主观题才允许自评并计入 self_score_total；
 * 已被 auto_correct 判定的客观题会被忽略（兼容旧前端的全量提交），
 * 避免自动判分与自评重复计分、互相覆盖。
 */
function examB_saveSelfGrades($db, int $aid, $grades): array {
    if (!is_array($grades) || count($grades) === 0) jsonOut(false, "请提供自评数据");
    $att = examB_getAttemptRow($db, $aid);
    if (!$att) jsonOut(false, "无权限或作答不存在");
    $allowedQuestionPoints = examB_attemptQuestionPoints($db, $att);
    // 读取每题自动判分状态：auto_correct 非空 = 系统已判分，不接受自评
    $autoGradedMap = [];
    foreach (dbFetchAll($db, "SELECT question_id, auto_correct FROM exam_answers WHERE attempt_id=?", [$aid]) as $row) {
        $autoGradedMap[(int)$row['question_id']] = $row['auto_correct'] !== null;
    }
    $gradeMap = [];
    $skippedAuto = 0;
    foreach ($grades as $g) {
        if (!is_array($g) || !isset($g['question_id'])) continue;
        $qid = (int)$g['question_id'];
        if (!array_key_exists($qid, $allowedQuestionPoints)) jsonOut(false, '自评中包含不属于本次作答的题目');
        if (!empty($autoGradedMap[$qid])) { $skippedAuto++; continue; }
        $corr = isset($g['self_correct']) ? (int)$g['self_correct'] : null;
        $score = isset($g['self_score']) && $g['self_score'] !== '' ? (float)$g['self_score'] : null;
        if ($corr !== null && $corr !== 0 && $corr !== 1) $corr = null;
        if ($score !== null && ($score < 0 || $score > $allowedQuestionPoints[$qid])) jsonOut(false, '自评分数超出题目分值');
        $gradeMap[$qid] = ['correct' => $corr, 'score' => $score];
    }
    if (!$gradeMap) jsonOut(false, '本次作答均为系统自动判分题，无需自评');

    $nowDT = gmdate('Y-m-d H:i:s');
    try {
        $db->exec('BEGIN');
        foreach ($gradeMap as $qid => $grade) {
            dbQuery($db,
                "UPDATE exam_answers SET self_correct=?, self_score=?, judged_at=?
                 WHERE attempt_id=? AND question_id=? AND auto_correct IS NULL",
                [$grade['correct'], $grade['score'], $nowDT, $aid, $qid]
            );
        }
        // 从数据库重新汇总，仅统计主观题，避免旧数据或部分提交导致总分不准
        $sum = dbFetchOne($db,
            "SELECT COUNT(self_score) AS c, COALESCE(SUM(self_score), 0) AS s
             FROM exam_answers WHERE attempt_id=? AND auto_correct IS NULL",
            [$aid]
        );
        $total = ((int)($sum['c'] ?? 0)) > 0 ? round((float)($sum['s'] ?? 0), 1) : null;
        dbQuery($db, "UPDATE exam_attempts SET self_score_total=? WHERE id=?", [$total, $aid]);
        $db->exec('COMMIT');
    } catch (Exception $e) {
        @$db->exec('ROLLBACK');
        jsonOut(false, "自评失败：" . $e->getMessage());
    }
    return ['saved' => count($gradeMap), 'ignored_auto' => $skippedAuto, 'self_score_total' => $total];
}

// =====================================================
// ============== PaperCutter-VL 格式识别与转换 ==============
// =====================================================

/**
 * 从整份 PaperCutter-VL 数据推断学段（junior/senior）
 * 优先级：显式字段 → 来源文本 → 题干文本 → 默认 junior
 */
function pcvl_detectLevel(array $data): string {
    // 1️⃣ 显式字段优先
    foreach ($data as $q) {
        if (!is_array($q)) continue;
        foreach (['education_level', 'educationLevel', 'level', '学段', 'grade'] as $key) {
            if (!empty($q[$key]) && is_string($q[$key])) {
                $v = strtolower(trim($q[$key]));
                if (str_contains($v, 'senior') || str_contains($v, '高中')) return 'senior';
                if (str_contains($v, 'junior') || str_contains($v, '初中')) return 'junior';
            }
        }
    }
    // 2️⃣ 来源文本推断（例: "2025年安徽省初中学业水平考试 道德与法治"）
    $sourceBlob = '';
    $contentBlob = '';
    foreach ($data as $q) {
        if (!is_array($q)) continue;
        $sourceBlob .= ' ' . ($q['source'] ?? '') . ' ' . ($q['source_province'] ?? '') . ' ' . ($q['source_year'] ?? '');
        $contentBlob .= ' ' . ($q['question_content'] ?? '');
    }
    $allBlob = $sourceBlob . $contentBlob;
    if (preg_match('/(高[一二三]|高中|senior\s*(?:high|middle)?|高考|学业水平等级性考试)/iu', $allBlob)) return 'senior';
    if (preg_match('/(初[一二三]|初中|junior\s*(?:high|middle)?|学业水平考试)/iu', $allBlob)) return 'junior';
    // 3️⃣ 默认初中
    return 'junior';
}

/**
 * 判断是否为 PaperCutter-VL 输出格式
 * 特征：顶层数组每条均为对象，含 question_content / question_options / question_type 等字段
 */
function pcvl_isPaperCutterVL(array $data): bool {
    if (!is_array($data) || isset($data[0]) && !is_array($data[0])) return false;
    if (!isset($data[0]) || !is_array($data[0])) return false;
    $keys = array_keys($data[0]);
    $required = ['question_content', 'question_type'];
    $hit = 0;
    foreach ($required as $r) {
        if (in_array($r, $keys, true)) $hit++;
    }
    // 至少命中 2 个 PaperCutter 特有字段即判定为真
    if ($hit < 2) return false;
    // 且必须具备 PaperCutter 独特字段之一
    $paperCutterOnly = ['question_id', 'question_images', 'analysis_images', 'source_province', 'source_year'];
    foreach ($paperCutterOnly as $k) {
        if (in_array($k, $keys, true)) return true;
    }
    return false;
}

/**
 * 从整份 PaperCutter-VL 数据推断科目
 */
function pcvl_detectSubject(array $data): string {
    // 先看是否有 subject 字段非空
    foreach ($data as $q) {
        if (!empty($q['subject']) && is_string($q['subject'])) {
            $s = trim($q['subject']);
            if ($s !== '') return $s;
        }
    }
    // 从 source 里猜（例如 "2025年安徽省初中学业水平考试 道德与法治（开卷）"）
    $subjectMap = [
        '道德与法治' => '道德与法治', '政治' => '政治',
        '历史' => '历史', '地理' => '地理',
        '语文' => '语文', '数学' => '数学', '英语' => '英语',
        '物理' => '物理', '化学' => '化学', '生物' => '生物',
        '信息技术' => '信息技术',
    ];
    foreach ($data as $q) {
        $src = $q['source'] ?? '';
        $cnt = $q['question_content'] ?? '';
        $blob = $src . $cnt;
        foreach ($subjectMap as $k => $v) {
            if ($k !== '政治' && mb_strpos($blob, $k) !== false) return $v;
        }
    }
    return '综合';
}

/**
 * PaperCutter-VL 格式 → 系统扁平数组
 * 主要处理：题型识别、选项（去除 A./B. 前缀）、题干 HTML 富化（base64 图片嵌入、表格内嵌）
 */
function pcvlConvertPaperCutterVL(array $data, string $subject, array &$questions, string $educationLevel = ''): void {
    $typeMap = [
        '单选题' => 'single', '单选题（四选一）' => 'single',
        '多选题' => 'multiple', '多选题（不定项）' => 'multiple',
        '判断题' => 'judge', '对错题' => 'judge',
        '填空题' => 'fill', '多空填空题' => 'multi_fill',
        '简答题' => 'short', '问答题' => 'short', '论述题' => 'short',
        '选择题' => 'single',
    ];

    foreach ($data as $q) {
        if (!is_array($q)) continue;
        $rawType = $q['question_type'] ?? '';
        $typeKey = $typeMap[$rawType] ?? 'single';

        // 选项处理
        $rawOpts = $q['question_options'] ?? [];
        $options = [];
        if (is_array($rawOpts) && !empty($rawOpts)) {
            foreach ($rawOpts as $opt) {
                if (!is_string($opt)) continue;
                // 去掉 "A. " / "A、" / "A)" / "A)" 这类前缀，保留内容
                $clean = preg_replace('/^\s*[A-Z][.、)）:：\s]+/', '', $opt);
                // 如果只剩了一个字母（比如 "A"），就把原串留下
                if ($clean === '' && preg_match('/^\s*([A-Z])\s*$', $opt, $m)) {
                    $options[] = $opt;
                } else {
                    $options[] = $clean !== '' ? $clean : $opt;
                }
            }
        }

        // 根据选项数推断类型（若只有 "选择题" 这种含糊标签）
        if ($rawType === '选择题') {
            $cnt = count($options);
            if ($cnt === 2) $typeKey = 'judge';
            elseif ($cnt >= 4) $typeKey = 'single';
        }

        // 答案处理（优先使用 answer 字段，兼容 correct_answer 字段）
        $answerText = $q['answer'] ?? ($q['correct_answer'] ?? '');
        $explanation = $q['resolve'] ?? ($q['explanation'] ?? '');

        // 题干富化：把 question_images、analysis_images 里的 base64 补到 HTML 中
        $content = $q['question_content'] ?? '';
        $tables = $q['question_tables'] ?? [];
        $qImages = $q['question_images'] ?? [];
        $aImages = $q['analysis_images'] ?? [];
        $isHtml = false;

        // 若 content 本身已含 HTML（PaperCutter-VL 常常把 base64 <img> 直接塞在 content 里），直接保留
        if (preg_match('/<[a-zA-Z][^>]*>/', $content)) {
            $isHtml = true;
        }
        // 若选项中含有 HTML 标签，也标记为富文本
        if (!empty($options)) {
            foreach ($options as $opt) {
                if (is_string($opt) && preg_match('/<[a-zA-Z][^>]*>/', $opt)) {
                    $isHtml = true;
                    break;
                }
            }
        }
        // 把附加表格追加到 content
        if (is_array($tables) && !empty($tables)) {
            foreach ($tables as $t) {
                if (is_string($t) && trim($t) !== '') {
                    $content .= "\n\n" . $t;
                    $isHtml = true;
                }
            }
        }
        // 图片去重：记录已出现过的 base64 摘要（前 64 字符），避免同一张图重复插入
        $seenImgHash = [];

        // 把题目图片追加到题干 content；解析图片追加到 explanation
        $appendImgs = function (array $imgs, string &$target, bool &$htmlFlag) use (&$seenImgHash) {
            foreach ($imgs as $b64) {
                if (!is_string($b64) || trim($b64) === '') continue;
                // 归一化：去掉 data: 前缀，只取 base64 部分做去重
                $pure = preg_replace('/^data:image\/[a-z]+;base64,/i', '', $b64);
                $pure = ltrim($pure);
                // 用前 80 字符做指纹去重（足够区分不同图，又不会太慢）
                $fingerprint = substr($pure, 0, 80);
                if ($fingerprint === '' || isset($seenImgHash[$fingerprint])) continue;
                $seenImgHash[$fingerprint] = true;

                // 检查 target 中是否已内嵌了这张图（PaperCutter-VL 有时 content 里已有 <img src="data:..."> 又在 images 数组里重复列）
                if (strpos($target, $fingerprint) !== false) continue;

                $src = 'data:image/jpeg;base64,' . $pure;
                $target .= "\n\n<div style=\"text-align:center\"><img src=\"" . htmlspecialchars($src, ENT_QUOTES) . "\" alt=\"图片\" style=\"max-width:100%;height:auto;\"></div>";
                $htmlFlag = true;
            }
        };
        // 题目图片 → 题干
        $appendImgs($qImages, $content, $isHtml);
        // 解析图片 → 解析（不是题干！）
        $appendImgs($aImages, $explanation, $isHtml);

        // 推断难度
        $diff = intval($q['difficulty'] ?? 0);
        if ($diff <= 0) $diff = importEstimateDifficulty($content);

        // 题干太长时用 content-box 展示全文（不再只截断 200 字）
        $points = 2.0; // 默认分
        $sourceLabel = $q['source'] ?? '';
        if ($sourceLabel !== '') {
            $explanation = trim($explanation . "\n（来源：" . $sourceLabel . "）");
        }

        $questions[] = [
            'subject'        => normalizeSubject($subject),
            'question_type'  => $typeKey,
            'category'       => $typeKey,
            'education_level'=> $educationLevel,   // ★ 用批次/外层传入的学段, 不硬编码空
            'content'        => $content,
            'options'        => !empty($options) ? $options : null,
            'correct_answer' => $answerText,
            'explanation'    => $explanation !== '' ? $explanation : null,
            'difficulty'     => $diff,
            'points'         => $points,
            'is_html'        => $isHtml ? 1 : 0,
            '_pcvl_qid'      => $q['question_id'] ?? 0,  // 保留原始题号用于答案匹配
        ];
    }
}

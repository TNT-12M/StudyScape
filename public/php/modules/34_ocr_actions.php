<?php
/**
 * 题库质量质检与 OCR 批次审核/导入/导出接口（从 20_action_router.php 拆出）
 *
 * 由分派入口在巨型 switch 之前委托给 ocrAction($db, $action)。
 */

function ocrActionHandles(string $action): bool {
    return in_array($action, [
        'quality_scan_all',
        'quality_trash',
        'quality_restore',
        'quality_trash_list',
        'ocr_batch_create',
        'ocr_batch_import_json',
        'ocr_batch_list',
        'ocr_batch_get',
        'ocr_batch_retry',
        'ocr_batch_delete',
        'ocr_batch_set_meta',
        'ocr_batch_commit',
        'ocr_batch_export',
    ], true);
}

function ocrAction($db, string $action): void {
    switch ($action) {
            // ==================== 题库质量质检 ====================
            case 'quality_scan_all':
                requireRoot();
                $stats = qualityBulkScan($db);
                jsonOut(true, '质检完成', ['stats' => $stats]);
                break;

            case 'quality_trash':
                requireRoot();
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
                requireRoot();
                $tid = (int)($_POST['trash_id'] ?? 0);
                if ($tid <= 0) jsonOut(false, '无效回收站 ID');
                $ok = qualityRestoreQuestion($db, $tid, (int)($_SESSION['user_id'] ?? 0));
                if ($ok) {
                    publicOverviewCacheInvalidate();
                    jsonOut(true, '已恢复');
                } else jsonOut(false, '恢复失败');
                break;

            case 'quality_trash_list':
                requireRoot();
                $page = max(1, (int)($_POST['page'] ?? 1));
                $pageSize = min(100, max(10, (int)($_POST['page_size'] ?? 20)));
                $offset = ($page - 1) * $pageSize;
                $rows = dbFetchAll("SELECT * FROM trash_questions ORDER BY id DESC LIMIT $pageSize OFFSET $offset");
                $total = dbFetchOne("SELECT COUNT(*) FROM trash_questions")[0];
                jsonOut(true, '', ['items' => $rows, 'total' => (int)$total, 'page' => $page, 'page_size' => $pageSize]);
                break;

            // ==================== OCR 批次审核 ====================
            case 'ocr_batch_create':
                $uid = requireRoot();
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
                $uid = requireRoot();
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
                requireRoot();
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
                requireRoot();
                $id = (int)($_POST['batch_id'] ?? $_GET['batch_id'] ?? 0);
                $batch = dbFetchOne($db, 'SELECT id, file_name, stored_name, status, subject, education_level, bridge_job_id, result_json, error_message, retry_count, created_at, updated_at, finished_at FROM ocr_import_batches WHERE id=?', [$id]);
                if (!$batch) jsonOut(false, 'OCR 批次不存在');
                $batch = ocrRefreshBatch($batch);
                $batch['result'] = $batch['result_json'] ? json_decode($batch['result_json'], true) : null;
                unset($batch['result_json'], $batch['stored_name']);
                jsonOut(true, '', ['batch' => $batch]);
                break;

            case 'ocr_batch_retry':
                $uid = requireRoot();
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
                requireRoot();
                $id = (int)($_POST['batch_id'] ?? 0);
                $batch = dbFetchOne($db, 'SELECT stored_name FROM ocr_import_batches WHERE id=?', [$id]);
                if (!$batch) jsonOut(false, 'OCR 批次不存在');
                @unlink(__DIR__ . '/../../../data/ocr_batches/' . basename((string)$batch['stored_name']));
                dbQuery($db, 'DELETE FROM ocr_import_batches WHERE id=?', [$id]);
                jsonOut(true, 'OCR 批次已删除');
                break;

            case 'ocr_batch_set_meta':
                // 审核时标记批次学科/学段 (commit 时 questions 继承批次的 subject/education_level)
                requireRoot();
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
                requireRoot();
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
                requireRoot();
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

        default:
            jsonOut(false, '未知操作');
    }
}

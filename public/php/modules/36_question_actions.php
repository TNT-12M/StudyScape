<?php
/**
 * 题库管理与导入接口（从 20_action_router.php 拆出）
 *
 * 由分派入口在统一 try/catch 内委托给 questionAction($db, $action)。
 */

function questionActionHandles(string $action): bool {
    return in_array($action, [
        'question_stats',
        'get_subjects',
        'list_questions',
        'question_search',
        'get_question',
        'add_question',
        'update_question',
        'delete_question',
        'bulk_move_questions',
        'bulk_update_question_category',
        'bulk_update_question_subject',
        'bulk_delete_questions',
        'get_special_import_progress',
        'import_special_questions_json',
        'import_questions_json',
    ], true);
}

function questionAction($db, string $action): void {
    switch ($action) {
            // =====================================================
            // ============== 题目管理模块 =========================
            // =====================================================

            // ---------- 题库统计 ----------
            case 'question_stats':
                requireRoot();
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
                // 题目管理范围仅 root 可读；普通用户读取仍供刷题、AI 等学习功能使用。
                $scope = isset($_GET['scope']) ? (string)$_GET['scope'] : (isset($_POST['scope']) ? (string)$_POST['scope'] : '');
                if ($scope === 'manage_all') requireRoot();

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
                    if (!isRoot()) {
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
                $scope = isset($_GET['scope']) ? (string)$_GET['scope'] : (isset($_POST['scope']) ? (string)$_POST['scope'] : '');
                if ($scope === 'manage_all') requireRoot();
                $qid = (int)($_GET['id'] ?? $_POST['id'] ?? 0);
                if ($qid <= 0) jsonOut(false, "题目ID无效");
                $row = dbFetchOne($db, "SELECT * FROM questions WHERE id=?", [$qid]);
                if (!$row) jsonOut(false, "题目不存在");
                $row['options']    = $row['options'] ? json_decode($row['options'], true) : null;
                $row['difficulty'] = (int)$row['difficulty'];
                $row['points']     = (float)$row['points'];
                $row['is_html']    = !empty($row['is_html']) ? 1 : 0;
                $row = decorateQuestion($row);
                if (!isRoot()) {
                    unset($row['correct_answer'], $row['explanation']);
                }
                jsonOut(true, "", ['question' => $row]);
                break;

            // ---------- 新增题目 ----------
            case 'add_question':
                if (!isLoggedIn()) jsonOut(false, "请先登录");
                requireRoot();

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
                requireRoot();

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
                requireRoot();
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
                requireRoot();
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
                requireRoot();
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
                requireRoot();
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
                requireRoot();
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
                $uid = requireRoot();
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
                $uid = requireRoot();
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
                requireRoot();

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

        default:
            jsonOut(false, '未知操作');
    }
    return;
}

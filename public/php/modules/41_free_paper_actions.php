<?php
/**
 * 自由组卷（学生个人试卷）/ 疯狂刷题（逐题即时反馈）接口。
 *
 * 由 REQ-0001 升级包（自由组卷 + 疯狂刷题）移植到模块化架构；
 * 辅助函数见 23_free_paper_helpers.php，统一在 20_action_router.php 分发。
 */

function freePaperActionHandles(string $action): bool {
    return in_array($action, [
        'paper_bank_list',
        'free_paper_list',
        'free_paper_get',
        'free_paper_save',
        'free_paper_delete',
        'free_paper_start',
        'crazy_start',
        'crazy_get',
        'crazy_check',
        'crazy_mark',
        'crazy_finish',
    ], true);
}

function freePaperAction($db, string $action): void {
    switch ($action) {
            // ============== 自由组卷（学生自建试卷） ==============
            // =====================================================

            // ---------- 试题栏选题：分页题库（永不返回答案/解析） ----------
            case 'paper_bank_list':
                if (!isLoggedIn()) jsonOut(false, "请先登录");

                $subject = sanitizeInput($_POST['subject'] ?? $_GET['subject'] ?? '');
                $qtype = sanitizeInput($_POST['qtype'] ?? $_GET['qtype'] ?? '');
                $keyword = sanitizeInput($_POST['keyword'] ?? $_GET['keyword'] ?? '');
                $rawLevel = trim((string)($_POST['education_level'] ?? $_GET['education_level'] ?? ''));
                $educationLevel = $rawLevel === '' ? '' : validateEducationLevel($rawLevel);
                $rawDifficulty = $_POST['difficulty'] ?? $_GET['difficulty'] ?? '';
                $difficulty = $rawDifficulty === '' ? 0 : (int)$rawDifficulty;
                if ($difficulty < 0 || $difficulty > 5) $difficulty = 0;
                $validTypes = ['single', 'multiple', 'judge', 'fill', 'multi_fill', 'short'];
                if ($qtype !== '' && !in_array($qtype, $validTypes, true)) jsonOut(false, '题型无效');

                $page = max(1, (int)($_POST['page'] ?? $_GET['page'] ?? 1));
                $pageSize = max(1, min(50, (int)($_POST['page_size'] ?? $_GET['page_size'] ?? 8)));

                $where = [freePaperEligibleSql()];
                $params = [];
                if ($educationLevel !== '') { $where[] = 'education_level=?'; $params[] = $educationLevel; }
                if ($subject !== '') { $where[] = 'subject=?'; $params[] = $subject; }
                if ($qtype !== '') { $where[] = 'question_type=?'; $params[] = $qtype; }
                if ($difficulty > 0) { $where[] = 'difficulty=?'; $params[] = $difficulty; }
                if ($keyword !== '') {
                    $where[] = '(content LIKE ? OR options LIKE ?)';
                    $params[] = "%{$keyword}%";
                    $params[] = "%{$keyword}%";
                }
                $whereSql = 'WHERE ' . implode(' AND ', $where);

                $total = (int)(dbFetchOne($db, "SELECT COUNT(*) AS c FROM questions {$whereSql}", $params)['c'] ?? 0);
                $offset = ($page - 1) * $pageSize;
                $rows = dbFetchAll(
                    $db,
                    "SELECT id, subject, education_level, question_type, category, difficulty, points, content, options, is_html, created_at
                     FROM questions {$whereSql} ORDER BY id DESC LIMIT ? OFFSET ?",
                    array_merge($params, [$pageSize, $offset])
                );
                $items = array_map('freePaperCastQuestion', $rows);

                jsonOut(true, "", [
                    'items' => $items,
                    'total' => $total,
                    'page' => $page,
                    'page_size' => $pageSize,
                    'total_pages' => (int)ceil($total / $pageSize),
                    'max_select' => 100,
                ]);
                break;

            // ---------- 我的试卷列表 ----------
            case 'free_paper_list':
                if (!isLoggedIn()) jsonOut(false, "请先登录");
                $uid = (int)getUid();
                $rows = dbFetchAll(
                    $db,
                    "SELECT * FROM papers WHERE is_personal=1 AND created_by=? ORDER BY updated_at DESC, id DESC",
                    [$uid]
                );
                $papers = [];
                foreach ($rows as $row) $papers[] = freePaperEnrichOwnedPaper($db, $row, $uid);
                jsonOut(true, "", ['papers' => $papers]);
                break;

            // ---------- 我的试卷详情（仅本人；不含答案/解析） ----------
            case 'free_paper_get':
                if (!isLoggedIn()) jsonOut(false, "请先登录");
                $uid = (int)getUid();
                $pid = (int)($_POST['id'] ?? $_GET['id'] ?? $_POST['paper_id'] ?? $_GET['paper_id'] ?? 0);
                if ($pid <= 0) jsonOut(false, "试卷ID无效");
                $paper = freePaperFetchOwnedPaper($db, $pid, $uid);
                if (!$paper) jsonOut(false, "试卷不存在或无权访问");

                $linkRows = dbFetchAll(
                    $db,
                    "SELECT question_id, sort_order, points FROM paper_questions WHERE paper_id=? ORDER BY sort_order ASC, id ASC",
                    [$pid]
                );
                $links = array_map(fn($r) => [
                    'question_id' => (int)$r['question_id'],
                    'points' => (float)$r['points'],
                ], $linkRows);
                $questions = examB_loadQuestionsForStudent($db, $links);
                $sortMap = [];
                foreach ($linkRows as $lr) $sortMap[(int)$lr['question_id']] = (int)$lr['sort_order'];
                foreach ($questions as &$q) {
                    $q['sort_order'] = $sortMap[(int)$q['id']] ?? 0;
                }
                unset($q);

                jsonOut(true, "", [
                    'paper' => freePaperEnrichOwnedPaper($db, $paper, $uid),
                    'questions' => $questions,
                ]);
                break;

            // ---------- 新建 / 更新我的试卷 ----------
            case 'free_paper_save':
                if (!isLoggedIn()) jsonOut(false, "请先登录");
                $uid = (int)getUid();
                $pid = (int)($_POST['paper_id'] ?? 0);
                $name = trim(sanitizeInput($_POST['name'] ?? ''));
                $desc = trim(sanitizeInput($_POST['description'] ?? ''));
                $duration = (int)($_POST['duration_minutes'] ?? 0);

                if ($name === '') jsonOut(false, "请填写试卷名称");
                if (mb_strlen($name, 'UTF-8') > 80) jsonOut(false, "试卷名称不能超过80个字符");
                if (mb_strlen($desc, 'UTF-8') > 500) jsonOut(false, "试卷说明不能超过500个字符");
                if ($duration < 0 || $duration > 300) jsonOut(false, "考试时长需在0-300分钟之间（0表示不限时）");

                $parsed = freePaperNormalizeEntries($_POST['question_ids'] ?? '');
                if ($parsed['duplicate']) jsonOut(false, "试卷中不能重复选择同一道题目");
                $entries = $parsed['items'];
                if (count($entries) === 0) jsonOut(false, "请至少选择一道题目");
                if (count($entries) > 100) jsonOut(false, "一份试卷最多选择100道题");

                $questionMap = freePaperLoadQuestionMap($db, array_column($entries, 'id'));
                if (count($questionMap) !== count($entries)) jsonOut(false, "部分题目不存在或已下架，请刷新后重试");

                $normalized = [];
                foreach ($entries as $idx => $entry) {
                    $qrow = $questionMap[$entry['id']];
                    $pts = $entry['points'];
                    if ($pts === null) {
                        $pts = (float)($qrow['points'] ?? 1.0);
                        if ($pts <= 0) $pts = 1.0;
                    }
                    if (!is_finite($pts) || $pts < 0.5 || $pts > 100) jsonOut(false, "每道题的分值需在0.5-100分之间");
                    $normalized[] = ['id' => (int)$entry['id'], 'points' => round($pts, 2), 'sort' => $idx];
                }

                if ($pid > 0) {
                    $existing = freePaperFetchOwnedPaper($db, $pid, $uid);
                    if (!$existing) jsonOut(false, "试卷不存在或无权编辑");
                    $attemptCount = (int)(dbFetchOne($db, "SELECT COUNT(*) AS c FROM exam_attempts WHERE paper_id=? AND user_id=?", [$pid, $uid])['c'] ?? 0);
                    if ($attemptCount > 0) jsonOut(false, "这份试卷已有作答记录，不能修改题目或设置");
                }

                try {
                    $db->exec('BEGIN');
                    if ($pid > 0) {
                        dbQuery(
                            $db,
                            "UPDATE papers SET name=?, description=?, duration_minutes=?, updated_at=CURRENT_TIMESTAMP WHERE id=? AND is_personal=1 AND created_by=?",
                            [$name, $desc, $duration, $pid, $uid]
                        );
                        dbQuery($db, "DELETE FROM paper_questions WHERE paper_id=?", [$pid]);
                    } else {
                        dbQuery(
                            $db,
                            "INSERT INTO papers(name, description, duration_minutes, is_published, created_by, is_personal) VALUES(?,?,?,0,?,1)",
                            [$name, $desc, $duration, $uid]
                        );
                        $pid = (int)$db->lastInsertRowID();
                    }
                    foreach ($normalized as $n) {
                        dbQuery(
                            $db,
                            "INSERT INTO paper_questions(paper_id, question_id, sort_order, points) VALUES(?,?,?,?)",
                            [$pid, $n['id'], $n['sort'], $n['points']]
                        );
                    }
                    $db->exec('COMMIT');
                } catch (Throwable $e) {
                    @$db->exec('ROLLBACK');
                    jsonOut(false, "保存失败：" . $e->getMessage());
                }
                jsonOut(true, "试卷已保存", ['paper_id' => $pid]);
                break;

            // ---------- 删除我的试卷（连同本人作答记录） ----------
            case 'free_paper_delete':
                if (!isLoggedIn()) jsonOut(false, "请先登录");
                $uid = (int)getUid();
                $pid = (int)($_POST['paper_id'] ?? 0);
                if ($pid <= 0) jsonOut(false, "试卷ID无效");
                if (!freePaperFetchOwnedPaper($db, $pid, $uid)) jsonOut(false, "试卷不存在或无权删除");
                try {
                    $db->exec('BEGIN');
                    $attemptIds = array_column(dbFetchAll($db, "SELECT id FROM exam_attempts WHERE paper_id=? AND user_id=?", [$pid, $uid]), 'id');
                    if (!empty($attemptIds)) {
                        $in = implode(',', array_fill(0, count($attemptIds), '?'));
                        dbQuery($db, "DELETE FROM exam_answers WHERE attempt_id IN ($in)", $attemptIds);
                    }
                    dbQuery($db, "DELETE FROM exam_attempts WHERE paper_id=? AND user_id=?", [$pid, $uid]);
                    dbQuery($db, "DELETE FROM paper_questions WHERE paper_id=?", [$pid]);
                    dbQuery($db, "DELETE FROM papers WHERE id=? AND is_personal=1 AND created_by=?", [$pid, $uid]);
                    $db->exec('COMMIT');
                } catch (Throwable $e) {
                    @$db->exec('ROLLBACK');
                    jsonOut(false, "删除失败：" . $e->getMessage());
                }
                jsonOut(true, "试卷已删除");
                break;

            // ---------- 开始个人试卷考试（复用 exam 作答/判分/结果） ----------
            case 'free_paper_start':
                if (!isLoggedIn()) jsonOut(false, "请先登录");
                $uid = (int)getUid();
                $pid = (int)($_POST['paper_id'] ?? 0);
                if ($pid <= 0) jsonOut(false, "试卷ID无效");
                $paper = freePaperFetchOwnedPaper($db, $pid, $uid);
                if (!$paper) jsonOut(false, "试卷不存在或无权作答");
                $links = dbFetchAll(
                    $db,
                    "SELECT question_id, sort_order, points FROM paper_questions WHERE paper_id=? ORDER BY sort_order ASC, id ASC",
                    [$pid]
                );
                if (!$links) jsonOut(false, "这份试卷暂无题目");
                $duration = max(0, (int)$paper['duration_minutes']);
                try {
                    $db->exec('BEGIN');
                    dbQuery(
                        $db,
                        "INSERT INTO exam_attempts(attempt_type, paper_id, user_id, duration_minutes, status) VALUES('exam', ?, ?, ?, 'in_progress')",
                        [$pid, $uid, $duration]
                    );
                    $aid = (int)$db->lastInsertRowID();
                    foreach ($links as $link) {
                        dbQuery($db, "INSERT INTO exam_answers(attempt_id, question_id) VALUES(?, ?)", [$aid, (int)$link['question_id']]);
                    }
                    $db->exec('COMMIT');
                } catch (Throwable $e) {
                    @$db->exec('ROLLBACK');
                    jsonOut(false, "开始失败：" . $e->getMessage());
                }
                platformStatsBump('exam_started');
                jsonOut(true, "", [
                    'attempt_id' => $aid,
                    'paper' => examB_sanitizePaper($paper),
                    'attempt' => examB_getAttemptRow($db, $aid),
                    'questions' => examB_loadQuestionsForStudent($db, $links),
                ]);
                break;

            // =====================================================
            // ============== 疯狂刷题（逐题即时判分） ==============
            // =====================================================

            // ---------- 开始一组：试题栏 / 我的或已发布试卷 / 随机抽题 ----------
            case 'crazy_start':
                if (!isLoggedIn()) jsonOut(false, "请先登录");
                $uid = (int)getUid();
                $title = trim(sanitizeInput($_POST['title'] ?? ''));
                $paperId = (int)($_POST['paper_id'] ?? 0);
                $ids = [];
                $pointOverrides = [];
                $mode = sanitizeInput($_POST['mode'] ?? '');

                if ($paperId > 0) {
                    $paper = dbFetchOne($db, "SELECT * FROM papers WHERE id=?", [$paperId]);
                    if (!$paper) jsonOut(false, "试卷不存在");
                    $isPersonal = (int)($paper['is_personal'] ?? 0) === 1;
                    if ($isPersonal) {
                        if ((int)$paper['created_by'] !== $uid) jsonOut(false, "试卷不存在或无权访问");
                    } elseif (!(int)$paper['is_published']) {
                        jsonOut(false, "试卷不存在或未发布");
                    }
                    $links = dbFetchAll(
                        $db,
                        "SELECT question_id, points FROM paper_questions WHERE paper_id=? ORDER BY sort_order ASC, id ASC",
                        [$paperId]
                    );
                    $ids = array_map(fn($r) => (int)$r['question_id'], $links);
                    // 从试卷进入疯狂刷题时沿用这份试卷的自定义分值，保证战绩与试卷一致。
                    foreach ($links as $link) $pointOverrides[(int)$link['question_id']] = (float)$link['points'];
                    if (!$ids) jsonOut(false, "这份试卷暂无题目");
                    if ($title === '') $title = (string)$paper['name'];
                } elseif ($mode === 'random') {
                    $rawLevel = trim((string)($_POST['education_level'] ?? ''));
                    if ($rawLevel === '') jsonOut(false, "请先选择学段");
                    $level = validateEducationLevel($rawLevel);
                    $subject = sanitizeInput($_POST['subject'] ?? '');
                    if ($subject === '') jsonOut(false, "请选择科目");
                    $qtype = sanitizeInput($_POST['qtype'] ?? '');
                    $validTypes = ['single', 'multiple', 'judge', 'fill', 'multi_fill', 'short'];
                    if ($qtype !== '' && !in_array($qtype, $validTypes, true)) jsonOut(false, "题型无效");
                    $count = (int)($_POST['count'] ?? 10);
                    if ($count < 1 || $count > 50) jsonOut(false, "题目数量需在1-50之间");
                    $where = [freePaperEligibleSql(), 'education_level=?', 'subject=?'];
                    $params = [$level, $subject];
                    if ($qtype !== '') { $where[] = 'question_type=?'; $params[] = $qtype; }
                    $params[] = $count;
                    $rows = dbFetchAll($db, "SELECT id FROM questions WHERE " . implode(' AND ', $where) . " ORDER BY RANDOM() LIMIT ?", $params);
                    if (!$rows) jsonOut(false, "当前筛选条件下暂无可用题目，换个题型试试");
                    $ids = array_map(fn($r) => (int)$r['id'], $rows);
                    if ($title === '') $title = $subject . ' · 随机挑战';
                } else {
                    $parsed = freePaperNormalizeEntries($_POST['question_ids'] ?? '');
                    if ($parsed['duplicate']) jsonOut(false, "同一道题不能重复加入本组练习");
                    $ids = array_map(fn($entry) => (int)$entry['id'], $parsed['items']);
                    if (!$ids) jsonOut(false, "请先从试题栏选择题目");
                    if ($title === '') {
                        $subjectCounts = [];
                        $titleMap = freePaperLoadQuestionMap($db, $ids);
                        foreach ($ids as $qid) {
                            if (!isset($titleMap[$qid])) continue;
                            $s = (string)$titleMap[$qid]['subject'];
                            $subjectCounts[$s] = ($subjectCounts[$s] ?? 0) + 1;
                        }
                        arsort($subjectCounts);
                        $mainSubject = $subjectCounts ? (string)array_key_first($subjectCounts) : '';
                        $title = $mainSubject !== '' ? $mainSubject . ' · 自由选题' : '自由选题';
                    }
                }

                if (count($ids) > 100) jsonOut(false, "单次最多刷100道题");
                if (count($ids) !== count(array_unique($ids))) jsonOut(false, "同一道题不能重复加入本组练习");
                $allowedMap = freePaperLoadQuestionMap($db, $ids);
                if (count($allowedMap) !== count($ids)) jsonOut(false, "部分题目不存在或已下架，请刷新后重试");
                if (mb_strlen($title, 'UTF-8') > 80) $title = mb_substr($title, 0, 80, 'UTF-8');

                // 疯狂刷题同样计入每日刷题配额（与自由刷题 start 模式一致）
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
                    $aid = freePaperCreateCrazyAttempt($db, $uid, $ids, $title, $pointOverrides);
                } catch (Throwable $e) {
                    if ($practiceQuotaReserved) platformQuotaRefund((int)$uid, 'practice');
                    jsonOut(false, "开始失败：" . $e->getMessage());
                }
                platformStatsBump('practice_started');
                $links = array_map(fn($qid) => ['question_id' => (int)$qid], $ids);
                $firstQuestion = $allowedMap[$ids[0]] ?? null;
                $responseQuestions = examB_loadQuestionsForStudent($db, $links);
                if ($pointOverrides) {
                    foreach ($responseQuestions as &$rq) {
                        $rqid = (int)$rq['id'];
                        if (array_key_exists($rqid, $pointOverrides)) $rq['points'] = (float)$pointOverrides[$rqid];
                    }
                    unset($rq);
                }
                jsonOut(true, "", [
                    'attempt_id' => $aid,
                    'title' => $title,
                    'subject' => $firstQuestion ? (string)$firstQuestion['subject'] : '',
                    'attempt' => examB_getAttemptRow($db, $aid),
                    'questions' => $responseQuestions,
                ]);
                break;

            // ---------- 恢复 / 刷新疯狂刷题状态（已判分的题才公布答案） ----------
            case 'crazy_get':
                if (!isLoggedIn()) jsonOut(false, "请先登录");
                $uid = (int)getUid();
                $aid = (int)($_POST['attempt_id'] ?? $_GET['attempt_id'] ?? 0);
                $att = freePaperFindCrazyAttempt($db, $aid, $uid);
                if (!$att) jsonOut(false, "作答不存在或无权访问");
                jsonOut(true, "", freePaperBuildCrazyState($db, $att));
                break;

            // ---------- 提交单题并即时判分 ----------
            case 'crazy_check':
                if (!isLoggedIn()) jsonOut(false, "请先登录");
                $uid = (int)getUid();
                $aid = (int)($_POST['attempt_id'] ?? 0);
                $qid = (int)($_POST['question_id'] ?? 0);
                if ($aid <= 0 || $qid <= 0) jsonOut(false, "参数错误");
                $att = freePaperFindCrazyAttempt($db, $aid, $uid);
                if (!$att) jsonOut(false, "作答不存在或无权访问");
                if ($att['status'] === 'submitted') jsonOut(false, "本组练习已结束，不能继续作答");

                $row = dbFetchOne(
                    $db,
                    "SELECT ea.id AS answer_id, ea.student_answer AS saved_answer, ea.auto_correct AS saved_correct,
                            ea.auto_score AS saved_score, ea.judged_at, ea.self_correct AS saved_self_correct,
                            ea.self_score AS saved_self_score, q.question_type, q.correct_answer,
                            q.explanation, COALESCE(q.points, 1.0) AS points
                     FROM exam_answers ea JOIN questions q ON q.id=ea.question_id
                     WHERE ea.attempt_id=? AND ea.question_id=?",
                    [$aid, $qid]
                );
                if (!$row) jsonOut(false, "该题目不属于本次练习");

                $raw = $_POST['student_answer'] ?? '';
                $normalized = is_array($raw) ? json_encode($raw, JSON_UNESCAPED_UNICODE) : (string)$raw;
                $attemptPoints = examB_attemptQuestionPoints($db, $att);
                $points = array_key_exists($qid, $attemptPoints) ? (float)$attemptPoints[$qid] : (float)$row['points'];

                // 幂等：重复提交同一题直接返回第一次的判分结果，避免刷新/双击重复揭示。
                if (($row['judged_at'] ?? null) !== null) {
                    $existingCorrect = $row['saved_correct'] !== null ? (int)$row['saved_correct'] : null;
                    $existingScore = $row['saved_score'] !== null ? (float)$row['saved_score'] : null;
                    jsonOut(true, "", [
                        'question_id' => $qid,
                        'student_answer' => $row['saved_answer'],
                        'auto_correct' => $existingCorrect,
                        'auto_score' => $existingScore,
                        'points' => $points,
                        'correct_answer' => (string)($row['correct_answer'] ?? ''),
                        'explanation' => (string)($row['explanation'] ?? ''),
                        'needs_self_grade' => $row['saved_correct'] === null,
                        'self_correct' => $row['saved_self_correct'] !== null ? (int)$row['saved_self_correct'] : null,
                        'self_score' => $row['saved_self_score'] !== null ? (float)$row['saved_self_score'] : null,
                    ]);
                    break;
                }

                [$autoCorrect, $autoScore, $gradeStatus] = examB_autoGrade(
                    (string)$row['question_type'],
                    $normalized,
                    $row['correct_answer'],
                    $points
                );
                $nowDT = gmdate('Y-m-d H:i:s');
                dbQuery(
                    $db,
                    "UPDATE exam_answers SET student_answer=?, auto_correct=?, auto_score=?, judged_at=? WHERE id=?",
                    [$normalized, $autoCorrect !== null ? (int)$autoCorrect : null, $autoScore !== null ? (float)$autoScore : null, $nowDT, (int)$row['answer_id']]
                );
                $msg = $autoCorrect === 1 ? "回答正确" : ($autoCorrect === 0 ? "回答错误" : "参考答案已公布");
                jsonOut(true, $msg, [
                    'question_id' => $qid,
                    'student_answer' => $normalized,
                    'auto_correct' => $autoCorrect !== null ? (int)$autoCorrect : null,
                    'auto_score' => $autoScore !== null ? (float)$autoScore : null,
                    'points' => $points,
                    'correct_answer' => (string)($row['correct_answer'] ?? ''),
                    'explanation' => (string)($row['explanation'] ?? ''),
                    'needs_self_grade' => $gradeStatus === 'skipped' || $autoCorrect === null,
                    'self_correct' => null,
                    'self_score' => null,
                ]);
                break;

            // ---------- 主观题/无标准答案题：学生如实自评 ----------
            case 'crazy_mark':
                if (!isLoggedIn()) jsonOut(false, "请先登录");
                $uid = (int)getUid();
                $aid = (int)($_POST['attempt_id'] ?? 0);
                $qid = (int)($_POST['question_id'] ?? 0);
                if ($aid <= 0 || $qid <= 0) jsonOut(false, "参数错误");
                $att = freePaperFindCrazyAttempt($db, $aid, $uid);
                if (!$att) jsonOut(false, "作答不存在或无权访问");
                if ($att['status'] === 'submitted') jsonOut(false, "本组练习已结束，不能修改自评");
                $correctRaw = strtolower(trim((string)($_POST['correct'] ?? '')));
                if (!in_array($correctRaw, ['1', '0', 'true', 'false'], true)) jsonOut(false, "自评结果无效");
                $selfCorrect = in_array($correctRaw, ['1', 'true'], true) ? 1 : 0;

                $row = dbFetchOne(
                    $db,
                    "SELECT ea.id AS answer_id, ea.auto_correct, ea.judged_at, COALESCE(q.points, 1.0) AS points
                     FROM exam_answers ea JOIN questions q ON q.id=ea.question_id
                     WHERE ea.attempt_id=? AND ea.question_id=?",
                    [$aid, $qid]
                );
                if (!$row) jsonOut(false, "该题目不属于本次练习");
                if ($row['auto_correct'] !== null) jsonOut(false, "客观题已由系统自动判分，无需自评");
                if ($row['judged_at'] === null) jsonOut(false, "请先提交答案，再查看参考答案并自评");
                $attemptPoints = examB_attemptQuestionPoints($db, $att);
                $points = array_key_exists($qid, $attemptPoints) ? (float)$attemptPoints[$qid] : (float)$row['points'];
                $selfScore = $selfCorrect === 1 ? $points : 0.0;
                $nowDT = gmdate('Y-m-d H:i:s');
                try {
                    $db->exec('BEGIN');
                    dbQuery(
                        $db,
                        "UPDATE exam_answers SET self_correct=?, self_score=?, judged_at=? WHERE id=?",
                        [$selfCorrect, $selfScore, $nowDT, (int)$row['answer_id']]
                    );
                    $sumRow = dbFetchOne($db, "SELECT COALESCE(SUM(self_score), 0) AS s FROM exam_answers WHERE attempt_id=?", [$aid]);
                    dbQuery($db, "UPDATE exam_attempts SET self_score_total=? WHERE id=?", [(float)($sumRow['s'] ?? 0), $aid]);
                    $db->exec('COMMIT');
                } catch (Throwable $e) {
                    @$db->exec('ROLLBACK');
                    jsonOut(false, "保存自评失败：" . $e->getMessage());
                }
                jsonOut(true, $selfCorrect === 1 ? "已标记为掌握" : "已标记为待巩固", [
                    'question_id' => $qid,
                    'self_correct' => $selfCorrect,
                    'self_score' => $selfScore,
                    'points' => $points,
                ]);
                break;

            // ---------- 结束本组并返回战绩/逐题回顾 ----------
            case 'crazy_finish':
                if (!isLoggedIn()) jsonOut(false, "请先登录");
                $uid = (int)getUid();
                $aid = (int)($_POST['attempt_id'] ?? 0);
                $att = freePaperFindCrazyAttempt($db, $aid, $uid);
                if (!$att) jsonOut(false, "作答不存在或无权访问");
                if ($att['status'] !== 'submitted') {
                    $nowDT = gmdate('Y-m-d H:i:s');
                    try {
                        $db->exec('BEGIN');
                        dbQuery($db, "UPDATE exam_attempts SET status='submitted', submitted_at=? WHERE id=? AND status='in_progress'", [$nowDT, $aid]);
                        $db->exec('COMMIT');
                    } catch (Throwable $e) {
                        @$db->exec('ROLLBACK');
                        jsonOut(false, "结束失败：" . $e->getMessage());
                    }
                    try { examB_runAutoGrade($db, $aid); } catch (Throwable $e) { error_log('crazy_finish autograde: ' . $e->getMessage()); }
                    if (platformSetting('platform.quota_practice_mode', 'start') === 'submit') {
                        $submitQuota = platformQuotaInfo((int)$uid, 'practice');
                        if (!platformQuotaConsume((int)$uid, 'practice', !$submitQuota['exempt'])) {
                            error_log('crazy finish quota race: user ' . $uid . ' over daily limit');
                        }
                    }
                }
                $result = examB_buildResult($db, $aid, $uid, false);
                $resultTitle = trim((string)($att['title'] ?? ''));
                $result['title'] = $resultTitle !== '' ? $resultTitle : '疯狂刷题';
                jsonOut(true, "", $result);
                break;

        default:
            jsonOut(false, '未知操作');
    }
    return;
}

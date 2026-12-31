<?php
/**
 * 组卷、考试与自由刷题接口（从 20_action_router.php 拆出）
 *
 * 由分派入口在统一 try/catch 内委托给 practiceAction($db, $action)。
 */

function practiceActionHandles(string $action): bool {
    return in_array($action, [
        'paper_list',
        'paper_get',
        'paper_save',
        'paper_publish',
        'paper_unpublish',
        'paper_delete',
        'attempt_start_exam',
        'attempt_get',
        'attempt_submit',
        'attempt_result',
        'attempt_self_grade',
        'attempt_list_mine',
        'practice_subjects',
        'practice_start',
        'practice_submit',
        'practice_result',
        'practice_self_grade',
    ], true);
}

function practiceAction($db, string $action): void {
    switch ($action) {
            // ============== P1-B1：组卷（管理员） =================
            // =====================================================

            // ---------- 试卷列表 ----------
            case 'paper_list':
                if (!isLoggedIn()) jsonOut(false, "请先登录");
                if (isRoot()) {
                    // 管理端「组卷管理」只展示官方试卷；学生个人试卷仅在各自的「我的试卷」中可见。
                    $rows = dbFetchAll($db, "SELECT * FROM papers WHERE COALESCE(is_personal,0)=0 ORDER BY id DESC");
                } else {
                    $rows = dbFetchAll($db, "SELECT * FROM papers WHERE is_published=1 AND COALESCE(is_personal,0)=0 ORDER BY id DESC");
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
                if ((int)($paper['is_personal'] ?? 0) === 1) jsonOut(false, "试卷不存在");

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
                    $existingPaper = dbFetchOne($db, "SELECT id, is_personal FROM papers WHERE id=?", [$pid]);
                    if (!$existingPaper) {
                        jsonOut(false, "试卷不存在，请刷新后重试");
                    }
                    if ((int)($existingPaper['is_personal'] ?? 0) === 1) {
                        jsonOut(false, "这是用户的个人试卷，请由本人从「自由组卷」中编辑");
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
                            "INSERT INTO papers(name, description, duration_minutes, is_published, created_by, is_personal) VALUES(?,?,?,0,?,0)",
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
                $paper = dbFetchOne($db, "SELECT id, is_personal FROM papers WHERE id=?", [$pid]);
                if (!$paper) jsonOut(false, "试卷不存在，请刷新后重试");
                if ((int)($paper['is_personal'] ?? 0) === 1) jsonOut(false, "个人试卷不支持发布或下架");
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
                $paper = dbFetchOne($db, "SELECT id, is_personal FROM papers WHERE id=?", [$pid]);
                if (!$paper) jsonOut(false, "试卷不存在，请刷新后重试");
                if ((int)($paper['is_personal'] ?? 0) === 1) jsonOut(false, "个人试卷不支持发布或下架");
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
                $paper = dbFetchOne($db, "SELECT id, is_personal FROM papers WHERE id=?", [$pid]);
                if (!$paper) jsonOut(false, "试卷不存在，请刷新后重试");
                if ((int)($paper['is_personal'] ?? 0) === 1) jsonOut(false, "个人试卷请由本人在「自由组卷」中删除");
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

                $paper = dbFetchOne($db, "SELECT * FROM papers WHERE id=? AND COALESCE(is_personal,0)=0", [$pid]);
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
                    // started_at 由 SQLite CURRENT_TIMESTAMP 写入（UTC），显式按 UTC 解析，
                    // 否则在 Asia/Shanghai 时区会被当成 8 小时前开始，导致刚开考就误判超时。
                    $start = strtotime($att['started_at'] . ' UTC');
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
                        // 疯狂刷题会保存自定义标题；普通自由刷题保持原展示。
                        $attemptTitle = trim((string)($r['title'] ?? ''));
                        $r['paper_name'] = $attemptTitle !== '' ? $attemptTitle : '自由刷题';
                        // 找出刷题用的科目（从首题 subject）
                        $sq = dbFetchOne($db,
                            "SELECT q.subject FROM exam_answers ea JOIN questions q ON q.id=ea.question_id WHERE ea.attempt_id=? LIMIT 1",
                            [(int)$r['id']]
                        );
                        $r['subject'] = $sq ? $sq['subject'] : '综合';
                    }
                    $cnt = dbFetchOne($db, "SELECT COUNT(*) AS c FROM exam_answers WHERE attempt_id=?", [(int)$r['id']]);
                    $r['question_count'] = (int)($cnt['c'] ?? 0);
                    $autoAgg = dbFetchOne(
                        $db,
                        "SELECT SUM(auto_score) AS auto_score_total,
                                SUM(CASE WHEN auto_correct=1 THEN 1 ELSE 0 END) AS auto_correct_count,
                                SUM(CASE WHEN auto_correct IS NOT NULL THEN 1 ELSE 0 END) AS auto_graded_count
                         FROM exam_answers WHERE attempt_id=?",
                        [(int)$r['id']]
                    ) ?: [];
                    $r['auto_score_total'] = ($autoAgg['auto_score_total'] ?? null) !== null ? round((float)$autoAgg['auto_score_total'], 2) : null;
                    $r['auto_correct_count'] = (int)($autoAgg['auto_correct_count'] ?? 0);
                    $r['auto_graded_count'] = (int)($autoAgg['auto_graded_count'] ?? 0);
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
                        "INSERT INTO exam_attempts(attempt_type, paper_id, user_id, duration_minutes, status, practice_mode) VALUES('practice', NULL, ?, ?, 'in_progress', 'random')",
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
                    $start = strtotime($att['started_at'] . ' UTC');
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
        default:
            jsonOut(false, '未知操作');
    }
    return;
}

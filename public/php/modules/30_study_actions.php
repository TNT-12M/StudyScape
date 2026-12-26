<?php
/**
 * 今日学习台 · 接口（action 前缀 study_*，全部只读）
 *
 * 把散落在各功能岛的学习数据（知识点掌握度与复习队列、错题本、自由刷题、
 * 组卷考试、课程进度、打卡、积分）聚合成两份视图：
 *   study_today  —— 今日该做什么（行动卡 + 待办计数）
 *   study_report —— 过去 N 天学得怎么样（趋势 + 薄弱知识点）
 *
 * 口径与既有实现严格对齐，不重复造轮子：
 *   - 复习队列：同 knowledgeActionLearningOverview —— next_review_at <= datetime('now') 且知识点 status='published'
 *   - 错题攻克：错题本条目在其加入时间之后，该题出现 is_correct=1 的作答记录即视为已消灭
 *   - 连续打卡：直接复用 gameIslandStreak()（Asia/Shanghai）
 *   - 日期归属：库内时间戳为 UTC，按中国日期聚合用 +8 hours
 */

function studyActionHandles(string $action): bool {
    return str_starts_with($action, 'study_');
}

/** 中国日期（YYYY-MM-DD），用于 SQL 里 date(col,'+8 hours') 的同口径比较 */
function studyChinaDate(int $offsetDays = 0): string {
    $tz = new DateTimeZone('Asia/Shanghai');
    $d = new DateTimeImmutable('today', $tz);
    if ($offsetDays !== 0) $d = $d->modify(($offsetDays > 0 ? '+' : '') . $offsetDays . ' days');
    return $d->format('Y-m-d');
}

/** 待复习知识点（含标题），limit 控制预览条数 */
function studyDuePoints($db, int $uid, int $limit = 3, int $offset = 0): array {
    return dbFetchAll($db,
        "SELECT s.knowledge_point_id, s.mastery, s.status, s.next_review_at, s.last_studied_at,
                kp.title, kp.subject, kp.education_level, kp.grade, kp.chapter
         FROM knowledge_learning_state s
         JOIN knowledge_points kp ON kp.id=s.knowledge_point_id
         WHERE s.user_id=? AND kp.status='published'
           AND s.next_review_at IS NOT NULL AND s.next_review_at <= datetime('now')
         ORDER BY s.next_review_at ASC
         LIMIT ? OFFSET ?",
        [$uid, $limit, $offset]);
}

/**
 * 错题本统计：总数 / 近 7 天新增 / 已攻克 / 待消灭，并给前几条待消灭预览。
 * 已攻克 = 该题在加入错题本之后有 is_correct=1 的知识点作答，或有 auto_correct/self_correct=1 的试卷作答。
 */
function studyWrongBookStats($db, int $uid): array {
    $total = (int)(dbFetchOne($db, "SELECT COUNT(*) AS c FROM wrong_book WHERE user_id=?", [$uid])['c'] ?? 0);
    if ($total === 0) {
        return ['total' => 0, 'recent' => 0, 'conquered' => 0, 'pending' => 0, 'items' => []];
    }
    $recent = (int)(dbFetchOne($db,
        "SELECT COUNT(*) AS c FROM wrong_book WHERE user_id=? AND created_at >= datetime('now','-7 days')",
        [$uid])['c'] ?? 0);

    $conquered = (int)(dbFetchOne($db,
        "SELECT COUNT(*) AS c FROM wrong_book w WHERE w.user_id=? AND (
             EXISTS (SELECT 1 FROM knowledge_answers ka
                     WHERE ka.user_id=w.user_id AND ka.question_id=w.question_id
                       AND ka.is_correct=1 AND COALESCE(ka.submitted_at, ka.updated_at) > w.created_at)
             OR EXISTS (SELECT 1 FROM exam_answers ea
                        JOIN exam_attempts at ON at.id=ea.attempt_id
                        WHERE ea.question_id=w.question_id
                          AND at.user_id=w.user_id
                          AND at.submitted_at > w.created_at
                          AND COALESCE(ea.auto_correct, ea.self_correct)=1)
        )", [$uid])['c'] ?? 0);

    $items = dbFetchAll($db,
        "SELECT w.question_id, w.knowledge_id, w.source, w.created_at, kp.title AS knowledge_title
         FROM wrong_book w
         LEFT JOIN knowledge_points kp ON kp.id=w.knowledge_id
         WHERE w.user_id=? AND NOT (
             EXISTS (SELECT 1 FROM knowledge_answers ka
                     WHERE ka.user_id=w.user_id AND ka.question_id=w.question_id
                       AND ka.is_correct=1 AND COALESCE(ka.submitted_at, ka.updated_at) > w.created_at)
             OR EXISTS (SELECT 1 FROM exam_answers ea
                        JOIN exam_attempts at ON at.id=ea.attempt_id
                        WHERE ea.question_id=w.question_id
                          AND at.user_id=w.user_id
                          AND at.submitted_at > w.created_at
                          AND COALESCE(ea.auto_correct, ea.self_correct)=1)
        )
         ORDER BY w.created_at DESC
         LIMIT 5",
        [$uid]);

    return [
        'total'     => $total,
        'recent'    => $recent,
        'conquered' => $conquered,
        'pending'   => max(0, $total - $conquered),
        'items'     => array_map(static fn($r) => [
            'question_id'     => (int)$r['question_id'],
            'knowledge_id'    => (int)($r['knowledge_id'] ?? 0),
            'knowledge_title' => (string)($r['knowledge_title'] ?? ''),
            'source'          => (string)($r['source'] ?? ''),
            'added_at'        => platformUtcToChina($r['created_at'] ?? null),
        ], $items),
    ];
}

/** 今日知识点作答与正确率（按中国日期归属） */
function studyTodayAnswers($db, int $uid): array {
    $row = dbFetchOne($db,
        "SELECT COUNT(*) AS total,
                SUM(CASE WHEN is_correct=1 THEN 1 ELSE 0 END) AS right_c
         FROM knowledge_answers
         WHERE user_id=? AND date(COALESCE(submitted_at, updated_at),'+8 hours')=?",
        [$uid, studyChinaDate()]);
    $total = (int)($row['total'] ?? 0);
    $right = (int)($row['right_c'] ?? 0);
    return ['total' => $total, 'right' => $right, 'accuracy' => $total > 0 ? round($right * 100 / $total, 1) : null];
}

/** 今日已提交的作答（自由刷题 + 组卷考试） */
function studyTodayAttempts($db, int $uid): array {
    $rows = dbFetchAll($db,
        "SELECT attempt_type, COUNT(*) AS c
         FROM exam_attempts
         WHERE user_id=? AND status='submitted'
           AND date(submitted_at,'+8 hours')=?
         GROUP BY attempt_type",
        [$uid, studyChinaDate()]);
    $out = ['practice' => 0, 'exam' => 0];
    foreach ($rows as $r) {
        $t = (string)($r['attempt_type'] ?? '');
        if (isset($out[$t])) $out[$t] = (int)$r['c'];
    }
    return $out;
}

/** 下一个该学的课时：最近接触课程里最早未完成的那一节 */
function studyNextLesson($db, int $uid): ?array {
    $row = dbFetchOne($db,
        "SELECT lp.course_id, lp.lesson_id, lp.status, lp.watched_seconds, lp.updated_at,
                c.title AS course_title, l.title AS lesson_title, l.sort_order
         FROM lesson_progress lp
         JOIN courses c ON c.id=lp.course_id
         JOIN lessons l ON l.id=lp.lesson_id
         WHERE lp.user_id=? AND lp.status<>'completed'
         ORDER BY lp.updated_at DESC
         LIMIT 1",
        [$uid]);
    if (!$row) return null;
    return [
        'course_id'    => (int)$row['course_id'],
        'course_title' => (string)$row['course_title'],
        'lesson_id'    => (int)$row['lesson_id'],
        'lesson_title' => (string)$row['lesson_title'],
        'status'       => (string)$row['status'],
        'updated_at'   => platformUtcToChina($row['updated_at'] ?? null),
    ];
}

/** 未完成的刷题草稿（可以继续练） */
function studyOpenDrafts($db, int $uid): int {
    return (int)(dbFetchOne($db,
        "SELECT COUNT(*) AS c FROM practice_drafts WHERE user_id=?", [$uid])['c'] ?? 0);
}

/** 今日积分净增 */
function studyPointsToday($db, int $uid): int {
    $row = dbFetchOne($db,
        "SELECT COALESCE(SUM(delta),0) AS s FROM point_logs
         WHERE user_id=? AND date(created_at,'+8 hours')=?",
        [$uid, studyChinaDate()]);
    return (int)($row['s'] ?? 0);
}

/** study_today · 今日学习台 */
function studyActionToday($db): void {
    if (!isLoggedIn()) jsonOut(false, '请先登录');
    $uid = (int)getUid();

    $due      = studyDuePoints($db, $uid, 5);
    $wrong    = studyWrongBookStats($db, $uid);
    $answers  = studyTodayAnswers($db, $uid);
    $attempts = studyTodayAttempts($db, $uid);
    $lesson   = studyNextLesson($db, $uid);
    $drafts   = studyOpenDrafts($db, $uid);
    $user     = platformUser($uid);

    $dueRow = dbFetchOne($db,
        "SELECT COUNT(*) AS c FROM knowledge_learning_state s
         JOIN knowledge_points kp ON kp.id=s.knowledge_point_id
         WHERE s.user_id=? AND kp.status='published'
           AND s.next_review_at IS NOT NULL AND s.next_review_at <= datetime('now')",
        [$uid]);

    $checkin = dbFetchOne($db,
        "SELECT 1 AS x FROM game_checkins WHERE user_id=? AND game_key='island' AND checkin_date=?",
        [$uid, studyChinaDate()]);

    // 学习状态计数（与 knowledgeActionLearningOverview 同口径）
    $statusRows = dbFetchAll($db,
        "SELECT s.status, COUNT(*) AS c FROM knowledge_learning_state s
         JOIN knowledge_points kp ON kp.id=s.knowledge_point_id
         WHERE s.user_id=? AND kp.status='published' GROUP BY s.status", [$uid]);
    $learning = 0; $mastered = 0;
    foreach ($statusRows as $r) {
        if ($r['status'] === 'learning') $learning = (int)$r['c'];
        if ($r['status'] === 'mastered') $mastered = (int)$r['c'];
    }

    // 行动建议：按紧迫度排，最多 3 条
    $tasks = [];
    $dueCount = (int)($dueRow['c'] ?? 0);
    if ($dueCount > 0) $tasks[] = ['key' => 'review', 'priority' => 1, 'count' => $dueCount,
        'text' => "有 {$dueCount} 个知识点到复习期了，先过一遍记忆最划算"];
    if ($wrong['pending'] > 0) $tasks[] = ['key' => 'wrong_book', 'priority' => 2, 'count' => $wrong['pending'],
        'text' => "错题本还有 {$wrong['pending']} 道没攻克，重做到会为止"];
    if ($lesson) $tasks[] = ['key' => 'course', 'priority' => 3, 'count' => 1,
        'text' => '接着上次的课时学：' . $lesson['course_title'] . ' · ' . $lesson['lesson_title']];
    if ($drafts > 0) $tasks[] = ['key' => 'draft', 'priority' => 4, 'count' => $drafts,
        'text' => "有 {$drafts} 组没练完的题，回来接着做"];
    if ($attempts['practice'] === 0 && $answers['total'] === 0) $tasks[] = ['key' => 'practice', 'priority' => 5, 'count' => 0,
        'text' => '今天还没动笔，刷一组题保持手感'];
    if (!$checkin) $tasks[] = ['key' => 'checkin', 'priority' => 6, 'count' => 1,
        'text' => '今天还没打卡，去化学星球领今日奖励'];
    usort($tasks, static fn($a, $b) => $a['priority'] <=> $b['priority']);
    $tasks = array_slice($tasks, 0, 3);

    jsonOut(true, '', [
        'date'      => studyChinaDate(),
        'review'    => [
            'due_count' => $dueCount,
            'items'     => array_map(static fn($r) => [
                'knowledge_id'   => (int)$r['knowledge_point_id'],
                'title'          => (string)$r['title'],
                'subject'        => (string)$r['subject'],
                'mastery'        => (int)$r['mastery'],
                'next_review_at' => platformUtcToChina($r['next_review_at'] ?? null),
            ], $due),
        ],
        'wrong'     => $wrong,
        'answers'   => $answers,
        'attempts'  => $attempts,
        'lesson'    => $lesson,
        'drafts'    => $drafts,
        'mastery'   => ['learning' => $learning, 'mastered' => $mastered],
        'checkin'   => ['checked_today' => (bool)$checkin, 'streak' => gameIslandStreak($db, $uid)],
        'points'    => ['balance' => (int)($user['points'] ?? 0), 'today' => studyPointsToday($db, $uid)],
        'tasks'     => $tasks,
    ]);
}

/** study_report · 区间学习报告（days=7|30|90，默认 30） */
function studyActionReport($db): void {
    if (!isLoggedIn()) jsonOut(false, '请先登录');
    $uid  = (int)getUid();
    $days = (int)($_GET['days'] ?? 30);
    if (!in_array($days, [7, 30, 90], true)) $days = 30;

    $startChina = studyChinaDate(-($days - 1));   // 含今天，往前 days-1 天
    $startUtc   = date('Y-m-d 00:00:00', strtotime($startChina . ' 00:00:00 Asia/Shanghai') - 8 * 3600);

    // 1) 每日序列（知识点作答为主口径）
    $dayRows = dbFetchAll($db,
        "SELECT date(COALESCE(submitted_at, updated_at),'+8 hours') AS d,
                COUNT(*) AS total, SUM(CASE WHEN is_correct=1 THEN 1 ELSE 0 END) AS right_c
         FROM knowledge_answers
         WHERE user_id=? AND COALESCE(submitted_at, updated_at) >= ?
         GROUP BY d", [$uid, $startUtc]);
    $byDay = [];
    foreach ($dayRows as $r) $byDay[(string)$r['d']] = [(int)$r['total'], (int)$r['right_c']];
    $daily = [];
    for ($i = $days - 1; $i >= 0; $i--) {
        $d = studyChinaDate(-$i);
        $t = $byDay[$d][0] ?? 0;
        $c = $byDay[$d][1] ?? 0;
        $daily[] = ['date' => $d, 'total' => $t, 'right' => $c,
            'accuracy' => $t > 0 ? round($c * 100 / $t, 1) : null];
    }

    // 2) 汇总
    $sum = dbFetchOne($db,
        "SELECT COUNT(*) AS total, SUM(CASE WHEN is_correct=1 THEN 1 ELSE 0 END) AS right_c,
                COUNT(DISTINCT knowledge_point_id) AS points
         FROM knowledge_answers
         WHERE user_id=? AND COALESCE(submitted_at, updated_at) >= ?", [$uid, $startUtc]);
    $total = (int)($sum['total'] ?? 0);
    $right = (int)($sum['right_c'] ?? 0);
    $activeDays = 0;
    foreach ($daily as $d) if ($d['total'] > 0) $activeDays++;

    $exams = ['practice' => 0, 'exam' => 0];
    foreach (dbFetchAll($db,
        "SELECT attempt_type, COUNT(*) AS c FROM exam_attempts
         WHERE user_id=? AND status='submitted' AND submitted_at >= ? GROUP BY attempt_type",
        [$uid, $startUtc]) as $r) {
        $t = (string)($r['attempt_type'] ?? '');
        if (isset($exams[$t])) $exams[$t] = (int)$r['c'];
    }

    // 3) 薄弱知识点：区间内错题多且正确率低（至少 3 题）
    $weak = dbFetchAll($db,
        "SELECT ka.knowledge_point_id AS kid, kp.title, kp.subject,
                COUNT(*) AS total, SUM(CASE WHEN ka.is_correct=0 THEN 1 ELSE 0 END) AS wrong_c
         FROM knowledge_answers ka
         JOIN knowledge_points kp ON kp.id=ka.knowledge_point_id
         WHERE ka.user_id=? AND kp.status='published' AND COALESCE(ka.submitted_at, ka.updated_at) >= ?
         GROUP BY ka.knowledge_point_id, kp.title, kp.subject
         HAVING total >= 3
         ORDER BY (wrong_c * 1.0 / total) DESC, wrong_c DESC
         LIMIT 5", [$uid, $startUtc]);

    // 4) 分学科分布
    $subjects = dbFetchAll($db,
        "SELECT kp.subject AS subject, COUNT(*) AS total,
                SUM(CASE WHEN ka.is_correct=1 THEN 1 ELSE 0 END) AS right_c
         FROM knowledge_answers ka
         JOIN knowledge_points kp ON kp.id=ka.knowledge_point_id
         WHERE ka.user_id=? AND COALESCE(ka.submitted_at, ka.updated_at) >= ?
         GROUP BY kp.subject ORDER BY total DESC LIMIT 10", [$uid, $startUtc]);

    // 5) 课程 / 复习 / 打卡 / 积分
    $lessons = (int)(dbFetchOne($db,
        "SELECT COUNT(*) AS c FROM lesson_progress
         WHERE user_id=? AND status='completed' AND completed_at >= ?", [$uid, $startUtc])['c'] ?? 0);
    $reviewed = (int)(dbFetchOne($db,
        "SELECT COUNT(*) AS c FROM knowledge_learning_state
         WHERE user_id=? AND last_reviewed_at >= ?", [$uid, $startUtc])['c'] ?? 0);
    $checkinDays = (int)(dbFetchOne($db,
        "SELECT COUNT(DISTINCT checkin_date) AS c FROM game_checkins
         WHERE user_id=? AND game_key='island' AND checkin_date >= ?", [$uid, $startChina])['c'] ?? 0);
    $pointsNet = (int)(dbFetchOne($db,
        "SELECT COALESCE(SUM(delta),0) AS s FROM point_logs WHERE user_id=? AND created_at >= ?",
        [$uid, $startUtc])['s'] ?? 0);
    $wrongAdded = (int)(dbFetchOne($db,
        "SELECT COUNT(*) AS c FROM wrong_book WHERE user_id=? AND created_at >= ?", [$uid, $startUtc])['c'] ?? 0);

    jsonOut(true, '', [
        'days'    => $days,
        'range'   => ['from' => $startChina, 'to' => studyChinaDate()],
        'summary' => [
            'answers'      => $total,
            'accuracy'     => $total > 0 ? round($right * 100 / $total, 1) : null,
            'active_days'  => $activeDays,
            'points_touched' => (int)($sum['points'] ?? 0),
            'practice'     => $exams['practice'],
            'exams'        => $exams['exam'],
            'lessons_done' => $lessons,
            'reviews_done' => $reviewed,
            'checkin_days' => $checkinDays,
            'wrong_added'  => $wrongAdded,
            'points_net'   => $pointsNet,
        ],
        'daily'    => $daily,
        'weak'     => array_map(static fn($r) => [
            'knowledge_id' => (int)$r['kid'], 'title' => (string)$r['title'],
            'subject' => (string)$r['subject'], 'total' => (int)$r['total'], 'wrong' => (int)$r['wrong_c'],
            'accuracy' => round(((int)$r['total'] - (int)$r['wrong_c']) * 100 / max(1, (int)$r['total']), 1),
        ], $weak),
        'subjects' => array_map(static fn($r) => [
            'subject' => (string)$r['subject'], 'total' => (int)$r['total'],
            'accuracy' => (int)$r['total'] > 0 ? round((int)$r['right_c'] * 100 / (int)$r['total'], 1) : null,
        ], $subjects),
    ]);
}

function studyAction($db, string $action): void {
    switch ($action) {
        case 'study_today':  studyActionToday($db);  break;
        case 'study_report': studyActionReport($db); break;
        default: jsonOut(false, '未知接口: ' . $action);
    }
}

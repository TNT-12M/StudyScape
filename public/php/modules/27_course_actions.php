<?php
/**
 * 课程系统 · 接口（action 前缀 course_* / admin_course_*）
 *
 * 用户端：课程列表、课程详情、课时播放与进度、课后练习、我的学习。
 * 管理端：课程/课时 CRUD、题目与知识点关联、学习进度查看。
 * 视频复用 knowledge_media_files（purpose=course），鉴权播放见 22_knowledge_actions.php。
 */

function courseActionHandles(string $action): bool {
    return str_starts_with($action, 'course_') || str_starts_with($action, 'admin_course_');
}

function courseRequirePostForWrite(string $action): void {
    static $readActions = [
        'course_list', 'course_detail', 'course_lesson', 'course_my_learning',
        'admin_course_list', 'admin_course_get', 'admin_course_progress_list',
    ];
    if (in_array($action, $readActions, true)) return;
    if (strtoupper((string)($_SERVER['REQUEST_METHOD'] ?? 'GET')) !== 'POST') {
        jsonOut(false, '请使用 POST');
    }
}

function courseAction($db, string $action): void {
    courseRequirePostForWrite($action);
    switch ($action) {
        // ============================================================
        // 用户端
        // ============================================================

        case 'course_list': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            [$page, $size, $offset] = platformPageParams(12, 50);
            $where = ["status='published'"]; $args = [];
            $subject = platformReq('subject');
            if ($subject !== '') { $where[] = 'subject=?'; $args[] = $subject; }
            $level = platformReq('education_level');
            if ($level !== '') { $where[] = 'education_level=?'; $args[] = validateEducationLevel($level); }
            $keyword = platformReq('keyword');
            if ($keyword !== '') { $where[] = '(title LIKE ? OR summary LIKE ? OR description LIKE ?)'; $args[] = "%{$keyword}%"; $args[] = "%{$keyword}%"; $args[] = "%{$keyword}%"; }
            $w = implode(' AND ', $where);
            $total = (int)(dbFetchOne($db, "SELECT COUNT(*) AS c FROM courses WHERE {$w}", $args)['c'] ?? 0);
            $rows = dbFetchAll($db, "SELECT id, title, summary, subject, education_level, grade, cover, theme, tags, access_level, trial_lessons, sort_order, published_at
                FROM courses WHERE {$w} ORDER BY sort_order ASC, id DESC LIMIT ? OFFSET ?", array_merge($args, [$size, $offset]));
            $user = platformUser($uid);
            $vip = platformVipInfo($uid, $user);
            $isAdmin = in_array((string)($user['role'] ?? 'user'), ['root', 'content_admin'], true);
            $ids = array_column($rows, 'id');
            $lessonCounts = []; $progressCounts = [];
            if ($ids) {
                $in = implode(',', array_fill(0, count($ids), '?'));
                foreach (dbFetchAll($db, "SELECT course_id, COUNT(*) AS c FROM lessons WHERE status='published' AND course_id IN ({$in}) GROUP BY course_id", $ids) as $r) {
                    $lessonCounts[(int)$r['course_id']] = (int)$r['c'];
                }
                foreach (dbFetchAll($db, "SELECT course_id, COUNT(*) AS c FROM lesson_progress WHERE user_id=? AND status='completed' AND course_id IN ({$in}) GROUP BY course_id", array_merge([$uid], $ids)) as $r) {
                    $progressCounts[(int)$r['course_id']] = (int)$r['c'];
                }
            }
            foreach ($rows as &$r) {
                $access = courseAccess((bool)$vip['active'], $isAdmin, $r);
                $totalLessons = $lessonCounts[(int)$r['id']] ?? 0;
                $done = $progressCounts[(int)$r['id']] ?? 0;
                $r['tags'] = json_decode((string)$r['tags'], true) ?: [];
                $r['access'] = $access;
                $r['lesson_total'] = $totalLessons;
                $r['lesson_completed'] = $done;
                $r['progress_percent'] = $totalLessons > 0 ? (int)floor($done * 100 / $totalLessons) : 0;
                $r['published_at'] = platformUtcToChina($r['published_at'] ?? null);
            }
            unset($r);
            jsonOut(true, '', ['courses' => $rows, 'total' => $total, 'page' => $page, 'page_size' => $size, 'vip_active' => (bool)$vip['active']]);
            break;
        }

        case 'course_detail': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            $id = platformReqInt('id', 0);
            $course = dbFetchOne($db, "SELECT * FROM courses WHERE id=? AND status='published'", [$id]);
            if (!$course) jsonOut(false, '课程不存在或未发布');
            $user = platformUser($uid);
            $vip = platformVipInfo($uid, $user);
            $isAdmin = in_array((string)($user['role'] ?? 'user'), ['root', 'content_admin'], true);
            $access = courseAccess((bool)$vip['active'], $isAdmin, $course);

            $lessons = dbFetchAll($db, "SELECT id, title, summary, unit, duration_minutes, sort_order, video_token FROM lessons WHERE course_id=? AND status='published' ORDER BY sort_order ASC, id ASC", [$id]);
            $progressRows = dbFetchAll($db, "SELECT lesson_id, status, watched_seconds, last_position, completed_at FROM lesson_progress WHERE user_id=? AND course_id=?", [$uid, $id]);
            $progressMap = [];
            foreach ($progressRows as $p) $progressMap[(int)$p['lesson_id']] = $p;

            $outline = [];
            foreach ($lessons as $i => $l) {
                $accessible = courseLessonAccessible($course, $access, $i);
                $p = $progressMap[(int)$l['id']] ?? null;
                $outline[] = [
                    'id' => (int)$l['id'],
                    'index' => $i + 1,
                    'title' => (string)$l['title'],
                    'summary' => (string)$l['summary'],
                    'unit' => (string)$l['unit'],
                    'duration_minutes' => (int)$l['duration_minutes'],
                    'has_video' => (string)$l['video_token'] !== '',
                    'accessible' => $accessible,
                    'trial' => !$accessible,
                    'progress_status' => $p['status'] ?? '',
                    'last_position' => (int)($p['last_position'] ?? 0),
                    'completed_at' => platformUtcToChina($p['completed_at'] ?? null),
                ];
            }
            $knowledge = dbFetchAll($db, "SELECT kp.id, kp.title, kp.subject, kp.status FROM course_knowledge_links l
                JOIN knowledge_points kp ON kp.id=l.knowledge_point_id WHERE l.course_id=? ORDER BY l.sort_order ASC, kp.id ASC", [$id]);
            $course['tags'] = json_decode((string)$course['tags'], true) ?: [];
            $course['knowledge_points'] = $knowledge;
            jsonOut(true, '', [
                'course' => $course,
                'access' => $access,
                'lessons' => $outline,
                'progress' => courseProgressSummary($db, $uid, $id, count($lessons)),
            ]);
            break;
        }

        case 'course_lesson': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            $lessonId = platformReqInt('lesson_id', 0);
            $lesson = dbFetchOne($db, "SELECT * FROM lessons WHERE id=? AND status='published'", [$lessonId]);
            if (!$lesson) jsonOut(false, '课时不存在或未发布');
            $course = dbFetchOne($db, "SELECT * FROM courses WHERE id=? AND status='published'", [(int)$lesson['course_id']]);
            if (!$course) jsonOut(false, '课程不存在或未发布');
            $user = platformUser($uid);
            $vip = platformVipInfo($uid, $user);
            $isAdmin = in_array((string)($user['role'] ?? 'user'), ['root', 'content_admin'], true);
            $access = courseAccess((bool)$vip['active'], $isAdmin, $course);
            $all = dbFetchAll($db, "SELECT id FROM lessons WHERE course_id=? AND status='published' ORDER BY sort_order ASC, id ASC", [(int)$course['id']]);
            $index = 0; $ids = [];
            foreach ($all as $i => $row) { $ids[] = (int)$row['id']; if ((int)$row['id'] === $lessonId) $index = $i; }
            $accessible = courseLessonAccessible($course, $access, $index);
            if (!$accessible) {
                jsonOut(true, 'VIP 课程课时', [
                    'locked' => true,
                    'lesson' => ['id' => $lessonId, 'title' => $lesson['title'], 'index' => $index + 1],
                    'course' => ['id' => (int)$course['id'], 'title' => $course['title'], 'access_level' => $access['access_level'], 'trial_lessons' => $access['trial_lessons']],
                ]);
            }
            $playback = coursePlaybackUrl((string)$lesson['video_token'], $uid);
            // 首次打开即记为学习中
            dbQuery($db, "INSERT INTO lesson_progress(user_id, course_id, lesson_id, status, updated_at) VALUES(?,?,?,'learning',CURRENT_TIMESTAMP)
                ON CONFLICT(user_id, lesson_id) DO UPDATE SET updated_at=CURRENT_TIMESTAMP", [$uid, (int)$course['id'], $lessonId]);
            $progress = dbFetchOne($db, 'SELECT * FROM lesson_progress WHERE user_id=? AND lesson_id=?', [$uid, $lessonId]);
            $questions = dbFetchAll($db, 'SELECT question_id FROM lesson_question_links WHERE lesson_id=? ORDER BY sort_order ASC, question_id ASC', [$lessonId]);
            $lessonMaterials = dbFetchAll($db, "SELECT m.id, m.filename, m.file_size, m.mime_type, m.access_level
                FROM lesson_material_links l JOIN materials m ON m.id=l.material_id
                WHERE l.lesson_id=? AND COALESCE(m.audit_status,'approved')='approved'
                ORDER BY l.sort_order ASC, m.id ASC", [$lessonId]);
            jsonOut(true, '', [
                'locked' => false,
                'lesson' => [
                    'id' => (int)$lesson['id'],
                    'course_id' => (int)$lesson['course_id'],
                    'title' => (string)$lesson['title'],
                    'summary' => (string)$lesson['summary'],
                    'unit' => (string)$lesson['unit'],
                    'content_html' => (string)$lesson['content_html'],
                    'duration_minutes' => (int)$lesson['duration_minutes'],
                    'index' => $index + 1,
                ],
                'playback' => $playback,
                'course' => ['id' => (int)$course['id'], 'title' => $course['title'], 'access_level' => $access['access_level']],
                'progress' => [
                    'status' => $progress['status'] ?? 'learning',
                    'last_position' => (int)($progress['last_position'] ?? 0),
                    'watched_seconds' => (int)($progress['watched_seconds'] ?? 0),
                    'completed_at' => platformUtcToChina($progress['completed_at'] ?? null),
                ],
                'question_count' => count($questions),
                'materials' => $lessonMaterials,
                'prev_lesson_id' => $index > 0 ? $ids[$index - 1] : null,
                'next_lesson_id' => $index < count($ids) - 1 ? $ids[$index + 1] : null,
                'course_progress' => courseProgressSummary($db, $uid, (int)$course['id']),
            ]);
            break;
        }

        case 'course_progress_save': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            $lessonId = platformReqInt('lesson_id', 0);
            $position = max(0, min(86400 * 3, platformReqInt('position', 0)));
            $completed = platformReqInt('completed', 0) ? 1 : 0;
            $lesson = dbFetchOne($db, "SELECT l.*, c.access_level, c.trial_lessons, c.status AS course_status FROM lessons l JOIN courses c ON c.id=l.course_id WHERE l.id=? AND l.status='published' AND c.status='published'", [$lessonId]);
            if (!$lesson) jsonOut(false, '课时不存在或未发布');
            $user = platformUser($uid);
            $vip = platformVipInfo($uid, $user);
            $isAdmin = in_array((string)($user['role'] ?? 'user'), ['root', 'content_admin'], true);
            $access = courseAccess((bool)$vip['active'], $isAdmin, $lesson);
            $all = dbFetchAll($db, 'SELECT id FROM lessons WHERE course_id=? AND status=\'published\' ORDER BY sort_order ASC, id ASC', [(int)$lesson['course_id']]);
            $index = 0;
            foreach ($all as $i => $row) { if ((int)$row['id'] === $lessonId) $index = $i; }
            if (!courseLessonAccessible($lesson, $access, $index)) jsonOut(false, '该课时暂未解锁');
            $completedAt = $completed ? platformNowUtc() : null;
            dbQuery($db, "INSERT INTO lesson_progress(user_id, course_id, lesson_id, status, watched_seconds, last_position, completed_at, updated_at)
                VALUES(?,?,?,?,?,?,?,CURRENT_TIMESTAMP)
                ON CONFLICT(user_id, lesson_id) DO UPDATE SET
                    status=CASE WHEN excluded.status='completed' THEN 'completed' ELSE lesson_progress.status END,
                    watched_seconds=MAX(lesson_progress.watched_seconds, excluded.watched_seconds),
                    last_position=excluded.last_position,
                    completed_at=COALESCE(lesson_progress.completed_at, excluded.completed_at),
                    updated_at=CURRENT_TIMESTAMP",
                [$uid, (int)$lesson['course_id'], $lessonId, $completed ? 'completed' : 'learning', $position, $position, $completedAt]);
            if ($completed) platformStatsBump('course_lesson_completed');
            jsonOut(true, $completed ? '课时已完成' : '进度已保存', [
                'progress' => courseProgressSummary($db, $uid, (int)$lesson['course_id']),
            ]);
            break;
        }

        case 'course_practice_start': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            $lessonId = platformReqInt('lesson_id', 0);
            $lesson = dbFetchOne($db, "SELECT l.*, c.access_level, c.trial_lessons, c.status AS course_status FROM lessons l JOIN courses c ON c.id=l.course_id WHERE l.id=? AND l.status='published' AND c.status='published'", [$lessonId]);
            if (!$lesson) jsonOut(false, '课时不存在或未发布');
            $user = platformUser($uid);
            $vip = platformVipInfo($uid, $user);
            $isAdmin = in_array((string)($user['role'] ?? 'user'), ['root', 'content_admin'], true);
            $access = courseAccess((bool)$vip['active'], $isAdmin, $lesson);
            $all = dbFetchAll($db, "SELECT id FROM lessons WHERE course_id=? AND status='published' ORDER BY sort_order ASC, id ASC", [(int)$lesson['course_id']]);
            $index = 0;
            foreach ($all as $i => $row) { if ((int)$row['id'] === $lessonId) $index = $i; }
            if (!courseLessonAccessible($lesson, $access, $index)) jsonOut(false, '该课时暂未解锁');

            $links = dbFetchAll($db, 'SELECT question_id FROM lesson_question_links WHERE lesson_id=? ORDER BY sort_order ASC, question_id ASC', [$lessonId]);
            if (!$links) jsonOut(false, '该课时还没有课后练习');
            if (!siteRateAllowed('course_practice_' . $uid, 30, 60)) jsonOut(false, '操作过于频繁，请稍后再试');
            $qids = array_map(static fn($r) => (int)$r['question_id'], $links);
            $in = implode(',', array_fill(0, count($qids), '?'));
            $qrows = dbFetchAll($db, "SELECT * FROM questions WHERE id IN ({$in})", $qids);
            if (!$qrows) jsonOut(false, '课后练习题目不存在');
            // 只保留真实存在的题目，避免为不存在的 question_id 建作答行
            $existingIds = array_map(static fn($r) => (int)$r['id'], $qrows);
            $qids = array_values(array_filter($qids, static fn($id) => in_array($id, $existingIds, true)));
            if (!$qids) jsonOut(false, '课后练习题目不存在');
            // 校验全部通过后才占用配额，失败路径不扣次数
            platformQuotaGate($uid, 'practice');
            $quotaInfo = platformQuotaInfo($uid, 'practice');
            $quotaReserved = false;
            if (platformSetting('platform.quota_practice_mode', 'start') !== 'submit') {
                if (!platformQuotaConsume($uid, 'practice', !$quotaInfo['exempt'])) {
                    jsonOut(false, '今日刷题次数已用完，请明天再来或开通 VIP');
                }
                $quotaReserved = true;
            }
            try {
                $db->exec('BEGIN');
                dbQuery($db, "INSERT INTO exam_attempts(attempt_type, paper_id, user_id, duration_minutes, status) VALUES('practice', NULL, ?, 0, 'in_progress')", [$uid]);
                $aid = (int)$db->lastInsertRowID();
                foreach ($qids as $qid) {
                    dbQuery($db, 'INSERT INTO exam_answers(attempt_id, question_id) VALUES(?,?)', [$aid, $qid]);
                }
                $db->exec('COMMIT');
            } catch (Throwable $e) {
                try { $db->exec('ROLLBACK'); } catch (Throwable $_) {}
                if ($quotaReserved) platformQuotaRefund($uid, 'practice');
                jsonOut(false, '开始练习失败：' . $e->getMessage());
            }
            platformStatsBump('practice_started');
            platformStatsBump('course_practice_started');
            $byId = [];
            foreach ($qrows as $q) {
                $q['options'] = $q['options'] ? json_decode($q['options'], true) : null;
                $q['difficulty'] = (int)$q['difficulty'];
                $q['points'] = (float)$q['points'];
                $q = decorateQuestion($q);
                unset($q['correct_answer'], $q['explanation']);
                $byId[(int)$q['id']] = $q;
            }
            $questions = [];
            foreach ($qids as $qid) { if (isset($byId[$qid])) $questions[] = $byId[$qid]; }
            jsonOut(true, '', [
                'attempt_id' => $aid,
                'attempt' => examB_getAttemptRow($db, $aid),
                'lesson_id' => $lessonId,
                'questions' => $questions,
            ]);
            break;
        }

        case 'course_my_learning': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            $rows = dbFetchAll($db, "SELECT c.id, c.title, c.subject, c.education_level, c.cover,
                    COUNT(p.id) AS touched,
                    SUM(CASE WHEN p.status='completed' THEN 1 ELSE 0 END) AS done,
                    MAX(p.updated_at) AS last_at
                FROM lesson_progress p JOIN courses c ON c.id=p.course_id
                WHERE p.user_id=? AND c.status='published'
                GROUP BY c.id ORDER BY last_at DESC LIMIT 30", [$uid]);
            foreach ($rows as &$r) {
                $r['last_at'] = platformUtcToChina($r['last_at'] ?? null);
                $r['done'] = (int)$r['done'];
                $r['touched'] = (int)$r['touched'];
            }
            unset($r);
            jsonOut(true, '', ['courses' => $rows]);
            break;
        }

        // ============================================================
        // 管理端
        // ============================================================

        case 'admin_course_list': {
            requireContentPermission('knowledge_manage');
            [$page, $size, $offset] = platformPageParams(20, 100);
            $where = ['1=1']; $args = [];
            $status = platformReq('status');
            if ($status !== '' && $status !== 'all') { $where[] = 'c.status=?'; $args[] = courseValidStatus($status); }
            $keyword = platformReq('keyword');
            if ($keyword !== '') { $where[] = '(c.title LIKE ? OR c.subject LIKE ?)'; $args[] = "%{$keyword}%"; $args[] = "%{$keyword}%"; }
            $w = implode(' AND ', $where);
            $total = (int)(dbFetchOne($db, "SELECT COUNT(*) AS c FROM courses c WHERE {$w}", $args)['c'] ?? 0);
            $rows = dbFetchAll($db, "SELECT c.*,
                    (SELECT COUNT(*) FROM lessons l WHERE l.course_id=c.id) AS lesson_count,
                    (SELECT COUNT(*) FROM lessons l WHERE l.course_id=c.id AND l.status='published') AS published_lessons,
                    (SELECT COUNT(*) FROM lesson_progress p WHERE p.course_id=c.id) AS progress_rows
                FROM courses c WHERE {$w} ORDER BY c.sort_order ASC, c.id DESC LIMIT ? OFFSET ?", array_merge($args, [$size, $offset]));
            foreach ($rows as &$r) {
                $r['tags'] = json_decode((string)$r['tags'], true) ?: [];
                $r['created_at'] = platformUtcToChina($r['created_at'] ?? null);
                $r['published_at'] = platformUtcToChina($r['published_at'] ?? null);
            }
            unset($r);
            jsonOut(true, '', ['courses' => $rows, 'total' => $total, 'page' => $page, 'page_size' => $size]);
            break;
        }

        case 'admin_course_get': {
            requireContentPermission('knowledge_manage');
            $id = platformReqInt('id', 0);
            $course = dbFetchOne($db, 'SELECT * FROM courses WHERE id=?', [$id]);
            if (!$course) jsonOut(false, '课程不存在');
            $course['tags'] = json_decode((string)$course['tags'], true) ?: [];
            $lessons = dbFetchAll($db, 'SELECT * FROM lessons WHERE course_id=? ORDER BY sort_order ASC, id ASC', [$id]);
            $lessonIds = array_column($lessons, 'id');
            $links = [];
            $materialLinks = [];
            if ($lessonIds) {
                $in = implode(',', array_fill(0, count($lessonIds), '?'));
                foreach (dbFetchAll($db, "SELECT lesson_id, question_id FROM lesson_question_links WHERE lesson_id IN ({$in}) ORDER BY sort_order ASC, question_id ASC", $lessonIds) as $r) {
                    $links[(int)$r['lesson_id']][] = (int)$r['question_id'];
                }
                foreach (dbFetchAll($db, "SELECT lesson_id, material_id FROM lesson_material_links WHERE lesson_id IN ({$in}) ORDER BY sort_order ASC, material_id ASC", $lessonIds) as $r) {
                    $materialLinks[(int)$r['lesson_id']][] = (int)$r['material_id'];
                }
            }
            foreach ($lessons as &$l) {
                $l['question_ids'] = $links[(int)$l['id']] ?? [];
                $l['material_ids'] = $materialLinks[(int)$l['id']] ?? [];
                $l['created_at'] = platformUtcToChina($l['created_at'] ?? null);
            }
            unset($l);
            $knowledgeIds = array_map(static fn($r) => (int)$r['knowledge_point_id'],
                dbFetchAll($db, 'SELECT knowledge_point_id FROM course_knowledge_links WHERE course_id=? ORDER BY sort_order ASC', [$id]));
            jsonOut(true, '', ['course' => $course, 'lessons' => $lessons, 'knowledge_point_ids' => $knowledgeIds]);
            break;
        }

        case 'admin_course_save': {
            $operator = requireContentPermission('knowledge_manage');
            $id = platformReqInt('id', 0);
            $title = mb_substr(platformReq('title'), 0, 120, 'UTF-8');
            $summary = mb_substr(platformReq('summary'), 0, 300, 'UTF-8');
            $description = mb_substr(platformReq('description'), 0, 2000, 'UTF-8');
            $subject = mb_substr(platformReq('subject'), 0, 30, 'UTF-8');
            $level = validateEducationLevel(platformReq('education_level', 'junior'));
            $grade = mb_substr(platformReq('grade'), 0, 20, 'UTF-8');
            $cover = mb_substr(platformReq('cover'), 0, 500, 'UTF-8');
            if ($cover !== '' && !preg_match('#^(https?://|/)#i', $cover)) jsonOut(false, '封面地址必须是 http(s) 链接或站内路径');
            $theme = mb_substr(platformReq('theme'), 0, 60, 'UTF-8');
            $tags = platformReqJson('tags', []);
            $tagClean = [];
            if (is_array($tags)) {
                foreach (array_slice($tags, 0, 20) as $t) {
                    $t = mb_substr(trim((string)$t), 0, 30, 'UTF-8');
                    if ($t !== '') $tagClean[] = $t;
                }
            }
            $accessLevel = platformReq('access_level', 'free') === 'vip' ? 'vip' : 'free';
            $trialLessons = max(0, min(999, platformReqInt('trial_lessons', 0)));
            $status = courseValidStatus(platformReq('status', 'draft'));
            $sort = max(0, min(100000, platformReqInt('sort_order', 0)));
            if ($title === '') jsonOut(false, '请填写课程标题');
            if ($subject === '') jsonOut(false, '请填写课程学科');
            $tagsJson = json_encode($tagClean, JSON_UNESCAPED_UNICODE);
            $publishedAt = $status === 'published' ? platformNowUtc() : null;
            if ($id > 0) {
                $existing = dbFetchOne($db, 'SELECT id, published_at FROM courses WHERE id=?', [$id]);
                if (!$existing) jsonOut(false, '课程不存在');
                $publishedAt = $existing['published_at'] ?: $publishedAt;
                if ($status !== 'published') $publishedAt = $existing['published_at'];
                dbQuery($db, 'UPDATE courses SET title=?, summary=?, description=?, subject=?, education_level=?, grade=?, cover=?, theme=?, tags=?, access_level=?, trial_lessons=?, status=?, sort_order=?, updated_at=CURRENT_TIMESTAMP WHERE id=?',
                    [$title, $summary, $description, $subject, $level, $grade, $cover, $theme, $tagsJson, $accessLevel, $trialLessons, $status, $sort, $id]);
            } else {
                dbQuery($db, 'INSERT INTO courses(title, summary, description, subject, education_level, grade, cover, theme, tags, access_level, trial_lessons, status, sort_order, created_by, published_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
                    [$title, $summary, $description, $subject, $level, $grade, $cover, $theme, $tagsJson, $accessLevel, $trialLessons, $status, $sort, $operator, $publishedAt]);
                $id = (int)$db->lastInsertRowID();
            }
            $knowledgeIds = platformReqJson('knowledge_point_ids', null);
            if (is_array($knowledgeIds)) {
                dbQuery($db, 'DELETE FROM course_knowledge_links WHERE course_id=?', [$id]);
                $sortOrder = 0;
                foreach (array_slice($knowledgeIds, 0, 200) as $kid) {
                    $kid = (int)$kid;
                    if ($kid <= 0) continue;
                    if (!dbFetchOne($db, 'SELECT id FROM knowledge_points WHERE id=?', [$kid])) continue;
                    dbQuery($db, 'INSERT OR IGNORE INTO course_knowledge_links(course_id, knowledge_point_id, sort_order) VALUES(?,?,?)', [$id, $kid, $sortOrder++]);
                }
            }
            platformStatsBump('course_saved');
            log_admin_action('course_save', $id);
            jsonOut(true, '课程已保存', ['id' => $id]);
            break;
        }

        case 'admin_course_delete': {
            requireContentPermission('knowledge_manage');
            $id = platformReqInt('id', 0);
            $hard = platformReqInt('hard', 0) ? 1 : 0;
            $course = dbFetchOne($db, 'SELECT id FROM courses WHERE id=?', [$id]);
            if (!$course) jsonOut(false, '课程不存在');
            if (!$hard) {
                dbQuery($db, "UPDATE courses SET status='archived', updated_at=CURRENT_TIMESTAMP WHERE id=?", [$id]);
                jsonOut(true, '课程已归档', ['id' => $id, 'status' => 'archived']);
            }
            if (!isRoot()) jsonOut(false, '仅 root 可彻底删除课程');
            $lessonIds = array_column(dbFetchAll($db, 'SELECT id FROM lessons WHERE course_id=?', [$id]), 'id');
            if ($lessonIds) {
                $in = implode(',', array_fill(0, count($lessonIds), '?'));
                dbQuery($db, "DELETE FROM lesson_question_links WHERE lesson_id IN ({$in})", $lessonIds);
                dbQuery($db, "DELETE FROM lesson_material_links WHERE lesson_id IN ({$in})", $lessonIds);
                dbQuery($db, "DELETE FROM lesson_progress WHERE lesson_id IN ({$in})", $lessonIds);
            }
            dbQuery($db, 'DELETE FROM lessons WHERE course_id=?', [$id]);
            dbQuery($db, 'DELETE FROM course_knowledge_links WHERE course_id=?', [$id]);
            dbQuery($db, 'DELETE FROM courses WHERE id=?', [$id]);
            log_admin_action('course_delete', $id);
            jsonOut(true, '课程已彻底删除');
            break;
        }

        case 'admin_course_lesson_save': {
            requireContentPermission('knowledge_manage');
            $id = platformReqInt('id', 0);
            $courseId = platformReqInt('course_id', 0);
            $course = dbFetchOne($db, 'SELECT id FROM courses WHERE id=?', [$courseId]);
            if (!$course) jsonOut(false, '课程不存在');
            $title = mb_substr(platformReq('title'), 0, 120, 'UTF-8');
            if ($title === '') jsonOut(false, '请填写课时标题');
            $summary = mb_substr(platformReq('summary'), 0, 300, 'UTF-8');
            $unit = mb_substr(platformReq('unit'), 0, 60, 'UTF-8');
            $content = sanitizeHtmlContent(platformReq('content_html'));
            $duration = max(0, min(600, platformReqInt('duration_minutes', 0)));
            $sort = max(0, min(100000, platformReqInt('sort_order', 0)));
            $status = courseValidStatus(platformReq('status', 'draft'), ['draft', 'published']);
            $videoToken = strtolower(platformReq('video_token'));
            if ($videoToken !== '') {
                if (!preg_match('/^[a-f0-9]{32}$/', $videoToken)) jsonOut(false, '视频标识格式无效');
                // 只允许课程用途的媒体，避免把知识点/讲解视频挂到课程里变相公开
                $media = dbFetchOne($db, "SELECT id FROM knowledge_media_files WHERE access_token=? AND purpose='course'", [$videoToken]);
                if (!$media) jsonOut(false, '视频不存在或不是课程视频，请重新上传');
            }
            if ($id > 0) {
                if (!dbFetchOne($db, 'SELECT id FROM lessons WHERE id=? AND course_id=?', [$id, $courseId])) jsonOut(false, '课时不存在');
                dbQuery($db, 'UPDATE lessons SET title=?, summary=?, unit=?, content_html=?, video_token=?, duration_minutes=?, sort_order=?, status=?, updated_at=CURRENT_TIMESTAMP WHERE id=?',
                    [$title, $summary, $unit, $content, $videoToken, $duration, $sort, $status, $id]);
            } else {
                dbQuery($db, 'INSERT INTO lessons(course_id, title, summary, unit, content_html, video_token, duration_minutes, sort_order, status) VALUES(?,?,?,?,?,?,?,?,?)',
                    [$courseId, $title, $summary, $unit, $content, $videoToken, $duration, $sort, $status]);
                $id = (int)$db->lastInsertRowID();
            }
            $questionIds = platformReqJson('question_ids', null);
            if (is_array($questionIds)) {
                dbQuery($db, 'DELETE FROM lesson_question_links WHERE lesson_id=?', [$id]);
                $order = 0;
                foreach (array_slice($questionIds, 0, 50) as $qid) {
                    $qid = (int)$qid;
                    if ($qid <= 0) continue;
                    if (!dbFetchOne($db, 'SELECT id FROM questions WHERE id=?', [$qid])) continue;
                    dbQuery($db, 'INSERT OR IGNORE INTO lesson_question_links(lesson_id, question_id, sort_order) VALUES(?,?,?)', [$id, $qid, $order++]);
                }
            }
            $materialIds = platformReqJson('material_ids', null);
            if (is_array($materialIds)) {
                dbQuery($db, 'DELETE FROM lesson_material_links WHERE lesson_id=?', [$id]);
                $matOrder = 0;
                foreach (array_slice($materialIds, 0, 50) as $mid) {
                    $mid = (int)$mid;
                    if ($mid <= 0) continue;
                    if (!dbFetchOne($db, 'SELECT id FROM materials WHERE id=?', [$mid])) continue;
                    dbQuery($db, 'INSERT OR IGNORE INTO lesson_material_links(lesson_id, material_id, sort_order) VALUES(?,?,?)', [$id, $mid, $matOrder++]);
                }
            }
            platformStatsBump('course_lesson_saved');
            jsonOut(true, '课时已保存', ['id' => $id]);
            break;
        }

        case 'admin_course_lesson_delete': {
            requireContentPermission('knowledge_manage');
            $id = platformReqInt('id', 0);
            if (!dbFetchOne($db, 'SELECT id FROM lessons WHERE id=?', [$id])) jsonOut(false, '课时不存在');
            dbQuery($db, 'DELETE FROM lesson_question_links WHERE lesson_id=?', [$id]);
            dbQuery($db, 'DELETE FROM lesson_material_links WHERE lesson_id=?', [$id]);
            dbQuery($db, 'DELETE FROM lesson_progress WHERE lesson_id=?', [$id]);
            dbQuery($db, 'DELETE FROM lessons WHERE id=?', [$id]);
            jsonOut(true, '课时已删除');
            break;
        }

        case 'admin_course_progress_list': {
            requireContentPermission('knowledge_manage');
            $courseId = platformReqInt('course_id', 0);
            $rows = dbFetchAll($db, "SELECT p.*, u.username, l.title AS lesson_title
                FROM lesson_progress p
                LEFT JOIN users u ON u.id=p.user_id
                LEFT JOIN lessons l ON l.id=p.lesson_id
                WHERE p.course_id=? ORDER BY p.updated_at DESC LIMIT 300", [$courseId]);
            foreach ($rows as &$r) {
                $r['updated_at'] = platformUtcToChina($r['updated_at'] ?? null);
                $r['completed_at'] = platformUtcToChina($r['completed_at'] ?? null);
            }
            unset($r);
            $agg = dbFetchAll($db, "SELECT user_id, COUNT(*) AS lessons, SUM(CASE WHEN status='completed' THEN 1 ELSE 0 END) AS done, SUM(watched_seconds) AS seconds
                FROM lesson_progress WHERE course_id=? GROUP BY user_id ORDER BY done DESC, seconds DESC LIMIT 100", [$courseId]);
            jsonOut(true, '', ['rows' => $rows, 'per_user' => $agg]);
            break;
        }

        default:
            jsonOut(false, '未知操作');
    }
}

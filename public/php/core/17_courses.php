<?php
/**
 * 课程系统 · 数据结构与通用能力
 *
 * courses        课程（主题 / 简介 / 学科 / 学段 / 封面 / 免费或 VIP / 试看课时）
 * lessons        课时（视频 token、图文内容、时长、排序、发布状态）
 * lesson_progress 学习进度（每用户每课时一行）
 * lesson_question_links 课后练习题目关联
 * course_knowledge_links 课程与知识点关联
 *
 * 视频复用 knowledge_media_files 的鉴权播放（purpose=course），
 * 因此课程视频同样走 /api.php?action=knowledge_media 的签名票据与 Range 流式输出。
 */

_runOnce($db, 23, '课程系统：课程 / 课时 / 学习进度 / 课后练习 / 知识点关联', function () use ($db) {
    $db->exec("CREATE TABLE IF NOT EXISTS courses (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL DEFAULT '',
        summary TEXT NOT NULL DEFAULT '',
        description TEXT NOT NULL DEFAULT '',
        subject TEXT NOT NULL DEFAULT '',
        education_level TEXT NOT NULL DEFAULT 'junior',
        grade TEXT NOT NULL DEFAULT '',
        cover TEXT NOT NULL DEFAULT '',
        theme TEXT NOT NULL DEFAULT '',
        tags TEXT NOT NULL DEFAULT '[]',
        access_level TEXT NOT NULL DEFAULT 'free',
        trial_lessons INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'draft',
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_by INTEGER,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        published_at DATETIME
    )");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_courses_status ON courses(status, education_level, subject, sort_order)");

    $db->exec("CREATE TABLE IF NOT EXISTS lessons (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        course_id INTEGER NOT NULL,
        title TEXT NOT NULL DEFAULT '',
        summary TEXT NOT NULL DEFAULT '',
        content_html TEXT NOT NULL DEFAULT '',
        video_token TEXT NOT NULL DEFAULT '',
        duration_minutes INTEGER NOT NULL DEFAULT 0,
        sort_order INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'draft',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_lessons_course ON lessons(course_id, sort_order, id)");

    $db->exec("CREATE TABLE IF NOT EXISTS lesson_progress (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        course_id INTEGER NOT NULL,
        lesson_id INTEGER NOT NULL,
        status TEXT NOT NULL DEFAULT 'learning',
        watched_seconds INTEGER NOT NULL DEFAULT 0,
        last_position INTEGER NOT NULL DEFAULT 0,
        completed_at DATETIME,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(user_id, lesson_id)
    )");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_lesson_progress_user ON lesson_progress(user_id, course_id, updated_at DESC)");

    $db->exec("CREATE TABLE IF NOT EXISTS lesson_question_links (
        lesson_id INTEGER NOT NULL,
        question_id INTEGER NOT NULL,
        sort_order INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY(lesson_id, question_id)
    )");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_lesson_questions_question ON lesson_question_links(question_id)");

    $db->exec("CREATE TABLE IF NOT EXISTS course_knowledge_links (
        course_id INTEGER NOT NULL,
        knowledge_point_id INTEGER NOT NULL,
        sort_order INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY(course_id, knowledge_point_id)
    )");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_course_knowledge_point ON course_knowledge_links(knowledge_point_id)");
});

// ===================== 通用 =====================
function courseValidStatus(string $status, array $allowed = ['draft', 'published', 'archived']): string {
    return in_array($status, $allowed, true) ? $status : 'draft';
}

function courseAccess(bool $vipActive, bool $isAdmin, array $course): array {
    $accessLevel = ($course['access_level'] ?? 'free') === 'vip' ? 'vip' : 'free';
    $needsVip = $accessLevel === 'vip' && !$vipActive && !$isAdmin;
    return [
        'access_level' => $accessLevel,
        'needs_vip' => $needsVip,
        'trial_lessons' => max(0, (int)($course['trial_lessons'] ?? 0)),
        'vip_active' => $vipActive,
        'is_admin' => $isAdmin,
    ];
}

// 某个课时对当前用户是否可看（VIP 课允许前 N 个课时试看）
function courseLessonAccessible(array $course, array $access, int $lessonIndex): bool {
    if (!$access['needs_vip']) return true;
    return $lessonIndex < $access['trial_lessons'];
}

// 供 knowledgeMediaVisible 调用：课程视频只对已发布课程 + 有权限的用户开放
function courseMediaVisible($db, array $mediaRow, int $uid): bool {
    if ((string)($mediaRow['purpose'] ?? '') !== 'course') return false;
    $token = (string)($mediaRow['access_token'] ?? '');
    if ($token === '') return false;
    $lesson = dbFetchOne($db, "SELECT l.*, c.status AS course_status, c.access_level, c.trial_lessons
        FROM lessons l JOIN courses c ON c.id=l.course_id
        WHERE l.video_token=? AND l.status='published' AND c.status='published'
        ORDER BY l.id ASC LIMIT 1", [$token]);
    if (!$lesson) return false;
    if ((string)$lesson['access_level'] !== 'vip') return true;
    $user = platformUser($uid);
    $vip = platformVipInfo($uid, $user);
    $access = courseAccess((bool)$vip['active'], in_array((string)($user['role'] ?? 'user'), ['root', 'content_admin'], true), $lesson);
    if (!$access['needs_vip']) return true;
    // 找到该课时在课程里的序号，判断是否在试看范围内
    $row = dbFetchOne($db, "SELECT COUNT(*) AS c FROM lessons WHERE course_id=? AND status='published' AND (sort_order < ? OR (sort_order = ? AND id < ?))",
        [(int)$lesson['course_id'], (int)$lesson['sort_order'], (int)$lesson['sort_order'], (int)$lesson['id']]);
    $index = max(0, (int)($row['c'] ?? 0));
    return $index < $access['trial_lessons'];
}

// 生成带签名票据的播放地址（复用知识点媒体的票据算法）
function coursePlaybackUrl(string $token, int $uid): array {
    if ($token === '' || !function_exists('knowledgeMediaTicketSign')) {
        return ['url' => '', 'expires_in' => 0];
    }
    $exp = time() + 1800;
    $sig = knowledgeMediaTicketSign($token, $uid, $exp);
    return [
        'url' => knowledgeMediaUrlForToken($token) . '&exp=' . $exp . '&sig=' . $sig,
        'expires_in' => 1800,
    ];
}

// 课程学习进度汇总
function courseProgressSummary($db, int $uid, int $courseId, int $lessonTotal = -1): array {
    if ($lessonTotal < 0) {
        $row = dbFetchOne($db, "SELECT COUNT(*) AS c FROM lessons WHERE course_id=? AND status='published'", [$courseId]);
        $lessonTotal = (int)($row['c'] ?? 0);
    }
    $row = dbFetchOne($db, "SELECT COUNT(*) AS done FROM lesson_progress WHERE user_id=? AND course_id=? AND status='completed'", [$uid, $courseId]);
    $done = (int)($row['done'] ?? 0);
    return [
        'lesson_total' => $lessonTotal,
        'lesson_completed' => $done,
        'percent' => $lessonTotal > 0 ? (int)floor($done * 100 / $lessonTotal) : 0,
    ];
}

// v24: 课程视频与贡献榜的查询索引（v23 之后课时表一定存在）
_runOnce($db, 24, '平台索引优化：课程视频 token / 积分贡献 / 审核实体', function () use ($db) {
    $db->exec('CREATE INDEX IF NOT EXISTS idx_lessons_video_token ON lessons(video_token)');
    $db->exec('CREATE INDEX IF NOT EXISTS idx_point_logs_user_source ON point_logs(user_id, source)');
    $db->exec('CREATE INDEX IF NOT EXISTS idx_audit_items_entity ON audit_items(entity_type, entity_id)');
});

// v25: 真实慢查询路径的索引（依据 EXPLAIN QUERY PLAN 的扫描结果）
_runOnce($db, 25, '性能索引：按难度抽题 / 课程进度 / 在线用户 / 通知 / 积分月度', function () use ($db) {
    $qSchema = _findTableSchema($db, 'questions');
    if ($qSchema) {
        // CREATE INDEX 必须显式带 schema，否则会在 main 里找 questions 而失败
        $db->exec("CREATE INDEX IF NOT EXISTS {$qSchema}.idx_questions_practice_diff ON questions(education_level, subject, difficulty)");
    }
    $db->exec('CREATE INDEX IF NOT EXISTS idx_lesson_progress_course ON lesson_progress(course_id, updated_at DESC)');
    $db->exec('CREATE INDEX IF NOT EXISTS idx_users_last_seen ON users(last_seen_at)');
    $db->exec('CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON notifications(user_id, id DESC)');
    $db->exec('CREATE INDEX IF NOT EXISTS idx_point_logs_created ON point_logs(created_at)');
    $db->exec('CREATE INDEX IF NOT EXISTS idx_vip_logs_created ON vip_logs(created_at)');
});

// v27: 课时单元分组（参考中小学平台的“单元 → 课时”结构）
_runOnce($db, 27, '课时单元分组 lessons.unit', function () use ($db) {
    if (!tableHasColumn($db, 'lessons', 'unit')) {
        $db->exec("ALTER TABLE lessons ADD COLUMN unit TEXT NOT NULL DEFAULT ''");
    }
});

// v28: 限额按用户豁免 + 拦截日志（文档风险 #10：必须可兜底、可追溯）
_runOnce($db, 28, '限额：用户豁免与拦截日志', function () use ($db) {
    if (!tableHasColumn($db, 'users', 'quota_exempt')) {
        $db->exec('ALTER TABLE users ADD COLUMN quota_exempt INTEGER NOT NULL DEFAULT 0');
    }
    $db->exec("CREATE TABLE IF NOT EXISTS quota_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        kind TEXT NOT NULL DEFAULT '',
        action TEXT NOT NULL DEFAULT 'blocked',
        detail TEXT NOT NULL DEFAULT '',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )");
    $db->exec('CREATE INDEX IF NOT EXISTS idx_quota_logs_user ON quota_logs(user_id, id DESC)');
    $db->exec('CREATE INDEX IF NOT EXISTS idx_quota_logs_action ON quota_logs(action, created_at DESC)');
});

// v29: 课时关联资料（讲义/试卷等复用资料中心文件）
_runOnce($db, 29, '课时关联资料 lesson_material_links', function () use ($db) {
    $db->exec("CREATE TABLE IF NOT EXISTS lesson_material_links (
        lesson_id INTEGER NOT NULL,
        material_id INTEGER NOT NULL,
        sort_order INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY(lesson_id, material_id)
    )");
    $db->exec('CREATE INDEX IF NOT EXISTS idx_lesson_materials_material ON lesson_material_links(material_id)');
});

<?php

// ===================== SQLite 初始化 =====================
$dbFile = __DIR__ . '/../../../exam.db';
$db = null;
try {
    $db = new SQLite3($dbFile, SQLITE3_OPEN_READWRITE | SQLITE3_OPEN_CREATE);
    $db->enableExceptions(true);
} catch (Exception $e) {
    // 锁被占时最多等 30s, 每次 sleep 0.1s
    for ($tries = 0; $tries < 300; $tries++) {
        usleep(100000);
        try {
            $db = new SQLite3($dbFile, SQLITE3_OPEN_READWRITE | SQLITE3_OPEN_CREATE);
            $db->enableExceptions(true);
            break;
        } catch (\Throwable $_) {}
    }
    if (!$db) {
        die(json_encode(['success' => false, 'message' => '数据库连接失败: ' . $e->getMessage()
            . '（请检查 ' . $dbFile . ' 所在目录对 PHP 进程可写）'], JSON_UNESCAPED_UNICODE));
    }
}

// SQLite 并发优化 (PRAGMA 轻量, 每次执行是查询状态)
$db->exec('PRAGMA busy_timeout=30000;');
try {
    $db->exec('PRAGMA journal_mode=WAL;');
} catch (Exception $e) { /* 并发下可能拿不到锁, WAL 已持久化, 跳过即可 */ }
$db->exec('PRAGMA synchronous=NORMAL;');
$db->exec('PRAGMA cache_size=-64000;');

try {
    $passwordKey = loadPasswordKey();
} catch (Throwable $e) {
    http_response_code(500);
    die(json_encode(['success' => false, 'message' => '密码密钥初始化失败: ' . $e->getMessage()], JSON_UNESCAPED_UNICODE));
}

// ===== 题库 DB 路径解析 (快速, 不做 mkdir) =====
if (!function_exists('_resolveQuestionsDbPath')) {
    function _resolveQuestionsDbPath(): string {
        $configured = env('QUESTIONS_DB_PATH');
        if ($configured && is_file($configured)) return $configured;
        foreach (['/data/StudyScape/questions.db', '/data/study_questions.db', '/mnt/data/StudyScape/questions.db'] as $candidate) {
            if (is_file($candidate)) return $candidate;
        }
        return __DIR__ . '/../../../data/study_questions.db';
    }
}

$questionsDbFile = _resolveQuestionsDbPath();

// 全新安装时 data/ 目录可能还不存在：ATTACH 需要目录可写，文件由 SQLite 自动创建。
// 缺这一步会让 ATTACH 失败、qdb 不存在，后续迁移直接 die。
$_qdir = dirname($questionsDbFile);
if (!is_dir($_qdir)) {
    @mkdir($_qdir, 0775, true);
}
unset($_qdir);

// ===== ATTACH 题库 DB =====
$safeQPath = str_replace("'", "''", $questionsDbFile);
try {
    $db->exec("ATTACH DATABASE '{$safeQPath}' AS qdb");
} catch (Exception $e) {
    error_log("⚠️ ATTACH qdb 失败，题库将和业务数据共库: " . $e->getMessage());
    $questionsDbFile = $dbFile;
}

// ===== MAIN SCHEMA (exam.db — 系统盘, 高频读写) =====
// PHP-FPM 每个 worker 进程内 static 变量共享, 初始化只跑一次
if (!isset($GLOBALS['_ss_main_schema_done'])) {
    $GLOBALS['_ss_main_schema_done'] = false;
}
if (!$GLOBALS['_ss_main_schema_done']) {
    try {
        $db->exec("CREATE TABLE IF NOT EXISTS schema_migrations (version TEXT PRIMARY KEY, applied_at DATETIME DEFAULT CURRENT_TIMESTAMP)");
    } catch (\Throwable $_) {}

    // 只有还没完成过的进程才跑 CREATE TABLE/INDEX (SQLite IF NOT EXISTS 也快, 但少跑一次少一次)
    $mainSchemaDone = false;
    try { $mainSchemaDone = (bool)$db->querySingle("SELECT 1 FROM schema_migrations WHERE version = 'main_schema_v1'"); } catch (\Throwable $_) {}

    if (!$mainSchemaDone) {
        $createMainSql = "
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE,
    email TEXT NOT NULL UNIQUE,
    password TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'user',
    is_initial_root INTEGER NOT NULL DEFAULT 0,
    is_admin INTEGER DEFAULT 0,
    is_approved INTEGER DEFAULT 0,
    is_active INTEGER DEFAULT 1,
    nickname TEXT DEFAULT NULL,
    avatar TEXT DEFAULT NULL,
    gender TEXT DEFAULT 'secret',
    grade TEXT DEFAULT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    last_login DATETIME NULL
);
CREATE TABLE IF NOT EXISTS exam_data (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type TEXT NOT NULL,
    parent_id INTEGER DEFAULT 0,
    json_content TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS exam_attempts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    attempt_type TEXT NOT NULL,
    paper_id INTEGER,
    user_id INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'in_progress',
    started_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    submitted_at DATETIME,
    duration_minutes INTEGER NOT NULL DEFAULT 0,
    self_score_total REAL,
    practice_mode TEXT NOT NULL DEFAULT '',
    title TEXT NOT NULL DEFAULT '',
    point_overrides TEXT NOT NULL DEFAULT '',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_attempts_user ON exam_attempts(user_id);
CREATE INDEX IF NOT EXISTS idx_attempts_paper ON exam_attempts(paper_id);
CREATE INDEX IF NOT EXISTS idx_attempts_type ON exam_attempts(attempt_type);
CREATE TABLE IF NOT EXISTS exam_answers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    attempt_id INTEGER NOT NULL,
    question_id INTEGER NOT NULL,
    student_answer TEXT,
    self_correct INTEGER,
    self_score REAL,
    auto_correct INTEGER,
    auto_score REAL,
    judged_at DATETIME
);
CREATE INDEX IF NOT EXISTS idx_answers_attempt ON exam_answers(attempt_id);
CREATE INDEX IF NOT EXISTS idx_answers_question ON exam_answers(question_id);
CREATE TABLE IF NOT EXISTS materials (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    filename TEXT NOT NULL,
    stored_name TEXT NOT NULL,
    file_path TEXT NOT NULL,
    file_size INTEGER NOT NULL,
    mime_type TEXT,
    subject TEXT,
    description TEXT,
    uploaded_by INTEGER,
    uploaded_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    downloads INTEGER DEFAULT 0,
    source_sha256 TEXT,
    revision INTEGER DEFAULT 1,
    platform_watermark_version INTEGER,
    platform_watermark_status TEXT DEFAULT 'pending',
    platform_watermarked_at DATETIME,
    processing_error TEXT
);
CREATE INDEX IF NOT EXISTS idx_materials_subject ON materials(subject);
";
        try {
            $db->exec($createMainSql);
            $db->exec("INSERT OR IGNORE INTO schema_migrations (version) VALUES ('main_schema_v1')");
        } catch (Exception $e) {
            die(json_encode(['success' => false, 'message' => '创建主表失败: ' . $e->getMessage()]));
        }
    }

    // ===== QDB SCHEMA =====
    $qdbSchemaDone = false;
    try { $qdbSchemaDone = (bool)$db->querySingle("SELECT 1 FROM schema_migrations WHERE version = 'qdb_schema_v1'"); } catch (\Throwable $_) {}
    if (!$qdbSchemaDone) {
        $createQSql = "
CREATE TABLE IF NOT EXISTS qdb.questions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    subject TEXT NOT NULL,
    question_type TEXT NOT NULL,
    content TEXT NOT NULL,
    options TEXT,
    correct_answer TEXT NOT NULL,
    explanation TEXT,
    difficulty INTEGER DEFAULT 1,
    points REAL DEFAULT 1.0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS qdb.idx_questions_subject ON questions(subject);
CREATE INDEX IF NOT EXISTS qdb.idx_questions_type ON questions(question_type);
CREATE TABLE IF NOT EXISTS qdb.papers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    description TEXT,
    duration_minutes INTEGER NOT NULL DEFAULT 60,
    is_published INTEGER DEFAULT 0,
    created_by INTEGER,
    is_personal INTEGER NOT NULL DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS qdb.idx_papers_published ON papers(is_published);
CREATE INDEX IF NOT EXISTS qdb.idx_papers_personal_owner ON papers(is_personal, created_by);
CREATE TABLE IF NOT EXISTS qdb.paper_questions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    paper_id INTEGER NOT NULL,
    question_id INTEGER NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    points REAL NOT NULL DEFAULT 1.0
);
CREATE INDEX IF NOT EXISTS qdb.idx_pq_paper ON paper_questions(paper_id);
CREATE INDEX IF NOT EXISTS qdb.idx_pq_question ON paper_questions(question_id);
";
        try {
            $db->exec($createQSql);
            $db->exec("INSERT OR IGNORE INTO schema_migrations (version) VALUES ('qdb_schema_v1')");
        } catch (Exception $e) {
            error_log("⚠️ 创建题库表失败: " . $e->getMessage() . " — 题库功能可能不可用");
        }
    }

    $GLOBALS['_ss_main_schema_done'] = true;
}

// ===== 只跑一次的 migration 版本 =====
// 用 schema_migrations 跟踪已执行版本号, 避免每次请求都跑全量 UPDATE/ALTER
$MIGRATION_VERSION = 50;

function _runOnce($db, int $version, string $label, callable $fn): void {
    // static 数组: 同一 worker 进程内第一次查完 DB 就记住了, 后续请求 0 DB 查询
    static $done = [];
    if (isset($done[$version])) return;

    // 精确查本版本号是否存在即可 — version 列是 TEXT, 不能 ORDER BY 数值排序
    try {
        if ($db->querySingle("SELECT 1 FROM schema_migrations WHERE version = '$version'")) {
            $done[$version] = true;
            return;
        }
    } catch (\Throwable $_) { /* schema_migrations 表可能还没, 继续跑 */ }

    try {
        $fn();
        $db->exec("INSERT OR IGNORE INTO schema_migrations (version) VALUES ('$version')");
        $done[$version] = true;
        error_log("✅ Migration v$version: $label");
    } catch (\Throwable $e) {
        error_log("⚠️ Migration v$version 失败: " . $e->getMessage());
    }
}

// v1-6: 旧 migration (schema_migrations 表里已有, 跳过)
_runOnce($db, 7, 'main.questions → qdb.questions 数据迁移 + DROP main.questions', function() use ($db) {
    $qTables = ['questions', 'papers', 'paper_questions'];
    foreach ($qTables as $t) {
        $res = $db->query("SELECT name FROM main.sqlite_master WHERE type='table' AND name='" . SQLite3::escapeString($t) . "'");
        if ($res && $res->fetchArray()) {
            $count = (int)$db->querySingle("SELECT COUNT(*) FROM main.{$t}");
            if ($count > 0 && (int)$db->querySingle("SELECT COUNT(*) FROM qdb.{$t}") === 0) {
                $db->exec("INSERT INTO qdb.{$t} SELECT * FROM main.{$t}");
            }
            $db->exec("DROP TABLE main.{$t}");
        }
    }
});

_runOnce($db, 8, 'qdb.questions 补 updated_at 列', function() use ($db) {
    $res = $db->query("PRAGMA qdb.table_info(questions)");
    $has = false;
    if ($res) while ($c = $res->fetchArray(SQLITE3_ASSOC)) {
        if (strcasecmp($c['name'], 'updated_at') === 0) { $has = true; break; }
    }
    if (!$has) $db->exec("ALTER TABLE qdb.questions ADD COLUMN updated_at DATETIME");
});

_runOnce($db, 9, 'materials 补 sha256 / storage_node', function() use ($db) {
    $res = $db->query("PRAGMA table_info(materials)");
    $cols = [];
    if ($res) while ($c = $res->fetchArray(SQLITE3_ASSOC)) $cols[] = strtolower($c['name']);
    if (!in_array('sha256', $cols)) $db->exec("ALTER TABLE materials ADD COLUMN sha256 TEXT");
    if (!in_array('storage_node', $cols)) {
        $db->exec("ALTER TABLE materials ADD COLUMN storage_node TEXT DEFAULT 'local'");
        $db->exec("UPDATE materials SET storage_node='local' WHERE storage_node IS NULL");
    }
});

_runOnce($db, 10, '注册审批取消 — 批量 UPDATE is_approved', function() use ($db) {
    $db->exec("UPDATE users SET is_approved=1 WHERE is_approved=0");
});

_runOnce($db, 11, '反馈多轮回复表 feedback_replies', function() use ($db) {
    $db->exec("CREATE TABLE IF NOT EXISTS feedback_replies (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        feedback_id INTEGER NOT NULL,
        author_id INTEGER NOT NULL,
        author_role TEXT NOT NULL DEFAULT 'user',
        content TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_feedback_replies_feedback ON feedback_replies(feedback_id, id)");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_feedback_replies_author ON feedback_replies(feedback_id, author_id, id DESC)");
});

_runOnce($db, 12, '用户个性化设置表 user_settings', function() use ($db) {
    $db->exec("CREATE TABLE IF NOT EXISTS user_settings (
        user_id INTEGER PRIMARY KEY,
        wallpaper TEXT NOT NULL DEFAULT '',
        guide_seen INTEGER NOT NULL DEFAULT 0,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )");
});

_runOnce($db, 13, '站点配置键值表 app_settings', function() use ($db) {
    $db->exec("CREATE TABLE IF NOT EXISTS app_settings (
        k TEXT PRIMARY KEY,
        v TEXT NOT NULL DEFAULT '',
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )");
});

_runOnce($db, 14, '资料两阶段水印与用户下载变体缓存', function() use ($db) {
    $res = $db->query("PRAGMA table_info(materials)");
    $cols = [];
    if ($res) while ($c = $res->fetchArray(SQLITE3_ASSOC)) $cols[] = strtolower($c['name']);
    $definitions = [
        'source_sha256' => 'TEXT',
        'revision' => 'INTEGER DEFAULT 1',
        'platform_watermark_version' => 'INTEGER',
        'platform_watermark_status' => "TEXT DEFAULT 'pending'",
        'platform_watermarked_at' => 'DATETIME',
        'processing_error' => 'TEXT',
    ];
    foreach ($definitions as $name => $definition) {
        if (!in_array($name, $cols, true)) {
            $db->exec("ALTER TABLE materials ADD COLUMN {$name} {$definition}");
        }
    }
    $db->exec("UPDATE materials SET revision=1 WHERE revision IS NULL OR revision < 1");
    $db->exec("UPDATE materials SET platform_watermark_status='pending' WHERE platform_watermark_status IS NULL OR platform_watermark_status='' ");
    $db->exec("CREATE TABLE IF NOT EXISTS material_download_variants (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        material_id INTEGER NOT NULL,
        user_id INTEGER NOT NULL,
        username TEXT NOT NULL,
        material_revision INTEGER NOT NULL,
        variant_name TEXT NOT NULL,
        sha256 TEXT NOT NULL,
        file_size INTEGER NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(material_id, user_id, username, material_revision)
    )");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_material_variants_material ON material_download_variants(material_id)");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_material_variants_user ON material_download_variants(user_id, username)");
});

// v15: 理科知识点学习（知识点 / 学习资料 / 题目关联 / 作答记录 / 真人讲解）
// 全部建在主业务库；题目关联仅保存 questions.id，不复制题库数据。
_runOnce($db, 15, '知识点学习：知识库 / 资料 / 题目关联 / 作答 / 讲解审核', function() use ($db) {
    $db->exec("CREATE TABLE IF NOT EXISTS knowledge_points (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        subject TEXT NOT NULL DEFAULT '',
        education_level TEXT NOT NULL DEFAULT 'junior',
        grade TEXT NOT NULL DEFAULT '',
        textbook_version TEXT NOT NULL DEFAULT '',
        chapter TEXT NOT NULL DEFAULT '',
        title TEXT NOT NULL DEFAULT '',
        summary TEXT NOT NULL DEFAULT '',
        content_html TEXT NOT NULL DEFAULT '',
        key_points TEXT NOT NULL DEFAULT '[]',
        difficulties TEXT NOT NULL DEFAULT '[]',
        common_mistakes TEXT NOT NULL DEFAULT '[]',
        sort_order INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'draft',
        created_by INTEGER,
        updated_by INTEGER,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        published_at DATETIME
    )");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_knowledge_points_status ON knowledge_points(status, subject, education_level)");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_knowledge_points_filter ON knowledge_points(subject, education_level, grade, textbook_version, chapter)");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_knowledge_points_updated ON knowledge_points(updated_at DESC)");

    $db->exec("CREATE TABLE IF NOT EXISTS knowledge_materials (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        knowledge_point_id INTEGER NOT NULL,
        material_type TEXT NOT NULL DEFAULT 'text',
        title TEXT NOT NULL DEFAULT '',
        content TEXT NOT NULL DEFAULT '',
        media_url TEXT NOT NULL DEFAULT '',
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_knowledge_materials_point ON knowledge_materials(knowledge_point_id, sort_order)");

    $db->exec("CREATE TABLE IF NOT EXISTS knowledge_question_links (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        knowledge_point_id INTEGER NOT NULL,
        question_id INTEGER NOT NULL,
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(knowledge_point_id, question_id)
    )");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_knowledge_links_point ON knowledge_question_links(knowledge_point_id, sort_order)");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_knowledge_links_question ON knowledge_question_links(question_id)");

    $db->exec("CREATE TABLE IF NOT EXISTS knowledge_answers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        knowledge_point_id INTEGER NOT NULL,
        question_id INTEGER NOT NULL,
        student_answer TEXT NOT NULL DEFAULT '',
        is_correct INTEGER,
        attempt_count INTEGER NOT NULL DEFAULT 1,
        submitted_at DATETIME,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(user_id, knowledge_point_id, question_id)
    )");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_knowledge_answers_wrong ON knowledge_answers(user_id, is_correct, updated_at DESC)");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_knowledge_answers_point ON knowledge_answers(knowledge_point_id, user_id)");

    // 全站错题本：用户主动收藏（非自动），每个用户互相独立，同一题全站只记一条
    $db->exec("CREATE TABLE IF NOT EXISTS wrong_book (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        question_id INTEGER NOT NULL,
        knowledge_id INTEGER DEFAULT 0,
        source TEXT NOT NULL DEFAULT '',
        student_answer TEXT NOT NULL DEFAULT '',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(user_id, question_id)
    )");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_wrong_book_user ON wrong_book(user_id, created_at DESC)");

    $db->exec("CREATE TABLE IF NOT EXISTS knowledge_explanations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        knowledge_point_id INTEGER NOT NULL,
        user_id INTEGER NOT NULL,
        content TEXT NOT NULL DEFAULT '',
        media_type TEXT NOT NULL DEFAULT 'text',
        media_url TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'pending',
        review_note TEXT NOT NULL DEFAULT '',
        reviewed_by INTEGER,
        reviewed_at DATETIME,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_knowledge_explanations_point ON knowledge_explanations(knowledge_point_id, status, created_at DESC)");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_knowledge_explanations_status ON knowledge_explanations(status, created_at DESC)");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_knowledge_explanations_user ON knowledge_explanations(user_id, created_at DESC)");
});

// v16: 知识点/真人讲解 MP4 本地上传（文件存 data/StudyScape/knowledge_media，经鉴权接口播放）
_runOnce($db, 16, '知识点媒体文件：MP4 上传与流式播放', function() use ($db) {
    $db->exec("CREATE TABLE IF NOT EXISTS knowledge_media_files (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        access_token TEXT NOT NULL UNIQUE,
        stored_name TEXT NOT NULL,
        original_name TEXT NOT NULL DEFAULT '',
        mime_type TEXT NOT NULL DEFAULT 'video/mp4',
        file_size INTEGER NOT NULL DEFAULT 0,
        purpose TEXT NOT NULL DEFAULT 'material',
        uploaded_by INTEGER,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )");
    $db->exec("CREATE UNIQUE INDEX IF NOT EXISTS idx_knowledge_media_token ON knowledge_media_files(access_token)");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_knowledge_media_uploader ON knowledge_media_files(uploaded_by, created_at DESC)");
});

// v17: 知识点学习状态 / 掌握度 / 间隔复习
// 一个学生在一个知识点上只有一行；next_review_at 控制复习队列。
_runOnce($db, 17, '知识点学习状态：掌握度与间隔复习', function() use ($db) {
    $db->exec("CREATE TABLE IF NOT EXISTS knowledge_learning_state (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        knowledge_point_id INTEGER NOT NULL,
        status TEXT NOT NULL DEFAULT 'learning',
        mastery INTEGER NOT NULL DEFAULT 0,
        review_stage INTEGER NOT NULL DEFAULT 0,
        next_review_at DATETIME,
        last_studied_at DATETIME,
        last_reviewed_at DATETIME,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(user_id, knowledge_point_id)
    )");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_knowledge_learning_due ON knowledge_learning_state(user_id, next_review_at)");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_knowledge_learning_recent ON knowledge_learning_state(user_id, last_studied_at DESC)");
    // 兼容旧数据：已有作答记录的学生，先进入“学习中”，次日进入复习队列。
    $db->exec("INSERT OR IGNORE INTO knowledge_learning_state
        (user_id, knowledge_point_id, status, mastery, review_stage, next_review_at, last_studied_at)
        SELECT a.user_id, a.knowledge_point_id, 'learning', 0, 0,
               datetime('now', '+1 day'), MAX(a.updated_at)
        FROM knowledge_answers a
        JOIN knowledge_points kp ON kp.id=a.knowledge_point_id
        WHERE kp.status='published'
        GROUP BY a.user_id, a.knowledge_point_id");
});

// v18: 学生知识点收藏 / 笔记 / 划线
_runOnce($db, 18, '知识点收藏、笔记与划线', function() use ($db) {
    $db->exec("CREATE TABLE IF NOT EXISTS knowledge_bookmarks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        knowledge_point_id INTEGER NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(user_id, knowledge_point_id)
    )");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_knowledge_bookmarks_user ON knowledge_bookmarks(user_id, created_at DESC)");
    $db->exec("CREATE TABLE IF NOT EXISTS knowledge_notes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        knowledge_point_id INTEGER NOT NULL,
        note_type TEXT NOT NULL DEFAULT 'note',
        quote TEXT NOT NULL DEFAULT '',
        content TEXT NOT NULL DEFAULT '',
        color TEXT NOT NULL DEFAULT 'yellow',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_knowledge_notes_user ON knowledge_notes(user_id, updated_at DESC)");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_knowledge_notes_point ON knowledge_notes(knowledge_point_id, user_id)");
});

// v19: 媒体转码队列（ffmpeg → 加密 HLS / MP3）
_runOnce($db, 19, '媒体转码队列', function() use ($db) {
    $db->exec("CREATE TABLE IF NOT EXISTS knowledge_transcode_jobs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        source_media_id INTEGER NOT NULL,
        source_token TEXT NOT NULL,
        kind TEXT NOT NULL DEFAULT 'video',
        status TEXT NOT NULL DEFAULT 'pending',
        output_token TEXT,
        output_url TEXT,
        error TEXT NOT NULL DEFAULT '',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        started_at DATETIME,
        finished_at DATETIME,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_knowledge_transcode_status ON knowledge_transcode_jobs(status, created_at)");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_knowledge_transcode_user ON knowledge_transcode_jobs(user_id, created_at DESC)");
});

// v20: 会员激活码功能
// - users 表增加 is_member / member_until 字段
// - member_codes: 激活码主表（密文 + 状态 + 绑定用户）
// - member_email_tokens: 邮件确认一次性 token
_runOnce($db, 20, '会员激活码：users 会员字段 + 激活码表 + 确认 token 表', function() use ($db) {
    // users 表加列（幂等）
    $res = $db->query("PRAGMA table_info(users)");
    $cols = [];
    if ($res) while ($c = $res->fetchArray(SQLITE3_ASSOC)) $cols[] = strtolower($c['name']);
    if (!in_array('is_member', $cols, true)) {
        $db->exec("ALTER TABLE users ADD COLUMN is_member INTEGER NOT NULL DEFAULT 0");
    }
    if (!in_array('member_until', $cols, true)) {
        $db->exec("ALTER TABLE users ADD COLUMN member_until DATETIME");
    }

    // 激活码主表：code 是密文（含昵称/邮箱/绑定信息），DB 存权威状态
    $db->exec("CREATE TABLE IF NOT EXISTS member_codes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        code TEXT NOT NULL UNIQUE,
        user_id INTEGER NOT NULL,
        nickname TEXT NOT NULL DEFAULT '',
        email TEXT NOT NULL DEFAULT '',
        duration_days INTEGER NOT NULL DEFAULT 0,
        code_expires_at DATETIME NOT NULL,
        status INTEGER NOT NULL DEFAULT 0,
        created_by INTEGER,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        activated_at DATETIME,
        activated_by INTEGER
    )");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_member_codes_user ON member_codes(user_id)");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_member_codes_status ON member_codes(status)");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_member_codes_code ON member_codes(code)");

    // 邮件确认一次性 token
    $db->exec("CREATE TABLE IF NOT EXISTS member_email_tokens (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        token TEXT NOT NULL UNIQUE,
        code_id INTEGER NOT NULL,
        user_id INTEGER NOT NULL,
        email TEXT NOT NULL DEFAULT '',
        nickname TEXT NOT NULL DEFAULT '',
        duration_days INTEGER NOT NULL DEFAULT 0,
        status INTEGER NOT NULL DEFAULT 0,
        expires_at DATETIME NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        used_at DATETIME
    )");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_member_email_tokens_token ON member_email_tokens(token)");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_member_email_tokens_code ON member_email_tokens(code_id)");
});

_runOnce($db, 21, '作文素材手动库 writing_materials', function() use ($db) {
    // 手动素材：纯文本，支持 emoji 等 Unicode 字符（SQLite TEXT 按 UTF-8 存储）
    $db->exec("CREATE TABLE IF NOT EXISTS writing_materials (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        lang TEXT NOT NULL DEFAULT 'zh',
        content TEXT NOT NULL DEFAULT '',
        translation TEXT NOT NULL DEFAULT '',
        author TEXT NOT NULL DEFAULT '',
        is_active INTEGER NOT NULL DEFAULT 1,
        created_by INTEGER,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_writing_materials_lang ON writing_materials(lang, is_active)");
});

$createApiKeysTable = static function() use ($db): void {
    $db->exec("CREATE TABLE IF NOT EXISTS main.api_keys (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        key_hash TEXT NOT NULL UNIQUE,
        key_prefix TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'disabled')),
        usage_count INTEGER NOT NULL DEFAULT 0,
        created_by INTEGER,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        last_used_at DATETIME,
        last_used_ip TEXT
    )");
    $db->exec("CREATE INDEX IF NOT EXISTS main.idx_api_keys_status ON api_keys(status)");
};

// 迁移号必须全局唯一：v22 已被 16_platform.php（平台底座）、v23 已被 17_courses.php（课程五表）占用。
// api.php 的加载顺序是 05 → 16 → 17，_runOnce 按 version 精确查 schema_migrations，
// 因此原先写在 22/23 的这两次建表在任何「已建过平台/课程表」的库上都会被判定为「已应用」而跳过，
// 导致 api_keys 表永远不存在（第二行「修复缺失」的补救同样被跳过）。
// 建表语句本身是 CREATE TABLE IF NOT EXISTS，换到新号后：缺表的库会补建，已有表的库执行无副作用。
_runOnce($db, 44, '题库外部 API 密钥 api_keys（换到未占用号，修复建表被平台/迁移抢占的问题）', $createApiKeysTable);

_runOnce($db, 36, '题库 API 删除请求审计日志', function() use ($db) {
    $db->exec("CREATE TABLE IF NOT EXISTS main.question_api_delete_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        api_key_id INTEGER NOT NULL,
        api_key_name TEXT NOT NULL DEFAULT '',
        api_key_prefix TEXT NOT NULL DEFAULT '',
        client_ip TEXT NOT NULL DEFAULT '',
        requested_ids TEXT NOT NULL,
        requested_count INTEGER NOT NULL DEFAULT 0,
        deleted_ids TEXT NOT NULL DEFAULT '[]',
        deleted_count INTEGER NOT NULL DEFAULT 0,
        not_found_ids TEXT NOT NULL DEFAULT '[]',
        not_found_count INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'started' CHECK(status IN ('started', 'completed', 'failed')),
        error_message TEXT NOT NULL DEFAULT '',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        completed_at DATETIME
    )");
    $db->exec("CREATE INDEX IF NOT EXISTS main.idx_question_api_delete_logs_key_created ON question_api_delete_logs(api_key_id, created_at DESC)");
    $db->exec("CREATE INDEX IF NOT EXISTS main.idx_question_api_delete_logs_status ON question_api_delete_logs(status, created_at DESC)");
});

_runOnce($db, 37, '远程 M3U8 课程批量导入', function() use ($db) {
    $columns = [];
    $columnResult = $db->query("PRAGMA table_info(knowledge_points)");
    if ($columnResult) while ($column = $columnResult->fetchArray(SQLITE3_ASSOC)) {
        $columns[] = strtolower((string)($column['name'] ?? ''));
    }
    if (!in_array('textbook_versions', $columns, true)) {
        $db->exec("ALTER TABLE knowledge_points ADD COLUMN textbook_versions TEXT NOT NULL DEFAULT ''");
    }
    $rowsResult = $db->query("SELECT id, textbook_version FROM knowledge_points WHERE textbook_versions='' AND textbook_version<>''");
    $update = $db->prepare("UPDATE knowledge_points SET textbook_versions=? WHERE id=?");
    if ($rowsResult && $update) while ($row = $rowsResult->fetchArray(SQLITE3_ASSOC)) {
        $update->bindValue(1, json_encode([(string)$row['textbook_version']], JSON_UNESCAPED_UNICODE), SQLITE3_TEXT);
        $update->bindValue(2, (int)$row['id'], SQLITE3_INTEGER);
        $update->execute();
        $update->reset();
    }

    $db->exec("CREATE TABLE IF NOT EXISTS knowledge_course_imports (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        external_id TEXT NOT NULL UNIQUE,
        course_external_id TEXT NOT NULL DEFAULT '',
        course_title TEXT NOT NULL DEFAULT '',
        knowledge_point_id INTEGER NOT NULL,
        media_token TEXT NOT NULL DEFAULT '',
        source_url TEXT NOT NULL DEFAULT '',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_knowledge_course_imports_kp ON knowledge_course_imports(knowledge_point_id)");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_knowledge_course_imports_course ON knowledge_course_imports(course_external_id)");
});

_runOnce($db, 38, 'API 登录令牌', function() use ($db) {
    $db->exec("CREATE TABLE IF NOT EXISTS api_login_tokens (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        token_hash TEXT NOT NULL UNIQUE,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        expires_at DATETIME NOT NULL,
        last_used_at DATETIME,
        revoked_at DATETIME
    )");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_api_login_tokens_user ON api_login_tokens(user_id, created_at DESC)");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_api_login_tokens_expiry ON api_login_tokens(expires_at)");
});

_runOnce($db, 43, '题库索引：学段+质量筛选', function() use ($db) {
    $schema = $db->querySingle("SELECT 1 FROM pragma_database_list WHERE name='qdb'") ? 'qdb.' : '';
    $db->exec("CREATE INDEX IF NOT EXISTS {$schema}idx_questions_level_quality ON questions(education_level, quality)");
});

_runOnce($db, 39, '题库 API 密钥权限', function() use ($db) {
    $db->exec("CREATE TABLE IF NOT EXISTS main.api_key_permissions (
        api_key_id INTEGER NOT NULL,
        permission_code TEXT NOT NULL,
        updated_by INTEGER,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY(api_key_id, permission_code)
    )");
    $db->exec("CREATE INDEX IF NOT EXISTS main.idx_api_key_permissions_code ON api_key_permissions(permission_code, api_key_id)");
    foreach (['question.read', 'question.create', 'question.update', 'question.delete'] as $permission) {
        $stmt = $db->prepare("INSERT OR IGNORE INTO main.api_key_permissions(api_key_id, permission_code, updated_by)
            SELECT id, ?, created_by FROM main.api_keys");
        $stmt->bindValue(1, $permission, SQLITE3_TEXT);
        $stmt->execute();
    }
});

_runOnce($db, 45, 'issue #5：初始 root 身份收敛到 is_initial_root 字段（只补标，不按用户名强刷）', function() use ($db) {
    // 历史库里 lian 可能因早先启动逻辑没拿到 is_initial_root=1；这里一次性补标，
    // 仅当它当前确实是 root/is_admin 时才补——绝不反向提权，也绝不降级任何人。
    $res = $db->query("SELECT id FROM users WHERE username='lian' AND (role='root' OR is_admin=1) LIMIT 1");
    $row = $res ? $res->fetchArray(SQLITE3_ASSOC) : false;
    if ($row) {
        $stmt = $db->prepare("UPDATE users SET is_initial_root=1 WHERE id=?");
        $stmt->bindValue(1, (int)$row['id'], SQLITE3_INTEGER);
        $stmt->execute();
    }
});

_runOnce($db, 51, '资料需求：关联已上架资料作为交付凭证', function() use ($db) {
    $db->exec("CREATE TABLE IF NOT EXISTS material_request_deliveries (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        request_id INTEGER NOT NULL,
        material_id INTEGER NOT NULL,
        created_by INTEGER,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(request_id, material_id)
    )");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_material_request_deliveries_request ON material_request_deliveries(request_id, id)");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_material_request_deliveries_material ON material_request_deliveries(material_id)");
});

// v55: 自由组卷（学生个人试卷）+ 疯狂刷题（逐题即时反馈）
// papers.is_personal=1 的试卷只在「我的试卷」中可见，不进入官方试卷库；
// exam_attempts 增加 practice_mode / title，用于区分普通自由刷题与疯狂刷题。
// 原编号 v49/v50 已被 19_games.php（小岛错题本云同步）与 22_books.php（立体书进度）占用，此处改用 v55/v56 避免迁移号撞车。
_runOnce($db, 55, '自由组卷与疯狂刷题', function() use ($db) {
    $paperCols = [];
    $res = $db->query("PRAGMA qdb.table_info(papers)");
    if ($res) {
        while ($row = $res->fetchArray(SQLITE3_ASSOC)) $paperCols[] = strtolower((string)($row['name'] ?? ''));
    }
    if (!in_array('is_personal', $paperCols, true)) {
        $db->exec("ALTER TABLE qdb.papers ADD COLUMN is_personal INTEGER NOT NULL DEFAULT 0");
    }
    $db->exec("CREATE INDEX IF NOT EXISTS qdb.idx_papers_personal_owner ON papers(is_personal, created_by)");

    $attemptCols = [];
    $res = $db->query("PRAGMA main.table_info(exam_attempts)");
    if ($res) {
        while ($row = $res->fetchArray(SQLITE3_ASSOC)) $attemptCols[] = strtolower((string)($row['name'] ?? ''));
    }
    if (!in_array('practice_mode', $attemptCols, true)) {
        $db->exec("ALTER TABLE exam_attempts ADD COLUMN practice_mode TEXT NOT NULL DEFAULT ''");
    }
    if (!in_array('title', $attemptCols, true)) {
        $db->exec("ALTER TABLE exam_attempts ADD COLUMN title TEXT NOT NULL DEFAULT ''");
    }
    $db->exec("CREATE INDEX IF NOT EXISTS idx_attempts_user_mode ON exam_attempts(user_id, practice_mode)");
});

// v56: 疯狂刷题按「我的试卷」启动时沿用试卷自定义分值（JSON: {question_id: points}）。
_runOnce($db, 56, '疯狂刷题自定义分值', function() use ($db) {
    $attemptCols = [];
    $res = $db->query("PRAGMA main.table_info(exam_attempts)");
    if ($res) {
        while ($row = $res->fetchArray(SQLITE3_ASSOC)) $attemptCols[] = strtolower((string)($row['name'] ?? ''));
    }
    if (!in_array('point_overrides', $attemptCols, true)) {
        $db->exec("ALTER TABLE exam_attempts ADD COLUMN point_overrides TEXT NOT NULL DEFAULT ''");
    }
});

// v62: 补建全站错题本 wrong_book。
// wrong_book 原先写在 v15 的建表闭包里；已经跑过 v15 的旧库不会再次执行 v15，
// 于是出现「已显示自动判分结果，但加入错题本报 no such table: wrong_book」。
// 这里用新的、未被占用的版本号单独补建，建表语句幂等，新库/已有表的库执行无副作用。
// 编号说明：安全交付包原用 v57/v58，但对最新 main 复核发现 19_games.php 已占用
// v57/v58/v60/v61（游戏第 10/11 轮与祈愿进阶），同号 _runOnce 仅其一执行，故顺延为 v62/v63。
_runOnce($db, 62, '全站错题本 wrong_book 表（补建历史库缺失的表）', function() use ($db) {
    $db->exec("CREATE TABLE IF NOT EXISTS wrong_book (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        question_id INTEGER NOT NULL,
        knowledge_id INTEGER DEFAULT 0,
        source TEXT NOT NULL DEFAULT '',
        student_answer TEXT NOT NULL DEFAULT '',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(user_id, question_id)
    )");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_wrong_book_user ON wrong_book(user_id, created_at DESC)");
});

// v63: 已由系统自动判分的题目不再保留/统计学生自评，只统计真正需要人工自评的主观题。
// 清掉历史遗留的客观题自评数据，并按「仅未自动判分题」重算各次作答的自评总分。
_runOnce($db, 63, '清理已自动判分题目的旧自评记录并重算自评总分', function() use ($db) {
    $db->exec("UPDATE exam_answers SET self_correct=NULL, self_score=NULL
        WHERE auto_correct IS NOT NULL AND (self_correct IS NOT NULL OR self_score IS NOT NULL)");
    $db->exec("UPDATE exam_attempts SET self_score_total = (
            SELECT CASE WHEN SUM(CASE WHEN ea.self_score IS NOT NULL THEN 1 ELSE 0 END) > 0
                        THEN ROUND(SUM(ea.self_score), 1) ELSE NULL END
            FROM exam_answers ea
            WHERE ea.attempt_id=exam_attempts.id AND ea.auto_correct IS NULL
        )
        WHERE EXISTS (
            SELECT 1 FROM exam_answers ea WHERE ea.attempt_id=exam_attempts.id AND ea.auto_correct IS NOT NULL
        )");
});

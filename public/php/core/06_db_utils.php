<?php
/**
 * 搜索所有已 ATTACH 的 schema (main, qdb, temp, ...)
 * SQLite ATTACH 后默认 schema 顺序: main → qdb → temp → 其他
 * 但 PRAGMA table_info 只查默认 schema, 所以要遍历所有 schema
 */
function _allSchemas(SQLite3 $db): array {
    $schemas = [];
    $r = $db->query("PRAGMA database_list");
    while ($row = $r->fetchArray(SQLITE3_ASSOC)) {
        $schemas[] = $row['name']; // main, qdb, temp, ...
    }
    return $schemas ?: ['main'];
}
function _findTableSchema(SQLite3 $db, string $table): ?string {
    foreach (_allSchemas($db) as $schema) {
        $safe = preg_replace('/[^A-Za-z0-9_]/', '', $table);
        $safeSchema = preg_replace('/[^A-Za-z0-9_]/', '', $schema);
        $r = $db->querySingle("SELECT name FROM {$safeSchema}.sqlite_master WHERE type='table' AND name='{$safe}'");
        if ($r) return $schema;
    }
    return null;
}
function tableHasColumn(SQLite3 $db, string $table, string $column): bool {
    $schema = _findTableSchema($db, $table);
    if (!$schema) return false;
    $safe = preg_replace('/[^A-Za-z0-9_]/', '', $table);
    $safeSchema = preg_replace('/[^A-Za-z0-9_]/', '', $schema);
    $result = $db->query("PRAGMA {$safeSchema}.table_info({$safe})");
    while ($row = $result->fetchArray(SQLITE3_ASSOC)) {
        if (strcasecmp($row['name'], $column) === 0) return true;
    }
    return false;
}
try {
    $db->exec("CREATE TABLE IF NOT EXISTS schema_migrations (version TEXT PRIMARY KEY, applied_at DATETIME DEFAULT CURRENT_TIMESTAMP)");
    if (!tableHasColumn($db, 'users', 'role')) {
        $db->exec("ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'user'");
    }
    if (!tableHasColumn($db, 'users', 'is_initial_root')) {
        $db->exec("ALTER TABLE users ADD COLUMN is_initial_root INTEGER NOT NULL DEFAULT 0");
    }
    // 题库表可能在 qdb，也可能因 ATTACH 失败回落 main —— 按实际所在 schema 定位。
    // 表还不存在时（全新安装）跳过补列：建表流程会带上新列，这里 die 会让站点彻底起不来。
    $qSchema = _findTableSchema($db, 'questions');
    if ($qSchema !== null) {
        $qTable = $qSchema . '.questions';
        if (!tableHasColumn($db, 'questions', 'education_level')) {
            $db->exec("ALTER TABLE {$qTable} ADD COLUMN education_level TEXT NOT NULL DEFAULT 'junior'");
        }
        if (!tableHasColumn($db, 'questions', 'category')) {
            $db->exec("ALTER TABLE {$qTable} ADD COLUMN category TEXT NOT NULL DEFAULT 'single'");
        }
        if (!tableHasColumn($db, 'questions', 'is_html')) {
            // 富 HTML 题干（含 base64 图片/表格等 PaperCutter-VL 输出）：1=是，0=否
            $db->exec("ALTER TABLE {$qTable} ADD COLUMN is_html INTEGER NOT NULL DEFAULT 0");
        }
        // OCR 流水线对接：匹配码 + 原始题号（用于题目-答案精准匹配）
        if (!tableHasColumn($db, 'questions', 'match_key')) {
            $db->exec("ALTER TABLE {$qTable} ADD COLUMN match_key TEXT NOT NULL DEFAULT ''");
        }
        if (!tableHasColumn($db, 'questions', 'source_qid')) {
            $db->exec("ALTER TABLE {$qTable} ADD COLUMN source_qid TEXT NOT NULL DEFAULT ''");
        }
    } else {
        error_log('StudyScape: 尚未找到 questions 表，跳过题库列补齐迁移（将在建表后完成）');
    }
    if (!tableHasColumn($db, 'materials', 'education_level')) {
        $db->exec("ALTER TABLE materials ADD COLUMN education_level TEXT NOT NULL DEFAULT 'junior'");
    }
    if (!tableHasColumn($db, 'materials', 'updated_at')) {
        // SQLite 的 ALTER ADD COLUMN 不允许 CURRENT_TIMESTAMP 这类非字面量默认值，故省略 DEFAULT（列允许 NULL，写入时由应用层填充）
        $db->exec("ALTER TABLE materials ADD COLUMN updated_at DATETIME");
    }
    $migration = dbFetchOne($db, "SELECT version FROM schema_migrations WHERE version='education_level_category_v1'");
    // 下面这些回填都以 questions 存在为前提；全新安装时表还没建，跳过即可（建表语句自带新列）
    if (!$migration && $qSchema !== null) {
        $db->exec('BEGIN IMMEDIATE');
        $db->exec("UPDATE questions SET education_level='junior'");
        $db->exec("UPDATE questions SET category=question_type WHERE question_type IN ('single','multiple','judge','fill','multi_fill','short')");
        $db->exec("UPDATE materials SET education_level='junior'");
        $db->exec("INSERT INTO schema_migrations(version) VALUES('education_level_category_v1')");
        $db->exec('COMMIT');
    }
    // 历史数据规范化只需执行一次：十万级题目全表 UPDATE 放到每次请求会导致所有接口卡顿 1s+
    $normMigration = dbFetchOne($db, "SELECT version FROM schema_migrations WHERE version='questions_level_category_normalize_v1'");
    if (!$normMigration && $qSchema !== null) {
        $db->exec("UPDATE questions SET education_level='junior' WHERE education_level IS NULL OR education_level='' OR education_level NOT IN ('junior','senior')");
        $db->exec("UPDATE questions SET category=question_type WHERE category IS NULL OR category='' OR category NOT IN ('single','multiple','judge','fill','multi_fill','short')");
        $db->exec("INSERT OR IGNORE INTO schema_migrations(version) VALUES('questions_level_category_normalize_v1')");
    }
    $db->exec("UPDATE materials SET education_level='junior' WHERE education_level IS NULL OR education_level='' OR education_level NOT IN ('junior','senior')");
    if ($qSchema !== null) {
        // 索引要建在 questions 实际所在的 schema 上，写死 qdb. 会在 ATTACH 失败时抛错
        $db->exec("CREATE INDEX IF NOT EXISTS {$qSchema}.idx_questions_education_level ON questions(education_level)");
        $db->exec("CREATE INDEX IF NOT EXISTS {$qSchema}.idx_questions_level_subject ON questions(education_level, subject)");
        $db->exec("CREATE INDEX IF NOT EXISTS {$qSchema}.idx_questions_match_key ON questions(match_key)");
        $db->exec("CREATE INDEX IF NOT EXISTS {$qSchema}.idx_questions_source_qid ON questions(source_qid)");
        // 题库导入查重是 WHERE content=? AND subject=? AND education_level=?，而 content 无索引：
        // 同科目同学段的上万行要逐条比对全文，实测 11 万行时导入降到约 1 题/秒且随库增长继续变慢。
        // 这里建 length(content) 表达式索引，配合查询侧补一个 length(content)=length(?) 条件即可走索引查找。
        // 纯增量对象，删掉索引或回退代码都不影响正确性（见 PR 的回滚说明）。
        $db->exec("CREATE INDEX IF NOT EXISTS {$qSchema}.idx_questions_dedup ON questions(subject, education_level, length(content))");
    }
    $db->exec("CREATE INDEX IF NOT EXISTS idx_materials_education_level ON materials(education_level)");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_materials_level_subject ON materials(education_level, subject)");

    // ===== 资料分类 =====
    $db->exec("CREATE TABLE IF NOT EXISTS material_categories (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        education_level TEXT NOT NULL DEFAULT 'junior',
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )");

    // 前置清理：规范化 name（trim + 同一学段内去掉伪重复）
    try {
        // 把带空格的 name trim 掉
        $db->exec("UPDATE material_categories SET name = TRIM(name) WHERE name != TRIM(name)");
        // 同一学段 + trim 后同名的，保留 ID 最小的那条，删除其余
        $dupClean = $db->query("DELETE FROM material_categories WHERE id NOT IN (
            SELECT MIN(id) FROM material_categories GROUP BY education_level, TRIM(name)
        )");
    } catch (Throwable $e) { /* 静默 */ }

    // UNIQUE 约束：同一学段内分类名不允许重复（防复发）
    try {
        $db->exec("CREATE UNIQUE INDEX IF NOT EXISTS idx_material_cat_unique ON material_categories(education_level, name)");
    } catch (Throwable $e) { /* 已有脏数据时跳过，后续手动清理后重试 */ }
    if (!tableHasColumn($db, 'materials', 'category_id')) {
        $db->exec("ALTER TABLE materials ADD COLUMN category_id INTEGER DEFAULT NULL");
    }
    $db->exec("CREATE INDEX IF NOT EXISTS idx_materials_category ON materials(category_id)");
    // 默认分类
    $catCount = (int)dbFetchOne($db, "SELECT COUNT(*) AS c FROM material_categories")['c'];
    if ($catCount === 0) {
        dbQuery($db, "INSERT INTO material_categories(name, education_level, sort_order) VALUES(?,?,?)", ['试卷', 'junior', 1]);
        dbQuery($db, "INSERT INTO material_categories(name, education_level, sort_order) VALUES(?,?,?)", ['讲义', 'junior', 2]);
        dbQuery($db, "INSERT INTO material_categories(name, education_level, sort_order) VALUES(?,?,?)", ['练习题', 'junior', 3]);
        dbQuery($db, "INSERT INTO material_categories(name, education_level, sort_order) VALUES(?,?,?)", ['知识点总结', 'junior', 4]);
        dbQuery($db, "INSERT INTO material_categories(name, education_level, sort_order) VALUES(?,?,?)", ['试卷', 'senior', 1]);
        dbQuery($db, "INSERT INTO material_categories(name, education_level, sort_order) VALUES(?,?,?)", ['讲义', 'senior', 2]);
        dbQuery($db, "INSERT INTO material_categories(name, education_level, sort_order) VALUES(?,?,?)", ['练习题', 'senior', 3]);
        dbQuery($db, "INSERT INTO material_categories(name, education_level, sort_order) VALUES(?,?,?)", ['知识点总结', 'senior', 4]);
    }
    // 资料需求反馈表
    $db->exec("CREATE TABLE IF NOT EXISTS material_requests (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        title TEXT NOT NULL DEFAULT '',
        content TEXT NOT NULL,
        education_level TEXT DEFAULT '',
        subject TEXT DEFAULT '',
        contact TEXT DEFAULT '',
        status TEXT NOT NULL DEFAULT 'pending',
        admin_note TEXT,
        handled_by INTEGER,
        handled_at DATETIME,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_material_requests_status ON material_requests(status, created_at DESC)");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_material_requests_user ON material_requests(user_id, created_at DESC)");
} catch (Exception $e) {
    // ROLLBACK 自身可能因无活跃事务而抛异常（enableExceptions(true) 时 @ 无法抑制），用内部 try-catch 兜底，避免掩盖原始错误
    try { $db->exec('ROLLBACK'); } catch (Exception $rb) {}
    error_log('education_level migration failed: ' . $e->getMessage());
    die(json_encode(['success' => false, 'message' => '学段字段迁移失败: ' . $e->getMessage()], JSON_UNESCAPED_UNICODE));
}

// 用户资料迁移：兼容已有 SQLite 数据库，旧用户资料保持为空。
try {
    $profileColumns = [
        'nickname' => 'TEXT DEFAULT NULL',
        'avatar' => 'TEXT DEFAULT NULL',
        'gender' => "TEXT DEFAULT 'secret'",
        'grade' => 'TEXT DEFAULT NULL',
    ];
    foreach ($profileColumns as $column => $definition) {
        if (!tableHasColumn($db, 'users', $column)) {
            $db->exec("ALTER TABLE users ADD COLUMN {$column} {$definition}");
        }
    }
    $db->exec("UPDATE users SET gender='secret' WHERE gender IS NULL OR gender NOT IN ('secret','male','female')");
    $migration = dbFetchOne($db, "SELECT version FROM schema_migrations WHERE version='user_profile_v1'");
    if (!$migration) {
        $db->exec("INSERT INTO schema_migrations(version) VALUES('user_profile_v1')");
    }
} catch (Throwable $e) {
    error_log('user profile migration failed: ' . $e->getMessage());
    die(json_encode(['success' => false, 'message' => '用户资料字段迁移失败: ' . $e->getMessage()], JSON_UNESCAPED_UNICODE));
}

// 角色、初始 root、反馈回复与通知迁移。旧 is_admin=1 账号兼容迁移为 root。
try {
    $db->exec("CREATE TABLE IF NOT EXISTS schema_migrations (version TEXT PRIMARY KEY, applied_at DATETIME DEFAULT CURRENT_TIMESTAMP)");
    // 反馈表可能是旧库中尚未初始化的表，先建立基础结构再补充回复字段。
    $db->exec("CREATE TABLE IF NOT EXISTS user_feedback (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        content TEXT NOT NULL,
        contact TEXT DEFAULT '',
        status TEXT NOT NULL DEFAULT 'open',
        admin_note TEXT,
        handled_by INTEGER,
        handled_at DATETIME,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )");
    if (!tableHasColumn($db, 'user_feedback', 'reply_content')) {
        $db->exec("ALTER TABLE user_feedback ADD COLUMN reply_content TEXT");
    }
    if (!tableHasColumn($db, 'user_feedback', 'replied_by')) {
        $db->exec("ALTER TABLE user_feedback ADD COLUMN replied_by INTEGER");
    }
    if (!tableHasColumn($db, 'user_feedback', 'replied_at')) {
        $db->exec("ALTER TABLE user_feedback ADD COLUMN replied_at DATETIME");
    }
    $db->exec("CREATE TABLE IF NOT EXISTS notifications (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        type TEXT NOT NULL DEFAULT 'system',
        title TEXT NOT NULL,
        body TEXT NOT NULL,
        related_id INTEGER,
        audience TEXT NOT NULL DEFAULT 'user',
        read_at DATETIME,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )");
    if (!tableHasColumn($db, 'notifications', 'audience')) {
        $db->exec("ALTER TABLE notifications ADD COLUMN audience TEXT NOT NULL DEFAULT 'user'");
        $db->exec("UPDATE notifications SET audience='admin' WHERE type IN ('security', 'content_upload') OR title='授权动态' OR title LIKE '用户回复了反馈 #%'");
    }
    $db->exec("CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, audience, read_at, id DESC)");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_feedback_user_date ON user_feedback(user_id, created_at)");

    // ---------- 公告表 ----------
    $db->exec("CREATE TABLE IF NOT EXISTS announcements (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        content TEXT NOT NULL DEFAULT '',
        is_published INTEGER NOT NULL DEFAULT 0,
        published_at DATETIME,
        created_by INTEGER NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_announcements_published ON announcements(is_published, published_at DESC)");

    // ---------- 公告已读记录表 ----------
    // 公告是全局的，不每人插一条通知。通过此表记录用户读过哪些公告。
    $db->exec("CREATE TABLE IF NOT EXISTS announcement_reads (
        user_id INTEGER NOT NULL,
        announcement_id INTEGER NOT NULL,
        read_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (user_id, announcement_id)
    )");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_announcement_reads_user ON announcement_reads(user_id, read_at)");

    // ---------- 用户名修改记录表 ----------
    // 每月最多 5 次，防止恶意刷用户名占用
    $db->exec("CREATE TABLE IF NOT EXISTS username_change_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        old_username TEXT NOT NULL,
        new_username TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_username_change_user ON username_change_log(user_id, created_at DESC)");
    $db->exec("CREATE UNIQUE INDEX IF NOT EXISTS idx_username_change_old ON username_change_log(old_username, created_at)");

    $migration = dbFetchOne($db, "SELECT version FROM schema_migrations WHERE version='roles_password_feedback_v1'");
    if (!$migration) {
        $db->exec('BEGIN IMMEDIATE');
        $db->exec("UPDATE users SET role='root', is_admin=1 WHERE is_admin=1 OR role='root'");
        $db->exec("UPDATE users SET role='user' WHERE role IS NULL OR role NOT IN ('user','content_admin','root')");
        $lian = dbFetchOne($db, "SELECT id FROM users WHERE username='lian' LIMIT 1");
        if ($lian) {
            $emailOwner = dbFetchOne($db, "SELECT id FROM users WHERE email=? AND id<>? LIMIT 1", ['44175149@qq.com', (int)$lian['id']]);
            if ($emailOwner) {
                dbQuery($db, "UPDATE users SET email=? WHERE id=?", ['legacy_' . (int)$emailOwner['id'] . '@system.local', (int)$emailOwner['id']]);
            }
            dbQuery($db, "UPDATE users SET email=?, role='root', is_initial_root=1, is_admin=1, is_approved=1, is_active=1 WHERE id=?", ['44175149@qq.com', (int)$lian['id']]);
        } else {
            // 按安装约定：只要初始 lian 不存在，就自动补建为 root。
            // 口令不再硬编码（仓库里任何人都能读到，等于公开初始 root 的密码）：
            // 优先取环境变量 INITIAL_ADMIN_PASSWORD，否则随机生成并落盘到密码密钥同目录。
            $adminPass = trim((string)(getenv('INITIAL_ADMIN_PASSWORD') !== false ? getenv('INITIAL_ADMIN_PASSWORD') : ''));
            $passIsRandom = false;
            if (strlen($adminPass) < 8) {
                // 去掉易混淆字符与引号，避免手工抄错
                $alphabet = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#%_=+-';
                $adminPass = '';
                $alphaMax = strlen($alphabet) - 1;
                for ($i = 0; $i < 20; $i++) {
                    $adminPass .= $alphabet[random_int(0, $alphaMax)];
                }
                $passIsRandom = true;
            }
            dbQuery($db, "INSERT INTO users(username,email,password,role,is_initial_root,is_admin,is_approved,is_active) VALUES(?,?,?,?,1,1,1,1)", ['lian', '44175149@qq.com', encryptPassword($adminPass), 'root']);
            if ($passIsRandom) {
                $credDir = dirname((string)passwordKeyPath());
                $credFile = $credDir . DIRECTORY_SEPARATOR . 'initial-admin-credentials.txt';
                if (!is_dir($credDir)) {
                    @mkdir($credDir, 0700, true);
                }
                $written = @file_put_contents($credFile, "lian / {$adminPass}\n首次安装自动生成，请登录后立刻修改；本文件不在版本库内（runtime/ 已被 .gitignore 忽略）\n") !== false;
                if ($written) {
                    @chmod($credFile, 0600);
                    error_log('StudyScape: 初始管理员口令已写入 ' . $credFile);
                } else {
                    // 不把口令写进日志。此时账号已建但口令未知：
                    // 删除该 lian 账号，设置 INITIAL_ADMIN_PASSWORD 后重启即可重建。
                    error_log('StudyScape: 初始管理员口令无法写入 ' . $credFile . '，请删除 lian 账号后设置 INITIAL_ADMIN_PASSWORD 环境变量重启重建');
                }
            }
            unset($adminPass, $alphabet, $alphaMax, $i);
        }
        $db->exec("INSERT INTO schema_migrations(version) VALUES('roles_password_feedback_v1')");
        $db->exec('COMMIT');
    }
    $db->exec("UPDATE users SET role='root', is_admin=1, is_initial_root=1 WHERE username='lian'");
    $db->exec("UPDATE users SET role='root' WHERE is_admin=1 AND role='user'");
    // 历史数据库中的裸密码只在启动迁移时读取一次，之后统一改写为密文。
    // 已经是单向哈希（$2y$/$argon2...）的口令绝不能再次哈希，否则用户将无法登录。
    $legacyUsers = dbFetchAll($db, "SELECT id, password FROM users
        WHERE password NOT LIKE 'enc:v1:%'
          AND password NOT LIKE '$2y$%'
          AND password NOT LIKE '$2a$%'
          AND password NOT LIKE '\$argon2%'");
    if ($legacyUsers) {
        $db->exec('BEGIN IMMEDIATE');
        foreach ($legacyUsers as $legacyUser) {
            dbQuery($db, "UPDATE users SET password=? WHERE id=?", [encryptPassword((string)$legacyUser['password']), (int)$legacyUser['id']]);
        }
        $db->exec('COMMIT');
    }
} catch (Throwable $e) {
    try { $db->exec('ROLLBACK'); } catch (Throwable $ignored) {}
    error_log('roles/feedback migration failed: ' . $e->getMessage());
    die(json_encode(['success' => false, 'message' => '角色迁移失败: ' . $e->getMessage()], JSON_UNESCAPED_UNICODE));
}

// ==========================================================
// 邮箱验证字段与验证码表迁移
// ==========================================================
try {
    $db->exec("CREATE TABLE IF NOT EXISTS schema_migrations (version TEXT PRIMARY KEY, applied_at DATETIME DEFAULT CURRENT_TIMESTAMP)");
    $migration = dbFetchOne($db, "SELECT version FROM schema_migrations WHERE version='email_verification_v1'");
    if (!$migration) {
        $db->exec('BEGIN');

        // 给 users 表加 email_verified 字段
        $cols = @dbFetchAll($db, "PRAGMA table_info(users)");
        $hasCol = false;
        foreach ($cols as $c) { if ($c['name'] === 'email_verified') { $hasCol = true; break; } }
        if (!$hasCol) {
            $db->exec("ALTER TABLE users ADD COLUMN email_verified INTEGER NOT NULL DEFAULT 0");
            // 已存在的用户默认标记为已验证（历史兼容）
            $db->exec("UPDATE users SET email_verified=1 WHERE email IS NOT NULL AND email != ''");
        }

        // 创建邮箱验证码表
        $db->exec("CREATE TABLE IF NOT EXISTS email_codes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            email TEXT NOT NULL,
            code TEXT NOT NULL,
            purpose TEXT NOT NULL,
            ip TEXT NOT NULL DEFAULT '',
            created_at INTEGER NOT NULL,
            expires_at INTEGER NOT NULL,
            used INTEGER NOT NULL DEFAULT 0
        )");
        $db->exec("CREATE INDEX IF NOT EXISTS idx_email_codes_email ON email_codes(email)");
        $db->exec("CREATE INDEX IF NOT EXISTS idx_email_codes_purpose ON email_codes(purpose)");

        $db->exec("INSERT INTO schema_migrations(version) VALUES('email_verification_v1')");
        $db->exec('COMMIT');
    }
} catch (Throwable $e) {
    try { $db->exec('ROLLBACK'); } catch (Throwable $ignored) {}
    error_log('email verification migration failed: ' . $e->getMessage());
    die(json_encode(['success' => false, 'message' => '邮箱验证迁移失败: ' . $e->getMessage()], JSON_UNESCAPED_UNICODE));
}

// ==========================================================
// security_v1 迁移：登录 IP 记录 + 安全 IP 表
// ==========================================================
try {
    $migration = dbFetchOne($db, "SELECT version FROM schema_migrations WHERE version='security_v1'");
    if (!$migration) {
        $db->exec('BEGIN');

        // 给 users 表加 last_login_ip / last_login_time 字段
        $cols = @dbFetchAll($db, "PRAGMA table_info(users)");
        $hasIp = false; $hasTime = false;
        foreach ($cols as $c) {
            if ($c['name'] === 'last_login_ip') $hasIp = true;
            if ($c['name'] === 'last_login_time') $hasTime = true;
        }
        if (!$hasIp) {
            $db->exec("ALTER TABLE users ADD COLUMN last_login_ip TEXT NOT NULL DEFAULT ''");
        }
        if (!$hasTime) {
            $db->exec("ALTER TABLE users ADD COLUMN last_login_time TEXT DEFAULT ''");
        }

        // 安全 IP 表（异常/可疑 IP）
        $db->exec("CREATE TABLE IF NOT EXISTS security_ips (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            ip TEXT NOT NULL UNIQUE,
            api_count INTEGER NOT NULL DEFAULT 0,
            scan_count INTEGER NOT NULL DEFAULT 0,
            total_count INTEGER NOT NULL DEFAULT 0,
            status_404 INTEGER NOT NULL DEFAULT 0,
            risk_level TEXT NOT NULL DEFAULT 'medium',
            location TEXT NOT NULL DEFAULT '',
            last_seen TEXT,
            first_detected TEXT,
            updated_at TEXT,
            notified INTEGER NOT NULL DEFAULT 0
        )");
        $db->exec("CREATE INDEX IF NOT EXISTS idx_security_ips_risk ON security_ips(risk_level)");
        $db->exec("CREATE INDEX IF NOT EXISTS idx_security_ips_last_seen ON security_ips(last_seen)");

        // 安全扫描状态表（记录上次扫描时间等）
        $db->exec("CREATE TABLE IF NOT EXISTS security_scan_log (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            scan_type TEXT NOT NULL DEFAULT 'nginx_log',
            started_at TEXT,
            finished_at TEXT,
            status TEXT NOT NULL DEFAULT 'idle',
            result_info TEXT NOT NULL DEFAULT '',
            total_ip_count INTEGER NOT NULL DEFAULT 0,
            abnormal_ip_count INTEGER NOT NULL DEFAULT 0
        )");

        $db->exec("INSERT INTO schema_migrations(version) VALUES('security_v1')");
        $db->exec('COMMIT');
    }
} catch (Throwable $e) {
    try { $db->exec('ROLLBACK'); } catch (Throwable $ignored) {}
    error_log('security migration failed: ' . $e->getMessage());
    die(json_encode(['success' => false, 'message' => '安全模块迁移失败'], JSON_UNESCAPED_UNICODE));
}

// ==========================================================
// security_v2 迁移：漏桶场景检测 + scenarios 字段
// ==========================================================
try {
    $migration = dbFetchOne($db, "SELECT version FROM schema_migrations WHERE version='security_v2'");
    if (!$migration) {
        $db->exec('BEGIN');

        // 给 security_ips 加 scenarios 字段（JSON 格式，存储触发的场景ID列表）
        $db->exec("ALTER TABLE security_ips ADD COLUMN scenarios TEXT NOT NULL DEFAULT ''");

        $db->exec("INSERT INTO schema_migrations(version) VALUES('security_v2')");
        $db->exec('COMMIT');
    }
} catch (Throwable $e) {
    try { $db->exec('ROLLBACK'); } catch (Throwable $ignored) {}
    error_log('security_v2 migration failed: ' . $e->getMessage());
    die(json_encode(['success' => false, 'message' => '安全场景迁移失败'], JSON_UNESCAPED_UNICODE));
}

// ===== 伪 Cron 触发：Nginx 日志安全扫描（每 30 分钟一次） =====
// 迁移完成后才触发，确保表已存在
try {
    $action = $_GET['action'] ?? $_POST['action'] ?? '';
    if ($action !== 'captcha' && $action !== 'static' && $_SERVER['REQUEST_METHOD'] !== 'OPTIONS') {
        @triggerSecurityScan(false);
    }
} catch (Throwable $ignored) {
    // 扫描失败不影响主流程
}

// ==========================================================
// import_batches 表：导入批次暂存（用于题目-答案自动匹配）
// ==========================================================
try {
    $db->exec("CREATE TABLE IF NOT EXISTS import_batches (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        match_key TEXT NOT NULL DEFAULT '',
        batch_type TEXT NOT NULL DEFAULT 'questions',
        file_name TEXT NOT NULL DEFAULT '',
        subject TEXT NOT NULL DEFAULT '',
        education_level TEXT NOT NULL DEFAULT 'junior',
        question_count INTEGER NOT NULL DEFAULT 0,
        answer_count INTEGER NOT NULL DEFAULT 0,
        questions_json TEXT,
        answers_json TEXT,
        matched_batch_id INTEGER DEFAULT NULL,
        match_status TEXT NOT NULL DEFAULT 'pending',
        created_by INTEGER,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_import_batches_match_key ON import_batches(match_key)");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_import_batches_status ON import_batches(match_status)");
} catch (Exception $e) {
    error_log('import_batches table init failed: ' . $e->getMessage());
}

// ==========================================================
// 平台访问统计与用户反馈（独立表，不改变既有业务表）
// ==========================================================
try {
    $db->exec("CREATE TABLE IF NOT EXISTS site_visit_daily (
        stat_date TEXT PRIMARY KEY,
        uv_count INTEGER NOT NULL DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )");
    $db->exec("CREATE TABLE IF NOT EXISTS site_visit_daily_visitors (
        stat_date TEXT NOT NULL,
        visitor_hash TEXT NOT NULL,
        first_seen_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (stat_date, visitor_hash)
    )");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_site_visit_visitors_date ON site_visit_daily_visitors(stat_date)");
    // 老库补 PV 列（PV=浏览量，UV=独立访客）
    try { $db->exec('ALTER TABLE site_visit_daily ADD COLUMN pv_count INTEGER NOT NULL DEFAULT 0'); } catch (Throwable $ignored) {}
    // 用户最近活跃时间（在线人数统计）
    try { $db->exec('ALTER TABLE users ADD COLUMN last_seen_at DATETIME'); } catch (Throwable $ignored) {}
    $db->exec("CREATE TABLE IF NOT EXISTS site_visit_rate_limits (
        bucket_key TEXT PRIMARY KEY,
        window_start INTEGER NOT NULL,
        request_count INTEGER NOT NULL DEFAULT 0,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )");
    $db->exec("CREATE TABLE IF NOT EXISTS user_feedback (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        content TEXT NOT NULL,
        contact TEXT DEFAULT '',
        status TEXT NOT NULL DEFAULT 'open',
        admin_note TEXT,
        handled_by INTEGER,
        handled_at DATETIME,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_feedback_status_created ON user_feedback(status, created_at DESC)");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_feedback_user_created ON user_feedback(user_id, created_at DESC)");
} catch (Exception $e) {
    error_log('site statistics tables init failed: ' . $e->getMessage());
}

try {
    $db->exec("CREATE TABLE IF NOT EXISTS ocr_import_batches (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        file_name TEXT NOT NULL,
        stored_name TEXT NOT NULL,
        file_hash TEXT,
        file_size INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'queued',
        subject TEXT NOT NULL DEFAULT '',
        education_level TEXT NOT NULL DEFAULT 'junior',
        result_json TEXT,
        error_message TEXT,
        bridge_job_id TEXT,
        created_by INTEGER NOT NULL,
        retry_count INTEGER NOT NULL DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        finished_at DATETIME
    )");
    // ALTER TABLE 兼容: 老库补 bridge_job_id / file_hash / file_size
    try { $db->exec('ALTER TABLE ocr_import_batches ADD COLUMN bridge_job_id TEXT'); } catch (Throwable $ignored) {}
    try { $db->exec('ALTER TABLE ocr_import_batches ADD COLUMN file_hash TEXT'); } catch (Throwable $ignored) {}
    try { $db->exec('ALTER TABLE ocr_import_batches ADD COLUMN file_size INTEGER NOT NULL DEFAULT 0'); } catch (Throwable $ignored) {}
    $db->exec("CREATE INDEX IF NOT EXISTS idx_ocr_batches_owner ON ocr_import_batches(created_by, id DESC)");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_ocr_batches_status ON ocr_import_batches(status, updated_at)");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_ocr_batches_hash ON ocr_import_batches(file_hash)");
} catch (Exception $e) {
    error_log('OCR batch table init failed: ' . $e->getMessage());
}

// ===== 质量质检: questions 加 quality + quality_flags =====
try {
    try { $db->exec("ALTER TABLE qdb.questions ADD COLUMN quality TEXT NOT NULL DEFAULT 'good'"); } catch (Throwable $ignored) {}
    try { $db->exec("ALTER TABLE qdb.questions ADD COLUMN quality_flags TEXT NOT NULL DEFAULT ''"); } catch (Throwable $ignored) {}
    try { $db->exec("ALTER TABLE qdb.questions ADD COLUMN quality_scanned_at DATETIME"); } catch (Throwable $ignored) {}
    $db->exec("CREATE INDEX IF NOT EXISTS qdb.idx_questions_quality ON questions(quality)");
} catch (Exception $e) {
    error_log('Questions quality migration failed: ' . $e->getMessage());
}

// ===== trash_questions: 坏题隔离区（可恢复）=====
try {
    $db->exec("CREATE TABLE IF NOT EXISTS trash_questions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        original_id INTEGER,
        reason TEXT NOT NULL DEFAULT '',
        quality_flags TEXT NOT NULL DEFAULT '',
        subject TEXT NOT NULL DEFAULT '',
        question_type TEXT NOT NULL DEFAULT '',
        content TEXT,
        options TEXT,
        correct_answer TEXT,
        explanation TEXT,
        difficulty INTEGER DEFAULT 2,
        points REAL DEFAULT 1.0,
        education_level TEXT DEFAULT 'junior',
        original_created_at DATETIME,
        trashed_by INTEGER,
        trashed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        notes TEXT
    )");
} catch (Exception $e) {
    error_log('trash_questions table init failed: ' . $e->getMessage());
}

// 生成匹配码：从文件名中提取核心标识
function generateMatchKey(string $fileName, string $extraHint = ''): string {
    $name = pathinfo($fileName, PATHINFO_FILENAME);
    $removeWords = [
        '试卷', '试题', '考题', '题目', '练习', '训练',
        '答案', '解析', '解答', '参考答案', '答案及解析', '真题及答案', '真题答案',
        '真题', '模拟卷', '模拟题', '冲刺卷', '预测卷', '押题卷',
        '及答案', '及解析', '含答案', '含解析',
        'PDF', 'pdf',
    ];
    foreach ($removeWords as $w) {
        $name = str_replace($w, '', $name);
    }
    $name = preg_replace('/[\s\-_—–·.()（）【】\[\]【】]+/u', '', $name);
    $name = mb_strtolower($name);
    if ($name === '') {
        $name = substr(md5($extraHint), 0, 16);
    }
    return $name;
}

// 解析答案文本，返回 {题号 => 答案}
function parseAnswerText(string $text): array {
    $answers = [];
    // 模式1：区间格式 "1-5: DBCCB"
    preg_match_all('/(\d{1,3})\s*[-~—]\s*(\d{1,3})\s*[:：]\s*([A-Za-z]+)/', $text, $rangeMatches, PREG_SET_ORDER);
    foreach ($rangeMatches as $m) {
        $start = (int)$m[1];
        $end = (int)$m[2];
        $letters = strtoupper($m[3]);
        $len = strlen($letters);
        for ($i = 0; $i < $len && $start + $i <= $end; $i++) {
            $answers[$start + $i] = $letters[$i];
        }
    }
    // 模式2：单行 "1. A"
    preg_match_all('/^\s*(\d{1,3})\s*[.、)）:：]\s*([A-Za-z]+)\s*$/m', $text, $singleMatches, PREG_SET_ORDER);
    foreach ($singleMatches as $m) {
        $num = (int)$m[1];
        $ans = strtoupper($m[2]);
        if (!isset($answers[$num])) $answers[$num] = $ans;
    }
    // 模式3：内联 "1 A 2 B"
    preg_match_all('/(\d{1,3})\s+([A-Za-z])/', $text, $inlineMatches, PREG_SET_ORDER);
    foreach ($inlineMatches as $m) {
        $num = (int)$m[1];
        $ans = strtoupper($m[2]);
        if (!isset($answers[$num]) && $num > 0 && $num <= 200) {
            $answers[$num] = $ans;
        }
    }
    ksort($answers);
    return $answers;
}

// 将答案回填到题目数组中（按题号匹配）
function applyAnswersToQuestions(array $questions, array $answers): array {
    $result = $questions;
    $filled = 0;
    foreach ($result as &$q) {
        $qNum = $q['number'] ?? $q['question_id'] ?? 0;
        if ($qNum > 0 && isset($answers[$qNum])) {
            $ansLetter = $answers[$qNum];
            if (!empty($q['options']) && is_array($q['options'])) {
                foreach ($q['options'] as $opt) {
                    if (preg_match('/^\s*' . preg_quote($ansLetter, '/') . '\s*[.、)）:：]\s*/i', $opt)) {
                        $q['correct_answer'] = $opt;
                        $filled++;
                        break;
                    }
                }
            }
            if (empty($q['correct_answer'])) {
                $q['correct_answer'] = $ansLetter;
                $filled++;
            }
        }
    }
    unset($q);
    return ['questions' => $result, 'filled_count' => $filled];
}

// ==========================================================
// 每日签到：users.points 积分字段 + checkin_records 签到记录表
// ==========================================================
try {
    $migration = dbFetchOne($db, "SELECT version FROM schema_migrations WHERE version='checkin_v1'");
    if (!$migration) {
        $db->exec('BEGIN');

        // users 表加 points 积分字段
        if (!tableHasColumn($db, 'users', 'points')) {
            $db->exec("ALTER TABLE users ADD COLUMN points INTEGER NOT NULL DEFAULT 0");
        }

        // 签到记录表：每人每天一条，UNIQUE(user_id, checkin_date) 保证幂等
        $db->exec("CREATE TABLE IF NOT EXISTS checkin_records (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            checkin_date DATE NOT NULL,
            points_awarded INTEGER NOT NULL,
            streak_days INTEGER NOT NULL DEFAULT 1,
            captcha_token TEXT NOT NULL DEFAULT '',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(user_id, checkin_date)
        )");
        $db->exec("CREATE INDEX IF NOT EXISTS idx_checkin_records_user_date ON checkin_records(user_id, checkin_date DESC)");

        $db->exec("INSERT OR IGNORE INTO schema_migrations(version) VALUES('checkin_v1')");
        $db->exec('COMMIT');
    }
} catch (Throwable $e) {
    try { $db->exec('ROLLBACK'); } catch (Throwable $_) {}
    error_log('checkin migration failed: ' . $e->getMessage());
    die(json_encode(['success' => false, 'message' => '签到功能数据库迁移失败: ' . $e->getMessage()], JSON_UNESCAPED_UNICODE));
}

// ==========================================================
// 管理员壁纸上传：site_wallpapers（管理员可上传/删除，普通用户可选）
// ==========================================================
try {
    $migration = dbFetchOne($db, "SELECT version FROM schema_migrations WHERE version='wallpapers_v1'");
    if (!$migration) {
        $db->exec('BEGIN');
        $db->exec("CREATE TABLE IF NOT EXISTS site_wallpapers (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            filename TEXT NOT NULL UNIQUE,
            display_name TEXT NOT NULL DEFAULT '',
            uploader_id INTEGER NOT NULL,
            file_size INTEGER NOT NULL DEFAULT 0,
            width INTEGER DEFAULT NULL,
            height INTEGER DEFAULT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )");
        $db->exec("CREATE INDEX IF NOT EXISTS idx_site_wallpapers_filename ON site_wallpapers(filename)");
        $db->exec("INSERT OR IGNORE INTO schema_migrations(version) VALUES('wallpapers_v1')");
        $db->exec('COMMIT');
    }
} catch (Throwable $e) {
    try { $db->exec('ROLLBACK'); } catch (Throwable $_) {}
    error_log('wallpapers migration failed: ' . $e->getMessage());
}

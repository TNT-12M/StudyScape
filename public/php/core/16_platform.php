<?php
/**
 * 平台运营底座（Requirement Analysis 2026-12-05）
 *
 * 职责：
 *   - 数据结构：积分流水 / VIP 流水 / 每日限额 / 日统计 / 审核队列 / 用户壁纸 /
 *     头像框 / 活动与奖励 / 标签与教材单元 / 刷题草稿，以及 users/questions/materials 的扩展列。
 *   - 通用能力：站点配置读取、积分增减（全部走流水）、VIP 发放与判定、
 *     限额判定与计数、功能使用统计、审核队列读写、头像框与壁纸工具。
 *
 * 加载顺序：14_quality_check.php 之后、业务模块之前（依赖 05/06/12/15 的函数）。
 * 所有数值型运营参数都存 app_settings，禁止硬编码。
 */

// ===================== 默认配置（首次启动写入 app_settings，后台可改） =====================
const PLATFORM_SETTING_DEFAULTS = [
    'platform.vip_enabled'            => '1',
    'platform.points_enabled'         => '1',
    // 限额总开关：默认关闭，VIP 上线前不拦截任何用户
    'platform.quota_enabled'          => '0',
    'platform.quota_practice_daily'   => '100',
    'platform.quota_download_daily'   => '10',
    'platform.quota_free_downloads'   => '1',
    'platform.quota_practice_mode'    => 'start',
    'platform.quota_vip_exempt'        => '1',
    'platform.free_download_mode'     => 'daily',
    'platform.vip_month_price'        => '5',
    'platform.vip_year_price'         => '49.9',
    'platform.vip_points_per_day'     => '100',
    'platform.vip_exchange_max_days'  => '30',
    'platform.vip_checkin_days'       => '14',
    'platform.vip_checkin_streak'     => '30',
    'platform.vip_effective_mode'     => 'relative',
    'platform.vip_unified_start'      => '',
    'platform.activity_enabled'       => '0',
    'platform.activity_title'         => '学境一周岁',
    'platform.activity_start'         => '',
    'platform.activity_end'           => '',
    'platform.wallpaper_mask_opacity' => '0.18',
    'platform.wallpaper_max_size_mb'  => '2',
    'platform.identity_options'       => '学生,教师,家长',
    'platform.vip_level_thresholds'   => '0,30,180,365',
    'platform.vip_benefits'           => '[{"key":"materials","title":"VIP 专区资料","desc":"资料中心 VIP 分类内容","enabled":true},{"key":"questions","title":"内部题库","desc":"题库筛选、教材单元与考频标注","enabled":true},{"key":"speed","title":"速度优先","desc":"下载与响应优先","enabled":true},{"key":"badge","title":"专属标识","desc":"VIP 标识与头像框","enabled":true},{"key":"skin","title":"主题皮肤","desc":"红色头像皮肤等","enabled":true},{"key":"unlimited","title":"无限次练习","desc":"刷题与下载不占普通额度","enabled":true},{"key":"custom","title":"专属定制","desc":"定制学习计划（筹备中）","enabled":false},{"key":"courses","title":"课程权益","desc":"课程系统上线后开放","enabled":false},{"key":"gamification","title":"游戏化学习","desc":"闯关与徽章（规划中）","enabled":false},{"key":"dividend","title":"分红权益","desc":"随分成方案确定","enabled":false}]',
    'platform.contribution_question_points' => '2',
    'platform.contribution_material_points' => '5',
    'platform.contribution_feedback_points' => '5',
    'platform.disclaimer_text'        => '本站题库、资料与课程内容均来自公开资料，仅供学习参考，不构成官方答案或教学承诺；如发现错误请通过反馈渠道指出。用户上传内容须遵守法律法规，不得侵犯他人权益；平台保留审核、下架与处理违规内容的权利。个人数据仅用于账号与学习记录，不会随意向第三方出售。',
    'platform.intro_text'             => '欢迎来到学境：题库刷题、知识点学习、在线考试与资料中心都已开放。右上角可以查看通知和个人资料，遇到问题随时反馈。',
    'platform.disclaimer_version'     => 'v1',
    'platform.island_checkin_points'  => '5',
];

// ===================== 数据结构迁移（v22，只跑一次） =====================
_runOnce($db, 22, '平台运营底座：积分/VIP/限额/统计/审核/壁纸/头像框/活动/标签', function () use ($db) {
    // 幂等加列：表可能因 ATTACH 失败而不存在（全新安装），此时跳过，后续启动再补
    $ensureColumn = static function (string $table, string $column, string $definition) use ($db): void {
        $schema = _findTableSchema($db, $table);
        if (!$schema || tableHasColumn($db, $table, $column)) return;
        $db->exec("ALTER TABLE {$schema}.{$table} ADD COLUMN {$column} {$definition}");
    };

    // ---- users：身份选择 / 头像框 / VIP 来源 ----
    $ensureColumn('users', 'identity_type', "TEXT NOT NULL DEFAULT ''");
    $ensureColumn('users', 'avatar_frame', "TEXT NOT NULL DEFAULT ''");
    $ensureColumn('users', 'vip_source', "TEXT NOT NULL DEFAULT ''");
    $ensureColumn('users', 'vip_granted_at', 'DATETIME');

    // ---- questions：上传人 / 审核 / 备注 / 考频 / 教材单元 ----
    $ensureColumn('questions', 'created_by', 'INTEGER');
    $ensureColumn('questions', 'audit_status', "TEXT NOT NULL DEFAULT 'approved'");
    $ensureColumn('questions', 'audit_by', 'INTEGER');
    $ensureColumn('questions', 'reject_reason', "TEXT NOT NULL DEFAULT ''");
    $ensureColumn('questions', 'remark', "TEXT NOT NULL DEFAULT ''");
    $ensureColumn('questions', 'frequency', 'INTEGER NOT NULL DEFAULT 0');
    $ensureColumn('questions', 'textbook_version', "TEXT NOT NULL DEFAULT ''");
    $ensureColumn('questions', 'textbook_unit', "TEXT NOT NULL DEFAULT ''");
    $ensureColumn('questions', 'textbook_chapter', "TEXT NOT NULL DEFAULT ''");

    // ---- materials：免费/VIP 分类 / 备注 / 来源登记 / 审核 ----
    $ensureColumn('materials', 'access_level', "TEXT NOT NULL DEFAULT 'free'");
    $ensureColumn('materials', 'remark', "TEXT NOT NULL DEFAULT ''");
    $ensureColumn('materials', 'source_note', "TEXT NOT NULL DEFAULT ''");
    $ensureColumn('materials', 'audit_status', "TEXT NOT NULL DEFAULT 'approved'");
    $ensureColumn('materials', 'audit_by', 'INTEGER');
    $ensureColumn('materials', 'reject_reason', "TEXT NOT NULL DEFAULT ''");

    // ---- 积分流水：所有积分增减的唯一入口 ----
    $db->exec("CREATE TABLE IF NOT EXISTS point_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        delta INTEGER NOT NULL,
        balance_after INTEGER NOT NULL,
        reason TEXT NOT NULL DEFAULT '',
        source TEXT NOT NULL DEFAULT 'manual',
        ref_type TEXT NOT NULL DEFAULT '',
        ref_id INTEGER NOT NULL DEFAULT 0,
        operator_id INTEGER NOT NULL DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_point_logs_user ON point_logs(user_id, id DESC)");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_point_logs_source ON point_logs(source, created_at DESC)");

    // ---- VIP 流水 ----
    $db->exec("CREATE TABLE IF NOT EXISTS vip_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        delta_days INTEGER NOT NULL,
        expires_at DATETIME,
        source TEXT NOT NULL DEFAULT 'manual',
        operator_id INTEGER NOT NULL DEFAULT 0,
        note TEXT NOT NULL DEFAULT '',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_vip_logs_user ON vip_logs(user_id, id DESC)");

    // ---- 每日限额 ----
    $db->exec("CREATE TABLE IF NOT EXISTS user_daily_quota (
        user_id INTEGER NOT NULL,
        quota_date TEXT NOT NULL,
        practice_count INTEGER NOT NULL DEFAULT 0,
        download_count INTEGER NOT NULL DEFAULT 0,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (user_id, quota_date)
    )");

    // ---- 日统计（功能使用次数等） ----
    $db->exec("CREATE TABLE IF NOT EXISTS stats_daily (
        stat_date TEXT NOT NULL,
        metric TEXT NOT NULL,
        value INTEGER NOT NULL DEFAULT 0,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (stat_date, metric)
    )");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_stats_daily_metric ON stats_daily(metric, stat_date DESC)");

    // ---- 统一审核队列（题目上传 / 资料 / 壁纸等） ----
    $db->exec("CREATE TABLE IF NOT EXISTS audit_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        entity_type TEXT NOT NULL,
        entity_id INTEGER NOT NULL DEFAULT 0,
        submitter_id INTEGER NOT NULL DEFAULT 0,
        title TEXT NOT NULL DEFAULT '',
        payload TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'pending',
        reviewer_id INTEGER NOT NULL DEFAULT 0,
        review_note TEXT NOT NULL DEFAULT '',
        reviewed_at DATETIME,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_audit_items_status ON audit_items(status, entity_type, id DESC)");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_audit_items_submitter ON audit_items(submitter_id, id DESC)");

    // ---- 用户投稿壁纸（审核通过前只存私有目录） ----
    $db->exec("CREATE TABLE IF NOT EXISTS user_wallpapers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        filename TEXT NOT NULL DEFAULT '',
        original_name TEXT NOT NULL DEFAULT '',
        display_name TEXT NOT NULL DEFAULT '',
        file_size INTEGER NOT NULL DEFAULT 0,
        width INTEGER,
        height INTEGER,
        status TEXT NOT NULL DEFAULT 'pending',
        reviewer_id INTEGER NOT NULL DEFAULT 0,
        review_note TEXT NOT NULL DEFAULT '',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        reviewed_at DATETIME
    )");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_user_wallpapers_status ON user_wallpapers(status, id DESC)");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_user_wallpapers_user ON user_wallpapers(user_id, id DESC)");

    // ---- 头像框 ----
    $db->exec("CREATE TABLE IF NOT EXISTS avatar_frames (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        frame_key TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL DEFAULT '',
        css_style TEXT NOT NULL DEFAULT '',
        description TEXT NOT NULL DEFAULT '',
        min_vip_level INTEGER NOT NULL DEFAULT 0,
        points_price INTEGER NOT NULL DEFAULT 0,
        is_active INTEGER NOT NULL DEFAULT 1,
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )");
    $db->exec("CREATE TABLE IF NOT EXISTS user_avatar_frames (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        frame_id INTEGER NOT NULL,
        acquired_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        is_worn INTEGER NOT NULL DEFAULT 0,
        UNIQUE(user_id, frame_id)
    )");

    // ---- 活动与奖励发放 ----
    $db->exec("CREATE TABLE IF NOT EXISTS activities (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        activity_key TEXT NOT NULL UNIQUE,
        title TEXT NOT NULL DEFAULT '',
        description TEXT NOT NULL DEFAULT '',
        starts_at DATETIME,
        ends_at DATETIME,
        config_json TEXT NOT NULL DEFAULT '{}',
        is_active INTEGER NOT NULL DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )");
    $db->exec("CREATE TABLE IF NOT EXISTS activity_rewards (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        activity_id INTEGER NOT NULL,
        user_id INTEGER NOT NULL,
        reward_type TEXT NOT NULL DEFAULT 'points',
        reward_value INTEGER NOT NULL DEFAULT 0,
        note TEXT NOT NULL DEFAULT '',
        operator_id INTEGER NOT NULL DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_activity_rewards_activity ON activity_rewards(activity_id, id DESC)");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_activity_rewards_user ON activity_rewards(user_id, id DESC)");

    // ---- 标签 / 题目标签 ----
    $db->exec("CREATE TABLE IF NOT EXISTS tags (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        subject TEXT NOT NULL DEFAULT '',
        kind TEXT NOT NULL DEFAULT 'knowledge',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(name, subject, kind)
    )");
    $db->exec("CREATE TABLE IF NOT EXISTS question_tags (
        question_id INTEGER NOT NULL,
        tag_id INTEGER NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (question_id, tag_id)
    )");

    // ---- 教材单元分类树 ----
    $db->exec("CREATE TABLE IF NOT EXISTS textbook_units (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        subject TEXT NOT NULL DEFAULT '',
        education_level TEXT NOT NULL DEFAULT 'junior',
        textbook_version TEXT NOT NULL DEFAULT '',
        volume TEXT NOT NULL DEFAULT '',
        unit TEXT NOT NULL DEFAULT '',
        chapter TEXT NOT NULL DEFAULT '',
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_textbook_units_filter ON textbook_units(subject, education_level, textbook_version, sort_order)");

    // ---- 刷题草稿（自动保存） ----
    $db->exec("CREATE TABLE IF NOT EXISTS practice_drafts (
        attempt_id INTEGER PRIMARY KEY,
        user_id INTEGER NOT NULL,
        answers_json TEXT NOT NULL DEFAULT '{}',
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )");

    // ---- 资料免费/VIP 访问记录（普通用户免费份数的计数依据） ----
    $db->exec("CREATE TABLE IF NOT EXISTS material_access_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        material_id INTEGER NOT NULL DEFAULT 0,
        kind TEXT NOT NULL DEFAULT 'free',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_material_access_user ON material_access_logs(user_id, kind, created_at DESC)");

    // ---- 默认配置（已存在的键不覆盖，避免升级时抹掉后台设置） ----
    $insSetting = $db->prepare("INSERT OR IGNORE INTO app_settings(k, v) VALUES(?, ?)");
    foreach (PLATFORM_SETTING_DEFAULTS as $k => $v) {
        $insSetting->bindValue(1, $k);
        $insSetting->bindValue(2, $v);
        $insSetting->execute();
        $insSetting->reset();
    }

    // ---- 默认头像框 ----
    $db->exec("INSERT OR IGNORE INTO avatar_frames(frame_key, name, css_style, description, min_vip_level, points_price, sort_order) VALUES
        ('crimson', '赤焰', 'border:2px solid #e8463a;box-shadow:0 0 0 3px rgba(232,70,58,.35);', 'VIP 红色头像皮肤', 1, 300, 5),
        ('gold-ring', '鎏金环', 'border:2px solid #f5c542;box-shadow:0 0 0 3px rgba(245,197,66,.35);', '经典金色描边，VIP 专属', 1, 100, 10),
        ('starlight', '星辉', 'border:2px solid #7c4dff;box-shadow:0 0 10px rgba(124,77,255,.65);', '紫色星辉光晕', 0, 200, 20),
        ('sakura', '樱落', 'border:2px solid #ff7aa8;box-shadow:0 0 0 3px rgba(255,122,168,.30);', '粉色樱花描边', 0, 150, 30)");

    // ---- 一周岁活动底座（默认关闭，后台开启） ----
    $db->exec("INSERT OR IGNORE INTO activities(activity_key, title, description, config_json, is_active)
        VALUES('anniversary', '学境一周岁', '一周岁活动底座：奖励细则与上线时间由后台配置。', '{}', 0)");

    // ---- 历史积分结转成一条流水，保证余额可追溯 ----
    $db->exec("INSERT INTO point_logs(user_id, delta, balance_after, reason, source, created_at)
        SELECT u.id, u.points, u.points, '历史积分余额结转', 'migration', COALESCE(u.created_at, CURRENT_TIMESTAMP)
        FROM users u
        WHERE COALESCE(u.points, 0) <> 0
          AND NOT EXISTS (SELECT 1 FROM point_logs p WHERE p.user_id = u.id)");

    // ---- 回填审核状态：存量内容默认已通过 ----
    if (_findTableSchema($db, 'questions') && tableHasColumn($db, 'questions', 'audit_status')) {
        $db->exec("UPDATE questions SET audit_status='approved' WHERE audit_status IS NULL OR audit_status=''");
    }
    if (tableHasColumn($db, 'materials', 'audit_status')) {
        $db->exec("UPDATE materials SET audit_status='approved' WHERE audit_status IS NULL OR audit_status=''");
        $db->exec("UPDATE materials SET access_level='free' WHERE access_level IS NULL OR access_level=''");
    }
});

// v26: 免责声明/协议同意留痕（版本化，重新同意才记录新行）
_runOnce($db, 26, '用户协议同意记录 user_consents', function () use ($db) {
    $db->exec("CREATE TABLE IF NOT EXISTS user_consents (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        doc_type TEXT NOT NULL DEFAULT 'disclaimer',
        doc_version TEXT NOT NULL DEFAULT 'v1',
        agreed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        ip TEXT NOT NULL DEFAULT '',
        user_agent TEXT NOT NULL DEFAULT '',
        UNIQUE(user_id, doc_type, doc_version)
    )");
    $db->exec('CREATE INDEX IF NOT EXISTS idx_user_consents_user ON user_consents(user_id, doc_type)');
});

// ===================== 配置读取 =====================
function platformSetting(string $key, ?string $default = null): string {
    $fallback = $default ?? (PLATFORM_SETTING_DEFAULTS[$key] ?? '');
    if (!isset($GLOBALS['_platform_setting_cache']) || !is_array($GLOBALS['_platform_setting_cache'])) {
        $GLOBALS['_platform_setting_cache'] = [];
    }
    $cache = &$GLOBALS['_platform_setting_cache'];
    if (array_key_exists($key, $cache)) return $cache[$key];
    $cache[$key] = appSettingGet($key, $fallback);
    return $cache[$key];
}

// 同一请求内改了配置后调用，避免读到旧缓存
function platformSettingFlush(): void {
    $GLOBALS['_platform_setting_cache'] = [];
}

function platformSettingInt(string $key, int $default = 0): int {
    $raw = platformSetting($key, (string)$default);
    return is_numeric($raw) ? (int)$raw : $default;
}

function platformSettingFloat(string $key, float $default = 0.0): float {
    $raw = platformSetting($key, (string)$default);
    return is_numeric($raw) ? (float)$raw : $default;
}

function platformSettingBool(string $key, bool $default = false): bool {
    $raw = platformSetting($key, $default ? '1' : '0');
    return in_array(strtolower(trim($raw)), ['1', 'true', 'yes', 'on'], true);
}

function platformSettingJson(string $key, array $default = []): array {
    $raw = platformSetting($key, '');
    if ($raw === '') return $default;
    $decoded = json_decode($raw, true);
    return is_array($decoded) ? $decoded : $default;
}

function platformNowUtc(): string {
    return gmdate('Y-m-d H:i:s');
}

// 中国区自然日（限额、签到、统计统一按北京时间切日）
function platformChinaDate(?int $timestamp = null): string {
    $tz = new DateTimeZone('Asia/Shanghai');
    return (new DateTimeImmutable('@' . ($timestamp ?? time())))->setTimezone($tz)->format('Y-m-d');
}

function platformUtcToChina(?string $utc): ?string {
    if ($utc === null || $utc === '') return null;
    $ts = strtotime($utc . ' UTC');
    if ($ts === false) return null;
    $tz = new DateTimeZone('Asia/Shanghai');
    return (new DateTimeImmutable('@' . $ts))->setTimezone($tz)->format('Y-m-d H:i:s');
}

// 后台填写的是北京时间，统一转成数据库使用的 UTC
function platformChinaLocalToUtc(string $value): ?string {
    $value = trim($value);
    if ($value === '') return null;
    $tz = new DateTimeZone('Asia/Shanghai');
    foreach (['Y-m-d H:i:s', 'Y-m-d H:i', 'Y-m-d'] as $fmt) {
        $dt = DateTimeImmutable::createFromFormat('!' . $fmt, $value, $tz);
        if ($dt !== false) {
            return $dt->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d H:i:s');
        }
    }
    return null;
}

// ===================== 用户 / VIP =====================
function platformUser(int $uid): ?array {
    global $db;
    return dbFetchOne($db, "SELECT id, username, nickname, avatar, role, is_member, member_until, vip_source, vip_granted_at, avatar_frame, identity_type, points, quota_exempt, bio FROM users WHERE id=?", [$uid]);
}

function platformVipInfo(int $uid, ?array $user = null): array {
    if ($user === null) $user = platformUser($uid);
    $enabled = platformSettingBool('platform.vip_enabled', true);
    $until = $user['member_until'] ?? null;
    $ts = $until ? strtotime($until . ' UTC') : false;
    $active = $enabled && !empty($user['is_member']) && $ts !== false && $ts >= time();
    $daysLeft = $active ? max(0, (int)ceil(($ts - time()) / 86400)) : 0;
    return [
        'active' => $active,
        'enabled' => $enabled,
        'expires_at' => $active ? platformUtcToChina($until) : null,
        'expires_at_utc' => $until,
        'days_left' => $daysLeft,
        'source' => (string)($user['vip_source'] ?? ''),
    ];
}

// 纯函数版：列表场景直接用查询里的 is_member/member_until，避免 N+1
function platformVipActiveFromRow(array $row): bool {
    if (!platformSettingBool('platform.vip_enabled', true)) return false;
    if (empty($row['is_member']) || empty($row['member_until'])) return false;
    $ts = strtotime((string)$row['member_until'] . ' UTC');
    return $ts !== false && $ts >= time();
}

function platformVipGrant(int $uid, int $days, string $source = 'manual', int $operatorId = 0, string $note = ''): array {
    global $db;
    if ($days === 0) return platformVipInfo($uid);
    $db->exec('BEGIN IMMEDIATE');
    try {
        $user = platformUser($uid);
        if (!$user) throw new RuntimeException('用户不存在');
        $now = time();
        $baseTs = $now;
        if (!empty($user['member_until'])) {
            $old = strtotime($user['member_until'] . ' UTC');
            if ($old !== false && $old > $now) $baseTs = $old;
        }
        // 两种生效模型：相对到期（默认）或统一生效日（后台可配，未定稿前先预留）
        if (platformSetting('platform.vip_effective_mode', 'relative') === 'unified') {
            $startUtc = platformChinaLocalToUtc(platformSetting('platform.vip_unified_start', ''));
            $startTs = $startUtc ? strtotime($startUtc . ' UTC') : false;
            if ($startTs !== false) {
                $baseTs = max($startTs, $baseTs);
            }
        }
        $newTs = $baseTs + $days * 86400;
        $expires = gmdate('Y-m-d H:i:s', $newTs);
        dbQuery($db, "UPDATE users SET is_member=1, member_until=?, vip_source=?, vip_granted_at=CURRENT_TIMESTAMP WHERE id=?",
            [$expires, $source, $uid]);
        dbQuery($db, "INSERT INTO vip_logs(user_id, delta_days, expires_at, source, operator_id, note) VALUES(?,?,?,?,?,?)",
            [$uid, $days, $expires, $source, $operatorId, $note]);
        $db->exec('COMMIT');
    } catch (Throwable $e) {
        try { $db->exec('ROLLBACK'); } catch (Throwable $_) {}
        throw $e;
    }
    platformStatsBump('vip_granted');
    return platformVipInfo($uid);
}

function platformVipRevoke(int $uid, int $operatorId = 0, string $note = ''): array {
    global $db;
    $db->exec('BEGIN IMMEDIATE');
    try {
        $user = platformUser($uid);
        if (!$user) throw new RuntimeException('用户不存在');
        $oldExpires = $user['member_until'] ?? null;
        $oldTs = $oldExpires ? strtotime($oldExpires . ' UTC') : time();
        $deltaDays = -max(0, (int)ceil(((int)$oldTs - time()) / 86400));
        dbQuery($db, "UPDATE users SET is_member=0, member_until=NULL, vip_source='revoked' WHERE id=?", [$uid]);
        dbQuery($db, "INSERT INTO vip_logs(user_id, delta_days, expires_at, source, operator_id, note) VALUES(?,?,NULL,'revoke',?,?)",
            [$uid, $deltaDays, $operatorId, $note]);
        $db->exec('COMMIT');
    } catch (Throwable $e) {
        try { $db->exec('ROLLBACK'); } catch (Throwable $_) {}
        throw $e;
    }
    return platformVipInfo($uid);
}

// ===================== 积分流水 =====================
function platformPointChange(int $uid, int $delta, string $reason = '', string $source = 'manual', string $refType = '', int $refId = 0, int $operatorId = 0, bool $useTransaction = true): array {
    global $db;
    if ($useTransaction) $db->exec('BEGIN IMMEDIATE');
    try {
        // 读余额必须和写入在同一把写锁里，否则并发调整会互相覆盖
        $user = dbFetchOne($db, "SELECT id, points FROM users WHERE id=?", [$uid]);
        if (!$user) throw new RuntimeException('用户不存在');
        $before = (int)($user['points'] ?? 0);
        $after = max(0, $before + $delta);
        $effective = $after - $before;
        if ($effective !== 0) {
            dbQuery($db, "UPDATE users SET points=? WHERE id=?", [$after, $uid]);
            dbQuery($db, "INSERT INTO point_logs(user_id, delta, balance_after, reason, source, ref_type, ref_id, operator_id)
                VALUES(?,?,?,?,?,?,?,?)", [$uid, $effective, $after, $reason, $source, $refType, $refId, $operatorId]);
        }
        if ($useTransaction) $db->exec('COMMIT');
    } catch (Throwable $e) {
        if ($useTransaction) { try { $db->exec('ROLLBACK'); } catch (Throwable $_) {} }
        throw $e;
    }
    if ($effective === 0) return ['delta' => 0, 'balance' => $before];
    platformStatsBump($effective > 0 ? 'points_awarded' : 'points_deducted', abs($effective));
    return ['delta' => $effective, 'balance' => $after];
}

// 原子扣分：余额不足返回 null，绝不做部分扣减。
// useTransaction=false 时由调用方负责事务（不足时应自行回滚）。
function platformPointSpend(int $uid, int $cost, string $reason = '', string $source = 'manual', string $refType = '', int $refId = 0, int $operatorId = 0, bool $useTransaction = true): ?array {
    global $db;
    if ($cost <= 0) {
        $user = dbFetchOne($db, 'SELECT points FROM users WHERE id=?', [$uid]);
        return ['delta' => 0, 'balance' => (int)($user['points'] ?? 0)];
    }
    if ($useTransaction) $db->exec('BEGIN IMMEDIATE');
    try {
        $user = dbFetchOne($db, 'SELECT id, points FROM users WHERE id=?', [$uid]);
        if (!$user) throw new RuntimeException('用户不存在');
        $before = (int)($user['points'] ?? 0);
        if ($before < $cost) {
            if ($useTransaction) $db->exec('ROLLBACK');
            return null;
        }
        $after = $before - $cost;
        dbQuery($db, 'UPDATE users SET points=? WHERE id=?', [$after, $uid]);
        dbQuery($db, "INSERT INTO point_logs(user_id, delta, balance_after, reason, source, ref_type, ref_id, operator_id)
            VALUES(?,?,?,?,?,?,?,?)", [$uid, -$cost, $after, $reason, $source, $refType, $refId, $operatorId]);
        if ($useTransaction) $db->exec('COMMIT');
    } catch (Throwable $e) {
        if ($useTransaction) { try { $db->exec('ROLLBACK'); } catch (Throwable $_) {} }
        throw $e;
    }
    platformStatsBump('points_deducted', $cost);
    return ['delta' => -$cost, 'balance' => $after];
}

// ===================== 限额引擎 =====================
function platformQuotaLimit(string $kind): int {
    return $kind === 'download'
        ? platformSettingInt('platform.quota_download_daily', 10)
        : platformSettingInt('platform.quota_practice_daily', 100);
}

function platformQuotaInfo(int $uid, string $kind): array {
    global $db;
    $kind = $kind === 'download' ? 'download' : 'practice';
    $date = platformChinaDate();
    $row = dbFetchOne($db, "SELECT practice_count, download_count FROM user_daily_quota WHERE user_id=? AND quota_date=?", [$uid, $date]);
    $used = $kind === 'download' ? (int)($row['download_count'] ?? 0) : (int)($row['practice_count'] ?? 0);
    $limit = platformQuotaLimit($kind);
    $enabled = platformSettingBool('platform.quota_enabled', false);
    $user = platformUser($uid);
    $role = (string)($user['role'] ?? 'user');
    $isAdmin = in_array($role, ['root', 'content_admin'], true);
    $userExempt = (int)($user['quota_exempt'] ?? 0) === 1;
    $vip = platformVipInfo($uid, $user);
    $vipExempt = platformSettingBool('platform.quota_vip_exempt', true);
    $exempt = !$enabled || $isAdmin || $userExempt || ($vip['active'] && $vipExempt);
    return [
        'kind' => $kind,
        'date' => $date,
        'enabled' => $enabled,
        'limit' => $limit,
        'used' => $used,
        'remaining' => max(0, $limit - $used),
        'exempt' => $exempt,
        'user_exempt' => $userExempt,
        'vip' => $vip['active'],
    ];
}

// 拦截式判定：超额直接以统一错误返回。返回限额快照。
function platformQuotaGate(int $uid, string $kind): array {
    global $db;
    $info = platformQuotaInfo($uid, $kind);
    if ($info['exempt'] || $info['remaining'] > 0) return $info;
    platformStatsBump('quota_blocked_' . $info['kind']);
    try {
        dbQuery($db, "INSERT INTO quota_logs(user_id, kind, action, detail) VALUES(?,?, 'blocked', ?)",
            [$uid, $info['kind'], "used={$info['used']} limit={$info['limit']}"]);
    } catch (Throwable $e) {
        error_log('quota log failed: ' . $e->getMessage());
    }
    $label = $info['kind'] === 'download' ? '下载' : '刷题';
    jsonOut(false, "今日{$label}次数已用完（上限 {$info['limit']} 次），明天再来或开通 VIP 享受更多次数", ['quota' => $info]);
    return $info;
}

// 条件自增：enforce=true 时保证计数不会超过上限；返回是否成功占用一个名额
function platformQuotaConsume(int $uid, string $kind, bool $enforce = true): bool {
    global $db;
    $kind = $kind === 'download' ? 'download' : 'practice';
    $date = platformChinaDate();
    $limit = platformQuotaLimit($kind);
    dbQuery($db, 'INSERT OR IGNORE INTO user_daily_quota(user_id, quota_date) VALUES(?,?)', [$uid, $date]);
    $column = $kind === 'download' ? 'download_count' : 'practice_count';
    if ($enforce) {
        dbQuery($db, "UPDATE user_daily_quota SET {$column}={$column}+1, updated_at=CURRENT_TIMESTAMP
            WHERE user_id=? AND quota_date=? AND {$column} < ?", [$uid, $date, $limit]);
    } else {
        dbQuery($db, "UPDATE user_daily_quota SET {$column}={$column}+1, updated_at=CURRENT_TIMESTAMP
            WHERE user_id=? AND quota_date=?", [$uid, $date]);
    }
    return $db->changes() > 0;
}

// 占位后流程失败（如建作答失败）时退还名额
function platformQuotaRefund(int $uid, string $kind): void {
    global $db;
    $kind = $kind === 'download' ? 'download' : 'practice';
    $column = $kind === 'download' ? 'download_count' : 'practice_count';
    $date = platformChinaDate();
    dbQuery($db, "UPDATE user_daily_quota SET {$column}=MAX(0, {$column}-1), updated_at=CURRENT_TIMESTAMP
        WHERE user_id=? AND quota_date=?", [$uid, $date]);
}

// ===================== 资料访问（免费 / VIP） =====================
// 普通用户先享受若干份免费资料，用完后 VIP 资料需要 VIP 身份。
function platformMaterialAccessInfo(int $uid, array $material): array {
    global $db;
    $accessLevel = (string)($material['access_level'] ?? 'free');
    $user = platformUser($uid);
    $isAdmin = in_array((string)($user['role'] ?? 'user'), ['root', 'content_admin'], true);
    $vip = platformVipInfo($uid, $user);
    $freeLimit = max(0, platformSettingInt('platform.quota_free_downloads', 1));
    $mode = platformSetting('platform.free_download_mode', 'daily') === 'total' ? 'total' : 'daily';
    $freeUsed = 0;
    if ($mode === 'daily') {
        [$startUtc] = chinaTodayUtcBounds();
        $row = dbFetchOne($db, "SELECT COUNT(*) AS c FROM material_access_logs WHERE user_id=? AND kind='free' AND created_at>=?", [$uid, $startUtc]);
    } else {
        $row = dbFetchOne($db, "SELECT COUNT(*) AS c FROM material_access_logs WHERE user_id=? AND kind='free'", [$uid]);
    }
    $freeUsed = (int)($row['c'] ?? 0);
    $needsVip = $accessLevel === 'vip' && !$vip['active'] && !$isAdmin;
    $allowed = !$needsVip || $freeUsed < $freeLimit;
    return [
        'access_level' => $accessLevel,
        'vip_active' => $vip['active'],
        'is_admin' => $isAdmin,
        'needs_vip' => $needsVip,
        'allowed' => $allowed,
        'free_limit' => $freeLimit,
        'free_used' => $freeUsed,
        'free_mode' => $mode,
        'free_remaining' => max(0, $freeLimit - $freeUsed),
    ];
}

function platformMaterialRecordAccess(int $uid, int $materialId, string $kind): void {
    global $db;
    dbQuery($db, 'INSERT INTO material_access_logs(user_id, material_id, kind) VALUES(?,?,?)', [$uid, $materialId, $kind]);
}

// ===================== 日统计 =====================
function platformStatsBump(string $metric, int $n = 1, ?string $date = null): void {
    global $db;
    if ($n <= 0 || $metric === '') return;
    try {
        dbQuery($db, "INSERT INTO stats_daily(stat_date, metric, value, updated_at) VALUES(?,?,?,CURRENT_TIMESTAMP)
            ON CONFLICT(stat_date, metric) DO UPDATE SET value=value+excluded.value, updated_at=CURRENT_TIMESTAMP",
            [$date ?? platformChinaDate(), $metric, $n]);
    } catch (Throwable $e) {
        error_log('platformStatsBump failed: ' . $e->getMessage());
    }
}

// 最近 N 天的指标矩阵：['2026-12-19' => ['metric' => value]]
function platformStatsRecent(int $days = 7): array {
    global $db;
    $days = max(1, min(90, $days));
    $start = platformChinaDate(time() - ($days - 1) * 86400);
    $rows = dbFetchAll($db, "SELECT stat_date, metric, value FROM stats_daily WHERE stat_date>=? ORDER BY stat_date ASC", [$start]);
    $out = [];
    for ($i = 0; $i < $days; $i++) {
        $d = platformChinaDate(time() - ($days - 1 - $i) * 86400);
        $out[$d] = [];
    }
    foreach ($rows as $r) {
        $out[(string)$r['stat_date']][(string)$r['metric']] = (int)$r['value'];
    }
    return $out;
}

// ===================== 审核队列 =====================
function platformAuditCreate(string $entityType, int $entityId, int $submitterId, string $title, array $payload = []): int {
    global $db;
    dbQuery($db, "INSERT INTO audit_items(entity_type, entity_id, submitter_id, title, payload, status) VALUES(?,?,?,?,?,'pending')",
        [$entityType, $entityId, $submitterId, mb_substr($title, 0, 200, 'UTF-8'), json_encode($payload, JSON_UNESCAPED_UNICODE)]);
    $id = (int)$db->lastInsertRowID();
    platformStatsBump('audit_submitted');
    return $id;
}

function platformAuditReview(int $id, string $status, string $note, int $reviewerId): ?array {
    global $db;
    if (!in_array($status, ['approved', 'rejected', 'pending'], true)) return null;
    $item = dbFetchOne($db, "SELECT * FROM audit_items WHERE id=?", [$id]);
    if (!$item) return null;
    dbQuery($db, "UPDATE audit_items SET status=?, review_note=?, reviewer_id=?, reviewed_at=CURRENT_TIMESTAMP WHERE id=? AND status='pending'",
        [$status, $note, $reviewerId, $id]);
    // 并发审核：只有一个请求能改成功
    if ($db->changes() === 0) return null;
    platformStatsBump($status === 'approved' ? 'audit_approved' : ($status === 'rejected' ? 'audit_rejected' : 'audit_reopened'));
    $item['status'] = $status;
    $item['review_note'] = $note;
    return $item;
}

// ===================== 身份 / 头像框 =====================
function platformIdentityOptions(): array {
    $raw = str_replace('，', ',', platformSetting('platform.identity_options', '学生,教师,家长'));
    $out = [];
    foreach (explode(',', $raw) as $item) {
        $item = trim($item);
        if ($item !== '' && mb_strlen($item, 'UTF-8') <= 20 && !in_array($item, $out, true)) $out[] = $item;
    }
    return $out ?: ['学生'];
}

function platformAvatarFrameByKey(string $key): ?array {
    global $db;
    if ($key === '') return null;
    return dbFetchOne($db, "SELECT * FROM avatar_frames WHERE frame_key=? AND is_active=1", [$key]);
}

function platformUserFrame(int $uid): array {
    global $db;
    $user = dbFetchOne($db, "SELECT avatar_frame FROM users WHERE id=?", [$uid]);
    $key = (string)($user['avatar_frame'] ?? '');
    if ($key === '') return ['key' => '', 'name' => '', 'css_style' => ''];
    $frame = platformAvatarFrameByKey($key);
    if (!$frame) return ['key' => '', 'name' => '', 'css_style' => ''];
    return ['key' => $key, 'name' => (string)$frame['name'], 'css_style' => (string)$frame['css_style']];
}

// ===================== 壁纸目录 =====================
function platformRepoRoot(): string {
    return dirname(__DIR__, 3);
}

function platformEnsureDir(string $dir): bool {
    // Windows 上 is_writable() 可能误报；目录存在就交给实际写入去判断
    if (is_dir($dir)) return true;
    if (@mkdir($dir, 0755, true)) { @chmod($dir, 0775); return true; }
    return false;
}

function platformWallpaperPublicDir(): string {
    return platformRepoRoot() . '/public/admin/assets/wallpapers';
}

function platformWallpaperPendingDir(): string {
    return platformRepoRoot() . '/data/StudyScape/wallpapers_pending';
}

// ===================== 活动限定壁纸 =====================
// 活动 config_json 里的 wallpapers: ["user_xxx", "wallpaper-2"] 表示活动期间才可用。
function platformActivityWallpaperState(): array {
    global $db;
    $limited = [];
    $allowed = [];
    try {
        $rows = dbFetchAll($db, 'SELECT config_json, is_active, starts_at, ends_at FROM activities');
    } catch (Throwable $_) {
        return ['limited' => [], 'allowed' => []];
    }
    $now = platformNowUtc();
    foreach ($rows as $row) {
        $cfg = json_decode((string)$row['config_json'], true);
        $list = is_array($cfg) && isset($cfg['wallpapers']) && is_array($cfg['wallpapers']) ? $cfg['wallpapers'] : [];
        if (!$list) continue;
        $starts = (string)($row['starts_at'] ?? '');
        $ends = (string)($row['ends_at'] ?? '');
        $inWindow = ($starts === '' || $starts <= $now) && ($ends === '' || $ends >= $now);
        $active = (int)$row['is_active'] === 1 && $inWindow;
        foreach ($list as $name) {
            $name = trim((string)$name);
            if (!preg_match('/^(?:wallpaper-[1-9][0-9]*|user_[a-f0-9]{8,})$/', $name)) continue;
            $limited[$name] = true;
            if ($active) $allowed[$name] = true;
        }
    }
    return ['limited' => $limited, 'allowed' => $allowed];
}

function platformWallpaperAvailable(string $filename, ?array $state = null): bool {
    if ($filename === '') return true;
    $state = $state ?? platformActivityWallpaperState();
    if (!isset($state['limited'][$filename])) return true;
    return isset($state['allowed'][$filename]);
}

// ===================== 公共配置快照 =====================
function platformPublicConfig(): array {
    $activity = null;
    try {
        global $db;
        $row = dbFetchOne($db, "SELECT * FROM activities WHERE activity_key='anniversary' LIMIT 1");
        if ($row) {
            $activity = [
                'key' => (string)$row['activity_key'],
                'title' => (string)$row['title'],
                'description' => (string)$row['description'],
                'starts_at' => platformUtcToChina($row['starts_at']),
                'ends_at' => platformUtcToChina($row['ends_at']),
                'active' => (int)$row['is_active'] === 1,
                'config' => json_decode((string)$row['config_json'], true) ?: new stdClass(),
            ];
        }
    } catch (Throwable $_) {}
    return [
        'vip_enabled' => platformSettingBool('platform.vip_enabled', true),
        'points_enabled' => platformSettingBool('platform.points_enabled', true),
        'quota_enabled' => platformSettingBool('platform.quota_enabled', false),
        'quota' => [
            'practice_daily' => platformQuotaLimit('practice'),
            'download_daily' => platformQuotaLimit('download'),
            'free_downloads' => platformSettingInt('platform.quota_free_downloads', 1),
            'practice_mode' => platformSetting('platform.quota_practice_mode', 'start'),
            'vip_exempt' => platformSettingBool('platform.quota_vip_exempt', true),
        ],
        'vip' => [
            'month_price' => platformSettingFloat('platform.vip_month_price', 5),
            'year_price' => platformSettingFloat('platform.vip_year_price', 49.9),
            'points_per_day' => platformSettingInt('platform.vip_points_per_day', 100),
            'exchange_max_days' => platformSettingInt('platform.vip_exchange_max_days', 30),
            'checkin_days' => platformSettingInt('platform.vip_checkin_days', 14),
            'checkin_streak' => platformSettingInt('platform.vip_checkin_streak', 30),
            'effective_mode' => platformSetting('platform.vip_effective_mode', 'relative'),
            'unified_start' => platformSetting('platform.vip_unified_start', ''),
            'benefits' => platformSettingJson('platform.vip_benefits', []),
        ],
        'activity' => $activity,
        'activity_enabled' => platformSettingBool('platform.activity_enabled', false),
        'wallpaper' => [
            'mask_opacity' => platformSettingFloat('platform.wallpaper_mask_opacity', 0.18),
            'max_size_mb' => platformSettingInt('platform.wallpaper_max_size_mb', 2),
        ],
        'identity_options' => platformIdentityOptions(),
        'disclaimer_text' => platformSetting('platform.disclaimer_text'),
        'intro_text' => platformSetting('platform.intro_text'),
        'contribution' => [
            'question_points' => platformSettingInt('platform.contribution_question_points', 2),
            'material_points' => platformSettingInt('platform.contribution_material_points', 5),
            'feedback_points' => platformSettingInt('platform.contribution_feedback_points', 5),
        ],
    ];
}

<?php
/**
 * 站内小游戏 · 数据结构与通用能力
 *
 * game_progress  每用户每游戏每节点每关卡一行（实时保存进度）
 * game_checkins  每日打卡（唯一约束保证一天一次，参与榜单）
 *
 * 目前承载「化学小岛」：六个节点 × 三个关卡，题目由前端配置，进度/打卡/榜单走后端。
 */

_runOnce($db, 32, '站内小游戏：进度与每日打卡', function () use ($db) {
    $db->exec("CREATE TABLE IF NOT EXISTS game_progress (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        game_key TEXT NOT NULL DEFAULT 'island',
        node_key TEXT NOT NULL,
        level INTEGER NOT NULL DEFAULT 1,
        status TEXT NOT NULL DEFAULT 'playing',
        score INTEGER NOT NULL DEFAULT 0,
        best_score INTEGER NOT NULL DEFAULT 0,
        attempts INTEGER NOT NULL DEFAULT 0,
        cleared_at DATETIME,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(user_id, game_key, node_key, level)
    )");
    $db->exec('CREATE INDEX IF NOT EXISTS idx_game_progress_board ON game_progress(game_key, status, best_score DESC)');
    $db->exec('CREATE INDEX IF NOT EXISTS idx_game_progress_user ON game_progress(user_id, game_key, updated_at DESC)');

    $db->exec("CREATE TABLE IF NOT EXISTS game_checkins (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        game_key TEXT NOT NULL DEFAULT 'island',
        checkin_date TEXT NOT NULL,
        points_awarded INTEGER NOT NULL DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(user_id, game_key, checkin_date)
    )");
    $db->exec('CREATE INDEX IF NOT EXISTS idx_game_checkins_user ON game_checkins(user_id, game_key, checkin_date DESC)');

});

_runOnce($db, 35, 'PK 擂台赛：服务端答题会话', function () use ($db) {
    $db->exec("CREATE TABLE IF NOT EXISTS game_pk_sessions (
        token TEXT PRIMARY KEY,
        user_id INTEGER NOT NULL,
        questions TEXT NOT NULL,
        answered TEXT NOT NULL DEFAULT '{}',
        expires_at DATETIME NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )");
    $db->exec('CREATE INDEX IF NOT EXISTS idx_game_pk_sessions_user ON game_pk_sessions(user_id, expires_at)');
});

_runOnce($db, 40, 'PK 擂台赛：好友挑战短链接', function () use ($db) {
    $db->exec("CREATE TABLE IF NOT EXISTS game_pk_challenges (
        token TEXT PRIMARY KEY,
        user_id INTEGER NOT NULL,
        payload TEXT NOT NULL,
        expires_at DATETIME NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )");
    $db->exec('CREATE INDEX IF NOT EXISTS idx_game_pk_challenges_expires ON game_pk_challenges(expires_at)');
});

_runOnce($db, 46, '化学小岛：每日岛主试炼成绩与积分', function () use ($db) {
    $db->exec("CREATE TABLE IF NOT EXISTS game_island_daily (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        challenge_date TEXT NOT NULL,
        score INTEGER NOT NULL DEFAULT 0,
        best_score INTEGER NOT NULL DEFAULT 0,
        attempts INTEGER NOT NULL DEFAULT 0,
        points_awarded INTEGER NOT NULL DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(user_id, challenge_date)
    )");
    $db->exec('CREATE INDEX IF NOT EXISTS idx_game_island_daily_user ON game_island_daily(user_id, challenge_date DESC)');
});

_runOnce($db, 47, 'PK 擂台赛：战绩上报与排行榜', function () use ($db) {
    $db->exec("CREATE TABLE IF NOT EXISTS game_pk_results (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        mode TEXT NOT NULL DEFAULT 'local',
        score INTEGER NOT NULL DEFAULT 0,
        opponent_score INTEGER NOT NULL DEFAULT 0,
        rounds INTEGER NOT NULL DEFAULT 0,
        seconds INTEGER NOT NULL DEFAULT 0,
        result TEXT NOT NULL DEFAULT 'done',
        grade TEXT NOT NULL DEFAULT '',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )");
    $db->exec('CREATE INDEX IF NOT EXISTS idx_game_pk_results_user ON game_pk_results(user_id, created_at DESC)');
    $db->exec('CREATE INDEX IF NOT EXISTS idx_game_pk_results_score ON game_pk_results(score DESC, created_at DESC)');
});

_runOnce($db, 48, 'PK 好友挑战：回执成绩与挑战榜', function () use ($db) {
    $db->exec("CREATE TABLE IF NOT EXISTS game_pk_challenge_results (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        challenge_token TEXT NOT NULL,
        user_id INTEGER NOT NULL,
        score INTEGER NOT NULL DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )");
    $db->exec('CREATE INDEX IF NOT EXISTS idx_game_pk_challenge_results_token ON game_pk_challenge_results(challenge_token, score DESC)');
    $db->exec('CREATE INDEX IF NOT EXISTS idx_game_pk_challenge_results_user ON game_pk_challenge_results(challenge_token, user_id)');
});

_runOnce($db, 49, '化学小岛：错题本云端同步', function () use ($db) {
    $db->exec("CREATE TABLE IF NOT EXISTS game_island_wrong_book (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        content_key TEXT NOT NULL,
        payload TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(user_id, content_key)
    )");
    $db->exec('CREATE INDEX IF NOT EXISTS idx_game_island_wrong_user ON game_island_wrong_book(user_id, updated_at DESC)');
});

_runOnce($db, 52, '化学小岛：星尘建设与站点产出', function () use ($db) {
    $db->exec("CREATE TABLE IF NOT EXISTS game_island_state (
        user_id INTEGER PRIMARY KEY,
        dust INTEGER NOT NULL DEFAULT 0,
        base_level INTEGER NOT NULL DEFAULT 1,
        last_gift_date TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )");
    $db->exec("CREATE TABLE IF NOT EXISTS game_island_buildings (
        user_id INTEGER NOT NULL,
        node_key TEXT NOT NULL,
        level INTEGER NOT NULL DEFAULT 0,
        last_harvest_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (user_id, node_key)
    )");
});

_runOnce($db, 53, '化学小岛 3.0：关卡星级列与服务端权威战局表', function () use ($db) {
    // 1) game_progress 增加 stars（每关 0..3 星），并按历史 best_score 回填
    $cols = [];
    $res = $db->query('PRAGMA table_info(game_progress)');
    if ($res) {
        while ($row = $res->fetchArray(SQLITE3_ASSOC)) $cols[] = (string)$row['name'];
    }
    if (!in_array('stars', $cols, true)) {
        $db->exec('ALTER TABLE game_progress ADD COLUMN stars INTEGER NOT NULL DEFAULT 0');
    }
    $db->exec("UPDATE game_progress SET stars = CASE WHEN best_score>=100 THEN 3 WHEN best_score>=80 THEN 2 WHEN best_score>=60 THEN 1 ELSE 0 END WHERE game_key='island' AND status='cleared' AND stars=0");

    // 2) 小岛专属战局表：题目/答案/作答/爱心/道具次数/连击/伤害全在服务端记录（不复用 PK 会话表）
    $db->exec("CREATE TABLE IF NOT EXISTS game_island_runs (
        token TEXT PRIMARY KEY,
        user_id INTEGER NOT NULL,
        mode TEXT NOT NULL DEFAULT 'level',
        node_key TEXT NOT NULL DEFAULT '',
        level INTEGER NOT NULL DEFAULT 0,
        boss_id TEXT NOT NULL DEFAULT '',
        questions TEXT NOT NULL,
        meta TEXT NOT NULL DEFAULT '{}',
        status TEXT NOT NULL DEFAULT 'playing',
        result TEXT,
        expires_at DATETIME NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )");
    $db->exec('CREATE INDEX IF NOT EXISTS idx_game_island_runs_user ON game_island_runs(user_id, status)');
    $db->exec('CREATE INDEX IF NOT EXISTS idx_game_island_runs_expires ON game_island_runs(expires_at)');
});

_runOnce($db, 54, '化学小岛 3.0：元素卡牌/炼金工坊/每日领主/好友互访', function () use ($db) {
    // game_island_state 增列（幂等检查 PRAGMA）
    $cols = [];
    $res = $db->query('PRAGMA table_info(game_island_state)');
    if ($res) {
        while ($row = $res->fetchArray(SQLITE3_ASSOC)) $cols[] = (string)$row['name'];
    }
    $add = [
        'essence' => 'INTEGER NOT NULL DEFAULT 0',
        'pity' => 'INTEGER NOT NULL DEFAULT 0',
        'free_pull_date' => 'TEXT',
        'squad' => "TEXT NOT NULL DEFAULT '[]'",
        'boss_kills' => 'INTEGER NOT NULL DEFAULT 0',
    ];
    foreach ($add as $col => $def) {
        if (!in_array($col, $cols, true)) $db->exec("ALTER TABLE game_island_state ADD COLUMN {$col} {$def}");
    }
    $db->exec("CREATE TABLE IF NOT EXISTS game_island_cards (
        user_id INTEGER NOT NULL,
        element_no INTEGER NOT NULL,
        level INTEGER NOT NULL DEFAULT 1,
        copies INTEGER NOT NULL DEFAULT 1,
        unlocked_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (user_id, element_no)
    )");
    $db->exec("CREATE TABLE IF NOT EXISTS game_island_alchemy (
        user_id INTEGER NOT NULL,
        pair_key TEXT NOT NULL,
        product_id TEXT NOT NULL DEFAULT '',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (user_id, pair_key)
    )");
    $db->exec("CREATE TABLE IF NOT EXISTS game_island_alchemy_hints (
        user_id INTEGER NOT NULL,
        pair_key TEXT NOT NULL,
        hint_text TEXT NOT NULL DEFAULT '',
        a_id TEXT NOT NULL DEFAULT '',
        b_id TEXT NOT NULL DEFAULT '',
        product_id TEXT NOT NULL DEFAULT '',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (user_id, pair_key)
    )");
    $db->exec("CREATE TABLE IF NOT EXISTS game_island_boss_daily (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        boss_date TEXT NOT NULL,
        boss_id TEXT NOT NULL,
        hp_left INTEGER NOT NULL,
        max_hp INTEGER NOT NULL,
        best_damage INTEGER NOT NULL DEFAULT 0,
        total_damage INTEGER NOT NULL DEFAULT 0,
        attempts INTEGER NOT NULL DEFAULT 0,
        cleared INTEGER NOT NULL DEFAULT 0,
        reward_claimed INTEGER NOT NULL DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(user_id, boss_date)
    )");
    $db->exec('CREATE INDEX IF NOT EXISTS idx_game_island_boss_date ON game_island_boss_daily(boss_date, cleared, hp_left, best_damage)');
    $db->exec("CREATE TABLE IF NOT EXISTS game_island_visits (
        user_id INTEGER NOT NULL,
        target_id INTEGER NOT NULL,
        visit_date TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (user_id, target_id, visit_date)
    )");
    $db->exec('CREATE INDEX IF NOT EXISTS idx_game_island_visits_target ON game_island_visits(target_id, visit_date)');
});

// 注意：v55 / v56 已被 05_db_schema.php（自由组卷/疯狂刷题）占用，本轮迁移改用 v57（避开编号碰撞）
_runOnce($db, 57, '化学小岛第 10 轮：祈愿券、每日委托进度与一次性领奖台账', function () use ($db) {
    $cols = [];
    $res = $db->query('PRAGMA table_info(game_island_state)');
    if ($res) {
        while ($row = $res->fetchArray(SQLITE3_ASSOC)) $cols[] = (string)$row['name'];
    }
    if (!in_array('pull_tickets', $cols, true)) {
        $db->exec('ALTER TABLE game_island_state ADD COLUMN pull_tickets INTEGER NOT NULL DEFAULT 0');
    }
    // quest_date 为北京时间日期 Y-m-d；累计型指标（如 total_pull）用 quest_date='all' 存一行
    $db->exec("CREATE TABLE IF NOT EXISTS game_island_quest_progress (
        user_id INTEGER NOT NULL,
        quest_date TEXT NOT NULL,
        metric TEXT NOT NULL,
        value INTEGER NOT NULL DEFAULT 0,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (user_id, quest_date, metric)
    )");
    $db->exec('CREATE INDEX IF NOT EXISTS idx_game_island_qp_user_date ON game_island_quest_progress(user_id, quest_date)');
    // 一次性奖励台账：主键 (user_id, claim_key) 保证任何并发/重试下同一奖励只发一次
    $db->exec("CREATE TABLE IF NOT EXISTS game_island_claims (
        user_id INTEGER NOT NULL,
        claim_key TEXT NOT NULL,
        reward TEXT NOT NULL DEFAULT '{}',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (user_id, claim_key)
    )");
    $db->exec('CREATE INDEX IF NOT EXISTS idx_game_island_claims_user ON game_island_claims(user_id, created_at DESC)');
});

_runOnce($db, 58, '化学小岛第 11 轮：元素秘境 3D 晶洞共鸣战局与排行榜', function () use ($db) {
    $db->exec("CREATE TABLE IF NOT EXISTS game_island_realm_runs (
        token TEXT PRIMARY KEY,
        user_id INTEGER NOT NULL,
        targets TEXT NOT NULL,
        meta TEXT NOT NULL DEFAULT '{}',
        status TEXT NOT NULL DEFAULT 'playing',
        result TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        expires_at DATETIME NOT NULL
    )");
    $db->exec('CREATE INDEX IF NOT EXISTS idx_game_island_realm_runs_user ON game_island_realm_runs(user_id, created_at DESC)');
    $db->exec("CREATE TABLE IF NOT EXISTS game_island_realm_scores (
        user_id INTEGER PRIMARY KEY,
        best_score INTEGER NOT NULL DEFAULT 0,
        best_combo INTEGER NOT NULL DEFAULT 0,
        best_time_ms INTEGER NOT NULL DEFAULT 0,
        total_solved INTEGER NOT NULL DEFAULT 0,
        total_runs INTEGER NOT NULL DEFAULT 0,
        cleared_runs INTEGER NOT NULL DEFAULT 0,
        best_at DATETIME,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )");
    $db->exec('CREATE INDEX IF NOT EXISTS idx_game_island_realm_scores_board ON game_island_realm_scores(best_score DESC, best_time_ms ASC)');
});

// 编号避开 55/56（05_db_schema.php 占用）与 v59（开放 PR #39 错题本迁移占用）。
// _runOnce 按精确版本号去重，跳号安全，本轮祈愿进阶迁移使用 v60。
_runOnce($db, 60, '化学小岛祈愿进阶：心愿定轨、命定心愿值、累计出金统计与祈愿记录台账', function () use ($db) {
    $cols = [];
    $res = $db->query('PRAGMA table_info(game_island_state)');
    if ($res) {
        while ($row = $res->fetchArray(SQLITE3_ASSOC)) $cols[] = (string)$row['name'];
    }
    $add = [
        'wish_no' => 'INTEGER NOT NULL DEFAULT 0',
        'wish_points' => 'INTEGER NOT NULL DEFAULT 0',
        'total_pulls' => 'INTEGER NOT NULL DEFAULT 0',
        'total_ssr' => 'INTEGER NOT NULL DEFAULT 0',
        'total_sr' => 'INTEGER NOT NULL DEFAULT 0',
        'ssr_pity_sum' => 'INTEGER NOT NULL DEFAULT 0',
        'last_ssr_pull' => 'INTEGER NOT NULL DEFAULT 0',
    ];
    foreach ($add as $col => $def) {
        if (!in_array($col, $cols, true)) $db->exec("ALTER TABLE game_island_state ADD COLUMN {$col} {$def}");
    }
    // 老用户累计抽数从成长手册已记录的 total_pull 一次性回填（只回填仍为 0 的存量行）
    try {
        $db->exec("UPDATE game_island_state SET total_pulls = (
            SELECT value FROM game_island_quest_progress
            WHERE user_id = game_island_state.user_id AND quest_date = 'all' AND metric = 'total_pull'
        ) WHERE total_pulls = 0 AND EXISTS (
            SELECT 1 FROM game_island_quest_progress
            WHERE user_id = game_island_state.user_id AND quest_date = 'all' AND metric = 'total_pull'
        )");
    } catch (\Throwable $_) { /* quest_progress 表尚未建立时保持默认 0 */ }
    $db->exec("CREATE TABLE IF NOT EXISTS game_island_pull_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        pull_batch TEXT NOT NULL DEFAULT '',
        element_no INTEGER NOT NULL,
        rarity TEXT NOT NULL,
        is_new INTEGER NOT NULL DEFAULT 0,
        copies INTEGER NOT NULL DEFAULT 1,
        awaken_up INTEGER NOT NULL DEFAULT 0,
        wish_hit INTEGER NOT NULL DEFAULT 0,
        wish_guaranteed INTEGER NOT NULL DEFAULT 0,
        pity_before INTEGER NOT NULL DEFAULT 0,
        source TEXT NOT NULL DEFAULT 'dust',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )");
    $db->exec('CREATE INDEX IF NOT EXISTS idx_game_island_pull_hist_user ON game_island_pull_history(user_id, id DESC)');
});

_runOnce($db, 61, '化学小岛卡面种类：祈愿流水记录标准/闪光/星耀卡面', function () use ($db) {
    $cols = [];
    $res = $db->query('PRAGMA table_info(game_island_pull_history)');
    if ($res) {
        while ($row = $res->fetchArray(SQLITE3_ASSOC)) $cols[] = (string)$row['name'];
    }
    if (!in_array('variant', $cols, true)) {
        $db->exec("ALTER TABLE game_island_pull_history ADD COLUMN variant TEXT NOT NULL DEFAULT ''");
    }
});

// 第 16 轮：题塔挑战记录。每人一行保留历史最佳（best_score/best_floor），runs 记累计挑战次数。
_runOnce($db, 62, '化学小岛题塔挑战：最佳层数/分数与游玩次数台账', function () use ($db) {
    $db->exec("CREATE TABLE IF NOT EXISTS game_island_tower (
        user_id INTEGER PRIMARY KEY,
        best_score INTEGER NOT NULL DEFAULT 0,
        best_floor INTEGER NOT NULL DEFAULT 0,
        runs INTEGER NOT NULL DEFAULT 0,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )");
    $db->exec('CREATE INDEX IF NOT EXISTS idx_game_island_tower_board ON game_island_tower(best_score DESC, best_floor DESC, updated_at ASC)');
});

// ===================== 化学小岛题塔 =====================

/** 我的题塔摘要（bootstrap 随包下发，也用于结算后的最新状态） */
function gameIslandTowerState($db, int $uid): array {
    $row = dbFetchOne($db, 'SELECT best_score, best_floor, runs, updated_at FROM game_island_tower WHERE user_id=?', [$uid]);
    return [
        'best_score' => (int)($row['best_score'] ?? 0),
        'best_floor' => (int)($row['best_floor'] ?? 0),
        'runs' => (int)($row['runs'] ?? 0),
        'updated_at' => platformUtcToChina($row['updated_at'] ?? null),
    ];
}

/** 题塔榜（总榜 / 本周榜）：按最佳分数排序，同分先到先得 */
function gameIslandTowerLeaderboard($db, int $limit = 50, string $range = 'all'): array {
    $limit = max(1, min(1000, $limit));
    $weekly = $range === 'week';
    $cutoff = gmdate('Y-m-d H:i:s', time() - 6 * 86400);
    $where = $weekly ? 'WHERE t.updated_at>=?' : '';
    $args = $weekly ? [$cutoff, $limit] : [$limit];
    $rows = dbFetchAll($db, "SELECT t.user_id, u.username, u.nickname, u.avatar,
            t.best_score, t.best_floor, t.runs, t.updated_at
        FROM game_island_tower t JOIN users u ON u.id=t.user_id
        {$where}
        ORDER BY t.best_score DESC, t.best_floor DESC, t.updated_at ASC, t.user_id ASC
        LIMIT ?", $args);
    $out = [];
    foreach ($rows as $r) {
        $out[] = [
            'user_id' => (int)$r['user_id'],
            'best_score' => (int)$r['best_score'],
            'best_floor' => (int)$r['best_floor'],
            'runs' => (int)$r['runs'],
            'name' => (string)(($r['nickname'] ?? '') ?: ($r['username'] ?? '')),
            'avatar' => (string)($r['avatar'] ?? ''),
            'updated_at' => platformUtcToChina($r['updated_at'] ?? null),
        ];
    }
    return $out;
}

/** 题塔计分（纯函数，便于单测）：层数×10 + 最高连对×5 + 剩余爱心×10 */
function gameIslandTowerScore(int $floor, int $maxCombo, int $heartsLeft): int {
    return max(0, $floor) * 10 + max(0, $maxCombo) * 5 + max(0, $heartsLeft) * 10;
}

// ===================== 化学小岛节点 =====================
function gameIslandNodes(): array {
    return [
        ['key' => 'element_forest', 'name' => '元素森林', 'icon' => '🌲', 'desc' => '元素符号、化合价与常见物质', 'subject' => '化学', 'color' => '#27d2bf', 'x' => 18, 'y' => 68],
        ['key' => 'periodic_lighthouse', 'name' => '周期表灯塔', 'icon' => '🗼', 'desc' => '原子结构、周期律与元素性质', 'subject' => '化学', 'color' => '#3c9cff', 'x' => 38, 'y' => 36],
        ['key' => 'reaction_canyon', 'name' => '反应峡谷', 'icon' => '⚗️', 'desc' => '化学反应、方程式与现象', 'subject' => '化学', 'color' => '#f5c542', 'x' => 60, 'y' => 62],
        ['key' => 'lab_dock', 'name' => '实验码头', 'icon' => '🧪', 'desc' => '实验操作、仪器与安全', 'subject' => '化学', 'color' => '#ff7a59', 'x' => 78, 'y' => 30],
        ['key' => 'mole_beach', 'name' => '摩尔海滩', 'icon' => '🏖️', 'desc' => '物质的量、摩尔质量与计算', 'subject' => '化学', 'color' => '#7c4dff', 'x' => 30, 'y' => 80],
        ['key' => 'atom_peak', 'name' => '原子山峰', 'icon' => '⛰️', 'desc' => '原子结构综合挑战', 'subject' => '化学', 'color' => '#e8463a', 'x' => 84, 'y' => 72],
    ];
}

function gameIslandNodeByKey(string $key): ?array {
    foreach (gameIslandNodes() as $node) {
        if ($node['key'] === $key) return $node;
    }
    return null;
}

// ===================== 化学小岛 · 星尘与岛屿建设 =====================
// 站点每小时星尘产出（Lv1..Lv3）；建成 Lv1 免费（首次通关该站任意一关自动建成），Lv2/Lv3 用星尘升级
function gameIslandBuildRates(): array { return [1 => 2, 2 => 5, 3 => 10]; }
// 升到该等级所需星尘
function gameIslandBuildCosts(): array { return [2 => 30, 3 => 60]; }
// 研究基地 Lv2..Lv5 升级所需星尘
function gameIslandBaseCosts(): array { return [2 => 40, 3 => 80, 4 => 150, 5 => 260]; }
function gameIslandBaseMaxLevel(): int { return 5; }
function gameIslandFirstClearDust(): int { return 10; }
function gameIslandCheckinDust(): int { return 5; }
function gameIslandDailyDust(): int { return 15; }
// 关卡星级：60 分 1 星，80 分 2 星，100 分 3 星
function gameIslandStarsForScore(int $score): int {
    if ($score >= 100) return 3;
    if ($score >= 80) return 2;
    if ($score >= 60) return 1;
    return 0;
}

// 确保状态行存在；老用户首次进入按历史已通关关卡数一次性补发星尘（每关 10，与首通奖励同额），新用户为 0
function gameIslandStateEnsure($db, int $uid): void {
    $exists = dbFetchOne($db, 'SELECT 1 AS x FROM game_island_state WHERE user_id=?', [$uid]);
    if ($exists) return;
    $cleared = (int)(dbFetchOne($db, "SELECT COUNT(*) AS c FROM game_progress WHERE user_id=? AND game_key='island' AND status='cleared'", [$uid])['c'] ?? 0);
    dbQuery($db, 'INSERT OR IGNORE INTO game_island_state(user_id, dust, base_level) VALUES(?, ?, 1)', [$uid, $cleared * gameIslandFirstClearDust()]);
}

// 老用户已通关的站点在首次进入时自动建成 Lv1（新通关由 save_progress 当场建成）
function gameIslandSyncBuildings($db, int $uid): void {
    $rows = dbFetchAll($db, "SELECT DISTINCT node_key FROM game_progress WHERE user_id=? AND game_key='island' AND status='cleared'", [$uid]);
    foreach ($rows as $r) {
        $key = (string)$r['node_key'];
        if (!gameIslandNodeByKey($key)) continue;
        $has = dbFetchOne($db, 'SELECT 1 AS x FROM game_island_buildings WHERE user_id=? AND node_key=?', [$uid, $key]);
        if ($has) continue;
        dbQuery($db, 'INSERT OR IGNORE INTO game_island_buildings(user_id, node_key, level, last_harvest_at) VALUES(?, ?, 1, CURRENT_TIMESTAMP)', [$uid, $key]);
    }
}

function gameIslandAddDust($db, int $uid, int $amount): int {
    gameIslandStateEnsure($db, $uid);
    if ($amount > 0) {
        dbQuery($db, 'UPDATE game_island_state SET dust=dust+?, updated_at=CURRENT_TIMESTAMP WHERE user_id=?', [$amount, $uid]);
    }
    return (int)(dbFetchOne($db, 'SELECT dust FROM game_island_state WHERE user_id=?', [$uid])['dust'] ?? 0);
}

// 站点当前可收取星尘：距上次收取的时长 × 每小时产出 × 基地加成，最多累计 24 小时产量
function gameIslandPendingDust(int $rate, int $bonusPct, ?string $lastHarvestUtc): int {
    if ($rate <= 0) return 0;
    $last = $lastHarvestUtc ? strtotime($lastHarvestUtc . ' UTC') : false;
    if ($last === false) return 0;
    $elapsed = max(0, time() - $last);
    $raw = (int)floor($elapsed * $rate / 3600);
    $out = (int)floor($raw * (100 + $bonusPct) / 100);
    $cap = (int)floor($rate * 24 * (100 + $bonusPct) / 100);
    return max(0, min($cap, $out));
}

// 小岛建设状态（随 bootstrap 一起下发，也用于各操作后的回包）
function gameIslandBuildState($db, int $uid): array {
    gameIslandStateEnsure($db, $uid);
    gameIslandSyncBuildings($db, $uid);
    $state = dbFetchOne($db, 'SELECT dust, base_level, last_gift_date FROM game_island_state WHERE user_id=?', [$uid]) ?: [];
    $dust = (int)($state['dust'] ?? 0);
    $baseLevel = max(1, min(gameIslandBaseMaxLevel(), (int)($state['base_level'] ?? 1)));
    // 研究基地每升一级，所有站点星尘产出 +10%；元素战队与炼金祝福的「星尘收益」也计入产出加成
    $baseBonusPct = ($baseLevel - 1) * 10;
    $dustBonusPct = function_exists('gameIslandDustBonusPercent') ? gameIslandDustBonusPercent($db, $uid) : 0;
    $bonusPct = $baseBonusPct + $dustBonusPct;
    $rates = gameIslandBuildRates();
    $costs = gameIslandBuildCosts();
    $baseCosts = gameIslandBaseCosts();
    $rows = dbFetchAll($db, 'SELECT node_key, level, last_harvest_at FROM game_island_buildings WHERE user_id=?', [$uid]);
    $byKey = [];
    foreach ($rows as $r) $byKey[(string)$r['node_key']] = $r;
    $buildings = [];
    foreach (gameIslandNodes() as $node) {
        $key = $node['key'];
        $row = $byKey[$key] ?? null;
        $level = $row ? max(0, min(3, (int)$row['level'])) : 0;
        $rate = (int)($rates[$level] ?? 0);
        $cap = (int)floor($rate * 24 * (100 + $bonusPct) / 100);
        $pending = $level > 0 ? gameIslandPendingDust($rate, $bonusPct, $row['last_harvest_at'] ?? null) : 0;
        $buildings[$key] = [
            'level' => $level,
            'rate' => $rate,
            'cap' => $cap,
            'pending' => $pending,
            'next_cost' => $level > 0 && isset($costs[$level + 1]) ? $costs[$level + 1] : null,
            'built' => $level > 0,
        ];
    }
    return [
        'dust' => $dust,
        'base_level' => $baseLevel,
        'base_max_level' => gameIslandBaseMaxLevel(),
        'base_next_cost' => $baseCosts[$baseLevel + 1] ?? null,
        'bonus_percent' => $bonusPct,
        'base_bonus_percent' => $baseBonusPct,
        'dust_bonus_percent' => $dustBonusPct,
        'gift_available' => ($state['last_gift_date'] ?? '') !== platformChinaDate(),
        'gift_min' => 6,
        'gift_max' => 12,
        'buildings' => $buildings,
        'total_level' => $baseLevel + array_sum(array_map(static fn($b) => $b['level'], $buildings)),
    ];
}

// PK 好友挑战短码：8 位 base62（去掉易混的 0/O/1/I/l），旧 24 位十六进制 token 继续可用
function gamePkShortToken(): string {
    $alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
    $max = strlen($alphabet) - 1;
    $out = '';
    for ($i = 0; $i < 8; $i++) $out .= $alphabet[random_int(0, $max)];
    return $out;
}
function gamePkChallengeTokenValid(string $token): bool {
    return (bool)preg_match('/^(?:[A-Za-z0-9]{8}|[a-f0-9]{24})$/', $token);
}

// 关卡星级：60 分 1 星，80 分 2 星，100 分 3 星

// 连续天数：$dates 需按日期倒序排列（含今天；今天没有则从昨天往前算）
function gameDateStreak(array $dates): int {
    if (!$dates) return 0;
    $tz = new DateTimeZone('Asia/Shanghai');
    $cursor = new DateTimeImmutable('today', $tz);
    if ($dates[0] !== $cursor->format('Y-m-d')) {
        $cursor = $cursor->modify('-1 day');
    }
    $streak = 0;
    foreach ($dates as $date) {
        if ($date !== $cursor->format('Y-m-d')) break;
        $streak++;
        $cursor = $cursor->modify('-1 day');
    }
    return $streak;
}

// 连续打卡天数（含今天；今天没打卡则从昨天往前算）
function gameIslandStreak($db, int $uid): int {
    $rows = dbFetchAll($db, "SELECT checkin_date FROM game_checkins WHERE user_id=? AND game_key='island' ORDER BY checkin_date DESC LIMIT 400", [$uid]);
    return gameDateStreak(array_map(static fn($r) => (string)$r['checkin_date'], $rows));
}

// 每日岛主试炼连续达标天数（含今天；今天未达标则从昨天往前算）
function gameIslandDailyStreak($db, int $uid): int {
    $rows = dbFetchAll($db, "SELECT challenge_date FROM game_island_daily WHERE user_id=? AND best_score>=60 ORDER BY challenge_date DESC LIMIT 400", [$uid]);
    return gameDateStreak(array_map(static fn($r) => (string)$r['challenge_date'], $rows));
}

// 批量版每日试炼连续达标天数：分批查询算完全部用户，避免榜单 N+1
function gameIslandDailyStreaks($db, array $uids): array {
    $uids = array_values(array_unique(array_map('intval', $uids)));
    if (!$uids) return [];
    $grouped = [];
    foreach (array_chunk($uids, 500) as $chunk) {
        $marks = implode(',', array_fill(0, count($chunk), '?'));
        $rows = dbFetchAll($db, "SELECT user_id, challenge_date FROM game_island_daily WHERE best_score>=60 AND user_id IN ({$marks}) ORDER BY user_id ASC, challenge_date DESC", $chunk);
        foreach ($rows as $r) { $grouped[(int)$r['user_id']][] = (string)$r['challenge_date']; }
    }
    $out = [];
    foreach ($uids as $uid) { $out[$uid] = gameDateStreak($grouped[$uid] ?? []); }
    return $out;
}

// PK 个人战绩汇总
function gamePkUserStats($db, int $uid): array {
    $row = dbFetchOne($db, "SELECT COUNT(*) AS games,
            SUM(CASE WHEN result='win' THEN 1 ELSE 0 END) AS wins,
            SUM(CASE WHEN result='draw' THEN 1 ELSE 0 END) AS draws,
            SUM(CASE WHEN result='lose' THEN 1 ELSE 0 END) AS losses,
            COALESCE(MAX(score),0) AS best_score,
            COALESCE(ROUND(AVG(score)),0) AS avg_score,
            COALESCE(MAX(CASE WHEN mode='sprint' THEN score ELSE 0 END),0) AS sprint_best
        FROM game_pk_results WHERE user_id=?", [$uid]);
    $recent = dbFetchAll($db, "SELECT mode, score, opponent_score, result, grade, created_at
        FROM game_pk_results WHERE user_id=? ORDER BY id DESC LIMIT 10", [$uid]);
    foreach ($recent as &$r) {
        $r['score'] = (int)$r['score'];
        $r['opponent_score'] = (int)$r['opponent_score'];
        $r['created_at'] = platformUtcToChina($r['created_at']);
    }
    unset($r);
    return [
        'games' => (int)($row['games'] ?? 0),
        'wins' => (int)($row['wins'] ?? 0),
        'draws' => (int)($row['draws'] ?? 0),
        'losses' => (int)($row['losses'] ?? 0),
        'best_score' => (int)($row['best_score'] ?? 0),
        'avg_score' => (int)($row['avg_score'] ?? 0),
        'sprint_best' => (int)($row['sprint_best'] ?? 0),
        'recent' => $recent,
    ];
}

// PK 全站榜：最高分 → 胜场 → 场次；range=week 只统计近 7 天
function gamePkLeaderboard($db, int $limit = 20, string $range = 'all'): array {
    // 内部调用传 1000 用于算我的名次（接口层 limit 仍限制在 50）
    $limit = max(1, min(1000, $limit));
    $weekly = $range === 'week';
    $where = $weekly ? 'WHERE r.created_at>=?' : '';
    $args = $weekly ? [gmdate('Y-m-d H:i:s', time() - 6 * 86400), $limit] : [$limit];
    $rows = dbFetchAll($db, "SELECT r.user_id, u.username, u.nickname, u.avatar,
            MAX(r.score) AS best_score,
            SUM(CASE WHEN r.result='win' THEN 1 ELSE 0 END) AS wins,
            COUNT(*) AS games,
            MAX(CASE WHEN r.mode='sprint' THEN r.score ELSE 0 END) AS sprint_best
        FROM game_pk_results r JOIN users u ON u.id=r.user_id
        {$where}
        GROUP BY r.user_id
        ORDER BY best_score DESC, wins DESC, games DESC, r.user_id ASC
        LIMIT ?", $args);
    foreach ($rows as &$r) {
        $r['user_id'] = (int)$r['user_id'];
        $r['best_score'] = (int)$r['best_score'];
        $r['wins'] = (int)$r['wins'];
        $r['games'] = (int)$r['games'];
        $r['sprint_best'] = (int)$r['sprint_best'];
        $r['name'] = (string)(($r['nickname'] ?? '') ?: ($r['username'] ?? ''));
        unset($r['nickname'], $r['username']);
    }
    unset($r);
    return $rows;
}

// 每日岛主试炼榜：连续达标天数 → 累计达标天数 → 最好成绩
function gameIslandDailyLeaderboard($db, int $limit = 20): array {
    $limit = max(1, min(1000, $limit));
    $rows = dbFetchAll($db, "SELECT d.user_id, u.username, u.nickname, u.avatar,
            COUNT(*) AS cleared_days,
            COALESCE(MAX(d.best_score),0) AS best_score
        FROM game_island_daily d JOIN users u ON u.id=d.user_id
        WHERE d.best_score>=60
        GROUP BY d.user_id", []);
    $streaks = gameIslandDailyStreaks($db, array_map(static fn($r) => (int)$r['user_id'], $rows));
    $out = [];
    foreach ($rows as $r) {
        $uid = (int)$r['user_id'];
        $out[] = [
            'user_id' => $uid,
            'name' => (string)(($r['nickname'] ?? '') ?: ($r['username'] ?? '')),
            'avatar' => (string)($r['avatar'] ?? ''),
            'cleared_days' => (int)$r['cleared_days'],
            'best_score' => (int)$r['best_score'],
            'streak' => (int)($streaks[$uid] ?? 0),
        ];
    }
    usort($out, static fn($a, $b) => [$b['streak'], $b['cleared_days'], $b['best_score'], $a['user_id']]
        <=> [$a['streak'], $a['cleared_days'], $a['best_score'], $b['user_id']]);
    return array_slice($out, 0, $limit);
}

// PK 擂台成就：只根据已有对局与挑战回执实时计算，不额外存状态
function gamePkAchievements($db, int $uid): array {
    $row = dbFetchOne($db, "SELECT COUNT(*) AS games,
            COALESCE(SUM(CASE WHEN result='win' THEN 1 ELSE 0 END),0) AS wins,
            COALESCE(SUM(CASE WHEN grade='S' THEN 1 ELSE 0 END),0) AS s_games,
            COALESCE(MAX(CASE WHEN mode='sprint' THEN score ELSE 0 END),0) AS sprint_best
        FROM game_pk_results WHERE user_id=?", [$uid]);
    $challenges = (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM game_pk_challenge_results WHERE user_id=?', [$uid])['c'] ?? 0);
    $games = (int)($row['games'] ?? 0);
    $wins = (int)($row['wins'] ?? 0);
    $defs = [
        ['key' => 'first_game',  'name' => '初登擂台', 'desc' => '完成 1 局对战',        'icon' => '🎮', 'done' => $games >= 1],
        ['key' => 'first_win',   'name' => '首胜',     'desc' => '赢下 1 局对战',        'icon' => '🏅', 'done' => $wins >= 1],
        ['key' => 'win10',       'name' => '常胜将军', 'desc' => '累计获胜 10 局',       'icon' => '⚔️', 'done' => $wins >= 10],
        ['key' => 'grade_s',     'name' => 'S 级选手', 'desc' => '单局评级拿到 S',       'icon' => '🌟', 'done' => (int)($row['s_games'] ?? 0) >= 1],
        ['key' => 'sprint100',   'name' => '疾风答题', 'desc' => '冲刺模式单局 ≥ 100 分', 'icon' => '⚡', 'done' => (int)($row['sprint_best'] ?? 0) >= 100],
        ['key' => 'challenge3',  'name' => '挑战达人', 'desc' => '完成 3 次好友挑战',     'icon' => '🔗', 'done' => $challenges >= 3],
    ];
    $earned = 0;
    foreach ($defs as $d) { if ($d['done']) $earned++; }
    return ['items' => $defs, 'earned' => $earned, 'total' => count($defs)];
}

// 个人小岛汇总：通关关卡数、最好成绩之和、打卡次数
function gameIslandAggregate($db, int $uid): array {
    $p = dbFetchOne($db, "SELECT COUNT(*) AS cleared, COALESCE(SUM(best_score),0) AS score FROM game_progress WHERE user_id=? AND game_key='island' AND status='cleared'", [$uid]);
    $c = dbFetchOne($db, "SELECT COUNT(*) AS checkins FROM game_checkins WHERE user_id=? AND game_key='island'", [$uid]);
    return [
        'cleared' => (int)($p['cleared'] ?? 0),
        'score' => (int)($p['score'] ?? 0),
        'checkins' => (int)($c['checkins'] ?? 0),
    ];
}

// 小岛榜单：先按通关数，再按最好成绩，再按打卡次数
function gameIslandLeaderboard($db, int $limit = 20, string $range = 'all'): array {
    $limit = max(1, min(1000, $limit));
    $weekly = $range === 'week';
    $weekStart = (new DateTimeImmutable('today', new DateTimeZone('Asia/Shanghai')))->modify('-6 days')->format('Y-m-d');
    $cutoff = gmdate('Y-m-d H:i:s', time() - 6 * 86400);
    $checkinSql = "SELECT COUNT(*) FROM game_checkins c WHERE c.user_id=p.user_id AND c.game_key='island'"
        . ($weekly ? ' AND c.checkin_date>=?' : '');
    $where = "p.game_key='island' AND p.status='cleared'" . ($weekly ? ' AND p.updated_at>=?' : '');
    $args = $weekly ? [$weekStart, $cutoff, $limit] : [$limit];
    $rows = dbFetchAll($db, "SELECT p.user_id, u.username, u.nickname, u.avatar,
            COUNT(*) AS cleared,
            COALESCE(SUM(p.best_score),0) AS score,
            ({$checkinSql}) AS checkins
        FROM game_progress p JOIN users u ON u.id=p.user_id
        WHERE {$where}
        GROUP BY p.user_id
        ORDER BY cleared DESC, score DESC, checkins DESC, p.user_id ASC
        LIMIT ?", $args);
    foreach ($rows as &$r) {
        $r['user_id'] = (int)$r['user_id'];
        $r['cleared'] = (int)$r['cleared'];
        $r['score'] = (int)$r['score'];
        $r['checkins'] = (int)$r['checkins'];
        $r['name'] = (string)(($r['nickname'] ?? '') ?: ($r['username'] ?? ''));
        unset($r['nickname'], $r['username']);
    }
    unset($r);
    return $rows;
}

// 小岛成就：只根据已有进度/打卡实时计算，不额外存状态
function gameIslandAchievements($db, int $uid): array {
    $agg = gameIslandAggregate($db, $uid);
    $streak = gameIslandStreak($db, $uid);
    $perNode = dbFetchAll($db, "SELECT node_key, COUNT(*) AS c FROM game_progress WHERE user_id=? AND game_key='island' AND status='cleared' GROUP BY node_key", [$uid]);
    $threeStarNodes = 0;
    foreach ($perNode as $row) { if ((int)$row['c'] >= 3) $threeStarNodes++; }
    $cardsOwned = (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM game_island_cards WHERE user_id=?', [$uid])['c'] ?? 0);
    $alchemyFound = (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM game_island_alchemy WHERE user_id=?', [$uid])['c'] ?? 0);
    $stateRow = dbFetchOne($db, 'SELECT squad, boss_kills FROM game_island_state WHERE user_id=?', [$uid]) ?: [];
    $squad = json_decode((string)($stateRow['squad'] ?? '[]'), true);
    $squadCount = is_array($squad) ? count($squad) : 0;
    $bossKills = (int)($stateRow['boss_kills'] ?? 0);
    $threeStarLevels = (int)(dbFetchOne($db, "SELECT COUNT(*) AS c FROM game_progress WHERE user_id=? AND game_key='island' AND status='cleared' AND stars>=3", [$uid])['c'] ?? 0);
    $towerBestFloor = (int)(dbFetchOne($db, 'SELECT best_floor FROM game_island_tower WHERE user_id=?', [$uid])['best_floor'] ?? 0);
    $realmCleared = (int)(dbFetchOne($db, 'SELECT cleared_runs FROM game_island_realm_scores WHERE user_id=?', [$uid])['cleared_runs'] ?? 0);
    $ssrOwned = (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM game_island_cards WHERE user_id=? AND element_no IN (1,6,8,26)', [$uid])['c'] ?? 0);
    $bossKinds = (int)(dbFetchOne($db, 'SELECT COUNT(DISTINCT boss_id) AS c FROM game_island_boss_daily WHERE user_id=? AND cleared=1', [$uid])['c'] ?? 0);
    $defs = [
        ['key' => 'first_step',  'name' => '登岛第一步', 'desc' => '通关任意 1 关',      'icon' => '🌱', 'done' => $agg['cleared'] >= 1],
        ['key' => 'three_star',  'name' => '三星旅人',   'desc' => '任意一站 3 关全通',  'icon' => '⭐', 'done' => $threeStarNodes >= 1],
        ['key' => 'half_island', 'name' => '半岛之主',   'desc' => '累计通关 9 关',      'icon' => '🧭', 'done' => $agg['cleared'] >= 9],
        ['key' => 'master',      'name' => '满星岛主',   'desc' => '累计通关 18 关',     'icon' => '👑', 'done' => $agg['cleared'] >= 18],
        ['key' => 'streak3',     'name' => '三日不断更', 'desc' => '连续打卡 3 天',      'icon' => '🔥', 'done' => $streak >= 3],
        ['key' => 'streak7',     'name' => '七日守岛人', 'desc' => '连续打卡 7 天',      'icon' => '💎', 'done' => $streak >= 7],
        ['key' => 'score240',    'name' => '高分探索者', 'desc' => '小岛积分 ≥ 240',     'icon' => '🚀', 'done' => $agg['score'] >= 240],
        ['key' => 'three_star_levels', 'name' => '三星收藏家', 'desc' => '任意 3 个关卡拿到 3 星', 'icon' => '🌟', 'done' => $threeStarLevels >= 3],
        ['key' => 'cards8',      'name' => '元素收藏家', 'desc' => '收集 8 张不同元素卡',   'icon' => '🃏', 'done' => $cardsOwned >= 8],
        ['key' => 'squad_full',  'name' => '战队集结',   'desc' => '编队 3 张元素卡出战',   'icon' => '🛡️', 'done' => $squadCount >= 3],
        ['key' => 'alchemy5',    'name' => '炼金学徒',   'desc' => '发现 5 条炼金配方',     'icon' => '⚗️', 'done' => $alchemyFound >= 5],
        ['key' => 'alchemy15',   'name' => '炼金大师',   'desc' => '发现 15 条炼金配方',    'icon' => '🧫', 'done' => $alchemyFound >= 15],
        ['key' => 'boss_slayer', 'name' => '屠龙勇士',   'desc' => '讨伐 1 次元素领主',     'icon' => '🐉', 'done' => $bossKills >= 1],
        ['key' => 'tower10',     'name' => '层塔先锋',   'desc' => '题塔挑战达到 10 层',   'icon' => '🗼', 'done' => $towerBestFloor >= 10],
        ['key' => 'realm1',      'name' => '秘境旅人',   'desc' => '完成 1 次元素秘境',    'icon' => '💎', 'done' => $realmCleared >= 1],
        ['key' => 'ssr_all',     'name' => '四相归一',   'desc' => '集齐 H/C/O/Fe 四张 SSR 卡', 'icon' => '🧿', 'done' => $ssrOwned >= 4],
        ['key' => 'boss_kinds5', 'name' => '猎场大师',   'desc' => '讨伐过 5 种不同元素领主', 'icon' => '🏹', 'done' => $bossKinds >= 5],
        ['key' => 'alchemy25',   'name' => '炼金宗师',   'desc' => '发现 25 条炼金配方',   'icon' => '📜', 'done' => $alchemyFound >= 25],
    ];
    $earned = 0;
    foreach ($defs as $d) { if ($d['done']) $earned++; }
    return ['items' => $defs, 'earned' => $earned, 'total' => count($defs)];
}

// 近 N 天打卡日历（北京时间）
function gameIslandCheckinDays($db, int $uid, int $days = 14): array {
    $days = max(1, min(60, $days));
    $tz = new DateTimeZone('Asia/Shanghai');
    $start = (new DateTimeImmutable('today', $tz))->modify('-' . ($days - 1) . ' days');
    $rows = dbFetchAll($db, 'SELECT checkin_date FROM game_checkins WHERE user_id=? AND game_key=\'island\' AND checkin_date>=?', [$uid, $start->format('Y-m-d')]);
    $checked = [];
    foreach ($rows as $r) $checked[(string)$r['checkin_date']] = true;
    $today = (new DateTimeImmutable('today', $tz))->format('Y-m-d');
    $out = [];
    $weekday = ['一', '二', '三', '四', '五', '六', '日'];
    for ($i = 0; $i < $days; $i++) {
        $d = $start->modify('+' . $i . ' days');
        $key = $d->format('Y-m-d');
        $out[] = [
            'date' => $key,
            'label' => $d->format('m-d'),
            'weekday' => '周' . $weekday[(int)$d->format('N') - 1],
            'checked' => isset($checked[$key]),
            'is_today' => $key === $today,
        ];
    }
    return $out;
}

<?php
/**
 * 站内小游戏 · 数据结构与通用能力
 *
 * game_progress  每用户每游戏每节点每关卡一行（实时保存进度）
 * game_checkins  每日打卡（唯一约束保证一天一次，参与榜单）
 *
 * 目前承载「化学星球」：六个节点 × 三个关卡，题目由前端配置，进度/打卡/榜单走后端。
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

// ===================== 化学星球节点 =====================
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

// 连续打卡天数（含今天；今天没打卡则从昨天往前算）
function gameIslandStreak($db, int $uid): int {
    $rows = dbFetchAll($db, "SELECT checkin_date FROM game_checkins WHERE user_id=? AND game_key='island' ORDER BY checkin_date DESC LIMIT 400", [$uid]);
    if (!$rows) return 0;
    $dates = array_map(static fn($r) => (string)$r['checkin_date'], $rows);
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

// 个人星球汇总：通关关卡数、最好成绩之和、打卡次数
function gameIslandAggregate($db, int $uid): array {
    $p = dbFetchOne($db, "SELECT COUNT(*) AS cleared, COALESCE(SUM(best_score),0) AS score FROM game_progress WHERE user_id=? AND game_key='island' AND status='cleared'", [$uid]);
    $c = dbFetchOne($db, "SELECT COUNT(*) AS checkins FROM game_checkins WHERE user_id=? AND game_key='island'", [$uid]);
    return [
        'cleared' => (int)($p['cleared'] ?? 0),
        'score' => (int)($p['score'] ?? 0),
        'checkins' => (int)($c['checkins'] ?? 0),
    ];
}

// 星球榜单：先按通关数，再按最好成绩，再按打卡次数
function gameIslandLeaderboard($db, int $limit = 20): array {
    $limit = max(1, min(100, $limit));
    $rows = dbFetchAll($db, "SELECT p.user_id, u.username, u.nickname, u.avatar,
            COUNT(*) AS cleared,
            COALESCE(SUM(p.best_score),0) AS score,
            (SELECT COUNT(*) FROM game_checkins c WHERE c.user_id=p.user_id AND c.game_key='island') AS checkins
        FROM game_progress p JOIN users u ON u.id=p.user_id
        WHERE p.game_key='island' AND p.status='cleared'
        GROUP BY p.user_id
        ORDER BY cleared DESC, score DESC, checkins DESC, p.user_id ASC
        LIMIT ?", [$limit]);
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

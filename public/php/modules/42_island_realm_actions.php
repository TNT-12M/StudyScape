<?php
/**
 * 化学小岛 · 第 11 轮：元素秘境「3D 晶洞共鸣」
 *
 * 玩法：服务端从炼金工坊的「化合物」里抽取 5 个目标物质（如 H₂SO₄ / Ca(OH)₂ / Fe₃O₄），
 * 玩家在 3D 晶洞里点击元素水晶，按化学式的原子个数收集元素（顺序不限、计数必须恰好相等），
 * 合成成功即过关。全程只有「元素符号 + 化学式」，不泄露原子答案。
 *
 * 服务端权威：
 * - game_island_realm_start   生成战局 token 与 5 个目标快照（30 分钟有效；同用户新开局作废旧局）
 * - game_island_realm_submit  校验每个已提交目标的元素计数是否与化学式一致、按提交顺序重算连击，
 *                             统一算分（服务端公式）→ 更新排行榜 → 首次达标发每日奖励（台账防重）
 * - game_island_realm_bootstrap / game_island_realm_leaderboard  只读：元素表、规则、奖励、我的最佳、榜单
 *
 * 数据表（迁移 v58，见 core/19_games.php）：game_island_realm_runs / game_island_realm_scores
 */

function islandRealmActionHandles(string $action): bool {
    return in_array($action, [
        'game_island_realm_bootstrap', 'game_island_realm_start',
        'game_island_realm_submit', 'game_island_realm_leaderboard', 'game_island_realm_abandon',
    ], true);
}

function islandRealmTargetCount(): int { return 5; }
function islandRealmTimeLimitMs(): int { return 120000; }
function islandRealmThreshold(): int { return 60; }
function islandRealmDailyReward(): array { return ['dust' => 15, 'essence' => 8]; }

/** 得分公式（纯函数）：每个合成正确目标 +20；5 个全对再加时间奖励（每 4 秒扣 1 分，最多 +20）；最高连击 ×2 */
function islandRealmScore(int $correct, int $elapsedMs, int $maxCombo): int {
    $correct = max(0, min(islandRealmTargetCount(), $correct));
    $combo = max(0, min(islandRealmTargetCount(), $maxCombo));
    $base = $correct * 20;
    $speed = $correct >= islandRealmTargetCount() ? max(0, 20 - intdiv(max(0, $elapsedMs), 4000)) : 0;
    return $base + $speed + $combo * 2;
}

function islandRealmRulesText(): array {
    return [
        '在 3D 晶洞中点击元素水晶，为当前目标物质收集原子',
        '顺序不限，但各元素个数必须与化学式完全一致（如 H₂SO₄ = H×2 + S×1 + O×4）',
        '点错（某种元素超出目标个数）会打断连击并扣 2 秒',
        '一轮 5 个目标、总时限 120 秒；5 个全对还可拿满额速度奖励',
        '得分 = 每个 +20 + 连击×2 + 全对速度奖励；达到 60 分即通关',
    ];
}

function islandRealmTodayRewardState($db, int $uid): array {
    $today = platformChinaDate();
    $claimKey = 'realm_daily_' . $today;
    $row = dbFetchOne($db, 'SELECT 1 AS x FROM game_island_claims WHERE user_id=? AND claim_key=?', [$uid, $claimKey]);
    return ['claimed' => (bool)$row, 'claim_key' => $claimKey, 'reward' => islandRealmDailyReward()];
}

function islandRealmBoardRows($db, int $uid, string $range = 'all', int $limit = 20): array {
    $where = $range === 'week' ? "WHERE s.updated_at >= datetime('now','-7 days')" : '';
    $rows = dbFetchAll($db,
        "SELECT s.user_id, s.best_score, s.best_combo, s.best_time_ms, s.total_solved, s.total_runs, s.cleared_runs,
                COALESCE(NULLIF(u.nickname, ''), u.username, '无名岛主') AS name, u.avatar
         FROM game_island_realm_scores s LEFT JOIN users u ON u.id = s.user_id
         $where
         ORDER BY s.best_score DESC, CASE WHEN s.best_time_ms > 0 THEN s.best_time_ms ELSE 999999999 END ASC,
                  s.total_solved DESC, s.updated_at ASC
         LIMIT " . max(1, min(100, $limit)));
    $out = [];
    foreach ($rows as $i => $r) {
        $out[] = [
            'rank' => $i + 1,
            'user_id' => (int)$r['user_id'],
            'name' => (string)$r['name'],
            'avatar' => (string)($r['avatar'] ?? ''),
            'best_score' => (int)$r['best_score'],
            'best_combo' => (int)$r['best_combo'],
            'best_time_ms' => (int)$r['best_time_ms'],
            'total_solved' => (int)$r['total_solved'],
            'total_runs' => (int)$r['total_runs'],
            'cleared_runs' => (int)$r['cleared_runs'],
            'is_me' => (int)$r['user_id'] === $uid,
        ];
    }
    return $out;
}

function islandRealmMyRank($db, int $uid): int {
    $mine = dbFetchOne($db, 'SELECT best_score, best_time_ms, total_solved FROM game_island_realm_scores WHERE user_id=?', [$uid]);
    if (!$mine) return 0;
    $time = (int)$mine['best_time_ms'] > 0 ? (int)$mine['best_time_ms'] : 999999999;
    $row = dbFetchOne($db,
        "SELECT COUNT(*) AS c FROM game_island_realm_scores s
         WHERE s.best_score > ? OR (s.best_score = ? AND (CASE WHEN s.best_time_ms > 0 THEN s.best_time_ms ELSE 999999999 END) < ?)
            OR (s.best_score = ? AND (CASE WHEN s.best_time_ms > 0 THEN s.best_time_ms ELSE 999999999 END) = ? AND s.total_solved > ?)",
        [(int)$mine['best_score'], (int)$mine['best_score'], $time, (int)$mine['best_score'], $time, (int)$mine['total_solved']]);
    return (int)($row['c'] ?? 0) + 1;
}

function islandRealmBestOf($db, int $uid): array {
    $row = dbFetchOne($db, 'SELECT best_score, best_combo, best_time_ms, total_solved, total_runs, cleared_runs FROM game_island_realm_scores WHERE user_id=?', [$uid]);
    if (!$row) return ['best_score' => 0, 'best_combo' => 0, 'best_time_ms' => 0, 'total_solved' => 0, 'total_runs' => 0, 'cleared_runs' => 0];
    return [
        'best_score' => (int)$row['best_score'], 'best_combo' => (int)$row['best_combo'], 'best_time_ms' => (int)$row['best_time_ms'],
        'total_solved' => (int)$row['total_solved'], 'total_runs' => (int)$row['total_runs'], 'cleared_runs' => (int)$row['cleared_runs'],
    ];
}

function islandRealmBootstrapPayload($db, int $uid): array {
    $rewardState = islandRealmTodayRewardState($db, $uid);
    return [
        'elements' => islandPlusRealmElements(),
        'targets_count' => islandRealmTargetCount(),
        'time_limit_ms' => islandRealmTimeLimitMs(),
        'threshold' => islandRealmThreshold(),
        'rules' => islandRealmRulesText(),
        'reward' => [
            'dust' => $rewardState['reward']['dust'], 'essence' => $rewardState['reward']['essence'],
            'claimed_today' => $rewardState['claimed'], 'daily_available' => !$rewardState['claimed'],
        ],
        'best' => islandRealmBestOf($db, $uid),
        'my_rank' => islandRealmMyRank($db, $uid),
        'leaderboard' => islandRealmBoardRows($db, $uid, 'all', 10),
    ];
}

function islandPlusHandleRealmBootstrap($db, int $uid): void {
    jsonOut(true, '', islandRealmBootstrapPayload($db, $uid));
}

function islandPlusHandleRealmLeaderboard($db, int $uid): void {
    $range = (string)platformReq('range', 'all');
    if (!in_array($range, ['all', 'week'], true)) $range = 'all';
    jsonOut(true, '', [
        'range' => $range,
        'leaderboard' => islandRealmBoardRows($db, $uid, $range, 20),
        'my_rank' => islandRealmMyRank($db, $uid),
        'best' => islandRealmBestOf($db, $uid),
    ]);
}

function islandPlusHandleRealmStart($db, int $uid): void {
    if (!siteRateAllowed('game_island_realm_start_' . $uid, 30, 60)) jsonOut(false, '秘境开启过于频繁，请稍后再试');
    $pool = islandPlusRealmTargets();
    if (count($pool) < islandRealmTargetCount()) jsonOut(false, '秘境物质不足，请稍后再试');
    $ids = array_keys($pool);
    shuffle($ids);
    $ids = array_slice($ids, 0, islandRealmTargetCount());
    $targets = [];
    foreach ($ids as $id) $targets[] = $pool[$id];
    $token = bin2hex(random_bytes(24));
    dbQuery($db, "DELETE FROM game_island_realm_runs WHERE expires_at<datetime('now','-1 day')", []);
    dbQuery($db, "UPDATE game_island_realm_runs SET status='abandoned', updated_at=CURRENT_TIMESTAMP WHERE user_id=? AND status='playing'", [$uid]);
    $meta = ['started_at' => time(), 'time_limit_ms' => islandRealmTimeLimitMs()];
    dbQuery($db,
        "INSERT INTO game_island_realm_runs(token,user_id,targets,meta,status,expires_at) VALUES(?,?,?,?,'playing',datetime('now','+30 minutes'))",
        [$token, $uid, json_encode($targets, JSON_UNESCAPED_UNICODE), json_encode($meta, JSON_UNESCAPED_UNICODE)]
    );
    $publicTargets = [];
    foreach ($targets as $t) {
        // 不下发 atoms（答案）；前端只拿到名称 / 化学式 / 类别 / 原子总数
        $publicTargets[] = [
            'id' => $t['id'], 'name' => $t['name'], 'formula' => $t['formula'], 'ascii' => $t['ascii'],
            'cat' => $t['cat'], 'color' => $t['color'], 'atom_count' => $t['atom_count'],
            'fact' => $t['fact'],
        ];
    }
    jsonOut(true, '', [
        'session' => $token, 'targets' => $publicTargets,
        'targets_count' => islandRealmTargetCount(),
        'time_limit_ms' => islandRealmTimeLimitMs(),
        'started_at' => time(),
    ]);
}

/** 校验单个目标的提交计数是否与化学式完全一致（只允许正整数计数、不允许多余元素/负数/字符串注入） */
function islandRealmAnswerMatches(array $atoms, $submitted): bool {
    if (!is_array($submitted)) return false;
    $clean = [];
    foreach ($submitted as $el => $n) {
        if (!is_string($el) || !is_int($n) && !(is_string($n) && ctype_digit($n))) return false;
        $n = (int)$n;
        if ($n <= 0) return false;
        $clean[$el] = $n;
    }
    if (count($clean) !== count($atoms)) return false;
    foreach ($atoms as $el => $n) {
        if (!isset($clean[$el]) || $clean[$el] !== (int)$n) return false;
    }
    return true;
}

function islandPlusHandleRealmSubmit($db, int $uid): void {
    if (!siteRateAllowed('game_island_realm_submit_' . $uid, 30, 60)) jsonOut(false, '提交过于频繁，请稍后再试');
    $token = (string)platformReq('session');
    if ($token === '') jsonOut(false, '缺少本局会话');
    $row = dbFetchOne($db, 'SELECT * FROM game_island_realm_runs WHERE token=? AND user_id=?', [$token, $uid]);
    if (!$row) jsonOut(false, '本局不存在或已过期，请重新开启秘境');

    if ($row['status'] === 'settled') {
        $res = json_decode((string)$row['result'], true);
        if (is_array($res)) { $res['replayed'] = true; jsonOut(true, '本局已结算', $res); return; }
        jsonOut(false, '本局已结算');
    }
    if ($row['status'] !== 'playing') jsonOut(false, '本局已失效，请重新开启秘境');
    if (!empty($row['expires_at']) && strtotime($row['expires_at'] . ' UTC') < time() - 120) jsonOut(false, '本局已过期，请重新开启秘境');

    $claim = dbQuery($db, "UPDATE game_island_realm_runs SET status='settled', updated_at=CURRENT_TIMESTAMP WHERE token=? AND user_id=? AND status='playing'", [$token, $uid]);
    if ($db->changes() < 1) {
        $again = dbFetchOne($db, 'SELECT status, result FROM game_island_realm_runs WHERE token=? AND user_id=?', [$token, $uid]);
        if ($again && $again['status'] === 'settled') {
            $res = json_decode((string)$again['result'], true);
            if (is_array($res)) { $res['replayed'] = true; jsonOut(true, '本局已结算', $res); return; }
        }
        jsonOut(false, '本局已处理，请稍后查看成绩');
    }

    $targets = json_decode((string)$row['targets'], true) ?: [];
    $byId = [];
    $order = [];
    foreach ($targets as $t) { $byId[(string)$t['id']] = $t; $order[] = (string)$t['id']; }
    $answers = platformReqJson('answers');
    if (!is_array($answers)) $answers = [];
    if (count($answers) > count($order)) $answers = array_slice($answers, 0, count($order));

    $used = [];
    $correct = 0;
    $streak = 0;
    $maxCombo = 0;
    $details = [];
    foreach ($answers as $a) {
        if (!is_array($a)) continue;
        $id = (string)($a['id'] ?? '');
        if (!isset($byId[$id]) || isset($used[$id])) continue;
        $used[$id] = true;
        $ok = islandRealmAnswerMatches($byId[$id]['atoms'], $a['atoms'] ?? null);
        if ($ok) { $correct++; $streak++; $maxCombo = max($maxCombo, $streak); }
        else { $streak = 0; }
        $details[] = ['id' => $id, 'ok' => $ok];
    }

    $timeLimit = islandRealmTimeLimitMs();
    $elapsedMs = max(0, min($timeLimit + 5000, platformReqInt('elapsed_ms', $timeLimit)));
    $score = islandRealmScore($correct, $elapsedMs, $maxCombo);
    $cleared = $score >= islandRealmThreshold();
    $total = count($order);

    $reward = ['dust' => 0, 'essence' => 0, 'claimed_now' => false];
    if ($cleared) {
        $rewardState = islandRealmTodayRewardState($db, $uid);
        if (!$rewardState['claimed']) {
            $amounts = islandRealmDailyReward();
            if (islandClaimOnce($db, $uid, $rewardState['claim_key'], $amounts)) {
                $reward = ['dust' => $amounts['dust'], 'essence' => $amounts['essence'], 'claimed_now' => true];
            }
        }
    }

    $fullClear = $correct >= $total && $total > 0;
    $bestTime = $fullClear ? $elapsedMs : 0;
    dbQuery($db,
        "INSERT INTO game_island_realm_scores(user_id,best_score,best_combo,best_time_ms,total_solved,total_runs,cleared_runs,best_at)
         VALUES(?,?,?,?,?,1,?,CURRENT_TIMESTAMP)
         ON CONFLICT(user_id) DO UPDATE SET
            best_at=CASE WHEN excluded.best_score>game_island_realm_scores.best_score THEN CURRENT_TIMESTAMP ELSE game_island_realm_scores.best_at END,
            best_time_ms=CASE WHEN excluded.best_time_ms>0 AND (game_island_realm_scores.best_time_ms=0 OR excluded.best_time_ms<game_island_realm_scores.best_time_ms) THEN excluded.best_time_ms ELSE game_island_realm_scores.best_time_ms END,
            best_score=MAX(game_island_realm_scores.best_score, excluded.best_score),
            best_combo=MAX(game_island_realm_scores.best_combo, excluded.best_combo),
            total_solved=game_island_realm_scores.total_solved+excluded.total_solved,
            total_runs=game_island_realm_scores.total_runs+1,
            cleared_runs=game_island_realm_scores.cleared_runs+excluded.cleared_runs,
            updated_at=CURRENT_TIMESTAMP",
        [$uid, $score, $maxCombo, $bestTime, $correct, $cleared ? 1 : 0]
    );

    $rewardState = islandRealmTodayRewardState($db, $uid);
    $payload = [
        'score' => $score, 'correct_count' => $correct, 'total' => $total, 'answered_count' => count($details),
        'max_combo' => $maxCombo, 'elapsed_ms' => $elapsedMs, 'cleared' => $cleared, 'replayed' => false,
        'details' => $details, 'reward' => $reward,
        'reward_state' => ['claimed_today' => $rewardState['claimed'], 'dust' => $rewardState['reward']['dust'], 'essence' => $rewardState['reward']['essence']],
        'best' => islandRealmBestOf($db, $uid), 'my_rank' => islandRealmMyRank($db, $uid),
        'build' => function_exists('gameIslandBuildState') ? gameIslandBuildState($db, $uid) : null,
    ];
    dbQuery($db, 'UPDATE game_island_realm_runs SET result=?, updated_at=CURRENT_TIMESTAMP WHERE token=? AND user_id=?',
        [json_encode($payload, JSON_UNESCAPED_UNICODE), $token, $uid]);
    jsonOut(true, $cleared ? '秘境通关！' : '秘境探索结束', $payload);
}

/** 放弃进行中的秘境战局（退出本轮 / 重新开局前清理；幂等） */
function islandPlusHandleRealmAbandon($db, int $uid): void {
    $token = (string)platformReq('session');
    if ($token === '') jsonOut(false, '缺少本局会话');
    $row = dbFetchOne($db, 'SELECT status FROM game_island_realm_runs WHERE token=? AND user_id=?', [$token, $uid]);
    if (!$row) jsonOut(false, '本局不存在或已过期');
    if ($row['status'] === 'settled') jsonOut(false, '本局已结算，不能放弃');
    if ($row['status'] === 'playing') {
        dbQuery($db, "UPDATE game_island_realm_runs SET status='abandoned', updated_at=CURRENT_TIMESTAMP WHERE token=? AND user_id=? AND status='playing'", [$token, $uid]);
    }
    jsonOut(true, '已放弃本轮秘境探索', ['abandoned' => true, 'session' => $token]);
}

function islandRealmAction($db, string $action): void {
    if (!isLoggedIn()) jsonOut(false, '请先登录');
    $uid = (int)getUid();
    switch ($action) {
        case 'game_island_realm_bootstrap': islandPlusHandleRealmBootstrap($db, $uid); break;
        case 'game_island_realm_start': islandPlusHandleRealmStart($db, $uid); break;
        case 'game_island_realm_submit': islandPlusHandleRealmSubmit($db, $uid); break;
        case 'game_island_realm_leaderboard': islandPlusHandleRealmLeaderboard($db, $uid); break;
        case 'game_island_realm_abandon': islandPlusHandleRealmAbandon($db, $uid); break;
        default: jsonOut(false, '未知操作');
    }
}

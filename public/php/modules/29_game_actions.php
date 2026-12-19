<?php
/**
 * 站内小游戏 · 接口（action 前缀 game_*）
 *
 * 化学小岛：实时保存关卡进度、每日打卡、榜单。题目由前端配置，后端只存结果。
 */

function gameActionHandles(string $action): bool {
    return str_starts_with($action, 'game_');
}

function gameRequirePostForWrite(string $action): void {
    static $read = ['game_island_bootstrap', 'game_island_leaderboard', 'game_pk_questions'];
    if (in_array($action, $read, true)) return;
    if (strtoupper((string)($_SERVER['REQUEST_METHOD'] ?? 'GET')) !== 'POST') jsonOut(false, '请使用 POST');
}

function gameAction($db, string $action): void {
    gameRequirePostForWrite($action);
    switch ($action) {
        case 'game_island_bootstrap': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            $progress = dbFetchAll($db, "SELECT node_key, level, status, score, best_score, attempts, cleared_at FROM game_progress WHERE user_id=? AND game_key='island'", [$uid]);
            $map = [];
            foreach ($progress as $p) $map[(string)$p['node_key']][(int)$p['level']] = $p;
            $nodes = [];
            $prevStars = 3; // 第一站默认解锁
            foreach (gameIslandNodes() as $node) {
                $levels = [];
                $stars = 0;
                $starTotal = 0;
                for ($l = 1; $l <= 3; $l++) {
                    $row = $map[$node['key']][$l] ?? null;
                    $cleared = $row && $row['status'] === 'cleared';
                    if ($cleared) $stars++;
                    $levelStars = gameLevelStars((int)($row['best_score'] ?? 0));
                    $starTotal += $levelStars;
                    $levels[] = [
                        'level' => $l,
                        'status' => $row['status'] ?? '',
                        'best_score' => (int)($row['best_score'] ?? 0),
                        'stars' => $levelStars,
                        'attempts' => (int)($row['attempts'] ?? 0),
                        'cleared_at' => $row ? platformUtcToChina($row['cleared_at'] ?? null) : null,
                    ];
                }
                $unlocked = $prevStars >= 1;
                $nodes[] = array_merge($node, ['levels' => $levels, 'stars' => $stars, 'star_total' => $starTotal, 'unlocked' => $unlocked]);
                $prevStars = $stars;
            }
            $today = platformChinaDate();
            $checked = (bool)dbFetchOne($db, "SELECT 1 FROM game_checkins WHERE user_id=? AND game_key='island' AND checkin_date=?", [$uid, $today]);
            $aggregate = gameIslandAggregate($db, $uid);
            $recommendation = null;
            foreach ($nodes as $node) {
                if (!$node['unlocked']) continue;
                foreach ($node['levels'] as $lv) {
                    if ($lv['status'] !== 'cleared') {
                        $recommendation = ['node_key' => $node['key'], 'node_name' => $node['name'], 'level' => $lv['level']];
                        break 2;
                    }
                }
            }
            $board = gameIslandLeaderboard($db, 1000);
            $rank = 0;
            foreach ($board as $i => $row) { if ((int)$row['user_id'] === $uid) { $rank = $i + 1; break; } }
            $user = platformUser($uid);
            jsonOut(true, '', [
                'nodes' => $nodes,
                'aggregate' => $aggregate,
                'points' => (int)($user['points'] ?? 0),
                'checkin' => [
                    'checked_today' => $checked,
                    'streak' => gameIslandStreak($db, $uid),
                    'points_per_checkin' => platformSettingInt('platform.island_checkin_points', 5),
                ],
                'leaderboard' => array_slice($board, 0, 20),
                'my_rank' => $rank,
                'achievements' => gameIslandAchievements($db, $uid),
                'checkin_days' => gameIslandCheckinDays($db, $uid),
                'recommendation' => $recommendation,
            ]);
            break;
        }

        case 'game_island_leaderboard': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            $limit = max(1, min(50, platformReqInt('limit', 20)));
            $board = gameIslandLeaderboard($db, 1000);
            $rank = 0;
            foreach ($board as $i => $row) { if ((int)$row['user_id'] === $uid) { $rank = $i + 1; break; } }
            jsonOut(true, '', ['leaderboard' => array_slice($board, 0, $limit), 'my_rank' => $rank, 'aggregate' => gameIslandAggregate($db, $uid)]);
            break;
        }

        case 'game_island_save_progress': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            if (!siteRateAllowed('game_progress_' . $uid, 60, 60)) jsonOut(false, '操作过于频繁');
            $nodeKey = platformReq('node_key');
            $node = gameIslandNodeByKey($nodeKey);
            if (!$node) jsonOut(false, '关卡不存在');
            $level = max(1, min(3, platformReqInt('level', 1)));
            $status = platformReq('status') === 'cleared' ? 'cleared' : 'playing';
            $score = max(0, min(100, platformReqInt('score', 0)));

            // 解锁校验：上一站至少通过 1 关
            $nodes = gameIslandNodes();
            $index = 0;
            foreach ($nodes as $i => $n) { if ($n['key'] === $nodeKey) { $index = $i; break; } }
            if ($index > 0) {
                $prevKey = $nodes[$index - 1]['key'];
                $prevCleared = (int)(dbFetchOne($db, "SELECT COUNT(*) AS c FROM game_progress WHERE user_id=? AND game_key='island' AND node_key=? AND status='cleared'", [$uid, $prevKey])['c'] ?? 0);
                if ($prevCleared < 1) jsonOut(false, '请先完成上一站至少一个关卡');
            }

            $clearedAt = $status === 'cleared' ? platformNowUtc() : null;
            dbQuery($db, "INSERT INTO game_progress(user_id, game_key, node_key, level, status, score, best_score, attempts, cleared_at)
                VALUES(?, 'island', ?, ?, ?, ?, ?, 1, ?)
                ON CONFLICT(user_id, game_key, node_key, level) DO UPDATE SET
                    status=CASE WHEN excluded.status='cleared' THEN 'cleared' ELSE game_progress.status END,
                    score=excluded.score,
                    best_score=MAX(game_progress.best_score, excluded.best_score),
                    attempts=game_progress.attempts + CASE WHEN excluded.status='cleared' AND game_progress.status<>'cleared' THEN 1 ELSE 0 END,
                    cleared_at=COALESCE(game_progress.cleared_at, excluded.cleared_at),
                    updated_at=CURRENT_TIMESTAMP",
                [$uid, $nodeKey, $level, $status, $score, $score, $clearedAt]);
            if ($status === 'cleared') platformStatsBump('game_island_cleared');
            $row = dbFetchOne($db, "SELECT * FROM game_progress WHERE user_id=? AND game_key='island' AND node_key=? AND level=?", [$uid, $nodeKey, $level]);
            $row['cleared_at'] = platformUtcToChina($row['cleared_at'] ?? null);
            jsonOut(true, $status === 'cleared' ? '关卡通过' : '进度已保存', [
                'progress' => $row,
                'aggregate' => gameIslandAggregate($db, $uid),
            ]);
            break;
        }

        case 'game_island_checkin': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            if (!siteRateAllowed('game_checkin_' . $uid, 10, 60)) jsonOut(false, '操作过于频繁');
            $today = platformChinaDate();
            if (dbFetchOne($db, "SELECT 1 FROM game_checkins WHERE user_id=? AND game_key='island' AND checkin_date=?", [$uid, $today])) {
                jsonOut(false, '今天已经打过卡了，明天再来');
            }
            $points = max(0, platformSettingInt('platform.island_checkin_points', 5));
            try {
                dbQuery($db, "INSERT INTO game_checkins(user_id, game_key, checkin_date, points_awarded) VALUES(?, 'island', ?, ?)", [$uid, $today, $points]);
            } catch (Throwable $e) {
                jsonOut(false, '今天已经打过卡了，明天再来');
            }
            $balance = (int)(platformUser($uid)['points'] ?? 0);
            if ($points > 0) {
                try {
                    $change = platformPointChange($uid, $points, '化学小岛每日打卡', 'game_checkin', 'game_checkin', 0, $uid);
                    $balance = $change['balance'];
                } catch (Throwable $e) {
                    error_log('island checkin points failed: ' . $e->getMessage());
                }
            }
            platformStatsBump('game_island_checkin');
            jsonOut(true, "打卡成功，获得 {$points} 积分", [
                'checked_today' => true,
                'points_awarded' => $points,
                'points' => $balance,
                'streak' => gameIslandStreak($db, $uid),
                'aggregate' => gameIslandAggregate($db, $uid),
            ]);
            break;
        }

        case 'game_pk_questions': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            if (!siteRateAllowed('game_pk_questions_' . $uid, 20, 60)) jsonOut(false, '取题过于频繁，请稍后再试');
            $subject = platformReq('subject');
            $level = validateEducationLevel(platformReq('education_level', 'junior'));
            $difficulty = platformReqInt('difficulty', 0);
            $count = max(1, min(30, platformReqInt('count', 10)));
            $where = ["question_type='single'", "options IS NOT NULL", "options<>''", 'education_level=?'];
            $args = [$level];
            if ($subject !== '') { $where[] = 'subject=?'; $args[] = $subject; }
            if ($difficulty >= 1 && $difficulty <= 3) { $where[] = 'difficulty=?'; $args[] = $difficulty; }
            $args[] = $count;
            $rows = dbFetchAll($db, 'SELECT id, subject, content, options, correct_answer, difficulty FROM questions WHERE ' . implode(' AND ', $where) . ' ORDER BY RANDOM() LIMIT ?', $args);
            $items = [];
            foreach ($rows as $row) {
                $options = json_decode((string)$row['options'], true);
                if (!is_array($options) || count($options) < 2) continue;
                $options = array_values(array_map(static fn($o) => (string)$o, array_slice($options, 0, 6)));
                $answer = gamePkAnswerIndex($options, (string)$row['correct_answer']);
                if ($answer < 0) continue;
                $items[] = [
                    'subject' => (string)$row['subject'],
                    'difficulty' => (int)$row['difficulty'],
                    'content' => (string)$row['content'],
                    'options' => $options,
                    'answer' => $answer,
                ];
            }
            if (!$items) jsonOut(false, '题库里暂时没有可用的单选题');
            jsonOut(true, '', ['items' => $items, 'count' => count($items), 'source' => 'StudyScape 题库']);
            break;
        }

        default:
            jsonOut(false, '未知操作');
    }
}

// 把题库的 correct_answer 映射成选项下标；无法判断时返回 -1
function gamePkAnswerIndex(array $options, string $answer): int {
    $answer = trim($answer);
    if ($answer === '') return -1;
    $count = count($options);
    if (preg_match('/^([A-Fa-f])$/', $answer, $m)) {
        $i = ord(strtoupper($m[1])) - 65;
        return $i >= 0 && $i < $count ? $i : -1;
    }
    if (preg_match('/^([A-Fa-f])\s*[.、)）:：]/u', $answer, $m)) {
        $i = ord(strtoupper($m[1])) - 65;
        if ($i >= 0 && $i < $count) return $i;
    }
    $needle = mb_strtolower(trim(preg_replace('/^\s*[A-Fa-f]\s*[.、)）:：]\s*/u', '', $answer) ?? $answer), 'UTF-8');
    if ($needle === '') return -1;
    foreach ($options as $i => $opt) {
        $text = mb_strtolower(trim(preg_replace('/^\s*[A-Fa-f]\s*[.、)）:：]\s*/u', '', (string)$opt) ?? (string)$opt), 'UTF-8');
        if ($text === $needle || ($text !== '' && str_contains($text, $needle))) return $i;
    }
    return -1;
}

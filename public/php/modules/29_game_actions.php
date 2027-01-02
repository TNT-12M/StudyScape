<?php
/**
 * 站内小游戏 · 接口（action 前缀 game_*）
 *
 * 化学小岛：实时保存关卡进度、每日打卡、榜单；关卡优先从题库取题并由服务端判题
 * （game_island_questions / game_island_answer / game_island_power），题库不可用时前端降级本地题池。
 */

function gameActionHandles(string $action): bool {
    return str_starts_with($action, 'game_');
}

function gameRequirePostForWrite(string $action): void {
    static $read = ['game_island_bootstrap', 'game_island_leaderboard', 'game_island_daily_bootstrap', 'game_island_daily_leaderboard', 'game_island_questions', 'game_island_wrong_list', 'game_pk_questions', 'game_pk_stats', 'game_pk_challenge_get', 'game_island_cards_bootstrap', 'game_island_pull_history', 'game_island_alchemy_bootstrap', 'game_island_boss_bootstrap', 'game_island_boss_leaderboard', 'game_island_visit', 'game_island_quests', 'game_island_runs_active', 'game_island_realm_bootstrap', 'game_island_realm_leaderboard', 'game_island_tower_leaderboard'];
    if (in_array($action, $read, true)) return;
    if (strtoupper((string)($_SERVER['REQUEST_METHOD'] ?? 'GET')) !== 'POST') jsonOut(false, '请使用 POST');
}

function gameAction($db, string $action): void {
    gameRequirePostForWrite($action);
    // 化学小岛 3.0（元素祈愿/炼金工坊/领主讨伐/好友互访/权威结算）由独立模块分发，不进入下方既有 switch
    if (function_exists('islandPlusActionHandles') && islandPlusActionHandles($action)) {
        islandPlusAction($db, $action);
        return;
    }
    // 第 11 轮：元素秘境（3D 晶洞共鸣）独立模块分发
    if (function_exists('islandRealmActionHandles') && islandRealmActionHandles($action)) {
        islandRealmAction($db, $action);
        return;
    }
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
                    $lvStars = 0;
                    if ($row) {
                        $lvStars = (int)($row['stars'] ?? 0);
                        if ($cleared && $lvStars <= 0) $lvStars = max(1, gameIslandStarsForScore((int)($row['best_score'] ?? 0)));
                    }
                    if (!$cleared) $lvStars = 0;
                    $starTotal += $lvStars;
                    $levels[] = [
                        'level' => $l,
                        'status' => $row['status'] ?? '',
                        'best_score' => (int)($row['best_score'] ?? 0),
                        'stars' => $lvStars,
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
                'build' => gameIslandBuildState($db, $uid),
                'tower' => gameIslandTowerState($db, $uid),
                'daily' => [
                    'today' => $today,
                    'record' => dbFetchOne($db, 'SELECT challenge_date, score, best_score, attempts, points_awarded FROM game_island_daily WHERE user_id=? AND challenge_date=?', [$uid, $today]),
                    'streak' => gameIslandDailyStreak($db, $uid),
                ],
                'quests' => function_exists('islandPlusQuestsPayload') ? islandPlusQuestsPayload($db, $uid) : null,
            ]);
            break;
        }

        case 'game_island_questions': {
            // 小岛取题（服务端权威战局，不下发答案）：mode=level 关卡 / daily 每日试炼 / boss 元素领主 / tower 题塔挑战
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            if (!siteRateAllowed('game_island_questions_' . $uid, 20, 60)) jsonOut(false, '取题过于频繁，请稍后再试');
            $mode = trim((string)platformReq('mode', 'level'));
            if (!in_array($mode, ['level', 'daily', 'boss', 'tower'], true)) $mode = 'level';
            $nodeKey = $mode === 'level' ? trim((string)platformReq('node', '')) : '';
            $level = $mode === 'level' ? max(1, min(3, platformReqInt('level', 1))) : 1;
            // 题塔固定 20 层大题包（服务端权威，忽略客户端传参），其余模式沿用原有数量上限
            $count = $mode === 'tower' ? 20 : max(3, min(10, platformReqInt('count', $mode === 'boss' ? 10 : 5)));
            $bossId = '';

            if ($mode === 'level') {
                if (!gameIslandNodeByKey($nodeKey)) jsonOut(false, '站点不存在');
                // 解锁校验：上一站至少通过 1 关（第一站默认解锁）
                $nodeList = gameIslandNodes();
                $nodeIndex = 0;
                foreach ($nodeList as $i => $n) { if ($n['key'] === $nodeKey) { $nodeIndex = $i; break; } }
                if ($nodeIndex > 0) {
                    $prevKey = $nodeList[$nodeIndex - 1]['key'];
                    $prevCleared = (int)(dbFetchOne($db, "SELECT COUNT(*) AS c FROM game_progress WHERE user_id=? AND game_key='island' AND node_key=? AND status='cleared'", [$uid, $prevKey])['c'] ?? 0);
                    if ($prevCleared < 1) jsonOut(false, '请先完成上一站至少一个关卡');
                }
                // 关卡越难取题难度越高：level1→难度 1-2，level2→2-3，level3→3（题量不足自动放宽）
                $pick = gameIslandPickQuestions($db, gameIslandNodeKeywords($nodeKey), $level, $count);
                if (!$pick['items']) jsonOut(false, '题库暂时没有匹配的题目，稍后再试或使用本地题目');
            }
            elseif ($mode === 'daily') {
                $pick = gameIslandPickDailyQuestions($db, $count, platformChinaDate());
                if (!$pick['items']) jsonOut(false, '题库暂时没有可用的每日试炼题，请稍后再试');
            }
            elseif ($mode === 'tower') {
                // 题塔：全岛化学题池混编 20 题，按难度升序排成「越爬越难」的递进题包
                $pick = gameIslandPickQuestions($db, [], [1, 2, 3], 20);
                if (!$pick['items']) jsonOut(false, '题库暂时没有可用的题塔题目，请稍后再试');
                $items = $pick['items'];
                usort($items, static fn($a, $b) => (int)$a['difficulty'] <=> (int)$b['difficulty']);
                $reItems = [];
                $reAnswers = [];
                foreach ($items as $i => $it) {
                    $oldKey = (string)$it['question_id'];
                    $it['question_id'] = $i;
                    $reItems[] = $it;
                    $reAnswers[(string)$i] = $pick['answers'][$oldKey];
                }
                $pick = ['items' => $reItems, 'answers' => $reAnswers, 'source' => 'StudyScape 题库 · 题塔挑战'];
            }
            else {
                $boss = islandPlusTodayBoss(platformChinaDate());
                $bossId = (string)$boss['id'];
                $pick = gameIslandPickQuestions($db, [], [1, 2, 3], $count);
                if (!$pick['items']) jsonOut(false, '题库暂时没有可用的领主挑战题，请稍后再试');
                $today = platformChinaDate();
                gameIslandBossEnsureDaily($db, $uid, $today, $boss);
                dbQuery($db, 'UPDATE game_island_boss_daily SET attempts=attempts+1, updated_at=CURRENT_TIMESTAMP WHERE user_id=? AND boss_date=?', [$uid, $today]);
            }

            // 同目标新开局自动作废旧的未完成战局（只有成功抽到题后才作废，避免取题失败误伤旧局），保证每个目标最多 1 局可续玩
            dbQuery($db, "UPDATE game_island_runs SET status='abandoned', updated_at=CURRENT_TIMESTAMP WHERE user_id=? AND status='playing' AND mode=? AND node_key=? AND level=? AND boss_id=?",
                [$uid, $mode, $nodeKey, $level, $bossId]);
            $created = gameIslandRunCreate($db, $uid, $mode, $nodeKey, $level, $bossId, $pick);
            jsonOut(true, '', [
                'session' => $created['token'], 'run_token' => $created['token'], 'mode' => $mode,
                'items' => $pick['items'], 'count' => count($pick['items']), 'source' => $pick['source'],
                'state' => $created['state'],
                'combat' => $created['combat'] ?? null,
                'boss_skills' => $created['boss_skills'] ?? [],
            ]);
            break;
        }

        case 'game_island_answer': {
            // 小岛服务端判题：优先走小岛专属战局表（记录爱心/连击/伤害，幂等回放）；旧 PK 会话 token 兼容保留
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            if (!siteRateAllowed('game_island_answer_' . $uid, 120, 60)) jsonOut(false, '作答过于频繁');
            $token = platformReq('session');
            $questionId = platformReqInt('question_id', -1);
            $picked = platformReqInt('answer', -1);
            $runRow = function_exists('gameIslandRunRow') ? gameIslandRunRow($db, $uid, (string)$token) : null;
            if ($runRow) {
                $resp = gameIslandRunAnswer($db, $uid, $runRow, $questionId, $picked, platformReqInt('elapsed_ms', 0));
                jsonOut(true, '', $resp);
            }
            $session = dbFetchOne($db, 'SELECT questions,answered FROM game_pk_sessions WHERE token=? AND user_id=? AND expires_at>=CURRENT_TIMESTAMP', [$token, $uid]);
            if (!$session) jsonOut(false, '本局已过期，请重新开始');
            $questions = json_decode((string)$session['questions'], true) ?: [];
            $key = (string)$questionId;
            if (!isset($questions[$key])) jsonOut(false, '题目不存在');
            $answered = json_decode((string)$session['answered'], true) ?: [];
            $attempts = is_array($answered[$key] ?? null) ? $answered[$key] : [];
            if (array_key_exists('0', $attempts)) {
                // 幂等重试：网络抖动未收到响应时客户端可安全重发，直接回放上次判题结果，不重复落库
                jsonOut(true, '', [
                    'correct' => ((int)$attempts['0']) === (int)$questions[$key]['answer'],
                    'answer' => (int)$questions[$key]['answer'],
                    'explanation' => (string)($questions[$key]['explanation'] ?? ''),
                    'replayed' => true,
                ]);
            }
            $attempts['0'] = $picked;
            $answered[$key] = $attempts;
            dbQuery($db, 'UPDATE game_pk_sessions SET answered=? WHERE token=? AND user_id=?', [json_encode($answered), $token, $uid]);
            // 本题已判过分且不可再答：判题后回传正确答案与解析，供前端高亮、回顾与错题本收录
            jsonOut(true, '', [
                'correct' => $picked === (int)$questions[$key]['answer'],
                'answer' => (int)$questions[$key]['answer'],
                'explanation' => (string)($questions[$key]['explanation'] ?? ''),
            ]);
            break;
        }

        case 'game_island_power':
        case 'game_pk_power': {
            // 小岛题库题道具：答案不下发前端，由服务端校验并扣减次数（排除两项/护心盾/换一题）；旧 PK 会话 token 兼容保留
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            if (!siteRateAllowed('game_power_' . $uid, 60, 60)) jsonOut(false, '操作过于频繁');
            $power = (string)platformReq('power');
            $token = (string)platformReq('session');
            if ($action === 'game_island_power' && function_exists('gameIslandRunRow') && ($runRow = gameIslandRunRow($db, $uid, $token))) {
                if (!in_array($power, ['eliminate', 'shield', 'swap'], true)) jsonOut(false, '不支持的道具');
                $resp = gameIslandRunPower($db, $uid, $runRow, $power);
                jsonOut(true, '', $resp);
            }
            if ($power !== 'eliminate') jsonOut(false, '不支持的道具');
            [$ok, $msg, $data] = gameSessionEliminate($db, $uid, $token, platformReqInt('question_id', -1));
            jsonOut($ok, $msg, $data);
            break;
        }

        case 'game_island_wrong_list': {
            // 错题本云端列表：与浏览器本地错题本合并使用（本地缓存优先，离线也能用）
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            $rows = dbFetchAll($db, 'SELECT payload FROM game_island_wrong_book WHERE user_id=? ORDER BY updated_at DESC, id DESC LIMIT 200', [$uid]);
            $items = [];
            foreach ($rows as $r) {
                $item = json_decode((string)$r['payload'], true);
                if (is_array($item) && isset($item['content'], $item['options'], $item['answer'])) $items[] = $item;
            }
            jsonOut(true, '', ['items' => array_reverse($items), 'count' => count($items)]);
            break;
        }

        case 'game_island_wrong_add': {
            // 批量补传 / 新增错题（最多 50 题一次），每人保留最近 200 题
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            if (!siteRateAllowed('game_wrong_add_' . $uid, 60, 60)) jsonOut(false, '操作过于频繁');
            $items = platformReqJson('items');
            if (!is_array($items)) $items = [];
            $items = array_slice($items, 0, 50);
            $saved = 0;
            foreach ($items as $raw) {
                $item = gameWrongSanitize($raw);
                if (!$item) continue;
                $json = json_encode($item, JSON_UNESCAPED_UNICODE);
                if ($json === false) continue;
                dbQuery($db, "INSERT INTO game_island_wrong_book(user_id, content_key, payload) VALUES(?,?,?)
                    ON CONFLICT(user_id, content_key) DO UPDATE SET payload=excluded.payload, updated_at=CURRENT_TIMESTAMP",
                    [$uid, md5($item['content']), $json]);
                $saved++;
            }
            dbQuery($db, 'DELETE FROM game_island_wrong_book WHERE user_id=? AND id NOT IN (SELECT id FROM game_island_wrong_book WHERE user_id=? ORDER BY updated_at DESC, id DESC LIMIT 200)', [$uid, $uid]);
            $count = (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM game_island_wrong_book WHERE user_id=?', [$uid])['c'] ?? 0);
            jsonOut(true, '', ['saved' => $saved, 'count' => $count]);
            break;
        }

        case 'game_island_wrong_remove': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            if (!siteRateAllowed('game_wrong_remove_' . $uid, 120, 60)) jsonOut(false, '操作过于频繁');
            $content = trim((string)platformReq('content'));
            if ($content === '') jsonOut(false, '缺少题目内容');
            dbQuery($db, 'DELETE FROM game_island_wrong_book WHERE user_id=? AND content_key=?', [$uid, md5($content)]);
            $count = (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM game_island_wrong_book WHERE user_id=?', [$uid])['c'] ?? 0);
            jsonOut(true, '', ['count' => $count]);
            break;
        }

        case 'game_island_wrong_clear': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            if (!siteRateAllowed('game_wrong_clear_' . $uid, 10, 60)) jsonOut(false, '操作过于频繁');
            dbQuery($db, 'DELETE FROM game_island_wrong_book WHERE user_id=?', [$uid]);
            jsonOut(true, '', ['count' => 0]);
            break;
        }

        case 'game_island_leaderboard': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            $limit = max(1, min(50, platformReqInt('limit', 20)));
            $range = platformReq('range') === 'week' ? 'week' : 'all';
            $board = gameIslandLeaderboard($db, 1000, $range);
            $rank = 0;
            foreach ($board as $i => $row) { if ((int)$row['user_id'] === $uid) { $rank = $i + 1; break; } }
            jsonOut(true, '', ['leaderboard' => array_slice($board, 0, $limit), 'my_rank' => $rank, 'range' => $range, 'aggregate' => gameIslandAggregate($db, $uid)]);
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
            $prevRow = dbFetchOne($db, "SELECT status FROM game_progress WHERE user_id=? AND game_key='island' AND node_key=? AND level=?", [$uid, $nodeKey, $level]);
            $firstClear = $status === 'cleared' && (!$prevRow || $prevRow['status'] !== 'cleared');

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
            // attempts 只在一局结算（completed=1）时递增；每题的心跳上报（completed=0）不计次数。
            // 兼容未传 completed 的旧客户端：退化为「通关时记 1 次」的旧口径。
            $completedRaw = $_POST['completed'] ?? $_GET['completed'] ?? null;
            if ($completedRaw !== null && $completedRaw !== '') {
                $attemptInc = (int)$completedRaw === 1 ? 1 : 0;
            } else {
                $attemptInc = $status === 'cleared' ? 1 : 0;
            }
            $starsVal = $status === 'cleared' ? gameIslandStarsForScore($score) : 0;
            dbQuery($db, "INSERT INTO game_progress(user_id, game_key, node_key, level, status, score, best_score, stars, attempts, cleared_at)
                VALUES(?, 'island', ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(user_id, game_key, node_key, level) DO UPDATE SET
                    status=CASE WHEN excluded.status='cleared' THEN 'cleared' ELSE game_progress.status END,
                    score=excluded.score,
                    best_score=MAX(game_progress.best_score, excluded.best_score),
                    stars=MAX(game_progress.stars, excluded.stars),
                    attempts=game_progress.attempts + ?,
                    cleared_at=COALESCE(game_progress.cleared_at, excluded.cleared_at),
                    updated_at=CURRENT_TIMESTAMP",
                [$uid, $nodeKey, $level, $status, $score, $score, $starsVal, $attemptInc, $clearedAt, $attemptInc]);
            if ($status === 'cleared') platformStatsBump('game_island_cleared');
            $row = dbFetchOne($db, "SELECT * FROM game_progress WHERE user_id=? AND game_key='island' AND node_key=? AND level=?", [$uid, $nodeKey, $level]);
            $row['cleared_at'] = platformUtcToChina($row['cleared_at'] ?? null);
            $dustAwarded = 0;
            $siteBuilt = false;
            if ($firstClear) {
                // 首次通关：+10 星尘；并自动建成该站点的 Lv1 建筑（仅首次）
                gameIslandStateEnsure($db, $uid);
                $built = dbFetchOne($db, 'SELECT level FROM game_island_buildings WHERE user_id=? AND node_key=?', [$uid, $nodeKey]);
                if (!$built) {
                    dbQuery($db, 'INSERT OR IGNORE INTO game_island_buildings(user_id, node_key, level, last_harvest_at) VALUES(?, ?, 1, CURRENT_TIMESTAMP)', [$uid, $nodeKey]);
                    $siteBuilt = true;
                }
                $dustAwarded = gameIslandBonusDust(gameIslandFirstClearDust(), gameIslandDustBonusPercent($db, $uid));
                gameIslandAddDust($db, $uid, $dustAwarded);
            }
            jsonOut(true, $status === 'cleared' ? '关卡通过' : '进度已保存', [
                'progress' => $row,
                'aggregate' => gameIslandAggregate($db, $uid),
                'dust_awarded' => $dustAwarded,
                'site_built' => $siteBuilt,
                'build' => gameIslandBuildState($db, $uid),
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
                    $change = platformPointChange($uid, $points, '化学星球每日打卡', 'game_checkin', 'game_checkin', 0, $uid);
                    $balance = $change['balance'];
                } catch (Throwable $e) {
                    error_log('island checkin points failed: ' . $e->getMessage());
                }
            }
            platformStatsBump('game_island_checkin');
            $dustAwarded = gameIslandBonusDust(gameIslandCheckinDust(), gameIslandDustBonusPercent($db, $uid));
            gameIslandAddDust($db, $uid, $dustAwarded);
            if (function_exists('islandQuestRecordActivity')) islandQuestRecordActivity($db, $uid, 'checkin');
            jsonOut(true, "打卡成功，获得 {$points} 积分", [
                'checked_today' => true,
                'points_awarded' => $points,
                'points' => $balance,
                'streak' => gameIslandStreak($db, $uid),
                'aggregate' => gameIslandAggregate($db, $uid),
                'dust_awarded' => $dustAwarded,
                'build' => gameIslandBuildState($db, $uid),
            ]);
            break;
        }

        case 'game_island_build_upgrade': {
            // 岛屿建设：用星尘升级站点建筑（target=node_key）或研究基地（target=base）
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            if (!siteRateAllowed('game_build_upgrade_' . $uid, 30, 60)) jsonOut(false, '操作过于频繁，请稍后再试');
            $target = trim((string)platformReq('target'));
            gameIslandStateEnsure($db, $uid);
            if ($target === 'base') {
                $state = dbFetchOne($db, 'SELECT dust, base_level FROM game_island_state WHERE user_id=?', [$uid]) ?: [];
                $level = (int)($state['base_level'] ?? 1);
                $max = gameIslandBaseMaxLevel();
                if ($level >= $max) jsonOut(false, '研究基地已经满级');
                $costs = gameIslandBaseCosts();
                $cost = (int)($costs[$level + 1] ?? 0);
                if ((int)($state['dust'] ?? 0) < $cost) jsonOut(false, '星尘不足，升级需要 ' . $cost . ' 星尘');
                dbQuery($db, 'UPDATE game_island_state SET dust=dust-?, base_level=base_level+1, updated_at=CURRENT_TIMESTAMP WHERE user_id=? AND dust>=? AND base_level=?', [$cost, $uid, $cost, $level]);
                if ($db->changes() < 1) jsonOut(false, '星尘不足或状态已变化，请刷新后重试');
                if (function_exists('islandQuestRecordActivity')) islandQuestRecordActivity($db, $uid, 'build');
                jsonOut(true, '研究基地升到 Lv.' . ($level + 1) . '，全岛星尘产出 +' . ($level * 10) . '%', [
                    'target' => 'base',
                    'level' => $level + 1,
                    'cost' => $cost,
                    'build' => gameIslandBuildState($db, $uid),
                ]);
            }
            $node = gameIslandNodeByKey($target);
            if (!$node) jsonOut(false, '站点不存在');
            gameIslandSyncBuildings($db, $uid);
            $row = dbFetchOne($db, 'SELECT level FROM game_island_buildings WHERE user_id=? AND node_key=?', [$uid, $target]) ?: [];
            $level = (int)($row['level'] ?? 0);
            if ($level <= 0) jsonOut(false, '先通关本站任意一关，建成站点后才能升级');
            $costs = gameIslandBuildCosts();
            if (!isset($costs[$level + 1])) jsonOut(false, '这处站点已经满级');
            $cost = (int)$costs[$level + 1];
            $dust = (int)(dbFetchOne($db, 'SELECT dust FROM game_island_state WHERE user_id=?', [$uid])['dust'] ?? 0);
            if ($dust < $cost) jsonOut(false, '星尘不足，升级需要 ' . $cost . ' 星尘');
            dbQuery($db, 'UPDATE game_island_state SET dust=dust-?, updated_at=CURRENT_TIMESTAMP WHERE user_id=? AND dust>=?', [$cost, $uid, $cost]);
            if ($db->changes() < 1) jsonOut(false, '星尘不足，请刷新后重试');
            dbQuery($db, 'UPDATE game_island_buildings SET level=level+1, updated_at=CURRENT_TIMESTAMP WHERE user_id=? AND node_key=?', [$uid, $target]);
            if (function_exists('islandQuestRecordActivity')) islandQuestRecordActivity($db, $uid, 'build');
            jsonOut(true, $node['name'] . ' 升到 Lv.' . ($level + 1), [
                'target' => $target,
                'level' => $level + 1,
                'cost' => $cost,
                'build' => gameIslandBuildState($db, $uid),
            ]);
            break;
        }

        case 'game_island_harvest': {
            // 收取站点挂机产出的星尘（最多累计 24 小时，基地等级提供加成）
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            if (!siteRateAllowed('game_island_harvest_' . $uid, 60, 60)) jsonOut(false, '操作过于频繁，请稍后再试');
            $nodeKey = trim((string)platformReq('node_key'));
            if (!gameIslandNodeByKey($nodeKey)) jsonOut(false, '站点不存在');
            $build = gameIslandBuildState($db, $uid);
            $pending = (int)($build['buildings'][$nodeKey]['pending'] ?? 0);
            if ($pending <= 0) jsonOut(false, '这座站点的星尘还在凝聚中，稍后再来收取');
            gameIslandAddDust($db, $uid, $pending);
            dbQuery($db, 'UPDATE game_island_buildings SET last_harvest_at=CURRENT_TIMESTAMP, updated_at=CURRENT_TIMESTAMP WHERE user_id=? AND node_key=?', [$uid, $nodeKey]);
            if (function_exists('islandQuestRecordActivity')) islandQuestRecordActivity($db, $uid, 'harvest');
            jsonOut(true, '收取了 ' . $pending . ' 星尘', [
                'node_key' => $nodeKey,
                'gained' => $pending,
                'build' => gameIslandBuildState($db, $uid),
            ]);
            break;
        }

        case 'game_island_gift': {
            // 每日漂流瓶：每天首次登岛可领取 6–12 星尘
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            if (!siteRateAllowed('game_island_gift_' . $uid, 10, 60)) jsonOut(false, '操作过于频繁，请稍后再试');
            gameIslandStateEnsure($db, $uid);
            $today = platformChinaDate();
            $row = dbFetchOne($db, 'SELECT last_gift_date FROM game_island_state WHERE user_id=?', [$uid]) ?: [];
            if (($row['last_gift_date'] ?? '') === $today) jsonOut(false, '今天的漂流瓶已经捡过啦，明天再来');
            $gain = random_int(6, 12);
            dbQuery($db, 'UPDATE game_island_state SET dust=dust+?, last_gift_date=?, updated_at=CURRENT_TIMESTAMP WHERE user_id=?', [$gain, $today, $uid]);
            if (function_exists('islandQuestRecordActivity')) islandQuestRecordActivity($db, $uid, 'gift');
            jsonOut(true, '捡到漂流瓶，获得 ' . $gain . ' 星尘！', [
                'gained' => $gain,
                'build' => gameIslandBuildState($db, $uid),
            ]);
            break;
        }

        case 'game_island_daily_bootstrap': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            $row = dbFetchOne($db, 'SELECT challenge_date, score, best_score, attempts, points_awarded FROM game_island_daily WHERE user_id=? AND challenge_date=?', [$uid, platformChinaDate()]);
            $history = dbFetchAll($db, 'SELECT challenge_date, best_score, attempts, points_awarded FROM game_island_daily WHERE user_id=? AND best_score>=60 ORDER BY challenge_date DESC LIMIT 14', [$uid]);
            jsonOut(true, '', [
                'today' => platformChinaDate(),
                'record' => $row,
                'history' => $history,
                'streak' => gameIslandDailyStreak($db, $uid),
                'points_per_clear' => max(0, platformSettingInt('platform.island_daily_points', 10)),
            ]);
            break;
        }

        case 'game_island_daily_submit': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            if (!siteRateAllowed('game_daily_submit_' . $uid, 30, 60)) jsonOut(false, '提交过于频繁');
            // 新客户端传入服务端战局 session：以服务端判题记录结算，不采信客户端 score
            $runToken = (string)platformReq('session', '');
            if ($runToken !== '' && function_exists('gameIslandRunSettle')) {
                $payload = gameIslandRunSettle($db, $uid, $runToken);
                $award = (int)($payload['award'] ?? 0);
                jsonOut(true, $award > 0 ? "试炼达标，获得 {$award} 积分" : '成绩已记录', $payload);
            }
            $score = max(0, min(100, platformReqInt('score', 0)));
            $correct = max(0, min(5, platformReqInt('correct_count', 0)));
            $today = platformChinaDate();
            $existing = dbFetchOne($db, 'SELECT * FROM game_island_daily WHERE user_id=? AND challenge_date=?', [$uid, $today]);
            $points = max(0, platformSettingInt('platform.island_daily_points', 10));
            $award = ($score >= 60 && (!$existing || (int)$existing['points_awarded'] <= 0)) ? $points : 0;
            $balance = (int)(platformUser($uid)['points'] ?? 0);

            dbQuery($db, "INSERT INTO game_island_daily(user_id, challenge_date, score, best_score, attempts, points_awarded)
                VALUES(?, ?, ?, ?, 1, 0)
                ON CONFLICT(user_id, challenge_date) DO UPDATE SET
                    score=excluded.score,
                    best_score=MAX(game_island_daily.best_score, excluded.best_score),
                    attempts=game_island_daily.attempts + 1,
                    updated_at=CURRENT_TIMESTAMP",
                [$uid, $today, $score, $score]);

            if ($award > 0) {
                try {
                    $change = platformPointChange($uid, $award, '化学小岛每日试炼达标', 'game_daily_trial', 'game_island_daily', 0, $uid);
                    $balance = $change['balance'];
                    dbQuery($db, 'UPDATE game_island_daily SET points_awarded=? WHERE user_id=? AND challenge_date=?', [$award, $uid, $today]);
                    platformStatsBump('game_island_daily_clear');
                } catch (Throwable $e) {
                    error_log('island daily points failed: ' . $e->getMessage());
                    $award = 0;
                }
            }
            $dustAwarded = 0;
            if ($award > 0) {
                $dustAwarded = gameIslandBonusDust(gameIslandDailyDust(), gameIslandDustBonusPercent($db, $uid));
                gameIslandAddDust($db, $uid, $dustAwarded);
            }
            $record = dbFetchOne($db, 'SELECT challenge_date, score, best_score, attempts, points_awarded FROM game_island_daily WHERE user_id=? AND challenge_date=?', [$uid, $today]);
            jsonOut(true, $award > 0 ? "试炼达标，获得 {$award} 积分" : '成绩已记录', [
                'record' => $record,
                'correct_count' => $correct,
                'points_awarded' => $award,
                'points' => $balance,
                'streak' => gameIslandDailyStreak($db, $uid),
                'aggregate' => gameIslandAggregate($db, $uid),
                'dust_awarded' => $dustAwarded,
                'build' => gameIslandBuildState($db, $uid),
            ]);
            break;
        }

        case 'game_island_daily_leaderboard': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            $limit = max(1, min(50, platformReqInt('limit', 20)));
            $board = gameIslandDailyLeaderboard($db, 1000);
            $rank = 0;
            foreach ($board as $i => $row) { if ((int)$row['user_id'] === $uid) { $rank = $i + 1; break; } }
            jsonOut(true, '', [
                'leaderboard' => array_slice($board, 0, $limit),
                'my_rank' => $rank,
                'streak' => gameIslandDailyStreak($db, $uid),
            ]);
            break;
        }

        case 'game_island_tower_leaderboard': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            $limit = max(1, min(50, platformReqInt('limit', 20)));
            $range = platformReq('range') === 'week' ? 'week' : 'all';
            $board = gameIslandTowerLeaderboard($db, 1000, $range);
            $rank = 0;
            foreach ($board as $i => $row) { if ((int)$row['user_id'] === $uid) { $rank = $i + 1; break; } }
            jsonOut(true, '', [
                'leaderboard' => array_slice($board, 0, $limit),
                'my_rank' => $rank,
                'me' => gameIslandTowerState($db, $uid),
                'range' => $range,
            ]);
            break;
        }

        case 'game_pk_result_submit': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            if (!siteRateAllowed('game_pk_result_' . $uid, 30, 60)) jsonOut(false, '上报过于频繁，请稍后再试');
            $mode = platformReq('mode');
            if (!in_array($mode, ['local', 'ai', 'challenge', 'sprint'], true)) $mode = 'local';
            $score = max(0, min(100000, platformReqInt('score', 0)));
            $opponent = max(0, min(100000, platformReqInt('opponent_score', 0)));
            $rounds = max(1, min(100, platformReqInt('rounds', 10)));
            $seconds = max(1, min(120, platformReqInt('seconds', 25)));
            $grade = strtoupper(trim(platformReq('grade')));
            if (!in_array($grade, ['S', 'A', 'B', 'C'], true)) $grade = '';
            if ($mode === 'sprint') $result = 'done';
            else $result = $score > $opponent ? 'win' : ($score < $opponent ? 'lose' : 'draw');

            dbQuery($db, 'INSERT INTO game_pk_results(user_id, mode, score, opponent_score, rounds, seconds, result, grade) VALUES(?, ?, ?, ?, ?, ?, ?, ?)',
                [$uid, $mode, $score, $opponent, $rounds, $seconds, $result, $grade]);
            $board = gamePkLeaderboard($db, 1000);
            $rank = 0;
            foreach ($board as $i => $row) { if ((int)$row['user_id'] === $uid) { $rank = $i + 1; break; } }
            jsonOut(true, '', [
                'result' => $result,
                'grade' => $grade,
                'stats' => gamePkUserStats($db, $uid),
                'achievements' => gamePkAchievements($db, $uid),
                'leaderboard' => array_slice($board, 0, 20),
                'my_rank' => $rank,
            ]);
            break;
        }

        case 'game_pk_stats': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            $limit = max(1, min(50, platformReqInt('limit', 20)));
            $range = platformReq('range') === 'week' ? 'week' : 'all';
            $board = gamePkLeaderboard($db, 1000, $range);
            $rank = 0;
            foreach ($board as $i => $row) { if ((int)$row['user_id'] === $uid) { $rank = $i + 1; break; } }
            jsonOut(true, '', [
                'stats' => gamePkUserStats($db, $uid),
                'achievements' => gamePkAchievements($db, $uid),
                'leaderboard' => array_slice($board, 0, $limit),
                'my_rank' => $rank,
                'range' => $range,
            ]);
            break;
        }

        case 'game_pk_questions': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            if (!siteRateAllowed('game_pk_questions_' . $uid, 20, 60)) jsonOut(false, '取题过于频繁，请稍后再试');
            // 与本站题库分类对齐：科目/学段(初中·高中)/难度(基础·中等·困难)均可多选自由组合
            $subjects = gamePkMultiValues(['subjects', 'subject']);
            $levels = array_values(array_filter(
                array_map(static fn($v) => strtolower($v), gamePkMultiValues(['education_levels', 'education_level'])),
                static fn($v) => in_array($v, ['junior', 'senior'], true)
            ));
            if (!$levels) $levels = ['junior', 'senior'];
            $difficulties = array_values(array_unique(array_filter(
                array_map('intval', gamePkMultiValues(['difficulties', 'difficulty'])),
                static fn($v) => $v >= 1 && $v <= 3
            )));
            $count = max(1, min(30, platformReqInt('count', 10)));
            // PK 专项质量门槛：仅取审核通过、质量正常、无 HTML 依赖的单选题，避免抢答时抽到图题/错题
            $where = ["question_type='single'", 'options IS NOT NULL', "options<>''",
                "quality='good'", "audit_status='approved'", 'is_html=0', "(quality_flags='' OR quality_flags='[]')"];
            $args = [];
            $where[] = 'education_level IN (' . implode(',', array_fill(0, count($levels), '?')) . ')';
            $args = array_merge($args, $levels);
            if ($subjects) {
                $where[] = 'subject IN (' . implode(',', array_fill(0, count($subjects), '?')) . ')';
                $args = array_merge($args, $subjects);
            }
            if ($difficulties) {
                $where[] = 'difficulty IN (' . implode(',', array_fill(0, count($difficulties), '?')) . ')';
                $args = array_merge($args, $difficulties);
            }
            $whereSql = implode(' AND ', $where);
            $total = (int)(dbFetchOne($db, "SELECT COUNT(*) AS c FROM questions WHERE {$whereSql}", $args)['c'] ?? 0);
            if ($total < 1) jsonOut(false, '题库里暂时没有可用的单选题');

            // 随机起点连续取候选 + 洗牌：避免 count*3 次大 OFFSET 扫描。
            // 13.6 万题实测：30 次随机 OFFSET 约 1.75s，随机起点批量取候选约 23ms。
            $selectSql = "SELECT id, subject, content, options, correct_answer, explanation, difficulty FROM questions WHERE {$whereSql}";
            $range = dbFetchOne($db, "SELECT MIN(id) AS min_id, MAX(id) AS max_id FROM questions WHERE {$whereSql}", $args);
            $minId = (int)($range['min_id'] ?? 0);
            $maxId = (int)($range['max_id'] ?? 0);
            $batchSize = min($total, max($count * 6, 30));
            $rows = [];
            $seenIds = [];
            if ($minId > 0 && $maxId >= $minId) {
                // 多轮随机起点 + 去重：起点靠近尾部或窄组合淘汰率高时也能取满题数
                for ($round = 0; $round < 3 && count($rows) < min($total, $batchSize * 2); $round++) {
                    $startId = random_int($minId, $maxId);
                    $batch = dbFetchAll($db, $selectSql . ' AND id>=? ORDER BY id LIMIT ?', array_merge($args, [$startId, $batchSize]));
                    foreach ($batch as $r) {
                        if (!isset($seenIds[$r['id']])) {
                            $seenIds[$r['id']] = true;
                            $rows[] = $r;
                        }
                    }
                }
                shuffle($rows);
            }
            else {
                // 兜底：无自增 id 时退回随机偏移逐题读取
                $offsets = [];
                $target = min($total, max($count * 3, $count));
                while (count($offsets) < $target) $offsets[random_int(0, $total - 1)] = true;
                foreach (array_keys($offsets) as $offset) {
                    $row = dbFetchOne($db, $selectSql . ' ORDER BY id LIMIT 1 OFFSET ?', array_merge($args, [(int)$offset]));
                    if ($row) $rows[] = $row;
                }
            }

            $items = [];
            $answers = [];
            foreach ($rows as $row) {
                $options = json_decode((string)$row['options'], true);
                if (!is_array($options) || count($options) < 2) continue;
                $options = array_values(array_map('gamePkCleanQuestionText', array_slice($options, 0, 6)));
                $content = gamePkCleanQuestionText((string)$row['content']);
                // 与 PK 静态精选题库一致的抢答友好过滤：排除图题、超长题干、歧义选项
                if (mb_strlen($content, 'UTF-8') < 10 || mb_strlen($content, 'UTF-8') > 120) continue;
                if (preg_match('/<img|<table|src\s*=|https?:\/\/|如图所示|如下图|上图|下图|右图|左图|图中|见图|如下表|根据图|\$[^\$]+\$/iu', $content)) continue;
                if (count(array_unique($options)) !== count($options)) continue;
                $badOption = false;
                foreach ($options as $opt) {
                    if ($opt === '' || mb_strlen($opt, 'UTF-8') > 60
                        || preg_match('/以上都|以上均|均正确|均错误|无法确定|无法判断|不能确定|答\s*[:：]|解析\s*[:：]/u', $opt)) {
                        $badOption = true;
                        break;
                    }
                }
                if ($badOption) continue;
                $answer = gamePkAnswerIndex($options, (string)$row['correct_answer']);
                if ($answer < 0) continue;
                // 题库中大量 explanation 实为「来源：…数据集」元信息，剥离后再作为赛后解析
                $explanation = preg_replace('/\s*来源\s*[:：].*$/us', '', (string)($row['explanation'] ?? '')) ?? '';
                $explanation = gamePkCleanQuestionText($explanation);
                if (mb_strlen($explanation, 'UTF-8') < 10 || mb_strlen($explanation, 'UTF-8') > 240
                    || preg_match('/原集仅含答案无解析|数据集|CC BY|略|暂无/u', $explanation)) {
                    $explanation = '';
                }
                $index = count($items);
                $items[] = [
                    'question_id' => $index,
                    'subject' => (string)$row['subject'],
                    'difficulty' => (int)$row['difficulty'],
                    'content' => $content,
                    'options' => $options,
                ];
                $answers[(string)$index] = [
                    'answer' => $answer,
                    'explanation' => $explanation,
                    'option_count' => count($options),
                    // 会话自包含题干与选项：题库题也能生成好友挑战（答案仍只在服务端）
                    'content' => $content,
                    'options' => $options,
                    'subject' => (string)$row['subject'],
                    'difficulty' => (int)$row['difficulty'],
                ];
                if (count($items) >= $count) break;
            }
            if (!$items) jsonOut(false, '题库里暂时没有可用的单选题');
            $token = bin2hex(random_bytes(24));
            // 只清理过期会话：同一用户可能同时在小岛关卡与 PK 各有一局，不能互相踢掉
            dbQuery($db, 'DELETE FROM game_pk_sessions WHERE expires_at<CURRENT_TIMESTAMP');
            dbQuery($db, "INSERT INTO game_pk_sessions(token,user_id,questions,expires_at) VALUES(?,?,?,datetime('now','+2 hours'))", [$token, $uid, json_encode($answers, JSON_UNESCAPED_UNICODE)]);
            jsonOut(true, '', ['session' => $token, 'items' => $items, 'count' => count($items),
                'source' => 'StudyScape 题库',
                'filters' => ['subjects' => $subjects, 'education_levels' => $levels, 'difficulties' => $difficulties]]);
            break;
        }

        case 'game_pk_answer': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            if (!siteRateAllowed('game_pk_answer_' . $uid, 120, 60)) jsonOut(false, '作答过于频繁');
            $token = platformReq('session');
            $questionId = platformReqInt('question_id', -1);
            $picked = platformReqInt('answer', -1);
            $session = dbFetchOne($db, 'SELECT questions,answered FROM game_pk_sessions WHERE token=? AND user_id=? AND expires_at>=CURRENT_TIMESTAMP', [$token, $uid]);
            if (!$session) jsonOut(false, '本局已过期，请重新取题');
            $questions = json_decode((string)$session['questions'], true) ?: [];
            $key = (string)$questionId;
            if (!isset($questions[$key])) jsonOut(false, '题目不存在');
            $attempt = max(0, min(1, platformReqInt('attempt', 0)));
            $answered = json_decode((string)$session['answered'], true) ?: [];
            $attempts = is_array($answered[$key] ?? null) ? $answered[$key] : [];
            $correctAnswer = (int)$questions[$key]['answer'];
            if (array_key_exists((string)$attempt, $attempts)) {
                // 幂等重试：按服务器已记录的首次选择回放判题结果（首答错时不回传答案，避免补答泄题）
                $replayedCorrect = ((int)$attempts[(string)$attempt]) === $correctAnswer;
                $replay = ['correct' => $replayedCorrect, 'replayed' => true];
                if ($replayedCorrect || $attempt === 1) {
                    $replay['answer'] = $correctAnswer;
                    $replay['explanation'] = (string)($questions[$key]['explanation'] ?? '');
                }
                jsonOut(true, '', $replay);
            }
            if ($attempt === 1 && (!array_key_exists('0', $attempts) || (int)$attempts['0'] === $correctAnswer)) {
                jsonOut(false, '当前题目不能补答');
            }
            $attempts[(string)$attempt] = $picked;
            $answered[$key] = $attempts;
            dbQuery($db, 'UPDATE game_pk_sessions SET answered=? WHERE token=? AND user_id=?', [json_encode($answered), $token, $uid]);
            // 答对或进入补答后本题结果已确定，可回传答案与解析；首答答错不返回，避免直接提示补答方
            $payload = ['correct' => $picked === $correctAnswer];
            if ($payload['correct'] || $attempt === 1) {
                $payload['answer'] = $correctAnswer;
                $payload['explanation'] = (string)($questions[$key]['explanation'] ?? '');
            }
            jsonOut(true, '', $payload);
            break;
        }

        case 'game_pk_finish': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            $token = platformReq('session');
            $session = dbFetchOne($db, 'SELECT questions,answered FROM game_pk_sessions WHERE token=? AND user_id=? AND expires_at>=CURRENT_TIMESTAMP', [$token, $uid]);
            if (!$session) jsonOut(false, '本局已过期，请重新取题');
            $questions = json_decode((string)$session['questions'], true) ?: [];
            $answered = json_decode((string)$session['answered'], true) ?: [];
            if (!$answered) jsonOut(false, '本局还没有作答记录');
            $review = [];
            foreach ($questions as $key => $question) {
                if (!array_key_exists((string)$key, $answered)) continue;
                $review[(string)$key] = [
                    'answer' => (int)$question['answer'],
                    'explanation' => (string)($question['explanation'] ?? ''),
                ];
            }
            dbQuery($db, 'DELETE FROM game_pk_sessions WHERE token=? AND user_id=?', [$token, $uid]);
            jsonOut(true, '', ['review' => $review]);
            break;
        }

        case 'game_pk_challenge_create': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            if (!siteRateAllowed('game_pk_challenge_create_' . $uid, 20, 60)) jsonOut(false, '生成挑战链接过于频繁，请稍后再试');
            $payload = platformReqJson('payload');
            $questions = is_array($payload) && is_array($payload['questions'] ?? null) ? array_slice($payload['questions'], 0, 50) : [];
            // 题库题（前端没有答案）：从判题会话还原题目，答案仍只留在服务端，随挑战快照一起下发
            if (!$questions && is_array($payload) && is_string($payload['session'] ?? null) && $payload['session'] !== '') {
                $session = dbFetchOne($db, 'SELECT questions FROM game_pk_sessions WHERE token=? AND user_id=? AND expires_at>=CURRENT_TIMESTAMP', [$payload['session'], $uid]);
                $entries = $session ? (json_decode((string)$session['questions'], true) ?: []) : [];
                foreach ($entries as $e) {
                    if (!is_array($e) || !is_string($e['content'] ?? null) || !is_array($e['options'] ?? null)) continue;
                    $questions[] = [
                        'subject' => (string)($e['subject'] ?? ''),
                        'difficulty' => (int)($e['difficulty'] ?? 1),
                        'content' => (string)$e['content'],
                        'options' => array_values($e['options']),
                        'answer' => (int)($e['answer'] ?? -1),
                        'explanation' => (string)($e['explanation'] ?? ''),
                    ];
                    if (count($questions) >= 50) break;
                }
            }
            if (!$questions) jsonOut(false, '当前没有可用题目，请先取题或使用示例题');
            foreach ($questions as $q) {
                if (!is_array($q) || !is_string($q['content'] ?? null) || !is_array($q['options'] ?? null)
                    || count($q['options']) < 2 || !is_int($q['answer'] ?? null)) {
                    jsonOut(false, '挑战题目格式无效');
                }
            }
            $clean = [
                'v' => 1,
                'name' => mb_substr(trim((string)($payload['name'] ?? '好友')), 0, 20),
                'score' => max(0, min(100000, (int)($payload['score'] ?? 0))),
                'rounds' => max(1, min(50, (int)($payload['rounds'] ?? count($questions)))),
                'seconds' => max(5, min(120, (int)($payload['seconds'] ?? 25))),
                'questions' => $questions,
            ];
            $json = json_encode($clean, JSON_UNESCAPED_UNICODE);
            if ($json === false || strlen($json) > 262144) jsonOut(false, '挑战内容过大，请减少题目');
            // 8 位 base62 短码（去掉易混字符），冲突时重试；旧链接的 24 位十六进制 token 仍可正常读取
            $token = '';
            for ($i = 0; $i < 5; $i++) {
                $candidate = gamePkShortToken();
                if (!dbFetchOne($db, 'SELECT 1 AS x FROM game_pk_challenges WHERE token=?', [$candidate])) { $token = $candidate; break; }
            }
            if ($token === '') jsonOut(false, '生成挑战短码失败，请重试');
            dbQuery($db, 'DELETE FROM game_pk_challenge_results WHERE challenge_token IN (SELECT token FROM game_pk_challenges WHERE expires_at<CURRENT_TIMESTAMP)');
            dbQuery($db, 'DELETE FROM game_pk_challenges WHERE expires_at<CURRENT_TIMESTAMP');
            dbQuery($db, "INSERT INTO game_pk_challenges(token,user_id,payload,expires_at) VALUES(?,?,?,datetime('now','+24 hours'))", [$token, $uid, $json]);
            jsonOut(true, '', ['token' => $token, 'expires_in' => 86400, 'code_length' => 8]);
            break;
        }

        case 'game_pk_challenge_get': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            if (!siteRateAllowed('game_pk_challenge_get_' . $uid, 60, 60)) jsonOut(false, '访问过于频繁');
            $token = platformReq('token');
            if (!gamePkChallengeTokenValid($token)) jsonOut(false, '挑战链接无效');
            $row = dbFetchOne($db, 'SELECT payload, expires_at FROM game_pk_challenges WHERE token=? AND expires_at>=CURRENT_TIMESTAMP', [$token]);
            if (!$row) jsonOut(false, '挑战链接已过期或不存在');
            $data = json_decode((string)$row['payload'], true);
            if (!is_array($data) || empty($data['questions'])) jsonOut(false, '挑战内容无效');
            $agg = dbFetchOne($db, 'SELECT COUNT(DISTINCT user_id) AS attempts, COALESCE(MAX(score),0) AS best_score FROM game_pk_challenge_results WHERE challenge_token=?', [$token]);
            $mine = dbFetchOne($db, 'SELECT MAX(score) AS best FROM game_pk_challenge_results WHERE challenge_token=? AND user_id=?', [$token, $uid]);
            $myBest = $mine && $mine['best'] !== null ? (int)$mine['best'] : null;
            $myRank = 0;
            if ($myBest !== null) {
                $myRank = 1 + (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM (SELECT user_id, MAX(score) AS best FROM game_pk_challenge_results WHERE challenge_token=? GROUP BY user_id HAVING best>?)', [$token, $myBest])['c'] ?? 0);
            }
            jsonOut(true, '', [
                'challenge' => $data,
                'expires_at' => platformUtcToChina((string)($row['expires_at'] ?? '')),
                'stats' => [
                    'attempts' => (int)($agg['attempts'] ?? 0),
                    'best_score' => (int)($agg['best_score'] ?? 0),
                    'my_best' => $myBest,
                    'my_rank' => $myRank,
                ],
            ]);
            break;
        }

        case 'game_pk_challenge_submit': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            if (!siteRateAllowed('game_pk_challenge_submit_' . $uid, 30, 60)) jsonOut(false, '提交过于频繁，请稍后再试');
            $token = platformReq('token');
            if (!gamePkChallengeTokenValid($token)) jsonOut(false, '挑战链接无效');
            $row = dbFetchOne($db, 'SELECT payload FROM game_pk_challenges WHERE token=? AND expires_at>=CURRENT_TIMESTAMP', [$token]);
            if (!$row) jsonOut(false, '挑战链接已过期或不存在');
            $data = json_decode((string)$row['payload'], true);
            if (!is_array($data) || empty($data['questions'])) jsonOut(false, '挑战内容无效');
            $score = max(0, min(100000, platformReqInt('score', 0)));
            dbQuery($db, 'INSERT INTO game_pk_challenge_results(challenge_token, user_id, score) VALUES(?, ?, ?)', [$token, $uid, $score]);
            $agg = dbFetchOne($db, 'SELECT COUNT(DISTINCT user_id) AS attempts, COALESCE(MAX(score),0) AS best_score FROM game_pk_challenge_results WHERE challenge_token=?', [$token]);
            $mine = dbFetchOne($db, 'SELECT MAX(score) AS best FROM game_pk_challenge_results WHERE challenge_token=? AND user_id=?', [$token, $uid]);
            $myBest = (int)($mine['best'] ?? $score);
            $myRank = 1 + (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM (SELECT user_id, MAX(score) AS best FROM game_pk_challenge_results WHERE challenge_token=? GROUP BY user_id HAVING best>?)', [$token, $myBest])['c'] ?? 0);
            $creatorScore = (int)($data['score'] ?? 0);
            jsonOut(true, '', [
                'score' => $score,
                'beat_creator' => $myBest > $creatorScore,
                'stats' => [
                    'attempts' => (int)($agg['attempts'] ?? 0),
                    'best_score' => (int)($agg['best_score'] ?? 0),
                    'my_best' => $myBest,
                    'my_rank' => $myRank,
                ],
            ]);
            break;
        }

        default:
            jsonOut(false, '未知操作');
    }
}

// 把题库的 correct_answer 映射成选项下标；无法判断时返回 -1
/**
 * 会话题「排除两项」：按会话 token + 题号做确定性洗牌，给出至多两个错误选项下标。
 * 重复调用结果一致（避免反复调用穷举答案）；已作答的题不能再使用。
 * 返回 [ok, message, data]。
 */
function gameSessionEliminate($db, int $uid, string $token, int $questionId): array {
    $session = dbFetchOne($db, 'SELECT questions,answered FROM game_pk_sessions WHERE token=? AND user_id=? AND expires_at>=CURRENT_TIMESTAMP', [$token, $uid]);
    if (!$session) return [false, '本局已过期，请重新开始', null];
    $questions = json_decode((string)$session['questions'], true) ?: [];
    $key = (string)$questionId;
    if (!isset($questions[$key])) return [false, '题目不存在', null];
    $answered = json_decode((string)$session['answered'], true) ?: [];
    $attempts = is_array($answered[$key] ?? null) ? $answered[$key] : [];
    if (array_key_exists('0', $attempts)) return [false, '本题已作答，不能再使用道具', null];
    $optionCount = (int)($questions[$key]['option_count'] ?? 0);
    $answer = (int)$questions[$key]['answer'];
    if ($optionCount < 2 || $answer < 0 || $answer >= $optionCount) return [false, '本局题目已失效，请重新开始', null];
    $wrong = [];
    for ($i = 0; $i < $optionCount; $i++) { if ($i !== $answer) $wrong[] = $i; }
    $take = min(2, max(0, count($wrong) - 1));
    if ($take < 1) return [false, '本题无法使用排除两项', null];
    $seed = (int)hexdec(substr(md5($token . ':' . $key), 0, 8));
    for ($i = count($wrong) - 1; $i > 0; $i--) {
        $seed = (int)(($seed * 1103515245 + 12345) & 0x7fffffff);
        $j = $seed % ($i + 1);
        [$wrong[$i], $wrong[$j]] = [$wrong[$j], $wrong[$i]];
    }
    $eliminated = array_slice($wrong, 0, $take);
    sort($eliminated);
    return [true, '', ['power' => 'eliminate', 'eliminated' => $eliminated]];
}

/** 错题本条目校验（与前端 sanitizeWrong 同口径），不合法返回 null */
function gameWrongSanitize($raw): ?array {
    if (!is_array($raw)) return null;
    $content = (string)($raw['content'] ?? '');
    if (trim($content) === '' || mb_strlen($content) > 1000) return null;
    $options = $raw['options'] ?? null;
    if (!is_array($options) || count($options) < 2 || count($options) > 8) return null;
    $opts = [];
    foreach ($options as $o) {
        if (!is_scalar($o)) return null;
        $opts[] = mb_substr((string)$o, 0, 300);
    }
    $answer = $raw['answer'] ?? null;
    if (!is_int($answer) && !(is_string($answer) && ctype_digit($answer))) return null;
    $answer = (int)$answer;
    if ($answer < 0 || $answer >= count($opts)) return null;
    $nodeKey = (string)($raw['node_key'] ?? '');
    if (!gameIslandNodeByKey($nodeKey)) $nodeKey = '';
    return [
        'content' => mb_substr($content, 0, 1000),
        'options' => $opts,
        'answer' => $answer,
        'explanation' => mb_substr((string)($raw['explanation'] ?? ''), 0, 1000),
        'node_key' => $nodeKey,
        'level' => max(0, min(3, (int)($raw['level'] ?? 0))),
    ];
}

/** 小岛站点 → 题库主题多关键词（OR 过滤，让六站题目更贴合各自知识点） */
function gameIslandNodeKeywords(string $nodeKey): array {
    $map = [
        'element_forest' => ['元素', '符号', '化合价', '氧化物', '单质', '纯净物'],
        'periodic_lighthouse' => ['周期', '电子层', '最外层', '核外电子', '原子结构'],
        'reaction_canyon' => ['反应', '化学方程式', '燃烧', '氧化', '配平', '质量守恒'],
        'lab_dock' => ['实验', '仪器', '过滤', '蒸馏', '操作', '安全', '溶液配制'],
        'mole_beach' => ['物质的量', '摩尔', '阿伏伽德罗', '气体摩尔体积', '物质的量浓度'],
        'atom_peak' => ['原子', '质子', '中子', '同位素', '原子核', '核电荷数'],
    ];
    return $map[$nodeKey] ?? [];
}

function gameIslandNodeKeyword(string $nodeKey): string {
    $list = gameIslandNodeKeywords($nodeKey);
    return $list ? (string)$list[0] : '';
}

/**
 * 小岛取题：按主题多关键词 OR 过滤 + 难度分层随机抽取，并对真实题目 id 与题干去重（同一局不出现重复题）。
 * $keyword 支持字符串或字符串数组；$level 支持关卡 1/2/3，或直接传难度数组（如 [1,2,3] 供 Boss 用）。
 * 候选不足时逐步放宽（主题+难度 → 仅难度 → 任意难度任意化学题）。
 * 返回 ['items' => 不含答案的题目列表, 'answers' => 会话判题用, 'source' => 来源说明]。
 */
function gameIslandPickQuestions($db, $keyword, $level, $count): array {
    $keywords = is_array($keyword)
        ? array_values(array_filter(array_map('strval', $keyword), static fn($k) => $k !== ''))
        : ($keyword !== '' ? [(string)$keyword] : []);
    $levelsByStage = [1 => [1, 2], 2 => [2, 3], 3 => [3]];
    if (is_array($level)) {
        $stage = array_values(array_map('intval', $level));
    } else {
        $stage = $levelsByStage[(int)$level] ?? [2, 3];
    }
    $attempts = [];
    if ($keywords) $attempts[] = [$keywords, $stage];
    $attempts[] = [[], $stage];
    $attempts[] = [[], [1, 2, 3]];
    $seenIds = [];
    foreach ($attempts as [$kws, $diffs]) {
        $where = ["question_type='single'", "options IS NOT NULL", "options<>''", "is_html=0", "subject LIKE '%化学%'"];
        $args = [];
        if ($kws) {
            $kwParts = [];
            foreach ($kws as $kw) {
                $kwParts[] = '(content LIKE ? OR explanation LIKE ?)';
                $args[] = "%{$kw}%";
                $args[] = "%{$kw}%";
            }
            $where[] = '(' . implode(' OR ', $kwParts) . ')';
        }
        $diffWhere = [];
        foreach ($diffs as $d) { $diffWhere[] = 'difficulty=?'; $args[] = $d; }
        $where[] = '(' . implode(' OR ', $diffWhere) . ')';
        $whereSql = implode(' AND ', $where);
        $total = (int)(dbFetchOne($db, "SELECT COUNT(*) AS c FROM questions WHERE {$whereSql}", $args)['c'] ?? 0);
        if ($total < 1) continue;

        $selectSql = "SELECT id, subject, content, options, correct_answer, explanation, difficulty FROM questions WHERE {$whereSql}";
        $range = dbFetchOne($db, "SELECT MIN(id) AS min_id, MAX(id) AS max_id FROM questions WHERE {$whereSql}", $args);
        $minId = (int)($range['min_id'] ?? 0);
        $maxId = (int)($range['max_id'] ?? 0);
        $batchSize = min($total, max($count * 8, 60));
        $rows = [];
        if ($minId > 0 && $maxId >= $minId) {
            $startId = random_int($minId, $maxId);
            $rows = dbFetchAll($db, $selectSql . ' AND id>=? ORDER BY id LIMIT ?', array_merge($args, [$startId, $batchSize]));
            if (count($rows) < $count) {
                $extra = dbFetchAll($db, $selectSql . ' ORDER BY id LIMIT ?', array_merge($args, [$batchSize]));
                $rows = array_merge($rows, $extra);
            }
        }
        else {
            $offsets = [];
            $target = min($total, max($count * 3, $count));
            while (count($offsets) < $target) $offsets[random_int(0, $total - 1)] = true;
            foreach (array_keys($offsets) as $offset) {
                $row = dbFetchOne($db, $selectSql . ' ORDER BY id LIMIT 1 OFFSET ?', array_merge($args, [(int)$offset]));
                if ($row) $rows[] = $row;
            }
        }
        shuffle($rows);

        $items = [];
        $answers = [];
        $seenContent = [];
        foreach ($rows as $row) {
            $rid = (int)($row['id'] ?? 0);
            if ($rid > 0 && isset($seenIds[$rid])) continue;
            $options = json_decode((string)$row['options'], true);
            if (!is_array($options) || count($options) < 2) continue;
            $options = array_values(array_map(static fn($o) => (string)$o, array_slice($options, 0, 6)));
            $answer = gamePkAnswerIndex($options, (string)$row['correct_answer']);
            if ($answer < 0) continue;
            $content = (string)$row['content'];
            $ck = md5($content);
            if (isset($seenContent[$ck])) continue;
            $seenContent[$ck] = true;
            if ($rid > 0) $seenIds[$rid] = true;
            $index = count($items);
            $items[] = [
                'question_id' => $index,
                'subject' => (string)$row['subject'],
                'difficulty' => (int)$row['difficulty'],
                'content' => $content,
                'options' => $options,
            ];
            $answers[(string)$index] = [
                'answer' => $answer,
                'explanation' => (string)($row['explanation'] ?? ''),
                'option_count' => count($options),
                'content' => $content,
                'options' => $options,
                'subject' => (string)$row['subject'],
                'difficulty' => (int)$row['difficulty'],
            ];
            if (count($items) >= $count) break;
        }
        if ($items) {
            $source = $kws ? ('StudyScape 题库 · ' . $kws[0] . '主题') : 'StudyScape 题库';
            return ['items' => $items, 'answers' => $answers, 'source' => $source];
        }
    }
    return ['items' => [], 'answers' => [], 'source' => ''];
}

/** 每日试炼固定题：按日期做确定性排序，所有用户每天同一套跨站混编题（答案仍只在服务端） */
function gameIslandPickDailyQuestions($db, $count, string $seedDate): array {
    $where = "question_type='single' AND options IS NOT NULL AND options<>'' AND is_html=0 AND subject LIKE '%化学%'";
    $rows = dbFetchAll($db, "SELECT id, subject, content, options, correct_answer, explanation, difficulty FROM questions WHERE {$where} ORDER BY id LIMIT 4000");
    if (!$rows) return ['items' => [], 'answers' => [], 'source' => ''];
    usort($rows, static function ($a, $b) use ($seedDate) {
        $ha = sprintf('%u', crc32($seedDate . '|daily|' . $a['id'] . '|' . md5((string)$a['content'])));
        $hb = sprintf('%u', crc32($seedDate . '|daily|' . $b['id'] . '|' . md5((string)$b['content'])));
        return $ha <=> $hb;
    });
    $items = [];
    $answers = [];
    $seen = [];
    foreach ($rows as $row) {
        if (count($items) >= $count) break;
        $options = json_decode((string)$row['options'], true);
        if (!is_array($options) || count($options) < 2) continue;
        $options = array_values(array_map(static fn($o) => (string)$o, array_slice($options, 0, 6)));
        $answer = gamePkAnswerIndex($options, (string)$row['correct_answer']);
        if ($answer < 0) continue;
        $content = (string)$row['content'];
        $ck = md5($content);
        if (isset($seen[$ck])) continue;
        $seen[$ck] = true;
        $index = count($items);
        $items[] = [
            'question_id' => $index, 'subject' => (string)$row['subject'],
            'difficulty' => (int)$row['difficulty'], 'content' => $content, 'options' => $options,
        ];
        $answers[(string)$index] = [
            'answer' => $answer, 'explanation' => (string)($row['explanation'] ?? ''),
            'option_count' => count($options), 'content' => $content, 'options' => $options,
            'subject' => (string)$row['subject'], 'difficulty' => (int)$row['difficulty'],
        ];
    }
    return ['items' => $items, 'answers' => $answers, 'source' => 'StudyScape 题库 · 每日试炼'];
}

/** 换一题：从同主题难度（或全化学）里找一道本局还没出现过的新题 */
function gameIslandFindReplacement($db, string $mode, string $nodeKey, int $level, array $usedContents): ?array {
    if ($mode === 'level') {
        $keywords = gameIslandNodeKeywords($nodeKey);
        $diffs = [1 => [1, 2], 2 => [2, 3], 3 => [3]][$level] ?? [2, 3];
    } else {
        $keywords = [];
        $diffs = [1, 2, 3];
    }
    foreach ([[$keywords, $diffs], [[], [1, 2, 3]]] as [$kws, $diffList]) {
        $pick = gameIslandPickQuestions($db, $kws, $diffList, 12);
        foreach ($pick['items'] as $it) {
            if (!isset($usedContents[md5((string)$it['content'])])) {
                return ['item' => $it, 'answer' => $pick['answers'][(string)$it['question_id']]];
            }
        }
    }
    return null;
}

/** PK 多选筛选参数：支持数组、逗号分隔与 JSON 数组，兼容旧单值参数名 */
function gamePkMultiValues(array $keys, int $max = 20): array {
    $out = [];
    foreach ($keys as $key) {
        $raw = $_POST[$key] ?? $_GET[$key] ?? null;
        if ($raw === null || $raw === '') continue;
        if (is_array($raw)) {
            $parts = $raw;
        }
        else {
            $text = trim((string)$raw);
            $decoded = str_starts_with($text, '[') ? json_decode($text, true) : null;
            $parts = is_array($decoded) ? $decoded : explode(',', $text);
        }
        foreach ($parts as $p) {
            if (!is_scalar($p)) continue;
            $v = trim((string)$p);
            if ($v !== '') $out[$v] = true;
        }
    }
    return array_slice(array_keys($out), 0, $max);
}

/** PK 取题文本清洗：去 HTML 实体/排版标签、选项字母前缀、题号与答题空括号，修复中文断词空格 */
function gamePkCleanQuestionText(string $text): string {
    $text = html_entity_decode($text, ENT_QUOTES | ENT_HTML5, 'UTF-8');
    $text = preg_replace('/<[^>]*>/u', ' ', $text) ?? $text;
    $text = str_replace(["\u{3000}", "\u{00a0}", "\u{200b}", "\u{feff}"], ' ', $text);
    $text = preg_replace('/[\x00-\x1f\x7f]/u', ' ', $text) ?? $text;
    $text = preg_replace('/(?<=[\x{4e00}-\x{9fff}])\s+(?=[\x{4e00}-\x{9fff}])/u', '', $text) ?? $text;
    $text = preg_replace('/\s+/u', ' ', $text) ?? $text;
    $text = trim($text);
    $text = preg_replace('/^\s*\d+\s*[．.、]\s*(?:[（(]\s*\d+\s*分\s*[）)])?\s*/u', '', $text) ?? $text;
    $text = preg_replace('/^\s*[（(]?\s*[A-Ha-h]\s*[）).、．:：]\s*/u', '', $text) ?? $text;
    if (preg_match('/(?:[（(【\[]\s*[　\s_·．.]{1,}\s*[）)】\]]\s*)+$/u', $text)) {
        $text = preg_replace('/(?:[（(【\[]\s*[　\s_·．.]{1,}\s*[）)】\]]\s*)+$/u', '', $text) ?? $text;
        $text = rtrim($text);
        if (!preg_match('/[？?。：:]$/u', $text)) $text .= '？';
    }
    return $text;
}

function gamePkAnswerIndex(array $options, string $answer): int {    $answer = trim($answer);
    $answer = str_replace('．', '.', $answer);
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
    $normalized = [];
    foreach ($options as $i => $opt) {
        $text = mb_strtolower(trim(preg_replace('/^\s*[A-Fa-f]\s*[.、)）:：]\s*/u', '', (string)$opt) ?? (string)$opt), 'UTF-8');
        $normalized[$i] = $text;
        if ($text === $needle) return $i;
    }
    $fuzzy = [];
    foreach ($normalized as $i => $text) {
        if ($text !== '' && (str_contains($text, $needle) || str_contains($needle, $text))) $fuzzy[] = $i;
    }
    return count($fuzzy) === 1 ? $fuzzy[0] : -1;
}

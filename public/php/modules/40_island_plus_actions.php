<?php
/**
 * 化学小岛 3.0「元素觉醒」· 业务接口与服务端权威战局引擎
 *
 * 由 api.php 在 29_game_actions.php 之后加载；gameAction() 入口拦截 game_island_* 新 action。
 * - 服务端权威战局：game_island_runs（题目/作答/爱心/道具/连击/得分全部服务端裁决）
 * - 元素祈愿与战队：36 张元素卡、保底与重复精华、出战 3 卡加成与羁绊
 * - 炼金工坊：38 条配平真实反应、多路线发现、工坊永久祝福、灵感线索
 * - 每日元素领主：跨局累计 HP、弱点克制、击杀奖励、讨伐榜
 * - 好友小岛互访与每日祝福
 * - 第 10 轮：断点续玩/放弃战局、元素能量与主动战技、Boss 狂暴护甲与回合技能、每日委托与成长手册、祈愿券
 */

// ===================== 通用小工具 =====================

function islandPlusActionHandles(string $action): bool {
    static $list = [
        'game_island_cards_bootstrap', 'game_island_pull', 'game_island_squad_action',
        'game_island_wish_set', 'game_island_pull_history',
        'game_island_alchemy_bootstrap', 'game_island_alchemy_mix', 'game_island_alchemy_hint',
        'game_island_boss_bootstrap', 'game_island_boss_leaderboard',
        'game_island_visit', 'game_island_bless', 'game_island_settle',
        'game_island_quests', 'game_island_quest_claim', 'game_island_skill',
        'game_island_runs_active', 'game_island_run_abandon',
    ];
    return in_array($action, $list, true);
}

function islandPlusBossById(string $id): ?array {
    foreach (islandPlusBosses() as $b) {
        if ($b['id'] === $id) return $b;
    }
    return null;
}

function islandPlusComboReaction(int $combo): string {
    if ($combo >= 10) return '核聚变爆发';
    if ($combo >= 7) return '雷霆万钧';
    if ($combo >= 5) return '链式反应';
    if ($combo >= 4) return '电光火石';
    if ($combo >= 3) return '剧烈燃烧';
    if ($combo >= 2) return '酸碱中和';
    return '';
}

/** 卡牌升级消耗（level 为当前等级，升到 level+1） */
function islandPlusUpgradeCost(int $level): array {
    $level = max(1, min(9, $level));
    return ['essence' => 10 * $level + 5, 'dust' => 15 * $level];
}

/**
 * 由公式计算当前战队的属性加成与羁绊（$squadNos 为已出战元素序号数组）。
 * $cards 兼容两种形态：序号 => 等级（标量），或序号 => ['level'=>int, 'copies'=>int]（islandPlusCardsOwned 返回值）。
 * 注：此前直接 (int)$cards[$no] 会把数组强转为 1，导致升级与重复卡加成在实战中恒按 Lv.1 计算，现已修复并叠加星魂。
 */
function islandPlusSquadBonusesFrom(int $uid, array $squadNos, array $cards): array {
    $metas = [];
    foreach (islandPlusElementCatalog() as $c) $metas[(int)$c['no']] = $c;
    $totals = ['heart' => 0, 'shield' => 0, 'eliminate' => 0, 'swap' => 0, 'boss_pct' => 0, 'dust_pct' => 0];
    $equipped = [];
    $copiesMap = [];
    foreach ($squadNos as $no) {
        $no = (int)$no;
        if (!isset($cards[$no])) continue;
        $entry = $cards[$no];
        if (is_array($entry)) {
            $lv = max(1, (int)($entry['level'] ?? 1));
            $cp = max(1, (int)($entry['copies'] ?? 1));
        } else {
            $lv = max(1, (int)$entry);
            $cp = 1;
        }
        $equipped[$no] = $lv;
        $copiesMap[$no] = $cp;
    }
    foreach ($equipped as $no => $level) {
        $meta = $metas[$no] ?? null;
        if (!$meta) continue;
        $stat = (string)$meta['stat'];
        $val = islandPlusCardEffectiveValue($stat, (int)$meta['base_val'], max(1, min(10, $level)), $copiesMap[$no] ?? 1);
        if (isset($totals[$stat])) $totals[$stat] += $val;
    }
    $resonances = [];
    $listed = [];
    foreach (islandPlusResonances() as $r) {
        $active = false;
        $hits = 0;
        foreach ($r['need'] as $n) { if (isset($equipped[$n])) $hits++; }
        if (($r['logic'] ?? 'all') === 'any') $active = $hits >= (int)$r['count'];
        else $active = $hits === count($r['need']);
        if ($active) {
            foreach ($r['bonus'] as $k => $v) { if (isset($totals[$k])) $totals[$k] += (int)$v; }
        }
        $listed[] = [
            'key' => $r['key'], 'name' => $r['name'], 'icon' => $r['icon'],
            'equation' => $r['equation'], 'need_text' => $r['need_text'],
            'bonus_text' => $r['bonus_text'], 'desc' => $r['desc'], 'active' => $active,
        ];
    }
    return [
        'heart_bonus' => min(3, $totals['heart']),
        'shield_bonus' => min(4, $totals['shield']),
        'eliminate_bonus' => min(4, $totals['eliminate']),
        'swap_bonus' => min(4, $totals['swap']),
        'boss_pct' => min(150, $totals['boss_pct']),
        'dust_pct' => min(60, $totals['dust_pct']),
        'resonances' => $listed,
    ];
}

function islandPlusUserStateRow($db, int $uid): array {
    gameIslandStateEnsure($db, $uid);
    return dbFetchOne($db, 'SELECT * FROM game_island_state WHERE user_id=?', [$uid]) ?: [];
}

function islandPlusSquadNos(array $stateRow): array {
    $squad = json_decode((string)($stateRow['squad'] ?? '[]'), true);
    if (!is_array($squad)) return [];
    $out = [];
    foreach ($squad as $n) {
        if (is_numeric($n) && (int)$n >= 1 && (int)$n <= 36 && !in_array((int)$n, $out, true)) $out[] = (int)$n;
    }
    return array_slice($out, 0, 3);
}

/** 用户已拥有卡牌：no => ['level'=>int, 'copies'=>int] */
function islandPlusCardsOwned($db, int $uid): array {
    $rows = dbFetchAll($db, 'SELECT element_no, level, copies FROM game_island_cards WHERE user_id=?', [$uid]);
    $out = [];
    foreach ($rows as $r) $out[(int)$r['element_no']] = ['level' => max(1, (int)$r['level']), 'copies' => (int)$r['copies']];
    return $out;
}

function islandPlusSquadBonuses($db, int $uid): array {
    static $cache = [];
    $key = 'sq:' . $uid;
    if (!isset($cache[$key])) {
        $row = islandPlusUserStateRow($db, $uid);
        $cache[$key] = islandPlusSquadBonusesFrom($uid, islandPlusSquadNos($row), islandPlusCardsOwned($db, $uid));
    }
    return $cache[$key];
}

function islandPlusSquadCacheClear(int $uid): void {
    // 同请求内编辑卡组后无需跨请求失效（每请求独立静态缓存），这里保留空实现供语义调用
}

/** 用户已发现配方 pair_key 列表 */
function islandPlusAlchemyDiscoveredKeys($db, int $uid): array {
    $rows = dbFetchAll($db, 'SELECT pair_key FROM game_island_alchemy WHERE user_id=?', [$uid]);
    return array_map(static fn($r) => (string)$r['pair_key'], $rows);
}

/** 已解锁物质 id 集合（初始 9 种 + 已发现配方的产物） */
function islandPlusAlchemyUnlocked($db, int $uid): array {
    $unlocked = array_fill_keys(islandPlusAlchemyBaseIds(), true);
    $keys = array_flip(islandPlusAlchemyDiscoveredKeys($db, $uid));
    foreach (islandPlusRecipes() as $r) {
        $pk = islandPlusPairKey((string)$r['a'], (string)$r['b']);
        if (isset($keys[$pk])) $unlocked[(string)$r['product']] = true;
    }
    return $unlocked;
}

function islandPlusAlchemyBuffsFromKeys(array $unlockedKeys): array {
    $subs = islandPlusSubstances();
    $base = array_flip(islandPlusAlchemyBaseIds());
    $out = ['dust_pct' => 0, 'boss_pct' => 0];
    foreach ($unlockedKeys as $id => $_) {
        if (isset($base[$id])) continue;
        $buff = $subs[$id][6] ?? [];
        foreach ($buff as $k => $v) { if (isset($out[$k])) $out[$k] += (int)$v; }
    }
    $out['dust_pct'] = min(120, $out['dust_pct']);
    $out['boss_pct'] = min(150, $out['boss_pct']);
    return $out;
}

function islandPlusAlchemyBuffs($db, int $uid): array {
    static $cache = [];
    if (!isset($cache[$uid])) $cache[$uid] = islandPlusAlchemyBuffsFromKeys(islandPlusAlchemyUnlocked($db, $uid));
    return $cache[$uid];
}

/** 当前用户所有来源的星尘收益加成百分比（卡牌战队 + 炼金工坊），无加成时为 0 */
function gameIslandDustBonusPercent($db, int $uid): int {
    static $cache = [];
    if (!isset($cache[$uid])) {
        $squad = islandPlusSquadBonuses($db, $uid);
        $alch = islandPlusAlchemyBuffs($db, $uid);
        $cache[$uid] = (int)$squad['dust_pct'] + (int)$alch['dust_pct'];
    }
    return $cache[$uid];
}

/** 对基础星尘奖励应用星尘收益加成（pct=0 时严格等于原值） */
function gameIslandBonusDust(int $base, int $pct): int {
    if ($base <= 0 || $pct <= 0) return $base;
    return $base + (int)floor($base * $pct / 100);
}

/** 合并后的 36 张元素卡视图（供图鉴/战队/祈愿弹窗使用） */
function islandPlusCardCatalogView($db, int $uid): array {
    $owned = islandPlusCardsOwned($db, $uid);
    $state = islandPlusUserStateRow($db, $uid);
    $squad = islandPlusSquadNos($state);
    $defs = islandPlusStatDefs();
    $out = [];
    foreach (islandPlusElementCatalog() as $c) {
        $no = (int)$c['no'];
        $stat = (string)$c['stat'];
        $def = $defs[$stat] ?? ['label' => $stat, 'unit' => ''];
        $mine = $owned[$no] ?? null;
        if ($mine) {
            $level = max(1, min(10, (int)$mine['level']));
            $copies = max(1, (int)$mine['copies']);
            $awaken = islandPlusAwakenFromCopies($copies);
            $levelVal = islandPlusCardValue($stat, (int)$c['base_val'], $level);
            $cur = islandPlusCardEffectiveValue($stat, (int)$c['base_val'], $level, $copies);
            $next = $level < 10 ? islandPlusCardEffectiveValue($stat, (int)$c['base_val'], $level + 1, $copies) : null;
            $nextAwakenAt = islandPlusNextAwakenCopies($copies);
            $cost = $level < 10 ? islandPlusUpgradeCost($level) : null;
            $out[] = array_merge($c, [
                'stat_label' => $def['label'], 'unit' => $def['unit'],
                'level_val' => $levelVal, 'awaken' => $awaken, 'max_awaken' => islandPlusMaxAwaken(),
                'awaken_bonus' => islandPlusAwakenBonus($stat, $awaken),
                'cur_val' => $cur, 'next_val' => $next,
                'skill' => islandPlusSkillText($stat, $cur),
                'skill_next' => $next !== null ? islandPlusSkillText($stat, $next) : null,
                'awaken_next_skill' => $nextAwakenAt !== null
                    ? islandPlusSkillText($stat, islandPlusCardEffectiveValue($stat, (int)$c['base_val'], $level, $nextAwakenAt))
                    : null,
                'next_awaken_copies' => $nextAwakenAt,
                'owned' => true, 'level' => $level, 'copies' => $copies,
                'upgrade_cost' => $cost, 'in_squad' => in_array($no, $squad, true),
            ]);
        } else {
            $cur = islandPlusCardEffectiveValue($stat, (int)$c['base_val'], 1, 1);
            $next = islandPlusCardEffectiveValue($stat, (int)$c['base_val'], 2, 1);
            $out[] = array_merge($c, [
                'stat_label' => $def['label'], 'unit' => $def['unit'],
                'level_val' => islandPlusCardValue($stat, (int)$c['base_val'], 1), 'awaken' => 0, 'max_awaken' => islandPlusMaxAwaken(),
                'awaken_bonus' => 0,
                'cur_val' => $cur, 'next_val' => $next,
                'skill' => islandPlusSkillText($stat, $cur),
                'skill_next' => islandPlusSkillText($stat, $next),
                'awaken_next_skill' => islandPlusSkillText($stat, islandPlusCardEffectiveValue($stat, (int)$c['base_val'], 1, 2)),
                'next_awaken_copies' => 2,
                'owned' => false, 'level' => 0, 'copies' => 0,
                'upgrade_cost' => null, 'in_squad' => false,
            ]);
        }
    }
    return $out;
}

function islandPlusPullStatsPayload(array $stateRow): array {
    $stats = [
        'total_pulls' => max(0, (int)($stateRow['total_pulls'] ?? 0)),
        'total_ssr' => max(0, (int)($stateRow['total_ssr'] ?? 0)),
        'total_sr' => max(0, (int)($stateRow['total_sr'] ?? 0)),
        'ssr_pity_sum' => max(0, (int)($stateRow['ssr_pity_sum'] ?? 0)),
        'pity' => max(0, (int)($stateRow['pity'] ?? 0)),
    ];
    $luck = islandPlusLuckProfile($stats);
    return [
        'total_pulls' => $stats['total_pulls'],
        'total_ssr' => $stats['total_ssr'],
        'total_sr' => $stats['total_sr'],
        'avg_ssr' => $luck['avg_ssr'],
        'luck' => $luck,
    ];
}

function islandPlusStatePublic(array $stateRow): array {
    return [
        'dust' => (int)($stateRow['dust'] ?? 0),
        'essence' => (int)($stateRow['essence'] ?? 0),
        'pity' => (int)($stateRow['pity'] ?? 0),
        'free_pull_available' => ((string)($stateRow['free_pull_date'] ?? '') !== platformChinaDate()),
        'squad' => islandPlusSquadNos($stateRow),
        'tickets' => (int)($stateRow['pull_tickets'] ?? 0),
        'wish_no' => max(0, (int)($stateRow['wish_no'] ?? 0)),
        'wish_points' => max(0, min(100, (int)($stateRow['wish_points'] ?? 0))),
        'pull_stats' => islandPlusPullStatsPayload($stateRow),
    ];
}

function islandPlusCardsBootstrap($db, int $uid): array {
    $state = islandPlusUserStateRow($db, $uid);
    $catalog = islandPlusCardCatalogView($db, $uid);
    $ownedCount = 0;
    foreach ($catalog as $c) { if ($c['owned']) $ownedCount++; }
    return [
        'catalog' => $catalog,
        'owned_count' => $ownedCount,
        'dust' => (int)($state['dust'] ?? 0),
        'essence' => (int)($state['essence'] ?? 0),
        'squad' => islandPlusSquadNos($state),
        'pity' => (int)($state['pity'] ?? 0),
        'pity_ssr' => 30,
        'free_pull_available' => ((string)($state['free_pull_date'] ?? '') !== platformChinaDate()),
        'tickets' => (int)($state['pull_tickets'] ?? 0),
        'wish_no' => max(0, (int)($state['wish_no'] ?? 0)),
        'wish_points' => max(0, min(100, (int)($state['wish_points'] ?? 0))),
        'wish_max' => 100,
        'wish_step' => 50,
        'max_awaken' => islandPlusMaxAwaken(),
        'pull_stats' => islandPlusPullStatsPayload($state),
        'prices' => ['single' => 20, 'ten' => 180],
        'rates' => ['SSR' => 6, 'SR' => 24, 'R' => 70],
        'max_level' => 10,
        'bonuses' => islandPlusSquadBonuses($db, $uid),
    ];
}

// ===================== 服务端权威战局（game_island_runs） =====================

/** 计算开局状态（爱心与三种道具次数）：基础值 + 战队卡牌加成（上限封顶） */
function islandPlusRunInitialState($db, int $uid): array {
    $b = islandPlusSquadBonuses($db, $uid);
    return [
        'max_hearts' => min(6, 3 + (int)$b['heart_bonus']),
        'hearts_left' => min(6, 3 + (int)$b['heart_bonus']),
        'power_left' => [
            'eliminate' => min(5, 1 + (int)$b['eliminate_bonus']),
            'shield' => min(5, 1 + (int)$b['shield_bonus']),
            'swap' => min(5, 1 + (int)$b['swap_bonus']),
        ],
        'shield_on' => 0,
    ];
}

function gameIslandRunCreate($db, int $uid, string $mode, string $nodeKey, int $level, string $bossId, array $pick): array {
    $init = islandPlusRunInitialState($db, $uid);
    $maxEnergy = islandPlusMaxEnergy();
    $energy = islandPlusInitialEnergy();
    $armorMax = 0;
    $armorLeft = 0;
    $armorBreakBonus = 40;
    $boss = null;
    $isPractice = false;
    $bossHpInit = 0;
    $bossMaxHpInit = 0;
    if ($mode === 'boss') {
        $today = platformChinaDate();
        $boss = islandPlusBossById($bossId) ?: islandPlusTodayBoss($today);
        $daily = gameIslandBossEnsureDaily($db, $uid, $today, $boss);
        $bossMaxHpInit = (int)($daily['max_hp'] ?? $boss['max_hp']);
        $isPractice = ((int)($daily['cleared'] ?? 0) === 1);
        $bossHpInit = $isPractice ? $bossMaxHpInit : max(0, (int)$daily['hp_left']);
        $armorMax = max(0, (int)($boss['armor_max'] ?? 120));
        $armorBreakBonus = (int)($boss['armor_break_bonus'] ?? 40);
        // 跨局进入时若 Boss 已处于狂暴且仍有足够血量（≥护甲值），本局一开始即带护甲；残血 Boss 不再额外加甲
        if ($bossHpInit > 0 && $bossHpInit <= $bossMaxHpInit * 0.5 && $bossHpInit >= $armorMax && $armorMax > 0) {
            $armorLeft = $armorMax;
        }
    }
    $token = bin2hex(random_bytes(24));
    $meta = [
        'power_left' => $init['power_left'],
        'shield_on' => 0,
        'max_hearts' => $init['max_hearts'],
        'hearts_left' => $init['hearts_left'],
        'correct_count' => 0,
        'combo' => 0,
        'max_combo' => 0,
        'damage_total' => 0,
        'results' => [],
        'shown_at' => [],
        'started_at' => time(),
        'boss_id' => $bossId,
        'boss_defeated' => false,
        'game_over' => false,
        'energy' => $energy,
        'max_energy' => $maxEnergy,
        'armor_left' => $armorLeft,
        'armor_max' => $armorMax,
        'armor_awarded' => $armorLeft > 0,
        'skill_reqs' => [],
        'boss_practice' => $isPractice,
        'boss_hp_left' => $bossHpInit,
        'boss_max_hp' => $bossMaxHpInit,
    ];
    dbQuery($db, 'DELETE FROM game_island_runs WHERE expires_at<CURRENT_TIMESTAMP', []);
    dbQuery($db,
        "INSERT INTO game_island_runs(token,user_id,mode,node_key,level,boss_id,questions,meta,status,expires_at)
         VALUES(?,?,?,?,?,?,?,?,'playing',datetime('now','+3 hours'))",
        [$token, $uid, $mode, $nodeKey, $level, $bossId, json_encode($pick['answers'], JSON_UNESCAPED_UNICODE), json_encode($meta, JSON_UNESCAPED_UNICODE)]
    );
    return ['token' => $token, 'state' => [
        'max_hearts' => $init['max_hearts'],
        'hearts_left' => $init['hearts_left'],
        'power_left' => $init['power_left'],
        'shield_on' => 0,
    ], 'combat' => [
        'energy' => $energy, 'max_energy' => $maxEnergy,
        'armor_left' => $armorLeft, 'armor_max' => $armorMax,
        'armor_break_bonus' => $armorBreakBonus,
        'boss_hp_left' => $bossHpInit,
        'boss_max_hp' => $bossMaxHpInit,
        'boss_practice' => $isPractice,
    ], 'boss_skills' => $mode === 'boss' ? islandPlusBossSkillMap((string)($boss['id'] ?? $bossId), count($pick['answers'])) : []];
}

function gameIslandRunRow($db, int $uid, string $token): ?array {
    if ($token === '') return null;
    $row = dbFetchOne($db, 'SELECT * FROM game_island_runs WHERE token=? AND user_id=?', [$token, $uid]);
    return $row ?: null;
}

/** 星级：60 分 1 星，80 分 2 星，100 分 3 星；第 10 轮加入能量、领主回合技能与狂暴护甲 */
function gameIslandRunAnswer($db, int $uid, array $row, int $questionId, int $picked, int $elapsedMs): array {
    $mode = (string)$row['mode'];
    if ($row['status'] !== 'playing') jsonOut(false, '本局已结算，请重新开始');
    if (!empty($row['expires_at']) && strtotime($row['expires_at'] . ' UTC') < time() - 60) jsonOut(false, '本局已过期，请重新开始');
    $questions = json_decode((string)$row['questions'], true) ?: [];
    $key = (string)$questionId;
    if (!isset($questions[$key])) jsonOut(false, '题目不存在');

    $meta = json_decode((string)$row['meta'], true) ?: [];
    $results = is_array($meta['results'] ?? null) ? $meta['results'] : [];
    $q = $questions[$key];
    $answer = (int)$q['answer'];
    $optionCount = (int)($q['option_count'] ?? count($q['options'] ?? []));
    $bossIdForSkill = (string)($row['boss_id'] ?? '') !== '' ? (string)$row['boss_id'] : (string)($meta['boss_id'] ?? '');
    $skill = $mode === 'boss' ? islandPlusBossSkillForQuestion($bossIdForSkill, $questionId) : null;
    $skillJamLocked = (bool)($skill && $skill['effect'] === 'thunder_jam');

    // 幂等回放：同一题重复提交（网络重试）直接返回首次判题结果，不重复扣血/计伤/扣能量
    if (isset($results[$key])) {
        $prev = $results[$key];
        $replay = [
            'correct' => (bool)$prev['correct'], 'answer' => $answer,
            'explanation' => (string)($q['explanation'] ?? ''), 'replayed' => true,
            'combo' => (int)$prev['combo'], 'max_combo' => (int)$prev['max_combo'],
            'hearts_left' => (int)$prev['hearts_left'], 'shield_used' => (bool)($prev['shield_used'] ?? false),
            'reaction' => (string)($prev['reaction'] ?? ''), 'power_left' => $meta['power_left'] ?? null,
        ];
        foreach (['energy', 'max_energy', 'energy_gain', 'armor_left', 'armor_max', 'armor_damage', 'armor_gained'] as $f) {
            if (isset($prev[$f])) $replay[$f] = (int)$prev[$f];
        }
        foreach (['armor_broken', 'skill_triggered'] as $f) {
            if (isset($prev[$f])) $replay[$f] = (bool)$prev[$f];
        }
        foreach (['skill_note', 'boss_skill'] as $f) {
            if (isset($prev[$f])) $replay[$f] = $prev[$f];
        }
        if ($mode === 'boss') {
            foreach (['damage', 'boss_hp_left', 'boss_max_hp', 'boss_phase'] as $f) { if (isset($prev[$f])) $replay[$f] = (int)$prev[$f]; }
            $replay['boss_defeated'] = (bool)($prev['boss_defeated'] ?? false);
            $replay['boss_killed_now'] = (bool)($prev['boss_killed_now'] ?? false);
            if (!empty($prev['boss_reward'])) $replay['boss_reward'] = $prev['boss_reward'];
        }
        $replay['skill_jam_locked'] = $skillJamLocked;
        $remainingReplay = false;
        foreach ($questions as $qk => $qq) { if (!isset($results[(string)$qk])) { $remainingReplay = true; break; } }
        $replay['has_remaining'] = $remainingReplay;
        return $replay;
    }

    if (!empty($meta['game_over'])) {
        jsonOut(false, $mode === 'boss' && !empty($meta['boss_defeated']) ? '领主已被击败，请结算本局' : '爱心已用完，请结算本局');
    }
    if ($picked < 0 || $picked >= $optionCount) jsonOut(false, '选项无效');

    $maxEnergy = islandPlusMaxEnergy();
    $energy = max(0, min($maxEnergy, (int)($meta['energy'] ?? islandPlusInitialEnergy())));
    $correct = ($picked === $answer);
    $hearts = (int)($meta['hearts_left'] ?? 3);
    $shieldUsed = false;
    $skillTriggered = false;
    $skillNote = '';
    $energyBonusGain = 0;
    $hpDamageForQuest = 0;

    if (!$correct) {
        if ((int)($meta['shield_on'] ?? 0) > 0) {
            $shieldUsed = true;
            $meta['shield_on'] = 0;
            if ($skill && islandPlusBossSkillHeartPenalty($skill) > 0) {
                $skillNote = '护心盾抵挡了领主技能「' . $skill['badge'] . '」的全部伤害';
            }
        } else {
            $penalty = islandPlusBossSkillHeartPenalty($skill);
            $hearts = max(0, $hearts - 1 - $penalty);
            if ($penalty > 0) {
                $skillTriggered = true;
                $skillNote = '领主技能「' . $skill['badge'] . '」额外冲击：多扣 ' . $penalty . ' 颗爱心';
            } elseif ($skill && $skill['effect'] === 'thunder_jam') {
                $skillNote = '电磁干扰下答错，节奏被打乱';
            }
        }
        $meta['combo'] = 0;
    } else {
        $meta['correct_count'] = (int)($meta['correct_count'] ?? 0) + 1;
        $meta['combo'] = (int)($meta['combo'] ?? 0) + 1;
        $meta['max_combo'] = max((int)($meta['max_combo'] ?? 0), (int)$meta['combo']);
    }
    $meta['hearts_left'] = $hearts;
    $reaction = islandPlusComboReaction((int)($meta['combo'] ?? 0));
    $resp = [
        'correct' => $correct, 'answer' => $answer,
        'explanation' => (string)($q['explanation'] ?? ''),
        'combo' => (int)($meta['combo'] ?? 0), 'max_combo' => (int)($meta['max_combo'] ?? 0),
        'hearts_left' => $hearts, 'shield_used' => $shieldUsed, 'reaction' => $reaction,
        'power_left' => $meta['power_left'] ?? null,
    ];

    if ($mode === 'boss') {
        $today = platformChinaDate();
        $boss = islandPlusBossById($bossIdForSkill) ?: islandPlusTodayBoss($today);
        $daily = gameIslandBossEnsureDaily($db, $uid, $today, $boss);
        $bossMaxHp = (int)($daily['max_hp'] ?? $boss['max_hp']);
        $armorMax = max(0, (int)($boss['armor_max'] ?? (int)($meta['armor_max'] ?? 120)));
        $armorBreakBonus = max(0, (int)($boss['armor_break_bonus'] ?? 40));
        if ($correct) {
            $elapsed = max(0, min(120000, $elapsedMs));
            $speedBonus = $elapsed <= 3000 ? 40 : max(0, (int)round(40 - ($elapsed - 3000) / 400));
            $combo = (int)$meta['combo'];
            $comboMult = 1 + min(1.0, max(0, $combo - 1) * 0.15);
            $baseDmg = (int)round((90 + $speedBonus) * $comboMult);
            $bonuses = islandPlusSquadBonuses($db, $uid);
            $alch = islandPlusAlchemyBuffs($db, $uid);
            $weakPct = gameIslandSquadWeakMatched($db, $uid, $boss) ? 30 : 0;
            $mult = 1 + ((int)$bonuses['boss_pct'] + (int)$alch['boss_pct'] + $weakPct) / 100;
            $damage = max(1, (int)round($baseDmg * $mult));

            $mod = $skill ? islandPlusBossSkillModifyDamage($skill['effect'], $damage, $elapsed) : ['damage' => $damage, 'true_bonus' => 0, 'energy_bonus' => 0, 'triggered' => false, 'note' => ''];
            $damageAfterMod = (int)$mod['damage'];
            $trueBonus = (int)$mod['true_bonus'];
            $energyBonusGain += (int)$mod['energy_bonus'];
            $skillTriggered = (bool)$mod['triggered'];
            $skillNote = (string)$mod['note'];

            // 护甲吸收：先扣护甲再扣生命；击破护甲触发破甲追加伤害与能量奖励
            $armorBefore = max(0, (int)($meta['armor_left'] ?? 0));
            $armorDamage = min($armorBefore, $damageAfterMod);
            $hpDamage = $damageAfterMod - $armorDamage;
            $meta['armor_left'] = $armorBefore - $armorDamage;
            $armorBroken = false;
            if ($armorBefore > 0 && (int)$meta['armor_left'] === 0) {
                $hpDamage += $armorBreakBonus;
                $armorBroken = true;
                $energyBonusGain += 1;
                $skillNote = trim(($skillNote !== '' ? $skillNote . ' · ' : '') . '破甲成功！追加 ' . $armorBreakBonus . ' 伤害并回复 1⚡ 能量');
            }
            $hpDamage += $trueBonus;

            $hpTrackNow = !empty($meta['boss_practice'])
                ? (int)($meta['boss_hp_left'] ?? $bossMaxHp)
                : max(0, (int)dbFetchOne($db, 'SELECT hp_left FROM game_island_boss_daily WHERE user_id=? AND boss_date=?', [$uid, $today])['hp_left']);
            $out = gameIslandBossApplyHpDamage($db, $uid, $boss, $hpDamage, $today, $meta, false, $hpTrackNow);
            $armorGained = 0;
            // 本击把 Boss 打进狂暴（未击杀）时展开一次元素护甲，后续题目由护甲吸收伤害
            if (empty($out['boss_defeated']) && (int)$out['hp_left'] > 0 && (int)$out['hp_left'] <= $bossMaxHp * 0.5 && empty($meta['armor_awarded'])) {
                $meta['armor_left'] = $armorMax;
                $meta['armor_awarded'] = true;
                $armorGained = $armorMax;
            }
            $hpDamageForQuest = $hpDamage;
            $resp['damage'] = $hpDamage;
            $resp['armor_damage'] = $armorDamage;
            $resp['armor_left'] = (int)$meta['armor_left'];
            $resp['armor_max'] = $armorMax;
            $resp['armor_gained'] = $armorGained;
            $resp['armor_broken'] = $armorBroken;
            $resp['boss_hp_left'] = (int)$out['hp_left'];
            $resp['boss_max_hp'] = $bossMaxHp;
            $resp['boss_phase'] = (int)$out['phase'];
            $resp['boss_defeated'] = (bool)$out['boss_defeated'];
            $resp['boss_killed_now'] = (bool)$out['killed_now'];
            if (!empty($out['reward'])) $resp['boss_reward'] = $out['reward'];
        } else {
            $hpLeftNow = !empty($meta['boss_practice'])
                ? (int)($meta['boss_hp_left'] ?? $bossMaxHp)
                : max(0, (int)(dbFetchOne($db, 'SELECT hp_left FROM game_island_boss_daily WHERE user_id=? AND boss_date=?', [$uid, $today])['hp_left'] ?? $daily['hp_left']));
            $bossDefeated = !empty($meta['boss_defeated']) || (!empty($meta['boss_practice']) ? $hpLeftNow <= 0 : ((bool)($daily['cleared'] ?? false) || $hpLeftNow <= 0));
            $resp['damage'] = 0;
            $resp['armor_damage'] = 0;
            $resp['armor_left'] = (int)($meta['armor_left'] ?? 0);
            $resp['armor_max'] = $armorMax;
            $resp['armor_gained'] = 0;
            $resp['armor_broken'] = false;
            $resp['boss_hp_left'] = $hpLeftNow;
            $resp['boss_max_hp'] = $bossMaxHp;
            $resp['boss_defeated'] = $bossDefeated;
            $resp['boss_phase'] = $hpLeftNow <= 0 ? 3 : ($hpLeftNow <= $bossMaxHp * 0.5 ? 2 : 1);
            $resp['boss_killed_now'] = false;
        }
        if (!empty($meta['boss_defeated']) || !empty($resp['boss_defeated'])) $meta['game_over'] = true;
        if ($skill) {
            $resp['boss_skill'] = ['name' => $skill['name'], 'badge' => $skill['badge']];
            $resp['skill_triggered'] = $skillTriggered;
            $resp['skill_note'] = $skillNote;
        }
    }

    if ($correct) {
        $beforeEnergy = $energy;
        $energy = min($maxEnergy, $energy + 1 + $energyBonusGain);
        $resp['energy_gain'] = $energy - $beforeEnergy;
    } else {
        $resp['energy_gain'] = 0;
    }
    $meta['energy'] = $energy;
    $resp['energy'] = $energy;
    $resp['max_energy'] = $maxEnergy;
    $resp['skill_jam_locked'] = $skillJamLocked && !$correct;
    $remainingUnanswered = false;
    foreach ($questions as $qk => $qq) { if (!isset($results[(string)$qk])) { $remainingUnanswered = true; break; } }
    $resp['has_remaining'] = $remainingUnanswered;

    if ($hearts <= 0) $meta['game_over'] = true;
    $results[$key] = array_merge($resp, ['picked' => $picked]);
    $meta['results'] = $results;
    $meta['shown_at'] = is_array($meta['shown_at'] ?? null) ? $meta['shown_at'] : [];
    unset($meta['shown_at'][$key]);
    dbQuery($db, 'UPDATE game_island_runs SET meta=?, updated_at=CURRENT_TIMESTAMP WHERE token=? AND user_id=?', [json_encode($meta, JSON_UNESCAPED_UNICODE), $row['token'], $uid]);

    // 第 10 轮委托计数：只统计非幂等回放的新作答
    if (function_exists('islandQuestBump')) {
        if ($correct) {
            islandQuestBump($db, $uid, 'correct', 1);
            islandQuestBumpMax($db, $uid, 'max_combo', (int)$meta['combo']);
        }
        if ($mode === 'boss' && $hpDamageForQuest > 0) islandQuestBump($db, $uid, 'boss_damage', $hpDamageForQuest);
    }
    return $resp;
}

/**
 * 对领主造成生命伤害并处理跨局血量、狂暴、首次击杀原子发奖（普通攻击与元素爆裂共用）。
 * 会原地更新 $meta['damage_total'] / boss_defeated / game_over。
 */
function gameIslandBossApplyHpDamage($db, int $uid, array $boss, int $hpDamage, string $today, array &$meta, bool $inTransaction = false, ?int $trackHp = null): array {
    $daily = gameIslandBossEnsureDaily($db, $uid, $today, $boss);
    $bossMaxHp = max(1, (int)($daily['max_hp'] ?? $boss['max_hp']));
    $practice = !empty($meta['boss_practice']);
    $hpBefore = $trackHp !== null ? max(0, $trackHp) : max(0, (int)($daily['hp_left'] ?? $bossMaxHp));
    if ($hpBefore <= 0) {
        $meta['boss_defeated'] = true;
        return ['hp_left' => 0, 'max_hp' => $bossMaxHp, 'damage' => 0, 'killed_now' => false, 'boss_defeated' => true, 'reward' => null, 'phase' => 3];
    }
    $hpDamage = max(0, $hpDamage);
    $hpAfter = max(0, $hpBefore - $hpDamage);
    $meta['damage_total'] = (int)($meta['damage_total'] ?? 0) + $hpDamage;

    $reward = null;
    $killedGranted = false;
    if ($practice) {
        // 切磋演习：今日首杀已领过，打满额虚拟血条以刷新单局最高伤害，不改动真实剩余血量、不重复发首杀奖励
        $meta['boss_hp_left'] = $hpAfter;
        $alreadyDefeated = !empty($meta['boss_defeated']);
        if ($hpAfter <= 0 || $alreadyDefeated) {
            $meta['boss_defeated'] = true;
            $meta['game_over'] = true;
        }
        $defeatedNow = $hpAfter <= 0 || $alreadyDefeated;
        return [
            'hp_left' => $hpAfter, 'max_hp' => $bossMaxHp, 'damage' => $hpDamage,
            'killed_now' => ($hpAfter <= 0 && !$alreadyDefeated), 'boss_defeated' => $defeatedNow, 'reward' => null,
            'phase' => $hpAfter <= 0 ? 3 : ($hpAfter <= $bossMaxHp * 0.5 ? 2 : 1),
        ];
    }

    dbQuery($db, 'UPDATE game_island_boss_daily SET hp_left=MAX(0, hp_left-?), total_damage=total_damage+?, updated_at=CURRENT_TIMESTAMP WHERE user_id=? AND boss_date=?', [$hpDamage, $hpDamage, $uid, $today]);
    if ($hpAfter <= 0) {
        // 首次击败：条件更新 + reward_claimed 原子占位保证并发下只发一次奖励
        dbQuery($db, 'UPDATE game_island_boss_daily SET cleared=1, updated_at=CURRENT_TIMESTAMP WHERE user_id=? AND boss_date=? AND cleared=0', [$uid, $today]);
        $claimed = dbFetchOne($db, 'SELECT reward_claimed FROM game_island_boss_daily WHERE user_id=? AND boss_date=?', [$uid, $today]);
        if ($claimed && (int)$claimed['reward_claimed'] === 0) {
            dbQuery($db, 'UPDATE game_island_boss_daily SET reward_claimed=1, updated_at=CURRENT_TIMESTAMP WHERE user_id=? AND boss_date=? AND reward_claimed=0', [$uid, $today]);
            if ($db->changes() > 0) {
                $reward = gameIslandBossGrantKillReward($db, $uid, !$inTransaction);
                $killedGranted = true;
            }
        }
    }
    $meta['boss_hp_left'] = $hpAfter;
    $alreadyDefeated = !empty($meta['boss_defeated']);
    if ($hpAfter <= 0 || $alreadyDefeated) {
        $meta['boss_defeated'] = true;
        $meta['game_over'] = true;
    }
    $defeatedNow = $hpAfter <= 0 || $alreadyDefeated;
    return [
        'hp_left' => $hpAfter, 'max_hp' => $bossMaxHp, 'damage' => $hpDamage,
        'killed_now' => $killedGranted, 'boss_defeated' => $defeatedNow, 'reward' => $reward,
        'phase' => $hpAfter <= 0 ? 3 : ($hpAfter <= $bossMaxHp * 0.5 ? 2 : 1),
    ];
}

/** 道具（排除两项 / 护心盾 / 换一题）：次数由服务端记录与扣减 */
function gameIslandRunPower($db, int $uid, array $row, string $power): array {
    if ($row['status'] !== 'playing') jsonOut(false, '本局已结算，不能使用道具');
    $meta = json_decode((string)$row['meta'], true) ?: [];
    if (!empty($meta['game_over'])) jsonOut(false, '本局已结束，请结算后重新开始');
    $questions = json_decode((string)$row['questions'], true) ?: [];
    $results = is_array($meta['results'] ?? null) ? $meta['results'] : [];
    $powerLeft = is_array($meta['power_left'] ?? null) ? $meta['power_left'] : ['eliminate' => 0, 'shield' => 0, 'swap' => 0];
    $questionId = platformReqInt('question_id', -1);
    $key = (string)$questionId;

    if ($power === 'eliminate') {
        if (!isset($questions[$key])) jsonOut(false, '题目不存在');
        if (isset($results[$key])) jsonOut(false, '本题已作答，不能再使用道具');
        $skillBossId = (string)($row['boss_id'] ?? '');
        $pSkill = ($row['mode'] === 'boss' && $skillBossId !== '') ? islandPlusBossSkillForQuestion($skillBossId, $questionId) : null;
        if ($pSkill && $pSkill['effect'] === 'thunder_jam') {
            jsonOut(false, '⚡ 电磁干扰中：领主封锁了本题的「排除两项」，突破干扰答对可获 +40% 伤害');
        }
        $elimCache = is_array($meta['elim_cache'] ?? null) ? $meta['elim_cache'] : [];
        // 同一题重复调用幂等返回同一组排除项（不重复扣次数、不可穷举答案）
        if (isset($elimCache[$key])) {
            return ['power' => 'eliminate', 'eliminated' => $elimCache[$key], 'power_left' => $powerLeft, 'replayed' => true];
        }
        if ((int)($powerLeft['eliminate'] ?? 0) <= 0) jsonOut(false, '排除两项次数已用完');
        $q = $questions[$key];
        $optionCount = (int)($q['option_count'] ?? count($q['options'] ?? []));
        $answer = (int)$q['answer'];
        if ($optionCount < 2 || $answer < 0 || $answer >= $optionCount) jsonOut(false, '本局题目已失效，请重新开始');
        $wrong = [];
        for ($i = 0; $i < $optionCount; $i++) { if ($i !== $answer) $wrong[] = $i; }
        $take = min(2, max(0, count($wrong) - 1));
        $seed = (int)hexdec(substr(md5($row['token'] . ':' . $key . ':' . md5((string)$q['content'])), 0, 8));
        for ($i = count($wrong) - 1; $i > 0; $i--) {
            $seed = (int)(($seed * 1103515245 + 12345) & 0x7fffffff);
            $j = $seed % ($i + 1);
            [$wrong[$i], $wrong[$j]] = [$wrong[$j], $wrong[$i]];
        }
        $eliminated = array_slice($wrong, 0, $take);
        sort($eliminated);
        $powerLeft['eliminate'] = (int)$powerLeft['eliminate'] - 1;
        $meta['power_left'] = $powerLeft;
        $elimCache[$key] = $eliminated;
        $meta['elim_cache'] = $elimCache;
        dbQuery($db, 'UPDATE game_island_runs SET meta=?, updated_at=CURRENT_TIMESTAMP WHERE token=? AND user_id=?', [json_encode($meta, JSON_UNESCAPED_UNICODE), $row['token'], $uid]);
        return ['power' => 'eliminate', 'eliminated' => $eliminated, 'power_left' => $powerLeft];
    }

    if ($power === 'shield') {
        if (isset($results[$key]) && $key !== '-1') jsonOut(false, '本题已作答，不能再使用道具');
        if ((int)($powerLeft['shield'] ?? 0) <= 0) jsonOut(false, '护心盾次数已用完');
        if ((int)($meta['shield_on'] ?? 0) > 0) jsonOut(false, '护心盾已生效中，无需重复使用');
        $powerLeft['shield'] = (int)$powerLeft['shield'] - 1;
        $meta['power_left'] = $powerLeft;
        $meta['shield_on'] = 1;
        dbQuery($db, 'UPDATE game_island_runs SET meta=?, updated_at=CURRENT_TIMESTAMP WHERE token=? AND user_id=?', [json_encode($meta, JSON_UNESCAPED_UNICODE), $row['token'], $uid]);
        return ['power' => 'shield', 'shield_on' => true, 'power_left' => $powerLeft];
    }

    if ($power === 'swap') {
        if (!isset($questions[$key])) jsonOut(false, '题目不存在');
        if (isset($results[$key])) jsonOut(false, '本题已作答，不能再使用道具');
        if ((int)($powerLeft['swap'] ?? 0) <= 0) jsonOut(false, '换一题次数已用完');
        $usedContents = [];
        foreach ($questions as $qq) $usedContents[md5((string)$qq['content'])] = true;
        $replacement = gameIslandFindReplacement($db, (string)$row['mode'], (string)$row['node_key'], (int)$row['level'], $usedContents);
        if (!$replacement) jsonOut(false, '题库里暂时没有可替换的新题目了');
        $questions[$key] = $replacement['answer'];
        $item = $replacement['item'];
        // 换题后保持本题在当前战局中的题号不变（否则前端会拿新题的 question_id=0 去提交判题）
        $item['question_id'] = $questionId;
        $powerLeft['swap'] = (int)$powerLeft['swap'] - 1;
        $meta['power_left'] = $powerLeft;
        $meta['shown_at'] = is_array($meta['shown_at'] ?? null) ? $meta['shown_at'] : [];
        unset($meta['shown_at'][$key]);
        if (is_array($meta['elim_cache'] ?? null)) unset($meta['elim_cache'][$key]);
        dbQuery($db, 'UPDATE game_island_runs SET questions=?, meta=?, updated_at=CURRENT_TIMESTAMP WHERE token=? AND user_id=?', [json_encode($questions, JSON_UNESCAPED_UNICODE), json_encode($meta, JSON_UNESCAPED_UNICODE), $row['token'], $uid]);
        return ['power' => 'swap', 'swapped' => true, 'item' => $item, 'power_left' => $powerLeft];
    }

    jsonOut(false, '不支持的道具');
    return [];
}

/** 结算入口：原子占用 status='settled' 后按模式落库发奖，结果写入 result 供幂等回放 */
function gameIslandRunSettle($db, int $uid, string $token): array {
    $row = gameIslandRunRow($db, $uid, $token);
    if (!$row) jsonOut(false, '本局不存在或已过期');
    if ($row['status'] === 'settled') {
        $res = json_decode((string)$row['result'], true);
        if (is_array($res)) { $res['replayed'] = true; return $res; }
        jsonOut(false, '本局已处理');
    }
    if ($row['status'] !== 'playing') jsonOut(false, '本局已失效');
    $claim = dbQuery($db, "UPDATE game_island_runs SET status='settled', updated_at=CURRENT_TIMESTAMP WHERE token=? AND user_id=? AND status='playing'", [$token, $uid]);
    if ($db->changes() < 1) {
        $again = gameIslandRunRow($db, $uid, $token);
        if ($again && $again['status'] === 'settled') {
            $res = json_decode((string)$again['result'], true);
            if (is_array($res)) { $res['replayed'] = true; return $res; }
        }
        jsonOut(false, '本局已处理，请稍后查看成绩');
    }
    // 每场战局只计 1 次完成结算（上方原子占用 status='settled' 成功才会走到这里，回放不会重复计数）
    if (function_exists('islandQuestBump')) islandQuestBump($db, $uid, 'settle', 1);

    $questions = json_decode((string)$row['questions'], true) ?: [];
    $meta = json_decode((string)$row['meta'], true) ?: [];
    $results = is_array($meta['results'] ?? null) ? $meta['results'] : [];
    $total = count($questions);
    $answered = count($results);
    $correct = (int)($meta['correct_count'] ?? 0);
    $mode = (string)$row['mode'];
    $score = $total > 0 ? (int)round($correct * 100 / $total) : 0;
    $stars = gameIslandStarsForScore($score);
    $cleared = ($score >= 60);

    $data = [];
    if ($mode === 'level') {
        $data = gameIslandSettleLevel($db, $uid, (string)$row['node_key'], (int)$row['level'], $score, $stars, $correct, $total, $meta);
    } elseif ($mode === 'daily') {
        $data = gameIslandSettleDaily($db, $uid, $score, $correct, $total, $meta);
    } elseif ($mode === 'boss') {
        $data = gameIslandSettleBoss($db, $uid, (string)$row['boss_id'], $meta, $correct, $score, $total);
    } elseif ($mode === 'tower') {
        $data = gameIslandSettleTower($db, $uid, $meta, $correct, $total);
    }
    $payload = array_merge([
        'mode' => $mode, 'score' => $score, 'stars' => $stars, 'cleared' => $cleared,
        'correct_count' => $correct, 'total' => $total, 'answered_count' => $answered,
        'max_combo' => (int)($meta['max_combo'] ?? 0), 'hearts_left' => (int)($meta['hearts_left'] ?? 0),
        'combo' => (int)($meta['combo'] ?? 0), 'replayed' => false,
    ], $data);
    dbQuery($db, 'UPDATE game_island_runs SET result=?, updated_at=CURRENT_TIMESTAMP WHERE token=? AND user_id=?', [json_encode($payload, JSON_UNESCAPED_UNICODE), $token, $uid]);
    return $payload;
}

function gameIslandSettleLevel($db, int $uid, string $nodeKey, int $level, int $score, int $stars, int $correct, int $total, array $meta): array {
    $node = gameIslandNodeByKey($nodeKey);
    if (!$node) jsonOut(false, '关卡不存在');
    $level = max(1, min(3, $level));
    $status = $score >= 60 ? 'cleared' : 'playing';
    // 解锁校验（第一站默认解锁）
    $nodes = gameIslandNodes();
    $index = 0;
    foreach ($nodes as $i => $n) { if ($n['key'] === $nodeKey) { $index = $i; break; } }
    if ($index > 0) {
        $prevKey = $nodes[$index - 1]['key'];
        $prevCleared = (int)(dbFetchOne($db, "SELECT COUNT(*) AS c FROM game_progress WHERE user_id=? AND game_key='island' AND node_key=? AND status='cleared'", [$uid, $prevKey])['c'] ?? 0);
        if ($prevCleared < 1) jsonOut(false, '请先完成上一站至少一个关卡');
    }
    $prev = dbFetchOne($db, "SELECT status, best_score, stars FROM game_progress WHERE user_id=? AND game_key='island' AND node_key=? AND level=?", [$uid, $nodeKey, $level]);
    $firstClear = ($status === 'cleared' && (!$prev || $prev['status'] !== 'cleared'));
    $prevStars = (int)($prev['stars'] ?? 0);
    $clearStars = $status === 'cleared' ? $stars : 0;
    $starGain = $status === 'cleared' ? max(0, $clearStars - $prevStars) : 0;

    $clearedAt = $status === 'cleared' ? platformNowUtc() : null;
    dbQuery($db, "INSERT INTO game_progress(user_id, game_key, node_key, level, status, score, best_score, stars, attempts, cleared_at)
        VALUES(?, 'island', ?, ?, ?, ?, ?, ?, 1, ?)
        ON CONFLICT(user_id, game_key, node_key, level) DO UPDATE SET
            status=CASE WHEN excluded.status='cleared' THEN 'cleared' ELSE game_progress.status END,
            score=excluded.score,
            best_score=MAX(game_progress.best_score, excluded.best_score),
            stars=MAX(game_progress.stars, excluded.stars),
            attempts=game_progress.attempts + 1,
            cleared_at=COALESCE(game_progress.cleared_at, excluded.cleared_at),
            updated_at=CURRENT_TIMESTAMP",
        [$uid, $nodeKey, $level, $status, $score, $score, $clearStars, $clearedAt]);
    if ($status === 'cleared') platformStatsBump('game_island_cleared');

    $pct = gameIslandDustBonusPercent($db, $uid);
    $dustBase = ($firstClear ? gameIslandFirstClearDust() : 0) + $starGain * 5;
    $dustAwarded = gameIslandBonusDust($dustBase, $pct);
    $essenceAwarded = ($firstClear ? 5 : 0) + $starGain * 3;
    $siteBuilt = false;
    if ($dustAwarded > 0) gameIslandAddDust($db, $uid, $dustAwarded);
    if ($essenceAwarded > 0) {
        dbQuery($db, 'UPDATE game_island_state SET essence=essence+?, updated_at=CURRENT_TIMESTAMP WHERE user_id=?', [$essenceAwarded, $uid]);
    }
    if ($firstClear) {
        gameIslandStateEnsure($db, $uid);
        $built = dbFetchOne($db, 'SELECT level FROM game_island_buildings WHERE user_id=? AND node_key=?', [$uid, $nodeKey]);
        if (!$built) {
            dbQuery($db, 'INSERT OR IGNORE INTO game_island_buildings(user_id, node_key, level, last_harvest_at) VALUES(?, ?, 1, CURRENT_TIMESTAMP)', [$uid, $nodeKey]);
            $siteBuilt = true;
        }
    }
    $row = dbFetchOne($db, "SELECT * FROM game_progress WHERE user_id=? AND game_key='island' AND node_key=? AND level=?", [$uid, $nodeKey, $level]);
    $row['cleared_at'] = platformUtcToChina($row['cleared_at'] ?? null);
    return [
        'node_key' => $nodeKey, 'level' => $level, 'stars' => $clearStars,
        'progress' => $row, 'first_clear' => $firstClear, 'star_gain' => $starGain,
        'dust_awarded' => $dustAwarded, 'essence_awarded' => $essenceAwarded, 'site_built' => $siteBuilt,
        'aggregate' => gameIslandAggregate($db, $uid), 'build' => gameIslandBuildState($db, $uid),
    ];
}

function gameIslandSettleDaily($db, int $uid, int $score, int $correct, int $total, array $meta): array {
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
    $dustAwarded = 0;
    $essenceAwarded = 0;
    if ($award > 0) {
        try {
            $change = platformPointChange($uid, $award, '化学小岛每日试炼达标', 'game_daily_trial', 'game_island_daily', 0, $uid);
            $balance = (int)($change['balance'] ?? $balance);
            dbQuery($db, 'UPDATE game_island_daily SET points_awarded=? WHERE user_id=? AND challenge_date=?', [$award, $uid, $today]);
            platformStatsBump('game_island_daily_clear');
        } catch (Throwable $e) {
            error_log('island daily points failed: ' . $e->getMessage());
            $award = 0;
        }
    }
    if ($award > 0) {
        $pct = gameIslandDustBonusPercent($db, $uid);
        $dustAwarded = gameIslandBonusDust(gameIslandDailyDust(), $pct);
        $essenceAwarded = 5;
        gameIslandAddDust($db, $uid, $dustAwarded);
        dbQuery($db, 'UPDATE game_island_state SET essence=essence+?, updated_at=CURRENT_TIMESTAMP WHERE user_id=?', [$essenceAwarded, $uid]);
    }
    $record = dbFetchOne($db, 'SELECT challenge_date, score, best_score, attempts, points_awarded FROM game_island_daily WHERE user_id=? AND challenge_date=?', [$uid, $today]);
    return [
        'award' => $award, 'points_awarded' => $award, 'points' => $balance,
        'record' => $record, 'streak' => gameIslandDailyStreak($db, $uid),
        'aggregate' => gameIslandAggregate($db, $uid), 'dust_awarded' => $dustAwarded,
        'essence_awarded' => $essenceAwarded, 'build' => gameIslandBuildState($db, $uid),
    ];
}

function gameIslandSettleBoss($db, int $uid, string $bossId, array $meta, int $correct, int $score, int $total): array {
    $today = platformChinaDate();
    $boss = islandPlusBossById($bossId) ?: islandPlusTodayBoss($today);
    $daily = gameIslandBossEnsureDaily($db, $uid, $today, $boss);
    $runDamage = (int)($meta['damage_total'] ?? 0);
    dbQuery($db, 'UPDATE game_island_boss_daily SET best_damage=MAX(best_damage, ?), updated_at=CURRENT_TIMESTAMP WHERE user_id=? AND boss_date=?', [$runDamage, $uid, $today]);
    // 每次结算按答对题数发放小额星尘补给（答对 ≥2 题才发，单局最多 12；每日补给上限 36 星尘防刷经济，首杀大奖与冲榜不受影响）
    $grindCap = 36;
    $alreadyGrind = function_exists('islandQuestMetricValue') ? islandQuestMetricValue($db, $uid, 'boss_grind_dust', $today) : 0;
    $rawGrind = $correct >= 2 ? min(12, $correct * 2) : 0;
    $grindDust = max(0, min($rawGrind, $grindCap - $alreadyGrind));
    if ($grindDust > 0) {
        gameIslandAddDust($db, $uid, $grindDust);
        if (function_exists('islandQuestBump')) islandQuestBump($db, $uid, 'boss_grind_dust', $grindDust, $today);
    }
    $row = dbFetchOne($db, 'SELECT * FROM game_island_boss_daily WHERE user_id=? AND boss_date=?', [$uid, $today]);
    return [
        'boss' => [
            'id' => $boss['id'], 'name' => $boss['name'], 'color' => $boss['color'],
            'hp_left' => (int)($row['hp_left'] ?? 0), 'max_hp' => (int)($row['max_hp'] ?? $boss['max_hp']),
            'cleared' => ((int)($row['cleared'] ?? 0)) > 0, 'run_damage' => $runDamage,
            'total_damage' => (int)($row['total_damage'] ?? 0), 'best_damage' => (int)($row['best_damage'] ?? 0),
            'attempts' => (int)($row['attempts'] ?? 0),
        ],
        'dust_awarded' => $grindDust, 'essence_awarded' => 0, 'grind_dust_left' => max(0, $grindCap - $alreadyGrind - $grindDust),
        'build' => gameIslandBuildState($db, $uid),
    ];
}

/**
 * 题塔结算：层数 = 答对题数；分数 = 层数×10 + 最高连对×5 + 剩余爱心×10（gameIslandTowerScore）。
 * 星尘补给每答对 1 层 2✦、单局上限 20✦、每日 40✦ 封顶；首次突破 10 层 +15✦、首次登顶 20 层 +25✦（一次性）；
 * 单局 ≥15 层再发 5✨ 精华。分数/星级/通关判定覆盖通用结算字段（payload 合并时后写优先）。
 */
function gameIslandSettleTower($db, int $uid, array $meta, int $correct, int $total): array {
    $floor = max(0, min((int)$correct, (int)$total));
    $maxCombo = max(0, (int)($meta['max_combo'] ?? 0));
    $heartsLeft = max(0, (int)($meta['hearts_left'] ?? 0));
    $score = function_exists('gameIslandTowerScore') ? gameIslandTowerScore($floor, $maxCombo, $heartsLeft) : ($floor * 10 + $maxCombo * 5 + $heartsLeft * 10);
    $cleared = $total > 0 && $floor >= $total;
    $stars = $cleared ? 3 : ($floor >= 15 ? 2 : ($floor >= 10 ? 1 : 0));

    $prev = dbFetchOne($db, 'SELECT best_score, best_floor FROM game_island_tower WHERE user_id=?', [$uid]);
    $prevBestFloor = (int)($prev['best_floor'] ?? 0);
    $prevBestScore = (int)($prev['best_score'] ?? 0);
    dbQuery($db, "INSERT INTO game_island_tower(user_id, best_score, best_floor, runs, updated_at)
        VALUES(?,?,?,1,CURRENT_TIMESTAMP)
        ON CONFLICT(user_id) DO UPDATE SET
            best_score=MAX(game_island_tower.best_score, excluded.best_score),
            best_floor=MAX(game_island_tower.best_floor, excluded.best_floor),
            runs=game_island_tower.runs + 1,
            updated_at=CURRENT_TIMESTAMP",
        [$uid, $score, $floor]);
    platformStatsBump('game_island_tower_run');

    // 星尘补给：每层 2✦ 单局上限 20，每日 40 封顶（复用委托指标的当日计数口径）
    $today = platformChinaDate();
    $grindCap = 40;
    $alreadyGrind = function_exists('islandQuestMetricValue') ? islandQuestMetricValue($db, $uid, 'tower_grind_dust', $today) : 0;
    $rawGrind = min(20, $floor * 2);
    $grindDust = max(0, min($rawGrind, $grindCap - $alreadyGrind));
    if ($grindDust > 0) {
        gameIslandAddDust($db, $uid, $grindDust);
        if (function_exists('islandQuestBump')) islandQuestBump($db, $uid, 'tower_grind_dust', $grindDust, $today);
    }
    // 一次性里程碑：首次突破 10 层 +15✦、首次登顶 20 层 +25✦
    $milestone = 0;
    if ($prevBestFloor < 10 && $floor >= 10) $milestone += 15;
    if ($prevBestFloor < 20 && $floor >= 20) $milestone += 25;
    if ($milestone > 0) gameIslandAddDust($db, $uid, $milestone);
    // 高层精华：单局 ≥15 层 +5✨
    $essence = $floor >= 15 ? 5 : 0;
    if ($essence > 0) {
        gameIslandStateEnsure($db, $uid);
        dbQuery($db, 'UPDATE game_island_state SET essence=essence+?, updated_at=CURRENT_TIMESTAMP WHERE user_id=?', [$essence, $uid]);
    }
    // 每日登塔礼：单局达到 10 层即可领一次 +10✦ +2✨（按北京时间刷新，走一次性台账防重）
    $dailyBonus = 0;
    if ($floor >= 10 && islandClaimOnce($db, $uid, 'tower_daily_' . $today, ['dust' => 10, 'essence' => 2])) {
        $dailyBonus = 10;
    }

    return [
        'mode' => 'tower', 'score' => $score, 'stars' => $stars, 'cleared' => $cleared,
        'floor' => $floor, 'best_floor' => max($prevBestFloor, $floor),
        'new_record' => $score > $prevBestScore,
        'dust_awarded' => $grindDust + $milestone + $dailyBonus, 'milestone_awarded' => $milestone,
        'daily_bonus' => $dailyBonus, 'essence_awarded' => $essence + ($dailyBonus ? 2 : 0),
        'grind_dust_left' => max(0, $grindCap - $alreadyGrind - $grindDust),
        'tower' => gameIslandTowerState($db, $uid), 'build' => gameIslandBuildState($db, $uid),
    ];
}

function gameIslandBossEnsureDaily($db, int $uid, string $today, array $boss): array {
    $row = dbFetchOne($db, 'SELECT * FROM game_island_boss_daily WHERE user_id=? AND boss_date=?', [$uid, $today]);
    if ($row) return $row;
    dbQuery($db, 'INSERT OR IGNORE INTO game_island_boss_daily(user_id, boss_date, boss_id, hp_left, max_hp) VALUES(?,?,?,?,?)', [$uid, $today, $boss['id'], (int)$boss['max_hp'], (int)$boss['max_hp']]);
    return dbFetchOne($db, 'SELECT * FROM game_island_boss_daily WHERE user_id=? AND boss_date=?', [$uid, $today]) ?: [];
}

/** 首次击败领主的固定奖励（积分调用平台积分系统，星尘/精华/击杀数走小岛账本） */
function gameIslandBossGrantKillReward($db, int $uid, bool $useTransaction = true): array {
    $pointsSetting = max(0, platformSettingInt('platform.island_boss_points', 20));
    $points = 0;
    try {
        // 外层已开事务时传 useTransaction=false 复用外层写锁，避免 SQLite 嵌套 BEGIN IMMEDIATE 失败导致回滚误伤
        platformPointChange($uid, $pointsSetting, '化学小岛 · 讨伐元素领主', 'game_island_boss', 'game_island_boss_daily', 0, $uid, $useTransaction);
        $points = $pointsSetting;
    } catch (Throwable $e) {
        error_log('island boss points failed: ' . $e->getMessage());
    }
    $dust = 40;
    $essence = 30;
    gameIslandStateEnsure($db, $uid);
    dbQuery($db, 'UPDATE game_island_state SET dust=dust+?, essence=essence+?, boss_kills=boss_kills+1, updated_at=CURRENT_TIMESTAMP WHERE user_id=?', [$dust, $essence, $uid]);
    return ['points' => $points, 'dust' => $dust, 'essence' => $essence];
}

/** 当前战队是否含当天领主的弱点元素（触发 +30% 克制伤害） */
function gameIslandSquadWeakMatched($db, int $uid, array $boss): bool {
    $state = islandPlusUserStateRow($db, $uid);
    $squad = islandPlusSquadNos($state);
    foreach ($squad as $no) { if (in_array($no, $boss['weak_elements'], true)) return true; }
    return false;
}

// ===================== 祈愿（元素召唤）与战队操作 =====================

function islandPlusPullCardByRarity(string $rarity, array $pool): int {
    return $pool[random_int(0, count($pool) - 1)];
}

function islandPlusRarityEssence(string $rarity): int {
    if ($rarity === 'SSR') return 50;
    if ($rarity === 'SR') return 20;
    return 8;
}

/**
 * 元素祈愿：单抽 / 十连 / 每日免费单抽 / 祈愿券混合抵扣十连。
 * - 30 抽 SSR 保底（出 SSR 清零）、十连必含 SR+（原规则与基础概率保持不变）
 * - 心愿定轨：心愿值满 100 下次 SSR 必中心愿元素，未中心愿 +50，命中清零（更换心愿保留心愿值）
 * - 星魂觉醒：重复卡累计 2/4/6 张自动点亮 1/2/3 星魂，与等级共同决定出战属性；重复精华照常发放
 * - 全程 BEGIN IMMEDIATE 事务包裹：扣券/扣星尘/发卡/写统计与历史要么全部成功，要么完整回滚
 */
function islandPlusHandlePull($db, int $uid): void {
    if (!siteRateAllowed('game_island_pull_' . $uid, 30, 60)) jsonOut(false, '召唤过于频繁，请稍后再试');
    $times = platformReqInt('times', 1) === 10 ? 10 : 1;
    $useFree = platformReqInt('use_free', 0) === 1;
    $ticketReq = max(0, min($times, platformReqInt('use_ticket', 0)));
    if ($useFree && $times !== 1) jsonOut(false, '免费召唤仅限单抽');
    if ($useFree && $ticketReq > 0) jsonOut(false, '免费召唤与祈愿券召唤请选择一种');
    $prices = ['single' => 20, 'ten' => 180];

    $byRarity = ['SSR' => [], 'SR' => [], 'R' => []];
    $meta = [];
    foreach (islandPlusElementCatalog() as $c) {
        $byRarity[$c['rarity']][] = (int)$c['no'];
        $meta[(int)$c['no']] = $c;
    }
    $defs = islandPlusStatDefs();

    if (!$db->exec('BEGIN IMMEDIATE')) jsonOut(false, '祈愿通道繁忙，请稍后再试');
    try {
        gameIslandStateEnsure($db, $uid);
        $state = dbFetchOne($db, 'SELECT * FROM game_island_state WHERE user_id=?', [$uid]) ?: [];
        $today = platformChinaDate();
        $freeAvailable = ((string)($state['free_pull_date'] ?? '') !== $today);
        $ticketsBalance = max(0, (int)($state['pull_tickets'] ?? 0));
        $ticketUsed = 0;
        $cost = 0;

        if ($useFree) {
            if (!$freeAvailable) throw new RuntimeException('今天的免费召唤已使用，明天再来');
            dbQuery($db, 'UPDATE game_island_state SET free_pull_date=?, updated_at=CURRENT_TIMESTAMP WHERE user_id=?', [$today, $uid]);
        } else {
            if ($ticketReq > $ticketsBalance) {
                throw new RuntimeException('祈愿券不足：当前有 ' . $ticketsBalance . ' 张，完成每日全勤宝箱或成长任务可获得');
            }
            $ticketUsed = $ticketReq;
            $cost = islandPlusPullDustCost($times, $ticketUsed, $prices);
            if ($ticketUsed > 0) {
                dbQuery($db, 'UPDATE game_island_state SET pull_tickets=pull_tickets-?, updated_at=CURRENT_TIMESTAMP WHERE user_id=? AND pull_tickets>=?', [$ticketUsed, $uid, $ticketUsed]);
                if ($db->changes() < 1) throw new RuntimeException('祈愿券状态已变化，请刷新后重试');
            }
            if ($cost > 0) {
                if ((int)$state['dust'] < $cost) {
                    $tip = $ticketUsed > 0 ? '（用 ' . $ticketUsed . ' 张券抵扣后仍需 ' . $cost . ' ✦）' : '（需要 ' . $cost . ' ✦）';
                    throw new RuntimeException('星尘不足' . $tip . '：去闯关拿首通、炼金发现新配方或收挂机星尘吧');
                }
                dbQuery($db, 'UPDATE game_island_state SET dust=dust-?, updated_at=CURRENT_TIMESTAMP WHERE user_id=? AND dust>=?', [$cost, $uid, $cost]);
                if ($db->changes() < 1) throw new RuntimeException('星尘不足，请刷新后重试');
            }
        }

        $owned = islandPlusCardsOwned($db, $uid);
        $pity = max(0, min(29, (int)($state['pity'] ?? 0)));
        $wishNo = (int)($state['wish_no'] ?? 0);
        if (!in_array($wishNo, $byRarity['SSR'], true)) $wishNo = 0;
        $wishPoints = max(0, min(100, (int)($state['wish_points'] ?? 0)));
        $squad = islandPlusSquadNos($state);
        $results = [];
        $essenceTotal = 0;
        $gotSrPlus = false;
        $ssrCount = 0;
        $srOnlyCount = 0;
        $ssrPitySumAdd = 0;
        $awakenUpsTotal = 0;
        $anyWishGuaranteed = false;
        $holoCount = 0;
        $foilCount = 0;
        $batchId = bin2hex(random_bytes(6));
        $source = $useFree ? 'free' : ($ticketUsed > 0 ? ($cost > 0 ? 'mix' : 'ticket') : 'dust');

        for ($i = 0; $i < $times; $i++) {
            $pityBefore = $pity;
            $pity++;
            $rarity = '';
            if ($pity >= 30) {
                $rarity = 'SSR';
            } else {
                $roll = random_int(1, 10000);
                if ($roll <= 600) $rarity = 'SSR';
                elseif ($roll <= 3000) $rarity = 'SR';
                else $rarity = 'R';
            }
            // 十连保底：第 10 抽仍无 SR+，强制提升到 SR（若随机已出 SR+ 不触发）
            if ($times === 10 && $i === 9 && !$gotSrPlus && $rarity === 'R') {
                $rarity = 'SR';
            }
            if ($rarity === 'SSR' || $rarity === 'SR') $gotSrPlus = true;

            $wishHit = false;
            $wishGuaranteed = false;
            if ($rarity === 'SSR') {
                $ssrCount++;
                $ssrPitySumAdd += $pity;
                $pick = islandPlusWishSsrPick($byRarity['SSR'], $wishNo, $wishPoints);
                $no = $pick['no'];
                $wishHit = $pick['wish_hit'];
                $wishGuaranteed = $pick['wish_guaranteed'];
                if ($wishGuaranteed) $anyWishGuaranteed = true;
                $wishPoints = $pick['wish_points_after'];
                $pity = 0;
            } else {
                if ($rarity === 'SR') $srOnlyCount++;
                $no = islandPlusPullCardByRarity($rarity, $byRarity[$rarity]);
            }

            $c = $meta[$no];
            // 卡面种类：标准 / 闪光(精华+50%) / 星耀(精华+100%)，稀有度越高越容易出
            $variant = islandPlusRollVariant($rarity);
            if ($variant === 'holo') $holoCount++;
            elseif ($variant === 'foil') $foilCount++;
            $isOwned = isset($owned[$no]);
            $awakenBefore = $isOwned ? islandPlusAwakenFromCopies((int)$owned[$no]['copies']) : 0;
            $essenceGain = 0;
            if ($isOwned) {
                $essenceGain = islandPlusVariantEssence(islandPlusRarityEssence($rarity), $variant);
                $essenceTotal += $essenceGain;
                dbQuery($db, 'UPDATE game_island_cards SET copies=copies+1, updated_at=CURRENT_TIMESTAMP WHERE user_id=? AND element_no=?', [$uid, $no]);
                $owned[$no]['copies'] = (int)$owned[$no]['copies'] + 1;
                $levelAfter = (int)$owned[$no]['level'];
            } else {
                $owned[$no] = ['level' => 1, 'copies' => 1];
                dbQuery($db, 'INSERT INTO game_island_cards(user_id, element_no, level, copies) VALUES(?,?,1,1)', [$uid, $no]);
                if (count($squad) < 3 && !in_array($no, $squad, true)) $squad[] = $no;
                $levelAfter = 1;
            }
            $copiesAfter = (int)$owned[$no]['copies'];
            $awakenAfter = islandPlusAwakenFromCopies($copiesAfter);
            $awakenUp = max(0, $awakenAfter - $awakenBefore);
            $awakenUpsTotal += $awakenUp > 0 ? 1 : 0;
            $stat = (string)$c['stat'];
            $skillVal = islandPlusCardEffectiveValue($stat, (int)$c['base_val'], $levelAfter, $copiesAfter);

            dbQuery($db,
                'INSERT INTO game_island_pull_history(user_id, pull_batch, element_no, rarity, is_new, copies, awaken_up, wish_hit, wish_guaranteed, pity_before, source, variant) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',
                [$uid, $batchId, $no, $rarity, $isOwned ? 0 : 1, $copiesAfter, $awakenUp > 0 ? 1 : 0, $wishHit ? 1 : 0, $wishGuaranteed ? 1 : 0, $pityBefore, $source, $variant]
            );

            $results[] = [
                'no' => $no, 'symbol' => $c['symbol'], 'name' => $c['name'], 'rarity' => $rarity,
                'color' => $c['color'], 'cat' => $c['cat'], 'group' => $c['group'], 'period' => $c['period'],
                'fact' => $c['fact'], 'stat_label' => $defs[$stat]['label'] ?? $stat,
                'skill' => islandPlusSkillText($stat, $skillVal), 'skill_val' => $skillVal,
                'is_new' => !$isOwned, 'essence_gained' => $essenceGain,
                'level' => $levelAfter, 'copies' => $copiesAfter,
                'awaken' => $awakenAfter, 'awaken_before' => $awakenBefore, 'awaken_up' => $awakenUp,
                'max_awaken' => islandPlusMaxAwaken(),
                'wish_hit' => $wishHit, 'wish_guaranteed' => $wishGuaranteed,
                'variant' => $variant, 'variant_label' => islandPlusVariantLabel($variant),
                'variant_bonus' => islandPlusVariantEssenceBonusPct($variant),
                'pity_before' => $pityBefore,
            ];
        }

        $squadUpd = json_encode(array_values($squad), JSON_UNESCAPED_UNICODE);
        dbQuery($db,
            'UPDATE game_island_state SET pity=?, squad=?, essence=essence+?, wish_points=?, total_pulls=total_pulls+?, total_ssr=total_ssr+?, total_sr=total_sr+?, ssr_pity_sum=ssr_pity_sum+?, updated_at=CURRENT_TIMESTAMP WHERE user_id=?',
            [$pity, $squadUpd, $essenceTotal, $wishPoints, $times, $ssrCount, $srOnlyCount, $ssrPitySumAdd, $uid]
        );
        // 祈愿流水仅保留最近 200 条
        dbQuery($db, 'DELETE FROM game_island_pull_history WHERE user_id=? AND id NOT IN (SELECT id FROM game_island_pull_history WHERE user_id=? ORDER BY id DESC LIMIT 200)', [$uid, $uid]);
        if (function_exists('islandQuestBump')) {
            islandQuestBump($db, $uid, 'pull', $times);
            islandQuestBump($db, $uid, 'total_pull', $times, 'all');
        }
        $db->exec('COMMIT');
    } catch (Throwable $e) {
        try { $db->exec('ROLLBACK'); } catch (Throwable $_) {}
        jsonOut(false, $e->getMessage() !== '' ? $e->getMessage() : '召唤失败，请稍后再试');
        return;
    }

    $fresh = islandPlusUserStateRow($db, $uid);
    $catalog = islandPlusCardCatalogView($db, $uid);
    $bonuses = islandPlusSquadBonusesFrom($uid, $squad, islandPlusCardsOwned($db, $uid));
    if ($anyWishGuaranteed) {
        $msg = '命定星轨亮起！心愿元素跨越星海而来！';
    } elseif ($ssrCount >= 2) {
        $msg = '欧气爆发！一次召唤连获 ' . $ssrCount . ' 张 SSR！';
    } elseif ($ssrCount === 1) {
        $msg = '星光璀璨！召唤到了 SSR 元素！';
    } else {
        $msg = '召唤完成，愿元素之力与你同在';
    }
    if ($awakenUpsTotal > 0) $msg .= '（' . $awakenUpsTotal . ' 张卡牌点亮新星魂）';
    if ($holoCount > 0) $msg .= '（✨ ' . $holoCount . ' 张星耀卡面降临！）';
    elseif ($foilCount > 0) $msg .= '（✦ ' . $foilCount . ' 张闪光卡面）';
    jsonOut(true, $msg, [
        'results' => $results, 'essence_gained' => $essenceTotal,
        'state' => islandPlusStatePublic($fresh),
        'catalog' => $catalog, 'bonuses' => $bonuses,
        'cost' => $cost, 'tickets_used' => $ticketUsed,
        'used_free' => $useFree, 'used_ticket' => $ticketUsed > 0,
        'batch_id' => $batchId,
        'ssr_count' => $ssrCount, 'multi_ssr' => $ssrCount >= 2,
        'variants' => ['holo' => $holoCount, 'foil' => $foilCount],
        'wish_no' => $wishNo, 'wish_points' => $wishPoints,
        'pull_stats' => islandPlusPullStatsPayload($fresh),
    ]);
}

/** 心愿定轨目标设置：0 取消心愿，或选择 SSR 元素 1(H)/6(C)/8(O)/26(Fe)；已积攒心愿值跨目标保留 */
function islandPlusHandleWishSet($db, int $uid): void {
    if (!siteRateAllowed('game_island_wish_' . $uid, 20, 60)) jsonOut(false, '心愿调整太频繁，请稍后再试');
    $wishNo = platformReqInt('wish_no', 0);
    $valid = [0, 1, 6, 8, 26];
    if (!in_array($wishNo, $valid, true)) jsonOut(false, '心愿目标只能选择传说元素 H 氢 / C 碳 / O 氧 / Fe 铁（或设为无）');
    gameIslandStateEnsure($db, $uid);
    dbQuery($db, 'UPDATE game_island_state SET wish_no=?, updated_at=CURRENT_TIMESTAMP WHERE user_id=?', [$wishNo, $uid]);
    $fresh = islandPlusUserStateRow($db, $uid);
    $wp = max(0, min(100, (int)($fresh['wish_points'] ?? 0)));
    if ($wishNo === 0) {
        $msg = '已取消心愿目标，积攒的 ' . $wp . ' 点心愿值已为你保留';
    } else {
        foreach (islandPlusElementCatalog() as $c) {
            if ((int)$c['no'] === $wishNo) {
                $msg = '已锁定心愿：' . $c['symbol'] . ' ' . $c['name'] . ($wp >= 100 ? '（命定已就绪，下次 SSR 必中！）' : '（心愿值 ' . $wp . '/100）');
                break;
            }
        }
    }
    jsonOut(true, $msg, [
        'wish_no' => $wishNo, 'wish_points' => $wp, 'state' => islandPlusStatePublic($fresh),
    ]);
}

/** 祈愿记录与欧气统计（只读）：按批次聚合最近记录 + 个人累计出金统计 */
function islandPlusPullHistoryPayload($db, int $uid, int $limit = 60): array {
    $limit = max(10, min(200, $limit));
    $meta = [];
    foreach (islandPlusElementCatalog() as $c) $meta[(int)$c['no']] = $c;
    $rows = dbFetchAll($db,
        'SELECT id, pull_batch, element_no, rarity, is_new, copies, awaken_up, wish_hit, wish_guaranteed, pity_before, source, variant, created_at
         FROM game_island_pull_history WHERE user_id=? ORDER BY id DESC LIMIT ' . $limit,
        [$uid]
    );
    $items = [];
    $batchesMap = [];
    $batchOrder = [];
    foreach ($rows as $r) {
        $no = (int)$r['element_no'];
        $m = $meta[$no] ?? ['symbol' => '?', 'name' => '', 'color' => '#94a3b8'];
        $isSsr = (string)$r['rarity'] === 'SSR';
        $item = [
            'id' => (int)$r['id'], 'batch' => (string)$r['pull_batch'],
            'no' => $no, 'symbol' => $m['symbol'], 'name' => $m['name'], 'rarity' => (string)$r['rarity'],
            'color' => $m['color'], 'is_new' => (int)$r['is_new'] === 1, 'copies' => (int)$r['copies'],
            'awaken_up' => (int)$r['awaken_up'], 'wish_hit' => (int)$r['wish_hit'] === 1,
            'wish_guaranteed' => (int)$r['wish_guaranteed'] === 1,
            'pity_before' => (int)$r['pity_before'], 'gap' => $isSsr ? (int)$r['pity_before'] + 1 : null,
            'source' => (string)$r['source'], 'created_at' => (string)$r['created_at'],
            'variant' => (string)($r['variant'] ?? ''), 'variant_label' => islandPlusVariantLabel((string)($r['variant'] ?? '')),
        ];
        $items[] = $item;
        $b = $item['batch'];
        if (!isset($batchesMap[$b])) {
            $batchesMap[$b] = ['batch' => $b, 'source' => $item['source'], 'created_at' => $item['created_at'], 'items' => [], 'ssr_count' => 0, 'sr_count' => 0, 'new_count' => 0];
            $batchOrder[] = $b;
        }
        $batchesMap[$b]['items'][] = $item;
        if ($item['rarity'] === 'SSR') $batchesMap[$b]['ssr_count']++;
        elseif ($item['rarity'] === 'SR') $batchesMap[$b]['sr_count']++;
        if ($item['is_new']) $batchesMap[$b]['new_count']++;
    }
    $batches = [];
    foreach ($batchOrder as $b) {
        // 批次内恢复抽卡先后顺序（id 升序），更符合逐张回顾直觉
        $list = $batchesMap[$b]['items'];
        usort($list, static fn(array $x, array $y): int => $x['id'] <=> $y['id']);
        $batchesMap[$b]['items'] = $list;
        $batches[] = $batchesMap[$b];
    }
    $state = islandPlusUserStateRow($db, $uid);
    return [
        'items' => $items, 'batches' => $batches,
        'pull_stats' => islandPlusPullStatsPayload($state),
        'pity' => max(0, (int)($state['pity'] ?? 0)),
        'wish_no' => max(0, (int)($state['wish_no'] ?? 0)),
        'wish_points' => max(0, min(100, (int)($state['wish_points'] ?? 0))),
    ];
}

function islandPlusHandlePullHistory($db, int $uid): void {
    if (!siteRateAllowed('game_island_history_' . $uid, 60, 60)) jsonOut(false, '查询太频繁，请稍后再试');
    jsonOut(true, '', islandPlusPullHistoryPayload($db, $uid, platformReqInt('limit', 60)));
}

/** 战队操作：equip / unequip / upgrade / auto */
function islandPlusHandleSquadAction($db, int $uid): void {
    if (!siteRateAllowed('game_island_squad_' . $uid, 40, 60)) jsonOut(false, '操作过于频繁，请稍后再试');
    $op = platformReq('op', '');
    $no = platformReqInt('element_no', 0);
    $replaceNo = platformReqInt('replace_no', 0);
    gameIslandStateEnsure($db, $uid);
    $state = islandPlusUserStateRow($db, $uid);
    $squad = islandPlusSquadNos($state);
    $owned = islandPlusCardsOwned($db, $uid);
    $msg = '已更新战队';
    $changed = true;

    if ($op === 'equip') {
        if (!isset($owned[$no])) jsonOut(false, '还没有获得这张元素卡，先去祈愿召唤吧');
        if (in_array($no, $squad, true)) {
            jsonOut(true, '这张卡已经在出战队列里了', [
                'changed' => false, 'catalog' => islandPlusCardCatalogView($db, $uid), 'squad' => $squad,
                'bonuses' => islandPlusSquadBonusesFrom($uid, $squad, $owned), 'state' => islandPlusStatePublic(islandPlusUserStateRow($db, $uid)),
            ]);
        }
        if (count($squad) >= 3) {
            if (!in_array($replaceNo, $squad, true)) jsonOut(false, '战队已满（3 张），请先下阵一张或指定要替换的卡牌');
            $squad = array_map(static fn($n) => $n === $replaceNo ? $no : $n, $squad);
            $msg = '已替换出战卡牌';
        } else {
            $squad[] = $no;
            $msg = '已编入战队';
        }
        $squad = array_values(array_unique($squad));
    } elseif ($op === 'unequip') {
        $before = count($squad);
        $squad = array_values(array_filter($squad, static fn($n) => $n !== $no));
        $changed = count($squad) < $before;
        $msg = $changed ? '已下阵' : '这张卡不在战队中';
    } elseif ($op === 'upgrade') {
        if (!isset($owned[$no])) jsonOut(false, '还没有获得这张元素卡');
        $level = (int)$owned[$no]['level'];
        if ($level >= 10) jsonOut(false, '这张卡已经升到满级 Lv.10 了');
        $cost = islandPlusUpgradeCost($level);
        $essence = (int)($state['essence'] ?? 0);
        $dust = (int)($state['dust'] ?? 0);
        if ($essence < $cost['essence']) jsonOut(false, '元素精华不足，还差 ' . ($cost['essence'] - $essence) . ' ✨（祈愿重复卡 / 炼金发现 / 领主讨伐可获得精华）');
        if ($dust < $cost['dust']) jsonOut(false, '星尘不足，升级需要 ' . $cost['dust'] . ' ✦ 星尘');
        dbQuery($db, 'UPDATE game_island_state SET essence=essence-?, dust=dust-?, updated_at=CURRENT_TIMESTAMP WHERE user_id=? AND essence>=? AND dust>=?', [$cost['essence'], $cost['dust'], $uid, $cost['essence'], $cost['dust']]);
        if ($db->changes() < 1) jsonOut(false, '资源不足或状态已变化，请刷新后重试');
        dbQuery($db, 'UPDATE game_island_cards SET level=level+1, updated_at=CURRENT_TIMESTAMP WHERE user_id=? AND element_no=? AND level=?', [$uid, $no, $level]);
        $owned[$no]['level'] = $level + 1;
        $msg = '升级成功！' . ($squad && in_array($no, $squad, true) ? '出战加成已提升' : '编入战队即可生效');
    } elseif ($op === 'auto') {
        // 从已拥有卡中选综合收益最高的 3 张：先按单卡战力取前 16 张，再枚举组合精确评分
        if (!$owned) jsonOut(false, '还没有元素卡，先去祈愿召唤吧');
        $metas = [];
        foreach (islandPlusElementCatalog() as $c) $metas[(int)$c['no']] = $c;
        $weight = ['heart' => 55, 'shield' => 30, 'eliminate' => 28, 'swap' => 20, 'boss_pct' => 2.2, 'dust_pct' => 1.8];
        $rank = [];
        foreach ($owned as $cardNo => $info) {
            $m = $metas[$cardNo] ?? null;
            if (!$m) continue;
            $val = islandPlusCardValue((string)$m['stat'], (int)$m['base_val'], (int)$info['level']);
            $base = (int)(($weight[$m['stat']] ?? 2) * $val);
            $rar = $m['rarity'] === 'SSR' ? 45 : ($m['rarity'] === 'SR' ? 20 : 0);
            $rank[$cardNo] = $base + $rar + (int)$info['level'];
        }
        arsort($rank);
        $cands = array_slice(array_keys($rank), 0, 16);
        $bestScore = -1;
        $bestCombo = [];
        $n = count($cands);
        for ($i = 0; $i < $n; $i++) {
            for ($j = $i + 1; $j < $n; $j++) {
                for ($k = $j + 1; $k < $n; $k++) {
                    $combo = [$cands[$i], $cands[$j], $cands[$k]];
                    $b = islandPlusSquadBonusesFrom($uid, $combo, $owned);
                    $score = $b['boss_pct'] * 2.4 + $b['heart_bonus'] * 70 + $b['shield_bonus'] * 32
                        + $b['eliminate_bonus'] * 24 + $b['swap_bonus'] * 18 + $b['dust_pct'] * 1.8;
                    if ($score > $bestScore) { $bestScore = $score; $bestCombo = $combo; }
                }
            }
        }
        if (!$bestCombo) {
            // 少于 3 张：全部上阵
            $bestCombo = array_slice(array_keys($rank), 0, 3);
        }
        $squad = array_values($bestCombo);
        $msg = '已按当前卡池自动排出最强战队';
    } else {
        jsonOut(false, '不支持的操作');
    }

    $squadJson = json_encode(array_values($squad), JSON_UNESCAPED_UNICODE);
    dbQuery($db, 'UPDATE game_island_state SET squad=?, updated_at=CURRENT_TIMESTAMP WHERE user_id=?', [$squadJson, $uid]);
    $fresh = islandPlusUserStateRow($db, $uid);
    $bonuses = islandPlusSquadBonusesFrom($uid, $squad, islandPlusCardsOwned($db, $uid));
    jsonOut(true, $msg, [
        'changed' => $changed, 'op' => $op, 'catalog' => islandPlusCardCatalogView($db, $uid),
        'squad' => array_values($squad), 'bonuses' => $bonuses, 'state' => islandPlusStatePublic($fresh),
    ]);
}

// ===================== 炼金工坊 =====================

function islandPlusAlchemyHintsMap($db, int $uid): array {
    $rows = dbFetchAll($db, 'SELECT pair_key, hint_text, a_id, b_id, product_id FROM game_island_alchemy_hints WHERE user_id=?', [$uid]);
    $out = [];
    foreach ($rows as $r) {
        $out[(string)$r['pair_key']] = [
            'pair_key' => (string)$r['pair_key'], 'text' => (string)$r['hint_text'],
            'a' => (string)$r['a_id'], 'b' => (string)$r['b_id'], 'product' => (string)$r['product_id'],
        ];
    }
    return $out;
}

function islandPlusSubstanceView(array $sub, bool $unlocked): array {
    $base = array_flip(islandPlusAlchemyBaseIds());
    $id = $sub['id'];
    return [
        'id' => $id, 'name' => $sub['name'], 'formula' => $sub['formula'], 'formula_plain' => $sub['formula_plain'],
        'cat' => $sub['cat'], 'color' => $sub['color'], 'is_base' => isset($base[$id]),
        'unlocked' => $unlocked, 'fact' => $unlocked ? $sub['fact'] : null,
        'buff' => $unlocked ? $sub['buff'] : [],
        'buff_text' => $unlocked ? $sub['buff_text'] : '',
    ];
}

/** 全部物质列表（带用户解锁状态） */
function islandPlusAllSubstanceViews($db, int $uid): array {
    $subs = islandPlusSubstances();
    $unlocked = islandPlusAlchemyUnlocked($db, $uid);
    $out = [];
    foreach ($subs as $id => $s) {
        $out[] = islandPlusSubstanceView(array_merge(['id' => $id, 'name' => $s[0], 'formula' => $s[1], 'formula_plain' => $s[2], 'cat' => $s[3], 'color' => $s[4], 'fact' => $s[5], 'buff' => $s[6], 'buff_text' => $s[7]]), isset($unlocked[$id]));
    }
    return $out;
}

function islandPlusOneSubstanceView($db, int $uid, string $id): ?array {
    $subs = islandPlusSubstances();
    if (!isset($subs[$id])) return null;
    $s = $subs[$id];
    $unlocked = islandPlusAlchemyUnlocked($db, $uid);
    return islandPlusSubstanceView(['id' => $id, 'name' => $s[0], 'formula' => $s[1], 'formula_plain' => $s[2], 'cat' => $s[3], 'color' => $s[4], 'fact' => $s[5], 'buff' => $s[6], 'buff_text' => $s[7]], isset($unlocked[$id]));
}

function islandPlusAlchemyDiscoveredDetails($db, int $uid): array {
    $keys = array_flip(islandPlusAlchemyDiscoveredKeys($db, $uid));
    $out = [];
    foreach (islandPlusRecipes() as $r) {
        $pk = islandPlusPairKey((string)$r['a'], (string)$r['b']);
        if (isset($keys[$pk])) $out[$pk] = islandPlusRecipeSummary($r);
    }
    return $out;
}

function islandPlusRecipeHints($db, int $uid): array {
    return islandPlusAlchemyHintsMap($db, $uid);
}

function islandPlusHandleAlchemyBootstrap($db, int $uid): void {
    $items = islandPlusAllSubstanceViews($db, $uid);
    $discovered = islandPlusAlchemyDiscoveredDetails($db, $uid);
    $hints = islandPlusRecipeHints($db, $uid);
    $buffs = islandPlusAlchemyBuffs($db, $uid);
    $unlockedCount = 0;
    foreach ($items as $it) { if ($it['unlocked']) $unlockedCount++; }
    jsonOut(true, '', [
        'items' => $items, 'discovered' => $discovered, 'hints' => $hints,
        'buffs' => $buffs,
        'stats' => [
            'unlocked_items' => $unlockedCount, 'total_items' => count($items),
            'discovered_recipes' => count($discovered), 'total_recipes' => count(islandPlusRecipes()),
        ],
        'base_ids' => islandPlusAlchemyBaseIds(),
        'rules' => ['hint_cost' => 5, 'new_item_dust' => 12, 'new_item_essence' => 10, 'alt_dust' => 6, 'alt_essence' => 8],
    ]);
}

/** 根据未解锁状态与已发现配方，生成「这条新物质还能和什么已解锁物质反应」的链式灵感提示 */
function islandPlusAlchemyChainHints($db, int $uid, string $productId): array {
    $subs = islandPlusSubstances();
    $unlocked = islandPlusAlchemyUnlocked($db, $uid);
    $discovered = array_flip(islandPlusAlchemyDiscoveredKeys($db, $uid));
    $hints = [];
    foreach (islandPlusRecipes() as $r) {
        $a = (string)$r['a']; $b = (string)$r['b']; $prod = (string)$r['product'];
        if ($prod === $productId || isset($discovered[islandPlusPairKey($a, $b)])) continue;
        $other = null;
        if ($a === $productId) $other = $b;
        elseif ($b === $productId) $other = $a;
        if ($other === null) continue;
        if (isset($unlocked[$other])) {
            $hints[] = '💡 灵感闪现：「' . $subs[$productId][0] . ' ' . $subs[$productId][1] . '」似乎还能与「' . $subs[$other][0] . ' ' . $subs[$other][1] . '」发生反应…';
            if (count($hints) >= 2) break;
        }
    }
    return $hints;
}

function islandPlusHandleAlchemyMix($db, int $uid): void {
    if (!siteRateAllowed('game_island_alchemy_mix_' . $uid, 90, 60)) jsonOut(false, '实验过于频繁，请稍等片刻');
    $a = platformReq('a');
    $b = platformReq('b');
    $subs = islandPlusSubstances();
    if ($a === $b) jsonOut(false, '请选择两种不同的物质进行合成');
    if (!isset($subs[$a]) || !isset($subs[$b])) jsonOut(false, '未知的物质，请刷新后重试');
    $unlocked = islandPlusAlchemyUnlocked($db, $uid);
    if (!isset($unlocked[$a]) || !isset($unlocked[$b])) jsonOut(false, '还有原料没有解锁，先合成出它们吧');
    $pairKey = islandPlusPairKey($a, $b);
    $recipe = null;
    $recipeIndex = -1;
    foreach (islandPlusRecipes() as $idx => $r) {
        if (islandPlusPairKey((string)$r['a'], (string)$r['b']) === $pairKey) { $recipe = $r; $recipeIndex = $idx; break; }
    }
    $state = islandPlusUserStateRow($db, $uid);
    $statePublic = ['dust' => (int)($state['dust'] ?? 0), 'essence' => (int)($state['essence'] ?? 0)];

    if (!$recipe) {
        $failTips = [
            '这两种物质放在一起暂时没有明显现象。试试回忆课本里的经典反应：化合、分解、置换、复分解！',
            '烧杯里静悄悄的——也许是条件不对，也许是搭档选错啦。试试「酸 + 碱」「金属 + 氧气」「非金属 + 氧气」这些经典组合。',
            '没有观察到反应。小提示：多数非金属单质能在氧气中燃烧，活泼金属遇水或酸常常很剧烈。',
            '实验记录：未见明显现象。试试把新合成的化合物再和单质、水或另一种化合物搭配看看！',
        ];
        $msg = $failTips[abs(crc32($pairKey)) % count($failTips)];
        jsonOut(true, $msg, [
            'outcome' => 'fail', 'pair_key' => $pairKey, 'product_id' => null, 'item' => null, 'recipe' => null,
            'reward' => ['dust' => 0, 'essence' => 0], 'chain_hints' => [], 'message' => $msg, 'state' => $statePublic,
        ]);
    }

    $summary = islandPlusRecipeSummary($recipe);
    $already = (bool)dbFetchOne($db, 'SELECT 1 AS x FROM game_island_alchemy WHERE user_id=? AND pair_key=?', [$uid, $pairKey]);
    $productId = (string)$recipe['product'];
    if ($already) {
        if (function_exists('islandQuestBump')) islandQuestBump($db, $uid, 'mix', 1);
        $msg = '这个配方你已经掌握啦，换一组物质继续探索吧！';
        jsonOut(true, $msg, [
            'outcome' => 'known', 'pair_key' => $pairKey, 'product_id' => $productId,
            'item' => islandPlusOneSubstanceView($db, $uid, $productId), 'recipe' => $summary,
            'reward' => ['dust' => 0, 'essence' => 0], 'chain_hints' => [], 'message' => $msg, 'state' => $statePublic,
        ]);
    }
    $isNewItem = !isset($unlocked[$productId]);
    dbQuery($db, 'INSERT OR IGNORE INTO game_island_alchemy(user_id, pair_key, product_id) VALUES(?,?,?)', [$uid, $pairKey, $productId]);
    $isNewItem = $isNewItem && ($db->changes() > 0 || !isset($unlocked[$productId]));
    $rewardDust = $isNewItem ? 12 : 6;
    $rewardEssence = $isNewItem ? 10 : 8;
    dbQuery($db, 'UPDATE game_island_state SET dust=dust+?, essence=essence+?, updated_at=CURRENT_TIMESTAMP WHERE user_id=?', [$rewardDust, $rewardEssence, $uid]);
    $state = islandPlusUserStateRow($db, $uid);
    $statePublic = ['dust' => (int)($state['dust'] ?? 0), 'essence' => (int)($state['essence'] ?? 0)];
    $msg = $isNewItem
        ? '发现新物质：' . $recipe['product'] . ' ' . $summary['product_name'] . '！'
        : '解锁新合成路线：' . $summary['product_name'] . '！';
    $chainHints = islandPlusAlchemyChainHints($db, $uid, $productId);
    if (function_exists('islandQuestBump')) islandQuestBump($db, $uid, 'mix', 1);
    jsonOut(true, $msg, [
        'outcome' => $isNewItem ? 'new_item' : 'new_recipe', 'pair_key' => $pairKey, 'product_id' => $productId,
        'item' => islandPlusOneSubstanceView($db, $uid, $productId), 'recipe' => $summary,
        'reward' => ['dust' => $rewardDust, 'essence' => $rewardEssence],
        'chain_hints' => $chainHints, 'message' => $msg, 'state' => $statePublic,
    ]);
}

/** 灵感线索：5 ✦ 永久解锁一条配方的原料组合（支持指定目标物质；已买过/已发现则免费返回已有线索） */
function islandPlusHandleAlchemyHint($db, int $uid): void {
    if (!siteRateAllowed('game_island_alchemy_hint_' . $uid, 30, 60)) jsonOut(false, '操作过于频繁，请稍后再试');
    $itemId = trim((string)platformReq('item_id', ''));
    $subs = islandPlusSubstances();
    if ($itemId !== '' && !isset($subs[$itemId])) jsonOut(false, '目标物质不存在');
    $discovered = array_flip(islandPlusAlchemyDiscoveredKeys($db, $uid));
    $existingHints = islandPlusAlchemyHintsMap($db, $uid);
    $state = islandPlusUserStateRow($db, $uid);
    $statePublic = ['dust' => (int)($state['dust'] ?? 0), 'essence' => (int)($state['essence'] ?? 0)];

    $formatHint = static function (array $r, array $subs): array {
        $pk = islandPlusPairKey((string)$r['a'], (string)$r['b']);
        $an = $subs[$r['a']][0] . ' ' . $subs[$r['a']][1];
        $bn = $subs[$r['b']][0] . ' ' . $subs[$r['b']][1];
        return [
            'pair_key' => $pk, 'text' => '原料线索：' . $an . ' ＋ ' . $bn,
            'a' => (string)$r['a'], 'b' => (string)$r['b'], 'product' => (string)$r['product'],
        ];
    };
    $hintPayload = static function (array $hint, int $cost, bool $alreadyKnown, $db, int $uid, array $statePublic, array $subs): array {
        $a = $subs[$hint['a']]; $b = $subs[$hint['b']]; $p = $subs[$hint['product']];
        $hints = islandPlusAlchemyHintsMap($db, $uid);
        return [
            'cost' => $cost, 'pair_key' => $hint['pair_key'], 'hint' => $hint, 'hints' => $hints,
            'already_known' => $alreadyKnown, 'state' => $statePublic,
            'a_item' => ['id' => $hint['a'], 'name' => $a[0], 'formula' => $a[1]],
            'b_item' => ['id' => $hint['b'], 'name' => $b[0], 'formula' => $b[1]],
            'product_item' => ['id' => $hint['product'], 'name' => $p[0], 'formula' => $p[1]],
        ];
    };

    // 1) 指定目标物质的线索：已发现 → 免费展示配方
    if ($itemId !== '') {
        foreach (islandPlusRecipes() as $r) {
            $pk = islandPlusPairKey((string)$r['a'], (string)$r['b']);
            if ((string)$r['product'] === $itemId && isset($discovered[$pk])) {
                $s = islandPlusRecipeSummary($r);
                jsonOut(true, '这个配方你已经发现啦，温习一下方程式吧', [
                    'cost' => 0, 'pair_key' => $pk, 'already_known' => true, 'state' => $statePublic,
                    'hint' => ['pair_key' => $pk, 'text' => '已发现配方：' . $s['equation'], 'a' => (string)$r['a'], 'b' => (string)$r['b'], 'product' => $itemId],
                    'hints' => $existingHints,
                    'a_item' => ['id' => (string)$r['a'], 'name' => $subs[$r['a']][0], 'formula' => $subs[$r['a']][1]],
                    'b_item' => ['id' => (string)$r['b'], 'name' => $subs[$r['b']][0], 'formula' => $subs[$r['b']][1]],
                    'product_item' => ['id' => $itemId, 'name' => $subs[$itemId][0], 'formula' => $subs[$itemId][1]],
                ]);
            }
            if ((string)$r['product'] === $itemId && isset($existingHints[$pk])) {
                jsonOut(true, '已为你展示该物质的原料线索', $hintPayload($existingHints[$pk], 0, false, $db, $uid, $statePublic, $subs));
            }
        }
    }

    // 2) 选一条尚未发现且尚未购买线索的配方
    $candidates = [];
    foreach (islandPlusRecipes() as $r) {
        $pk = islandPlusPairKey((string)$r['a'], (string)$r['b']);
        if (isset($discovered[$pk]) || isset($existingHints[$pk])) continue;
        if ($itemId !== '' && (string)$r['product'] !== $itemId) continue;
        $candidates[] = $r;
    }
    if (!$candidates) {
        if ($itemId !== '') {
            $hdName = $subs[$itemId][0] . ' ' . $subs[$itemId][1];
            jsonOut(false, '「' . $hdName . '」的配方线索已经全部给过你啦，动动手试试看吧！');
        }
        jsonOut(false, '你已掌握了全部配方的线索，剩下的交给你啦！');
    }
    $cost = 5;
    if ((int)($state['dust'] ?? 0) < $cost) jsonOut(false, '星尘不足，灵感线索需要 ' . $cost . ' ✦ 星尘');
    dbQuery($db, 'UPDATE game_island_state SET dust=dust-?, updated_at=CURRENT_TIMESTAMP WHERE user_id=? AND dust>=?', [$cost, $uid, $cost]);
    if ($db->changes() < 1) jsonOut(false, '星尘不足，请刷新后重试');
    $pick = $candidates[random_int(0, count($candidates) - 1)];
    $hint = $formatHint($pick, $subs);
    dbQuery($db, 'INSERT OR IGNORE INTO game_island_alchemy_hints(user_id, pair_key, hint_text, a_id, b_id, product_id) VALUES(?,?,?,?,?,?)', [$uid, $hint['pair_key'], $hint['text'], $hint['a'], $hint['b'], $hint['product']]);
    $fresh = islandPlusUserStateRow($db, $uid);
    $statePublic = ['dust' => (int)($fresh['dust'] ?? 0), 'essence' => (int)($fresh['essence'] ?? 0)];
    jsonOut(true, '已为你找到一条灵感线索（-' . $cost . ' ✦）', $hintPayload($hint, $cost, false, $db, $uid, $statePublic, $subs));
}

// ===================== 每日元素领主 Boss =====================

function islandPlusBossLeaderboardRows($db, string $today, int $limit, int $uid): array {
    $limit = max(1, min(100, $limit));
    $rows = dbFetchAll($db, "SELECT b.user_id, u.username, u.nickname, u.avatar, b.boss_id, b.hp_left, b.max_hp,
            b.total_damage, b.best_damage, b.attempts, b.cleared
        FROM game_island_boss_daily b JOIN users u ON u.id=b.user_id
        WHERE b.boss_date=? AND (b.total_damage>0 OR b.attempts>0)
        ORDER BY b.cleared DESC, b.hp_left ASC, b.best_damage DESC, b.total_damage DESC, b.user_id ASC
        LIMIT ?", [$today, $limit]);
    $out = [];
    foreach ($rows as $r) {
        $out[] = [
            'user_id' => (int)$r['user_id'], 'name' => (string)(($r['nickname'] ?? '') ?: ($r['username'] ?? '')),
            'avatar' => (string)($r['avatar'] ?? ''), 'cleared' => ((int)$r['cleared']) > 0,
            'hp_left' => (int)$r['hp_left'], 'max_hp' => (int)$r['max_hp'],
            'total_damage' => (int)$r['total_damage'], 'best_damage' => (int)$r['best_damage'],
            'attempts' => (int)$r['attempts'], 'is_me' => ((int)$r['user_id'] === $uid),
        ];
    }
    return $out;
}

function islandPlusBossMyRank($db, string $today, int $uid): int {
    $rows = dbFetchAll($db, "SELECT user_id, cleared, hp_left, best_damage, total_damage FROM game_island_boss_daily
        WHERE boss_date=? AND (total_damage>0 OR attempts>0)
        ORDER BY cleared DESC, hp_left ASC, best_damage DESC, total_damage DESC, user_id ASC", [$today]);
    foreach ($rows as $i => $r) { if ((int)$r['user_id'] === $uid) return $i + 1; }
    return 0;
}

function islandPlusHandleBossBootstrap($db, int $uid): void {
    $today = platformChinaDate();
    $boss = islandPlusTodayBoss($today);
    $daily = gameIslandBossEnsureDaily($db, $uid, $today, $boss);
    $state = islandPlusUserStateRow($db, $uid);
    $weakCount = 0;
    foreach (islandPlusSquadNos($state) as $no) { if (in_array($no, $boss['weak_elements'], true)) $weakCount++; }
    $skillRules = [];
    $combatSkills = islandPlusBossCombatSkills()[(string)$boss['id']] ?? null;
    if ($combatSkills) {
        foreach ($combatSkills['steps'] as $step) {
            $skillRules[] = ['question_no' => (int)$step, 'badge' => $combatSkills['badge']];
        }
    }
    jsonOut(true, '', [
        'today' => $today,
        'boss' => [
            'id' => $boss['id'], 'name' => $boss['name'], 'title' => $boss['title'], 'element' => $boss['element'],
            'color' => $boss['color'], 'icon' => $boss['icon'], 'max_hp' => (int)$boss['max_hp'],
            'weak_elements' => $boss['weak_elements'], 'weak_label' => $boss['weak_label'],
            'desc' => $boss['desc'], 'skill_name' => $boss['skill_name'], 'lore' => $boss['lore'],
            'armor_max' => (int)($boss['armor_max'] ?? 120), 'armor_break_bonus' => (int)($boss['armor_break_bonus'] ?? 40),
            'skill_badge' => $combatSkills['badge'] ?? $boss['skill_name'], 'skill_desc' => $combatSkills['desc'] ?? '',
            'skill_rules' => $skillRules,
            'questions_per_run' => 10,
        ],
        'state' => [
            'hp_left' => (int)$daily['hp_left'], 'max_hp' => (int)$daily['max_hp'],
            'total_damage' => (int)$daily['total_damage'], 'attempts' => (int)$daily['attempts'],
            'cleared' => ((int)$daily['cleared']) > 0 ? 1 : 0, 'best_damage' => (int)$daily['best_damage'],
            'grind_dust_cap' => 36,
            'grind_dust_left' => max(0, 36 - (function_exists('islandQuestMetricValue') ? islandQuestMetricValue($db, $uid, 'boss_grind_dust', $today) : 0)),
        ],
        'my' => ['boss_kills' => (int)($state['boss_kills'] ?? 0), 'weak_matched' => $weakCount > 0, 'weak_count' => $weakCount],
        'reward' => ['points' => max(0, platformSettingInt('platform.island_boss_points', 20)), 'dust' => 40, 'essence' => 30],
        'leaderboard' => islandPlusBossLeaderboardRows($db, $today, 20, $uid),
        'my_rank' => islandPlusBossMyRank($db, $today, $uid),
    ]);
}

function islandPlusHandleBossLeaderboard($db, int $uid): void {
    $today = platformChinaDate();
    $limit = max(1, min(50, platformReqInt('limit', 20)));
    jsonOut(true, '', [
        'today' => $today,
        'boss' => islandPlusTodayBoss($today)['name'] ?? '',
        'leaderboard' => islandPlusBossLeaderboardRows($db, $today, $limit, $uid),
        'my_rank' => islandPlusBossMyRank($db, $today, $uid),
    ]);
}

// ===================== 好友小岛互访与每日祝福 =====================

/** 魅力值：综合建设、通关星级、卡牌与炼金收藏 */
function islandPlusProsperityFrom(array $base, int $baseLevel, array $buildingLevels, int $starTotal, int $bossKills, int $cardsOwned, int $alchemyItems): int {
    $buildSum = array_sum($buildingLevels);
    return $baseLevel * 20 + $buildSum * 10 + $starTotal * 5 + $bossKills * 15 + $cardsOwned * 8 + $alchemyItems * 6;
}

/** 读取任意用户的小岛公开快照（供互访参观与候选列表使用） */
function islandPlusIslandSnapshot($db, int $uid): array {
    $user = platformUser($uid) ?: [];
    $progress = dbFetchAll($db, "SELECT node_key, level, status, score, best_score, stars, attempts FROM game_progress WHERE user_id=? AND game_key='island'", [$uid]);
    $map = [];
    foreach ($progress as $p) $map[(string)$p['node_key']][(int)$p['level']] = $p;
    $nodes = [];
    $prevCleared = 3;
    $clearedTotal = 0;
    $starTotal = 0;
    foreach (gameIslandNodes() as $node) {
        $levels = [];
        $clearedCount = 0;
        $nodeStarTotal = 0;
        for ($l = 1; $l <= 3; $l++) {
            $row = $map[$node['key']][$l] ?? null;
            $cleared = $row && $row['status'] === 'cleared';
            $st = $row ? (int)($row['stars'] ?? 0) : 0;
            if ($cleared) {
                $clearedCount++;
                if ($st <= 0) $st = max(1, gameIslandStarsForScore((int)($row['best_score'] ?? 0)));
            } else {
                $st = 0;
            }
            $nodeStarTotal += $st;
            if ($cleared) $starTotal += $st;
            $levels[] = [
                'level' => $l, 'status' => (string)($row['status'] ?? ($row ? $row['status'] : '')),
                'best_score' => (int)($row['best_score'] ?? 0), 'stars' => $st,
                'attempts' => (int)($row['attempts'] ?? 0),
            ];
        }
        $clearedTotal += $clearedCount;
        $nodes[] = array_merge($node, [
            'levels' => $levels, 'stars' => $clearedCount, 'star_total' => $nodeStarTotal,
            'unlocked' => $prevCleared >= 1,
        ]);
        $prevCleared = $clearedCount;
    }
    $state = dbFetchOne($db, 'SELECT dust, base_level, boss_kills, squad FROM game_island_state WHERE user_id=?', [$uid]) ?: [];
    $baseLevel = max(1, min(gameIslandBaseMaxLevel(), (int)($state['base_level'] ?? 1)));
    $bRows = dbFetchAll($db, 'SELECT node_key, level FROM game_island_buildings WHERE user_id=?', [$uid]);
    $bLevels = [];
    $buildings = [];
    foreach ($bRows as $br) {
        $lv = max(0, min(3, (int)$br['level']));
        $bLevels[(string)$br['node_key']] = $lv;
    }
    $bonusPct = ($baseLevel - 1) * 10;
    $rates = gameIslandBuildRates();
    foreach (gameIslandNodes() as $node) {
        $lv = $bLevels[$node['key']] ?? 0;
        $buildings[$node['key']] = [
            'level' => $lv, 'built' => $lv > 0,
            'rate' => (int)($rates[$lv] ?? 0), 'cap' => (int)floor((int)($rates[$lv] ?? 0) * 24 * (100 + $bonusPct) / 100),
        ];
    }
    $cardsOwned = (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM game_island_cards WHERE user_id=?', [$uid])['c'] ?? 0);
    $alchemyItems = count(islandPlusAlchemyUnlocked($db, $uid));
    $bossKills = (int)($state['boss_kills'] ?? 0);
    $prosperity = islandPlusProsperityFrom([], $baseLevel, $bLevels, $starTotal, $bossKills, $cardsOwned, $alchemyItems);
    return [
        'owner' => ['user_id' => $uid, 'name' => (string)(($user['nickname'] ?? '') ?: ($user['username'] ?? '岛主')), 'avatar' => (string)($user['avatar'] ?? '')],
        'nodes' => $nodes,
        'build' => [
            'base_level' => $baseLevel, 'base_max_level' => gameIslandBaseMaxLevel(),
            'bonus_percent' => $bonusPct, 'buildings' => $buildings,
            'total_level' => $baseLevel + array_sum($bLevels),
        ],
        'stats' => [
            'cleared' => $clearedTotal, 'star_total' => $starTotal, 'boss_kills' => $bossKills,
            'cards_owned' => $cardsOwned, 'alchemy_items' => $alchemyItems, 'prosperity' => $prosperity,
        ],
    ];
}

function islandPlusHandleVisit($db, int $uid): void {
    $targetId = platformReqInt('target_id', 0);
    $today = platformChinaDate();
    if ($targetId <= 0) {
        $keyword = trim((string)platformReq('keyword', ''));
        if (mb_strlen($keyword) > 40) $keyword = mb_substr($keyword, 0, 40);
        $rows = [];
        if ($keyword !== '') {
            // 按昵称/用户名模糊搜索或按数字 ID 精确查找其他岛主
            if (ctype_digit($keyword)) {
                $rows = dbFetchAll($db, 'SELECT id AS user_id FROM users WHERE (id=? OR username LIKE ? OR nickname LIKE ?) AND id<>? AND is_active=1 AND is_approved=1 LIMIT 20', [(int)$keyword, '%' . $keyword . '%', '%' . $keyword . '%', $uid]);
            } else {
                $like = '%' . $keyword . '%';
                $rows = dbFetchAll($db, 'SELECT id AS user_id FROM users WHERE (username LIKE ? OR nickname LIKE ?) AND id<>? AND is_active=1 AND is_approved=1 ORDER BY id ASC LIMIT 20', [$like, $like, $uid]);
            }
        } else {
            // 默认候选：最近互访过的岛主优先固定排前，再取近期活跃岛主前几位 + 随机补位，兼顾回访与偶遇新鲜感
            $recent = dbFetchAll($db, 'SELECT other_id, MAX(last_ts) AS mt FROM (
                SELECT target_id AS other_id, MAX(created_at) AS last_ts FROM game_island_visits WHERE user_id=? GROUP BY target_id
                UNION ALL
                SELECT user_id AS other_id, MAX(created_at) AS last_ts FROM game_island_visits WHERE target_id=? GROUP BY user_id
                ) GROUP BY other_id ORDER BY mt DESC LIMIT 4', [$uid, $uid]);
            $recentIds = [];
            foreach ($recent as $r) {
                $tid = (int)$r['other_id'];
                if ($tid === $uid) continue;
                $uRow = dbFetchOne($db, 'SELECT is_active, is_approved FROM users WHERE id=?', [$tid]);
                if ($uRow && (int)$uRow['is_active'] === 1 && (int)$uRow['is_approved'] === 1) $recentIds[] = $tid;
            }
            $recentIds = array_values(array_unique($recentIds));
            $excludeSql = $recentIds ? (' AND s.user_id NOT IN (' . implode(',', array_map('intval', $recentIds)) . ')') : '';
            $pool = dbFetchAll($db, "SELECT DISTINCT s.user_id FROM game_island_state s JOIN users u ON u.id=s.user_id WHERE s.user_id<>? AND u.is_active=1 AND u.is_approved=1{$excludeSql} ORDER BY s.updated_at DESC LIMIT 40", [$uid]);
            $poolIds = array_values(array_unique(array_map('intval', array_column($pool, 'user_id'))));
            $headPool = array_slice($poolIds, 0, 4);
            $tailPool = array_slice($poolIds, 4);
            shuffle($tailPool);
            $mergedIds = array_values(array_unique(array_merge($recentIds, $headPool, $tailPool)));
            if (count($mergedIds) < 8) {
                $more = dbFetchAll($db, "SELECT DISTINCT user_id FROM game_progress WHERE game_key='island' AND user_id<>? LIMIT 20", [$uid]);
                foreach ($more as $m) $mergedIds[] = (int)$m['user_id'];
            }
            $mergedIds = array_values(array_unique($mergedIds));
            $rows = array_map(static fn($id) => ['user_id' => $id], $mergedIds);
        }
        $seen = [];
        $candidates = [];
        $cap = $keyword !== '' ? 20 : 9;
        foreach ($rows as $r) {
            $tid = (int)$r['user_id'];
            if ($tid === $uid || isset($seen[$tid])) continue;
            $seen[$tid] = true;
            $snap = islandPlusIslandSnapshot($db, $tid);
            $blessed = (bool)dbFetchOne($db, 'SELECT 1 AS x FROM game_island_visits WHERE user_id=? AND target_id=? AND visit_date=?', [$uid, $tid, $today]);
            $candidates[] = array_merge($snap['owner'], [
                'total_level' => $snap['build']['total_level'], 'base_level' => $snap['build']['base_level'],
                'star_total' => $snap['stats']['star_total'], 'boss_kills' => $snap['stats']['boss_kills'],
                'cards_owned' => $snap['stats']['cards_owned'],
                'prosperity' => $snap['stats']['prosperity'], 'blessed_today' => $blessed,
            ]);
            if (count($candidates) >= $cap) break;
        }
        $received = (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM game_island_visits WHERE target_id=? AND visit_date=?', [$uid, $today])['c'] ?? 0);
        jsonOut(true, '', [
            'today' => $today, 'candidates' => $candidates,
            'keyword' => $keyword,
            'my_received_today' => min(5, $received), 'daily_cap' => 5,
            'rules' => ['visitor_dust' => 3, 'host_dust' => 5, 'daily_cap' => 5],
        ]);
    }
    if ($targetId === $uid) jsonOut(false, '这是你自己的小岛，去串串门看看其他岛主吧');
    if (!platformUser($targetId)) jsonOut(false, '这位岛主不存在');
    $snap = islandPlusIslandSnapshot($db, $targetId);
    $blessed = (bool)dbFetchOne($db, 'SELECT 1 AS x FROM game_island_visits WHERE user_id=? AND target_id=? AND visit_date=?', [$uid, $targetId, $today]);
    $visitorsToday = (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM game_island_visits WHERE target_id=? AND visit_date=?', [$targetId, $today])['c'] ?? 0);
    // 战队展示
    $tState = dbFetchOne($db, 'SELECT squad FROM game_island_state WHERE user_id=?', [$targetId]) ?: [];
    $tSquad = islandPlusSquadNos($tState);
    $owned = islandPlusCardsOwned($db, $targetId);
    $metaMap = [];
    foreach (islandPlusElementCatalog() as $c) $metaMap[(int)$c['no']] = $c;
    $showcase = [];
    foreach ($tSquad as $no) {
        $m = $metaMap[$no] ?? null;
        if (!$m) continue;
        $showcase[] = [
            'no' => $no, 'symbol' => $m['symbol'], 'name' => $m['name'], 'color' => $m['color'],
            'rarity' => $m['rarity'], 'level' => (int)($owned[$no]['level'] ?? 1),
        ];
    }
    $snap['squad_showcase'] = $showcase;
    $snap['blessed_by_me'] = $blessed;
    $snap['visitors_today'] = $visitorsToday;
    $snap['daily_cap'] = 5;
    jsonOut(true, '', $snap);
}

function islandPlusHandleBless($db, int $uid): void {
    if (!siteRateAllowed('game_island_bless_' . $uid, 30, 60)) jsonOut(false, '操作过于频繁，请稍后再试');
    $targetId = platformReqInt('target_id', 0);
    if ($targetId <= 0) jsonOut(false, '缺少要祝福的岛主');
    if ($targetId === $uid) jsonOut(false, '给自己送祝福可不算哦');
    if (!platformUser($targetId)) jsonOut(false, '这位岛主不存在');
    $today = platformChinaDate();
    if (dbFetchOne($db, 'SELECT 1 AS x FROM game_island_visits WHERE user_id=? AND target_id=? AND visit_date=?', [$uid, $targetId, $today])) {
        jsonOut(false, '今天已经给 TA 的小岛送过祝福啦，明天再来');
    }
    dbQuery($db, 'INSERT OR IGNORE INTO game_island_visits(user_id, target_id, visit_date) VALUES(?,?,?)', [$uid, $targetId, $today]);
    if ($db->changes() < 1) jsonOut(false, '今天已经给 TA 的小岛送过祝福啦，明天再来');
    $pct = gameIslandDustBonusPercent($db, $uid);
    $visitorGain = gameIslandBonusDust(3, $pct);
    gameIslandAddDust($db, $uid, $visitorGain);
    $visitedCount = (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM game_island_visits WHERE target_id=? AND visit_date=?', [$targetId, $today])['c'] ?? 0);
    $hostGain = 0;
    if ($visitedCount <= 5) {
        $hostGain = 5;
        gameIslandStateEnsure($db, $targetId);
        gameIslandAddDust($db, $targetId, $hostGain);
    }
    if (function_exists('islandQuestBump')) islandQuestBump($db, $uid, 'active', 1);
    jsonOut(true, $hostGain > 0
        ? '祝福已送达！你获得 ' . $visitorGain . ' ✦ 星尘，岛主获得 ' . $hostGain . ' ✦ 星尘'
        : '祝福已送达！你今天已给足 TA 星尘祝福，岛主今日额外星尘已达上限', [
        'visitor_dust' => $visitorGain, 'host_dust' => $hostGain, 'state' => ['dust' => gameIslandAddDust($db, $uid, 0)],
    ]);
}

// ===================== 第 10 轮：委托指标、一次性领奖、断点续玩与主动战技 =====================

/** 按日累计计数（quest_date 默认北京时间今日；传 'all' 表示跨天累计指标） */
function islandQuestBump($db, int $uid, string $metric, int $amount = 1, ?string $date = null): void {
    $metric = preg_replace('/[^a-z0-9_]/', '', strtolower($metric));
    if ($metric === '' || $amount <= 0) return;
    $date = $date ?: platformChinaDate();
    dbQuery($db,
        'INSERT INTO game_island_quest_progress(user_id, quest_date, metric, value, updated_at) VALUES(?,?,?,?,CURRENT_TIMESTAMP)
         ON CONFLICT(user_id, quest_date, metric) DO UPDATE SET value=value+excluded.value, updated_at=CURRENT_TIMESTAMP',
        [$uid, $date, $metric, $amount]
    );
}

/** 按日最大值计数（如今日最高连对） */
function islandQuestBumpMax($db, int $uid, string $metric, int $value, ?string $date = null): void {
    $metric = preg_replace('/[^a-z0-9_]/', '', strtolower($metric));
    if ($metric === '') return;
    $date = $date ?: platformChinaDate();
    dbQuery($db,
        'INSERT INTO game_island_quest_progress(user_id, quest_date, metric, value, updated_at) VALUES(?,?,?,?,CURRENT_TIMESTAMP)
         ON CONFLICT(user_id, quest_date, metric) DO UPDATE SET value=MAX(value, excluded.value), updated_at=CURRENT_TIMESTAMP',
        [$uid, $date, $metric, max(0, $value)]
    );
}

function islandQuestMetricValue($db, int $uid, string $metric, ?string $date = null): int {
    $date = $date ?: platformChinaDate();
    $row = dbFetchOne($db, 'SELECT value FROM game_island_quest_progress WHERE user_id=? AND quest_date=? AND metric=?', [$uid, $date, $metric]);
    return $row ? (int)$row['value'] : 0;
}

/** 岛屿日常活跃行为计数（kind: checkin / gift / harvest / build / bless） */
function islandQuestRecordActivity($db, int $uid, string $kind): void {
    islandQuestBump($db, $uid, 'active', 1);
    if ($kind === 'gift' || $kind === 'harvest') islandQuestBump($db, $uid, 'gift_harvest', 1);
}

function islandQuestRewardNormalize(array $reward): array {
    return [
        'dust' => max(0, (int)($reward['dust'] ?? 0)),
        'essence' => max(0, (int)($reward['essence'] ?? 0)),
        'tickets' => max(0, (int)($reward['tickets'] ?? 0)),
    ];
}

/** 台账占位 + 发奖：只有成功插入 claim_key 的请求才发奖励（不可重复领取） */
function islandClaimOnce($db, int $uid, string $claimKey, array $reward): bool {
    $reward = islandQuestRewardNormalize($reward);
    dbQuery($db, 'INSERT OR IGNORE INTO game_island_claims(user_id, claim_key, reward) VALUES(?,?,?)', [$uid, $claimKey, json_encode($reward, JSON_UNESCAPED_UNICODE)]);
    if ($db->changes() < 1) return false;
    gameIslandStateEnsure($db, $uid);
    dbQuery($db, 'UPDATE game_island_state SET dust=dust+?, essence=essence+?, pull_tickets=pull_tickets+?, updated_at=CURRENT_TIMESTAMP WHERE user_id=?',
        [$reward['dust'], $reward['essence'], $reward['tickets'], $uid]);
    return true;
}

function islandPlusQuestsPayload($db, int $uid): array {
    $today = platformChinaDate();
    $metrics = [];
    foreach (dbFetchAll($db, 'SELECT metric, value FROM game_island_quest_progress WHERE user_id=? AND quest_date=?', [$uid, $today]) as $r) {
        $metrics[(string)$r['metric']] = (int)$r['value'];
    }
    $allMetrics = [];
    foreach (dbFetchAll($db, 'SELECT metric, value FROM game_island_quest_progress WHERE user_id=? AND quest_date=\'all\'', [$uid]) as $r) {
        $allMetrics[(string)$r['metric']] = (int)$r['value'];
    }
    $claimed = [];
    foreach (dbFetchAll($db, 'SELECT claim_key FROM game_island_claims WHERE user_id=?', [$uid]) as $r) {
        $claimed[(string)$r['claim_key']] = true;
    }

    $quests = [];
    $completed = 0;
    $questClaimable = 0;
    foreach (islandPlusDailyQuestsForDate($today) as $q) {
        $target = max(1, (int)$q['target']);
        $raw = max(0, (int)($metrics[$q['metric']] ?? 0));
        $done = $raw >= $target;
        $claimKey = 'dq:' . $today . ':' . $q['key'];
        $isClaimed = !empty($claimed[$claimKey]);
        $canClaim = $done && !$isClaimed;
        if ($done) $completed++;
        if ($canClaim) $questClaimable++;
        $reward = islandQuestRewardNormalize($q['reward']);
        $quests[] = [
            'key' => $q['key'], 'group' => $q['group'], 'metric' => $q['metric'], 'icon' => $q['icon'],
            'title' => $q['title'], 'desc' => $q['desc'], 'target' => $target,
            'progress' => min($target, $raw), 'done' => $done, 'claimed' => $isClaimed, 'can_claim' => $canClaim,
            'reward' => $reward, 'reward_text' => islandPlusRewardText($reward),
        ];
    }

    $totalQ = count($quests);
    $allDone = $totalQ > 0 && $completed >= $totalQ;
    $chestReward = islandPlusDailyChestReward();
    $chestClaimed = !empty($claimed['dc:' . $today]);
    $chestReady = $allDone && !$chestClaimed;

    // 成长手册进度：全部直接读取真实存档/指标，老用户无需重打即可补领
    $agg = gameIslandAggregate($db, $uid);
    $build = gameIslandBuildState($db, $uid);
    $stateRow = islandPlusUserStateRow($db, $uid);
    $rawGuide = [
        'g1_clear' => (int)($agg['cleared'] ?? 0),
        'g2_pull' => (int)($allMetrics['total_pull'] ?? 0),
        'g3_squad' => count(islandPlusSquadNos($stateRow)),
        'g4_alchemy' => (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM game_island_alchemy WHERE user_id=?', [$uid])['c'] ?? 0),
        'g5_build' => (int)($build['total_level'] ?? 1),
        'g6_boss' => (int)(dbFetchOne($db, 'SELECT COALESCE(MAX(total_damage),0) AS m FROM game_island_boss_daily WHERE user_id=?', [$uid])['m'] ?? 0),
    ];
    $stages = [];
    $guideClaimedCount = 0;
    $guideClaimable = 0;
    foreach (islandPlusGuideStageDefs() as $g) {
        $target = max(1, (int)$g['target']);
        $raw = max(0, (int)($rawGuide[$g['key']] ?? 0));
        $done = $raw >= $target;
        $claimKey = 'guide:' . $g['key'];
        $isClaimed = !empty($claimed[$claimKey]);
        $canClaim = $done && !$isClaimed;
        if ($isClaimed) $guideClaimedCount++;
        if ($canClaim) $guideClaimable++;
        $reward = islandQuestRewardNormalize($g['reward']);
        $stages[] = [
            'key' => $g['key'], 'icon' => $g['icon'], 'title' => $g['title'], 'desc' => $g['desc'],
            'target' => $target, 'unit' => $g['unit'], 'progress' => min($target, $raw),
            'done' => $done, 'claimed' => $isClaimed, 'can_claim' => $canClaim,
            'cta' => $g['cta'], 'cta_label' => $g['cta_label'],
            'reward' => $reward, 'reward_text' => islandPlusRewardText($reward),
        ];
    }
    $guideTotal = count($stages);
    $claimableCount = $questClaimable + ($chestReady ? 1 : 0) + $guideClaimable;

    return [
        'today' => $today,
        'quests' => $quests, 'completed' => $completed, 'total' => $totalQ,
        'all_done' => $allDone,
        'chest_ready' => $chestReady, 'chest_claimed' => $chestClaimed,
        'chest_reward' => $chestReward, 'chest_reward_text' => islandPlusRewardText($chestReward),
        'guide' => [
            'stages' => $stages, 'claimed_count' => $guideClaimedCount, 'total' => $guideTotal,
            'all_claimed' => $guideTotal > 0 && $guideClaimedCount >= $guideTotal,
        ],
        'claimable_count' => $claimableCount,
        'dust' => (int)($stateRow['dust'] ?? 0), 'essence' => (int)($stateRow['essence'] ?? 0),
        'tickets' => (int)($stateRow['pull_tickets'] ?? 0),
    ];
}

function islandPlusHandleQuests($db, int $uid): void {
    jsonOut(true, '', islandPlusQuestsPayload($db, $uid));
}

function islandPlusHandleQuestClaim($db, int $uid): void {
    if (!siteRateAllowed('game_island_qclaim_' . $uid, 40, 60)) jsonOut(false, '领取过于频繁，请稍后再试');
    $type = trim((string)platformReq('type', 'quest'));
    $key = trim((string)platformReq('key', ''));
    if (!in_array($type, ['quest', 'chest', 'guide', 'all'], true)) jsonOut(false, '不支持的领取类型');
    $today = platformChinaDate();
    $p = islandPlusQuestsPayload($db, $uid);

    $gained = ['dust' => 0, 'essence' => 0, 'tickets' => 0];
    $labels = [];
    $collect = static function (array $rw) use (&$gained): void {
        $gained['dust'] += (int)($rw['dust'] ?? 0);
        $gained['essence'] += (int)($rw['essence'] ?? 0);
        $gained['tickets'] += (int)($rw['tickets'] ?? 0);
    };

    if ($type === 'all') {
        foreach ($p['quests'] as $q) {
            if (!empty($q['can_claim']) && islandClaimOnce($db, $uid, 'dq:' . $today . ':' . $q['key'], $q['reward'])) {
                $collect($q['reward']);
                $labels[] = '委托·' . $q['title'];
            }
        }
        if (!empty($p['chest_ready']) && islandClaimOnce($db, $uid, 'dc:' . $today, $p['chest_reward'])) {
            $collect($p['chest_reward']);
            $labels[] = '全勤宝箱';
        }
        foreach ($p['guide']['stages'] as $g) {
            if (!empty($g['can_claim']) && islandClaimOnce($db, $uid, 'guide:' . $g['key'], $g['reward'])) {
                $collect($g['reward']);
                $labels[] = '成长·' . $g['title'];
            }
        }
        if (!$labels) {
            $fresh = islandPlusQuestsPayload($db, $uid);
            jsonOut(true, '当前没有新的可领取奖励', [
                'claimed_count' => 0, 'labels' => [], 'gained' => $gained, 'quests' => $fresh,
                'state' => ['dust' => $fresh['dust'], 'essence' => $fresh['essence'], 'tickets' => $fresh['tickets']],
                'build' => gameIslandBuildState($db, $uid),
            ]);
        }
    } elseif ($type === 'quest') {
        $found = null;
        foreach ($p['quests'] as $q) { if ($q['key'] === $key) { $found = $q; break; } }
        if (!$found) jsonOut(false, '该委托不在今日委托列表中');
        if (!empty($found['claimed'])) jsonOut(false, '这条委托的奖励已经领取过啦');
        if (empty($found['done'])) jsonOut(false, '委托尚未达成：当前进度 ' . $found['progress'] . ' / ' . $found['target']);
        if (!islandClaimOnce($db, $uid, 'dq:' . $today . ':' . $found['key'], $found['reward'])) jsonOut(false, '该奖励刚刚已被领取，请刷新查看');
        $collect($found['reward']);
        $labels[] = '委托·' . $found['title'];
    } elseif ($type === 'chest') {
        if (!empty($p['chest_claimed'])) jsonOut(false, '今天的全勤宝箱已经开过啦');
        if (empty($p['chest_ready'])) jsonOut(false, '完成全部 ' . $p['total'] . ' 条每日委托即可开启宝箱（当前 ' . $p['completed'] . '/' . $p['total'] . '）');
        if (!islandClaimOnce($db, $uid, 'dc:' . $today, $p['chest_reward'])) jsonOut(false, '宝箱刚刚已被开启，请刷新查看');
        $collect($p['chest_reward']);
        $labels[] = '全勤宝箱';
    } else {
        $found = null;
        foreach ($p['guide']['stages'] as $g) { if ($g['key'] === $key) { $found = $g; break; } }
        if (!$found) jsonOut(false, '成长任务不存在');
        if (!empty($found['claimed'])) jsonOut(false, '该成长奖励已经领取过啦');
        if (empty($found['done'])) jsonOut(false, '成长任务尚未达成：当前进度 ' . $found['progress'] . ' / ' . $found['target']);
        if (!islandClaimOnce($db, $uid, 'guide:' . $found['key'], $found['reward'])) jsonOut(false, '该奖励刚刚已被领取，请刷新查看');
        $collect($found['reward']);
        $labels[] = '成长·' . $found['title'];
    }

    $fresh = islandPlusQuestsPayload($db, $uid);
    $msg = ($type === 'all' ? '一键领取成功：' : '领取成功：') . islandPlusLabelSummary($labels) . '（' . islandPlusRewardText($gained) . '）';
    jsonOut(true, $msg, [
        'claimed_count' => count($labels), 'labels' => $labels, 'gained' => $gained, 'quests' => $fresh,
        'state' => ['dust' => $fresh['dust'], 'essence' => $fresh['essence'], 'tickets' => $fresh['tickets']],
        'build' => gameIslandBuildState($db, $uid),
    ]);
}

/** 把领奖标签列表压缩成简短说明 */
function islandPlusLabelSummary(array $labels): string {
    $slice = array_slice($labels, 0, 3);
    return implode('、', $slice) . (count($labels) > 3 ? ' 等 ' . count($labels) . ' 项' : '');
}

/** 进行中的权威战局公开快照：未答题绝不下发答案，已答题回带答案/解析与当次作答 */
function gameIslandRunPublicResume($db, array $row): array {
    $mode = (string)$row['mode'];
    $nodeKey = (string)$row['node_key'];
    $level = (int)$row['level'];
    $questions = json_decode((string)$row['questions'], true) ?: [];
    $indexed = [];
    foreach ($questions as $k => $q) { if (is_array($q)) $indexed[(int)$k] = $q; }
    ksort($indexed, SORT_NUMERIC);
    $meta = json_decode((string)$row['meta'], true) ?: [];
    $results = is_array($meta['results'] ?? null) ? $meta['results'] : [];

    $items = [];
    $firstUnanswered = null;
    $lastQid = 0;
    foreach ($indexed as $qid => $q) {
        $qid = (int)$qid;
        $lastQid = $qid;
        $k = (string)$qid;
        $opts = array_values(is_array($q['options'] ?? null) ? $q['options'] : []);
        $item = ['question_id' => $qid, 'content' => (string)($q['content'] ?? ''), 'options' => $opts];
        $r = isset($results[$k]) && is_array($results[$k]) ? $results[$k] : null;
        if ($r !== null) {
            $item['answered'] = true;
            $item['answer'] = (int)$q['answer'];
            $item['explanation'] = (string)($q['explanation'] ?? '');
            $item['picked'] = (int)($r['picked'] ?? -1);
            $item['correct'] = (bool)($r['correct'] ?? false);
        } else {
            $item['answered'] = false;
            if ($firstUnanswered === null) $firstUnanswered = $qid;
        }
        $items[] = $item;
    }
    if ($firstUnanswered === null) $firstUnanswered = $lastQid;
    $total = count($items);
    $answeredCount = count($results);
    $hearts = (int)($meta['hearts_left'] ?? 3);
    $bossDefeated = !empty($meta['boss_defeated']);
    $gameOver = !empty($meta['game_over']) || $hearts <= 0 || $bossDefeated;

    $elimCache = is_array($meta['elim_cache'] ?? null) ? $meta['elim_cache'] : [];
    $elimNow = isset($elimCache[(string)$firstUnanswered]) && is_array($elimCache[(string)$firstUnanswered]) ? array_map('intval', $elimCache[(string)$firstUnanswered]) : [];
    sort($elimNow);

    $nodeName = '';
    if ($mode === 'level') {
        $node = gameIslandNodeByKey($nodeKey);
        $nodeName = (string)($node['name'] ?? $nodeKey);
        $title = $nodeName . ' · 第' . $level . '关';
    } elseif ($mode === 'daily') {
        $title = '每日岛主试炼';
    } elseif ($mode === 'tower') {
        $nodeName = '';
        $title = '🗼 题塔挑战 · ' . $total . ' 层题包';
    } else {
        $boss = islandPlusBossById((string)$row['boss_id']) ?: islandPlusTodayBoss(platformChinaDate());
        $nodeName = (string)($boss['name'] ?? '元素领主');
        $title = '讨伐领主 · ' . $nodeName;
    }

    $out = [
        'session' => (string)$row['token'], 'mode' => $mode, 'node_key' => $nodeKey, 'node_name' => $nodeName,
        'level' => $level, 'boss_id' => (string)$row['boss_id'], 'title' => $title,
        'game_over' => $gameOver, 'all_answered' => ($total > 0 && $answeredCount >= $total),
        'index' => $firstUnanswered, 'answered_count' => $answeredCount, 'total' => $total,
        'progress_text' => $gameOver ? '待结算' : ('已答 ' . $answeredCount . '/' . $total . ' 题'),
        'updated_at' => (string)($row['updated_at'] ?? ''), 'items' => $items,
        'skills' => [],
        'state' => [
            'max_hearts' => (int)($meta['max_hearts'] ?? 3), 'hearts_left' => max(0, $hearts),
            'power_left' => $meta['power_left'] ?? ['eliminate' => 0, 'shield' => 0, 'swap' => 0],
            'shield_on' => (int)($meta['shield_on'] ?? 0),
            'combo' => (int)($meta['combo'] ?? 0), 'max_combo' => (int)($meta['max_combo'] ?? 0),
            'correct_count' => (int)($meta['correct_count'] ?? 0),
            'eliminated' => $elimNow,
            'energy' => max(0, (int)($meta['energy'] ?? 0)), 'max_energy' => (int)($meta['max_energy'] ?? islandPlusMaxEnergy()),
            'armor_left' => max(0, (int)($meta['armor_left'] ?? 0)), 'armor_max' => max(0, (int)($meta['armor_max'] ?? 0)),
            'armor_break_bonus' => 40,
        ],
        'boss_hp_left' => 0, 'boss_max_hp' => 1, 'boss_phase' => 1, 'boss_defeated' => $bossDefeated,
        'boss_name' => '', 'boss_color' => '#22d3ee',
    ];

    if ($mode === 'boss') {
        $today = platformChinaDate();
        $boss = islandPlusBossById((string)$row['boss_id']) ?: islandPlusTodayBoss($today);
        $daily = gameIslandBossEnsureDaily($db, (int)$row['user_id'], $today, $boss);
        $hp = max(0, (int)$daily['hp_left']);
        $maxHp = max(1, (int)$daily['max_hp']);
        $out['skills'] = islandPlusBossSkillMap((string)$boss['id'], $total);
    $out['boss_hp_left'] = !empty($meta['boss_practice']) ? max(0, (int)($meta['boss_hp_left'] ?? $hp)) : $hp;
    $out['boss_max_hp'] = $maxHp;
    $hpForPhase = (int)$out['boss_hp_left'];
    $out['boss_phase'] = $hpForPhase <= 0 ? 3 : ($hpForPhase <= $maxHp * 0.5 ? 2 : 1);
    $out['boss_defeated'] = $bossDefeated || (!empty($meta['boss_practice']) ? $hpForPhase <= 0 : ((int)($daily['cleared'] ?? 0) > 0 || $hpForPhase <= 0));
    $out['boss_name'] = (string)$boss['name'];
    $out['boss_color'] = (string)$boss['color'];
    $out['boss_practice'] = !empty($meta['boss_practice']);
        $out['state']['armor_break_bonus'] = (int)($boss['armor_break_bonus'] ?? 40);
    }
    return $out;
}

function gameIslandRunsActiveList($db, int $uid): array {
    $rows = dbFetchAll($db, "SELECT * FROM game_island_runs WHERE user_id=? AND status='playing' AND expires_at>=datetime('now','-1 minute') ORDER BY updated_at DESC, rowid DESC LIMIT 40", [$uid]);
    $seen = [];
    $out = [];
    foreach ($rows as $row) {
        if ((string)$row['mode'] === 'level' && !gameIslandNodeByKey((string)$row['node_key'])) continue;
        $k = (string)$row['mode'] . '|' . (string)$row['node_key'] . '|' . (int)$row['level'];
        if (isset($seen[$k])) continue;
        $seen[$k] = true;
        $out[] = gameIslandRunPublicResume($db, $row);
        if (count($out) >= 5) break;
    }
    return $out;
}

function islandPlusHandleRunsActive($db, int $uid): void {
    jsonOut(true, '', ['runs' => gameIslandRunsActiveList($db, $uid)]);
}

function islandPlusHandleRunAbandon($db, int $uid): void {
    $token = trim((string)platformReq('session', ''));
    if ($token === '') jsonOut(false, '缺少本局会话');
    $row = gameIslandRunRow($db, $uid, $token);
    if (!$row) jsonOut(false, '本局不存在或已被清理');
    if ($row['status'] !== 'playing') {
        jsonOut(true, '该战局已不在进行中', ['changed' => false, 'runs' => gameIslandRunsActiveList($db, $uid)]);
    }
    dbQuery($db, "UPDATE game_island_runs SET status='abandoned', updated_at=CURRENT_TIMESTAMP WHERE token=? AND user_id=? AND status='playing'", [$token, $uid]);
    jsonOut(true, '已放弃该未完成战局，可重新发起挑战', ['changed' => $db->changes() > 0, 'runs' => gameIslandRunsActiveList($db, $uid)]);
}

function islandPlusHandleSkill($db, int $uid): void {
    if (!siteRateAllowed('game_island_skill_' . $uid, 60, 60)) jsonOut(false, '战技释放过于频繁，请稍后再试');
    $token = trim((string)platformReq('session', ''));
    $skillKey = trim((string)platformReq('skill', ''));
    $reqId = preg_replace('/[^a-zA-Z0-9_\-]/', '', (string)platformReq('request_id', ''));
    if (strlen($reqId) > 64) $reqId = substr($reqId, 0, 64);
    if ($token === '') jsonOut(false, '缺少本局会话');
    $defs = islandPlusSkillDefs();
    if (!isset($defs[$skillKey])) jsonOut(false, '未知的元素战技');
    $def = $defs[$skillKey];

    $row0 = gameIslandRunRow($db, $uid, $token);
    if (!$row0) jsonOut(false, '本局不存在或已过期');
    if (!in_array((string)$row0['mode'], $def['modes'], true)) jsonOut(false, '「' . $def['name'] . '」只能在领主战（Boss 战）中使用');

    if (!$db->exec('BEGIN IMMEDIATE')) jsonOut(false, '战局繁忙，请稍后再试');
    try {
        $row = gameIslandRunRow($db, $uid, $token);
        if (!$row || $row['status'] !== 'playing') throw new RuntimeException('本局已结束或已结算，无法释放战技');
        if (!empty($row['expires_at']) && strtotime($row['expires_at'] . ' UTC') < time() - 60) throw new RuntimeException('本局已过期，请重新开始');
        $meta = json_decode((string)$row['meta'], true) ?: [];
        $reqs = is_array($meta['skill_reqs'] ?? null) ? $meta['skill_reqs'] : [];

        // 相同 request_id 直接回放首次结果，不重复扣能量/扣 Boss 血
        if ($reqId !== '' && isset($reqs[$reqId]) && is_array($reqs[$reqId])) {
            $replay = $reqs[$reqId];
            $replay['replayed'] = true;
            $db->exec('COMMIT');
            jsonOut(true, '已回放上次战技结果（不重复消耗能量）', $replay);
        }

        if (!empty($meta['game_over'])) throw new RuntimeException(!empty($meta['boss_defeated']) ? '领主已被击败，请结算本局' : '爱心已用完，请结算本局');
        if (!in_array((string)$row['mode'], $def['modes'], true)) throw new RuntimeException('当前模式不支持该战技');

        $maxEnergy = islandPlusMaxEnergy();
        $energy = max(0, min($maxEnergy, (int)($meta['energy'] ?? 0)));
        $cost = (int)$def['cost'];

        // 先做状态前置校验再查能量，让玩家看到真正原因（护盾已生效 / 爱心已满优先于能量不足提示）
        if ($skillKey === 'catalyst') {
            if ((int)($meta['shield_on'] ?? 0) > 0) throw new RuntimeException('护心盾已生效中，无需重复展开');
        } elseif ($skillKey === 'heal') {
            $maxHearts0 = max(1, (int)($meta['max_hearts'] ?? 3));
            $hearts0 = (int)($meta['hearts_left'] ?? 0);
            if ($hearts0 <= 0) throw new RuntimeException('爱心已归零，本局请直接结算');
            if ($hearts0 >= $maxHearts0) throw new RuntimeException('爱心已满，无需使用生命药剂');
        }
        if ($energy < $cost) throw new RuntimeException('元素能量不足：' . $def['name'] . ' 需要 ' . $cost . '⚡（当前 ' . $energy . '⚡，答对题目可充能）');

        $msg = '战技已释放';
        $payload = ['skill' => $skillKey, 'cost' => $cost, 'replayed' => false];

        if ($skillKey === 'catalyst') {
            $meta['shield_on'] = 1;
            $energy -= $cost;
            $msg = '🧪 催化护盾已展开：抵挡下一次答错扣心（不消耗道具次数）';
            $payload['shield_on'] = true;
        } elseif ($skillKey === 'heal') {
            $maxHearts = max(1, (int)($meta['max_hearts'] ?? 3));
            $hearts = (int)($meta['hearts_left'] ?? 0);
            if ($hearts <= 0) throw new RuntimeException('爱心已归零，本局请直接结算');
            if ($hearts >= $maxHearts) throw new RuntimeException('爱心已满，无需使用生命药剂');
            $hearts = min($maxHearts, $hearts + 1);
            $meta['hearts_left'] = $hearts;
            $energy -= $cost;
            $msg = '❤️ 生命药剂生效：回复 1 颗爱心（当前 ' . $hearts . '/' . $maxHearts . '）';
            $payload['hearts_left'] = $hearts;
            $payload['max_hearts'] = $maxHearts;
        } elseif ($skillKey === 'burst') {
            $today = platformChinaDate();
            $bid = (string)($row['boss_id'] ?? '') !== '' ? (string)$row['boss_id'] : (string)($meta['boss_id'] ?? '');
            $boss = islandPlusBossById($bid) ?: islandPlusTodayBoss($today);
            $energy -= $cost;
            $burstDmg = max(1, (int)($def['damage'] ?? 220));
            $out = gameIslandBossApplyHpDamage($db, $uid, $boss, $burstDmg, $today, $meta, true);
            $dmg = (int)$out['damage'];
            if ($dmg > 0) islandQuestBump($db, $uid, 'boss_damage', $dmg, $today);
            $msg = '⚡ 元素爆裂命中领主，造成 ' . $dmg . ' 点真实伤害！' . (!empty($out['killed_now']) ? ' 🎉 成功讨伐领主！' : '');
            $payload['damage'] = $dmg;
            $payload['boss_hp_left'] = (int)$out['hp_left'];
            $payload['boss_max_hp'] = (int)$out['max_hp'];
            $payload['boss_phase'] = (int)$out['phase'];
            $payload['boss_defeated'] = (bool)$out['boss_defeated'];
            $payload['boss_killed_now'] = (bool)$out['killed_now'];
            if (!empty($out['reward'])) $payload['boss_reward'] = $out['reward'];
        }

        $meta['energy'] = $energy;
        $payload['energy'] = $energy;
        $payload['max_energy'] = $maxEnergy;
        $payload['shield_on'] = (int)($meta['shield_on'] ?? 0) > 0;
        $payload['hearts_left'] = (int)($meta['hearts_left'] ?? 0);
        $payload['max_hearts'] = (int)($meta['max_hearts'] ?? 3);
        $payload['power_left'] = $meta['power_left'] ?? null;
        $payload['boss_defeated'] = $payload['boss_defeated'] ?? !empty($meta['boss_defeated']);

        if ($reqId !== '') {
            $reqs[$reqId] = $payload;
            if (count($reqs) > 20) $reqs = array_slice($reqs, -20, null, true);
            $meta['skill_reqs'] = $reqs;
        }
        dbQuery($db, 'UPDATE game_island_runs SET meta=?, updated_at=CURRENT_TIMESTAMP WHERE token=? AND user_id=?', [json_encode($meta, JSON_UNESCAPED_UNICODE), $token, $uid]);
        $db->exec('COMMIT');
        jsonOut(true, $msg, $payload);
    } catch (Throwable $e) {
        try { $db->exec('ROLLBACK'); } catch (Throwable $_) {}
        jsonOut(false, $e->getMessage());
    }
}

// ===================== 新 action 统一分发 =====================

function islandPlusAction($db, string $action): void {
    if (!isLoggedIn()) jsonOut(false, '请先登录');
    $uid = (int)getUid();
    switch ($action) {
        case 'game_island_cards_bootstrap': {
            jsonOut(true, '', islandPlusCardsBootstrap($db, $uid));
            break;
        }
        case 'game_island_pull': {
            islandPlusHandlePull($db, $uid);
            break;
        }
        case 'game_island_wish_set': {
            islandPlusHandleWishSet($db, $uid);
            break;
        }
        case 'game_island_pull_history': {
            islandPlusHandlePullHistory($db, $uid);
            break;
        }
        case 'game_island_squad_action': {
            islandPlusHandleSquadAction($db, $uid);
            break;
        }
        case 'game_island_alchemy_bootstrap': {
            islandPlusHandleAlchemyBootstrap($db, $uid);
            break;
        }
        case 'game_island_alchemy_mix': {
            islandPlusHandleAlchemyMix($db, $uid);
            break;
        }
        case 'game_island_alchemy_hint': {
            islandPlusHandleAlchemyHint($db, $uid);
            break;
        }
        case 'game_island_boss_bootstrap': {
            islandPlusHandleBossBootstrap($db, $uid);
            break;
        }
        case 'game_island_boss_leaderboard': {
            islandPlusHandleBossLeaderboard($db, $uid);
            break;
        }
        case 'game_island_visit': {
            islandPlusHandleVisit($db, $uid);
            break;
        }
        case 'game_island_bless': {
            islandPlusHandleBless($db, $uid);
            break;
        }
        case 'game_island_quests': {
            islandPlusHandleQuests($db, $uid);
            break;
        }
        case 'game_island_quest_claim': {
            islandPlusHandleQuestClaim($db, $uid);
            break;
        }
        case 'game_island_skill': {
            islandPlusHandleSkill($db, $uid);
            break;
        }
        case 'game_island_runs_active': {
            islandPlusHandleRunsActive($db, $uid);
            break;
        }
        case 'game_island_run_abandon': {
            islandPlusHandleRunAbandon($db, $uid);
            break;
        }
        case 'game_island_settle': {
            if (!siteRateAllowed('game_island_settle_' . $uid, 40, 60)) jsonOut(false, '结算过于频繁，请稍后再试');
            $token = (string)platformReq('session');
            if ($token === '') jsonOut(false, '缺少本局会话');
            $payload = gameIslandRunSettle($db, $uid, $token);
            jsonOut(true, $payload['cleared'] ? '成绩已记录' : '成绩已保存', $payload);
            break;
        }
        default:
            jsonOut(false, '未知操作');
    }
}

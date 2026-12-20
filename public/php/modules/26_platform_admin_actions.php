<?php
/**
 * 平台运营 · 管理端接口（action 前缀 admin_platform_）
 *
 * 权限：读接口 requireAdmin；配置、发放、审核等写接口 requireRoot，
 * 内容维护类（题目标注、资料元数据）requireAdmin。
 */

function platformChinaToUtc(string $value): ?string {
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

function platformAdminSettingsPayload(): array {
    $settings = [];
    foreach (array_keys(PLATFORM_SETTING_DEFAULTS) as $key) {
        $settings[$key] = platformSetting($key);
    }
    return [
        'settings' => $settings,
        'defaults' => PLATFORM_SETTING_DEFAULTS,
    ];
}

// 配置项校验：返回规范化后的字符串；不合法的键直接报错，避免写入脏值
function platformNormalizeSetting(string $key, $value): string {
    if (is_bool($value)) return $value ? '1' : '0';
    if (is_array($value)) {
        $value = json_encode($value, JSON_UNESCAPED_UNICODE);
    }
    $value = trim((string)$value);
    $boolKeys = ['platform.vip_enabled', 'platform.points_enabled', 'platform.quota_enabled', 'platform.quota_vip_exempt', 'platform.activity_enabled'];
    $intKeys = [
        'platform.quota_practice_daily' => [1, 100000],
        'platform.quota_download_daily' => [1, 100000],
        'platform.quota_free_downloads' => [0, 100000],
        'platform.vip_points_per_day' => [0, 1000000],
        'platform.vip_exchange_max_days' => [1, 3650],
        'platform.vip_checkin_days' => [0, 3650],
        'platform.vip_checkin_streak' => [1, 3650],
        'platform.wallpaper_max_size_mb' => [1, 20],
        'platform.contribution_question_points' => [0, 10000],
        'platform.contribution_material_points' => [0, 10000],
        'platform.contribution_feedback_points' => [0, 10000],
    ];
    $floatKeys = [
        'platform.vip_month_price' => [0, 100000],
        'platform.vip_year_price' => [0, 100000],
        'platform.wallpaper_mask_opacity' => [0, 1],
    ];
    if (in_array($key, $boolKeys, true)) {
        return in_array(strtolower($value), ['1', 'true', 'yes', 'on'], true) ? '1' : '0';
    }
    if (isset($intKeys[$key])) {
        if (!is_numeric($value)) jsonOut(false, "配置 {$key} 必须是数字");
        $n = (int)$value;
        [$min, $max] = $intKeys[$key];
        return (string)max($min, min($max, $n));
    }
    if (isset($floatKeys[$key])) {
        if (!is_numeric($value)) jsonOut(false, "配置 {$key} 必须是数字");
        $n = (float)$value;
        [$min, $max] = $floatKeys[$key];
        return (string)max($min, min($max, $n));
    }
    if ($key === 'platform.quota_practice_mode') {
        return $value === 'submit' ? 'submit' : 'start';
    }
    if ($key === 'platform.vip_effective_mode') {
        return $value === 'unified' ? 'unified' : 'relative';
    }
    if ($key === 'platform.vip_unified_start') {
        if ($value === '') return '';
        return platformChinaLocalToUtc($value) === null ? '' : $value;
    }
    if ($key === 'platform.vip_level_thresholds') {
        $parts = array_filter(array_map('intval', explode(',', str_replace('，', ',', $value))), static fn($n) => $n >= 0);
        if (!$parts) return '0';
        sort($parts);
        return implode(',', $parts);
    }
    if ($key === 'platform.vip_benefits') {
        $decoded = json_decode($value, true);
        if (!is_array($decoded)) jsonOut(false, 'VIP 权益必须是 JSON 数组');
        $clean = [];
        foreach ($decoded as $item) {
            if (!is_array($item)) continue;
            $clean[] = [
                'key' => mb_substr((string)($item['key'] ?? ''), 0, 40, 'UTF-8'),
                'title' => mb_substr((string)($item['title'] ?? ''), 0, 60, 'UTF-8'),
                'desc' => mb_substr((string)($item['desc'] ?? ''), 0, 200, 'UTF-8'),
                'enabled' => !empty($item['enabled']),
            ];
        }
        return json_encode($clean, JSON_UNESCAPED_UNICODE);
    }
    if ($key === 'platform.identity_options') {
        $value = str_replace('，', ',', $value);
        $opts = array_values(array_unique(array_filter(array_map('trim', explode(',', $value)))));
        if (!$opts) jsonOut(false, '身份选项至少保留一个');
        return implode(',', array_slice($opts, 0, 10));
    }
    return mb_substr($value, 0, 2000, 'UTF-8');
}

function platformAdminAction($db, string $action): void {
    switch ($action) {
        // ==================== 配置中心 ====================
        case 'admin_platform_settings_get': {
            requireAdmin();
            $payload = platformAdminSettingsPayload();
            $payload['activity'] = dbFetchOne($db, "SELECT * FROM activities WHERE activity_key='anniversary'") ?: null;
            $payload['frames'] = dbFetchAll($db, 'SELECT * FROM avatar_frames ORDER BY sort_order ASC, id ASC');
            $payload['now'] = platformUtcToChina(platformNowUtc());
            jsonOut(true, '', $payload);
            break;
        }

        case 'admin_platform_settings_save': {
            $operator = requireRoot();
            $settings = platformReqJson('settings', []);
            if (!is_array($settings) || !$settings) jsonOut(false, '没有需要保存的配置');
            $saved = [];
            foreach ($settings as $key => $value) {
                if (!is_string($key) || !array_key_exists($key, PLATFORM_SETTING_DEFAULTS)) continue; // 白名单
                $saved[$key] = platformNormalizeSetting($key, $value);
            }
            if (!$saved) jsonOut(false, '没有可识别的配置项');
            foreach ($saved as $key => $value) appSettingSet($key, $value);
            platformSettingFlush();
            log_admin_action('platform_settings_save');
            jsonOut(true, '配置已保存', ['saved' => $saved]);
            break;
        }

        case 'admin_platform_quota_toggle': {
            $operator = requireRoot();
            $enabled = platformReqInt('enabled', -1);
            if (!in_array($enabled, [0, 1], true)) jsonOut(false, '参数无效');
            appSettingSet('platform.quota_enabled', (string)$enabled);
            platformSettingFlush();
            log_admin_action('quota_toggle');
            jsonOut(true, $enabled ? '限额已开启' : '限额已关闭（全量放行）', ['enabled' => (bool)$enabled]);
            break;
        }

        // ==================== 用户 / 积分 / VIP ====================
        case 'admin_platform_users': {
            requireRoot();
            $q = platformReq('q');
            $where = '1=1'; $args = [];
            if ($q !== '') {
                if (ctype_digit($q)) {
                    $where .= ' AND (id=? OR username LIKE ?)'; $args[] = (int)$q; $args[] = "%{$q}%";
                } else {
                    $where .= ' AND (username LIKE ? OR nickname LIKE ?)'; $args[] = "%{$q}%"; $args[] = "%{$q}%";
                }
            }
            $rows = dbFetchAll($db, "SELECT id, username, nickname, avatar, role, points, is_member, member_until, vip_source, identity_type, avatar_frame, quota_exempt, is_active, created_at
                FROM users WHERE {$where} ORDER BY id DESC LIMIT 50", $args);
            foreach ($rows as &$r) {
                $vip = platformVipInfo((int)$r['id'], $r);
                $r['vip'] = $vip;
                $r['vip_level'] = platformVipLevel((int)$vip['days_left'], (bool)$vip['active']);
                $r['points'] = (int)$r['points'];
                $r['member_until_display'] = $vip['expires_at'];
                $r['created_at'] = platformUtcToChina($r['created_at'] ?? '');
            }
            unset($r);
            jsonOut(true, '', ['users' => $rows]);
            break;
        }

        case 'admin_platform_points_adjust': {
            $operator = requireRoot();
            $uid = platformReqInt('user_id', 0);
            $delta = platformReqInt('delta', 0);
            $reason = mb_substr(platformReq('reason'), 0, 100, 'UTF-8');
            if ($uid <= 0) jsonOut(false, '请选择用户');
            if ($delta === 0) jsonOut(false, '积分变更不能为 0');
            if (abs($delta) > 1000000) jsonOut(false, '单次调整不能超过 1000000');
            if ($reason === '') jsonOut(false, '请填写调整原因（会写入流水）');
            $target = platformUser($uid);
            if (!$target) jsonOut(false, '用户不存在');
            $result = platformPointChange($uid, $delta, $reason, 'manual', 'user', $uid, $operator);
            notifyUser($uid, 'points', '积分变动', ($delta > 0 ? '管理员为你增加了 ' : '管理员为你扣除了 ') . abs($result['delta']) . " 积分：{$reason}（余额 {$result['balance']}）");
            log_admin_action('points_adjust', $uid);
            jsonOut(true, '积分已调整', $result);
            break;
        }

        case 'admin_platform_points_logs': {
            requireRoot();
            [$page, $size, $offset] = platformPageParams(20, 200);
            $where = ['1=1']; $args = [];
            $uid = platformReqInt('user_id', 0);
            if ($uid > 0) { $where[] = 'p.user_id=?'; $args[] = $uid; }
            $source = platformReq('source');
            if ($source !== '') { $where[] = 'p.source=?'; $args[] = $source; }
            $w = implode(' AND ', $where);
            $total = (int)(dbFetchOne($db, "SELECT COUNT(*) AS c FROM point_logs p WHERE {$w}", $args)['c'] ?? 0);
            $rows = dbFetchAll($db, "SELECT p.*, u.username, u.nickname, o.username AS operator_name
                FROM point_logs p
                LEFT JOIN users u ON u.id=p.user_id
                LEFT JOIN users o ON o.id=p.operator_id
                WHERE {$w} ORDER BY p.id DESC LIMIT ? OFFSET ?", array_merge($args, [$size, $offset]));
            foreach ($rows as &$r) {
                $r = platformFormatLogRow($r);
                $r['delta'] = (int)$r['delta'];
                $r['balance_after'] = (int)$r['balance_after'];
            }
            unset($r);
            jsonOut(true, '', ['logs' => $rows, 'total' => $total, 'page' => $page, 'page_size' => $size]);
            break;
        }

        case 'admin_platform_vip_grant': {
            $operator = requireRoot();
            $uid = platformReqInt('user_id', 0);
            $days = platformReqInt('days', 0);
            $note = mb_substr(platformReq('note'), 0, 200, 'UTF-8');
            if ($uid <= 0) jsonOut(false, '请选择用户');
            if ($days < 1 || $days > 3650) jsonOut(false, 'VIP 天数需在 1-3650 之间');
            if (!platformUser($uid)) jsonOut(false, '用户不存在');
            $vip = platformVipGrant($uid, $days, 'manual', $operator, $note ?: "后台发放 {$days} 天");
            notifyUser($uid, 'vip', 'VIP 已到账', "管理员为你发放了 {$days} 天 VIP，当前到期时间：{$vip['expires_at']}");
            log_admin_action('vip_grant', $uid);
            jsonOut(true, "已发放 {$days} 天 VIP", $vip);
            break;
        }

        case 'admin_platform_vip_revoke': {
            $operator = requireRoot();
            $uid = platformReqInt('user_id', 0);
            $note = mb_substr(platformReq('note'), 0, 200, 'UTF-8');
            if ($uid <= 0) jsonOut(false, '请选择用户');
            $vip = platformVipRevoke($uid, $operator, $note ?: '后台收回 VIP');
            notifyUser($uid, 'vip', 'VIP 状态变更', '管理员已收回你的 VIP 权益。');
            log_admin_action('vip_revoke', $uid);
            jsonOut(true, 'VIP 已收回', $vip);
            break;
        }

        case 'admin_platform_vip_logs': {
            requireRoot();
            [$page, $size, $offset] = platformPageParams(20, 200);
            $uid = platformReqInt('user_id', 0);
            $w = $uid > 0 ? 'WHERE v.user_id=?' : '';
            $args = $uid > 0 ? [$uid] : [];
            $rows = dbFetchAll($db, "SELECT v.*, u.username, o.username AS operator_name
                FROM vip_logs v LEFT JOIN users u ON u.id=v.user_id LEFT JOIN users o ON o.id=v.operator_id
                {$w} ORDER BY v.id DESC LIMIT ? OFFSET ?", array_merge($args, [$size, $offset]));
            foreach ($rows as &$r) $r = platformFormatLogRow($r);
            unset($r);
            jsonOut(true, '', ['logs' => $rows, 'page' => $page, 'page_size' => $size]);
            break;
        }

        // 质量问题反馈奖励：按后台配置的积分数发放，并写入贡献流水
        case 'admin_platform_quality_reward': {
            $operator = requireRoot();
            $uid = platformReqInt('user_id', 0);
            $note = mb_substr(platformReq('note'), 0, 200, 'UTF-8');
            $points = platformSettingInt('platform.contribution_feedback_points', 5);
            if ($uid <= 0) jsonOut(false, '请选择用户');
            if (!platformUser($uid)) jsonOut(false, '用户不存在');
            if ($points <= 0) jsonOut(false, '反馈奖励积分未配置');
            $result = platformPointChange($uid, $points, '质量问题反馈奖励' . ($note !== '' ? "：{$note}" : ''), 'feedback_quality', 'feedback', 0, $operator);
            notifyUser($uid, 'points', '反馈奖励', "感谢反馈！已奖励 {$result['delta']} 积分" . ($note !== '' ? "（{$note}）" : ''));
            log_admin_action('quality_reward', $uid);
            jsonOut(true, "已奖励 {$result['delta']} 积分", $result);
            break;
        }

        // ==================== 壁纸审核 ====================
        case 'admin_platform_wallpaper_list': {
            requireAdmin();
            $status = platformReq('status', 'pending');
            $w = $status === 'all' ? '1=1' : 'w.status=?';
            $args = $status === 'all' ? [] : [$status];
            $rows = dbFetchAll($db, "SELECT w.*, u.username, u.nickname, r.username AS reviewer_name
                FROM user_wallpapers w
                LEFT JOIN users u ON u.id=w.user_id
                LEFT JOIN users r ON r.id=w.reviewer_id
                WHERE {$w} ORDER BY w.id DESC LIMIT 100", $args);
            foreach ($rows as &$r) {
                $r['created_at'] = platformUtcToChina($r['created_at'] ?? '');
                $r['reviewed_at'] = platformUtcToChina($r['reviewed_at'] ?? '');
            }
            unset($r);
            $counts = [];
            foreach (dbFetchAll($db, 'SELECT status, COUNT(*) AS c FROM user_wallpapers GROUP BY status') as $c) $counts[$c['status']] = (int)$c['c'];
            jsonOut(true, '', ['list' => $rows, 'counts' => $counts]);
            break;
        }

        case 'admin_platform_wallpaper_review': {
            $operator = requireRoot();
            $id = platformReqInt('id', 0);
            $status = platformReq('status');
            $note = mb_substr(platformReq('note'), 0, 200, 'UTF-8');
            if ($id <= 0) jsonOut(false, '参数无效');
            if ($status === 'approved') {
                $result = platformWallpaperApprove($id, $operator, $note);
                $row = dbFetchOne($db, 'SELECT user_id, display_name FROM user_wallpapers WHERE id=?', [$id]);
                if ($row) notifyUser((int)$row['user_id'], 'wallpaper', '壁纸投稿已通过', '你的壁纸「' . ($row['display_name'] ?: '未命名') . '」已通过审核，可以在个人资料里选择。');
                log_admin_action('wallpaper_approve', (int)($row['user_id'] ?? 0));
                jsonOut(true, '壁纸已通过', $result);
            }
            if ($status === 'rejected') {
                $result = platformWallpaperReject($id, $operator, $note);
                $row = dbFetchOne($db, 'SELECT user_id, display_name FROM user_wallpapers WHERE id=?', [$id]);
                if ($row) notifyUser((int)$row['user_id'], 'wallpaper', '壁纸投稿未通过', '你的壁纸「' . ($row['display_name'] ?: '未命名') . '」未通过审核' . ($note !== '' ? "：{$note}" : '。'));
                log_admin_action('wallpaper_reject', (int)($row['user_id'] ?? 0));
                jsonOut(true, '壁纸已驳回', $result);
            }
            jsonOut(false, '审核状态无效');
            break;
        }

        // ==================== 头像框 ====================
        case 'admin_platform_avatar_frame_save': {
            requireRoot();
            $id = platformReqInt('id', 0);
            $frameKey = strtolower(platformReq('frame_key'));
            $name = mb_substr(platformReq('name'), 0, 30, 'UTF-8');
            $css = platformReq('css_style');
            $desc = mb_substr(platformReq('description'), 0, 100, 'UTF-8');
            $minVip = max(0, min(9, platformReqInt('min_vip_level', 0)));
            $price = max(0, min(1000000, platformReqInt('points_price', 0)));
            $active = platformReqInt('is_active', 1) ? 1 : 0;
            $sort = max(0, min(100000, platformReqInt('sort_order', 0)));
            if (!preg_match('/^[a-z][a-z0-9_-]{1,31}$/', $frameKey)) jsonOut(false, '头像框标识需为 2-32 位小写字母/数字/下划线/短横线');
            if ($name === '') jsonOut(false, '请填写头像框名称');
            if (mb_strlen($css, 'UTF-8') > 300) jsonOut(false, '样式过长（最多 300 字）');
            if (preg_match('/url\s*\(|@import|expression|javascript|behavior|<|>/i', $css)) jsonOut(false, '样式包含不允许的内容');
            if (!preg_match('/^[a-zA-Z0-9#%.,()+\-:; \t]*$/', $css)) jsonOut(false, '样式只能包含 CSS 属性值字符');
            if ($id > 0) {
                dbQuery($db, 'UPDATE avatar_frames SET frame_key=?, name=?, css_style=?, description=?, min_vip_level=?, points_price=?, is_active=?, sort_order=? WHERE id=?',
                    [$frameKey, $name, $css, $desc, $minVip, $price, $active, $sort, $id]);
            } else {
                dbQuery($db, 'INSERT INTO avatar_frames(frame_key, name, css_style, description, min_vip_level, points_price, is_active, sort_order) VALUES(?,?,?,?,?,?,?,?)',
                    [$frameKey, $name, $css, $desc, $minVip, $price, $active, $sort]);
                $id = (int)$db->lastInsertRowID();
            }
            log_admin_action('avatar_frame_save');
            jsonOut(true, '头像框已保存', ['id' => $id, 'frame_key' => $frameKey]);
            break;
        }

        case 'admin_platform_avatar_frame_delete': {
            requireRoot();
            $id = platformReqInt('id', 0);
            $frame = dbFetchOne($db, 'SELECT * FROM avatar_frames WHERE id=?', [$id]);
            if (!$frame) jsonOut(false, '头像框不存在');
            dbQuery($db, 'DELETE FROM user_avatar_frames WHERE frame_id=?', [$id]);
            dbQuery($db, "UPDATE users SET avatar_frame='' WHERE avatar_frame=?", [$frame['frame_key']]);
            dbQuery($db, 'DELETE FROM avatar_frames WHERE id=?', [$id]);
            log_admin_action('avatar_frame_delete');
            jsonOut(true, '头像框已删除');
            break;
        }

        // ==================== 活动与奖励 ====================
        case 'admin_platform_activity_save': {
            requireRoot();
            $id = platformReqInt('id', 0);
            $key = strtolower(platformReq('activity_key', 'anniversary'));
            if (!preg_match('/^[a-z][a-z0-9_-]{1,31}$/', $key)) jsonOut(false, '活动标识无效');
            $title = mb_substr(platformReq('title'), 0, 60, 'UTF-8');
            $desc = mb_substr(platformReq('description'), 0, 500, 'UTF-8');
            if ($title === '') jsonOut(false, '请填写活动标题');
            $starts = platformChinaToUtc(platformReq('starts_at'));
            $ends = platformChinaToUtc(platformReq('ends_at'));
            if ($starts && $ends && $ends <= $starts) jsonOut(false, '结束时间必须晚于开始时间');
            $active = platformReqInt('is_active', 0) ? 1 : 0;
            $config = platformReqJson('config', []);
            if (!is_array($config)) jsonOut(false, '活动配置必须是 JSON 对象');
            $configJson = json_encode($config, JSON_UNESCAPED_UNICODE);
            $existing = $id > 0 ? dbFetchOne($db, 'SELECT id FROM activities WHERE id=?', [$id]) : dbFetchOne($db, 'SELECT id FROM activities WHERE activity_key=?', [$key]);
            if ($existing) {
                dbQuery($db, 'UPDATE activities SET activity_key=?, title=?, description=?, starts_at=?, ends_at=?, config_json=?, is_active=?, updated_at=CURRENT_TIMESTAMP WHERE id=?',
                    [$key, $title, $desc, $starts, $ends, $configJson, $active, (int)$existing['id']]);
                $id = (int)$existing['id'];
            } else {
                dbQuery($db, 'INSERT INTO activities(activity_key, title, description, starts_at, ends_at, config_json, is_active) VALUES(?,?,?,?,?,?,?)',
                    [$key, $title, $desc, $starts, $ends, $configJson, $active]);
                $id = (int)$db->lastInsertRowID();
            }
            log_admin_action('activity_save');
            jsonOut(true, '活动已保存', ['id' => $id]);
            break;
        }

        case 'admin_platform_activity_list': {
            requireAdmin();
            $rows = dbFetchAll($db, 'SELECT * FROM activities ORDER BY id ASC');
            foreach ($rows as &$r) {
                $r['starts_at'] = platformUtcToChina($r['starts_at'] ?? '');
                $r['ends_at'] = platformUtcToChina($r['ends_at'] ?? '');
                $r['config'] = json_decode((string)$r['config_json'], true) ?: new stdClass();
            }
            unset($r);
            $rewards = dbFetchAll($db, "SELECT r.*, u.username, a.title AS activity_title FROM activity_rewards r
                LEFT JOIN users u ON u.id=r.user_id LEFT JOIN activities a ON a.id=r.activity_id
                ORDER BY r.id DESC LIMIT 100");
            foreach ($rewards as &$r) $r['created_at'] = platformUtcToChina($r['created_at'] ?? '');
            unset($r);
            jsonOut(true, '', ['activities' => $rows, 'rewards' => $rewards]);
            break;
        }

        case 'admin_platform_activity_reward': {
            $operator = requireRoot();
            $activityId = platformReqInt('activity_id', 0);
            $uid = platformReqInt('user_id', 0);
            $type = platformReq('reward_type', 'points');
            $value = platformReqInt('reward_value', 0);
            $note = mb_substr(platformReq('note'), 0, 200, 'UTF-8');
            $activity = dbFetchOne($db, 'SELECT * FROM activities WHERE id=?', [$activityId]);
            if (!$activity) jsonOut(false, '活动不存在');
            if (!platformUser($uid)) jsonOut(false, '用户不存在');
            if (!in_array($type, ['points', 'vip', 'frame'], true)) jsonOut(false, '奖励类型无效');
            $detail = '';
            if ($type === 'points') {
                if ($value === 0) jsonOut(false, '积分奖励不能为 0');
                $r = platformPointChange($uid, $value, "活动奖励：{$activity['title']}" . ($note !== '' ? "（{$note}）" : ''), 'activity', 'activity', $activityId, $operator);
                $detail = '积分 ' . $r['delta'];
            } elseif ($type === 'vip') {
                if ($value < 1 || $value > 3650) jsonOut(false, 'VIP 天数需在 1-3650 天之间');
                $vip = platformVipGrant($uid, $value, 'activity', $operator, "活动奖励：{$activity['title']}");
                $detail = 'VIP ' . $value . ' 天（至 ' . $vip['expires_at'] . '）';
            } else {
                $frame = dbFetchOne($db, 'SELECT * FROM avatar_frames WHERE id=?', [$value]);
                if (!$frame) jsonOut(false, '头像框不存在');
                dbQuery($db, 'INSERT OR IGNORE INTO user_avatar_frames(user_id, frame_id) VALUES(?,?)', [$uid, $value]);
                $detail = '头像框「' . $frame['name'] . '」';
            }
            dbQuery($db, 'INSERT INTO activity_rewards(activity_id, user_id, reward_type, reward_value, note, operator_id) VALUES(?,?,?,?,?,?)',
                [$activityId, $uid, $type, $value, $note, $operator]);
            notifyUser($uid, 'activity', '活动奖励到账', "你在「{$activity['title']}」中获得奖励：{$detail}" . ($note !== '' ? "（{$note}）" : ''));
            log_admin_action('activity_reward', $uid);
            jsonOut(true, '奖励已发放', ['detail' => $detail]);
            break;
        }

        // ==================== 统计看板 ====================
        case 'admin_platform_stats': {
            requireAdmin();
            $days = platformReqInt('days', 7);
            if (!in_array($days, [7, 30, 90], true)) $days = 7;
            $start = platformChinaDate(time() - ($days - 1) * 86400);
            $visitRows = dbFetchAll($db, 'SELECT stat_date, uv_count, pv_count FROM site_visit_daily WHERE stat_date>=? ORDER BY stat_date ASC', [$start]);
            $visitMap = [];
            foreach ($visitRows as $r) $visitMap[(string)$r['stat_date']] = ['uv' => (int)$r['uv_count'], 'pv' => (int)$r['pv_count']];
            $feature = platformStatsRecent($days);
            $trend = [];
            foreach ($feature as $date => $metrics) {
                $trend[] = [
                    'date' => $date,
                    'uv' => $visitMap[$date]['uv'] ?? 0,
                    'pv' => $visitMap[$date]['pv'] ?? 0,
                    'practice' => (int)($metrics['practice_started'] ?? 0),
                    'download' => (int)($metrics['material_downloaded'] ?? 0),
                    'points' => (int)($metrics['points_awarded'] ?? 0),
                    'audit' => (int)($metrics['audit_submitted'] ?? 0),
                    'exam' => (int)($metrics['exam_started'] ?? 0),
                    'knowledge' => (int)($metrics['knowledge_viewed'] ?? 0),
                    'login' => (int)($metrics['user_login'] ?? 0),
                    'checkin' => (int)($metrics['checkin'] ?? 0),
                ];
            }
            $today = platformChinaDate();
            $todayVisit = $visitMap[$today] ?? ['uv' => 0, 'pv' => 0];
            $online = (int)(dbFetchOne($db, "SELECT COUNT(*) AS c FROM users WHERE last_seen_at IS NOT NULL AND last_seen_at >= datetime('now','-5 minutes')")['c'] ?? 0);
            $totals = [
                'users' => (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM users')['c'] ?? 0),
                'active_users' => (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM users WHERE is_active=1')['c'] ?? 0),
                'vip_users' => (int)(dbFetchOne($db, "SELECT COUNT(*) AS c FROM users WHERE is_member=1 AND member_until IS NOT NULL AND member_until > datetime('now')")['c'] ?? 0),
                'questions' => (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM questions')['c'] ?? 0),
                'materials' => (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM materials')['c'] ?? 0),
                'downloads' => (int)(dbFetchOne($db, 'SELECT COALESCE(SUM(downloads),0) AS c FROM materials')['c'] ?? 0),
                'attempts' => (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM exam_attempts')['c'] ?? 0),
                'online' => $online,
                'today_uv' => (int)$todayVisit['uv'],
                'today_pv' => (int)$todayVisit['pv'],
            ];
            [$monthStartUtc, $monthEndUtc] = currentMonthUtcBounds();
            $month = [
                'start' => platformChinaDate(strtotime($monthStartUtc . ' UTC')),
                'new_users' => (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM users WHERE created_at>=? AND created_at<?', [$monthStartUtc, $monthEndUtc])['c'] ?? 0),
                'uv' => (int)(dbFetchOne($db, 'SELECT COALESCE(SUM(uv_count),0) AS c FROM site_visit_daily WHERE stat_date>=?', [platformChinaDate(strtotime($monthStartUtc . ' UTC'))])['c'] ?? 0),
                'pv' => (int)(dbFetchOne($db, 'SELECT COALESCE(SUM(pv_count),0) AS c FROM site_visit_daily WHERE stat_date>=?', [platformChinaDate(strtotime($monthStartUtc . ' UTC'))])['c'] ?? 0),
                'points_awarded' => (int)(dbFetchOne($db, 'SELECT COALESCE(SUM(delta),0) AS c FROM point_logs WHERE delta>0 AND created_at>=?', [$monthStartUtc])['c'] ?? 0),
                'vip_grants' => (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM vip_logs WHERE delta_days>0 AND created_at>=?', [$monthStartUtc])['c'] ?? 0),
                'practice' => (int)(dbFetchOne($db, "SELECT COALESCE(SUM(value),0) AS c FROM stats_daily WHERE metric='practice_started' AND stat_date>=?", [substr($monthStartUtc, 0, 10)])['c'] ?? 0),
                'downloads' => (int)(dbFetchOne($db, "SELECT COALESCE(SUM(value),0) AS c FROM stats_daily WHERE metric='material_downloaded' AND stat_date>=?", [substr($monthStartUtc, 0, 10)])['c'] ?? 0),
            ];
            $auditCounts = [];
            foreach (dbFetchAll($db, 'SELECT entity_type, status, COUNT(*) AS c FROM audit_items GROUP BY entity_type, status') as $r) {
                $auditCounts[$r['entity_type']][$r['status']] = (int)$r['c'];
            }
            jsonOut(true, '', [
                'days' => $days,
                'trend' => $trend,
                'totals' => $totals,
                'month' => $month,
                'audit_counts' => $auditCounts,
                'quota_enabled' => platformSettingBool('platform.quota_enabled', false),
            ]);
            break;
        }

        // ==================== 审核中心 ====================
        case 'admin_platform_audit_list': {
            requireAdmin();
            $status = platformReq('status', 'pending');
            $type = platformReq('entity_type', '');
            $where = ['1=1']; $args = [];
            if ($status !== 'all') { $where[] = 'a.status=?'; $args[] = $status; }
            if ($type !== '') { $where[] = 'a.entity_type=?'; $args[] = $type; }
            $rows = dbFetchAll($db, "SELECT a.*, u.username AS submitter_name, r.username AS reviewer_name
                FROM audit_items a LEFT JOIN users u ON u.id=a.submitter_id LEFT JOIN users r ON r.id=a.reviewer_id
                WHERE " . implode(' AND ', $where) . ' ORDER BY a.id DESC LIMIT 200', $args);
            $root = isRoot();
            foreach ($rows as &$r) {
                // 需求 #1：仅 root 可见上传人
                if (!$root) unset($r['submitter_name'], $r['submitter_id']);
                $r['payload_data'] = json_decode((string)$r['payload'], true) ?: new stdClass();
                unset($r['payload']);
                $r['created_at'] = platformUtcToChina($r['created_at'] ?? '');
                $r['reviewed_at'] = platformUtcToChina($r['reviewed_at'] ?? '');
            }
            unset($r);
            $counts = [];
            foreach (dbFetchAll($db, 'SELECT status, COUNT(*) AS c FROM audit_items GROUP BY status') as $c) $counts[$c['status']] = (int)$c['c'];
            jsonOut(true, '', ['list' => $rows, 'counts' => $counts]);
            break;
        }

        case 'admin_platform_audit_review': {
            $operator = requireAdmin();
            $id = platformReqInt('id', 0);
            $status = platformReq('status');
            $note = mb_substr(platformReq('note'), 0, 200, 'UTF-8');
            if (!in_array($status, ['approved', 'rejected'], true)) jsonOut(false, '审核状态无效');
            $item = dbFetchOne($db, 'SELECT * FROM audit_items WHERE id=?', [$id]);
            if (!$item) jsonOut(false, '审核项不存在');
            if ($item['status'] !== 'pending') jsonOut(false, '该审核项已处理');
            $payload = json_decode((string)$item['payload'], true) ?: [];
            $result = ['id' => $id, 'status' => $status];

            // ---------- 1) 只读校验：不通过就不抢占状态 ----------
            if ($item['entity_type'] === 'question_upload' && $status === 'approved') {
                foreach (['subject', 'question_type', 'content', 'correct_answer', 'education_level'] as $need) {
                    if (trim((string)($payload[$need] ?? '')) === '') jsonOut(false, "题目数据缺少 {$need}，无法入库");
                }
                $dup = dbFetchOne($db, 'SELECT id FROM questions WHERE content=? AND subject=? LIMIT 1', [$payload['content'], $payload['subject']]);
                if ($dup) {
                    dbQuery($db, "UPDATE audit_items SET status='rejected', review_note='题库已存在相同题目', reviewer_id=?, reviewed_at=CURRENT_TIMESTAMP WHERE id=? AND status='pending'", [$operator, $id]);
                    jsonOut(false, '题库已存在相同题目，已自动驳回');
                }
            }
            $mid = (int)($payload['material_id'] ?? $item['entity_id']);
            if ($item['entity_type'] === 'material' && !dbFetchOne($db, 'SELECT id FROM materials WHERE id=?', [$mid])) {
                jsonOut(false, '资料不存在或已删除');
            }
            if ($item['entity_type'] === 'wallpaper') {
                if (!isRoot()) jsonOut(false, '壁纸审核仅 root 可操作');
                $wid = (int)($payload['wallpaper_id'] ?? $item['entity_id']);
                $wp = dbFetchOne($db, 'SELECT * FROM user_wallpapers WHERE id=?', [$wid]);
                if (!$wp) jsonOut(false, '壁纸投稿不存在');
                if ($status === 'approved' && !is_file(platformWallpaperPendingDir() . '/' . (string)$wp['filename'])) {
                    jsonOut(false, '投稿文件已丢失，无法通过审核');
                }
            }

            // ---------- 2) 原子抢占：并发/重复点击只有一个能成功 ----------
            dbQuery($db, "UPDATE audit_items SET status=?, review_note=?, reviewer_id=?, reviewed_at=CURRENT_TIMESTAMP WHERE id=? AND status='pending'",
                [$status, $note, $operator, $id]);
            if ($db->changes() === 0) jsonOut(false, '该审核项已被其他管理员处理');
            platformStatsBump($status === 'approved' ? 'audit_approved' : 'audit_rejected');

            // ---------- 3) 抢占成功后才执行业务操作 ----------
            $newQuestionId = 0;
            try {
                if ($item['entity_type'] === 'question_upload') {
                    if ($status === 'approved') {
                        dbQuery($db, 'INSERT INTO questions(subject, question_type, content, options, correct_answer, explanation, difficulty, points, education_level, created_by, audit_status, audit_by)
                            VALUES(?,?,?,?,?,?,?,?,?,?,?,?)', [
                            $payload['subject'], $payload['question_type'], $payload['content'],
                            $payload['options'] ?? null, $payload['correct_answer'], $payload['explanation'] ?? '',
                            (int)($payload['difficulty'] ?? 1), (float)($payload['points'] ?? 1),
                            $payload['education_level'], (int)$item['submitter_id'], 'approved', $operator,
                        ]);
                        $newQuestionId = (int)$db->lastInsertRowID();
                        $result['question_id'] = $newQuestionId;
                    }
                } elseif ($item['entity_type'] === 'material') {
                    dbQuery($db, 'UPDATE materials SET audit_status=?, audit_by=?, reject_reason=? WHERE id=?',
                        [$status, $operator, $status === 'rejected' ? $note : '', $mid]);
                } elseif ($item['entity_type'] === 'wallpaper') {
                    if ($status === 'approved') platformWallpaperApprove($wid, $operator, $note);
                    else platformWallpaperReject($wid, $operator, $note);
                    $result['wallpaper_id'] = $wid;
                }
            } catch (Throwable $e) {
                // 业务失败：审核项退回待审，避免「状态已过、内容没入库」
                try { dbQuery($db, "UPDATE audit_items SET status='pending', review_note='', reviewer_id=0, reviewed_at=NULL WHERE id=?", [$id]); } catch (Throwable $ignored) {}
                error_log('audit review side effect failed: ' . $e->getMessage());
                jsonOut(false, '审核失败，请重试');
            }

            if ($status === 'approved' && in_array($item['entity_type'], ['question_upload', 'material'], true)) {
                publicOverviewCacheInvalidate();
            }

            // ---------- 4) 奖励与通知：非关键路径，失败只记日志 ----------
            try {
                if ($item['entity_type'] === 'question_upload') {
                    if ($status === 'approved') {
                        $reward = platformSettingInt('platform.contribution_question_points', 2);
                        if ($reward > 0) platformPointChange((int)$item['submitter_id'], $reward, '题目上传通过奖励', 'question_upload', 'audit', $id, $operator);
                        notifyUser((int)$item['submitter_id'], 'upload', '题目已通过审核', '你上传的题目已进入题库，感谢贡献！');
                    } else {
                        notifyUser((int)$item['submitter_id'], 'upload', '题目未通过审核', '原因：' . ($note ?: '内容不符合要求'));
                    }
                } elseif ($item['entity_type'] === 'material' && $status === 'approved') {
                    $reward = platformSettingInt('platform.contribution_material_points', 5);
                    $row = dbFetchOne($db, 'SELECT uploaded_by FROM materials WHERE id=?', [$mid]);
                    if ($reward > 0 && $row && (int)$row['uploaded_by'] > 0) {
                        platformPointChange((int)$row['uploaded_by'], $reward, '资料上传通过奖励', 'material_upload', 'material', $mid, $operator);
                    }
                }
            } catch (Throwable $e) {
                error_log('audit reward/notify failed: ' . $e->getMessage());
            }
            log_admin_action('audit_review', (int)$item['submitter_id']);
            jsonOut(true, '审核完成', $result);
            break;
        }

        // ==================== 题库元数据：标签 / 考频 / 备注 / 教材单元 ====================
        case 'admin_platform_question_meta_get': {
            requireAdmin();
            $qid = platformReqInt('question_id', 0);
            $q = dbFetchOne($db, 'SELECT id, subject, content, remark, frequency, textbook_version, textbook_unit, textbook_chapter, created_by, audit_status FROM questions WHERE id=?', [$qid]);
            if (!$q) jsonOut(false, '题目不存在');
            $tags = dbFetchAll($db, 'SELECT t.id, t.name, t.kind FROM question_tags qt JOIN tags t ON t.id=qt.tag_id WHERE qt.question_id=? ORDER BY t.name', [$qid]);
            $uploader = '';
            if ((int)$q['created_by'] > 0 && isRoot()) {
                $u = dbFetchOne($db, 'SELECT username FROM users WHERE id=?', [(int)$q['created_by']]);
                $uploader = (string)($u['username'] ?? '');
            }
            $q['content_excerpt'] = mb_substr(strip_tags((string)$q['content']), 0, 80, 'UTF-8');
            $q['uploader'] = $uploader;
            $q['tags'] = $tags;
            jsonOut(true, '', ['question' => $q]);
            break;
        }

        case 'admin_platform_question_meta_save': {
            requireAdmin();
            $qid = platformReqInt('question_id', 0);
            $q = dbFetchOne($db, 'SELECT id, subject FROM questions WHERE id=?', [$qid]);
            if (!$q) jsonOut(false, '题目不存在');
            $remark = mb_substr(platformReq('remark'), 0, 1000, 'UTF-8');
            $frequency = max(0, min(100000, platformReqInt('frequency', 0)));
            $tbVersion = mb_substr(platformReq('textbook_version'), 0, 60, 'UTF-8');
            $tbUnit = mb_substr(platformReq('textbook_unit'), 0, 60, 'UTF-8');
            $tbChapter = mb_substr(platformReq('textbook_chapter'), 0, 60, 'UTF-8');
            dbQuery($db, 'UPDATE questions SET remark=?, frequency=?, textbook_version=?, textbook_unit=?, textbook_chapter=? WHERE id=?',
                [$remark, $frequency, $tbVersion, $tbUnit, $tbChapter, $qid]);
            $tagNames = platformReqJson('tags', null);
            if (is_array($tagNames)) {
                dbQuery($db, 'DELETE FROM question_tags WHERE question_id=?', [$qid]);
                $subject = (string)$q['subject'];
                foreach (array_slice($tagNames, 0, 30) as $name) {
                    $name = mb_substr(trim((string)$name), 0, 30, 'UTF-8');
                    if ($name === '') continue;
                    dbQuery($db, 'INSERT OR IGNORE INTO tags(name, subject, kind) VALUES(?,?,?)', [$name, $subject, 'knowledge']);
                    $tag = dbFetchOne($db, 'SELECT id FROM tags WHERE name=? AND subject=? AND kind=?', [$name, $subject, 'knowledge']);
                    if ($tag) dbQuery($db, 'INSERT OR IGNORE INTO question_tags(question_id, tag_id) VALUES(?,?)', [$qid, (int)$tag['id']]);
                }
            }
            platformStatsBump('question_meta_saved');
            jsonOut(true, '题目元数据已保存', ['question_id' => $qid]);
            break;
        }

        case 'admin_platform_tag_list': {
            requireAdmin();
            $rows = dbFetchAll($db, "SELECT t.*, (SELECT COUNT(*) FROM question_tags qt WHERE qt.tag_id=t.id) AS use_count
                FROM tags t ORDER BY t.id DESC LIMIT 500");
            jsonOut(true, '', ['tags' => $rows]);
            break;
        }

        case 'admin_platform_tag_save': {
            requireRoot();
            $id = platformReqInt('id', 0);
            $name = mb_substr(platformReq('name'), 0, 30, 'UTF-8');
            $subject = mb_substr(platformReq('subject'), 0, 30, 'UTF-8');
            $kind = in_array(platformReq('kind'), ['knowledge', 'type', 'exam'], true) ? platformReq('kind') : 'knowledge';
            if ($name === '') jsonOut(false, '请填写标签名');
            if ($id > 0) {
                dbQuery($db, 'UPDATE tags SET name=?, subject=?, kind=? WHERE id=?', [$name, $subject, $kind, $id]);
            } else {
                dbQuery($db, 'INSERT OR IGNORE INTO tags(name, subject, kind) VALUES(?,?,?)', [$name, $subject, $kind]);
                $id = (int)$db->lastInsertRowID();
            }
            jsonOut(true, '标签已保存', ['id' => $id]);
            break;
        }

        case 'admin_platform_tag_delete': {
            requireRoot();
            $id = platformReqInt('id', 0);
            dbQuery($db, 'DELETE FROM question_tags WHERE tag_id=?', [$id]);
            dbQuery($db, 'DELETE FROM tags WHERE id=?', [$id]);
            jsonOut(true, '标签已删除');
            break;
        }

        case 'admin_platform_textbook_unit_list': {
            requireAdmin();
            $where = ['1=1']; $args = [];
            foreach (['subject', 'education_level', 'textbook_version'] as $f) {
                $v = platformReq($f);
                if ($v !== '') { $where[] = "{$f}=?"; $args[] = $v; }
            }
            $rows = dbFetchAll($db, 'SELECT * FROM textbook_units WHERE ' . implode(' AND ', $where) . ' ORDER BY subject, education_level, textbook_version, sort_order, id LIMIT 2000', $args);
            jsonOut(true, '', ['units' => $rows]);
            break;
        }

        case 'admin_platform_textbook_unit_save': {
            requireRoot();
            $id = platformReqInt('id', 0);
            $subject = mb_substr(platformReq('subject'), 0, 30, 'UTF-8');
            $level = validateEducationLevel(platformReq('education_level', 'junior'));
            $version = mb_substr(platformReq('textbook_version'), 0, 60, 'UTF-8');
            $volume = mb_substr(platformReq('volume'), 0, 60, 'UTF-8');
            $unit = mb_substr(platformReq('unit'), 0, 60, 'UTF-8');
            $chapter = mb_substr(platformReq('chapter'), 0, 60, 'UTF-8');
            $sort = max(0, min(100000, platformReqInt('sort_order', 0)));
            if ($subject === '' || $version === '') jsonOut(false, '科目和教材版本不能为空');
            if ($id > 0) {
                dbQuery($db, 'UPDATE textbook_units SET subject=?, education_level=?, textbook_version=?, volume=?, unit=?, chapter=?, sort_order=? WHERE id=?',
                    [$subject, $level, $version, $volume, $unit, $chapter, $sort, $id]);
            } else {
                dbQuery($db, 'INSERT INTO textbook_units(subject, education_level, textbook_version, volume, unit, chapter, sort_order) VALUES(?,?,?,?,?,?,?)',
                    [$subject, $level, $version, $volume, $unit, $chapter, $sort]);
                $id = (int)$db->lastInsertRowID();
            }
            jsonOut(true, '教材单元已保存', ['id' => $id]);
            break;
        }

        case 'admin_platform_textbook_unit_delete': {
            requireRoot();
            $id = platformReqInt('id', 0);
            dbQuery($db, 'DELETE FROM textbook_units WHERE id=?', [$id]);
            jsonOut(true, '教材单元已删除');
            break;
        }

        case 'admin_platform_material_meta_save': {
            requireContentPermission('material_manage');
            $id = platformReqInt('material_id', 0);
            $mat = dbFetchOne($db, 'SELECT id FROM materials WHERE id=?', [$id]);
            if (!$mat) jsonOut(false, '资料不存在');
            $access = platformReq('access_level', 'free') === 'vip' ? 'vip' : 'free';
            $remark = mb_substr(platformReq('remark'), 0, 1000, 'UTF-8');
            $sourceNote = mb_substr(platformReq('source_note'), 0, 500, 'UTF-8');
            dbQuery($db, 'UPDATE materials SET access_level=?, remark=?, source_note=? WHERE id=?', [$access, $remark, $sourceNote, $id]);
            publicOverviewCacheInvalidate();
            jsonOut(true, '资料元数据已保存', ['id' => $id, 'access_level' => $access]);
            break;
        }

        // ==================== 刷题分析（仅 root） ====================
        case 'admin_platform_practice_list': {
            requireRoot();
            $uid = platformReqInt('user_id', 0);
            $where = "a.attempt_type='practice'"; $args = [];
            if ($uid > 0) { $where .= ' AND a.user_id=?'; $args[] = $uid; }
            $rows = dbFetchAll($db, "SELECT a.id, a.user_id, u.username, a.status, a.started_at, a.submitted_at, a.duration_minutes,
                    (SELECT COUNT(*) FROM exam_answers ea WHERE ea.attempt_id=a.id) AS question_count,
                    (SELECT COUNT(*) FROM exam_answers ea WHERE ea.attempt_id=a.id AND ea.auto_correct=1) AS correct_count,
                    (SELECT COUNT(*) FROM exam_answers ea WHERE ea.attempt_id=a.id AND ea.student_answer IS NOT NULL AND ea.student_answer<>'') AS answered_count
                FROM exam_attempts a LEFT JOIN users u ON u.id=a.user_id
                WHERE {$where} ORDER BY a.id DESC LIMIT 200", $args);
            $perUser = [];
            foreach ($rows as &$r) {
                $r = platformFormatLogRow($r, ['started_at', 'submitted_at']);
                $seconds = 0;
                if (!empty($r['submitted_at']) && !empty($r['started_at'])) {
                    $seconds = max(0, strtotime((string)$r['submitted_at']) - strtotime((string)$r['started_at']));
                }
                $r['elapsed_seconds'] = $seconds;
                $key = (int)$r['user_id'];
                if (!isset($perUser[$key])) $perUser[$key] = ['user_id' => $key, 'username' => $r['username'], 'count' => 0, 'seconds' => 0, 'questions' => 0];
                $perUser[$key]['count']++;
                $perUser[$key]['seconds'] += $seconds;
                $perUser[$key]['questions'] += (int)$r['question_count'];
            }
            unset($r);
            jsonOut(true, '', ['attempts' => $rows, 'per_user' => array_values($perUser)]);
            break;
        }

        // ==================== 限额豁免 / 拦截日志 ====================
        case 'admin_platform_quota_user_exempt': {
            $operator = requireRoot();
            $uid = platformReqInt('user_id', 0);
            $exempt = platformReqInt('exempt', 0) ? 1 : 0;
            if ($uid <= 0) jsonOut(false, '请选择用户');
            if (!platformUser($uid)) jsonOut(false, '用户不存在');
            dbQuery($db, 'UPDATE users SET quota_exempt=? WHERE id=?', [$exempt, $uid]);
            try {
                dbQuery($db, "INSERT INTO quota_logs(user_id, kind, action, detail) VALUES(?, 'all', ?, ?)",
                    [$uid, $exempt ? 'exempt_on' : 'exempt_off', 'operator=' . $operator]);
            } catch (Throwable $e) { error_log('quota exempt log failed: ' . $e->getMessage()); }
            log_admin_action('quota_user_exempt', $uid);
            jsonOut(true, $exempt ? '该用户已豁免每日限额' : '该用户已恢复限额', ['user_id' => $uid, 'quota_exempt' => $exempt]);
            break;
        }

        case 'admin_platform_quota_logs': {
            requireRoot();
            [$page, $size, $offset] = platformPageParams(30, 200);
            $where = ['1=1']; $args = [];
            $uid = platformReqInt('user_id', 0);
            if ($uid > 0) { $where[] = 'q.user_id=?'; $args[] = $uid; }
            $actionFilter = platformReq('log_action');
            if ($actionFilter !== '') { $where[] = 'q.action=?'; $args[] = $actionFilter; }
            $w = implode(' AND ', $where);
            $total = (int)(dbFetchOne($db, "SELECT COUNT(*) AS c FROM quota_logs q WHERE {$w}", $args)['c'] ?? 0);
            $rows = dbFetchAll($db, "SELECT q.*, u.username FROM quota_logs q LEFT JOIN users u ON u.id=q.user_id
                WHERE {$w} ORDER BY q.id DESC LIMIT ? OFFSET ?", array_merge($args, [$size, $offset]));
            foreach ($rows as &$r) $r['created_at'] = platformUtcToChina($r['created_at'] ?? '');
            unset($r);
            jsonOut(true, '', ['logs' => $rows, 'total' => $total, 'page' => $page, 'page_size' => $size]);
            break;
        }

        default:
            jsonOut(false, '未知操作');
    }
}

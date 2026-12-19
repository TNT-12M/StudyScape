<?php
/**
 * 平台运营 · 用户端接口（action 前缀 platform_）
 *
 * 所有接口都由 20_action_router.php 在 switch 之前统一分发，
 * 因此本文件不修改任何既有 case。
 */

// ===================== 输入 / 输出小工具 =====================
function platformReq(string $key, string $default = ''): string {
    $v = $_POST[$key] ?? $_GET[$key] ?? $default;
    return is_scalar($v) ? trim((string)$v) : $default;
}

function platformReqInt(string $key, int $default = 0): int {
    $v = $_POST[$key] ?? $_GET[$key] ?? null;
    return is_numeric($v) ? (int)$v : $default;
}

function platformReqJson(string $key, $default = null) {
    $raw = $_POST[$key] ?? $_GET[$key] ?? null;
    if ($raw === null || $raw === '') return $default;
    if (is_array($raw)) return $raw;
    $decoded = json_decode((string)$raw, true);
    return $decoded === null ? $default : $decoded;
}

function platformPageParams(int $defaultSize = 20, int $maxSize = 100): array {
    $page = max(1, platformReqInt('page', 1));
    $size = platformReqInt('page_size', $defaultSize);
    if ($size <= 0) $size = $defaultSize;
    $size = min($maxSize, $size);
    return [$page, $size, ($page - 1) * $size];
}

function platformFormatLogRow(array $row, array $timeFields = ['created_at']): array {
    foreach ($timeFields as $field) {
        if (isset($row[$field]) && $row[$field] !== null && $row[$field] !== '') {
            $row[$field] = platformUtcToChina((string)$row[$field]);
        }
    }
    return $row;
}

// ===================== 用户资料快照 =====================
function platformVipLevel(int $vipDaysLeft, bool $active): int {
    if (!$active) return 0;
    $raw = str_replace('，', ',', platformSetting('platform.vip_level_thresholds', '0,30,180,365'));
    $thresholds = array_values(array_filter(array_map('intval', array_map('trim', explode(',', $raw))), static fn($n) => $n >= 0));
    sort($thresholds);
    $level = 0;
    foreach ($thresholds as $t) {
        if ($vipDaysLeft >= $t) $level++;
    }
    return max(1, $level);
}

function platformUserSnapshot(int $uid): array {
    $user = platformUser($uid);
    if (!$user) return [];
    $vip = platformVipInfo($uid, $user);
    $frame = platformUserFrame($uid);
    return [
        'id' => (int)$user['id'],
        'username' => (string)$user['username'],
        'nickname' => (string)($user['nickname'] ?? ''),
        'avatar' => (string)($user['avatar'] ?? ''),
        'role' => (string)$user['role'],
        'points' => (int)($user['points'] ?? 0),
        'identity_type' => (string)($user['identity_type'] ?? ''),
        'bio' => (string)($user['bio'] ?? ''),
        'identity_options' => platformIdentityOptions(),
        'vip' => $vip,
        'vip_level' => platformVipLevel((int)$vip['days_left'], (bool)$vip['active']),
        'avatar_frame' => $frame,
    ];
}

function platformSelectedWallpaper(int $uid): string {
    global $db;
    $row = dbFetchOne($db, "SELECT wallpaper FROM user_settings WHERE user_id=?", [$uid]);
    return (string)($row['wallpaper'] ?? '');
}

function platformWallpaperCatalog(int $uid): array {
    global $db;
    $builtIn = [
        ['filename' => '', 'display_name' => '默认深色', 'is_builtin' => true],
        ['filename' => 'wallpaper-1', 'display_name' => '壁纸 1', 'is_builtin' => true],
        ['filename' => 'wallpaper-2', 'display_name' => '壁纸 2', 'is_builtin' => true],
        ['filename' => 'wallpaper-3', 'display_name' => '壁纸 3', 'is_builtin' => true],
        ['filename' => 'wallpaper-4', 'display_name' => '壁纸 4', 'is_builtin' => true],
        ['filename' => 'wallpaper-5', 'display_name' => '壁纸 5', 'is_builtin' => true],
    ];
    $uploads = [];
    foreach (dbFetchAll($db, 'SELECT id, filename, display_name, file_size, width, height, created_at FROM site_wallpapers ORDER BY id DESC') as $r) {
        $uploads[] = [
            'id' => (int)$r['id'],
            'filename' => (string)$r['filename'],
            'display_name' => (string)($r['display_name'] ?: $r['filename']),
            'file_size' => (int)$r['file_size'],
            'width' => $r['width'] !== null ? (int)$r['width'] : null,
            'height' => $r['height'] !== null ? (int)$r['height'] : null,
            'is_builtin' => false,
        ];
    }
    $approved = dbFetchAll($db, "SELECT id, filename, display_name FROM user_wallpapers WHERE status='approved' ORDER BY id DESC");
    $mine = dbFetchAll($db, "SELECT id, filename, display_name, status, review_note, created_at FROM user_wallpapers WHERE user_id=? ORDER BY id DESC LIMIT 20", [$uid]);
    foreach ($mine as &$m) {
        $m['created_at'] = platformUtcToChina($m['created_at'] ?? '');
        if (($m['status'] ?? '') === 'approved') {
            $approved[] = ['id' => (int)$m['id'], 'filename' => (string)$m['filename'], 'display_name' => (string)($m['display_name'] ?: $m['filename'])];
        }
    }
    unset($m);
    $activityState = platformActivityWallpaperState();
    $annotate = static function (array $item) use ($activityState): array {
        $name = (string)($item['filename'] ?? '');
        $item['activity_only'] = isset($activityState['limited'][$name]);
        $item['available'] = platformWallpaperAvailable($name, $activityState);
        return $item;
    };
    $builtIn = array_map($annotate, $builtIn);
    $uploads = array_map($annotate, $uploads);
    $approved = array_map($annotate, $approved);
    return [
        'built_in' => $builtIn,
        'uploads' => $uploads,
        'approved_user' => $approved,
        'mine' => $mine,
        'selected' => platformSelectedWallpaper($uid),
        'max_size_mb' => platformSettingInt('platform.wallpaper_max_size_mb', 2),
    ];
}

// ================== 壁纸文件工具（投稿 / 审核共用） ==================
function platformWallpaperValidateImage(array $file, int $maxMb): array {
    $err = (int)($file['error'] ?? UPLOAD_ERR_NO_FILE);
    if ($err === UPLOAD_ERR_INI_SIZE || $err === UPLOAD_ERR_FORM_SIZE) {
        jsonOut(false, '图片超过服务器允许的上传大小（' . ini_get('upload_max_filesize') . '），请压缩后重试');
    }
    if ($err !== UPLOAD_ERR_OK || !is_uploaded_file($file['tmp_name'])) jsonOut(false, '请选择要上传的图片');
    if ((int)$file['size'] <= 0 || (int)$file['size'] > $maxMb * 1024 * 1024) jsonOut(false, "图片不能为空且不能超过 {$maxMb}MB");
    // 先看文件头尺寸，避免解压炸弹在 GD 解码时才爆内存
    $info = @getimagesize((string)$file['tmp_name']);
    $allowedTypes = [IMAGETYPE_JPEG, IMAGETYPE_PNG, IMAGETYPE_WEBP];
    if (!$info || !in_array($info[2] ?? 0, $allowedTypes, true)) jsonOut(false, '图片内容无效或已损坏（仅支持 JPG/PNG/WEBP）');
    $w = (int)$info[0];
    $h = (int)$info[1];
    if ($w < 200 || $h < 100) jsonOut(false, '壁纸尺寸过小，至少 200×100');
    if ($w > 4096 || $h > 4096 || $w * $h > 16000000) jsonOut(false, '壁纸尺寸过大，请控制在 4096×4096 以内');
    if (!function_exists('imagecreatefromstring')) jsonOut(false, '服务器未启用 GD 扩展');
    $raw = @file_get_contents($file['tmp_name']);
    $img = $raw !== false ? @imagecreatefromstring($raw) : false;
    unset($raw);
    if (!$img) jsonOut(false, '图片内容无效或已损坏（仅支持 JPG/PNG/WEBP）');
    // 真实解码尺寸必须与文件头一致，防止伪造
    if (imagesx($img) !== $w || imagesy($img) !== $h) { imagedestroy($img); jsonOut(false, '图片内容校验失败，请更换图片'); }
    return [$img, $w, $h];
}

function platformWallpaperSaveJpeg($img, int $w, int $h, string $targetPath): int {
    // 全屏壁纸只需要 1920px 宽：超宽图先缩放，显著降低首屏与存储开销
    $maxWidth = 1920;
    if ($w > $maxWidth && function_exists('imagescale')) {
        $newH = max(1, (int)round($h * $maxWidth / $w));
        $scaled = @imagescale($img, $maxWidth, $newH, IMG_BICUBIC);
        if ($scaled) {
            imagedestroy($img);
            $img = $scaled;
            $w = $maxWidth;
            $h = $newH;
        }
    }
    $canvas = imagecreatetruecolor($w, $h);
    $white = imagecolorallocate($canvas, 255, 255, 255);
    imagefilledrectangle($canvas, 0, 0, $w - 1, $h - 1, $white);
    imagecopy($canvas, $img, 0, 0, 0, 0, $w, $h);
    imagedestroy($img);
    $saved = @imagejpeg($canvas, $targetPath, 82);
    imagedestroy($canvas);
    if (!$saved) jsonOut(false, '壁纸保存失败，请检查服务器目录权限');
    @chmod($targetPath, 0644);
    if (!@getimagesize($targetPath)) { @unlink($targetPath); jsonOut(false, '壁纸保存校验失败，请重试'); }
    return (int)filesize($targetPath);
}

// 审核通过：把私有目录的投稿图搬到公开壁纸目录，并改成 user_ 前缀
function platformWallpaperApprove(int $wallpaperId, int $reviewerId, string $note): array {
    global $db;
    $row = dbFetchOne($db, 'SELECT * FROM user_wallpapers WHERE id=?', [$wallpaperId]);
    if (!$row) jsonOut(false, '壁纸投稿不存在');
    if ($row['status'] === 'approved') return ['id' => $wallpaperId, 'filename' => (string)$row['filename'], 'already' => true];
    $pendingName = (string)$row['filename'];
    // 文件名只允许自己生成的格式，避免任何路径穿越
    if (!preg_match('/^pending_\d+_[a-f0-9]{16}\.jpg$/', $pendingName)) jsonOut(false, '投稿文件名无效');
    $pendingPath = platformWallpaperPendingDir() . '/' . $pendingName;
    if (!is_file($pendingPath)) jsonOut(false, '投稿文件已丢失，无法通过审核');
    $publicDir = platformWallpaperPublicDir();
    if (!platformEnsureDir($publicDir)) jsonOut(false, '壁纸目录创建失败，请联系服务器管理员检查权限');
    $newName = 'user_' . bin2hex(random_bytes(8));
    $target = $publicDir . '/' . $newName . '.jpg';
    // 先原子占位，避免两个管理员同时审核导致重复搬文件
    dbQuery($db, "UPDATE user_wallpapers SET filename=?, status='approved', reviewer_id=?, review_note=?, reviewed_at=CURRENT_TIMESTAMP WHERE id=? AND status='pending'",
        [$newName, $reviewerId, $note, $wallpaperId]);
    if ($db->changes() === 0) jsonOut(false, '该投稿已被其他管理员处理');
    if (!@rename($pendingPath, $target)) {
        // 跨分区时退回复制 + 删除
        if (!@copy($pendingPath, $target)) {
            dbQuery($db, "UPDATE user_wallpapers SET filename=?, status='pending', reviewer_id=0, review_note='', reviewed_at=NULL WHERE id=?", [$pendingName, $wallpaperId]);
            jsonOut(false, '壁纸转存失败，请重试');
        }
        @unlink($pendingPath);
    }
    @chmod($target, 0644);
    dbQuery($db, "UPDATE audit_items SET status='approved', reviewer_id=?, review_note=?, reviewed_at=CURRENT_TIMESTAMP WHERE entity_type='wallpaper' AND entity_id=?",
        [$reviewerId, $note, $wallpaperId]);
    platformStatsBump('wallpaper_approved');
    return ['id' => $wallpaperId, 'filename' => $newName];
}

function platformWallpaperReject(int $wallpaperId, int $reviewerId, string $note): array {
    global $db;
    $row = dbFetchOne($db, 'SELECT * FROM user_wallpapers WHERE id=?', [$wallpaperId]);
    if (!$row) jsonOut(false, '壁纸投稿不存在');
    if ($row['status'] === 'approved') jsonOut(false, '已通过的壁纸不能直接驳回，请先下架');
    $pendingName = (string)$row['filename'];
    if (!preg_match('/^pending_\d+_[a-f0-9]{16}\.jpg$/', $pendingName)) jsonOut(false, '投稿文件名无效');
    $pendingPath = platformWallpaperPendingDir() . '/' . $pendingName;
    dbQuery($db, "UPDATE user_wallpapers SET status='rejected', reviewer_id=?, review_note=?, reviewed_at=CURRENT_TIMESTAMP WHERE id=? AND status='pending'",
        [$reviewerId, $note, $wallpaperId]);
    if ($db->changes() === 0) jsonOut(false, '该投稿已被其他管理员处理');
    if (is_file($pendingPath)) @unlink($pendingPath);
    dbQuery($db, "UPDATE audit_items SET status='rejected', reviewer_id=?, review_note=?, reviewed_at=CURRENT_TIMESTAMP WHERE entity_type='wallpaper' AND entity_id=?",
        [$reviewerId, $note, $wallpaperId]);
    platformStatsBump('wallpaper_rejected');
    return ['id' => $wallpaperId];
}

// ===================== 分发 =====================
function platformActionHandles(string $action): bool {
    // 只接管自己的命名空间，绝不吞掉既有 action
    return str_starts_with($action, 'platform_') || str_starts_with($action, 'admin_platform_');
}

// 写接口必须走 POST（CSRF 只校验 POST；否则 GET 就能改状态）
function platformRequirePostForWrite(string $action): void {
    static $readActions = [
        'platform_bootstrap', 'platform_points_logs', 'platform_leaderboard', 'platform_vip_status',
        'platform_avatar_frames', 'platform_quota_status', 'platform_wallpaper_list',
        'platform_activity_public', 'platform_my_uploads', 'platform_practice_draft_get',
        'platform_practice_summary', 'platform_question_filters', 'platform_similar_questions',
        'platform_consent_status',
        'admin_platform_settings_get', 'admin_platform_users', 'admin_platform_points_logs',
        'admin_platform_vip_logs', 'admin_platform_wallpaper_list', 'admin_platform_activity_list',
        'admin_platform_stats', 'admin_platform_audit_list', 'admin_platform_question_meta_get',
        'admin_platform_tag_list', 'admin_platform_textbook_unit_list', 'admin_platform_practice_list',
        'admin_platform_quota_logs',
    ];
    if (in_array($action, $readActions, true)) return;
    if (strtoupper((string)($_SERVER['REQUEST_METHOD'] ?? 'GET')) !== 'POST') {
        jsonOut(false, '请使用 POST');
    }
}

function platformAction($db, string $action): void {
    platformRequirePostForWrite($action);
    if (str_starts_with($action, 'admin_platform_')) {
        platformAdminAction($db, $action);
        return;
    }
    switch ($action) {
        // ---------- 启动快照（未登录也可调用，用于全屏壁纸/活动横幅） ----------
        case 'platform_bootstrap': {
            $config = platformPublicConfig();
            if (!isLoggedIn()) {
                jsonOut(true, '', ['config' => $config, 'user' => null, 'wallpapers' => null]);
            }
            $uid = (int)getUid();
            jsonOut(true, '', [
                'config' => $config,
                'user' => platformUserSnapshot($uid),
                'quota' => [
                    'practice' => platformQuotaInfo($uid, 'practice'),
                    'download' => platformQuotaInfo($uid, 'download'),
                ],
                'wallpapers' => platformWallpaperCatalog($uid),
            ]);
            break;
        }

        // ---------- 积分明细 ----------
        case 'platform_points_logs': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            [$page, $size, $offset] = platformPageParams(20, 100);
            $total = (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM point_logs WHERE user_id=?', [$uid])['c'] ?? 0);
            $rows = dbFetchAll($db, 'SELECT id, delta, balance_after, reason, source, ref_type, ref_id, created_at FROM point_logs WHERE user_id=? ORDER BY id DESC LIMIT ? OFFSET ?', [$uid, $size, $offset]);
            foreach ($rows as &$r) $r = platformFormatLogRow($r);
            unset($r);
            jsonOut(true, '', ['logs' => $rows, 'total' => $total, 'page' => $page, 'page_size' => $size]);
            break;
        }

        // ---------- 排行榜（积分 / 贡献） ----------
        case 'platform_leaderboard': {
            $type = platformReq('type', 'points');
            $limit = max(1, min(100, platformReqInt('limit', 20)));
            if ($type === 'contribution') {
                $rows = dbFetchAll($db, "SELECT p.user_id AS id, u.username, u.nickname, u.avatar, u.is_member, u.member_until,
                        SUM(p.delta) AS score
                    FROM point_logs p JOIN users u ON u.id=p.user_id
                    WHERE p.delta>0 AND p.source IN ('question_upload','material_upload','feedback_quality','contribution','activity')
                    GROUP BY p.user_id
                    ORDER BY score DESC, p.user_id ASC LIMIT ?", [$limit]);
            } else {
                $rows = dbFetchAll($db, "SELECT id, username, nickname, avatar, points AS score, is_member, member_until
                    FROM users WHERE is_active=1 ORDER BY points DESC, id ASC LIMIT ?", [$limit]);
            }
            $rank = 0;
            foreach ($rows as &$r) {
                $rank++;
                $r['rank'] = $rank;
                $r['id'] = (int)$r['id'];
                $r['score'] = (int)$r['score'];
                $r['is_vip'] = platformVipActiveFromRow($r);
                unset($r['is_member'], $r['member_until']);
            }
            unset($r);
            jsonOut(true, '', ['type' => $type, 'list' => $rows]);
            break;
        }

        // ---------- VIP ----------
        case 'platform_vip_status': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            $snapshot = platformUserSnapshot($uid);
            $frames = dbFetchAll($db, "SELECT f.*, uf.id AS owned_id, COALESCE(uf.is_worn,0) AS is_worn
                FROM avatar_frames f LEFT JOIN user_avatar_frames uf ON uf.frame_id=f.id AND uf.user_id=?
                WHERE f.is_active=1 ORDER BY f.sort_order ASC, f.id ASC", [$uid]);
            $snapshot['frames'] = $frames;
            $snapshot['redeem'] = [
                'points_per_day' => platformSettingInt('platform.vip_points_per_day', 100),
                'max_days' => platformSettingInt('platform.vip_exchange_max_days', 30),
            ];
            $snapshot['benefits'] = platformSettingJson('platform.vip_benefits', []);
            jsonOut(true, '', $snapshot);
            break;
        }

        case 'platform_vip_redeem': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            if (!platformSettingBool('platform.vip_enabled', true)) jsonOut(false, 'VIP 功能尚未开放');
            $uid = (int)getUid();
            $days = platformReqInt('days', 0);
            $maxDays = platformSettingInt('platform.vip_exchange_max_days', 30);
            if ($days < 1 || $days > $maxDays) jsonOut(false, "兑换天数需在 1-{$maxDays} 天之间");
            $perDay = platformSettingInt('platform.vip_points_per_day', 100);
            if ($perDay <= 0) jsonOut(false, '兑换比例尚未配置');
            $cost = $days * $perDay;
            $user = platformUser($uid);
            if ((int)($user['points'] ?? 0) < $cost) jsonOut(false, "积分不足，需要 {$cost} 积分");
            // 原子扣分：并发下余额不足会返回 null，不能只看前面的余额快照
            $change = platformPointSpend($uid, $cost, "积分兑换 VIP {$days} 天", 'vip_redeem', 'vip', 0, $uid);
            if ($change === null) jsonOut(false, "积分不足，需要 {$cost} 积分（请刷新后重试）");
            try {
                $vip = platformVipGrant($uid, $days, 'points', $uid, "积分兑换 {$days} 天");
            } catch (Throwable $e) {
                // 发放失败自动退还积分，避免扣了积分没有权益
                platformPointChange($uid, $cost, 'VIP 兑换失败退还', 'vip_refund', 'vip', 0, $uid);
                jsonOut(false, '兑换失败，积分已退还：' . $e->getMessage());
            }
            jsonOut(true, "兑换成功，VIP 延长 {$days} 天", ['points' => $change['balance'], 'vip' => $vip]);
            break;
        }

        // ---------- 头像框 ----------
        case 'platform_avatar_frames': {
            $uid = isLoggedIn() ? (int)getUid() : 0;
            $rows = $uid > 0
                ? dbFetchAll($db, "SELECT f.*, uf.id AS owned_id, COALESCE(uf.is_worn,0) AS is_worn
                    FROM avatar_frames f LEFT JOIN user_avatar_frames uf ON uf.frame_id=f.id AND uf.user_id=?
                    WHERE f.is_active=1 ORDER BY f.sort_order ASC, f.id ASC", [$uid])
                : dbFetchAll($db, "SELECT * FROM avatar_frames WHERE is_active=1 ORDER BY sort_order ASC, id ASC");
            jsonOut(true, '', ['frames' => $rows]);
            break;
        }

        case 'platform_avatar_frame_wear': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            $key = platformReq('frame_key');
            if ($key === '') {
                dbQuery($db, "UPDATE users SET avatar_frame='' WHERE id=?", [$uid]);
                dbQuery($db, "UPDATE user_avatar_frames SET is_worn=0 WHERE user_id=?", [$uid]);
                jsonOut(true, '已恢复默认头像', ['frame' => ['key' => '']]);
            }
            $frame = platformAvatarFrameByKey($key);
            if (!$frame) jsonOut(false, '头像框不存在或已下架');
            $snap = platformUserSnapshot($uid);
            $owned = dbFetchOne($db, 'SELECT id FROM user_avatar_frames WHERE user_id=? AND frame_id=?', [$uid, (int)$frame['id']]);
            if (!$owned) {
                if ((int)$frame['points_price'] > 0) jsonOut(false, '尚未拥有该头像框，请先兑换');
                if ((int)$frame['min_vip_level'] > (int)$snap['vip_level']) jsonOut(false, 'VIP 等级不足，无法佩戴');
                dbQuery($db, 'INSERT OR IGNORE INTO user_avatar_frames(user_id, frame_id) VALUES(?,?)', [$uid, (int)$frame['id']]);
            }
            dbQuery($db, 'UPDATE user_avatar_frames SET is_worn=0 WHERE user_id=?', [$uid]);
            dbQuery($db, 'UPDATE user_avatar_frames SET is_worn=1 WHERE user_id=? AND frame_id=?', [$uid, (int)$frame['id']]);
            dbQuery($db, 'UPDATE users SET avatar_frame=? WHERE id=?', [$key, $uid]);
            jsonOut(true, '头像框已佩戴', ['frame' => ['key' => $key, 'name' => $frame['name'], 'css_style' => $frame['css_style']]]);
            break;
        }

        case 'platform_avatar_frame_buy': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            $key = platformReq('frame_key');
            $frame = platformAvatarFrameByKey($key);
            if (!$frame) jsonOut(false, '头像框不存在或已下架');
            $snap = platformUserSnapshot($uid);
            if ((int)$frame['min_vip_level'] > (int)$snap['vip_level']) jsonOut(false, 'VIP 等级不足');
            $price = max(0, (int)$frame['points_price']);
            $newBalance = null;
            // 拥有判定、扣分、发放在同一个写事务里：并发下单只有一个能成功
            $db->exec('BEGIN IMMEDIATE');
            try {
                $owned = dbFetchOne($db, 'SELECT id FROM user_avatar_frames WHERE user_id=? AND frame_id=?', [$uid, (int)$frame['id']]);
                if ($owned) {
                    $db->exec('ROLLBACK');
                    jsonOut(false, '已拥有该头像框');
                }
                if ($price > 0) {
                    $spend = platformPointSpend($uid, $price, "兑换头像框「{$frame['name']}」", 'avatar_frame', 'avatar_frame', (int)$frame['id'], $uid, false);
                    if ($spend === null) {
                        $db->exec('ROLLBACK');
                        jsonOut(false, "积分不足，需要 {$price} 积分");
                    }
                    $newBalance = $spend['balance'];
                }
                dbQuery($db, 'INSERT INTO user_avatar_frames(user_id, frame_id) VALUES(?,?)', [$uid, (int)$frame['id']]);
                $db->exec('COMMIT');
            } catch (Throwable $e) {
                try { $db->exec('ROLLBACK'); } catch (Throwable $_) {}
                throw $e;
            }
            jsonOut(true, '兑换成功', ['frame_key' => $key, 'points' => $newBalance ?? (int)(platformUser($uid)['points'] ?? 0)]);
            break;
        }

        // ---------- 身份选择 ----------
        case 'platform_identity_save': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            $value = platformReq('identity_type');
            if ($value !== '' && !in_array($value, platformIdentityOptions(), true)) jsonOut(false, '身份选项无效');
            dbQuery($db, 'UPDATE users SET identity_type=? WHERE id=?', [$value, $uid]);
            jsonOut(true, $value === '' ? '已清除身份标识' : '身份已保存', ['identity_type' => $value]);
            break;
        }

        // ---------- 限额状态 ----------
        case 'platform_quota_status': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            jsonOut(true, '', [
                'enabled' => platformSettingBool('platform.quota_enabled', false),
                'practice' => platformQuotaInfo($uid, 'practice'),
                'download' => platformQuotaInfo($uid, 'download'),
            ]);
            break;
        }

        // ---------- 壁纸 ----------
        case 'platform_wallpaper_list': {
            $uid = isLoggedIn() ? (int)getUid() : 0;
            jsonOut(true, '', platformWallpaperCatalog($uid));
            break;
        }

        case 'platform_wallpaper_select': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            $wallpaper = platformReq('wallpaper');
            if ($wallpaper !== '') {
                if (!preg_match('/^(wallpaper-[1-9][0-9]*|user_[a-f0-9]{8,})$/', $wallpaper)) jsonOut(false, '壁纸参数无效');
                $file = platformWallpaperPublicDir() . '/' . $wallpaper . '.jpg';
                if (!is_file($file)) jsonOut(false, '壁纸文件不存在，请刷新列表后重试');
                if (!platformWallpaperAvailable($wallpaper)) jsonOut(false, '该壁纸为活动限定，当前活动未开放');
            }
            dbQuery($db, "INSERT INTO user_settings(user_id, wallpaper, updated_at) VALUES(?,?,CURRENT_TIMESTAMP)
                ON CONFLICT(user_id) DO UPDATE SET wallpaper=excluded.wallpaper, updated_at=CURRENT_TIMESTAMP", [$uid, $wallpaper]);
            jsonOut(true, '壁纸已保存', ['wallpaper' => $wallpaper]);
            break;
        }

        case 'platform_wallpaper_submit': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            if (!siteRateAllowed('wallpaper_submit_' . $uid, 5, 86400)) jsonOut(false, '今天投稿次数已用完，请明天再来');
            $file = $_FILES['file'] ?? null;
            if (!is_array($file)) jsonOut(false, '请选择要投稿的图片');
            $maxMb = platformSettingInt('platform.wallpaper_max_size_mb', 2);
            [$img, $w, $h] = platformWallpaperValidateImage($file, $maxMb);
            $pendingDir = platformWallpaperPendingDir();
            if (!platformEnsureDir($pendingDir)) { imagedestroy($img); jsonOut(false, '投稿目录不可写，请联系管理员'); }
            $pendingName = 'pending_' . $uid . '_' . bin2hex(random_bytes(8)) . '.jpg';
            $displayName = mb_substr(strip_tags(platformReq('display_name')), 0, 40, 'UTF-8');
            $size = platformWallpaperSaveJpeg($img, $w, $h, $pendingDir . '/' . $pendingName);
            dbQuery($db, "INSERT INTO user_wallpapers(user_id, filename, original_name, display_name, file_size, width, height, status)
                VALUES(?,?,?,?,?,?,?,'pending')", [$uid, $pendingName, mb_substr((string)($file['name'] ?? ''), 0, 120, 'UTF-8'), $displayName, $size, $w, $h]);
            $wid = (int)$db->lastInsertRowID();
            platformAuditCreate('wallpaper', $wid, $uid, '壁纸投稿：' . ($displayName ?: $pendingName), ['wallpaper_id' => $wid]);
            platformStatsBump('wallpaper_submitted');
            jsonOut(true, '投稿成功，等待 root 审核', ['id' => $wid, 'status' => 'pending']);
            break;
        }

        // ---------- 活动 ----------
        case 'platform_activity_public': {
            $config = platformPublicConfig();
            $activity = $config['activity'];
            $rewards = [];
            if (isLoggedIn() && $activity) {
                $uid = (int)getUid();
                $rewards = dbFetchAll($db, "SELECT r.id, r.reward_type, r.reward_value, r.note, r.created_at
                    FROM activity_rewards r JOIN activities a ON a.id=r.activity_id
                    WHERE r.user_id=? AND a.activity_key='anniversary' ORDER BY r.id DESC LIMIT 50", [$uid]);
                foreach ($rewards as &$r) $r['created_at'] = platformUtcToChina($r['created_at'] ?? '');
                unset($r);
            }
            jsonOut(true, '', ['enabled' => $config['activity_enabled'], 'activity' => $activity, 'my_rewards' => $rewards]);
            break;
        }

        // ---------- 我的上传 / 审核进度 ----------
        case 'platform_my_uploads': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            $items = dbFetchAll($db, "SELECT id, entity_type, entity_id, title, status, review_note, created_at, reviewed_at
                FROM audit_items WHERE submitter_id=? ORDER BY id DESC LIMIT 100", [$uid]);
            foreach ($items as &$it) {
                $it['created_at'] = platformUtcToChina($it['created_at'] ?? '');
                $it['reviewed_at'] = platformUtcToChina($it['reviewed_at'] ?? '');
            }
            unset($it);
            $materials = dbFetchAll($db, "SELECT id, filename, audit_status, reject_reason, uploaded_at FROM materials WHERE uploaded_by=? ORDER BY id DESC LIMIT 50", [$uid]);
            jsonOut(true, '', ['items' => $items, 'materials' => $materials]);
            break;
        }

        // ---------- 用户上传题目（进审核队列，通过后才入库） ----------
        case 'platform_question_upload': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            $today = platformChinaDate();
            $countRow = dbFetchOne($db, "SELECT COUNT(*) AS c FROM audit_items WHERE submitter_id=? AND entity_type='question_upload' AND created_at>=datetime('now','-1 day')", [$uid]);
            if ((int)($countRow['c'] ?? 0) >= 20) jsonOut(false, '每天最多上传 20 道题目，请明天再来');
            $content = sanitizeHtmlContent(platformReq('content'));
            if (mb_strlen(strip_tags($content), 'UTF-8') < 2) jsonOut(false, '题干至少 2 个字符');
            if (mb_strlen($content, 'UTF-8') > 20000) jsonOut(false, '题干过长');
            $subject = normalizeSubject(platformReq('subject'));
            if ($subject === '') jsonOut(false, '请选择科目');
            $educationLevel = validateEducationLevel(platformReq('education_level', 'junior'));
            $questionType = validateQuestionCategory(platformReq('question_type', 'single'));
            $options = platformReqJson('options', null);
            if (is_array($options)) {
                $clean = [];
                foreach ($options as $opt) {
                    if (is_scalar($opt)) $clean[] = mb_substr(sanitizeHtmlContent((string)$opt), 0, 500, 'UTF-8');
                }
                $options = $clean ? json_encode($clean, JSON_UNESCAPED_UNICODE) : null;
            } else {
                $options = null;
            }
            $answer = mb_substr(sanitizeHtmlContent(platformReq('correct_answer')), 0, 2000, 'UTF-8');
            if ($answer === '') jsonOut(false, '请填写答案');
            $payload = [
                'subject' => $subject,
                'education_level' => $educationLevel,
                'question_type' => $questionType,
                'content' => $content,
                'options' => $options,
                'correct_answer' => $answer,
                'explanation' => mb_substr(sanitizeHtmlContent(platformReq('explanation')), 0, 20000, 'UTF-8'),
                'difficulty' => max(1, min(3, platformReqInt('difficulty', 1))),
                'points' => 1.0,
            ];
            $title = '题目上传：' . mb_substr(strip_tags($content), 0, 60, 'UTF-8');
            $auditId = platformAuditCreate('question_upload', 0, $uid, $title, $payload);
            jsonOut(true, '题目已提交审核', ['audit_id' => $auditId, 'status' => 'pending']);
            break;
        }

        // ---------- 免责声明/协议同意（版本化留痕） ----------
        case 'platform_consent_status': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            $version = platformSetting('platform.disclaimer_version', 'v1');
            $row = dbFetchOne($db, "SELECT doc_version, agreed_at FROM user_consents WHERE user_id=? AND doc_type='disclaimer' AND doc_version=? ORDER BY id DESC LIMIT 1", [$uid, $version]);
            jsonOut(true, '', [
                'doc_type' => 'disclaimer',
                'version' => $version,
                'agreed' => (bool)$row,
                'agreed_at' => $row ? platformUtcToChina($row['agreed_at']) : null,
                'text' => platformSetting('platform.disclaimer_text'),
            ]);
            break;
        }

        case 'platform_consent_agree': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            $version = platformSetting('platform.disclaimer_version', 'v1');
            $requested = platformReq('version', $version);
            if ($requested !== $version) jsonOut(false, '声明内容已更新，请重新阅读后同意');
            dbQuery($db, "INSERT OR IGNORE INTO user_consents(user_id, doc_type, doc_version, ip, user_agent) VALUES(?, 'disclaimer', ?, ?, ?)",
                [$uid, $version, getClientIp(), mb_substr((string)($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 255, 'UTF-8')]);
            platformStatsBump('consent_agreed');
            jsonOut(true, '已记录同意', ['version' => $version]);
            break;
        }

        // ---------- 举一反三：同科目同知识点/教材单元的相似题 ----------
        case 'platform_similar_questions': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $qid = platformReqInt('question_id', 0);
            $limit = max(1, min(20, platformReqInt('limit', 5)));
            $base = dbFetchOne($db, 'SELECT id, subject, education_level, difficulty, textbook_unit FROM questions WHERE id=?', [$qid]);
            if (!$base) jsonOut(false, '题目不存在');
            $rows = dbFetchAll($db, "SELECT * FROM (
                    SELECT q.id, q.subject, q.question_type, q.content, q.options, q.difficulty, q.points, q.textbook_unit,
                        (CASE WHEN q.textbook_unit <> '' AND q.textbook_unit = ? THEN 3 ELSE 0 END
                         + CASE WHEN q.difficulty = ? THEN 1 ELSE 0 END
                         + (SELECT COUNT(*) FROM question_tags bt JOIN question_tags ot ON ot.tag_id = bt.tag_id
                            WHERE bt.question_id = ? AND ot.question_id = q.id)) AS score
                    FROM questions q
                    WHERE q.id <> ? AND q.subject = ? AND q.education_level = ?
                ) WHERE score > 0 ORDER BY score DESC, id DESC LIMIT ?",
                [$base['textbook_unit'], $base['difficulty'], $qid, $qid, $base['subject'], $base['education_level'], $limit]);
            $items = [];
            foreach ($rows as $r) {
                $r['options'] = $r['options'] ? json_decode($r['options'], true) : null;
                $r['difficulty'] = (int)$r['difficulty'];
                $r['points'] = (float)$r['points'];
                $r = decorateQuestion($r);
                unset($r['score']);
                $items[] = $r;
            }
            jsonOut(true, '', [
                'base' => ['id' => (int)$base['id'], 'subject' => (string)$base['subject'], 'education_level' => (string)$base['education_level']],
                'items' => $items,
            ]);
            break;
        }

        // ---------- 刷题自动保存 / 恢复 ----------
        case 'platform_practice_autosave': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            if (!siteRateAllowed('practice_autosave_' . $uid, 120, 60)) jsonOut(false, '保存过于频繁，请稍后再试');
            $aid = platformReqInt('attempt_id', 0);
            $att = dbFetchOne($db, "SELECT id, status FROM exam_attempts WHERE id=? AND user_id=? AND attempt_type='practice'", [$aid, $uid]);
            if (!$att) jsonOut(false, '作答不存在或无权限');
            if ($att['status'] === 'submitted') jsonOut(false, '已提交，无法继续保存');
            $answers = platformReqJson('answers', []);
            if (!is_array($answers)) jsonOut(false, '答案格式无效');
            $json = json_encode($answers, JSON_UNESCAPED_UNICODE);
            if (strlen($json) > 200000) jsonOut(false, '答案数据过大');
            dbQuery($db, "INSERT INTO practice_drafts(attempt_id, user_id, answers_json, updated_at) VALUES(?,?,?,CURRENT_TIMESTAMP)
                ON CONFLICT(attempt_id) DO UPDATE SET answers_json=excluded.answers_json, updated_at=CURRENT_TIMESTAMP", [$aid, $uid, $json]);
            jsonOut(true, '已自动保存', ['saved_at' => platformUtcToChina(platformNowUtc())]);
            break;
        }

        case 'platform_practice_draft_get': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            $aid = platformReqInt('attempt_id', 0);
            $row = dbFetchOne($db, 'SELECT answers_json, updated_at FROM practice_drafts WHERE attempt_id=? AND user_id=?', [$aid, $uid]);
            jsonOut(true, '', [
                'answers' => $row ? (json_decode((string)$row['answers_json'], true) ?: new stdClass()) : new stdClass(),
                'updated_at' => $row ? platformUtcToChina($row['updated_at'] ?? '') : null,
            ]);
            break;
        }

        // ---------- 刷题完成页：一次拿到成绩、逐题对错与四选项所需数据 ----------
        case 'platform_practice_summary': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $uid = (int)getUid();
            $aid = platformReqInt('attempt_id', 0);
            $att = dbFetchOne($db, "SELECT * FROM exam_attempts WHERE id=? AND user_id=? AND attempt_type='practice'", [$aid, $uid]);
            if (!$att) jsonOut(false, '作答不存在或无权限');
            $rows = dbFetchAll($db, "SELECT a.question_id, a.student_answer, a.auto_correct, a.auto_score, a.self_correct, a.self_score,
                    q.subject, q.question_type, q.content, q.correct_answer, q.explanation
                FROM exam_answers a LEFT JOIN questions q ON q.id=a.question_id
                WHERE a.attempt_id=? ORDER BY a.id ASC", [$aid]);
            $correct = 0; $wrong = 0; $unanswered = 0; $items = [];
            foreach ($rows as $r) {
                $isCorrect = $r['auto_correct'] !== null ? (int)$r['auto_correct'] : ($r['self_correct'] !== null ? (int)$r['self_correct'] : null);
                $answered = trim((string)($r['student_answer'] ?? '')) !== '';
                if (!$answered) $unanswered++;
                elseif ($isCorrect === 1) $correct++;
                elseif ($isCorrect === 0) $wrong++;
                $items[] = [
                    'question_id' => (int)$r['question_id'],
                    'subject' => (string)($r['subject'] ?? ''),
                    'question_type' => (string)($r['question_type'] ?? ''),
                    'content_excerpt' => mb_substr(strip_tags((string)($r['content'] ?? '')), 0, 80, 'UTF-8'),
                    'student_answer' => (string)($r['student_answer'] ?? ''),
                    'correct_answer' => (string)($r['correct_answer'] ?? ''),
                    'is_correct' => $isCorrect,
                    'answered' => $answered,
                    'auto_score' => $r['auto_score'] !== null ? (float)$r['auto_score'] : null,
                    'self_score' => $r['self_score'] !== null ? (float)$r['self_score'] : null,
                    'explanation' => (string)($r['explanation'] ?? ''),
                ];
            }
            $duration = 0;
            if (!empty($att['submitted_at']) && !empty($att['started_at'])) {
                $duration = max(0, strtotime($att['submitted_at'] . ' UTC') - strtotime($att['started_at'] . ' UTC'));
            }
            jsonOut(true, '', [
                'attempt_id' => $aid,
                'status' => (string)$att['status'],
                'total' => count($items),
                'correct' => $correct,
                'wrong' => $wrong,
                'unanswered' => $unanswered,
                'score_total' => $att['self_score_total'] !== null ? (float)$att['self_score_total'] : null,
                'duration_seconds' => $duration,
                'items' => $items,
                'actions' => ['review' => true, 'wrong_book' => true, 'retry' => true, 'back' => true],
            ]);
            break;
        }

        // ---------- 题库筛选选项（难度 / 标签 / 教材单元） ----------
        case 'platform_question_filters': {
            if (!isLoggedIn()) jsonOut(false, '请先登录');
            $tags = dbFetchAll($db, "SELECT t.name, t.subject, COUNT(qt.question_id) AS use_count
                FROM tags t JOIN question_tags qt ON qt.tag_id=t.id
                GROUP BY t.id ORDER BY use_count DESC, t.name ASC LIMIT 200");
            $units = dbFetchAll($db, "SELECT textbook_version, textbook_unit, textbook_chapter, COUNT(*) AS use_count
                FROM questions WHERE textbook_unit IS NOT NULL AND textbook_unit<>''
                GROUP BY textbook_version, textbook_unit, textbook_chapter
                ORDER BY textbook_version, textbook_unit, textbook_chapter LIMIT 500");
            $subjects = dbFetchAll($db, 'SELECT DISTINCT subject FROM questions ORDER BY subject');
            jsonOut(true, '', [
                'difficulties' => [
                    ['value' => 1, 'label' => '基础'],
                    ['value' => 2, 'label' => '中等'],
                    ['value' => 3, 'label' => '困难'],
                ],
                'tags' => $tags,
                'textbook_units' => $units,
                'subjects' => array_column($subjects, 'subject'),
            ]);
            break;
        }

        default:
            jsonOut(false, '未知操作');
    }
}

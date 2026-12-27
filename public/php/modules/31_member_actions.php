<?php
/**
 * 会员激活码与签到接口（从 20_action_router.php 拆出）
 *
 * 由分派入口在巨型 switch 之前委托给 memberAction($db, $action)。
 */

function memberActionHandles(string $action): bool {
    return in_array($action, [
        'member_user_options',
        'member_generate',
        'member_list',
        'member_code_reveal',
        'member_revoke',
        'member_request',
        'member_confirm',
        'member_confirm_preview',
        'checkin_status',
        'checkin_captcha',
        'checkin_submit',
    ], true);
}

function memberAction($db, string $action): void {
    switch ($action) {
            // 会员激活码
            // ============================================================

            // 后台：用户下拉选项（搜索用）
            case 'member_user_options':
                requireRoot();
                $rows = dbFetchAll($db, "SELECT id, username, nickname, email FROM users WHERE is_active=1 ORDER BY id DESC");
                $list = [];
                foreach ($rows as $r) {
                    $name = trim($r['nickname'] ?: $r['username']);
                    $label = $name;
                    if (!empty($r['email'])) $label .= '（' . $r['email'] . '）';
                    $list[] = ['id' => (int)$r['id'], 'username' => $r['username'], 'nickname' => $r['nickname'], 'email' => $r['email'], 'label' => $label];
                }
                jsonOut(true, '', ['items' => $list]);
                break;

            // 后台：生成激活码
            case 'member_generate':
                requireRoot();
                $userId = (int)($_POST['user_id'] ?? 0);
                $durationDays = (int)($_POST['duration_days'] ?? 0);
                $codeExpireHours = (int)($_POST['code_expire_hours'] ?? 0);
                if ($userId <= 0) jsonOut(false, '请选择用户');
                if ($durationDays <= 0) jsonOut(false, '会员有效时长必须大于 0');
                if ($codeExpireHours <= 0) jsonOut(false, '激活码有效期必须大于 0');
                $u = dbFetchOne($db, "SELECT id, username, nickname, email, is_active FROM users WHERE id=?", [$userId]);
                if (!$u) jsonOut(false, '用户不存在');
                if (!(int)$u['is_active']) jsonOut(false, '该用户已被禁用，无法生成激活码');
                if (empty(trim($u['email']))) jsonOut(false, '该用户没有邮箱，无法生成激活码');
                $nickname = trim($u['nickname'] ?: $u['username']);
                $email = trim($u['email']);

                $now = memberNowUtc();
                $codeExpiresAt = gmdate('Y-m-d H:i:s', strtotime($now . ' UTC') + $codeExpireHours * 3600);
                // 生成 20 位随机短码（绑定信息以 member_codes 表为准），冲突则重试
                $code = '';
                for ($i = 0; $i < 5; $i++) {
                    $candidate = memberGenerateShortCode();
                    if (!dbFetchOne($db, "SELECT id FROM member_codes WHERE code=?", [$candidate])) {
                        $code = $candidate;
                        break;
                    }
                }
                if ($code === '') jsonOut(false, '激活码生成失败，请重试');
                dbQuery($db, "INSERT INTO member_codes (code, user_id, nickname, email, duration_days, code_expires_at, status, created_by, created_at) VALUES (?,?,?,?,?,?,0,?,?)",
                    [$code, $userId, $nickname, $email, $durationDays, $codeExpiresAt, getUid(), $now]);
                $codeId = (int)$db->lastInsertRowID();
                log_admin_action('member_generate', $userId);
                jsonOut(true, '生成成功', ['code_id' => $codeId, 'code' => $code, 'display' => memberFormatCode($code), 'nickname' => $nickname, 'email' => $email]);
                break;

            // 后台：激活码列表
            case 'member_list':
                requireRoot();
                $statusFilter = isset($_POST['status']) && $_POST['status'] !== '' ? (int)$_POST['status'] : null;
                $sql = "SELECT mc.*, u.username AS bound_username FROM member_codes mc LEFT JOIN users u ON u.id = mc.user_id";
                $params = [];
                if ($statusFilter !== null) { $sql .= " WHERE mc.status=?"; $params[] = $statusFilter; }
                $sql .= " ORDER BY mc.id DESC";
                $rows = dbFetchAll($db, $sql, $params);
                foreach ($rows as &$r) {
                    $r['created_at'] = formatDbUtcTimestamp($r['created_at'] ?? null);
                    $r['activated_at'] = !empty($r['activated_at']) ? formatDbUtcTimestamp($r['activated_at']) : null;
                    $r['code_expires_at'] = formatDbUtcTimestamp($r['code_expires_at'] ?? null);
                    $r['expired'] = ((int)$r['status'] === 0) && !empty($r['code_expires_at']) && (strtotime($r['code_expires_at'] . ' UTC') < time());
                    // issue #6：列表只回掩码，全文必须走 member_code_reveal 逐条获取（留审计）
                    $r['code_masked'] = memberMaskCode((string)($r['code'] ?? ''));
                    unset($r['code']);
                }
                unset($r);
                jsonOut(true, '', ['items' => $rows]);
                break;

            // 后台：按需查看单条激活码全文（requireRoot + POST + 审计留痕）
            case 'member_code_reveal':
                requireRoot();
                if ($_SERVER['REQUEST_METHOD'] !== 'POST') jsonOut(false, '该操作仅支持 POST');
                $codeId = (int)($_POST['code_id'] ?? 0);
                if ($codeId <= 0) jsonOut(false, '参数错误');
                if (!siteRateAllowed('member_reveal_ip_' . getClientIp(), 30, 60)) jsonOut(false, '查看过于频繁，请稍后再试');
                $row = dbFetchOne($db, "SELECT id, code, status FROM member_codes WHERE id=?", [$codeId]);
                if (!$row) jsonOut(false, '激活码不存在');
                log_admin_action('member_code_reveal', $codeId);
                jsonOut(true, '', [
                    'code_id' => (int)$row['id'],
                    'code' => (string)$row['code'],
                    'display' => memberFormatCode((string)$row['code']),
                    'status' => (int)$row['status'],
                ]);
                break;

            // 后台：作废激活码
            case 'member_revoke':
                requireRoot();
                $codeId = (int)($_POST['code_id'] ?? 0);
                if ($codeId <= 0) jsonOut(false, '参数错误');
                $row = dbFetchOne($db, "SELECT status FROM member_codes WHERE id=?", [$codeId]);
                if (!$row) jsonOut(false, '激活码不存在');
                if ((int)$row['status'] !== 0) jsonOut(false, '该激活码已激活或已作废，无法作废');
                dbQuery($db, "UPDATE member_codes SET status=2 WHERE id=? AND status=0", [$codeId]);
                log_admin_action('member_revoke', $codeId);
                jsonOut(true, '已作废');
                break;

            // 学生：填码 → 发确认邮件（必须登录，且登录邮箱 == 码内邮箱）
            case 'member_request':
                if (!isLoggedIn()) jsonOut(false, '请先登录');
                $uid = (int)getUid();
                $code = trim((string)($_POST['code'] ?? ''));
                if ($code === '') jsonOut(false, '请输入激活码');
                if (!siteRateAllowed('member_req_user_' . $uid, 1, 60)) jsonOut(false, '操作过于频繁，请稍后再试');

                // 优先按短码查库；查不到再兼容旧版长密文码
                $row = null;
                if (strlen($code) <= 40) {
                    $norm = memberNormalizeCode($code);
                    if ($norm !== '') {
                        $row = dbFetchOne($db, "SELECT id, status, code_expires_at, user_id, duration_days, nickname, email FROM member_codes WHERE code=?", [$norm]);
                    }
                }
                if (!$row) {
                    $legacy = memberDecryptCode($code);
                    $legacyId = $legacy !== null ? (int)($legacy['cid'] ?? 0) : 0;
                    if ($legacyId > 0) {
                        $row = dbFetchOne($db, "SELECT id, status, code_expires_at, user_id, duration_days, nickname, email FROM member_codes WHERE id=?", [$legacyId]);
                    }
                }
                if (!$row) jsonOut(false, '激活码无效或已被篡改');
                $codeId = (int)$row['id'];
                $boundEmail = trim((string)($row['email'] ?? ''));
                if ($boundEmail === '') jsonOut(false, '激活码无效');

                $me = dbFetchOne($db, "SELECT email, is_member, member_until FROM users WHERE id=?", [$uid]);
                if (!$me) jsonOut(false, '用户不存在');
                // 第一层校验：登录邮箱必须 == 码内邮箱
                if (strcasecmp(trim($me['email']), $boundEmail) !== 0) {
                    jsonOut(false, '此激活码不属于你的账号');
                }
                // 已是有效会员
                if (memberIsActive($me)) jsonOut(false, '你已经是会员，无需重复激活');

                $status = (int)$row['status'];
                if ($status === 1) jsonOut(false, '该激活码已被使用');
                if ($status === 2) jsonOut(false, '该激活码已作废');
                if (!empty($row['code_expires_at']) && strtotime($row['code_expires_at'] . ' UTC') < time()) {
                    jsonOut(false, '该激活码已过期');
                }

                // 生成一次性确认 token
                $token = bin2hex(random_bytes(16));
                $now = memberNowUtc();
                $expiresAt = gmdate('Y-m-d H:i:s', time() + 86400); // 24h
                $dur = (int)$row['duration_days'];
                dbQuery($db, "INSERT INTO member_email_tokens (token, code_id, user_id, email, nickname, duration_days, status, expires_at, created_at) VALUES (?,?,?,?,?,?,0,?,?)",
                    [$token, $codeId, (int)$row['user_id'], $boundEmail, $row['nickname'] ?? '', $dur, $expiresAt, $now]);

                // 发确认邮件（hash 路由；确认页在顶层 /member/confirm，public 不要求登录）
                $siteUrl = appSiteUrl();
                $confirmUrl = $siteUrl . '/StudyScape/#/member/confirm?token=' . urlencode($token);
                $nick = htmlspecialchars($row['nickname'] ?: $boundEmail, ENT_QUOTES, 'UTF-8');
                $urlSafe = htmlspecialchars($confirmUrl, ENT_QUOTES, 'UTF-8');
                $subject = '【StudyScape】会员激活确认';
                $body = '<div style="max-width:520px;margin:0 auto;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#1f2937;">'
                      . '<h2 style="font-size:20px;margin:0 0 12px;">会员激活确认</h2>'
                      . '<p style="margin:0 0 10px;">你好 ' . $nick . '：</p>'
                      . '<p style="margin:0 0 16px;">你正在激活 StudyScape 会员（<b>' . $dur . ' 天</b>）。请点击下方按钮确认激活：</p>'
                      . '<p style="margin:0 0 16px;"><a href="' . $urlSafe . '" style="display:inline-block;padding:12px 28px;background:#2563eb;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:600;">确认激活会员</a></p>'
                      . '<p style="margin:0 0 8px;font-size:13px;color:#6b7280;">若按钮无法点击，请复制以下链接到浏览器打开：</p>'
                      . '<p style="margin:0 0 16px;font-size:13px;word-break:break-all;"><a href="' . $urlSafe . '" style="color:#2563eb;">' . $urlSafe . '</a></p>'
                      . '<p style="margin:0 0 8px;font-size:13px;color:#6b7280;">链接 24 小时内有效，仅可使用一次。点击后在新页面点击「确认激活」即可生效。</p>'
                      . '<p style="margin:0;font-size:13px;color:#6b7280;">如果不是你本人操作，请忽略此邮件。</p>'
                      . '</div>';
                $send = smtpSendMail($boundEmail, $subject, $body, true);
                if (empty($send[0])) {
                    dbQuery($db, "DELETE FROM member_email_tokens WHERE token=?", [$token]);
                    jsonOut(false, '确认邮件发送失败，请稍后重试');
                }
                jsonOut(true, '确认邮件已发送至 ' . $boundEmail . '，请查收邮件并点击链接完成激活', ['email' => $boundEmail]);
                break;

            // 邮件确认落地页：点「确认激活」按钮 → 生效（token 即凭证，不依赖登录态）
            case 'member_confirm':
                $token = trim((string)($_POST['token'] ?? $_GET['token'] ?? ''));
                if ($token === '') jsonOut(false, '缺少确认令牌');
                if (!siteRateAllowed('member_confirm_ip_' . getClientIp(), 10, 60)) jsonOut(false, '操作过于频繁');
                $t = dbFetchOne($db, "SELECT * FROM member_email_tokens WHERE token=?", [$token]);
                if (!$t) jsonOut(false, '确认链接无效或已被使用');
                if ((int)$t['status'] !== 0) jsonOut(false, '确认链接已失效');
                if (!empty($t['expires_at']) && strtotime($t['expires_at'] . ' UTC') < time()) {
                    jsonOut(false, '确认链接已过期');
                }
                $codeId = (int)$t['code_id'];
                $code = dbFetchOne($db, "SELECT * FROM member_codes WHERE id=?", [$codeId]);
                if (!$code || (int)$code['status'] !== 0) {
                    jsonOut(false, '该激活码已被使用或作废');
                }
                $dur = (int)$code['duration_days'];
                $userId = (int)$code['user_id'];
                $now = memberNowUtc();
                $memberUntil = gmdate('Y-m-d H:i:s', time() + $dur * 86400);

                $db->exec('BEGIN');
                try {
                    dbQuery($db, "UPDATE member_email_tokens SET status=1, used_at=? WHERE token=? AND status=0", [$now, $token]);
                    if ($db->changes() === 0) { $db->exec('ROLLBACK'); jsonOut(false, '确认链接已失效'); }
                    dbQuery($db, "UPDATE member_codes SET status=1, activated_at=?, activated_by=? WHERE id=? AND status=0", [$now, $userId, $codeId]);
                    if ($db->changes() === 0) { $db->exec('ROLLBACK'); jsonOut(false, '该激活码已被使用'); }
                    dbQuery($db, "UPDATE users SET is_member=1, member_until=? WHERE id=?", [$memberUntil, $userId]);
                    $db->exec('COMMIT');
                } catch (\Throwable $e) {
                    $db->exec('ROLLBACK');
                    jsonOut(false, '激活失败，请重试');
                }
                log_admin_action('member_activate', $userId);
                jsonOut(true, '恭喜你成为会员！', ['member_until' => formatDbUtcTimestamp($memberUntil), 'duration_days' => $dur]);
                break;

            // 学生/确认页预览：根据 token 返回绑定信息（不激活，仅展示）
            case 'member_confirm_preview':
                $token = trim((string)($_POST['token'] ?? $_GET['token'] ?? ''));
                if ($token === '') jsonOut(false, '缺少确认令牌');
                $t = dbFetchOne($db, "SELECT token, code_id, email, nickname, duration_days, status, expires_at FROM member_email_tokens WHERE token=?", [$token]);
                if (!$t) jsonOut(false, '确认链接无效或已被使用');
                if ((int)$t['status'] !== 0) jsonOut(false, '确认链接已失效');
                if (!empty($t['expires_at']) && strtotime($t['expires_at'] . ' UTC') < time()) {
                    jsonOut(false, '确认链接已过期');
                }
                jsonOut(true, '', [
                    'nickname' => $t['nickname'],
                    'email' => $t['email'],
                    'duration_days' => (int)$t['duration_days'],
                ]);
                break;

            // ============================================================
            // 每日签到 —— 读状态（登录即可）
            // ============================================================
            case 'checkin_status':
                if (!isLoggedIn()) jsonOut(false, '请先登录');
                $uid = (int)getUid();
                $tz = new DateTimeZone('Asia/Shanghai');
                $today = new DateTimeImmutable('today', $tz);
                $todayStr = $today->format('Y-m-d');
                $prevDay = $today->modify('-1 day')->format('Y-m-d');

                $user = dbFetchOne($db, 'SELECT points FROM users WHERE id=?', [$uid]);
                $points = (int)($user['points'] ?? 0);

                $todayRecord = dbFetchOne($db, 'SELECT id, points_awarded, streak_days FROM checkin_records WHERE user_id=? AND checkin_date=?', [$uid, $todayStr]);
                $yesterdayRecord = dbFetchOne($db, 'SELECT streak_days FROM checkin_records WHERE user_id=? AND checkin_date=?', [$uid, $prevDay]);

                $checkedInToday = !!$todayRecord;
                $streak = $checkedInToday
                    ? (int)($todayRecord['streak_days'] ?? 1)
                    : (!!$yesterdayRecord ? (int)($yesterdayRecord['streak_days'] ?? 1) : 0);

                $totalCheckins = (int)dbFetchOne($db, 'SELECT COUNT(*) AS c FROM checkin_records WHERE user_id=?', [$uid])['c'];
                $lastRow = dbFetchOne($db, 'SELECT checkin_date FROM checkin_records WHERE user_id=? ORDER BY checkin_date DESC LIMIT 1', [$uid]);

                // 下一次签到可用时间（明天 00:00 Asia/Shanghai）
                $availableAt = null;
                if ($checkedInToday) {
                    $next = new DateTimeImmutable('tomorrow midnight', $tz);
                    $availableAt = $next->getTimestamp();
                }

                jsonOut(true, '', [
                    'checked_in_today'    => $checkedInToday,
                    'points'              => $points,
                    'streak'              => $streak,
                    'total_checkins'      => $totalCheckins,
                    'last_checkin_date'   => $lastRow['checkin_date'] ?? null,
                    'available_at'        => $availableAt,
                    'points_awarded_today' => $checkedInToday ? (int)($todayRecord['points_awarded'] ?? 0) : 0,
                    'next_bonus'          => $checkedInToday ? min($streak + 1, 7) : min($streak + 1, 7), // 下一天预期连胜（封顶 7）
                ]);
                break;

            // ============================================================
            // 每日签到 —— 生成滑动拼图验证码（仅登录用户，IP 限流）
            // ============================================================
            case 'checkin_captcha':
                if (!isLoggedIn()) jsonOut(false, '请先登录');
                $ip = getClientIp();
                if (!siteRateAllowed('checkin_captcha_ip_' . $ip, 8, 300)) jsonOut(false, '验证码获取过于频繁，请稍后再试');
                $uid = (int)getUid();
                if (!siteRateAllowed('checkin_captcha_user_' . $uid, 10, 300)) jsonOut(false, '验证码获取过于频繁，请稍后再试');

                try {
                    $captcha = buildGoSlideCaptcha(310, 150);
                    $data = $captcha->generate();
                    $block = $data->getBlock();
                    $_SESSION['captcha_block_checkin'] = $block->toArray();
                    $arr = $data->toArray();
                } catch (\Throwable $e) {
                    error_log('checkin_captcha gocaptcha generate: ' . $e->getMessage());
                    jsonOut(false, '验证码生成失败，请刷新重试');
                }

                jsonOut(true, '', [
                    'bg_image'    => $arr['masterImage'],
                    'tile_image'  => $arr['tileImage'],
                    'bg_width'    => 310,
                    'bg_height'   => 150,
                    'mark_width'  => $block->getWidth(),
                    'mark_height' => $block->getHeight(),
                    'pos_y'       => $block->getY(),
                    'expires_in'  => 600,
                ]);
                break;

            // ============================================================
            // 每日签到 —— 提交滑动验证码 + 发放积分
            // ============================================================
            case 'checkin_submit':
                if (!isLoggedIn()) jsonOut(false, '请先登录');
                $uid = (int)getUid();
                $ip = getClientIp();

                // 限流：单用户 3 次/5 分钟，单 IP 10 次/5 分钟
                if (!siteRateAllowed('checkin_submit_user_' . $uid, 3, 300)) jsonOut(false, '签到尝试过于频繁，请稍后再试');
                if (!siteRateAllowed('checkin_submit_ip_' . $ip, 10, 300)) jsonOut(false, '签到尝试过于频繁，请稍后再试');

                // gocaptcha 纯无状态校验
                if (!checkCaptchaPassed('checkin')) jsonOut(false, '请先完成滑动验证');

                // 幂等签到（UNIQUE 约束兜底）
                $tz = new DateTimeZone('Asia/Shanghai');
                $todayStr = (new DateTimeImmutable('today', $tz))->format('Y-m-d');
                $prevDay = (new DateTimeImmutable('yesterday', $tz))->format('Y-m-d');

                $todayExists = dbFetchOne($db, 'SELECT id FROM checkin_records WHERE user_id=? AND checkin_date=?', [$uid, $todayStr]);
                if ($todayExists) jsonOut(false, '今天已经签到过了，明天再来吧');

                $yesterdayRow = dbFetchOne($db, 'SELECT streak_days FROM checkin_records WHERE user_id=? AND checkin_date=?', [$uid, $prevDay]);
                $streak = $yesterdayRow ? (int)($yesterdayRow['streak_days'] ?? 0) + 1 : 1;
                $effectiveStreak = min($streak, 7);
                $award = 5 + ($effectiveStreak - 1) * 3;

                try {
                    $db->exec('BEGIN IMMEDIATE');
                    dbQuery($db, 'INSERT INTO checkin_records(user_id, checkin_date, points_awarded, streak_days, captcha_token) VALUES(?,?,?,?,?)', [
                        $uid, $todayStr, $award, $streak, substr(bin2hex(random_bytes(8)), 0, 16),
                    ]);
                    // 积分统一走流水（不直接改 users.points）
                    platformPointChange($uid, $award, '每日签到', 'checkin', 'checkin', 0, $uid, false);
                    $db->exec('COMMIT');
                } catch (Throwable $e) {
                    try { $db->exec('ROLLBACK'); } catch (Throwable $_) {}
                    if (str_contains($e->getMessage(), 'UNIQUE')) {
                        jsonOut(false, '今天已经签到过了，明天再来吧');
                    }
                    error_log('checkin_submit failed: ' . $e->getMessage());
                    jsonOut(false, '签到失败，请稍后重试');
                }

                // 连续签到奖励 VIP（天数/周期都来自后台配置）
                $vipGranted = null;
                $vipDays = platformSettingInt('platform.vip_checkin_days', 14);
                $vipStreak = platformSettingInt('platform.vip_checkin_streak', 30);
                if ($vipDays > 0 && $vipStreak > 0 && $streak % $vipStreak === 0) {
                    try {
                        $vipGranted = platformVipGrant($uid, $vipDays, 'checkin', $uid, "连续签到 {$streak} 天奖励");
                        notifyUser($uid, 'vip', '连续签到奖励', "连续签到 {$streak} 天，已获得 {$vipDays} 天 VIP！");
                    } catch (Throwable $e) {
                        error_log('checkin vip reward failed: ' . $e->getMessage());
                    }
                }
                $user = dbFetchOne($db, 'SELECT points FROM users WHERE id=?', [$uid]);
                platformStatsBump('checkin');
                jsonOut(true, '签到成功，获得 ' . $award . ' 积分！' . ($vipGranted ? " 连续签到 {$streak} 天，额外获得 {$vipDays} 天 VIP！" : ''), [
                    'awarded'      => $award,
                    'streak'       => $streak,
                    'total_points' => (int)($user['points'] ?? 0),
                    'next_bonus'   => min($streak + 1, 7),
                    'vip_granted'  => $vipGranted,
                ]);
                break;

        default:
            jsonOut(false, '未知操作');
    }
}

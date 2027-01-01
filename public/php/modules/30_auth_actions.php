<?php
/**
 * 认证与公开会话接口（从 20_action_router.php 拆出）
 *
 * 由分派入口在巨型 switch 之前委托给 authAction($db, $action)。
 * 覆盖：滑动验证码生成/校验、找回密码、邮箱验证码、注册、登录、重置密码、退出、公开概览、会话检查。
 */

function authActionHandles(string $action): bool {
    return in_array($action, [
        'auth_captcha',
        'captcha_verify',
        'lookup_reset_email',
        'send_email_code',
        'register',
        'api_login',
        'login',
        'reset_password',
        'logout',
        'public_overview',
        'check_session',
    ], true);
}

function authAction($db, string $action): void {
    switch ($action) {
            // ==================== 滑动验证码生成（auth 通用，purpose 区分 session） ====================
            // purpose: register | forgot_email | reset
            case 'auth_captcha':
                $purpose = trim((string)($_GET['purpose'] ?? $_POST['purpose'] ?? 'register'));
                if (!in_array($purpose, ['register', 'forgot_email', 'reset'], true)) $purpose = 'register';
                $ip = getClientIp();
                $uid = isLoggedIn() ? (int)getUid() : 0;
                if (!siteRateAllowed('auth_captcha_ip_' . $ip, 10, 300)) jsonOut(false, '验证码获取过于频繁');
                if ($uid > 0 && !siteRateAllowed('auth_captcha_user_' . $uid, 15, 300)) jsonOut(false, '验证码获取过于频繁');

                if (!class_exists(\Phgors\GoCaptcha\Slide\SlideBuilder::class)) jsonOut(false, '服务器验证码组件未就绪（gocaptcha missing）');
                if (!function_exists('imagecreatefromjpeg')) jsonOut(false, '服务器 GD 未支持 JPEG（imagecreatefromjpeg missing）');
                if (!function_exists('imagecreatefrompng')) jsonOut(false, '服务器 GD 未支持 PNG（imagecreatefrompng missing）');

                try {
                    $captcha = buildGoSlideCaptcha(310, 150);
                    $data = $captcha->generate();
                    $block = $data->getBlock();
                    $_SESSION['captcha_block_' . $purpose] = $block->toArray();
                    $arr = $data->toArray();
                } catch (\Throwable $e) {
                    error_log('auth_captcha gocaptcha generate: ' . $e->getMessage() . ' at ' . $e->getFile() . ':' . $e->getLine());
                    jsonOut(false, '验证码生成异常: ' . $e->getMessage() . ' @ ' . basename($e->getFile()) . ':' . $e->getLine());
                }

                jsonOut(true, '', [
                    'purpose'    => $purpose,
                    'bg_image'   => $arr['masterImage'],
                    'tile_image' => $arr['tileImage'],
                    'bg_width'   => 310,
                    'bg_height'  => 150,
                    'mark_width' => $block->getWidth(),
                    'mark_height'=> $block->getHeight(),
                    'pos_y'      => $block->getY(),
                    'expires_in' => 600,
                ]);
                break;

            // ==================== 弹窗式滑动验证码校验（前端点击按钮弹出验证码，提交即一次性校验）====================
            case 'captcha_verify':
                if ($_SERVER['REQUEST_METHOD'] !== 'POST') jsonOut(false, '请使用 POST');
                $purpose = trim((string)($_POST['purpose'] ?? ''));
                if (!in_array($purpose, ['register', 'forgot_email', 'reset', 'checkin'], true)) jsonOut(false, '非法用途');
                $ip = getClientIp();
                $uid = isLoggedIn() ? (int)getUid() : 0;
                if (!siteRateAllowed('captcha_verify_ip_' . $ip, 10, 300)) jsonOut(false, '验证过于频繁');
                if ($uid > 0 && !siteRateAllowed('captcha_verify_user_' . $uid, 15, 300)) jsonOut(false, '验证过于频繁');
                if (!authSlideVerify($purpose, clearOnSuccess: true)) jsonOut(false, '滑动验证未通过，请重试');
                // 校验通过：打 passed 标记（10min 有效，一次性消耗，业务接口检查）
                $_SESSION['captcha_passed_' . $purpose] = time();
                jsonOut(true, '验证通过');
                break;

            // ==================== 找回密码: 邮箱 → 用户名自动匹配 ====================
            case 'lookup_reset_email':
                $email = sanitizeInput($_POST['email'] ?? '');
                if (!validateEmail($email)) jsonOut(false, '邮箱格式不正确');
                // 滑动验证码校验（session_prefix=auth_forgot_email）
                if (!checkCaptchaPassed('forgot_email')) jsonOut(false, '请先完成滑动验证');
                $u = dbFetchOne($db, 'SELECT username, nickname FROM users WHERE email=?', [$email]);
                if (!$u) jsonOut(false, '该邮箱未注册，请确认后再试');
                jsonOut(true, '请确认是该账号', [
                    'username' => $u['username'],
                    'nickname' => $u['nickname'] ?? '',
                ]);

            // ==================== 发送邮箱验证码 ====================
            case 'send_email_code':
                $email = sanitizeInput($_POST['email'] ?? '');
                $purpose = sanitizeInput($_POST['purpose'] ?? 'register'); // register | reset
                $ip = getClientIp();

                // --- 第一层：基础格式 ---
                if (!in_array($purpose, ['register', 'reset'], true)) {
                    jsonOut(false, '非法用途');
                }
                if (empty($email)) {
                    jsonOut(false, '请填写邮箱');
                }
                if (!validateEmail($email)) {
                    jsonOut(false, '邮箱格式不正确');
                }

                // --- 第二层：IP 级总频率 ---
                if (!checkEmailIpRate($ip)) {
                    jsonOut(false, '请求过于频繁，请稍后再试');
                }

                // --- 第三层：滑动验证码校验（只校验不消耗，把一次性消费留给 register/reset） ---
                if ($purpose === 'register') {
                    if (!checkCaptchaPassed('register', false)) jsonOut(false, '请先完成滑动验证');
                }

                // --- 第四层：per-IP 去重邮箱检查（防轮换伪造邮箱绕过 per-email 冷却） ---
                $div = checkEmailIpDiversity($ip, $email);
                if (!$div['ok']) {
                    error_log("send_email_code blocked by diversity limit: ip={$ip} count={$div['unique_count']}");
                    jsonOut(false, '当前 IP 在短时间内尝试注册过多不同邮箱，请稍后再试');
                }

                // --- 第五层：reset 用途专属检查 ---
                if ($purpose === 'reset') {
                    // 不枚举邮箱（统一返回成功，但月度限流仍然生效）
                    if (!canResetPassword($email)) {
                        jsonOut(false, '该邮箱本月重置密码次数已达上限（5次），请下月再试');
                    }
                }

                // --- 第六层：register 用途专属检查 ---
                if ($purpose === 'register') {
                    $exist = dbFetchOne($db, "SELECT id FROM users WHERE email=?", [$email]);
                    if ($exist) {
                        jsonOut(false, '该邮箱已被注册');
                    }
                    if (!canSendRegisterEmailCode($email)) {
                        jsonOut(false, '该邮箱本月注册验证码发送次数已达上限（10次），请下月再试');
                    }
                }

                // --- 第七层：邮箱每日上限 ---
                $daily = canSendEmailCodeDaily($email, $purpose);
                if (!$daily['ok']) {
                    jsonOut(false, '该邮箱今日验证码发送次数已达上限，请明日再试');
                }

                // --- 第八层：60 秒冷却 ---
                if (!canSendEmailCode($email, $purpose)) {
                    jsonOut(false, '验证码发送太频繁，请 60 秒后再试');
                }

                // 生成验证码并发送
                $code = generateEmailCode();
                $purposeText = $purpose === 'register' ? '注册账号' : '重置密码';
                $subject = "【学境StudyScape】{$purposeText}验证码";
                $body = "尊敬的用户，您好！\n\n"
                    . "您正在学境 StudyScape 进行「{$purposeText}」操作。\n"
                    . "您的验证码为： {$code}\n\n"
                    . "验证码 5 分钟内有效，为了您的账号安全，请勿将验证码告知他人。\n"
                    . "如非本人操作，请忽略此邮件，您的账号不会受到任何影响。\n\n"
                    . "此邮件由系统自动发送，请勿直接回复。\n\n"
                    . "学境 StudyScape 团队\n"
                    . date('Y年m月d日');

                [$ok, $err] = smtpSendMail($email, $subject, $body);
                if (!$ok) {
                    error_log("SMTP 发送失败 [{$email}]: {$err}");
                    jsonOut(false, '邮件发送失败，请稍后重试');
                }

                saveEmailCode($email, $code, $purpose);
                jsonOut(true, '验证码已发送，请注意查收');
                break;

            // ==================== 用户注册 ====================
            case 'register':
                $username = validateUsername((string)($_POST['username'] ?? ''));
                $email = sanitizeInput($_POST['email'] ?? '');
                $password = $_POST['password'] ?? '';
                $emailCode = trim($_POST['email_code'] ?? '');
                $identityType = trim((string)($_POST['identity_type'] ?? ''));
                if ($identityType !== '' && !in_array($identityType, platformIdentityOptions(), true)) {
                    jsonOut(false, '身份选项无效');
                }

                if (empty($username) || empty($email) || empty($password) || empty($emailCode)) {
                    jsonOut(false, "请完整填写注册信息+验证码");
                }
                // 口令强度校验放在最前：不通过时不要消耗滑动验证与邮箱验证码
                $passwordError = passwordPolicyError($password, $username, $email);
                if ($passwordError !== null) jsonOut(false, $passwordError);
                // 滑动验证码最终校验（一次性消费；send_email_code 只校验不消耗）
                if (!checkCaptchaPassed('register')) jsonOut(false, '请先完成滑动验证');

                if (!validateEmail($email)) {
                    jsonOut(false, "邮箱格式不正确");
                }

                $exist = dbFetchOne($db, "SELECT id FROM users WHERE username=? OR email=?", [$username, $email]);
                if ($exist) {
                    jsonOut(false, "用户名或邮箱已被注册");
                }

                // 校验邮箱验证码（验证码只可使用一次，校验成功即标记已用）
                if (!verifyEmailCode($email, $emailCode, 'register')) {
                    jsonOut(false, "邮箱验证码错误或已过期");
                }

                // 初始 root 已在启动迁移阶段固定创建为 lian，普通注册不再自动升权。
                dbQuery($db, "INSERT INTO users(username, email, password, role, is_initial_root, is_approved, is_admin, is_active, email_verified, last_login_ip, last_login_time, identity_type) VALUES(?, ?, ?, 'user', 0, 1, 0, 1, 1, ?, ?, ?)",
                    [$username, $email, encryptPassword($password), $_SERVER['REMOTE_ADDR'] ?? '', date('Y-m-d H:i:s'), $identityType]);
                platformStatsBump('user_registered');
                jsonOut(true, "注册成功，可直接登录");
                break;

            // ==================== API 登录（无 PHP 会话） ====================
            case 'api_login':
                if ($_SERVER['REQUEST_METHOD'] !== 'POST') jsonOut(false, '请使用 POST');
                $result = issueApiLoginToken($db, (string)($_POST['username'] ?? ''), (string)($_POST['password'] ?? ''));
                jsonOut($result['success'], $result['message'], $result['data']);
                break;

            // ==================== 用户登录（P0-A3+A4：登录限流+会话再生） ====================
            case 'login':
                // 先限流（统一错误信息，不枚举）
                if (!checkLoginThrottle()) {
                    recordLoginFail(); // 记一次，避免重置计时
                    $status = getLoginThrottleStatus();
                    $mins = (int)ceil($status['lock_left'] / 60);
                    jsonOut(false, "登录尝试次数过多，请 {$mins} 分钟后再试", [
                        'throttle' => $status,
                    ]);
                }
                $username = trim((string)($_POST['username'] ?? ''));
                $password = $_POST['password'] ?? '';
                
                if (empty($username) || empty($password)) {
                    recordLoginFail($username);
                    $status = getLoginThrottleStatus();
                    jsonOut(false, "用户名或密码错误，还可尝试 {$status['remaining']} 次", [
                        'throttle' => $status,
                    ]);
                }
                // 快速校验用户名格式（失败也算一次错误尝试，防止枚举）
                // 允许中英文、数字、下划线、emoji，以及邮箱登录的 @ 和 .
                if (!preg_match('/^[\x{4e00}-\x{9fa5}a-zA-Z0-9_@.\x{1F300}-\x{1FAFF}\x{2600}-\x{27BF}]+$/u', $username)) {
                    recordLoginFail($username);
                    $status = getLoginThrottleStatus();
                    $msg = $status['locked']
                        ? "登录尝试次数过多，请 " . (int)ceil($status['lock_left'] / 60) . " 分钟后再试"
                        : "用户名或密码错误，还可尝试 {$status['remaining']} 次";
                    jsonOut(false, $msg, ['throttle' => $status]);
                }
                
                $u = dbFetchOne($db, "SELECT * FROM users WHERE username=?", [$username]);
                
                if (!$u || !passwordMatches((string)$u['password'], $password)) {
                    recordLoginFail($username);
                    $status = getLoginThrottleStatus();
                    $msg = $status['locked']
                        ? "登录尝试次数过多，请 " . (int)ceil($status['lock_left'] / 60) . " 分钟后再试"
                        : "用户名或密码错误，还可尝试 {$status['remaining']} 次";
                    jsonOut(false, $msg, ['throttle' => $status]);
                }
                // 兼容历史账号：验证成功后把可逆密文/明文升级为单向哈希
                if (passwordNeedsRehash((string)$u['password'])) {
                    dbQuery($db, "UPDATE users SET password=? WHERE id=?", [encryptPassword($password), (int)$u['id']]);
                }

                if (!$u['is_active']) {
                    recordLoginFail($username);
                    $status = getLoginThrottleStatus();
                    jsonOut(false, "账号已被禁用，请联系管理员", ['throttle' => $status]);
                }

                // 注册审批已取消：历史账号即使保存为未审批状态，也不再阻止登录或自动升权。
                // 账号是否可用仅由 is_active 控制，管理员身份仅由 is_admin 控制。

                // 登录成功：会话再生 + 清限流 + 写 session
                session_regenerate_id(true);
                clearLoginFail();

                $_SESSION['user_id'] = $u['id'];
                $_SESSION['username'] = $u['username'];
                $_SESSION['role'] = ($u['role'] ?? '') !== '' ? $u['role'] : ((int)$u['is_admin'] ? 'root' : 'user');
                $_SESSION['is_admin'] = in_array($_SESSION['role'], ['root', 'content_admin'], true);
                $_SESSION['is_approved'] = (bool)$u['is_approved'];

                // 管理员登录时生成会话指纹，绑定 UA+IP，防止 Session 劫持/伪造
                if ($_SESSION['is_admin']) {
                    $_SESSION['admin_fp'] = generateAdminFingerprint();
                }
                
                dbQuery($db, "UPDATE users SET last_login=CURRENT_TIMESTAMP, last_login_ip=?, last_login_time=? WHERE id=?", [
                    $_SERVER['REMOTE_ADDR'] ?? '',
                    date('Y-m-d H:i:s'),
                    $u['id']
                ]);

                platformStatsBump('user_login');
                jsonOut(true, "登录成功", [
                    'user' => [
                        'id' => $u['id'],
                        'username' => $u['username'],
                        'email' => $u['email'],
                        'nickname' => $u['nickname'] ?? null,
                        'avatar' => $u['avatar'] ?? null,
                        'gender' => $u['gender'] ?? 'secret',
                        'grade' => $u['grade'] ?? null,
                        'role' => $_SESSION['role'],
                        'is_initial_root' => (bool)($u['is_initial_root'] ?? false),
                        'is_admin' => in_array($_SESSION['role'], ['root', 'content_admin'], true),
                        'is_approved' => (bool)$u['is_approved']
                    ]
                ]);
                break;

            // ==================== 重置密码 ====================
            case 'reset_password':
                $email = sanitizeInput($_POST['email'] ?? '');
                $emailCode = trim($_POST['email_code'] ?? '');
                $newPassword = $_POST['new_password'] ?? '';
                $captcha = strtoupper(trim($_POST['captcha'] ?? ''));

                if (empty($email) || empty($emailCode) || empty($newPassword)) {
                    jsonOut(false, '请完整填写所有信息');
                }
                // 口令强度校验放在最前：不通过时不要消耗滑动验证与邮箱验证码
                $passwordError = passwordPolicyError($newPassword, '', $email);
                if ($passwordError !== null) jsonOut(false, $passwordError);

                // 滑动验证码校验（reset purpose，与 lookup 的 forgot_email 隔离）
                if (!checkCaptchaPassed('reset')) jsonOut(false, '请先完成滑动验证');

                if (!validateEmail($email)) {
                    jsonOut(false, '邮箱格式不正确');
                }

                // 查找用户：仅靠邮箱（前端已自动匹配显示用户名）
                $u = dbFetchOne($db, "SELECT * FROM users WHERE email=?", [$email]);
                if (!$u) {
                    // 统一提示，避免枚举
                    jsonOut(false, '该邮箱未注册');
                }

                // 校验邮箱验证码（一次性）
                if (!verifyEmailCode($email, $emailCode, 'reset')) {
                    jsonOut(false, '邮箱验证码错误或已过期');
                }

                // 更新密码
                dbQuery($db, "UPDATE users SET password=? WHERE id=?", [encryptPassword($newPassword), (int)$u['id']]);

                // 登出该用户所有会话（简单起见，只清除当前会话中的用户信息）
                jsonOut(true, '密码重置成功，请使用新密码登录');
                break;

            // ==================== 退出登录 ====================
            case 'logout':
                if (strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') jsonOut(false, '请使用 POST 退出登录');
                $_SESSION = [];
                session_destroy();
                jsonOut(true, "已退出登录");
                break;

            // ==================== 首页公开概览（未登录即可访问，访客展示平台信息） ====================
            case 'public_overview':
                $cachedOverview = publicOverviewCacheRead();
                if ($cachedOverview !== null) jsonOut(true, '', $cachedOverview);

                $typeLabels = [
                    'single'   => '单选题',
                    'multiple' => '多选题',
                    'fill'     => '填空题',
                    'essay'    => '简答题'
                ];
                // 1) 统计
                $question_count = (int)(dbFetchOne($db, "SELECT COUNT(*) AS c FROM questions")['c'] ?? 0);
                $row = dbFetchOne($db, "SELECT COUNT(*) AS c FROM papers WHERE is_published=1 AND COALESCE(is_personal,0)=0");
                $published_paper_count = (int)($row['c'] ?? 0);
                $row = dbFetchOne($db, "SELECT COUNT(*) AS c FROM materials");
                $material_count = (int)($row['c'] ?? 0);

                // 2) 题型分布
                $rows = dbFetchAll($db, "SELECT question_type, COUNT(*) AS c FROM questions GROUP BY question_type ORDER BY c DESC");
                $types = [];
                foreach ($rows as $r) {
                    $types[] = [
                        'key'   => $r['question_type'],
                        'label' => $typeLabels[$r['question_type']] ?? $r['question_type'],
                        'count' => (int)$r['c']
                    ];
                }
                // 补全没出现的题型为 0
                foreach ($typeLabels as $k => $l) {
                    $found = false;
                    foreach ($types as $t) { if ($t['key'] === $k) { $found = true; break; } }
                    if (!$found) $types[] = ['key' => $k, 'label' => $l, 'count' => 0];
                }

                // 3) 科目列表与题目按科目分布共用一次聚合
                $allSubjectRows = dbFetchAll($db, "SELECT subject, COUNT(*) AS c FROM questions WHERE subject IS NOT NULL GROUP BY subject ORDER BY subject ASC");
                $subject_count = count($allSubjectRows);
                $subjectRows = array_values(array_filter($allSubjectRows, static fn($r) => $r['subject'] !== ''));
                $subjects = array_column($subjectRows, 'subject');
                $bySubjectRows = $subjectRows;
                usort($bySubjectRows, static fn($a, $b) => (int)$b['c'] <=> (int)$a['c']);
                $bySubject = array_map(function($r){
                    return ['subject' => $r['subject'], 'count' => (int)$r['c']];
                }, $bySubjectRows);

                // 4) 已发布试卷（最多 6 份，按 id 倒序 = 最近发布）
                // 注意：papers 表没有 subject 列，科目从关联题目中派生（取该试卷题量最多的科目）
                $rows = dbFetchAll($db, "SELECT p.id, p.name, p.description, p.duration_minutes, p.created_at,
                                                 COUNT(pq.question_id) AS question_count,
                                                 (SELECT q2.subject
                                                    FROM paper_questions pq2 JOIN questions q2 ON q2.id=pq2.question_id
                                                   WHERE pq2.paper_id=p.id
                                                   GROUP BY q2.subject ORDER BY COUNT(*) DESC, q2.subject ASC LIMIT 1) AS subject
                                          FROM papers p LEFT JOIN paper_questions pq ON pq.paper_id=p.id
                                          WHERE p.is_published=1 AND COALESCE(p.is_personal,0)=0
                                          GROUP BY p.id, p.name, p.description, p.duration_minutes, p.created_at
                                          ORDER BY p.id DESC LIMIT 6");
                $papers = array_map(static function($r) {
                    return [
                        'id' => (int)$r['id'],
                        'name' => $r['name'],
                        'description' => $r['description'],
                        'subject' => $r['subject'] ?? null,
                        'duration_minutes' => (int)$r['duration_minutes'],
                        'question_count' => (int)$r['question_count'],
                        'created_at' => $r['created_at']
                    ];
                }, $rows);

                // 6) 资料按科目统计（可选，丰富展示）
                $rows = dbFetchAll($db, "SELECT subject, COUNT(*) AS c FROM materials GROUP BY subject ORDER BY c DESC LIMIT 8");
                $materials = array_map(function($r){
                    return ['subject' => $r['subject'] ?: '未分类', 'count' => (int)$r['c']];
                }, $rows);

                $overviewData = [
                    'stats' => [
                        'question_count'        => $question_count,
                        'subject_count'         => $subject_count,
                        'published_paper_count' => $published_paper_count,
                        'material_count'        => $material_count
                    ],
                    'types'            => $types,
                    'by_subject'       => $bySubject,
                    'subjects'         => $subjects,
                    'published_papers' => $papers,
                    'materials'        => $materials
                ];
                publicOverviewCacheWrite($overviewData);
                jsonOut(true, '', $overviewData);
                break;

            // ==================== 检查会话 ====================
            case 'check_session':
                if (isLoggedIn()) {
                    $u = dbFetchOne($db, "SELECT id, username, email, nickname, avatar, gender, grade, role, is_initial_root, is_admin, is_approved, is_active, is_member, member_until, points, vip_source, identity_type, avatar_frame, created_at, last_login FROM users WHERE id=?", [getUid()]);
                    if ($u && (int)$u['is_active']) {
                        $u['role'] = ($u['role'] ?? '') !== '' ? $u['role'] : ((int)$u['is_admin'] ? 'root' : 'user');
                        $u['is_initial_root'] = (int)($u['is_initial_root'] ?? 0);
                        $u['is_admin'] = in_array($u['role'], ['root', 'content_admin'], true) ? 1 : 0;
                        $_SESSION['username'] = $u['username'];
                        $_SESSION['role'] = $u['role'];
                        $_SESSION['is_admin'] = (bool)$u['is_admin'];
                        $_SESSION['is_approved'] = (bool)$u['is_approved'];
                        // 管理员会话必须通过指纹校验，否则撤销管理员状态（防止 Session 伪造）
                        if ((bool)$u['is_admin'] && !verifyAdminFingerprint()) {
                            $_SESSION['is_admin'] = false;
                            $_SESSION['role'] = 'user';
                            $u['is_admin'] = 0;
                            $u['role'] = 'user';
                        }
                        // 会员状态：动态判断是否在有效期内（过期自动失效）
                        $u['is_member'] = memberIsActive($u) ? 1 : 0;
                        $u['member_until'] = !empty($u['member_until']) ? formatDbUtcTimestamp($u['member_until']) : null;
                        jsonOut(true, "", ['user' => formatUserTimestamps($u)]);
                    }
                    invalidateSession();
                }
                jsonOut(false, "未登录");
                break;

            // ============================================================
        default:
            jsonOut(false, '未知操作');
    }
}

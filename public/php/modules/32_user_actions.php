<?php
/**
 * 用户资料、反馈、通知与个性化设置接口（从 20_action_router.php 拆出）
 *
 * 由分派入口在巨型 switch 之前委托给 userAction($db, $action)。
 */

function userActionHandles(string $action): bool {
    return in_array($action, [
        'avatar_upload',
        'update_profile',
        'change_password',
        'get_dashboard',
        'feedback_submit',
        'feedback_list_mine',
        'feedback_reply',
        'feedback_thread',
        'admin_feedback_list',
        'admin_feedback_update',
        'notification_list',
        'notification_unread_count',
        'notification_mark_read',
        'notification_clear',
        'user_settings_get',
        'user_settings_save',
        'user_guide_state',
        'user_guide_done',
        'admin_guide_get',
        'admin_guide_save',
    ], true);
}

function userAction($db, string $action): void {
    switch ($action) {
            // ==================== 上传头像（所有登录用户；严格校验 + 重编码压缩） ====================
            case 'avatar_upload':
                if (!isLoggedIn()) jsonOut(false, '请先登录');
                $uid = (int)getUid();
                $file = $_FILES['file'] ?? null;
                if (!is_array($file)) {
                    jsonOut(false, '图片超过服务器允许的上传大小（' . ini_get('upload_max_filesize') . '），请压缩后重试');
                }
                $uploadErr = (int)($file['error'] ?? UPLOAD_ERR_NO_FILE);
                if ($uploadErr !== UPLOAD_ERR_OK) {
                    $uploadErrMessages = [
                        UPLOAD_ERR_INI_SIZE => '图片超过服务器允许的上传大小（' . ini_get('upload_max_filesize') . '），请压缩后重试',
                        UPLOAD_ERR_FORM_SIZE => '图片超过允许的上传大小，请压缩后重试',
                        UPLOAD_ERR_PARTIAL => '图片上传不完整，请重试',
                        UPLOAD_ERR_NO_FILE => '请选择要上传的头像图片',
                    ];
                    jsonOut(false, $uploadErrMessages[$uploadErr] ?? '图片上传失败，请重试');
                }
                $fileSize = (int)($file['size'] ?? 0);
                if ($fileSize <= 0) jsonOut(false, '头像文件为空');
                if ($fileSize > 2 * 1024 * 1024) jsonOut(false, '头像图片不能超过 2MB');
                $tmp = (string)($file['tmp_name'] ?? '');
                if ($tmp === '' || !is_uploaded_file($tmp)) jsonOut(false, '上传文件无效');
                $info = @getimagesize($tmp);
                $allowTypes = [IMAGETYPE_JPEG => true, IMAGETYPE_PNG => true, IMAGETYPE_WEBP => true];
                if (!$info || !isset($allowTypes[$info[2] ?? 0])) jsonOut(false, '仅支持 JPG / PNG / WEBP 格式的头像');
                $width = (int)($info[0] ?? 0);
                $height = (int)($info[1] ?? 0);
                if ($width < 32 || $height < 32) jsonOut(false, '头像尺寸太小，至少 32×32');
                if ($width > 4096 || $height > 4096 || $width * $height > 16000000) jsonOut(false, '头像尺寸过大，最大 4096×4096');
                $raw = @file_get_contents($tmp);
                if ($raw === false || $raw === '') jsonOut(false, '头像读取失败');
                if (!function_exists('imagecreatefromstring') || !function_exists('imagejpeg')) {
                    jsonOut(false, '服务器未启用 GD 扩展，暂时无法处理头像，请联系管理员');
                }
                // 真实解码校验：伪造扩展名、损坏文件、夹带脚本都会在这里被拒绝
                $img = @imagecreatefromstring($raw);
                unset($raw);
                if (!$img) jsonOut(false, '图片内容无效或已损坏');
                $decodedW = imagesx($img);
                $decodedH = imagesy($img);
                if ($decodedW !== $width || $decodedH !== $height) {
                    imagedestroy($img);
                    jsonOut(false, '图片内容校验失败，请更换图片');
                }
                // 居中裁成正方形并压缩到 256×256 JPEG（约 10-30KB，显示清晰不糊）
                $side = min($decodedW, $decodedH);
                $srcX = (int)(($decodedW - $side) / 2);
                $srcY = (int)(($decodedH - $side) / 2);
                $targetSize = 256;
                $canvasImg = imagecreatetruecolor($targetSize, $targetSize);
                $whiteBg = imagecolorallocate($canvasImg, 255, 255, 255);
                imagefilledrectangle($canvasImg, 0, 0, $targetSize, $targetSize, $whiteBg);
                imagecopyresampled($canvasImg, $img, 0, 0, $srcX, $srcY, $targetSize, $targetSize, $side, $side);
                imagedestroy($img);
                $avatarDir = dirname(dirname(dirname(__DIR__))) . '/data/avatars';
                if (!is_dir($avatarDir) && !@mkdir($avatarDir, 0750, true) && !is_dir($avatarDir)) {
                    imagedestroy($canvasImg);
                    jsonOut(false, '头像目录创建失败，请检查 data 目录权限');
                }
                // 清理旧头像文件（随机文件名，避免在 URL 中暴露用户 ID）
                $oldAvatarRow = dbFetchOne($db, 'SELECT avatar FROM users WHERE id=?', [$uid]);
                $oldAvatarValue = (string)($oldAvatarRow['avatar'] ?? '');
                if (preg_match('#avatar_image&f=([0-9a-f]{32})#', $oldAvatarValue, $mOld)) {
                    @unlink($avatarDir . '/' . $mOld[1] . '.jpg');
                }
                @unlink($avatarDir . '/' . $uid . '.jpg');
                $avatarToken = bin2hex(random_bytes(16));
                $avatarPath = $avatarDir . '/' . $avatarToken . '.jpg';
                $savedOk = @imagejpeg($canvasImg, $avatarPath, 82);
                imagedestroy($canvasImg);
                if (!$savedOk) jsonOut(false, '头像保存失败，请检查服务器目录权限');
                @chmod($avatarPath, 0644);
                // 重新编码后再读取一次尺寸，确保落盘文件确实是图片
                $savedInfo = @getimagesize($avatarPath);
                if (!$savedInfo || ($savedInfo['mime'] ?? '') !== 'image/jpeg') {
                    @unlink($avatarPath);
                    jsonOut(false, '头像保存校验失败，请重试');
                }
                $avatarUrl = '/api.php?action=avatar_image&f=' . $avatarToken;
                dbQuery($db, 'UPDATE users SET avatar=? WHERE id=?', [$avatarUrl, $uid]);
                jsonOut(true, '头像已上传', ['avatar' => $avatarUrl]);
                break;

            // ==================== 更新当前用户资料 ====================
            case 'update_profile':
                if (strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') jsonOut(false, '请使用 POST 更新资料');
                if (!isLoggedIn()) jsonOut(false, '请先登录');
                $uid = (int)getUid();
                $nickname = profileNickname((string)($_POST['nickname'] ?? ''));
                $avatar = profileAvatar((string)($_POST['avatar'] ?? ''));
                $gender = profileGender((string)($_POST['gender'] ?? 'secret'));
                $grade = profileGrade((string)($_POST['grade'] ?? ''));

                // 用户名修改（可选）
                $newUsername = trim((string)($_POST['username'] ?? ''));
                $currentUser = dbFetchOne($db, 'SELECT username, avatar, is_initial_root FROM users WHERE id=?', [$uid]);
                $usernameChanged = false;
                if ($newUsername !== '' && $currentUser && $newUsername !== $currentUser['username']) {
                    // root 账号用户名不可修改
                    if ((int)($currentUser['is_initial_root'] ?? 0) === 1) {
                        jsonOut(false, 'root 账号用户名不可修改');
                    }
                    // 校验格式
                    $newUsername = validateUsername($newUsername);
                    // 检查本月修改次数（自然月，最多 5 次）
                    [$monthStart, $monthEnd] = currentMonthUtcBounds();
                    $changeCount = (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM username_change_log WHERE user_id=? AND created_at>=? AND created_at<?', [$uid, $monthStart, $monthEnd])['c'] ?? 0);
                    if ($changeCount >= 5) {
                        jsonOut(false, '本月修改用户名次数已达上限（每月最多 5 次），请下月再试');
                    }
                    // 检查重名
                    $exist = dbFetchOne($db, 'SELECT id FROM users WHERE username=?', [$newUsername]);
                    if ($exist) {
                        jsonOut(false, '该用户名已被占用');
                    }
                    // 执行修改 + 记录日志
                    $db->exec('BEGIN IMMEDIATE');
                    try {
                        dbQuery($db, 'UPDATE users SET username=? WHERE id=?', [$newUsername, $uid]);
                        dbQuery($db, 'INSERT INTO username_change_log(user_id, old_username, new_username) VALUES(?,?,?)', [$uid, $currentUser['username'], $newUsername]);
                        $db->exec('COMMIT');
                        $usernameChanged = true;
                    } catch (Throwable $e) {
                        @$db->exec('ROLLBACK');
                        jsonOut(false, '用户名修改失败：' . $e->getMessage());
                    }
                }

                // nickname 为 null 表示前端没传 (不再改昵称), 保持原值
                $setParts = ['avatar=?', 'gender=?', 'grade=?'];
                $params = [$avatar, $gender, $grade];
                if ($nickname !== null) {
                    $setParts[] = 'nickname=?';
                    $params[] = $nickname;
                }
                $params[] = $uid;
                dbQuery($db, 'UPDATE users SET ' . implode(', ', $setParts) . ' WHERE id=?', $params);
                // 改为外链头像时清理服务器上的本地上传文件，避免闲置占用空间
                $avatarIsLocal = preg_match('#^/api\\.php\\?action=avatar_image&(?:f=[0-9a-f]{32}|uid=\\d+&v=\\d+)$#', (string)$avatar);
                if (!$avatarIsLocal) {
                    $avatarDirCleanup = dirname(dirname(dirname(__DIR__))) . '/data/avatars';
                    $oldAvatarValue = (string)($currentUser['avatar'] ?? '');
                    if (preg_match('#avatar_image&f=([0-9a-f]{32})#', $oldAvatarValue, $mOld)) {
                        @unlink($avatarDirCleanup . '/' . $mOld[1] . '.jpg');
                    }
                    @unlink($avatarDirCleanup . '/' . $uid . '.jpg');
                }
                $updated = dbFetchOne($db, "SELECT id, username, email, nickname, avatar, gender, grade, role, is_initial_root, is_admin, is_approved, is_active, created_at, last_login FROM users WHERE id=?", [$uid]);
                if (!$updated || !(int)$updated['is_active']) jsonOut(false, '用户资料更新失败');
                $updated['role'] = ($updated['role'] ?? '') !== '' ? $updated['role'] : ((int)$updated['is_admin'] ? 'root' : 'user');
                $updated['is_initial_root'] = (int)($updated['is_initial_root'] ?? 0);
                $updated['is_admin'] = in_array($updated['role'], ['root', 'content_admin'], true) ? 1 : 0;
                $_SESSION['username'] = $updated['username'];
                $_SESSION['role'] = $updated['role'];
                $_SESSION['is_admin'] = (bool)$updated['is_admin'];
                $_SESSION['is_approved'] = (bool)$updated['is_approved'];
                // 返回本月剩余修改次数
                [$monthStart, $monthEnd] = currentMonthUtcBounds();
                $changeCount = (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM username_change_log WHERE user_id=? AND created_at>=? AND created_at<?', [$uid, $monthStart, $monthEnd])['c'] ?? 0);
                jsonOut(true, $usernameChanged ? '资料已保存，用户名已更新' : '资料已保存', [
                    'user' => formatUserTimestamps($updated),
                    'username_change_remaining' => max(0, 5 - $changeCount),
                ]);
                break;

            // ==================== 修改当前用户密码 ====================
            case 'change_password':
                if (strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') jsonOut(false, '请使用 POST');
                if (!isLoggedIn()) jsonOut(false, '请先登录');
                $uid = (int)getUid();
                $oldPassword = (string)($_POST['old_password'] ?? '');
                $newPassword = (string)($_POST['new_password'] ?? '');
                $confirmPassword = (string)($_POST['confirm_password'] ?? '');

                if (empty($oldPassword) || empty($newPassword) || empty($confirmPassword)) {
                    jsonOut(false, '请完整填写所有密码字段');
                }
                if ($newPassword !== $confirmPassword) {
                    jsonOut(false, '两次输入的新密码不一致');
                }
                if ($newPassword === $oldPassword) {
                    jsonOut(false, '新密码不能与旧密码相同');
                }

                // 新口令强度（与注册 / 重置 / 后台建号同一套策略）
                $userRow = dbFetchOne($db, 'SELECT password, username, email FROM users WHERE id=?', [$uid]);
                if (!$userRow) jsonOut(false, '用户不存在');
                $passwordError = passwordPolicyError($newPassword, (string)($userRow['username'] ?? ''), (string)($userRow['email'] ?? ''));
                if ($passwordError !== null) jsonOut(false, $passwordError);

                // 验证旧密码
                $storedPwd = $userRow['password'] ?? '';
                if (!passwordMatches((string)$storedPwd, $oldPassword)) {
                    jsonOut(false, '旧密码不正确');
                }

                // 更新密码
                $encryptedNew = encryptPassword($newPassword);
                dbQuery($db, 'UPDATE users SET password=? WHERE id=?', [$encryptedNew, $uid]);

                // 修改密码后，重新生成 session id 并刷新管理员指纹
                session_regenerate_id(true);
                $_SESSION['user_id'] = $uid;
                if (!empty($_SESSION['is_admin']) && $_SESSION['is_admin']) {
                    $_SESSION['admin_fp'] = generateAdminFingerprint();
                }

                jsonOut(true, '密码修改成功');
                break;

            // ==================== 用户控制台 ====================
            case 'get_dashboard':
                if (!isLoggedIn()) jsonOut(false, "请先登录");
                $uid = getUid();
                // 不返回 password 字段
                $user = dbFetchOne($db, "SELECT id, username, email, nickname, avatar, gender, grade, role, is_initial_root, is_admin, is_approved, is_active, created_at, last_login FROM users WHERE id=?", [$uid]);
                $rootDashboard = isRoot();
                $examSql = $rootDashboard
                    ? "SELECT json_content FROM exam_data WHERE type='exam'"
                    : "SELECT json_content FROM exam_data WHERE type='exam' AND json_valid(json_content) AND (json_extract(json_content, '$.user_id')=? OR json_extract(json_content, '$.user.id')=?)";
                $examList = dbFetchAll($db, $examSql, $rootDashboard ? [] : [$uid, $uid]);
                $examCount = count($examList);
                $resultSql = $rootDashboard
                    ? "SELECT json_content FROM exam_data WHERE type='result'"
                    : "SELECT json_content FROM exam_data WHERE type='result' AND json_valid(json_content) AND (json_extract(json_content, '$.user_id')=? OR json_extract(json_content, '$.user.id')=?)";
                $resList = dbFetchAll($db, $resultSql, $rootDashboard ? [] : [$uid, $uid]);
                $submitCount = count($resList);
                jsonOut(true, "", [
                    'user' => formatUserTimestamps($user),
                    'stats' => [
                        'exam_count' => $examCount,
                        'submitted_count' => $submitCount
                    ],
                    'recent_results' => array_map(function ($r) {
                        return json_decode($r['json_content'], true);
                    }, $resList)
                ]);
                break;

            // ==================== 用户反馈 ====================
            case 'feedback_submit':
                if (!isLoggedIn()) jsonOut(false, '请先登录');
                $uid = (int)getUid();
                $content = trim((string)($_POST['content'] ?? ''));
                $contact = trim((string)($_POST['contact'] ?? ''));
                // 过滤 HTML/PHP 标签，防止 XSS
                $content = strip_tags($content);
                $contact = strip_tags($contact);
                if ($content === '' || mb_strlen($content, 'UTF-8') < 2) jsonOut(false, '反馈内容至少 2 个字符');
                if (mb_strlen($content, 'UTF-8') > 300) jsonOut(false, '反馈内容不能超过 300 个字符');
                if (mb_strlen($contact, 'UTF-8') > 50) jsonOut(false, '联系方式不能超过 50 个字符');
                // 禁止纯特殊符号 / 控制字符
                if (preg_match('/[\\x00-\\x1F\\x7F]/u', $content)) jsonOut(false, '反馈内容包含非法字符');
                if (preg_match('/[\\x00-\\x1F\\x7F]/u', $contact)) jsonOut(false, '联系方式包含非法字符');
                $user = currentUser();
                [$dayStart, $dayEnd] = chinaTodayUtcBounds();
                try {
                    $db->exec('BEGIN IMMEDIATE');
                    if (!$user || !in_array($user['role'], ['root', 'content_admin'], true)) {
                        $count = (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM user_feedback WHERE user_id=? AND created_at>=? AND created_at<?', [$uid, $dayStart, $dayEnd])['c'] ?? 0);
                        if ($count >= 2) {
                            $db->exec('ROLLBACK');
                            jsonOut(false, '每位用户每天最多提交 2 条反馈，请明天再试');
                        }
                    }
                    dbQuery($db, 'INSERT INTO user_feedback(user_id, content, contact) VALUES(?,?,?)', [$uid, $content, $contact]);
                    $feedbackId = (int)$db->lastInsertRowID();
                    $db->exec('COMMIT');
                } catch (Throwable $e) {
                    try { $db->exec('ROLLBACK'); } catch (Throwable $ignored) {}
                    jsonOut(false, '反馈提交失败：' . $e->getMessage());
                }
                jsonOut(true, '反馈已提交', ['id' => $feedbackId]);
                break;

            case 'feedback_list_mine':
                if (!isLoggedIn()) jsonOut(false, '请先登录');
                $uid = (int)getUid();
                $page = max(1, (int)($_POST['page'] ?? $_GET['page'] ?? 1));
                $size = max(1, min(50, (int)($_POST['page_size'] ?? $_GET['page_size'] ?? 20)));
                $total = (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM user_feedback WHERE user_id=?', [$uid])['c'] ?? 0);
                $items = dbFetchAll($db, 'SELECT id, content, contact, status, reply_content, replied_at, created_at, updated_at FROM user_feedback WHERE user_id=? ORDER BY id DESC LIMIT ? OFFSET ?', [$uid, $size, ($page - 1) * $size]);
                // 附带多轮回复，用户端直接展示完整对话
                $threads = [];
                if ($items) {
                    $ids = array_map('intval', array_column($items, 'id'));
                    $ph = implode(',', array_fill(0, count($ids), '?'));
                    $replies = dbFetchAll($db, "SELECT id, feedback_id, author_id, author_role, content, created_at FROM feedback_replies WHERE feedback_id IN ($ph) ORDER BY id ASC", $ids);
                    foreach ($replies as $r) {
                        $r['created_at'] = formatDbUtcTimestamp($r['created_at']);
                        $threads[(int)$r['feedback_id']][] = $r;
                    }
                }
                foreach ($items as &$item) {
                    foreach (['created_at', 'updated_at', 'replied_at'] as $field) if ($item[$field] !== null) $item[$field] = formatDbUtcTimestamp($item[$field]);
                    $item['replies'] = $threads[(int)$item['id']] ?? [];
                    $item['user_rounds'] = count(array_filter($item['replies'], function ($r) { return $r['author_role'] === 'user'; }));
                    $item['reply_rounds'] = count(array_filter($item['replies'], function ($r) { return $r['author_role'] === 'admin'; }));
                }
                unset($item);
                jsonOut(true, '', ['items' => $items, 'pagination' => ['page' => $page, 'page_size' => $size, 'total' => $total]]);
                break;

            // ---------- 反馈多轮回复（用户/root 均可；5 轮上限 + 用户 10 分钟间隔） ----------
            case 'feedback_reply':
                if (!isLoggedIn()) jsonOut(false, '请先登录');
                $uid = (int)getUid();
                $me = currentUser();
                $id = (int)($_POST['id'] ?? 0);
                $content = trim(strip_tags((string)($_POST['content'] ?? '')));
                if ($id <= 0) jsonOut(false, '参数错误');
                if ($content === '' || mb_strlen($content, 'UTF-8') < 2) jsonOut(false, '回复内容至少 2 个字符');
                if (mb_strlen($content, 'UTF-8') > 500) jsonOut(false, '单条回复不能超过 500 个字符');
                if (preg_match('/[\\x00-\\x1F\\x7F]/u', $content)) jsonOut(false, '回复内容包含非法字符');
                $fb = dbFetchOne($db, 'SELECT id, user_id, status, created_at FROM user_feedback WHERE id=?', [$id]);
                if (!$fb) jsonOut(false, '反馈不存在');
                $isRootReply = (($me['role'] ?? '') === 'root');
                if (!$isRootReply && (int)$fb['user_id'] !== $uid) jsonOut(false, '无权回复该反馈');
                $authorRole = $isRootReply ? 'admin' : 'user';
                $mineCount = (int)(dbFetchOne($db, "SELECT COUNT(*) AS c FROM feedback_replies WHERE feedback_id=? AND author_role=?", [$id, $authorRole])['c'] ?? 0);
                if ($mineCount >= 5) jsonOut(false, '该反馈的往返回复已达 5 轮上限，请等待进一步处理');
                if ($authorRole === 'user') {
                    // 用户两次发言至少间隔 10 分钟（首次以反馈提交时间为基准）
                    $last = dbFetchOne($db, "SELECT MAX(created_at) AS last_at FROM feedback_replies WHERE feedback_id=? AND author_role='user'", [$id]);
                    $baseline = ($last['last_at'] ?? '') ?: (string)$fb['created_at'];
                    if ($baseline !== '') {
                        $wait = 600 - (time() - strtotime($baseline . ' UTC'));
                        if ($wait > 0) jsonOut(false, '两次回复需间隔 10 分钟，请 ' . (int)ceil($wait / 60) . ' 分钟后再试');
                    }
                }
                dbQuery($db, 'INSERT INTO feedback_replies(feedback_id, author_id, author_role, content) VALUES(?,?,?,?)', [$id, $uid, $authorRole, $content]);
                $replyId = (int)$db->lastInsertRowID();
                $snippet = mb_substr($content, 0, 80, 'UTF-8');
                if ($authorRole === 'user') {
                    dbQuery($db, "UPDATE user_feedback SET status='processing', updated_at=CURRENT_TIMESTAMP WHERE id=?", [$id]);
                    notifyRoots('feedback_reply', '用户回复了反馈 #' . $id, $snippet, $id);
                } else {
                    dbQuery($db, 'UPDATE user_feedback SET reply_content=?, replied_by=?, replied_at=CURRENT_TIMESTAMP, updated_at=CURRENT_TIMESTAMP WHERE id=?', [$content, $uid, $id]);
                    notifyUser((int)$fb['user_id'], 'feedback_reply', '开发者回复了你的反馈', $snippet, $id);
                    log_admin_action('reply_feedback', $id);
                }
                jsonOut(true, '回复已发送', ['reply' => [
                    'id' => $replyId, 'author_id' => $uid, 'author_role' => $authorRole,
                    'content' => $content, 'created_at' => formatDbUtcTimestamp(gmdate('Y-m-d H:i:s')),
                ]]);
                break;

            // ---------- 反馈完整对话（用户看自己的 / root 看全部） ----------
            case 'feedback_thread':
                if (!isLoggedIn()) jsonOut(false, '请先登录');
                $uid = (int)getUid();
                $me = currentUser();
                $id = (int)($_POST['id'] ?? 0);
                if ($id <= 0) jsonOut(false, '参数错误');
                $fb = dbFetchOne($db, 'SELECT id, user_id, content, contact, status, admin_note, reply_content, created_at, updated_at FROM user_feedback WHERE id=?', [$id]);
                if (!$fb) jsonOut(false, '反馈不存在');
                if ((($me['role'] ?? '') !== 'root') && (int)$fb['user_id'] !== $uid) jsonOut(false, '无权查看该反馈');
                $rows = dbFetchAll($db, 'SELECT id, author_id, author_role, content, created_at FROM feedback_replies WHERE feedback_id=? ORDER BY id ASC', [$id]);
                foreach ($rows as &$row) $row['created_at'] = formatDbUtcTimestamp($row['created_at']);
                unset($row);
                foreach (['created_at', 'updated_at'] as $f) if ($fb[$f] !== null) $fb[$f] = formatDbUtcTimestamp($fb[$f]);
                jsonOut(true, '', ['feedback' => $fb, 'replies' => $rows]);
                break;

            case 'admin_feedback_list':
                $adminUid = requireRoot();
                $page = max(1, (int)($_POST['page'] ?? 1));
                $size = max(1, min(100, (int)($_POST['page_size'] ?? 20)));
                $status = trim((string)($_POST['status'] ?? ''));
                $keyword = trim((string)($_POST['keyword'] ?? ''));
                $where = [isAdmin() ? '1=1' : "COALESCE(audit_status,'approved')='approved'"]; $args = [];
                if (in_array($status, ['open', 'processing', 'resolved', 'closed'], true)) { $where[] = 'f.status=?'; $args[] = $status; }
                if ($keyword !== '') { $where[] = '(f.content LIKE ? OR f.contact LIKE ? OR u.username LIKE ?)'; $like = '%' . $keyword . '%'; array_push($args, $like, $like, $like); }
                $whereSql = implode(' AND ', $where);
                $total = (int)(dbFetchOne($db, "SELECT COUNT(*) AS c FROM user_feedback f JOIN users u ON u.id=f.user_id WHERE $whereSql", $args)['c'] ?? 0);
                $items = dbFetchAll($db, "SELECT f.id, f.user_id, u.username, f.content, f.contact, f.status, f.admin_note, f.reply_content, f.replied_at, f.handled_by, f.handled_at, f.created_at, f.updated_at,
                    (SELECT COUNT(*) FROM feedback_replies r WHERE r.feedback_id=f.id) AS reply_count
                    FROM user_feedback f LEFT JOIN users u ON u.id=f.user_id WHERE $whereSql ORDER BY f.id DESC LIMIT ? OFFSET ?", array_merge($args, [$size, ($page - 1) * $size]));
                foreach ($items as &$item) {
                    foreach (['created_at', 'updated_at', 'handled_at', 'replied_at'] as $field) if ($item[$field] !== null) $item[$field] = formatDbUtcTimestamp($item[$field]);
                }
                unset($item);
                log_admin_action('list_feedback', $adminUid);
                jsonOut(true, '', ['items' => $items, 'pagination' => ['page' => $page, 'page_size' => $size, 'total' => $total]]);
                break;

            case 'admin_feedback_update':
                $adminUid = requireRoot();
                $id = (int)($_POST['id'] ?? 0);
                $actionName = trim((string)($_POST['feedback_action'] ?? $_POST['action_type'] ?? ''));
                $status = trim((string)($_POST['status'] ?? ''));
                $note = trim(strip_tags((string)($_POST['admin_note'] ?? '')));
                $replyContent = trim(strip_tags((string)($_POST['reply_content'] ?? '')));
                if ($id <= 0 || mb_strlen($note, 'UTF-8') > 500 || mb_strlen($replyContent, 'UTF-8') > 500) jsonOut(false, '参数无效、备注或回复过长');
                $feedback = dbFetchOne($db, 'SELECT id, user_id, status FROM user_feedback WHERE id=?', [$id]);
                if (!$feedback) jsonOut(false, '反馈不存在');
                if ($actionName === 'adopt') {
                    $status = 'resolved';
                    $replyText = $replyContent !== '' ? $replyContent : '感谢您的建议，我们已采纳。';
                    dbQuery($db, 'UPDATE user_feedback SET status=?, admin_note=?, reply_content=?, replied_by=?, replied_at=CURRENT_TIMESTAMP, handled_by=?, handled_at=CURRENT_TIMESTAMP, updated_at=CURRENT_TIMESTAMP WHERE id=?', [$status, $note, $replyText, $adminUid, $adminUid, $id]);
                    dbQuery($db, 'INSERT INTO feedback_replies(feedback_id, author_id, author_role, content) VALUES(?,?,?,?)', [$id, $adminUid, 'admin', $replyText]);
                    notifyUser((int)$feedback['user_id'], 'feedback_reply', '开发者回复了你的反馈', mb_substr($replyText, 0, 80, 'UTF-8'), $id);
                } elseif ($actionName === 'ignore') {
                    $status = 'closed';
                    dbQuery($db, 'UPDATE user_feedback SET status=?, admin_note=?, reply_content=NULL, replied_by=NULL, replied_at=NULL, handled_by=?, handled_at=CURRENT_TIMESTAMP, updated_at=CURRENT_TIMESTAMP WHERE id=?', [$status, $note, $adminUid, $id]);
                } elseif ($actionName === 'reopen') {
                    $status = 'open';
                    dbQuery($db, 'UPDATE user_feedback SET status=?, reply_content=NULL, replied_by=NULL, replied_at=NULL, handled_by=?, handled_at=CURRENT_TIMESTAMP, updated_at=CURRENT_TIMESTAMP WHERE id=?', [$status, $adminUid, $id]);
                } elseif (in_array($status, ['open', 'closed'], true)) {
                    dbQuery($db, 'UPDATE user_feedback SET status=?, admin_note=?, handled_by=?, handled_at=CURRENT_TIMESTAMP, updated_at=CURRENT_TIMESTAMP WHERE id=?', [$status, $note, $adminUid, $id]);
                } elseif ($status === 'resolved') {
                    jsonOut(false, '请使用“采纳并回复”按钮完成采纳');
                } else {
                    jsonOut(false, '反馈操作无效');
                }
                log_admin_action('update_feedback_' . ($actionName ?: $status), $id);
                jsonOut(true, '反馈状态已更新');
                break;

            case 'notification_list':
            case 'notification_unread_count':
                if (!isLoggedIn()) jsonOut(false, '请先登录');
                $uid = (int)getUid();
                $scope = (string)($_POST['scope'] ?? $_GET['scope'] ?? 'user');
                if ($scope === 'admin') {
                    $me = currentUser();
                    if (!in_array($me['role'] ?? '', ['root', 'content_admin'], true)) jsonOut(false, '无权查看后台通知');
                } else {
                    $scope = 'user';
                }
                // 未读数 = 当前场景的个人通知（排除旧的公告通知） + 未读的已发布公告
                $personalUnread = (int)(dbFetchOne($db, 'SELECT COUNT(*) AS c FROM notifications WHERE user_id=? AND audience=? AND read_at IS NULL AND type <> ?', [$uid, $scope, 'announcement'])['c'] ?? 0);
                $announcementUnread = (int)(dbFetchOne($db, "
                    SELECT COUNT(*) AS c FROM announcements a
                    WHERE a.is_published = 1
                      AND NOT EXISTS (
                        SELECT 1 FROM announcement_reads ar
                        WHERE ar.user_id = ? AND ar.announcement_id = a.id
                      )
                ", [$uid])['c'] ?? 0);
                $unread = $personalUnread + $announcementUnread;
                if ($action === 'notification_unread_count') jsonOut(true, '', ['unread_count' => $unread]);

                $page = max(1, (int)($_POST['page'] ?? $_GET['page'] ?? 1));
                $size = max(1, min(50, (int)($_POST['page_size'] ?? $_GET['page_size'] ?? 20)));

                // 合并个人通知和公告，用 UNION ALL + 外层排序分页
                // 注意：排除 notifications 里 type='announcement' 的旧数据
                // 公告统一从 announcements 表动态读取，避免重复显示
                $items = dbFetchAll($db, "
                    SELECT id, type, title, body, related_id, read_at, created_at
                    FROM (
                        SELECT id, type, title, body, related_id, read_at, created_at
                        FROM notifications
                        WHERE user_id = ? AND audience = ? AND type <> 'announcement'

                        UNION ALL

                        SELECT
                            a.id * -1 AS id,
                            'announcement' AS type,
                            a.title,
                            a.content AS body,
                            a.id AS related_id,
                            ar.read_at,
                            a.published_at AS created_at
                        FROM announcements a
                        LEFT JOIN announcement_reads ar
                          ON ar.announcement_id = a.id AND ar.user_id = ?
                        WHERE a.is_published = 1
                    ) combined
                    ORDER BY datetime(created_at) DESC, id DESC
                    LIMIT ? OFFSET ?
                ", [$uid, $scope, $uid, $size, ($page - 1) * $size]);

                foreach ($items as &$item) {
                    foreach (['read_at', 'created_at'] as $field) {
                        if ($item[$field] !== null) $item[$field] = formatDbUtcTimestamp($item[$field]);
                    }
                    // id 为负数表示是公告，转回正数（保持唯一标识）
                    $item['id'] = (int)$item['id'];
                }
                unset($item);
                jsonOut(true, '', ['items' => $items, 'unread_count' => $unread]);
                break;

            case 'notification_mark_read':
                if (!isLoggedIn()) jsonOut(false, '请先登录');
                $uid = (int)(getUid());
                $scope = (string)($_POST['scope'] ?? 'user');
                if ($scope === 'admin') {
                    $me = currentUser();
                    if (!in_array($me['role'] ?? '', ['root', 'content_admin'], true)) jsonOut(false, '无权操作后台通知');
                } else {
                    $scope = 'user';
                }
                $id = (int)($_POST['id'] ?? 0);
                if ($id > 0) {
                    // 正 id 是个人通知
                    dbQuery($db, 'UPDATE notifications SET read_at=CURRENT_TIMESTAMP WHERE id=? AND user_id=? AND audience=?', [$id, $uid, $scope]);
                } elseif ($id < 0) {
                    // 负 id 是公告（related_id 是公告 id），插入已读记录
                    $announcementId = (int)($_POST['related_id'] ?? 0);
                    if ($announcementId > 0) {
                        dbQuery($db, 'INSERT OR IGNORE INTO announcement_reads(user_id, announcement_id, read_at) VALUES(?, ?, CURRENT_TIMESTAMP)', [$uid, $announcementId]);
                    }
                } else {
                    // 全部已读：个人通知（排除旧公告通知） + 所有已发布公告
                    dbQuery($db, 'UPDATE notifications SET read_at=CURRENT_TIMESTAMP WHERE user_id=? AND audience=? AND read_at IS NULL AND type <> ?', [$uid, $scope, 'announcement']);
                    dbQuery($db, "
                        INSERT OR IGNORE INTO announcement_reads(user_id, announcement_id, read_at)
                        SELECT ?, id, CURRENT_TIMESTAMP FROM announcements WHERE is_published = 1
                    ", [$uid]);
                }
                jsonOut(true, '通知已读');
                break;

            case 'notification_clear':
                if (!isLoggedIn()) jsonOut(false, '请先登录');
                $uid = (int)(getUid());
                $scope = (string)($_POST['scope'] ?? 'user');
                if ($scope === 'admin') {
                    $me = currentUser();
                    if (!in_array($me['role'] ?? '', ['root', 'content_admin'], true)) jsonOut(false, '无权操作后台通知');
                } else {
                    $scope = 'user';
                }
                // 按 id 删除单条个人通知（正 id）
                $id = (int)($_POST['id'] ?? 0);
                if ($id > 0) {
                    // 只能删自己的当前场景通知 (type <> 'announcement')
                    $cnt = dbQuery($db, 'DELETE FROM notifications WHERE id=? AND user_id=? AND audience=? AND type <> ?', [$id, $uid, $scope, 'announcement']);
                    jsonOut(true, '已删除', ['deleted' => $cnt ?: 0]);
                } else {
                    // 清空当前场景的个人通知 (公告一律不动)
                    $cnt = dbQuery($db, 'DELETE FROM notifications WHERE user_id=? AND audience=? AND type <> ?', [$uid, $scope, 'announcement']);
                    jsonOut(true, '通知已清空', ['deleted' => $cnt ?: 0]);
                }
                break;

            // ==================== 用户个性化设置（壁纸 / 引导） ====================
            case 'user_settings_get':
                if (!isLoggedIn()) jsonOut(false, '请先登录');
                $uid = (int)getUid();
                $row = dbFetchOne($db, 'SELECT wallpaper, guide_seen FROM user_settings WHERE user_id=?', [$uid]);
                jsonOut(true, '', [
                    'wallpaper'  => (string)($row['wallpaper'] ?? ''),
                    'guide_seen' => (int)($row['guide_seen'] ?? 0),
                ]);
                break;

            case 'user_settings_save':
                if (!isLoggedIn()) jsonOut(false, '请先登录');
                $uid = (int)getUid();
                $wallpaper = (string)($_POST['wallpaper'] ?? '');
                // 允许空（默认）+ 内置 wallpaper-N + 管理员上传的 user_xxx
                if ($wallpaper !== '') {
                    if (!preg_match('/^(wallpaper-[1-9][0-9]*|user_[a-f0-9]{8,})$/', $wallpaper)) {
                        jsonOut(false, '壁纸参数无效');
                    }
                    // 双保险：检查文件真实存在于 wallpapers 目录
                    // 同时查主目录和备选目录，确保 upload 存到哪个 save 都能找到
                    $wpRoot = dirname(dirname(dirname(__DIR__)));
                    $primary = $wpRoot . '/public/admin/assets/wallpapers';
                    $fallback = $wpRoot . '/public/assets/wallpapers';
                    $targetFile = null;
                    $wallpaperDir = null;
                    foreach ([$primary, $fallback] as $dir) {
                        $candidate = $dir . '/' . $wallpaper . '.jpg';
                        if (is_file($candidate)) {
                            $targetFile = $candidate;
                            $wallpaperDir = $dir;
                            break;
                        }
                    }
                    if ($targetFile === null) jsonOut(false, '壁纸文件不存在，请刷新列表后重试');
                    // 防路径穿越双保险
                    $rp = realpath($targetFile);
                    if ($rp === false || !str_starts_with($rp, realpath($wallpaperDir) . DIRECTORY_SEPARATOR)) {
                        jsonOut(false, '非法路径');
                    }
                }
                dbQuery($db, "INSERT INTO user_settings(user_id, wallpaper, updated_at) VALUES(?,?,CURRENT_TIMESTAMP)
                    ON CONFLICT(user_id) DO UPDATE SET wallpaper=excluded.wallpaper, updated_at=CURRENT_TIMESTAMP", [$uid, $wallpaper]);
                jsonOut(true, '壁纸已保存', ['wallpaper' => $wallpaper]);
                break;

            // ---------- 首次登录引导（读配置 + 标记已看） ----------
            case 'user_guide_state':
                if (!isLoggedIn()) jsonOut(false, '请先登录');
                $uid = (int)getUid();
                $row = dbFetchOne($db, 'SELECT guide_seen FROM user_settings WHERE user_id=?', [$uid]);
                $steps = json_decode(appSettingGet('guide_steps', '[]'), true);
                if (!is_array($steps) || !$steps) {
                    $steps = [
                        ['title' => '在线刷题', 'content' => '按学科和学段选择题目，提交后自动判分，错题可回看解析。'],
                        ['title' => '资料中心', 'content' => '下载的 PDF 会自动带上「学境」水印与官网二维码，方便转发给同学。'],
                        ['title' => '开发者反馈', 'content' => '遇到题目错误或功能建议，直接在这里留言，开发者会回复你。'],
                    ];
                }
                jsonOut(true, '', [
                    'enabled'    => appSettingGet('guide_enabled', '1') === '1',
                    'steps'      => $steps,
                    'video_url'  => appSettingGet('guide_video_url', ''),
                    'seen'       => (int)($row['guide_seen'] ?? 0) === 1,
                ]);
                break;

            case 'user_guide_done':
                if (!isLoggedIn()) jsonOut(false, '请先登录');
                $uid = (int)getUid();
                dbQuery($db, "INSERT INTO user_settings(user_id, guide_seen, updated_at) VALUES(?,1,CURRENT_TIMESTAMP)
                    ON CONFLICT(user_id) DO UPDATE SET guide_seen=1, updated_at=CURRENT_TIMESTAMP", [$uid]);
                jsonOut(true, '已记录引导完成');
                break;

            // ---------- 引导配置（仅 root） ----------
            case 'admin_guide_get':
                requireRoot();
                $steps = json_decode(appSettingGet('guide_steps', '[]'), true);
                jsonOut(true, '', [
                    'enabled'   => appSettingGet('guide_enabled', '1') === '1',
                    'steps'     => is_array($steps) ? $steps : [],
                    'video_url' => appSettingGet('guide_video_url', ''),
                ]);
                break;

            case 'admin_guide_save':
                requireRoot();
                $enabled = ((string)($_POST['enabled'] ?? '1')) === '1' ? '1' : '0';
                $videoUrl = trim((string)($_POST['video_url'] ?? ''));
                if ($videoUrl !== '' && (!filter_var($videoUrl, FILTER_VALIDATE_URL) || !preg_match('#^https?://#i', $videoUrl))) {
                    jsonOut(false, '引导视频链接必须是 http/https 地址');
                }
                $rawSteps = $_POST['steps'] ?? '[]';
                $steps = is_array($rawSteps) ? $rawSteps : json_decode((string)$rawSteps, true);
                $clean = [];
                if (is_array($steps)) {
                    foreach ($steps as $step) {
                        $title = trim(strip_tags((string)($step['title'] ?? '')));
                        $content = trim(strip_tags((string)($step['content'] ?? '')));
                        if ($title === '' && $content === '') continue;
                        if (mb_strlen($title, 'UTF-8') > 40 || mb_strlen($content, 'UTF-8') > 200) jsonOut(false, '引导步骤标题最多 40 字、内容最多 200 字');
                        $clean[] = ['title' => $title, 'content' => $content];
                        if (count($clean) >= 5) break;
                    }
                }
                appSettingSet('guide_enabled', $enabled);
                appSettingSet('guide_steps', json_encode($clean, JSON_UNESCAPED_UNICODE));
                appSettingSet('guide_video_url', $videoUrl);
                log_admin_action('save_guide_config');
                jsonOut(true, '引导配置已保存');
                break;

        default:
            jsonOut(false, '未知操作');
    }
}

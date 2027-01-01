<?php
/**
 * 管理员用户与角色管理接口（从 20_action_router.php 拆出）
 *
 * 包含已移除危险操作的兼容占位；由分派入口委托给 adminAction($db, $action)。
 */

function adminUserActionHandles(string $action): bool {
    return in_array($action, [
        'admin_danger_challenge',
        'clear_users',
        'reset_db',
        'get_admin_panel',
        'approve_user',
        'reject_user',
        'toggle_user',
        'create_admin',
        'create_root',
        'admin_create_user',
        'grant_root',
        'revoke_root',
        'grant_content_admin',
        'revoke_content_admin',
        'make_admin',
        'delete_user',
    ], true);
}

function adminUserAction($db, string $action): void {
    switch ($action) {
            // ==================== 危险操作已移除 ====================
            case 'admin_danger_challenge':
            case 'clear_users':
            case 'reset_db':
                jsonOut(false, '功能已移除');
                break;

            // ==================== 管理员面板（不返回密码） ====================
            case 'get_admin_panel':
                requireRoot();
                $users = dbFetchAll($db, "SELECT id, username, email, role, is_initial_root, is_admin, is_approved, is_active, created_at, last_login FROM users ORDER BY id DESC");
                $users = array_map('formatUserTimestamps', $users);
                $userTotal = dbFetchOne($db, "SELECT count(*) as c FROM users")['c'];
                $activeTotal = dbFetchOne($db, "SELECT count(*) as c FROM users WHERE is_active=1")['c'];
                jsonOut(true, "", [
                    'users' => $users,
                    'stats' => ['user_count' => $userTotal, 'active_count' => $activeTotal, 'pending_count' => 0]
                ]);
                break;

            // ==================== 兼容旧客户端：注册审批已取消 ====================
            case 'approve_user':
                if (!isLoggedIn()) jsonOut(false, "请先登录");
                requireRoot();
                $uid = (int)$_POST['user_id'];
                dbQuery($db, "UPDATE users SET is_approved=1 WHERE id=?", [$uid]);
                jsonOut(true, "注册后无需审批，账号已保持可用");
                break;

            case 'reject_user':
                if (!isLoggedIn()) jsonOut(false, "请先登录");
                requireRoot();
                jsonOut(false, "注册审批已取消，请使用启用/禁用管理账号");
                break;

            // ==================== 启用/禁用用户 ====================
            case 'toggle_user':
                $operator = requireRoot();
                $uid = (int)($_POST['user_id'] ?? 0);
                $target = dbFetchOne($db, "SELECT id, username, role, is_initial_root, is_active FROM users WHERE id=?", [$uid]);
                if (!$target) jsonOut(false, '用户不存在');
                if ((int)$target['is_initial_root'] === 1) jsonOut(false, '初始 root 不可禁用');
                if ($target['role'] === 'root' && !isInitialRoot()) jsonOut(false, '只有初始 root 可以禁用其他 root');
                dbQuery($db, "UPDATE users SET is_active = CASE WHEN is_active=1 THEN 0 ELSE 1 END WHERE id=?", [$uid]);
                log_admin_action('toggle_user', $uid);
                jsonOut(true, "状态已更新");
                break;

            // ==================== 创建 root（仅初始 root） ====================
            case 'create_admin':
            case 'create_root':
                requireRoot();
                if (!isInitialRoot()) jsonOut(false, '仅初始 root 可以创建 root');
                $username = sanitizeInput($_POST['username'] ?? '');
                $email = sanitizeInput($_POST['email'] ?? '');
                $password = (string)($_POST['password'] ?? '');
                if ($username === '' || $email === '' || $password === '' || !validateEmail($email)) jsonOut(false, '创建信息无效');
                $passwordError = passwordPolicyError($password, $username, $email);
                if ($passwordError !== null) jsonOut(false, $passwordError);
                if (dbFetchOne($db, "SELECT id FROM users WHERE username=? OR email=?", [$username, $email])) jsonOut(false, '用户名或邮箱已存在');
                dbQuery($db, "INSERT INTO users(username,email,password,role,is_initial_root,is_admin,is_approved,is_active) VALUES(?,?,?,'root',0,1,1,1)", [$username, $email, encryptPassword($password)]);
                $newRootId = (int)$db->lastInsertRowID();
                createAuthorizationNotification($newRootId, 'root', '已创建为 root');
                log_admin_action('create_root', $newRootId);
                jsonOut(true, 'root 创建成功');
                break;

            // ==================== root 后台直接创建账号（普通用户/内容管理员/root） ====================
            case 'admin_create_user':
                $operator = requireRoot();
                $username = validateUsername((string)($_POST['username'] ?? ''));
                $email = sanitizeInput($_POST['email'] ?? '');
                $password = (string)($_POST['password'] ?? '');
                $role = (string)($_POST['role'] ?? 'user');
                if ($username === '' || $email === '' || $password === '') jsonOut(false, '请完整填写用户名、邮箱和初始密码');
                if (!validateEmail($email)) jsonOut(false, '邮箱格式不正确');
                $passwordError = passwordPolicyError($password, $username, $email);
                if ($passwordError !== null) jsonOut(false, $passwordError);
                if (!in_array($role, ['user', 'content_admin', 'root'], true)) jsonOut(false, '角色无效');
                if ($role === 'root' && !isInitialRoot()) jsonOut(false, '仅初始 root 可以创建 root 账号');
                if (dbFetchOne($db, "SELECT id FROM users WHERE username=? OR email=?", [$username, $email])) jsonOut(false, '用户名或邮箱已存在');
                $isAdmin = $role === 'user' ? 0 : 1;
                dbQuery($db, "INSERT INTO users(username,email,password,role,is_initial_root,is_admin,is_approved,is_active) VALUES(?,?,?,?,0,?,1,1)",
                    [$username, $email, encryptPassword($password), $role, $isAdmin]);
                $newId = (int)$db->lastInsertRowID();
                notifyUser($newId, 'account_created', '账号已创建', '管理员为你创建了学境账号，用户名为 ' . $username . '，请使用初始密码登录后及时修改。', $newId);
                log_admin_action('admin_create_user_' . $role, $newId);
                jsonOut(true, '账号创建成功', ['user_id' => $newId, 'username' => $username, 'role' => $role]);
                break;

            // ==================== 授权/撤销角色 ====================
            case 'grant_root':
                requireRoot();
                if (!isInitialRoot()) jsonOut(false, '仅初始 root 可以授权 root');
                $uid = (int)($_POST['user_id'] ?? 0);
                $target = dbFetchOne($db, "SELECT id, username, role FROM users WHERE id=?", [$uid]);
                if (!$target) jsonOut(false, '用户不存在');
                dbQuery($db, "UPDATE users SET role='root', is_admin=1 WHERE id=? AND is_initial_root=0", [$uid]);
                createAuthorizationNotification($uid, 'root', '已授予 root 权限');
                jsonOut(true, '已授予 root 权限');
                break;
            case 'revoke_root':
                requireRoot();
                if (!isInitialRoot()) jsonOut(false, '仅初始 root 可以撤销 root');
                $uid = (int)($_POST['user_id'] ?? 0);
                $target = dbFetchOne($db, "SELECT id, username, role, is_initial_root FROM users WHERE id=?", [$uid]);
                if (!$target) jsonOut(false, '用户不存在');
                if ((int)$target['is_initial_root'] === 1) jsonOut(false, '初始 root 不可撤销');
                dbQuery($db, "UPDATE users SET role='user', is_admin=0 WHERE id=?", [$uid]);
                createAuthorizationNotification($uid, 'root_revoked', 'root 权限已撤销');
                jsonOut(true, '已撤销 root 权限');
                break;
            case 'grant_content_admin':
                requireRoot();
                $uid = (int)($_POST['user_id'] ?? 0);
                $target = dbFetchOne($db, "SELECT id, username, role FROM users WHERE id=?", [$uid]);
                if (!$target) jsonOut(false, '用户不存在');
                if ($target['role'] === 'root') jsonOut(false, 'root 无需授予内容管理员权限');
                dbQuery($db, "UPDATE users SET role='content_admin', is_admin=0 WHERE id=?", [$uid]);
                createAuthorizationNotification($uid, 'content_admin', '已授予内容管理员权限');
                jsonOut(true, '已授予内容管理员权限');
                break;
            case 'revoke_content_admin':
                requireRoot();
                $uid = (int)($_POST['user_id'] ?? 0);
                $target = dbFetchOne($db, "SELECT id, username, role FROM users WHERE id=?", [$uid]);
                if (!$target) jsonOut(false, '用户不存在');
                dbQuery($db, "UPDATE users SET role='user', is_admin=0 WHERE id=? AND role='content_admin'", [$uid]);
                createAuthorizationNotification($uid, 'content_admin_revoked', '内容管理员权限已撤销');
                jsonOut(true, '已撤销内容管理员权限');
                break;

            // 兼容旧客户端：旧“设为管理员”不再允许绕过 root 授权规则。
            case 'make_admin':
                jsonOut(false, '请使用 root 授权功能');
                break;

            // ==================== 删除用户 ====================
            case 'delete_user':
                requireRoot();
                $uid = (int)($_POST['user_id'] ?? 0);
                $target = dbFetchOne($db, "SELECT id, username, role, is_initial_root FROM users WHERE id=?", [$uid]);
                if (!$target) jsonOut(false, '用户不存在');
                if ((int)$target['is_initial_root'] === 1) jsonOut(false, '初始 root 不可删除');
                if ($target['role'] === 'root' && !isInitialRoot()) jsonOut(false, '只有初始 root 可以删除其他 root');
                dbQuery($db, "DELETE FROM users WHERE id=?", [$uid]);
                log_admin_action('delete_user', $uid);
                jsonOut(true, "用户已删除");
                break;

        default:
            jsonOut(false, '未知操作');
    }
}

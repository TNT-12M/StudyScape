<?php

// ==================== CSRF验证（P0-A1：白名单收窄） ====================
// 登录前拿不到 token 的接口（login/register/captcha/check_session）+ 读接口（题库浏览/考试列表/刷题列表/资料列表）+ 首装专用 create_admin（内部再加首装保护）
$csrfBypass = [
    'login',
    'api_login',
    'register',
    'captcha',
    'check_session',
    'send_email_code',
    'lookup_reset_email',
    'reset_password',
    'question_stats',
    'get_subjects',
    'list_questions',
    'get_question',
    // B：考试/刷题读接口（P1 新增时自动免 CSRF，提前占位避免破坏顺序）
    'paper_list',
    'paper_get',
    // 自由组卷 / 疯狂刷题读接口（写操作仍需 CSRF）
    'paper_bank_list',
    'free_paper_list',
    'free_paper_get',
    'crazy_get',
    'attempt_list_mine',
    'attempt_get',
    'attempt_result',
    'practice_subjects',
    'practice_result',
    'feedback_list_mine',
    'feedback_thread',        // 只读：用户看自己的、root 看全部，内部已校验归属
    'user_settings_get',      // 只读：当前用户壁纸/引导状态
    'user_guide_state',       // 只读：引导弹窗配置与是否已看
    'admin_guide_get',        // 只读：引导配置，内部 requireRoot
    'notification_list',
    'notification_unread_count',
    // C：资料读接口
    'material_list',
    'material_category_list',
    'material_request_submit',
    'material_request_list_mine',
    'material_download',      // GET 直链，无法带 CSRF，另有一次性 token 鉴权
    // D：知识点学习读接口（提交作答 / 提交讲解仍走 CSRF）
    'knowledge_learning_overview',
    'knowledge_review_list',
    'knowledge_bookmark_list',
    'knowledge_note_list',
    'knowledge_filter_options',
    'knowledge_list',
    'knowledge_detail',
    'knowledge_wrong_questions',
    'wrong_book_list',
    'knowledge_explanation_list',
    'knowledge_my_explanations',
    // 首页公开概览（未登录即可调用）
    'public_overview',
    'record_visit',
    'admin_access_stats',
    // 签到（读状态 + 获取验证码；提交端在 checkin_submit 里走 CSRF）
    'checkin_status',
    'checkin_captcha',
    // 滑动验证码生成（登录/注册/找回密码 共用）
    'auth_captcha',
    // 安全监控读接口
    'security_scan_status',
    'security_ip_list',
    'security_ip_logs',     // 管理员查看单个 IP 的访问日志（读操作，权限在 action 内部校验）
    'security_scan_check',
    // 壁纸列表（登录即可读，用于个人资料页选壁纸；上传/删除走 CSRF）
    'admin_wallpaper_list',
    // 已移除的历史危险 action 直接返回“功能已移除”，不要求旧客户端提供 CSRF。
    'admin_danger_challenge',
    'clear_users',
    'reset_db',
    // 会员邮件确认：落地页可能未登录，token 本身即凭证（一次性、24h 过期）
    'member_confirm_preview',
    'member_confirm',
];

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (!in_array($action, $csrfBypass)) {
        $csrf_token = $_POST['csrf_token'] ?? '';
        if (!isset($_SESSION['csrf_token']) || !hash_equals($_SESSION['csrf_token'], $csrf_token)) {
            jsonOut(false, "CSRF验证失败");
        }
    }
}

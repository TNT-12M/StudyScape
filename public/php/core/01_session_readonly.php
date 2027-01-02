<?php
// ===================== 只读接口：尽早释放 PHP 会话锁 =====================
// 进入学境首屏会并发触发多个读接口；PHP 文件会话默认在 session_start() 时独占锁到脚本结束，
// 并发请求会在 session_start() 处依次排队。只读接口不需要回写会话数据，可在读完会话后立刻释放锁。
// 本文件必须在 02_session.php 之前加载（api.php 的 require 顺序）。
/**
 * 只读接口清单（session 只读）：处理器只读取 $_SESSION 里的 uid/角色，不写回任何会话数据。
 * 进入学境首屏会并发触发多个读接口，而 PHP 文件会话默认独占锁到脚本结束，会导致请求串行排队。
 * 分派到这些接口前调用 session_write_close() 立即释放会话锁，让并发请求真正并行，缩短进入等待。
 * 注意：任何会写入 $_SESSION 的 action（登录/注册/验证码/签到验证码/浏览计数/下载 token 等）都不能加入本清单。
 */
function sessionLockReleaseAction(string $action): bool {
    static $readOnly = [
        // 首屏：用户端布局 / 免责声明 / 新手引导 / 学习首页
        'public_overview', 'notification_list', 'notification_unread_count',
        'user_settings_get', 'user_guide_state',
        'platform_bootstrap', 'platform_consent_status', 'platform_vip_status',
        'platform_quota_status', 'platform_leaderboard', 'platform_points_logs',
        'platform_avatar_frames', 'platform_wallpaper_list', 'platform_activity_public',
        'platform_my_uploads', 'platform_question_filters', 'platform_practice_draft_get',
        // 社区私信未读 / 列表 / 帖子（community_detail 会写浏览计次，不在清单内）
        'community_pm_unread', 'community_pm_threads', 'community_pm_thread',
        'community_list', 'community_my', 'community_follow_list', 'community_user_profile',
        // 立体书进度读取
        'book_progress_get',
        // 早期内联只读动作（访问统计 / 站点图标 / 二维码图片）
        'record_visit', 'site_icon', 'qr_image',
        // 今日学习台只读聚合
        'study_today', 'study_report',
        // 游戏大厅 / 化学小岛读接口
        'game_island_bootstrap', 'game_island_daily_bootstrap', 'game_island_questions',
        'game_island_wrong_list', 'game_island_leaderboard', 'game_island_daily_leaderboard',
        'game_island_tower_leaderboard', 'game_island_cards_bootstrap', 'game_island_alchemy_bootstrap',
        'game_island_boss_bootstrap', 'game_island_boss_leaderboard', 'game_island_quests',
        'game_island_runs_active', 'game_island_realm_bootstrap', 'game_island_pull_history',
        'game_island_visit', 'game_pk_stats', 'game_pk_questions', 'game_pk_challenge_get',
    ];
    return in_array($action, $readOnly, true);
}

/** 只读接口在进入处理器前立刻释放 session 文件锁（会话数据仍可在本请求内读取） */
function releaseSessionLockForReadOnlyAction(string $action): void {
    if (session_status() === PHP_SESSION_ACTIVE && sessionLockReleaseAction($action)) {
        session_write_close();
    }
}

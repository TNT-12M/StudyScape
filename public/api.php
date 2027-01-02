<?php
/**
 * StudyScape API — 薄入口 (thin entry)
 *
 * 6000+ 行单体已按业务域拆分为 php/core/ + php/modules/。
 * 本文件仅保留 bootstrap + require 顺序。
 *
 * 架构:
 *   public/api.php           ← 本文件 (薄入口, 仅 bootstrap)
 *   public/php/core/*.php    ← 核心基础设施
 *   public/php/modules/*.php ← 业务模块
 *   public/vendor/Gregwar/   ← 第三方库 (Captcha, MIT)
 */

error_reporting(E_ALL);
ini_set('display_errors', 0);

// ===== 依赖序加载（单文件 PHP 是 parse-first-execute-later，多文件 require 是逐个 parse+execute）=====
// 每个模块开头都自带 <?php, 这里只负责 require 顺序。
// ★ 顶层代码调用的函数必须在更早的文件中已定义（无跨文件前向引用）。

require_once __DIR__ . '/php/core/00_bootstrap.php';         // autoloader (Gregwar/Captcha), display_errors=0
require_once __DIR__ . '/php/core/01_security_rates.php';    // 4 类漏桶速率检测器
require_once __DIR__ . '/php/core/01_session_readonly.php';  // 只读接口清单：会话锁尽早释放
require_once __DIR__ . '/php/core/02_session.php';           // session_start()
require_once __DIR__ . '/php/core/04_config_and_auth.php';   // loadPasswordKey, encryptPassword, smtpConfigPath
require_once __DIR__ . '/php/core/05_db_schema.php';         // TOP: new SQLite3 + CREATE TABLE (needs loadPasswordKey ✅)
require_once __DIR__ . '/php/core/12_user_and_db.php';       // dbQuery/dbFetchAll/dbFetchOne + 用户辅助
require_once __DIR__ . '/php/core/15_member.php';            // 会员激活码：加解密 / 会员状态 / 站点URL
require_once __DIR__ . '/php/core/03_security_scan.php';     // triggerSecurityScan (定义函数, 06 顶层会调)
require_once __DIR__ . '/php/core/06_db_utils.php';          // TOP: schema migrations + @triggerSecurityScan(false) (需要 03 先加载 ✅)
require_once __DIR__ . '/php/core/07_captcha.php';           // createCaptcha
require_once __DIR__ . '/php/core/10_json_and_sanitize.php'; // jsonOut, sanitizeInput, validate*
require_once __DIR__ . '/php/core/08_site_and_ocr.php';     // site stats + OCR bridge (lazy, uses dbQuery)
require_once __DIR__ . '/php/core/09_inline_actions.php';    // TOP: record_visit/captcha (needs jsonOut ✅)
require_once __DIR__ . '/php/core/11_auth.php';              // isLoggedIn / requireAdmin (lazy)
require_once __DIR__ . '/php/core/13_csrf.php';              // CSRF bypass + 校验 (lazy)
require_once __DIR__ . '/php/core/14_quality_check.php';    // 题库质量质检 (qualityScanQuestion, bulkScan, trash, restore)
require_once __DIR__ . '/php/core/16_platform.php';         // 平台运营底座：配置/积分/VIP/限额/统计/审核
require_once __DIR__ . '/php/core/17_courses.php';          // 课程系统：课程/课时/进度/关联
require_once __DIR__ . '/php/core/18_community.php';        // 问答社区：帖子/回复/点赞/举报/图片
require_once __DIR__ . '/php/core/19_games.php';            // 站内小游戏：进度/打卡/榜单
require_once __DIR__ . '/php/core/22_books.php';            // 学科工具书：立体书云端进度表与清洗
require_once __DIR__ . '/php/core/20_ai.php';               // AI 答疑：迁移/配置/Responses API 流式客户端
require_once __DIR__ . '/php/core/21_router_helpers.php';  // 路由辅助：存储桥/解压/验证码/目录检查
require_once __DIR__ . '/php/core/22_island_plus_catalog.php'; // 化学小岛 3.0：元素/羁绊/领主/炼金配方纯数据目录

// ===== 业务模块 =====
require_once __DIR__ . '/php/modules/21_import_helpers.php'; // importExtractQuestions, pcvl*, examB*
require_once __DIR__ . '/php/modules/23_free_paper_helpers.php'; // 自由组卷 / 疯狂刷题辅助函数
require_once __DIR__ . '/php/modules/23_question_api.php';    // 外部题库 API + root 密钥管理
require_once __DIR__ . '/php/modules/24_ai_actions.php';     // AI 答疑 actions
require_once __DIR__ . '/php/modules/25_platform_user_actions.php';  // 平台运营 · 用户端
require_once __DIR__ . '/php/modules/26_platform_admin_actions.php'; // 平台运营 · 管理端
require_once __DIR__ . '/php/modules/27_course_actions.php';         // 课程系统 · 用户端 + 管理端
require_once __DIR__ . '/php/modules/28_community_actions.php';      // 问答社区 · 用户端 + 管理端
require_once __DIR__ . '/php/modules/29_game_actions.php';           // 站内小游戏 · 化学星球
require_once __DIR__ . '/php/modules/40_island_plus_actions.php';      // 化学小岛 3.0：权威战局/祈愿/炼金/领主/互访
require_once __DIR__ . '/php/modules/42_island_realm_actions.php';   // 化学小岛第 11 轮：元素秘境 3D 晶洞共鸣
require_once __DIR__ . '/php/modules/30_auth_actions.php';          // 认证与公开会话接口
require_once __DIR__ . '/php/modules/31_member_actions.php';         // 会员激活码与签到接口
require_once __DIR__ . '/php/modules/32_user_actions.php';           // 用户资料/反馈/通知/设置接口
require_once __DIR__ . '/php/modules/33_site_actions.php';           // 站点管理/作文素材/安全监控接口
require_once __DIR__ . '/php/modules/34_ocr_actions.php';           // 题库质检与 OCR 批次接口
require_once __DIR__ . '/php/modules/35_admin_actions.php';          // 管理员用户与角色管理接口
require_once __DIR__ . '/php/modules/36_question_actions.php';       // 题库管理与导入接口
require_once __DIR__ . '/php/modules/37_practice_actions.php';       // 组卷、考试与自由刷题接口
require_once __DIR__ . '/php/modules/38_material_actions.php';       // 资料中心、下载与需求接口
require_once __DIR__ . '/php/modules/39_study_actions.php';          // 今日学习台 · study_*（只读聚合）
require_once __DIR__ . '/php/modules/41_book_actions.php';           // 学科工具书 · book_*（立体书进度云同步）
require_once __DIR__ . '/php/modules/41_free_paper_actions.php';      // 自由组卷 / 疯狂刷题接口
require_once __DIR__ . '/php/modules/43_lab_recordings.php';          // 蛋仔实验室录像上传 / HTTP 下载（微信导出兜底）

// 登录用户活跃时间（在线人数统计，60 秒限频）
if (isLoggedIn()) touchUserPresence();
require_once __DIR__ . '/php/modules/22_knowledge_actions.php'; // 知识点学习 / 真人讲解 handlers
require_once __DIR__ . '/php/modules/20_action_router.php';  // TOP: switch (needs EVERYTHING above ✅)
require_once __DIR__ . '/php/modules/00_fallback.php';       // fallback (needs jsonOut ✅)

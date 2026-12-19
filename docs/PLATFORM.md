# 平台运营底座（积分 / VIP / 限额 / 统计 / 审核）

> 对应《StudyScape 需求分析与开发排期（v2）》的 M0 + M1 与「年前 MVP」。
> 代码位置：`public/php/core/16_platform.php`、`public/php/modules/25_platform_user_actions.php`、`public/php/modules/26_platform_admin_actions.php`。

## 1. 设计原则

- **所有数值都是配置**：价格、兑换比例、限额、活动开关、签到奖励、贡献积分全部存 `app_settings`（键前缀 `platform.`），后台可改，代码里不硬编码。
- **积分只走流水**：任何积分增减都调用 `platformPointChange()`，同时更新 `users.points` 并写 `point_logs`（含余额、来源、操作人）。历史余额在迁移时结转成一条 `migration` 流水。
- **VIP 复用会员字段**：`users.is_member` + `users.member_until` 是唯一到期依据；`vip_logs` 记录发放/收回/兑换。支付未接入，VIP 只来自后台发放、积分兑换、签到奖励、活动奖励。
- **限额默认不拦截**：`platform.quota_enabled=0` 时全量放行；开启后按北京时间自然日计数，管理员与（可配置）VIP 豁免。
- **审核先落队列**：题目投稿进 `audit_items`，审核通过后才写入 `qdb.questions`；资料/壁纸沿用各自表的 `audit_status` / `status`，并同步一份到审核队列。
- **不改既有 action 的语义**：平台接口统一走 `platform_*` / `admin_platform_*` 命名空间，在 `20_action_router.php` 的 `switch` 之前分发；对既有接口只做少量钩子（限额、积分流水、筛选参数）。

## 2. 数据模型

| 表 / 字段 | 用途 |
| --- | --- |
| `point_logs` | 积分流水：`delta`、`balance_after`、`reason`、`source`、`ref_type/ref_id`、`operator_id` |
| `vip_logs` | VIP 流水：`delta_days`、`expires_at`、`source`、`operator_id`、`note` |
| `user_daily_quota` | 每人每日 `practice_count` / `download_count`（主键 `user_id + quota_date`） |
| `stats_daily` | 日聚合指标（`metric`、`value`），如 `practice_started`、`material_downloaded`、`points_awarded` |
| `audit_items` | 统一审核队列：`entity_type`、`entity_id`、`submitter_id`、`payload`、`status`、`review_note` |
| `user_wallpapers` | 用户壁纸投稿：待审文件在 `data/StudyScape/wallpapers_pending/`，通过后移入 `public/admin/assets/wallpapers/` |
| `avatar_frames` / `user_avatar_frames` | 头像框定义（CSS 描边/光晕）、拥有与佩戴 |
| `activities` / `activity_rewards` | 活动配置与奖励发放记录 |
| `tags` / `question_tags` | 知识点/题型标签 |
| `textbook_units` | 教材版本 / 册 / 单元 / 章节分类树 |
| `practice_drafts` | 刷题草稿（按 attempt 保存） |
| `material_access_logs` | VIP 资料免费份数的计数与追溯 |
| `users.identity_type / avatar_frame / vip_source / vip_granted_at` | 身份选择、当前头像框、VIP 来源 |
| `questions.created_by / audit_status / audit_by / reject_reason / remark / frequency / textbook_version / textbook_unit / textbook_chapter` | 上传人、审核、备注、考频、教材单元 |
| `materials.access_level / remark / source_note / audit_status / audit_by / reject_reason` | 免费/VIP、备注、来源登记、审核 |

迁移在 `16_platform.php` 里以 `_runOnce($db, 22, ...)` 执行一次；所有加列都先判断表与列是否存在，全新安装与老库升级都幂等。

## 3. 配置键（`app_settings`）

| 键 | 默认 | 说明 |
| --- | --- | --- |
| `platform.vip_enabled` / `platform.points_enabled` | 1 | VIP / 积分功能开关 |
| `platform.quota_enabled` | 0 | **限额总开关**（后台一键启停） |
| `platform.quota_practice_daily` / `platform.quota_download_daily` | 100 / 10 | 每日刷题 / 下载上限 |
| `platform.quota_free_downloads` | 1 | 普通用户免费下载 VIP 资料的份数 |
| `platform.free_download_mode` | daily | 免费份数按 `daily` 或 `total` 计 |
| `platform.quota_practice_mode` | start | 刷题计数口径：`start` 开始作答 / `submit` 提交成功 |
| `platform.quota_vip_exempt` | 1 | VIP 是否豁免每日限额（刷题与下载） |
| `platform.vip_month_price` / `platform.vip_year_price` | 5 / 49.9 | 展示价格（支付未接入） |
| `platform.vip_points_per_day` / `platform.vip_exchange_max_days` | 100 / 30 | 积分兑换比例与单次上限 |
| `platform.vip_checkin_days` / `platform.vip_checkin_streak` | 14 / 30 | 连续签到奖励天数与周期 |
| `platform.vip_effective_mode` / `platform.vip_unified_start` | relative / 空 | VIP 生效模型：相对到期或统一生效日（待定项，两种都预留） |
| `platform.disclaimer_version` | v1 | 免责声明版本；改版本会让用户重新确认 |
| `platform.vip_level_thresholds` | 0,30,180,365 | 按剩余天数划分 VIP 等级 |
| `platform.vip_benefits` | 内置 10 项 | 权益清单 JSON（`title/desc/enabled`） |
| `platform.activity_enabled` | 0 | 一周岁活动总开关 |
| `platform.wallpaper_mask_opacity` | 0.18 | 壁纸上的内容遮罩透明度 |
| `platform.wallpaper_max_size_mb` | 2 | 壁纸投稿大小上限 |
| `platform.identity_options` | 学生,教师,家长 | 注册/个人中心的身份选项 |
| `platform.contribution_question_points` / `_material_points` / `_feedback_points` | 2 / 5 / 5 | 贡献值与反馈奖励积分 |
| `platform.disclaimer_text` / `platform.intro_text` | 内置 | 免责声明与新用户介绍文案 |

## 4. 接口

### 用户端（`platform_*`）

| action | 方法 | 说明 |
| --- | --- | --- |
| `platform_bootstrap` | GET | 一次返回配置、用户快照（ID/积分/VIP/身份/头像框）、限额、壁纸目录 |
| `platform_points_logs` | GET | 我的积分明细（分页） |
| `platform_leaderboard` | GET | `type=points|contribution` 排行榜 |
| `platform_vip_status` | GET | VIP 状态、头像框、兑换配置、权益 |
| `platform_vip_redeem` | POST | 积分兑换 VIP（`days`），失败自动退积分 |
| `platform_avatar_frames` / `_wear` / `_buy` | GET/POST | 头像框列表、佩戴、兑换 |
| `platform_identity_save` | POST | 保存身份选择 |
| `platform_quota_status` | GET | 今日刷题/下载额度 |
| `platform_wallpaper_list` / `_select` / `_submit` | GET/POST | 壁纸目录、选择、投稿（multipart） |
| `platform_activity_public` | GET | 活动配置与我的奖励 |
| `platform_my_uploads` / `platform_question_upload` | GET/POST | 我的上传记录、题目投稿 |
| `platform_practice_autosave` / `_draft_get` / `_summary` | GET/POST | 刷题草稿保存/恢复、完成页汇总 |
| `platform_question_filters` | GET | 难度/标签/教材单元筛选选项 |
| `platform_similar_questions` | GET | 举一反三：按教材单元/难度/标签匹配相似题 |
| `platform_consent_status` / `platform_consent_agree` | GET/POST | 免责声明版本与同意留痕 |

### 管理端（`admin_platform_*`，读接口 `requireAdmin`，写接口 `requireRoot`）

- 配置：`admin_platform_settings_get` / `_save`、`admin_platform_quota_toggle`
- 用户：`admin_platform_users`、`admin_platform_points_adjust` / `_logs`、`admin_platform_vip_grant` / `_revoke` / `_logs`、`admin_platform_quality_reward`
- 限额：`admin_platform_quota_user_exempt`（用户级豁免）、`admin_platform_quota_logs`（拦截/豁免日志）
- 壁纸：`admin_platform_wallpaper_list`、`admin_platform_wallpaper_review`
- 活动：`admin_platform_activity_list` / `_save` / `_reward`
- 统计：`admin_platform_stats`（`days=7|30|90`）
- 审核：`admin_platform_audit_list` / `_review`（题目上传通过后入库；壁纸审核仅 root）
- 题库元数据：`admin_platform_question_meta_get` / `_save`、`admin_platform_tag_list` / `_save` / `_delete`、`admin_platform_textbook_unit_list` / `_save` / `_delete`
- 资料元数据：`admin_platform_material_meta_save`
- 刷题分析：`admin_platform_practice_list`

## 5. 权限与可见性

- 普通用户只能看到自己的积分、VIP、草稿与上传记录；`platform_*` 接口都校验登录与归属。
- 题目上传人、资料上传人只在 root 的审核列表里返回（需求 #1）。
- 壁纸审核、配置、积分/VIP 发放、活动奖励只允许 root；内容管理员可使用审核中心与题目标注，社区管理（帖子/回复审核、举报、禁言、置顶）只允许 root。
- 后台配置保存使用白名单，未知键直接忽略；数值有上下限；头像框 CSS 禁止 `url()`、`expression` 等注入。

## 6. 本地验证

```bash
# PHP 语法
php -l public/php/core/16_platform.php

# 前端构建
cd vue-naive-admin && npm run build

# 后端接口端到端（需要本地 PHP server 8099 + 初始化后的测试库）
pwsh -File ../_gh/ss/platform-e2e.ps1
# 普通用户限额 / VIP 资料免费份数（先跑 create-test-user.php 重置测试用户状态）
php ../_gh/ss/create-test-user.php .
pwsh -File ../_gh/ss/quota-e2e.ps1
```

`_gh/ss/php-platform-seed.php` 负责按 `api.php` 的加载序初始化一个测试库；`_gh/ss/platform-e2e.ps1` 覆盖登录、积分/VIP、头像框、题目投稿审核、刷题草稿/提交/汇总、排行榜、看板与配置保存；`_gh/ss/quota-e2e.ps1` 用普通用户验证限额拦截、VIP 资料免费份数、下载额度耗尽与 root 豁免。

## 7. 本期未做（与排期文档一致）

- 在线支付、订单/核销、备案、分成：项目部确认暂缓。
- 课程系统（#10）与课程联动练习（#4）已实现，见 [COURSES.md](COURSES.md)；课程内容（视频/图文/题目）仍需运营生产。
- 问答社区/答疑（#12/#29）已按负责人要求启用，见 [COMMUNITY.md](COMMUNITY.md)；游戏化（#27）、3D 电子书（#24）、AI 辅助（#30）仍按文档暂不做。
- 性能专项（#17）：需要生产环境基线数据。

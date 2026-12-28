# 问答社区

> 需求文档的 #12 发问题/回复 与 #29 答疑（QQ 空间风格）在 2026-12-05 被项目部暂缓；
> 本次由负责人要求重新启动。实现保留文档要求的「先审后发 + 举报 + 封禁（禁言）」底线。

## 1. 能力

- **板块**：学习问答（qa）、经验分享（share）、资料互助（materials）、校园闲聊（chat）。
- **帖子**：标题、正文（纯文本，保留换行）、标签、最多 4 张图片、板块、置顶/精选、浏览/点赞/回复计数。
- **回复**：一层楼中楼（`parent_id`），显示「回复 @某人」，最多 1 张图片。
- **点赞**：帖子与回复都可点赞，唯一约束防重复。
- **关注 / 粉丝**：用户主页可关注、查看粉丝与关注列表；信息流支持「只看关注」。
- **私信**：两人会话（自动复用同一会话）、未读计数、会话列表、已读标记、屏蔽后不可发送。
- **入口**：私信并入问答社区（社区页头部入口），侧栏不再单列；未读轮询随社区页加载。
- **屏蔽**：互相屏蔽的用户不能关注/私信，被屏蔽者的帖子不会出现在我的信息流。
- **个人主页**：头像、VIP/角色标识、简介、帖子数/粉丝/关注、最近帖子；简介可在个人资料页编辑。
- **举报**：原因分类 + 补充说明；同一用户对同一目标只能有一条未处理举报。
- **先审后发**：普通用户的新帖/回复为 `pending`，管理员与 root 直接 `approved`；作者能看到自己的待审内容，其他人看不到。
- **管理**：内容审核（通过/驳回/隐藏）、举报处理（驳回/已处理/隐藏目标/删除目标）、禁言（0-365 天）、置顶/精选、社区数据概览。
- **通知**：审核结果、帖子收到回复、举报处理结果、禁言/解禁都会发站内通知。

## 2. 数据模型（迁移 v30）

| 表 | 关键字段 |
| --- | --- |
| `community_posts` | `user_id/board/title/content/tags/status/review_note/reviewer_id/is_pinned/is_featured/view_count/like_count/comment_count/last_activity_at` |
| `community_comments` | `post_id/user_id/parent_id/content/status/review_note/like_count` |
| `community_likes` | `(user_id, target_type, target_id)` 主键 |
| `community_reports` | `reporter_id/target_type/target_id/reason/detail/status/resolution_note/handled_by`；未处理举报有部分唯一索引 |
| `community_media` | `access_token/stored_name/user_id/post_id/comment_id/width/height` |
| `users.community_muted_until` | 社区禁言到期时间（UTC） |
| `community_follows` | `(follower_id, following_id)` 主键，关注关系 |
| `community_blocks` | `(blocker_id, blocked_id)` 主键，屏蔽关系 |
| `community_pm_threads` | `user_low/user_high` 唯一，两人会话与最后消息时间 |
| `community_pm_messages` | `thread_id/sender_id/recipient_id/content/is_read/read_at`，双方各自软删除标记 |
| `users.bio` | 个人简介（200 字） |

图片存放在 `data/StudyScape/community_media/`（不在 Web 根），只能通过 `community_image&token=` 鉴权读取：
已通过帖子/回复的图片对所有登录用户可见；待审内容只有作者与管理员可见。上传统一用 GD 重新解码、缩放并重编码为 JPEG，丢弃 EXIF。

## 3. 接口

### 用户端（`community_*`）

| action | 方法 | 说明 |
| --- | --- | --- |
| `community_list` | GET | 板块/排序/搜索/分页；含我的待审内容 |
| `community_detail` | GET | 帖子、回复、图片、点赞状态；浏览数每会话每小时最多 +1 |
| `community_post_create` / `_delete` | POST | 发帖 / 删除自己的帖子 |
| `community_comment_create` / `_delete` | POST | 回复 / 删除自己的回复 |
| `community_like` | POST | 点赞/取消（事务内维护计数） |
| `community_report` | POST | 举报 |
| `community_my` | GET | 我的帖子与回复及审核状态 |
| `community_media_upload` | POST | 上传图片（multipart，≤3MB） |
| `community_image` | GET | 鉴权输出图片 |
| `community_user_profile` | GET | 用户主页（资料/统计/关注关系/屏蔽状态/最近帖子） |
| `community_follow` / `community_block` / `community_bio_save` | POST | 关注、屏蔽、保存简介 |
| `community_follow_list` | GET | 粉丝或关注列表 |
| `community_pm_threads` / `community_pm_thread` / `community_pm_unread` | GET | 会话列表、会话详情（自动已读）、未读数 |
| `community_pm_send` | POST | 发送私信（无会话时自动创建） |

### 管理端（`admin_community_*`，`requireAdmin`）

`admin_community_list`、`admin_community_review`、`admin_community_reports`、`admin_community_report_handle`、`admin_community_mute`、`admin_community_post_set`、`admin_community_stats`。

## 4. 安全与内容治理

- 所有写接口强制 POST（CSRF 全局校验）；读接口 GET。
- 内容按纯文本存储与 `{{ }}` 转义输出，前端不使用 `v-html`；图片单独走随机 token。
- 全部 SQL 参数化；表名/排序字段来自白名单。
- 频率限制：发帖 3/分钟、10/天；回复 10/分钟、80/天；图片 20/天；举报 10/天。
- 审核状态用条件更新抢占，避免两个管理员重复处理；点赞用写事务维护计数，不会出现负数。
- 管理员可禁言，严重违规仍可通过用户管理停用账号。

## 5. 验证

`_gh/ss/community-e2e.ps1`（本地 PHP server 8099）：板块返回、图片上传、root 发帖、详情、回复计数、点赞/取消、举报与重复举报、后台举报处理、普通用户待审帖与可见性、待审图片权限、待审回复不计楼层、审核通过后计数与公开、禁言/解禁、社区统计。当前全部通过。

`_gh/ss/social-e2e.ps1`：用户主页、关注/粉丝、屏蔽后禁止关注与私信、私信会话复用、未读清零、双方消息、简介保存与展示、关注流、屏蔽后关注流过滤。当前 21/21 通过。

## 6. 已知边界

- 内容审核是人工的；没有自动敏感词/图片识别。
- 楼中楼只支持一层；更深的引用会平铺显示「回复 @」。
- 私信是两人会话，没有群聊、消息撤回/删除 UI；后台不审阅私信内容（有屏蔽功能）。
- 后台社区管理（帖子/回复审核、举报处理、禁言、置顶/精选）仅 root 可用，内容管理员不再拥有这些权限。
- 没有独立的黑名单管理页（在用户主页直接屏蔽/取消）。
- 图片 token 未绑定时只对上传者/管理员可见；长期未使用的孤儿图片需要后续清理任务。

## 7. 冷启动内容包

新部署或演示库可能缺少社区初始内容。仓库提供纯文本种子包与幂等导入脚本：

- 内容包：`data/seed/community-content.json`（4 板块 28 篇主题帖、52 条楼中楼回复、8 条关注、3 组私信及点赞明细，内容涵盖学科答疑、平台玩法攻略、资料互助与社区交流）。
- 脚本：`tools/seed_community_content.py`，仅标准库依赖：

```bash
python tools/seed_community_content.py --db public/exam.db --dry-run   # 预览
python tools/seed_community_content.py --db public/exam.db             # 导入（approved）
python tools/seed_community_content.py --db public/exam.db --status pending  # 导入待审演示
```

导入脚本自建 `community_seed_items` 幂等标记表，不改动应用迁移与业务表结构；按 `username` 复用现有用户，缺失时创建不可登录的锁定作者账号，已存在用户仅补空昵称/简介；点赞明细与计数一致。重复执行自动跳过已导入项，目标行被删除时清理标记后重导。

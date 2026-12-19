# 问答社区

> 需求文档的 #12 发问题/回复 与 #29 答疑（QQ 空间风格）在 2026-12-05 被项目部暂缓；
> 本次由负责人要求重新启动。实现保留文档要求的「先审后发 + 举报 + 封禁（禁言）」底线。

## 1. 能力

- **板块**：学习问答（qa）、经验分享（share）、资料互助（materials）、校园闲聊（chat）。
- **帖子**：标题、正文（纯文本，保留换行）、标签、最多 4 张图片、板块、置顶/精选、浏览/点赞/回复计数。
- **回复**：一层楼中楼（`parent_id`），显示「回复 @某人」，最多 1 张图片。
- **点赞**：帖子与回复都可点赞，唯一约束防重复。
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

## 6. 已知边界

- 内容审核是人工的；没有自动敏感词/图片识别。
- 楼中楼只支持一层；更深的引用会平铺显示「回复 @」。
- 未做用户主页、关注、私信、草稿箱。
- 图片 token 未绑定时只对上传者/管理员可见；长期未使用的孤儿图片需要后续清理任务。

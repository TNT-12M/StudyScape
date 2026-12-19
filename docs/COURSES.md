# 课程系统

> 对应《StudyScape 需求分析与开发排期（v2）》#10 课程系统与 #4 课程联动练习。
> 代码：`public/php/core/17_courses.php`、`public/php/modules/27_course_actions.php`；
> 前端：`vue-naive-admin/src/views/user/courses/`、`vue-naive-admin/src/views/admin/courses/`。

## 1. 能力

- **课程**：主题、简介、学科、学段、年级、封面、标签、免费 / VIP、试看课时数、草稿 / 发布 / 归档、排序。
- **课时**：标题、简介、单元分组、图文内容（HTML 过滤）、视频、关联资料、时长、排序、草稿 / 发布。
- **学习体验**：视频从上次位置续播，进度按课时保存；课时页可直接下载关联资料。
- **学习进度**：每用户每课时一行，记录学习中 / 已完成、观看秒数、最后位置、完成时间。
- **课后练习**：课时关联题目，用户从课时页一键开始练习；复用自由刷题的 attempt / 判分 / 自评 / 错题本流程。
- **知识点映射**：课程关联知识点，详情页可直接跳到知识点学习。
- **访问控制**：免费课程所有人可看；VIP 课程对非 VIP 只开放前 N 个试看课时（N 可配置），管理后台可预览全部。
- **学习入口**：用户端「课程中心」列表 + 课程详情（目录、播放器、图文、进度、课后练习）；后台「课程管理」含课时编辑与学习进度查看。

## 2. 数据模型（迁移 v23）

| 表 | 关键字段 |
| --- | --- |
| `courses` | `title/summary/description/subject/education_level/grade/cover/theme/tags/access_level/trial_lessons/status/sort_order/created_by/published_at` |
| `lessons` | `course_id/title/summary/content_html/video_token/duration_minutes/sort_order/status` |
| `lesson_progress` | `user_id/course_id/lesson_id/status/watched_seconds/last_position/completed_at`，`UNIQUE(user_id, lesson_id)` |
| `lesson_question_links` | `lesson_id/question_id/sort_order` |
| `lesson_material_links` | `lesson_id/material_id/sort_order`（资料中心文件） |
| `course_knowledge_links` | `course_id/knowledge_point_id/sort_order` |

## 3. 视频存储与播放

课程视频复用知识点媒体的存储与鉴权播放：

1. 管理端通过 `knowledge_upload_media`（`purpose=course`，需 `knowledge_manage` 权限）上传，返回 `token`（32 位 hex）与转码任务 ID。
2. 课时保存 `video_token`。
3. 用户打开课时时，`course_lesson` 用 `knowledgeMediaTicketSign()` 生成带 `exp/sig` 的播放地址，交给前端 `HybridVideoPlayer`（支持 MP4 Range 与 HLS）。
4. `/api.php?action=knowledge_media` 在输出前校验票据与可见性：`courseMediaVisible()` 只放行「已发布课程 + 已发布课时 + 试看/VIP 权限」的视频，锁定课时的 token 无法签票或播放。

## 4. 接口

### 用户端（`course_*`）

| action | 说明 |
| --- | --- |
| `course_list` | 已发布课程列表（学科/学段/关键词，含我的进度） |
| `course_detail` | 课程详情 + 目录 + 试看标记 + 知识点 |
| `course_lesson` | 课时内容、签名播放地址、上下课时、进度 |
| `course_progress_save` | 保存观看位置 / 标记完成 |
| `course_practice_start` | 用课后练习题目创建 practice attempt（受每日限额约束） |
| `course_my_learning` | 我的学习记录 |

### 管理端（`admin_course_*`，`knowledge_manage` 权限）

`admin_course_list/get/save/delete`、`admin_course_lesson_save/delete`、`admin_course_progress_list`。
彻底删除仅 root；默认「归档」。

## 5. 验证

`_gh/ss/course-e2e.ps1`（本地 PHP server 8099）覆盖：创建 VIP 课程与两课时、视频关联、后台读取关联题目、用户端列表/详情、试看与锁定、视频签票权限、进度保存、课后练习 attempt、我的学习、后台进度汇总。当前结果 **20/20 通过**。

## 6. 已知边界

- 课程内容（视频/图文/题目）需要运营生产；系统只提供承载与权限。
- 转码产物是新的媒体 token；若要把 HLS 版本挂到课时，需在课时里填转码后 `output_token`。
- 课程学习本身不计入每日刷题限额，只有「课后练习」开始作答时计入。

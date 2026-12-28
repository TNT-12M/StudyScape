# 站内小游戏

> 需求来源：负责人要求在 StudyScape 内开发两款衍生小游戏。
> 入口：用户端侧栏「学习小游戏」→ `/app/games`。

## 1. 做题 PK 擂台赛（HTML）

- 文件：`vue-naive-admin/public/games/pk-arena.html`，单文件、零依赖，构建后复制到 `dist/games/pk-arena.html`。
- 站内页面：`/app/games/pk`（`views/user/games/pk.vue`，iframe 嵌入，可新窗口打开）。
- 玩法：双人同屏，Q/P 抢答，抢到后 5 秒内作答；答对 +10，答错 −5；默认 10 回合，可切 5/15 回合与 15/25/40 秒。
- 题库：HTML 顶部的 `QUESTIONS` 数组，每题：
  ```js
  { subject: '化学', difficulty: 1, content: '题干', options: ['A', 'B', 'C', 'D'], answer: 0, explanation: '解析' }
  ```
  留空时使用内置示例题。父页面也可 `iframe.contentWindow.SS_PK.setQuestions([...])` 注入。
- 框架已含：抢答锁、倒计时、按键（Q/P、1-4、A-D）、计分、连胜展示、音效（WebAudio 合成）、结算页、移动端布局。
- 趣味机制：连对额外加分（最高 +10）、答错后对手 3 秒补答（+5）、最后 3 秒倒计时提示音、得分弹跳动画、赛后逐题回顾。
- 本地偏好：昵称、回合数、每题时间、音效开关会记在浏览器里，下次打开自动恢复。
- 站内 PK 页可从 StudyScape 题库按学科/学段/难度取单选题（`game_pk_questions`）；取题响应不含答案，浏览器通过短期会话调用 `game_pk_answer` 判题，比赛结束后再由 `game_pk_finish` 返回已作答题目的答案与解析。也可切回内置示例题。
- 待填：更多题型（多选/填空）与结果上报。
- 内置题库：`QUESTIONS` 数组已预置 50 道多学科题（化学/物理/数学/生物/语文/历史/英语，难度 1-3），站内题库模式仍是首选。

## 2. 化学小岛（Vue + 后端进度）

参考「化学小岛」式学习岛：把化学主题串成岛屿关卡，进度实时保存，每天打卡参与榜单。

- 页面：`views/user/games/chemistry-island.vue`
- 后端：`public/php/core/19_games.php`（迁移 v32）、`public/php/modules/29_game_actions.php`
- 数据：
  - `game_progress(user_id, game_key, node_key, level, status, score, best_score, attempts, cleared_at)`，唯一键 `(user_id, game_key, node_key, level)`
  - `game_checkins(user_id, game_key, checkin_date, points_awarded)`，唯一键保证一天一次
- 六个节点（元素森林、周期表灯塔、反应峡谷、实验码头、摩尔海滩、原子山峰），每站 3 关；上一站至少通关 1 关才解锁下一站。
- 题目配置：双通道。优先从 StudyScape 题库后端取题（`game_island_questions` 按站点主题关键词过滤 + 难度分层随机抽取，答案不下发、服务端 `game_island_answer` 判题，防作弊）；题库不可用时降级本地 `NODE_QUESTIONS` 题池（18 关共 110 题，每关随机抽 6 题）。
- 玩法细节：每局 3 颗爱心，答错扣 1 颗；连对显示 combo；关卡按成绩给星（60/80/100 → 1/2/3 星），结算页有最高连对与逐题回顾。
- 实时进度：每答一题就调用 `game_island_save_progress`（状态 `playing`），结算时按得分 ≥60 记为 `cleared`；`best_score` 只升不降。
- 打卡：每天一次，奖励积分来自 `platform.island_checkin_points`（默认 5），写入 `point_logs`。
- 榜单：按通关关卡数 → 最好成绩之和 → 打卡次数排序，返回前 20 与我的排名。
- 成就：登岛第一步、三星旅人、半岛之主、满星岛主、连续打卡 3/7 天、高分探索者，全部由现有进度实时计算，不额外存状态。
- 打卡日历：近 14 天逐日标记，今日高亮。
- 今日推荐：自动定位第一个未通关的已解锁关卡，一键跳转。
- 接口：`game_island_bootstrap`、`game_island_leaderboard`、`game_pk_questions`（GET），`game_island_save_progress`、`game_island_checkin`、`game_pk_answer`、`game_pk_finish`（POST）。

## 3. 验证

`_gh/ss/games-e2e.ps1`（本地 PHP server 8099）：初始化、成就与打卡日历、解锁规则、保存进度、最好成绩不回退、按成绩给星、今日推荐、榜单、打卡发积分、重复打卡拒绝、GET 写操作拒绝、第二关通关、PK 题库取题与答案下标。当前 21/21 通过。

## 4. 已知边界

- 目前都是单机/本地玩法，没有实时对战房间、匹配或 WebSocket；题库 PK 由服务端会话判题，但本地示例题仍在浏览器端判定。
- 化学小岛题目是前端配置；后续可迁到后端题库并按知识点自动取题。
- PK 擂台赛没有服务端计分；服务端题库答案不会随取题响应下发，但本地示例题仍不具备防作弊能力。
- 补答/连击等规则在前端判定，刷新页面会丢当前局；小岛中途退出会保留已答进度但不会保留当前题目。
- 小岛榜单是站内全站榜，暂未做赛季/班级维度。

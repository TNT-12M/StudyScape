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
- 对战模式（`SS_PK.setMode`）：`local` 双人同屏、`ai` 人机对战、`challenge` 好友挑战。
- 人机对战：AI 按难度（简单/普通/困难）在 `AI_LEVELS` 配置抢答延迟与正确率，自动抢答并作答；AI 抢答期间人类不能代答。
- 好友挑战：站内页把当前题目、回合数、每题时间、挑战者昵称与得分打包进 `?challenge=` 链接（URL-safe base64）；好友打开后走同一套题，P2 显示挑战者的影子分数，赛后对比双方得分，可再生成自己的挑战链接。
- 分享链接由 vue-router 解析生成，Hash 路由下形如 `/StudyScape/#/app/games/pk?challenge=...`，好友可直接打开。
- 题库取题：`game_pk_questions`（GET，需登录；按学段/科目/难度抽单选题，后端把 `correct_answer` 映射成选项下标）。
- 待填：真实题目、可能的分学科题库与结果上报。

## 2. 化学星球（Vue + 后端进度）

参考「化学星球」式学习地图：把化学主题串成星球关卡，进度实时保存，每天打卡参与榜单。

- 页面：`views/user/games/chemistry-island.vue`
- 后端：`public/php/core/19_games.php`（迁移 v32）、`public/php/modules/29_game_actions.php`
- 数据：
  - `game_progress(user_id, game_key, node_key, level, status, score, best_score, attempts, cleared_at)`，唯一键 `(user_id, game_key, node_key, level)`
  - `game_checkins(user_id, game_key, checkin_date, points_awarded)`，唯一键保证一天一次
- 六个节点（元素森林、周期表灯塔、反应峡谷、实验码头、摩尔海滩、原子山峰），每站 3 关；上一站至少通关 1 关才解锁下一站。
- 题目配置：`chemistry-island.vue` 里的 `NODE_QUESTIONS`，key 为 `节点key:关卡`，目前演示「元素森林」第 1 关，其余填入即自动启用。
- 实时进度：每答一题就调用 `game_island_save_progress`（状态 `playing`），结算时按得分 ≥60 记为 `cleared`；`best_score` 只升不降。
- 打卡：每天一次，奖励积分来自 `platform.island_checkin_points`（默认 5），写入 `point_logs`。
- 榜单：按通关关卡数 → 最好成绩之和 → 打卡次数排序，返回前 20 与我的排名。
- 接口：`game_island_bootstrap`、`game_island_leaderboard`（GET），`game_island_save_progress`、`game_island_checkin`（POST）。

## 3. 验证

`_gh/ss/games-e2e.ps1`（本地 PHP server 8099）：初始化、解锁规则、保存进度、最好成绩不回退、榜单、打卡发积分、重复打卡拒绝、GET 写操作拒绝、第二关通关。当前 15/15 通过。

## 4. 已知边界

- 目前都是单机/本地玩法，没有实时对战房间、匹配或 WebSocket。
- 好友挑战的题目与分数都编码在链接里，没有服务端房间与实时同步；链接过长时请减少题数。
- 化学星球题目是前端配置；后续可迁到后端题库并按知识点自动取题。
- PK 擂台赛没有服务端计分与防作弊；适合课堂同屏或娱乐。
- 星球榜单是站内全站榜，暂未做赛季/班级维度。

# 站内小游戏

> 需求来源：负责人要求在 StudyScape 内开发两款衍生小游戏。
> 入口：用户端侧栏「学习小游戏」→ `/app/games`。

## 1. 做题 PK 擂台赛（HTML）

- 文件：`vue-naive-admin/public/games/pk-arena.html`（单文件、零依赖，构建后复制到 `dist/games/pk-arena.html`）＋ 分学科精选题库 `games/pk-questions/*.json`（9 个分片 + `manifest.json`，共 6000 题，同步至 `dist/games/pk-questions/`）。
- 站内页面：`/app/games/pk`（`views/user/games/pk.vue`，iframe 嵌入，可新窗口打开）。
- 玩法：双人同屏，Q/P 抢答，抢到后 5 秒内作答；答对 +10，答错 −5；默认 10 回合，可切 5/15 回合与 15/25/40 秒。
- 题库：HTML 顶部的 `BUILTIN_QUESTIONS`（别名 `QUESTIONS`）为 176 道离线兜底，启动时异步加载 `pk-questions/manifest.json` 指向的 9 个学科分片，合并为 **6000 道 PK 精选题**（加载失败自动降级内置题；父页面 `SS_PK.setQuestions([...])` 注入时通过 `SS_PK_EXTERNAL` 阻止覆盖）。每题格式：
  ```js
  { subject: '化学', education_level: 'senior', difficulty: 1, content: '题干', options: ['A', 'B', 'C', 'D'], answer: 0, explanation: '解析（可空）' }
  ```
  筛选流水线 `tools/build_pk_bank.py`（校验 `tools/verify_pk_bank.py`）从 12 万题库按质量标记、审核状态、4 选项、答案映射、解析去来源元信息、HTML/图片/LaTeX 排除、歧义选项排除、精确＋3-gram Jaccard 近似去重（0.75）、学科/学段/难度/答案位置均衡抽样产出；1762 题附真实解析，其余为无解析但结构完整的优质题。
- 框架已含：抢答锁、倒计时、按键（Q/P、1-4、A-D）、计分、连胜展示、音效（WebAudio 合成）、结算页、移动端布局。
- 玩法扩展：四种模式（双人同屏 / 人机对战 / 好友挑战 / 60 秒限时冲刺）；学科/学段/难度筛选与本站题库类别对齐，均支持**多选自由组合**（学科由本站科目接口动态同步，学段初中/高中、难度基础/中等/困难沿用本站选项；`manifest.json` 内含 `taxonomy`，父页面亦可通过 `SS_PK.setTaxonomy()` 注入实时科目，通过 `SS_PK.setQuestions(items, { filters, taxonomy })` 同步外层已选条件），支持「随机混合 / 由易到难」组卷与一局内不重复抽题；每 5 回合触发「⚡ 双倍回合」；每局道具「🔍 排除两项 ×2」「🔄 换题 ×1（与后续未出同难度题交换，服务端会话题库同样适用）」「⏱ 加时 3 秒 ×1」「❄️ 冻结对手 ×1」；抢答 250ms 防连点；每题答错扣 3 秒、连击加分；结算展示待巩固题数、S/A/B/C 评级与本地最佳战绩（`localStorage`）。题库题同样可用「🔍 排除两项」：前端只有 `question_id` 时通过 `ss-pk-power` 请父页面调 `game_pk_power`，由服务端按会话确定性排除两个错误选项（与 `game_island_power` 共用 `gameSessionEliminate`）。
- 趣味机制：连对额外加分（最高 +10）、答错后对手 3 秒补答（+5）、最后 3 秒倒计时提示音、得分弹跳动画、赛后逐题回顾。
- 本地偏好：昵称、回合数、每题时间、音效开关会记在浏览器里，下次打开自动恢复。
- 抽题规则：双人/人机/冲刺模式每局先洗牌整个题池再取本局题目，一局内不重复；「由易到难」按 3:4:3 抽取基础/中等/困难并依次排列；好友挑战按发起时的同一套题与顺序作答，答错直接揭晓（单人打影子分，没有对手补答）。
- 站内 PK 页可从 StudyScape 题库按学科/学段/难度**多选自由组合**取单选题（`pk.vue` 外层的学段/科目/难度均为多选，科目动态取自本站 `subjects` 接口；`game_pk_questions` 支持 `subjects[]` / `education_levels[]` / `difficulties[]` 数组、逗号分隔与 JSON 数组，并兼容旧单值参数 `subject` / `education_level` / `difficulty`，空值代表该维度全部；服务端同样执行 `quality='good'`、无 HTML、`is_html=0`、题干/选项长度与图题/歧义选项过滤，并剥离「来源：…数据集」伪解析）；取题响应不含答案，浏览器通过短期会话调用 `game_pk_answer` 判题，比赛结束后再由 `game_pk_finish` 返回已作答题目的答案与解析。`game_pk_answer` 仅在答对或进入补答（本题结果已确定）时回传 `answer` 与 `explanation`，首答答错不返回；前端据此在揭晓时高亮正确答案并在回顾中展示解析。冲刺模式同样支持题库题（服务端判题，`attempt=0`）。也可切回内置示例题。
- 题库会话续期：题库题对局结束时 iframe 的 `ss-pk-end` 带上 `usesServer`，`pk.vue` 在后台按当前筛选再取一组新题并换新会话（`SS_PK.setQuestions(items, { start: false })` 只换题源、不打断结算页），点「再来一局」即可继续用题库题；取题失败时自动退回内置题库。`game_pk_questions` 只清理过期会话，不会踢掉同一用户正在进行的化学小岛关卡会话。
- 结果上报与榜单：每局结束 iframe 通过 `ss-pk-end` 把模式、双方得分、回合数、评级与结果回传父页面，`pk.vue` 调用 `game_pk_result_submit` 写入 `game_pk_results`（迁移 v47）；`game_pk_stats` 返回个人战绩（场次/胜平负/最高分/均分/冲刺最佳/最近 10 局）与全站 PK 榜（最高分 → 胜场 → 场次）。页面下方展示「我的 PK 战绩」与「PK 排行榜」。
- 题库题好友挑战：`pk.vue` 复制挑战链接时若前端题目没有答案（题库题），改为把当前判题会话 `session` 交给 `game_pk_challenge_create`，服务端从会话快照还原题干/选项/答案生成挑战（答案不经过浏览器；会话仍保留给当前对局）。他人会话或空会话会被拒绝。
- 好友挑战回执：打开短链挑战时 `game_pk_challenge_get` 额外返回 `stats`（已挑战人数、全场最高分、我的最佳、我的名次）；挑战结束后 `pk.vue` 调 `game_pk_challenge_submit` 写入 `game_pk_challenge_results`（迁移 v48），页面顶部展示「已有 X 人挑战 · 最高 Y 分」「我的最佳 X 分 · 第 N 名」以及本次是否超过发起人。人数按去重用户计数，名次按每位挑战者的历史最佳分排名；过期挑战的旧回执在下次生成挑战链接时顺带清理。
- 周榜切换：「PK 排行榜」与「我的 PK 战绩」支持「总榜 / 本周」切换（`game_pk_stats?range=week`），本周榜只统计近 7 天（`created_at` 在 7×24 小时内）的对局。
- 擂台成就：`gamePkAchievements` 由 `game_pk_results` 与 `game_pk_challenge_results` 实时计算（初登擂台 / 首胜 / 常胜将军 10 胜 / S 级选手 / 疾风答题 冲刺 ≥100 分 / 挑战达人 3 次好友挑战），随 `game_pk_stats` 与 `game_pk_result_submit` 返回，`pk.vue` 底部「擂台成就」卡展示。
- 待填：更多题型（多选/填空）。
- 内置题库：`BUILTIN_QUESTIONS` 兜底 176 道（每道附解析），异步加载的 PK 精选题库共 6000 道（九大学科各 666–667 道；初中 843 / 高中 5157；难度 1/2/3 分别 1027/3099/1874；正确答案 A/B/C/D 分别 1617/1547/1517/1319；真实解析 1762 道）。站内题库模式（服务端权威判题）仍是登录用户的首选。

## 2. 化学小岛（Vue + 后端进度）

参考「化学小岛」式学习岛：把化学主题串成岛屿关卡，进度实时保存，每天打卡参与榜单。

- 页面：`views/user/games/chemistry-island.vue`
- 后端：`public/php/core/19_games.php`（迁移 v32）、`public/php/modules/29_game_actions.php`
- 数据：
  - `game_progress(user_id, game_key, node_key, level, status, score, best_score, attempts, cleared_at)`，唯一键 `(user_id, game_key, node_key, level)`
  - `game_checkins(user_id, game_key, checkin_date, points_awarded)`，唯一键保证一天一次
  - `game_island_daily(user_id, challenge_date, score, best_score, attempts, points_awarded)`（迁移 v46），唯一键 `(user_id, challenge_date)`，记录每日岛主试炼成绩与达标积分
  - `game_pk_results(user_id, mode, score, opponent_score, rounds, seconds, result, grade)`（迁移 v47），记录每局 PK 结果，支撑个人战绩与全站 PK 榜
  - `game_pk_challenge_results(challenge_token, user_id, score, created_at)`（迁移 v48），记录好友挑战的每次回执成绩，支撑挑战人数/最高分/我的名次统计
  - `game_island_wrong_book(user_id, content_key, payload, created_at, updated_at)`（迁移 v49），唯一键 `(user_id, content_key)`（`content_key = md5(题干)`），存错题本条目 JSON（题干/选项/答案/解析/来源站点/关卡），每人最多保留最近 200 题
- 六个节点（元素森林、周期表灯塔、反应峡谷、实验码头、摩尔海滩、原子山峰），每站 3 关；上一站至少通关 1 关才解锁下一站。
- 题目配置：双通道。优先从 StudyScape 题库后端取题（`game_island_questions` 按站点主题关键词过滤 + 难度分层随机抽取，答案不下发、服务端 `game_island_answer` 判题，防作弊）；题库不可用时降级本地 `NODE_QUESTIONS` 题池（18 关共 **4014 题**，每关 24～1121 题，题干全局唯一、逐题附解析；第 20 轮由 328 题扩充 +3686 题，新增确定性生成器 `tools/gen_chem_island_bank.py` 与 `tools/chem_island_data.py`，按六大站点主题系统出题（元素符号/物质分类/化合价与化学式、周期表结构与周期律、反应类型/配平/质量守恒/氧化还原/活动性、实验操作/气体制备/除杂提纯/误差分析、物质的量与浓度计算、原子结构与同位素），答案由数据表计算校验、干扰项取真实易错值），并附 `data/seed/island-questions/chem-island.json`（4014 题，`bulk_import.py` 兼容种子，解析末尾带站点考点标签，便于服务端按站点关键词命中）。题库取题在拿到题目后才打开答题弹窗（按钮显示 loading），不会先闪一屏空题。
- 服务端判题闭环：`game_island_answer` 在判题后回传 `answer` 与 `explanation`（本题已判过分且不可再答，回传不构成泄露），前端回填到题目上，选项正确项高亮、解析展示、逐题回顾与本地错题本收录对题库题同样生效；**判题接口幂等**：同一题重复提交（如网络抖动导致重试）不报错也不改判，直接回放上次结果并带 `replayed: true`（PK 的 `game_pk_answer` 同理；PK 首答答错的重试仍不返回答案，避免向补答方泄题）。前端在判题失败时不扣心、不计分、不进错题本，保留本次选择并给出「重试判题」。
- 玩法扩展：
  - **每日岛主试炼**：按北京时间日期种子从本地题池中确定性抽取 5 道跨站题，全天题目固定；达标 60 分奖励 `platform.island_daily_points`（默认 10）积分，每日只发一次，并统计连续达标天数。`game_island_bootstrap` 返回当日 `daily` 摘要，`game_island_daily_leaderboard` 提供试炼榜（连续达标天数 → 累计达标天数 → 最好成绩），前端每日试炼卡内可打开「🏆 试炼榜」。
  - **闯关道具**：每关「🔍 排除两项 ×2」「🛡️ 护心盾 ×1（抵消一次答错扣心）」「⏭️ 换一题 ×1（从本站未用题中替换）」；每日试炼为排除两项 ×1 / 护心盾 ×1 / 换一题 ×1。护心盾需点击激活（顶部显示「生效中」），下一次答错不扣爱心；排除两项对题库题走 `game_island_power`，由服务端按「会话 + 题号」确定性给出两个错误选项（重复调用结果一致，不能穷举答案），本地题仍在前端计算。
  - **站点知识速览**：`NODE_TIPS` 为六站各配一段考点提示，闯关前展示。
  - **错题重练（本机缓存 + 云端同步）**：关卡、每日试炼中答错的题自动收进错题本（浏览器 `localStorage` 键 `ss-island-wrong-v1` 作缓存，按题干去重，记录来源站点与关卡），同时写入账号云端（`game_island_wrong_add`，单次最多 50 题）；首页「📕 错题重练 · 云端同步错题本」卡片可开始重练（一次最多 20 题，可用排除两项 ×2 / 护心盾 ×1，不可换题），重练答对即自动移出并同步删除，也支持一键清空（同时清云端）。进入页面时 `syncWrong()` 取云端列表与本机合并（并集，最多 200 题），把仅本机有的错题分批补传；未登录或离线时保持本机错题本可用。
- 玩法细节：每局 3 颗爱心，答错扣 1 颗；连对显示 combo；关卡按成绩给星（60/80/100 → 1/2/3 星），结算页有最高连对与逐题回顾。
- 实时进度：每答一题就调用 `game_island_save_progress`（状态 `playing`，`completed=0` 心跳），结算时按得分 ≥60 记为 `cleared` 并传 `completed=1`；`attempts` 只在该参数为 1 时 +1（旧客户端未传时退化为「通关时 +1」的兼容口径），`best_score` 只升不降。结算保存失败时结算页提供「重试保存」按钮。
- 打卡：每天一次，奖励积分来自 `platform.island_checkin_points`（默认 5），写入 `point_logs`。
- 榜单：按通关关卡数 → 最好成绩之和 → 打卡次数排序，返回前 20 与我的排名；支持「总榜 / 本周」切换（`game_island_leaderboard?range=week`，本周榜只统计近 7 天内的通关进度与打卡记录）。
- 成就：登岛第一步、三星旅人、半岛之主、满星岛主、连续打卡 3/7 天、高分探索者，全部由现有进度实时计算，不额外存状态。
- 打卡日历：近 14 天逐日标记，今日高亮。
- 今日推荐：自动定位第一个未通关的已解锁关卡，一键跳转。
- 接口：`game_island_bootstrap`、`game_island_leaderboard`（支持 `range=all|week`）、`game_island_daily_bootstrap`、`game_island_daily_leaderboard`、`game_island_questions`、`game_island_wrong_list`、`game_pk_questions`、`game_pk_stats`（支持 `range=all|week`，返回 `achievements`）、`game_pk_challenge_get`（GET），`game_island_save_progress`、`game_island_checkin`、`game_island_daily_submit`、`game_island_answer`、`game_island_power`、`game_island_wrong_add`、`game_island_wrong_remove`、`game_island_wrong_clear`、`game_pk_result_submit`（返回 `achievements`）、`game_pk_answer`、`game_pk_power`、`game_pk_finish`、`game_pk_challenge_create`（支持 `payload.session`）、`game_pk_challenge_submit`（POST）。
- 榜单与性能：`gameIslandDailyLeaderboard` 的连续达标天数改为 `gameIslandDailyStreaks` 一次查询批量计算（原为每位上榜用户各查一次）；榜单内部上限提升到 1000 名（接口层 `limit` 仍限制 50），100 名之后也能拿到真实名次；小岛页面 `load()` 在总榜下直接复用 `bootstrap` 的榜单与名次，不再重复请求 `game_island_leaderboard`。

### 第 7 轮：整体体验与操作细节

- **PK 暂停/继续**：对局中（抢答 / 作答 / 补答 / 冲刺）按 `Esc` 或点工具栏「⏸ 暂停」进入暂停：阶段置 `paused`，停止计时与 AI 调度，`#pauseOverlay` 遮罩盖住整块舞台（题目不可见，防暂停偷看），选项与抢答按钮禁用；再按 `Esc` 或点「▶ 继续」按剩余毫秒恢复倒计时并重新调度 AI（`buzzing → scheduleAiBuzz`；AI 抢到后的作答/补答 → `scheduleAiAnswer`）。切到其他标签页/最小化时 `visibilitychange` 自动暂停并显示「页面切出已自动暂停」。揭晓、结算、判题中、道具请求中不可暂停；重新开局/切换模式自动收起遮罩。
- **PK 选项与键盘**：选项字母扩到 A–H（前后端一致，最多 8 项），数字键 1–8 / 字母 A–H 按本题实际选项数生效；`#flash` 为 `role="status" aria-live="polite"` 状态区；道具按钮触控高度 ≥40px；音效按钮带 `aria-pressed`。注入题源（`setQuestions`）后仍可在当前题源内多选筛选学科/学段/难度（按 `question_id` 判题，本地筛选不破坏服务端会话答案映射）。
- **答案隔离与串局防护**：运行时把题库题判题结果只写入本局 `state.answerCache`（key 为会话内 `question_id`），不再写回题目对象（`getQuestions()` / `buildChallenge()` / `window.SS_PK_QUESTIONS` 均不带题库答案）；`setQuestions` 深拷贝传入的题目与选项；`buildChallenge` 只导出原生带答案且无 `question_id` 的内置题，题库题一律由父页面走 `payload.session` 服务端快照。`state.runId` 在 `startGame` / `setMode` 递增，异步判题、结算回顾与 2.2 秒揭晓倒计时在 await 后校验 runId，重开/换模式后上一局的迟到响应被丢弃。同一道题库题在同一局再次出现（回合数大于题池）时直接用本局缓存本地判，不再请求服务端重复判题。
- **冲刺结算**：60 秒内把题池答空时由 `nextRound` 直接进入 `endSprint`（此前会误调 `endGame` 落到双人结算屏）。
- **小岛判题状态机**：`quiz.answered`（已选）与 `quiz.judged`（已判分）分离；服务端判题失败时 `judgeFailed=true`，不扣爱心/不计分/不进错题本，显示「重试判题」按钮，重试复用后端幂等回放。`nextQuestion` 仅在 `judged` 且未结算时可前进，连点不会跳题；`finishQuiz`/`persistQuizResult` 有防重入锁。答题弹窗顶部显示本局通过线所需答对题数（`ceil(总题数×0.6)`）。
- **小岛键盘与音效**：弹窗打开且未结算时数字 1–8 / A–H 选选项（跳过已排除项）、已判分后 Enter 进入下一题；标题栏「🔊/🔇」按钮切换音效并持久化到 `localStorage['ss-island-sound']`。
- **小岛错题本**：清空按钮改为 `n-popconfirm` 二次确认（同时清本机与云端）；同步状态（同步中 / 离线时已存本机）显示在错题卡说明下方；错题同步失败保持本机可用。
- **游戏大厅快速开始**：顶部按钮直达「今日岛主试炼」（`/app/games/chemistry-island?daily=1`）、「继续闯关」（`?node=KEY&level=N`，取 `bootstrap.recommendation`）、「60 秒冲刺」（`/app/games/pk?mode=sprint`）、「重练 N 道错题」（`?review=1`）。小岛页面在首屏数据加载后按 query 自动开局（`applyRouteStart`，只执行一次；不改写 URL，避免 route.fullPath 作为 key 触发重挂）；PK 页面 `?mode=local|ai|sprint` 直达对应模式（好友挑战链接 `?c=` 优先）。
- **PK 页面体验**：`pk.vue` 仅接受本页 iframe（`event.source === iframe.contentWindow`）发来的 `ss-pk-*` 消息；好友挑战数据到达与 iframe `load` 乱序时任一方就绪后 `applyChallengeIfReady()` 幂等应用一次，挑战不再丢失；`refreshBankForNext`、`loadFromBank`、`loadSubjects`、`loadStats` 增加请求序号防旧响应覆盖；对局结束自动续取新会话时若用户切换了题源/示例题，迟到响应不再覆盖当前银行；提示文案补充快捷键与暂停说明。
- **整体体验**：`router.scrollBehavior` 支持 `savedPosition`（浏览器前进/后退恢复滚动位置，同路径不重置）；用户端布局新增「跳到主要内容」skip link（`@click.prevent` 聚焦 `#user-main-content`，不改 hash 路由）与滚动超过 600px 显示的「回到顶部」按钮（移动端上移避开底部 tab 栏，尊重 `prefers-reduced-motion`）；桌面通知 popover 改为受控 `desktopNotifyShow`，点击通知跳转与任意路由切换后自动收起；每次路由切换与每小时轮询都刷新私信未读（带序号防旧响应覆盖）。

### 第 8 轮：游戏板块大更新（PK 短码分享 / 小岛 2.0 建模与岛屿建设）

- **PK 好友挑战短码**：`game_pk_challenge_create` 改为生成 8 位 base62 短码（`ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789`，去掉易混的 0/O/1/I/l，冲突自动重试，最多 5 次），链接形如 `#/app/games/pk?c=Ab3xK9pQ`；题目/答案/配置全部只存服务端 `game_pk_challenges`，URL 不含题目与答案。`game_pk_challenge_get` / `game_pk_challenge_submit` 同时接受 8 位短码与旧 24 位十六进制 token（`gamePkChallengeTokenValid`），旧版 `?challenge=` 内嵌题目长链在 `pk.vue` 仍可解码打开（仅兼容读取，不再生成）。`game_pk_challenge_get` 返回 `expires_at`，PK 页面顶部显示截止时间；复制成功后页面展示短链全文与字符数并提供「再复制」。`game_pk_challenge_create` 返回 `code_length: 8`。
- **小岛 2.0 建模（WebGL 实时三维 + SVG 回退）**：组件分三层——`components/IslandScene.vue`（包装器：默认渲染 3D，浏览器不支持 WebGL 或 three 加载失败时自动回退 `IslandSceneSvg.vue`）、`components/IslandScene3D.vue`（three.js WebGL 三维场景，通过动态 `import('three')` 按需分包，只在进入小岛且可用时加载）、`components/IslandSceneSvg.vue`（原有纯 SVG 等距场景，作为降级方案保留）。
  - **地形与材质**：多层值噪声（fbm）高度场 + 不规则海岸线 + 山峰隆起 + 各站点平缓台地（平滑过渡，无陡直柱面），230×230 区域 340×340 网格细分，顶点按高度/坡度/噪声着色（湿沙→干沙→草地→岩壁→雪线，**雪只积在平缓高处，陡坡露岩**），叠加颗粒噪声贴图与土壤色斑；InstancedMesh 散布约 2200 株草簇、220 朵野花、海岸礁石。
  - **海面与天光**：自定义 GLSL 海面着色器（四重正弦波顶点起伏 + 有限差分法线 + 菲涅尔天空反射 + 太阳高光 + 随海岸轮廓推进的贴岸泡沫带 + 夜间水色）；天穹渐变穹顶、太阳光盘、夜星点云、漂移云朵、扑翼海鸟、环岛航行帆船与浮标、远处带椰树的岛礁。
  - **建筑细节（全部真实 3D 几何体）**：元素森林（石碑拱门+铭牌贴图、悬浮旋转元素水晶、松/阔混交林、灌木、蘑菇）；周期表灯塔（八角石基座、红白条纹塔身贴图、瞭望栏杆、玻璃灯室与自发光灯芯、穹顶、**渐变衰减旋转光束**、守塔小屋、H/O/C/Na/Cl/Fe 元素石牌）；反应峡谷（两岸错落岩壁、发光反应池、玻璃反应塔与上升气泡、**跨谷木拱桥与弧形扶手**、水晶簇、烟团）；实验码头（海面木栈道、桩柱、灯柱、实验室小屋、玻璃烧瓶试剂、木桶木箱、**曲面鼓风帆系泊帆船**）；摩尔海滩（弯曲分节树干椰树与弧形羽叶、红白条纹遮阳伞、沙滩椅、冲浪板、MOLE BAR 吧台、篝火火光、贝壳）；原子山峰（八角观景平台、不规则岩峰配峰与雪冠、山坡岩石、**三轨电子公转原子雕塑**、天文望远镜）；中央研究基地（石台广场、圆柱主楼、穹顶、门廊立柱、**旋转雷达罩与闪烁信标**、窗户夜景自发光、路灯，Lv2 太阳能板、Lv3 旗帜、Lv4 副穹顶、Lv5 金色星环）。
  - **性能与交互**：按材质做静态几何合批（`mergeGeometries`，动态部件不合并）+ InstancedMesh 控制 draw call；PCF 阴影贴图（2048）、ACES 色调映射、`Timer` 时钟；支持鼠标/触摸拖动旋转、滚轮缩放、点击模型直接选站（射线拾取，点击位移 <6px 才判定为点击以区分拖拽）、3D 投影标签（视野内夹紧 + 防重叠，含星级/Lv 徽标）、选中站点地面金色光环与光柱、平滑镜头预设（全景/俯瞰/近景）与环绕巡航；`night` 属性平滑过渡昼夜光照与灯火。
  - **无障碍与降级**：WebGL 画布本身不支持键盘焦点，地图下方提供原生 `<button>` 站点快速选择条（含基地与漂流瓶，带 `aria-pressed` 与 `aria-label`），键盘 Enter/Space 可切换站点；窄屏自动调宽水平视场角（水平 FOV ≥ 62°）避免左右裁切，高度压缩到 380px；WebGL 不可用或 three 动态加载失败时 emit `fallback` 自动切换到 SVG 场景，不白屏。
- **小岛建设玩法（星尘经济）**：迁移 v52 新增 `game_island_state`（星尘、研究基地等级、每日漂流瓶日期）与 `game_island_buildings`（6 站等级与上次收取时间）。
  - 星尘来源：首次通关任意关卡 +10（同一关重复通关不再发）；每日打卡 +5；每日试炼首次达标 +15；每日漂流瓶随机 6–12（每日一次，北京时间切日）；站点挂机产出（可收取，最多累计 24 小时）。
  - 站点建筑：首次通关该站任意一关自动建成 Lv1（免费，并 +10 星尘）；Lv1 产出 2 星尘/时，升 Lv2 花 30 星尘 → 5/时，升 Lv3 再花 60 → 10/时，Lv3 满级。未建成站点不能升级、不能收取。
  - 研究基地 Lv1–Lv5：Lv2 需 40、Lv3 需 80、Lv4 需 150、Lv5 需 260 星尘；每升一级全岛站点星尘产出 +10%（如 Lv2 时 10/时 → 11/时），可累计上限同步放大。基地等级也改变 SVG 基地外观。
  - 新接口：`game_island_build_upgrade`（POST，`target=base|<node_key>`，校验建成/满级/星尘足够并原子扣费）、`game_island_harvest`（POST，`node_key`，按距上次收取的秒数 × 产出 × 基地加成向下取整，封顶 24 小时产量）、`game_island_gift`（POST，每日漂流瓶）。`game_island_bootstrap` 返回 `build`（dust/base_level/base_max_level/base_next_cost/bonus_percent/gift_available/gift_min/gift_max/buildings{level,rate,cap,pending,next_cost,built}/total_level）；`game_island_save_progress` / `game_island_checkin` / `game_island_daily_submit` 回包带 `dust_awarded` 与最新 `build`。
  - 老用户兼容：历史已通关站点在首次进入时自动建成 Lv1，按历史通关关卡数一次性补发 10 星尘/关（仅首次建立 `game_island_state` 时），新用户为 0。
- **元素图鉴与建设面板**：小岛页面新增「🏗️ 岛屿建设」卡片（基地升级、各站 Lv/产出速率/待收/上限/升级按钮、收取按钮、未建成提示）与「📖 元素图鉴」卡片（6 站 × 3 关 = 18 格，按已通关数点亮，已点亮显示站点图标）；地图下方图例实时显示星尘/基地等级与加成/岛屿总等级/图鉴进度/漂流瓶状态；顶部标题区新增星尘与基地等级标签；首次通关与每日试炼回包里的 `dust_awarded` 会显示在成功提示中。
- **游戏大厅**：文案更新，说明 8 位短码挑战链接与星尘建设玩法。

### 第 9 轮：化学小岛 3.0「元素觉醒」（元素战队与祈愿 · 炼金工坊 · 领主讨伐 · 好友串门）

> 借鉴市面成熟玩法并全部做化学学科化改造：宝可梦/原神式的元素收集与出战羁绊、多邻国/抽卡游戏式的每日免费祈愿与保底、Little Alchemy（小小炼金术）式的多级配方合成、世界 Boss 讨伐、动森/卡通农场式的好友小岛互访与祝福。

- **服务端权威战局与真实星级**（迁移 v53）：新增 `game_progress.stars`（按历史 best_score 回填）与小岛专属 `game_island_runs`（题目/作答/爱心/护盾/道具次数/连击/伤害全部服务端记录）。`game_island_questions` 支持 `mode=level|daily|boss`：关卡默认 5 题（答对 3/4/5 题 = 60/80/100 分 = 1★/2★/3★，星级阈值恰好可达）；站点主题改为多关键词 OR 过滤并按真实题目 id/题干去重；每日试炼改为按北京时间日期确定性抽题库题，全服同题且答案只在服务端。`game_island_answer` / `game_island_power` 升级为服务端权威判题与道具校验（排除两项/护心盾/换一题均由服务端记录次数、幂等、换题保持题号不变；旧 PK 会话 token 兼容保留），并返回连击反应名（连对 2「酸碱中和」/3「剧烈燃烧」/4「电光石火」/5「链式反应」/7「雷霆万钧」/10「核聚变爆发」）。`game_island_settle` 按服务端战局结算并幂等落库：关卡首通 +10✦ +5✨ 且自动建成站点 Lv1，每提升 1 星 +5✦ +3✨（重玩升星有奖、满星后不重复发）；每日试炼首达 +积分 +15✦ +5✨ 且同一天不重复发。旧 `game_island_save_progress` / `game_island_daily_submit` 仍兼容，仅作旧客户端或题库不可用时的降级回退。
- **元素祈愿与战队羁绊**（迁移 v54，`game_island_cards`）：前四周期 36 种元素卡（4 SSR：H/C/O/Fe、10 SR、22 R；含周期表主题色、化学档案与出战属性）。每日 1 次免费单抽；单抽 20✦ / 十连 180✦；SSR 概率 6%、SR 24%、R 70%；30 抽硬保底 SSR（出 SSR 重置）、十连必含至少 1 张 SR+；重复卡自动转化为元素精华（R+8/SR+20/SSR+50），用于升级卡牌（Lv1–10，消耗精华+星尘）；抽到新卡自动补入空战队槽位。出战最多 3 张卡提供额外爱心/护心盾/排除次数/换题次数/领主伤害%/星尘收益%（带封顶），8 条真实化学羁绊：氢氧爆鸣、食盐结晶、钢铁冶炼、电石奇遇、空气三杰、卤素家族、稀有气体守护、碱金属风暴；支持「一键最强编队」枚举最优 3 卡组合。接口：`game_island_cards_bootstrap`、`game_island_pull`、`game_island_squad_action`（`op=equip|unequip|upgrade|auto`，满员时支持 `replace_no`）。
- **炼金工坊**：35 种物质（初始 9 种单质 H₂/O₂/C/N₂/S/Cl₂/Na/Fe/Ca + 26 种化合物）、32 条**真实配平**化学方程式（程序自动生成，并经 Python 原子守恒、无重复配方、BFS 全可达校验）；支持多级合成链与多路线（CaO+H₂O→Ca(OH)₂、Ca(OH)₂+CO₂→CaCO₃、SO₃+H₂O→H₂SO₄、雷雨固氮 HNO₃ 链、HCl+NaOH→NaCl 中和路线、CaCO₃+HCl→CO₂ 实验室制气等）。首次发现新物质 +12✦ +10✨，新路线 +6✦ +8✨，重复只复习方程式不刷奖；每次发现解锁该化合物的永久工坊祝福（星尘收益%/领主伤害%），并返回链式灵感提示（新物质还能和哪些已解锁原料反应）；`game_island_alchemy_hint` 花 5✦ 永久获得一条原料线索（支持指定目标物质；已买过/已发现免费回看）。接口：`game_island_alchemy_bootstrap`、`game_island_alchemy_mix`、`game_island_alchemy_hint`。
- **每日元素领主 Boss**（`game_island_boss_daily`）：5 位领主按北京时间日期轮换：盐酸巨兽、锈蚀魔像、烈焰魔龙、电离子风暴、摩尔巨鲲，各自 HP 1500–1800、弱点元素与专属技能；出战含弱点元素卡时伤害 +30%。Boss 战 10 题、20 秒内作答有速度加成（最高 +40）、连击乘区（每连 1 层 +15%，上限 +100%）、战队与炼金祝福加成；答对实时扣 Boss HP（跨局保留，≤50% 进入狂暴阶段，服务端幂等不重复扣血），答错扣心。击杀当场原子发首杀奖励（+20 积分 +40✦ +30✨，每日一次），结算按答对题数再发最多 12✦ 补给；讨伐榜按「是否击败 → 剩余 HP 升序 → 单局最高伤害」排名。接口：`game_island_boss_bootstrap`、`game_island_boss_leaderboard`。
- **好友小岛互访与每日祝福**（`game_island_visits`）：首页/榜单可打开「串门」候选列表，或从榜单行直接拜访好友真实的小岛——**3D / SVG 场景按好友的实际建筑等级、基地等级、通关星级重新渲染好友的小岛**（横幅展示岛主、魅力值、星级、总等级、讨伐数、卡牌数与出战队展示，不暴露星尘余额）。每日可向每位好友送一次祝福：访客 +3✦（受星尘收益加成）、岛主 +5✦（岛主每日最多收 5 份星尘祝福，超出后仅记录祝福不加星尘）；不能祝福自己。魅力值 = 基地等级×20 + 建筑总等级×10 + 星级总和×5 + 讨伐数×15 + 卡牌收集×8 + 炼金物质×6。接口：`game_island_visit`（GET：无 `target_id` 返回候选，带 `target_id` 返回小岛公开快照）、`game_island_bless`。
- **小岛 3D 场景升级**：新增今日元素领主海面深渊漩涡+悬浮水晶+环绕卫星 3D 门户（可射线点击/快速条按钮进入讨伐，击败后当日自动隐藏），快速条在领主可讨伐时增加「🐉 领主」按钮；`IslandScene` 包装器传递 `bossAvailable/bossColor/bossName` 并在 3D/SVG 两套场景同步渲染（SVG 回退下也可点击漩涡开战）；修复数据早于 three 动态加载完成时 watcher 触发 `T=null` 的竞态。
- **前端体验**：页面接入服务端权威结算、结算页展示真实星级与升星/首通/试炼/讨伐收益、Boss 战 HUD（立绘、血条、伤害飘字、20 秒速度条、狂暴阶段、击杀提示）、连击反应横幅与音效；新增 `IslandElementCards.vue`（36 元素图鉴/羁绊/关卡标本三 Tab + 详情升级/编队/替换 + 一键最强编队）、`IslandSummonModal.vue`（概率公示、保底进度、可跳过充能动画、翻牌结果与重复精华总结、每日免费单抽）、`IslandAlchemy.vue`（双槽合成台、点击/拖拽原料、随机灵感、结果面板、链式继续合成、已购线索、原料架分类/搜索、配方图鉴）、`IslandBossPanel.vue` 与 `boss/BossAvatar.vue`（5 个原创 SVG 领主立绘含狂暴/击败态、血条、弱点提示、奖励与讨伐榜）。所有新面板移动端 390px 无横向溢出、明暗主题安全、键盘可达。
- **兼容性**：迁移号 v53/v54（避开 open PR 已占用的 v49–v52）；不新增 npm 依赖，three 仍为动态 `import('three')` 独立异步分包；旧 5–8 轮后端测试全部回归通过（114/114）。

### 第 10 轮：可玩度进阶「冒险手册 · 元素战技 · 断点续玩」

> 目标：把第 9 轮堆上去的卡牌/炼金/Boss/串门从“有功能”打磨成“有节奏、有策略、能接着玩”的完整循环。零新增 npm 依赖，迁移 **v55**（避开全部 open PR 已占用的 v49–v54）。

- **断点续玩与战局管理**（`game_island_runs` 既有表，不新增表）：
  - 新接口 `game_island_runs_active`（GET）返回当前用户 `status='playing'` 且未过期的至多 5 局未完成战局快照；`game_island_run_abandon`（POST）放弃未完成战局（幂等，不影响已结算星级/奖励）；同目标（`mode + node_key + level + boss_id`）重新取题时自动作废旧未完成局，只有成功抽到题后才作废。不同目标（如每日试炼 + 某关）可并存。
  - 快照 `items` 对**已答题目**回带正确答案、解析与本人当次选择；**未答题目绝不下发 `answer`/`explanation`/`picked` 字段**。`state` 回带爱心、道具剩余次数、护盾、连击、能量、当前题已排除的两项；`index` 为首个未答题位置，支持乱序答题恢复。`game_over`（爱心耗尽/领主已击败）但尚未结算的局也可恢复并直接结算。
  - 前端答题弹窗标题栏新增「💾 暂存退出」；点右上角 × / Esc 关闭也同样保留战局。小岛顶部出现「▶️ 继续冒险」条（标题 + 已答题数 + 剩余爱心 + 「继续」/Popconfirm「放弃」），关卡列表的进行中关卡显示「续玩」按钮；刷新页面/换设备重新进入后从服务端恢复弹窗、已答解析、道具次数与 Boss 血量。游戏大厅显示「继续冒险（N 局未完成）」直达 `?resume=1` 自动恢复第一局；`?quests=1` 定位到委托面板。
- **元素能量与主动战技**（`game_island_skill`，POST，服务端权威 + `request_id` 幂等，支持 `replayed` 回放）：
  - 新局初始 **2⚡ / 上限 5⚡**；每答对 1 题 +1⚡（回包 `energy`、`energy_gain`、`max_energy` 同步前端 HUD 能量球）。
  - 三个战技：**🧪 催化护盾（2⚡）** 立即展开护心盾，不消耗道具次数、已有护盾时拒绝不扣能量；**❤️ 生命药剂（3⚡）** 回复 1 颗爱心，满心/归零时拒绝且不扣能量；**⚡ 元素爆裂（3⚡，仅领主战）** 对领主造成 **220 点真实伤害**（无视护甲直接扣生命、计入本局 `run_damage`/`best_damage`），可触发首杀击杀奖励。前置校验先于能量校验，返回准确失败原因。
  - 并发安全：`game_island_skill` 在 `BEGIN IMMEDIATE` 事务内读-改-写战局 `meta` 与 Boss 血量；Boss 击杀发奖通过 `platformPointChange(..., useTransaction=false)` 复用外层事务，修复嵌套事务失败导致首杀积分漏发的隐患。
- **Boss 狂暴护甲 + 五位领主回合技能实装**（此前 `skill_name` 仅为展示文案）：
  - 五位领主各有 `armor_max`（110–140，盐酸 120 / 锈蚀 140 / 烈焰 120 / 电磁 110 / 摩尔 130）与 `armor_break_bonus=40`。Boss 生命首次被打到 ≤50% 且未死亡时展开一次护甲（每局一次）；跨局进入时若 Boss 已在狂暴且剩余血量 ≥护甲值，则开局即带护甲（残血 Boss 不再叠甲防卡关）。后续伤害先扣护甲，击破护甲追加 40 点生命伤害并额外 +1⚡ 能量；`armor_damage`、`armor_left`、`armor_broken`、`armor_gained`、`skill_triggered`、`skill_note` 均随判题回包并参与幂等回放。HUD 新增「🛡️ 元素护甲」条与狂暴/破甲提示。
  - 回合技能固定避开第 1 题（`steps` 为 1 起始题号）：**盐酸巨兽「酸雾腐蚀」**（第 3/6/9 题：答错且未开护盾额外扣 1 心）；**锈蚀魔像「氧化锈蚀」**（第 3/7 题：本题伤害 ×0.7，但答对额外 +1⚡）；**烈焰魔龙「爆燃龙息」**（第 6/9 题：12 秒内答对伤害 +40%，超时正常伤害；答错额外扣 1 心）；**电离子风暴「高压电弧」**（第 5/8 题：封锁本题「排除两项」，答对伤害 +40%）；**摩尔巨鲲「阿伏伽德罗洪流」**（第 6/10 题：答对额外 +120 点真实伤害无视护甲，答错额外扣 1 心）。技能题在答题区顶部显示预告横幅（`data-effect`），电磁干扰题禁用排除按钮并提示。
  - **切磋演习**：今日已讨伐后再次挑战自动进入 `boss_practice`（满额虚拟血条、独立本局血量、不再重复发首杀奖励也不改真实剩余 HP），让「再次挑战冲伤害」名正言顺；结算页注明切磋模式。
  - **Boss 补给星尘防刷**：结算按答对题数发补给（≥2 题才发，单局最多 12）设每日累计上限 **36✦**（`game_island_quest_progress` 指标 `boss_grind_dust`），超出 `dust_awarded=0`；`boss_bootstrap.state` 与结算回包带 `grind_dust_cap/grind_dust_left`，面板与结算提示显示今日剩余额度。首杀奖励（+20 积分 +40✦ +30✨）不受影响。
- **每日委托 · 全勤宝箱 · 祈愿券**（迁移 v55：`game_island_quest_progress`、`game_island_claims`、`game_island_state.pull_tickets`）：
  - 8 个委托池按 4 组（答题/征战/炼金/家园）每组 2 选 1，按北京时间日期 MD5 确定性选出每日 4 条（60 天内 8 种都会轮换；全部可单人完成）：答对 8 题 / 达成一次 4 连对 / 结算 2 场权威战局 / 对领主造成 400 生命伤害 / 成功炼金反应 3 次（含已掌握、失败不算）/ 祈愿 1 次 / 岛屿日常 2 次（打卡·漂流瓶·收取·升级·祝福）/ 拾取漂流瓶或收取星尘 1 次。进度由服务端在判题、结算、炼金、祈愿、打卡、建设、收取、漂流瓶、祝福等真实动作里写入 `game_island_quest_progress`（幂等回放不重复计数）。
  - 奖励：每条 +8~15✦ 星尘与 +6~15✨ 精华；4 条全部达成可开 **全勤宝箱 +25✦ +15✨ +1🎫 祈愿券**。领奖走一次性台账 `game_island_claims`（主键 `(user_id, claim_key)`，`INSERT OR IGNORE` 判 `changes()` 后才入账），支持单领、开宝箱、一键领取（`type=all`）且并发/重试绝不重复发奖；未达成、已领取、非今日委托 key 均有明确报错。
  - **祈愿券**：`game_island_pull` 新增 `use_ticket=1`（仅单抽；与免费互斥；原子扣券、不扣星尘、不占用每日免费次数、照常累计 SSR 保底）。`cards_bootstrap`/`pull.state` 返回 `tickets`；祈愿弹窗资源条、单抽按钮与结果即时同步，元素图鉴头部显示券数。
  - 接口：`game_island_quests`（GET，bootstrap 内嵌 `quests` 首屏零额外请求）、`game_island_quest_claim`（POST）。
- **成长手册（六步新手上路，老玩家一键补领）**：六步进度全部直接读取真实存档，不重复造计数——① 初登小岛：通关任意 1 关（+20✦+15✨）② 初次祈愿：完成 1 次祈愿（+10✦+1🎫）③ 编成战队：至少 1 张元素卡出战（+15✦+10✨）④ 炼金启蒙：累计解锁 3 条配方（+20✦+20✨）⑤ 建设家园：岛屿总等级 ≥3（+25✦）⑥ 初战领主：单日对领主累计 200 生命伤害（+20✦+1🎫）。每条含进度条、奖励、可领按钮与「去闯关/去祈愿/看战队/去炼金/去建设/去讨伐」直达 CTA；后端全流程真实动作实测 6 步可全部达成领取。
- **串门体验升级**：`game_island_visit` 支持 `keyword`（昵称/用户名模糊或数字 ID 精确）搜索其他岛主（最多 20 人）；默认候选固定优先「最近互访过的岛主」前 4 位（即使对方很久不上线），再排最近活跃与随机补位，解决此前纯随机洗牌找不到熟人的问题。串门弹窗新增搜索输入与「🔍 查找岛主」。
- **前端新面板**：`IslandQuestsPanel.vue`（今日委托 / 成长手册双 Tab、进度条、全勤宝箱、一键领取、Tab 上红点角标显示各自可领数量）；答题弹窗内能量面板（5 颗能量球 + 3 个战技按钮，按可用状态禁用/loading）；Boss HUD 护甲条；领主技能预告横幅；错题/炼金已掌握配方的委托进度即时刷新；桌面与 390px 移动端均无横向溢出。
- **兼容性**：`game_island_questions` 的 `state` 保持原 4 键不变（能量等新信息放独立 `combat`/`boss_skills` 字段）；炼金旧回包 `state` 仍为 `{dust, essence}` 两键；Boss `reward` 字典保持 `{points, dust, essence}` 三键，避免破坏第 5–9 轮接口断言。第 5/6/7/8/9 轮后端回归 199/199 全过。

### 第 11 轮：更加立体 × 更可玩（3D 领主战场 · 元素秘境 3D 晶洞共鸣 · 出战精灵 · PK 3D 舞台）

> 目标：把「看题答题 + 平面面板」升级成真正立体的游戏体验，并补上一个全新 3D 可玩模式。零新增 npm 依赖（仍为 `three` 动态分包），新迁移 **v58**；同时把第 10 轮迁移号由 v55 改为 **v57**——main 分支的 `05_db_schema.php`（自由组卷/疯狂刷题）已占用 v55/v56 且先于 `19_games.php` 执行，不改号会让第 10 轮的 `pull_tickets`、`game_island_quest_progress`、`game_island_claims` 在已有库上被 `_runOnce` 跳过（迁移体本身幂等，改号后老库/新库都能正确补跑）。

- **3D 领主战场（`IslandBossArena3D.vue`，嵌入领主答题弹窗）**：
  - 真 WebGL 三维战斗舞台（Three.js 动态分包）：深渊石台 + 发光法阵环 + 符文刻线 + 六根元素石柱 + 环境粒子；5 位领主各有一套程序化 3D 造型：盐酸巨兽（半透明巨兽+6 条摆动触手+气泡+利齿）、锈蚀魔像（方块岩体+双巨拳+胸口熔炉核心）、烈焰魔龙（双翼扇动+长尾+背棘+龙息火星）、电离子风暴（三重旋转电环+随机电弧折线+雷云+能量之手）、摩尔巨鲲（巨型鲲体+摆动巨尾+胸鳍+喷水星尘+背上星座）。
  - 我方出战 3 张元素卡化作 3 只发光「元素精灵」环绕守护，带元素符号浮字与旋转光环；按连击从对应精灵发射元素弹命中领主（爆发粒子 + 冲击环 + 领主受击抖动 + 镜头震动）；答错时领主扑击反击、红屏/群岛震动（护盾抵挡时改为青色护盾涟漪）；狂暴阶段（phase 2）自动进入红色边缘光 + 火焰光脉 + 金/青色护甲光环（`armorLeft>0` 或狂暴时显示，随受击破甲/击败消失）；护盾泡随 `shieldOn` 实时显隐。
  - 战技与回合技能演出：`催化护盾` 出现护盾泡与青色冲击环；`生命药剂` 绿色环 + 上升粒子；`元素爆裂` 发射巨型金色能量弹 + 白闪 + 双重冲击环；回合技能预警按 `effect` 触发对应演出（`acid_burn` 酸雨、`flame_breath` 三连龙息火球、`thunder_jam` 5 道紫电、`rust_plate` 橙色护甲波纹、`mole_tide` 蓝色洪流环与星尘弹）。
  - 交互与性能：镜头平滑三脚架视角 + 拖动旋转（限制俯仰/水平角）+ 双击复位；自适应窄屏 FOV；只在领主对战弹窗打开时挂载，遮罩/销毁时清理全部几何与材质；无阴影贴图（用假投影保持低端设备流畅）；WebGL 不可用或初始化失败自动 `fallback` 回退到原有 2D `BossAvatar` 立绘 HUD。弹窗内提供「收起/展开 3D 战场」按钮，题干与作答始终可用。
- **全新玩法 · 元素秘境「3D 晶洞共鸣」**（`IslandRealm.vue` + `IslandRealmScene3D.vue` + `realmFormula.js` + `public/php/modules/42_island_realm_actions.php`，迁移 v58）：
  - 3D 晶洞场景：漂浮岩石晶洞（16 根石笋 + 20 根钟乳石 + 落石 + 悬浮光尘 + 中央共鸣法阵/晶核），9 种元素水晶按环形漂浮在洞中：**H / O / C / N / S / Cl / Na / Fe / Ca**（颜色取自元素图鉴，带晶体簇、内核辉光、光环与元素符号 3D 浮字）；可拖动旋转视角（OrbitControls 仅旋转不劫持滚轮缩放）；点击 3D 水晶（射线拾取，带拖拽阈值区分旋转）或点击下方 9 个键盘可达的元素按钮收集原子。
  - 玩法：每轮由服务端从炼金工坊 26 种**化合物**中随机抽 5 个目标（H₂O、NaCl、H₂SO₄、Ca(OH)₂、Fe₃O₄、C₂H₃Cl、Na₂CO₃…全部只含上述 9 种元素、总原子数 2–8，跳过单质）；玩家按化学式的原子个数收集元素，顺序不限但**每种元素的计数必须恰好等于化学式**（如 H₂SO₄ = H×2 + S×1 + O×4），集齐即合成成功；点不需要或已够数的元素 → 「元素过量」红字警示 + 按钮抖动 + 当前元素红环 + 连击清零 + 扣 2 秒；合成成功时 3D 晶洞中央按原子计数生成发光分子模型（费马螺旋球壳排布 + 键连线）+ 粒子光爆 + 连击/音效。
  - 一轮 5 题、总时限 **120 秒**（切出标签页自动暂停计时平移 `startedAt`）；得分（服务端权威公式）= 正确数 ×20 + 最高连击 ×2 + 全对速度奖励（`max(0, 20 - floor(总耗时ms/4000))`）；60 分通关。高连击、快速全对可冲榜。
  - 服务端权威（迁移 v58 `game_island_realm_runs` / `game_island_realm_scores`）：`game_island_realm_start` 生成一次性 token 与 5 个目标快照（30 分钟有效、同用户新开局作废旧局），响应只下发名称/化学式/类别/原子总数/小知识，**不下发 `atoms` 答案**（客户端自算化学式原子数用于实时判定，提交后仍由服务端逐题比对）；`game_island_realm_submit` 校验答案计数完全一致、按提交顺序重算连击、耗时段封顶 120000+5000ms，结算幂等（重复提交回放 `replayed:true`，不会后补翻盘或重复发奖）；`game_island_realm_abandon` 放弃进行中的战局（幂等，已结算/他人战局拒绝）；`game_island_realm_bootstrap` / `game_island_realm_leaderboard`（GET，支持 `range=all|week`）返回元素表、规则、时限、奖励、我的最佳、我的排名与榜单（不泄露邮箱/余额等隐私）。
  - 奖励：每日首次通关（≥60 分）领 **+15✦ 星尘 +8✨ 精华**（走第 10 轮 `islandClaimOnce` 台账防重，跨天按北京时间刷新）；重复通关只刷新最佳成绩/榜单不发奖。总榜排序：最佳得分 → 全对更快用时 → 累计合成数；周榜近 7 天。星尘到手即时同步到页面顶部资源条并驱动抽卡/建设。
  - 新接口：`game_island_realm_bootstrap`（GET）、`game_island_realm_leaderboard`（GET）、`game_island_realm_start`（POST）、`game_island_realm_submit`（POST）、`game_island_realm_abandon`（POST）。写入类未加入 GET 白名单，沿用 `gameRequirePostForWrite` 强制 POST。
- **小岛 3D 场景升级 · 出战元素精灵**：`IslandScene3D.vue` 新增 `squad` prop，把出战 3 张元素卡渲染为 3 只发光水晶精灵（八面体晶核 + 内核 + 旋转光环 + 光柱尾迹 + 元素符号浮字），在研究基地上空按不同半径/高度环绕飞行，随 `IslandElementCards` 的 `squad-updated` 事件（抽卡/编队/替换/重载）实时重建；点击精灵可直达元素图鉴；参观好友小岛时展示好友自己的出战队精灵。
- **PK 擂台 3D 立体舞台（`public/games/pk-arena.html`，保持单文件零依赖）**：
  - 手写 Canvas 2D 透视投影 3D 场景 `#arenaBg`：旋转摇曳的圆形擂台法阵环网（逐段描出蓝→橙队色渐变）、16 向放射刻线、两侧选手应援光柱、4 个旋转线框八面体、90 颗带景深光晕的漂浮粒子；`prefers-reduced-motion` 只画静态帧，窗口 resize 自适应与 DPR 封顶。
  - CSS 3D 立体化：`.arena` 透视容器；`.player` 左右 3D 倾斜（rotateY ±8deg），轮到谁抢答谁向镜头推近 26px 并亮起对应色投影；`.stage` 保留 3D 变换 + 多层内阴影 + 顶部三色霓虹条；`.question-card` 3D 翻入动画；`.option` 悬浮上抬/按下回落 + 正确/错误立体描边发光；`.buzzer` 实体按键厚度与按压回弹；`.final-score` 领奖台立体块；`.trophy` 奖杯 3D 摇摆 + 扫光 + 椭圆投影。桌面端（≥901px）启用倾斜与动画，移动端保持原扁平布局避免溢出；所有关键 class/id 与 `SS_PK` 接口保持不变。
- **兼容性与降级**：新增组件均用 `import('three')` 动态加载（`three.module` 仍为独立异步分包，无新增 npm 依赖）；WebGL 不可用或加载失败时，领主战回退 2D `BossAvatar` HUD、小岛回退 SVG 场景、元素秘境回退 2D 宝石背景 + 元素按钮仍可完整游玩；移动端 390px 无横向溢出、3D 战场高度 210px、秘境按钮 5 列换行。

### 第 12 轮：手机端观感升级（小岛 / PK / 大厅 × 立体书宿主）

> 目标：不改玩法规则、不新增后端接口/迁移/依赖，只提升手机竖屏、手机横屏的触达效率与视觉完整性，并保证桌面原布局不回退。详细样式断点、DOM 约定与整轮验收见 [`MOBILE-UX.md`](MOBILE-UX.md)。

- **化学小岛（`chemistry-island.vue` + `styles/island-mobile.css` / `island-mobile-global.css`）**：
  - 头部收为两行：标题 + 已通关/小岛积分/排名/星尘 4 个核心标签；委托/音效/每日打卡单独一行；总积分/基地等级/星级/连胜等次要在手机隐藏。
  - 3D 场景手机满宽竖屏：`.island-scene-shell` 取消 640px 最小宽度横滑，3D host 用 `clamp(250px,36dvh,320px)`；390px 的实测场景约 360×355、3D host 304px。窄画布或矮画布（w<520 或 h<300）只保留当前站点 + 基地/漂流瓶/领主标签；9 个站点仍从可横滑的 `.scene3d-quickbar` 或直接点 3D 模型选择，隐藏标签不丢功能。
  - 当前站点直达：3D 场景下方 `.mobile-level-bar` 显示站点名与「基础关/进阶关/挑战关」三个 ≥46px 按钮；未解锁/参观模式自动禁用并说明原因；`startLevel` 沿用服务端权威战局、断点续玩与能量战技流程。
  - 手机卡片按「先玩后养成」排序：`island-card` → `island-levels-grid` → `daily-card` → `wrong-card` → `realm-card`（第 11 轮新玩法纳入先玩区）→ `island-cards-grid` → `alchemy-card` → `quests-card` → `island-build-grid` → `island-achievements-card`。入园/续玩/任务结算等数据加载后 Vue 可能把晚挂载节点追加在 DOM 末尾，视觉顺序由 CSS `order` 决定（验收按实际 y 坐标，不按 DOM 数组下标）。
  - **答题弹窗底部抽屉化**：`n-modal.island-quiz-modal` 在手机上 `align-self:flex-end;width:100vw;max-height:min(90dvh,760px);margin:0;border-radius:22px 22px 0 0;background:var(--ss-surface)`；36px 拖拽把手 + 240ms 上滑动画（reduced-motion 关闭）。头部固定，`.n-card-content` 独立滚动，`.n-card__footer` 固定放「下一题/查看结算」或「查看结算与奖励」；46px 主按钮通栏并适配底部安全区。`暂存退出` 与第 11 轮领主战 3D 仍保留。
  - 弹层适配修正：Naive UI 2.44 的实际内容节点是 `.n-card-content`（不是旧文档常见的 `.n-card__content`）；统一修复所有小岛弹层内容区滚动，长题/长列表不被裁切。祈愿/图鉴详情/领主榜仍为居中卡片，只做限高/加宽/内部滚动。
- **PK 擂台（`pk.vue` + `public/games/pk-arena.html`）**：
  - 外层：保留四模式 radio，手机端改一行等宽分段；右侧 3 个图标（⚙️取题设置、🔗复制挑战链接、⛶全屏/退出）。挑战信息、分享短链、学段/科目/难度/数量筛选与「从题库取题/使用示例题」收进 `.pk-advanced`，默认折叠；从题库取题成功自动收起，打开好友挑战链接自动展开。外层 `n-card` 头/长帮助在手机隐藏；全屏模式 `fixed inset:0;z-index:1500`，Esc 退出。
  - 内嵌擂台（`html.embedded`）：隐藏与宿主重复的品牌行和模式下拉，只保留一行 36px 操作条（⚙️/暂停/音效/重新开局）；点 ⚙️ 展开 2×2 筛题与局数/每题时间设置，桌面端 ⚙️ 隐藏、配置行仍平铺。
  - 竖屏（390px）：玩家条变成两张并排 52px 紧凑比分条；题卡在 `#stageBody` 内滚动，选项 46px 高单列；`.stage-foot`（状态/道具行）`order:2` 放到抢答上方，`.buzz-row` `position:sticky;bottom:0;order:3;margin-top:auto` 为最底部大按钮（高约 62px）；实测 0 横向溢出、抢答键和四个选项首屏可达，点击抢答后选项解锁。
  - 横屏（844×390，iframe 约 818×250）：104px 左右比分窄栏 + 居中 584px 舞台 + 两列大选项（约 42px 高），状态/道具/抢答全部留在视口内；桌面 ≥901px 继续三栏 3D 透视舞台（左/中/右 248/602/248px，stage `perspective:1600px`）与原完整模式栏。
  - 修复合并细节：`@media (prefers-reduced-motion: reduce)` 正确闭合后再进入手机媒体块，手机样式不再受动画偏好开关影响。
- **小游戏大厅与 AI 悬浮球（`games/index.vue` + `layouts/user/index.vue`）**：
  - 手机大厅卡片单列满宽、封面改 52px 横条；`.hub-quick` 双列，按钮 42px 高且允许两行正常换行，不再省略截断「继续冒险（1 局未完成）」「继续闯关：元素森林第1关」；玩法速览双列紧凑卡片。桌面维持双列游戏卡 + 原三列速览。
  - `AiBall` 在手机路由 `/app/games`、`/app/games/chemistry-island`、`/app/games/pk`、`/app/books/*` 不显示（`v-show`，保留内部状态）；其他手机学习页仍可见，桌面端全部可见。之前 390px 大厅绿色球压住「进入擂台」按钮的问题消除，岛屿答题按钮/书页翻页栏也不再被它挡住。
- **立体书手机阅读 + 宿主沉浸（内置书源 `xuebu-3d-book/src/{book.js,pdfbook.js,pdf-ui.css}`；宿主 `views/user/books/organic-chemistry.vue`）**：
  - 默认：内宽 ≤820px（或 ≤1024×500 横屏）进入 `html.m-sheet` 单页近读 `focusSinglePage(activePage)`，隐藏左目录；对开总览按钮在手机变「对开总览」，可切回双页摊开后恢复。`html.m-land` 对应横屏：工具条 30px 高、翻页栏 38px 高、学习面板展开 56dvh、抽屉把手收起时不占高度。
  - 学习面板成底部抽屉：默认只有约 75px 的页签条（模型 / 概念热身 / 知识串联）；点任意页签自动展开，点 `.panel-sheet-bar` 把手收起；内容/模型检视/目录弹窗/蛋仔实验室按手机重排，方向键与互动键保持在屏内。
  - 顶部 `.view-tools` 单行横滑（放大/俯视/复位/跳页/原图对照/单页切换），不换行。`.page-dock` 固定在 `#stage` 内 absolute 底边，z-index 26；`.panel` 在文档流中位于舞台之后，因此抽屉展开/收起都不会盖住翻页条。按钮点击单页 ±1，章节跳转/搜索远跳/宿主 goto 继续复用 PDF.js 渲染池。
  - 触控：单指左右滑（阈值 42px、横向为主）翻上一页/下一页并保持单页；双击在适配视距与约 0.62× 之间切换；双指距离变化缩放（外展放大/内捏缩小），中点移动平移；放大状态单指拖动只平移（`focusPanX/focusPanZ` 限位），不翻页。窗口 resize/宿主全屏切换触发 `resize()`，保持当前页并重新按比例计算视距与镜头目标。
  - 嵌入版不再弹书内「单页阅读已开启…」3.4 秒长提示遮住首屏（独立手机网页保留）；宿主新增 36px `.book-mobilebar`：同步状态点/可截断章节名/刷新/全屏；全屏 `.book-host.is-focus-mobile` 覆盖 `100vw×100dvh`（含安全区），Esc 或「退出全屏」还原。云端进度 postMessage v1 不变。
  - 静态产物重同步：更新后的 `dist-web/index.html`（5.02MB）+ 4 个哈希 PDF 分片（26.59MB）+ `pdf.worker.38cde531.js` 一起放到 `public/apps/organic-book/{index.html,assets/}`，删除旧的 4 个非哈希 bin；`vue-naive-admin npm run build` 产物在本机复制到 `public/StudyScape/`（gitignored）。
- **第 12 轮验证**：
  - `npx eslint src`：0 error / 0 warning；`npm run build`（Vite 8）：7.19s 构建通过；产物 `chemistry-island-*.js` 325.16kB/gzip109.87kB，`chemistry-island-*.css` 103.92kB/gzip18.13kB，three 仍独立异步 chunk。
  - 立体书源工程 `npm run verify` 34/34 + `npm run verify:embed` 13/13 + `npm run verify:quality` 10/10，合计 57/57；`verify` 覆盖 1298页/3681概念热身、双页/单页近读、原图对照、远页渲染、手机目录、蛋仔，`verify:embed` 覆盖握手/进度/goto/ping/独立打开，`quality` 覆盖题量均衡与模型来源。
  - 真实生产构建 + PHP/SQLite 全栈 Playwright（SwiftShader WebGL）81/81 PASS：390×844 大厅/小岛/PK/立体书；360×740 全路由无横向溢出与书页翻页条；844×390 小岛紧凑头61px+场景187px+4 标签无重叠、PK 104/584/104三栏且两列选项/抢答在屏内、立体书单页+抽屉+全屏；1720×1000 桌面大厅双列/AI球仍在、小岛桌面(非m-sheet，3D 1144×560)、PK 原三栏3D舞台、立体书双页对开+右panel(342px，非单页/非抽屉)。
  - 截图目检：最终各端关键态截图逐张查看；修复了测试过程中发现的横屏岛屿标签互相叠压/站点条被导航挡、底抽屉透底与长内容类名不匹配、PK 竖屏抢答键不够靠底、大厅快捷按钮截断等问题后复跑全绿。

### 第 13 轮：祈愿特效与玩法进阶（流星许愿 · 3D 翻牌 · 心愿定轨 · 星魂觉醒 · 欧气实验室）

- **祈愿过场与卡牌特效**（纯前端，无外部音频/图片资源）：
  - `summon/summonFx.js` 内置 `SummonCanvasStage`（深空星云背景星尘闪烁、充能粒子汇聚星核、彗星流星长渐变拖尾与散落星尘、撞击冲击波扩散环与全屏爆闪、SSR 漫天金色彩带雨与屏幕震动）与 `SummonAudio`（纯 WebAudio 合成：充能 riser 扫频、流星带通噪声呼啸、SSR 辉煌和弦琶音、SR 和弦、翻牌铃音、星魂清脆升音与心愿五声音阶；支持「🔊 音效」开关并用 `localStorage` 记忆静音偏好，首次用户手势自动 `AudioContext.resume()`）。
  - 流星色泽实时反映本批最高稀有度（金=SSR / 紫=SR / 蓝=R），带来出金预兆仪式感；「立即揭晓」勾选后跳过流星飞行直接冲击揭晓；「跳过动画 · 立即揭晓 »」在流星途中或充能途中均可点——充能途中若接口尚未返回只标记立即揭晓、继续等待真实结果返回后再揭晓，**不会丢弃结果或卡死 `pulling` 按钮状态**。
  - 结果卡 `summon/summonFx` 同目录 `SummonCard.vue`：3D `rotateY` 翻转 + 原子轨道星芒 SVG 卡背 + 逐张点击翻牌（自动错峰揭晓 +「⚡ 一键揭晓全部」）+ 鼠标跟随 3D 视差倾斜 + 全息镭射膜与柔光高光 + SSR 旋转流光金边 + 三星魂点亮动画。未翻开的卡不计入顶部汇总摘要，避免剧透；翻开后点击卡牌显示下方「化学档案 + 当前技能 + 星魂进度」详情条。
  - 无障碍与性能：遵守 `prefers-reduced-motion`（默认开启立即揭晓、关闭流星与彩带动画）；画布 DPR 上限 2，粒子数有上限裁剪，关闭弹窗即停止 RAF。
- **心愿定轨**（迁移 `v60` 给 `game_island_state` 增加 `wish_no`、`wish_points`、`total_pulls`、`total_ssr`、`total_sr`、`ssr_pity_sum`、`last_ssr_pull` 列，并回填老用户历史 `total_pull` 到 `total_pulls`）：
  - 四张 SSR（1 H / 6 C / 8 O / 26 Fe）任选其一为心愿目标（`game_island_wish_set`，写接口强制 POST + CSRF + 登录 + 20 次/分限流；非法元素如 SR 拒绝）。
  - 心愿值 0..100：心愿值满 100 时下一次 SSR 必为心愿目标（`wish_guaranteed=true`）；否则随机出 SSR 若未中心愿则心愿值 +50、若中心愿则清零；更换或取消心愿目标（传 0）均保留已积攒心愿值。未设心愿时按原 4 选 1 抽取且不改变心愿值。基础 SSR 6% / SR 24% / R 70%、30 抽硬保底、十连 SR+ 保底**完全不变**。
- **星魂觉醒**（`22_island_plus_catalog.php` 纯函数 `islandPlusAwakenFromCopies` / `islandPlusAwakenBonus` / `islandPlusCardEffectiveValue`）：
  - 星魂阶 = `min(3, floor(max(1, copies) / 2))`：首抽 1 张 0★，累计 2 张 1★、4 张 2★、6 张 3★（满阶 3★）。次数类属性每星 +1、百分比类属性每星 +8%，每次升星均有提升；星魂加成与等级成长相加得到 `cur_val`（有效属性），上阵后沿用原有全队封顶值（爱心 3 / 护盾 4 / 排除 4 / 换题 4 / 领主伤害 150% / 星尘收益 60%），不破坏数值上限。
  - 重复卡依然照常转化精华（R+8 / SR+20 / SSR+50），`results` 新增 `copies`、`awaken`、`awaken_before`、`awaken_up`、`skill`、`fact` 等字段供翻牌与详情展示；图鉴卡片、出战槽位、详情弹窗同步显示星魂与「再获得 X 张升星」预告。
- **祈愿券混合抵扣与事务安全**：
  - `game_island_pull` 的 `use_ticket` 参数扩展为 0..10 整数（向后兼容旧前端 `use_ticket=1` 单抽用券）：`use_free=1` 与 `use_ticket>0` 互斥；`times=10` 时允许 `use_ticket=0..10` 张券抵扣，剩余 `10-k` 次按十连均摊 18 ✦/抽收费（`islandPlusPullDustCost`），`k=10` 时实现纯券十连 0 星尘。
  - 抽卡全程包在 `BEGIN IMMEDIATE` 事务内：原子扣券（`pull_tickets>=?`）与扣星尘（`dust>=?`）→ 发卡/加 copies → 更新保底/心愿/累计统计 → 写入 `game_island_pull_history`（保留最近 200 条/人）→ 委托指标 `islandQuestBump('pull'/'total_pull')`；任何一步失败统一 `ROLLBACK` 后返回错误，保证「不扣资源就不发奖、发奖失败不扣资源」。
- **召唤记录与欧气实验室**：
  - `game_island_pull_history` 加入 `gameRequirePostForWrite` 的 `$read` 白名单（支持 GET，也支持 POST），返回平铺 `items`（含 `gap = pity_before+1` 出金间隔）与按 `pull_batch` 聚合、组内按 `id` 升序的 `batches` 批次列表，前端按批次展示迷你元素徽章（SSR 金光、NEW / 星魂★ / 命定标记）与累计统计卡片、欧气称号。
  - 「欧气实验室」为纯前端娱乐模块：`simulateBatchStats` 做蒙特卡洛大样本统计（实测 SSR/SR/R 概率对比条、平均/最久出金抽数、多金十连次数、心愿命中与命定次数）；`simulateGachaPulls` 支持免费模拟单抽/十连/百连并实时推进模拟保底与模拟心愿值与星魂累计，结果页有醒目「模拟预演 · 未消耗真实资产」横幅且不调用 `pulled` 事件、不改真实余额，可一键切回真实祈愿。
- **卡面种类与出金庆祝**（迁移 `v61` 给 `game_island_pull_history` 增加 `variant` 列）：
  - 卡面三档：标准 `''` / 闪光 `foil`（重复转化精华 +50%）/ 星耀 `holo`（+100%），按稀有度加权（SSR 千分比 holo 120、foil 280；SR 40/160；R 10/80）。纯函数 `islandPlusVariantChances` / `islandPlusRollVariant`（可注入 `$randFn`）/ `islandPlusVariantEssence` 放在 `22_island_plus_catalog.php`，抽卡在事务内落库并随结果返回 `variant`、`variant_label`、`variant_bonus`，记录接口与前端 `VARIANT_META` 同源展示。
  - 结果页演出：出金庆祝层（`celebrationFor` 纯函数决定标题与徽章：命定必中 / 双黄蛋 / 三黄蛋 / 硬保底 / 星耀），不拦截点击、停留 10s 或下一步操作即收场；流星撞击全屏冲击闪光；一键揭晓逐张级联翻牌；星尘数字滚动；心愿值满格呼吸光；闪光/星耀卡面各自带缎带、虹彩描边与扫光；十连摘要新增「星耀/闪光卡面 ×N」。

### 第 14 轮：大厅祈愿概览与直达（细节打磨）

- **大厅「元素祈愿战队」条卡**：登录后在大厅 PK / 小岛卡片下方展示祈愿进度——星尘余额、祈愿券数量、今日免费单抽可用、距 30 抽硬保底剩余抽数、心愿目标（H 氢 / C 碳 / O 氧 / Fe 铁）与心愿值百分比、按累计抽数/出金间隔判定的欧气称号；「进入祈愿」按钮直达小岛祈愿弹窗。数据复用现有只读接口 `game_island_cards_bootstrap`，后端零改动；未登录或接口失败时整卡隐藏，不影响大厅其余模块。
- **小岛 `?summon=1` 直达**：`chemistry-island.vue` 的 `applyRouteStart` 新增 `summon` 分支，与 `?daily=1` / `?quests=1` / `?realm=1` / `?resume=1` / `?review=1` / `?node&level` 等快速开始参数同级，大厅快捷按钮「🔮 元素祈愿」即通过该参数直达祈愿弹窗。
- **大厅首屏并行化**：`index.vue` 原先五个独立接口（小岛 bootstrap / PK 战绩 / 续玩列表 / 每日委托 / 祈愿状态）串行 `await`，改为 `Promise.allSettled` 并行，单个失败不影响其余模块渲染。
- **文案同步**：大厅顶部简介与「玩法速览 · 祈愿战队 × 炼金工坊」补充流星演出、心愿定轨、星魂觉醒与欧气实验室介绍。

### 第 15 轮：大厅状态感知（细节打磨）

- **PK 卡战绩标签补全**：追加冲刺最高分（`stats.sprint_best > 0` 时显示）与擂台成就进度（`achievements.earned/total`），均为 `game_pk_stats` 已有字段，后端零改动。
- **错题计数并集口径**：大厅并行拉取 `game_island_wrong_list`，`wrongCount = max(本机 localStorage, 云端 count)`，换设备后云端错题更多时不再少算；本地优先逻辑不变（小岛页进入时仍做并集合并回传）。
- **试炼按钮状态化**：今日试炼已达标（`island.dailyCleared`）后，大厅快捷按钮文案由「⚡ 今日岛主试炼」变为「✅ 今日试炼已达标 · 再刷一次」。
- **祈愿按钮引导**：今日免费单抽可用时，祈愿条卡按钮文案变为「🎁 免费单抽」。

### 第 16 轮：题塔挑战 · 炼金扩容 · 第六位领主

- **题塔挑战（迁移 v62 `game_island_tower`）**：全岛化学题库混编 20 题按难度升序排成「越爬越难」的递进题包（服务端权威取题，固定 20 题、不下发答案），每答对 1 题登 1 层，爱心耗尽即止；分数 = 层数×10 + 最高连对×5 + 剩余爱心×10（`gameIslandTowerScore`）。星尘补给每层 2✦（单局上限 20✦、每日 40✦ 封顶，走 `tower_grind_dust` 委托指标）；一次性里程碑首次突破 10 层 +15✦、登顶 20 层 +25✦；单局 ≥15 层 +5✨ 精华。新增 `game_island_tower_leaderboard`（GET，总榜 / 本周，最佳分数降序、同分先到先得，返回我的排名与摘要），`game_island_bootstrap` 随包下发 `tower`；小岛首页新增题塔卡、`?tower=1` 直达与结算收益展示，大厅新增「🗼 题塔挑战」按钮与「最佳 N 层」标签；题塔计入每日委托「结算 2 场权威战局」与断点续玩列表。
- **炼金工坊扩容**：物质 35 → **41 种**（新增 FeS / H₂S / H₂SO₃ / CaCl₂ / FeSO₄ / NaHSO₃）、真实配平配方 32 → **38 条**（硫化物、亚硫酸体系、氯化钙、硫酸亚铁）；新物质自带领主伤害/星尘收益祝福，元素秘境目标随之扩至 32 种化合物。
- **第六位领主「硅晶暴君」**：每日轮换由 5 位扩至 6 位（1900 HP / 150 护甲，弱点 Na/K/F/Cl），专属回合技能「棱镜折射」（第 4/8 题伤害 -30%、折射充能 +1⚡）。
- **成就扩充**：新增层塔先锋（10 层）、秘境旅人、四相归一（集齐 H/C/O/Fe SSR）、猎场大师（5 种领主）、炼金宗师（25 条配方）5 项，与既有 11 项合计 16 项。

### 第 17 轮：题量扩充 × 硅晶暴君视觉补完 × 每日登塔礼

- **化学小岛题量扩充 184 → 328 题（+144，+78%）**：`NODE_QUESTIONS` 18 关由每关 8～11 题增至 16～19 题，新增硫化物/氮族/硅/卤素/铁及其化合物、氧化还原与离子方程式、实验安全与分离提纯、物质的量计算、同位素与质量数等考点，全部附解析并经唯一性/答案下标/选项数校验。新增 `tools/build_island_questions.py`（幂等增补 + 全量校验 + 生成种子）与 `data/seed/island-questions/chem-island.json`（328 题，`bulk_import.py --apply` 可直接导入线上 `questions.db`，解析附「【站点名】」考点标签便于服务端按站点关键词取题）。服务端题塔、每日试炼、关卡与领主战均自动受益于扩充后的站内化学题库。
- **第六位领主视觉与演出补完**：`BossAvatar.vue` 新增硅晶暴君 2D SVG 立绘（六方石英主晶核、折射光束、环轨碎晶、SiO₂ 铭牌与独立动效，遵守 `prefers-reduced-motion`）；`IslandBossArena3D.vue` 新增 `buildCrystalBoss` 程序化 3D 造型（玄武岩基座、石英晶核、副晶柱、双折射光环与 7 枚环轨碎晶）并注册至 `BOSS_BUILDERS`，新增 `prism_refract` 技能演出（蓝紫折射环 + 光束 + 青色闪屏）；PHP 技能 effect 由复用的 `rust_plate` 独立为 `prism_refract`（伤害公式不变，提示文案区分「棱镜折射」）。大厅与成长手册文案同步更新为 6 位领主 / 41 种物质 / 38 条配方。
- **每日登塔礼与题塔 HUD**：题塔结算新增每日首次登至 10 层 +10✦ +2✨（按北京时间刷新，复用 `game_island_claims` 一次性台账 `tower_daily_YYYY-MM-DD` 防重，与一次性里程碑、星尘补给互不冲突）；答题弹窗顶部为题塔显示「🗼 已登 N / 20 层」进度标签，结算与成功提示展示登塔礼。

## 3. 验证

`_gh/ss/games-e2e.ps1`（本地 PHP server 8099）：初始化、成就与打卡日历、解锁规则、保存进度、最好成绩不回退、按成绩给星、今日推荐、榜单、打卡发积分、重复打卡拒绝、GET 写操作拒绝、第二关通关、PK 题库取题与答案下标。当前 21/21 通过。

第 4 轮（挑战回执 / 周榜 / 迁移 v48）另用 CLI 隔离库脚本验证 18 项：v48 建表、挑战创建与回执提交、人数去重（同一用户多次挑战不重复计人）、按用户最佳分排名、GET 调写操作拒绝、非法/过期 token 拒绝、PK 与小岛总榜/本周榜过滤（10 天前的旧记录只进总榜不进周榜）、非法 `range` 回退 `all`、每日试炼回归。前端经 ESLint、`npm run build` 与 jsdom 冒烟（PK 擂台赛）验证。

第 6 轮（错题同步 / PK 题库道具与挑战 / 成就 / 榜单）验证：`_tmp/game-test/run_round6.py`（隔离库 CLI）31 项全过——v49 建表、错题列表/新增/重复不重复计数/非法条目过滤/字段完整/按用户隔离/移除/批量 50 上限/200 上限淘汰最早/清空/GET 写操作拒绝；PK 题库题排除两项确定性一致、排除项判错、已作答题不可再用、小岛与 PK 道具共用逻辑；题库会话生成挑战短链、快照含完整题目与答案且不含 `option_count`、不能拿他人会话生成、空会话拒绝、题库挑战回执；PK 成就随 stats 返回、冲刺 120 分 + S 评级解锁对应成就、好友挑战 3 次解锁挑战达人；105 个测试玩家之上 100 名开外仍拿到真实名次、每日试炼榜批量连续天数正确（今日/昨日达标、前日缺失 → 连续 2 天）。第 4/5 轮脚本回归通过。前端 ESLint 0 error、`npm run build` 通过；jsdom 冒烟 `pk_smoke_r6.mjs` 8 项（题库题显示排除按钮、请求中提示、服务端排除 2 个错误项、次数扣减、失败不扣次数并提示、冲刺题库题可用），第 5 轮两份冒烟（14 + 12 项）回归通过。

第 5 轮（判题回填 / 排除两项 / 全题库抽题）验证：`_tmp/game-test/run_round5.py`（隔离库 CLI）22 项全过——小岛取题不下发答案、排除两项返回 2 个合法且不重复的错误下标、重复调用结果一致、他人会话/非法道具名/GET 调用被拒、排除项作答判错且回传正确答案与解析、正确答案不在排除项中、重复判题与已作答后再用道具被拒；PK 首答答错不泄露答案、补答与首答答对回传答案与解析、结算回顾含答案与解析且不含 `option_count`、结算后会话失效。第 4 轮脚本回归仍全部通过。前端 ESLint 0 error、`npm run build` 通过；jsdom 冒烟两份：`pk_smoke_r5.mjs` 14 项（176 题池、整池洗牌抽题、排除道具、注入重开、冲刺 +10、挑战链接题源、好友挑战答错直接揭晓并高亮、`start:false` 不打断结算）、`pk_smoke_server_r5.mjs` 12 项（模拟父页面判题：本地/冲刺模式题库题服务端判对、回填答案并高亮、5 回合打完后 `ss-pk-end.usesServer=true` 且结算页展示逐题解析）。

第 7 轮（判题幂等 / 尝试次数 / 暂停 / 键盘 / 整体体验）验证：`_tmp/r7-test/run_round7.py`（隔离库 CLI，复用 `_tmp/game-test` 沙盒库）20 项全过——小岛心跳 `completed=0` 不累计尝试、失败结算 +1、通关 +1、重复通关继续 +1 且 best_score 只升不降、未传 completed 的旧客户端兼容；`bootstrap` 返回累计 attempts；小岛与 PK 重复判题幂等回放（`replayed=true`、不改写已记录选择、PK 首答错仍不返回答案、补答重复提交带答案解析、已答对后补答仍被拒、他人会话不可判题）。第 5/6 轮脚本回归（更新「重复判题」断言为幂等回放后）22/22、31/31 全过。前端 ESLint 0 error、`npm run build` 通过；jsdom 冒烟 `pk_smoke_r7.mjs` 34 项（6 选项字母 E/F 与键盘 5、冲刺题池耗尽进冲刺结算、Esc 暂停/继续与遮罩/阶段限制、切出页面自动暂停、注入题源禁用内置筛选、题库题答案不写回共享对象、buildChallenge 不导出题库题、在途响应重开后丢弃、同题再遇走缓存不再请求服务端等）连跑 4 次全过；第 5/6 轮三份冒烟（14 + 8 + 12 项）回归通过。

第 8 轮（游戏板块大更新）验证：`_tmp/r8-test/run_round8.py`（隔离库 CLI，41 项全过）——v52 两张表建表、初始 `build` 状态、每日漂流瓶 6–12 星尘与每日一次、首通 +10 星尘并自动建成站点 Lv1、同站另一关首通再 +10 且不重复建成、重复通关不再发星尘、未建成/不存在站点升级被拒、星尘不足被拒、站点 Lv2（-30，5/时，下一级 60）与 Lv3（-60，10/时，满级）、满级不可再升、基地 Lv2（-40，加成 +10%，下一级 80）与总等级、2 小时挂机产量 ×1.1 = 22 星尘、收取后待收归零与 0 时再收被拒、100 小时封顶 24 小时 264、未建成站点无产出可收、打卡 +5 星尘与重复打卡拒绝、每日试炼首次达标 +15 星尘与当日重复不发、老用户首次进入补发历史通关星尘（每关 10）与自动建成；PK 8 位短码格式/去易混字符/不含 0O1Il、好友用短码读取（带 `expires_at`）与提交回执、过短/含符号/不存在的短码被拒、旧 24 位十六进制 token 仍可读可提交、过期挑战不可用。回归：`run_round5.py` 22/22、`run_round6.py` 31/31（「挑战短链 24 位」断言更新为 8 位短码）、`run_round7.py` 20/20。前端：`npx eslint src` 0 error / 0 warning；`npm run build` 通过；Playwright + 真实 SFC 模板预览冒烟 `island_scene_smoke.py` 21/21（800×560 视图、6 站点分组、建筑艺术、Lv/选中/未解锁/未建成类、基地等级文案、漂流瓶 aria、点击选站、键盘 Enter、点漂流瓶/基地事件、动效与 reduced-motion）；桌面/手机预览截图人工核对无遮挡。建模升级 WebGL 3D 后另用 Playwright（SwiftShader WebGL）跑 `_tmp/r8-test/island3d_smoke.py` **22/22**：three-webgl canvas 就绪且无回退、8 个快速按钮与 `aria-pressed`、所有可见 3D 标签均在视野内不被裁切、底部按钮/键盘 Enter 选站、俯瞰视角切换、**在 3D 画布上直接点击模型（射线拾取）选中站点**、漂流瓶与基地按钮触发事件、解锁后重建无报错、夜景切换与渲染无报错、移动端 380px 高度与无横向溢出、**禁用 WebGL 时自动回退 SVG**；白天全景/近景/俯瞰与夜景截图人工核对。

第 9 轮（化学小岛 3.0「元素觉醒」）验证：`_tmp/r9-test/verify_chem.py` 化学数据自检 0 errors（35 物质/32 配方全配平、无重复原料对、BFS 从 9 单质全可达；4 SSR/10 SR/22 R 且引用合法）。后端 `_tmp/r9-test/run_round9.py`（隔离运行时库 `_tmp/r9-runtime`，156 道合成化学题库）**85/85**：迁移 v53/v54、GET 白名单与 POST 写保护、权威战局（5 题去重/三道具/护盾/换题保持题号/幂等判题/幂等结算/星级与升星奖励）、未解锁拒取题、每日同题与权威结算、祈愿（免费/30 抽保底/十连 SR+/重复转化精华）、战队（羁绊数值/替换/一键最优/升级成长/满级）、开局状态按战队计算、炼金全链路（新物质/新路线/重复/失败/链式提示/定向线索/星尘校验）、Boss（伤害公式含弱点+羁绊+祝福加成/幂等扣血/击杀首杀只发一次/讨伐榜/结算）、互访（公开快照不泄余额/每日祝福/每日上限）。回归 `run_round5.py` 22/22、`run_round6.py` 31/31、`run_round7.py` 20/20、`run_round8.py` 41/41。前端 ESLint 0 error / 0 warning，`vite build` 通过（chemistry-island chunk 230.41 kB / gzip 77.03 kB；three.module 独立异步 chunk 754.63 kB / gzip 190.89 kB）。全栈 E2E `_tmp/r9-test/e2e_full.py`（真实 Vite + PHP + SQLite + Playwright SwiftShader WebGL）**55/55**：3D 就绪/9 个快捷按钮/领主漩涡、36 元素卡、炼金 35 物质；完整关卡（排除两项禁用 2 项、护心盾免伤、换题、80 分 2★ 首通 +20✦+11✨、重玩 100 分 3★ 升 1 星 +5✦）；每日试炼（服务端同题 +10 积分 + 星尘/精华）；免费单抽与十连（10 卡、精华转化、星尘/保底刷新）；卡片详情升级/编队、羁绊 8 条、标本 18 格；炼金 H₂+O₂→H₂O 方程式与奖励、重复已掌握、5✦ 灵感线索；Boss 战 HUD/伤害扣血/击杀奖励/结算/榜单单刷新；串门候选与好友小岛参观、祝福双方星尘到账、返回；桌面与移动端无页面错误、390px 无横向溢出、弹窗不越界；禁用 WebGL 自动回退 SVG 且漩涡可点击开战。补充 E2E `e2e_extra.py` **6/6**：参观好友时 3D 场景实时渲染好友的基地 Lv.2 / 元素森林 Lv.2、参观时不显示领主漩涡、返回恢复 Lv.1、在 3D 画布上直接射线点击领主漩涡模型开启 Boss 战且无页面错误；截图人工核对。

第 10 轮（可玩度进阶）验证：后端 `_tmp/r10-test/run_round10.py`（隔离运行时库 + 156 题化学题库）**95 / 95**——v55 建表/加列/幂等；GET 白名单与写接口 POST 校验；纯目录单测（五位 Boss 技能映射与伤害公式/扣心/护甲/委托 60 天轮换）；能量与战技（初始 2⚡/上限 5、催化护盾不耗道具次数、生命药剂、元素爆裂 220 真伤、request_id 幂等、能量不足/已满/已生效的优先错误原因、他人/已结算局拒绝）；断点续玩（已答题带答案解析、未答题绝不带答案、乱序 index、护盾/道具/能量恢复、放弃幂等、同目标新局作废旧局、不同目标并存、game_over 局恢复结算）；Boss 狂暴护甲（跨 50% 展开一次、护甲吸收、破甲追加 40 伤害 +1⚡、回放一致、残血不叠甲）；Boss 五位技能（酸/龙息/洪流额外扣心与护盾抵挡、铁锈 -30%+充能、龙息 12 秒内 +40% 与超时、电磁封锁排除与 +40%、洪流 +120 真伤）；爆裂击杀发奖一次且积分在事务内正确入账；切磋模式（虚拟血量、不改真实 HP、不重复首杀奖、run_damage 计入 best_damage）；Boss 补给每日 36 封顶 [12,12,12,0]；每日委托真实动作计数（打卡/漂流瓶/炼金成功与失败/祈愿/祈祷券）、领奖精确入账、重复领/未达成/非今日拒绝、全勤宝箱、一键领取幂等、6 线程并发领同一奖励仅 1 次成功（精确 +20✦）；成长手册 6 阶段以纯真实 API 动作从零全部完成领取（all_claimed=true）；祈愿券单抽（不扣星尘/不占免费/计保底/use_ticket 校验）；串门昵称与数字 ID 搜索、最近互访好友置顶。回归：`run_round5.py` 22/22、`run_round6.py` 31/31、`run_round7.py` 20/20、`run_round8.py` 41/41、`run_round9.py` 85/85（累计 294 项后端断言全绿）。前端：`npx eslint src` 0 error / 0 warning；`vite build` 通过（chemistry-island chunk 254.51 kB / gzip 84.24 kB）。全栈 Playwright E2E：`_tmp/r10-test/e2e_round10.py`（真实 Vite + PHP 8139 + SQLite + SwiftShader WebGL）**31 / 31**——委托面板 4 委托 + 成长手册 6 阶段与 CTA 打开祈愿、一键领取 → 星尘/祈愿券入账、祈愿券单抽 UI 与余额刷新、串门搜索并参观、关卡能量面板与催化护盾（不扣道具次数）、暂存退出 → 刷新整页后恢复第 2/5 题 → 护盾跨断点续玩保留 → 结算 60 分 1★ 后列表清除、Boss 战能量 2→3 后元素爆裂扣 220 血、Boss 狂暴护甲条、盐酸巨兽第 3 题「酸雾腐蚀」技能横幅、结算页、大厅「继续冒险」直达恢复 `?resume=1`、桌面/移动端 390px 无溢出且无页面错误。回归全栈 `e2e_full.py` 55/55、`e2e_extra.py` 6/6（含 3D 串门/射线点击领主）。截图人工核对通过。

第 11 轮（3D 立体化 + 元素秘境）验证：后端 `_tmp/r11-test/run_round11.py`（隔离运行时库，含既有库已跑过旧 v55 的升级场景）**37 / 37**——v57/v58 迁移、GET/POST 守卫、26 种目标与括号化学式解析（Ca(OH)₂ = Ca1O2H2、Fe₃O₄、C₂H₃Cl）、JS/PHP 解析器 26/26 完全一致、开局答案隔离（响应不含 atoms）、同用户新局作废旧局、他人不可提交、错误计数判错 0 分、未知 id 忽略、已结算幂等回放（后补正确答案不翻盘）、全对 124 分 + 每日奖励入账 +15✦/+8✨、同日第二局通关不再发奖、更快全对刷新最佳（125 分/20000ms）、耗时封顶 125000ms、错题打断连击、榜单排序与周榜（10 天前记录被排除）、非法 range 回退 all、未登录拒绝、放弃战局幂等/已结算不可放弃/他人不可放弃。回归 `run_round5.py` 22/22、`run_round6.py` 31/31、`run_round7.py` 20/20、`run_round8.py` 41/41、`run_round9.py` 85/85、`run_round10.py` 95/95（**累计 331 项后端断言全绿**）。前端 `eslint src/views/user/games src/api/games.js` 0 error、`vite build` 通过（chemistry-island chunk 323.14 kB / gzip 109.27 kB，three.module 仍为独立异步 chunk）。全栈 Playwright E2E `_tmp/r11-test/e2e_round11.py`（真实 Vite 3311 + PHP 8159 + SQLite + SwiftShader WebGL）**38 / 38**：3D 小岛就绪；种 3 张出战卡刷新后 3D 小岛渲染出战元素精灵无报错；元素秘境 3D 晶洞就绪、开始 → 5 题按化学式点击合成（含点错过量警示/抖动/不计数）→ 全对结算 125 分/新纪录/奖励入账/云端记账 → 再探一次新 token → 放弃本轮标记 abandoned → 秘境榜含自己与总周切换；领主战 3D 战场就绪（canvas+领主名牌）、催化护盾令 3D 战场进入 shielded、答对命中伤害飘字/能量 1/5、下一题继续、收起/展开按钮生效、暂存退出；串门参观好友小岛 3D 无报错；PK 擂台 3D 透视 Canvas 有尺寸 + 舞台 preserve-3d + 开始游戏进入抢答；移动端 390px 无横向溢出、3D 晶洞可触控完成第 1 题、领主 3D 战场 210px 高；禁用 WebGL：小岛回退 SVG、元素秘境 2D 宝石背景仍可完整合成、领主战回退 2D 立绘 HUD，降级路径无脚本异常。核心截图（秘境引导/运行/结算、领主战场、PK 舞台、移动端）经人工查看布局与可读性正常。

第 16～17 轮验证：`tools/build_island_questions.py --check` 328/328（18 关齐全、题干全局唯一、选项 2–6 项、answer 下标合法、解析非空）；`tools/bulk_import.py --src data/seed/island-questions --apply` 在隔离库写入 328/328、重复执行 0 新增；隔离 PHP/SQLite 端到端 `_tmp/r17-test/run_round17.py` 18/18（题塔 20 层难度升序、答案不下发、判题与分数公式、首次 10 层里程碑 +15✦、每日登塔礼 +10✦ 且同日不重复、六位领主与棱镜折射伤害/充能修正、41 物质/38 配方）；第 10 轮回归 92/94（2 条硬编码「5 位领主」数量断言因扩容至 6 位而失败，其余 92 项全过）、第 11 轮回归 37/37；PHP 8.3 `php -l` 4 文件全过，`npx eslint` 改动 Vue 文件 0 error / 0 warning，`npm run build` 通过（chemistry-island chunk 425.44 kB / gzip 140.58 kB，three.module 仍独立异步分包）。

## 4. 已知边界

- 目前都是单机/本地玩法，没有实时对战房间、匹配或 WebSocket；题库 PK 由服务端会话判题，但本地示例题仍在浏览器端判定。
- 化学小岛题目默认前端配置，已支持后端题库取题与服务端判题；题库不可用时自动降级本地题池，取题关键词匹配仍是站点的主题近似。
- PK 擂台赛结果由客户端上报（`game_pk_result_submit` 仅做范围校验与胜平负推导），服务端不重放对局，榜单适合娱乐激励而非严格竞赛；题库模式判题仍由服务端会话完成，答案不会随取题响应下发。
- 好友挑战回执（`game_pk_challenge_submit`）同样由客户端上报分数，仅做范围与限流校验，不能防止刷分；`attempts` 为去重挑战人数，回执次数不设上限（每用户 30 次/分钟）。
- 周榜窗口：PK 周榜按 `created_at` 最近 7×24 小时计算（UTC 截止时间）；小岛周榜按北京时间最近 7 天（含今日）的通关更新时间与打卡日期计算，两者口径略有差异。
- 补答/连击等 PC 规则在前端判定，刷新页面会丢当前 PK 局；小岛题库权威战局（关卡/每日/领主）自第 10 轮起由服务端持久化，可暂存退出/刷新/换设备断点续玩，并支持放弃与同目标自动覆盖；本地降级题池与错题重练（review）只在本机进行、不进入续玩列表与每日委托计数。PK 暂停只在当前页面内有效，刷新/关闭后不保留。
- 小岛榜单是站内全站榜，暂未做赛季/班级维度。
- 小岛关卡/每日试炼/领主战成绩现由服务端战局（`game_island_runs` + `game_island_settle`）权威裁决；`game_island_save_progress` / `game_island_daily_submit` 仅保留给旧客户端或题库完全不可用时的本地降级兜底（该路径仍为客户端上报口径）。本地题池仍在前端判定，仅作离线体验。
- 冲刺模式的题库题每局会消耗一次判题会话，结束后由父页面续取新题；题库题生成的挑战链接是创建时的题目快照（含答案，与内置题一致）。
- 错题本同步为「并集合并」：一台设备删掉错题后，另一台仍保留该题的设备下次进入会把题重新补传（宁可多留不丢题）；未登录时错题只存本机；云端每人最多保留最近 200 题，超出淘汰最早的。
- PK 成就与好友挑战回执一样基于客户端上报结果计算，仅作激励展示。
- 小岛星尘与站点/基地等级只在小岛内部循环，不折算平台积分或任何现实权益；挂机产出最多累计 24 小时，离线也计时但需要回到小岛点「收取」才入账；历史版本已通关的关卡不追溯「首通」提示，只在首次进入时一次性补发星尘并补建对应站点。
- 第 10 轮补充边界：每日委托按北京时间每日 0 点换新，未领取的当日委托奖励过期不补发；成长手册为账号一次性永久奖励；全勤宝箱与成长手册的祈愿券只用于单抽，不折现；Boss 已于当日首杀后再次挑战为切磋演习（满额虚拟血量、不重复发首杀奖、不计真实剩余 HP），用于刷新单局伤害与讨伐榜；Boss 结算补给星尘每日 36✦ 封顶；串门搜索仅返回其他已激活/已审核账号的公开小岛快照（不暴露星尘余额与邮箱等隐私）；每日委托的 `combo_4` 使用当日最高连对、`boss_400` 累计当日对领主的生命伤害（含元素爆裂，护甲吸收部分不计）。
- 第 11 轮补充边界：元素秘境的 5 个目标来自炼金工坊 26 种化合物（不含单质），每局由服务端 `shuffle` 随机抽取；客户端从化学式自行推导原子计数用于实时判定（化学式本就公开展示），最终得分与是否通关仍以服务端按目标快照 + 提交的收集记录核验为准；和站内其他小游戏一样属于学习娱乐向，提交记录来自客户端（服务端只校验计数与公式、不让客户端决定分数），不适合作为严格竞赛防作弊场景。领主 3D 战场与元素秘境 3D 晶洞都依赖 WebGL（three 动态分包），WebGL 不可用时会回退到 2D 立绘/宝石背景与事件按钮，玩法不受影响但会失去 3D 演出；3D 战场只在领主答题弹窗打开时渲染，会占用一枚 WebGL 上下文与约 100–200 次 draw call/帧，低端设备可用「收起 3D 战场」按钮暂停显示（组件仍保留但 `v-show` 隐藏，切换题时继续）。

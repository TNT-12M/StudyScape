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
  已内置 176 道覆盖九大学科、三级难度（1 基础 / 2 中等 / 3 困难）且附解析的精选题；留空时回退到 3 道示例题。父页面也可 `iframe.contentWindow.SS_PK.setQuestions([...])` 注入。
- 框架已含：抢答锁、倒计时、按键（Q/P、1-4、A-D）、计分、连胜展示、音效（WebAudio 合成）、结算页、移动端布局。
- 玩法扩展：四种模式（双人同屏 / 人机对战 / 好友挑战 / 60 秒限时冲刺）；内置题库按学科与难度筛选；每 5 回合触发「⚡ 双倍回合」；每局道具「🔍 排除两项 ×2」「❄️ 冻结对手 ×1」（冲刺模式为排除两项 ×2）；每题答错扣 3 秒、连击加分；结算 S/A/B/C 评级与本地最佳战绩（`localStorage`）。题库题同样可用「🔍 排除两项」：前端只有 `question_id` 时通过 `ss-pk-power` 请父页面调 `game_pk_power`，由服务端按会话确定性排除两个错误选项（与 `game_island_power` 共用 `gameSessionEliminate`）。
- 趣味机制：连对额外加分（最高 +10）、答错后对手 3 秒补答（+5）、最后 3 秒倒计时提示音、得分弹跳动画、赛后逐题回顾。
- 本地偏好：昵称、回合数、每题时间、音效开关会记在浏览器里，下次打开自动恢复。
- 抽题规则：双人/人机/冲刺模式每局先洗牌整个题池再取本局题目，不会只反复抽到题池最前面的几道；好友挑战按发起时的同一套题与顺序作答，答错直接揭晓（单人打影子分，没有对手补答）。
- 站内 PK 页可从 StudyScape 题库按学科/学段/难度取单选题（`game_pk_questions`）；取题响应不含答案，浏览器通过短期会话调用 `game_pk_answer` 判题，比赛结束后再由 `game_pk_finish` 返回已作答题目的答案与解析。`game_pk_answer` 仅在答对或进入补答（本题结果已确定）时回传 `answer` 与 `explanation`，首答答错不返回；前端据此在揭晓时高亮正确答案并在回顾中展示解析。冲刺模式同样支持题库题（服务端判题，`attempt=0`）。也可切回内置示例题。
- 题库会话续期：题库题对局结束时 iframe 的 `ss-pk-end` 带上 `usesServer`，`pk.vue` 在后台按当前筛选再取一组新题并换新会话（`SS_PK.setQuestions(items, { start: false })` 只换题源、不打断结算页），点「再来一局」即可继续用题库题；取题失败时自动退回内置题库。`game_pk_questions` 只清理过期会话，不会踢掉同一用户正在进行的化学小岛关卡会话。
- 结果上报与榜单：每局结束 iframe 通过 `ss-pk-end` 把模式、双方得分、回合数、评级与结果回传父页面，`pk.vue` 调用 `game_pk_result_submit` 写入 `game_pk_results`（迁移 v47）；`game_pk_stats` 返回个人战绩（场次/胜平负/最高分/均分/冲刺最佳/最近 10 局）与全站 PK 榜（最高分 → 胜场 → 场次）。页面下方展示「我的 PK 战绩」与「PK 排行榜」。
- 题库题好友挑战：`pk.vue` 复制挑战链接时若前端题目没有答案（题库题），改为把当前判题会话 `session` 交给 `game_pk_challenge_create`，服务端从会话快照还原题干/选项/答案生成挑战（答案不经过浏览器；会话仍保留给当前对局）。他人会话或空会话会被拒绝。
- 好友挑战回执：打开短链挑战时 `game_pk_challenge_get` 额外返回 `stats`（已挑战人数、全场最高分、我的最佳、我的名次）；挑战结束后 `pk.vue` 调 `game_pk_challenge_submit` 写入 `game_pk_challenge_results`（迁移 v48），页面顶部展示「已有 X 人挑战 · 最高 Y 分」「我的最佳 X 分 · 第 N 名」以及本次是否超过发起人。人数按去重用户计数，名次按每位挑战者的历史最佳分排名；过期挑战的旧回执在下次生成挑战链接时顺带清理。
- 周榜切换：「PK 排行榜」与「我的 PK 战绩」支持「总榜 / 本周」切换（`game_pk_stats?range=week`），本周榜只统计近 7 天（`created_at` 在 7×24 小时内）的对局。
- 擂台成就：`gamePkAchievements` 由 `game_pk_results` 与 `game_pk_challenge_results` 实时计算（初登擂台 / 首胜 / 常胜将军 10 胜 / S 级选手 / 疾风答题 冲刺 ≥100 分 / 挑战达人 3 次好友挑战），随 `game_pk_stats` 与 `game_pk_result_submit` 返回，`pk.vue` 底部「擂台成就」卡展示。
- 待填：更多题型（多选/填空）。
- 内置题库：`QUESTIONS` 数组共 176 道（化学 24 / 物理 23 / 数学 22 / 生物 22 / 语文 19 / 英语 19 / 历史 19 / 地理 14 / 道德与法治 14，难度 1-3 均附解析），站内题库模式仍是首选。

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
- 题目配置：双通道。优先从 StudyScape 题库后端取题（`game_island_questions` 按站点主题关键词过滤 + 难度分层随机抽取，答案不下发、服务端 `game_island_answer` 判题，防作弊）；题库不可用时降级本地 `NODE_QUESTIONS` 题池（18 关共 184 题，每关随机抽 6 题）。题库取题在拿到题目后才打开答题弹窗（按钮显示 loading），不会先闪一屏空题。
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
- **PK 选项与键盘**：选项字母扩到 A–H（前后端一致，最多 8 项），数字键 1–8 / 字母 A–H 按本题实际选项数生效；`#flash` 为 `role="status" aria-live="polite"` 状态区；道具按钮触控高度 ≥40px；音效按钮带 `aria-pressed`。注入题源（`setQuestions`）时禁用内置学科/难度下拉并提示「当前题源来自 StudyScape 题库」。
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

## 3. 验证

`_gh/ss/games-e2e.ps1`（本地 PHP server 8099）：初始化、成就与打卡日历、解锁规则、保存进度、最好成绩不回退、按成绩给星、今日推荐、榜单、打卡发积分、重复打卡拒绝、GET 写操作拒绝、第二关通关、PK 题库取题与答案下标。当前 21/21 通过。

第 4 轮（挑战回执 / 周榜 / 迁移 v48）另用 CLI 隔离库脚本验证 18 项：v48 建表、挑战创建与回执提交、人数去重（同一用户多次挑战不重复计人）、按用户最佳分排名、GET 调写操作拒绝、非法/过期 token 拒绝、PK 与小岛总榜/本周榜过滤（10 天前的旧记录只进总榜不进周榜）、非法 `range` 回退 `all`、每日试炼回归。前端经 ESLint、`npm run build` 与 jsdom 冒烟（PK 擂台赛）验证。

第 6 轮（错题同步 / PK 题库道具与挑战 / 成就 / 榜单）验证：`_tmp/game-test/run_round6.py`（隔离库 CLI）31 项全过——v49 建表、错题列表/新增/重复不重复计数/非法条目过滤/字段完整/按用户隔离/移除/批量 50 上限/200 上限淘汰最早/清空/GET 写操作拒绝；PK 题库题排除两项确定性一致、排除项判错、已作答题不可再用、小岛与 PK 道具共用逻辑；题库会话生成挑战短链、快照含完整题目与答案且不含 `option_count`、不能拿他人会话生成、空会话拒绝、题库挑战回执；PK 成就随 stats 返回、冲刺 120 分 + S 评级解锁对应成就、好友挑战 3 次解锁挑战达人；105 个测试玩家之上 100 名开外仍拿到真实名次、每日试炼榜批量连续天数正确（今日/昨日达标、前日缺失 → 连续 2 天）。第 4/5 轮脚本回归通过。前端 ESLint 0 error、`npm run build` 通过；jsdom 冒烟 `pk_smoke_r6.mjs` 8 项（题库题显示排除按钮、请求中提示、服务端排除 2 个错误项、次数扣减、失败不扣次数并提示、冲刺题库题可用），第 5 轮两份冒烟（14 + 12 项）回归通过。

第 5 轮（判题回填 / 排除两项 / 全题库抽题）验证：`_tmp/game-test/run_round5.py`（隔离库 CLI）22 项全过——小岛取题不下发答案、排除两项返回 2 个合法且不重复的错误下标、重复调用结果一致、他人会话/非法道具名/GET 调用被拒、排除项作答判错且回传正确答案与解析、正确答案不在排除项中、重复判题与已作答后再用道具被拒；PK 首答答错不泄露答案、补答与首答答对回传答案与解析、结算回顾含答案与解析且不含 `option_count`、结算后会话失效。第 4 轮脚本回归仍全部通过。前端 ESLint 0 error、`npm run build` 通过；jsdom 冒烟两份：`pk_smoke_r5.mjs` 14 项（176 题池、整池洗牌抽题、排除道具、注入重开、冲刺 +10、挑战链接题源、好友挑战答错直接揭晓并高亮、`start:false` 不打断结算）、`pk_smoke_server_r5.mjs` 12 项（模拟父页面判题：本地/冲刺模式题库题服务端判对、回填答案并高亮、5 回合打完后 `ss-pk-end.usesServer=true` 且结算页展示逐题解析）。

第 7 轮（判题幂等 / 尝试次数 / 暂停 / 键盘 / 整体体验）验证：`_tmp/r7-test/run_round7.py`（隔离库 CLI，复用 `_tmp/game-test` 沙盒库）20 项全过——小岛心跳 `completed=0` 不累计尝试、失败结算 +1、通关 +1、重复通关继续 +1 且 best_score 只升不降、未传 completed 的旧客户端兼容；`bootstrap` 返回累计 attempts；小岛与 PK 重复判题幂等回放（`replayed=true`、不改写已记录选择、PK 首答错仍不返回答案、补答重复提交带答案解析、已答对后补答仍被拒、他人会话不可判题）。第 5/6 轮脚本回归（更新「重复判题」断言为幂等回放后）22/22、31/31 全过。前端 ESLint 0 error、`npm run build` 通过；jsdom 冒烟 `pk_smoke_r7.mjs` 34 项（6 选项字母 E/F 与键盘 5、冲刺题池耗尽进冲刺结算、Esc 暂停/继续与遮罩/阶段限制、切出页面自动暂停、注入题源禁用内置筛选、题库题答案不写回共享对象、buildChallenge 不导出题库题、在途响应重开后丢弃、同题再遇走缓存不再请求服务端等）连跑 4 次全过；第 5/6 轮三份冒烟（14 + 8 + 12 项）回归通过。

第 8 轮（游戏板块大更新）验证：`_tmp/r8-test/run_round8.py`（隔离库 CLI，41 项全过）——v52 两张表建表、初始 `build` 状态、每日漂流瓶 6–12 星尘与每日一次、首通 +10 星尘并自动建成站点 Lv1、同站另一关首通再 +10 且不重复建成、重复通关不再发星尘、未建成/不存在站点升级被拒、星尘不足被拒、站点 Lv2（-30，5/时，下一级 60）与 Lv3（-60，10/时，满级）、满级不可再升、基地 Lv2（-40，加成 +10%，下一级 80）与总等级、2 小时挂机产量 ×1.1 = 22 星尘、收取后待收归零与 0 时再收被拒、100 小时封顶 24 小时 264、未建成站点无产出可收、打卡 +5 星尘与重复打卡拒绝、每日试炼首次达标 +15 星尘与当日重复不发、老用户首次进入补发历史通关星尘（每关 10）与自动建成；PK 8 位短码格式/去易混字符/不含 0O1Il、好友用短码读取（带 `expires_at`）与提交回执、过短/含符号/不存在的短码被拒、旧 24 位十六进制 token 仍可读可提交、过期挑战不可用。回归：`run_round5.py` 22/22、`run_round6.py` 31/31（「挑战短链 24 位」断言更新为 8 位短码）、`run_round7.py` 20/20。前端：`npx eslint src` 0 error / 0 warning；`npm run build` 通过；Playwright + 真实 SFC 模板预览冒烟 `island_scene_smoke.py` 21/21（800×560 视图、6 站点分组、建筑艺术、Lv/选中/未解锁/未建成类、基地等级文案、漂流瓶 aria、点击选站、键盘 Enter、点漂流瓶/基地事件、动效与 reduced-motion）；桌面/手机预览截图人工核对无遮挡。建模升级 WebGL 3D 后另用 Playwright（SwiftShader WebGL）跑 `_tmp/r8-test/island3d_smoke.py` **22/22**：three-webgl canvas 就绪且无回退、8 个快速按钮与 `aria-pressed`、所有可见 3D 标签均在视野内不被裁切、底部按钮/键盘 Enter 选站、俯瞰视角切换、**在 3D 画布上直接点击模型（射线拾取）选中站点**、漂流瓶与基地按钮触发事件、解锁后重建无报错、夜景切换与渲染无报错、移动端 380px 高度与无横向溢出、**禁用 WebGL 时自动回退 SVG**；白天全景/近景/俯瞰与夜景截图人工核对。

第 9 轮（化学小岛 3.0「元素觉醒」）验证：`_tmp/r9-test/verify_chem.py` 化学数据自检 0 errors（35 物质/32 配方全配平、无重复原料对、BFS 从 9 单质全可达；4 SSR/10 SR/22 R 且引用合法）。后端 `_tmp/r9-test/run_round9.py`（隔离运行时库 `_tmp/r9-runtime`，156 道合成化学题库）**85/85**：迁移 v53/v54、GET 白名单与 POST 写保护、权威战局（5 题去重/三道具/护盾/换题保持题号/幂等判题/幂等结算/星级与升星奖励）、未解锁拒取题、每日同题与权威结算、祈愿（免费/30 抽保底/十连 SR+/重复转化精华）、战队（羁绊数值/替换/一键最优/升级成长/满级）、开局状态按战队计算、炼金全链路（新物质/新路线/重复/失败/链式提示/定向线索/星尘校验）、Boss（伤害公式含弱点+羁绊+祝福加成/幂等扣血/击杀首杀只发一次/讨伐榜/结算）、互访（公开快照不泄余额/每日祝福/每日上限）。回归 `run_round5.py` 22/22、`run_round6.py` 31/31、`run_round7.py` 20/20、`run_round8.py` 41/41。前端 ESLint 0 error / 0 warning，`vite build` 通过（chemistry-island chunk 230.41 kB / gzip 77.03 kB；three.module 独立异步 chunk 754.63 kB / gzip 190.89 kB）。全栈 E2E `_tmp/r9-test/e2e_full.py`（真实 Vite + PHP + SQLite + Playwright SwiftShader WebGL）**55/55**：3D 就绪/9 个快捷按钮/领主漩涡、36 元素卡、炼金 35 物质；完整关卡（排除两项禁用 2 项、护心盾免伤、换题、80 分 2★ 首通 +20✦+11✨、重玩 100 分 3★ 升 1 星 +5✦）；每日试炼（服务端同题 +10 积分 + 星尘/精华）；免费单抽与十连（10 卡、精华转化、星尘/保底刷新）；卡片详情升级/编队、羁绊 8 条、标本 18 格；炼金 H₂+O₂→H₂O 方程式与奖励、重复已掌握、5✦ 灵感线索；Boss 战 HUD/伤害扣血/击杀奖励/结算/榜单单刷新；串门候选与好友小岛参观、祝福双方星尘到账、返回；桌面与移动端无页面错误、390px 无横向溢出、弹窗不越界；禁用 WebGL 自动回退 SVG 且漩涡可点击开战。补充 E2E `e2e_extra.py` **6/6**：参观好友时 3D 场景实时渲染好友的基地 Lv.2 / 元素森林 Lv.2、参观时不显示领主漩涡、返回恢复 Lv.1、在 3D 画布上直接射线点击领主漩涡模型开启 Boss 战且无页面错误；截图人工核对。

## 4. 已知边界

- 目前都是单机/本地玩法，没有实时对战房间、匹配或 WebSocket；题库 PK 由服务端会话判题，但本地示例题仍在浏览器端判定。
- 化学小岛题目默认前端配置，已支持后端题库取题与服务端判题；题库不可用时自动降级本地题池，取题关键词匹配仍是站点的主题近似。
- PK 擂台赛结果由客户端上报（`game_pk_result_submit` 仅做范围校验与胜平负推导），服务端不重放对局，榜单适合娱乐激励而非严格竞赛；题库模式判题仍由服务端会话完成，答案不会随取题响应下发。
- 好友挑战回执（`game_pk_challenge_submit`）同样由客户端上报分数，仅做范围与限流校验，不能防止刷分；`attempts` 为去重挑战人数，回执次数不设上限（每用户 30 次/分钟）。
- 周榜窗口：PK 周榜按 `created_at` 最近 7×24 小时计算（UTC 截止时间）；小岛周榜按北京时间最近 7 天（含今日）的通关更新时间与打卡日期计算，两者口径略有差异。
- 补答/连击等规则在前端判定，刷新页面会丢当前局；小岛中途退出会保留已答进度但不会保留当前题目。PK 暂停只在当前页面内有效，刷新/关闭后不保留；暂停遮罩只防屏幕偷看，不阻止离开页面后的其他操作。
- 小岛榜单是站内全站榜，暂未做赛季/班级维度。
- 小岛关卡/每日试炼/领主战成绩现由服务端战局（`game_island_runs` + `game_island_settle`）权威裁决；`game_island_save_progress` / `game_island_daily_submit` 仅保留给旧客户端或题库完全不可用时的本地降级兜底（该路径仍为客户端上报口径）。本地题池仍在前端判定，仅作离线体验。
- 冲刺模式的题库题每局会消耗一次判题会话，结束后由父页面续取新题；题库题生成的挑战链接是创建时的题目快照（含答案，与内置题一致）。
- 错题本同步为「并集合并」：一台设备删掉错题后，另一台仍保留该题的设备下次进入会把题重新补传（宁可多留不丢题）；未登录时错题只存本机；云端每人最多保留最近 200 题，超出淘汰最早的。
- PK 成就与好友挑战回执一样基于客户端上报结果计算，仅作激励展示。
- 小岛星尘与站点/基地等级只在小岛内部循环，不折算平台积分或任何现实权益；挂机产出最多累计 24 小时，离线也计时但需要回到小岛点「收取」才入账；历史版本已通关的关卡不追溯「首通」提示，只在首次进入时一次性补发星尘并补建对应站点。

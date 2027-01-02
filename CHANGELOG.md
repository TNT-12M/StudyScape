# 更新日志 · Changelog

本文件遵循 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/) 格式，版本号遵循 [语义化版本](https://semver.org/lang/zh-CN/)。

规则：每次改动在自己的 PR 里往 `[Unreleased]` 追加一行；发 release 时把 `[Unreleased]` 的内容剪切到新版本号下并写上日期。**线上只部署已发布的版本。**

分类：`新增 Added` / `变更 Changed` / `修复 Fixed` / `移除 Removed` / `安全 Security`。

---

## [Unreleased]

### 新增

- 化学小岛「元素祈愿」特效与玩法升级（第 13 轮）：
  - **流星祈愿演出与卡牌特效**：全新深空 Canvas 星幕（星云星尘、粒子汇聚充能、按最高稀有度变色的金色/紫色/蓝色彗星流星划破天际、撞击爆闪冲击波环、SSR 金色彩带雨与屏幕震动）；抽卡专用 WebAudio 纯合成音效（充能上升音、流星呼啸、出金和弦、翻牌铃音、星魂与心愿提示音，支持一键静音记忆）；结果卡升级为 3D 翻牌（原子轨道星芒卡背、点击逐张翻开或一键全翻、鼠标 3D 视差倾斜、全息镭射闪膜、SSR 流光金边、星魂点亮与心愿达成角标），点击已翻卡牌可查看化学档案与出战技能；提供「立即揭晓」开关与全程「跳过动画」，并兼容 `prefers-reduced-motion`。
  - **心愿定轨**：可从 H 氢 / C 碳 / O 氧 / Fe 铁 四张 SSR 中锁定一张心愿目标（接口 `game_island_wish_set`）；出 SSR 未中心愿时心愿值 +50、满 100 下次 SSR 必中心愿（「命定必中」），中心愿清零，更换或取消心愿不清空已积攒心愿值；基础出金率 6% 与 30 抽硬保底保持不变，规则完整公示。
  - **星魂觉醒**：盘活卡牌 `copies` 累计张数，累计获得 2 / 4 / 6 张自动点亮 1★ / 2★ / 3★ 星魂（次数类属性每星 +1，百分比类属性每星 +8%，星魂与等级叠加决定出战属性且每次升星均提升），重复卡仍照常发放精华；图鉴、卡牌详情与出战槽位同步展示星魂与星魂突破预告。
  - **祈愿券混合抵扣十连**：十连支持投入 0～10 张祈愿券按比例抵扣星尘（每张抵 18 ✦，不足十张时剩余次数仍享十连 9 折价），可一键券拉满或用 10 张券免费十连；服务端以 `BEGIN IMMEDIATE` 事务原子扣券、扣星尘、发卡、记历史与更新保底/心愿，异常自动回滚，杜绝「扣了资源没发卡」。
  - **召唤记录与欧气实验室**：新增只读接口 `game_island_pull_history`（最近批次流水、SSR 出金间隔、累计抽数/出金数/平均出金间隔与趣味欧气称号，自动回填老用户历史累计抽数并仅保留最近 200 条流水，迁移 `v60`）；新增「欧气实验室」纯前端免费模拟器（大样本蒙特卡洛概率统计 + 继承真实保底起点的无限免费模拟抽卡，可完整预览流星与翻牌特效，不消耗任何真实星尘或祈愿券）。
  - **卡面种类（标准 / 闪光 / 星耀）**：每张卡额外掷一次卡面（迁移 `v61` 给祈愿流水增加 `variant` 列）：闪光卡面重复转化精华 +50%、星耀 +100%，稀有度越高越容易出（SSR 星耀 12% / 闪光 28%，SR 4% / 16%，R 1% / 8%）；翻牌结果、召唤记录、详情条与摘要均带对应缎带/徽章，纯函数 `islandPlusRollVariant` / `islandPlusVariantEssence` 可注入随机源便于确定性测试。
  - **出金庆祝与惊喜演出**：结果页新增不拦截点击的出金庆祝层（多金「双黄蛋 / 三黄蛋」、命定必中、硬保底出金、星耀卡面各有专属标题与徽章，下一步操作即收场）；流星撞击瞬间叠加全屏冲击闪光；「一键揭晓」改为逐张级联翻牌；顶部星尘数字滚动、心愿值满格呼吸光、星耀卡面虹彩描边与闪光扫光、十连结果摘要新增星耀/闪光卡面统计。

- 立体书源工程 `xuebu-3d-book/` 纳入仓库（v1.2.0 的 `src/`、`scripts/`、`docs/`、`package.json`、README 与源工程 `.gitignore`）：学境与学补同一仓库维护，构建与验收脚本随源码同批更新（`docs/MOBILE-UX.md` 同步说明）。

### 修复

- AI 配置全部收口到管理后台网页（`admin_ai_config` / `admin_ai_config_save` / `admin_ai_models`）：上游平台 Base URL 缺省内置为 `https://ai.88wk.org/v1`（留空即用默认，仍可改填其他 http(s) 地址入库），模型列表固定走 `{base_url}/models`，下拉可选也可手输模型名；Key 继续 sodium secretbox 加密落库、回显只给掩码，留空保留原值；Key 明文在单次请求内缓存复用（不再被 `/api.php` 启动阶段与流式请求重复解密）；补全 Key/Base URL/模型名长度与非空、URL 格式校验，未配置或解密失败时给出明确提示。同时移除对 `AI_API_KEY`/`AI_BASE_URL`/`AI_MODEL` 环境变量的回退，后台页面即为唯一配置入口。
- 化学小岛战队加成计算：`islandPlusSquadBonusesFrom` 此前将 `islandPlusCardsOwned` 返回的 `['level'=>, 'copies'=>]` 数组直接 `(int)` 强转（恒为 1），导致升级元素卡后实战闯关、领主战与「一键最强编队」的加成始终按 Lv.1 计算；现正确读取等级并叠加星魂（向后兼容标量等级表），升级后战力立即生效。
- 祈愿动画「跳过动画」旧逻辑在接口尚未返回时直接切回 `idle` 但不复位 `pulling`、忽略返回结果，导致星尘已扣却看不到卡牌且必须关闭重开弹窗；现改为等待结果一到立即揭晓，保证不丢结果、不卡按钮状态。

### 安全

- `/api.php` 入口新增 action 白名单闸门（`public/php/core/00_action_gate.php` + `23_action_registry.php`）：未知 action 立即返回 HTTP 404 结构化 JSON，缺少/非法参数返回 400，不再走完会话、SQLite 迁移与日志扫描后才回 200「未知操作」；同时对未知探测按 IP 限流（默认 30 次/60s，超限 429）、加每 IP 并发上限（默认 8，防慢请求占满 PHP-FPM worker），慢请求（默认 ≥2s）写入 `runtime/logs/slow-requests.log`。白名单由 `tools/action-registry-check.php` 校验/生成，当前覆盖 361 个 action。
- 安全扫描伪 Cron 不再在 Web 请求内同步降级：`triggerSecurityScan` 异步启动失败时（宝塔等禁用 `popen/shell_exec/exec/proc_open` 的环境）只记录失败并跳过，不再同步跑 `phpSecurityScan` 阻塞任意接口到超时；仅管理员显式「立即扫描」（`security_scan_force`）允许同步降级。
- 部署配置收紧：`deploy/nginx-studyscape.conf` 将 `/api.php` 的 `fastcgi_read_timeout` 由 600s 降为 120s，增加 connect/send/body 超时与每 IP `limit_req`（20r/s，突发 60）/`limit_conn`（20）并返回 JSON 429/503；`deploy/php-fpm-www.conf` 注明超时分层，`server.env.example` 增加闸门相关可调项。

## [0.10.0] - 2027-01-01

### 新增

- 有机化学 3D 立体书升级至 **v1.2.0**（学习闭环首批 + 进度与桥接加固）：概念驱动核心题库 **20 概念 × 4 题 = 80 题**（单选/判断/填空，解析、常见误解、错因跳转；AI 起草 + 规则复核，标注 `provisional` 待教师人工确认）；概念掌握口径（间隔 ≥24h 再答对或应用层迁移答对才标「已掌握」，答错即撤销，概念/页面/章节三口径对账）。进度存储 schema **v3**（尝试、概念掌握、复习、历史、阅读位置、重置墓碑），支持导出/导入、多端按条目 newest-wins 合并与撤销；桥接协议 **v2**（requestId 幂等、ack、过期 revision 拒绝、schema 校验、origin 白名单、超时重试），**v1 宿主全兼容**。无障碍：文字阅读版 DOM、3D 模型文字等价说明与键盘旋转、弹窗 inert + 焦点圈定 + Esc 还原、跳转链接。学习闭环：错题本、Leitner 间隔复习（1/3/7/14 天）、化工材料 7 个微单元专业学习路径、检索规范化（上下标/全半角/同义词/相关性排序）。
- 立体书在线运行改为 **HTML 轻壳 + 外置 defer 脚本（vendor/app 内容哈希）+ 外置 meta/structures(.gz) + 内容哈希 PDF 分片**：学境内置部署沿用 4 个 7 MiB 分片（内容不变，文件名换成内容哈希），由 nginx 的 HTTP Range 206 按需渐进读取（本地等价 Range 服务实测首屏约 2.2 MB）；服务器不支持 Range 时自动整片缓存并本地切片，Range 失败回退整片拼接。Service Worker 仅在 https/localhost 的独立页注册（嵌入 iframe 不注册）。

### 变更

- 学境侧立体书静态资产由 5.02 MB 内联 HTML + 4 分片改为 0.09 MB 轻壳 + 外置资源（app / vendor / pdf.worker / meta / structures）；无后端接口或数据库迁移，宿主 `organic-chemistry.vue` 仍按桥接 v1（book:ready / book:spread / book:progress ↔ book:progress:set / book:goto / book:ping）通信。独立发布站 xuebu-3d-book.pages.dev 仍使用按章预切的 111 个 PDF 单元（首屏只拉当前跨页所在单元；Cloudflare Pages 不支持 HTTP Range）——两套产物同源同版本 1.2.0，仅在线加载通道不同。

### 修复

- 手机端单页阅读的 3.4 秒长提示在宿主（StudyScape iframe）内不再弹出，避免遮挡首屏书页；仅在独立页显示（合并并行会话的嵌入提示修复；同时把验收脚本等待「跨页两页都就绪」而非固定 1.8 秒，兼容 Range 分片加载）。

## [0.9.0] - 2027-01-01

### 新增

- 手机端观感升级（第 12 轮）：**化学小岛** — 两行紧凑头部、手机满宽竖屏 3D 海岛（约 360×304px，取消 640px 最小横滑宽）、当前站点「基础/进阶/挑战」三关直达条；卡片按「先玩后养成」重排为海岛 → 闯关 → 每日试炼 → 错题 → 元素秘境 → 图鉴/领主 → 炼金 → 委托 → 建设 → 成就；答题弹窗改为贴底通栏抽屉（22px 上圆角、实色表面、拖拽把手、上滑入场、内容独立滚动、底部固定大号「下一题」）。**PK 擂台** — 外层四模式分段 + 设置/分享/全屏三图标，筛选与挑战信息收进可折叠面板；内嵌擂台隐藏重复品牌/模式下拉，配置入口收为 ⚙️，手机显示 52px 并排紧凑比分条、≥46px 大按钮选项与最底部吸底抢答（状态/道具在抢答上方），横屏改左右比分窄栏 + 两列选项。**小游戏大厅** — 手机单列满宽卡片、快捷入口双列且文案完整换行、玩法速览双列；手机端隐藏大厅/小岛/PK/立体书页的 AI 悬浮球，其他学习页与桌面端保留。**3D 立体书** — ≤820px 及手机横屏默认单页大图近读、底部学习抽屉折叠为页签、顶部工具条单行紧凑横滑、翻页栏固定在 3D 舞台内不被抽屉遮挡；支持左右滑动翻页、双击与双指捏合缩放/平移、对开总览切换；宿主新增状态点/章节/刷新/全屏的紧凑书页栏，手机全屏模式铺满 100dvh 并支持 Esc 退出；重同步 Clayden 1298 页构建（含哈希 PDF 分片与独立 worker）。详见 [`docs/MOBILE-UX.md`](docs/MOBILE-UX.md) 与 [`docs/GAMES.md`](docs/GAMES.md) 第 12 轮。

### 变更

- 手机端断点延续 `useIsMobile`（宽度 <768px，或粗指针手机横屏 ≤1024×500）；游戏、立体书与宿主沉浸布局仅在手机断点生效。PK 横屏内层改窄边比分栏以给题目让宽，立体书横屏压缩工具条并隐藏自动引导长提示（嵌入宿主时不再弹提示盖住书页）。化学小岛横屏场景压至 32dvh 并切换为紧凑标注（当前站 + 基地/漂流瓶/领主），避免横屏气泡互相叠压、站点条被底部导航挡住。
- 仓库工程卫生：修复 `student.css` 格式与 `AttemptRunner.vue` 定时器/UnoCSS 类顺序的 4 条既有 ESLint 问题，`npx eslint src` 0 error / 0 warning；`npm run build` 生产构建通过并同步到本地 `public/StudyScape/`（该目录与运行时数据库按仓库规则不入库）。

### 修复

- 化学小岛弹层按 Naive UI 实际 DOM 类名 `.n-card-content` 绑定滚动（原 `.n-card__content` 选择器未命中，长题/领主 HUD/祈愿等内容可能被截断）；答题抽屉改为不透明表面并补 `overscroll-behavior: contain`，避免彩色海岛透底降低可读性。
- 立体书嵌入宿主后首屏不再被「单页阅读已开启」长提示遮挡；翻页、缩放、抽屉与宿主全屏切换后重新计算相机与画布，退出全屏恢复原宿主布局。PK 原 `prefers-reduced-motion` 媒体块在合并后正确闭合，手机紧凑规则不受动画偏好限制。

## [0.8.0] - 2027-01-01

### 新增

- 游戏板块第 11 轮「更加立体 × 更可玩」（含合入第 10 轮可玩度进阶）：**3D 领主战场** —— 新增 `IslandBossArena3D.vue`，领主答题弹窗内实时 WebGL 战场：5 位元素领主各有程序化 3D 造型与待机/狂暴/受击/击败动画，我方出战 3 元素精灵按连击发射元素弹、护盾泡/生命药剂/元素爆裂与五位领主回合技能均有 3D 演出（酸雨/龙息/紫电/护甲波纹/洪流），受击镜头震动、护甲光环随 `armorLeft`/phase 显隐，可拖动旋转视角与「收起 3D 战场」，WebGL 不可用自动回退 2D BossAvatar HUD。**全新玩法「元素秘境 · 3D 晶洞共鸣」** —— 新增 `IslandRealm.vue` + `IslandRealmScene3D.vue` + `realmFormula.js`：3D 晶洞中 9 种元素水晶（H/O/C/N/S/Cl/Na/Fe/Ca）可拖动旋转与射线点击，按化学式原子计数收集元素（顺序不限、计数须精确相等，点多则「元素过量」断连击扣 2 秒），5 个来自炼金工坊的化合物目标 / 120 秒；服务端权威（迁移 v58 `game_island_realm_runs` / `game_island_realm_scores`，新接口 `game_island_realm_bootstrap`(GET) / `game_island_realm_leaderboard`(GET，all|week) / `game_island_realm_start` / `game_island_realm_submit` / `game_island_realm_abandon`）出题不下发答案、校验计数与连击重算得分、幂等提交、每日首胜 +15✦ +8✨ 走 `islandClaimOnce` 台账、总榜/周榜；**小岛 3D 场景出战精灵** —— `IslandScene3D.vue` 新增 `squad` prop，3 张出战卡化为环绕基地的发光水晶精灵（可点击跳到元素图鉴，参观好友时显示好友出战队）；**PK 擂台 3D 立体舞台** —— `pk-arena.html`（仍单文件零依赖）新增手写透视投影 Canvas `#arenaBg`（旋转擂台法阵环网 + 应援光柱 + 线框八面体 + 90 颗景深粒子，尊重 reduced-motion）与 CSS 3D 选手席位/题卡翻入/立体选项与按键/3D 奖杯；零新增 npm 依赖，桌面移动端及禁用 WebGL 降级均已验证。详见 `docs/GAMES.md` 第 11 轮。
- 有机化学 3D 立体书接入学生端：新增页面 `/app/books/organic-chemistry`（`views/user/books/organic-chemistry.vue`，`AppPage full` 弹性高度，手机端 iframe 吃满内容区且不产生外层滚动条）与侧栏「学习」分组入口；立体书升级为 Clayden《有机化学》1298 页全书版（PDF.js 渲染原书矢量页 + 46 个 RDKit 精标分子 + 1860 种矢量骨架 / 6144 个页面插图实例 + 12 个装置/谱图/轨道 + 3894 道随堂检测 + 蛋仔实验室与实验录屏），静态目录 `public/apps/organic-book/`（`index.html` 6.0 MB + 4 个同源 PDF 分片共 26.6 MB）以 `?embed=1` + `postMessage` v1 嵌入：`book:ready` / `book:spread` / `book:progress` ↔ `book:progress:set` / `book:goto` / `book:ping`，spread 形如 `pdf-16`；新增迁移 v50 `book_progress` 表与 `book_progress_get`(GET) / `book_progress_save`(POST，走 CSRF，按 1298×3=3894 题 qid 白名单清洗、兼容旧版 27 题并记录上次跨页) 接口，实现跨设备进度云同步，接口不可用时退回立体书本机进度。
- 化学小岛建模升级 **WebGL 实时三维渲染**（新增依赖 `three`，仅在小岛页动态分包加载）：`IslandScene3D.vue` 用噪声高度场与顶点着色生成真 3D 地形（湿沙/沙滩/草地/岩壁/雪顶）、自定义 GLSL 海面（波浪法线、菲涅尔、高光、岸线泡沫）与多部件三维建筑（含旋转灯塔光束、跨谷拱桥、鼓风曲面帆船、电子公转原子雕塑、等级变化的研究基地等）；支持拖动旋转/缩放、点击模型直接选站、镜头预设与环绕巡航、平滑昼夜光影过渡；WebGL 不可用或加载失败自动回退原 SVG 场景（`IslandSceneSvg.vue`）。合并后需执行依赖安装（`npm install` 或 `pnpm install`）。

- 游戏板块第 8 轮大更新：**PK 好友挑战短码** —— `game_pk_challenge_create` 改为生成 8 位 base62 短码（去掉易混的 0/O/1/I/l，冲突重试），链接形如 `#/app/games/pk?c=Ab3xK9pQ`，题目/答案/配置只存服务端；`game_pk_challenge_get` / `game_pk_challenge_submit` 同时接受 8 位短码与旧 24 位十六进制 token，旧 `?challenge=` 长链继续兼容读取但不再生成；挑战接口返回 `expires_at`，PK 页显示截止时间与短链字符数。**化学小岛 2.0 建模** —— 新增 `IslandScene.vue` 纯 SVG 等距分层海岛（海面/波浪/云/太阳、崖壁-沙滩-草地立体岛体、6 站各自独立建筑艺术、中央研究基地、飞鸟、夜间面纱、每日漂流瓶，站点含选中/未解锁/待建/星级/Lv 徽标与键盘 `Enter/Space`、`aria-label`，尊重减少动效）。**小岛建设玩法（星尘经济，迁移 v52）** —— 新增 `game_island_state` / `game_island_buildings`；首通每关 +10 星尘并自动建成站点 Lv1，打卡 +5、每日试炼首次达标 +15、每日漂流瓶 6–12（每日一次），站点 Lv2/3 花 30/60 星尘升到 5/10 星尘每小时，研究基地 Lv2–Lv5 花 40/80/150/260 让全岛产出每级 +10%；新增 `game_island_build_upgrade` / `game_island_harvest` / `game_island_gift`，`game_island_bootstrap` 返回 `build`，`save_progress`/`checkin`/`daily_submit` 回包带 `dust_awarded` 与最新 `build`；老用户首次进入自动补建历史已通关站点并按历史通关数补发星尘。小岛页面新增「岛屿建设」与「元素图鉴（18 格）」卡片、星尘/基地等级标签与图例；大厅文案同步更新。详见 `docs/GAMES.md`。

- 游戏板块第 7 轮打磨：PK 擂台新增暂停/继续（Esc 或工具栏按钮，切出页面自动暂停，暂停遮罩盖住题目防偷看；恢复后按剩余时间继续倒计时并重新调度 AI）；小岛答题支持键盘（数字 1–8 / 字母 A–H 选项、Enter 下一题）与音效开关（`ss-island-sound` 持久化），答题弹窗显示本局通过线所需答对题数；小岛错题本清空改为二次确认并显示云端同步状态；游戏大厅新增「今日岛主试炼 / 继续闯关 / 60 秒冲刺 / 错题重练」快速开始直达（小岛支持 `?daily=1` / `?review=1` / `?node=xx&level=n`，PK 支持 `?mode=sprint|ai|local`）；整体体验新增「跳到主要内容」链接、长页面「回到顶部」按钮（移动端避开底部 tab 栏）。详见 `docs/GAMES.md`。

- 游戏板块第 5 轮优化：化学小岛题库判题后回传正确答案与解析（`game_island_answer`），选项高亮、逐题回顾与本地错题本对题库题同样生效；新增 `game_island_power`（POST，「🔍 排除两项」对题库题由服务端按会话 + 题号确定性给出两个错误选项，重复调用结果一致）；PK 擂台赛 `pk.vue` 增加「限时冲刺」模式入口，冲刺模式支持题库题服务端判题，`game_pk_answer` 在答对或进入补答后回传答案与解析用于揭晓高亮与赛后回顾；题库题对局结束自动续取新题并换判题会话（`ss-pk-end.usesServer` + `SS_PK.setQuestions(items, { start: false })`），「再来一局」可继续用题库题；游戏大厅改为「玩法速览」并展示今日试炼状态与本机错题数，题量文案更新为 176 / 184。详见 `docs/GAMES.md`。

- 游戏板块第 6 轮优化：化学小岛错题本云端同步（迁移 v49 `game_island_wrong_book`，新接口 `game_island_wrong_list`(GET) / `game_island_wrong_add`(单次最多 50 题) / `game_island_wrong_remove` / `game_island_wrong_clear`，进入页面时本机错题与云端并集合并并补传，新增/移除/清空实时同步，换设备可继续重练，离线仍用本机缓存）；PK 题库题开放「🔍 排除两项」（`game_pk_power`，arena 通过 `ss-pk-power` 桥接，与 `game_island_power` 共用确定性排除逻辑）且题库题也能生成好友挑战短链（`game_pk_challenge_create` 支持 `payload.session` 从判题会话快照出题，答案不经过浏览器）；新增 PK 擂台成就（`gamePkAchievements` 六项，随 `game_pk_stats` / `game_pk_result_submit` 返回，`pk.vue` 展示「擂台成就」卡）。详见 `docs/GAMES.md`。

### 变更

- 手机端全站适配：`useIsMobile` 重新区分手机 / 平板 / 桌面并支持手机横屏；新增 320–430px 断点的全局响应式规则（表单、表格、卡片、标签页、弹层、长文本不再溢出，输入框 16px 防 iOS 聚焦放大，动态视口高度避免底部导航被地址栏遮挡）；用户端抽屉与底部导航、横屏紧凑栏、答题卡与选项触控区、学习记录卡片列表、题库筛选、社区筛选、PK 与小岛横滑地图等按小屏重排；手机端降低毛玻璃模糊开销并适配 `prefers-reduced-motion` / `prefers-reduced-transparency`；补回 `/app/ai` 路由，`attempt_get` 加入只读 CSRF 白名单。
- 手机端公开页与弹层补全：欢迎页展开菜单、横屏导航链接与登录页标签/找回密码链接补足触控命中区；弹窗与抽屉关闭按钮放大到 44px（图标不变）；滑动验证码按容器等比缩放并同步换算拖拽坐标（换图按钮 40px）；资料需求弹窗、「举一反三」抽屉与结果面板提示字号适配小屏。
- 学生端键盘可达性：知识点卡片与复习队列、笔记与收藏标题、课程卡片/关联知识点/课时列表、社区帖子/作者/粉丝列表、私信会话、关于页二维码卡片改为原生链接或补全 button/link 语义与 Enter/Space 操作；题号编号改为原生按钮并提高文字对比度。
- 游戏板块性能与名次：每日岛主试炼榜的连续达标天数改为一次查询批量计算（去掉每位上榜用户一次查询的 N+1）；榜单内部上限提升到 1000 名，100 名之后也能拿到真实名次（接口 `limit` 仍限制 50）；小岛页面总榜直接复用 `game_island_bootstrap` 的榜单与名次，不再重复请求榜单接口。

### 修复

- 游戏板块迁移编号碰撞：第 10 轮在 `19_games.php` 使用的 `_runOnce($db, 55, …)` 与主干 `05_db_schema.php` 已占用的 v55（自由组卷）/v56（疯狂刷题）冲突，且 `05_db_schema.php` 先执行，导致已有库上第 10 轮的 `pull_tickets` 列与 `game_island_quest_progress`/`game_island_claims` 表会被静默跳过（委托/祈愿券功能报错）；已将第 10 轮迁移改号为 **v57**（迁移体幂等，老库/新库均可正确补跑），新增元素秘境迁移使用 v58。
- 游戏板块第 8 轮修复：PK 好友挑战链接此前 24 位十六进制 token 仍偏长、分享后无过期时间展示 → 改为 8 位短码并展示截止时间与短链全文；小岛地图此前只是 6 个 emoji 圆点贴在渐变色块上、无立体建模与建设玩法 → 用分层等距 SVG 场景与站点建筑模型重做，并新增星尘/站点升级/基地加成/挂机产出/每日漂流瓶/图鉴的养成闭环；补 `save_progress` 首通奖励与站点自动建成的原子校验、基地/站点升级与收取的未解锁/满级/星尘不足/零待收拒绝路径。

- 游戏板块第 7 轮修复：PK 冲刺模式题池答空时错误落入双人结算 → 改为冲刺结算；冲刺/对战中题库题判题结果写回共享题目对象导致同题再遇跳过服务端判题、甚至被 `buildChallenge` 当内置题导出 → 答案只存本局缓存（`answerCache`），`setQuestions` 深拷贝题源、`buildChallenge` 只导出原生带答案的内置题；重新开局/切换模式后上一局在途的判题、回顾响应与揭晓倒计时不再推进新局（`runId` 令牌）；揭晓/结束等待回顾期间重开不再串局；选项支持到 H（题库 6 选项此前显示为 `?` 且键盘无法作答）；注入题源时禁用内置学科/难度筛选下拉避免误触重开；小岛本地两选项题使用「排除两项」不再白白扣次数；判题请求失败不再直接判错扣心，而是保留作答并提示「重试判题」（后端 `game_island_answer` / `game_pk_answer` 对已判过的同一次作答幂等回放结果，不重复落库、首答错不泄题）；小岛「下一题」连点不会跳题，判题中/结算中按钮防重入；小岛 `game_island_save_progress` 尝试次数此前只在首次通关 +1（失败与重复挑战都不累计）→ 新增 `completed` 参数由前端在结算时传 1、答题心跳传 0，旧客户端未传时保留兼容口径，关卡列表「已尝试 N 次」恢复真实；小岛结算保存失败可在结算页「重试保存」。
- 整体体验修复：好友挑战链接打开时若接口晚于 iframe 加载完成，挑战不再停留在普通模式（`onIframeLoad` 与数据到达后均调用幂等的 `applyChallengeIfReady`）；PK 取题/取学科/榜单切换增加请求序号防旧响应覆盖；桌面通知弹窗点击通知跳转后自动收起，切换页面都刷新私信未读（私信页读完角标及时归零）且旧响应不覆盖新读数；PK 外层只接受本页 iframe 发来的判题/道具消息。

- 找回密码走通：第二步（已确认账号后）改为与第一步一致的弹窗式滑动验证（`reset` 用途），修复原逻辑引用未定义的拼图数据与处理函数、无法完成安全验证的问题；验证失败后后端已作废旧图，弹窗自动换新图再试（不必手点换图）；查询或重置失败时后端已消耗一次性验证标记，前端同步复位为「点击验证」。
- 认证表单与无障碍：登录 / 注册 / 找回密码输入补充原生 `autocomplete`（username、current-password、new-password、email、one-time-code）与数字键盘 `inputmode`；登录页「返回首页 / 忘记密码？ / ← 返回登录」改为带 `href` 的链接，支持 Tab 聚焦 + Enter 触发并显示焦点环。
- 表单校验健壮性：自由刷题、后台角色/用户 CRUD、资源权限弹窗的 `validate()` 失败改为正常返回，不再产生未捕获的 Promise rejection；开始刷题增加防重复点击。
- 页面元信息：`index.html` 语言标记改为 `zh-CN`；欢迎页标题不再重复拼接站点全名（标题等于站点全名时不再追加后缀）。
- 前端代码规范：清理 ESLint 8 处报错（模板组件 PascalCase、`defineProps` 顺序、CSS 格式、空行与链式换行），`npx eslint src` 恢复 0 error / 0 warning。
- 首页活动告警：关闭按钮不再因事件冒泡误跳活动页，活动入口改为可键盘聚焦的独立链接。
- 异步加载竞态：课程/知识点/社区列表筛选、课程课时切换、私信会话切换、学习台今日数据与学习报告（7/30/90 天）增加请求序号校验，旧响应晚到不再覆盖新结果或误关加载态。
- 修复化学小岛从题库取题后关卡类型与道具未重置（上一局为每日试炼/错题重练时结算与道具错乱）、护心盾点击激活后下一次答错仍扣爱心、题库题答错不收录错题本、答题弹窗在取题完成前闪现空题等问题；修复 PK 擂台赛每局只从题池前 N 题抽题（176 题题库实际只用前 10 题）、好友挑战答错误进入影子对手补答、题库判题答对后揭晓不显示正确答案、`game_pk_questions` 清理会话时误踢同一用户的小岛关卡会话等问题。

### 安全

- 口令强度策略统一：新增 `passwordPolicyError()`（`core/04_config_and_auth.php`），注册 / 重置密码 / 修改密码 / 后台建号（`create_root`、`admin_create_user`）统一校验新口令——8–128 位，拒绝常见弱口令、纯重复字符与纯连续序列，不得与用户名或邮箱相同（用户名 ≥ 4 位时也不得包含用户名），少于 12 位须含字母 / 数字 / 符号中的至少两类；校验放在消耗滑动验证与邮箱验证码之前，失败不烧一次性凭证；登录不校验、旧口令照常可用；前端注册 / 找回 / 改密 / 后台建号同步预检并更新提示文案。
- 资料需求交付闭环（迁移 v51 `material_request_deliveries`）：管理员处理需求时可关联一份或多份已通过审核的资料，用户端「资料需求」直接展示并可下载；`admin_material_request_update` 支持 `material_ids` 并校验资料存在/已审核，`admin_material_request_list` 与 `material_request_list_mine` 返回 `deliveries`；标记「已满足」须关联资料或填写处理说明，拒绝须填写原因；状态/说明/关联变化时通过站内通知（`type=material_request`）提醒需求人。详见 `docs/MATERIAL_REQUESTS.md`。

### 变更

- 后台「资料需求」与「反馈处理 → 资料需求」统一复用 `MaterialRequestInbox` 组件，支持远程搜索并多选关联交付资料；用户端需求卡片展示关联资料及下载按钮，通知面板补充资料需求图标。
- 自由组卷（学生个人试卷）：新增「自由组卷」页（`/app/free-paper`）与接口 `paper_bank_list` / `free_paper_list` / `free_paper_get` / `free_paper_save` / `free_paper_delete` / `free_paper_start`，支持按学段、科目、题型、难度、关键词选题，试题栏本地持久化，自定义题目顺序与分值并保存为「我的试卷」后开始考试；个人试卷仅本人可见，官方试卷接口、管理端组卷管理与公开统计均不暴露个人试卷。
- 疯狂刷题：新增「疯狂刷题」页（`/app/crazy`）与接口 `crazy_start` / `crazy_get` / `crazy_check` / `crazy_mark` / `crazy_finish`，支持从试题栏、我的试卷或随机抽题开始，逐题提交即时判分、公布答案与解析，主观题自评，连对/进度/正确率/得分统计与错题重练；学习记录新增「疯狂刷题」分类与得分显示，可从历史恢复未完成的疯狂刷题。疯狂刷题同样计入每日刷题配额。
- 数据库迁移 v49/v50：`papers.is_personal`、`exam_attempts.practice_mode` / `title` / `point_overrides`；组卷考试按 `paper_questions.points` 判分，疯狂刷题从试卷启动时沿用该试卷自定义分值。
- 入口整合：学习首页、自由刷题页、考试中心、用户侧栏/移动抽屉/底部导航与路由标题新增「自由组卷」「疯狂刷题」入口。

### 变更

- 学生端视觉更新：统一桌面侧栏、移动导航与浅深色样式；首页突出今日学习入口，重排快捷入口与资源概览；今日学习台突出行动顺序并优化小屏统计与学习报告布局。
- 刷题体验优化：刷题入口增加学习目标提示、常用题量快捷选择与清晰的开始操作；答题中增加作答进度、自动保存状态、提交答卷文案和移动端横向题号导航；选项增加选中反馈与自动保存提示。
- 作答回顾优化：结果页支持按错题和未作答筛选、保留原题号，批量加入错题时标明成功与失败；移动端历史记录改用卡片，「我的作答」可直接回到未完成的刷题或考试；修复手动提交时跳过未答题确认的问题。
- 在线考试中心视觉统一：可参加的试卷改为卡片网格与深绿横幅，试卷详情页补充返回入口和题型预览，答题页工具栏与题卡改为实色卡片，与学习首页 / 自由刷题保持一致。
- 课程中心视觉统一：课程列表改为深绿横幅与实色课程卡片，封面、筛选区与「继续学习」入口重排；课程详情页改为实色头部与学习面板，课时目录高亮当前课并支持键盘操作；修复筛选框未选择时占位文字不显示、进度条沿用默认蓝的问题。

### 修复

- 修复 `attempt_get` 读接口未在 CSRF 白名单导致「继续作答」请求失败；修复考试/刷题时长校验把 SQLite 的 UTC `started_at` 当本地时间解析、刚开考即误报「已超时」的问题。
- 答题自动保存加固：练习模式先恢复本机草稿、合并服务器草稿后再串行同步，请求途中产生的新答案不会被旧请求覆盖；修复草稿加载完成前可能把空答案写回服务器的问题；保存失败时保留本机副本并支持「暂存草稿」手动重试。
- 考试答题（组卷考试）改为本机自动保存草稿，刷新或重进后自动恢复；离开答题页、切到后台或关闭页面时兜底落盘未保存的作答。
- 修复「选择答案后会自动保存草稿」提示与首个选项挤在同一行的问题；选项整行可点、深色模式下题号编号清晰可见。

## [0.6.0] - 2026-12-28

### 新增

- 小游戏可玩性再升级：好友挑战新增回执成绩（迁移 v48 `game_pk_challenge_results`，新接口 `game_pk_challenge_submit`(POST)，`game_pk_challenge_get` 返回已挑战人数/最高分/我的最佳与名次，`pk.vue` 顶部展示挑战统计与「是否超过发起人」提示）；PK 排行榜/战绩与小岛榜单支持「总榜 / 本周」切换（`game_pk_stats` 与 `game_island_leaderboard` 新增 `range=week`，分别按近 7 天对局与近 7 天通关/打卡统计）；化学小岛新增本地错题本「📕 错题重练」（答错自动收录到 `localStorage`，重练答对自动移出，支持一键清空与最多 20 题重练局）。详见 `docs/GAMES.md`。
- 小游戏战绩与榜单闭环：新增迁移 v47 `game_pk_results` 表与 `game_pk_result_submit`(POST) / `game_pk_stats`(GET) 接口，PK 每局结束自动上报模式、双方得分、回合、评级与胜平负，`pk.vue` 展示「我的 PK 战绩」与全站 PK 排行榜；新增 `game_island_daily_leaderboard`(GET) 每日岛主试炼榜（连续达标 → 累计达标 → 最好成绩）与前端「🏆 试炼榜」弹窗；`game_island_bootstrap` 返回当日试炼摘要，小游戏入口页展示 PK 最高分/排名与试炼连胜。详见 `docs/GAMES.md`。
- 小游戏可玩性升级：PK 擂台赛新增 60 秒「限时冲刺」（单人连击加分 / 答错扣 3 秒 / 本地最佳与 S/A/B/C 评级）、内置题库按学科与难度筛选、每 5 回合「双倍回合」、排除两项与冻结对手道具；化学小岛新增「每日岛主试炼」（迁移 v46 `game_island_daily`，按日期种子跨站抽 5 题，达标 60 分每日发一次积分并统计连胜，新接口 `game_island_daily_bootstrap` / `game_island_daily_submit`）、闯关道具（排除两项 / 护心盾 / 换一题）与六站知识速览卡。详见 `docs/GAMES.md`。
- 站内小游戏内容补齐：PK 擂台赛内置题库从 3 道示例扩充为 127 道覆盖九大学科、三级难度且附解析的精选题（`pk-arena.html` 的 `QUESTIONS`）；化学小岛 `NODE_QUESTIONS` 合并两支分支后六站 × 三关共 18 关、184 道递进题（含解析），原先空白的进阶关与挑战关全部可玩。
- 问答社区冷启动内容包：`data/seed/community-content.json`（四板块 28 篇主题帖、52 条楼中楼回复、点赞、8 条关注、3 组私信）与幂等导入脚本 `tools/seed_community_content.py`（自建 `community_seed_items` 标记表、支持 `--dry-run` 与 `--status pending`、复用现有用户并创建不可登录的锁定作者账号），详见 `docs/COMMUNITY.md` 第 7 节。
- 化学小岛题目后端化与服务端判题：新增 `game_island_questions`（按站点主题关键词过滤题库 + 难度分层随机抽题）与 `game_island_answer`（服务端判题，答案不下发前端，防作弊）；前端优先题库取题，题库不可用自动降级本地题池。
- PK 擂台赛内置题库扩充：另一分支新增的 49 道多学科题并入原 127 道题库（合并时轮换选项顺序，避免正确答案全部落在 A）。

### 变更

- 化学小岛动效打磨：答错抖动、连对升调音效、通关三连琶音 + 分数弹出 + 星星迸发彩带；PK 连对 ≥3 时音调升高与选手卡片「着火」脉冲。全部纯 CSS/WebAudio 合成，零外部资源，`prefers-reduced-motion` 自动回退。

## [0.5.0] - 2026-12-28

### 新增

- AI 悬浮球学习助手（`components/ai-ball/`）：用户端任意页面右下角悬浮球，点开即用对话面板；按「今日数据」给学习建议卡（到期复习/待攻克错题/签到/保持手感），建议项一键直达对应页面。后端新增 `ai_agent_plan` 流式接口（NDJSON：delta/card/action/done），登录即可用、不占用 AI 答疑每日配额；已配置 AI 时由模型按白名单动作生成规划，未配置或上游失败自动降级为本地规则建议。动作白名单双层校验（前端 `action-registry.js` + 后端 `aiAgentSanitizeActions`），写操作（刷题/签到）仅跳转到操作页由用户确认，不诱导直达提交。

### 变更

- 用户端导航统一为单一数据源（`layouts/user/nav.js`）：桌面侧栏、移动抽屉与顶栏标题共用同一份分组与标题映射，避免新增页面时漏入口/漏标题；补回桌面侧栏缺失的「我的作答」入口，移动端底部 tab 新增「学习台」直达今日学习台，桌面顶栏标题改为随路由动态显示。

### 修复

- 站内通知体验：修复移动端通知抽屉打开时不刷新、桌面未读角标为 0 仍显示的问题；桌面与移动通知面板统一为 `NotificationPanel`，新增未读高亮与圆点、按类型展示图标、相对时间、单条点击标记已读并跳转对应页面、加载更多分页与全部已读失败提示。

## [0.4.0] - 2026-12-28

### 新增

- 学习小游戏：做题 PK 擂台赛（HTML 单文件框架，双人抢答、题目可配置/注入）；化学小岛（六站三关、实时进度保存、每日打卡、小岛榜单）。详见 `docs/GAMES.md`。
- 小游戏精细化：PK 页可从题库按学科/学段/难度取单选题并注入；化学小岛新增成就、14 天打卡日历与今日推荐。
- 游戏趣味性：PK 连击加分、答错补答、倒计时提示音、赛后回顾与本地偏好；小岛爱心/连对/按成绩星级/逐题回顾，并补齐六站示例题。
- 问答社区（#12/#29）：板块、帖子、楼中楼回复、点赞、举报、图片上传、先审后发、后台内容审核与举报处理、禁言、置顶/精选、站内通知；用户端社区页与帖子详情，后台社区管理页。详见 `docs/COMMUNITY.md`。
- 社区社交：用户主页、关注/粉丝列表、关注流、私信（会话复用/未读/已读）、屏蔽、社区简介。
- 课程系统（#10/#4）：`courses/lessons/lesson_progress/lesson_question_links/course_knowledge_links`；用户端课程中心、课程详情、视频播放、进度保存、课后练习、知识点映射；管理端课程/课时编辑、视频上传、题目与知识点关联、学习进度查看；VIP 课程支持试看课时。
- 课程细节：课时单元分组（“单元 → 课时”）、视频续播（从上次位置继续）、课时图文摘要与课程介绍折叠。
- 课程资料：课时可关联资料中心文件，学生在课时页直接下载（沿用资料水印与权限）。
- 限额细化：用户级豁免开关 + 拦截日志（后台可查），活动限定壁纸包（活动期间才可选），VIP 统一生效日模型（预留）。
- 举一反三（#3）：按教材单元、难度与知识点标签匹配相似题，可勾选后直接开始练习。
- 免责声明同意留痕：首次登录弹窗阅读并勾选同意，按版本记录用户、时间、IP、UA（`user_consents`），后台可改文案与版本。
- 作文素材库：用户端新增素材库面板，可分页浏览历史上发布的全部素材，支持语言筛选与关键词搜索。
- 平台运营底座（`16_platform.php`）：`app_settings` 统一配置、积分流水 `point_logs`、VIP 流水 `vip_logs`、每日限额 `user_daily_quota`、日统计 `stats_daily`、统一审核队列 `audit_items`、用户壁纸投稿、头像框、活动与奖励、标签/教材单元、刷题草稿。
- 后台运营中心：配置分组编辑、限额总开关、积分/VIP 手工发放与流水、壁纸审核、一周岁活动配置与奖励发放、7/30/90 天数据看板。
- 后台审核中心：题目/资料/壁纸统一审核；题目标注（标签、考频、备注、教材版本/单元/章节）；标签与教材单元管理。
- 用户端：全屏不透明全局壁纸（用户端 + 管理后台）、VIP 中心（状态/权益/积分兑换/排行榜/头像框）、一周岁活动页、我的上传与题目投稿、作文素材页、身份选择与用户 ID 展示、免责声明、新手指引弹窗。
- 限额引擎与后台总开关（默认关闭，关闭时全量放行）：刷题/下载按日计数，下载按成功计数；VIP 与管理员的豁免规则可配置。
- 资料免费/VIP 分类与普通用户免费份数：VIP 资料在免费份数用完后提示开通 VIP；后台可登记资料来源与备注。
- 题库元数据：难度/标签/考频/教材单元筛选，题目备注与上传人（仅 root 可见）。
- 刷题增强：服务端自动保存与恢复草稿、完成页「再练一组」、root 刷题分析页（次数/题目数/用时）。
- 签到连续 30 天奖励 VIP（天数与周期可配置）；所有积分增减统一走流水。

- 外部题库 API 新增**资料通道**（`question-api.php?action=materials` / `material_meta`，Bearer 密钥鉴权，新模块 `modules/40_material_api.php`）：支持批量上传资料（multipart，单批 ≤10 个、单文件 ≤50MB，PDF 自动平台水印，源/成品双 SHA256 校验、失败自动回滚删除，按内容 SHA256 幂等可断点续传，`source_note` 记录来源密钥）、分页查询（科目/学段/可见性/分类/关键词/SHA256 反查，供脚本核验落库）、批量更新资料元数据（≤100 条/次，不触碰文件本体）。为此把家里云 bridge 客户端（`_bridge_storage` 等 4 个函数）并入 `core/21_router_helpers.php`（补回 `_bridge_storage_download`），`api.php` 与 `question-api.php` 共用同一实现，保留 `function_exists` 守卫防重复声明；压缩包仍只走站内「解压→确认」人工流程。API 自文档页同步补充三个端点说明。
- 协作规范 `CONTRIBUTING.md`、发布流程 `docs/RELEASE.md`、PR 模板；本更新日志。
- 部署脚本 `deploy/deploy-release.sh`（按 tag 部署：快照数据库 → 切 tag → 构建 → reload → 健康检查，失败自动回滚）与 `deploy/rollback.sh`（回滚，可选连数据库快照一起恢复）。
- 今日学习台（新模块 `modules/39_study_actions.php`，只读接口 `study_today` / `study_report`）：把散落在知识点复习队列、错题本、自由刷题、组卷考试、课程进度、小岛打卡与积分流水里的学习数据，聚合成「今日该做什么」（到期复习数、待消灭错题、今日正确率、下一个课时、未练完草稿、行动建议 Top3）与「过去 7/30/90 天学得怎么样」（每日趋势、整体正确率、薄弱知识点 Top5、分学科分布、课程完成数、打卡天数、积分净增）。**零新表、零迁移**，复习与掌握度口径与 `knowledge_learning_overview` 完全一致，错题「已攻克」按作答时间晚于加入错题本判定。用户端「今日学习台」页面已接入：行动建议 Top3、待复习/错题/下一课时预览、7/30/90 天学习报告与每日趋势图。
- 外部题库 API 增强：新增 API 账号登录令牌、密钥权限范围分级、分页查询、批量元数据/质量更新、删除与公开站点统计接口，配套后台「API 管理」密钥与权限管理页；另提供课程远程 HLS 导入命令行工具（仅仓库内使用，不通过 API 暴露）。
- AI 答疑与配置：用户端 VIP AI 题目辅导（流式作答、错题与题库页联动）及后台 AI 管理配置页面。

### 安全

- 初始 root 不再硬编码口令：`06_db_utils.php` 里补建 `lian` 时改为读环境变量 `INITIAL_ADMIN_PASSWORD`，未设置则随机生成 20 位口令并写入 `runtime/initial-admin-credentials.txt`（0600，不入库）。同步删除 `START-HERE.md` 中印出的管理员明文口令。
- 用户口令改为单向哈希（`password_hash`），兼容旧的可逆密文并在登录时自动升级；遗留迁移不再对已是哈希的口令二次哈希。
- 平台运营 / 课程系统的写接口强制 POST，堵住「GET 绕过 CSRF」改状态的路径。
- 前端富文本渲染改为 DOMParser + 标签/属性白名单，审核详情不再用 `innerHTML` 解析不可信内容。
- 积分、VIP、限额计数改为事务/条件更新，修复并发丢失更新与超额；审核处理加并发保护。
- 壁纸投稿增加尺寸预检、频率限制与文件名白名单；课程视频只允许 `purpose=course` 的媒体；资料存储名改用 CSPRNG。
- 媒体票据密钥并发创建与 Windows 可写判断问题修复，并补注册 `knowledge_media_ticket` 动作。
- 会员激活码不再批量明文下发（issue #6）：`member_list` 改为仅返回掩码 `code_masked`（前 4 后 2，中段星号）并移除 `code` 字段；新增 `member_code_reveal`（仅 root + POST/CSRF + 频率限制 + `log_admin_action` 审计）按需查看单条全文；后台会员管理页改为「查看并复制」逐条揭示，生成结果弹窗仍可一次性复制新码。
- 详细审查记录见 `docs/SECURITY-REVIEW.md`。

### 修复

- `knowledge_media_ticket` 动作之前没有在路由里注册，前端获取播放凭证会得到「未知操作」；现已接上 `knowledgeActionMediaTicket()`。
- 媒体播放凭证密钥的目录可写判断在 Windows 上会误判（ACL 可写但 `is_writable()` 返回 false），改为以实际写入结果为准。
- 知识点媒体上传支持 `purpose=course` 并在响应中返回 `token`，供课程课时直接引用。
- 学习首页四个统计数字（题库题目/科目数量/已发布试卷/学习资料）整站隐形：渐变文字引用了 `n-card` 作用域内不存在的 `--n-primary-color`，background 失效后 `-webkit-text-fill-color: transparent` 仍生效；改用全局主色 `--primary-color` 并加实色兜底，`.page-title` 同类问题一并修复。
- PK 擂台赛抢答按钮与题目脱节：移动端选手卡片改为并排置顶，两个抢答按钮与题目同屏（原先选手二的抢答在整页最底部，必须下滑才能抢答）；桌面端抢答条移入题目舞台紧贴题目下方，选手列垂直居中。
- 全站 CSS 变量审计：清理 13 个 naive-ui 从不输出（或仅在特定组件内）的 `--n-*` 变量引用约 190 处——`--n-primary-color(-suppl)`、`--n-color-primary(-embedded)`、`--n-error/success/warning/info`、`--n-text-color-2/3`、`--n-color-fill-soft`、`--n-color-hover` 等，统一改为真实的应用 token（新增 `--app-text-2/3`、`--app-success/warning/error/info`、`--app-fill-soft`、`--app-hover`，亮/暗两套）与 `rgb(var(--primary-color))`；并在 `glass.css` 为组件外使用的 `--n-color/--n-text-color/--n-border-color/...` 提供全局兜底。修复结果：次要文字恢复灰色层级、签到卡数字/选中态/危险与成功提示恢复配色、悬停高亮恢复生效、OCR 错误/审核状态颜色恢复。
- ECharts 图表颜色不解析 `var()`：仪表盘的图例/坐标轴文字与饼图描边改为通过 `utils/cssVar.js` 的 `readCssVar()` 取计算后的真实颜色，并以 `isDark` 作为 computed 依赖，主题切换时图表配色随之重算（Canvas/zrender 只接受具体色值）。
- PK 好友挑战分享链接过长：不再把整包题目 base64 塞进 URL，改为服务端保存挑战内容并只带 24 位随机 token（`game_pk_challenge_create` / `game_pk_challenge_get`，24 小时有效、带频率限制），旧长链接继续兼容。
- 全新安装无法引导（#7）：`exam.db` 打开补 `SQLITE3_OPEN_CREATE` 并初始化 `$db=null`；`ATTACH` 前自动创建题库文件所在目录；`06_db_utils.php` 的 questions 补列/回填/索引按实际 schema 定位，表不存在时跳过，不再把首次安装 die 在学段迁移上。
- **修复迁移号撞车导致 `api_keys` 表从未被创建**：`05_db_schema.php` 用 `_runOnce($db, 22, ...)` 与 `_runOnce($db, 23, ...)`（后者注释即「修复缺失的题库外部 API 密钥表」）建 `api_keys`，但 `16_platform.php:54` 已占用 v22、`17_courses.php:15` 已占用 v23；`api.php` 的加载顺序是 `core/05 → core/16 → core/17`，而 `_runOnce` 按 `schema_migrations.version` 精确判重，于是在任何已建过平台底座/课程表的库上，这两次建表都被当作「已应用」跳过，补救的那一行同样失效。现把建表迁到未被占用的 **v44**（本仓库 main 上 v40 已被 PK 擂台赛挑战表占用）：建表语句本身是 `CREATE TABLE IF NOT EXISTS`，缺表的库会补建，已有表的库执行无副作用，索引 `idx_api_keys_status` 同样随迁移建立。影响面：此前外部题库 API（`question-api.php`）无法签发与校验密钥，题目查询/批量导入/元数据更新/删除（含本次新增的 `quality`、`delete` 与审计表）整条通道不可用；修复后恢复。本地实测（迁移记录含 22/23 而 `api_keys` 缺失的库）：改前 `api_keys exists: false` → 改后日志 `✅ Migration v44`、表 10 列齐全、`idx_api_keys_status` 已建，二次请求不再重复执行（幂等）。
- 题库 API 管理界面补齐删除审计：后台新增只读接口 `question_api_delete_logs`（root 权限、分页、状态过滤、ID 数组解码），API 密钥页新增「删除审计日志」卡片展示每次外部删除请求的密钥、来源 IP、数量、删除 ID、状态与错误信息。
- **修复初始 root 身份被用户名硬编码绑死（issue #5）**：`currentUser()`/`isInitialRoot()` 以及用户管理各接口原先都以 `username === 'lian'` 判定初始 root，管理员改名或降级后会被每次请求的启动迁移刷回 root。现收敛到 `users.is_initial_root` 字段：一次性迁移为现存 lian 补标（v45），撤销/删除/禁用/授权/建 root 等校验统一按字段判断，授权动态通知改为广播给全体在职 root（初始 root 优先）。
- 后台「API 管理」页（`/StudyScape/api-keys`）此前只有路由注册、没有任何导航入口：UI 收口时其余管理页都归入了「运营中心 / 站点设置」，唯独这一页被漏掉，导致界面上看不到。现已在管理端侧栏补回 root 可见的「API 管理」入口（密钥页与路由本身未变，无需重新构建即可从菜单进入）。

### 变更

- UI 收口：后台「运营配置 / 内容审核 / 社区管理 / 刷题分析」合并为单一「运营中心」子导航，「引导设置 / 品牌设置」合并为「站点设置」；用户侧导航按学习/资源/社区/我的分组；会员激活并入 VIP 中心；个人资料页去掉与 VIP 中心重复的签到卡片。
- 性能专项（#17）：按 `EXPLAIN QUERY PLAN` 增加难度抽题、在线用户、课程进度、课程视频、通知、积分月度等索引；配置读取加请求内缓存；排行榜去掉 VIP 的 N+1 查询；课程视频鉴权提前放行非 VIP 课程；用户投稿壁纸超宽图缩放到 1920px 并降低编码质量。详见 `docs/PERFORMANCE.md`。
- 代码结构优化与死代码清理：删除 14 个无调用 PHP 辅助函数、4 个脚手架孤儿 Vue 页面与 10 个未使用前端 API 包装方法，移除未使用的 `zxf/captcha` 第三方库（约 2.1MB）及其自动加载器；将重复占用的迁移 v22/v23 重编号为 v41/v42（消除同号迁移被跳过的问题）；静态审计现在是 0 死函数 / 0 孤儿组件 / 0 前后端 action 缺口。
- 路由层结构拆分：将 `20_action_router.php` 顶部 294 行顶级辅助函数（存储桥、压缩包解压、滑动验证码、目录检查）抽离到 `core/21_router_helpers.php`，路由文件回归纯分派职责；将知识模块 7 处重复分页响应抽为 `knowledgePaginatedOut()`；删除未使用的 `pnpm-lock.yaml`（244KB），统一使用 `package-lock.json` 与 `npm ci`。
- 路由按业务域继续分派：将认证/公开会话（11 个 action）、会员激活与签到（10 个 action）、知识点与错题本（37 个 action）分别抽到 `modules/30_auth_actions.php`、`31_member_actions.php` 与 `22_knowledge_actions.php`，与既有的平台/课程/社区/游戏/AI 域分派保持同一模式。
- 路由彻底薄化：继续拆出用户资料/反馈/通知/设置（20 个 action → `32_user_actions.php`）、站点管理/作文素材/安全监控（25 个 → `33_site_actions.php`）、题库质检与 OCR 批次（13 个 → `34_ocr_actions.php`）、管理员与角色（16 个 → `35_admin_actions.php`）、题库管理与导入（15 个 → `36_question_actions.php`）、组卷考试与刷题（17 个 → `37_practice_actions.php`）、资料中心与下载（16 个 → `38_material_actions.php`），并清除知识模块 37 个重复残留 case；`20_action_router.php` 从 5564 行缩减到 81 行，成为纯分派入口，所有业务 action 由 `api.php` 按域加载。
- 前端质量与性能：抽出 `utils/chartOptions.js` 统一管理员/用户看板 4 处重复的 ECharts 分布饼图配置（减少约 130 行，保留暗色主题响应式依赖）；清理 ESLint 检出的 5 处死变量/死函数（含 PK 短链改造后遗留的 `encodePayload`）；二维码管理页图片加 `loading="lazy"`。
- 前端静态检查清零：按项目 ESLint 规则统一 39 个文件的格式，修复登录页未使用 ref、两处 `computed` 声明顺序、OCR 正则全角字符范围与潜在回溯风险、JSDoc 返回值描述；`npx eslint src --ext .js,.vue` 现为 0 error / 0 warning。
- 题库查询性能（13.6 万题真实数据压测）：新增迁移 v43 的 `education_level + quality` 复合索引（16.63ms → 0.24ms）；PK 取题改为随机起点批量取候选 + 洗牌，替代 30 次大 OFFSET 逐题回表（约 1753ms → 23ms）。详见 `docs/PERFORMANCE.md`。
- 前端超大页面拆分：运营中心页（1412 → 1223 行）的积分调整、VIP 发放/收回、质量反馈奖励、壁纸审核 4 个弹窗拆为 `views/admin/operations/components/` 下的独立组件，父页面通过 `ref.open()` 与 `@done` 刷新回调衔接，行为不变。
- 学习记录体验：`AttemptTable` 增加加载态（加载时不再先闪「暂无数据」）、可定制空状态文案（考试历史 / 刷题历史各自提示）以及超过 10 条时自动分页；学习记录、在线考试、自由刷题三处调用同步传入 loading 状态。
- 空状态与移动端触控：题库浏览、资料中心在筛选无结果时显示引导文案与「清除筛选」按钮；登录/注册页进入自动聚焦账号输入框；触屏设备（`pointer: coarse`）下放大 `small` 按钮、分页项与标签页的点击区域。
- 前端公共工具抽取：新增 `utils/format.js`（`formatFileSize`、`optionLetter`、`materialRequestTagType`）与 `utils/clipboard.js`（`copyToClipboard`，复制失败时提示改为明确错误），`utils/knowledge.js` 增加 `isInternalMediaUrl`；17 个页面/组件中重复的本地实现统一改为引用公共工具（净减约 119 行）。
- 审核中心页拆分：`views/admin/audit/index.vue`（1098 → 937 行）的标签编辑与教材单元编辑弹窗拆为 `components/TagEditModal.vue`、`UnitEditModal.vue`，与运营中心弹窗保持同一 `ref.open()` / `@done` 模式。
- 社区管理页拆分：`views/admin/community/index.vue`（1164 → 686 行）的内容审核弹窗与举报处理弹窗拆为 `components/ContentReviewModal.vue`、`ReportHandleModal.vue`，状态/举报原因等映射集中到 `community/meta.js` 供页面与弹窗共用。
- 课程管理页拆分：`views/admin/courses/index.vue`（1004 → 532 行）的课程表单与课时表单弹窗拆为 `components/CourseFormModal.vue`、`LessonFormModal.vue`，下拉选项与 ID 列表归一化集中到 `courses/meta.js`。
- 管理员看板页拆分：`views/admin/dashboard/index.vue`（1240 → 622 行）的「安全监控 · 异常请求 IP」卡片及 IP 请求日志全屏弹窗（扫描/自检/封禁解封/日志复制下载）拆为 `components/SecurityMonitor.vue`，父页仅保留统计概览与图表区。
- 修复知识模块 16 个已实现但未在路由接线的 action（笔记、收藏、复习、批量导入/发布/关联、覆盖度、转码状态等），前端调用不再返回「未知操作」。

## [0.1.0] - 2026-12-19

首个基线版本：把 2026-12-19 之前的 `main`（`a7db146`）标记为 v0.1.0。此后所有改动一律「分支 → PR → release」交付，不再直接推主分支或直接改线上。

### 包含（基线内近期已上线的改动）

- 修复(math)：裸 LaTeX 与混合定界符的公式渲染（`a7db146`）
- 修复(db)：历史数据规范化改为仅执行一次，避免十万级题目每次请求全表扫描导致接口卡顿（`05578e6`）
- 修复(dashboard)：题目/资料分布去掉 `LIMIT 8`，修正圆环图遗漏与占比偏差（`9239917`）
- 修复(questions)：题库列表题干摘要正确渲染公式（`9ea3418`）
- 新增(dashboard)：看板增设资料/下载/刷题/在线统计与月度总结（`3f10ce3`）
- 新增(member)：激活码改为 20 位短码并兼容旧长码（`22f124f`）

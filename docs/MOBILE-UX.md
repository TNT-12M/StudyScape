# 手机端阅读与小游戏观感（v0.9.0）

> 适用范围：学生端手机竖屏（360–430px）、手机横屏（≤1024×500）与桌面端（≥1280px）。本轮只改前端布局、手势与宿主展示，不新增 npm 依赖、不新增后端接口或数据库迁移。

## 1. 断点与总原则

- 手机判定沿用 `useIsMobile`：宽度 `<768px` 为手机；带手机 UA / 粗指针的横屏在宽 `≤1024px`、高 `<520px` 且宽大于高时仍按手机处理。
- 手机专属布局用 `.is-mobile-island` / `.is-mobile-pk` / `.is-mobile` 等页面级类限定；桌面保持原布局、原模式切换与双页对开。
- 游戏页与书页的手机端隐藏 `AiBall`（`layouts/user/index.vue` 的 `hideMobileAiBall`），普通学习页和桌面端保持原样。
- 移动端最小触控高度：主要选项 46px、主要操作按钮 42–46px、经典按钮 56px；动态视口用 `100dvh`，底部预留 `env(safe-area-inset-bottom)`。

## 2. 化学小岛

实现：`views/user/games/chemistry-island.vue` + `styles/island-mobile.css`（scoped）+ `styles/island-mobile-global.css`（弹层样式，unscoped）。

### 2.1 首屏与卡片顺序

- 头部只保留两行：标题 + `已通关/小岛积分/排名/星尘` 四个核心标签；第二行放委托/音效/每日打卡，长线信息（总积分、基地等级、星级、连续天数）在手机收起。
- 3D 海岛在手机卡片内取消 `min-width: 640px`，渲染为约 `360×304px` 的满宽竖屏主舞台；场景自带的全景/俯瞰/近景/巡航横滑一排，站点条 .scene3d-quickbar 单行横滑不换行。
- 窄/矮画布只显示「当前选中站点 + 研究基地 + 漂流瓶 + 领主」紧凑标注，其余站点从站点条或直接点 3D 模型选择。
- 当前站点的 `.mobile-level-bar` 提供「基础关 / 进阶关 / 挑战关」三个 ≥46px 的直达按钮；参观好友时自动禁用，未解锁站点给出前置提示。
- 手机卡片由 CSS `order` 排列（按实际 y 坐标断言）：
  1. `.island-card`：3D 海岛、当前站直达、继续冒险
  2. `.island-levels-grid`：关卡挑战
  3. `.daily-card`：每日岛主试炼
  4. `.wrong-card`：错题重练
  5. `.realm-card`：元素秘境（第 11 轮新玩法也归入「先玩」）
  6. `.island-cards-grid`：图鉴/领主
  7. `.alchemy-card`：炼金工坊
  8. `.quests-card`：每日委托/成长手册
  9. `.island-build-grid`：岛屿建设
  10. `.island-achievements-card`：成就与打卡日历

### 2.2 答题弹窗 = 底部抽屉

答题 `n-modal` 增加 `.island-quiz-modal`，并将「下一题/查看结算」移入 Naive UI footer slot：

- 手机：`align-self:flex-end; width:100vw; max-height:min(90dvh,760px); margin:0; border-radius:22px 22px 0 0; background:var(--ss-surface)`，不透明实色表面 + 顶部 36px 拖拽把手 + 240ms 上滑入场；`prefers-reduced-motion` 关闭动画。
- 头部 `.n-card-header` 固定；内容区 `.n-card-content`（Naive UI 2.44 实际类名，注意不是 `.n-card__content`）独立 `overflow-y:auto`；底部 `.n-card__footer` 固定，按钮宽 100%、高 46px 并含安全区底距。
- 领主战保留「暂存退出」「查看结算与奖励」及 3D 战场；窄屏内容超出时只滚动中间内容区，底部操作一直可点。
- 祈愿、图鉴详情、领主榜等其它岛屿弹层只统一加宽/限高/内容滚动，不做底部抽屉，仍保持居中卡片语义。

## 3. PK 擂台

实现：`views/user/games/pk.vue`（宿主）+ `public/games/pk-arena.html`（单文件擂台）。

### 3.1 外层

- 四模式 `n-radio-group` 单行等宽分段；右侧三个紧凑图标：设置/取题、复制挑战链接、全屏擂台（手机）。
- 挑战分享信息、学段/科目/难度/题数与「从题库取题 / 使用示例题」收进 `.pk-advanced`，手机默认隐藏，点 ⚙️ 展开；取题成功后自动收起，挑战链接打开时自动展开。
- 外层 `n-card` 标题和长帮助文案在手机隐藏，frame 高度由 `100dvh` 扣除顶部与 tabbar 计算；全屏模式 `position:fixed;inset:0;z-index:1500`，Esc 或按钮退出。

### 3.2 擂台内

- 有父页面时在 `<html>` 加 `.embedded`：隐藏重复品牌/模式下拉，仅保留紧凑操作条（设置⚙️/暂停/音效/重新开局）；点 ⚙️ 展开学科/难度/回合/时间四格。
- 手机竖屏：两张 52px 紧凑比分条并排置顶，下面为可滚动 `#stageBody`；选项大按钮 ≥46px 单列，抢答 `.buzz-row` 为最底部 sticky 大按钮（两键各约 160×56px），状态闪示和道具行在抢答上方。DOM/弹性顺序通过 CSS `order` 实现：`stage-foot:2`、`buzz-row:3`。
- 手机横屏（≤1024×500）：比分条成为左右 104px 窄栏，舞台居中，选项两列（≥42px 高，抢答 46px 高），状态/道具/抢答仍全部在 250px 高的 iframe 内可见。
- 桌面 ≥901px：保留第 11 轮三栏 3D 舞台（左选手/中题卡/右选手，透视 1600px）与完整模式下拉。

## 4. 小游戏大厅与 AI 悬浮球

- 手机（<768px）`.hub-hero` 紧凑边距；`.hub-quick` 两列网格，按钮高 42px 且 `.n-button__content` 允许两行换行（`white-space:normal`），不再把「继续冒险」「继续闯关」截成省略号。`.hub-games-grid`/`.hub-highlights-grid` 在窄屏重排为单列游戏卡、双列玩法速览；游戏卡封面改 52px 横条，底部标签与主按钮分行。
- `AiBall` 的隐藏规则按路由：手机端 `/app/games`（大厅）、`/app/games/chemistry-island`、`/app/games/pk`、`/app/books/*` 不显示（`v-show` 保留组件状态），其他手机学习页可见；桌面端全部不隐藏。避免绿色悬浮球压在「进入擂台」「开始闯关」「答题下一页」等关键按钮上。

## 5. 3D 立体书

宿主：`views/user/books/organic-chemistry.vue`；内置书：`vue-naive-admin/public/apps/organic-book/`（由独立源码工程 `xuebu-3d-book` 的 `npm run build` 产出 `dist-web/`）。

### 5.1 内置书：手机阅读态

- 进入手机（`window.innerWidth <= 820`，或 `<=1024×500` 横屏）自动切到单页近读：`focusSinglePage(activePage)`，优先当前页、隐藏左章节目录；对开总览按钮文案在手机变「对开总览」，点击可切回双页摊开、再点恢复单页。
- 学习面板 `.panel` 在手机变成底部抽屉：默认 `.m-collapsed` 仅保留页签（约 75px），点「模型 / 概念热身 / 知识串联」自动展开，点抽屉把手 `.panel-sheet-bar` 收起；页面 `html.m-sheet` 锁定外层滚动为 100dvh，舞台为弹性主区域；`html.m-land` 用于横屏紧凑尺寸。
- 顶部工具条 `.view-tools` 为单行横滑胶囊（放大/俯视/复位/跳页/原图对照/对开总览），不换行不产生页面横向滚动。
- 翻页栏 `.page-dock` 在手机固定在 `#stage` 内底边（absolute bottom 9px，移动端 46px 高，横屏 38px），位于学习抽屉出现之前的 z-index 26；点击上一页/下一页在单页态逐页 ±1。
- 手势（Pointer Events）：
  - 单指左右滑：水平位移 ≥42px 且横向占优 → 上一页/下一页；保持单页焦点；
  - 双击页面：在适配视角与约 0.62× 更近视角之间切换；
  - 双指捏合：根据两指距离缩放镜头（外展放大、内捏缩小），双指中点位移平移书页；
  - 放大后单指拖动平移不触发翻页，未放大时单指横向滑动翻页。
- 章节切换、窗口 resize 或宿主退出/进入全屏时 `resize()` 重新计算 3D 书页视距并按当前页重新构图。
- 嵌入宿主（iframe）时书内不再弹「单页阅读已开启…」长提示遮挡首屏；独立打开手机网页仍保留该提示 3.4 秒。

### 5.2 宿主页

- 手机显示 `.book-mobilebar`（36px）：同步状态点（绿已同步/蓝保存中/橙失败）、当前章节标题（省略号）、刷新 ↻、全屏按钮；桌面仍显示原顶部工具栏（云端同步标签/刷新/新窗口打开）。
- 「全屏」= 宿主沉浸全屏：`.book-host.is-focus-mobile` 固定 `inset:0; z-index:2000; width:100vw; height:100dvh` 并加安全区，隐藏宿主顶部与底部 tabbar；`Esc` 或「退出全屏」还原，iframe 收到 resize 重算。横屏书页栏高度降至 28px，全屏 30px。
- 宿主继续遵守 `postMessage` v1 协议：`book:ready/book:spread/book:progress` ↔ `book:progress:set/book:goto/book:ping`。本轮未改协议与云同步接口；“进度点”只显示同步状态。

### 5.3 静态产物同步

```powershell
cd D:\hongdui\xuebu-3d-book
npm run build                       # dist/index.html（离线 41.55MB） + dist-web/（在线 5.02MB + 4 分片 + worker）

cd "D:\Deepseek harness\StudyScape-mob\vue-naive-admin"
Remove-Item public/apps/organic-book/assets -Recurse -Force
New-Item -ItemType Directory public/apps/organic-book/assets -Force
Copy-Item ..\..\..\hongdui\xuebu-3d-book\dist-web\index.html public/apps/organic-book\index.html
Copy-Item ..\..\..\hongdui\xuebu-3d-book\dist-web\assets\* public/apps/organic-book\assets\ -Recurse
npm run build                       # 输出 vue-naive-admin/dist
Copy-Item dist\* public\StudyScape\ -Recurse -Force   # 仅本地产物，按 .gitignore 不入库
```

在线版书 HTML 必须与 4 个内容哈希 PDF 分片、`pdf.worker.<hash>.js` 同属 `public/apps/organic-book/assets/`；不要只更新 `index.html` 而保留旧分片名。离线单文件 `dist/index.html` 内联 PDF/worker 仅用于独立离线/全量验收，不需要提交到 StudyScape。

## 6. 验证记录（2027-01-01）

- `npx eslint src`：exit 0，0 error / 0 warning。
- `npm run build`（vue-naive-admin）：✓ built in 7.19s；主小岛 chunk `chemistry-island-*.js` 325.16kB / gzip109.87kB，样式 103.92kB，与 three 动态 chunk 分离。
- 立体书 `npm run verify` **34/34**、`npm run verify:embed` **13/13**、`npm run verify:quality` **10/10**（合计 57 项，全过，覆盖 1298 页/3681 题、离线/在线解析、原图对照、跳页、手机 390 布局、嵌入协议、题库偏差）。
- 真实生产构建 + PHP 内置服务器 + SQLite 的全栈 Playwright E2E **81/81 PASS**：
  - 390×844 手机：大厅单列+快捷入口无截断；AI 球在游戏/书页隐藏、普通学习页可见；小岛 3D 就绪、两行头、满宽场景 360×355、三关直达、十卡重排坐标、答题抽屉几何/实色/可滚动/下一题第2题；PK 折叠面板、iframe 紧凑头 36px、52px 并排比分、46px 选项、底部抢答与交互；立体书默认单页+抽屉、逐页/左右滑、双击/双指伸缩、面板页签、全屏 390×844、Esc。
  - 360×740：大厅/小岛/PK 无横向溢出；小岛 330px 满宽；立体书单页、翻页栏/工具条在屏内。
  - 844×390 横屏：小岛单行头 61px、3D 场景高187px、4 个紧凑标签无重叠、站点条完整位于 tabbar 上；PK 三栏 104/584/104、选项两列、抢答在屏内；立体书 m-land 工具条单行、翻页栏在舞台内、全屏844×390。
  - 1720×1000 桌面：大厅双列、AI 球保持、桌面小岛原排版、PK 原外层/3D三栏与设置隐藏、立体书保持双页对开+右侧面板（非手机单页）。
- 截图目检：手机/横屏/桌面关键态（大厅、设置展开、小岛首屏与抽屉、PK 开赛、书页默认/页签/全屏、横屏/桌面）逐张检查文字截断、重叠、底栏遮挡与留白，无阻断问题。

> 说明：仓库根 `.gitignore` 忽略 `vue-naive-admin/dist/`、`public/StudyScape/`；可提交的是 `vue-naive-admin/public/apps/organic-book/` 中哈希分片与 index，以及 `vue-naive-admin/public/games/pk-arena.html` 等源码/静态资产。本地验证用的临时 E2E 脚本和历史截图不随发布物入库。

## 7. 已知边界

- 手机断点以视口宽度与 UA/粗指针判定，非触屏窄窗口在桌面浏览器里缩到 <768px 也会进入手机布局，这是原有 `useIsMobile` 设计。
- 立体书手机手势仅绑定 3D `#sceneCanvas`；书页内文字选择/点击热区保留，手势冲突时以放大后拖动平移优先，未放大横向滑动翻页。
- 宿主全屏是网页视口级的固定覆盖层，不调用浏览器 Fullscreen API（iOS Safari iframe 内不可靠）；系统状态栏/浏览器地址栏仍由浏览器控制。
- 立体书桌面内容宽度低于 1220px 时不显示左侧章节目录是既有 `pdf-ui.css` 断点；本轮桌面仅回归布局未被手机态替换，未改动此内部阅读器断点。
- 立体书源工程已随仓库维护在 `xuebu-3d-book/`（v1.2.0 起；源码在 `xuebu-3d-book/src/`，构建与验收脚本在 `xuebu-3d-book/scripts/`）；学境内置部署仍只保存构建产物（哈希分片），下次更新需先在 `xuebu-3d-book/` 重建源工程再同步，不能只改 StudyScape 里的生成文件。

## 8. 第 13 轮：小游戏手机适配深化（2027-01-02）

> 只改前端布局、手势与宿主展示；无新增依赖、无后端接口或数据库迁移。断点仍以 `useIsMobile`（<768px 手机）+ 容器宽度（<760/820/900px 的平板/分屏）双判定，桌面保持原样。

### 8.1 化学小岛

- **吸顶模块导航** `.island-mobile-nav`：手机/窄容器出现 10 个快捷胶囊（海岛、闯关、试炼、秘境、图鉴战队、领主、炼金、委托、建设、成就），吸在内层 `.app-page` 滚动容器顶部；滚动时自动高亮当前模块并只做横向居中（禁用 `scrollIntoView`，避免把页面垂直滚回导航条位置）。
- **精确滚动**：所有模块跳转（含 `?realm=1`、`?quests=1`、委托按钮、图鉴 CTA、串门返回）改走 `scrollToInPage`，按内层滚动容器计算并预留吸顶导航高度；>1400px 的远距离跳转直接瞬时到位，近距离才平滑。
- **答题抽屉**：内容区按 `order` 重排为「题号/爱心 → 领主 HUD → 题干 → 选项 → 道具 → 战技 → 解析」，换题与进入结算时把内容区滚回顶部；选项为大号左对齐可换行按钮，道具/战技为三列等宽大按钮。
- **领主战**：3D 战场默认收起（`arenaCollapsed`），「展开/收起 3D 战场」按钮在手机上改为通栏可点条；竖屏矮窗口下 3D 战场压到 128–176px。
- **首屏**：320×568 也保证 3D 海岛、站点条与「基础/进阶/挑战」三关直达同屏；超矮屏隐藏操作提示与站点副标题。
- **触控目标**：视角预设 ≥34px、站点条 ≥36px、元素筛选 ≥36px、战队/指挥官等 ≥38–48px、搜索框 16px 字号（防 iOS 聚焦放大）。
- **弹层**：`island-list-modal`（试炼榜/串门）纳入统一限高可滚；祈愿 2×2 按钮、结果卡 3 列且不再嵌套滚动、图鉴详情动作通栏。
- **手势**：3D 海岛/晶洞画布 `touch-action: pan-y`（页面可上下滑，横向拖动旋转、双指缩放），并用主指针 + 多指判定避免捏合后误触站点/领主/漂流瓶。

### 8.2 PK 擂台

- **沉浸对战**：手机进入即 `focusMode`（铺满视口，隐藏外层顶栏与 tabbar），Esc 或工具条「✕ 退出」返回战绩/排行榜。
- **紧凑外壳**：`.is-mobile-pk` 由 `isMobile || 容器<820px` 决定；`iframe` 高度按「工具条底部 → tabbar 上沿」实时计算（`ResizeObserver` + `requestAnimationFrame`），横屏矮窗口同样不溢出。
- **模式分段**：手机用原生按钮网格 `.pk-mode-grid`（4 等分、34–36px 高），桌面保留 `n-radio-group`。
- **工具条**：「⚙️ 题库 / 🔗 分享 / ⛶ 全屏」为带文字的大触控胶囊（≥34×48px），不再只有小图标。
- **擂台内**（`public/games/pk-arena.html`）：开始页把「开始比赛」提到规则卡之前并顺序排列，390/320 与横屏都可见；规则卡在 ≤520px 用精简短句；抢答键只在 `buzzing` 阶段显示（`body[data-phase]`），作答/揭晓时把高度还给题干与选项；横屏状态行与道具行同排、比分栏 84px、选项 40px；`#stageBody` 每次换题回到顶部；新增触感反馈（`navigator.vibrate`，可用时）。
- 手机抢答/选项按钮 ≥44px，开始键 ≥48–50px。

### 8.3 小游戏大厅与宿主

- 大厅 `.hub-hero` 改为「图标+标题」首行、说明与快捷按钮独占整宽（快捷按钮两列 44px、文案两行不省略）；玩法速览改单行列卡（图标左、标题/说明右，字号 ≥12px）；修正 `.hub-games-grid` 类名，手机游戏卡单列重排生效。
- 游戏页（大厅/小岛/PK）在 ≤1024px 同时隐藏 AI 悬浮球；平板/分屏游戏页收紧外层留白（`.is-game-compact`）。
- 宿主「回到顶部」改为监听内层滚动容器（捕获阶段 scroll），并在 `html/body overflow:hidden` 的内层 `.app-page` 上真正回顶；远距离瞬时、近距离平滑。

### 8.4 验证记录（2027-01-02）

- `npx eslint src`：exit 0（0 error）。
- `npm run build`（vue-naive-admin）：通过。
- Playwright 全栈 E2E（本地 PHP 内置服务器 + SQLite + 生产构建）**233/233 PASS**，覆盖 320×568、390×844、844×390 横屏、768×1024 平板与 1280×800 桌面：小岛首屏三关可见、吸顶导航跳转与高亮、回顶、答题抽屉换题回顶、领主战默认收起/展开、祈愿/图鉴/榜单弹层、元素卡与炼金触控尺寸、打卡 7×2、PK 开始键可见、抢答键显隐、选项可见、暂停、冲刺、沉浸模式与 Esc 退出；桌面小岛/PK 布局回归无变化。

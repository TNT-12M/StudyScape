# 学补 · Clayden《有机化学》3D 立体书（化工材料专业）

把 1298 页《有机化学》（原书第二版，Clayden 等著，牛津大学出版社非官方中文版）做成可翻开、可点、可问、可演示的交互式立体书。

- **在线版（免安装）**：<https://xuebu-3d-book.pages.dev/>
- **离线版（单文件）**：`dist/index.html`（约 41.77 MB，双击即用；整本 PDF、PDF.js、Three.js、题库、模型数据全部内联，断网可用）
- **在线部署目录**：`dist-web/`（v1.2 参考交付；HTML 轻壳约 0.10 MB + 外置 defer 脚本 `assets/vendor.*.js` / `assets/app.*.js` + 外置 `meta`/`structures` gzip + 111 个按章预切 PDF 单元（单块 ≤12 页） + 独立 PDF worker + `sw.js`；`version.json` 记录构建清单与哈希，`_headers` 给 `/assets/*` 与 `/units/*` 长期不可变缓存；避开 Cloudflare Pages 单文件 25 MiB 上限与不支持 HTTP Range 的限制，见 `docs/adr/ADR-001`、`ADR-002`）

> 合并状态：v1.2.0 已合并回主副本 `D:\hongdui\xuebu-3d-book`（含并行会话 3b2d93c5 的手机端单页/手势/抽屉改动与嵌入提示守卫）并重建 `dist/`、`dist-web/`、`dist-web-parts/`，正式域名 <https://xuebu-3d-book.pages.dev/> 线上复测 **34/34**；学境侧已合入 PR #37（release v0.10.0，使用 parts 模式），宿主桥接仍为 v1，服务器部署待运维。`xuebu-3d-book-v12/`、`xuebu-3d-book-v13/` 为历史隔离副本，仅存档；详见 `shots/QA-REPORT-v1.2.md` 第 6 节。

## 嵌入模式（学境 StudyScape 宿主，协议 v1）

立体书既可独立打开，也可被学境学生端页面（`/app/books/organic-chemistry`）用 iframe 嵌入：

```html
<iframe src="https://xuebu-3d-book.pages.dev/?embed=1"></iframe>
```

- 只有显式 `?embed=1` 才进入嵌入模式（给 `<html>` 加 `embed` class：关闭滚动链、压缩顶栏、隐藏底部长提示），独立打开时零副作用。
- 子 → 父：`book:ready`（`{ id, pages:1298, totalQuestions:3681, done, correct, spread:'pdf-16', chapterTitle }`）、`book:spread`（`{ id:'pdf-N', spread:N, page, pageNo, chapterTitle, total }`，`N` = 跨页号 / `stage.spread`）、`book:progress`（`{ correct:{qid:true}, done, total }`，qid 形如 `q32_0`；`correct` 现表示「最近一次作答正确」的题目）。
- 父 → 子：`book:goto`（`{ spread:'pdf-153' }` 或 `{ page:800 }`）、`book:progress:set`（`{ correct, merge? }` 整体覆盖/合并）、`book:progress:get`、`book:progress:reset`、`book:ping`（回 `book:ready`）。
- 桥接层源码：`src/bridge.js`；宿主参考实现：StudyScape `vue-naive-admin/src/views/user/books/organic-chemistry.vue`；云端进度表 `book_progress` 由 StudyScape 的 `book_progress_get` / `book_progress_save` 接口读写。

## 教材还原与增强

| 模块 | 实现情况 |
| --- | --- |
| 原书排版 | 内嵌官方排版 PDF 字节，使用 **PDF.js** 在浏览器内矢量渲染每一页；保留原书中文排版、字体、公式、图表、脚注、原书目录层级与蓝色交叉引用（7543 个原书 GOTO 内链可点击）。真实书页对开：左页为偶数页、右页为奇数页，物理翻页方向与书脊一致 |
| 阅读增强 | 工具栏「放大」「俯视书页」「复位视角」「跳页」「原图对照」「单页近读」；右下角页角可拖拽翻页；底部页码条与全书 PDF 页码一致（点击直达跳页弹窗）；**顶部阅读进度条**（44 个主章节刻度、拖拽/悬停页码气泡、方向键微调、aria slider）；跳页弹窗支持页码直达 + 关键词定位 + 上/本章/下一章快捷芯片；键盘快捷键 `←/→` 翻页、`[ / ]` 跳章、`Home/End` 首末页、`P` 单页近读、`+ / − / 0` 视角、`?` 快捷键帮助；单页近读把镜头推近当前页、居中显示矢量文字 |
| 3D 分子 | 共 **59 个精编模型**：46 个分子 + 13 个装置/谱图/轨道。46 个分子 = 原始 6 个立体化学示范分子 + **40 个 RDKit ETKDG/MMFF94 精标分子**（含苯、甲烷、乙醇、阿司匹林、咖啡因、布洛芬、葡萄糖、视黄醛、血清素、多巴胺等）。球棍模型、双键双棍、点击原子高亮、拖拽旋转、滚轮缩放、放大检视台、键长/键角数据 |
| 教材插图 3D 重建 | 从 PDF 矢量键线自动识别 7497 个结构候选，经价态/键长/键角一致性过滤得到 **1860 种干净骨架、6144 个页面插图实例（覆盖 1023 页）**；以球棍骨架悬浮在对应插图位置上，点击「3D」徽标或右侧插图按钮即可在书页上展开/固定，琥珀色虚线框标出对应原图区 |
| 本页精标模型命中 | 每页把正文中提到的化合物/装置/谱图与精编模型匹配，生成 **页面专属的 RDKit 精标模型**（最多 2 个分子 + 1 个装置），悬浮在本页外侧边距；保证看到的 3D 模型既属于本页又结构准确。右侧「模型」页签顶部 chip 可一键在本页切换 |
| 实验装置 / 谱图 / 轨道 | 原电池、蒸馏、酸碱滴定 3 个经典装置；新增回流、分液漏斗、柱色谱、减压抽滤、旋转蒸发、升华 6 个装置；以及 ¹H NMR / 红外 / 质谱 3D 谱峰扫描模型、π 成键/反键轨道相位切换模型。支持动态演示、点组件看原理、进度/读数 |
| 概念热身（旧版模板题） | **1227 个教学页 × 3 题 = 3681 题**（每页单选 + 判断 + 填空各 1 题，38 个主题模板按章节/关键词命中；封面/目录/索引等 71 个非教学页不发题）；显式标注为「旧版模板题 · 概念热身」，不计入正式能力评价；单选选项按题号稳定轮转（正确项四档 308/307/306/306）、判断题按哈希取原句（正确）或配对反例句（错误）（613 真 / 614 假）；即时对错、解析与错误选项关联模型跳转；进度 v2（attempts + lastCorrect + 版本号）写入 localStorage，右上角「热身答对 x/3681」 |
| 知识串联 | 书页文字带琥珀色高亮热区，点击直接跳转到对应章节模型；模型详情给出**教材出处与相关章节**（按关键词在全书定位，按钮可跳页）；知识图谱 50 个节点（模型 + 概念）、68 条关系；选中模型时在书页上琥珀色高亮关联文字 |
| 章节目录与检索 | 左侧 44 个正文章节；「目录」弹窗列出 56 个章节 + 550 条原书目录；支持 **页码直达 + 全书画内关键词全文搜索**（目录命中 + 正文片段命中），点击结果跨章一次翻页直达目标页；「跳页」按钮支持页码或关键词 |
| 蛋仔模式 | 原创第三人称 3D 蛋仔实验室，**12 个化学实验场景 × 4 步 = 48 步**（原电池、粗盐水蒸馏、酸碱中和滴定、粗盐过滤、碘水萃取分液、乙酸乙酯回流、菠菜色素层析、碘升华凝华、旋转蒸发浓缩、硫酸铜结晶、CO₂ 制取检验、焰色反应）；实验目录按 11 个分类筛选、显示完成进度并持久化；顺序错误纠错并导航正确步骤，分步 3D 道具与特效演出，化学方程式/原理总结，录制导出带场景字幕的 MP4/WebM 复盘录像 |
| 适配 | PC 三栏（左章节目录 + 中间 3D 书 + 右侧学习面板）；≤1219px 自动隐藏左栏；≤820px 顶部栏 + 3D 舞台 + 底部抽屉面板；手机 390×844 实测无横向溢出，目录/搜索为弹窗；按钮在手机为 3×2 网格 |

> 说明：本文件中的数量以最终打开页面后的 `Xuebu.DATA.bootInfo` / `Xuebu.DATA.models` 为准；页面实际会为命中页创建精标模型别名，所以 `models` 记录数（2000+）包含全书的别名实例。

## v1.2 新增能力（路线图「第 2 步 · 下一版本」+ 可独立闭环的闭环能力）

| 模块 | 实现情况 |
| --- | --- |
| P0-01 概念驱动题库（核心章节试点） | 新增 `src/concept-bank.js`：**20 个稳定概念 × 4 题 = 80 题**（单选 40 / 判断 20 / 填空 20；认知分层 回忆 25 / 理解 33 / 应用 22），每题带解析、常见误解、难度、错因跳转 `wrongLinks`、`reviewStatus: provisional`（AI 起草 + 规则一致性复核，明确 `humanReviewed:false`，不冒充人工审核）。概念挂题、页面只按高置信命中引用概念（低置信页不硬配），掌握按**不同概念去重**统计（20 概念口径），并同时给出 页面 / 章节 两种可对账口径 |
| 掌握口径（与热身区分） | 核心题「已掌握」= 最近一次作答正确 **且**（距首次答对间隔 ≥24h 再次答对，或在「应用」层新情境答对=迁移）。先答对→重试→答错立即撤销；右上角保留旧「热身答对 x/3681」（不破坏宿主 v1 契约），并新增「核心概念 x/20 已掌握」独立显示 |
| P1-03 首屏渐进加载（线上） | **按章对齐预切 111 个小 PDF 单元**（`scripts/split_pdf_units.py`，`subset_fonts()` 字形子集裁剪，单块 ≤12 页、平均 0.67 MB，最大 3.51 MB），在线只拉当前跨页所在块（约 1 MB），不再等待 26.59 MiB 全量；PDF.js 独立 worker；已加载页渲染按并发 2 + ready LRU 限量；跳到远处按需拉目标块，保留 doc 句柄 ≤2 |
| P1-03 HTML 轻壳 + 并行预取 | 在线 HTML 从 5.25 MB 瘦身至 ~0.10 MB（vendor/app 外置 defer 内容哈希脚本，meta/structures 外置 gzip 静态文件）；HTML 尾部 T=0 内联脚本并行发起 meta/structures/首块 PDF 预取，JS 下载与数据下载完全重叠；`DecompressionStream`/pako 解压，buildData 改为 `indexOf` 计数（零分配） |
| P1-03 Service Worker 离线 | `src/sw.template.js` + `src/offline.js`：https/localhost 注册 SW，内容哈希化缓存名；「保存整本到本机缓存」将页面/worker/全部单元（121 项）写入 Cache Storage，断网重开仍可启动、渲染并交互；`/assets/*`、`/units/*` immutable，HTML/units.json/version.json/sw.js 短缓存；旧版本缓存自动清理 |
| P1-03 内存感知与容错 | 设备档位（deviceMemory / hardwareConcurrency / 窄屏 / reduced-motion）→ low: RES 1.25 + LRU 2；mid: 1.6 + 4；high: 2 + 6（合成页缓存也按同档上限并主动归零 canvas 释放像素）。单元 503/429/网络错误指数退避重试（3 次）；持续失败 `onUnitError` + 页面「重试当前分块」按钮，已加载页不受影响 |
| P1-04 进度 v3 与合并 | `src/progress-merge.js`：`schemaVersion:3`（兼容 v1/v2），新增 conceptAttempts / conceptMastery / reviews / history / reading / tombstones；按 itemId、conceptId 合并（同项取较新 lastAt、firstCorrectAt 取最早、不膨胀计数）；重置写入墓碑 `resetAt` 防旧端快照复活，但保留重置后新作答；导出/导入 JSON（带格式信封、大小/键白名单清洗）；阅读位置自动记录与恢复；撤销重置完整恢复 |
| P1-04 宿主桥接 v2（兼容 v1） | `src/bridge.js` + `src/bridge-protocol.js`：v1 消息 100% 兼容（verify_embed 13/13）；v2 信封 = `{source:'xuebu',v:2,type,requestId,revision?,payload}` → `book:ack`；requestId 幂等缓存 200 条（重复只重放首次 ack 不重复执行）；revision 过期拒绝 `stale_revision`；qid 白名单/6000 键/512KB 负载上限；origin 白名单（referrer 同源/显式配置），错误 origin 与 opaque origin 拒绝，未知通配目标不发送 correct；`Bridge.request()` 支持超时重试（默认 1 次）后明确 reject 供降级 |
| P1-05 无障碍 | 文字阅读版（语义 DOM：章节/小节/标题/段落/插图替代文本/本页习题入口，快捷键 T 或面板底部按钮，角色 dialog）；3D 文字等价说明（空间组成/连接关系/几何区间/观察步骤/键盘操作，含检视台内）；检视台键盘操作（方向键旋转 / +/- 缩放 / 空格演示 / R 复位）；弹窗统一 inert 背景 + Tab 焦点圈定 + Esc 关闭并还原焦点、弹窗期间方向键不翻背后书页；跳转链接（skip links）；可见 focus-visible 焦点环 | 
| P2-06 学习闭环 | `src/study-plan.js`：「化工材料 · 有机化学核心主线」**7 个微单元**（15–30 分钟，含先修/目标/3D 任务/关联概念/锚点）；错题本（答错自动进入，按错误次数排序）；Leitner 间隔复习（1/3/7/14 天，到期复习 + 未来 14 天预告）；模型问题反馈入口（本地记录模型ID/页码/图框/类型/说明，可导出 JSON） |
| 检索升级 | `src/search-normalize.js`：NFKC 全半角归一、上下标数字 1:1 映射（`C₆H₆` ↔ `c6h6` 互通且高亮下标切片准确）、42 组化学同义词扩展（乙醇↔ethanol↔酒精、SN2↔亲核取代、格氏↔Grignard…）、标题/小节/正文加权相关性排序（替代按页序截断），结果仍可一键翻页直达 |
| 工程与质量 | 新模块全部 UMD 可 Node 直测（`verify_unit.mjs` 22 项）；`verify_quality.mjs` 扩到 15 项（含概念题库平衡/审核状态/单元覆盖）；`verify_v12.mjs` 31 项（概念闭环/掌握口径/导入导出/路径/错题/复习/无障碍/桥接 v2）；`verify_perf.mjs` 12 项（4G 预算/弱网重试/降级/低端档/SW 离线/缓存头）；构建 manifest 增加 conceptBank/progress/bridge/render/delivery(ST 单元统计) 与各新模块 SHA-256；`scripts/build.mjs` 自动产出单元与 sw.js；`scripts/split_pdf_units.py` 幂等切块 |

> 尚未完成（诚实边界）：核心题库为 AI 起草+规则复核的 **provisional** 版本，**仍需任课教师人工确认**才可作为正式能力评价；本轮没有真实学生/教师试点数据或学习效果实验。线上正式域晋升已完成（合并回主副本后重建并复测 34/34）；学境侧 PR #37 / v0.10.0 已合入（parts 模式），宿主桥接仍 v1，服务器部署待运维。详见 `shots/QA-REPORT-v1.2.md`。

## 渲染性能（2027-01 修复，ADR-003）

针对「3D 书打开 / 翻页 / 点选时渲染时间过长、卡死、发热」的定位与修复（详见 `docs/ADR-003-render-performance.md`）：

- **按需渲染**：翻页 / 拖拽 / 相机移动全速；选中模型呼吸 high 全速、mid 30fps、low 静止；空闲 high 24fps、mid 12fps、low 完全静止；`document.hidden` 或画布滚出视口（IntersectionObserver）自动暂停；相机指数逼近加收敛吸附。
- **合成与上传去重**：`renderPage` 以 renderKey 去重，切换选中模型只重绘受高亮/固定插图影响的页（无关模型 0 次重合成）；`composePage` 去掉整页 `contrast` 滤镜并 1:1 直拷；未就绪页改用共享轻量占位纹理，`onPdfReady` 再建真实页状态（不再为占位创建 2200×3144 canvas 并上传 27MB 纹理）。
- **模型懒构建**：全书模式只构建当前跨页（及当前选中）的精编模型，离开跨页即回收；标签纹理首次选中才生成；光晕贴图与圆环/光晕面/光柱几何全局共享；分子球/柱细分收敛。
- **档位降级**：阴影 2048→1024（mid 512 / low 关闭）且只在渲染帧更新；像素比上限 2 / 1.5 / 1；low/mid 关闭抗锯齿与 mipmap。
- **外围**：翻页叶片去掉每帧法线/包围球重算；悬停射线拾取合并到每帧一次；高亮包围盒缓存目标列表；蛋仔循环关闭即停；装置状态轮询 280→500ms。
- 复测（Chromium headless 软渲染，学境内置产物）：场景 Mesh 2997→163、castShadow 2637→102、纹理 73→9、模型实例 61→3；翻页 3.58s→2.38s、回翻 2.05s→1.04s；JS 堆 61.9→45.4MB；low 档空闲 2s 内 0 次 render。验收：`verify_book` 34/34、`verify_unit` 22/22、`verify_render`（新增，12 项）12/12。

## 立体感与真实感增强（2027-01，ADR-004）

在 ADR-003 的按需渲染 / 档位降级框架内进一步提升视觉立体性与真实感（详见 `docs/ADR-004-visual-realism.md`）：

- **拱形书页**：左右页由纯平 Basic 平面改为 24×6 段拱形曲面（书脊低、中段拱起 0.14、外缘微翘 0.024 + 纸页厚度条）；high/mid 档页面改 `MeshLambertMaterial`（color 0xcccccc，亮度与原 Basic 对齐）受光产生书沟→拱顶→页缘的自然明暗，low 档保留 Basic。阴影承接层与书沟 AO 层同曲率贴合；模型悬浮高度跟随锚点弧面抬升；翻页叶片增加 `|cosθ|·arc(x)` 贴合弧面。
- **精装封面 / 书脊**：封面硬壳改圆角 + 倒角挤出（`ExtrudeGeometry`），外扩至宽 +0.14 / 高 +0.20；封面/封底顶面加 1:1 烫金纹理（布纹 + 双线金框 + 菱形角饰 + 书名/作者/苯环徽章，同纹理 bump）；书脊布纹 + 金色纵线 + 金带 + 菱形徽记；书口细密纸页层纹理 + bump；书签丝带改为沿中缝到书前缘再圆弧垂落桌面的缎带。
- **桌面与环境**：木纹升级（repeat 5×5 + bump + 环境反射），书本下方烘焙接触阴影，阴影承接层调暖加深；首屏后延 450ms 用 PMREM 生成环境贴图（暖白顶光 + HDR 柔光窗 + 深色地面）为布面/黄铜/金饰/球棍模型/桌面提供反射高光；书沟 AO 加深并叠加斜向纸面反光带。
- 复测（同一软渲染环境）：Mesh 169 / 纹理 13 / 材质 60；翻页 2.02s、回翻 1.09s；JS 堆 52.3MB；low 档空闲 2s 内 0 次 render。`verify_book` 34/34、`verify_render` 12/12、`verify_unit` 22/22 通过。

## 三维模型来源与诚实局限

1. **RDKit 精标分子（40 个）**：由 SMILES 经 RDKit 2026.09.3 ETKDGv3 嵌入 + MMFF94 优化得到的单分子构象，原子坐标、键长、键角可靠；显示为球棍模型。为便于观察氢原子亦参与三维构象时，部分分子显式保留氢（如甲烷 CH₄ 为四面体）。
2. **由教材矢量键线重建的 1860 种干净骨架**：从 PDF 的彩色键线/原子标签矢量图元自动聚类得到；已过滤掉价态不合法、键长比例失真、键角过锐、谱图柱条/表格线等噪声，因此只保留几何合理、元素合法的骨架。它们展示的是**分子拓扑连接与大致空间骨架**，不是晶体学/量子化学级别的精确构象；二维图中未标注手性的结构不做对映体指定；由印刷标签 OCR 式识别得到的元素/键级仅作为骨架理解辅助，不能替代教材正文的严格结构式。右侧会明确标注「教材矢量骨架 · 分子式」。
3. **装置/谱图/轨道**：装置与谱峰为教学示意建模（例如 NMR 谱峰的化学位移为示意值，不代表实验谱）；点击组件可看设计要点。
4. **随堂检测 / 概念热身**：旧版 3894 道题是按页面主题模板生成的随堂巩固题，本轮已按路线图降级为「概念热身」（仅即时自测，非正式测评）：非教学页撤题后保留 3681 题；选项轮转、判断题正误配平、每页解析同步。人工审核的新题库上线前，它们不等同于原书课后习题或考试原题；页面正文和原书排版始终完整保留在 PDF 页中。
5. **在线首屏（v1.2 起）**：在线版不再等待 26.59 MB 全量——首屏只取 HTML 轻壳 + 外置脚本 + meta/structures + 起点所在 PDF 单元（约 4.5 MB 原始传输 / 受控 4G 12 Mbps 测得首屏可交互 5.99 s，预算 ≤8s、≤5MB；见 QA 报告）；其余章节按需/闲时加载。旧版 v1.1 全量分片路径仍保留为 `?pdfmode=full` 回退。手机上 3D 渲染建议使用硬件加速的 Chrome/Edge/Safari。
6. **人工复核状态**：概念题库 80 题为 AI 起草 + 化学习题规则复核（`reviewStatus:provisional`、`humanReviewed:false`），尚未经教师逐题审核；不作为正式能力结论。

## 源码结构

```
xuebu-3d-book/
├─ dist/index.html               离线单文件成品（约 41.45 MB）
├─ dist-web/                     在线部署目录（index.html + assets/book-part-0*.bin）
├─ src/
│  ├─ template.html              页面 DOM
│  ├─ style.css / pdf-ui.css     设计系统与全书模式样式
│  ├─ data.js + extra-models.js  精编模型 / 装置 / 知识图谱
│  ├─ provenance.js              模型来源与精度（力场优化 / 教学示意 / 二维推断骨架；测量显示规则）
│  ├─ quiz-quality.js            题库质量闸（非教学页撤题、选项轮转、判断正误配平）
│  ├─ concept-bank.js            v1.2 概念驱动题库（20 概念 × 4 题）+ 概念↔页面命中/锚点
│  ├─ progress-merge.js          v1.2 进度 v3 规范化/合并/墓碑/导入导出清洗
│  ├─ bridge-protocol.js         v1.2 宿主协议 v2 纯逻辑（信封/schema/幂等/白名单）
│  ├─ study-plan.js              v1.2 间隔复习调度 + 7 单元专业学习路径
│  ├─ search-normalize.js        v1.2 检索规范化（上下标/全半角/同义词）+ 相关性排序
│  ├─ pdf-units.js               v1.2 按章预切 PDF 单元渐进加载器（Node 可测）
│  ├─ pdf-range.js               v1.2 HTTP Range-over-shards（支持 Range 的服务器自适应通道，Node 可测）
│  ├─ offline.js / sw.template.js v1.2 Service Worker 注册 + 整本离线缓存 + SW 源码模板
│  ├─ enhance.js                 v1.2 集成层（概念题 UI/学习弹窗/路径/错题/复习/无障碍/导入导出）
│  ├─ v12-ui.css                 v1.2 增强 UI 样式
│  ├─ pageRenderer.js            原示范书页渲染器（亦作为 X.PageRenderer 接口）
│  ├─ pdfbook.js                 ★ 全书模式：PDF.js 渲染池、图层合成、模型命中、检索、目录、交互覆写
│  ├─ chem-molecules.js          RDKit 分子 graph → Three.js 球棍构造
│  ├─ chem-apparatus.js / chem-apparatus-extra.js  12 个装置/谱图/轨道构建器
│  ├─ chem.js / book.js          模型装配、3D 舞台、真实书页对开、翻页、局部模型同步
│  ├─ egg.js                     蛋仔实验室与录屏导出
│  ├─ app.js                     面板、答题、进度、检视台
│  └─ bridge.js                  学境宿主桥接（?embed=1 + postMessage v1）
├─ vendor/                       three.min.js / pdf.min.js / pdf.worker.min.js / pako_inflate.min.js
├─ scripts/
│  ├─ extract_structures.py      PDF 矢量结构提取（→ build/structures.json.gz）
│  ├─ extract_meta.py            PDF 文字/目录/内链/关键词/题库（→ build/meta.json.gz）
│  ├─ make_extra_molecules.py    RDKit 生成 40 个精标分子（→ build/extra_molecules.json）
│  ├─ make_extra_js.py           合并装置/分子/图谱（→ src/extra-models.js）
│  ├─ split_pdf_units.py         按章边界预切 PDF 单元（subset_fonts 裁剪，→ build/pdf-units/）
│  ├─ build.mjs                  生成 dist/index.html 与 dist-web/（含 units/、sw.js、外置 vendor/app/meta/structures）
│  ├─ sync_host.mjs              仅同步前端 CSS/DOM/app bundle 到学境内置产物（无需原书 PDF）
│  ├─ serve_host.mjs             学境内置产物静态服务（支持 HTTP Range 206，供验收脚本使用）
│  ├─ verify_egg.mjs             蛋仔实验室 12 场景端到端验收（20 项）
│  ├─ verify_book.mjs            全书模式自动化验收（34 项）
│  ├─ verify_embed.mjs           嵌入模式验收（13 项：握手/进度下发/跨页与页码跳转/回传）
│  ├─ verify_quality.mjs         数据层质量门禁（零浏览器 15 项：旧题库偏差 + 模型来源 + 概念题库 + PDF 单元）
│  ├─ verify_unit.mjs            纯逻辑单元测试（22 项，Node 直跑）
│  ├─ verify_v12.mjs             v1.2 集成与无障碍验收（31 项，真实 Chromium）
│  ├─ verify_perf.mjs            性能预算/弱网/内存档位/Service Worker 离线（12 项）
│  ├─ verify_render.mjs          渲染性能验收：懒构建/按需渲染/合成去重/低端档降级（12 项，ADR-003）
│  ├─ probe_book.mjs / debug_pause.mjs  开发探针
│  └─ spike_pdfjs.mjs            离线 PDF.js 可行性验证
├─ build/                        提取数据（meta.json.gz / structures.json.gz / extra_molecules.json）
└─ shots/                        验收截图、日志与 QA-REPORT.md
```

## 构建与验收

```powershell
cd D:\hongdui\xuebu-3d-book
# 重新构建离线单文件 + 在线分片（依赖 build/ 数据、vendor/、原 PDF）
python scripts/split_pdf_units.py   # 首次或原书 PDF 变更后：按章预切 PDF 单元（约 1 分钟，按 PDF SHA 幂等复用）
node scripts/build.mjs              # dist/index.html（离线单文件）+ dist-web/（units 模式：CF Pages 独立站用）
node scripts/build.mjs --web-mode=parts --web-out=dist-web-parts   # parts 模式（学境内置部署用：0.09MB 轻壳 + 4 个 7MiB 哈希分片，不打包 111 个单元；nginx Range 渐进加载 / 不支持 Range 时整片回退）；等价于 npm run build:parts

# 单元测试 + 数据门禁（零浏览器）
node scripts/verify_unit.mjs
node scripts/verify_quality.mjs

# v1.2 集成与无障碍验收（31 项）
node scripts/verify_v12.mjs
# 性能预算 / 弱网重试 / 内存档位 / Service Worker 离线（12 项，自动起本地静态服务）
node scripts/verify_perf.mjs

# 离线验收（34 项：数据/渲染/答题错项跳转/搜索/近读/原图/蛋仔/手机端）
node scripts/verify_book.mjs

# 蛋仔实验室 12 场景端到端验收（20 项：目录/分步/录屏/进度/移动端，需先同步学境产物）
node scripts/verify_egg.mjs

# 嵌入模式验收（13 项：?embed=1 握手、进度下发、goto 翻页、进度回传）
node scripts/verify_embed.mjs

# 数据层质量门禁（零浏览器：题库偏差/来源分类）
node scripts/verify_quality.mjs

# 线上正式链接验收
node scripts/verify_book.mjs --url=https://xuebu-3d-book.pages.dev/

# 部署线上
& "$env:APPDATA\npm\wrangler.cmd" pages deploy dist-web --project-name xuebu-3d-book --branch main --commit-dirty=true
```

环境：Node 24 + 本机 Chromium（headless SwiftShader），验证脚本无第三方 npm 依赖；PDF 提取脚本使用 Python + PyMuPDF + RDKit（项目 `.pydeps`）。

## 版本备注

- 2027-01-02 观感与实用性微打磨（第 20 轮）：新增**顶部阅读进度条**（44 个主章节刻度 + 渐变进度填充 + 拖拽/悬停显示「目标页码 + 章节」气泡，松手一次翻页直达；聚焦后方向键/Home/End 微调，role=slider 全键盘可达，与 updateNav 实时同步）；**跳页由 window.prompt 升级为样式化弹窗**（页码直达 + 关键词定位 + 上一章/本章起始/下一章快捷芯片，Enter/Esc/背板点击齐全），底部页码条点击也可直达该弹窗；新增全局快捷键 [ / ] 章节跳转（在本章开头不足 4 页时 [ 直达上一章）、Home/End 首末页、P 单页近读开关、− 缩小视角、? 快捷键帮助弹窗（双栏卡片，全书模式条目自适应）；加载占位页升级（book.js 共享占位纹理与 pageRenderer 未就绪分支双路径）：纸面骨架栏目 + 中央状态卡（弧线 + 页码胶囊 + 章节与「分块按需加载」提示）；翻页叶片按 sin(θ) 轻微压暗双面（最深 −14%，落页恢复本色）。验收：verify_book 34/34、verify_render 12/12、verify_unit 22/22；学境内置产物已同步复测，桌面/手机截图核对通过。
- 2027-01-01 v1.2.0（路线图第 2 步 + 学习闭环首批）：概念驱动题库 20 概念×4=80 题（provisional）；概念掌握口径（间隔≥24h / 应用层迁移，按概念去重，页面/章节可对账）；进度 v3（concepts/reviews/history/reading/tombstones + 导出导入 + 墓碑防复活 + 完整撤销）；桥接 v2（requestId 幂等、revision 乐观并发、schema 校验、origin 白名单、超时重试、v1 全兼容）；在线首屏改为「按章预切 111 个 PDF 单元 + HTML 轻壳 0.10 MB + 外置 defer 脚本 + T=0 并行预取 + 共享缓冲去重」；SW 离线「保存整本」断网重开可用；内存感知档位（low/mid/high）+ 并发生成池（≤2）+ ready LRU + 合成页缓存上限同档；文字阅读版 DOM、3D 文字说明、检视台键盘操作、弹窗 inert/焦点圈定、skip links；7 单元专业学习路径、错题本、1/3/7/14 间隔复习、模型问题反馈；检索上下标/同义词/相关性排序。验收：单元 22/22、数据门禁 15/15、离线 34/34、本地无 Range 在线 34/34、嵌入 13/13、v1.2 集成 31/31、性能/弱网/离线 12/12；受控 4G 首屏 5.99s / 4.47 MB。
- 2027-01-01 v1.1.0（路线图首个修补轮）：题库显式降级为「概念热身」并排除 71 个非教学页（3681 题）；单选答案四档均衡 / 判断题正误配平 / 错项跳转同步重映射；每个模型加来源徽章（力场优化构象 / 教材矢量推断骨架 / 教学示意），推断骨架只显示 ≈ 一位小数与取整键角，力场优化值加 ≈ 并注明非实验测定；进度 v2（attempts、revision、旧 v1 迁移）、重试后状态一致、重置前确认并可撤销；viewport 放开缩放、标签页 aria 与键盘导航、reduced-motion 停止检视台自动旋转；在线版 PDF.js 改用独立静态 worker（file:// 自动回退主线程）、构建 PDF 路径外置（XUEBU_PDF / --pdf / build.local.json）、生成版本 manifest 与 `version.json`、分片改内容哈希命名。验收：数据门禁 10/10、离线 34/34、本地静态在线路径 34/34、嵌入 13/13。
- 2027-01-01：接入真实 1298 页 Clayden 教材；PDF.js 离线单文件 41.45 MB；新增全书检索/跳页/原图对照/单页近读；RDKit 精标分子扩至 40 个并实现每页命中别名；干净矢量骨架 1860 种 / 6144 插图实例；新增 6 个实验装置 + 3 个谱图 + 1 个轨道模型；21 项离线 + 21 项线上验收全部通过，控制台 0 报错。
- 2027-01-01 续作：书页改 `MeshBasicMaterial` 纸面直出（不再被场景光过曝冲白）+ 独立 `ShadowMaterial` 投影承接层 + 烘焙书脊暗角层，翻页 leaf 同步直出；默认相机收紧（baseR 8.6、phi 0.52，书更大更正）；检视台灯光降到合理曝光、CPK 选中改背面描边金环不盖元素本色；选中模型抬升 0.14 并显示名称胶囊，本页精标悬浮模型放大；修复 `pickPageRaw` 在 PDF 模式页码错位导致点书页热区串页、以及 `inCorner` 左右页角翻页方向反了的两个交互 bug；新增 `?embed=1` + postMessage v1 桥接与 `verify_embed.mjs`（13/13）；27 项离线 + 27 项线上 + 13 项嵌入验收全绿。

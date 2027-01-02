# ADR-003：3D 立体书渲染卡死治理（按需渲染 / 合成去重 / 模型懒构建 / 档位降级）

- 状态：已采纳（v1.2.0 修复，2027-01-02）
- 相关：`src/book.js`、`src/pdfbook.js`、`src/chem.js`、`src/chem-molecules.js`、`src/app.js`、`src/egg.js`、学境内置产物 `vue-naive-admin/public/apps/organic-book/`

## 背景与定位证据

反馈现象：学境内嵌的有机化学 3D 立体书渲染时间过长、翻页/点选时卡死，低端设备发热甚至无响应。用 Chromium headless（SwiftShader 软渲染，1440×900）对学境内置产物（`public/apps/organic-book`）打点，基线如下：

| 指标（基线） | 实测 | 问题根因 |
| --- | --- | --- |
| 场景 Mesh / castShadow | **2997 / 2637** | `buildModels()` 启动时同步构建全部 59 个精编模型；每个分子球棍几十个独立 Mesh 全部投影；每模型 512×128 标签纹理 + 2 个 Torus + 光晕纹理 |
| 材质 / 纹理 / 几何 / Sprite | 500 / 73 / 643 / 61 | 每个模型 1 张标签纹理（只有选中才显示）、每次翻页重建 local 模型的装饰几何与光晕纹理 |
| 阴影 | 2048² PCFSoft，`autoUpdate=true` | 无论画面是否变化，**每帧**重算整张阴影贴图 |
| 主循环 | 每帧无条件 `renderer.render` | 无脏标记/空闲节流/可见性暂停；集显与手机持续满载 |
| 单页首次合成 `PageRenderer.render` | **72–103 ms** | `composePage` 整页 `ctx.filter='contrast(1.06)'` 走慢路径 + 每次 `texture.needsUpdate=true` 重传 27 MB 纹理并重生成 mipmap |
| 选中模型切换 | 每次重绘两页（约 70 ms + 2×27 MB 上传） | `rerenderVisible` 不判断本页是否受 `activeId` 影响；`selectModel` 链里 `syncLocalModels` 被调 2 次 |
| 翻页（软渲染） | 3.58 s / 回翻 2.05 s | 目标页占位即创建 2200×3144 canvas + 合成 + 上传；PDF ready 后再合成一次；翻页后又整页重绘两页 |
| 空闲帧间隔（软渲染） | rAF 平均 273 ms（≈3.7 fps，GPU 满载） | 2048 阴影 + 27 MB 纹理采样 + 多层透明叠加，且永不停止 |
| JS 堆 | 61.9 MB | 模型实例与纹理常驻 |

## 决策

1. **按需渲染（`BookStage.animate`）**
   - 翻页 / 指针交互 / 相机移动 / 显式变更（`_dirty`）→ 全速渲染。
   - 选中模型呼吸、装置演示：high 全速、mid 30 fps、low 静止（交互时仍全速）。
   - 其余空闲：high 24 fps、mid 12 fps 维持非选中模型悬浮自转；low 档完全静止。
   - `document.hidden` 与 `IntersectionObserver` 不可见时暂停；相机指数逼近加收敛吸附，避免“永不停止的微动渲染”。
2. **合成与纹理上传去重**
   - `renderPage` 用 `renderKey`（raw 就绪态 + 本页受 `activeId` 影响与否 + 原图对照 + pins）比较，未变化直接跳过；`rerenderVisible` 只重绘受高亮/固定插图影响的页。
   - `composePage` 去掉整页 canvas 滤镜；raw 位图与画布同尺寸时单位变换 1:1 直拷。
   - 原书位图未就绪时返回共享轻量占位纹理（550×786，一次创建），不再为占位页创建 2200×3144 canvas 并上传整页纹理；`onPdfReady` 再创建真实页状态并替换平面贴图。书外空白页改 64×92 纯色纹理。
   - 状态缓存上限按档位（high 6 / mid 4 / low 4），与 raw 位图 LRU 解耦；mid/low 关闭 mipmap 并由各向异性过滤补偿。
3. **模型懒构建与资源复用**
   - 全书模式只构建当前跨页（及当前选中）的精编模型，离开跨页即回收（`syncCuratedModels`）；`selectModel` 按需补齐选中模型。
   - 标签纹理首次选中时才生成；光晕贴图与圆环/光晕面/光柱几何全局共享（`markShared`，`disposeObject` 跳过共享贴图）；`syncLocalModels` 加 key 去重并去掉翻页后二次替换 ring 几何。
   - 分子球/柱细分收敛（球 28×20→16×12，柱 18→10 段；书页装饰环 72/64→40/32 段）。
4. **阴影与像素比降级**
   - 阴影贴图 2048→1024（high）/ 512（mid）；low 关闭阴影；`shadowMap.autoUpdate=false`，仅在真正渲染的帧 `needsUpdate=true`。
   - 像素比上限 high 2 / mid 1.5 / low 1；low/mid 关闭 MSAA 抗锯齿。
5. **交互与外围循环**
   - 悬停射线拾取合并到每帧最多一次（rAF 节流）；`setHover` 改字段比较（原为每次 `JSON.stringify`）。
   - `updateHighlightBox` 缓存目标 Mesh 列表与 Box3，不再每帧 traverse 整棵分子树。
   - 翻页叶片去掉每帧 `computeVertexNormals` ×2 与 `computeBoundingSphere` ×2（MeshBasicMaterial 不需要法线，叶片关闭视锥剔除）。
   - 蛋仔实验室循环改为打开时启动、关闭即停；装置状态轮询 280→500 ms。

## 实测效果（同一 headless 软渲染环境）

| 指标 | 基线 | 修复后 |
| --- | --- | --- |
| 场景 Mesh / castShadow | 2997 / 2637 | **163 / 102** |
| 材质 / 纹理 / 几何 / Sprite | 500 / 73 / 643 / 61 | **56 / 9 / 87 / 3** |
| 模型实例 | 61 | **3**（当前跨页） |
| 阴影 | 2048² 每帧 | **1024² 仅渲染帧**（low 关闭） |
| 选中模型切换 | 重绘两页 + 2×27 MB 上传 | **只重绘受影响页**（无关模型 0 次重合成）；切换耗时 5 ms |
| 翻页（软渲染） | 3.58 s / 回翻 2.05 s | **2.38 s / 回翻 1.04 s**（差异来自软渲染 GPU 光栅化，真机为交互帧） |
| JS 堆 | 61.9 MB | **45.4 MB** |
| low 档空闲 | 满帧空转 | **2 s 内 0 次 render** |

## 验收

- `verify_book.mjs --url=…` 34/34 通过（含懒构建下的模型切换、插图固定、远距跳页、单页近读、蛋仔、手机端），控制台零报错。
- `verify_unit.mjs` 22/22 通过。
- 新增 `scripts/verify_render.mjs`（12 项）：懒构建、阴影按需/降级、选中模型不重合成、无关模型 0 重合成、翻页/回翻与缓存上限、空闲节流、low 档关阴影/抗锯齿/mipmap 且空闲 0 渲染、low 档翻页与 1.25× 超采样。
- 学境内置产物 `public/apps/organic-book` 已重建 app bundle（内容哈希改名 `app.<hash8>.js`）并同步 `index.html` / `version.json`；顺手补齐原产物 `sw.js` 未替换的 `__SW_VERSION__` / `__SW_ASSETS__` 占位符（缓存名与页面 `__SW_CACHE_NAME__` 对齐）。

## 后果与限制

- 低端档（≤2 GB 内存或 ≤2 核）非选中模型在空闲时静止（不再自转/浮动），交互与选中时仍全速渲染；high 档保留 2× 超采样与全部视觉效果。
- `dist/index.html` 离线单文件与 `dist-web*` 需在含 `build/`、`vendor/` 与 PDF 的完整构建环境重跑 `scripts/build.mjs` 后同步；本次仅源工程与学境内置产物同步。

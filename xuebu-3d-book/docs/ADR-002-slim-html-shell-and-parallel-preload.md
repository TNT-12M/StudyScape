# ADR-002：在线 HTML 轻壳 + defer 外置脚本 + T=0 预取并行化

- 状态：已采纳（v1.2.0）
- 日期：2027-01-01
- 相关：路线图 P1-03「分开设计离线与在线体验」、`scripts/build.mjs`、`src/offline.js`

## 背景与实测证据

v1.1 在线 `dist-web/index.html` 为 **5.25 MB**（内联 Three.js、PDF.js、pako、全部应用脚本、以及 base64 内联的 `meta.json.gz` 2.16 MB + `structures.json.gz` 1.50 MB）。本地 12 Mbps / RTT 40ms 模拟下：
- 完整下完 5.25 MB HTML 后才开始执行脚本（~3.5s）；
- 解析完才在 `bootPromise` 里串行 `ungzip` + `buildData` + `getDocument` 拉 PDF；
- 首屏总传输 6.23 MB、可交互 10.9–13.4s，均不达预算（≤5 MB、≤8s）。

即使去掉重复下载后，仍因 HTML 内联脚本阻塞解析，`scriptStart`（主脚本开始执行）在 12 Mbps 下也要 2.0–3.9s。

## 决策

1. **在线与离线构建分离**：
   - 离线 `dist/index.html`（~41.8 MB）：不变，全部内联，双击 `file://` 零网络即可用。
   - 在线 `dist-web/index.html`（~0.10 MB 轻壳）：只保留 DOM + CSS + 25 行配置/预取脚本；Three/PDF/pako 合并为 `assets/vendor.<hash8>.js`，全部应用代码为 `assets/app.<hash8>.js`，均以 `<script defer src>` 放在 HTML 头部后（不阻塞 HTML 解析）。
   - 在线 `meta.json.gz`（1.55 MB）与 `structures.json.gz`（1.07 MB）外置为 `assets/meta.<hash8>.json.gz`、`assets/structures.<hash8>.json.gz`，不再 base64 内联（省 33% 体积与 atob 拷贝）。
2. **单一共享字节缓存 `window.__SHARED_BUFS__[url] = Promise<ArrayBuffer>`**：HTML 尾部内联预取脚本在 T=0 并行 `fetch` meta/structures/首个 PDF 单元；正式加载器（`loadGzJson`/`PDFUnits.fetchImpl`）复读同一 Promise，不重复发起请求，也不产生未消费响应体。
3. **首屏并发上限**：`PDFRender.maxConcurrentRenders=1` 直到 `App.init()` 完成才恢复 2；只等右页主视图位图就绪即放行 App，左页/相邻页与相邻单元在 `App.init()` 后 60ms/3.2s 才开始后台预热。
4. **解压与 CPU**：保持 pako（离线 `file://` 无安全上下文限制），`buildData` 用零分配 `indexOf` 计数替代 38 万次 `String.split`；元数据解码与 buildData 放入 `setTimeout(0)` 让 loading 首帧先绘制。
5. **SW/离线**：`sw.js` 用内容哈希版本缓存名；`/assets/*`、`/units/*` cache-first；导航/HTML network-first；Range 请求若命中整文件缓存则本地切 206。`Offline.assetList()` 覆盖 HTML、worker、meta/structures、外置 vendor/app 脚本、全部 111 个 PDF 单元与 units.json（121 项），`saveAll()` 全部入 Cache Storage 后断网重开可用。

## 实测效果（12 Mbps / RTT 40ms，Chromium headless 本机）

| 指标 | v1.1（内联 HTML + 全量分片） | v1.2（轻壳 + 外置 + T=0 预取 + 预切单元） |
| --- | --- | --- |
| `dist-web/index.html` | 5.25 MB | **0.10 MB** |
| 首屏可交互传输 | 6.23 MB（且之后仍需其余分片） | **4.47 MB** |
| 首屏可交互（App+当前页位图） | 10.9–13.4s | **5.99s** |
| 首次跳远页（P802）增量 | 已在前置全量中 | **+1.36 MB**（只拉目标单元 u069 0.68 MB） |
| 离线二次打开 | 不支持整本离线 | Cache Storage 全量 121 项，断网可启动渲染 |

## 后果与限制

- 本地无 gzip 的静态服务器首屏约 5.9s（本地回环），真实 Pages CDN 有 Brotli/gzip，HTML/JS 更小；测试里 `verify_perf.mjs` 对 `.html/.js` 启用 gzip 模拟 CDN。
- 外置脚本意味着在线首屏多 4 个请求（vendor/app/meta/structures），HTTP/2 下开销可忽略；已用内容哈希 + 长期缓存。
- 任何外置文件缺失都会在 `loadGzJson`/脚本加载阶段显式报错（loading 文案可见），不会静默白屏。

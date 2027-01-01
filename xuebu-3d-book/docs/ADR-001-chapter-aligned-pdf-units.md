# ADR-001：在线首屏用「按章预切 PDF 单元」而不是依赖 HTTP Range

- 状态：已采纳（v1.2.0）
- 日期：2027-01-01
- 相关：路线图 P1-03「在线首屏性能」、`scripts/split_pdf_units.py`、`src/pdf-units.js`、`src/pdf-range.js`

## 背景与实测证据

路线图 P1-03 指出首屏等待 26.59 MB 全量 PDF 分片是主要性能瓶颈，并给出两条路：静态托管 Range 请求，**或**按章节预切 PDF 单元。

v1.2 实现时先做了 HTTP Range-over-shards 通道（`src/pdf-range.js` + `PDFDataRangeTransport`），在**支持 Range 的本地服务器上完全正确**；但在真实目标托管 Cloudflare Pages 上实测：

```
curl -H "Range: bytes=0-63" https://xuebu-3d-book.pages.dev/assets/book-part-00.6fbb4331.bin
HTTP/1.1 200 OK
Content-Length: 7340032
（curl 30 秒仅收 2.9 MB 后超时）
```

即 Pages 对静态 `.bin` 的 Range 请求返回 **200 整片**（不支持 206 部分响应）。在慢网（实测首页 5 MB 需约 27s、单片 7.34 MB 需 70s+）下，仅靠 Range-over-shards 会退化为「服务器忽略 Range → 整片下载」，首屏仍需 7.34 MB + HTML，无法满足「首屏关键传输 ≤5 MB、可交互 ≤8s」的预算。

## 决策

1. **在线版主通道 = 按章边界对齐预切的 111 个小 PDF 单元**（`build/pdf-units/*.pdf` → `dist-web/units/`），每单元 ≤12 页（尾段合并）、使用 MuPDF `subset_fonts()` 字形子集裁剪后约 **0.15–3.51 MB（平均 0.67 MB）**，内容哈希命名、`Cache-Control: immutable`。
2. 首屏只加载当前跨页（右页主视图）所在的那 **1 个单元**（u003，0.99 MB），用 PDF.js 独立 Worker 打开为独立 `PDFDocumentProxy`；`PDFRender.doc` 通过适配器 `{ getPage(globalPage1Based) }` 按全书页码透明路由到对应单元的本地页。
3. `PDFUnits` 保留最多 2 个已打开文档句柄（LRU，旧 doc `cleanup()+destroy()` 释放 worker 与内存）；首屏完成 3.2s 后才开始闲时预取相邻下一块，不抢首屏带宽。
4. 弱网/服务错误：单元请求指数退避重试 3 次（503/429/408/网络错误）；重试耗尽则 `onUnitError` + 页面右下角「重试当前分块」按钮，已加载页照常阅读；`?pdfmode=full` 保留旧 7 MiB 分片全量路径作为回退与对照。
5. `src/pdf-range.js` 的 Range-over-shards 代码**保留**（对支持 206 的静态服务器仍可用，UMD 可单测），但不再是默认路径。

## 备选与否定理由

- **整本 PDF 单文件 + Range**：Pages 单文件上限 25 MiB < 26.59 MiB，且 Pages 不支持 Range，双重不可行。
- **PyMuPDF `insert_pdf` 直接切块**：实测 20 页块约 1.7–4.5 MB、77 块共 **136 MB**（原书 26.59 MB 的 5 倍）——原因是原书大量按页子集化的 CID 字体被每块重复携带。加 `subset_fonts()` 后降到 **62.26 MB（77 块，1.3×）**，平均块 0.81 MB、首块 ~1 MB；再按 ≤12 页细分后 111 块共 74.87 MB（平均 0.67 MB/块、单块最大 3.51 MB），满足首屏与慢网远跳预算。
- **把原 PDF 简单按固定字节切块直接交给 PDF.js**：非 PDF 对象边界、无法独立成文档，必须自建重建器；预切块更简单可靠且保持每页矢量与文字层。
- **仅在 Pages 前加 Worker 服务端切 Range**：需 Pages Functions 或代理，引入运维依赖，超出静态交付范围；预切块是纯静态产物。

## 后果

- 线上首屏关键传输由 26.59 MB → **4.47 MB**（含 HTML 0.10MB + 外置 JS/worker + meta/structures + 首块），受控 4G 12 Mbps/RTT40ms 下可交互 **5.99s**（v1.1 全量路径同条件下需先下 26.59 MB，远超 60s）。
- 代价：`dist-web` 总静态体积 74.87 MB（111 块单元，vs 原来 27 MB），按需分发 + 缓存；不预载全量，未访问章不耗用户流量。
- 恢复/回退：任何一块独立可打开，损坏只影响该块；`?pdfmode=full` 回退旧分片；`build.mjs` 在 `build/pdf-units` 缺失时自动退回无单元模式（仅 7 MiB 分片）。

# 在线分享

- 正式链接：<https://xuebu-3d-book.pages.dev/>
- 本次部署预览：<https://b0249288.xuebu-3d-book.pages.dev/>
- 托管：Cloudflare Pages，项目 `xuebu-3d-book`，分支 `main`
- 部署目录：`dist-web/`（`index.html` 5.99 MB + `assets/book-part-00.bin`…`03.bin` 共 26.59 MB，同源分片，避开 Pages 单文件 25 MiB 上限）
- 部署命令（在本目录执行）：

  ```powershell
  & "$env:APPDATA\npm\wrangler.cmd" pages deploy dist-web --project-name xuebu-3d-book --branch main --commit-dirty=true
  ```

- 离线交付：`dist/index.html`（41.45 MB 单文件，内嵌整本 PDF/PDF.js/Three.js/数据与题库，双击即可无网使用）。
- 在线核验（2027-01-01）：正式域名 HTTP 200，PDF 分片 200；无头 Chromium 对正式链接运行 `scripts/verify_book.mjs --url=https://xuebu-3d-book.pages.dev/` **21/21 通过、控制台 0 报错**；首次加载约 67s（测试网络需下载约 33 MB）。
- 离线核验：`node scripts/verify_book.mjs` **21/21 通过**，加载 7.6s；日志见 `shots/verify-book-last.log` 与 `shots/verify-book-online.log`。

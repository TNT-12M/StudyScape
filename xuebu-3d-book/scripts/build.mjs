#!/usr/bin/env node
/**
 * 学补 · Clayden 有机化学 3D 立体书 构建脚本
 * 1) dist/index.html        —— 离线单文件（原书 PDF、元数据、题库、PDF.js、Three.js 全部内联）
 * 2) dist-web/              —— 线上静态站（index.html + 内容哈希命名的 PDF 分片 + version.json + _headers）
 * 依赖先行脚本：extract_structures.py → extract_meta.py → make_extra_js.py
 * 原书 PDF 位置（优先级）：--pdf=<路径> → 环境变量 XUEBU_PDF → build.local.json 的 pdfPath → content/organic-chemistry.pdf
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const readBuf = (p) => fs.readFileSync(path.join(root, p));
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const safe = (s) => s.replace(/<\/script/gi, '<\\/script');

// ---------- 输入解析 ----------
function resolvePdf() {
  const cands = [];
  const argPdf = process.argv.slice(2).find((a) => a.startsWith('--pdf='));
  if (argPdf) cands.push(argPdf.slice(6));
  if (process.env.XUEBU_PDF) cands.push(process.env.XUEBU_PDF);
  const localCfg = path.join(root, 'build.local.json');
  if (fs.existsSync(localCfg)) {
    try { const c = JSON.parse(fs.readFileSync(localCfg, 'utf8')); if (c.pdfPath) cands.push(path.resolve(root, c.pdfPath)); } catch (e) { console.warn('[build] build.local.json 解析失败，已忽略：' + e.message); }
  }
  cands.push(path.join(root, 'content', 'organic-chemistry.pdf'));
  for (const p of cands) { if (p && fs.existsSync(p)) return path.resolve(p); }
  throw new Error('未找到原书 PDF。请设置环境变量 XUEBU_PDF、传 --pdf=<路径>，或在 build.local.json 写入 {"pdfPath": "..."}（参考 build.local.example.json）。');
}

const PDF = resolvePdf();
const pdfBuf = fs.readFileSync(PDF);
const pkg = JSON.parse(read('package.json'));
const metaBuf = readBuf('build/meta.json.gz');
const structBuf = readBuf('build/structures.json.gz');
const metaGz = metaBuf.toString('base64');
const structGz = structBuf.toString('base64');

// ---------- 版本与输入清单（manifest） ----------
const metaObj = JSON.parse(zlib.gunzipSync(metaBuf).toString('utf8'));
const qctx = { window: {} }; vm.runInNewContext(read('src/quiz-quality.js'), qctx);
const Q = qctx.window.Xuebu.QuizQuality;
let quizAfter = 0; const teachingPages = { n: 0 };
for (const p of metaObj.pages) { const qs = Q.normalizePage(p); quizAfter += qs.length; if (qs.length) teachingPages.n++; }
const buildInfo = {
  name: pkg.name, version: pkg.version, builtAt: new Date().toISOString(),
  quiz: { moduleVersion: Q.version, legacySourceInstances: 3894, afterFilter: quizAfter, teachingPages: teachingPages.n, policy: 'legacy-warmup（不计入正式能力评价）' },
  conceptBank: (function () {
    try {
      const cctx = { window: {} }; vm.runInNewContext(read('src/concept-bank.js'), cctx);
      const CB = cctx.window.Xuebu.ConceptBank;
      return { version: CB.VERSION, concepts: CB.CONCEPTS.length, questions: CB.QUESTIONS.length, reviewStatus: CB.REVIEW_STATUS, policy: '核心章节试点 · AI 起草+规则复核，待教师人工确认（不计入正式能力认证）' };
    } catch (e) { return { error: String(e.message || e) }; }
  })(),
  progress: { schemaVersion: 3, storageKey: 'xuebu-3dbook-progress-v2', merge: 'per-item newest-wins + tombstones' },
  bridge: { v1: true, v2: true, ack: true },
  render: { adaptiveProfile: true, swCache: 'xuebu-sw-' + pkg.version },
  inputs: {
    'pdf': { sha256: sha256(pdfBuf), bytes: pdfBuf.length, file: path.basename(PDF) },
    'build/meta.json.gz': { sha256: sha256(metaBuf) },
    'build/structures.json.gz': { sha256: sha256(structBuf) },
    'build/extra_molecules.json': { sha256: sha256(readBuf('build/extra_molecules.json')) },
    'src/quiz-quality.js': { sha256: sha256(readBuf('src/quiz-quality.js')) },
    'src/provenance.js': { sha256: sha256(readBuf('src/provenance.js')) },
    'src/concept-bank.js': { sha256: sha256(readBuf('src/concept-bank.js')) },
    'src/progress-merge.js': { sha256: sha256(readBuf('src/progress-merge.js')) },
    'src/bridge-protocol.js': { sha256: sha256(readBuf('src/bridge-protocol.js')) },
    'src/search-normalize.js': { sha256: sha256(readBuf('src/search-normalize.js')) },
    'src/study-plan.js': { sha256: sha256(readBuf('src/study-plan.js')) },
    'src/pdf-range.js': { sha256: sha256(readBuf('src/pdf-range.js')) },
    'src/pdf-units.js': { sha256: sha256(readBuf('src/pdf-units.js')) }
  },
  vendor: { three: 'three.min.js', pdfjs: 'pdf.min.js', pako: 'pako_inflate.min.js' },
  delivery: { onlineStrategy: 'chapter-aligned-pdf-units', offlineStrategy: 'single-file-inline' }
};
const buildJson = safe(JSON.stringify(buildInfo));

const css = read('src/style.css').replace('/*__PDF_UI_CSS__*/', '');

const appFiles = [
  'src/data.js',
  'src/extra-models.js',
  'src/provenance.js',
  'src/quiz-quality.js',
  'src/pageRenderer.js',
  'src/chem-molecules.js',
  'src/chem-apparatus.js',
  'src/chem-apparatus-extra.js',
  'src/chem.js',
  'src/book.js',
  'src/egg.js',
  'src/search-normalize.js',
  'src/concept-bank.js',
  'src/study-plan.js',
  'src/progress-merge.js',
  'src/bridge-protocol.js',
  'src/pdf-range.js',
  'src/pdf-units.js',
  'src/app.js',
  'src/pdfbook.js',
  'src/offline.js',
  'src/enhance.js',
  'src/bridge.js'
];
const app = appFiles.map((f) => '\n/* ===== ' + f + ' ===== */\n' + read(f)).join('\n');
const template = read('src/template.html');

// 在线版：meta.json.gz / structures.json.gz 外置为可缓存的静态文件（HTML 从 5.25MB 降到 ~1.7MB，见 ADR-002）
const metaUrl = 'assets/meta.' + sha256(metaBuf).slice(0, 8) + '.json.gz';
const structUrl = 'assets/structures.' + sha256(structBuf).slice(0, 8) + '.json.gz';
const PRELOAD_SNIPPET = `(function(){var B=window.__SHARED_BUFS__=window.__SHARED_BUFS__||{};function get(u){if(!u||B[u])return;var p=fetch(u,{cache:'force-cache'}).then(function(r){if(!r.ok){var e=new Error('preload HTTP '+r.status);e.status=r.status;throw e;}return r.arrayBuffer();});B[u]=p;p.catch(function(){if(B[u]===p)delete B[u];});}get(window.__META_URL__);get(window.__STRUCT_URL__);try{if(window.__PDF_WORKER_SRC__){var l=document.createElement('link');l.rel='preload';l.as='script';l.href=window.__PDF_WORKER_SRC__;document.head.appendChild(l);}}catch(e){}try{if(window.__PDF_UNITS__&&window.__PDF_UNITS__.units){var us=window.__PDF_UNITS__.units,idx=31;for(var i=0;i<us.length;i++){var u=us[i];if(idx>=u.start&&idx<u.end){get(u.url);break;}}}}catch(e){}})();`;

// 提前计算在线 vendor / app 内容哈希外置文件名（在 buildHtml 之前，确保 __PRELOAD__ 也能预加载这些脚本）
const vendorWebSrc = safe(read('vendor/three.min.js')) + '\n;\n' + safe(read('vendor/pdf.min.js')) + '\n;\n' + safe(read('vendor/pako_inflate.min.js')) + '\n;';
const appWebSrc = safe(app);
const vendorWebName = 'assets/vendor.' + sha256(Buffer.from(vendorWebSrc, 'utf8')).slice(0, 8) + '.js';
const appWebName = 'assets/app.' + sha256(Buffer.from(appWebSrc, 'utf8')).slice(0, 8) + '.js';

function buildHtml(pdfInject, workerInline) {
  let html = template;
  html = html.replace('/*__CSS__*/', () => css + '\n' + read('src/pdf-ui.css') + '\n/* ===== v1.2 增强 UI ===== */\n' + read('src/v12-ui.css'));
  if (workerInline) {
    // 离线单文件：全部内联（含 worker 源），file:// 双击可用
    html = html.replace('/*__THREE__*/', () => {
      let v = safe(read('vendor/three.min.js')) + '</script>\n<script>' + safe(read('vendor/pdf.min.js')) + '</script>\n';
      v += '<script id="pdfjs-worker-source">' + safe(read('vendor/pdf.worker.min.js')) + '</script>\n';
      v += '<script>' + safe(read('vendor/pako_inflate.min.js'));
      return v;
    });
    html = html.replace('<!--__PDF_DATA__-->', () => '<script>' + pdfInject + '</script>\n<script>window.__XUEBU_BUILD__=' + buildJson + ';</script>\n<script>window.__META_GZ__="' + metaGz + '";window.__STRUCT_GZ__="' + structGz + '";</script>');
    html = html.replace('/*__APP__*/', () => appWebSrc);
    return html;
  }
  // 在线版：HTML 只有 ~25KB（CSS + DOM + 25 行预取脚本 + defer 外链脚本）。
  // defer 脚本不阻塞 HTML 解析，且 T=0 的预取脚本立即并行下载 meta / structures / 首块 PDF，
  // JS 下载与数据下载在同一时间窗口并行完成（彻底解决内联 HTML 阻塞首屏网络的问题）。
  const preloadWithJs = PRELOAD_SNIPPET.replace('function get(u){', 'function get(u){if(u){var pl=document.createElement("link");pl.rel="preload";pl.as="script";pl.href=u;document.head.appendChild(pl);}');
  html = html.replace('/*__THREE__*/', () => 'defer').replace('<script>defer</script>', '<script defer src="' + vendorWebName + '"></script><script defer src="' + appWebName + '"></script>');
  html = html.replace('<!--__PDF_DATA__-->', () => '<script>' + pdfInject + '</script>\n<script>window.__XUEBU_BUILD__=' + buildJson + ';</script>\n<script>' + PRELOAD_SNIPPET + '</script>');
  return html;
}

// ---------- 1. 离线单文件 ----------
const offlineInject = 'window.__PDF_B64__="' + pdfBuf.toString('base64') + '";';
const offlineHtml = buildHtml(offlineInject, true);
const dist = path.join(root, 'dist');
fs.mkdirSync(dist, { recursive: true });
fs.writeFileSync(path.join(dist, 'index.html'), offlineHtml, 'utf8');
fs.writeFileSync(path.join(dist, 'manifest.json'), JSON.stringify(buildInfo, null, 2), 'utf8');
console.log(`[build] dist/index.html  ${(Buffer.byteLength(offlineHtml) / 1048576).toFixed(2)} MB  (single-file offline, PDF inline) v${pkg.version}`);

// ---------- 2. 线上版（Cloudflare Pages 单文件限制 <25MiB，PDF 同源分片，内容哈希命名） ----------
// 模式：--web-mode=units（默认，按章预切单元 + 回退分片，适合 Pages 等不支持 Range 的静态托管）
//       --web-mode=parts（只出 7 MiB 分片 + HTML 轻壳，不生成 111 个单元 PDF，适合支持 HTTP Range 的 nginx 仓库内置部署）
// 目录：--web-out=dist-web（默认），可用 --web-out=dist-web-parts 与默认产物并存
const argVal = (k, d) => { const hit = process.argv.slice(2).find((a) => a.startsWith('--' + k + '=')); return hit ? hit.slice(k.length + 3) : d; };
const webMode = argVal('web-mode', 'units') === 'parts' ? 'parts' : 'units';
const webDir = path.resolve(root, argVal('web-out', 'dist-web'));
const assetsDir = path.join(webDir, 'assets');
fs.rmSync(webDir, { recursive: true, force: true });
fs.mkdirSync(assetsDir, { recursive: true });
const CHUNK = 7 * 1024 * 1024;
const partNames = [];
const partsInfo = [];
let partOff = 0;
for (let off = 0, i = 0; off < pdfBuf.length; off += CHUNK, i++) {
  const part = pdfBuf.subarray(off, Math.min(pdfBuf.length, off + CHUNK));
  const h8 = sha256(part).slice(0, 8);
  const name = 'assets/book-part-' + String(i).padStart(2, '0') + '.' + h8 + '.bin';
  fs.writeFileSync(path.join(webDir, name), part);
  partNames.push(name);
  partsInfo.push({ name, url: name, bytes: part.length, offset: partOff, sha256: sha256(part) });
  partOff += part.length;
}
// PDF.js worker 作为独立静态文件（内容哈希命名）——线上不在主线程解析 PDF
const workerBuf = readBuf('vendor/pdf.worker.min.js');
const workerName = 'assets/pdf.worker.' + sha256(workerBuf).slice(0, 8) + '.js';
fs.writeFileSync(path.join(webDir, workerName), workerBuf);
// 按章对齐预切的 PDF 单元（线上首屏渐进加载的主力通道；见 ADR-001 为什么不依赖 HTTP Range）
const unitsIndexPath = path.join(root, 'build', 'pdf-units', 'index.json');
let unitManifest = null, unitFiles = [];
if (webMode === 'units' && fs.existsSync(unitsIndexPath)) {
  const um = JSON.parse(fs.readFileSync(unitsIndexPath, 'utf8'));
  if (um.pdfSha256 === buildInfo.inputs.pdf.sha256 && um.units && um.units.length) {
    unitManifest = { version: um.version, totalPages: um.totalPages, bytesTotal: um.bytesTotal, count: um.units.length, units: [] };
    const uOut = path.join(webDir, 'units');
    fs.mkdirSync(uOut, { recursive: true });
    for (const u of um.units) {
      const rel = 'units/' + u.file;
      const srcF = path.join(root, 'build', 'pdf-units', u.file);
      if (!fs.existsSync(srcF)) throw new Error('缺少单元文件 ' + srcF);
      fs.copyFileSync(srcF, path.join(webDir, rel));
      unitManifest.units.push({ id: u.id, file: u.file, url: rel, start: u.start, end: u.end, bytes: u.bytes, sha256: u.sha256 });
      unitFiles.push(rel);
    }
    fs.writeFileSync(path.join(webDir, 'units.json'), JSON.stringify(Object.assign({}, unitManifest, { pdfSha256: um.pdfSha256 }), null, 2), 'utf8');
    buildInfo.delivery.units = { count: unitManifest.count, bytesTotal: unitManifest.bytesTotal, minUnitBytes: Math.min(...unitManifest.units.map(u => u.bytes)), maxUnitBytes: Math.max(...unitManifest.units.map(u => u.bytes)) };
  }
}
// Service Worker（版本化缓存名 = xuebu-sw-<version>-<pdf hash8>，与页面 __SW_CACHE_NAME__ 一致）
const swCacheName = 'xuebu-sw-' + pkg.version + '-' + sha256(pdfBuf).slice(0, 8);
const swSrc = read('src/sw.template.js').replace('__SW_VERSION__', pkg.version + '-' + sha256(pdfBuf).slice(0, 8)).replace('__SW_ASSETS__', JSON.stringify(unitFiles));
fs.writeFileSync(path.join(webDir, 'sw.js'), swSrc, 'utf8');
const onlineInject = 'window.__PDF_PARTS__=' + JSON.stringify(partNames) + ';window.__PDF_PARTS_INFO__=' + JSON.stringify(partsInfo) + ';window.__PDF_WORKER_SRC__=' + JSON.stringify(workerName) + ';window.__SW_CACHE_NAME__=' + JSON.stringify(swCacheName) + ';' + (unitManifest ? ('window.__PDF_UNITS__=' + safe(JSON.stringify(unitManifest)) + ';') : '') + 'window.__META_URL__=' + JSON.stringify(metaUrl) + ';window.__STRUCT_URL__=' + JSON.stringify(structUrl) + ';';
fs.writeFileSync(path.join(webDir, metaUrl), metaBuf);
fs.writeFileSync(path.join(webDir, structUrl), structBuf);
const onlineHtml = buildHtml(onlineInject, false);
fs.writeFileSync(path.join(webDir, vendorWebName), vendorWebSrc, 'utf8');
fs.writeFileSync(path.join(webDir, appWebName), appWebSrc, 'utf8');
fs.writeFileSync(path.join(webDir, 'index.html'), onlineHtml, 'utf8');
const webInfo = Object.assign({}, buildInfo, { parts: partsInfo, sw: { cacheName: swCacheName, file: 'sw.js' }, html: { bytes: Buffer.byteLength(onlineHtml), sha256: sha256(onlineHtml) } });
fs.writeFileSync(path.join(webDir, 'version.json'), JSON.stringify(webInfo, null, 2), 'utf8');
fs.writeFileSync(path.join(webDir, '_headers'),
  '/assets/*\n  Cache-Control: public, max-age=31536000, immutable\n/units/*\n  Cache-Control: public, max-age=31536000, immutable\n/index.html\n  Cache-Control: public, max-age=0, must-revalidate\n/units.json\n  Cache-Control: public, max-age=0, must-revalidate\n/version.json\n  Cache-Control: public, max-age=0, must-revalidate\n/sw.js\n  Cache-Control: public, max-age=0, must-revalidate\n', 'utf8');
console.log('[build] ' + path.relative(root, webDir) + ' web-mode=' + webMode + ' units: ' + (unitManifest ? unitManifest.count + ' units (~' + (unitManifest.bytesTotal / unitManifest.count / 1048576).toFixed(2) + ' MB avg)' : 'none (4 个 7MiB 分片 + HTTP Range 渐进加载 / 整片回退)'));
console.log('[build] ' + path.relative(root, webDir) + '/index.html  ' + (Buffer.byteLength(onlineHtml) / 1048576).toFixed(2) + ' MB' + (unitManifest ? (' + ' + unitFiles.length + ' PDF 单元 (' + (unitManifest.bytesTotal / 1048576).toFixed(2) + ' MB，按需首块下载) + worker') : ' + 4 PDF 分片 + worker'));
console.log(`[build] manifest v${pkg.version} · quiz after filter ${quizAfter} (teaching pages ${teachingPages.n})`);

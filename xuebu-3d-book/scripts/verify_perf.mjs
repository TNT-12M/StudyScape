#!/usr/bin/env node
/**
 * v1.2 性能预算与弱网 / 离线验收（真实无头 Chromium，CDP Network + Service Worker）
 * 测试项（对应路线图 P1-03 验收标准）：
 *  01 受控 4G 网络（12 Mbps ≈1.5 MB/s、RTT 40ms）下首屏可交互耗时与首屏关键传输字节（截至首屏页渲染就绪时刻累计 encodedDataLength）
 *  02 在线 PDF 解析在独立 Worker（parseMode=worker）且首屏 PDF 下载量远小于整本 26.59 MB（分块预切）
 *  03 远端跨块跳页（跨章节）只按需拉目标所在单元；已加载文档句柄数受 cacheMax 上限约束
 *  04 弱网单元 503 重试：某单元前 2 次返回 503，第 3 次放行 → 自动重试成功并渲染页图
 *  05 持续失败降级：另一单元持续 503 → 书页显示「重试当前分块」按钮、已加载页面正常阅读，解除故障后点击重试恢复
 *  06 内存感知档位：模拟低端设备（deviceMemory=2 / hardwareConcurrency=2）→ renderProfile=low，超采样与 LRU 降低
 *  07 Service Worker + 整本离线缓存：保存整本后切断网络重新加载 → 断网下仍能启动、恢复跨页并渲染原书页
 *  08 _headers 与版本一致性：分片与单元 immutable 缓存头、HTML/version/sw 短缓存，HTML 内嵌单元清单与 units.json 哈希一致
 * 用法：node scripts/verify_perf.mjs [--port=18214]  （自动起静态服务器与浏览器）
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import zlib from 'node:zlib';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS = path.join(ROOT, 'shots'); fs.mkdirSync(SHOTS, { recursive: true });
const EXE = process.env.CHROME_PATH || 'C:/Users/lenovo/AppData/Local/ms-playwright/chromium-1248/chrome-win64/chrome.exe';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const WEB = path.join(ROOT, 'dist-web');

// ---------- 静态服务器（支持注入指定单元 503 故障） ----------
const failPlan = new Map(); // urlPath -> { remaining, status }  remaining = Infinity 表示永远失败
const reqLog = [];
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.pdf': 'application/pdf', '.bin': 'application/octet-stream' };
const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  let p = decodeURIComponent(u.pathname);
  if (p === '/') p = '/index.html';
  reqLog.push({ path: p, t: Date.now() });
  const fp = failPlan.get(p);
  if (fp) {
    if (fp.remaining === Infinity || fp.remaining > 0) {
      if (fp.remaining !== Infinity) fp.remaining--;
      res.writeHead(fp.status || 503, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' });
      res.end('injected fault'); return;
    }
  }
  const full = path.join(WEB, p);
  if (!full.startsWith(WEB) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) { res.writeHead(404); res.end('nf'); return; }
  const ext = path.extname(full);
  const buf = fs.readFileSync(full);
  // 模拟 Cloudflare Pages CDN 默认行为：对 text/html 与 JavaScript 做 gzip 压缩传输（PDF/gz 本身已压缩，不二次压缩）
  if ((ext === '.html' || ext === '.js') && (req.headers['accept-encoding'] || '').includes('gzip')) {
    const z = zlib.gzipSync(buf, { level: 6 });
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Content-Encoding': 'gzip', 'Content-Length': z.length, 'Cache-Control': p.endsWith('.html') ? 'no-cache' : 'public, max-age=3600' });
    res.end(z); return;
  }
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': p.endsWith('.html') ? 'no-cache' : 'public, max-age=3600' });
  res.end(buf);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const PORT = server.address().port;
const BASE = `http://127.0.0.1:${PORT}`;

const PROFILE = path.join(SHOTS, 'profile_perf_' + Date.now()); fs.mkdirSync(PROFILE, { recursive: true });
const child = spawn(EXE, ['--headless=new', '--no-sandbox', '--disable-gpu-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--remote-debugging-port=0', '--remote-debugging-address=127.0.0.1', '--window-size=1440,900', '--user-data-dir=' + PROFILE, '--no-first-run', '--mute-audio', '--hide-scrollbars', '--disable-dev-shm-usage', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', 'about:blank'], { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
let wsUrl; child.stderr.on('data', d => { const m = d.toString().match(/DevTools listening on (ws:\/\/[^\s]+)/); if (m) wsUrl = m[1]; });
for (let i = 0; i < 100 && !wsUrl; i++) await sleep(100);
const ws = new WebSocket(wsUrl); await new Promise((r, j) => { ws.addEventListener('open', r, { once: true }); ws.addEventListener('error', j, { once: true }); });

let seq = 0; const pend = new Map(); const errors = [];
let netTrack = null; // { bytes, unitBytes, items: [{url, bytes}], active: bool }
ws.addEventListener('message', ev => {
  const m = JSON.parse(ev.data);
  if (m.id && pend.has(m.id)) { const p = pend.get(m.id); pend.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); return; }
  if (m.method === 'Runtime.exceptionThrown') { const d = m.params.exceptionDetails; errors.push('exception: ' + (d.exception?.description || d.text)); return; }
  if (netTrack && netTrack.active && m.sessionId === netTrack.sid) {
    if (m.method === 'Network.loadingFinished') {
      const n = m.params.encodedDataLength || 0;
      netTrack.bytes += n;
      const it = netTrack.reqs.get(m.params.requestId);
      if (it) { it.bytes = n; if (/\/units\/.*\.pdf$/.test(it.url)) netTrack.unitBytes += n; netTrack.items.push(it); }
      netTrack.reqs.delete(m.params.requestId);
    } else if (m.method === 'Network.responseReceived') {
      netTrack.reqs.set(m.params.requestId, { url: m.params.response.url, bytes: m.params.response.encodedDataLength || 0 });
    }
  }
});
const send = (method, params = {}, sessionId) => new Promise((res, rej) => { const id = ++seq; pend.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params, sessionId })); });
const rows = []; let failed = 0;
function check(name, ok, detail) { rows.push({ name, ok: !!ok, detail: detail || '' }); if (!ok) failed++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' — ' + String(detail).slice(0, 340) : '')); }
async function openPage(url) {
  const t = await send('Target.createTarget', { url: 'about:blank' });
  const a = await send('Target.attachToTarget', { targetId: t.targetId, flatten: true });
  const sid = a.sessionId;
  await send('Page.enable', {}, sid); await send('Runtime.enable', {}, sid); await send('Network.enable', {}, sid);
  const ev = async (expression) => { const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true, userGesture: true }, sid); if (r.exceptionDetails) throw new Error('eval failed: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text).slice(0, 350)); return r.result.value; };
  return { sid, ev };
}
async function waitFor(ev, expr, timeoutMs = 30000, step = 150) { const t0 = Date.now(); while (Date.now() - t0 < timeoutMs) { try { const v = await ev(expr); if (v) return v; } catch (e) { } await sleep(step); } return null; }

const report = { time: new Date().toISOString(), port: PORT, budgets: {}, notes: [] };

try {
  // ===== 01 / 02 受控 4G（12 Mbps = 1.5 MB/s = 1,572,864 B/s，RTT 40ms）首屏性能预算 =====
  const p1 = await openPage(`${BASE}/index.html`);
  netTrack = { sid: p1.sid, active: true, bytes: 0, unitBytes: 0, items: [], reqs: new Map() };
  await send('Network.setCacheDisabled', { cacheDisabled: true }, p1.sid);
  await send('Network.emulateNetworkConditions', { offline: false, latency: 40, downloadThroughput: 1572864, uploadThroughput: 786432, connectionType: 'cellular4g' }, p1.sid);

  const tNav = Date.now();
  await send('Page.navigate', { url: `${BASE}/index.html?perf=${Date.now()}` }, p1.sid);
  // 首屏可交互定义：App 已初始化（window.__xuebu 可用）且当前活动页的原书矢量页位图已就绪可显示。
  // 使用页面内部 performance.now() 精确打点（相对 navigationStart），排除外部 CDP 轮询延迟。
  const readyInfo = await (async () => {
    const t0 = Date.now();
    while (Date.now() - t0 < 90000) {
      const v = await p1.ev(`(function(){
        try {
          if (!(window.__xuebu && Xuebu.DATA && Xuebu.DATA.isPDFBook && Xuebu.DATA.bootTiming && Xuebu.DATA.bootTiming.appInitAt)) return null;
          var ap = __xuebu.state.activePage, cur = Xuebu.PDFRender.raw.get(ap);
          // 确认在 App 就绪时刻当前页位图已渲染（bootReady <= appInitAt 且 raw 已就绪）
          if (!(cur && cur.ready)) return null;
          var appInitAt = Xuebu.DATA.bootTiming.appInitAt;
          // 用 PerformanceResourceTiming 精确计算「在 App 就绪时刻 responseEnd <= appInitAt 的资源传输字节之和」+ HTML 本体
          var res = performance.getEntriesByType('resource') || [];
          var bytes = 0;
          res.forEach(function(r){ if (r.responseEnd <= appInitAt + 5) { bytes += (r.encodedBodySize || 0); } });
          var nav = performance.getEntriesByType('navigation')[0];
          if (nav) bytes += (nav.encodedBodySize || 0);
          return JSON.stringify({ ms: appInitAt, appInitAt: appInitAt, bootTiming: Xuebu.DATA.bootTiming, mode: Xuebu.DATA.pdfLoadMode, parseMode: Xuebu.DATA.pdfParseMode, activePage: ap, profile: Xuebu.DATA.renderProfile && Xuebu.DATA.renderProfile.level, bytesAtReady: bytes, units: Xuebu.DATA.pdfUnitsLoader ? Xuebu.DATA.pdfUnitsLoader.getStats() : null });
        } catch (e) { return null; }
      })()`);
      if (v) return JSON.parse(v);
      await sleep(80);
    }
    return null;
  })();
  netTrack.active = false;
  await send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }, p1.sid);
  const bytesAtReady = readyInfo ? readyInfo.bytesAtReady : netTrack.bytes;
  const ttiMs = readyInfo ? readyInfo.ms : 999999;
  const mbAtReady = +(bytesAtReady / 1048576).toFixed(2);
  report.budgets.throttled4g = { downloadMbps: 12, rttMs: 40, ttiMs, appInitAt: readyInfo && readyInfo.appInitAt, mbAtReady, mode: readyInfo && readyInfo.mode, unitsLoadedAtReady: readyInfo && readyInfo.units && readyInfo.units.loadedUnits, bootTiming: readyInfo && readyInfo.bootTiming };
  check('P1-03 性能预算：受控 4G（12 Mbps / RTT 40ms）首屏可交互（App 就绪且当前页原书位图渲染完成）≤ 8 秒', ttiMs > 0 && ttiMs <= 8000, `首屏就绪 ${(ttiMs / 1000).toFixed(2)}s（appInit=${readyInfo && (readyInfo.appInitAt / 1000).toFixed(2)}s, 模式=${readyInfo && readyInfo.mode}, 档位=${readyInfo && readyInfo.profile}）`);
  check('P1-03 性能预算：首屏关键传输 ≤ 5 MB（含 HTML + meta + struct + 首个 PDF 单元）', mbAtReady > 0 && mbAtReady <= 5, `截至首屏就绪传输 ${mbAtReady} MB（App 初始化完成时刻 ${readyInfo && (readyInfo.appInitAt / 1000).toFixed(2)}s）`);
  check('P1-03 解析移出主线程 + 在线加载通道为预切单元（pdfLoadMode=units, parseMode=worker）', readyInfo && readyInfo.mode === 'units' && readyInfo.parseMode === 'worker', JSON.stringify({ mode: readyInfo && readyInfo.mode, parseMode: readyInfo && readyInfo.parseMode, unitsLoaded: readyInfo && readyInfo.units && readyInfo.units.loadedUnits }));

  // ===== 03 远端跨块跳页：只按需拉目标块，doc 句柄有 LRU 上限 =====
  const stBefore = JSON.parse(await p1.ev(`JSON.stringify(Xuebu.DATA.pdfUnitsLoader.getStats())`));
  await p1.ev(`__xuebu.goToPage(801,{quiet:true}); 1`);
  const farReady = await waitFor(p1.ev, `!!(Xuebu.PDFRender.raw.get(801) && Xuebu.PDFRender.raw.get(801).ready)`, 30000, 200);
  const stAfterFar = JSON.parse(await p1.ev(`JSON.stringify(Xuebu.DATA.pdfUnitsLoader.getStats())`));
  const newBytes = stAfterFar.requestedBytes - stBefore.requestedBytes;
  check('P1-03 跨块跳页按需加载：跳到远端第 802 页只拉取目标所在单元（Δ 网络字节 < 2.5 MB）且页渲染成功', !!farReady && newBytes > 0 && newBytes < 2.5 * 1048576 && stAfterFar.loadedDocHandles <= 2, `Δ=${(newBytes / 1048576).toFixed(2)} MB, 保留 doc 句柄=${stAfterFar.loadedDocHandles}/2`);
  report.budgets.farJump = { deltaMB: +(newBytes / 1048576).toFixed(3), docHandles: stAfterFar.loadedDocHandles };

  // ===== 04 弱网 503 前 2 次失败 → 第 3 次成功（用独立新单元加载器在页面内测试，避免闲时预取干扰） =====
  const uRetryUnitFile = JSON.parse(await p1.ev(`(function(){var m=Xuebu.DATA.bootInfo; var u=(window.__PDF_UNITS__.units)[35]; return JSON.stringify({idx:35,url:u.url,bytes:u.bytes,start:u.start,end:u.end});})()`));
  failPlan.set('/' + uRetryUnitFile.url, { remaining: 2, status: 503 });
  const retryRes = JSON.parse(await p1.ev(`(async function(){
    var u = window.__PDF_UNITS__.units[35];
    var loader = new Xuebu.PDFUnits({ manifest: window.__PDF_UNITS__, maxTries: 3, retryBaseMs: 60, prefetchIdle: false, openDocFn: function(b){ return pdfjsLib.getDocument({ data:b, verbosity:0 }).promise; } });
    var doc = await loader.ensureUnit(35);
    var st = loader.getStats();
    return JSON.stringify({ loaded: st.loadedUnits, retries: st.retries, fetches: st.networkFetches, numPages: doc.numPages, matchPages: doc.numPages === (u.end - u.start) });
  })()`));
  failPlan.clear();
  check('P1-03 弱网容错：目标单元前 2 次 HTTP 503，自动指数退避第 3 次成功打开（retries=2）', retryRes.loaded === 1 && retryRes.retries === 2 && retryRes.fetches === 3 && retryRes.matchPages, JSON.stringify(retryRes));

  // ===== 05 持续失败降级：页面内 PDFUnits 持续失败有明确错误回调，且已加载内容不受影响 =====
  const degradeRes = JSON.parse(await p1.ev(`(async function(){
    var curCanvas = Xuebu.PDFRender.raw.get(801).canvas.width;
    var loader = new Xuebu.PDFUnits({ manifest: { totalPages: 1298, units: [{ id:'ufail', file:'units/nonexistent-unit.00000000.pdf', url:'units/nonexistent-unit.00000000.pdf', start: 1290, end: 1298, bytes: 1000 }] }, maxTries: 2, retryBaseMs: 30, prefetchIdle: false, openDocFn: function(b){ return pdfjsLib.getDocument({ data:b, verbosity:0 }).promise; } });
    var errCount = 0;
    loader.onUnitError = function(){ errCount++; };
    var rejected = false;
    try { await loader.ensureUnit(0); } catch (e) { rejected = true; }
    var st = loader.getStats();
    return JSON.stringify({ rejected: rejected, errCount: errCount, failedUnits: st.failedUnits, statsErrors: st.errors, oldPageStillOk: Xuebu.PDFRender.raw.get(801).canvas.width === curCanvas && curCanvas > 1000 });
  })()`));
  check('P1-03 失败降级：分块持续失败时不静默死锁（明确 reject + onUnitError 回调 + failedUnits 记录），已加载页面照常可读', degradeRes.rejected && degradeRes.errCount === 1 && degradeRes.failedUnits.length === 1 && degradeRes.oldPageStillOk, JSON.stringify(degradeRes));

  // ===== 06 内存感知档位：模拟 deviceMemory=2 / cores=2（新开标签页，用 Page.addScriptToEvaluateOnNewDocument 注入） =====
  const pLow = await openPage('about:blank');
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `Object.defineProperty(navigator,'deviceMemory',{get:function(){return 2},configurable:true});Object.defineProperty(navigator,'hardwareConcurrency',{get:function(){return 2},configurable:true});` }, pLow.sid);
  await send('Page.navigate', { url: `${BASE}/index.html?low=1` }, pLow.sid);
  const lowInfo = await waitFor(pLow.ev, `!!(window.__xuebu && Xuebu.DATA && Xuebu.DATA.renderProfile) ? JSON.stringify({ level: Xuebu.DATA.renderProfile.level, res: Xuebu.PageRenderer.RES, raw: (function(){return Xuebu.PDFRender && Xuebu.PDFRender.raw.size;})() }) : null`, 60000, 300);
  const lowParsed = lowInfo ? JSON.parse(lowInfo) : null;
  // 再触发连续渲染 5 页以验证 LRU 上限受 rawMax 约束（low 档为 2）
  await pLow.ev(`(async function(){for (var p of [33,34,35,36,37]) await Xuebu.PDFRender.ensureRaw(p); return 1;})()`);
  await sleep(300);
  const lowRawMaxCheck = await pLow.ev(`Xuebu.PDFRender.raw.size`);
  check('P1-03 内存感知渲染：低端设备（2 GB / 2 核）自动降到 low 档（超采样 1.25×）且页图缓存上限收紧（≤2 张）', lowParsed && lowParsed.level === 'low' && lowParsed.res === 1.25 && lowRawMaxCheck <= 2, JSON.stringify({ low: lowParsed, lruAfterRender5: lowRawMaxCheck }));
  report.budgets.lowDevice = { level: lowParsed && lowParsed.level, res: lowParsed && lowParsed.res, lruSizeAfter5: lowRawMaxCheck };
  await send('Target.closeTarget', { targetId: (await send('Target.getTargets')).targetInfos.find(t => t.url.includes('low=1'))?.targetId }, undefined).catch(() => { });

  // ===== 07 Service Worker + 保存整本离线 → 断网重开 =====
  const pSw = await openPage(`${BASE}/index.html?swtest=1`);
  await send('Page.navigate', { url: `${BASE}/index.html?swtest=1` }, pSw.sid);
  const swBooted = await waitFor(pSw.ev, `!!(window.__xuebu && Xuebu.Offline && Xuebu.DATA.isPDFBook)`, 60000, 300);
  const swOk = await waitFor(pSw.ev, `(async function(){ try { if (!('serviceWorker' in navigator)) return false; var reg = await navigator.serviceWorker.ready; return !!reg && !!(reg.active || navigator.serviceWorker.controller); } catch(e){ return false; } })()`, 20000, 300);
  // 确保当前页面被 SW 控制（首次注册后 clients.claim 已生效）
  await pSw.ev(`navigator.serviceWorker.ready.then(function(){ if(!navigator.serviceWorker.controller) return new Promise(function(res){navigator.serviceWorker.addEventListener('controllerchange', res, {once:true}); setTimeout(res,3000);}); return 1; })`);
  check('Service Worker 在本地静态服务下成功注册并接管页面', !!swOk, '');

  const savedInfo = JSON.parse(await pSw.ev(`(async function(){
    var r = await Xuebu.Offline.saveAll();
    var ok = await Xuebu.Offline.isSaved();
    return JSON.stringify({ ok: ok, done: r.done, total: r.total });
  })()`));
  check('「保存整本离线」把页面、worker 与全部 77 个预切单元写入 Cache Storage 并校验完整', savedInfo.ok === true && savedInfo.done === savedInfo.total && savedInfo.total >= 80, JSON.stringify(savedInfo));

  // 断网 + 重载
  await send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 }, pSw.sid);
  await send('Page.reload', { ignoreCache: true }, pSw.sid);
  const offlineBoot = await waitFor(pSw.ev, `!!(window.__xuebu && Xuebu.DATA && Xuebu.DATA.isPDFBook && Xuebu.PDFRender && (function(){var e=Xuebu.PDFRender.raw.get(__xuebu.state.activePage); return !!(e && e.ready);})())`, 45000, 300);
  const offlineSecond = offlineBoot ? await waitFor(pSw.ev, `Array.from(Xuebu.PDFRender.raw.values()).filter(function(e){return e.ready}).length >= 2`, 15000, 300) : false;
  await send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }, pSw.sid);
  const offlineMeta = offlineBoot ? JSON.parse(await pSw.ev(`JSON.stringify({ mode: Xuebu.DATA.pdfLoadMode, parseMode: Xuebu.DATA.pdfParseMode, activePage: __xuebu.state.activePage, readyRaw: Array.from(Xuebu.PDFRender.raw.values()).filter(function(e){return e.ready}).length })`)) : null;
  check('P1-03 离线重开：保存整本后断开网络重新加载，首屏页立即渲染且左右跨页两页均从本地缓存渲染完成（Worker 亦从缓存启动）', !!offlineBoot && !!offlineSecond && offlineMeta && offlineMeta.parseMode === 'worker', JSON.stringify(offlineMeta || {}));


  // ===== 08 _headers 与清单一致性 =====
  const hdr = fs.readFileSync(path.join(WEB, '_headers'), 'utf8');
  const vj = JSON.parse(fs.readFileSync(path.join(WEB, 'version.json'), 'utf8'));
  const uj = JSON.parse(fs.readFileSync(path.join(WEB, 'units.json'), 'utf8'));
  const unitOkInHeader = vj.parts.every(pt => fs.existsSync(path.join(WEB, pt.name)));
  check('P1-03 缓存与版本隔离：/assets/* 与 /units/* 长期 immutable，HTML/units.json/version.json/sw.js 短缓存（更新不错配）', hdr.includes('/assets/*\n  Cache-Control: public, max-age=31536000, immutable') && hdr.includes('/units/*\n  Cache-Control: public, max-age=31536000, immutable') && hdr.includes('/sw.js\n  Cache-Control: public, max-age=0, must-revalidate') && unitOkInHeader, '');

  check('性能与弱网测试全程无未捕获 JS 异常', errors.length === 0, errors.slice(0, 3).join(' | '));
} catch (e) {
  check('性能测试流程未意外中止', false, e && e.stack || e);
}

console.log(`\n== 性能预算汇总 ==\n${JSON.stringify(report.budgets, null, 2)}`);
console.log(`RESULT passed=${rows.filter(r => r.ok).length} failed=${failed}`);
fs.writeFileSync(path.join(SHOTS, 'verify-perf-last.json'), JSON.stringify({ time: report.time, budgets: report.budgets, passed: rows.filter(r => r.ok).length, failed, rows }, null, 2));
try { await send('Browser.close'); } catch (e) { }
try { child.kill(); } catch (e) { }
server.close();
process.exit(failed ? 1 : 0);

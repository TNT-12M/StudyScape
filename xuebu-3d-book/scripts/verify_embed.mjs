#!/usr/bin/env node
/**
 * 嵌入模式验收：?embed=1 + postMessage v1（宿主模拟页 + 真 iframe）
 * 运行：node scripts/verify_embed.mjs
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EXE = process.env.CHROME_PATH || 'C:/Users/lenovo/AppData/Local/ms-playwright/chromium-1248/chrome-win64/chrome.exe';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const distBuf = fs.readFileSync(path.join(ROOT, 'dist', 'index.html'));

const HOST_HTML = `<!doctype html><html><head><meta charset="utf-8"><title>host</title></head><body style="margin:0">
<iframe id="f" src="/dist/index.html?embed=1" style="width:1400px;height:860px;border:0"></iframe>
<script>
window.__msgs = [];
window.addEventListener('message', function (e) {
  var d = e.data || {};
  if (d.source === 'organic-book') window.__msgs.push({ type: d.type, payload: d.payload, version: d.version, origin: e.origin });
});
window.__post = function (type, payload) {
  document.getElementById('f').contentWindow.postMessage({ source: 'xuebu', type: type, payload: payload || {} }, window.location.origin);
};
</script></body></html>`;

const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/host.html') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(HOST_HTML); return; }
  if (u.pathname === '/dist/index.html') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(distBuf); return; }
  res.writeHead(404); res.end('nf');
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const PORT = server.address().port;
const BASE = `http://127.0.0.1:${PORT}`;

const PROFILE = path.join(ROOT, 'shots', 'profile_verify_embed_' + Date.now()); fs.mkdirSync(PROFILE, { recursive: true });
const child = spawn(EXE, ['--headless=new', '--no-sandbox', '--disable-gpu-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--remote-debugging-port=0', '--remote-debugging-address=127.0.0.1', '--window-size=1440,900', '--user-data-dir=' + PROFILE, '--no-first-run', '--mute-audio', '--hide-scrollbars', '--disable-dev-shm-usage', 'about:blank'], { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
let wsUrl; child.stderr.on('data', d => { const m = d.toString().match(/DevTools listening on (ws:\/\/[^\s]+)/); if (m) wsUrl = m[1]; });
for (let i = 0; i < 100 && !wsUrl; i++) await sleep(100);
if (!wsUrl) { console.error('无法启动浏览器'); process.exit(2); }
const ws = new WebSocket(wsUrl); await new Promise((r, j) => { ws.addEventListener('open', r, { once: true }); ws.addEventListener('error', j, { once: true }); });
let seq = 0; const pend = new Map(); const errors = [];
ws.addEventListener('message', ev => { const m = JSON.parse(ev.data); if (m.id && pend.has(m.id)) { const p = pend.get(m.id); pend.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); } else if (m.method === 'Runtime.exceptionThrown') { const d = m.params.exceptionDetails; errors.push('exception: ' + (d.exception?.description || d.text)); } });
const send = (method, params = {}, sessionId) => new Promise((res, rej) => { const id = ++seq; pend.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params, sessionId })); });

const rows = []; let failed = 0;
function check(name, ok, detail) { rows.push({ name, ok: !!ok, detail: detail || '' }); if (!ok) failed++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' — ' + detail : '')); }

async function openPage(url) {
  const t = await send('Target.createTarget', { url });
  const a = await send('Target.attachToTarget', { targetId: t.targetId, flatten: true });
  const sid = a.sessionId;
  await send('Page.enable', {}, sid); await send('Runtime.enable', {}, sid);
  const ev = async (expression) => { const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true, userGesture: true }, sid); if (r.exceptionDetails) throw new Error('eval failed: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text).slice(0, 300)); return r.result.value; };
  return { sid, ev };
}
async function waitFor(ev, expr, timeoutMs = 20000, step = 300) { const t0 = Date.now(); while (Date.now() - t0 < timeoutMs) { try { const v = await ev(expr); if (v) return v; } catch (e) { } await sleep(step); } return null; }

// ---------- 1) 嵌入模式 ----------
const host = await openPage(`${BASE}/host.html`);
const viaF = (expr) => host.ev(`(function(){ var w = document.getElementById('f').contentWindow; return (${expr}); })()`);
const ready = await waitFor(host.ev, `(function(){var f=document.getElementById('f');if(!f||!f.contentWindow)return 0;try{if(!f.contentWindow.__xuebu)return 0;}catch(e){return 0;}return (window.__msgs||[]).filter(function(m){return m.type==='book:ready'}).length;})()`, 120000, 500);
check('宿主收到 book:ready 握手（1298 页全书装配完成）', ready >= 1, `ready 消息数=${ready}`);
const readyInfo = JSON.parse(await host.ev(`JSON.stringify((window.__msgs||[]).filter(m=>m.type==='book:ready').pop()||null)`));
check('book:ready 载荷：1298 页 / 3681 题（概念热身）/ spread=pdf-N', readyInfo && readyInfo.payload.pages === 1298 && readyInfo.payload.totalQuestions === 3681 && /^pdf-\d+$/.test(readyInfo.payload.spread), readyInfo ? JSON.stringify({ pages: readyInfo.payload.pages, totalQuestions: readyInfo.payload.totalQuestions, spread: readyInfo.payload.spread, chapterTitle: readyInfo.payload.chapterTitle }) : 'null');
const emb = JSON.parse(await viaF(`JSON.stringify({ embed: w.Xuebu.Bridge.EMBED, cls: w.document.documentElement.classList.contains('embed'), origin: location.origin })`));
check('?embed=1 进入嵌入模式并标记 html.embed', emb.embed === true && emb.cls === true, JSON.stringify(emb));

// 宿主下发云端进度（整体覆盖）
await host.ev(`window.__post('book:progress:set', { correct: { 'q32_0': true, 'q32_1': true } }); 1`);
await sleep(400);
const prog = JSON.parse(await viaF(`JSON.stringify({ c: w.__xuebu.state.correct, mastered: w.__xuebu.masteredCount(), text: w.document.getElementById('masteryText').textContent })`));
check('book:progress:set 覆盖进度并刷新热身答对计数', prog.c.q32_0 === true && prog.c.q32_1 === true && prog.mastered === 2 && /2 \/ 3681/.test(prog.text), JSON.stringify(prog));
const gotProgress = JSON.parse(await host.ev(`JSON.stringify((window.__msgs||[]).filter(m=>m.type==='book:progress').pop()||null)`));
check('子端回传 book:progress（宿主可落库）', gotProgress && gotProgress.payload.correct && gotProgress.payload.correct.q32_0 === true && gotProgress.payload.done === 2, gotProgress ? JSON.stringify({ done: gotProgress.payload.done, total: gotProgress.payload.total }) : 'null');

// 宿主下发 goto（跨页号）
await host.ev(`window.__post('book:goto', { spread: 'pdf-153' }); 1`);
const jumped = await waitFor(viaF ? host.ev : host.ev, `(function(){var f=document.getElementById('f');try{return f.contentWindow.__xuebu && f.contentWindow.__xuebu.stage.spread===153 && !f.contentWindow.__xuebu.stage.turn && !f.contentWindow.__xuebu.stage._pdfJumping;}catch(e){return 0;}})()`, 30000, 400);
check('book:goto { spread: "pdf-153" } 翻到第 307-308 页跨页', !!jumped, `spread=${await viaF('w.__xuebu.stage.spread')}`);
const spMsg = JSON.parse(await host.ev(`JSON.stringify((window.__msgs||[]).filter(m=>m.type==='book:spread').pop()||null)`));
check('翻页后回传 book:spread（id=pdf-153，含章节标题）', spMsg && spMsg.payload.id === 'pdf-153' && spMsg.payload.spread === 153 && !!spMsg.payload.chapterTitle, spMsg ? JSON.stringify({ id: spMsg.payload.id, chapterTitle: spMsg.payload.chapterTitle }) : 'null');

// 宿主下发 goto（精确页）
await host.ev(`window.__post('book:goto', { page: 800 }); 1`);
const jumped2 = await waitFor(host.ev, `(function(){var f=document.getElementById('f');try{return f.contentWindow.__xuebu && f.contentWindow.__xuebu.state.activePage===800 && !f.contentWindow.__xuebu.stage.turn && !f.contentWindow.__xuebu.stage._pdfJumping;}catch(e){return 0;}})()`, 30000, 400);
check('book:goto { page: 800 } 直达 PDF 第 801 页', !!jumped2, `activePage=${await viaF('w.__xuebu.state.activePage')} spread=${await viaF('w.__xuebu.stage.spread')}`);
const spMsg2 = JSON.parse(await host.ev(`JSON.stringify((window.__msgs||[]).filter(m=>m.type==='book:spread').pop()||null)`));
check('跨页 400 回传 book:spread id=pdf-400', spMsg2 && spMsg2.payload.id === 'pdf-400', spMsg2 ? spMsg2.payload.id : 'null');

// book:ping → 再回 book:ready
const beforePing = JSON.parse(await host.ev(`JSON.stringify((window.__msgs||[]).filter(m=>m.type==='book:ready').length)`));
await host.ev(`window.__post('book:ping', {}); 1`); await sleep(500);
const afterPing = JSON.parse(await host.ev(`JSON.stringify((window.__msgs||[]).filter(m=>m.type==='book:ready').length)`));
check('book:ping 应答 book:ready（宿主刷新后可重新握手）', afterPing > beforePing, `ready ${beforePing} -> ${afterPing}`);

// 子端答题后主动上报 book:progress
await viaF(`(function(){ w.__xuebu.state.correct['q33_0']=true; w.__xuebu.saveProgress(); w.__xuebu.updateMasteryUI(); return 1; })()`);
await sleep(500);
const gotProgress2 = JSON.parse(await host.ev(`JSON.stringify((window.__msgs||[]).filter(m=>m.type==='book:progress').pop()||null)`));
check('子端答题保存后自动广播 book:progress（含新题号）', gotProgress2 && gotProgress2.payload.correct['q33_0'] === true && gotProgress2.payload.done === 3, gotProgress2 ? JSON.stringify({ done: gotProgress2.payload.done, keys: Object.keys(gotProgress2.payload.correct) }) : 'null');

// ---------- 2) 独立模式不受影响 ----------
const solo = await openPage(`${BASE}/dist/index.html`);
const soloOk = await waitFor(solo.ev, `!!(window.__xuebu && window.Xuebu && Xuebu.Bridge)`, 120000, 500);
const soloInfo = JSON.parse(await solo.ev(`JSON.stringify({ embed: Xuebu.Bridge.EMBED, cls: document.documentElement.classList.contains('embed'), spread: __xuebu.stage.spread })`));
check('独立打开（不带 ?embed=1）不进入嵌入模式', !!soloOk && soloInfo.embed === false && soloInfo.cls === false, JSON.stringify(soloInfo));

check('控制台无异常', errors.length === 0, errors.slice(0, 3).join(' | '));
console.log(`\nRESULT passed=${rows.filter(r => r.ok).length} failed=${failed}`);
try { await send('Browser.close'); } catch (e) { }
try { child.kill(); } catch (e) { }
server.close();
process.exit(failed ? 1 : 0);

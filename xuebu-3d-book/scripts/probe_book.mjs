#!/usr/bin/env node
// 调试探针：加载离线版/在线版，收集控制台错误、状态与截图
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = Object.fromEntries(process.argv.slice(2).map(a => { const m = a.match(/^--([^=]+)(?:=(.*))?$/); return m ? [m[1], m[2] ?? true] : [a, true]; }));
const EXE = process.env.CHROME_PATH || 'C:/Users/lenovo/AppData/Local/ms-playwright/chromium-1248/chrome-win64/chrome.exe';
const URL = args.url || pathToFileURL(path.join(ROOT, 'dist', 'index.html')).href;
const PROFILE = path.join(ROOT, 'shots', 'profile_probe_' + Date.now());
fs.mkdirSync(PROFILE, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const child = spawn(EXE, ['--headless=new', '--no-sandbox', '--disable-gpu-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
  '--remote-debugging-port=0', '--remote-debugging-address=127.0.0.1', '--window-size=1440,900', '--user-data-dir=' + PROFILE, '--no-first-run',
  '--mute-audio', '--hide-scrollbars', '--allow-file-access-from-files', '--disable-dev-shm-usage', '--disable-background-timer-throttling', 'about:blank'], { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
let wsUrl = null;
child.stderr.on('data', d => { const m = d.toString().match(/DevTools listening on (ws:\/\/[^\s]+)/); if (m) wsUrl = m[1]; });
for (let i = 0; i < 100 && !wsUrl; i++) await sleep(100);
if (!wsUrl) { console.error('no cdp'); process.exit(2); }
const ws = new WebSocket(wsUrl); await new Promise((res, rej) => { ws.addEventListener('open', res, { once: true }); ws.addEventListener('error', rej, { once: true }); });
let seq = 0; const pending = new Map(); const logs = [];
ws.addEventListener('message', ev => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); } else if (m.method === 'Runtime.consoleAPICalled') { const t = m.params.args.map(a => a.value ?? a.description ?? a.type).join(' '); logs.push(m.params.type + ': ' + t); } else if (m.method === 'Runtime.exceptionThrown') { const d = m.params.exceptionDetails; logs.push('EXCEPTION: ' + (d.exception?.description || d.text)); } });
const send = (method, params = {}, sessionId) => new Promise((res, rej) => { const id = ++seq; pending.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params, sessionId })); });
const t = await send('Target.createTarget', { url: 'about:blank' });
const a = await send('Target.attachToTarget', { targetId: t.targetId, flatten: true }); const sid = a.sessionId;
await send('Page.enable', {}, sid); await send('Runtime.enable', {}, sid);
const ev = async (expression) => { const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true, userGesture: true }, sid); if (r.exceptionDetails) throw new Error('eval fail: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text)); return r.result.value; };
const t0 = Date.now();
await send('Page.navigate', { url: URL }, sid);
let ok = false;
for (let i = 0; i < 400; i++) {
  await sleep(250);
  try { const st = await ev("JSON.stringify({x:!!(window.__xuebu&&__xuebu.stage), pdf:!!(window.Xuebu&&Xuebu.DATA&&Xuebu.DATA.isPDFBook), raw:window.Xuebu&&Xuebu.PDFRender?Xuebu.PDFRender.raw.size:0, boot:window.Xuebu&&Xuebu.DATA&&Xuebu.DATA.bootInfo})"); if (i % 8 === 0) console.log('wait', ((Date.now() - t0) / 1000).toFixed(1), st); const o = JSON.parse(st); if (o.x) { ok = true; break; } } catch (e) { }
}
await sleep(2500);
console.log('loaded?', ok, 'in', ((Date.now() - t0) / 1000).toFixed(1), 's');
if (ok) {
  try {
    const info = await ev("JSON.stringify({spread:__xuebu.stage.spread,activePage:__xuebu.state.activePage,activeId:__xuebu.state.selectedId,models:Object.keys(__xuebu.stage.modelInstances).length,raw:Array.from(Xuebu.PDFRender.raw.keys()),rawReady:Array.from(Xuebu.PDFRender.raw.values()).filter(v=>v.ready).length,canvas:[Xuebu.PageRenderer.CW,Xuebu.PageRenderer.CH],boot:Xuebu.DATA.bootInfo,title:document.getElementById('panelTitle').textContent,counter:document.getElementById('pageCounter').textContent,tocRail:document.querySelectorAll('#railList [data-page]').length,figs:Xuebu.DATA.pages[30].figs.length,pins:Xuebu.DATA.pages[30].pins,modelId:Xuebu.DATA.pages[30].modelId,panelModels:document.querySelectorAll('#tab-model [data-fig]').length})");
    console.log('STATE', info);
  } catch (e) { console.log('state err', e.message); }
}
const png = await send('Page.captureScreenshot', { format: 'png' }, sid);
if (args.pre) { try { console.log('PRE', await ev(args.pre)); await sleep(1200); } catch (e) { console.log('PRE ERR', e.message); } }
const png2 = args.pre ? await send('Page.captureScreenshot', { format: 'png' }, sid) : png;
fs.writeFileSync(path.join(ROOT, 'shots', args.shot || 'probe.png'), Buffer.from((args.pre ? png2 : png).data, 'base64'));
console.log('LOGS', logs.slice(-30).join('\n'));
if (args.raw) { const data = await ev("Xuebu.PDFRender.raw.get(" + args.raw + ").canvas.toDataURL('image/png')"); if (data) { fs.writeFileSync(path.join(ROOT, 'shots', 'raw-p' + args.raw + '.png'), Buffer.from(data.split(',')[1], 'base64')); console.log('raw dumped', 'raw-p' + args.raw + '.png'); } }
if (args.state) { const data = await ev("__xuebu.stage.stateCache.get(" + args.state + ").canvas.toDataURL('image/png')"); if (data) { fs.writeFileSync(path.join(ROOT, 'shots', 'state-p' + args.state + '.png'), Buffer.from(data.split(',')[1], 'base64')); console.log('state dumped', 'state-p' + args.state + '.png'); } }
if (args.eval) { try { console.log('EVAL', await ev(args.eval)); } catch (e) { console.log('EVAL ERR', e.message); } }
try { await send('Browser.close'); } catch (e) { }
setTimeout(() => process.exit(0), 300);

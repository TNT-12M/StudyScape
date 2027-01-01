import { spawn } from 'node:child_process';
import fs from 'node:fs'; import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EXE = process.env.CHROME_PATH || 'C:/Users/lenovo/AppData/Local/ms-playwright/chromium-1248/chrome-win64/chrome.exe';
const PROFILE = path.join(ROOT, 'shots', 'profile_dbg_' + Date.now()); fs.mkdirSync(PROFILE, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const child = spawn(EXE, ['--headless=new', '--no-sandbox', '--disable-gpu-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--remote-debugging-port=0', '--remote-debugging-address=127.0.0.1', '--window-size=1440,900', '--user-data-dir=' + PROFILE, '--no-first-run', '--mute-audio', '--allow-file-access-from-files', 'about:blank'], { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
let wsUrl; child.stderr.on('data', d => { const m = d.toString().match(/DevTools listening on (ws:\/\/[^\s]+)/); if (m) wsUrl = m[1]; });
for (let i = 0; i < 100 && !wsUrl; i++) await sleep(100);
const ws = new WebSocket(wsUrl); await new Promise(r => ws.addEventListener('open', r, { once: true }));
let seq = 0; const pend = new Map(); let paused = null;
ws.addEventListener('message', ev => { const m = JSON.parse(ev.data); if (m.id && pend.has(m.id)) { const p = pend.get(m.id); pend.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); } else if (m.method === 'Debugger.paused') paused = m.params; });
const send = (method, params = {}, sessionId) => new Promise((res, rej) => { const id = ++seq; pend.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params, sessionId })); });
const t = await send('Target.createTarget', { url: 'about:blank' }); const a = await send('Target.attachToTarget', { targetId: t.targetId, flatten: true }); const sid = a.sessionId;
await send('Page.enable', {}, sid); await send('Runtime.enable', {}, sid); await send('Debugger.enable', {}, sid);
await send('Page.navigate', { url: pathToFileURL(path.join(ROOT, 'dist', 'index.html')).href }, sid);
await sleep(18000);
console.log('sending pause');
try { await send('Debugger.pause', {}, sid); } catch (e) { console.log('pause err', e.message); }
await sleep(1500);
if (paused) { console.log('PAUSED reason', paused.reason); for (const f of paused.callFrames.slice(0, 14)) console.log(' at', f.functionName, 'line', f.location.lineNumber + 1, 'col', f.location.columnNumber + 1); } else console.log('no paused event (main thread responsive?)');
try { const r = await send('Runtime.evaluate', { expression: 'JSON.stringify({x:!!window.__xuebu,raw:window.Xuebu&&Xuebu.PDFRender?Array.from(Xuebu.PDFRender.raw.keys()):[]})', returnByValue: true }, sid); console.log('eval', JSON.stringify(r).slice(0, 400)); } catch (e) { console.log('eval err', e.message); }
try { await send('Browser.close'); } catch (e) { } setTimeout(() => process.exit(0), 300);

#!/usr/bin/env node
// 临时技术验证：确认单文件 file:// 内联 PDF.js（fake worker）可渲染 PDF 页面。
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { pathToFileURL, fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PDF = 'C:/Users/lenovo/Desktop/01_书籍与讲义/《有机化学》（原书第二版）Jonathan Clayden 等著 delay 译 牛津大学出版社非官方中文版 20251231.pdf';
const out = path.join(ROOT, 'shots', 'spike-pdfjs.html');
const b64 = fs.readFileSync(PDF).toString('base64');
const v = (f) => fs.readFileSync(path.join(ROOT, 'vendor', f), 'utf8').replace(/<\/script/gi, '<\\/script');
const html = '<!doctype html><meta charset="utf-8"><title>spike</title>' +
  '<canvas id="c" width="1108" height="1584" style="width:554px;height:792px"></canvas>' +
  '<script>' + v('pdf.min.js') + '<\/script>' +
  '<script>' + v('pdf.worker.min.js') + '<\/script>' +
  '<script>window.PDF_B64="' + b64 + '";<\/script>' +
  '<script>' + v('pako_inflate.min.js') + '<\/script>' +
  '<script>' +
  '(async function(){try{' +
  'window.gotPdf=!!window.pdfjsLib; window.gotWorker=!!window.pdfjsWorker;' +
  'var raw=atob(window.PDF_B64);var u8=new Uint8Array(raw.length);for(var i=0;i<raw.length;i++)u8[i]=raw.charCodeAt(i);' +
  'var doc=await pdfjsLib.getDocument({data:u8,disableWorker:true,verbosity:0}).promise;window.pdfDoc=doc;' +
  'var page=await doc.getPage(47);var vp=page.getViewport({scale:2});' +
  'var c=document.getElementById("c");c.width=vp.width;c.height=vp.height;' +
  'await page.render({canvasContext:c.getContext("2d"),viewport:vp}).promise;' +
  'window.spikeDone={pages:doc.numPages,canvas:[c.width,c.height],pako:typeof pako,worker:!!window.pdfjsWorker,lib:pdfjsLib.version};' +
  '}catch(e){window.spikeErr=String(e&&e.stack||e)}})();<\/script>';
fs.writeFileSync(out, html, 'utf8');
console.log('spike html', (Buffer.byteLength(html) / 1048576).toFixed(1), 'MB');

const EXE = process.env.CHROME_PATH || 'C:/Users/lenovo/AppData/Local/ms-playwright/chromium-1248/chrome-win64/chrome.exe';
const profile = path.join(ROOT, 'shots', 'spike-profile');
fs.rmSync(profile, { recursive: true, force: true }); fs.mkdirSync(profile, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const child = spawn(EXE, ['--headless=new', '--no-sandbox', '--disable-gpu-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
  '--remote-debugging-port=0', '--remote-debugging-address=127.0.0.1', '--window-size=1200,900', '--user-data-dir=' + profile, '--no-first-run', '--mute-audio', 'about:blank'],
  { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
let wsUrl = null;
child.stderr.on('data', (d) => { const m = d.toString().match(/DevTools listening on (ws:\/\/[^\s]+)/); if (m) wsUrl = m[1]; });
for (let i = 0; i < 100 && !wsUrl; i++) await sleep(100);
if (!wsUrl) { console.error('no cdp'); process.exit(2); }
const ws = new WebSocket(wsUrl); await new Promise((res, rej) => { ws.addEventListener('open', res, { once: true }); ws.addEventListener('error', rej, { once: true }); });
let seq = 0; const pending = new Map();
ws.addEventListener('message', (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); } });
const send = (method, params = {}, sessionId) => new Promise((res, rej) => { const id = ++seq; pending.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params, sessionId })); });
const t = await send('Target.createTarget', { url: 'about:blank' });
const a = await send('Target.attachToTarget', { targetId: t.targetId, flatten: true });
const sid = a.sessionId;
await send('Page.enable', {}, sid); await send('Runtime.enable', {}, sid);
await send('Page.navigate', { url: pathToFileURL(out).href }, sid);
for (let i = 0; i < 200; i++) { await sleep(150); const r = await send('Runtime.evaluate', { expression: 'JSON.stringify({done:window.spikeDone,err:window.spikeErr,gotPdf:window.gotPdf,gotWorker:window.gotWorker})', returnByValue: true }, sid); if (r.result.value && r.result.value !== '{"gotPdf":true}') { if (JSON.parse(r.result.value).done || JSON.parse(r.result.value).err) { console.log(r.result.value); break; } } }
const png = await send('Page.captureScreenshot', { format: 'png' }, sid);
fs.writeFileSync(path.join(ROOT, 'shots', 'spike-pdfjs.png'), Buffer.from(png.data, 'base64'));
try { await send('Browser.close'); } catch (e) { }
setTimeout(() => process.exit(0), 500);

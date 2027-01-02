#!/usr/bin/env node
/**
 * 蛋仔实验室 12 个实验场景端到端验收（真实 WebGL / SwiftShader + 本地 HTTP Range 服务）
 * 用法：node scripts/verify_egg.mjs
 */
import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC = path.resolve(ROOT, '../vue-naive-admin/public');
const SHOTS = path.join(ROOT, 'shots');
fs.mkdirSync(SHOTS, { recursive: true });
const EXE = process.env.CHROME_PATH || 'C:/Users/lenovo/AppData/Local/ms-playwright/chromium-1248/chrome-win64/chrome.exe';
const PROFILE = path.join(SHOTS, 'profile_verify_egg_' + Date.now());
fs.mkdirSync(PROFILE, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.gz': 'application/gzip', '.bin': 'application/octet-stream' };
const server = http.createServer((req, res) => {
  const clean = decodeURIComponent((req.url || '/').split('?')[0]);
  const file = path.join(PUBLIC, clean === '/' ? 'apps/organic-book/index.html' : clean);
  if (!file.startsWith(PUBLIC) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
  const size = fs.statSync(file).size;
  const type = MIME[path.extname(file)] || 'application/octet-stream';
  const range = req.headers.range;
  if (range) {
    const m = /bytes=(\d+)-(\d*)/.exec(range);
    if (m) {
      const start = Number(m[1]), end = m[2] ? Math.min(Number(m[2]), size - 1) : Math.min(start + 262143, size - 1);
      if (start < size && end >= start) {
        res.writeHead(206, { 'Content-Type': type, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Accept-Ranges': 'bytes', 'Content-Length': end - start + 1 });
        fs.createReadStream(file, { start, end }).pipe(res); return;
      }
    }
  }
  res.writeHead(200, { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Content-Length': size });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const PORT = server.address().port;
const URL = `http://127.0.0.1:${PORT}/apps/organic-book/index.html`;

const child = spawn(EXE, ['--headless=new', '--no-sandbox', '--disable-gpu-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--remote-debugging-port=0', '--remote-debugging-address=127.0.0.1', '--window-size=1440,900', '--user-data-dir=' + PROFILE, '--no-first-run', '--mute-audio', '--hide-scrollbars', '--allow-file-access-from-files', '--disable-dev-shm-usage', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', 'about:blank'], { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
let wsUrl; child.stderr.on('data', (d) => { const m = d.toString().match(/DevTools listening on (ws:\/\/[^\s]+)/); if (m) wsUrl = m[1]; });
for (let i = 0; i < 100 && !wsUrl; i++) await sleep(100);
if (!wsUrl) { console.error('无法启动浏览器'); server.close(); process.exit(2); }
const ws = new WebSocket(wsUrl); await new Promise((r, j) => { ws.addEventListener('open', r, { once: true }); ws.addEventListener('error', j, { once: true }); });
let seq = 0; const pend = new Map(); const errors = [];
ws.addEventListener('message', (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pend.has(m.id)) { const p = pend.get(m.id); pend.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); }
  else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push('console.error: ' + m.params.args.map((a) => a.value ?? a.description ?? a.type).join(' '));
  else if (m.method === 'Runtime.exceptionThrown') errors.push('exception: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
});
const send = (method, params = {}, sessionId) => new Promise((res, rej) => { const id = ++seq; pend.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params, sessionId })); });
const tgt = await send('Target.createTarget', { url: 'about:blank' });
const att = await send('Target.attachToTarget', { targetId: tgt.targetId, flatten: true });
const sid = att.sessionId;
await send('Page.enable', {}, sid); await send('Runtime.enable', {}, sid);
const ev = async (expression) => { const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true, userGesture: true }, sid); if (r.exceptionDetails) throw new Error('eval failed: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text).slice(0, 500)); return r.result.value; };
const waitFor = async (expr, timeoutMs = 25000, step = 150) => { const t0 = Date.now(); while (Date.now() - t0 < timeoutMs) { try { const v = await ev(expr); if (v) return v; } catch (e) { } await sleep(step); } return null; };
const shot = async (name) => { const p = await send('Page.captureScreenshot', { format: 'png' }, sid); fs.writeFileSync(path.join(SHOTS, name), Buffer.from(p.data, 'base64')); };

const rows = []; let failed = 0;
function check(name, ok, detail) { rows.push({ name, ok: !!ok }); if (!ok) failed++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' — ' + detail : '')); }

const t0 = Date.now();
await send('Page.navigate', { url: URL }, sid);
const boot = await waitFor('!!(window.__xuebu && window.Xuebu && Xuebu.DATA && Xuebu.DATA.egg && Xuebu.DATA.egg.scenes)', 120000, 300);
check('页面加载与蛋仔多场景数据装配', !!boot, `${((Date.now() - t0) / 1000).toFixed(1)}s`);
if (!boot) { console.log('ERRORS', errors.slice(-10)); server.close(); process.exit(2); }

await ev(`document.getElementById('btnEgg').click()`);
const opened = await waitFor('window.__xuebu.egg && __xuebu.egg.openState && __xuebu.egg.inited && !!__xuebu.egg.stations');
if (!opened) { console.log('EGG OPEN FAILED, ERRORS:', errors.slice(0, 10)); try { await send('Browser.close'); } catch (e) { } server.close(); process.exit(2); }
await sleep(500);
const initInfo = JSON.parse(await ev(`JSON.stringify({scenes:__xuebu.egg.scenes.length,idx:__xuebu.egg.sceneIndex,stations:__xuebu.egg.stations.length,steps:__xuebu.egg.steps.length,galv:!!__xuebu.egg.galv,cards:document.querySelectorAll('#eggCatalogGrid .egg-scene-card').length})`));
check('默认打开 Zn–Cu 原电池，兼容旧 4 站点与 galv API', initInfo.scenes === 12 && initInfo.stations === 4 && initInfo.steps === 4 && initInfo.galv && initInfo.cards === 12, JSON.stringify(initInfo));

// 实验目录与分类筛选
await ev(`document.getElementById('eggCatalogBtn').click()`); await sleep(250);
const catInfo = JSON.parse(await ev(`JSON.stringify({open:!document.getElementById('eggCatalog').classList.contains('hidden'),cards:document.querySelectorAll('#eggCatalogGrid .egg-scene-card').length,cats:document.querySelectorAll('#eggCatalogCats .egg-cat').length,stat:document.getElementById('eggCatalogStat').textContent})`));
check('实验目录展示 12 个场景与分类筛选', catInfo.open && catInfo.cards === 12 && catInfo.cats >= 9 && /0 \/ 12/.test(catInfo.stat), JSON.stringify(catInfo));
await shot('egg-catalog.png');
await ev(`Array.from(document.querySelectorAll('#eggCatalogCats .egg-cat')).find(b=>b.textContent==='分离提纯').click()`); await sleep(150);
const filtered = await ev(`document.querySelectorAll('#eggCatalogGrid .egg-scene-card').length`);
check('分类筛选「分离提纯」命中 3 个场景', filtered === 3, 'cards=' + filtered);
await ev(`document.getElementById('eggCatalogClose').click()`);

// 逐场景完成全部步骤
const sceneIds = JSON.parse(await ev(`JSON.stringify(__xuebu.egg.scenes.map(s=>s.id))`));
for (let i = 0; i < sceneIds.length; i++) {
  const id = sceneIds[i];
  await ev(`__xuebu.egg.selectScene(${i})`);
  await sleep(150);
  const meta = JSON.parse(await ev(`(function(){var e=__xuebu.egg,s=e.currentScene();return JSON.stringify({id:s.id,name:s.name,headline:s.headline,equation:s.equation,stations:e.stations.length,steps:e.steps.length,propTypes:e.stations.map(function(x){return x.def.prop}),apparatus:!!e.activeApparatus,fx:!!e.fx,sign:(e.sign.material.map?'ok':'no')})})()`));
  const ready = meta.id === id && meta.stations === 4 && meta.steps === 4 && meta.apparatus && meta.fx && meta.sign === 'ok';
  if (!ready) { check('场景 ' + id + ' 构建', false, JSON.stringify(meta)); continue; }
  // 从第二个场景起跳过长距离移动等待（直接站在目标站点旁），原电池场景保留完整移动与录屏验证
  if (i === 1) await ev(`document.getElementById('eggRecordBtn').click()`);
  for (let k = 0; k < meta.steps; k++) {
    const st = JSON.parse(await ev(`JSON.stringify(__xuebu.egg.steps[${k}].station)`));
    if (i > 0) await ev(`__xuebu.egg.state.eggPos.set(__xuebu.egg.stations[${st}].zone.x,0,__xuebu.egg.stations[${st}].zone.z)`);
    if (k === 0 && i > 0) {
      const wrong = (st + 1) % 4;
      await ev(`__xuebu.egg.triggerStation(${wrong})`);
      const w = await ev(`({errors:__xuebu.egg.state.errors,guide:!document.getElementById('eggGuideBtn').classList.contains('hidden')})`);
      if (!w.errors || !w.guide) check('场景 ' + id + ' 顺序错误提示与引导', false, JSON.stringify(w));
    }
    await ev(`__xuebu.egg.goToStation(${st}, true)`);
    const ok = await waitFor(`__xuebu.egg.state.step === ${k + 1} && !__xuebu.egg.state.busy`, 15000);
    if (!ok) { check('场景 ' + id + ' 第 ' + (k + 1) + ' 步完成', false, await ev(`JSON.stringify({step:__xuebu.egg.state.step,busy:__xuebu.egg.state.busy,anims:__xuebu.egg.state.anims.length})`)); break; }
    if ((i === 1 || i === 10) && k === 2) await shot('egg-' + id + '-step3.png');
  }
  const done = JSON.parse(await ev(`(function(){var e=__xuebu.egg;return JSON.stringify({completed:e.state.completed,step:e.state.step,title:document.getElementById('eggSuccessTitle').textContent,eq:document.getElementById('eggSuccessEq').textContent,saved:!!e.progress[e.currentScene().id],visible:!document.getElementById('eggSuccess').classList.contains('hidden')})})()`));
  check('场景 ' + (i + 1) + '/12 ' + id + ' 完成 4 步并写入进度',
    done.completed && done.step === 4 && done.visible && done.saved && done.title === meta.headline && done.eq === meta.equation.replace(/<br\s*\/?>/g, '').replace(/<\/?b>/g, ''),
    JSON.stringify({ title: done.title, saved: done.saved }));
  if (i === 1) await shot('egg-distillation-success.png');
}
// 等待录屏自动导出（第 2 个场景蒸馏）
const video = await waitFor('__xuebu.egg.lastVideo && __xuebu.egg.lastVideo.filename && /蒸馏提纯/.test(__xuebu.egg.lastVideo.filename)', 12000, 250);
check('新场景录屏导出带场景名的字幕文件', !!video, await ev(`JSON.stringify({video:__xuebu.egg.lastVideo?{filename:__xuebu.egg.lastVideo.filename,size:__xuebu.egg.lastVideo.size}:null,rec:__xuebu.egg.state.recording,recScene:__xuebu.egg._recScene})`));

// 进度统计 + 移动端目录
await ev(`__xuebu.egg.catalogCategory='全部'; __xuebu.egg.openCatalog()`);
const prog = JSON.parse(await ev(`JSON.stringify({count:__xuebu.egg.completedCount(),stat:document.getElementById('eggCatalogStat').textContent,clearedCards:document.querySelectorAll('#eggCatalogGrid .egg-scene-card.cleared').length})`));
check('12 场景完成后图鉴进度为 12 / 12', prog.count === 12 && /12 \/ 12/.test(prog.stat) && prog.clearedCards === 12, JSON.stringify(prog));
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true }, sid);
await sleep(300);
const mob = JSON.parse(await ev(`JSON.stringify({overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth,gridCols:getComputedStyle(document.getElementById('eggCatalogGrid')).gridTemplateColumns.split(' ').length,cardW:Math.round(document.querySelector('#eggCatalogGrid .egg-scene-card').getBoundingClientRect().width),topActions:Math.round(document.querySelector('.egg-top-actions').getBoundingClientRect().width)})`));
check('移动端 390px 实验目录单列且无横向溢出', mob.overflow <= 1 && mob.gridCols === 1 && mob.cardW <= 380, JSON.stringify(mob));
await shot('egg-catalog-mobile.png');
check('无控制台错误与运行时异常', errors.length === 0, errors.slice(0, 5).join(' | '));

console.log(`\n结果：${rows.length - failed}/${rows.length} 通过，耗时 ${((Date.now() - t0) / 1000).toFixed(1)}s`);
try { await send('Browser.close'); } catch (e) { }
server.close();
if (failed) process.exitCode = 1;

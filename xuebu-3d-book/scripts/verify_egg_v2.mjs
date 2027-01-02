#!/usr/bin/env node
/**
 * 蛋仔实验室 v2 端到端验收：真实观测量、考核判定、仪器特写、微观机理、实验报告、徽章与断点续玩
 * 用法：node scripts/verify_egg_v2.mjs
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
const PROFILE = path.join(SHOTS, 'profile_verify_egg_v2_' + Date.now());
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
const ev = async (expression) => { const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true, userGesture: true }, sid); if (r.exceptionDetails) throw new Error('eval failed: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text).slice(0, 600)); return r.result.value; };
const waitFor = async (expr, timeoutMs = 25000, step = 150) => { const t0 = Date.now(); while (Date.now() - t0 < timeoutMs) { try { const v = await ev(expr); if (v) return v; } catch (e) { } await sleep(step); } return null; };
const shot = async (name) => { const p = await send('Page.captureScreenshot', { format: 'png' }, sid); fs.writeFileSync(path.join(SHOTS, name), Buffer.from(p.data, 'base64')); };

const rows = []; let failed = 0;
function check(name, ok, detail) { rows.push({ name, ok: !!ok }); if (!ok) failed++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' — ' + detail : '')); }
const finish = async () => { try { await send('Browser.close'); } catch (e) { } server.close(); console.log('\n结果：' + (rows.length - failed) + '/' + rows.length + ' 通过'); process.exit(failed ? 1 : 0); };

const t0 = Date.now();
await send('Page.navigate', { url: URL }, sid);
const boot = await waitFor('!!(window.__xuebu && window.Xuebu && Xuebu.DATA && Xuebu.DATA.egg && Xuebu.DATA.egg.scenes)', 120000, 300);
check('页面加载与 v2 实验数据装配', !!boot, `${((Date.now() - t0) / 1000).toFixed(1)}s`);
if (!boot) { console.log('ERRORS', errors.slice(-10)); await finish(); }
await ev(`document.getElementById('btnEgg').click()`);
const opened = await waitFor('window.__xuebu.egg && __xuebu.egg.openState && __xuebu.egg.inited');
if (!opened) { console.log('EGG OPEN FAILED', errors.slice(0, 10)); await finish(); }
await sleep(400);

// 1) 12 场景 v2 数据完整性
const dataCheck = JSON.parse(await ev(`(function(){var s=Xuebu.DATA.egg.scenes;return JSON.stringify({
  scenes:s.length,
  obs:s.every(x=>x.observables&&x.observables.length===4&&x.observables.every(o=>o.label&&o.value&&o.unit&&o.note)),
  check:s.every(x=>x.check&&x.check.prompt&&x.check.options&&x.check.options.length>=3&&x.check.options.some(o=>o.ok)),
  inspect:s.every(x=>x.inspect&&x.inspect.length>=3&&x.inspect.every(c=>c.name&&c.text)),
  report:s.every(x=>x.report&&x.report.principle&&x.report.calc&&x.report.safety&&x.report.conclusion),
  micro:s.every(x=>x.micro&&x.micro.title&&x.micro.flow),
  ach:(Xuebu.DATA.egg.achievements||[]).length
})})()`));
check('12 个场景均具备 4 步观测量 / 安全判定 / 特写标注 / 报告 / 机理',
  dataCheck.scenes === 12 && dataCheck.obs && dataCheck.check && dataCheck.inspect && dataCheck.report && dataCheck.micro && dataCheck.ach >= 6,
  JSON.stringify(dataCheck));

// 2) 仪表与微观机理随步骤变化
const obs0 = await ev(`document.getElementById('eggObsValue').textContent + '|' + document.getElementById('eggObsUnit').textContent`);
const micro0 = await ev(`(function(){var c=document.getElementById('eggMicroCanvas'),g=c.getContext('2d'),d=g.getImageData(0,0,c.width,c.height).data;var n=0;for(var i=3;i<d.length;i+=40) if(d[i]>0) n++;return n})()`);
check('实时观测仪表与微观机理画布已渲染', !!obs0.split('|')[0] && micro0 > 100, 'obs=' + obs0 + ' pixels=' + micro0);

// 3) 仪器特写：相机靠近装置、标注显示、拖拽旋转与滚轮缩放生效
const camBefore = JSON.parse(await ev(`JSON.stringify(__xuebu.egg.camera.position.toArray())`));
await ev(`document.getElementById('eggInspectBtn').click()`); await sleep(700);
const ins1 = JSON.parse(await ev(`(function(){var e=__xuebu.egg;return JSON.stringify({on:e.state.inspect,
  labels:document.querySelectorAll('#eggInspectLabels [data-callout]').length,
  overlay:!document.getElementById('eggInspectOverlay').classList.contains('hidden'),
  cam:e.camera.position.toArray(),look:e.camLook.toArray()})})()`));
check('仪器特写启用并投影结构标注', ins1.on && ins1.overlay && ins1.labels >= 3 && Math.abs(ins1.cam[2] - camBefore[2]) > 0.5,
  JSON.stringify({ labels: ins1.labels, cam: ins1.cam.map((v) => +v.toFixed(2)) }));
await shot('egg-v2-inspect.png');
await ev(`__xuebu.egg.state.inspectAngle = 0.7; __xuebu.egg.state.inspectDist = 2.0`); await sleep(600);
const ins2 = JSON.parse(await ev(`JSON.stringify(__xuebu.egg.camera.position.toArray())`));
check('仪器特写支持环绕旋转与缩放', Math.abs(ins2[0] - ins1.cam[0]) > 0.4 && ins2[2] < ins1.cam[2] + 0.1,
  'cam=' + ins2.map((v) => +v.toFixed(2)));
await ev(`document.getElementById('eggCheckClose') && 0; document.getElementById('eggInspectExit').click()`); await sleep(350);

// 4) 考核模式：关键步骤先判定，答错计违规，答对计安全加分；不能跳过判定
await ev(`document.getElementById('eggModeExam').click()`); await sleep(120);
const mode = await ev(`({mode:__xuebu.egg.mode, active:document.getElementById('eggModeExam').classList.contains('active')})`);
check('考核模式切换生效', mode.mode === 'exam' && mode.active, JSON.stringify(mode));
const ckAt = await ev(`__xuebu.egg.currentScene().check.at`);
for (let k = 0; k < ckAt; k++) {
  const st = await ev(`__xuebu.egg.steps[${k}].station`);
  await ev(`__xuebu.egg.state.eggPos.set(__xuebu.egg.stations[${st}].zone.x,0,__xuebu.egg.stations[${st}].zone.z); __xuebu.egg.triggerStation(${st})`);
  const ok = await waitFor(`__xuebu.egg.state.step === ${k + 1} && !__xuebu.egg.state.busy`, 15000);
  if (!ok) { check('考核前序第 ' + (k + 1) + ' 步完成', false); break; }
}
const obs1 = await ev(`document.getElementById('eggObsValue').textContent + '|' + document.getElementById('eggObsUnit').textContent`);
check('观测仪表随步骤更新真实读数', obs1 !== obs0, obs0 + ' → ' + obs1);
// 5) 断点续玩：重载页面后自动恢复进度，目录显示续玩与成就徽章
await sleep(500);
await send('Page.reload', { ignoreCache: true }, sid);
await waitFor('!!(window.__xuebu && window.Xuebu && Xuebu.DATA && Xuebu.DATA.egg)', 120000, 300);
await ev(`document.getElementById('btnEgg').click()`);
await waitFor('window.__xuebu.egg && __xuebu.egg.inited');
await sleep(350);
const restored = await ev(`({step:__xuebu.egg.state.step,mode:__xuebu.egg.mode})`);
check('重载页面后自动恢复断点步骤与模式', restored.step === ckAt && restored.mode === 'exam', JSON.stringify(restored));
await ev(`document.getElementById('eggCatalogBtn').click()`); await sleep(180);
const resumeCard = await ev(`(function(){var c=document.querySelector('#eggCatalogGrid .egg-scene-card');return (c?c.textContent:'').indexOf('续玩')>=0 && document.querySelectorAll('#eggAchieveStrip .egg-achieve-chip').length})()`);
check('实验目录展示续玩标记与成就徽章条', !!resumeCard, 'achChips=' + resumeCard);
await shot('egg-v2-catalog.png');
await ev(`document.getElementById('eggCatalogClose').click()`);

// 6) 关键操作判定卡：阻断动画、答错计违规，随后完成实验
const stCk = await ev(`__xuebu.egg.steps[${ckAt}].station`);
await ev(`__xuebu.egg.state.eggPos.set(__xuebu.egg.stations[${stCk}].zone.x,0,__xuebu.egg.stations[${stCk}].zone.z); __xuebu.egg.triggerStation(${stCk})`);
await sleep(250);
const card = JSON.parse(await ev(`(function(){var e=__xuebu.egg;return JSON.stringify({open:!document.getElementById('eggCheckCard').classList.contains('hidden'),
  busy:e.state.busy,pending:e.state.pendingStepAfterCheck,step:e.state.step,
  opts:document.querySelectorAll('#eggCheckOptions [data-opt]').length})})()`));
check('考核模式关键操作弹出判定卡并阻断后续动画', card.open && card.busy && card.pending === ckAt && card.step === ckAt && card.opts >= 3, JSON.stringify(card));
const wrongOpt = await ev(`(function(){var ck=__xuebu.egg.currentScene().check;for(var i=0;i<ck.options.length;i++) if(!ck.options[i].ok) return i;return -1})()`);
await ev(`document.querySelector('#eggCheckOptions [data-opt="${wrongOpt}"]').click()`);
const answered = await waitFor(`__xuebu.egg.state.step === ${ckAt + 1} && !__xuebu.egg.state.busy`, 15000);
const badAns = JSON.parse(await ev(`(function(){var e=__xuebu.egg;return JSON.stringify({viol:e.state.safetyViolations,err:e.state.errors,step:e.state.step,busy:e.state.busy})})()`));
check('安全判定错误计入违规并继续推进实验', !!answered && badAns.viol === 1 && badAns.err >= 1 && badAns.step === ckAt + 1, JSON.stringify(badAns));

for (let k = ckAt + 1; k < 4; k++) {
  const st = await ev(`__xuebu.egg.steps[${k}].station`);
  await ev(`__xuebu.egg.state.eggPos.set(__xuebu.egg.stations[${st}].zone.x,0,__xuebu.egg.stations[${st}].zone.z); __xuebu.egg.triggerStation(${st})`);
  const ok = await waitFor(`__xuebu.egg.state.step === ${k + 1} && !__xuebu.egg.state.busy`, 15000);
  if (!ok) { check('第 ' + (k + 1) + ' 步完成', false); break; }
}
const done = JSON.parse(await ev(`(function(){var e=__xuebu.egg;return JSON.stringify({completed:e.state.completed,rank:document.getElementById('eggSuccessMeta').textContent,v2:!!(e.v2.progress||{})[e.currentScene().id]})})()`));
check('考核模式完成实验并记录评级与安全成绩', done.completed && !!done.v2 && /评级/.test(done.rank), JSON.stringify(done));
await ev(`document.getElementById('eggReportBtn').click()`); await sleep(250);
const rep = JSON.parse(await ev(`(function(){var r=document.getElementById('eggReport');return JSON.stringify({open:!r.classList.contains('hidden'),
  rows:document.querySelectorAll('#eggReportTable .rval').length,
  head:document.querySelectorAll('#eggReportTable .rth').length,
  body:document.getElementById('eggReportBody').textContent.length,
  exportBtn:!!document.getElementById('eggReportExport')})})()`));
check('实验报告展示 4 步观测、原理与数据处理', rep.open && rep.rows === 4 && rep.body > 80 && rep.exportBtn, JSON.stringify(rep));
await shot('egg-v2-report.png');
await ev(`document.getElementById('eggReportClose').click()`);

// 7) 移动端 390px 下新 UI 无横向溢出
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }, sid);
await sleep(400);
const mobile = JSON.parse(await ev(`(function(){var e=document.documentElement,m=document.getElementById('eggModal');return JSON.stringify({
  overflow:Math.max(0,e.scrollWidth-e.clientWidth),
  modalW:Math.round(m.getBoundingClientRect().width),
  topActions:Math.round(document.querySelector('.egg-top-actions').getBoundingClientRect().width),
  insW:Math.round(document.getElementById('eggInstrument').getBoundingClientRect().width)
})})()`));
check('移动端 390px 新界面无横向溢出', mobile.overflow <= 1 && mobile.modalW <= 390, JSON.stringify(mobile));
await shot('egg-v2-mobile.png');
check('无控制台错误与运行时异常', errors.length === 0, errors.slice(0, 3).join(' | '));
await finish();

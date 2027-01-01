#!/usr/bin/env node
/**
 * 无依赖无头浏览器验收：Node 24(WebSocket/fetch) + 本地 Chromium CDP。
 * 用法：node scripts/verify.mjs [--headed] [--only=load,model,...]
 * 需要允许创建子进程的运行环境（例如 danger-full-access）。
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SHOTS = path.join(ROOT, 'shots');
fs.mkdirSync(SHOTS, { recursive: true });
const args = Object.fromEntries(process.argv.slice(2).map(a => { const m = a.match(/^--([^=]+)(?:=(.*))?$/); return m ? [m[1], m[2] ?? true] : [a, true]; }));
const ONLY = args.only ? String(args.only).split(',') : null;
const want = name => !ONLY || ONLY.includes(name);
const EXE = process.env.CHROME_PATH || 'C:/Users/lenovo/AppData/Local/ms-playwright/chromium-1248/chrome-win64/chrome.exe';
const FILE_URL = pathToFileURL(path.join(ROOT, 'dist/index.html')).href;
const TARGET_URL = args.url ? String(args.url) : FILE_URL;
const PROFILE = path.join(SHOTS, 'profile_verify_' + Date.now());
fs.mkdirSync(PROFILE, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));

class CDP {
  constructor(url) {
    this.ws = new WebSocket(url); this.seq = 0; this.pending = new Map(); this.handlers = [];
    this.ws.addEventListener('message', ev => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const p = this.pending.get(msg.id); this.pending.delete(msg.id);
        msg.error ? p.reject(new Error(msg.error.message + ' ' + JSON.stringify(msg.error))) : p.resolve(msg.result);
      } else if (msg.method) this.handlers.forEach(h => h(msg));
    });
  }
  async open() { if (this.ws.readyState === 1) return; await new Promise((res, rej) => { this.ws.addEventListener('open', res, { once: true }); this.ws.addEventListener('error', e => rej(new Error('ws error')), { once: true }); }); }
  send(method, params = {}, sessionId) {
    const id = ++this.seq; const payload = { id, method, params }; if (sessionId) payload.sessionId = sessionId;
    return new Promise((resolve, reject) => { this.pending.set(id, { resolve, reject }); this.ws.send(JSON.stringify(payload)); });
  }
}

let child, cdp, sessionId;
const logs = [], errors = [];
async function launch() {
  const dlDir = path.join(SHOTS, 'downloads'); fs.rmSync(dlDir, { recursive: true, force: true }); fs.mkdirSync(dlDir, { recursive: true });
  const chromeArgs = [
    '--headless=new', '--disable-gpu-sandbox', '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
    '--remote-debugging-port=0', '--remote-debugging-address=127.0.0.1', '--window-size=1440,900', '--user-data-dir=' + PROFILE,
    '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-dev-shm-usage', '--disable-background-timer-throttling',
    '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--mute-audio', '--hide-scrollbars', '--allow-file-access-from-files', 'about:blank'
  ];
  child = spawn(EXE, chromeArgs, { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
  let wsBrowser = null;
  child.stderr.on('data', d => { const t = d.toString(); const m = t.match(/DevTools listening on (ws:\/\/[^\s]+)/); if (m) wsBrowser = m[1]; });
  child.on('error', e => { console.error('浏览器启动失败', e.message); process.exit(2); });
  for (let i = 0; i < 100 && !wsBrowser; i++) await sleep(100);
  if (!wsBrowser) throw new Error('未获取 CDP 地址');
  cdp = new CDP(wsBrowser); await cdp.open();
  try { await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: dlDir, eventsEnabled: true }); } catch (e) { }
  cdp.handlers.push(msg => {
    if (msg.method === 'Runtime.consoleAPICalled') {
      const text = msg.params.args.map(a => a.value ?? a.description ?? a.type).join(' ');
      logs.push(msg.params.type + ': ' + text);
      if (msg.params.type === 'error') errors.push('console.error: ' + text);
    } else if (msg.method === 'Runtime.exceptionThrown') {
      const d = msg.params.exceptionDetails; errors.push('exception: ' + (d.exception?.description || d.text));
    } else if (msg.method === 'Log.entryAdded') {
      const e = msg.params.entry; if (e.level === 'error') errors.push('log: ' + e.text + ' ' + (e.url || ''));
    }
  });
  const t = await cdp.send('Target.createTarget', { url: 'about:blank' });
  const a = await cdp.send('Target.attachToTarget', { targetId: t.targetId, flatten: true });
  sessionId = a.sessionId;
  await cdp.send('Page.enable', {}, sessionId); await cdp.send('Runtime.enable', {}, sessionId); await cdp.send('Log.enable', {}, sessionId);
  await cdp.send('Network.enable', {}, sessionId);
  await cdp.send('Page.setLifecycleEventsEnabled', { enabled: true }, sessionId);
}
async function ev(expression) {
  const r = await cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true, userGesture: true }, sessionId);
  if (r.exceptionDetails) throw new Error('evaluate failed: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text) + '\n' + expression.slice(0, 300));
  return r.result.value;
}
async function navigate(url) {
  await cdp.send('Page.navigate', { url }, sessionId);
  for (let i = 0; i < 160; i++) { await sleep(120); try { if (await ev("!!(window.__xuebu && window.__xuebu.stage)")) break; } catch (e) { } }
  await sleep(1600);
}
async function shot(name, full = false) {
  const params = { format: 'png', fromSurface: true };
  if (full) { const m = await cdp.send('Page.getLayoutMetrics', {}, sessionId); params.clip = { x: 0, y: 0, width: m.contentSize.width, height: m.contentSize.height, scale: 1 }; params.captureBeyondViewport = true; }
  const r = await cdp.send('Page.captureScreenshot', params, sessionId);
  const p = path.join(SHOTS, name + '.png'); fs.writeFileSync(p, Buffer.from(r.data, 'base64')); console.log('  shot:', p);
}
async function setViewport(w, h, mobile = false) {
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile, screenWidth: w, screenHeight: h }, sessionId);
  await ev('window.dispatchEvent(new Event("resize"));');
  await sleep(700);
}
async function clickAt(x, y) {
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }, sessionId);
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1 }, sessionId);
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount: 1 }, sessionId);
}
async function dragAt(x1, y1, x2, y2, steps = 8) {
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x1, y: y1 }, sessionId);
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: x1, y: y1, button: 'left', buttons: 1, clickCount: 1 }, sessionId);
  for (let i = 1; i <= steps; i++) {
    const x = x1 + (x2 - x1) * i / steps, y = y1 + (y2 - y1) * i / steps;
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'left', buttons: 1 }, sessionId);
    await sleep(25);
  }
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: x2, y: y2, button: 'left', buttons: 0, clickCount: 1 }, sessionId);
}
function report(name, ok, detail = '') { console.log((ok ? '  PASS ' : '  FAIL ') + name + (detail ? ' — ' + detail : '')); if (!ok) process.exitCode = 1; }
async function waitFor(expr, timeout = 18000, interval = 200) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    try { if (await ev(expr)) return true; } catch (e) { }
    await sleep(interval);
  }
  return false;
}

async function main() {
  await launch();
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false }, sessionId);
  await navigate(TARGET_URL);
  console.log('== 加载与首屏 ==');
  const boot = await ev(`(() => { const x=window.__xuebu; if(!x) return {err: window.__xuebuError||'no __xuebu'}; return {spread:x.stage.spread, models:Object.keys(x.stage.modelInstances).length, pages:x.stage.pageStates.length, selected:x.state.selectedId, tab:x.state.activeTab, title:document.getElementById('panelTitle').textContent, webgl: x.stage.renderer.info.render, loadDisplay:getComputedStyle(document.getElementById('loading')).display}; })()`);
  console.log('  boot', JSON.stringify(boot));
  report('WebGL 初始化并加载 10 页/9 模型', boot && boot.pages === 10 && boot.models === 9, JSON.stringify(boot && boot.webgl));
  await sleep(500);
  await shot('01-desktop-initial');
  if (errors.length) console.log('  errors:', errors.slice(0, 8));
  console.log('  logs:', logs.slice(-5));
  if (want('keyword')) {
    console.log('== 书页关键词点击 ==');
    const kw = await ev(`(() => { const x=window.__xuebu, s=x.stage, st=s.pageStates[1]; const r=st.hits.find(h=>h.target==='so2' && h.y>330 && h.y<600); if(!r) return null; const cx=r.x+r.w/2, cy=r.y+r.h/2; const u=cx/960, v=1-cy/1344; const wx=0.04+u*(3.15-0.04), wz=(0.5-v)*(4.4-0.07); const p=new THREE.Vector3(wx,0.052,wz).project(s.camera); const rc=s.canvas.getBoundingClientRect(); return {x:rc.left+(p.x+1)/2*rc.width, y:rc.top+(1-p.y)/2*rc.height, term:r.term}; })()`);
    if (kw) { await clickAt(kw.x, kw.y); await sleep(500); }
    const ks = await ev(`({selected:window.__xuebu.state.selectedId, page:window.__xuebu.state.activePage})`);
    report('点击右页高亮关键词跳转到 SO₂ 模型', !!kw && ks.selected === 'so2' && ks.page === 1, JSON.stringify({ kw, ks }));
  }

  if (want('model')) {
    console.log('== 模型交互 ==');
    // 真实鼠标点击模型（通过投影坐标）
    const hit = await ev(`(() => { const x=window.__xuebu, s=x.stage; const inst=s.modelInstances['so2']; const v=new THREE.Vector3(); inst.built.built.atoms[0].getWorldPosition(v); const r=s.canvas.getBoundingClientRect(); const p=v.clone(); p.project(s.camera); return {x:r.left+(p.x+1)/2*r.width, y:r.top+(1-p.y)/2*r.height, via:'so2'}; })()`);
    // 由于 s8 在左页被选中，先直接切换选中测试逻辑，再真实点击右侧 so2 的屏幕点
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: hit.x, y: hit.y }, sessionId);
    await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: hit.x, y: hit.y, button: 'left', clickCount: 1 }, sessionId);
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: hit.x, y: hit.y, button: 'left', clickCount: 1 }, sessionId);
    await sleep(500);
    const sel = await ev(`({selected: window.__xuebu.state.selectedId, title: document.getElementById('panelTitle').textContent, modelTitle: document.querySelector('.model-name-row h3')?.textContent})`);
    console.log('  after click', sel);
    report('点击右侧悬浮模型选中 SO₂', sel.selected === 'so2', JSON.stringify(sel));
    await shot('02-model-so2');
    // 拖拽旋转 + 滚轮缩放
    const before = await ev(`(() => { const s=window.__xuebu.stage, inst=s.modelInstances['so2']; const v=new THREE.Vector3(); inst.built.built.atoms[0].getWorldPosition(v); const r=s.canvas.getBoundingClientRect(); const p=v.clone().project(s.camera); return {x:r.left+(p.x+1)/2*r.width, y:r.top+(1-p.y)/2*r.height, ry:inst.pivot.rotation.y, rx:inst.pivot.rotation.x, zoom:inst.zoom}; })()`);
    await dragAt(before.x, before.y, before.x + 46, before.y + 16, 6); await sleep(300);
    const afterDrag = await ev(`(() => { const s=window.__xuebu.stage, inst=s.modelInstances['so2']; const v=new THREE.Vector3(); inst.built.built.atoms[0].getWorldPosition(v); const r=s.canvas.getBoundingClientRect(); const p=v.clone().project(s.camera); return {x:r.left+(p.x+1)/2*r.width, y:r.top+(1-p.y)/2*r.height, ry:inst.pivot.rotation.y, rx:inst.pivot.rotation.x, zoom:inst.zoom}; })()`);
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: afterDrag.x, y: afterDrag.y, deltaX: 0, deltaY: -120 }, sessionId); await sleep(300);
    const afterWheel = await ev(`(() => { const inst=window.__xuebu.stage.modelInstances['so2']; return {ry:inst.pivot.rotation.y, rx:inst.pivot.rotation.x, zoom:inst.zoom}; })()`);
    report('拖拽模型旋转并可用滚轮放大', Math.abs(afterDrag.ry - before.ry) > 0.05 && afterWheel.zoom > afterDrag.zoom + 0.02, JSON.stringify({ before, afterDrag, afterWheel }));
    const inspect = await ev(`(() => { document.querySelector('[data-action="inspect"]').click(); return true; })()`);
    await sleep(1000);
    const insp = await ev(`({open: !document.getElementById('inspectModal').classList.contains('hidden'), title: document.getElementById('inspectTitle').textContent, canvas: (()=>{const c=document.getElementById('inspectCanvas');return {w:c.width,h:c.height}})()})`);
    report('放大检视台打开', insp.open && insp.canvas.w > 100, JSON.stringify(insp));
    await shot('03-inspect-so2');
    await ev(`document.getElementById('inspectClose').click()`); await sleep(300);
  }

  if (want('flip')) {
    console.log('== 翻页与视角 ==');
    await ev(`document.getElementById('btnTop').click()`); await sleep(900); await shot('04-top-view');
    await ev(`document.getElementById('btnReset').click()`); await sleep(800);
    const camA = await ev(`({r:window.__xuebu.stage.cam.tR, base:window.__xuebu.stage.baseR, phi:window.__xuebu.stage.cam.tPhi})`);
    await ev(`document.getElementById('btnZoom').click()`); await sleep(200);
    const camZ = await ev(`window.__xuebu.stage.cam.tR`);
    await ev(`document.getElementById('btnTop').click()`); await sleep(200);
    const camT = await ev(`window.__xuebu.stage.cam.tPhi`);
    await ev(`document.getElementById('btnReset').click()`); await sleep(300);
    const camR = await ev(`({r:window.__xuebu.stage.cam.tR, base:window.__xuebu.stage.baseR, phi:window.__xuebu.stage.cam.tPhi})`);
    report('放大/俯视/复位三个视角按钮生效', camZ < camA.r && camT < 0.1 && Math.abs(camR.r - camR.base) < 0.05 && Math.abs(camR.phi - 0.86) < 0.02, JSON.stringify({ camA, camZ, camT, camR }));
    // 真实鼠标拖拽右下页角翻页
    const corner = await ev(`(() => { const s=window.__xuebu.stage; const wx=0.04+0.93*(3.15-0.04), wz=(0.5-0.07)*(4.4-0.07); const p=new THREE.Vector3(wx,0.052,wz).project(s.camera); const rc=s.canvas.getBoundingClientRect(); return {x:rc.left+(p.x+1)/2*rc.width, y:rc.top+(1-p.y)/2*rc.height}; })()`);
    await dragAt(corner.x, corner.y, corner.x - 190, corner.y - 6, 10);
    await waitFor("window.__xuebu.stage.spread === 1 && !window.__xuebu.stage.turn", 15000); await sleep(400);
    const dragSpread = await ev(`window.__xuebu.stage.spread`);
    report('按住右下页角拖拽可完成物理翻页', dragSpread === 1, JSON.stringify({ corner, dragSpread }));
    // 再用按钮返回并前进，确认按钮仍正常
    await ev(`document.getElementById('btnPrev').click()`);
    await waitFor("window.__xuebu.stage.spread === 0 && !window.__xuebu.stage.turn", 15000); await sleep(300);
    await ev(`document.getElementById('btnNext').click()`); await sleep(1900);
    await waitFor("window.__xuebu.stage.spread === 1 && !window.__xuebu.stage.turn", 20000);
    await sleep(600);
    const st = await ev(`({spread:window.__xuebu.stage.spread, title:document.getElementById('panelTitle').textContent, selected:window.__xuebu.state.selectedId, page:document.getElementById('pageCounter').textContent})`);
    console.log('  after next', st);
    report('点击下一页完成翻页并更新到 NH₃', st.spread === 1 && st.selected === 'nh3', JSON.stringify(st));
    await shot('05-spread2');
  }

  if (want('quiz')) {
    console.log('== 随堂检测 ==');
    await ev(`document.querySelector('.ptab[data-tab="quiz"]').click()`); await sleep(500);
    const q = await ev(`({cards:document.querySelectorAll('#tab-quiz .q-card').length, types:[...document.querySelectorAll('#tab-quiz .q-type')].map(e=>e.textContent)})`);
    report('每页三类题型：单选/判断/填空', q.cards === 3 && q.types.join(',') === '单选题,判断题,填空题', JSON.stringify(q));
    // 故意选错 NH3 单选 A，检查错题解析和关联按钮
    await ev(`document.querySelector('#tab-quiz .q-card[data-qid="p2q1"] [data-opt="0"]').click()`); await sleep(500);
    const fb = await ev(`({cls:document.querySelector('.q-card[data-qid="p2q1"]').className, link:document.querySelector('.q-card[data-qid="p2q1"] .fb-link')?.getAttribute('data-jump'), text:document.querySelector('.q-card[data-qid="p2q1"] .fb-explain')?.textContent.slice(0,30)})`);
    console.log('  wrong feedback', fb);
    report('错误选项给出解析并关联模型 c2h4', fb.cls.includes('is-wrong') && fb.link === 'c2h4' && fb.text.length > 8, JSON.stringify(fb));
    await shot('06-quiz-wrong');
    // 判断题答对
    await ev(`document.querySelector('.q-card[data-qid="p2q2"] [data-opt="true"]').click()`); await sleep(400);
    // 填空题答对
    await ev(`(()=>{const i=document.querySelector('.q-card[data-qid="p2q3"] .fill-input'); i.value='sp3'; document.querySelector('.q-card[data-qid="p2q3"] .fill-submit').click();})()`); await sleep(400);
    const progress = await ev(`({mastery: document.getElementById('masteryText').textContent, badge: document.getElementById('quizBadge').textContent, correct2: document.querySelector('.q-card[data-qid="p2q2"]').className.includes('is-correct'), correct3: document.querySelector('.q-card[data-qid="p2q3"]').className.includes('is-correct')})`);
    console.log('  progress', progress);
    report('判断/填空答对后进度更新', progress.correct2 && progress.correct3 && /已掌握 2 \/ 30/.test(progress.mastery), JSON.stringify(progress));
  }

  if (want('link')) {
    console.log('== 知识串联 / 错题跳转 ==');
    // 从 p2q1 错题关联 c2h4 跳转
    await ev(`document.querySelector('.q-card[data-qid="p2q1"] .fb-link').click()`);
    await waitFor("window.__xuebu.state.selectedId === 'c2h4' && window.__xuebu.stage.spread === 1 && !window.__xuebu.stage.turn", 15000);
    await sleep(600);
    const j = await ev(`({selected:window.__xuebu.state.selectedId, spread:window.__xuebu.stage.spread, tab:window.__xuebu.state.activeTab, title:document.querySelector('.model-name-row h3')?.textContent})`);
    console.log('  wrong-link jump', j);
    report('错题关联跳转至 C₂H₄ 模型', j.selected === 'c2h4' && j.tab === 'model', JSON.stringify(j));
    await shot('07-jump-c2h4');
    // 点击模型悬停不验证；关键词通过屏幕投影验证
    await ev(`document.querySelector('.ptab[data-tab="graph"]').click()`); await sleep(500);
    const g = await ev(`({nodes:document.querySelectorAll('#tab-graph .kg-node').length, items:document.querySelectorAll('#tab-graph .graph-item').length})`);
    report('知识图谱渲染 15 个节点', g.nodes === 15, JSON.stringify(g));
    await shot('08-graph');
  }

  if (want('apparatus')) {
    console.log('== 实验装置与动态演示 ==');
    await ev(`window.__xuebu.jumpToModel('galvanic', {openTab:'model'})`);
    await waitFor("window.__xuebu.state.selectedId === 'galvanic' && window.__xuebu.stage.spread === 3 && !window.__xuebu.stage.turn", 25000);
    await sleep(700);
    const gv = await ev(`({selected:window.__xuebu.state.selectedId, spread:window.__xuebu.stage.spread})`);
    report('跳转到原电池装置', gv.selected === 'galvanic' && gv.spread === 3, JSON.stringify(gv));
    await shot('09-galvanic-off');
    await ev(`document.getElementById('modelDemoBtn').click()`); await sleep(1200);
    const on = await ev(`({on:window.__xuebu.stage.modelInstances.galvanic.api.isOn(), text:document.getElementById('modelDemoState').textContent})`);
    report('原电池开关触发演示', on.on && /回路闭合/.test(on.text), JSON.stringify(on));
    await shot('10-galvanic-on');
    // 组件点击
    await ev(`document.querySelector('#tab-model .comp-chip[data-comp="copper"]').click()`); await sleep(300);
    const comp = await ev(`({detail:document.querySelector('.component-detail h4')?.textContent, role:document.querySelector('.comp-role')?.textContent})`);
    report('点击组件显示原理', comp.detail === '铜片 Cu' && comp.role === '正极', JSON.stringify(comp));
    await shot('11-galvanic-component');
    // 蒸馏
    await ev(`window.__xuebu.jumpToModel('distillation', {openTab:'model'})`);
    await waitFor("window.__xuebu.state.selectedId === 'distillation' && !window.__xuebu.stage.turn", 15000); await sleep(600);
    await ev(`document.getElementById('modelDemoBtn').click()`); await sleep(1500);
    const ds = await ev(`({on:window.__xuebu.stage.modelInstances.distillation.api.isOn(), reading:document.getElementById('modelDemoReading').textContent, label:document.getElementById('modelDemoLabel').textContent})`);
    report('蒸馏装置动态演示（进度增加）', ds.on && /进度 [1-9]/.test(ds.reading), JSON.stringify(ds));
    await shot('12-distillation-on');
    // 滴定
    await ev(`window.__xuebu.jumpToModel('titration', {openTab:'model'})`);
    await waitFor("window.__xuebu.state.selectedId === 'titration' && window.__xuebu.stage.spread === 4 && !window.__xuebu.stage.turn", 15000); await sleep(600);
    await ev(`document.getElementById('modelDemoBtn').click()`); await sleep(1800);
    const tt = await ev(`({on:window.__xuebu.stage.modelInstances.titration.api.isOn(), reading:document.getElementById('modelDemoReading').textContent, label:document.getElementById('modelDemoLabel').textContent})`);
    report('滴定装置动态演示（体积读数变化）', tt.on && parseFloat((tt.reading.match(/已滴加 ([0-9.]+)/) || [0, 0])[1]) > 0, JSON.stringify(tt));
    await shot('13-titration-on');
    await ev(`document.getElementById('modelDemoBtn').click()`); await sleep(200);
  }

  if (want('egg')) {
    console.log('== 蛋仔实验室 ==');
    await ev(`document.getElementById('btnEgg').click()`); await sleep(1500);
    const eggBoot = await ev(`({open: window.__xuebu.egg.openState, inited: window.__xuebu.egg.inited, step: window.__xuebu.egg.state.step, stations: window.__xuebu.egg.stations ? window.__xuebu.egg.stations.length : -1, canvas:(()=>{const c=document.getElementById('eggCanvas');return {w:c.width,h:c.height}})()})`);
    report('蛋仔实验室打开并加载 4 个实验站点', eggBoot.open && eggBoot.stations === 4 && eggBoot.step === 0, JSON.stringify(eggBoot));
    await shot('14-egg-start');
    // 先故意点错步骤（点击铜片站点 2），确认错误提示与引导
    await ev(`window.__xuebu.egg.goToStation(2, true)`);
    await waitFor("window.__xuebu.egg.state.errors === 1", 12000); await sleep(300);
    const wrong = await ev(`({step:window.__xuebu.egg.state.step, errors:window.__xuebu.egg.state.errors, toast:document.getElementById('eggToast').textContent, guideVisible: !document.getElementById('eggGuideBtn').classList.contains('hidden')})`);
    console.log('  wrong step', wrong);
    report('错误顺序触发提示并显示纠正引导', wrong.step === 0 && wrong.errors === 1 && wrong.guideVisible && /顺序不对/.test(wrong.toast), JSON.stringify(wrong));
    await shot('15-egg-wrong-guide');
    // 用引导按钮走回正确步骤
    await ev(`document.getElementById('eggGuideBtn').click()`);
    await waitFor("window.__xuebu.egg.state.step === 1 && !window.__xuebu.egg.state.busy", 18000); await sleep(300);
    const s1 = await ev(`({step:window.__xuebu.egg.state.step, busy:window.__xuebu.egg.state.busy, liquidVisible: window.__xuebu.egg.galv.parts.liquid.visible})`);
    console.log('  after guide', s1);
    report('引导回到正确步骤并完成加酸', s1.step === 1 && s1.liquidVisible === true, JSON.stringify(s1));
    await shot('16-egg-step1');
    // 开始录像，然后依次完成剩余步骤
    await ev(`document.getElementById('eggRecordBtn').click()`); await sleep(700);
    const rec1 = await ev(`({recording:window.__xuebu.egg.state.recording, mime:window.__xuebu.egg.mediaRecorder?.mimeType})`);
    console.log('  recording', rec1);
    report('录制已启动', rec1.recording === true, JSON.stringify(rec1));
    for (const stIdx of [1, 2, 3]) {
      await ev(`window.__xuebu.egg.goToStation(${stIdx}, true)`);
      await waitFor(`window.__xuebu.egg.state.step === ${stIdx + 1} && !window.__xuebu.egg.state.busy`, 20000);
      await sleep(300);
    }
    // 等待完成与自动导出
    await waitFor("window.__xuebu.egg.state.completed && window.__xuebu.egg.lastVideo && window.__xuebu.egg.lastVideo.size > 1000", 20000);
    await sleep(800);
    const done = await ev(`({step:window.__xuebu.egg.state.step, completed:window.__xuebu.egg.state.completed, successVisible: !document.getElementById('eggSuccess').classList.contains('hidden'), recording:window.__xuebu.egg.state.recording, video:window.__xuebu.egg.lastVideo ? {size:window.__xuebu.egg.lastVideo.size,mime:window.__xuebu.egg.lastVideo.mime,filename:window.__xuebu.egg.lastVideo.filename} : null, toast:document.getElementById('eggToast').textContent})`);
    console.log('  completed', done);
    report('完成 4 步实验并触发成功弹层', done.completed && done.successVisible && done.step === 4, JSON.stringify({step:done.step,completed:done.completed}));
    report('操作过程自动导出视频（非空）', !!(done.video && done.video.size > 1000), JSON.stringify(done.video));
    await sleep(1200);
    const dlFiles = fs.readdirSync(path.join(SHOTS, 'downloads')).filter(f => /\.(mp4|webm)$/i.test(f));
    report('浏览器下载目录收到录像文件', dlFiles.length > 0, dlFiles.join(', '));
    await shot('17-egg-success');
  }

  if (want('mobile')) {
    console.log('== 移动端适配 ==');
    await ev(`window.__xuebu.egg && window.__xuebu.egg.openState && window.__xuebu.egg.close()`); await sleep(500);
    await setViewport(390, 844, true); await sleep(700);
    await navigate(TARGET_URL);
    await sleep(1500);
    await shot('18-mobile-initial');
    const m = await ev(`(() => { const st=document.getElementById('stage').getBoundingClientRect(), pn=document.getElementById('panel').getBoundingClientRect(), c=document.getElementById('sceneCanvas').getBoundingClientRect(); return {vw:innerWidth,vh:innerHeight,stage:{x:st.x,y:st.y,w:st.width,h:st.height},panel:{x:pn.x,y:pn.y,w:pn.width,h:pn.height},canvas:{w:c.width,h:c.height},overflowX:document.documentElement.scrollWidth-innerWidth,overflowY:document.documentElement.scrollHeight-innerHeight,model:window.__xuebu.state.selectedId}; })()`);
    console.log('  mobile layout', JSON.stringify(m));
    report('手机端无横向溢出、舞台与面板上下分区', m.overflowX <= 1 && m.canvas.w > 300 && m.panel.y >= m.stage.y + m.stage.h - 2, JSON.stringify(m));
    await ev(`document.getElementById('btnToc').click()`); await sleep(300);
    const tocM = await ev(`({open:!document.getElementById('tocModal').classList.contains('hidden'), rows:document.querySelectorAll('#tocList .toc-row').length})`);
    report('手机端目录弹窗可打开并列出 5 个跨页', tocM.open && tocM.rows === 5, JSON.stringify(tocM));
    await shot('19-mobile-toc');
    await ev(`document.getElementById('tocClose').click()`); await sleep(200);
    await ev(`document.querySelector('.ptab[data-tab="quiz"]').click()`); await sleep(300);
    await shot('20-mobile-quiz');
    await ev(`document.getElementById('btnEgg').click()`); await sleep(1800);
    const eggM = await ev(`({open: window.__xuebu.egg && window.__xuebu.egg.openState, canvas:(()=>{const c=document.getElementById('eggCanvas');return {w:c.width,h:c.height}})(), task: (()=>{const r=document.querySelector('.egg-task-card').getBoundingClientRect(); return {x:r.x,y:r.y,w:r.width,h:r.height}})()})`);
    report('手机端蛋仔实验室正常打开', eggM.open && eggM.canvas.w > 300 && eggM.task.w < 300, JSON.stringify(eggM));
    await shot('21-mobile-egg');
  }

  console.log('== 控制台错误 ==');
  if (errors.length) { console.log(errors.slice(0, 20).join('\n')); process.exitCode = 1; } else console.log('  无控制台错误');
}

try { await main(); } catch (e) { console.error('VERIFY ERROR', e); if (errors.length) console.error('CONSOLE ERRORS:\n' + errors.slice(0, 20).join('\n')); process.exitCode = 1; }
finally {
  try { if (child) child.kill(); } catch (e) { }
  try { if (cdp) cdp.ws.close(); } catch (e) { }
  await sleep(300);
  try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch (e) { }
}
process.exit(process.exitCode || 0);

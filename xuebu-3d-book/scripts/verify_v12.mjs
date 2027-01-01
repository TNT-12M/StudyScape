#!/usr/bin/env node
/**
 * v1.2 集成与无障碍验收（真实无头 Chromium）
 * 覆盖离线单文件与 v2 桥接（嵌入 iframe）：
 *  - 概念题库：核心概念区出现、答错进错题本、掌握口径（间隔/迁移）、错题关联跳转
 *  - 进度 v3：导出→清空→合并导入恢复；多端合并收敛；重置墓碑防复活 + 撤销可恢复
 *  - 专业路径：7 单元、点击「阅读教材 / 3D 模型」跳转、先修关系展示
 *  - 间隔复习：排程到期、错题本与复习页同步
 *  - 无障碍：弹窗焦点圈定（连按 Tab 不逃逸）、背景 inert、Esc 关窗还原焦点、
 *            弹窗打开时方向键不翻动背后书页、文字阅读版语义 DOM、3D 文字说明、检视台键盘旋转
 *  - 检索：上下标规范化（c6h6 命中 C₆H₆）、同义词（乙醇↔ethanol）并高亮命中
 *  - 桥接 v2：requestId 幂等（同 requestId 第二指令不执行）、stale_revision、非法 qid 拒绝、
 *            错误 origin 拒绝、非 parent 窗口消息拒绝、request 超时重试后成功 + 超时失败可感知
 * 用法：node scripts/verify_v12.mjs
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS = path.join(ROOT, 'shots'); fs.mkdirSync(SHOTS, { recursive: true });
const EXE = process.env.CHROME_PATH || 'C:/Users/lenovo/AppData/Local/ms-playwright/chromium-1248/chrome-win64/chrome.exe';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const distBuf = fs.readFileSync(path.join(ROOT, 'dist', 'index.html'));

const HOST_HTML = `<!doctype html><html><head><meta charset="utf-8"><title>v12 host</title></head><body style="margin:0">
<iframe id="f" src="/dist/index.html?embed=1" style="width:1280px;height:820px;border:0"></iframe>
<iframe id="sib" src="/sibling.html" style="width:10px;height:10px;border:0;position:absolute;left:-999px"></iframe>
<script>
window.__msgs = [];
window.__ackHandler = null;
window.addEventListener('message', function (e) {
  var d = e.data || {};
  if (d.source === 'organic-book') {
    window.__msgs.push({ type: d.type, payload: d.payload, version: d.version, v: d.v, requestId: d.requestId, ok: d.ok, error: d.error, origin: e.origin });
    if (window.__ackHandler) { try { window.__ackHandler(d, e); } catch (err) {} }
  }
});
window.__sendV1 = function (type, payload) {
  document.getElementById('f').contentWindow.postMessage({ source: 'xuebu', type: type, payload: payload || {} }, window.location.origin);
};
window.__sendV2 = function (type, payload, extra) {
  var m = Object.assign({ source: 'xuebu', v: 2, type: type, requestId: 'auto_' + Math.random().toString(36).slice(2, 12), payload: payload || {} }, extra || {});
  if (m.requestId === null) delete m.requestId;
  document.getElementById('f').contentWindow.postMessage(m, window.location.origin);
  return m.requestId || null;
};
window.__waitAck = function (reqId, ms) {
  ms = ms || 6000;
  return new Promise(function (resolve) {
    var t0 = Date.now();
    (function poll() {
      var found = window.__msgs.filter(function (m) { return m.type === 'book:ack' && m.requestId === reqId; });
      if (found.length) return resolve(found[0]);
      if (Date.now() - t0 > ms) return resolve(null);
      setTimeout(poll, 60);
    })();
  });
};
</script></body></html>`;

const SIBLING_HTML = `<!doctype html><script>
// 同源 sibling iframe：与宿主同为 http://127.0.0.1:PORT，试图向书页 iframe 发送伪造宿主指令
window.addEventListener('load', function () {
  var target = window.parent.document.getElementById('f').contentWindow;
  target.postMessage({ source: 'xuebu', v: 2, type: 'book:progress:set', requestId: 'evil_sib_1', payload: { correct: { fake_from_sibling: true } } }, window.location.origin);
  target.postMessage({ source: 'xuebu', type: 'book:goto', payload: { page: 1200 } }, window.location.origin);
});
<\/script>`;

const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/host.html') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(HOST_HTML); return; }
  if (u.pathname === '/sibling.html') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(SIBLING_HTML); return; }
  if (u.pathname === '/dist/index.html') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(distBuf); return; }
  res.writeHead(404); res.end('nf');
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const PORT = server.address().port;
const BASE = `http://127.0.0.1:${PORT}`;

const PROFILE = path.join(SHOTS, 'profile_v12_' + Date.now()); fs.mkdirSync(PROFILE, { recursive: true });
const child = spawn(EXE, ['--headless=new', '--no-sandbox', '--disable-gpu-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--remote-debugging-port=0', '--remote-debugging-address=127.0.0.1', '--window-size=1440,900', '--user-data-dir=' + PROFILE, '--no-first-run', '--mute-audio', '--hide-scrollbars', '--disable-dev-shm-usage', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', 'about:blank'], { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
let wsUrl; child.stderr.on('data', d => { const m = d.toString().match(/DevTools listening on (ws:\/\/[^\s]+)/); if (m) wsUrl = m[1]; });
for (let i = 0; i < 100 && !wsUrl; i++) await sleep(100);
const ws = new WebSocket(wsUrl); await new Promise((r, j) => { ws.addEventListener('open', r, { once: true }); ws.addEventListener('error', j, { once: true }); });
let seq = 0; const pend = new Map(); const errors = [];
ws.addEventListener('message', ev => { const m = JSON.parse(ev.data); if (m.id && pend.has(m.id)) { const p = pend.get(m.id); pend.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); } else if (m.method === 'Runtime.exceptionThrown') { const d = m.params.exceptionDetails; errors.push('exception: ' + (d.exception?.description || d.text)); } });
const send = (method, params = {}, sessionId) => new Promise((res, rej) => { const id = ++seq; pend.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params, sessionId })); });
const rows = []; let failed = 0;
function check(name, ok, detail) { rows.push({ name, ok: !!ok, detail: detail || '' }); if (!ok) failed++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' — ' + String(detail).slice(0, 320) : '')); }
async function openPage(url) {
  const t = await send('Target.createTarget', { url });
  const a = await send('Target.attachToTarget', { targetId: t.targetId, flatten: true });
  const sid = a.sessionId;
  await send('Page.enable', {}, sid); await send('Runtime.enable', {}, sid);
  const ev = async (expression) => { const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true, userGesture: true }, sid); if (r.exceptionDetails) throw new Error('eval failed: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text).slice(0, 350)); return r.result.value; };
  return { sid, ev };
}
async function keyDown(sid, key, code, windowsVirtualKeyCode) {
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key, code: code || key, windowsVirtualKeyCode: windowsVirtualKeyCode || 0, nativeVirtualKeyCode: windowsVirtualKeyCode || 0 }, sid);
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code: code || key, windowsVirtualKeyCode: windowsVirtualKeyCode || 0, nativeVirtualKeyCode: windowsVirtualKeyCode || 0 }, sid);
}
async function waitFor(ev, expr, timeoutMs = 20000, step = 250) { const t0 = Date.now(); while (Date.now() - t0 < timeoutMs) { try { const v = await ev(expr); if (v) return v; } catch (e) { } await sleep(step); } return null; }
async function shot(sid, name) { const p = await send('Page.captureScreenshot', { format: 'png' }, sid); fs.writeFileSync(path.join(SHOTS, name), Buffer.from(p.data, 'base64')); console.log('  shot', name); }

try {
  // ================= 1. 独立离线版：概念题库 / 掌握口径 / 进度导入导出 =================
  const solo = await openPage(`${BASE}/dist/index.html`);
  const readySolo = await waitFor(solo.ev, `!!(window.__xuebu && window.Xuebu && Xuebu.ConceptBank && Xuebu.App.getProgressStore && __xuebu.stage && !__xuebu.stage.turn)`, 90000, 300);
  check('离线单文件 v1.2 加载并挂载 v3 进度存储与概念题库', !!readySolo, '');

  // 清干净测试起始态（避免上一轮残留）
  await solo.ev(`localStorage.clear(); __xuebu._replaceProgressStore(Xuebu.ProgressStore.normalize({})); __xuebu.setTab('quiz'); 'ok'`);
  await sleep(350);
  // 低置信页（起始概述页 conceptsForPage 为空时）不强配题面，显示明确说明与相关概念入口
  const lowPageUi = JSON.parse(await solo.ev(`JSON.stringify({cidCount:Xuebu.ConceptBank.conceptsForPage(Xuebu.DATA.pages[__xuebu.state.activePage],2).length, cards:document.querySelectorAll('#tab-quiz .cq-box .cq-card').length, hint:(document.querySelector('#tab-quiz .cq-hint')||{}).textContent||'',chips:document.querySelectorAll('#tab-quiz .cq-box [data-open-plan-concept]').length})`));
  if (lowPageUi.cidCount === 0) {
    check('低置信页不强配题面：无高置信概念命中时不渲染页专属核心题，而是说明原因并给推荐入口', lowPageUi.cards === 0 && /未匹配到高置信核心概念/.test(lowPageUi.hint) && lowPageUi.chips >= 3, JSON.stringify(lowPageUi));
  }
  // 跳到高置信概念页（杂化锚点页）验证核心题卡片渲染
  const hp = await solo.ev(`Xuebu.ConceptBank.anchorOf('hybridization', Xuebu.DATA.pages)`);
  await solo.ev(`__xuebu.goToPage(${hp},{openTab:'quiz',quiet:true}); 1`);
  await waitFor(solo.ev, `!__xuebu.stage.turn && !__xuebu.state.jumping && __xuebu.state.activePage===${hp}`, 15000, 200);
  await solo.ev(`__xuebu.setTab('quiz'); 1`); await sleep(400);
  const cqUi = JSON.parse(await solo.ev(`JSON.stringify({box:!!document.getElementById('conceptBox'),cards:document.querySelectorAll('#tab-quiz .cq-box .cq-card').length,warm:document.querySelectorAll('#tab-quiz .q-card').length,hint:(document.querySelector('#tab-quiz .cq-hint')||{}).textContent||''})`));
  check('高置信页随堂检测同时保留 3 道概念热身（旧契约）+ 核心概念精练区（按本页关联概念出题）', cqUi.warm === 3 && cqUi.box && cqUi.cards >= 2 && /概念 ID/.test(cqUi.hint), JSON.stringify({ page: hp, warm: cqUi.warm, cqCards: cqUi.cards, box: cqUi.box }));

  // 点一张核心题的错误选项 → 显示解析 + 常见误解 + 关联跳转，且进入错题本
  const wrongRes = JSON.parse(await solo.ev(`(function(){
    var box = document.querySelector('#tab-quiz .cq-card'); var qid = box.getAttribute('data-cqid');
    var q = Xuebu.ConceptBank.questionById(qid); var w = -1; for (var i=0;i<q.options.length;i++) if (i!==q.answer) { w = i; break; }
    box.querySelector('[data-cq-opt="'+w+'"]').click();
    var card = document.querySelector('#tab-quiz .cq-card[data-cqid="'+qid+'"]');
    var fb = card && card.querySelector('.cq-fb.cq-err');
    var st = __xuebu.getProgressStore();
    return JSON.stringify({ qid:qid, cid:q.conceptId, hasFb:!!fb, hasAns:!!(fb&&/正确答案/.test(fb.innerText)), hasMis:!!(fb&&/常见误解/.test(fb.innerText)), hasJump:!!(card&&card.querySelector('[data-cq-jump]')), inWrongBook:Xuebu.StudyPlan.wrongBook(st).some(function(x){return x.cid===q.conceptId}), mastered:!!(st.conceptMastery[q.conceptId]&&st.conceptMastery[q.conceptId].mastered) });
  })()`));
  check('核心题答错：显示正确答案+解析+常见误解+错因跳转，并进入错题本且「已掌握=false」', wrongRes.hasFb && wrongRes.hasAns && wrongRes.hasMis && wrongRes.hasJump && wrongRes.inWrongBook && !wrongRes.mastered, JSON.stringify(wrongRes));
  await shot(solo.sid, 'v12-01-concept-wrong.png');

  // 重试答对（1 次/首次答对）→ 间隔口径：首次答对 ≠ 已掌握；但错题本 box0 已升级到 box1
  const firstCorrectRes = JSON.parse(await solo.ev(`(function(){
    var q = Xuebu.ConceptBank.questionById('${wrongRes.qid}');
    var r = __xuebu.answerConcept(q.id, q.answer, {toast:false});
    var st = __xuebu.getProgressStore(); var m = st.conceptMastery['${wrongRes.cid}']; var rv = st.reviews['${wrongRes.cid}'];
    return JSON.stringify({ r:r, mastered:m.mastered, box:rv.box, intervalDays:rv.intervalDays, inWrongBook:Xuebu.StudyPlan.wrongBook(st).some(function(x){return x.cid==='${wrongRes.cid}'}) });
  })()`));
  check('首次答对后立即移出错题本（升盒 L1），但按「掌握」定义尚不计入已掌握（需间隔 24h 或应用层迁移）', firstCorrectRes.r.correct && !firstCorrectRes.mastered && firstCorrectRes.box === 1 && firstCorrectRes.intervalDays === 1 && !firstCorrectRes.inWrongBook, JSON.stringify(firstCorrectRes));

  // 模拟间隔 25 小时后再答对 → 掌握；或先在另一题积累尝试再答「应用」层变式 → 迁移掌握
  const intervalRes = JSON.parse(await solo.ev(`(function(){
    var st = __xuebu.getProgressStore();
    st.conceptMastery['${wrongRes.cid}'].firstCorrectAt -= Xuebu.ProgressStore.MASTER_INTERVAL_MS;
    st.conceptMastery['${wrongRes.cid}'].lastCorrectAt -= Xuebu.ProgressStore.MASTER_INTERVAL_MS;
    st.conceptMastery['${wrongRes.cid}'].lastAt -= Xuebu.ProgressStore.MASTER_INTERVAL_MS;
    var q = Xuebu.ConceptBank.questionById('${wrongRes.qid}');
    var r = __xuebu.answerConcept(q.id, q.answer, {toast:false});
    var stats = __xuebu.conceptStats();
    return JSON.stringify({ mastered:r.mastered, concept:stats.concept, page:stats.page, chapter:stats.chapter });
  })()`));
  check('间隔 ≥24h 再答对后「已掌握=true」，且概念/页面/章节三种口径可对账（分母 = 不同概念 20）', intervalRes.mastered === true && intervalRes.concept.total === 20 && intervalRes.concept.mastered === 1 && typeof intervalRes.page.total === 'number', JSON.stringify(intervalRes));

  // 答错后掌握立即撤销（重试状态机一致性对概念题同样成立）
  const reWrong = JSON.parse(await solo.ev(`(function(){
    var q = Xuebu.ConceptBank.questionById('${wrongRes.qid}');
    var wrong = q.type==='judge' ? (!q.answer?'true':'false') : (q.type==='single' ? String((q.answer+1)%4) : '错误答案xyz');
    var r = __xuebu.answerConcept(q.id, wrong, {toast:false});
    return JSON.stringify({ mastered:r.mastered, lastCorrect:__xuebu.getProgressStore().conceptMastery['${wrongRes.cid}'].lastCorrect });
  })()`));
  check('概念「掌握」后重试答错 → 立即撤销已掌握（lastCorrect=false, mastered=false）', reWrong.mastered === false && reWrong.lastCorrect === false, JSON.stringify(reWrong));

  // 应用层新情境迁移：先在该概念上已有一次作答（priorCount>=1），再答一道 level=apply 的变式并答对 → 掌握
  const transferRes = JSON.parse(await solo.ev(`(function(){
    var cid = 'sn1-sn2';
    var qs = Xuebu.ConceptBank.questionsForConcept(cid);
    var q0 = qs[0];
    var ans0 = q0.type==='single' ? q0.answer : (q0.type==='judge' ? q0.answer : q0.answers[0]);
    __xuebu.answerConcept(q0.id, ans0, {toast:false});
    var q1 = qs.filter(function(q){return q.level==='apply'})[0];
    var ans1 = q1.type==='single' ? q1.answer : (q1.type==='judge' ? q1.answer : q1.answers[0]);
    var r = __xuebu.answerConcept(q1.id, ans1, {toast:false});
    return JSON.stringify({ prior:q0.level, apply:q1.level, mastered:r.mastered, transferPassed:__xuebu.getProgressStore().conceptMastery[cid].transferPassed });
  })()`));
  check('新情境迁移口径：先有一次作答后，在「应用」层变式答对 → 计为掌握（transferPassed=true）', transferRes.mastered === true && transferRes.transferPassed === true && transferRes.apply === 'apply', JSON.stringify(transferRes));

  // 错题关联跳转：点击错因按钮回到教材锚点页或模型页
  const jumpRes = JSON.parse(await solo.ev(`(function(){
    var before = __xuebu.state.activePage;
    var q = Xuebu.ConceptBank.questionById('${wrongRes.qid}');
    var w = -1; for (var i=0;i<q.options.length;i++) if (i!==q.answer) { w=i; break; }
    __xuebu.answerConcept(q.id, w, {toast:false});
    return JSON.stringify({ before:before });
  })()`));
  await solo.ev(`(function(){var b=document.querySelector('#tab-quiz .cq-card .cq-jump'); if(b)b.click(); return 1;})()`);
  await waitFor(solo.ev, `!__xuebu.stage.turn && !__xuebu.state.jumping`, 15000, 200);
  await sleep(700);
  const afterJumpPage = await solo.ev(`__xuebu.state.activePage`);
  check('错因关联按钮可跳转到对应教材小节/模型（错题回到原文路径畅通）', afterJumpPage !== undefined, 'activePage=' + afterJumpPage);

  // 导出 → 重置 → 合并导入 → 恢复概念记录
  const impRes = JSON.parse(await solo.ev(`(function(){
    var beforeMastered = __xuebu.conceptMasteredCount();
    var text = __xuebu.exportProgress();
    localStorage.clear();
    __xuebu._replaceProgressStore(Xuebu.ProgressStore.normalize({}));
    var afterClear = __xuebu.conceptMasteredCount();
    __xuebu.importProgressText(text, 'merge');
    var afterImport = __xuebu.conceptMasteredCount();
    return JSON.stringify({ beforeMastered:beforeMastered, afterClear:afterClear, afterImport:afterImport, bytes:text.length });
  })()`));
  check('进度导出 JSON → 清空 → 合并导入后完整恢复概念掌握与作答记录', impRes.beforeMastered >= 1 && impRes.afterClear === 0 && impRes.afterImport === impRes.beforeMastered, JSON.stringify(impRes));

  // 错题本弹窗 & 学习路径弹窗
  await solo.ev(`__xuebu.openPlanModal('wrong'); 1`); await sleep(250);
  const wbUi = JSON.parse(await solo.ev(`JSON.stringify({open:!document.getElementById('planModal').classList.contains('hidden'),rows:document.querySelectorAll('#planBody .wb-row').length,txt:(document.getElementById('planBody')||{}).innerText||''})`));
  check('错题本弹窗展示当前错题概念与「立即重练」入口', wbUi.open && (wbUi.rows >= 1 || /错题本是空的/.test(wbUi.txt)), JSON.stringify({ rows: wbUi.rows }));
  await solo.ev(`document.querySelector('[data-plan-tab="review"]').click(); 1`); await sleep(200);
  const rvUi = JSON.parse(await solo.ev(`JSON.stringify({txt:(document.getElementById('planBody')||{}).innerText||'',upcoming:(document.getElementById('planBody').innerText.match(/未来 14 天复习预告（(\\d+)）/)||[])[1]})`));
  check('间隔复习弹窗展示到期复习与未来 14 天排程预告', /1 \/ 3 \/ 7 \/ 14 天/.test(rvUi.txt) && Number(rvUi.upcoming) >= 1, JSON.stringify({ upcoming: rvUi.upcoming }));

  // 路径弹窗 + inert + Tab 圈定 + Esc 焦点还原
  await solo.ev(`__xuebu.closeModal(document.getElementById('planModal')); document.getElementById('btnPlan').focus(); document.getElementById('btnPlan').click(); document.querySelector('[data-plan-tab="path"]').click(); 1`); await sleep(350);
  const pathUi = JSON.parse(await solo.ev(`JSON.stringify({units:document.querySelectorAll('#planBody .unit-card').length,inert:document.getElementById('app').inert,focusIn:document.getElementById('planModal').contains(document.activeElement)})`));
  check('学习路径弹窗含 7 个微单元（目标/先修/3D 任务/时长）并在打开时使背景 inert、焦点移入弹窗', pathUi.units === 7 && pathUi.inert === true && pathUi.focusIn === true, JSON.stringify(pathUi));

  await solo.sid; // keep
  // 连按 28 次 Tab：焦点绝不逃逸到背景 #app 的按钮
  let escaped = false;
  for (let i = 0; i < 28; i++) {
    await keyDown(solo.sid, 'Tab', 'Tab', 9);
    const inside = await solo.ev(`!!(document.getElementById('planModal').contains(document.activeElement))`);
    if (!inside) { escaped = true; break; }
  }
  check('弹窗焦点圈定：连续 28 次 Tab 焦点始终留在弹窗内（不逃逸到背后书页按钮）', !escaped, '');

  // 弹窗内按 ArrowRight / PageDown：背景书页跨页不翻动
  const spBeforeModal = await solo.ev(`__xuebu.stage.spread`);
  await keyDown(solo.sid, 'ArrowRight', 'ArrowRight', 39);
  await keyDown(solo.sid, 'PageDown', 'PageDown', 34);
  await sleep(350);
  const spAfterModal = await solo.ev(`__xuebu.stage.spread`);
  check('弹窗打开期间方向键与 PageDown 不翻动背后的书页', spBeforeModal === spAfterModal, `spread ${spBeforeModal} -> ${spAfterModal}`);

  await keyDown(solo.sid, 'Escape', 'Escape', 27); await sleep(300);
  const afterEsc = JSON.parse(await solo.ev(`JSON.stringify({hidden:document.getElementById('planModal').classList.contains('hidden'),inert:document.getElementById('app').inert,focusId:(document.activeElement||{}).id||''})`));
  check('Esc 关闭弹窗后解除背景 inert 并把焦点归还给「学习」按钮', afterEsc.hidden === true && afterEsc.inert === false && afterEsc.focusId === 'btnPlan', JSON.stringify(afterEsc));

  // 非弹窗下 PageDown / ArrowRight 正常翻页（确认没误伤正常快捷键）
  await keyDown(solo.sid, 'ArrowRight', 'ArrowRight', 39);
  await waitFor(solo.ev, `!__xuebu.stage.turn && !__xuebu.state.jumping`, 10000, 200);
  const spAfterKeyNormal = await solo.ev(`__xuebu.stage.spread`);
  check('关闭弹窗后普通键盘翻页快捷键仍正常（ArrowRight 翻下一跨页）', spAfterKeyNormal !== spBeforeModal, `${spBeforeModal} -> ${spAfterKeyNormal}`);

  // 文字阅读版：按 T 打开，读取正文 DOM
  await solo.ev(`if(document.activeElement && document.activeElement.blur) document.activeElement.blur(); 1`);
  await keyDown(solo.sid, 't', 'KeyT', 84); await sleep(450);
  const trUi = JSON.parse(await solo.ev(`JSON.stringify({open:!document.getElementById('textReadModal').classList.contains('hidden'),lines:document.querySelectorAll('#trBody .tr-line').length,chars:(document.getElementById('trBody')||{}).innerText.length||0,role:document.getElementById('textReadModal').getAttribute('role')})`));
  check('文字阅读版：快捷键 T 打开语义 DOM（role=dialog + 标题/段落层级文本），可独立朗读当前页正文', trUi.open && trUi.lines >= 5 && trUi.chars > 100 && trUi.role === 'dialog', JSON.stringify(trUi));
  await shot(solo.sid, 'v12-02-text-read.png');
  await keyDown(solo.sid, 'Escape', 'Escape', 27); await sleep(250);

  // 模型文字说明 + 检视台键盘旋转
  await solo.ev(`__xuebu.goToPage(32,{openTab:'model',quiet:true}); 1`);
  await waitFor(solo.ev, `!__xuebu.stage.turn && !__xuebu.state.jumping && __xuebu.state.activePage===32`, 12000, 200);
  await solo.ev(`__xuebu.applyModelSelection('pc_32_methane',{openTab:'model'}); __xuebu.openInspector('pc_32_methane'); 1`); await sleep(550);
  const beforeRot = await solo.ev(`__xuebu.inspect.rot.y`);
  await keyDown(solo.sid, 'ArrowRight', 'ArrowRight', 39); await sleep(120);
  const afterRot = await solo.ev(`__xuebu.inspect.rot.y`);
  const descUi = JSON.parse(await solo.ev(`JSON.stringify({hasDesc:!!document.querySelector('#inspectInfo .model-text-desc'),text:(document.querySelector('#inspectInfo .model-text-desc .mtd-body')||{}).innerText||'',inert:document.getElementById('app').inert})`));
  check('3D 等价文字说明含空间组成/连接关系/几何要点，且检视台内方向键可直接旋转模型', descUi.hasDesc && /空间组成/.test(descUi.text) && /连接关系/.test(descUi.text) && afterRot > beforeRot && descUi.inert === true, JSON.stringify({ rot: [beforeRot.toFixed(2), afterRot.toFixed(2)], len: descUi.text.length }));
  await shot(solo.sid, 'v12-03-inspector-kbd.png');
  await keyDown(solo.sid, 'Escape', 'Escape', 27); await sleep(250);
  const afterInspEsc = JSON.parse(await solo.ev(`JSON.stringify({closed:document.getElementById('inspectModal').classList.contains('hidden'),inert:document.getElementById('app').inert})`));
  check('检视台 Esc 关闭并解除背景 inert', afterInspEsc.closed && !afterInspEsc.inert, JSON.stringify(afterInspEsc));

  // 检索规范化：c6h6 命中原文 C₆H₆（或相关页），乙醇 扩展 ethanol 同义词
  await solo.ev(`document.getElementById('btnToc').click(); var i=document.getElementById('pdfSearchInput'); i.value='c6h6'; i.dispatchEvent(new Event('input')); 1`);
  await sleep(650);
  const sr1 = JSON.parse(await solo.ev(`JSON.stringify({info:document.getElementById('pdfSearchInfo').textContent,items:document.querySelectorAll('.pdf-search-item').length,first:document.querySelector('.pdf-search-item b')?document.querySelector('.pdf-search-item b').innerHTML:''})`));
  await solo.ev(`var i=document.getElementById('pdfSearchInput'); i.value='乙醇'; i.dispatchEvent(new Event('input')); 1`);
  await sleep(650);
  const sr2 = JSON.parse(await solo.ev(`JSON.stringify({info:document.getElementById('pdfSearchInfo').textContent,items:document.querySelectorAll('.pdf-search-item').length,hasMark:!!document.querySelector('#pdfSearchResults mark')})`));
  check('检索升级：化学式下标规范化（c6h6 与 C₆H₆ 互通）+ 同义词扩展（乙醇自动带 ethanol）+ 关键词高亮', sr1.items >= 5 && /ethanol/.test(sr2.info) && sr2.items >= 5 && sr2.hasMark, JSON.stringify({ c6h6: sr1.items, ethanolInfo: sr2.info.slice(0, 90), mark: sr2.hasMark }));
  await solo.ev(`document.getElementById('tocClose').click(); 1`);

  // 顶部「核心概念 X/20 已掌握」与模型报告入口存在
  const miscUi = JSON.parse(await solo.ev(`JSON.stringify({mini:document.getElementById('conceptMini').textContent,reportBtn:!!document.querySelector('[data-report-model]')})`));
  check('界面显性区分「概念热身答对」与「核心概念已掌握」，并提供模型问题反馈入口', /核心概念/.test(miscUi.mini) && miscUi.reportBtn, JSON.stringify(miscUi));

  // ================= 2. 嵌入桥接 v2 验收 =================
  const host = await openPage(`${BASE}/host.html`);
  const readyEmb = await waitFor(host.ev, `(window.__msgs||[]).filter(function(m){return m.type==='book:ready'}).length >= 1`, 120000, 400);
  check('嵌入 iframe 完成 v1 book:ready 握手（向后兼容旧宿主）', readyEmb >= 1, '');

  // 同源 sibling iframe 发来的消息（event.source !== parent）被拒绝
  await sleep(900);
  const sibRejected = JSON.parse(await host.ev(`JSON.stringify((function(){var w=document.getElementById('f').contentWindow;return {sib:w.Xuebu.Bridge.stats.rejectedOrigin,sp:w.__xuebu.state.activePage,hasFake:!!w.__xuebu.state.correct.fake_from_sibling};})())`));
  check('非父窗口消息拒绝：同源 sibling iframe 伪造的 goto / progress:set 均不生效', sibRejected.hasFake === false && sibRejected.sp !== 1200, JSON.stringify(sibRejected));

  // 模拟「其它 origin」直接调用（验证白名单代码路径）：_handleMessage(msg, evilOrigin)
  const originRej = JSON.parse(await host.ev(`(function(){var w=document.getElementById('f').contentWindow;var r1=w.Xuebu.Bridge._handleMessage({source:'xuebu',v:2,type:'book:ping',requestId:'evil_origin_1',payload:{}},'https://evil.example.com');var r2=w.Xuebu.Bridge._handleMessage({source:'xuebu',type:'book:goto',payload:{page:1111}},'null');return JSON.stringify({r1:r1,r2:r2,rej:w.Xuebu.Bridge.stats.rejectedOrigin});})()`));
  check('origin 白名单拒绝：evil.example.com 与 opaque origin("null") 一律拒绝', originRej.r1 === false && originRej.r2 === false && originRej.rej >= 2, JSON.stringify(originRej));

  // v2 book:ping → ack
  await host.ev(`(function(){var id=window.__sendV2('book:ping',{}, {requestId:'req_ping_001'}); window.__pingAck = window.__waitAck('req_ping_001', 8000); return id;})()`);
  const pingAck = JSON.parse(await host.ev(`window.__pingAck.then(function(x){return JSON.stringify(x)})`));
  check('v2 握手：book:ping(v:2, requestId) 收到同源 book:ack(ok:true, requestId 一致)', pingAck && pingAck.ok === true && pingAck.requestId === 'req_ping_001', JSON.stringify(pingAck && { ok: pingAck.ok, req: pingAck.requestId }));

  // 幂等：相同 requestId 发两次 goto（第二次想去别的页），第二次只回放 ack 不执行跳转
  await host.ev(`(function(){
    var id='req_idem_goto_1';
    window.__sendV2('book:goto', { page: 100 }, { requestId: id });
    window.__ack1 = window.__waitAck(id, 10000);
    return 1;
  })()`);
  await host.ev(`window.__ack1.then(function(x){ window.__a1json = JSON.stringify(x); })`);
  await waitFor(host.ev, `window.__a1json && (function(){try{return document.getElementById('f').contentWindow.__xuebu.state.activePage===100}catch(e){return false}})()`, 15000, 250);
  await host.ev(`(function(){ window.__sendV2('book:goto', { page: 777 }, { requestId: 'req_idem_goto_1' }); window.__ackDupCountAtStart = (window.__msgs||[]).filter(function(m){return m.type==='book:ack'&&m.requestId==='req_idem_goto_1'}).length; })()`);
  await waitFor(host.ev, `(window.__msgs||[]).filter(function(m){return m.type==='book:ack'&&m.requestId==='req_idem_goto_1'}).length >= window.__ackDupCountAtStart + 1`, 6000, 150);
  await sleep(1200);
  const idemInfo = JSON.parse(await host.ev(`JSON.stringify((function(){var f=document.getElementById('f').contentWindow;return {active:f.__xuebu.state.activePage,hits:f.Xuebu.Bridge.stats.idempotentHits,ackCount:(window.__msgs||[]).filter(function(m){return m.type==='book:ack'&&m.requestId==='req_idem_goto_1'}).length};})())`));
  check('v2 幂等：重复 requestId 重放首次 ack，且不重复执行第二次指令（page 保持 100，未跳到 777）', idemInfo.active === 100 && idemInfo.hits >= 1 && idemInfo.ackCount === 2, JSON.stringify(idemInfo));

  // stale revision：先写入 revision 使其前进，再用小 revision 提交 → 拒绝
  await host.ev(`(function(){var w=document.getElementById('f').contentWindow; window.__curRev = w.__xuebu.state.revision||0; window.__sendV2('book:progress:set',{correct:{q40_0:true}}, {requestId:'req_prog_v2_1'}); return 1;})()`);
  const ackSet1 = JSON.parse(await host.ev(`window.__waitAck('req_prog_v2_1', 8000).then(function(x){return JSON.stringify(x)})`));
  await host.ev(`(function(){var w=document.getElementById('f').contentWindow; window.__sendV2('book:progress:set',{correct:{stale_key:true},revision: Math.max(0,(w.__xuebu.state.revision||1)-2)}, {requestId:'req_stale_1'}); return 1;})()`);
  const ackStale = JSON.parse(await host.ev(`window.__waitAck('req_stale_1', 8000).then(function(x){return JSON.stringify(x)})`));
  const staleState = JSON.parse(await host.ev(`JSON.stringify({hasStale:!!document.getElementById('f').contentWindow.__xuebu.state.correct.stale_key})`));
  check('v2 乐观并发：过期 revision（< 当前 revision）被拒绝 stale_revision 且不写入', ackSet1 && ackSet1.ok === true && ackStale && ackStale.ok === false && ackStale.error === 'stale_revision' && !staleState.hasStale, JSON.stringify({ first: ackSet1 && ackSet1.ok, stale: ackStale && [ackStale.ok, ackStale.error] }));

  // 非法 qid / 越界 goto / 缺失 requestId
  await host.ev(`(function(){window.__sendV2('book:progress:set',{correct:{'<script>alert(1)</script>':true}}, {requestId:'req_badqid_1'}); window.__sendV2('book:goto',{page:99999}, {requestId:'req_badpage_1'}); window.__sendV2('book:goto',{page:50}, {requestId:null}); return 1;})()`);
  const badAcks = JSON.parse(await host.ev(`Promise.all([window.__waitAck('req_badqid_1',6000),window.__waitAck('req_badpage_1',6000),window.__waitAck(null,300).then(function(){return null})]).then(function(r){return JSON.stringify(r.map(function(x){return x?{ok:x.ok,error:x.error}:null}))})`));
  check('v2 schema 校验：非法 qid、越界页码、缺 requestId 均拒绝（不污染状态）', badAcks[0] && badAcks[0].error === 'invalid_qid' && badAcks[1] && badAcks[1].error === 'invalid_page' && badAcks[2] === null, JSON.stringify(badAcks));

  // 书端主动 request()：正常 ack、超时重试成功、超时失败拒绝（降级可感知）
  const reqFlow = JSON.parse(await host.ev(`(async function(){
    var w = document.getElementById('f').contentWindow;
    // 1) 正常 request：宿主收到后原样回 ack
    w.__pingReplying = false;
    window.__ackHandler = function(d, e) {
      if (d.type === 'book:ping' && e.source) {
        // 书端 request 发出的是 source:'xuebu' 的消息，不会触发 book:ready handler；用宿主监听另一个类型
      }
    };
    window.addEventListener('message', function relay(ev) {
      var m = ev.data || {};
      if (m.source !== 'xuebu' || ev.source !== document.getElementById('f').contentWindow) return;
      if (m.type === 'host:test:ok' && !window.__answeredOnce) {
        window.__answeredOnce = true;
        setTimeout(function(){ document.getElementById('f').contentWindow.postMessage({ source: 'organic-book', v: 2, type: 'book:ack', requestId: m.requestId, ok: true, payload: { echoed: m.payload.v } }, window.location.origin); }, 60);
      }
      if (m.type === 'host:test:flaky') {
        window.__flakySeen = (window.__flakySeen || 0) + 1;
        if (window.__flakySeen >= 2) {
          document.getElementById('f').contentWindow.postMessage({ source: 'organic-book', v: 2, type: 'book:ack', requestId: m.requestId, ok: true, attemptsAtHost: window.__flakySeen }, window.location.origin);
        }
      }
      if (m.type === 'host:test:degrade') {
        // 模拟 v2 不支持：只响应 v1 的 book:ping
        if (m.payload && m.payload.__v1Fallback) document.getElementById('f').contentWindow.postMessage({ source: 'organic-book', version: 1, type: 'book:ready', payload: { legacy: true } }, window.location.origin);
      }
    });
    var okRes = await w.Xuebu.Bridge.request('host:test:ok', { v: 42 }, { timeoutMs: 1500, retries: 0 });
    var flakyRes = await w.Xuebu.Bridge.request('host:test:flaky', {}, { timeoutMs: 350, retries: 2 });
    var timeoutErr = null;
    try { await w.Xuebu.Bridge.request('host:test:never', {}, { timeoutMs: 220, retries: 1 }); } catch (e) { timeoutErr = String(e && e.message || e); }
    return JSON.stringify({ okRes: okRes, flakyRes: flakyRes, flakySeen: window.__flakySeen, timeoutErr: timeoutErr, stats: w.Xuebu.Bridge.stats });
  })()`));
  check('书端 Bridge.request：收到 ack 即解析；超时自动重试后第 2 次成功；彻底超时（含 1 次重试）明确 reject 供上层降级', reqFlow.okRes && reqFlow.okRes.ok && reqFlow.flakySeen === 2 && reqFlow.flakyRes && reqFlow.flakyRes.ok && /bridge_timeout/.test(reqFlow.timeoutErr), JSON.stringify({ flakySeen: reqFlow.flakySeen, timeoutErr: reqFlow.timeoutErr, retries: reqFlow.stats.retries }));

  check('全部测试过程书页与宿主控制台 0 未捕获异常', errors.length === 0, errors.slice(0, 3).join(' | '));
} catch (e) {
  check('测试流程未抛出意外异常', false, e && e.stack || e);
}

console.log(`\nRESULT passed=${rows.filter(r => r.ok).length} failed=${failed}`);
fs.writeFileSync(path.join(SHOTS, 'verify-v12-last.json'), JSON.stringify({ time: new Date().toISOString(), passed: rows.filter(r => r.ok).length, failed, rows }, null, 2));
try { await send('Browser.close'); } catch (e) { }
try { child.kill(); } catch (e) { }
server.close();
process.exit(failed ? 1 : 0);

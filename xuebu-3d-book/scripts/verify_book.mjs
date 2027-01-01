#!/usr/bin/env node
/** 全书增强版自动化验收（离线 dist/index.html 或 --url=...） */
import { spawn } from 'node:child_process';
import fs from 'node:fs'; import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS = path.join(ROOT, 'shots');
const args = Object.fromEntries(process.argv.slice(2).map(a => { const m = a.match(/^--([^=]+)(?:=(.*))?$/); return m ? [m[1], m[2] ?? true] : [a, true]; }));
const EXE = process.env.CHROME_PATH || 'C:/Users/lenovo/AppData/Local/ms-playwright/chromium-1248/chrome-win64/chrome.exe';
const URL = args.url || pathToFileURL(path.join(ROOT, 'dist', 'index.html')).href;
const PROFILE = path.join(SHOTS, 'profile_verify_book_' + Date.now()); fs.mkdirSync(PROFILE, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const child = spawn(EXE, ['--headless=new', '--no-sandbox', '--disable-gpu-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--remote-debugging-port=0', '--remote-debugging-address=127.0.0.1', '--window-size=1440,900', '--user-data-dir=' + PROFILE, '--no-first-run', '--mute-audio', '--hide-scrollbars', '--allow-file-access-from-files', '--disable-dev-shm-usage', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', 'about:blank'], { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
let wsUrl; child.stderr.on('data', d => { const m = d.toString().match(/DevTools listening on (ws:\/\/[^\s]+)/); if (m) wsUrl = m[1]; });
for (let i = 0; i < 100 && !wsUrl; i++) await sleep(100);
if (!wsUrl) { console.error('无法启动浏览器'); process.exit(2); }
const ws = new WebSocket(wsUrl); await new Promise((r, j) => { ws.addEventListener('open', r, { once: true }); ws.addEventListener('error', j, { once: true }); });
let seq = 0; const pend = new Map(); const logs = [], errors = [];
ws.addEventListener('message', ev => { const m = JSON.parse(ev.data); if (m.id && pend.has(m.id)) { const p = pend.get(m.id); pend.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); } else if (m.method === 'Runtime.consoleAPICalled') { const t = m.params.args.map(a => a.value ?? a.description ?? a.type).join(' '); logs.push(m.params.type + ': ' + t); if (m.params.type === 'error') errors.push('console.error: ' + t); } else if (m.method === 'Runtime.exceptionThrown') { const d = m.params.exceptionDetails; errors.push('exception: ' + (d.exception?.description || d.text)); } });
const send = (method, params = {}, sessionId) => new Promise((res, rej) => { const id = ++seq; pend.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params, sessionId })); });
const t = await send('Target.createTarget', { url: 'about:blank' }); const a = await send('Target.attachToTarget', { targetId: t.targetId, flatten: true }); const sid = a.sessionId;
await send('Page.enable', {}, sid); await send('Runtime.enable', {}, sid); await send('Log.enable', {}, sid);
const ev = async (expression) => { const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true, userGesture: true }, sid); if (r.exceptionDetails) throw new Error('eval failed: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text).slice(0, 400)); return r.result.value; };
const shot = async (name) => { const p = await send('Page.captureScreenshot', { format: 'png' }, sid); fs.writeFileSync(path.join(SHOTS, name), Buffer.from(p.data, 'base64')); console.log('  shot', name); };
const rows = []; let failed = 0;
function check(name, ok, detail) { rows.push({ name, ok: !!ok, detail: detail || '' }); if (!ok) failed++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' — ' + detail : '')); }
async function waitFor(expr, timeoutMs = 20000, step = 250) { const t0 = Date.now(); while (Date.now() - t0 < timeoutMs) { try { const v = await ev(expr); if (v) return v; } catch (e) { } await sleep(step); } return null; }

const t0 = Date.now();
await send('Page.navigate', { url: URL }, sid);
const loaded = await waitFor("!!(window.__xuebu && __xuebu.stage && window.Xuebu && Xuebu.DATA.isPDFBook)", +(process.env.BOOT_TIMEOUT_MS || 120000), 400);
check('离线/在线页面加载与全书数据装配', !!loaded, `耗时 ${((Date.now() - t0) / 1000).toFixed(1)}s`);
if (!loaded) { console.log('LOGS', logs.slice(-20).join('\n')); try { await send('Browser.close'); } catch (e) { } process.exit(1); }
// 等待跨页两页都完成首渲染：parts/Range 模式下第二页需要多轮 64KB Range 请求，固定 sleep 1800 会偶发只就绪 1 页
await waitFor("Xuebu.PDFRender.raw.size>=2 && Array.from(Xuebu.PDFRender.raw.values()).filter(v=>v.ready).length>=2", 45000, 300);
await sleep(300);
const info = JSON.parse(await ev("JSON.stringify({boot:Xuebu.DATA.bootInfo,spread:__xuebu.stage.spread,activePage:__xuebu.state.activePage,activeId:__xuebu.state.selectedId,pages:Xuebu.DATA.pages.length,toc:Xuebu.DATA.pdfMeta.toc.length,chapters:Xuebu.DATA.pdfMeta.chapters.length,models:Object.keys(Xuebu.DATA.models).length,rawReady:Array.from(Xuebu.PDFRender.raw.values()).filter(v=>v.ready).length,rail:document.querySelectorAll('#railList [data-page]').length,quizTotal:Object.values(Xuebu.DATA.quizzes).reduce((n,a)=>n+a.length,0),figures:Xuebu.DATA.bootInfo.figures,canvas:[Xuebu.PageRenderer.CW,Xuebu.PageRenderer.CH],res:Xuebu.PageRenderer.RES,rawW:(Xuebu.PDFRender.raw.get(32)||{canvas:{}}).canvas.width||0,stateW:__xuebu.stage.getPdfState(32).canvas.width,quizCards:document.querySelectorAll('#tab-quiz .q-card').length,title:document.getElementById('panelTitle').textContent,build:window.__XUEBU_BUILD__&&window.__XUEBU_BUILD__.version,parseMode:Xuebu.DATA.pdfParseMode})"));
check('1298 页原书数据 + 550 条原书目录', info.pages === 1298 && info.toc === 550, JSON.stringify({ pages: info.pages, toc: info.toc }));
check('全书模型数据与 3681 道概念热身（旧版模板题；非教学页已撤题）', info.models >= 1000 && info.quizTotal === 3681 && info.build === '1.2.0', `models=${info.models}, quiz=${info.quizTotal}, figures=${info.figures}, build=${info.build}`);
check('PDF 解析线程：http(s) 用独立 worker 文件，file:// 退回主线程（离线仍可运行）', info.parseMode === (URL.startsWith('http') ? 'worker' : 'main'), 'parseMode=' + info.parseMode);
const qdist = JSON.parse(await ev("(function(){var d=[0,0,0,0],jt=0,jf=0;Object.values(Xuebu.DATA.quizzes).forEach(function(a){a.forEach(function(q){if(q.type==='single')d[q.answer]++;if(q.type==='judge'){q.answer?jt++:jf++;}});});return JSON.stringify({single:d,judgeTrue:jt,judgeFalse:jf})})()"));
check('题库显性偏差已修正：单选答案四档均衡、判断题正误配平', Math.max(...qdist.single) - Math.min(...qdist.single) <= 20 && Math.abs(qdist.judgeTrue - qdist.judgeFalse) <= 40, JSON.stringify(qdist));
check('PDF.js 矢量页离线渲染（2× 超采样 2200×3144）', info.canvas[0] === 1100 && info.rawReady >= 2 && info.rawW === 2200 && info.stateW === 2200, `canvas=${info.canvas}, res=${info.res}, rawW=${info.rawW}, stateW=${info.stateW}`);
const chem = JSON.parse(await ev("(function(){var M=Xuebu.DATA.models;function n(id){return M[id]&&M[id].graph?M[id].graph.a.length:0}function has(id,o){return !!(M[id]&&M[id].graph&&M[id].graph.b.some(function(b){return Math.abs(Number(b[2])-o)<0.01}))}var inst=__xuebu.stage.modelInstances['pc_32_methane'];var bondCount=inst?inst.built.built.group.children.filter(function(o){return o.userData&&o.userData.bond}).length:0;return JSON.stringify({c2h4:n('c2h4'),benzene:n('benzene'),ethanol:n('ethanol'),ea:n('ethyl-acetate'),acetylene:n('acetylene'),s8:n('s8'),so2:M.so2&&M.so2.metrics[1].value,so2a:M.so2&&M.so2.metrics[2].value,arom:has('benzene',1.5),triple:has('acetylene',3),double:has('c2h4',2),bondParts:bondCount,ch4atoms:M.methane?M.methane.graph.a.length:0})})()"));
check('分子建模：46 个 RDKit 显式全氢构象（C₂H₄ 6 原子 / 苯 12 原子 / 乙醇 9 原子 / 乙酸乙酯 14 原子）', chem.c2h4 === 6 && chem.benzene === 12 && chem.ethanol === 9 && chem.ea === 14 && chem.acetylene === 4 && chem.s8 === 8 && chem.ch4atoms === 5, JSON.stringify(chem));
check('键级渲染：苯芳香键 1.5、乙炔三键 3、乙烯双键 2；SO₂ 实验几何 1.43 Å / 119.5°', chem.arom && chem.triple && chem.double && /1\.43/.test(chem.so2 || '') && /119\.5/.test(chem.so2a || '') && chem.bondParts >= 8, `SO2=${chem.so2} / ${chem.so2a}, CH4 bond halves=${chem.bondParts}`);
check('默认翻开到真实对开跨页且自动选中本页精标模型', info.spread >= 15 && info.activeId && info.activeId.indexOf('pc_') === 0, `spread=${info.spread}, activePage=${info.activePage}, activeId=${info.activeId}`);
check('左侧 44 个正文章节目录', info.rail >= 40, `rail=${info.rail}`);
await shot('book-01-initial.png');

// 原子实测：面板点位键长/键角
await ev("__xuebu.setTab('model'); __xuebu.selectAtom(__xuebu.state.selectedId, 0)"); await sleep(400);
const atomPanel = JSON.parse(await ev("(function(){var e=document.querySelector('#tab-model .atom-picked');return JSON.stringify({text:e?e.innerText:'',chips:document.querySelectorAll('#tab-model .am-chip').length})})()"));
check('点选原子显示模型几何与来源标注（CH₄：4×C—H ≈1.09 Å，H—C—H ≈109.5°）', atomPanel.chips >= 8 && /1\.09\d Å/.test(atomPanel.text) && /109\.[45]°/.test(atomPanel.text) && /力场优化/.test(atomPanel.text), atomPanel.text.replace(/\s+/g, ' '));
const prov1 = JSON.parse(await ev("JSON.stringify({badge:(document.querySelector('#tab-model .prov-badge')||{}).textContent||'',detail:(document.querySelector('#tab-model .prov-detail')||{}).textContent||''})"));
check('模型面板带来源徽章与来源方法说明（RDKit 精标）', /力场优化/.test(prov1.badge) && /RDKit/.test(prov1.detail), JSON.stringify(prov1));

// 插图骨架：点击「3D 展开」在原图位置替换并可交互，切回精标模型恢复原图
const hasFig = await ev("!!document.querySelector('#tab-model [data-fig=\"0\"]')");
if (hasFig) {
  await ev("document.querySelector('#tab-model [data-fig=\"0\"]').click()"); await sleep(700);
  const pin = JSON.parse(await ev("JSON.stringify({id:__xuebu.state.selectedId,page:__xuebu.state.activePage,inst:!!__xuebu.stage.modelInstances['lf_32_0'],vis:!!(__xuebu.stage.modelInstances['lf_32_0']&&__xuebu.stage.modelInstances['lf_32_0'].root.visible),atoms:__xuebu.stage.modelInstances['lf_32_0']?__xuebu.stage.modelInstances['lf_32_0'].built.built.atoms.length:0})"));
  check('书页插图一键展开 3D 矢量骨架（原位悬浮、仅替换所选插图）', pin.id === 'lf_32_0' && pin.inst && pin.vis && pin.atoms > 0 && pin.page === 32, JSON.stringify(pin));
  await ev("__xuebu.selectAtom(__xuebu.state.selectedId, 0)"); await sleep(350);
  const vecPanel = JSON.parse(await ev("(function(){var e=document.querySelector('#tab-model .atom-picked');return JSON.stringify({text:e?e.innerText:'',badge:(document.querySelector('#tab-model .prov-badge')||{}).textContent||'',chips:Array.from(document.querySelectorAll('#tab-model .am-chip strong')).map(function(s){return s.textContent})})})()"));
  const fracOk = vecPanel.chips.every(function (t) { var m = /≈(\d+(?:\.\d+)?) Å/.exec(t) || /≈(\d+)°/.exec(t); return m && (t.indexOf('°') > 0 || (t.split('.')[1] || '').replace(/[^\d]/g, '').length <= 1); });
  check('推断骨架徽章为「教材矢量骨架」且测量降精度（键长一位小数、键角取整）', /教材矢量推断骨架/.test(vecPanel.badge) && vecPanel.chips.length >= 2 && fracOk && /非实测|示意/.test(vecPanel.text), JSON.stringify({ badge: vecPanel.badge, chips: vecPanel.chips.slice(0, 4) }));
  await ev("document.querySelector('#tab-model [data-fig=\"0\"]').click()"); await sleep(500);
  const unpinned = JSON.parse(await ev("JSON.stringify({id:__xuebu.state.selectedId,vis:!!(__xuebu.stage.modelInstances['lf_32_0']&&__xuebu.stage.modelInstances['lf_32_0'].root.visible)})"));
  check('再次点击「收起」恢复原书插图与本页精标模型', unpinned.id !== 'lf_32_0' && !unpinned.vis, JSON.stringify(unpinned));
  await ev("document.querySelector('#tab-model [data-lcmodel=\"pc_32_methane\"]') && document.querySelector('#tab-model [data-lcmodel=\"pc_32_methane\"]').click()"); await sleep(400);
} else {
  check('书页插图一键展开 3D 矢量骨架（原位悬浮、仅替换所选插图）', false, 'no data-fig chip on initial spread');
}

// 随堂检测：立即反馈、错误选项关联模型跳转
await ev("__xuebu.setTab('quiz')"); await sleep(400);
const quiz = JSON.parse(await ev("JSON.stringify({cards:document.querySelectorAll('#tab-quiz .q-card').length,types:Array.from(document.querySelectorAll('#tab-quiz .q-card')).map(c=>c.className)})"));
check('每页 3 类随堂检测（单/判/填）', quiz.cards === 3 && quiz.types.some(c => c.includes('q-single')) && quiz.types.some(c => c.includes('q-judge')) && quiz.types.some(c => c.includes('q-fill')), quiz.types.join(' | '));
const wrong = JSON.parse(await ev("(function(){var a=Xuebu.App;var q=Xuebu.DATA.quizzes[Xuebu.DATA.pages[a.state.activePage].id][0];var wrong=-1;for(var i=0;i<q.options.length;i++)if(i!==q.answer){wrong=i;break;}var btn=document.querySelector('#tab-quiz .q-single .q-opt[data-opt=\"'+wrong+'\"]');btn.click();return JSON.stringify({wrong:wrong,link:q.wrongLinks&&q.wrongLinks[wrong],wrongLinkId:q.wrongLinks&&q.wrongLinks[wrong],linkModel:q.wrongLinks&&q.wrongLinks[wrong]?Xuebu.DATA.models[q.wrongLinks[wrong]].page:-1,page:a.state.activePage})})()"));
await sleep(400);
const fb = JSON.parse(await ev("JSON.stringify({bad:document.querySelectorAll('#tab-quiz .q-feedback.bad').length,btn:document.querySelectorAll('#tab-quiz .fb-link').length,text:(document.querySelector('#tab-quiz .fb-explain')||{}).textContent||''})"));
check('答错即时显示正确答案、解析与知识点跳转', fb.bad >= 1 && fb.btn >= 1 && fb.text.length > 8, `bad=${fb.bad}, linkBtn=${fb.btn}`);
if (fb.btn >= 1 && wrong.wrongLinkId) {
  await ev("document.querySelector('#tab-quiz .fb-link').click()");
  await waitFor("!__xuebu.stage.turn && __xuebu.state.activePage === " + wrong.linkModel, 12000);
  const j = JSON.parse(await ev("JSON.stringify({page:__xuebu.state.activePage,expect:" + wrong.linkModel + ",sel:__xuebu.state.selectedId})"));
  check('错题关联按钮跳转到对应知识点模型页', j.page === j.expect, JSON.stringify(j));
  await ev("__xuebu.goToPage(" + wrong.page + ")"); await waitFor("!__xuebu.stage.turn && __xuebu.state.activePage === " + wrong.page, 12000);
}
await shot('book-02-quiz.png');

// 进度状态机：先答对 → 重试 → 答错；重置确认 + 撤销
const retryT = JSON.parse(await ev("(function(){var a=Xuebu.App,p=a.state.activePage,page=Xuebu.DATA.pages[p],qs=Xuebu.DATA.quizzes[page.id],q=qs[0];var wrong=-1;for(var i=0;i<q.options.length;i++)if(i!==q.answer){wrong=i;break;}a.retryQuestion(q.id);a.answerQuestion(q,q.answer);var afterCorrect=!!a.state.correct[q.id];a.retryQuestion(q.id);a.answerQuestion(q,wrong);var card=document.querySelector('#tab-quiz .q-single');return JSON.stringify({id:q.id,afterCorrect:afterCorrect,afterWrong:a.state.correct[q.id]===true,attempts:a.state.attempts[q.id]&&a.state.attempts[q.id].count,lastCorrect:a.state.attempts[q.id]&&a.state.attempts[q.id].lastCorrect,wrongClass:card.classList.contains('is-wrong'),masteredBadge:!!card.querySelector('.q-mastered'),fbClass:(card.querySelector('.q-feedback')||{}).className})})()"));
check('状态一致：先答对→重试→答错后不再显示已掌握，尝试次数累计', retryT.afterCorrect === true && retryT.afterWrong === false && retryT.lastCorrect === false && retryT.attempts >= 3 && retryT.wrongClass === true && retryT.masteredBadge === false && /bad/.test(retryT.fbClass), JSON.stringify(retryT));
const resetT = JSON.parse(await ev("(function(){var a=Xuebu.App,p=a.state.activePage,page=Xuebu.DATA.pages[p],qs=Xuebu.DATA.quizzes[page.id],q=qs[0];a.retryQuestion(q.id);a.answerQuestion(q,q.answer);var before=Object.keys(a.state.correct).length;a.resetAllProgress();var m=document.getElementById('confirmModal');var shown=!m.classList.contains('hidden');var text=document.getElementById('confirmText').textContent;document.getElementById('confirmCancel').click();var hiddenAfterCancel=m.classList.contains('hidden');var kept=Object.keys(a.state.correct).length;a.resetAllProgress();document.getElementById('confirmOk').click();var cleared=Object.keys(a.state.correct).length;var undoBtn=document.querySelector('#toast [data-action=\"undo-reset\"]');var hasUndo=!!undoBtn;if(undoBtn)undoBtn.click();return JSON.stringify({before:before,shown:shown,text:text,hiddenAfterCancel:hiddenAfterCancel,kept:kept,cleared:cleared,hasUndo:hasUndo,restored:Object.keys(a.state.correct).length})})()"));
check('重置护栏：先确认（取消保留）、确认后清空、可从 toast 撤销恢复', resetT.before >= 1 && resetT.shown && resetT.hiddenAfterCancel && resetT.kept === resetT.before && resetT.cleared === 0 && resetT.hasUndo && resetT.restored === resetT.before, JSON.stringify(resetT));

// 非教学页不设检测
await ev("__xuebu.goToPage(0)"); await waitFor("!__xuebu.stage.turn && __xuebu.state.activePage === 0", 12000); await sleep(500);
await ev("__xuebu.setTab('quiz')"); await sleep(350);
const emptyQuiz = JSON.parse(await ev("JSON.stringify({cards:document.querySelectorAll('#tab-quiz .q-card').length,empty:!!document.querySelector('#tab-quiz .quiz-empty'),emptyText:(document.querySelector('#tab-quiz .quiz-empty')||{}).innerText||''})"));
check('非教学页（封面/导读）不设必做检测：显示说明且不出题', emptyQuiz.cards === 0 && emptyQuiz.empty && /非教学页/.test(emptyQuiz.emptyText), JSON.stringify({ cards: emptyQuiz.cards, empty: emptyQuiz.empty }));

// 目录 + 全文搜索 + 跨章节跳转
await ev("document.getElementById('btnToc').click()"); await sleep(300);
await ev("(function(){var i=document.getElementById('pdfSearchInput');i.value='苯';i.dispatchEvent(new Event('input'));})()"); await sleep(700);
const sr = JSON.parse(await ev("JSON.stringify({items:document.querySelectorAll('.pdf-search-item').length,first:(document.querySelector('.pdf-search-item')||{}).getAttribute?document.querySelector('.pdf-search-item').getAttribute('data-page'):null,info:document.getElementById('pdfSearchInfo').textContent})"));
check('原书目录弹窗全文检索（关键词「苯」）', sr.items >= 5, `results=${sr.items}, info=${sr.info}`);
if (sr.first) {
  await ev("document.querySelector('.pdf-search-item').click()");
  await waitFor("!__xuebu.stage.turn && __xuebu.state.activePage === " + sr.first, 12000);
  const j2 = JSON.parse(await ev("JSON.stringify({active:__xuebu.state.activePage,expect:" + sr.first + ",spread:__xuebu.stage.spread})"));
  check('点击搜索结果一次翻页直达远距章节页', j2.active === j2.expect, JSON.stringify(j2));
  await waitFor("Xuebu.PDFRender.raw.get(" + sr.first + ") && Xuebu.PDFRender.raw.get(" + sr.first + ").ready", 45000);
  const rawOk = await ev("!!(Xuebu.PDFRender.raw.get(" + sr.first + ") && Xuebu.PDFRender.raw.get(" + sr.first + ").ready)");
  check('远距跳转后目标 PDF 页已完成矢量渲染', rawOk, 'page idx=' + sr.first);
}
await shot('book-03-search-jump.png');

// 回到实验性页面示例：第307页(NMR)
await ev("__xuebu.goToPage(306)"); await waitFor("!__xuebu.stage.turn && __xuebu.state.activePage === 306", 12000); await sleep(800);
rows.length; // no-op
// 模型 chip 本地切换
await ev("__xuebu.setTab('model')"); await sleep(300);
const chip = JSON.parse(await ev("(function(){var cs=document.querySelectorAll('#tab-model [data-lcmodel]');if(!cs.length)return JSON.stringify({count:0});var id=cs[cs.length-1].getAttribute('data-lcmodel');cs[cs.length-1].click();return JSON.stringify({count:cs.length,id:id,page:__xuebu.state.activePage,sel:__xuebu.state.selectedId,inst:!!__xuebu.stage.modelInstances[id],local:Xuebu.DATA.models[id]&&!!Xuebu.DATA.models[id].local})})()"));
check('本页精标模型 chip 直接在本页切换并保持页面', chip.count >= 1 && chip.sel === chip.id && chip.inst === true && chip.page === 306, JSON.stringify(chip));
const inspect = JSON.parse(await ev("(function(){var b=document.querySelector('#tab-model [data-action=\"inspect\"]');if(b)b.click();return JSON.stringify({open:!document.getElementById('inspectModal').classList.contains('hidden'),hasObj:!!(__xuebu.inspect&&__xuebu.inspect.object)})})()"));
await sleep(600);
const inspect2 = JSON.parse(await ev("JSON.stringify({open:!document.getElementById('inspectModal').classList.contains('hidden'),hasObj:!!(__xuebu.inspect&&__xuebu.inspect.object)})"));
check('放大检视台可打开 3D 模型', inspect2.open && inspect2.hasObj, JSON.stringify(inspect2));
await shot('book-04-inspect.png');
await ev("__xuebu.openInspector('ethanol')"); await sleep(450);
const meas = JSON.parse(await ev("(function(){var a=__xuebu,ins=a.inspect,g=ins.model.graph,b1=g.b.filter(function(x){return x[0]===1||x[1]===1}),i0=b1[0][0]===1?b1[0][1]:b1[0][0],i2=b1[1][0]===1?b1[1][1]:b1[1][0];[i0,1,i2].forEach(function(i){a.toggleInspectPick(ins,ins.object.built.atoms[i])});return JSON.stringify({text:document.getElementById('inspectMeasure').innerText,picks:ins.picks.length})})()"));
check('放大检视台点选 3 原子测量键长与键角（带来源口径）', meas.picks === 3 && /键角 = ≈?\d+\.\d°/.test(meas.text) && /键长 ≈?\d+\.\d+ Å/.test(meas.text) && /力场优化/.test(meas.text), meas.text.replace(/\s+/g, ' '));
await sleep(200); await shot('book-04b-measure.png');
await ev("document.getElementById('inspectClose').click()"); await sleep(250);

// 原图对照 / 单页近读
await ev("document.getElementById('btnOrig').click()"); await sleep(500);
const orig1 = JSON.parse(await ev("JSON.stringify({orig:!!Xuebu.DATA.pdfShowOriginal,text:document.querySelector('#btnOrig span').textContent})"));
await ev("document.getElementById('btnOrig').click()"); await sleep(400);
const orig2 = JSON.parse(await ev("JSON.stringify({orig:!!Xuebu.DATA.pdfShowOriginal,text:document.querySelector('#btnOrig span').textContent})"));
check('原图对照 / 3D 替换一键切换', orig1.orig === true && orig1.text === '3D 替换' && orig2.orig === false, `${orig1.text} -> ${orig2.text}`);
await ev("document.getElementById('btnOnePage').click()"); await sleep(1200);
const one = JSON.parse(await ev("JSON.stringify({focus:!!__xuebu.stage.focusMode,r:__xuebu.stage.cam.tR,base:__xuebu.stage.baseR,text:document.querySelector('#btnOnePage span').textContent})"));
check('单页近读：镜头推近当前页', one.focus && one.r < one.base, JSON.stringify(one));
await shot('book-05-onepage.png');
await ev("document.getElementById('btnOnePage').click()"); await sleep(800);

// 远距直接跳页 800
await ev("__xuebu.goToPage(800)");
const jumpOk = await waitFor("!__xuebu.stage.turn && __xuebu.state.activePage === 800 && !__xuebu.stage._pdfJumping", 30000, 300);
await waitFor("!!(Xuebu.PDFRender.raw.get(800) && Xuebu.PDFRender.raw.get(800).ready)", 45000, 300);
const far = JSON.parse(await ev("JSON.stringify({active:__xuebu.state.activePage,spread:__xuebu.stage.spread,ready:!!(Xuebu.PDFRender.raw.get(800)&&Xuebu.PDFRender.raw.get(800).ready),title:document.getElementById('panelTitle').textContent})"));
check('跳页到 PDF 第 801 页并渲染成功', !!jumpOk && far.active === 800 && far.ready, JSON.stringify(far));
await sleep(600); await shot('book-06-far-page.png');

// 蛋仔实验室保持可用
await ev("document.getElementById('btnEgg').click()"); await sleep(1200);
const egg = JSON.parse(await ev("JSON.stringify({open:!!(__xuebu.egg&&__xuebu.egg.openState),visible:!document.getElementById('eggModal').classList.contains('hidden'),canvas:document.getElementById('eggCanvas').width})"));
check('蛋仔 3D 实验室（含录屏）仍可进入', egg.open && egg.visible && egg.canvas > 0, JSON.stringify(egg));
await shot('book-07-egg.png');
await ev("document.getElementById('eggCloseBtn').click()"); await sleep(400);

// 手机端
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }, sid); await sleep(1400);
const mob = JSON.parse(await ev("JSON.stringify({vw:innerWidth,vh:innerHeight,sw:document.documentElement.scrollWidth,sh:document.documentElement.scrollHeight,panel:document.getElementById('panel').getBoundingClientRect().toJSON(),stage:document.getElementById('stage').getBoundingClientRect().toJSON(),rail:getComputedStyle(document.getElementById('rail')).display})"));
check('手机 390×844 无横向溢出，舞台+面板分区', mob.vw === 390 && mob.sw <= 391 && mob.panel.width === 390 && mob.stage.height > 150, JSON.stringify({ vw: mob.vw, sw: mob.sw, sh: mob.sh, panel: mob.panel.height, stage: mob.stage.height }));
await ev("document.getElementById('btnToc').click()"); await sleep(500);
const mobToc = JSON.parse(await ev("JSON.stringify({open:!document.getElementById('tocModal').classList.contains('hidden'),chapters:document.querySelectorAll('#pdfTocTree .toc-chapter').length,search:!!document.getElementById('pdfSearchInput')})"));
check('手机端目录弹窗 + 搜索可用', mobToc.open && mobToc.chapters >= 50 && mobToc.search, JSON.stringify(mobToc));
await shot('book-08-mobile-toc.png');
await ev("document.getElementById('tocClose').click()"); await sleep(300);
await shot('book-09-mobile.png');
await send('Emulation.clearDeviceMetricsOverride', {}, sid);

console.log('\n== 控制台错误 ==', errors.length ? '\n' + errors.join('\n') : '无');
check('控制台无报错', errors.length === 0, errors.slice(0, 3).join(' | '));
fs.writeFileSync(path.join(SHOTS, 'verify-book-last.json'), JSON.stringify({ time: new Date().toISOString(), url: URL, passed: rows.filter(r => r.ok).length, failed, rows, errors, logs: logs.slice(-80) }, null, 2));
console.log(`\nRESULT passed=${rows.filter(r => r.ok).length} failed=${failed}`);
try { await send('Browser.close'); } catch (e) { }
setTimeout(() => process.exit(failed ? 1 : 0), 300);


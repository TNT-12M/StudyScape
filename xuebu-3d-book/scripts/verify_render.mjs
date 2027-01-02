#!/usr/bin/env node
/**
 * 3D 立体书渲染性能验收（ADR-003）：懒构建 / 按需渲染 / 合成去重 / 阴影降级 / 低端档位
 * 用法：node scripts/verify_render.mjs [--url=http://.../apps/organic-book/index.html]
 *      默认打开离线 dist/index.html（需先构建）；学境内置产物可用 --url 指向本地静态服务。
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS = path.join(ROOT, 'shots');
const args = Object.fromEntries(process.argv.slice(2).map((a) => { const m = a.match(/^--([^=]+)(?:=(.*))?$/); return m ? [m[1], m[2] ?? true] : [a, true]; }));
const EXE = process.env.CHROME_PATH || 'C:/Users/lenovo/AppData/Local/ms-playwright/chromium-1248/chrome-win64/chrome.exe';
const URL = args.url || pathToFileURL(path.join(ROOT, 'dist', 'index.html')).href;
fs.mkdirSync(SHOTS, { recursive: true });
const PROFILE = path.join(SHOTS, 'profile_verify_render_' + Date.now());
fs.mkdirSync(PROFILE, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const child = spawn(EXE, ['--headless=new', '--no-sandbox', '--disable-gpu-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--remote-debugging-port=0', '--remote-debugging-address=127.0.0.1', '--window-size=1440,900', '--user-data-dir=' + PROFILE, '--no-first-run', '--mute-audio', '--hide-scrollbars', '--disable-dev-shm-usage', 'about:blank'], { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
let wsUrl; child.stderr.on('data', (d) => { const m = d.toString().match(/DevTools listening on (ws:\/\/[^\s]+)/); if (m) wsUrl = m[1]; });
for (let i = 0; i < 100 && !wsUrl; i++) await sleep(100);
if (!wsUrl) { console.error('无法启动浏览器'); process.exit(2); }
const ws = new WebSocket(wsUrl); await new Promise((r, j) => { ws.addEventListener('open', r, { once: true }); ws.addEventListener('error', j, { once: true }); });
let seq = 0; const pend = new Map(); const errors = [];
ws.addEventListener('message', (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pend.has(m.id)) { const p = pend.get(m.id); pend.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); }
  else if (m.method === 'Runtime.exceptionThrown') errors.push('exception: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
});
const send = (method, params = {}, sessionId) => new Promise((res, rej) => { const id = ++seq; pend.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params, sessionId })); });
async function openTab() {
  const tgt = await send('Target.createTarget', { url: 'about:blank' });
  const att = await send('Target.attachToTarget', { targetId: tgt.targetId, flatten: true });
  const sid = att.sessionId;
  await send('Page.enable', {}, sid); await send('Runtime.enable', {}, sid);
  const ev = async (expression) => { const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true, userGesture: true }, sid); if (r.exceptionDetails) throw new Error('eval failed: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text).slice(0, 600)); return r.result.value; };
  const waitFor = async (expr, timeoutMs = 120000, step = 300) => { const t0 = Date.now(); while (Date.now() - t0 < timeoutMs) { try { const v = await ev(expr); if (v) return v; } catch (e) { } await sleep(step); } return null; };
  return { sid, ev, waitFor };
}
const rows = []; let failed = 0;
function check(name, ok, detail) { rows.push({ name, ok: !!ok }); if (!ok) failed++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' — ' + detail : '')); }

// ---------- 1) 默认（high）档 ----------
const A = await openTab();
await send('Page.navigate', { url: URL }, A.sid);
const okA = await A.waitFor('!!(window.__xuebu && __xuebu.stage && Xuebu.DATA && Xuebu.DATA.isPDFBook)');
if (!okA) { console.error('页面未就绪：' + URL); process.exit(2); }
await A.waitFor('Array.from(Xuebu.PDFRender.raw.values()).filter(v=>v.ready).length>=2', 30000, 300);
await sleep(700);
const high = JSON.parse(await A.ev(`(function(){
  var st=__xuebu.stage, s=st.scene, meshes=0, visible=0, cast=0, sprites=0;
  s.traverse(function(o){ if(o.isMesh){meshes++; var v=true; for(var p=o;p;p=p.parent) if(p.visible===false){v=false;break;} if(v)visible++; if(o.castShadow)cast++;} if(o.isSprite)sprites++; });
  return JSON.stringify({ level: st.profile.level, low: st.lowPower, mid: st.midPower, meshes: meshes, visible: visible, castShadow: cast, sprites: sprites, modelInstances: Object.keys(st.modelInstances).length, shadow: {enabled: st.renderer.shadowMap.enabled, auto: st.renderer.shadowMap.autoUpdate, size: st.keyLight.shadow.mapSize.x}, pixelRatio: st.renderer.getPixelRatio(), antialias: st.renderer.getContext().getContextAttributes().antialias, stateCache: st.stateCache.size, rawMax: Xuebu.DATA.renderProfile.rawMax, res: Xuebu.PageRenderer.RES, activeId: __xuebu.state.selectedId, spread: st.spread });
})()`));
check('启动后只构建当前跨页模型（懒构建）', high.modelInstances <= 8 && high.meshes < 700 && high.sprites <= 6, JSON.stringify({ inst: high.modelInstances, meshes: high.meshes, sprites: high.sprites }));
check('阴影按需更新且贴图降为 1024（原 2048 每帧重算）', high.shadow.enabled === true && high.shadow.auto === false && high.shadow.size === 1024, JSON.stringify(high.shadow));
check('high 档保留 2× 超采样与 2x 像素比上限', high.res === 2 && high.level === 'high', JSON.stringify({ res: high.res, level: high.level, dpr: high.pixelRatio }));

// 选中模型切换：只重绘受高亮影响的页
const sel = JSON.parse(await A.ev(`(async function(){
  var app=__xuebu, st=app.stage; var cur=app.state.selectedId, alt=null;
  Object.keys(st.modelInstances).forEach(function(id){ if(!alt && id!==cur && st.modelInstances[id].model.page===app.state.activePage) alt=id; });
  if(!alt) Object.keys(st.modelInstances).forEach(function(id){ if(!alt && id!==cur) alt=id; });
  if(!alt) return JSON.stringify({skipped:true});
  var cnt=0, orig=Xuebu.PageRenderer.render; Xuebu.PageRenderer.render=function(){ cnt++; return orig.apply(this, arguments); };
  var t=performance.now(); app.selectModelById(alt,{openTab:'model'}); var d=performance.now()-t;
  await new Promise(function(r){setTimeout(r,60);});
  app.selectModelById(cur,{openTab:'model'}); await new Promise(function(r){setTimeout(r,60);});
  Xuebu.PageRenderer.render=orig;
  return JSON.stringify({ from:cur, to:alt, ms:+d.toFixed(1), repaintCalls:cnt });
})()`));
check('切换选中模型不再无脑重绘两页（仅重绘受高亮影响的页）', !sel.skipped && sel.repaintCalls <= 4 && sel.ms < 60, JSON.stringify(sel));
// 选中一个与当前跨页完全无关的模型：不应触发任何整页重合成
const unrelated = JSON.parse(await A.ev(`(async function(){
  var app=__xuebu, st=app.stage; var sp=st.spread;
  var un=null; Object.keys(Xuebu.DATA.models).forEach(function(id){ var m=Xuebu.DATA.models[id]; if(!un && !m.local && m.page && Math.abs(Math.floor(m.page/2)-sp)>3) un=id; });
  app.applyModelSelection(null); await new Promise(function(r){setTimeout(r,300);});
  var cnt=0, orig=Xuebu.PageRenderer.render; Xuebu.PageRenderer.render=function(){ cnt++; return orig.apply(this, arguments); };
  var t=performance.now(); app.selectModelById(un); var d=performance.now()-t;
  await new Promise(function(r){setTimeout(r,80);});
  Xuebu.PageRenderer.render=orig;
  app.applyModelSelection(null);
  return JSON.stringify({ unrelated:un, ms:+d.toFixed(1), repaintCalls:cnt, spread:st.spread });
})()`));
check('选中与当前跨页无关的模型：0 次整页重合成（原实现每次切换都重绘两页并重传 2×27MB 纹理）', unrelated.unrelated && unrelated.repaintCalls === 0, JSON.stringify(unrelated));

// 翻页：spread/activeId 更新、纹理就绪、状态缓存受上限约束
const turn = JSON.parse(await A.ev(`(async function(){
  var st=__xuebu.stage; var s0=st.spread; var ok=st.goNext(true);
  var g=0; while(st.turn && g++<3000){ await new Promise(function(r){setTimeout(r,10);}); }
  var w=0; while(!Xuebu.PDFRender.getRaw(__xuebu.state.activePage) && w++<300){ await new Promise(function(r){setTimeout(r,20);}); }
  await new Promise(function(r){setTimeout(r,300);});
  var stNext=st.getPdfState(__xuebu.state.activePage);
  return JSON.stringify({ ok:ok, from:s0, to:st.spread, activeId:__xuebu.state.selectedId, page:__xuebu.state.activePage, stateW: stNext.canvas.width, hasTex: !!stNext.texture, cache: st.stateCache.size });
})()`));
check('翻页正常且目标页纹理已合成（2200×3144）', turn.ok && turn.to === turn.from + 1 && turn.hasTex && turn.stateW === 2200 && turn.page === turn.to * 2 - 1, JSON.stringify(turn));

const back = JSON.parse(await A.ev(`(async function(){
  var st=__xuebu.stage; var ok=st.goPrev(true); var g=0; while(st.turn && g++<3000){ await new Promise(function(r){setTimeout(r,10);}); }
  await new Promise(function(r){setTimeout(r,300);});
  return JSON.stringify({ ok:ok, spread:st.spread, cache: st.stateCache.size });
})()`));
check('回翻正常且状态缓存不超上限（high=6）', back.ok && back.spread === turn.from && back.cache <= 6, JSON.stringify(back));

// 空闲渲染：取消选中后 2 秒内 render 调用不超过 24fps 节流上限
const idle = JSON.parse(await A.ev(`(async function(){
  var app=__xuebu, st=app.stage; app.applyModelSelection(null); await new Promise(function(r){setTimeout(r,400);});
  var r=st.renderer, orig=r.render.bind(r), calls=0; r.render=function(a,b){ calls++; orig(a,b); };
  await new Promise(function(res){ setTimeout(res, 2000); }); r.render=orig;
  return JSON.stringify({ calls: calls });
})()`));
check('空闲时渲染不超过 24fps 节流上限（2s ≤ 52 次；原实现按 rAF 满帧常驻）', idle.calls >= 1 && idle.calls <= 52, JSON.stringify(idle));
await A.ev(`__xuebu.applyModelSelection(Object.keys(__xuebu.stage.modelInstances)[0] || null)`);

// ---------- 2) 低端档（deviceMemory=2 / hardwareConcurrency=2） ----------
const B = await openTab();
await send('Page.addScriptToEvaluateOnNewDocument', { source: `Object.defineProperty(navigator,'deviceMemory',{get:function(){return 2;}}); Object.defineProperty(navigator,'hardwareConcurrency',{get:function(){return 2;}});` }, B.sid);
await send('Page.navigate', { url: URL }, B.sid);
const okB = await B.waitFor('!!(window.__xuebu && __xuebu.stage && Xuebu.DATA && Xuebu.DATA.isPDFBook)');
if (!okB) { console.error('低端档页面未就绪'); process.exit(2); }
await B.waitFor('Array.from(Xuebu.PDFRender.raw.values()).filter(v=>v.ready).length>=2', 30000, 300);
await sleep(700);
const low = JSON.parse(await B.ev(`(function(){
  var st=__xuebu.stage;
  return JSON.stringify({ level: st.profile.level, low: st.lowPower, shadowEnabled: st.renderer.shadowMap.enabled, keyCast: st.keyLight.castShadow, size: st.keyLight.shadow.mapSize.x, pixelRatio: st.renderer.getPixelRatio(), antialias: st.renderer.getContext().getContextAttributes().antialias, res: Xuebu.PageRenderer.RES, rawMax: Xuebu.DATA.renderProfile.rawMax, texMip: (function(){ var stt=st.getPdfState(__xuebu.state.activePage); return stt && stt.texture ? stt.texture.generateMipmaps : null; })(), cache: st.stateCache.size });
})()`));
check('低端设备自动进入 low 档：关闭阴影与抗锯齿、像素比 1、关闭 mipmap', low.level === 'low' && low.low === true && low.shadowEnabled === false && low.keyCast === false && low.antialias === false && low.pixelRatio === 1 && low.texMip === false, JSON.stringify(low));
const lowIdle = JSON.parse(await B.ev(`(async function(){
  var st=__xuebu.stage; await new Promise(function(r){setTimeout(r,500);});
  var r=st.renderer, orig=r.render.bind(r), calls=0; r.render=function(a,b){ calls++; orig(a,b); };
  await new Promise(function(res){ setTimeout(res, 2000); }); r.render=orig;
  return JSON.stringify({ calls: calls, activeId: __xuebu.state.selectedId });
})()`));
check('low 档空闲完全静止（2s 内 0 次 render，选中模型也不空转）', lowIdle.calls === 0, JSON.stringify(lowIdle));
const lowTurn = JSON.parse(await B.ev(`(async function(){
  var st=__xuebu.stage; var s0=st.spread; var ok=st.goNext(true); var g=0; while(st.turn && g++<4000){ await new Promise(function(r){setTimeout(r,10);}); }
  var w=0; while(!Xuebu.PDFRender.getRaw(__xuebu.state.activePage) && w++<300){ await new Promise(function(r){setTimeout(r,20);}); }
  await new Promise(function(r){setTimeout(r,300);});
  var stNext=st.getPdfState(__xuebu.state.activePage);
  return JSON.stringify({ ok:ok, from:s0, to:st.spread, page:__xuebu.state.activePage, w: stNext && stNext.canvas ? stNext.canvas.width : 0, cache: st.stateCache.size });
})()`));
check('low 档翻页仍正常（1.25× 超采样 1375×1965、状态缓存 ≤4）', lowTurn.ok && lowTurn.to === lowTurn.from + 1 && lowTurn.w === 1375 && lowTurn.cache <= 4, JSON.stringify(lowTurn));
check('运行期无未捕获异常', errors.length === 0, errors.slice(0, 3).join(' | '));

console.log('\nRESULT passed=' + rows.filter((r) => r.ok).length + ' failed=' + failed);
try { await send('Browser.close'); } catch (e) { }
process.exit(failed ? 1 : 0);

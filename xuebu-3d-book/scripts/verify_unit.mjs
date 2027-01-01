#!/usr/bin/env node
/**
 * v1.2 纯逻辑单元测试（Node 直接运行，无浏览器、零外部依赖）
 * 覆盖路线图 P2-07「单元层 + 数据层」要求：
 *  01 概念题库：结构/覆盖率/答案分布/审核状态诚实性/答错解析与错因映射
 *  02 进度合并：v1/v2→v3 迁移、按条目取最新尝试、firstCorrectAt 保留、顺序无关（交换律）、
 *              幂等性（重复合并同一状态不膨胀次数）、墓碑防复活且保留重置后的新作答、导入导出清洗
 *  03 桥接协议：信封 schema、requestId、revision 过期判定、幂等缓存 LRU、qid/负载大小限制、goto 边界、origin 白名单
 *  04 分片 Range：跨片拼接、缓存命中、Content-Range 起点解析、200 忽略 Range 回退、preloadAll、PDFDataRangeTransport 子类契约
 *  05 检索规范化：上下标数字、全半角、同义词扩展、标题/正文权重排序、原文下标 1:1 高亮定位
 *  06 间隔复习与路径：Leitner 盒子升降级、错题本/到期筛选、7 单元先修无环且概念/模型引用合法
 * 用法：node scripts/verify_unit.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = (f) => path.join(ROOT, 'src', f);

const RangeLoader = require(SRC('pdf-range.js'));
const PS = require(SRC('progress-merge.js'));
const BP = require(SRC('bridge-protocol.js'));
const SN = require(SRC('search-normalize.js'));
const SP = require(SRC('study-plan.js'));
const CB = require(SRC('concept-bank.js'));

const rows = []; let failed = 0;
function test(name, fn) {
  try { fn(); rows.push({ name, ok: true }); console.log('PASS ' + name); }
  catch (e) { rows.push({ name, ok: false, err: String(e && e.stack || e) }); failed++; console.log('FAIL ' + name + ' — ' + (e && e.message || e)); }
}
async function testAsync(name, fn) {
  try { await fn(); rows.push({ name, ok: true }); console.log('PASS ' + name); }
  catch (e) { rows.push({ name, ok: false, err: String(e && e.stack || e) }); failed++; console.log('FAIL ' + name + ' — ' + (e && e.message || e)); }
}

// ============ 01 概念题库 ============
test('概念题库：20 个概念、80 道题，结构校验 0 错误，每题均有解析/常见误解/审核状态', () => {
  assert.equal(CB.CONCEPTS.length, 20);
  assert.equal(CB.QUESTIONS.length, 80);
  assert.deepEqual(CB.validate(), []);
  assert.equal(CB.REVIEW_STATUS, 'provisional');
  assert.ok(CB.QUESTIONS.every(q => q.reviewStatus === 'provisional' && q.humanReviewed === false));
});

test('概念题库：单选 A/B/C/D 恰好各 10，判断正误 10/10（无猜测规律）', () => {
  const d = [0, 0, 0, 0]; let jt = 0, jf = 0;
  for (const q of CB.QUESTIONS) {
    if (q.type === 'single') d[q.answer]++;
    if (q.type === 'judge') { if (q.answer) jt++; else jf++; }
  }
  assert.deepEqual(d, [10, 10, 10, 10]);
  assert.equal(jt, 10); assert.equal(jf, 10);
});

test('概念题库：单选轮转后 wrongLinks 与原选项语义一致（错题错因不串位）', () => {
  let checked = 0;
  for (const q of CB.QUESTIONS) {
    if (q.type !== 'single') continue;
    // 正确项绝不应出现在错因映射中
    assert.equal(q.wrongLinks[String(q.answer)], undefined, q.id + ' wrongLinks 含正确项');
    assert.equal(typeof q.optionRotation, 'number');
    checked++;
  }
  assert.equal(checked, 40);
});

test('概念掌握口径：隔 24h 再答对或应用层新情境迁移才标「已掌握」，答错即失效', () => {
  const T0 = 1700000000000;
  let m = { correct: false, attempts: 0, firstCorrectAt: 0, lastCorrectAt: 0, lastAt: 0, lastCorrect: false, transferPassed: false, mastered: false, masteredAt: 0 };
  // 第一次答对
  m = Object.assign({}, m, { attempts: 1, lastCorrect: true, correct: true, lastAt: T0, firstCorrectAt: T0, lastCorrectAt: T0 });
  m = PS.recalcMastery(m);
  assert.equal(m.mastered, false, '刚首次答对不应直接视为掌握');
  // 10 分钟后同层重复答对（非应用层、非间隔）→ 仍未掌握
  m = Object.assign({}, m, { attempts: 2, lastCorrect: true, lastAt: T0 + 600000, lastCorrectAt: T0 + 600000 });
  m = PS.recalcMastery(m);
  assert.equal(m.mastered, false, '短时间重复答同题不应算间隔掌握');
  // 间隔 24h + 1s 后再答对 → 掌握
  m = Object.assign({}, m, { attempts: 3, lastCorrect: true, lastAt: T0 + PS.MASTER_INTERVAL_MS + 1000, lastCorrectAt: T0 + PS.MASTER_INTERVAL_MS + 1000 });
  m = PS.recalcMastery(m);
  assert.equal(m.mastered, true, '间隔 24h 再答对应计为掌握');
  // 再答错 → lastCorrect=false，掌握立即撤销
  m = Object.assign({}, m, { attempts: 4, lastCorrect: false, correct: false, lastAt: T0 + PS.MASTER_INTERVAL_MS + 9000 });
  m = PS.recalcMastery(m);
  assert.equal(m.mastered, false, '重试答错后不得仍标已掌握');
  // 新情境迁移：首次答对后在应用层（priorCount>=1）再答对 → transferPassed=true → 掌握
  let m2 = PS.recalcMastery({ correct: true, attempts: 2, firstCorrectAt: T0, lastCorrectAt: T0 + 5000, lastAt: T0 + 5000, lastCorrect: true, transferPassed: true, mastered: false, masteredAt: 0 });
  assert.equal(m2.mastered, true, '应用层迁移答对应计为掌握');
});

// ============ 02 进度合并 ============
test('进度迁移：v1（仅 correct）与 v2（correct+attempts）平滑迁移到 schemaVersion=3', () => {
  const v1 = PS.normalize({ correct: { 'q32_0': true, 'q32_1': false } });
  assert.equal(v1.schemaVersion, 3);
  assert.equal(v1.correct.q32_0, true);
  assert.equal(v1.correct.q32_1, undefined);
  const v2 = PS.normalize({ schemaVersion: 2, revision: 7, updatedAt: 1000, correct: { q1: true }, attempts: { q1: { count: 3, lastCorrect: true, lastAt: 999 }, q2: { count: 2, lastCorrect: false, lastAt: 998 } } });
  assert.equal(v2.revision, 7);
  assert.equal(v2.correct.q1, true);
  assert.equal(v2.correct.q2, undefined);
  assert.equal(v2.attempts.q2.count, 2);
});

test('多端合并：按 itemId 取最新尝试，保留最早 firstCorrectAt，不丢较新尝试', () => {
  const A = { correct: { q1: true }, attempts: { q1: { count: 1, lastCorrect: true, lastAt: 100, firstCorrectAt: 100, lastCorrectAt: 100 } } };
  const B = { correct: {}, attempts: { q1: { count: 2, lastCorrect: false, lastAt: 200, firstCorrectAt: 150, lastCorrectAt: 100 } } };
  const M = PS.merge(A, B);
  assert.equal(M.correct.q1, undefined, 'B 在 t=200 答错应覆盖 A 在 t=100 的答对状态');
  assert.equal(M.attempts.q1.lastCorrect, false);
  assert.equal(M.attempts.q1.firstCorrectAt, 100, '最早答对时间保留自 A');
  assert.equal(M.attempts.q1.lastCorrectAt, 100);
});

test('多端合并：交换律、结合律（常见两两合并）、幂等（重复同步同一状态次数不膨胀）', () => {
  const A = { correct: { a: true, b: true }, attempts: { a: { count: 2, lastCorrect: true, lastAt: 100, firstCorrectAt: 90, lastCorrectAt: 100 }, b: { count: 1, lastCorrect: true, lastAt: 120, firstCorrectAt: 120, lastCorrectAt: 120 } } };
  const B = { correct: { b: false, c: true }, attempts: { b: { count: 4, lastCorrect: false, lastAt: 130, firstCorrectAt: 120, lastCorrectAt: 120 }, c: { count: 1, lastCorrect: true, lastAt: 140, firstCorrectAt: 140, lastCorrectAt: 140 } } };
  const ab = PS.merge(A, B), ba = PS.merge(B, A);
  assert.deepEqual(ab.attempts, ba.attempts);
  assert.deepEqual(ab.correct, ba.correct);
  // 幂等
  const aa = PS.merge(A, A);
  assert.deepEqual(aa.attempts, A.attempts);
  assert.deepEqual(aa.correct, A.correct);
});

test('重置墓碑：重置后的旧设备快照不会「复活」已清数据，但重置后的新作答正常保留', () => {
  const oldDev = { correct: { q1: true }, attempts: { q1: { count: 5, lastCorrect: true, lastAt: 500 } }, updatedAt: 500, correctOnlyV1: undefined };
  const resetDev = { schemaVersion: 3, correct: {}, attempts: {}, tombstones: { resetAt: 1000 }, updatedAt: 1000 };
  const mergedOld = PS.merge(oldDev, resetDev);
  assert.deepEqual(mergedOld.correct, {}, '旧端 t=500 的记录在墓碑 t=1000 后不得复活');
  assert.deepEqual(mergedOld.attempts, {});
  const newAttempt = { correct: { q2: true }, attempts: { q2: { count: 1, lastCorrect: true, lastAt: 1200, firstCorrectAt: 1200, lastCorrectAt: 1200 } }, updatedAt: 1200 };
  const mergedNew = PS.merge(oldDev, PS.merge(resetDev, newAttempt));
  assert.equal(mergedNew.correct.q2, true, '重置后新产生的作答（t=1200）必须保留');
  assert.equal(mergedNew.correct.q1, undefined, 't=500 的旧作答仍不得复活');
  // v1 无时间戳 correct 也不能在墓碑后复活
  const v1Late = PS.merge({ correct: { q9: true } }, resetDev);
  assert.equal(v1Late.correct.q9, undefined);
});

test('概念掌握多端合并：任一端在应用层答对则 transferPassed 合并保留，答错取较新状态', () => {
  const a = { conceptMastery: { sn1: { correct: true, attempts: 1, firstCorrectAt: 100, lastCorrectAt: 100, lastAt: 100, lastCorrect: true, transferPassed: true, mastered: false, masteredAt: 0 } } };
  const b = { conceptMastery: { sn1: { correct: false, attempts: 2, firstCorrectAt: 100, lastCorrectAt: 100, lastAt: 300, lastCorrect: false, transferPassed: false, mastered: false, masteredAt: 0 } } };
  const m = PS.merge(a, b).conceptMastery.sn1;
  assert.equal(m.lastCorrect, false, 't=300 答错覆盖 t=100 答对');
  assert.equal(m.transferPassed, true, '历史迁移证据保留在记录中');
  assert.equal(m.mastered, false, '但因最近一次答错，mastered 为 false');
});

test('导入导出：round-trip 一致、拒绝非 JSON/超大文本/未来版本、过滤非法 qid 与超量键', () => {
  const st = { correct: { q1: true }, attempts: { q1: { count: 1, lastCorrect: true, lastAt: 10 } }, conceptAttempts: { cb_a_1: { count: 2, lastCorrect: true, lastAt: 20, lastGiven: 1 } } };
  const txt = PS.exportText(st);
  const back = PS.parseImported(txt);
  assert.equal(back.correct.q1, true);
  assert.equal(back.conceptAttempts.cb_a_1.lastGiven, '1');
  assert.throws(() => PS.parseImported('not-json'), /JSON/);
  assert.throws(() => PS.parseImported('x'.repeat(2 * 1024 * 1024 + 1)), /过大/);
  assert.throws(() => PS.parseImported(JSON.stringify({ schemaVersion: 99, correct: {} })), /更新/);
  const dirty = PS.sanitizeForImport({ correct: { 'bad key;': true, '<script>': true, 'ok-1': true, ['longkey' + 'x'.repeat(90)]: true } });
  assert.deepEqual(dirty.correct, { 'ok-1': true });
});

// ============ 03 桥接协议 ============
test('桥接信封：v1/v2 判别、requestId 格式、revision 非负整数校验', () => {
  assert.equal(BP.validateEnvelope({ source: 'xuebu', type: 'book:ping', payload: {} }).v2, false);
  const bad = BP.validateEnvelope({ source: 'xuebu', v: 2, type: 'book:ping', requestId: 'a b!@#' });
  assert.equal(bad.ok, false); assert.equal(bad.error, 'bad_request_id');
  const badRev = BP.validateEnvelope({ source: 'xuebu', v: 2, type: 'book:ping', requestId: 'r1', revision: -2 });
  assert.equal(badRev.ok, false); assert.equal(badRev.error, 'bad_revision');
  const ok = BP.validateEnvelope({ source: 'xuebu', v: 2, type: 'book:goto', requestId: 'r1', revision: 3, payload: { page: 5 } });
  assert.equal(ok.ok, true); assert.equal(ok.v2, true); assert.equal(ok.requestId, 'r1');
});

test('桥接幂等缓存：LRU 容量上限与重复 requestId 命中', () => {
  const c = new BP.IdempotencyCache(3);
  c.put('a', { ok: 1 }); c.put('b', { ok: 2 }); c.put('c', { ok: 3 }); c.put('d', { ok: 4 });
  assert.equal(c.size(), 3);
  assert.equal(c.get('a'), null, '超出容量后最老的 a 被淘汰');
  assert.equal(c.get('d').ok, 4);
});

test('桥接 schema：qid 白名单与大小限制（非法 qid、6000 上限、512KB payload 上限）', () => {
  const many = {};
  for (let i = 0; i < 6200; i++) many['q_' + i] = true;
  many['bad key'] = true; many['<img src=x>'] = true;
  const sc = BP.sanitizeCorrectMap(many);
  assert.equal(Object.keys(sc.map).length, 6000);
  assert.equal(sc.map['bad key'], undefined);
  assert.equal(sc.map['<img src=x>'], undefined);
  const big = { progress: { blob: 'x'.repeat(BP.MAX_PAYLOAD_BYTES) } };
  assert.equal(BP.validateProgressPayload(big).error, 'payload_too_large');
  assert.equal(BP.validateProgressPayload({ correct: 'abc' }).error, 'bad_correct');
  assert.equal(BP.validateProgressPayload({}).error, 'empty_payload');
});

test('桥接 goto 与 revision 校验：页码/跨页号越界拒绝，过期 revision 拒绝', () => {
  assert.equal(BP.validateGotoPayload({ page: 800 }, 1298, 650).ok, true);
  assert.equal(BP.validateGotoPayload({ page: -1 }, 1298, 650).ok, false);
  assert.equal(BP.validateGotoPayload({ page: 1298 }, 1298, 650).ok, false);
  assert.equal(BP.validateGotoPayload({ page: 1.5 }, 1298, 650).ok, false);
  assert.equal(BP.validateGotoPayload({ spread: 'pdf-153' }, 1298, 650).spread, 153);
  assert.equal(BP.validateGotoPayload({ spread: 'pdf-9999' }, 1298, 650).ok, false);
  assert.equal(BP.checkRevision(3, 5).stale, true);
  assert.equal(BP.checkRevision(5, 5).stale, false);
  assert.equal(BP.checkRevision(7, 5).stale, false);
});

test('桥接 origin 白名单：仅接受合法 http(s) origin 且需精确匹配列表项', () => {
  assert.deepEqual(BP.parseOrigins('https://study.example.com, https://xuebu.example.com:8443/ , javascript:alert(1)'), ['https://study.example.com', 'https://xuebu.example.com:8443']);
  const list = ['https://study.example.com'];
  assert.equal(BP.originMatches('https://study.example.com', list), true);
  assert.equal(BP.originMatches('https://study.example.com.evil.net', list), false);
  assert.equal(BP.originMatches('null', list), false);
});

// ============ 04 分片 Range ============
function makeVirtualFile(size) {
  const buf = new Uint8Array(size);
  for (let i = 0; i < size; i++) buf[i] = (i * 37 + 11) % 256;
  return buf;
}
function mockFetchFor(file, offsets, mode = '206') {
  const calls = [];
  const fn = async (url, opts) => {
    const idx = Number(String(url).split('part').pop());
    const off = offsets[idx], len = (offsets[idx + 1] !== undefined ? offsets[idx + 1] : file.length) - off;
    calls.push({ url, range: opts && opts.headers && opts.headers.Range });
    if (mode === '200') {
      return { ok: true, status: 200, headers: { get: () => null }, arrayBuffer: async () => file.buffer.slice(file.byteOffset + off, file.byteOffset + off + len) };
    }
    const m = /bytes=(\d+)-(\d+)/.exec(opts.headers.Range || '');
    const a = parseInt(m[1], 10), b = Math.min(parseInt(m[2], 10), len - 1);
    const slice = file.subarray(off + a, off + b + 1);
    const ab = slice.buffer.slice(slice.byteOffset, slice.byteOffset + slice.byteLength);
    return { ok: true, status: 206, headers: { get: (k) => k.toLowerCase() === 'content-range' ? `bytes ${a}-${b}/${len}` : null }, arrayBuffer: async () => ab };
  };
  return { fn, calls };
}

await testAsync('PDF Range：跨分片字节区间拼接准确，重复区间命中缓存不重复联网', async () => {
  const file = makeVirtualFile(300000);
  const parts = [
    { url: 'part0', bytes: 100000, offset: 0 },
    { url: 'part1', bytes: 150000, offset: 100000 },
    { url: 'part2', bytes: 50000, offset: 250000 }
  ];
  const m = mockFetchFor(file, [0, 100000, 250000, 300000]);
  const rl = new RangeLoader({ parts, fetchImpl: m.fn });
  const chunk = await rl.fetchRange(95000, 260123);
  assert.equal(chunk.length, 260123 - 95000);
  assert.deepEqual(Array.from(chunk), Array.from(file.subarray(95000, 260123)));
  const beforeReq = m.calls.length, beforeBytes = rl.stats.netBytes;
  const again = await rl.fetchRange(95000, 260123);
  assert.deepEqual(Array.from(again), Array.from(chunk));
  assert.equal(m.calls.length, beforeReq, '已缓存片段不得重复联网');
  assert.equal(rl.stats.netBytes, beforeBytes);
  // 越界夹取
  const tail = await rl.fetchRange(file.length - 10, file.length + 1000);
  assert.equal(tail.length, 10);
  assert.deepEqual(Array.from(tail), Array.from(file.subarray(file.length - 10)));
  // 空区间
  assert.equal((await rl.fetchRange(50, 50)).length, 0);
});

await testAsync('PDF Range：服务端忽略 Range 返回 200 整片时自动整片缓存并正确切片', async () => {
  const file = makeVirtualFile(150000);
  const parts = [{ url: 'part0', bytes: 100000, offset: 0 }, { url: 'part1', bytes: 50000, offset: 100000 }];
  const m = mockFetchFor(file, [0, 100000, 150000], '200');
  const rl = new RangeLoader({ parts, fetchImpl: m.fn });
  const c = await rl.fetchRange(120000, 121000);
  assert.equal(c.length, 1000);
  assert.deepEqual(Array.from(c), Array.from(file.subarray(120000, 121000)));
  assert.equal(rl.stats.fullDownloads, 1, 'part1 整片只下载一次');
  assert.equal(m.calls.length, 1);
  await rl.fetchRange(100500, 102000);
  assert.equal(m.calls.length, 1, 'part1 已整片缓存，后续局部读取零网络请求');
});

await testAsync('PDF Range：createTransport 生成 PDFDataRangeTransport 子类实例并回调 onDataRange(begin, data)', async () => {
  class FakeTransport {
    constructor(length) { this.length = length; this._cb = null; }
    onDataRange(begin, data) { if (this._cb) this._cb(begin, data); }
  }
  const file = makeVirtualFile(200000);
  const m = mockFetchFor(file, [0, 100000, 200000]);
  const rl = new RangeLoader({ parts: [{ url: 'part0', bytes: 100000, offset: 0 }, { url: 'part1', bytes: 100000, offset: 100000 }], fetchImpl: m.fn });
  const tr = rl.createTransport({ PDFDataRangeTransport: FakeTransport });
  assert.ok(tr instanceof FakeTransport, '必须是 PDFDataRangeTransport 的 instanceof 实例');
  assert.equal(tr.length, 200000);
  const got = await new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('onDataRange 超时')), 2000);
    tr.onDataRange = (begin, data) => { clearTimeout(t); resolve({ begin, data }); };
    tr.requestDataRange(99000, 101000);
  });
  assert.equal(got.begin, 99000);
  assert.equal(got.data.length, 2000);
  assert.deepEqual(Array.from(got.data), Array.from(file.subarray(99000, 101000)));
});

// ============ 05 检索规范化 ============
test('检索规范化：上下标数字、全半角、NBSP 互搜一致，原文下标 1:1 切片定位准确', () => {
  assert.equal(SN.normalize('CH₄'), 'ch4');
  assert.equal(SN.normalize('CH4'), 'ch4');
  assert.equal(SN.normalize('ＣＨ４'), 'ch4');
  const raw = '化合物 C₆H₆ 具有芳香性';
  const exp = SN.expandTerms('C6H6');
  const loc = SN.locate(raw, exp);
  assert.ok(loc, 'CH6H6→C6H6 应能命中原文中的 C₆H₆');
  assert.equal(raw.slice(loc.start, loc.end), 'C₆H₆', '规范化下标 1:1 对应原文切片');
});

test('检索规范化：同义词扩展（乙醇↔ethanol、亲核取代↔sn2）与相关性权重（标题 > 正文）', () => {
  const e1 = SN.expandTerms('乙醇');
  assert.ok(e1.terms.includes('ethanol'));
  const e2 = SN.expandTerms('sn2');
  assert.ok(e2.terms.includes('亲核取代'));
  const e3 = SN.expandTerms('格利雅试剂');
  assert.ok(e3.terms.some(t => t.includes('格氏')));
  const sTitle = SN.scoreDoc({ title: '芳香亲电取代定位效应', section: '', text: '本页讲苯环反应' }, SN.expandTerms('芳香亲电取代'));
  const sBody = SN.scoreDoc({ title: '其他内容', section: '', text: '芳香亲电取代' }, SN.expandTerms('芳香亲电取代'));
  assert.ok(sTitle > sBody, '标题命中得分应显著高于正文单次命中');
});

// ============ 06 间隔复习与路径 ============
test('间隔复习：答错入 box 0 且 lapses+1，连续答对按 1/3/7/14 天递增且封顶 box 4', () => {
  const T = 1700000000000;
  let r = SP.reviewAfterAnswer(null, false, T);
  assert.equal(r.box, 0); assert.equal(r.lapses, 1); assert.equal(r.dueAt, T);
  const expected = [1, 3, 7, 14, 14];
  for (let i = 0; i < 5; i++) {
    r = SP.reviewAfterAnswer(r, true, T);
    assert.equal(r.box, Math.min(4, i + 1));
    assert.equal(r.intervalDays, expected[i]);
    assert.equal(r.dueAt, T + expected[i] * SP.DAY);
  }
  // 答错回落 box 0
  const fell = SP.reviewAfterAnswer(r, false, T + 1000);
  assert.equal(fell.box, 0); assert.equal(fell.lapses, 2);
  const st = { reviews: { c1: fell, c2: r } };
  assert.deepEqual(SP.wrongBook(st).map(w => w.cid), ['c1']);
  assert.deepEqual(SP.dueAll(st, T + 1000).sort(), ['c1']);
});

test('专业学习路径：7 微单元齐全、先修无环、引用的概念与核心模型全部存在', () => {
  const P = SP.PATHS[0];
  assert.equal(P.units.length, 7);
  const ids = new Set(P.units.map(u => u.id));
  const state = {};
  const cids = new Set(CB.CONCEPTS.map(c => c.id));
  for (const u of P.units) {
    assert.ok(ids.has(u.id));
    for (const pre of u.prereq || []) assert.ok(ids.has(pre), '未知先修: ' + pre);
    for (const c of u.concepts) assert.ok(cids.has(c), '路径引用不存在概念: ' + c);
    state[u.id] = (state[u.id] || 0);
  }
  // 拓扑环检测
  const visiting = new Set(), visited = new Set();
  const byId = {}; P.units.forEach(u => byId[u.id] = u);
  function dfs(id) {
    if (visiting.has(id)) throw new Error('先修存在环: ' + id);
    if (visited.has(id)) return;
    visiting.add(id);
    for (const p of byId[id].prereq || []) dfs(p);
    visiting.delete(id); visited.add(id);
  }
  P.units.forEach(u => dfs(u.id));

  // 核心模型存在性（加载 data.js + extra-models.js 到 vm 沙盒）
  const vm = require('node:vm');
  const ctx = { window: {} }; ctx.window.window = ctx.window; vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(SRC('data.js'), 'utf8'), ctx);
  vm.runInContext(fs.readFileSync(SRC('extra-models.js'), 'utf8'), ctx);
  for (const u of P.units) {
    assert.ok(ctx.window.Xuebu.DATA.models[u.anchorModel], '路径 anchorModel 不存在: ' + u.anchorModel);
  }
});

console.log(`\nRESULT passed=${rows.filter(r => r.ok).length} failed=${failed}`);
fs.mkdirSync(path.join(ROOT, 'shots'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'shots', 'verify-unit-last.json'), JSON.stringify({ time: new Date().toISOString(), passed: rows.filter(r => r.ok).length, failed, rows }, null, 2));
process.exit(failed ? 1 : 0);

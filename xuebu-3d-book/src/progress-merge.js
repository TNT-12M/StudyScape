/* ============================================================
 * 学补 · 学习进度 v3 纯逻辑（P1-04 进度可靠 / 可合并 / 可迁移）
 * ------------------------------------------------------------
 * 状态结构（schemaVersion: 3，向下兼容 v2 的 correct/attempts 与 v1 的 correct）：
 * {
 *   schemaVersion: 3, revision: <int>, updatedAt: <ms>,
 *   correct: { qid: true }, attempts: { qid: {...} },            // 旧版热身（契约不变）
 *   conceptAttempts: { cqid: { count, lastCorrect, lastAt, firstCorrectAt, lastCorrectAt, lastGiven } },
 *   conceptMastery: { cid: { correct, attempts, firstCorrectAt, lastCorrectAt, lastAt, lastCorrect, transferPassed, mastered, masteredAt } },
 *   reviews: { cid: { box, dueAt, lapses, intervalDays, updatedAt } },
 *   history: [ { cid, qid, correct, at, level, mode } ],         // 保留最近 500 条
 *   reading: { page, updatedAt },
 *   tombstones: { resetAt: <ms> }                                // 重置 = 写入墓碑，防止旧端把进度「复活」
 * }
 * 合并语义：按 itemId / conceptId 合并，取较新尝试（lastAt）；reading 取 updatedAt 较新者；
 * 早于墓碑 resetAt 的记录一律作废；结果与输入顺序无关（commutative）。
 * UMD：Node 下可直接 require 做单元测试；浏览器挂 Xuebu.ProgressStore。
 * ============================================================ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.Xuebu = root.Xuebu || {}; root.Xuebu.ProgressStore = factory(); }
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  var SCHEMA = 3;
  var MASTER_INTERVAL_MS = 24 * 60 * 60 * 1000; // 「间隔后再答对」= 距首次答对 ≥ 24h
  var HISTORY_MAX = 500;
  var ID_RE = /^[A-Za-z0-9_:\-]{1,80}$/;
  var MAX_KEYS = 6000;

  function isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
  function num(v, d) { v = Number(v); return isFinite(v) ? v : (d || 0); }
  function nz(v) { v = Number(v); return isFinite(v) && v > 0 ? v : 0; }
  function idOk(k) { return typeof k === 'string' && ID_RE.test(k); }
  function clone(o) { try { return JSON.parse(JSON.stringify(o)); } catch (e) { return {}; } }

  // 把任意版本（v1 只有 correct / v2 / v3）归一化成完整 v3 结构（不修改入参）
  function normalize(raw) {
    raw = isObj(raw) ? raw : {};
    var out = {
      schemaVersion: SCHEMA, revision: Math.max(0, Math.floor(num(raw.revision, 0))), updatedAt: nz(raw.updatedAt),
      correct: {}, attempts: {}, conceptAttempts: {}, conceptMastery: {}, reviews: {}, history: [],
      reading: { page: -1, updatedAt: 0 }, tombstones: { resetAt: 0 }
    };
    if (isObj(raw.tombstones)) out.tombstones.resetAt = Math.max(0, num(raw.tombstones.resetAt, 0));
    var resetAt = out.tombstones.resetAt;

    // v1 / v2 / v3：correct + attempts（attempts 是更完整的事实来源，correct 只作 v1 补充）
    if (isObj(raw.attempts)) {
      for (var k2 in raw.attempts) {
        if (!Object.prototype.hasOwnProperty.call(raw.attempts, k2) || !idOk(k2) || !isObj(raw.attempts[k2])) continue;
        var a2 = normWarmAttempt(raw.attempts[k2]);
        if (a2.lastAt < resetAt && resetAt) continue;
        out.attempts[k2] = a2; if (a2.lastCorrect) out.correct[k2] = true;
      }
    }
    if (isObj(raw.correct)) {
      for (var k in raw.correct) {
        if (!Object.prototype.hasOwnProperty.call(raw.correct, k) || !idOk(k) || !raw.correct[k]) continue;
        if (out.attempts[k]) { if (out.attempts[k].lastCorrect) out.correct[k] = true; continue; }
        // v1 只有 correct 布尔：视为历史上答对一次（无时间戳；墓碑存在时丢弃，防复活）
        if (!resetAt) { out.correct[k] = true; out.attempts[k] = { count: 1, lastCorrect: true, lastAt: 0, firstCorrectAt: 0, lastCorrectAt: 0 }; }
      }
    }

    // 概念题作答记录
    if (isObj(raw.conceptAttempts)) {
      for (var cq in raw.conceptAttempts) {
        if (!Object.prototype.hasOwnProperty.call(raw.conceptAttempts, cq) || !idOk(cq) || !isObj(raw.conceptAttempts[cq])) continue;
        var ca = normConceptAttempt(raw.conceptAttempts[cq]);
        if (ca.lastAt < resetAt) continue;
        out.conceptAttempts[cq] = ca;
      }
    }
    // 概念掌握（合并/单端都走同一套 recalc）
    if (isObj(raw.conceptMastery)) {
      for (var cid in raw.conceptMastery) {
        if (!Object.prototype.hasOwnProperty.call(raw.conceptMastery, cid) || !idOk(cid) || !isObj(raw.conceptMastery[cid])) continue;
        var cm = normalizeMastery(raw.conceptMastery[cid]);
        if (cm.lastAt < resetAt) continue;
        out.conceptMastery[cid] = recalcMastery(cm);
      }
    }
    // 间隔复习
    if (isObj(raw.reviews)) {
      for (var rid in raw.reviews) {
        if (!Object.prototype.hasOwnProperty.call(raw.reviews, rid) || !idOk(rid) || !isObj(raw.reviews[rid])) continue;
        var rv = normReview(raw.reviews[rid]);
        if (rv.updatedAt < resetAt) continue;
        out.reviews[rid] = rv;
      }
    }
    // 历史
    if (Array.isArray(raw.history)) {
      var seen = {};
      for (var hi = 0; hi < raw.history.length; hi++) {
        var h = raw.history[hi];
        if (!isObj(h) || !idOk(h.cid || '') || !idOk(h.qid || '')) continue;
        var hat = nz(h.at); if (!hat || hat < resetAt) continue;
        var hkey = h.cid + '|' + h.qid + '|' + hat;
        if (seen[hkey]) continue; seen[hkey] = 1;
        out.history.push({ cid: String(h.cid), qid: String(h.qid), correct: !!h.correct, at: hat, level: String(h.level || ''), mode: String(h.mode || 'quiz') });
      }
      out.history.sort(function (a, b) { return b.at - a.at; });
      if (out.history.length > HISTORY_MAX) out.history = out.history.slice(0, HISTORY_MAX);
    }
    if (isObj(raw.reading) && nz(raw.reading.updatedAt) >= resetAt) {
      out.reading = { page: Math.max(-1, Math.floor(num(raw.reading.page, -1))), updatedAt: nz(raw.reading.updatedAt) };
    }
    return out;
  }

  function normWarmAttempt(a) {
    var out = {
      count: Math.max(0, Math.floor(num(a.count, 0))),
      lastCorrect: !!a.lastCorrect,
      lastAt: nz(a.lastAt),
      firstCorrectAt: nz(a.firstCorrectAt),
      lastCorrectAt: nz(a.lastCorrectAt)
    };
    if (a.lastGiven != null) {
      if (typeof a.lastGiven === 'string' || typeof a.lastGiven === 'number' || typeof a.lastGiven === 'boolean') out.lastGiven = typeof a.lastGiven === 'string' ? a.lastGiven.slice(0, 80) : a.lastGiven;
    }
    return out;
  }
  function normConceptAttempt(a) {
    var out = {
      count: Math.max(0, Math.floor(num(a.count, 0))),
      lastCorrect: !!a.lastCorrect,
      lastAt: nz(a.lastAt),
      firstCorrectAt: nz(a.firstCorrectAt),
      lastCorrectAt: nz(a.lastCorrectAt)
    };
    if (a.lastGiven != null) out.lastGiven = String(a.lastGiven).slice(0, 80);
    return out;
  }
  function normalizeMastery(m) {
    return {
      correct: !!m.correct, attempts: Math.max(0, Math.floor(num(m.attempts, 0))),
      firstCorrectAt: nz(m.firstCorrectAt), lastCorrectAt: nz(m.lastCorrectAt), lastAt: nz(m.lastAt),
      lastCorrect: !!m.lastCorrect, transferPassed: !!m.transferPassed,
      mastered: !!m.mastered, masteredAt: nz(m.masteredAt)
    };
  }
  // 掌握判定：最近一次作答必须正确；且（在新情境应用层正确迁移过）或（首次答对与最近答对间隔 ≥ 24h）
  function recalcMastery(m) {
    m.correct = !!m.lastCorrect;
    var intervalOk = m.lastCorrect && m.firstCorrectAt > 0 && (m.lastCorrectAt - m.firstCorrectAt) >= MASTER_INTERVAL_MS;
    m.mastered = !!(m.lastCorrect && (m.transferPassed || intervalOk));
    if (m.mastered && !m.masteredAt) m.masteredAt = m.lastCorrectAt || m.lastAt || 0;
    if (!m.mastered) m.masteredAt = 0;
    return m;
  }
  function normReview(r) {
    return {
      box: Math.max(0, Math.min(4, Math.floor(num(r.box, 0)))),
      dueAt: nz(r.dueAt), lapses: Math.max(0, Math.floor(num(r.lapses, 0))),
      intervalDays: Math.max(0, num(r.intervalDays, 0)), updatedAt: nz(r.updatedAt)
    };
  }

  // 合并两个尝试记录：按 lastAt 取较新者，count 取 max（幂等：同一记录重复合并不膨胀），firstCorrectAt 取最早，lastCorrectAt 取最大
  function mergeWarm(a, b) {
    if (!a) return b; if (!b) return a;
    var newer = (b.lastAt > a.lastAt) ? b : a;
    var out = normWarmAttempt(newer);
    out.count = Math.max(a.count || 0, b.count || 0);
    var fcs = [a.firstCorrectAt, b.firstCorrectAt].filter(function (x) { return x > 0; });
    out.firstCorrectAt = fcs.length ? Math.min.apply(null, fcs) : 0;
    out.lastCorrectAt = Math.max(a.lastCorrectAt || 0, b.lastCorrectAt || 0);
    return out;
  }
  function mergeConceptAttempt(a, b) {
    if (!a) return b; if (!b) return a;
    var newer = (b.lastAt > a.lastAt) ? b : a;
    var out = normConceptAttempt(newer);
    out.count = Math.max(a.count || 0, b.count || 0);
    var fcs = [a.firstCorrectAt, b.firstCorrectAt].filter(function (x) { return x > 0; });
    out.firstCorrectAt = fcs.length ? Math.min.apply(null, fcs) : 0;
    out.lastCorrectAt = Math.max(a.lastCorrectAt || 0, b.lastCorrectAt || 0);
    return out;
  }
  function mergeMastery(a, b) {
    if (!a) return b; if (!b) return a;
    var newer = (b.lastAt > a.lastAt) ? b : a;
    var out = normalizeMastery(newer);
    out.attempts = Math.max(a.attempts || 0, b.attempts || 0);
    var fcs = [a.firstCorrectAt, b.firstCorrectAt].filter(function (x) { return x > 0; });
    out.firstCorrectAt = fcs.length ? Math.min.apply(null, fcs) : 0;
    out.lastCorrectAt = Math.max(a.lastCorrectAt || 0, b.lastCorrectAt || 0);
    out.transferPassed = !!(a.transferPassed || b.transferPassed);
    return recalcMastery(out);
  }

  // 合并：确定性的、顺序无关的按条目合并
  function merge(a, b) {
    var A = normalize(a), B = normalize(b);
    var out = {
      schemaVersion: SCHEMA, revision: Math.max(A.revision, B.revision) + 1,
      updatedAt: Math.max(A.updatedAt, B.updatedAt),
      correct: {}, attempts: {}, conceptAttempts: {}, conceptMastery: {}, reviews: {}, history: [],
      reading: { page: -1, updatedAt: 0 }, tombstones: { resetAt: Math.max(A.tombstones.resetAt, B.tombstones.resetAt) }
    };
    if (out.updatedAt < out.tombstones.resetAt) out.updatedAt = out.tombstones.resetAt;
    var resetAt = out.tombstones.resetAt;

    var k;
    for (k in A.attempts) out.attempts[k] = A.attempts[k];
    for (k in B.attempts) {
      if (A.attempts[k]) out.attempts[k] = mergeWarm(A.attempts[k], B.attempts[k]);
      else out.attempts[k] = B.attempts[k];
    }
    for (k in out.attempts) { if ((out.attempts[k].lastAt || 0) < resetAt) delete out.attempts[k]; else if (out.attempts[k].lastCorrect) out.correct[k] = true; }

    for (k in A.conceptAttempts) out.conceptAttempts[k] = A.conceptAttempts[k];
    for (k in B.conceptAttempts) out.conceptAttempts[k] = A.conceptAttempts[k] ? mergeConceptAttempt(A.conceptAttempts[k], B.conceptAttempts[k]) : B.conceptAttempts[k];
    for (k in out.conceptAttempts) { if ((out.conceptAttempts[k].lastAt || 0) < resetAt) delete out.conceptAttempts[k]; }

    for (k in A.conceptMastery) out.conceptMastery[k] = A.conceptMastery[k];
    for (k in B.conceptMastery) out.conceptMastery[k] = A.conceptMastery[k] ? mergeMastery(A.conceptMastery[k], B.conceptMastery[k]) : B.conceptMastery[k];
    for (k in out.conceptMastery) { if ((out.conceptMastery[k].lastAt || 0) < resetAt) delete out.conceptMastery[k]; }

    // 复习：取 updatedAt 较新一端；相同时取盒子等级高的一端；都相等取 lapses 较小者（更稳定）——确定性
    var rkeys = {};
    for (k in A.reviews) rkeys[k] = 1; for (k in B.reviews) rkeys[k] = 1;
    for (k in rkeys) {
      var ra = A.reviews[k], rb = B.reviews[k], pick;
      if (!ra) pick = rb; else if (!rb) pick = ra;
      else if (ra.updatedAt !== rb.updatedAt) pick = ra.updatedAt > rb.updatedAt ? ra : rb;
      else if (ra.box !== rb.box) pick = ra.box > rb.box ? ra : rb;
      else pick = (ra.lapses <= rb.lapses) ? ra : rb;
      if (pick.updatedAt >= resetAt) out.reviews[k] = pick;
    }

    // 历史去重合并
    var seen = {}, merged = [];
    A.history.concat(B.history).forEach(function (h) { var key = h.cid + '|' + h.qid + '|' + h.at; if (!seen[key]) { seen[key] = 1; merged.push(h); } });
    merged.sort(function (x, y) { return y.at - x.at; });
    out.history = merged.slice(0, HISTORY_MAX);

    // 阅读位置：取 updatedAt 较新者
    out.reading = (A.reading.updatedAt >= B.reading.updatedAt) ? A.reading : B.reading;
    if (out.reading.updatedAt < resetAt) out.reading = { page: -1, updatedAt: 0 };
    return out;
  }

  // 导出 / 导入（带格式信封与数据清洗，防大对象与注入）
  function exportText(state) {
    var s = normalize(state);
    return JSON.stringify({ format: 'xuebu-progress', exportedAt: new Date().toISOString(), data: s }, null, 0);
  }
  function parseImported(text) {
    if (typeof text !== 'string' || text.length > 2 * 1024 * 1024) throw new Error('进度文件过大或格式无效');
    var obj;
    try { obj = JSON.parse(text); } catch (e) { throw new Error('不是有效的 JSON 进度文件'); }
    var data = isObj(obj) ? (obj.format === 'xuebu-progress' ? obj.data : obj) : null;
    if (!isObj(data)) throw new Error('进度文件缺少 data 字段');
    if (data.schemaVersion != null && Number(data.schemaVersion) > SCHEMA) throw new Error('进度文件来自更新的版本（schemaVersion=' + data.schemaVersion + '）');
    return sanitizeForImport(data);
  }
  // 清洗：丢弃非法键/值，限制数量
  function sanitizeForImport(data) {
    var out = normalize(isObj(data) ? data : {});
    var keys = Object.keys(out.attempts); for (var i = keys.length - 1; i >= MAX_KEYS; i--) { delete out.attempts[keys[i]]; delete out.correct[keys[i]]; }
    var ckeys = Object.keys(out.conceptAttempts); if (ckeys.length > MAX_KEYS) { ckeys.slice(MAX_KEYS).forEach(function (k) { delete out.conceptAttempts[k]; }); }
    var mkeys = Object.keys(out.conceptMastery); if (mkeys.length > 2000) { mkeys.slice(2000).forEach(function (k) { delete out.conceptMastery[k]; }); }
    var rkeys = Object.keys(out.reviews); if (rkeys.length > 2000) { rkeys.slice(2000).forEach(function (k) { delete out.reviews[k]; }); }
    return out;
  }

  return {
    SCHEMA: SCHEMA, MASTER_INTERVAL_MS: MASTER_INTERVAL_MS, HISTORY_MAX: HISTORY_MAX,
    normalize: normalize, merge: merge, recalcMastery: recalcMastery, mergeWarm: mergeWarm,
    mergeConceptAttempt: mergeConceptAttempt, mergeMastery: mergeMastery,
    exportText: exportText, parseImported: parseImported, sanitizeForImport: sanitizeForImport, clone: clone, isObj: isObj
  };
});

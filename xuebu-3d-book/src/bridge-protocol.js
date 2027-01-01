/* ============================================================
 * 学补 · 宿主桥接协议纯逻辑（v2 增量 / v1 兼容）
 * ------------------------------------------------------------
 * v2 信封（宿主 ↔ 书）：
 *   宿主 → 书：{ source:'xuebu', v:2, type, requestId, revision?, payload }
 *   书 → 宿主：{ source:'organic-book', v:2, type:'book:ack', requestId, ok, error?, revision, payload? }
 * 规则：
 *  - requestId 必填（1–64 位 [A-Za-z0-9_\-:.])；重复 requestId 幂等：直接重放首次 ack，不重复执行；
 *  - schema 校验：qid 白名单正则、数量上限、revision 为非负整数；
 *  - 过期 revision（payload.revision < 当前 revision）→ ok:false, error:'stale_revision'；
 *  - origin 白名单：显式 origin 精确匹配；来源窗口必须是 parent；详见 bridge.js；
 *  - 超时：书端 request() 一次重试后 reject，调用方可降级到 v1 广播。
 * 纯函数模块，Node 下可 require 做单元测试。
 * ============================================================ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.Xuebu = root.Xuebu || {}; root.Xuebu.BridgeProtocol = factory(); }
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  var V2 = 2;
  var QID_RE = /^[A-Za-z0-9_:\-]{1,80}$/;
  var REQID_RE = /^[A-Za-z0-9_\-:.]{1,64}$/;
  var ORIGIN_RE = /^https?:\/\/[A-Za-z0-9.\-]+(?::\d{1,5})?$/;
  var MAX_KEYS = 6000;
  var MAX_PAYLOAD_BYTES = 512 * 1024;
  var MAX_REQUEST_IDS = 200;

  function isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
  function isId(s) { return typeof s === 'string' && QID_RE.test(s); }
  function isReqId(s) { return typeof s === 'string' && REQID_RE.test(s); }
  function isRevision(v) { return typeof v === 'number' && isFinite(v) && v >= 0 && Math.floor(v) === v; }
  function isOrigin(s) { return typeof s === 'string' && ORIGIN_RE.test(s); }

  // 清洗 v1 的 correct 字典：仅保留合法键且值为真，越界截断；返回 { map, dropped }
  function sanitizeCorrectMap(input) {
    var map = {}, dropped = 0, n = 0;
    if (!isObj(input)) return { map: map, dropped: 0, invalid: true };
    for (var k in input) {
      if (!Object.prototype.hasOwnProperty.call(input, k)) continue;
      if (n >= MAX_KEYS) { dropped++; continue; }
      if (!isId(k)) { dropped++; continue; }
      var v = input[k];
      if (v === true || v === 1 || v === 'true' || v === '1') { map[k] = true; n++; }
      else if (v === false || v === 0 || v === null || v === undefined) { /* false 不写入，也不算非法 */ }
      else dropped++;
    }
    return { map: map, dropped: dropped, invalid: false };
  }

  // 校验 v2 入站消息信封。返回 { ok, v2, error?, requestId? }
  function validateEnvelope(data) {
    if (!isObj(data)) return { ok: false, error: 'bad_message' };
    if (data.source !== 'xuebu') return { ok: false, error: 'bad_source' };
    if (typeof data.type !== 'string' || !data.type) return { ok: false, error: 'bad_type' };
    var v = (data.v === V2 || data.protocol === V2 || data.requestId) ? 2 : 1;
    if (v === 2) {
      if (!isReqId(data.requestId)) return { ok: false, v2: true, error: 'bad_request_id' };
      if (data.revision != null && !isRevision(data.revision)) return { ok: false, v2: true, requestId: data.requestId, error: 'bad_revision' };
      return { ok: true, v2: true, type: data.type, requestId: data.requestId, revision: data.revision == null ? null : data.revision };
    }
    return { ok: true, v2: false, type: data.type };
  }

  // 简单 LRU 幂等缓存：requestId → 首次 ack（对象）
  function IdempotencyCache(max) {
    this.max = max || MAX_REQUEST_IDS;
    this.map = {};
    this.order = [];
  }
  IdempotencyCache.prototype.get = function (id) { return Object.prototype.hasOwnProperty.call(this.map, id) ? this.map[id] : null; };
  IdempotencyCache.prototype.put = function (id, ack) {
    if (!id) return;
    if (!Object.prototype.hasOwnProperty.call(this.map, id)) this.order.push(id);
    this.map[id] = ack;
    while (this.order.length > this.max) { var old = this.order.shift(); delete this.map[old]; }
  };
  IdempotencyCache.prototype.size = function () { return this.order.length; };

  // 校验进度写入 payload：支持 v2 的 payload.progress（完整状态对象，交给 ProgressStore）或 payload.correct（v1 字典）
  function validateProgressPayload(payload) {
    if (!isObj(payload)) return { ok: false, error: 'bad_payload' };
    var out = { ok: true };
    if (payload.correct !== undefined) {
      var sc = sanitizeCorrectMap(payload.correct);
      if (sc.invalid) return { ok: false, error: 'bad_correct' };
      if (sc.dropped > 0 && Object.keys(sc.map).length === 0 && Object.keys(payload.correct).length > 0) return { ok: false, error: 'invalid_qid' };
      out.correct = sc.map; out.dropped = sc.dropped;
    }
    if (payload.progress !== undefined) {
      if (!isObj(payload.progress)) return { ok: false, error: 'bad_progress' };
      var s;
      try { s = JSON.stringify(payload.progress); } catch (e) { return { ok: false, error: 'bad_progress' }; }
      if (s.length > MAX_PAYLOAD_BYTES) return { ok: false, error: 'payload_too_large' };
      out.progress = payload.progress;
    }
    if (out.correct === undefined && out.progress === undefined) return { ok: false, error: 'empty_payload' };
    out.merge = payload.merge !== false;
    return out;
  }

  // 校验 goto payload
  function validateGotoPayload(payload, totalPages, spreadCount) {
    if (!isObj(payload)) return { ok: false, error: 'bad_payload' };
    if (payload.page != null) {
      var pg = Number(payload.page);
      if (!isFinite(pg) || Math.floor(pg) !== pg || pg < 0 || pg >= totalPages) return { ok: false, error: 'invalid_page' };
      return { ok: true, page: pg };
    }
    var raw = payload.spread;
    var t = -1;
    if (typeof raw === 'number' && isFinite(raw)) t = Math.floor(raw);
    else if (typeof raw === 'string') { var m = /^pdf-(\d+)$/i.exec(raw) || /^(\d+)$/.exec(raw); if (m) t = parseInt(m[1], 10); }
    if (t < 0 || t >= spreadCount) return { ok: false, error: 'invalid_spread' };
    return { ok: true, spread: t };
  }

  // 校验 revision：payload.revision < current 且不是强制 → stale
  function checkRevision(incoming, current) {
    if (incoming == null) return { stale: false };
    if (!isRevision(incoming)) return { stale: false, invalid: true };
    var cur = Number(current) || 0;
    return { stale: incoming < cur };
  }

  function makeAck(requestId, ok, extra) {
    var a = { source: 'organic-book', v: V2, type: 'book:ack', requestId: requestId, ok: !!ok };
    if (extra) for (var k in extra) if (Object.prototype.hasOwnProperty.call(extra, k)) a[k] = extra[k];
    return a;
  }

  // 解析白名单（逗号分隔的 origin 列表）→ 合法 origin 数组
  function parseOrigins(csv) {
    if (!csv || typeof csv !== 'string') return [];
    var out = [];
    csv.split(',').forEach(function (s) { s = s.trim().replace(/\/$/, ''); if (isOrigin(s) && out.indexOf(s) < 0) out.push(s); });
    return out;
  }
  function originMatches(origin, list) {
    if (!isOrigin(origin)) return false;
    for (var i = 0; i < list.length; i++) if (list[i] === origin) return true;
    return false;
  }

  return {
    V2: V2, QID_RE: QID_RE, REQID_RE: REQID_RE, ORIGIN_RE: ORIGIN_RE, MAX_PAYLOAD_BYTES: MAX_PAYLOAD_BYTES,
    isObj: isObj, isId: isId, isReqId: isReqId, isRevision: isRevision, isOrigin: isOrigin,
    sanitizeCorrectMap: sanitizeCorrectMap, validateEnvelope: validateEnvelope, IdempotencyCache: IdempotencyCache,
    validateProgressPayload: validateProgressPayload, validateGotoPayload: validateGotoPayload,
    checkRevision: checkRevision, makeAck: makeAck, parseOrigins: parseOrigins, originMatches: originMatches
  };
});

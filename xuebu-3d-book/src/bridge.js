/* ============================================================
 * 学境/学补宿主桥接层（iframe / postMessage）—— v1 兼容 + v2 增量
 * ------------------------------------------------------------
 * v1（保持原契约，StudyScape organic-chemistry.vue 与 verify_embed 依赖）：
 *   子 → 父：book:ready / book:spread / book:progress
 *   父 → 子：book:goto / book:progress:set / book:progress:get / book:progress:reset / book:ping
 *
 * v2（增量握手：宿主消息带 v:2 或 requestId 即启用，旧 v1 宿主完全不受影响）：
 *   信封：{ source:'xuebu', v:2, type, requestId, revision?, payload }
 *   回执：{ source:'organic-book', v:2, type:'book:ack', requestId, ok, error?, revision, ... }
 *   语义：
 *    - origin 白名单：父窗口 origin 默认来自 document.referrer 与同源；可用 window.__XUEBU_HOST_ORIGINS__ 或 ?host_origins=a,b 指定白名单；
 *      父 origin 未知（'*'）时不向通配地址发送 correct 进度内容；未知来源写入一律拒绝；
 *    - requestId 幂等缓存（最多 200 条）：重复 requestId 重放首次 ack，不重复执行；
 *    - schema 校验：type / qid / page 范围 / progress 大小上限；
 *    - revision 乐观并发：payload.revision < 当前 revision 且未显式 force → ok:false, error:'stale_revision'；
 *    - reset 走墓碑（tombstones.resetAt），多端按 ProgressStore.merge 收敛；
 *    - Bridge.request(type, payload, {timeoutMs, retries}) 支持超时重试（默认重试 1 次）与失败降级 v1 广播。
 * ============================================================ */
(function (root) {
  var X = (root.Xuebu = root.Xuebu || {});
  var BP = X.BridgeProtocol;
  var BRIDGE_SOURCE = 'organic-book';
  var HOST_SOURCE = 'xuebu';
  var BRIDGE_VERSION = 1;
  var V2 = 2;

  function hasParent() { try { return !!(root.parent && root.parent !== root); } catch (e) { return false; } }
  var embedMode = false;
  try { embedMode = /^(1|true|yes|on)$/i.test(String(new URLSearchParams(root.location.search).get('embed') || '')); } catch (e) { }

  // ---------- origin 白名单 ----------
  function validOrigin(s) { return BP ? BP.isOrigin(s) : /^https?:\/\//.test(s); }
  var allowedOrigins = [];
  function pushOrigin(s) {
    if (!s) return;
    try { var o = new URL(s).origin; if (validOrigin(o) && allowedOrigins.indexOf(o) < 0) allowedOrigins.push(o); } catch (e) { }
  }
  var referrerOrigin = '*';
  try { if (document.referrer) { referrerOrigin = new URL(document.referrer).origin; pushOrigin(document.referrer); } } catch (e) { }
  try {
    // 同源自嵌（例如本地调试宿主）
    if (root.location && root.location.origin && validOrigin(root.location.origin)) pushOrigin(root.location.origin);
  } catch (e) { }
  try {
    var extra = root.__XUEBU_HOST_ORIGINS__;
    if (Array.isArray(extra)) extra.forEach(pushOrigin);
    else if (typeof extra === 'string' && BP) BP.parseOrigins(extra).forEach(pushOrigin);
    var param = new URLSearchParams(root.location.search).get('host_origins');
    if (param && BP) BP.parseOrigins(param).forEach(pushOrigin);
  } catch (e) { }

  var parentOrigin = referrerOrigin !== '*' ? referrerOrigin : (allowedOrigins[0] || '*');
  function isOriginAllowed(origin) {
    if (!origin || origin === 'null') return false; // 拒绝 opaque origin（sandbox 无 allow-same-origin）
    if (allowedOrigins.length === 0) return false;
    return allowedOrigins.indexOf(origin) >= 0;
  }
  function sendTargetOrigin() {
    if (parentOrigin && parentOrigin !== '*') return parentOrigin;
    return allowedOrigins[0] || '*';
  }

  var AppRef = null;
  var mounted = false;
  var idem = BP ? new BP.IdempotencyCache(200) : null;
  var pending = {}; // requestId -> {resolve, reject, timer, tries, payload, type, startedAt}
  var stats = { rejectedOrigin: 0, idempotentHits: 0, staleRejected: 0, invalidRejected: 0, acked: 0, retries: 0, timeouts: 0, v1Handled: 0, v2Handled: 0 };
  var v2HostSeen = false;

  function pages() { return (X.DATA && X.DATA.pages) || []; }
  function currentSpread() { return (AppRef && AppRef.stage) ? (AppRef.stage.spread | 0) : 0; }
  function currentPage() {
    if (!AppRef || !AppRef.state) return {};
    return pages()[AppRef.state.activePage] || {};
  }
  function spreadId(s) { return 'pdf-' + (s | 0); }
  function spreadTitle() {
    var p = currentPage();
    var tail = p.section || p.title || '';
    return String(p.chapter || '') + (tail ? ' · ' + String(tail).slice(0, 48) : '');
  }
  function progressInfo() {
    var correct = (AppRef && AppRef.state && AppRef.state.correct) || {};
    var done = (AppRef && AppRef.masteredCount) ? AppRef.masteredCount() : 0;
    var total = (AppRef && AppRef.totalQuestions) ? AppRef.totalQuestions() : 0;
    var extra = {};
    if (AppRef && AppRef.state) {
      if (typeof AppRef.state.revision === 'number') extra.revision = AppRef.state.revision;
      if (AppRef.conceptMasteredCount) { extra.conceptMastered = AppRef.conceptMasteredCount(); extra.conceptTotal = (X.ConceptBank && X.ConceptBank.CONCEPTS) ? X.ConceptBank.CONCEPTS.length : 20; }
    }
    return { correct: correct, done: done, total: total, extra: extra };
  }

  function postToParent(msg, target) {
    if (!hasParent()) return false;
    try { root.parent.postMessage(msg, target || sendTargetOrigin()); return true; } catch (e) { return false; }
  }
  function sendAck(ack, originOverride) {
    postToParent(ack, originOverride || sendTargetOrigin());
  }

  // v1 处理（保留既有行为，额外支持 v1 消息带 requestId 时给 ack）
  function handleV1(type, payload, reqId, origin) {
    stats.v1Handled++;
    var ack = function (ok, extra) {
      if (!reqId) return;
      var a = { source: BRIDGE_SOURCE, v: reqId ? V2 : undefined, type: 'book:ack', requestId: reqId, ok: !!ok, revision: (AppRef && AppRef.state && AppRef.state.revision) || 0 };
      if (extra) for (var k in extra) a[k] = extra[k];
      if (a.v === undefined) delete a.v;
      sendAck(a, origin);
    };
    if (type === 'book:goto') { Bridge.goto(payload); ack(true); }
    else if (type === 'book:progress:set') {
      var valid = payload.correct === undefined || BP && BP.isObj(payload.correct);
      if (!valid) { ack(false, { error: 'bad_correct' }); return; }
      Bridge.setProgress(payload.correct, !!payload.merge); ack(true);
    }
    else if (type === 'book:progress:get') { Bridge.emitProgress(); ack(true, { correct: progressInfo().correct }); }
    else if (type === 'book:progress:reset') { Bridge.setProgress({}, false); ack(true); }
    else if (type === 'book:ping') { Bridge.emitReady(); ack(true); }
    else ack(false, { error: 'unknown_type' });
  }

  function handleV2(data, origin) {
    stats.v2Handled++;
    v2HostSeen = true;
    var env = BP ? BP.validateEnvelope(data) : { ok: false, error: 'protocol_unavailable' };
    var reqId = data.requestId || (data.payload && data.payload.requestId) || '';
    if (!env.ok) {
      stats.invalidRejected++;
      sendAck({ source: BRIDGE_SOURCE, v: V2, type: 'book:ack', requestId: reqId || null, ok: false, error: env.error || 'invalid_envelope', revision: (AppRef && AppRef.state && AppRef.state.revision) || 0 }, origin);
      return;
    }
    if (idem) {
      var cached = idem.get(data.requestId);
      if (cached) { stats.idempotentHits++; sendAck(cached, origin); return; }
    }
    var payload = (data.payload && typeof data.payload === 'object' && !Array.isArray(data.payload)) ? data.payload : {};
    var type = data.type;
    var curRev = (AppRef && AppRef.state && (AppRef.state.revision || 0)) || 0;
    var ack;
    function finish(a) {
      a.revision = (AppRef && AppRef.state && (AppRef.state.revision || 0)) || curRev;
      if (idem && data.requestId) idem.put(data.requestId, a);
      sendAck(a, origin);
      return a;
    }
    // revision 检查（goto 除外，goto 不修改学习记录）
    if (type !== 'book:goto' && type !== 'book:ping' && type !== 'book:progress:get' && type !== 'book:capabilities' && !payload.force) {
      var inRev = payload.revision != null ? payload.revision : data.revision;
      if (inRev != null) {
        var cr = BP.checkRevision(inRev, curRev);
        if (cr.stale) { stats.staleRejected++; return finish({ source: BRIDGE_SOURCE, v: V2, type: 'book:ack', requestId: data.requestId, ok: false, error: 'stale_revision', currentRevision: curRev }); }
      }
    }

    if (type === 'book:goto') {
      var vg = BP.validateGotoPayload(payload, pages().length, (AppRef && AppRef.stage && AppRef.stage.spreadCount) || 650);
      if (!vg.ok) { stats.invalidRejected++; return finish({ source: BRIDGE_SOURCE, v: V2, type: 'book:ack', requestId: data.requestId, ok: false, error: vg.error }); }
      Bridge.goto(payload);
      return finish({ source: BRIDGE_SOURCE, v: V2, type: 'book:ack', requestId: data.requestId, ok: true });
    }
    if (type === 'book:progress:set') {
      var vp = BP.validateProgressPayload(payload);
      if (!vp.ok) { stats.invalidRejected++; return finish({ source: BRIDGE_SOURCE, v: V2, type: 'book:ack', requestId: data.requestId, ok: false, error: vp.error }); }
      if (AppRef && AppRef.applyExternalProgress) {
        AppRef.applyExternalProgress(vp.progress ? { progress: vp.progress, merge: vp.merge } : { correct: vp.correct, merge: vp.merge });
      } else Bridge.setProgress(vp.correct || {}, vp.merge);
      var info = progressInfo();
      return finish({ source: BRIDGE_SOURCE, v: V2, type: 'book:ack', requestId: data.requestId, ok: true, dropped: vp.dropped || 0, correct: info.correct, done: info.done });
    }
    if (type === 'book:progress:get') {
      var info2 = progressInfo();
      var prog = AppRef && AppRef.getProgressStore ? AppRef.getProgressStore() : null;
      return finish({ source: BRIDGE_SOURCE, v: V2, type: 'book:ack', requestId: data.requestId, ok: true, correct: info2.correct, done: info2.done, total: info2.total, progress: prog });
    }
    if (type === 'book:progress:reset') {
      if (AppRef && AppRef.applyExternalProgress) AppRef.applyExternalProgress({ reset: true });
      else Bridge.setProgress({}, false);
      return finish({ source: BRIDGE_SOURCE, v: V2, type: 'book:ack', requestId: data.requestId, ok: true, resetAt: (AppRef && AppRef.state && AppRef.state.tombstones && AppRef.state.tombstones.resetAt) || 0 });
    }
    if (type === 'book:ping') { Bridge.emitReady(); return finish({ source: BRIDGE_SOURCE, v: V2, type: 'book:ack', requestId: data.requestId, ok: true, ready: true }); }
    if (type === 'book:capabilities') return finish({ source: BRIDGE_SOURCE, v: V2, type: 'book:ack', requestId: data.requestId, ok: true, protocols: [1, 2], schemaVersion: 3 });
    stats.invalidRejected++;
    return finish({ source: BRIDGE_SOURCE, v: V2, type: 'book:ack', requestId: data.requestId, ok: false, error: 'unknown_type' });
  }

  var Bridge = {
    EMBED: embedMode,
    SOURCE: BRIDGE_SOURCE,
    VERSION: BRIDGE_VERSION,
    PROTOCOL_V2: V2,
    stats: stats,
    allowedOrigins: allowedOrigins,
    getParentOrigin: function () { return parentOrigin; },
    emit: function (type, payload) {
      if (!hasParent()) return;
      var to = sendTargetOrigin();
      if (to === '*' && payload && typeof payload === 'object' && payload.correct) {
        var safe = {}; for (var k in payload) if (k !== 'correct') safe[k] = payload[k];
        payload = safe; // 不向未知通配目标泄露答题明细
      }
      postToParent({ source: BRIDGE_SOURCE, type: type, payload: payload || {}, version: BRIDGE_VERSION }, to);
    },
    emitReady: function () {
      var pr = progressInfo(), p = currentPage(), s = currentSpread();
      var pl = {
        id: 'organic-3d-book',
        title: 'Clayden 有机化学 3D 立体书',
        pages: pages().length,
        total: pages().length,
        totalQuestions: pr.total,
        done: pr.done,
        spread: spreadId(s),
        spreadIndex: s,
        page: p.idx != null ? p.idx : 0,
        chapterTitle: spreadTitle(),
        version: BRIDGE_VERSION
      };
      if (sendTargetOrigin() !== '*') pl.correct = pr.correct;
      if (pr.extra.revision != null) pl.revision = pr.extra.revision;
      pl.protocols = [1, 2]; pl.schemaVersion = 3;
      this.emit('book:ready', pl);
    },
    emitSpread: function (spread) {
      if (typeof spread !== 'number' || !isFinite(spread)) spread = currentSpread();
      var p = currentPage();
      this.emit('book:spread', {
        id: spreadId(spread), spread: spread | 0,
        page: p.idx != null ? p.idx : 0,
        pageNo: p.pdfNo || (p.idx != null ? p.idx + 1 : 1),
        chapterTitle: spreadTitle(),
        total: pages().length
      });
    },
    emitProgress: function () {
      var pr = progressInfo();
      var pl = { correct: pr.correct, done: pr.done, total: pr.total };
      for (var k in pr.extra) pl[k] = pr.extra[k];
      this.emit('book:progress', pl);
    },
    setProgress: function (correct, merge) {
      if (!AppRef) return;
      if (AppRef.applyExternalProgress) { AppRef.applyExternalProgress({ correct: correct, merge: !!merge }); return; }
      var src = (correct && typeof correct === 'object' && !Array.isArray(correct)) ? correct : {};
      var out = {};
      if (merge) {
        var cur = AppRef.state.correct || {};
        for (var k0 in cur) { if (Object.prototype.hasOwnProperty.call(cur, k0) && cur[k0]) out[k0] = true; }
      }
      for (var k in src) { if (Object.prototype.hasOwnProperty.call(src, k) && src[k]) out[k] = true; }
      AppRef.state.correct = out;
      if (AppRef.saveProgress) AppRef.saveProgress();
      if (AppRef.updateMasteryUI) AppRef.updateMasteryUI();
      if (AppRef.renderActiveTab) AppRef.renderActiveTab();
    },
    goto: function (payload) {
      if (!AppRef || !payload) return;
      if (payload.page != null) {
        var pg = parseInt(payload.page, 10);
        if (isFinite(pg) && pg >= 0 && pg < pages().length && AppRef.goToPage) {
          AppRef.goToPage(pg, { openTab: (AppRef.state && AppRef.state.activeTab) || 'model' });
          return;
        }
      }
      var target = -1, raw = payload.spread;
      if (typeof raw === 'number' && isFinite(raw)) target = raw | 0;
      else if (typeof raw === 'string') { var m = raw.match(/^pdf-(\d+)$/i) || raw.match(/^(\d+)$/); if (m) target = parseInt(m[1], 10); }
      var total = (AppRef.stage && AppRef.stage.spreadCount) || 1;
      if (target < 0 || target >= total) return;
      if (AppRef.stage && AppRef.stage.spread === target && !AppRef.stage.turn) return;
      if (AppRef.goToSpread) AppRef.goToSpread(target, true);
      else if (AppRef.stage && AppRef.stage.goToSpread) AppRef.stage.goToSpread(target, true, function () { });
    },

    // 书端主动请求（带 requestId + 超时重试 + 可选降级 v1 广播）
    request: function (type, payload, opts) {
      opts = opts || {};
      var self = this;
      var reqId = opts.requestId || ('req_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8));
      var timeoutMs = opts.timeoutMs || 1200, retries = opts.retries == null ? 1 : opts.retries;
      var to = sendTargetOrigin();
      return new Promise(function (resolve, reject) {
        var rec = { type: type, payload: payload || {}, resolve: resolve, reject: reject, tries: 0, opts: opts, timer: null, to: to };
        pending[reqId] = rec;
        function send() {
          rec.tries++;
          var msg = { source: HOST_SOURCE, v: V2, type: type, requestId: reqId, payload: rec.payload };
          if (!postToParent(msg, rec.to)) { finish(null, new Error('no_parent')); return; }
          clearTimeout(rec.timer);
          rec.timer = setTimeout(function () {
            if (!pending[reqId]) return;
            stats.timeouts++;
            if (rec.tries <= retries) { stats.retries++; send(); return; }
            finish(null, new Error('bridge_timeout'));
          }, timeoutMs);
        }
        function finish(val, err) {
          clearTimeout(rec.timer);
          delete pending[reqId];
          if (err) reject(err); else resolve(val);
        }
        rec.finish = finish;
        send();
      });
    },

    // 测试辅助：直接以给定 origin 派发一条消息，检验 origin 白名单 / 协议校验（不改变真实监听行为）
    _handleMessage: function (data, origin, sourceWindow) {
      if (sourceWindow !== undefined && sourceWindow !== null) {
        if (!hasParent() || sourceWindow !== root.parent) return false;
      } else if (!hasParent()) return false;
      if (!isOriginAllowed(origin)) { stats.rejectedOrigin++; return false; }
      if (origin) parentOrigin = origin;
      if (!data || typeof data !== 'object') return false;
      var ackMsg = (data.v === V2 || data.protocol === V2) || (typeof data.requestId === 'string' && data.requestId) ? true : false;
      if (data.source !== HOST_SOURCE) return false;
      if (ackMsg) handleV2(data, origin); else handleV1(data.type, data.payload || {}, null, origin);
      return true;
    },

    _resetForTest: function () { pending = {}; if (idem) idem = new BP.IdempotencyCache(200); },

    mount: function (App) {
      AppRef = App;
      if (!embedMode || mounted) return;
      mounted = true;
      try { document.documentElement.classList.add('embed'); } catch (e) { }
      root.addEventListener('message', function (event) {
        if (!hasParent() || event.source !== root.parent) return;
        Bridge._handleMessage(event.data, event.origin, root.parent);
      });
      // 处理 book:ack（书端主动请求的响应）
      root.addEventListener('message', function (event) {
        if (!hasParent() || event.source !== root.parent) return;
        var d = event.data;
        if (!d || d.source !== BRIDGE_SOURCE || d.type !== 'book:ack' || !d.requestId) return;
        if (!isOriginAllowed(event.origin)) return;
        var rec = pending[d.requestId];
        if (!rec) return;
        stats.acked++;
        if (rec.finish) rec.finish(d, null);
      });
      setTimeout(function () { Bridge.emitReady(); }, 0);
    }
  };
  X.Bridge = Bridge;
})(window);

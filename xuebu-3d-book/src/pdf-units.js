/* ============================================================
 * 学补 · 按章预切 PDF 单元渐进加载器（P1-03，ADR-001）
 * ------------------------------------------------------------
 * 背景：Cloudflare Pages 静态托管不支持 HTTP Range（实测返回 200 整片 7.34 MB）。
 * 因此在线版改用「预切小 PDF 单元」（每块约 10–20 页、0.5–1.1 MB，文件名带内容哈希）：
 *   - 首屏只拉当前跨页所在的 1 个单元（约 1 MB，而非 26.59 MiB 全量）；
 *   - 打开后闲时后台预取下 1 个单元（合并请求，最多并发 1 个）；
 *   - 跳到远处页：只拉目标页所在的单元；跨块滚动：已缓存的单元保留最近 N 个 doc 句柄；
 *   - 弱网失败：单元请求指数退避重试 3 次（429/5xx/网络错误）；仍失败则标记 failed，
 *     书页给「点击重试 / 下载整本离线」两个明确入口；
 *   - 存整本离线：把全部单元 + index.html 写入 Cache Storage，断网可读。
 *
 * 纯逻辑可测：fetchImpl / openDocFn / getDocumentFn 均可注入（Node 单元测试无需浏览器）。
 * ============================================================ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.Xuebu = root.Xuebu || {}; root.Xuebu.PDFUnits = factory(); }
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  function PDFUnits(opts) {
    opts = opts || {};
    var raw = (opts.manifest && opts.manifest.units) || [];
    this.totalPages = (opts.manifest && opts.manifest.totalPages) || (raw.length && raw[raw.length - 1].end) || 0;
    this.version = (opts.manifest && opts.manifest.version) || 'pdf-units';
    this.units = raw.map(function (u, i) {
      return { index: i, id: u.id || ('u' + i), file: String(u.file || ''), url: String(u.url || u.file || ''), start: Number(u.start) | 0, end: Number(u.end) | 0, bytes: Number(u.bytes) || 0, sha256: u.sha256 || '' };
    });
    this.fetchImpl = opts.fetchImpl || (typeof fetch === 'function' ? function (u, o) { return fetch(u, o); } : null);
    this.openDocFn = opts.openDocFn || null; // (bytes) => Promise<doc>（必须返回 doc 句柄）
    this.cacheMax = opts.cacheMax || 4;       // 已打开的 PDFDocument 句柄最多保留 4 个
    this.prefetchAhead = opts.prefetchAhead == null ? 1 : opts.prefetchAhead; // 闲时预取下 1 个单元
    this.prefetchIdle = opts.prefetchIdle !== false; // 是否闲时预取后续单元
    this.maxTries = opts.maxTries || 3;
    this.retryBaseMs = opts.retryBaseMs || 260;
    this.docs = new Map();       // unitIndex -> { promise, lastUsed }
    this.failed = {};            // unitIndex -> { error, at, tries }
    this.stat = { requestedBytes: 0, networkFetches: 0, retries: 0, cacheHits: 0, loadedUnits: 0, errors: 0, firstUnitBytes: 0 };
    this._tick = 0;
    this._prefetchTimer = null;
    this._prefetchInFlight = false;
    this.onUnitReady = null;     // (unitIndex) => void
    this.onUnitError = null;     // (unitIndex, err) => void
  }

  PDFUnits.prototype.unitIndexForPage = function (pageIndex0) {
    pageIndex0 = Math.max(0, pageIndex0 | 0);
    for (var i = 0; i < this.units.length; i++) {
      var u = this.units[i];
      if (pageIndex0 >= u.start && pageIndex0 < u.end) return i;
    }
    return -1;
  };

  PDFUnits.prototype._fetchUnitBytes = function (u) {
    var self = this;
    var attempt = function (n) {
      self.stat.networkFetches++;
      return Promise.resolve().then(function () {
        return self.fetchImpl(u.url, { cache: 'force-cache' });
      }).then(function (res) {
        if (!res || !res.ok) {
          var code = res && res.status;
          var retriable = (code == null || code >= 500 || code === 429 || code === 408);
          if (retriable && n < self.maxTries) {
            self.stat.retries++;
            return new Promise(function (r) { setTimeout(r, self.retryBaseMs * Math.pow(3, n - 1)); }).then(function () { return attempt(n + 1); });
          }
          throw new Error('单元 ' + u.file + ' 下载失败 HTTP ' + code);
        }
        return res.arrayBuffer().then(function (ab) {
          self.stat.requestedBytes += ab.byteLength;
          return new Uint8Array(ab);
        });
      }, function (netErr) {
        if (n < self.maxTries) {
          self.stat.retries++;
          return new Promise(function (r) { setTimeout(r, self.retryBaseMs * Math.pow(3, n - 1)); }).then(function () { return attempt(n + 1); });
        }
        throw netErr;
      });
    };
    return attempt(1);
  };

  PDFUnits.prototype._trimDocs = function () {
    var self = this, arr = [];
    this.docs.forEach(function (v, k) { if (!v.failed) arr.push({ k: k, used: v.lastUsed }); });
    if (arr.length <= this.cacheMax) return;
    arr.sort(function (a, b) { return a.used - b.used; });
    while (arr.length > this.cacheMax) {
      var kill = arr.shift().k;
      var entry = self.docs.get(kill);
      self.docs.delete(kill);
      if (entry && entry.promise) {
        entry.promise.then(function (d) { try { if (d && d.cleanup) d.cleanup(); if (d && d.destroy) d.destroy(); } catch (e) { } }, function () { });
      }
    }
  };

  // 加载并打开单元（index）；失败默认不缓存 reject，下次 ensureUnit 会自动重试（或 forceRetry=true）
  PDFUnits.prototype.ensureUnit = function (index) {
    var self = this;
    var u = this.units[index];
    if (!u) return Promise.reject(new Error('单元索引越界 ' + index));
    var ex = this.docs.get(index);
    if (ex && !ex.failed) { ex.lastUsed = ++this._tick; return ex.promise; }
    delete this.failed[index];
    var entry = { lastUsed: ++this._tick, failed: false, promise: null };
    entry.promise = this._fetchUnitBytes(u).then(function (bytes) {
      if (index === entryIndexFirst(self)) self.stat.firstUnitBytes = bytes.byteLength;
      if (!self.openDocFn) throw new Error('openDocFn 未配置');
      return self.openDocFn(bytes, u).then(function (doc) {
        self.stat.loadedUnits++;
        self._trimDocs();
        if (self.onUnitReady) { try { self.onUnitReady(index); } catch (e) { } }
        return doc;
      });
    }).catch(function (err) {
      entry.failed = true;
      self.docs.delete(index);
      self.failed[index] = { error: String(err && err.message || err), at: Date.now() };
      self.stat.errors++;
      if (self.onUnitError) { try { self.onUnitError(index, err); } catch (e) { } }
      throw err;
    });
    this.docs.set(index, entry);
    return entry.promise;
  };
  function entryIndexFirst(self) { return self.units.length ? self.units[0].index : 0; }

  // 获取全书第 pdfPage1（1-based）页面对象的代理：先定位所属单元 → ensureUnit → doc.getPage(localPage1)
  PDFUnits.prototype.getPagePromise = function (pdfPage1, retryOnce) {
    var self = this;
    var zero = pdfPage1 - 1;
    var ui = this.unitIndexForPage(zero);
    if (ui < 0) return Promise.reject(new Error('页码超出 PDF 范围: ' + pdfPage1));
    return this.ensureUnit(ui).then(function (doc) {
      var localPage = zero - self.units[ui].start + 1;
      return doc.getPage(localPage);
    }, function (err) {
      if (retryOnce) return self.getPagePromise(pdfPage1, false);
      throw err;
    });
  };

  // 后台闲时预取下 prefetchAhead 个相邻单元（每次最多一个并发，绝不与首屏抢带宽）
  PDFUnits.prototype.schedulePrefetch = function (centerPage0) {
    var self = this;
    if (!this.prefetchIdle || !this.fetchImpl) return;
    var base = centerPage0 != null ? centerPage0 : (this.units[0] ? this.units[0].start : 0);
    if (this._prefetchTimer) clearTimeout(this._prefetchTimer);
    var run = function () {
      self._prefetchTimer = null;
      if (self._prefetchInFlight) { self._prefetchTimer = setTimeout(run, 1500); return; }
      var ui = self.unitIndexForPage(base);
      var candidates = [];
      for (var k = 1; k <= self.prefetchAhead; k++) {
        if (ui + k < self.units.length) candidates.push(ui + k);
        if (ui - k >= 0 && k === 1) candidates.push(ui - k);
      }
      var next = null;
      for (var i = 0; i < candidates.length; i++) {
        var c = candidates[i];
        var e = self.docs.get(c);
        if (!e) { next = c; break; }
      }
      if (next == null) return;
      self._prefetchInFlight = true;
      self.ensureUnit(next).catch(function () { }).then(function () {
        self._prefetchInFlight = false;
        // 继续按中心页找下一个未加载单元，但拉长间隔（每 2.5s 最多预取 1 块）
        self._prefetchTimer = setTimeout(run, 2500);
      });
    };
    this._prefetchTimer = setTimeout(run, 600);
  };

  PDFUnits.prototype.getStats = function () {
    var total = this.units.reduce(function (s, u) { return s + u.bytes; }, 0);
    return {
      units: this.units.length, totalPages: this.totalPages, totalBytes: total,
      requestedBytes: this.stat.requestedBytes, mbDownloaded: +(this.stat.requestedBytes / 1048576).toFixed(3),
      pctOfBook: total ? +(this.stat.requestedBytes / total * 100).toFixed(2) : 0,
      networkFetches: this.stat.networkFetches, retries: this.stat.retries,
      loadedUnits: this.stat.loadedUnits, loadedDocHandles: this.docs.size, errors: this.stat.errors,
      failedUnits: Object.keys(this.failed).map(function (k) { return Number(k); })
    };
  };

  return PDFUnits;
});

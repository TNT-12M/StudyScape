/* ============================================================
 * 学补 · PDF 分片 Range 传输层（P1-03 首屏渐进加载）
 * ------------------------------------------------------------
 * 在线版把 26.59 MiB 的 PDF 切成若干同源分片（每片 < 25 MiB Pages 上限）。
 * 本模块把分片拼成一个「虚拟连续文件」，按字节区间向服务器发 HTTP Range
 * 请求，供 PDF.js 的 PDFDataRangeTransport 渐进读取：首屏只拉 xref 与
 * 首页所需的几十 KB~MB 字节，不再先下完 26.59 MiB 才开始渲染。
 *
 * 兼容：
 *  - 服务器支持 Range（206）→ 按需局部拉取，片段缓存在内存避免重复请求；
 *  - 服务器忽略 Range（200 整片）→ 自动缓存整片并切片；
 *  - 离线单文件 / 旧构建没有 __PDF_PARTS_INFO__ → 不走本模块（pdfbook.js 回退全量）。
 * Node 下可 require 做纯单元测试（注入 fetchImpl）。
 * ============================================================ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.Xuebu = root.Xuebu || {}; root.Xuebu.PDFRangeLoader = factory(); }
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  var DEFAULT_CHUNK = 64 * 1024;

  function RangeLoader(opts) {
    opts = opts || {};
    var raw = opts.parts || [];
    this.parts = [];
    for (var i = 0; i < raw.length; i++) {
      var p = raw[i] || {};
      var url = p.url || p.u || p.name || '';
      var bytes = Number(p.bytes != null ? p.bytes : p.b);
      var offset = Number(p.offset != null ? p.offset : p.o);
      if (!url || !(bytes > 0) || !isFinite(offset) || offset < 0) continue;
      this.parts.push({ index: this.parts.length, url: String(url), bytes: bytes, offset: offset });
    }
    // 分片必须首尾相接才能组成一个连续虚拟文件
    this.parts.sort(function (a, b) { return a.offset - b.offset; });
    for (var k = 0; k < this.parts.length; k++) {
      if (this.parts[k].offset !== (k ? this.parts[k - 1].offset + this.parts[k - 1].bytes : 0)) {
        this.parts = [];
        break;
      }
      this.parts[k].index = k;
    }
    this.total = 0;
    for (var n = 0; n < this.parts.length; n++) this.total += this.parts[n].bytes;
    this.fetchImpl = opts.fetchImpl || (typeof fetch === 'function' ? function (u, o) { return fetch(u, o); } : null);
    this.onStat = opts.onStat || null;
    this.fetched = {};   // 整片（Uint8Array）—— 200 回退或 preloadAll 后
    this.pieces = {};    // 局部片段 [{start,end,data}]
    this.inflight = {};
    this.stats = { netBytes: 0, rangeRequests: 0, fullDownloads: 0, cacheHits: 0, requests: 0, errors: 0, preloads: 0 };
    this._report();
  }

  RangeLoader.prototype._report = function () {
    if (this.onStat) { try { this.onStat(this.stats); } catch (e) { } }
  };

  // 在已取回的局部片段里找覆盖 [from, to) 的连续数据
  function findCover(list, from, to) {
    if (!list || !list.length) return null;
    var cover = [], i;
    for (i = 0; i < list.length; i++) cover.push([list[i].start, list[i].end]);
    cover.sort(function (a, b) { return a[0] - b[0]; });
    var cur = from, ok = false;
    for (i = 0; i < cover.length; i++) {
      if (cover[i][1] <= cur) continue;
      if (cover[i][0] > cur) break;
      if (cover[i][1] >= to) { ok = true; break; }
      cur = cover[i][1];
    }
    if (!ok) return null;
    var out = new Uint8Array(to - from), pos = from;
    while (pos < to) {
      var found = null;
      for (var j = 0; j < list.length; j++) { if (list[j].start <= pos && list[j].end > pos) { found = list[j]; break; } }
      if (!found) return null;
      var take = Math.min(found.end, to) - pos;
      out.set(found.data.subarray(pos - found.start, pos - found.start + take), pos - from);
      pos += take;
    }
    return out;
  }

  // 取单个分片内的 [from, to)（局部坐标）
  RangeLoader.prototype._fetchSlice = function (part, from, to) {
    var self = this;
    if (this.fetched[part.index]) { this.stats.cacheHits++; return Promise.resolve(this.fetched[part.index].subarray(from, to)); }
    var hit = findCover(this.pieces[part.index], from, to);
    if (hit) { this.stats.cacheHits++; return Promise.resolve(hit); }
    var key = part.index + ':' + from + '-' + to;
    if (this.inflight[key]) return this.inflight[key];
    if (!this.fetchImpl) return Promise.reject(new Error('fetch 不可用'));
    var maxTries = self.maxTries || 3;
    var attempt = function (n) {
      return Promise.resolve().then(function () {
        self.stats.requests++;
        return self.fetchImpl(part.url, { headers: { Range: 'bytes=' + from + '-' + (to - 1) }, cache: 'no-store' });
      }).then(function (resp) {
        if (!resp || !resp.ok) {
          var code = resp && resp.status;
          var retriable = code == null || code >= 500 || code === 429 || code === 408;
          if (retriable && n < maxTries) { self.stats.retries = (self.stats.retries || 0) + 1; return new Promise(function (r) { setTimeout(r, 250 * Math.pow(3, n - 1)); }).then(function () { return attempt(n + 1); }); }
          throw new Error('分片请求失败 HTTP ' + code);
        }
        return resp; // 交给下面的 206/200 处理
      });
    };
    var p = new Promise(function (resolve, reject) {
      attempt(1).then(function (resp) {
        if (resp.status === 206) {
          return resp.arrayBuffer().then(function (ab) {
            var data = new Uint8Array(ab);
            self.stats.rangeRequests++; self.stats.netBytes += data.byteLength;
            var start = from;
            try {
              var cr = (resp.headers && (resp.headers.get('Content-Range') || resp.headers.get('content-range'))) || '';
              var m = /bytes\s+(\d+)-(\d+)\/(\d+|\*)/i.exec(cr);
              if (m) start = parseInt(m[1], 10);
            } catch (e) { }
            if (start !== from) {
              // 只接受严格从 from 开始的片段；起点不一致时按实际起点保存并复查
              (self.pieces[part.index] = self.pieces[part.index] || []).push({ start: start, end: start + data.byteLength, data: data });
              self._report();
              return self._fetchSlice(part, from, to);
            }
            if (data.byteLength < to - from) throw new Error('Range 响应短于请求: ' + data.byteLength + ' < ' + (to - from));
            (self.pieces[part.index] = self.pieces[part.index] || []).push({ start: start, end: start + data.byteLength, data: data });
            self._report();
            return data.subarray(0, to - from);
          });
        }
        // 200：服务器忽略 Range 或要求整片
        return resp.arrayBuffer().then(function (ab) {
          var data = new Uint8Array(ab);
          self.stats.fullDownloads++; self.stats.netBytes += data.byteLength;
          self.fetched[part.index] = data;
          self._report();
          return data.subarray(from, Math.min(to, data.byteLength));
        });
      }).then(resolve, function (err) { self.stats.errors++; self._report(); reject(err); });
    });
    this.inflight[key] = p;
    p.then(function () { delete self.inflight[key]; }, function () { delete self.inflight[key]; });
    return p;
  };

  // 公共：取虚拟文件的 [begin, end)（end 不含）
  RangeLoader.prototype.fetchRange = function (begin, end) {
    var self = this;
    begin = Math.max(0, Math.floor(begin)); end = Math.min(this.total, Math.floor(end));
    if (!(end > begin)) return Promise.resolve(new Uint8Array(0));
    var jobs = [];
    for (var i = 0; i < this.parts.length; i++) {
      var pt = this.parts[i];
      var s = Math.max(begin, pt.offset), e = Math.min(end, pt.offset + pt.bytes);
      if (e > s) jobs.push({ part: pt, from: s - pt.offset, to: e - pt.offset });
    }
    return Promise.all(jobs.map(function (j) { return self._fetchSlice(j.part, j.from, j.to); })).then(function (chunks) {
      var out = new Uint8Array(end - begin), off = 0;
      for (var k = 0; k < chunks.length; k++) { out.set(chunks[k], off); off += chunks[k].byteLength; }
      if (off !== end - begin) throw new Error('Range 拼接长度不符: ' + off + ' != ' + (end - begin));
      return out;
    });
  };

  // 顺序拉取全部整片（供「保存整本离线」/preloadAll；若已取过整片则跳过；单分片失败自动重试）
  RangeLoader.prototype.preloadAll = function (onProgress) {
    var self = this, chain = Promise.resolve(), done = 0;
    this.parts.forEach(function (part, idx) {
      chain = chain.then(function () {
        if (self.fetched[idx]) { done += part.bytes; if (onProgress) onProgress(done, self.total, idx); return null; }
        var tryGet = function (n) {
          self.stats.requests++;
          return Promise.resolve().then(function () {
            return self.fetchImpl(part.url, { cache: 'force-cache' });
          }).then(function (resp) {
            if (!resp || !resp.ok) {
              var code = resp && resp.status;
              if ((code == null || code >= 500 || code === 429 || code === 408) && n < (self.maxTries || 3)) {
                self.stats.retries = (self.stats.retries || 0) + 1;
                return new Promise(function (r) { setTimeout(r, 300 * Math.pow(3, n - 1)); }).then(function () { return tryGet(n + 1); });
              }
              throw new Error('分片预取失败 HTTP ' + code);
            }
            return resp.arrayBuffer();
          });
        };
        return tryGet(1).then(function (ab) {
          self.fetched[idx] = new Uint8Array(ab);
          self.stats.netBytes += ab.byteLength; self.stats.preloads++;
          done += part.bytes;
          self._report();
          if (onProgress) onProgress(done, self.total, idx);
        });
      });
    });
    return chain.then(function () { return true; });
  };

  // 释放 preloadAll 占用的内存（已存入 Cache Storage 后调用）
  RangeLoader.prototype.releaseMemory = function () { this.fetched = {}; this.pieces = {}; this.inflight = {}; return this; };

  // 创建 PDF.js PDFDataRangeTransport 子类实例（必须是真实子类：api.js 用 instanceof 判定）
  RangeLoader.prototype.createTransport = function (pdfjsLib) {
    var loader = this, Base = pdfjsLib && pdfjsLib.PDFDataRangeTransport;
    if (!Base) throw new Error('PDFDataRangeTransport 不可用');
    function ShardTransport() {
      var inst = Reflect.construct(Base, [loader.total, null], ShardTransport);
      inst.__loader = loader;
      return inst;
    }
    ShardTransport.prototype = Object.create(Base.prototype);
    ShardTransport.prototype.constructor = ShardTransport;
    ShardTransport.prototype.requestDataRange = function (begin, end) {
      var self = this;
      loader.fetchRange(begin, end).then(function (data) {
        self.onDataRange(begin, data);
      }).catch(function (err) {
        loader.stats.errors++;
        try { console.warn('[xuebu] PDF range 请求失败', begin, end, err && err.message || err); } catch (e) { }
        if (typeof self.onDataProgress === 'function') { try { self.onDataProgress(0, 0); } catch (e2) { } }
      });
    };
    ShardTransport.prototype.requestAllData = function () {
      var self = this;
      loader.preloadAll().then(function () {
        var pos = 0;
        (function pump() {
          if (pos >= loader.total) { try { if (self.onDataProgressiveDone) self.onDataProgressiveDone(); } catch (e) { } return; }
          var b = pos, e = Math.min(loader.total, pos + DEFAULT_CHUNK);
          loader.fetchRange(b, e).then(function (data) { self.onDataRange(b, data); pos = e; pump(); });
        })();
      });
    };
    return new ShardTransport();
  };

  RangeLoader.prototype.getStats = function () {
    return {
      total: this.total, netBytes: this.stats.netBytes, requests: this.stats.requests,
      rangeRequests: this.stats.rangeRequests, fullDownloads: this.stats.fullDownloads,
      cacheHits: this.stats.cacheHits, errors: this.stats.errors, preloads: this.stats.preloads,
      retries: this.stats.retries || 0,
      ratio: this.total ? +(this.stats.netBytes / this.total * 100).toFixed(2) : 0
    };
  };
  RangeLoader.current = null;
  return RangeLoader;
});

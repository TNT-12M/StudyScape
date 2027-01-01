/* ============================================================
 * 学补 · 离线缓存管理（P1-03 Service Worker + 「保存整本离线」）
 * - register(): https 或 localhost 下注册 ./sw.js（嵌入 iframe 不注册，避免污染宿主域）
 * - saveAll(onProgress): 把 index.html/version.json/worker/4 个 PDF 分片整文件写入 Cache Storage
 * - clearSaved(): 删除当前版本缓存
 * - isSaved(): 检查当前版本缓存是否完整
 * 所有失败都静默降级（不影响在线/离线单文件阅读）。
 * ============================================================ */
(function (root) {
  var X = root.Xuebu = root.Xuebu || {};
  var Offline = {
    supported: false,
    embed: false,
    _registering: false,
    init: function () {
      try {
        var proto = root.location.protocol, host = root.location.hostname;
        this.supported = !!(root.navigator && 'serviceWorker' in root.navigator && root.caches) &&
          (proto === 'https:' || host === 'localhost' || host === '127.0.0.1');
        this.embed = /^(1|true|yes|on)$/i.test(String(new URLSearchParams(root.location.search).get('embed') || ''));
      } catch (e) { this.supported = false; }
      return this;
    },
    cacheName: function () {
      if (root.__SW_CACHE_NAME__) return String(root.__SW_CACHE_NAME__);
      var b = root.__XUEBU_BUILD__ || {};
      return 'xuebu-sw-' + (b.version || '0') + '-' + (b.builtAt || '').replace(/[^0-9]/g, '').slice(0, 10);
    },
    assetList: function () {
      var out = ['', 'index.html', 'version.json'];
      if (root.__PDF_WORKER_SRC__) out.push(root.__PDF_WORKER_SRC__);
      if (root.__META_URL__) out.push(root.__META_URL__);
      if (root.__STRUCT_URL__) out.push(root.__STRUCT_URL__);
      // 外置 defer 脚本（vendor/app）：断网重开必需
      Array.prototype.forEach.call(document.querySelectorAll('script[src]'), function (s) {
        var u = s.getAttribute('src'); if (u && out.indexOf(u) < 0) out.push(u);
      });
      if (root.__PDF_UNITS__ && root.__PDF_UNITS__.units && root.__PDF_UNITS__.units.length) {
        out.push('units.json');
        root.__PDF_UNITS__.units.forEach(function (u) { out.push(u.url || u.file); });
      } else {
        var parts = root.__PDF_PARTS_INFO__;
        if (parts && parts.length) parts.forEach(function (p) { out.push(p.url || p.u || p.name); });
        else if (root.__PDF_PARTS__) root.__PDF_PARTS__.forEach(function (u) { out.push(u); });
      }
      return out;
    },
    register: function () {
      var self = this;
      if (!self.supported || self.embed) return;
      if (!('serviceWorker' in root.navigator)) return;
      if (self._registering) return; self._registering = true;
      try {
        root.navigator.serviceWorker.register('./sw.js').then(function () { self._registering = false; }).catch(function (e) { self._registering = false; try { console.warn('[offline] Service Worker 注册失败（不影响阅读）', e && e.message || e); } catch (e2) { } });
      } catch (e) { self._registering = false; }
    },
    _url: function (u) { try { return new root.URL(u, root.location.href).href; } catch (e) { return u; } },
    isSaved: function () {
      var self = this;
      if (!root.caches) return Promise.resolve(false);
      var name = self.cacheName(), list = self.assetList();
      return root.caches.open(name).then(function (cache) {
        return Promise.all(list.map(function (u) { return cache.match(self._url(u), { ignoreSearch: true }).then(function (r) { return !!r; }); }));
      }).then(function (arr) { return arr.length === list.length && arr.every(Boolean); }).catch(function () { return false; });
    },
    savedBytes: function () {
      var self = this;
      if (!root.caches) return Promise.resolve(0);
      return root.caches.open(self.cacheName()).then(function (cache) {
        var list = self.assetList();
        return Promise.all(list.map(function (u) { return cache.match(self._url(u), { ignoreSearch: true }); })).then(function (res) {
          return res.reduce(function (n, r) { return n + (r ? 1 : 0); }, 0);
        });
      }).catch(function () { return 0; });
    },
    saveAll: function (onProgress) {
      var self = this;
      if (!root.caches) return Promise.reject(new Error('浏览器不支持 Cache Storage'));
      if (root.__PDF_B64__) return Promise.resolve({ inline: true });
      var name = self.cacheName(), list = self.assetList();
      var total = list.length, done = 0, bytes = 0;
      return root.caches.open(name).then(function (cache) {
        var chain = Promise.resolve();
        list.forEach(function (u, i) {
          chain = chain.then(function () {
            var abs = self._url(u);
            return cache.match(abs, { ignoreSearch: true }).then(function (hit) {
              if (hit) { done++; if (onProgress) onProgress(done, total, u); return null; }
              return fetch(abs, { cache: 'force-cache' }).then(function (res) {
                if (!res || (!res.ok && res.status !== 206)) throw new Error('下载失败 ' + (res && res.status) + '：' + u);
                bytes += Number(res.headers.get('Content-Length') || 0);
                return cache.put(abs, res).then(function () { done++; if (onProgress) onProgress(done, total, u); });
              });
            });
          });
        });
        return chain.then(function () { return { inline: false, done: done, total: total, bytes: bytes, cacheName: name }; });
      });
    },
    clearSaved: function () {
      var name = this.cacheName();
      if (!root.caches) return Promise.resolve(false);
      return root.caches.delete(name).catch(function () { return false; });
    }
  };
  Offline.init();
  X.Offline = Offline;
  root.addEventListener('load', function () { setTimeout(function () { Offline.register(); }, 1400); });
})(window);

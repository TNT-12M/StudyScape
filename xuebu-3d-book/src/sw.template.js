/* 学补 · Service Worker（构建时由 scripts/build.mjs 替换 __SW_VERSION__ / __SW_ASSETS__）
 * 策略：
 *  - 导航/index.html：network-first（拿新版 HTML；离线回退缓存）
 *  - /assets/* 整文件（无 Range）：cache-first（内容哈希 immutable）
 *  - /assets/* 带 Range 请求：若已缓存整片则本地切出 206；否则直通网络（206 不进 Cache Storage）
 *  - version.json / sw.js：不拦截
 */
var SW_VERSION = '__SW_VERSION__';
var SW_CACHE = 'xuebu-sw-' + SW_VERSION;
var SW_SCOPE = self.registration.scope;
function swAbs(p) { return new URL(p, SW_SCOPE).href; }
var SW_SHELL = ['', 'index.html'].map(swAbs);
var SW_ASSETS = '__SW_ASSETS__';

self.addEventListener('install', function (e) {
  self.skipWaiting();
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k.indexOf('xuebu-sw-') === 0 && k !== SW_CACHE; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;
  var path = url.pathname;
  if (/\/version\.json$/.test(path) || /\/sw\.js$/.test(path)) return;
  var range = req.headers.get('range');
  if (range) { event.respondWith(serveRange(req, url, range)); return; }
  if (/\/(index\.html)?$/.test(path) || req.mode === 'navigate') { event.respondWith(networkFirst(req, url)); return; }
  if (/\/(assets|units)\//.test(path)) { event.respondWith(cacheFirst(req, url)); return; }
  event.respondWith(networkFirst(req, url));
});

function networkFirst(req, url) {
  return caches.open(SW_CACHE).then(function (cache) {
    var net = fetch(req).then(function (res) {
      if (res && res.status === 200) { try { cache.put(req, res.clone()); } catch (e) { } }
      return res;
    }).catch(function () {
      return cache.match(req, { ignoreSearch: true }).then(function (hit) {
        if (hit) return hit;
        return cache.match(swAbs('index.html')).then(function (h2) { return h2 || cache.match(swAbs('')); }).then(function (h3) {
          return h3 || new Response('offline', { status: 503, headers: { 'Content-Type': 'text/plain' } });
        });
      });
    });
    return net;
  });
}

function cacheFirst(req, url) {
  return caches.open(SW_CACHE).then(function (cache) {
    return cache.match(url.origin + url.pathname, { ignoreSearch: true }).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res && res.status === 200) { try { cache.put(url.origin + url.pathname, res.clone()); } catch (e) { } }
        return res;
      });
    });
  });
}

function serveRange(req, url, range) {
  return caches.open(SW_CACHE).then(function (cache) {
    return cache.match(url.origin + url.pathname, { ignoreSearch: true }).then(function (hit) {
      if (!hit) return fetch(req);
      return hit.arrayBuffer().then(function (buf) {
        var total = buf.byteLength;
        var m = /^bytes=(\d+)-(\d*)$/.exec(String(range).trim());
        if (!m) return fetch(req);
        var start = parseInt(m[1], 10);
        var end = m[2] ? Math.min(parseInt(m[2], 10), total - 1) : total - 1;
        if (!(start >= 0) || start > end || start >= total) return new Response('', { status: 416, headers: { 'Content-Range': 'bytes */' + total } });
        var slice = buf.slice(start, end + 1);
        return new Response(slice, { status: 206, statusText: 'Partial Content', headers: {
          'Content-Type': hit.headers.get('Content-Type') || 'application/octet-stream',
          'Content-Range': 'bytes ' + start + '-' + end + '/' + total,
          'Content-Length': String(slice.byteLength),
          'Accept-Ranges': 'bytes',
          'Cache-Control': 'no-store'
        } });
      });
    });
  });
}

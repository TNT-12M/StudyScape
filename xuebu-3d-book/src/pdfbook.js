/* ============================================================
 * 学补 · Clayden《有机化学》全书模式（1298 页）
 * - 内嵌 PDF.js 矢量渲染原书页（1:1 保留排版/字体/公式）
 * - 页面元数据、内链、关键词热区、随堂检测（gzip+pako 离线解码）
 * - 从教材矢量键线重建的 3D 分子骨架（按需实例化 / LRU 缓存）
 * - 图谱联动、教材出处索引、章节目录检索、页码直达
 * ============================================================ */
(function (root) {
  var X = root.Xuebu = root.Xuebu || {};
  if (!X.DATA) return;
  var D = X.DATA;

  // ---------- 基础工具 ----------
  function b64ToBytes(b64) {
    var bin = atob(b64), len = bin.length, bytes = new Uint8Array(len);
    for (var i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }
  function nowPerf() { return (root.performance && root.performance.now) ? root.performance.now() : Date.now(); }
  function fetchArrayBufferShared(url, opts) {
    var B = root.__SHARED_BUFS__ || (root.__SHARED_BUFS__ = {});
    if (B[url]) return B[url];
    var p = (B[url] ? Promise.resolve() : Promise.resolve().then(function () { return fetch(url, opts || { cache: 'force-cache' }); }).then(function (r) {
      if (!r || !r.ok) { var err = new Error('HTTP ' + (r && r.status)); err.status = r && r.status; throw err; }
      return r.arrayBuffer();
    }));
    B[url] = p;
    p.catch(function () { if (B[url] === p) delete B[url]; });
    return p;
  }
  // 读取 gzip JSON：优先内联（离线单文件），否则 fetch 外置静态文件（在线版 HTML 瘦身，见 ADR-002）
  function loadGzJson(inlineB64, extUrl) {
    if (inlineB64) return Promise.resolve(ungzFromB64(inlineB64));
    if (!extUrl) return Promise.reject(new Error('缺少数据源'));
    return fetchArrayBufferShared(extUrl, { cache: 'force-cache' }).then(function (ab) {
      var bytes = ab instanceof Uint8Array ? ab : new Uint8Array(ab);
      var raw = pako.ungzip(bytes);
      return JSON.parse(new TextDecoder('utf-8').decode(raw));
    });
  }
  function ungzFromB64(b64) {
    var raw = pako.ungzip(b64ToBytes(b64));
    return JSON.parse(new TextDecoder('utf-8').decode(raw));
  }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function pad(n, w) { n = String(n); while (n.length < (w || 2)) n = '0' + n; return n; }
  function subDigits(s) { return String(s || '').replace(/([A-Z])(\d+)/g, function (_, ch, ds) { var mp = { 0: '₀', 1: '₁', 2: '₂', 3: '₃', 4: '₄', 5: '₅', 6: '₆', 7: '₇', 8: '₈', 9: '₉' }; return ch + ds.split('').map(function (d) { return mp[d] || d; }).join(''); }); }
  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  // ---------- PDF 字节加载（离线内嵌 / 在线同源分片） ----------
  function loadPdfBytes() {
    if (root.__PDF_B64__) return Promise.resolve(b64ToBytes(root.__PDF_B64__));
    var parts = root.__PDF_PARTS__;
    if (parts && parts.length) {
      return Promise.all(parts.map(function (u) {
        return fetch(u, { cache: 'force-cache' }).then(function (r) { if (!r.ok) throw new Error('PDF 分片加载失败 ' + r.status); return r.arrayBuffer(); });
      })).then(function (bufs) {
        var total = 0; bufs.forEach(function (b) { total += b.byteLength; });
        var out = new Uint8Array(total), off = 0;
        bufs.forEach(function (b) { out.set(new Uint8Array(b), off); off += b.byteLength; });
        return out;
      });
    }
    return Promise.reject(new Error('未找到内嵌 PDF 数据'));
  }

  // 配置 PDF.js worker：在线版用独立静态 worker 文件；http(s) 单文件用内联源 Blob；file:// 退回主线程
  function setupPdfWorker(pdfjsLib) {
    var useWorker = false;
    try {
      if (root.__PDF_WORKER_SRC__) {
        pdfjsLib.GlobalWorkerOptions.workerSrc = root.__PDF_WORKER_SRC__;
        useWorker = true;
      } else if (root.location && root.location.protocol !== 'file:' && root.Worker) {
        var wel = document.getElementById('pdfjs-worker-source');
        if (wel && wel.textContent) {
          var wurl = URL.createObjectURL(new Blob([wel.textContent], { type: 'application/javascript' }));
          pdfjsLib.GlobalWorkerOptions.workerSrc = wurl;
          useWorker = true;
        }
      }
    } catch (e) { useWorker = false; }
    return useWorker;
  }

  // 带重试的分片全量下载（弱网/5xx/429 自动指数退避重试，默认每片 3 次）
  function fetchShardWithRetry(url, maxTries) {
    maxTries = maxTries || 3;
    var attempt = function (n) {
      return fetch(url, { cache: 'force-cache' }).then(function (r) {
        if (!r.ok) {
          if ((r.status >= 500 || r.status === 429 || r.status === 408) && n < maxTries) {
            return new Promise(function (res) { setTimeout(res, 300 * Math.pow(3, n - 1)); }).then(function () { return attempt(n + 1); });
          }
          throw new Error('PDF 分片加载失败 HTTP ' + r.status + ' (' + url + ')');
        }
        return r.arrayBuffer();
      }, function (netErr) {
        if (n < maxTries) return new Promise(function (res) { setTimeout(res, 300 * Math.pow(3, n - 1)); }).then(function () { return attempt(n + 1); });
        throw netErr;
      });
    };
    return attempt(1);
  }

  // 加载 PDF 文档：
  //  1) 在线分片 + PDFDataRangeTransport → 渐进 Range（首屏只拉需要的字节，P1-03）；失败自动回退全量
  //  2) 离线单文件 __PDF_B64__ → data 内联
  //  3) 其它 / Range 失败 → 全量分片拼接（带重试）
  function loadPdfDocument() {
    if (!root.pdfjsLib) return Promise.reject(new Error('PDF.js 库未加载'));
    var useWorker = setupPdfWorker(root.pdfjsLib);
    D.pdfParseMode = useWorker ? 'worker' : 'main';
    var opts = { verbosity: 0 };
    if (!useWorker) opts.disableWorker = true;
    var modeOverride = '';
    try { modeOverride = String(new URLSearchParams(root.location.search).get('pdfmode') || ''); } catch (e) { }
    if (root.__PDF_B64__) {
      D.pdfLoadMode = 'inline';
      opts.data = b64ToBytes(root.__PDF_B64__);
      return root.pdfjsLib.getDocument(opts).promise;
    }
    // 主力在线渐进通道：按章对齐预切的小 PDF 单元（每块约 0.6–1.9 MB），首屏只下当前跨页所在块
    if (root.__PDF_UNITS__ && root.__PDF_UNITS__.units && root.__PDF_UNITS__.units.length && X.PDFUnits && modeOverride !== 'full' && modeOverride !== 'range') {
      D.pdfLoadMode = 'units';
      var unitsLoader = new X.PDFUnits({
        manifest: root.__PDF_UNITS__,
        cacheMax: 2,
        prefetchAhead: 1,
        fetchImpl: function (url, o) {
          return fetchArrayBufferShared(url, o).then(function (ab) {
            return { ok: true, status: 200, arrayBuffer: function () { return Promise.resolve(ab); } };
          });
        },
        openDocFn: function (bytes) {
          var uopts = { data: bytes, verbosity: 0 };
          if (!useWorker) uopts.disableWorker = true;
          return root.pdfjsLib.getDocument(uopts).promise;
        }
      });
      D.pdfUnitsLoader = unitsLoader;
      X.PDFUnits.current = unitsLoader;
      var adapterDoc = {
        numPages: D.pages.length || unitsLoader.totalPages,
        getPage: function (pdfPage1) { return unitsLoader.getPagePromise(pdfPage1, true); },
        __isUnitsAdapter: true
      };
      unitsLoader._adapterDoc = adapterDoc;
      var s0u = D.startSpread || 15, firstIdx = Math.max(0, Math.min(D.pages.length - 1, 2 * s0u));
      return unitsLoader.ensureUnit(unitsLoader.unitIndexForPage(firstIdx)).then(function () { return adapterDoc; });
    }
    var loadFull = function (reason) {
      D.pdfLoadMode = reason ? 'full-fallback' : 'full';
      if (reason) { try { D.pdfFallbackReason = String(reason && reason.message || reason); } catch (e) { } }
      var parts = root.__PDF_PARTS__ || [];
      return Promise.all(parts.map(function (u) { return fetchShardWithRetry(u, 3); })).then(function (bufs) {
        var total = 0; bufs.forEach(function (b) { total += b.byteLength; });
        var out = new Uint8Array(total), off = 0;
        bufs.forEach(function (b) { out.set(new Uint8Array(b), off); off += b.byteLength; });
        opts.data = out;
        return root.pdfjsLib.getDocument(opts).promise;
      });
    };
    if (root.__PDF_PARTS_INFO__ && root.__PDF_PARTS_INFO__.length && X.PDFRangeLoader && root.pdfjsLib.PDFDataRangeTransport && !D._forceFullPdf && modeOverride !== 'full') {
      try {
        var loader = new X.PDFRangeLoader({ parts: root.__PDF_PARTS_INFO__ });
        var transport = loader.createTransport(root.pdfjsLib);
        X.PDFRangeLoader.current = loader;
        D.pdfLoader = loader; D.pdfLoadMode = 'range';
        var ropts = { range: transport, disableAutoFetch: true, disableStream: true, rangeChunkSize: 65536, verbosity: 0 };
        if (!useWorker) ropts.disableWorker = true;
        return root.pdfjsLib.getDocument(ropts).promise.then(function (doc) {
          if (loader.stats.errors > 0) {
            // 关键首屏数据在重试后仍缺字节时，onDataRange 未满足会导致 getDocument 失败或后续页面读失败；
            // 若已经出现 Range 传输错误且已收数据过少，回退全量以保证完整性
            if (!doc || loader.stats.rangeRequests === 0 && loader.stats.fullDownloads === 0) return loadFull('Range 未收到有效数据');
          }
          return doc;
        }, function (err) {
          return loadFull('Range 通道失败：' + (err && err.message || err));
        });
      } catch (e) { return loadFull('Range 初始化异常：' + (e && e.message || e)); }
    }
    return loadFull(null);
  }

  var CW = 1100, CH = 1572;
  // 内存感知渲染档位（P1-03）：deviceMemory / hardwareConcurrency / 窄屏 / reduced-motion
  // low：极低端（≤2GB 或 ≤2 核）→ 1.25× 超采样、LRU 2；mid：手机窄屏/≤4GB → 1.6×、4；high：桌面 → 2×、6
  function detectRenderProfile() {
    var nav = root.navigator || {};
    var mem = Number(nav.deviceMemory) || 0;
    var cores = Number(nav.hardwareConcurrency) || 0;
    var narrow = !!(root.innerWidth && root.innerWidth < 860);
    var reduce = false; try { reduce = !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { }
    var level = 'high';
    if ((mem && mem <= 2) || (cores && cores <= 2)) level = 'low';
    else if (narrow || (mem && mem <= 4)) level = 'mid';
    if (reduce && level === 'high') level = 'mid';
    return {
      level: level, res: level === 'low' ? 1.25 : (level === 'mid' ? 1.6 : 2),
      rawMax: level === 'low' ? 2 : (level === 'mid' ? 4 : 6), memory: mem, cores: cores, narrow: narrow, reduce: reduce
    };
  }
  var RENDER_PROFILE = detectRenderProfile();
  var RES = RENDER_PROFILE.res;
  if (X.PageRenderer) { X.PageRenderer.CW = CW; X.PageRenderer.CH = CH; X.PageRenderer.RES = RES; }
  var RAW_MAX = RENDER_PROFILE.rawMax;
  D.renderProfile = RENDER_PROFILE;

  function isCleanStruct(s) {
    if (!s || !s.a || !s.b) return false;
    var a = s.a, b = s.b;
    if (a.length < 3 || a.length > 28 || b.length < 2) return false;
    var maxv = { C: 4, N: 4, O: 2, S: 6, P: 5, Si: 4, B: 3, F: 1, Cl: 1, Br: 1, I: 1, Li: 1, Na: 1, K: 1, Mg: 2, Cu: 2, Zn: 2, Fe: 3 };
    var sumo = [], adj = [], i;
    for (i = 0; i < a.length; i++) { sumo.push(0); adj.push([]); }
    for (i = 0; i < b.length; i++) { var x = b[i][0], y = b[i][1], o = b[i][2]; if (x >= a.length || y >= a.length) return false; sumo[x] += o; sumo[y] += o; adj[x].push(y); adj[y].push(x); }
    var cnt = {}, hal = 0, hasHet = false, heavy = 0;
    for (i = 0; i < a.length; i++) {
      var el = a[i][0]; if (!Object.prototype.hasOwnProperty.call(maxv, el)) return false;
      if (sumo[i] > maxv[el] + 0.01) return false;
      cnt[el] = (cnt[el] || 0) + 1;
      if (el === 'F' || el === 'Cl' || el === 'Br' || el === 'I') hal++;
      if (el !== 'C' && el !== 'H') hasHet = true;
      if (el !== 'H') heavy++;
    }
    if (hal > Math.max(1, a.length * 0.28) || (cnt.O || 0) > a.length * 0.55) return false;
    var minL = 1e9, maxL = -1e9;
    for (i = 0; i < b.length; i++) { var p = a[b[i][0]], q = a[b[i][1]]; var L = Math.hypot(p[1] - q[1], p[2] - q[2]); if (L < minL) minL = L; if (L > maxL) maxL = L; }
    if (minL < 0.8 || maxL > 2.5 || maxL / minL > 2.1) return false;
    var ring = b.length - a.length + 1, goodAng = false;
    for (i = 0; i < a.length; i++) {
      if (adj[i].length === 2) {
        var p1 = adj[i][0], p2 = adj[i][1];
        var v1x = a[p1][1] - a[i][1], v1y = a[p1][2] - a[i][2], v2x = a[p2][1] - a[i][1], v2y = a[p2][2] - a[i][2];
        var n1 = Math.hypot(v1x, v1y), n2 = Math.hypot(v2x, v2y);
        var c = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / (n1 * n2 || 1)));
        var ang = Math.acos(c) * 180 / Math.PI;
        if (ang < 38) return false;
        if (ang >= 95 && ang <= 150) goodAng = true;
      }
    }
    if (!hasHet && ring < 1 && !goodAng) return false;
    return heavy >= 3;
  }

  // 零分配子串计数（替代 str.split(kw).length - 1，避免 1298×59 次临时数组分配）
  function countSubstr(hay, needle) {
    if (!hay || !needle) return 0;
    var n = 0, pos = 0;
    while (true) { var i = hay.indexOf(needle, pos); if (i < 0) break; n++; pos = i + needle.length; }
    return n;
  }

  // ============================================================
  // 1. 数据装配
  // ============================================================
  function buildData(meta, st, timing) {
    timing = timing || {};
    var t0 = nowPerf();
    var n = meta.pages.length;
    D.isPDFBook = true;
    D.pdfMeta = meta;
    D.totalPages = n;
    D.startSpread = 15; // 从第 31 页（第一章《什么是有机化学?》）翻开
    D.structs = {}; st.structures.forEach(function (s) { D.structs[s.id] = s; });
    D.quizzes = {};
    D.pages = [];
    D.pageHits = []; D.pageLinks = [];
    var curatedIds = Object.keys(D.models).filter(function (k) { return !D.models[k].local; });

    meta.pages.forEach(function (mp, i) {
      var figsRaw = (st.pages[i] || []).slice();
      // 过滤噪声碎片，按面积从大到小排列
      figsRaw = figsRaw.filter(function (f) { var w = f.r[2] - f.r[0], h = f.r[3] - f.r[1]; return w >= 0.018 && h >= 0.014 && w <= 0.99 && (f.n || 0) >= 3 && isCleanStruct(D.structs[f.sid]); });
      figsRaw.sort(function (a, b) { return (b.r[2] - b.r[0]) * (b.r[3] - b.r[1]) - (a.r[2] - a.r[0]) * (a.r[3] - a.r[1]); });
      if (figsRaw.length > 18) figsRaw = figsRaw.slice(0, 18);
      var page = {
        id: 'p' + i, idx: i, no: mp.no, pdfNo: i + 1, ch: mp.ch, chapter: mp.chapter, ctitle: mp.ctitle,
        section: mp.section, title: mp.title, txt: mp.txt, q: mp.q, w: mp.w, h: mp.h,
        figs: figsRaw.map(function (f) { var s = D.structs[f.sid] || {}; return { sid: f.sid, r: f.r, a: f.a, n: f.n, f: s.f || s.formula || 'M', m: s.m || [] }; }),
        imgs: mp.imgs || [], curatedIds: [], pCurated: [], pins: [], modelId: null
      };
      // 默认固定前 3 个插图（较大的）为书页上方悬浮的 3D 模型
      var maxPin = 3;
      for (var k = 0; k < page.figs.length && page.pins.length < maxPin; k++) {
        var w = page.figs[k].r[2] - page.figs[k].r[0], h = page.figs[k].r[3] - page.figs[k].r[1];
        if (w * h >= 0.0009) page.pins.push(k);
      }
      if (!page.pins.length && page.figs.length) page.pins.push(0);
      D.pages.push(page);
      D.quizzes[page.id] = (X.QuizQuality ? X.QuizQuality.normalizePage(mp) : (mp.q || []));
      D.pageHits.push((mp.hits || []).map(function (h) { return { x: h[0] / 10000 * CW, y: h[1] / 10000 * CH, w: h[2] / 10000 * CW, h: h[3] / 10000 * CH, target: h[4], term: h[5] }; }));
      D.pageLinks.push((mp.links || []).map(function (l) { return { x: l[0] / 10000 * CW, y: l[1] / 10000 * CH, w: l[2] / 10000 * CW, h: l[3] / 10000 * CH, page: l[4] }; }));
    });
    // 选择本页文本命中的精标 RDKit 分子（≤2 个）与装置/谱图模型（≤1 个）作为页面专属 3D 模型
    D.pages.forEach(function (p, pi) {
      var scoredMol = [], scoredApp = [];
      curatedIds.forEach(function (cid) {
        var cm = D.models[cid]; if (!cm) return;
        if (cm.type === 'molecule') {
          var best = 0;
          (cm.keywords || []).forEach(function (kw) {
            if (!kw || kw.length < 1) return;
            if (kw === '氨' || kw === '水' || kw === '酸') return;
            var n = countSubstr(p.txt, kw); if (!n) return;
            var wt = kw.length >= 3 ? 3.2 : (kw.length === 2 ? 2.0 : 0.45);
            var sc = Math.min(3, n) * wt;
            if (sc > best) best = sc;
          });
          if (best >= 2) scoredMol.push({ id: cid, sc: best });
        } else {
          var bestA = 0;
          (cm.keywords || []).slice(0, 3).forEach(function (kw) {
            if (!kw || kw.length < 2) return;
            var nT = countSubstr(p.txt, kw); if (!nT) return;
            var scA = Math.min(4, nT) * (kw.length >= 3 ? 2.4 : 1.3);
            if (scA > bestA) bestA = scA;
          });
          if (bestA >= 3.5) scoredApp.push({ id: cid, sc: bestA });
        }
      });
      scoredMol.sort(function (a, b) { return b.sc - a.sc; });
      scoredApp.sort(function (a, b) { return b.sc - a.sc; });
      // 每页只保留 1 个最贴合的精标模型（同位点不叠放），跨页最多 2 个，保持书页清爽可读
      var picked = scoredMol.slice(0, 1).map(function (x) { return x.id; });
      if (scoredApp.length && picked.length < 1) picked.push(scoredApp[0].id);
      p.pCurated = picked;
      var targetAuto = Math.max(0, 3 - picked.length);
      p.pins = p.pins.slice(0, Math.min(targetAuto, p.figs.length));
      p.modelId = picked.length ? ('pc_' + pi + '_' + picked[0]) : (p.pins.length ? ('lf_' + pi + '_' + p.pins[0]) : null);
    });
    // 生成页面专属精标模型别名（复用 RDKit 构象/装置构建器，按本页自适应锚点）
    D.pages.forEach(function (p, pi) {
      (p.pCurated || []).forEach(function (cid, slot) {
        var cm = D.models[cid]; if (!cm) return;
        var pcid = 'pc_' + pi + '_' + cid;
        var isLeft = (pi % 2 === 1);
        var u = isLeft ? 0.13 : 0.875, v = 0.27 + slot * 0.2;
        if (cm.type === 'apparatus' && p.imgs && p.imgs.length) {
          var im = p.imgs[0];
          u = Math.max(0.2, Math.min(0.8, (im[0] + im[2]) / 2 / p.w));
          v = Math.max(0.18, Math.min(0.78, (im[1] + im[3]) / 2 / p.h));
        }
        var alias = {};
        for (var key in cm) if (Object.prototype.hasOwnProperty.call(cm, key)) alias[key] = cm[key];
        alias.id = pcid; alias.local = true; alias.localRef = cid; alias.page = pi;
        alias.anchor = { u: u, v: v }; alias.pageSlot = slot; alias.rect = null; alias.figIndex = null;
        alias.src = 'curated-alias';
        alias.tagline = (cm.tagline || '') + ' · 本页教材命中';
        D.models[pcid] = alias;
      });
    });
    // 为策划模型分配教材首页位置：优先落在对应章节，且避免多模型叠在同一页
    var PREF = {
      s8: ['有机结构'], so2: ['有机化学中的硫'], nh3: ['酸性', '有机化学中的硫'], c2h4: ['烯烃的亲电加成'], ethanol: ['生命中的有机化学'], 'ethyl-acetate': ['羟醛', '当今的有机化学'], galvanic: ['氧化', '有机化学与本书'], distillation: ['有机化学与本书', '当今的有机化学'], titration: ['酸性'],
      benzene: ['芳香亲电取代'], methane: ['有机结构'], ethane: ['有机结构'], acetylene: ['有机结构'], cyclohexane: ['构象分析'], phenol: ['芳香亲电取代'], methanol: ['生命中的有机化学'], 'acetic-acid': ['酸性'], acetone: ['对羰基的亲核加成'], acetaldehyde: ['对羰基的亲核加成'], formaldehyde: ['对羰基的亲核加成'], 'diethyl-ether': ['当今的有机化学'], bromoethane: ['饱和碳上的亲核取代'], chloromethane: ['饱和碳上的亲核取代'], propan2ol: ['生命中的有机化学'], 't-butanol': ['饱和碳上的亲核取代'], methylamine: ['酸性'], aniline: ['芳香亲电取代'], styrene: ['芳香亲电取代', '当今的有机化学'], naphthalene: ['芳香亲电取代'], pyridine: ['芳杂环'], pyrrole: ['芳杂环'], furan: ['芳杂环'], thiophene: ['芳杂环'], cyclohexene: ['消除反应'], butadiene: ['离域与共轭', '周环反应 1'], glycerol: ['生命中的有机化学'], 'lactic-acid': ['立体化学', '当今的有机化学'], aspirin: ['当今的有机化学'], isoprene: ['生命中的有机化学'], reflux: ['平衡、速率和机理'], separatory: ['有机化学与本书'], chromatography: ['有机结构的确定', '当今的有机化学'], filtration: ['有机结构的确定'], rotavap: ['当今的有机化学'], sublimation: ['有机结构的确定'], nmr3d: ['NMR'], ir3d: ['光谱法综述', '有机结构的确定'], ms3d: ['有机结构的确定'], orbital: ['分子结构']
    };
    curatedIds.forEach(function (id) {
      var m = D.models[id];
      var terms = (m.keywords || []).filter(function (w) { return w && w.length >= 1; });
      var prim = terms.length ? terms[0] : (m.cn || m.name);
      var found = -1;
      var tries = [prim].concat(terms.slice(1, 5));
      // 1) 对应章节内找未被占用的命中页
      var prefs = PREF[id] || [];
      for (var pi2 = 0; pi2 < prefs.length && found < 0; pi2++) {
        for (var ci = 0; ci < meta.chapters.length && found < 0; ci++) {
          var chp = meta.chapters[ci];
          if ((chp.title || '').indexOf(prefs[pi2]) < 0 && !(pi2 === 0 && (chp.short || '').indexOf(prefs[pi2]) >= 0)) continue;
          for (var ti = 0; ti < tries.length && found < 0; ti++) {
            var term = tries[ti];
            for (var i = chp.page; i < chp.end && i < n; i++) { if (D.pages[i].curatedIds.length < 1 && D.pages[i].txt.indexOf(term) >= 0) { found = i; break; } }
          }
        }
      }
      // 2) 全书范围内找空闲命中页
      for (var tj = 0; tj < tries.length && found < 0; tj++) {
        var termj = tries[tj];
        for (var j = 0; j < n; j++) { if (D.pages[j].curatedIds.length < 1 && D.pages[j].txt.indexOf(termj) >= 0) { found = j; break; } }
      }
      // 3) 实在没有则回退原页
      if (found < 0) for (var tk = 0; tk < tries.length && found < 0; tk++) { for (var k2 = 0; k2 < n; k2++) { if (D.pages[k2].txt.indexOf(tries[tk]) >= 0) { found = k2; break; } } }
      if (found < 0) found = (m.page >= 0 && m.page < n) ? m.page : 0;
      m.homePage = found; m.page = found;
      var pg = D.pages[found];
      var u = found % 2 === 0 ? 0.845 : 0.155, v = 0.34;
      if (pg.imgs && pg.imgs.length && m.type === 'apparatus') {
        var im = pg.imgs[0];
        u = Math.max(0.18, Math.min(0.82, (im[0] + im[2]) / 2 / pg.w));
        v = Math.max(0.16, Math.min(0.8, (im[1] + im[3]) / 2 / pg.h));
      }
      m.anchor = { u: u, v: v };
      pg.curatedIds.push(id);
      if (!pg.pCurated || !pg.pCurated.length) pg.modelId = id;
      // 重复命中同一页时最多保留 2 个策划模型
    });
    D.pages.forEach(function (p) { if (p.curatedIds.length && p.pins.length > 2) p.pins.length = 2; });
    // 选择第 1–2 章中两页都含丰富 3D 插图的对开跨页作为默认首屏
    var bestS = 15, bestScore = -1;
    for (var s0 = 15; s0 <= 35; s0++) {
      var l0 = 2 * s0 - 1, r0 = 2 * s0; if (l0 >= n || r0 >= n) break;
      var pl = D.pages[l0], pr = D.pages[r0];
      var sc = (pl.pins.length ? 3 : 0) + (pr.pins.length ? 3 : 0) + Math.min(3, pl.pins.length) + Math.min(3, pr.pins.length) + Math.min(3, (pl.pCurated || []).length) * 2 + Math.min(3, (pr.pCurated || []).length) * 2;
      if (sc > bestScore) { bestScore = sc; bestS = s0; }
    }
    D.startSpread = bestS;
    // 默认已选模型：优先本页精标别名，其次干净矢量骨架
    D.pages.forEach(function (p) {
      if (p.pCurated && p.pCurated.length) p.modelId = 'pc_' + p.idx + '_' + p.pCurated[0];
      else if (p.pins.length) p.modelId = 'lf_' + p.idx + '_' + p.pins[0];
    });
    // 旧接口兼容：spreads / chapters
    D.spreads = [];
    // 真实书页对开：左页为偶数 PDF 页（订口在右），右页为奇数 PDF 页（订口在左）；slot = PDF 页号 = index + 1
    var spreadTotal = Math.ceil((n + 1) / 2);
    for (var s = 0; s < spreadTotal; s++) {
      var li = 2 * s - 1, ri = 2 * s;
      var valid = [];
      if (li >= 0 && li < n) valid.push(li);
      if (ri >= 0 && ri < n) valid.push(ri);
      if (!valid.length) valid = [0];
      var pa = D.pages[valid[0]];
      D.spreads.push({ chapter: pa.chapter, title: pa.title, pages: valid, left: (li >= 0 && li < n) ? li : -1, right: (ri >= 0 && ri < n) ? ri : -1 });
    }
    D.chapters = meta.chapters.map(function (ch) {
      var sp = [];
      for (var s = 0; s < D.spreads.length; s++) { var sp0 = D.spreads[s]; var hit = (sp0.left >= ch.page && sp0.left < ch.end) || (sp0.right >= ch.page && sp0.right < ch.end); if (hit && sp0.left !== -1) sp.push(s); }
      return { title: ch.short, kind: ch.kind, page: ch.page, end: ch.end, spreads: sp };
    });
    Object.keys(D.models).forEach(function (id) { var m = D.models[id]; });
    // 全文字典索引（供相关章节 & 搜索）
    D.pdfSearchDirty = false;
    timing.buildDataMs = Math.round((nowPerf() - t0) * 10) / 10;
    D.bootTiming = timing;
  }

  // ============================================================
  // 2. PDF 矢量页渲染池（LRU 原始位图 + 异步渲染队列）
  // ============================================================
  var PDFRender = {
    doc: null, raw: new Map(), pending: {}, tick: 0, onReady: null,
    renderingCount: 0, renderQueue: [], maxConcurrentRenders: 2,
    setDoc: function (doc) { this.doc = doc; },
    clearPage: function (index) {
      var e = this.raw.get(index);
      if (e && e.ready) { try { e.canvas.width = 1; e.canvas.height = 1; } catch (err) { } this.raw.delete(index); }
      delete this.pending[index];
    },
    getRaw: function (index) { var e = this.raw.get(index); if (e && e.ready) { e.used = ++this.tick; return e; } return null; },
    ensureRaw: function (index) {
      var self = this;
      if (!this.doc || index < 0 || index >= D.pages.length) return Promise.resolve(null);
      var e = this.raw.get(index);
      if (e) { if (e.ready) { e.used = ++this.tick; return Promise.resolve(e); } return e.promise || Promise.resolve(null); }
      var entry = { canvas: document.createElement('canvas'), ready: false, used: ++this.tick };
      this.raw.set(index, entry);
      entry.promise = new Promise(function (resolve, reject) {
        self.renderQueue.push({ index: index, entry: entry, resolve: resolve, reject: reject });
        self._pump();
      });
      this.pending[index] = entry.promise;
      entry.promise.then(function () { delete self.pending[index]; });
      return entry.promise;
    },
    _pump: function () {
      var self = this;
      while (this.renderingCount < this.maxConcurrentRenders && this.renderQueue.length) {
        var job = this.renderQueue.shift();
        if (!job || !this.doc) continue;
        var index = job.index, entry = job.entry;
        var doneOnce = false;
        function finish(err) {
          if (doneOnce) return; doneOnce = true;
          self.renderingCount--;
          if (err) {
            console.warn('[PDF] 页面渲染失败', index + 1, err);
            self.raw.delete(index); delete self.pending[index];
            job.resolve(null);
          }
          self._pump();
        }
        this.renderingCount++;
        this.doc.getPage(index + 1).then(function (pg) {
          if (self.raw.get(index) !== entry) { finish(null); job.resolve(null); return; }
          var base = pg.getViewport({ scale: 1 });
          var scale = (CW * RES) / base.width;
          var vp = pg.getViewport({ scale: scale });
          entry.canvas.width = Math.round(vp.width); entry.canvas.height = Math.round(vp.height);
          var c2 = entry.canvas.getContext('2d', { alpha: false });
          c2.fillStyle = '#fffef9'; c2.fillRect(0, 0, entry.canvas.width, entry.canvas.height);
          return pg.render({ canvasContext: c2, viewport: vp }).promise.then(function () {
            if (self.raw.get(index) !== entry) { entry.canvas.width = 1; entry.canvas.height = 1; finish(null); job.resolve(null); return; }
            entry.ready = true; entry.pg = null; entry.used = ++self.tick;
            self._trim();
            if (self.onReady) self.onReady(index);
            finish(null); job.resolve(entry);
          });
        }).catch(function (err) { finish(err); });
      }
    },
    _trim: function () {
      // 只对已完成渲染的 ready 位图做 LRU（pending 项的 canvas 尚未分配像素）；
      // 保留总数严格 ≤ RAW_MAX，且当前 activePage 一张必定保留（替换掉 keep 里最旧的非当前页）。
      var arr = [];
      this.raw.forEach(function (v, k) { if (v.ready) arr.push([k, v.used]); });
      if (arr.length <= RAW_MAX) return;
      arr.sort(function (a, b) { return b[1] - a[1]; }); // used 新→旧
      var keep = arr.slice(0, RAW_MAX), rest = arr.slice(RAW_MAX);
      var active = (X.App && X.App.state) ? X.App.state.activePage : -1;
      if (active >= 0 && rest.some(function (x) { return x[0] === active; })) {
        for (var i = keep.length - 1; i >= 0; i--) {
          if (keep[i][0] !== active) { rest.push(keep[i]); keep[i] = [active, 0]; break; }
        }
      }
      for (var j = 0; j < rest.length; j++) {
        var kill = rest[j][0], e = this.raw.get(kill);
        if (e && e.ready) { try { e.canvas.width = 1; e.canvas.height = 1; } catch (er) { } this.raw.delete(kill); }
      }
    },
    prefetch: function (ids) {
      var self = this, jobs = [];
      ids.forEach(function (i) { if (i >= 0 && i < D.pages.length) { var e = self.raw.get(i); if (!e || (!e.ready && !self.pending[i])) jobs.push(self.ensureRaw(i)); } });
      if (!jobs.length) return Promise.resolve();
      return Promise.race([
        Promise.all(jobs),
        new Promise(function (res) { setTimeout(res, 8000); })
      ]);
    }
  };
  X.PDFRender = PDFRender;

  // ---------- 画布合成（原书矢量页 + 3D 台座遮罩 + 高亮 + 随堂检测入口） ----------
  function composePage(ctx, page, index, activeId) {
    ctx.save();
    ctx.setTransform(RES, 0, 0, RES, 0, 0);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    var raw = PDFRender.getRaw(index);
    var hits = [], figHits = [];
    if (raw) {
      // 性能：去掉整页 canvas 滤镜（contrast 会让 2200×3144 的合成走慢路径）；
      // raw 位图与目标画布同尺寸时用单位变换做 1:1 直拷（不走矩阵缩放路径），否则才降级插值
      var sameSize = Math.abs(raw.canvas.width - Math.round(CW * RES)) <= 1 && Math.abs(raw.canvas.height - Math.round(CH * RES)) <= 1;
      if (sameSize) {
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(raw.canvas, 0, 0);
        ctx.restore();
      } else {
        ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'low';
        ctx.drawImage(raw.canvas, 0, 0, CW, CH);
      }
    }
    else {
      // 未就绪占位页（观感升级）：纸面底色 + 正文骨架示意 + 中央状态卡（弧线/页码胶囊/章节/提示）
      ctx.fillStyle = '#fbf7ec'; ctx.fillRect(0, 0, CW, CH);
      ctx.fillStyle = 'rgba(31,84,74,0.065)';
      var pseed = (index * 7919) % 9973;
      for (var li = 0; li < 16; li++) {
        var lw = (CW - 260) * (0.42 + ((pseed + li * 137) % 100) / 100 * 0.5);
        rr(ctx, 130, 200 + li * 108, lw, 24, 12); ctx.fill();
      }
      var cardW = Math.min(CW * 0.7, 640), cardH = 236, cx = CW / 2, cy = CH / 2;
      ctx.fillStyle = 'rgba(24,58,50,0.14)'; rr(ctx, cx - cardW / 2, cy - cardH / 2 + 12, cardW, cardH, 26); ctx.fill();
      ctx.fillStyle = '#fffdf6'; rr(ctx, cx - cardW / 2, cy - cardH / 2, cardW, cardH, 26); ctx.fill();
      ctx.strokeStyle = 'rgba(22,128,111,0.28)'; ctx.lineWidth = 2; rr(ctx, cx - cardW / 2, cy - cardH / 2, cardW, cardH, 26); ctx.stroke();
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(30,98,89,0.16)'; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(cx, cy - 62, 26, 0, 6.283); ctx.stroke();
      ctx.strokeStyle = '#1e6259'; ctx.beginPath(); ctx.arc(cx, cy - 62, 26, -1.57, 2.6); ctx.stroke();
      var pgLabel = '正在铺开第 ' + (index + 1) + ' 页';
      ctx.font = '700 26px "Microsoft YaHei","PingFang SC",sans-serif';
      var pw = Math.min(cardW - 60, ctx.measureText(pgLabel).width + 44);
      ctx.fillStyle = 'rgba(14,104,95,0.92)'; rr(ctx, cx - pw / 2, cy - 16, pw, 44, 22); ctx.fill();
      ctx.fillStyle = '#fffaf0'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(pgLabel, cx, cy + 7);
      ctx.font = '500 22px "Microsoft YaHei","PingFang SC",sans-serif'; ctx.fillStyle = '#4f6f67';
      ctx.fillText(String(page.chapter || '').slice(0, 34), cx, cy + 58);
      ctx.font = '400 18px "Microsoft YaHei",sans-serif'; ctx.fillStyle = 'rgba(92,112,106,0.8)';
      ctx.fillText('原书矢量渲染中 · 全书分块按需加载', cx, cy + 94);
      PDFRender.ensureRaw(index);
    }
    var ready = !!raw;
    var figs = page.figs || [], pins = page.pins || [];
    // 原书交叉引用（透明热区；原书本身有蓝色下划线/箭头样式）
    var links = D.pageLinks[index] || [];
    links.forEach(function (l) { figHits.length; hits; });
    // 仅当本页的某个矢量骨架模型被主动选中时，才把对应原图替换为 3D 台座；
    // 其余插图保留原书矢量图并仅加「3D」徽标，保证默认阅读时原书版式完整。
    var activePinIdx = -1;
    if (typeof activeId === 'string') {
      var pm = activeId.match(/^lf_(\d+)_(\d+)$/);
      if (pm && +pm[1] === index) activePinIdx = +pm[2];
    }
    if (ready && !D.pdfShowOriginal) {
      // 被替换为 3D 的插图：纸色台座 + 细腻虚线框 + 胶囊标签
      pins.forEach(function (fi) {
        if (fi !== activePinIdx) return;
        var f = figs[fi]; if (!f) return;
        var r = f.r, x = r[0] * CW - 4, y = r[1] * CH - 4, w = (r[2] - r[0]) * CW + 8, h = (r[3] - r[1]) * CH + 8;
        ctx.fillStyle = '#fbf8ef'; rr(ctx, x, y, w, h, Math.min(18, w * 0.12, h * 0.18)); ctx.fill();
        ctx.strokeStyle = 'rgba(22,128,114,0.55)'; ctx.lineWidth = 1.6; ctx.setLineDash([7, 6]);
        rr(ctx, x, y, w, h, Math.min(18, w * 0.12, h * 0.18)); ctx.stroke(); ctx.setLineDash([]);
        // 顶部胶囊标签
        var label = '3D · ' + subDigits(f.f);
        ctx.font = '700 18px "Microsoft YaHei","PingFang SC",sans-serif';
        var tw = Math.min(w - 12, ctx.measureText(label).width + 22);
        var lx = x + 7, ly = y + 7;
        ctx.fillStyle = 'rgba(14,104,95,0.92)'; rr(ctx, lx, ly, tw, 27, 13); ctx.fill();
        ctx.fillStyle = '#fffaf0'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillText(label, lx + 11, ly + 14.5);
      });
      // 未固定插图：保留原图，加 3D 圆角小徽标和整区热区，点击即转为 3D
      figs.forEach(function (f, fi) {
        if (fi === activePinIdx) return;
        var r = f.r, x = r[0] * CW, y = r[1] * CH, w = (r[2] - r[0]) * CW, h = (r[3] - r[1]) * CH;
        var bx = Math.min(CW - 30, Math.max(24, x + w - 6)), by = Math.max(24, y + 6);
        ctx.fillStyle = 'rgba(14,104,95,0.82)'; ctx.beginPath(); ctx.arc(bx, by, 12, 0, 6.283); ctx.fill();
        ctx.strokeStyle = 'rgba(255,248,230,0.9)'; ctx.lineWidth = 1.4; ctx.stroke();
        ctx.fillStyle = '#fffaf0'; ctx.font = '700 11.5px "Microsoft YaHei",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('3D', bx, by + 1);
      });
    }
    // 注册插图交互热区（固定与未固定都可点击；热区略收缩避免误触边缘）
    figs.forEach(function (f, fi) {
      var r = f.r;
      figHits.push({ x: r[0] * CW + 2, y: r[1] * CH + 2, w: (r[2] - r[0]) * CW - 4, h: (r[3] - r[1]) * CH - 4, fig: fi });
    });
    // 当前选中模型对应文字高亮
    if (activeId) {
      var ph = D.pageHits[index] || [];
      for (var hi = 0; hi < ph.length; hi++) {
        var hh = ph[hi]; if (hh.target !== activeId) continue;
        ctx.fillStyle = 'rgba(255,178,63,0.42)'; rr(ctx, hh.x - 1.5, hh.y - 1, hh.w + 3, hh.h + 2, 4); ctx.fill();
        ctx.strokeStyle = 'rgba(190,103,20,0.75)'; ctx.lineWidth = 1.4; rr(ctx, hh.x - 1.5, hh.y - 1, hh.w + 3, hh.h + 2, 4); ctx.stroke();
      }
      // 局部模型：高亮来源图框
      var m = D.models[activeId];
      if (m && m.local && m.page === index) {
        var fr = m.rect; if (fr) { ctx.strokeStyle = 'rgba(255,170,40,0.95)'; ctx.lineWidth = 3; ctx.setLineDash([10, 6]); rr(ctx, fr[0] * CW - 7, fr[1] * CH - 7, (fr[2] - fr[0]) * CW + 14, (fr[3] - fr[1]) * CH + 14, 16); ctx.stroke(); ctx.setLineDash([]); }
      }
      // 策划模型在其首页：轻标记锚点
      else if (m && m.homePage === index && !figs.length) {
        ctx.strokeStyle = 'rgba(255,170,40,0.8)'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(m.anchor.u * CW, m.anchor.v * CH, 52, 0, 6.283); ctx.stroke();
      }
    }
    // 右下角概念热身入口（仅教学页；位于页脚留白，不遮正文）
    var qzCount = ((D.quizzes && D.quizzes['p' + index]) || []).length;
    var quizRect = { x: 0, y: 0, w: 0, h: 0 };
    if (qzCount > 0) {
      var qx = CW - 206, qy = CH - 68, qw = 178, qh = 38;
      ctx.fillStyle = 'rgba(14,104,95,0.90)'; rr(ctx, qx, qy, qw, qh, 20); ctx.fill();
      ctx.fillStyle = '#fffaf0'; ctx.font = '700 18px "Microsoft YaHei","PingFang SC",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('概念热身 · ' + qzCount + ' 题 →', qx + qw / 2, qy + qh / 2 + 1);
      quizRect = { x: qx, y: qy, w: qw, h: qh };
    }
    ctx.restore();
    // 每页可见关键词热区
    var khits = (D.pageHits[index] || []);
    if (D.pdfShowOriginal) { /* 仍可点击关键词 */ }
    return { hits: khits, figHits: figHits, linkHits: D.pageLinks[index] || [], quizRect: quizRect, anchor: { u: 0.5, v: 0.3 } };
  }

  // 覆盖 PageRenderer
  X.PageRenderer.CW = CW; X.PageRenderer.CH = CH; X.PageRenderer.render = composePage;

  // ============================================================
  // 3. 模型/插图辅助 API
  // ============================================================
  var PDFBook = {
    CW: CW, CH: CH,
    getPins: function (pi) { return (D.pages[pi] && D.pages[pi].pins) || []; },
    getMounts: function (pi, selectedId) {
      var p = D.pages[pi]; if (!p) return [];
      var out = [];
      (p.pCurated || []).forEach(function (cid) {
        var m = D.models['pc_' + pi + '_' + cid];
        if (!m) return;
        out.push({ id: m.id, model: m, opts: { local: true, fitBox: m.type === 'molecule' ? { w: 0.80, h: 0.82 } : { w: 1.0, h: 1.30 } } });
      });
      (p.pins || []).forEach(function (fi) {
        if (selectedId !== 'lf_' + pi + '_' + fi) return;
        var f = p.figs && p.figs[fi]; if (!f) return;
        var m = PDFBook.ensureLocalModel(pi, fi); if (!m) return;
        out.push({ id: m.id, model: m, opts: { local: true, rectFrac: f.r } });
      });
      return out.slice(0, 3);
    },
    peekLocalId: function (pi, fi) { return 'lf_' + pi + '_' + fi; },
    ensureLocalModel: function (pi, fi) {
      var p = D.pages[pi]; if (!p) return null;
      var f = p.figs[fi]; if (!f) return null;
      var id = 'lf_' + pi + '_' + fi;
      if (D.models[id]) return D.models[id];
      var s = D.structs[f.sid]; if (!s) return null;
      var atomCount = (s.a || []).length;
      var metrics = s.m || [];
      var m = {
        id: id, local: true, type: 'molecule', builder: 'graph', graph: { a: s.a, b: s.b }, name: subDigits(s.f), cn: '教材矢量骨架 · ' + subDigits(s.f), formula: s.f, color: '#2fa78f',
        tagline: '原书矢量结构重建 · 3D 球棍骨架',
        summary: '由教材第 ' + (pi + 1) + ' 页印刷的矢量键线自动识别并重建为三维球棍骨架：重原子/显式杂原子 ' + atomCount + ' 个、键 ' + (s.b || []).length + ' 条，保留原图中的环系、支链与键级。',
        keywords: [s.f], metrics: metrics, principle: '三维坐标依据教材二维键线几何标定并沿单键交替抬升得到，展示分子的空间连接关系；精确键长与构象以教材正文及实验数据为准。可在三维模型上拖拽旋转、滚轮缩放并点选原子。',
        page: pi, anchor: { u: f.a[0], v: f.a[1] }, rect: f.r, figIndex: fi, ringRadius: 0.5, src: 'vector-inferred'
      };
      D.models[id] = m;
      return m;
    },
    pinFigure: function (pi, fi) {
      var p = D.pages[pi]; if (!p || !p.figs[fi]) return;
      var pins = p.pins;
      if (pins.indexOf(fi) >= 0) return;
      if (pins.length >= 3) pins.shift();
      pins.push(fi);
      var id = 'lf_' + pi + '_' + fi; this.ensureLocalModel(pi, fi);
      p.modelId = id;
    },
    findRelatedPages: function (model, limit) {
      limit = limit || 6;
      var terms = (model.keywords || []).filter(function (w) { return w && w.length >= 2; }).slice(0, 5);
      if (!terms.length) terms = [model.cn, model.name].filter(Boolean);
      var out = [], seen = {};
      for (var ti = 0; ti < terms.length && out.length < limit; ti++) {
        var term = terms[ti];
        for (var i = 0; i < D.pages.length && out.length < limit; i++) {
          var p = D.pages[i];
          if (seen[p.ch]) continue;
          if (p.txt.indexOf(term) >= 0) { seen[p.ch] = 1; out.push({ page: i, ch: p.chapter, title: p.title, term: term }); }
        }
      }
      return out;
    },
    allFiguresCount: function () { var n = 0; D.pages.forEach(function (p) { n += p.figs.length; }); return n; }
  };
  X.PDFBook = PDFBook;

  // ============================================================
  // 4. 启动：解包内嵌数据与 PDF，等待完成后初始化 App
  // ============================================================
  var bootPromise = new Promise(function (resolve, reject) {
    // 让 loading 首帧先上屏，再在下一个 task 解包 ~1.6MB gzip 元数据与装配全书模型索引（P1-03 避免长任务抢占首帧）
    setTimeout(function () {
      try {
        if ((!root.__META_GZ__ && !root.__META_URL__) || (!root.__STRUCT_GZ__ && !root.__STRUCT_URL__)) { console.warn('[PDFBook] 未发现全书数据，回退示范书。'); resolve({ ok: false }); return; }
        var timing = { scriptStart: Math.round(nowPerf()) };
        // 在线版 meta/structures 外置为 gzip 静态文件（build.mjs 注入 __META_URL__/__STRUCT_URL__，并在 HTML 头部已并行发起 fetch）
        // 与 PDF 起始单元并行下载；离线单文件仍是内联 base64，file:// 双击仍可用。
        Promise.all([loadGzJson(root.__META_GZ__, root.__META_URL__), loadGzJson(root.__STRUCT_GZ__, root.__STRUCT_URL__)]).then(function (arr) {
          timing.dataReady = Math.round(nowPerf());
          var meta = arr[0], st = arr[1];
          timing.decodeAndFetchMs = timing.dataReady - timing.scriptStart;
          buildData(meta, st, timing);
          timing.buildDataDone = Math.round(nowPerf());
          D.bootInfo = { pdfPages: D.pages.length, figures: PDFBook.allFiguresCount(), toc: meta.toc.length, models: Object.keys(D.models).length };
          return loadPdfDocument();
        }).then(function (doc) {
          timing.docReady = Math.round(nowPerf());
          if (D.pdfUnitsLoader) setTimeout(function () { D.pdfUnitsLoader.schedulePrefetch(2 * (D.startSpread || 15)); }, 3200);
        PDFRender.setDoc(doc);
        PDFRender.onReady = function (idx) {
          if (X.App && X.App.stage && X.App.stage.onPdfReady) X.App.stage.onPdfReady(idx);
        };
        if (D.pdfLoadMode === 'units' && D.pdfUnitsLoader) {
          var ul = D.pdfUnitsLoader;
          ul.onUnitReady = function (ui) {
            var u = ul.units[ui]; if (!u || !X.App || !X.App.stage) return;
            for (var pi = u.start; pi < u.end; pi++) {
              if (X.App.stage.stateCache && Array.prototype.some.call(X.App.stage.stateCache, function (st) { return st && st.pageIndex === pi; })) {
                if (X.App.stage.onPdfReady) X.App.stage.onPdfReady(pi);
              }
            }
          };
          ul.onUnitError = function (ui, err) {
            console.warn('[PDFUnits] 单元加载失败（可重试） u' + ui, err && err.message || err);
            try { if (X.App) X.App.showToast('教材分块加载失败：' + (err && err.message || err) + '（已加载页面仍可阅读）', 5000); } catch (e) { }
            var le = document.getElementById('unitRetryTip');
            if (!le) {
              le = document.createElement('div'); le.id = 'unitRetryTip';
              le.style.cssText = 'position:absolute;left:50%;bottom:88px;transform:translateX(-50%);z-index:35;background:rgba(20,63,57,.94);color:#fffaf0;padding:10px 16px;border-radius:14px;font-size:12px;box-shadow:0 8px 24px rgba(0,0,0,.22);display:flex;gap:10px;align-items:center;max-width:88vw';
              le.innerHTML = '<span class="ur-msg">部分教材分块下载失败，已缓存内容不受影响。</span><button type="button" class="ur-retry" style="background:#ffb347;color:#20352e;border:0;border-radius:8px;padding:6px 12px;font-weight:700;cursor:pointer">重试当前分块</button>';
              var stageEl = document.getElementById('stage') || document.body;
              stageEl.appendChild(le);
              le.querySelector('.ur-retry').addEventListener('click', function () {
                var cur = X.App ? X.App.state.activePage : 0;
                if (PDFRender.clearPage) PDFRender.clearPage(cur);
                var ui2 = ul.unitIndexForPage(cur);
                if (ui2 >= 0) { delete ul.failed[ui2]; ul.docs.delete(ui2); PDFRender.ensureRaw(cur); }
                le.style.display = 'none';
              });
            }
            le.style.display = '';
          };
        }
        var s0 = D.startSpread || 15;
        var pre = [2 * s0 - 1, 2 * s0, 2 * s0 + 1, 2 * s0 - 2].filter(function (pi) { return pi >= 0 && pi < D.pages.length; });
        // 首屏只等当前活动页（2*s0，右页主视图）这一张位图就绪即放行 App；首屏完成前渲染并发限 1 避免抢 CPU
        var primary = pre[1] != null ? pre[1] : pre[0];
        PDFRender.maxConcurrentRenders = 1;
        return PDFRender.ensureRaw(primary).then(function () {
          return doc;
        });
      }).then(function (doc) { timing.bootReady = Math.round(nowPerf()); return { ok: true, pages: doc.numPages }; }).catch(function (err) {
        console.error('[PDFBook] 启动失败', err);
        D.bootInfo = { error: String(err && err.message || err), pdfPages: (D.pages && D.pages.length) || 0, figures: D.pages ? PDFBook.allFiguresCount() : 0, toc: (meta && meta.toc) ? meta.toc.length : 0 };
        var le = document.getElementById('loading'); if (le) { var sub = le.querySelector('.loading-sub'); if (sub) sub.textContent = 'PDF 渲染引擎启动异常：' + D.bootInfo.error; }
        return { ok: false, error: D.bootInfo.error };
        }).then(resolve, reject);
      } catch (e) {
        console.error('[PDFBook] 数据解码失败', e);
        D.bootInfo = { error: String(e && e.message || e) };
        reject(e);
      }
    }, 0);
  });
  X.BootReady = bootPromise;

  // PDF UI 钩子挂载（app.js 之后执行，App 已定义但尚未 init）
  function installPdfUI(App) {
    var UI = {};
    var state = App.state;
    function curPage() { return D.pages[state.activePage] || D.pages[0]; }

    App.goToPage = function (idx, opts) {
      opts = opts || {};
      idx = Math.max(0, Math.min(D.pages.length - 1, idx | 0));
      var keepFocus = opts.keepFocus !== undefined ? !!opts.keepFocus : !!(this.stage && this.stage.focusMode);
      if (!keepFocus && this.stage.clearPageFocus) this.stage.clearPageFocus();
      var targetSpread = Math.floor((idx + 1) / 2);
      var self = this;
      var finish = function () {
        self.state._pendingPage = null;
        self.setActivePage(idx, { openTab: opts.openTab || self.state.activeTab || 'model' });
        if (keepFocus && self.stage.focusSinglePage) {
          self.stage.focusSinglePage(idx, false);
          if (self.syncOnePageBtn) self.syncOnePageBtn();
          if (self.updateNav) self.updateNav();
        }
        if (X.Bridge && X.Bridge.emitSpread) X.Bridge.emitSpread(self.stage.spread);
        if (opts.toast) self.showToast(opts.toast);
      };
      if (this.stage.spread === targetSpread && !this.stage.turn && !this.stage._pdfJumping) { finish(); return; }
      this.state._pendingPage = idx;
      this.state.jumping = true;
      var dest = '第 ' + (idx + 1) + ' 页 · ' + D.pages[idx].chapter;
      if (!opts.quiet) this.showToast('正在翻到' + dest + '…', 1200);
      this.stage.goToSpread(targetSpread, true, function () { self.state.jumping = false; finish(); });
    };
    App.jumpToModel = function (id, opts) {
      opts = opts || {};
      var model = D.models[id]; if (!model) return;
      var keepFocus = !!this.stage.focusMode;
      if (!keepFocus && this.stage.clearPageFocus) this.stage.clearPageFocus();
      var self = this;
      var targetSpread = Math.floor((model.page + 1) / 2);
      var finish = function () {
        self.state._pendingPage = null;
        self.state.activeTab = opts.openTab || 'model';
        self.state.activePage = model.page;
        self.applyModelSelection(id, { openTab: self.state.activeTab });
        self.stage.rerenderVisible(id);
        if (keepFocus && self.stage.focusSinglePage) { self.stage.focusSinglePage(model.page, false); if (self.syncOnePageBtn) self.syncOnePageBtn(); }
        if (self.updateNav) self.updateNav();
        if (self.state.activeTab === 'model') self.$panelBody().scrollTop = 0;
        if (opts.toast !== false && !model._quietToast) self.showToast('已定位到第 ' + (model.page + 1) + ' 页：' + (model.cn || model.name) + ' · ' + (model.type === 'molecule' ? '3D 分子模型' : '3D 实验/谱图模型'));
      };
      var lp = this.stage.slotPage(2 * this.stage.spread), rp = this.stage.slotPage(2 * this.stage.spread + 1);
      if ((this.stage.spread === targetSpread || model.page === lp || model.page === rp) && !this.stage.turn) { finish(); return; }
      this.state._pendingPage = model.page;
      this.state.jumping = true;
      this.showToast('正在前往「' + (model.cn || model.name) + '」…', 1400);
      this.stage.goToSpread(targetSpread, true, finish);
    };
    App.showFigure = function (pageIndex, figIndex) {
      var p = D.pages[pageIndex]; if (!p || !p.figs[figIndex]) return;
      var id = PDFBook.peekLocalId(pageIndex, figIndex);
      if (this.state.selectedId === id && this.state.activePage === pageIndex) {
        // 再次点击：收起 3D 骨架，恢复原书插图与本页精标模型
        var fallback = p.pCurated && p.pCurated.length ? ('pc_' + pageIndex + '_' + p.pCurated[0]) : null;
        this.applyModelSelection(fallback, { openTab: 'model' });
        this.stage.rerenderVisible(fallback);
        this.showToast('已收起 3D 骨架，恢复原书插图', 2000);
        return;
      }
      var m = PDFBook.ensureLocalModel(pageIndex, figIndex); if (!m) return;
      m._quietToast = true;
      this.jumpToModel(id, { openTab: 'model' });
      this.stage.rerenderVisible(id);
      this.showToast('已展开插图 3D 骨架 · 再次点击「收起」返回原图', 2400);
    };
    App.onSpreadChange = function (spread, dir) {
      this.state.spread = spread;
      this.updateNav();
      var li = this.stage.slotPage(2 * spread), ri = this.stage.slotPage(2 * spread + 1);
      var pageIndex = (this.state._pendingPage != null) ? this.state._pendingPage : (dir === 'next' ? (li >= 0 ? li : ri) : (ri >= 0 ? ri : li));
      if (pageIndex == null || pageIndex < 0 || pageIndex >= D.pages.length || Math.floor((pageIndex + 1) / 2) !== spread) pageIndex = li >= 0 ? li : ri;
      this.setActivePage(pageIndex, { keepTab: true });
      this.hideHoverTip();
      if (X.Bridge && X.Bridge.emitSpread) X.Bridge.emitSpread(spread);
    };
    App.setActivePage = function (pageIndex, opts) {
      opts = opts || {};
      if (pageIndex < 0 || pageIndex >= D.pages.length) return;
      this.state.activePage = pageIndex;
      var page = D.pages[pageIndex];
      this.updatePageHeader(page);
      var modelId = page.modelId || null;
      if (modelId && !D.models[modelId]) { var mm = modelId.match(/^lf_(\d+)_(\d+)$/); if (mm) PDFBook.ensureLocalModel(+mm[1], +mm[2]); }
      if (opts.openTab) this.state.activeTab = opts.openTab;
      this.applyModelSelection(modelId, { skipHeader: true });
      if (this.stage && this.stage.focusMode && this.stage.focusSinglePage && this.stage.focusPageIndex !== pageIndex) {
        this.stage.focusSinglePage(pageIndex, true);
        if (this.syncOnePageBtn) this.syncOnePageBtn();
      }
      if (this.updateNav) this.updateNav();
    };
    App.updatePageHeader = function (page) {
      var el = document.getElementById('panelPageNo'); if (el) el.textContent = 'PDF ' + pad(page.idx + 1, 3);
      el = document.getElementById('panelChapter'); if (el) el.textContent = page.chapter + ' · ' + String(page.section || '').slice(0, 24);
      el = document.getElementById('panelTitle'); if (el) el.textContent = page.title || page.section || page.chapter;
    };
    App.applyModelSelection = function (id, opts) {
      opts = opts || {};
      this.state.selectedId = id;
      this.state.selectedComponent = null; this.state.selectedAtom = null;
      this.stage.setHighlight(null);
      if (id) {
        var model = D.models[id]; if (!model) { id = null; this.state.selectedId = null; }
        else this.stage.selectModel(id);
      }
      if (!id) this.stage.selectModel(null);
      var page = D.pages[this.state.activePage];
      if (!opts.skipHeader) this.updatePageHeader(page);
      if (opts.openTab) this.state.activeTab = opts.openTab;
      this.updateTabUI(); this.updateQuizBadge(); this.renderActiveTab();
    };
    App.onModelPress = function (id) {
      var mm = D.models[id];
      if (mm && mm.local && mm.page != null && mm.page >= 0 && this.state.activePage !== mm.page) this.state.activePage = mm.page;
      if (this.state.selectedId !== id) this.applyModelSelection(id, { openTab: 'model' });
    };
    App.onModelClick = function (id, hit) {
      var model = D.models[id];
      if (model && model.local && model.page != null && model.page >= 0 && this.state.activePage !== model.page) this.state.activePage = model.page;
      if (this.state.selectedId !== id) this.applyModelSelection(id, { openTab: 'model' });
      if (hit && hit.isSwitch) { if (hit.componentId) this.selectComponent(id, hit.componentId); this.toggleModelDemo(id); return; }
      if (hit && hit.componentId) { this.selectComponent(id, hit.componentId); return; }
      if (hit && hit.atom) { this.selectAtom(id, hit.atom.index); return; }
      this.renderModelTab();
    };
    App.onKeywordClick = function (target, pageIndex, term) {
      if (!D.models[target]) { this.showToast('知识点：' + term); return; }
      this.showToast('知识串联：' + term + ' → ' + (D.models[target].cn || D.models[target].name));
      this.jumpToModel(target, { openTab: 'model' });
    };
    App.onFigureClick = function (pageIndex, figIndex) { this.showFigure(pageIndex, figIndex); };
    App.onLinkClick = function (pageIndex, targetPage) {
      if (targetPage == null || targetPage < 0 || targetPage >= D.pages.length) return;
      this.goToPage(targetPage, { toast: '已沿原书交叉引用跳转到第 ' + (targetPage + 1) + ' 页', openTab: 'model' });
    };
    App.onPageClick = function (pageIndex) {
      var p = D.pages[pageIndex]; if (!p) return;
      if (this.state.activePage !== pageIndex) this.setActivePage(pageIndex, { keepTab: true });
    };
    App.onQuizClick = function (pageIndex) { this.setActivePage(pageIndex, { openTab: 'quiz' }); };

    // ---------- 导航（左侧章节列表 + 目录弹窗 + 搜索） ----------
    App.buildNav = function () {
      var rail = document.getElementById('railList'); if (!rail) return;
      var titleEl = rail.parentElement && rail.parentElement.querySelector('.rail-title small');
      if (titleEl) titleEl.textContent = '56 章 · 1298 PAGES';
      var html = '';
      D.pdfMeta.chapters.forEach(function (ch, ci) {
        var isMain = /^(\d+|1e50)\s/.test(ch.title);
        if (!isMain) return;
        var short = ch.short || ch.title;
        var pages = ch.end - ch.page;
        html += '<button class="rail-item" data-page="' + ch.page + '" title="' + esc(ch.title) + '"><span class="rail-no">' + pad(ci + 1) + '</span><span class="rail-text"><b>' + esc(short) + '</b></span><span class="rail-progress">' + pages + ' 页</span></button>';
      });
      rail.innerHTML = html;
      rail.addEventListener('click', function (e) {
        var b = e.target.closest('[data-page]'); if (!b) return;
        App.closeModal(document.getElementById('tocModal'));
        App.goToPage(+b.getAttribute('data-page'), { toast: '正在前往：' + D.pages[+b.getAttribute('data-page')].chapter });
      });
      // 目录弹窗：全文搜索 + 章节目录
      var toc = document.getElementById('tocList');
      if (toc) {
        toc.innerHTML =
          '<div class="pdf-search-row"><input id="pdfSearchInput" class="pdf-search-input" type="search" placeholder="输入页码、章节名、化合物或任意关键词，如：苯 / 回流 / 立体化学" autocomplete="off"><button id="pdfSearchGo" class="btn-primary pdf-search-btn">检索教材</button></div>' +
          '<div id="pdfSearchInfo" class="pdf-search-info">全书 1,298 页 · 550 条原书目录 · 支持全文关键词检索</div>' +
          '<div id="pdfSearchResults" class="pdf-search-results"></div>' +
          '<div id="pdfTocTree" class="pdf-toc-tree"></div>';
        var tree = '';
        D.pdfMeta.chapters.forEach(function (ch, ci) {
          tree += '<div class="toc-chapter"><button class="toc-chapter-title pdf-ch-link" data-page="' + ch.page + '"><span>' + esc(ch.short || ch.title) + '</span><small>PDF 第 ' + (ch.page + 1) + ' 页 · ' + (ch.end - ch.page) + ' 页</small></button>';
          var subs = D.pdfMeta.toc.filter(function (t) { return t[0] >= 2 && t[2] >= ch.page && t[2] < ch.end; });
          if (subs.length) {
            tree += '<div class="toc-sub-list">';
            subs.slice(0, 40).forEach(function (t) {
              tree += '<button class="toc-row pdf-toc-sub" data-page="' + t[2] + '"><span class="toc-num">' + (t[2] + 1) + '</span><span class="toc-info"><b>' + esc(t[1]) + '</b><small>目录 L' + t[0] + '</small></span></button>';
            });
            if (subs.length > 40) tree += '<div class="toc-more">……本条目还有 ' + (subs.length - 40) + ' 个下级标题，可用上方搜索定位</div>';
            tree += '</div>';
          }
          tree += '</div>';
        });
        document.getElementById('pdfTocTree').innerHTML = tree;
        var timer = null;
        function hl(raw, exp) {
          var s = String(raw == null ? '' : raw);
          var loc = X.SearchNorm ? X.SearchNorm.locate(s, exp) : null;
          if (!loc) return esc(s);
          return esc(s.slice(0, loc.start)) + '<mark>' + esc(s.slice(loc.start, loc.end)) + '</mark>' + esc(s.slice(loc.end));
        }
        function runSearch() {
          var input = document.getElementById('pdfSearchInput'), q = (input.value || '').trim();
          var info = document.getElementById('pdfSearchInfo'), res = document.getElementById('pdfSearchResults');
          if (!q) { res.innerHTML = ''; info.textContent = '全书 1,298 页 · 550 条原书目录 · 支持全文关键词检索（上下标/全半角/常见同义名已规范化）'; App._lastSearchQuery = ''; return; }
          App._lastSearchQuery = q;
          var num = parseInt(q, 10);
          var SN = X.SearchNorm;
          var exp = SN ? SN.expandTerms(q) : { compact: q.toLowerCase(), display: q, terms: [q.toLowerCase()] };
          var pool = {};
          function put(c) { if (!pool[c.page] || pool[c.page].score < c.score) pool[c.page] = c; }
          // 目录条目（含上下标/同义词匹配）
          D.pdfMeta.toc.forEach(function (t) {
            var sc = SN ? SN.scoreDoc({ title: t[1], section: '', text: '' }, exp) : (t[1].toLowerCase().indexOf(exp.compact) >= 0 ? 10 : 0);
            if (sc > 0) put({ page: t[2], title: t[1], sub: '目录 · L' + t[0] + ' · PDF ' + (t[2] + 1), label: '目录', score: sc + 6 + (t[0] <= 2 ? 3 : 0) });
          });
          // 正文页（标题 8 分 / 小节 4 分 / 正文对数饱和词频）
          for (var i = 0; i < D.pages.length; i++) {
            var p = D.pages[i];
            var sc2 = SN ? SN.scoreDoc({ title: p.title || '', section: p.section || '', text: p.txt || '' }, exp)
              : ((p.txt || '').toLowerCase().indexOf(exp.compact) >= 0 ? 3 : 0);
            if (sc2 <= 0) continue;
            var loc = SN ? SN.locate(p.txt, exp) : null;
            var at = loc ? loc.start : 0, len = loc ? (loc.end - loc.start) : q.length;
            var snip = String(p.txt || '').slice(Math.max(0, at - 30), at + len + 54).replace(/\n/g, ' ');
            put({ page: i, title: p.title || ('第 ' + (i + 1) + ' 页'), sub: snip, label: '正文', score: sc2 });
          }
          var results = Object.keys(pool).map(function (k) { return pool[k]; });
          results.sort(function (a, b) { return (b.score - a.score) || (a.page - b.page); });
          var totalHit = results.length;
          results = results.slice(0, 40);
          if (/^\d{1,4}$/.test(q) && num >= 1 && num <= D.pages.length) results.unshift({ page: num - 1, title: '直接前往 PDF 第 ' + num + ' 页', sub: D.pages[num - 1].chapter + ' · ' + D.pages[num - 1].title, label: '页码', score: 999 });
          var synNote = (exp.terms.length > 1) ? (' · 已扩展同义/规范词：' + exp.terms.slice(1, 4).join('、')) : '';
          info.textContent = '关键词「' + q + '」匹配 ' + (totalHit >= 30 ? (totalHit + '+') : Math.max(totalHit, results.length)) + ' 条（目录 + 正文）' + synNote;
          if (!results.length) { res.innerHTML = '<div class="pdf-no-result">未找到相关章节或正文，试试更短的词（如「苯」「醇」「机理」），或检查化学式的写法（CH₄ 与 CH4 均可）。</div>'; return; }
          res.innerHTML = results.map(function (r) {
            return '<button class="pdf-search-item" data-page="' + r.page + '"><span class="ps-tag">' + esc(r.label) + '</span><span class="ps-main"><b>PDF ' + (r.page + 1) + ' · ' + hl(r.title, exp) + '</b><small>' + hl(r.sub, exp) + '</small></span><span class="ps-go">跳转 →</span></button>';
          }).join('');
        }
        document.getElementById('pdfSearchInput').addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(runSearch, 180); });
        document.getElementById('pdfSearchGo').addEventListener('click', runSearch);
        document.getElementById('pdfSearchInput').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); runSearch(); } });
        toc.addEventListener('click', function (e) {
          var b = e.target.closest('[data-page]'); if (!b) return;
          var pg = +b.getAttribute('data-page');
          App.closeModal(document.getElementById('tocModal'));
          App.goToPage(pg, { toast: '已定位到 PDF 第 ' + (pg + 1) + ' 页：' + D.pages[pg].title });
        });
      }
      // 底部统计
      var curatedN = Object.keys(D.models).filter(function (k) { return !D.models[k].local; }).length;
      var warmupN = 0; for (var wk in D.quizzes) warmupN += D.quizzes[wk].length;
      var foot = document.querySelector('.toc-foot span'); if (foot) foot.textContent = '1298 页原书 · ' + curatedN + ' 个精编 3D 模型 · ' + PDFBook.allFiguresCount().toLocaleString() + ' 个干净矢量骨架 · ' + warmupN + ' 道概念热身（旧版模板题）';
    };
    App.updateNav = function () {
      if (this.syncProgress) this.syncProgress();
      var s = this.stage.spread;
      Array.prototype.forEach.call(document.querySelectorAll('#railList [data-page]'), function (el) {
        var pg = D.pages[+el.getAttribute('data-page')]; var cur = D.pages[this.state.activePage];
        var on = cur && pg && (pg.ch === cur.ch);
        el.classList.toggle('active', !!on);
      }, this);
      var counter = document.getElementById('pageCounter'), stitle = document.getElementById('spreadTitle'), topc = document.getElementById('topChapter');
      var bp = document.getElementById('btnPrev'), bn = document.getElementById('btnNext');
      var panel = document.getElementById('panel'), barText = document.querySelector('#panelSheetBar .psb-text');
      var collapsed = panel && panel.classList.contains('m-collapsed');
      if (this.stage.focusMode) {
        var ai = Math.max(0, Math.min(D.pages.length - 1, this.state.activePage)), ap = D.pages[ai];
        if (counter) counter.textContent = 'PDF ' + pad(ai + 1, 3) + ' / ' + D.pages.length;
        if (stitle && ap) stitle.textContent = ap.chapter + ' · ' + (ap.title || ap.section || '');
        if (topc && ap) topc.textContent = ap.chapter + ' / ' + (ap.section || '');
        if (bp) bp.disabled = ai <= 0; if (bn) bn.disabled = ai >= D.pages.length - 1;
        if (barText && collapsed) barText.textContent = 'P.' + (ai + 1) + ' · 点页签展开学习';
        return;
      }
      var li = this.stage.slotPage(2 * s), ri = this.stage.slotPage(2 * s + 1);
      var left = D.pages[li >= 0 ? li : ri], right = D.pages[ri >= 0 ? ri : li];
      if (counter) counter.textContent = (li < 0 ? ('PDF 第 ' + (ri + 1) + ' 页') : ('PDF ' + (left.idx + 1) + '–' + (right.idx + 1))) + ' / ' + D.pages.length;
      if (stitle) stitle.textContent = left.chapter + ' · ' + (left.title || left.section || '');
      if (topc) topc.textContent = left.chapter + ' / ' + (left.section || '');
      if (bp) bp.disabled = s <= 0; if (bn) bn.disabled = s >= D.spreads.length - 1;
      if (barText && collapsed) barText.textContent = '跨页 ' + s + ' · 点页签展开学习';
    };
    App.goToSpread = function (target, fast) {
      var self = this;
      target = Math.max(0, Math.min(D.spreads.length - 1, target));
      if (target === this.stage.spread && !this.stage.turn) { var curi = this.stage.slotPage(target * 2); this.setActivePage(curi >= 0 ? curi : this.stage.slotPage(target * 2 + 1), { openTab: this.state.activeTab || 'model' }); return; }
      this.state.jumping = true;
      this.stage.goToSpread(target, true, function () {
        self.state.jumping = false; var l = self.stage.slotPage(target * 2); self.setActivePage(l >= 0 ? l : self.stage.slotPage(target * 2 + 1), { keepTab: true });
      });
    };
    App.goNext = function () {
      if (this.stage.turn || this.state.jumping) return;
      if (this.stage.focusMode) {
        var ni = this.state.activePage + 1;
        if (ni >= D.pages.length) { this.showToast('已经是最后一页了'); return; }
        this.goToPage(ni, { keepFocus: true, quiet: true });
        return;
      }
      if (this.stage.spread >= this.stage.spreadCount - 1) { this.showToast('已经是最后一页了'); return; }
      this.stage.goNext(false);
    };
    App.goPrev = function () {
      if (this.stage.turn || this.state.jumping) return;
      if (this.stage.focusMode) {
        var pi = this.state.activePage - 1;
        if (pi < 0) { this.showToast('已经是第一页了'); return; }
        this.goToPage(pi, { keepFocus: true, quiet: true });
        return;
      }
      if (this.stage.spread <= 0) { this.showToast('已经是第一页了'); return; }
      this.stage.goPrev(false);
    };

    // ---------- 模型面板 ----------
    App.relatedOf = function (id) {
      var out = [], edges = (D.graph && D.graph.edges) || [], seen = {};
      edges.forEach(function (e) { var other = null; if (e[0] === id) other = e[1]; else if (e[1] === id) other = e[0]; if (other && other !== id && !seen[other]) { seen[other] = 1; out.push({ id: other, rel: e[2] || '相关' }); } });
      return out;
    };
    App.refreshDemoStatus = function () {
      var id = this.state.selectedId; var inst = this.stage && this.stage.modelInstances[id]; if (!inst || !inst.api || !inst.api.toggle) return;
      var api = inst.api, on = api.isOn && api.isOn();
      var label = document.getElementById('modelDemoLabel'), stateEl = document.getElementById('modelDemoState'), read = document.getElementById('modelDemoReading');
      if (!label) return;
      if (id === 'galvanic') { label.textContent = on ? '断开开关 · 停止演示' : '闭合开关 · 开始演示'; stateEl.textContent = on ? '回路闭合 · 电流表偏转 · 铜片产生 H₂↑' : '回路断开 · 电子不流动'; read.textContent = ''; }
      else if (id === 'distillation') { label.textContent = on ? '熄灭酒精灯 · 停止加热' : '点燃酒精灯 · 开始蒸馏'; stateEl.textContent = on ? '加热中 · 蒸气冷凝成馏分' : '未加热 · 装置待机'; read.textContent = '馏出液收集进度 ' + Math.round((api.getProgress ? api.getProgress() : 0) * 100) + '%'; }
      else if (id === 'titration') { var p = api.getProgress ? api.getProgress() : 0; label.textContent = on ? '关闭旋塞 · 暂停滴定' : (p >= 0.999 ? '重新装液 · 再次滴定' : '打开旋塞 · 开始滴定'); stateEl.textContent = on ? '滴定中 · 逐滴加入并振荡' : (p >= 0.999 ? '已达终点 · 浅红色半分钟不褪色' : '旋塞关闭 · 可开始滴加'); read.textContent = '已滴加 ' + api.getReading() + ' / 20.00 mL'; }
      else if (inst.model.type === 'apparatus') {
        label.textContent = on ? '停止动态演示' : '开始动态演示';
        try { stateEl.textContent = (api.getReading ? api.getReading() : '演示中') || ''; } catch (e) { stateEl.textContent = ''; }
        read.textContent = api.getProgress ? ('进程 ' + Math.round(api.getProgress() * 100) + '%') : '';
      }
      var btn = document.getElementById('modelDemoBtn'); if (btn) btn.classList.toggle('on', !!on);
    };
    App.renderModelTab = function (keepScroll) {
      var el = document.getElementById('tab-model'), body = this.$panelBody(), st = body ? body.scrollTop : 0;
      var page = D.pages[this.state.activePage]; if (!page || !el) return;
      var id = this.state.selectedId;
      var m = id ? D.models[id] : null;
      var html = '';
      // 本页 3D 模型与插图列表
      var allCur = (page.curatedIds || []).filter(function (cid) { return (page.pCurated || []).indexOf(cid) < 0; }), figs = page.figs || [], pins = page.pins || [], pcs = page.pCurated || [];
      html += '<div class="pdf-page-models"><div class="section-label"><span>本页 3D 模型与干净骨架 · ' + (pcs.length + allCur.length + figs.length) + ' 个</span><i></i></div>';
      html += '<div class="pdf-chip-row">';
      pcs.forEach(function (cid) {
        var cm = D.models[cid], pcid = 'pc_' + page.idx + '_' + cid; if (!cm) return;
        var on = id === pcid || (m && m.localRef === cid && m.page === page.idx);
        html += '<button class="pdf-model-chip ' + (on ? 'active' : '') + '" data-lcmodel="' + pcid + '" title="本页命中 · RDKit 精标 3D 模型"><span>' + esc(cm.cn || cm.name) + '</span></button>';
      });
      allCur.forEach(function (cid) { var cm = D.models[cid]; if (!cm) return; html += '<button class="pdf-model-chip ' + (cid === id ? 'active' : '') + '" data-cmodel="' + cid + '"><span>' + esc(cm.cn || cm.name) + '</span></button>'; });
      figs.forEach(function (f, fi) {
        var lfid = 'lf_' + page.idx + '_' + fi;
        var active = lfid === id;
        html += '<button class="pdf-fig-chip ' + (active ? 'active' : '') + '" data-fig="' + fi + '" title="' + (active ? '点击收起 3D 骨架，恢复原书插图' : '点击在该插图上方展开可交互 3D 球棍骨架') + '"><b>3D</b><span>' + esc(f.f) + '</span><i>' + (active ? '收起' : '展开') + '</i></button>';
      });
        if (!pcs.length && !allCur.length && !figs.length) html += '<span class="pdf-no-model">本页没有可重建的分子插图，可查看概念热身或关联知识。</span>';
      html += '</div></div>';
      if (m) {
        var typeLabel = m.type === 'molecule' ? '3D 分子模型' : (m.local ? '3D 局部模型' : '3D 实验 / 谱图模型');
        html += '<div class="model-hero"><span class="type-chip ' + m.type + '">' + typeLabel + '</span><span class="model-dot" style="background:' + (m.color || '#2fa78f') + '"></span></div>';
        html += '<div class="model-name-row"><h3>' + esc(m.name) + '</h3><span class="model-cn">' + esc(m.cn) + '</span></div>';
        if (X.Provenance) html += X.Provenance.blockHtml(m);
        if (m.tagline) html += '<p class="model-tagline">' + esc(m.tagline) + '</p>';
        if (m.summary) html += '<p class="model-summary">' + esc(m.summary) + '</p>';
        if (m.equation) html += '<div class="equation-box">' + esc(m.equation) + '</div>';
        if (m.type === 'apparatus' && m.components && m.components.length) {
          html += '<div class="demo-card"><div class="demo-row"><button class="demo-btn" id="modelDemoBtn" data-action="toggle-demo"><span class="demo-dot"></span><span id="modelDemoLabel">开始动态演示</span></button><span class="demo-state" id="modelDemoState"></span></div><div class="demo-reading" id="modelDemoReading"></div><div class="demo-hint">点击模型上的开关 / 加热源，或上方按钮触发动态演示。</div></div>';
        }
        if (m.metrics && m.metrics.length) html += '<div class="section-label"><span>关键数据</span><i></i></div><div class="metrics">' + m.metrics.map(function (x) { var note = X.Provenance ? X.Provenance.tidyNote(x.note || '') : (x.note || ''); return '<div class="metric"><div class="metric-value">' + esc(x.label === '分子式' ? subDigits(x.value) : x.value) + '</div><div class="metric-label">' + esc(x.label) + '</div><div class="metric-note">' + esc(note) + '</div></div>'; }).join('') + '</div>';
        if (m.type === 'molecule') {
          if (this.state.selectedAtom) {
            var ag = this.atomGeometryInfo(m, this.state.selectedAtom.index);
            var provHint = X.Provenance ? X.Provenance.of(m).hint : '数值由三维坐标计算';
            html += '<div class="atom-picked"><span>已选原子</span><b>' + esc(this.state.selectedAtom.name) + ' ' + esc(this.state.selectedAtom.symbol) + ' <i>' + esc(this.state.selectedAtom.symbol) + (this.state.selectedAtom.index + 1) + '</i></b><small>' + esc(provHint) + '；点击模型上其他原子可切换</small>';
            if (ag) {
              html += '<div class="atom-measures">';
              var fLen = X.Provenance ? function (v) { return X.Provenance.fmtLength(m, v); } : function (v) { return v.toFixed(3) + ' Å'; };
              var fAng = X.Provenance ? function (v) { return X.Provenance.fmtAngle(m, v); } : function (v) { return v.toFixed(1) + '°'; };
              if (ag.bonds.length) html += '<div class="am-row"><em>键长</em><div>' + ag.bonds.slice(0, 6).map(function (b) { return '<span class="am-chip">' + esc(ag.atomLabel) + '—' + esc(b.label) + ' <strong>' + esc(fLen(b.len)) + '</strong></span>'; }).join('') + '</div></div>';
              if (ag.angles.length) html += '<div class="am-row"><em>键角</em><div>' + ag.angles.slice(0, 6).map(function (x) { return '<span class="am-chip">∠' + esc(x.a) + '—' + esc(ag.atomLabel) + '—' + esc(x.b) + ' <strong>' + esc(fAng(x.deg)) + '</strong></span>'; }).join('') + '</div></div>';
              html += '</div>';
            }
            html += '</div>';
          }
          html += '<div class="model-actions"><button class="btn-primary" data-action="inspect">放大检视模型</button><button class="btn-ghost" data-action="reset-model">复位模型</button></div>';
          html += '<p class="micro-hint">在书页上：拖拽模型旋转 · 滚轮缩放 · 点击原子高亮查看模型几何；「放大检视」中可点选 2–3 个原子测量（数值精度按上方来源标注，非实验测定）。</p>';
        } else {
          var comps = m.components || []; var sel = null; comps.forEach(function (c) { if (c.id === this.state.selectedComponent) sel = c; }, this);
          html += '<div class="section-label"><span>组件 / 谱峰 · 点击查看原理</span><i></i></div>';
          html += '<div class="comp-chips">' + comps.map(function (c) { return '<button class="comp-chip ' + (sel && sel.id === c.id ? 'active' : '') + '" data-comp="' + c.id + '">' + esc(c.name) + '</button>'; }).join('') + '</div>';
          if (sel) html += '<div class="component-detail"><div class="comp-role">' + esc(sel.role || '') + '</div><h4>' + esc(sel.name) + '</h4><p>' + esc(sel.desc || '') + '</p></div>';
          else html += '<div class="component-empty">点选组件/谱峰，或直接点击三维模型上的对应部件。</div>';
          html += '<div class="model-actions"><button class="btn-primary" data-action="inspect">放大检视</button><button class="btn-ghost" data-action="reset-model">复位模型</button></div>';
        }
        html += '<div class="section-label"><span>原理要点</span><i></i></div><div class="principle-card">' + esc(m.principle || '') + '</div>';
        // 教材出处 & 相关章节
        var relPages = PDFBook.findRelatedPages(m, 7);
        html += '<div class="section-label"><span>教材出处 · 相关章节</span><i></i></div><div class="pdf-related-pages">';
        if (m.local) html += '<button class="pdf-page-chip" data-gopage="' + m.page + '"><b>本页 P' + (m.page + 1) + '</b><small>' + esc(D.pages[m.page].chapter) + '</small></button>';
        relPages.forEach(function (r) { html += '<button class="pdf-page-chip" data-gopage="' + r.page + '"><b>P' + (r.page + 1) + ' · ' + esc(r.term) + '</b><small>' + esc(r.ch) + '</small></button>'; });
        html += '</div>';
        var rel = this.relatedOf(m.localRef || id);
        if (rel.length) {
          html += '<div class="section-label"><span>知识串联</span><i></i></div><div class="related-row">';
          rel.slice(0, 8).forEach(function (r) { var rm = D.models[r.id] || D.graph.nodes.filter(function (n) { return n.id === r.id; })[0]; var label = rm ? (rm.cn || rm.name || rm.label) : r.id; html += '<button class="related-chip" data-related="' + r.id + '" title="' + esc(r.rel) + '">' + esc(label) + '<small>' + esc(r.rel) + '</small></button>'; });
          html += '</div>';
        }
      } else {
        html += '<div class="empty-card"><div class="empty-ic">📖</div><h3>' + esc(page.title || '原书阅读') + '</h3><p>当前页没有可重建的分子模型。原书排版、反应式与正文均完整保留；可点击书页上的关键词热区、原书蓝色交叉引用，或上方其他页的 3D 模型与概念热身。</p><button class="btn-primary" data-action="open-quiz">打开概念热身 →</button></div>';
      }
      el.innerHTML = html;
      if (keepScroll && body) body.scrollTop = st;
      this.refreshDemoStatus();
    };

    // ---------- 知识串联（自适应节点列表 + 图） ----------
    App.renderGraphTab = function () {
      var el = document.getElementById('tab-graph'); if (!el) return;
      var g = D.graph;
      var models = g.nodes.filter(function (n) { return n.kind === 'model' && D.models[n.id]; });
      var concepts = g.nodes.filter(function (n) { return n.kind === 'concept'; });
      var selected = this.state.selectedId, focus = this.state.graphFocus;
      var selectedRef = selected && D.models[selected] ? (D.models[selected].localRef || selected) : selected;
      var active = focus || selectedRef;
      var html = '<div class="graph-head"><span class="type-chip">知识串联</span><span class="graph-count">' + models.length + ' 模型 · ' + concepts.length + ' 概念 · ' + g.edges.length + ' 关联</span></div>';
      html += '<p class="graph-intro">点击任意节点跳转到教材对应页的 3D 模型；选中模型会高亮其全书相关章节与关键词。</p>';
      if (focus) {
        var fn = g.nodes.filter(function (n) { return n.id === focus; })[0];
        if (fn) {
          html += '<div class="graph-focus-card"><div class="gf-title">' + esc(fn.label) + '</div><p>' + esc(fn.desc || '') + '</p></div>';
          var rels = this.relatedOf(focus);
          html += '<div class="graph-list">';
          rels.forEach(function (r) { var rm = D.models[r.id]; if (!rm) return; html += '<button class="graph-item" data-node="' + r.id + '"><span class="gi-kind model">模型</span><span class="gi-label">' + esc(rm.cn || rm.name) + '</span><small>' + esc(r.rel) + ' →</small></button>'; });
          html += '</div><button class="graph-clear" data-graph-clear="1">返回全部知识点</button>';
        }
      } else if (selected && D.models[selected]) {
        var sm = D.models[selected];
        var rs = this.relatedOf(selectedRef);
        var center = sm.cn || sm.name || sm.label || selected;
        var W = 360, H = 270, cx = 180, cy = 140;
        var n = Math.min(rs.length, 10), pos = {};
        pos[selected] = { x: cx, y: cy };
        rs.slice(0, 10).forEach(function (r, i) { var a = -Math.PI / 2 + i * 2 * Math.PI / Math.max(1, n); pos[r.id] = { x: cx + 122 * Math.cos(a), y: cy + 98 * Math.sin(a) }; });
        var svg = '<svg class="kg-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="当前模型关联图">';
        svg += '<rect x="1" y="1" width="' + (W - 2) + '" height="' + (H - 2) + '" rx="18" fill="#fbf8f0" stroke="#e3d9c6"/>';
        rs.slice(0, 10).forEach(function (r) {
          var b = pos[r.id]; if (!b) return;
          svg += '<line x1="' + cx + '" y1="' + cy + '" x2="' + b.x.toFixed(1) + '" y2="' + b.y.toFixed(1) + '" stroke="#d58a2e" stroke-width="2" stroke-opacity="0.75"/>';
        });
        rs.slice(0, 10).forEach(function (r) {
          var rm = D.models[r.id] || g.nodes.filter(function (x) { return x.id === r.id; })[0]; if (!rm) return;
          var b = pos[r.id]; var isModel = !!D.models[r.id];
          var label = (rm.cn || rm.name || rm.label || r.id).slice(0, 4);
          svg += '<g class="kg-node" data-node="' + r.id + '" style="cursor:pointer"><circle cx="' + b.x.toFixed(1) + '" cy="' + b.y.toFixed(1) + '" r="' + (isModel ? 21 : 24) + '" fill="' + (isModel ? '#178477' : '#f7e4c1') + '" stroke="' + (isModel ? '#0b4d46' : '#c89545') + '" stroke-width="1.4"/><text x="' + b.x.toFixed(1) + '" y="' + (b.y + 0.5).toFixed(1) + '" text-anchor="middle" dominant-baseline="central" font-size="9" font-weight="700" fill="' + (isModel ? '#ffffff' : '#5b3e15') + '" style="pointer-events:none">' + esc(label) + '</text></g>';
        });
        svg += '<circle cx="' + cx + '" cy="' + cy + '" r="32" fill="#0b5f56" stroke="#ffcf7a" stroke-width="3"/><text x="' + cx + '" y="' + (cy + 1) + '" text-anchor="middle" dominant-baseline="central" font-size="10" font-weight="700" fill="#ffffff" style="pointer-events:none">' + esc(center.slice(0, 5)) + '</text></svg>';
        html += '<div class="graph-head" style="margin-top:4px"><span class="type-chip">当前模型关联</span></div>' + svg;
        html += '<div class="graph-list">';
        rs.forEach(function (r) { var rm = D.models[r.id] || g.nodes.filter(function (x) { return x.id === r.id; })[0]; var label = rm ? (rm.cn || rm.name || rm.label) : r.id; html += '<button class="graph-item" data-node="' + r.id + '"><span class="gi-kind model">' + (D.models[r.id] ? '模型' : '概念') + '</span><span class="gi-label">' + esc(label) + '</span><small>' + esc(r.rel) + ' →</small></button>'; });
        html += '</div>';
      } else {
        html += '<div class="graph-list">';
        concepts.forEach(function (c) { html += '<button class="graph-item" data-node="' + c.id + '"><span class="gi-kind concept">概念</span><span class="gi-label">' + esc(c.label) + '</span><small>' + esc((c.desc || '').slice(0, 22)) + '… →</small></button>'; });
        html += '</div>';
      }
      html += '<div class="section-label"><span>核心模型速查 · 点击直达教材页</span><i></i></div><div class="pdf-chip-row">';
      models.slice(0, 60).forEach(function (n) { var mm = D.models[n.id] || {}; html += '<button class="pdf-model-chip" data-node="' + n.id + '">' + esc(n.label || mm.cn || n.id) + '</button>'; });
      html += '</div>';
      el.innerHTML = html;
    };
    App.onGraphClick = function (e) {
      var clear = e.target.closest('[data-graph-clear]'); if (clear) { this.state.graphFocus = null; this.renderGraphTab(); return; }
      var nodeEl = e.target.closest('[data-node]'); if (!nodeEl) return;
      var id = nodeEl.getAttribute('data-node');
      var node = (D.graph.nodes || []).filter(function (n) { return n.id === id; })[0]; if (!node) return;
      if (D.models[id]) { this.state.graphFocus = null; this.jumpToModel(id, { openTab: 'model' }); }
      else { this.state.graphFocus = (this.state.graphFocus === id ? null : id); this.renderGraphTab(); }
    };

    // ---------- 悬停提示扩展 ----------
    App.onHover = function (info) {
      this.state.hoverInfo = info || null;
      var tip = document.getElementById('hoverTip'); if (!tip) return;
      if (!info) { tip.classList.remove('show'); return; }
      var text = '';
      if (info.type === 'model') {
        var m = D.models[info.modelId] || {};
        if (info.componentId) { var comp = (m.components || []).filter(function (c) { return c.id === info.componentId; })[0]; text = comp ? (comp.name + ' · ' + (comp.role || '') + ' · 点击查看原理') : ((m.cn || '') + ' · 点击选择'); }
        else if (info.atom) text = info.atom.name + '原子 ' + info.atom.symbol + ' · 点击高亮';
        else if (info.bondLen) text = '共价键 · 键长 ' + (X.Provenance ? X.Provenance.fmtLength(m, Number(info.bondLen)) : (Number(info.bondLen).toFixed(3) + ' Å')) + ' · 点击原子可查看相连的键长/键角';
        else text = (m.cn || m.name || '') + (m.type === 'molecule' ? ' · 拖拽旋转 / 滚轮缩放 / 点击选择' : ' · 点击选择 / 拖拽旋转');
      } else if (info.type === 'keyword') { var km = D.models[info.target]; text = '知识串联：' + info.term + ' → ' + (km ? (km.cn || km.name) : info.target) + ' · 点击前往'; }
      else if (info.type === 'quiz') text = '打开本页概念热身 · 即时反馈解析';
      else if (info.type === 'corner') text = '按住并拖拽页角翻页';
      else if (info.type === 'figure') { var pg = D.pages[info.pageIndex], f = pg && pg.figs[info.figIndex]; text = f ? ('教材插图 · ' + f.f + ' · 点击生成 3D 模型') : '点击生成 3D 模型'; }
      else if (info.type === 'link') text = '原书交叉引用 · 点击跳转到 PDF 第 ' + (info.targetPage + 1) + ' 页';
      tip.textContent = text;
      tip.classList.add('show'); this.positionHoverTip();
    };

    // ---------- 页内事件委托扩展（fig chip / curated chip / related page / open-quiz） ----------
    var tabModel = document.getElementById('tab-model');
    if (tabModel) tabModel.addEventListener('click', function (e) {
      var fig = e.target.closest('[data-fig]');
      if (fig) { App.showFigure(App.state.activePage, +fig.getAttribute('data-fig')); return; }
      var lcm = e.target.closest('[data-lcmodel]');
      if (lcm) { App.applyModelSelection(lcm.getAttribute('data-lcmodel'), { openTab: 'model' }); return; }
      var cm = e.target.closest('[data-cmodel]');
      if (cm) { App.jumpToModel(cm.getAttribute('data-cmodel'), { openTab: 'model' }); return; }
      var gp = e.target.closest('[data-gopage]');
      if (gp) { App.goToPage(+gp.getAttribute('data-gopage'), { toast: '已跳转到相关教材页' }); return; }
      var a = e.target.closest('[data-action="open-quiz"]');
      if (a) { App.setTab('quiz'); return; }
    });

    // ---------- 手机端：单页阅读 + 可折叠学习面板 ----------
    App.isMobileSheet = function () {
      return window.innerWidth <= 820 || (window.innerWidth <= 1024 && window.innerHeight <= 500 && window.innerWidth > window.innerHeight);
    };
    App.syncOnePageBtn = function () {
      var one = document.getElementById('btnOnePage'); if (!one || !this.stage) return;
      var mobile = this.isMobileSheet();
      var on = !!this.stage.focusMode;
      one.classList.toggle('on', on);
      var sp = one.querySelector('span');
      if (sp) sp.textContent = mobile ? (on ? '对开总览' : '单页阅读') : (on ? '退出近读' : '单页近读');
      one.title = mobile ? (on ? '切换为双页摊开总览' : '放大到单页阅读当前页') : (on ? '退出单页近读，返回双页立体视图' : '放大居中阅读当前页原书矢量文字，再次点击返回双页立体视图');
      one.setAttribute('aria-pressed', on ? 'true' : 'false');
    };
    App.setSheetCollapsed = function (collapsed) {
      var p = document.getElementById('panel'); if (!p) return;
      p.classList.toggle('m-collapsed', !!collapsed);
      var bar = document.getElementById('panelSheetBar');
      if (bar) {
        bar.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
        var t = bar.querySelector('.psb-text');
        if (t) t.textContent = collapsed ? ('P.' + (this.state.activePage + 1) + ' · 点页签展开学习') : '学习面板 · 点此收起看大页';
      }
      var st = this.stage;
      if (st) {
        requestAnimationFrame(function () { st.resize(); });
        setTimeout(function () { st.resize(); }, 40);
        setTimeout(function () { st.resize(); }, 260);
      }
      if (this.updateNav) this.updateNav();
    };

    var origSetTab = App.setTab;
    App.setTab = function (tab) {
      var r = origSetTab.apply(this, arguments);
      if (this.isMobileSheet && this.isMobileSheet()) this.setSheetCollapsed(false);
      return r;
    };

    var origInit = App.init;
    App.init = function () {
      var r = origInit.apply(this, arguments);
      if (!this.stage) return r;
      var self = this;
      // 学习面板抽屉条
      var bar = document.getElementById('panelSheetBar');
      if (bar) bar.addEventListener('click', function () {
        var p = document.getElementById('panel');
        self.setSheetCollapsed(!(p && p.classList.contains('m-collapsed')));
      });
      if (this.syncMobileClasses) this.syncMobileClasses();
      if (this.isMobileSheet()) {
        this.stage.focusSinglePage(this.state.activePage, false);
        this.setSheetCollapsed(true);
        // 宿主（StudyScape）已有自己的手机书页栏与全屏入口；嵌入时不再弹长提示遮住首屏书页。
        if (window.parent === window) setTimeout(function () { self.showToast('单页阅读已开启：左右滑动翻页 · 双指缩放或双击放大 · 底部按钮逐页翻', 3400); }, 600);
      } else {
        this.setSheetCollapsed(false);
      }
      this.syncOnePageBtn();
      this.updateNav();
      return r;
    };

    App.syncMobileClasses = function () {
      var ms = this.isMobileSheet();
      var land = ms && window.innerWidth > window.innerHeight && window.innerHeight <= 500;
      document.documentElement.classList.toggle('m-sheet', !!ms);
      document.documentElement.classList.toggle('m-land', !!land);
    };
    App.syncMobileClasses();
    var lastMobile = App.isMobileSheet();
    window.addEventListener('resize', function () {
      App.syncMobileClasses();
      clearTimeout(App._mResizeTimer);
      App._mResizeTimer = setTimeout(function () {
        App.syncMobileClasses();
        var nowM = App.isMobileSheet();
        if (nowM !== lastMobile && App.stage) {
          lastMobile = nowM;
          if (nowM) { App.stage.focusSinglePage(App.state.activePage, false); App.setSheetCollapsed(true); }
          else { App.stage.clearPageFocus(); App.setSheetCollapsed(false); }
          App.syncOnePageBtn(); App.updateNav();
        } else if (App.stage && App.stage.focusMode) {
          App.updateNav();
        }
      }, 180);
    });

    // ---------- 舞台工具：阅读进度条 / 跳页弹窗 / 原图对照 / 章节跳转 ----------
    function mainChapters() {
      return (D.pdfMeta.chapters || []).filter(function (ch) { return /^(\d+|1e50)\s/.test(ch.title); });
    }
    function curChapterIndex() {
      var arr = mainChapters(), pg = App.state.activePage, best = -1;
      for (var i = 0; i < arr.length; i++) { if (arr[i].page <= pg) best = i; else break; }
      return best;
    }
    function submitJump(raw) {
      var v = String(raw == null ? '' : raw).trim();
      if (!v) return;
      var num = parseInt(v, 10);
      if (/^\d{1,4}$/.test(v) && num >= 1 && num <= D.pages.length) {
        App.closeModal(document.getElementById('jumpModal'));
        App.goToPage(num - 1, { toast: '已翻到 PDF 第 ' + num + ' 页 · ' + D.pages[num - 1].chapter });
        return;
      }
      var q = v.toLowerCase();
      for (var i = 0; i < D.pages.length; i++) { if ((D.pages[i].txt || '').toLowerCase().indexOf(q) >= 0) { App.closeModal(document.getElementById('jumpModal')); App.goToPage(i, { toast: '已定位到首次出现「' + v + '」的 PDF 第 ' + (i + 1) + ' 页' }); return; } }
      for (var j = 0; j < D.pdfMeta.toc.length; j++) { if (D.pdfMeta.toc[j][1].indexOf(v) >= 0) { App.closeModal(document.getElementById('jumpModal')); App.goToPage(D.pdfMeta.toc[j][2], { toast: '已定位到章节：' + D.pdfMeta.toc[j][1] }); return; } }
      App.showToast('没有找到「' + v + '」，可点右上角「目录」使用全文搜索。');
    }
    function buildJumpModal() {
      var modal = document.createElement('div');
      modal.id = 'jumpModal'; modal.className = 'modal hidden jump-modal';
      modal.setAttribute('role', 'dialog'); modal.setAttribute('aria-modal', 'true'); modal.setAttribute('aria-label', '跳页与页码直达');
      modal.innerHTML =
        '<div class="jump-card">' +
          '<div class="modal-head"><div><span class="eyebrow">GO TO PAGE</span><h2>跳页 · 页码直达</h2></div><button id="jumpClose" class="icon-close" aria-label="关闭跳页">✕</button></div>' +
          '<div class="pdf-search-row jump-row"><input id="jumpInput" class="pdf-search-input" type="text" autocomplete="off" placeholder=""><button id="jumpGo" class="btn-primary pdf-search-btn">跳转</button></div>' +
          '<div id="jumpChips" class="jump-chips"></div>' +
          '<div class="jump-hint">输入纯数字直达该 PDF 页；输入关键词自动定位全书首次出现页。也可用「目录」进行全文检索。</div>' +
        '</div>';
      document.body.appendChild(modal);
      modal.addEventListener('click', function (e) {
        if (e.target === modal || e.target.closest('#jumpClose')) { App.closeModal(modal); return; }
        var chip = e.target.closest('[data-jump-page]');
        if (chip) { App.closeModal(modal); var pg = +chip.getAttribute('data-jump-page'); App.goToPage(pg, { toast: '已前往：' + D.pages[pg].chapter }); }
      });
      document.getElementById('jumpGo').addEventListener('click', function () { submitJump(document.getElementById('jumpInput').value); });
      var inp = document.getElementById('jumpInput');
      inp.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); submitJump(inp.value); }
        else if (e.key === 'Escape') { e.stopPropagation(); App.closeModal(modal); }
      });
    }
    function openJumpModal() {
      var modal = document.getElementById('jumpModal');
      if (!modal) { buildJumpModal(); modal = document.getElementById('jumpModal'); }
      var arr = mainChapters(), ci = curChapterIndex();
      var chips = '';
      if (ci > 0) chips += '<button class="pdf-model-chip" data-jump-page="' + arr[ci - 1].page + '" title="' + esc(arr[ci - 1].title) + '">⇤ 上一章 · P' + (arr[ci - 1].page + 1) + '</button>';
      if (ci >= 0) chips += '<button class="pdf-model-chip" data-jump-page="' + arr[ci].page + '" title="' + esc(arr[ci].title) + '">◈ 本章起始 · P' + (arr[ci].page + 1) + '</button>';
      if (ci >= 0 && ci < arr.length - 1) chips += '<button class="pdf-model-chip" data-jump-page="' + arr[ci + 1].page + '" title="' + esc(arr[ci + 1].title) + '">下一章 ⇥ · P' + (arr[ci + 1].page + 1) + '</button>';
      document.getElementById('jumpChips').innerHTML = chips;
      var inp = document.getElementById('jumpInput');
      inp.value = '';
      inp.placeholder = '页码 1–' + D.pages.length + '，或关键词（如：苯、回流、SN2）';
      App.openModal(modal);
      try { inp.focus(); } catch (e) { }
    }
    function injectProgressBar() {
      var stageEl = document.getElementById('stage');
      if (!stageEl || document.getElementById('pdfProgress')) return;
      var wrap = document.createElement('div');
      wrap.id = 'pdfProgress'; wrap.className = 'pdf-progress';
      wrap.setAttribute('role', 'slider'); wrap.setAttribute('tabindex', '0');
      wrap.setAttribute('aria-label', '全书阅读进度：点击或拖动快速定位页码，聚焦后可用方向键翻页');
      wrap.setAttribute('aria-valuemin', '1'); wrap.setAttribute('aria-valuemax', String(D.pages.length));
      wrap.innerHTML = '<div class="pp-track"><div class="pp-fill" id="ppFill"></div><div class="pp-ticks" id="ppTicks" aria-hidden="true"></div><div class="pp-knob" id="ppKnob" aria-hidden="true"></div></div><div class="pp-bubble hidden" id="ppBubble"></div>';
      stageEl.appendChild(wrap);
      var th = '';
      mainChapters().forEach(function (ch) { th += '<i style="left:' + (ch.page / Math.max(1, D.pages.length - 1) * 100).toFixed(2) + '%"></i>'; });
      wrap.querySelector('#ppTicks').innerHTML = th;
      var track = wrap.querySelector('.pp-track'), fill = wrap.querySelector('#ppFill'), knob = wrap.querySelector('#ppKnob'), bubble = wrap.querySelector('#ppBubble');
      var dragging = false;
      function fracAt(clientX) {
        var r = track.getBoundingClientRect();
        return Math.max(0, Math.min(1, (clientX - r.left) / Math.max(1, r.width)));
      }
      function pageAt(frac) { return Math.max(0, Math.min(D.pages.length - 1, Math.round(frac * (D.pages.length - 1)))); }
      function paintFrac(frac) {
        var pct = (frac * 100).toFixed(2) + '%';
        fill.style.width = pct; knob.style.left = pct;
      }
      function showBubble(frac, pg) {
        var p = D.pages[pg];
        bubble.innerHTML = '<b>PDF 第 ' + (pg + 1) + ' 页 / ' + D.pages.length + '</b><span>' + esc(p.chapter || '') + (p.title ? ' · ' + esc(p.title) : '') + '</span>';
        bubble.style.left = Math.max(80, Math.min(track.clientWidth - 80, frac * track.clientWidth)) + 'px';
        bubble.classList.remove('hidden');
        wrap.setAttribute('aria-valuenow', String(pg + 1));
        wrap.setAttribute('aria-valuetext', 'PDF 第 ' + (pg + 1) + ' 页 / 共 ' + D.pages.length + ' 页 · ' + (p.chapter || ''));
      }
      wrap.addEventListener('pointerdown', function (e) {
        if (e.button !== undefined && e.button !== 0) return;
        dragging = true; wrap.classList.add('dragging');
        try { wrap.setPointerCapture(e.pointerId); } catch (er) { }
        var frac = fracAt(e.clientX);
        paintFrac(frac); showBubble(frac, pageAt(frac));
        e.preventDefault();
      });
      wrap.addEventListener('pointermove', function (e) {
        var frac = fracAt(e.clientX), pg = pageAt(frac);
        if (dragging) { paintFrac(frac); showBubble(frac, pg); }
        else showBubble(frac, pg);
      });
      wrap.addEventListener('pointerleave', function () { if (!dragging) bubble.classList.add('hidden'); });
      wrap.addEventListener('pointerup', function (e) {
        if (!dragging) return;
        dragging = false; wrap.classList.remove('dragging');
        bubble.classList.add('hidden');
        var frac = fracAt(e.clientX), pg = pageAt(frac);
        paintFrac(frac);
        App.goToPage(pg, { toast: '已定位到 PDF 第 ' + (pg + 1) + ' 页 · ' + D.pages[pg].chapter });
      });
      wrap.addEventListener('pointercancel', function () { dragging = false; wrap.classList.remove('dragging'); bubble.classList.add('hidden'); App.syncProgress(); });
      wrap.addEventListener('keydown', function (e) {
        var cur = App.state.activePage, tgt = -1;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') tgt = cur + 1;
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') tgt = cur - 1;
        else if (e.key === 'Home') tgt = 0;
        else if (e.key === 'End') tgt = D.pages.length - 1;
        else if (e.key === 'Escape') { wrap.blur(); return; }
        if (tgt < 0 || tgt > D.pages.length - 1) return;
        e.preventDefault(); e.stopPropagation();
        App.goToPage(tgt, { quiet: true, toast: '已定位到 PDF 第 ' + (tgt + 1) + ' 页 · ' + D.pages[tgt].chapter });
      });
      // 与 updateNav 同步：进度条反映当前阅读位置
      App.syncProgress = function () {
        var n = D.pages.length;
        var pg = Math.max(0, Math.min(n - 1, this.state.activePage));
        paintFrac(pg / Math.max(1, n - 1));
        wrap.setAttribute('aria-valuenow', String(pg + 1));
        wrap.setAttribute('aria-valuetext', 'PDF 第 ' + (pg + 1) + ' 页 / 共 ' + n + ' 页 · ' + (D.pages[pg].chapter || ''));
      };
      App.syncProgress();
    }
    function injectTools() {
      var tools = document.querySelector('.view-tools');
      if (tools && !document.getElementById('btnOrig')) {
        injectProgressBar();
        var jo = document.createElement('button'); jo.id = 'btnJump'; jo.className = 'view-btn'; jo.title = '打开跳页弹窗：输入 PDF 页码或关键词直接翻到该页';
        jo.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M5 5h14v14H5z" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8.5 9h7M8.5 12h7M8.5 15h4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg><span>跳页</span>';
        tools.appendChild(jo);
        jo.addEventListener('click', function () { openJumpModal(); });
        var orig = document.createElement('button'); orig.id = 'btnOrig'; orig.className = 'view-btn'; orig.title = '切换查看原书二维插图与 3D 替换视图';
        orig.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M4 6h16v12H4z" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M4 15l4.5-4 3.5 3 3-2.5L20 15" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg><span>原图对照</span>';
        tools.appendChild(orig);
        orig.addEventListener('click', function () {
          D.pdfShowOriginal = !D.pdfShowOriginal;
          orig.classList.toggle('on', !!D.pdfShowOriginal);
          orig.querySelector('span').textContent = D.pdfShowOriginal ? '3D 替换' : '原图对照';
          App.stage.rerenderVisible(App.state.selectedId);
          App.showToast(D.pdfShowOriginal ? '已切换为原书二维插图对照（3D 模型仍悬浮可交互）' : '已切回 3D 智能替换视图', 2000);
        });
        var one = document.createElement('button'); one.id = 'btnOnePage'; one.className = 'view-btn'; one.title = '放大居中阅读当前页原书矢量文字，再次点击返回双页立体视图（快捷键 P）';
        one.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M6 4h12v16H6z" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M9 8h6M9 11h6M9 14h4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg><span>单页近读</span>';
        tools.appendChild(one);
        one.addEventListener('click', function () { App._pdfToggleOnePage(); });
        var btnReset = document.getElementById('btnReset');
        if (btnReset) btnReset.addEventListener('click', function () { setTimeout(function () { App.syncOnePageBtn(); App.updateNav(); }, 20); });
      }
      // 底部页码条点击 → 跳页弹窗（页码直达的第二个入口）
      var pmeta = document.querySelector('.page-dock .page-meta');
      if (pmeta && !pmeta._jumpWired) {
        pmeta._jumpWired = true;
        pmeta.classList.add('page-meta-clickable');
        pmeta.title = '点击打开跳页：输入页码直达，或拖动顶部阅读进度条快速定位';
        pmeta.addEventListener('click', function () { openJumpModal(); });
      }
      var rt = document.querySelector('.rail-tip');
      if (rt) rt.innerHTML = '<kbd>←</kbd><kbd>→</kbd> 翻页 · <kbd>[</kbd><kbd>]</kbd> 跳章<br><kbd>?</kbd> 全部快捷键 · 拖页角手动翻页';
      var stats = document.querySelector('.brand-sub'); if (stats) stats.textContent = 'Clayden《有机化学》第二版 · 1298 页原书 · 分子结构 3D 重建';
      var edition = document.querySelector('.brand-edition'); if (edition) edition.textContent = 'Clayden 有机化学 · 全书增强版';
      var hint = document.getElementById('stageHint'); if (hint) hint.innerHTML = '<span class="hint-dot"></span>拖拽旋转 · 滚轮缩放 · 点击 3D 模型或「3D」徽标展开 · 点击琥珀色高亮词/蓝色交叉引用跳转 · 拖右下页角翻页';
    }
    // 章节级跳转（[ / ]）：上一章 / 下一章起始页；已在本章开头不足 4 页时再按 [ 直达上一章
    App.chapterJump = function (dir) {
      var arr = mainChapters();
      if (!arr.length) { App.showToast('当前没有章节目录'); return; }
      var ci = curChapterIndex();
      if (dir < 0) {
        if (ci < 0) { App.showToast('已经在第一章了'); return; }
        var p = D.pages[App.state.activePage];
        var tgt = (ci > 0 && p && (p.idx - arr[ci].page) < 4) ? ci - 1 : ci;
        App.goToPage(arr[tgt].page, { toast: '已前往：' + arr[tgt].title });
      } else {
        if (ci >= arr.length - 1) { App.showToast('已经是最后一章了'); return; }
        var next = arr[Math.max(0, ci + 1)];
        App.goToPage(next.page, { toast: '已前往：' + next.title });
      }
    };
    // Home / End：全书首末页
    App.jumpEdge = function (which) {
      var n = D.pages.length;
      App.goToPage(which ? n - 1 : 0, { toast: which ? '已到全书最后一页（PDF 第 ' + n + ' 页）' : '已回到全书开篇（封面）' });
    };
    // 单页近读开关（按钮 / P 键共用）
    App._pdfToggleOnePage = function () {
      if (App.stage.focusMode) App.stage.clearPageFocus();
      else App.stage.focusSinglePage(App.state.activePage, false);
      App.syncOnePageBtn();
      App.updateNav();
    };
    // 安装完成后立即执行的 DOM 增强（待 App.init 前 DOM 已解析）
    injectTools();
    App._pdfInjected = true;
  }

  bootPromise.then(function () {
    if (D.isPDFBook && X.App) installPdfUI(X.App);
  });
})(window);

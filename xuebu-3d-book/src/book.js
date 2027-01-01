/* ============================================================
 * 3D 立体书舞台
 * - 真实厚度：布面精装封面 + 纸页书芯 + 侧边纸页纹理
 * - 物理翻页：48 段可弯曲纸页，绕书脊旋转，可拖拽页角
 * - 纸面纹理：PageRenderer 渲染的 960×1344 教材页
 * - 模型：悬浮于图区上方，可点选、拖拽旋转、滚轮缩放
 * ============================================================ */
(function (root) {
  var X = (root.Xuebu = root.Xuebu || {});
  var W = 3.15, H = 4.4, GAP = 0.04, PAGE_H = H - 0.07;
  var TABLE_Y = -0.11, COVER_T = 0.045, BLOCK_T = 0.115;
  var TOP_Y = TABLE_Y + COVER_T + BLOCK_T; // 0.05
  var LEAF_W = W - GAP, LEAF_H = H - 0.07, SEGS = 48, CURL = 0.56;

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function easeInOutCubic(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }

  // ---------- 环境贴图 ----------
  function makeTableTexture() {
    var c = document.createElement('canvas'); c.width = c.height = 1024;
    var g = c.getContext('2d');
    var gr = g.createRadialGradient(470, 420, 50, 512, 512, 760);
    gr.addColorStop(0, '#eee4d3'); gr.addColorStop(0.5, '#e1d4c0'); gr.addColorStop(1, '#c7b69e');
    g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024);
    var rnd = (function (a) { return function () { a |= 0; a = (a + 0x6d2b79f5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; })(77123);
    for (var i = 0; i < 240; i++) {
      var y = rnd() * 1024, x = rnd() * 1024, len = 80 + rnd() * 360;
      g.strokeStyle = 'rgba(120,90,55,' + (0.025 + rnd() * 0.04) + ')'; g.lineWidth = 0.8 + rnd() * 1.6;
      g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + len * 0.3, y + (rnd() - 0.5) * 8, x + len * 0.6, y + (rnd() - 0.5) * 8, x + len, y + (rnd() - 0.5) * 6); g.stroke();
    }
    var tx = new THREE.CanvasTexture(c); tx.encoding = THREE.sRGBEncoding; tx.anisotropy = 4; return tx;
  }
  function makeClothTexture() {
    var c = document.createElement('canvas'); c.width = c.height = 256;
    var g = c.getContext('2d'); g.fillStyle = '#1b443c'; g.fillRect(0, 0, 256, 256);
    for (var i = 0; i < 256; i += 4) {
      g.strokeStyle = 'rgba(255,255,255,0.035)'; g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.stroke();
      g.strokeStyle = 'rgba(0,0,0,0.06)'; g.beginPath(); g.moveTo(0, i); g.lineTo(256, i); g.stroke();
    }
    var tx = new THREE.CanvasTexture(c); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(4, 4); tx.encoding = THREE.sRGBEncoding; return tx;
  }
  function makeEdgeTexture() {
    var c = document.createElement('canvas'); c.width = 128; c.height = 512;
    var g = c.getContext('2d'); g.fillStyle = '#e8dcc4'; g.fillRect(0, 0, 128, 512);
    for (var y = 0; y < 512; y += 4) {
      g.fillStyle = y % 8 === 0 ? 'rgba(120,95,60,0.22)' : 'rgba(255,255,255,0.35)';
      g.fillRect(0, y, 128, 1.2);
    }
    var sh = g.createLinearGradient(0, 0, 0, 512); sh.addColorStop(0, 'rgba(80,55,25,0.24)'); sh.addColorStop(0.15, 'rgba(80,55,25,0)'); sh.addColorStop(0.85, 'rgba(80,55,25,0)'); sh.addColorStop(1, 'rgba(80,55,25,0.3)');
    g.fillStyle = sh; g.fillRect(0, 0, 128, 512);
    var tx = new THREE.CanvasTexture(c); tx.encoding = THREE.sRGBEncoding; tx.anisotropy = 4; return tx;
  }
  function makeGlowTexture() {
    var c = document.createElement('canvas'); c.width = c.height = 128;
    var g = c.getContext('2d'); var gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }
  // 书页烘焙暗角：右侧（订口）向书脊柔和压暗，外侧与上下边缘轻微暗角，让平铺纸页有真实弧度而不冲淡文字
  function makePaperAOTexture() {
    var c = document.createElement('canvas'); c.width = 128; c.height = 512;
    var g = c.getContext('2d');
    g.clearRect(0, 0, 128, 512);
    // 横向：u=1 为订口（书脊侧）最暗，u=0 为外侧页缘轻微暗
    var gh = g.createLinearGradient(0, 0, 128, 0);
    gh.addColorStop(0.0, 'rgba(38,28,16,0.10)');
    gh.addColorStop(0.05, 'rgba(38,28,16,0.0)');
    gh.addColorStop(0.78, 'rgba(38,28,16,0.0)');
    gh.addColorStop(0.92, 'rgba(38,28,16,0.10)');
    gh.addColorStop(1.0, 'rgba(24,16,8,0.30)');
    g.fillStyle = gh; g.fillRect(0, 0, 128, 512);
    // 纵向：页顶页底轻微暗角
    var gv = g.createLinearGradient(0, 0, 0, 512);
    gv.addColorStop(0.0, 'rgba(38,28,16,0.10)');
    gv.addColorStop(0.06, 'rgba(38,28,16,0.0)');
    gv.addColorStop(0.94, 'rgba(38,28,16,0.0)');
    gv.addColorStop(1.0, 'rgba(38,28,16,0.12)');
    g.fillStyle = gv; g.fillRect(0, 0, 128, 512);
    var tx = new THREE.CanvasTexture(c); tx.encoding = THREE.sRGBEncoding; return tx;
  }
  function makeLabelTexture(model) {
    var c = document.createElement('canvas'); c.width = 512; c.height = 128;
    var g = c.getContext('2d');
    g.clearRect(0, 0, 512, 128);
    var text = model.cn + ' · ' + model.name;
    g.font = '700 38px "Microsoft YaHei","PingFang SC",sans-serif';
    var tw = Math.min(460, g.measureText(text).width);
    var w = tw + 64, x = (512 - w) / 2, y = 22, h = 80;
    g.fillStyle = 'rgba(16,52,48,0.90)';
    g.beginPath(); g.moveTo(x + h / 2, y); g.arcTo(x + w, y, x + w, y + h, h / 2); g.arcTo(x + w, y + h, x, y + h, h / 2); g.arcTo(x, y + h, x, y, h / 2); g.arcTo(x, y, x + w, y, h / 2); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#fffaf0'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, 256, y + h / 2 + 2, 450);
    var tx = new THREE.CanvasTexture(c); tx.encoding = THREE.sRGBEncoding; tx.anisotropy = 4; return tx;
  }

  function pageX(pageIndex, u) {
    // 真实书页：PDF 模式下 pageIndex=0（PDF 第 1 页）在右页；偶数 index → 右页、奇数 index → 左页
    if (X.DATA && X.DATA.isPDFBook) {
      var isLeft = pageIndex % 2 === 1;
      return isLeft ? (-(W - GAP / 2) + u * (W - GAP)) : (GAP / 2 + u * (W - GAP));
    }
    return pageIndex % 2 === 0 ? -(GAP + u * (W - GAP)) : GAP + u * (W - GAP);
  }
  function pageZ(v) { return (0.5 - v) * PAGE_H; }
  function rectHas(r, x, y) { return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h; }
  function isVisibleInTree(obj) {
    for (var o = obj; o; o = o.parent) if (o.visible === false) return false;
    return true;
  }

  class BookStage {
    constructor(canvas, stageEl, callbacks) {
      this.canvas = canvas; this.stageEl = stageEl; this.cb = callbacks || {};
      this.pages = X.DATA.pages; this.modelsData = X.DATA.models;
      this.spreadCount = X.DATA.isPDFBook ? Math.ceil((this.pages.length + 1) / 2) : Math.ceil(this.pages.length / 2);
      this.spread = X.DATA.startSpread || 0; this.turn = null; this.time = 0; this.paused = false;
      this.selectedModelId = null; this.highlight = null; this.boxHelper = null;
      this.pointer = null; this.hovered = null; this.hasUserCamera = false;
      this.viewShiftX = 0.35; this.viewShiftPx = 0;
      this.focusMode = false; this.focusPageIndex = null; this.focusFitR = 8; this.focusTargetY = 0.06;
      this.focusPanX = 0; this.focusPanZ = 0; this.touches = {}; this.pinch = null; this.afterPinch = false; this.lastTap = null;

      this.renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
      this.maxAniso = this.renderer.capabilities.getMaxAnisotropy();
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.outputEncoding = THREE.sRGBEncoding;
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(36, 1, 0.1, 120);
      this.raycaster = new THREE.Raycaster();
      var initPhi = X.DATA.isPDFBook ? 0.52 : 0.86;
      this.cam = { theta: 0, tTheta: 0, phi: initPhi, tPhi: initPhi, r: 10.4, tR: 10.4, minR: 5, maxR: 17 };
      this.baseR = 10.4;

      this.buildEnvironment();
      this.buildBook();
      this.buildPages();
      this.buildModels();
      this.updateBookThickness();
      this.bindEvents();
      this.resize();
      this.updateModelVisibility();
      this._animate = this.animate.bind(this);
      this.lastT = performance.now();
      this.raf = requestAnimationFrame(this._animate);
    }

    buildEnvironment() {
      var scene = this.scene;
      var tableMat = new THREE.MeshStandardMaterial({ map: makeTableTexture(), roughness: 0.95, metalness: 0 });
      var table = new THREE.Mesh(new THREE.PlaneGeometry(70, 70), tableMat);
      table.rotation.x = -Math.PI / 2; table.position.y = TABLE_Y - 0.04; table.receiveShadow = true; scene.add(table);
      scene.add(new THREE.HemisphereLight(0xfff7ea, 0x6e6052, 0.42));
      var amb = new THREE.AmbientLight(0xffffff, 0.10); scene.add(amb);
      var key = new THREE.DirectionalLight(0xfff6ea, 0.95);
      key.position.set(-4.8, 10.5, 6.6);
      key.castShadow = true;
      var sm = (window.innerWidth < 860 ? 1024 : 2048);
      key.shadow.mapSize.set(sm, sm);
      key.shadow.camera.left = -6.6; key.shadow.camera.right = 6.6; key.shadow.camera.top = 6.6; key.shadow.camera.bottom = -6.6;
      key.shadow.camera.near = 1; key.shadow.camera.far = 30; key.shadow.bias = -0.0005; key.shadow.normalBias = 0.025;
      scene.add(key); this.keyLight = key;
      var fill = new THREE.DirectionalLight(0xdceaff, 0.18); fill.position.set(5.5, 5.2, -4.2); scene.add(fill);
      var rim = new THREE.PointLight(0xffdcaa, 0.12, 24); rim.position.set(2, 4.5, 6); scene.add(rim);
      // 桌面装饰：左侧一本合上的深色笔记本
      var deco = new THREE.Group();
      var b1 = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.12, 2.15), new THREE.MeshStandardMaterial({ color: 0x8d4a3e, roughness: 0.72 }));
      b1.position.y = 0.06; b1.castShadow = true; b1.receiveShadow = true; deco.add(b1);
      var p1 = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.09, 2.02), new THREE.MeshStandardMaterial({ color: 0xf0e6cf, roughness: 0.92 }));
      p1.position.y = 0.155; p1.castShadow = true; deco.add(p1);
      var c2 = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.08, 2.1), new THREE.MeshStandardMaterial({ color: 0x1e4b46, roughness: 0.7 }));
      c2.position.y = 0.245; c2.castShadow = true; deco.add(c2);
      deco.position.set(-4.35, TABLE_Y - 0.035, 1.05); deco.rotation.y = 0.3; scene.add(deco);
      // 右侧黄铜圆规/笔
      var pen = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 2.1, 18), new THREE.MeshStandardMaterial({ color: 0xcaa04a, metalness: 0.65, roughness: 0.3 }));
      pen.rotation.z = Math.PI / 2; pen.rotation.y = 0.45; pen.position.set(4.45, TABLE_Y - 0.02, 1.1); pen.castShadow = true; scene.add(pen);
    }

    buildBook() {
      var book = new THREE.Group(); this.book = book; this.scene.add(book);
      var cloth = makeClothTexture();
      var coverMat = new THREE.MeshStandardMaterial({ map: cloth, roughness: 0.62, metalness: 0.16, color: 0xffffff });
      var coverEdge = new THREE.MeshStandardMaterial({ color: 0x0e2b26, roughness: 0.58, metalness: 0.15 });
      var coverW = W + 0.075, coverT = COVER_T, coverH = H + 0.15;
      [-1, 1].forEach(function (s) {
        var m = new THREE.Mesh(new THREE.BoxGeometry(coverW, coverT, coverH), [coverEdge, coverEdge, coverMat, coverEdge, coverEdge, coverEdge]);
        m.position.set(s * (0.02 + coverW / 2), TABLE_Y + coverT / 2, 0);
        m.castShadow = true; m.receiveShadow = true; book.add(m);
      });
      // 书脊
      var spine = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, coverH, 28, 1, false), new THREE.MeshStandardMaterial({ color: 0x143a33, roughness: 0.55, metalness: 0.2 }));
      spine.rotation.x = Math.PI / 2; spine.position.set(0, TABLE_Y + 0.062, 0); spine.castShadow = true; book.add(spine);
      var gold = new THREE.MeshStandardMaterial({ color: 0xd8ab58, roughness: 0.3, metalness: 0.75 });
      [-coverH / 2 + 0.13, -coverH / 6, coverH / 6, coverH / 2 - 0.13].forEach(function (z) {
        var band = new THREE.Mesh(new THREE.TorusGeometry(0.108, 0.012, 8, 32), gold);
        band.position.set(0, TABLE_Y + 0.062, z); book.add(band);
      });
      // 护角
      [-1, 1].forEach(function (sx) {
        [-1, 1].forEach(function (sz) {
          var corner = new THREE.Mesh(new THREE.BoxGeometry(0.16, coverT + 0.008, 0.16), gold);
          corner.position.set(sx * (0.02 + coverW - 0.08), TABLE_Y + coverT / 2 + 0.002, sz * (coverH / 2 - 0.08));
          corner.castShadow = true; book.add(corner);
        });
      });
      // 纸页书芯
      var edgeMat = new THREE.MeshStandardMaterial({ map: makeEdgeTexture(), roughness: 0.9, metalness: 0 });
      var paperMat = new THREE.MeshStandardMaterial({ color: 0xece0c8, roughness: 0.95 });
      this.blocks = {};
      var selfBook = this;
      [-1, 1].forEach(function (s) {
        var block = new THREE.Mesh(new THREE.BoxGeometry(W - GAP, BLOCK_T, PAGE_H), [edgeMat, edgeMat, paperMat, paperMat, edgeMat, edgeMat]);
        block.position.set(s * (GAP / 2 + (W - GAP) / 2), TABLE_Y + COVER_T + BLOCK_T / 2, 0);
        block.castShadow = true; block.receiveShadow = true; book.add(block);
        selfBook.blocks[s < 0 ? 'L' : 'R'] = block;
      });
      // 书签带
      var ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.009, 1.1), new THREE.MeshStandardMaterial({ color: 0xb43a4a, roughness: 0.62 }));
      ribbon.position.set(0.115, TOP_Y + 0.014, H / 2 + 0.09); ribbon.castShadow = true; book.add(ribbon);
      // 静态展示页
      var geo = new THREE.PlaneGeometry(W - GAP, PAGE_H);
      function plane(x) {
        // 纸面直接按 PDF 像素 1:1 输出（MeshBasicMaterial 不受场景光照冲淡），
        // 立体感由上方独立的阴影承接层与烘焙书脊暗角层提供。
        var mat = new THREE.MeshBasicMaterial({ map: null, side: THREE.FrontSide });
        var m = new THREE.Mesh(geo, mat); m.rotation.x = -Math.PI / 2; m.position.set(x, TOP_Y + 0.002, 0); return m;
      }
      this.leftPlane = plane(-(GAP / 2 + (W - GAP) / 2));
      this.rightPlane = plane(GAP / 2 + (W - GAP) / 2);
      book.add(this.leftPlane); book.add(this.rightPlane);
      // 阴影承接层：只显示悬浮模型投在纸面上的柔和阴影，不改动纸面底色
      var shadowMat = new THREE.ShadowMaterial({ opacity: 0.16 });
      function shadowPlane(x) {
        var m = new THREE.Mesh(geo, shadowMat); m.rotation.x = -Math.PI / 2; m.position.set(x, TOP_Y + 0.0032, 0);
        m.receiveShadow = true; m.raycast = function () { }; m.renderOrder = 2; return m;
      }
      this.leftShadowPlane = shadowPlane(-(GAP / 2 + (W - GAP) / 2));
      this.rightShadowPlane = shadowPlane(GAP / 2 + (W - GAP) / 2);
      book.add(this.leftShadowPlane); book.add(this.rightShadowPlane);
      // 烘焙书脊暗角层（右页镜像复用同一贴图，u=1 订口朝书脊）
      var aoTexL = makePaperAOTexture();
      var aoTexR = aoTexL.clone(); aoTexR.needsUpdate = true; aoTexR.wrapS = THREE.RepeatWrapping; aoTexR.repeat.x = -1; aoTexR.offset.x = 1;
      var aoMatL = new THREE.MeshBasicMaterial({ map: aoTexL, transparent: true, depthWrite: false });
      var aoMatR = new THREE.MeshBasicMaterial({ map: aoTexR, transparent: true, depthWrite: false });
      function aoPlane(x, mat) {
        var m = new THREE.Mesh(geo, mat); m.rotation.x = -Math.PI / 2; m.position.set(x, TOP_Y + 0.0042, 0);
        m.raycast = function () { }; m.renderOrder = 3; return m;
      }
      this.leftAOPlane = aoPlane(-(GAP / 2 + (W - GAP) / 2), aoMatL);
      this.rightAOPlane = aoPlane(GAP / 2 + (W - GAP) / 2, aoMatR);
      book.add(this.leftAOPlane); book.add(this.rightAOPlane);
    }

    buildPages() {
      if (X.DATA.isPDFBook && X.PDFRender) {
        this.pdfMode = true;
        this.stateCache = new Map();
        var selfPdf = this;
        this._blank = null;
        this.pageStates = new Proxy({}, {
          get: function (t, prop) {
            if (typeof prop === 'string' && /^\d+$/.test(prop)) return selfPdf.getPdfState(+prop);
            return t[prop];
          }
        });
        this.textures = new Proxy({}, {
          get: function (t, prop) {
            if (typeof prop === 'string' && /^\d+$/.test(prop)) return selfPdf.getPdfState(+prop).texture;
            return t[prop];
          }
        });
        this.applySpreadTextures();
        return;
      }
      var cw = X.PageRenderer.CW, ch = X.PageRenderer.CH;
      this.pageStates = this.pages.map(function (page, i) {
        var c = document.createElement('canvas'); c.width = cw; c.height = ch;
        var ctx = c.getContext('2d');
        var tex = new THREE.CanvasTexture(c);
        tex.encoding = THREE.sRGBEncoding; tex.anisotropy = Math.min(8, this.maxAniso || 4);
        tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = true;
        var st = { canvas: c, ctx: ctx, texture: tex, hits: [], quizRect: { x: 0, y: 0, w: 0, h: 0 }, anchor: { u: 0.5, v: 0.255 } };
        var info = X.PageRenderer.render(ctx, page, i, null);
        st.hits = info.hits; st.quizRect = info.quizRect; st.anchor = info.anchor;
        tex.needsUpdate = true;
        return st;
      }, this);
      this.textures = this.pageStates.map(function (s) { return s.texture; });
      this.leftPlane.material.map = this.textures[0]; this.leftPlane.material.needsUpdate = true;
      this.rightPlane.material.map = this.textures[1]; this.rightPlane.material.needsUpdate = true;
      this.setSpread = 0;
    }

    getPdfState(index) {
      if (!this.pdfMode) return null;
      var RES = (X.PageRenderer && X.PageRenderer.RES) || 1;
      if (index < 0 || index >= this.pages.length) {
        if (!this._blank) {
          var bc = document.createElement('canvas'); bc.width = Math.round(X.PageRenderer.CW * RES); bc.height = Math.round(X.PageRenderer.CH * RES);
          var bg = bc.getContext('2d'); bg.setTransform(RES, 0, 0, RES, 0, 0); bg.fillStyle = '#f7f1e2'; bg.fillRect(0, 0, X.PageRenderer.CW, X.PageRenderer.CH);
          var bt = new THREE.CanvasTexture(bc); bt.encoding = THREE.sRGBEncoding;
          bt.anisotropy = this.maxAniso || 8;
          this._blank = { canvas: bc, ctx: bg, texture: bt, hits: [], figHits: [], linkHits: [], quizRect: null, anchor: { u: 0.5, v: 0.3 } };
        }
        return this._blank;
      }
      var st = this.stateCache.get(index);
      if (st) {
        this.stateCache.delete(index); this.stateCache.set(index, st);
        return st;
      }
      var c = document.createElement('canvas'); c.width = Math.round(X.PageRenderer.CW * RES); c.height = Math.round(X.PageRenderer.CH * RES);
      var tex = new THREE.CanvasTexture(c);
      tex.encoding = THREE.sRGBEncoding; tex.anisotropy = this.maxAniso || 8;
      tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = true;
      st = { canvas: c, ctx: c.getContext('2d'), texture: tex, hits: [], figHits: [], linkHits: [], quizRect: null, anchor: { u: 0.5, v: 0.3 }, pageIndex: index };
      this.stateCache.set(index, st);
      // 合成位图 LRU 上限随内存档位（low=2, mid=4, high=6），淘汰时主动释放像素缓冲与 GPU 纹理（P1-03 内存峰值治理）
      var STATE_CACHE_MAX = (X.DATA && X.DATA.renderProfile && X.DATA.renderProfile.rawMax) ? X.DATA.renderProfile.rawMax : 6;
      while (this.stateCache.size > STATE_CACHE_MAX) {
        var oldestKey = this.stateCache.keys().next().value;
        var oldest = this.stateCache.get(oldestKey);
        if (oldestKey === index) break;
        this.stateCache.delete(oldestKey);
        try { if (oldest && oldest.texture) oldest.texture.dispose(); } catch (e) { }
        try { if (oldest && oldest.canvas) { oldest.canvas.width = 1; oldest.canvas.height = 1; } } catch (e2) { }
      }
      this.renderPage(index, this.selectedModelId);
      return st;
    }
    applySpreadTextures() {
      if (!this.pdfMode) return;
      this.leftPlane.material.map = this.texAt(2 * this.spread); this.leftPlane.material.needsUpdate = true;
      this.rightPlane.material.map = this.texAt(2 * this.spread + 1); this.rightPlane.material.needsUpdate = true;
      this.leftPlane.visible = true; this.rightPlane.visible = true;
    }
    slotPage(slot) {
      if (!this.pdfMode) return slot;
      var pi = slot - 1;
      return (pi >= 0 && pi < this.pages.length) ? pi : -1;
    }
    texAt(slot) {
      if (this.pdfMode) return this.getPdfState(this.slotPage(slot)).texture;
      return this.textures[slot];
    }
    updateBookThickness() {
      if (!this.blocks) return;
      var n = this.pages.length || 1;
      var total = this.pdfMode ? 0.108 : BLOCK_T;
      var leftPages = this.pdfMode ? Math.min(n, Math.max(1, 2 * this.spread)) : Math.min(n, 2 * this.spread + 2);
      var fL = this.pdfMode ? (leftPages - 1) / n : leftPages / n, fR = 1 - fL;
      if (this.pdfMode && this.spread === 0) { fL = 0; fR = 1; }
      var thL = Math.max(0.012, total * fL), thR = Math.max(0.012, total * fR);
      this.blocks.L.scale.y = thL / BLOCK_T; this.blocks.L.position.y = TABLE_Y + COVER_T + thL / 2;
      this.blocks.R.scale.y = thR / BLOCK_T; this.blocks.R.position.y = TABLE_Y + COVER_T + thR / 2;
    }

    buildModels() {
      this.modelInstances = {};
      var glowTex = makeGlowTexture();
      var self = this;
      var curatedKeys = Object.keys(this.modelsData).filter(function (k) { return !self.modelsData[k].local; });
      curatedKeys.forEach(function (id, idx) {
        var model = self.modelsData[id];
        if (self.pdfMode && !(model.page >= 0 && model.page < self.pages.length)) return;
        var anchor = model.anchor || (self.pdfMode ? { u: 0.5, v: 0.3 } : self.pageStates[model.page].anchor);
        self._makeModelInstance(id, model, anchor, idx, null, glowTex);
      });
      if (this.pdfMode) this.syncLocalModels();
    }
    _makeModelInstance(id, model, anchor, idx, opts, glowTex) {
        var self = this;
        opts = opts || {};
        var built = X.Chem.build(model, 'book');
        var root = built.root;
        root.position.set(pageX(model.page, anchor.u), TOP_Y, pageZ(anchor.v));
        root.visible = false; self.book.add(root);
        var baseY = model.type === 'molecule' ? (opts.local ? 0.22 : 0.34) : 0.17;
        built.pivot.position.y = baseY;
        var baseScale = built.fitScale * (opts.scaleFactor || 1);
        if (opts.fitBox) {
          var fb = opts.fitBox;
          baseScale = Math.min(fb.w / Math.max(0.2, built.size.x), fb.h / Math.max(0.2, built.size.y));
        }
        if (opts.local && opts.rectFrac) {
          var wr = Math.max(0.03, opts.rectFrac[2] - opts.rectFrac[0]);
          var hr = Math.max(0.03, opts.rectFrac[3] - opts.rectFrac[1]);
          var worldW = Math.max(0.15, built.size.x * built.fitScale);
          var worldH = Math.max(0.15, built.size.y * built.fitScale);
          var sfLocal = Math.min((wr * 3.11 * 0.86) / worldW, (hr * 4.36 * 0.86) / worldH);
          baseScale = Math.max(0.16, Math.min(0.92, sfLocal));
        }
        built.pivot.scale.setScalar(baseScale);
        root.traverse(function (o) { if (o.isMesh) { o.userData.modelId = id; o.userData.localModel = !!opts.local; } });
        // 悬浮投影环
        var ringColor = 0x27b8a8;
        var ringMat = new THREE.MeshBasicMaterial({ color: ringColor, transparent: true, opacity: 0.88, depthWrite: false });
        var rr = model.ringRadius ? (opts.local ? model.ringRadius * baseScale * 1.15 : model.ringRadius) : Math.min(0.98, Math.max(0.62, Math.max(built.size.x, built.size.z) * baseScale * 0.37));
        if (opts.local) rr = Math.max(0.14, Math.min(0.28, rr));
        var ring = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.009, 8, 72), ringMat);
        ring.rotation.x = Math.PI / 2; ring.position.y = 0.028; ring.renderOrder = 8; root.add(ring);
        var ring2 = new THREE.Mesh(new THREE.TorusGeometry(rr * 0.80, 0.004, 6, 64), ringMat);
        ring2.rotation.x = Math.PI / 2; ring2.position.y = 0.03; ring2.renderOrder = 8; root.add(ring2);
        if (!glowTex) glowTex = makeGlowTexture();
        var glowMat = new THREE.MeshBasicMaterial({ map: glowTex, color: ringColor, transparent: true, opacity: opts.local ? 0.11 : 0.28, blending: THREE.AdditiveBlending, depthWrite: false });
        var glow = new THREE.Mesh(new THREE.PlaneGeometry(rr * 2.6, rr * 2.6), glowMat);
        glow.rotation.x = -Math.PI / 2; glow.position.y = 0.02; glow.renderOrder = 3; root.add(glow);
        // 竖直柔光柱
        var beamH = Math.max(0.12, baseY - 0.03);
        var beamMat = new THREE.MeshBasicMaterial({ color: ringColor, transparent: true, opacity: opts.local ? 0.0 : 0.10, depthWrite: false });
        var beam = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.09, beamH, 16, 1, true), beamMat);
        beam.position.y = 0.03 + beamH / 2; beam.renderOrder = 4; beam.visible = !opts.local; root.add(beam);
        // 名称标签：所有模型都带标签，但仅当前选中的模型显示（避免页面被标签堆满）
        var label = null, topY = baseY;
        {
          var labelMat = new THREE.SpriteMaterial({ map: makeLabelTexture(model), transparent: true, depthWrite: false, depthTest: false });
          label = new THREE.Sprite(labelMat);
          topY = model.type === 'molecule'
            ? baseY + built.size.y * baseScale * 0.55 + (opts.local ? 0.30 : 0.42)
            : baseY + built.size.y * baseScale + (opts.local ? 0.18 : 0.24);
          label.position.set(0, topY, 0);
          if (opts.local) label.scale.set(1.18, 0.295, 1); else label.scale.set(1.65, 0.4125, 1);
          label.renderOrder = 999; label.visible = false; label.material.opacity = 1; root.add(label);
        }
        var inst = self.modelInstances[id] = {
          id: id, model: model, built: built, root: root, pivot: built.pivot, orient: built.orient, api: built.api,
          baseY: baseY, baseScale: baseScale, zoom: 1, phase: idx * 0.93, active: false, dragged: false, dragging: false,
          ring: ring, ring2: ring2, glow: glow, beam: beam, label: label || { visible: false, material: { opacity: 1 } }, ringMat: ringMat, glowMat: glowMat, beamMat: beamMat,
          ringRadius: rr, labelY: topY
        };
        return inst;
    }
    syncLocalModels() {
      if (!this.pdfMode || !X.PDFBook) return;
      var self = this, want = {};
      for (var side = 0; side < 2; side++) {
        var pi = this.slotPage(this.spread * 2 + side);
        if (pi < 0 || pi >= this.pages.length) continue;
        var mounts = X.PDFBook.getMounts(pi, this.selectedModelId) || [];
        for (var k = 0; k < mounts.length && k < 4; k++) want[mounts[k].id] = mounts[k];
      }
      // 移除不在当前跨页的局部模型
      Object.keys(this.modelInstances).forEach(function (id) {
        var inst = self.modelInstances[id];
        if (inst && inst.model.local && !want[id]) {
          if (self.selectedModelId === id) self.selectedModelId = null;
          self.book.remove(inst.root);
          try { X.Chem.disposeObject(inst.root); } catch (e) { }
          delete self.modelInstances[id];
        }
      });
      var idx = 100;
      Object.keys(want).forEach(function (id) {
        idx++;
        if (self.modelInstances[id]) return;
        var w = want[id], model = w.model, opts = w.opts || { local: true };
        var anchor = model.anchor || { u: 0.5, v: 0.3 };
        self._makeModelInstance(id, model, anchor, idx, opts, null);
        // 环半径按模型投影尺寸自适应
        var inst = self.modelInstances[id];
        if (inst) {
          var rr = Math.max(0.14, Math.min(0.28, inst.ringRadius || 0.2));
          inst.ring.geometry.dispose(); inst.ring.geometry = new THREE.TorusGeometry(rr, 0.009, 8, 54);
          inst.ring2.geometry.dispose(); inst.ring2.geometry = new THREE.TorusGeometry(rr * 0.80, 0.004, 6, 48);
          inst.ringRadius = rr;
        }
      });
    }

    // ---------- 页面渲染 / 关键词高亮 ----------
    renderPage(index, activeId) {
      if (this.pdfMode) {
        var st = this.getPdfState(index);
        var info = X.PageRenderer.render(st.ctx, this.pages[index], index, activeId || null);
        st.hits = info.hits || []; st.figHits = info.figHits || []; st.linkHits = info.linkHits || [];
        st.quizRect = info.quizRect; if (info.anchor) st.anchor = info.anchor;
        st.texture.needsUpdate = true;
        return;
      }
      var st = this.pageStates[index];
      var info = X.PageRenderer.render(st.ctx, this.pages[index], index, activeId || null);
      st.hits = info.hits; st.quizRect = info.quizRect; st.anchor = info.anchor;
      st.texture.needsUpdate = true;
    }
    rerenderVisible(activeId) {
      for (var i = 0; i < 2; i++) {
        var idx = this.pdfMode ? this.slotPage(this.spread * 2 + i) : this.spread * 2 + i;
        if (idx >= 0 && idx < this.pages.length) this.renderPage(idx, activeId);
      }
    }
    onPdfReady(index) {
      if (!this.pdfMode) return;
      var matched = false;
      this.stateCache.forEach(function (st) { if (st && st.pageIndex === index) matched = true; });
      if (matched) this.renderPage(index, this.selectedModelId);
    }
    refreshPageModels() {
      if (!this.pdfMode) return;
      this.syncLocalModels();
      this.rerenderVisible(this.selectedModelId);
      this.updateModelVisibility();
    }
    selectModel(id) {
      if (id && !this.modelInstances[id]) {
        if (!this.pdfMode) return;
        this.selectedModelId = id;
        this.syncLocalModels();
        if (!this.modelInstances[id]) return;
      }
      this.selectedModelId = id || null;
      if (this.pdfMode) this.syncLocalModels();
      for (var k in this.modelInstances) {
        var inst = this.modelInstances[k];
        var active = k === id;
        inst.active = active;
        inst.label.visible = active;
        var col = active ? 0xffad3b : 0x27b8a8;
        inst.ringMat.color.setHex(col); inst.glowMat.color.setHex(col); inst.beamMat.color.setHex(col);
      }
      this.rerenderVisible(id);
      if (this.pdfMode) this.updateModelVisibility();
    }
    updateModelVisibility() {
      if (this.pdfMode) this.syncLocalModels();
      for (var k in this.modelInstances) {
        var inst = this.modelInstances[k];
        var onPage = this.slotPage(2 * this.spread) === inst.model.page || this.slotPage(2 * this.spread + 1) === inst.model.page;
        var visible = this.pdfMode
          ? (onPage && (!!inst.model.local || inst.id === this.selectedModelId))
          : (Math.floor(inst.model.page / 2) === this.spread);
        inst.root.visible = visible;
        inst.label.visible = !!inst.active;
      }
      this.updateBookThickness();
    }
    zoomModel(id, factor) {
      var inst = this.modelInstances[id]; if (!inst) return;
      inst.zoom = clamp(inst.zoom * factor, 0.62, 1.75);
      inst.pivot.scale.setScalar(inst.baseScale * inst.zoom);
    }
    resetModelTransform(id) {
      var inst = this.modelInstances[id]; if (!inst) return;
      inst.zoom = 1; inst.pivot.scale.setScalar(inst.baseScale);
      inst.pivot.rotation.set(0, 0, 0); inst.dragged = false; inst.dragging = false;
    }
    setHighlight(modelId, componentId, atomIndex) {
      if (!modelId) { this.highlight = null; if (this.boxHelper) this.boxHelper.visible = false; return; }
      this.highlight = { modelId: modelId, componentId: componentId || null, atomIndex: (atomIndex === undefined || atomIndex === null) ? null : atomIndex };
    }
    updateHighlightBox() {
      var h = this.highlight;
      if (!h) { if (this.boxHelper) this.boxHelper.visible = false; return; }
      var inst = this.modelInstances[h.modelId];
      if (!inst || !inst.root.visible) { if (this.boxHelper) this.boxHelper.visible = false; return; }
      var targets = [];
      inst.built.pivot.traverse(function (o) {
        if (!o.isMesh || !isVisibleInTree(o)) return;
        if (h.componentId && o.userData.componentId === h.componentId) targets.push(o);
        if (h.atomIndex !== null && o.userData.atom && o.userData.atom.index === h.atomIndex) targets.push(o);
      });
      if (!targets.length) { if (this.boxHelper) this.boxHelper.visible = false; return; }
      var box = new THREE.Box3(); box.makeEmpty();
      targets.forEach(function (m) { m.updateWorldMatrix(true, false); box.expandByObject(m); });
      if (box.isEmpty()) { if (this.boxHelper) this.boxHelper.visible = false; return; }
      if (!this.boxHelper) {
        this.boxHelper = new THREE.Box3Helper(box.clone(), 0xffb347);
        this.boxHelper.material.depthTest = false; this.boxHelper.material.transparent = true; this.boxHelper.material.opacity = 0.95;
        this.boxHelper.renderOrder = 999; this.scene.add(this.boxHelper);
      }
      this.boxHelper.box.copy(box);
      this.boxHelper.visible = true;
    }

    // ---------- 物理翻页 ----------
    createLeaf(frontTexture, backTexture) {
      var N = SEGS;
      var count = (N + 1) * 2;
      var pos = new Float32Array(count * 3);
      var uvF = new Float32Array(count * 2);
      var uvB = new Float32Array(count * 2);
      var idx = [];
      for (var i = 0; i <= N; i++) {
        var u = i / N;
        for (var j = 0; j < 2; j++) {
          var k = i * 2 + j;
          uvF[k * 2] = u; uvF[k * 2 + 1] = j === 0 ? 1 : 0;
          uvB[k * 2] = 1 - u; uvB[k * 2 + 1] = j === 0 ? 1 : 0;
        }
        if (i < N) {
          var a = i * 2, b = (i + 1) * 2, c = i * 2 + 1, d = (i + 1) * 2 + 1;
          idx.push(a, c, b, b, c, d);
        }
      }
      var geoF = new THREE.BufferGeometry();
      geoF.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geoF.setIndex(idx);
      var geoB = new THREE.BufferGeometry();
      geoB.setAttribute('position', geoF.getAttribute('position'));
      geoB.setIndex(idx);
      geoB.setAttribute('uv', new THREE.BufferAttribute(uvB, 2));
      // 确保背面几何不意外带 uv；front 使用 uvF
      geoF.setAttribute('uv', new THREE.BufferAttribute(uvF, 2));
      // 两套几何共用 position buffer，但分别计算法线
      var matF = new THREE.MeshBasicMaterial({ map: frontTexture, side: THREE.FrontSide });
      var matB = new THREE.MeshBasicMaterial({ map: backTexture, side: THREE.BackSide });
      var meshF = new THREE.Mesh(geoF, matF), meshB = new THREE.Mesh(geoB, matB);
      meshF.castShadow = true; meshF.receiveShadow = true; meshB.castShadow = true; meshB.receiveShadow = true;
      var group = new THREE.Group(); group.position.y = TOP_Y + 0.008; group.add(meshF); group.add(meshB);
      geoF.attributes.position.setUsage(THREE.DynamicDrawUsage);
      var leaf = { group: group, geoF: geoF, geoB: geoB, matF: matF, matB: matB, posAttr: geoF.getAttribute('position') };
      this.updateLeafPose(leaf, 0);
      return leaf;
    }
    updateLeafPose(leaf, theta) {
      var arr = leaf.posAttr.array, N = SEGS, ds = LEAF_W / N;
      var x = 0, y = 0;
      var rootX = GAP / 2;
      for (var i = 0; i <= N; i++) {
        if (i > 0) {
          var sm = (i - 0.5) * ds;
          var alpha = theta + CURL * Math.sin(Math.PI * sm / LEAF_W) * Math.sin(theta);
          x += Math.cos(alpha) * ds; y += Math.sin(alpha) * ds;
        }
        var a = i * 2;
        arr[a * 3] = rootX + x; arr[a * 3 + 1] = Math.max(-0.008, y); arr[a * 3 + 2] = -LEAF_H / 2;
        arr[(a + 1) * 3] = rootX + x; arr[(a + 1) * 3 + 1] = Math.max(-0.008, y); arr[(a + 1) * 3 + 2] = LEAF_H / 2;
      }
      leaf.posAttr.needsUpdate = true;
      leaf.geoF.computeVertexNormals(); leaf.geoB.computeVertexNormals();
      leaf.geoF.computeBoundingSphere(); leaf.geoB.computeBoundingSphere();
    }
    beginTurn(dir, manual) {
      if (this.turn) return false;
      var s = this.spread;
      if (dir === 'next') {
        if (s >= this.spreadCount - 1) return false;
        var leaf = this.createLeaf(this.texAt(2 * s + 1), this.texAt(2 * s + 2));
        this.turn = { dir: dir, from: s, to: s + 1, p: 0, manual: !!manual, anim: null, leaf: leaf };
        this.rightPlane.material.map = this.texAt(2 * s + 3); this.rightPlane.material.needsUpdate = true;
      } else {
        if (s <= 0) return false;
        var leaf2 = this.createLeaf(this.texAt(2 * s - 1), this.texAt(2 * s));
        this.turn = { dir: dir, from: s, to: s - 1, p: 0, manual: !!manual, anim: null, leaf: leaf2 };
        this.leftPlane.material.map = this.texAt(2 * s - 2); this.leftPlane.material.needsUpdate = true;
      }
      this.leaf = this.turn.leaf;
      this.book.add(this.leaf.group);
      this.applyTurnPose(0);
      this.hovered = null;
      return true;
    }
    applyTurnPose(p) {
      if (!this.turn) return;
      this.turn.p = clamp(p, 0, 1);
      var theta = this.turn.dir === 'next' ? Math.PI * this.turn.p : Math.PI * (1 - this.turn.p);
      this.updateLeafPose(this.turn.leaf, theta);
    }
    animateTurn(fromP, toP, complete, duration) {
      if (!this.turn) return;
      this.turn.manual = false;
      this.turn.anim = { fromP: fromP, toP: toP, complete: complete, elapsed: 0, duration: Math.max(0.16, duration || 1.1) };
    }
    updateTurn(dt) {
      var t = this.turn; if (!t || !t.anim) return;
      t.anim.elapsed += dt;
      var k = clamp(t.anim.elapsed / t.anim.duration, 0, 1);
      var e = easeInOutCubic(k);
      this.applyTurnPose(lerp(t.anim.fromP, t.anim.toP, e));
      if (k >= 1) {
        if (t.anim.complete) this.finishTurn(); else this.cancelTurn();
      }
    }
    removeLeaf() {
      var t = this.turn;
      if (t && t.leaf) {
        this.book.remove(t.leaf.group);
        t.leaf.geoF.dispose(); t.leaf.geoB.dispose(); t.leaf.matF.dispose(); t.leaf.matB.dispose();
      }
      this.leaf = null;
    }
    finishTurn() {
      var t = this.turn; if (!t) return;
      var dir = t.dir; this.removeLeaf(); this.turn = null; this.spread = t.to;
      this.leftPlane.material.map = this.texAt(2 * this.spread); this.leftPlane.material.needsUpdate = true;
      this.rightPlane.material.map = this.texAt(2 * this.spread + 1); this.rightPlane.material.needsUpdate = true;
      this.leftPlane.visible = true; this.rightPlane.visible = true;
      var doneCb = t.done;
      this.updateModelVisibility();
      if (this.cb.onSpreadChange) this.cb.onSpreadChange(this.spread, dir);
      if (doneCb) doneCb();
    }
    cancelTurn() {
      var t = this.turn; if (!t) return;
      this.removeLeaf(); this.turn = null;
      this.leftPlane.material.map = this.texAt(2 * this.spread); this.leftPlane.material.needsUpdate = true;
      this.rightPlane.material.map = this.texAt(2 * this.spread + 1); this.rightPlane.material.needsUpdate = true;
    }
    goNext(fast) {
      if (this.turn) return false;
      if (!this.beginTurn('next', false)) return false;
      this.animateTurn(0, 1, true, fast ? 0.62 : 1.18); return true;
    }
    goPrev(fast) {
      if (this.turn) return false;
      if (!this.beginTurn('prev', false)) return false;
      this.animateTurn(0, 1, true, fast ? 0.62 : 1.18); return true;
    }
    goToSpread(target, fast, done) {
      if (this.pdfMode) return this.pdfGoToSpread(target, fast, done);
      var self = this;
      target = clamp(target, 0, this.spreadCount - 1);
      if (this.turn) { if (done) setTimeout(function () { self.goToSpread(target, fast, done); }, 120); return; }
      if (this.spread === target) { if (done) done(); return; }
      var dir = target > this.spread ? 'next' : 'prev';
      if (!this.beginTurn(dir, false)) { if (done) done(); return; }
      var self2 = this;
      this.turn.anim = { fromP: 0, toP: 1, complete: true, elapsed: 0, duration: fast ? 0.42 : 0.72 };
      var watch = setInterval(function () {
        if (self2.turn && self2.turn.anim && self2.turn.anim._jump === undefined) self2.turn.anim._jump = true;
        if (!self2.turn) { clearInterval(watch); if (self2.spread !== target) self2.goToSpread(target, fast, done); else if (done) done(); }
      }, 60);
    }
    pdfGoToSpread(target, fast, done) {
      var self = this;
      target = clamp(target, 0, this.spreadCount - 1);
      if (this.turn || this._pdfJumping) { if (done) setTimeout(function () { self.pdfGoToSpread(target, fast, done); }, 140); return; }
      if (target === this.spread) { if (done) done(); return; }
      this._pdfJumping = true;
      var ids = [2 * target, 2 * target + 1, 2 * this.spread, 2 * this.spread + 1, 2 * target - 1, 2 * target + 2].map(function (sl) { return self.slotPage(sl); }).filter(function (pi) { return pi >= 0; });
      X.PDFRender.prefetch(ids).then(function () { self._pdfJumping = false; self._performPdfJump(target, fast, done); }, function () { self._pdfJumping = false; self._performPdfJump(target, fast, done); });
    }
    _performPdfJump(target, fast, done) {
      var self = this;
      if (this.turn) { setTimeout(function () { self._performPdfJump(target, fast, done); }, 140); return; }
      var s = this.spread; if (target === s) { if (done) done(); return; }
      var dir = target > s ? 'next' : 'prev';
      if (Math.abs(target - s) > 1) {
        var leaf, tgtL = this.texAt(2 * target), tgtR = this.texAt(2 * target + 1);
        if (dir === 'next') { leaf = this.createLeaf(this.texAt(2 * s + 1), tgtL); this.rightPlane.material.map = tgtR; this.rightPlane.material.needsUpdate = true; }
        else { leaf = this.createLeaf(tgtR, this.texAt(2 * s)); this.leftPlane.material.map = tgtL; this.leftPlane.material.needsUpdate = true; }
        this.turn = { dir: dir, from: s, to: target, p: 0, manual: false, anim: null, leaf: leaf, done: done };
        this.leaf = leaf; this.book.add(leaf.group); this.applyTurnPose(0); this.hovered = null;
        this.turn.anim = { fromP: 0, toP: 1, complete: true, elapsed: 0, duration: fast ? 0.55 : 1.0 };
      } else {
        if (!this.beginTurn(dir, false)) { if (done) done(); return; }
        this.turn.done = done;
        this.animateTurn(0, 1, true, fast ? 0.55 : 1.0);
      }
    }

    // ---------- 相机 ----------
    computeFit() {
      var w = this.stageEl.clientWidth || 1, h = this.stageEl.clientHeight || 1;
      var aspect = w / h;
      var fov = aspect < 0.85 ? 44 : (aspect < 1.3 ? 39 : 36);
      this.camera.fov = fov;
      if (this.pdfMode) {
        this.baseR = Math.max(8.6, 3.55 / (Math.tan(fov * Math.PI / 360) * Math.max(0.5, aspect)));
        if (aspect < 0.85) this.baseR = Math.max(this.baseR, 9.6);
      } else {
        this.baseR = Math.max(11.25, 3.62 / (Math.tan(fov * Math.PI / 360) * Math.max(0.36, aspect)));
        if (aspect < 0.85) this.baseR = Math.max(this.baseR, 12.6);
      }
      this.cam.minR = this.baseR * 0.56; this.cam.maxR = this.baseR * 1.7;
    }
    resize() {
      var w = this.stageEl.clientWidth, h = this.stageEl.clientHeight;
      if (!w || !h) return;
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.computeFit();
      this.camera.updateProjectionMatrix();
      this.recalcShift();
      if (this.focusMode) {
        var oldFit = this.focusFitR || this.baseR;
        var ratio = this.cam.tR / oldFit;
        var nf = this.computeFocusFit();
        this.focusFitR = nf;
        this.cam.tR = clamp(nf * ratio, this.cam.minR, this.cam.maxR);
        var cx = GAP / 2 + (W - GAP) / 2;
        var fidx = this.focusPageIndex != null ? this.focusPageIndex : 0;
        this.focusTargetX = (this.pdfMode ? ((fidx + 1) % 2 === 0) : (fidx % 2 === 0)) ? -cx : cx;
      }
      else if (!this.hasUserCamera) { this.cam.r = this.cam.tR = this.baseR; }
      else this.cam.tR = clamp(this.cam.tR, this.cam.minR, this.cam.maxR);
    }
    setViewShift(x) { this.viewShiftPx = 0; this.viewShiftX = x; }
    setViewShiftPx(px) { this.viewShiftPx = px || 0; this.recalcShift(); }
    recalcShift() {
      if (!this.viewShiftPx) { this.viewShiftX = 0; return; }
      var w = this.stageEl.clientWidth || 1;
      var worldW = 2 * this.baseR * Math.tan(this.camera.fov * Math.PI / 360) * this.camera.aspect;
      this.viewShiftX = this.viewShiftPx * worldW / w;
    }
    zoomIn() {
      this.hasUserCamera = true;
      this.cam.tR = clamp(this.cam.tR * 0.72, this.cam.minR, this.cam.maxR);
    }
    topView() {
      this.hasUserCamera = true;
      this.cam.tTheta = 0; this.cam.tPhi = 0.03;
      this.cam.tR = this.focusMode ? this.focusFitR : this.baseR * 0.86;
    }
    resetView() {
      this.hasUserCamera = false;
      this.focusTarget = null;
      if (this.focusMode) { this.focusSinglePage(this.focusPageIndex, false); return; }
      this.cam.tTheta = 0; this.cam.tPhi = this.pdfMode ? 0.52 : 0.86; this.cam.tR = this.baseR;
    }
    // 按单页实际宽高求舒适视距：窄竖屏铺满宽度，给顶部工具与底部翻页栏留出空白
    computeFocusFit() {
      var w = this.stageEl.clientWidth || 1, h = this.stageEl.clientHeight || 1;
      var aspect = Math.max(0.28, w / h);
      var tanHalf = Math.tan(this.camera.fov * Math.PI / 360);
      var padX = w < 500 ? 1.09 : 1.12, padY = w < 500 ? 1.13 : 1.10;
      var rW = ((W - GAP) * 0.5 * padX) / (tanHalf * aspect);
      var rH = (H * 0.5 * padY) / tanHalf;
      return Math.max(2.6, Math.max(rW, rH));
    }
    focusSinglePage(pageIndex, keepOrientation) {
      var idx = (pageIndex == null) ? (this.focusPageIndex != null ? this.focusPageIndex : 0) : pageIndex;
      this.focusPageIndex = idx;
      this.computeFit();
      var fitR = this.computeFocusFit();
      this.focusFitR = fitR;
      this.hasUserCamera = true;
      var isLeft = this.pdfMode ? ((idx + 1) % 2 === 0) : (idx % 2 === 0);
      var cx = GAP / 2 + (W - GAP) / 2;
      this.focusTargetX = isLeft ? -cx : cx;
      this.focusTargetY = 0.02;
      this.focusPanX = 0; this.focusPanZ = 0;
      this.focusMode = true;
      this.cam.minR = Math.max(1.6, fitR * 0.4);
      this.cam.maxR = Math.max(this.baseR * 1.8, fitR * 2.6);
      if (!keepOrientation) { this.cam.tTheta = 0; this.cam.tPhi = 0.012; }
      this.cam.tR = fitR;
    }
    clearPageFocus() {
      this.focusMode = false; this.focusTargetX = null; this.focusTargetY = 0.38;
      this.focusPanX = 0; this.focusPanZ = 0;
      this.computeFit();
      this.cam.tTheta = 0; this.cam.tPhi = this.pdfMode ? 0.52 : 0.86; this.cam.tR = this.baseR; this.hasUserCamera = false;
    }
    panFocus(dxPx, dyPx) {
      if (!this.focusMode) return;
      var h = this.stageEl.clientHeight || 1;
      var scale = (2 * this.cam.tR * Math.tan(this.camera.fov * Math.PI / 360)) / h;
      this.focusPanX = clamp(this.focusPanX - dxPx * scale, -1.25, 1.25);
      this.focusPanZ = clamp(this.focusPanZ + dyPx * scale, -1.7, 1.7);
      this.hasUserCamera = true;
    }
    updateCamera(dt) {
      var k = 1 - Math.exp(-dt * 9);
      var c = this.cam;
      c.theta = lerp(c.theta, c.tTheta, k); c.phi = lerp(c.phi, c.tPhi, k); c.r = lerp(c.r, c.tR, k);
      var tx = this.focusMode ? ((this.focusTargetX || 0) + (this.focusPanX || 0)) : this.viewShiftX;
      var ty = this.focusMode ? 0.02 : 0.38;
      var tz = this.focusMode ? (this.focusPanZ || 0) : 0.12;
      var target = new THREE.Vector3(tx, ty, tz);
      var sp = Math.sin(c.phi);
      this.camera.position.set(target.x + c.r * sp * Math.sin(c.theta), target.y + c.r * Math.cos(c.phi), target.z + c.r * sp * Math.cos(c.theta));
      this.camera.lookAt(target);
    }
    updateModels(dt) {
      var t = this.time;
      for (var k in this.modelInstances) {
        var inst = this.modelInstances[k];
        if (!inst.root.visible) continue;
        if (inst.model.type === 'molecule' && !inst.dragged && !inst.dragging) inst.pivot.rotation.y += dt * 0.22;
        inst._lift = lerp(inst._lift || 0, inst.active ? 0.14 : 0, Math.min(1, dt * 10));
        inst.pivot.position.y = inst.baseY + inst._lift + Math.sin(t * 1.45 + inst.phase) * 0.022;
        if (inst.api) inst.api.update(dt, t);
        var s = 1 + (inst.active ? Math.sin(t * 3.1 + inst.phase) * 0.035 : 0);
        inst.ring.scale.set(s, s, 1); inst.ring2.scale.set(s, s, 1);
        if (inst.active) { inst.ring.rotation.z += dt * 0.25; inst.glowMat.opacity = 0.34 + Math.sin(t * 2.5 + inst.phase) * 0.08; }
        else inst.glowMat.opacity = inst.model.local ? 0.11 : 0.28;
      }
    }

    // ---------- 射线拾取 ----------
    ndc(clientX, clientY) {
      var r = this.canvas.getBoundingClientRect();
      return { x: ((clientX - r.left) / r.width) * 2 - 1, y: -((clientY - r.top) / r.height) * 2 + 1 };
    }
    pickModel(clientX, clientY) {
      var n = this.ndc(clientX, clientY);
      this.raycaster.setFromCamera(n, this.camera);
      var roots = [];
      for (var k in this.modelInstances) if (this.modelInstances[k].root.visible) roots.push(this.modelInstances[k].root);
      if (!roots.length) return null;
      var hits = this.raycaster.intersectObjects(roots, true);
      for (var i = 0; i < hits.length; i++) {
        var o = hits[i].object;
        if (!isVisibleInTree(o)) continue;
        var id = o.userData.modelId;
        if (id) {
          return {
            modelId: id, object: o, point: hits[i].point,
            componentId: o.userData.componentId || null, isSwitch: !!o.userData.switch, atom: o.userData.atom || null,
            bondLen: o.userData.bondLen || 0
          };
        }
      }
      return null;
    }
    pickPageRaw(clientX, clientY) {
      var n = this.ndc(clientX, clientY);
      this.raycaster.setFromCamera(n, this.camera);
      var hits = this.raycaster.intersectObjects([this.leftPlane, this.rightPlane], false);
      if (!hits.length) return null;
      var h = hits[0];
      if (!h.uv) return null;
      var isLeft = h.object === this.leftPlane;
      // PDF 模式：左页为 2*spread-1、右页为 2*spread（slotPage 统一换算），非 PDF 模式原样返回
      var pageIndex = this.slotPage(this.spread * 2 + (isLeft ? 0 : 1));
      return { pageIndex: pageIndex, uv: { x: h.uv.x, y: h.uv.y }, point: h.point, side: isLeft ? 'L' : 'R' };
    }
    pageInfoFromHit(hit) {
      if (!hit) return null;
      var st = this.pageStates[hit.pageIndex];
      var cx = hit.uv.x * X.PageRenderer.CW, cy = (1 - hit.uv.y) * X.PageRenderer.CH;
      if (st.quizRect && rectHas(st.quizRect, cx, cy)) return { type: 'quiz', pageIndex: hit.pageIndex };
      if (st.figHits) {
        for (var fi = st.figHits.length - 1; fi >= 0; fi--) {
          var fr = st.figHits[fi];
          if (rectHas(fr, cx, cy)) return { type: 'figure', pageIndex: hit.pageIndex, figIndex: fr.fig };
        }
      }
      for (var i = st.hits.length - 1; i >= 0; i--) {
        var r = st.hits[i];
        if (rectHas(r, cx, cy)) return { type: 'keyword', term: r.term, target: r.target, pageIndex: hit.pageIndex };
      }
      if (st.linkHits) {
        for (var li = st.linkHits.length - 1; li >= 0; li--) {
          var lr = st.linkHits[li];
          if (rectHas(lr, cx, cy)) return { type: 'link', targetPage: lr.page, term: '原书交叉引用', pageIndex: hit.pageIndex };
        }
      }
      return { type: 'page', pageIndex: hit.pageIndex };
    }
    inCorner(hit) {
      if (!hit) return null;
      // 书上右下角（右页外缘底部）= 翻下一页；左下角（左页外缘底部）= 翻上一页
      if (hit.side === 'R' && hit.uv.x > 0.86 && hit.uv.y < 0.17) return 'next';
      if (hit.side === 'L' && hit.uv.x < 0.14 && hit.uv.y < 0.17) return 'prev';
      return null;
    }

    // ---------- 指针事件 ----------
    bindEvents() {
      var self = this, c = this.canvas;
      c.style.touchAction = 'none';
      c.addEventListener('pointerdown', function (e) { self.onPointerDown(e); });
      c.addEventListener('pointermove', function (e) { self.onPointerMove(e); });
      c.addEventListener('pointerup', function (e) { self.onPointerUp(e); });
      c.addEventListener('pointercancel', function (e) { self.onPointerCancel(e); });
      c.addEventListener('pointerleave', function () { if (!self.pointer) self.setHover(null); });
      c.addEventListener('wheel', function (e) { self.onWheel(e); }, { passive: false });
      c.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    }
    setHover(info) {
      var same = JSON.stringify(info) === JSON.stringify(this.hovered);
      if (same) return;
      this.hovered = info;
      this.canvas.style.cursor = !info ? 'grab' : (info.type === 'corner' ? 'ew-resize' : 'pointer');
      if (this.cb.onHover) this.cb.onHover(info);
    }
    _touchDist() {
      var ids = Object.keys(this.touches); if (ids.length < 2) return 10;
      var a = this.touches[ids[0]], b = this.touches[ids[1]];
      return Math.max(8, Math.hypot(a.x - b.x, a.y - b.y));
    }
    _touchMid() {
      var ids = Object.keys(this.touches);
      if (ids.length < 2) { var p = this.touches[ids[0]] || { x: 0, y: 0 }; return { x: p.x, y: p.y }; }
      var a = this.touches[ids[0]], b = this.touches[ids[1]];
      return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    }
    _dispatchPageClick(p) {
      var info = this.pageInfoFromHit(p.pageHit);
      if (!info) return;
      if (info.type === 'quiz') { if (this.cb.onQuizClick) this.cb.onQuizClick(info.pageIndex); }
      else if (info.type === 'keyword') { if (this.cb.onKeywordClick) this.cb.onKeywordClick(info.target, info.pageIndex, info.term); }
      else if (info.type === 'figure') { if (this.cb.onFigureClick) this.cb.onFigureClick(info.pageIndex, info.figIndex); }
      else if (info.type === 'link') { if (this.cb.onLinkClick) this.cb.onLinkClick(info.pageIndex, info.targetPage); }
      else { if (this.cb.onPageClick) this.cb.onPageClick(info.pageIndex); }
    }
    onPointerDown(e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (this.turn) return;
      var self = this;
      try { this.canvas.setPointerCapture(e.pointerId); } catch (err) { }
      if (e.pointerType === 'touch') {
        this.touches[e.pointerId] = { x: e.clientX, y: e.clientY };
        var tc = Object.keys(this.touches).length;
        if (tc === 1) this.afterPinch = false;
        if (tc >= 2) {
          // 双指缩放：中断单指手势与拖拽模型，按双指间距平滑缩放镜头
          if (this.pointer && this.pointer.kind === 'model') { var dm = this.modelInstances[this.pointer.modelId]; if (dm) dm.dragging = false; }
          this.pointer = null;
          this.afterPinch = true;
          var m0 = this._touchMid();
          this.pinch = { d: this._touchDist(), r: this.cam.tR, mx: m0.x, my: m0.y };
          this.setHover(null);
          return;
        }
      }
      if (this.afterPinch) return;
      this.pinch = null;
      var p = { id: e.pointerId, startX: e.clientX, startY: e.clientY, lastX: e.clientX, lastY: e.clientY, moved: false, panned: false, kind: 'orbit' };
      this.pointer = p;
      var mh = this.pickModel(e.clientX, e.clientY);
      if (mh) {
        p.kind = 'model'; p.modelId = mh.modelId; p.hit = mh;
        var inst = this.modelInstances[mh.modelId]; inst.dragging = true; inst.dragged = true;
        this.setHover(null);
        if (this.cb.onModelPress) this.cb.onModelPress(mh.modelId, mh);
        return;
      }
      var ph = this.pickPageRaw(e.clientX, e.clientY);
      if (ph) {
        if (this.focusMode) {
          // 单页阅读态：不触发页角卷曲，改用左右滑动翻页 + 点按热区/双击缩放
          p.kind = 'focusSwipe'; p.pageHit = ph;
          this.setHover(null);
          return;
        }
        var corner = this.inCorner(ph);
        if (corner && this.beginTurn(corner, true)) {
          p.kind = 'page'; p.dir = corner; p.turn = this.turn; p.pageHit = ph;
          this.setHover(null);
          return;
        }
        p.kind = 'orbitOrPage'; p.pageHit = ph;
      }
      this.setHover(null);
    }
    onPointerMove(e) {
      if (e.pointerType === 'touch' && this.touches[e.pointerId]) {
        this.touches[e.pointerId] = { x: e.clientX, y: e.clientY };
      }
      if (this.pinch) {
        var mid = this._touchMid();
        var nd = this._touchDist();
        this.hasUserCamera = true;
        this.cam.tR = clamp(this.pinch.r * (this.pinch.d / nd), this.cam.minR, this.cam.maxR);
        if (this.focusMode) this.panFocus(mid.x - this.pinch.mx, mid.y - this.pinch.my);
        this.pinch.mx = mid.x; this.pinch.my = mid.y;
        return;
      }
      var p = this.pointer;
      if (!p) { this.handleHoverMove(e); return; }
      if (p.id !== e.pointerId) return;
      var dx = e.clientX - p.lastX, dy = e.clientY - p.lastY;
      p.lastX = e.clientX; p.lastY = e.clientY;
      var total = Math.hypot(e.clientX - p.startX, e.clientY - p.startY);
      if (p.kind === 'model') {
        if (total > 4) p.moved = true;
        if (p.moved) {
          var inst = this.modelInstances[p.modelId];
          if (inst) {
            inst.pivot.rotation.y += dx * 0.011;
            var lim = inst.model.type === 'molecule' ? 0.95 : 0.5;
            inst.pivot.rotation.x = clamp(inst.pivot.rotation.x + dy * 0.008, -lim, lim);
          }
        }
        return;
      }
      if (p.kind === 'page') {
        var range = Math.min(window.innerWidth * 0.24, 320);
        var prog = p.dir === 'next' ? (p.startX - e.clientX) / range : (e.clientX - p.startX) / range;
        if (prog > 0.01) p.moved = true;
        if (this.turn && this.turn === p.turn) this.applyTurnPose(clamp(prog, 0, 1));
        return;
      }
      if (p.kind === 'focusSwipe') {
        if (total > 7) p.moved = true;
        // 放大后单指拖动平移书页；未放大时把横向滑动留给翻页手势
        if (p.moved && this.cam.tR < (this.focusFitR || this.baseR) * 0.93) {
          this.panFocus(dx, dy); p.panned = true;
        }
        return;
      }
      if (total > 5 && (p.kind === 'orbit' || p.kind === 'orbitOrPage')) {
        p.moved = true; p.kind = 'orbit';
        this.hasUserCamera = true;
      }
      if (p.kind === 'orbit') {
        this.cam.tTheta -= dx * 0.0062;
        this.cam.tPhi = clamp(this.cam.tPhi - dy * 0.005, 0.035, 1.42);
      }
    }
    onPointerUp(e) {
      if (e.pointerType === 'touch' && this.touches[e.pointerId]) delete this.touches[e.pointerId];
      if (this.pinch) {
        if (Object.keys(this.touches).length < 2) this.pinch = null;
        try { this.canvas.releasePointerCapture(e.pointerId); } catch (err) { }
        return;
      }
      if (this.afterPinch && e.pointerType === 'touch') {
        try { this.canvas.releasePointerCapture(e.pointerId); } catch (err) { }
        return;
      }
      var p = this.pointer; if (!p || p.id !== e.pointerId) return;
      this.pointer = null;
      try { this.canvas.releasePointerCapture(e.pointerId); } catch (err) { }
      if (p.kind === 'model') {
        var inst = this.modelInstances[p.modelId]; if (inst) inst.dragging = false;
        if (!p.moved && this.cb.onModelClick) this.cb.onModelClick(p.modelId, p.hit);
        return;
      }
      if (p.kind === 'page') {
        if (this.turn && this.turn === p.turn) {
          var prog = this.turn.p;
          if (prog > 0.28) this.animateTurn(prog, 1, true, Math.max(0.18, (1 - prog) * 0.95));
          else this.animateTurn(prog, 0, false, Math.max(0.15, prog * 0.9));
        }
        return;
      }
      if (p.kind === 'focusSwipe') {
        var sdx = e.clientX - p.startX, sdy = e.clientY - p.startY;
        var adx = Math.abs(sdx), ady = Math.abs(sdy);
        if (!p.panned && adx >= 42 && adx > ady * 1.15) {
          var dir = sdx < 0 ? 'next' : 'prev';
          if (this.cb.onSwipePage) this.cb.onSwipePage(dir);
          else if (dir === 'next') this.goNext(true); else this.goPrev(true);
          this.lastTap = null;
          return;
        }
        if (p.moved) return;
        var now = performance.now(), lt = this.lastTap;
        var dbl = !!(lt && now - lt.t < 330 && Math.hypot(e.clientX - lt.x, e.clientY - lt.y) < 34);
        this.lastTap = dbl ? null : { t: now, x: e.clientX, y: e.clientY };
        if (dbl && this.focusMode) {
          this.hasUserCamera = true;
          if (this.cam.tR < (this.focusFitR || this.baseR) * 0.94) this.cam.tR = this.focusFitR;
          else this.cam.tR = Math.max(this.cam.minR, (this.focusFitR || this.baseR) * 0.62);
          return;
        }
        if (p.pageHit) this._dispatchPageClick(p);
        return;
      }
      if (p.kind === 'orbitOrPage' && !p.moved && p.pageHit) {
        this._dispatchPageClick(p);
      }
    }
    onPointerCancel(e) {
      if (e.pointerType === 'touch' && this.touches[e.pointerId]) delete this.touches[e.pointerId];
      if (this.pinch) { if (Object.keys(this.touches).length < 2) this.pinch = null; return; }
      var p = this.pointer; if (!p || p.id !== e.pointerId) return;
      this.pointer = null;
      if (p.kind === 'model') { var inst = this.modelInstances[p.modelId]; if (inst) inst.dragging = false; }
      if (p.kind === 'page' && this.turn && this.turn === p.turn) this.animateTurn(this.turn.p, 0, false, 0.25);
    }
    handleHoverMove(e) {
      var mh = this.pickModel(e.clientX, e.clientY);
      if (mh) { this.setHover({ type: 'model', modelId: mh.modelId, componentId: mh.componentId, atom: mh.atom }); return; }
      var ph = this.pickPageRaw(e.clientX, e.clientY);
      if (!ph) { this.setHover(null); return; }
      var corner = this.focusMode ? null : this.inCorner(ph);
      if (corner) { this.setHover({ type: 'corner', dir: corner, pageIndex: ph.pageIndex }); return; }
      var info = this.pageInfoFromHit(ph);
      if (info && (info.type === 'keyword' || info.type === 'quiz' || info.type === 'figure' || info.type === 'link')) this.setHover(info);
      else this.setHover(null);
    }
    onWheel(e) {
      e.preventDefault();
      if (this.turn) return;
      var mh = this.pickModel(e.clientX, e.clientY);
      if (mh) {
        var inst = this.modelInstances[mh.modelId];
        if (inst) {
          var f = e.deltaY > 0 ? 0.92 : 1.085;
          inst.zoom = clamp(inst.zoom * f, 0.62, 1.75);
          inst.pivot.scale.setScalar(inst.baseScale * inst.zoom);
          return;
        }
      }
      this.hasUserCamera = true;
      var cf = e.deltaY > 0 ? 1.075 : 0.93;
      this.cam.tR = clamp(this.cam.tR * cf, this.cam.minR, this.cam.maxR);
    }

    // ---------- 主循环 ----------
    setPaused(p) {
      this.paused = !!p;
      if (!this.paused) this.lastT = performance.now();
    }
    animate(now) {
      this.raf = requestAnimationFrame(this._animate);
      if (this.paused) { this.lastT = now; return; }
      var rawDt = Math.max(0.001, (now - this.lastT) / 1000);
      var dt = Math.min(0.05, rawDt);
      this.lastT = now; this.time += dt;
      this.updateTurn(Math.min(0.32, rawDt));
      this.updateModels(dt);
      this.updateCamera(dt);
      this.updateHighlightBox();
      this.renderer.render(this.scene, this.camera);
    }
  }

  BookStage.W = W; BookStage.H = H; BookStage.TOP_Y = TOP_Y;
  X.BookStage = BookStage;
})(window);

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
  // ---------- 环境贴图 / 纹理 ----------
  function rng(a) { return function () { a |= 0; a = (a + 0x6d2b79f5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function makeTableTexture() {
    var c = document.createElement('canvas'); c.width = c.height = 1024;
    var g = c.getContext('2d');
    var gr = g.createRadialGradient(470, 420, 50, 512, 512, 760);
    gr.addColorStop(0, '#efe5d4'); gr.addColorStop(0.5, '#e2d5c0'); gr.addColorStop(1, '#c6b49b');
    g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024);
    var rnd = rng(77123);
    // 长木纹
    for (var i = 0; i < 90; i++) {
      var y = rnd() * 1024, x = rnd() * 1024 - 100, len = 240 + rnd() * 620;
      g.strokeStyle = 'rgba(112,82,46,' + (0.08 + rnd() * 0.09) + ')'; g.lineWidth = 1.2 + rnd() * 2.6;
      g.beginPath(); g.moveTo(x, y);
      g.bezierCurveTo(x + len * 0.3, y + (rnd() - 0.5) * 14, x + len * 0.65, y + (rnd() - 0.5) * 14, x + len, y + (rnd() - 0.5) * 10);
      g.stroke();
    }
    // 细短纹
    for (var j = 0; j < 360; j++) {
      var x2 = rnd() * 1024, y2 = rnd() * 1024, l2 = 30 + rnd() * 120;
      g.strokeStyle = 'rgba(120,90,52,' + (0.05 + rnd() * 0.06) + ')'; g.lineWidth = 0.7 + rnd() * 0.9;
      g.beginPath(); g.moveTo(x2, y2); g.lineTo(x2 + l2, y2 + (rnd() - 0.5) * 4); g.stroke();
    }
    // 木孔
    for (var k = 0; k < 1400; k++) {
      g.fillStyle = 'rgba(96,70,40,' + (0.03 + rnd() * 0.05) + ')';
      g.fillRect(rnd() * 1024, rnd() * 1024, 1 + rnd() * 2, 0.8 + rnd() * 1.2);
    }
    // 桌面受光：左上来光更亮，右下渐暗
    var lg = g.createLinearGradient(0, 0, 1024, 1024);
    lg.addColorStop(0, 'rgba(255,250,240,0.16)'); lg.addColorStop(0.5, 'rgba(255,250,240,0)'); lg.addColorStop(1, 'rgba(60,40,18,0.14)');
    g.fillStyle = lg; g.fillRect(0, 0, 1024, 1024);
    var tx = new THREE.CanvasTexture(c); tx.encoding = THREE.sRGBEncoding; tx.anisotropy = 4; return tx;
  }
  // 布面精装底纹（经纬织纹 + 明暗渐变），用于封面/书脊/笔记本
  function drawClothBase(g, w, h, base1, base2) {
    var gr = g.createLinearGradient(0, 0, w, h);
    gr.addColorStop(0, base1); gr.addColorStop(1, base2);
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (var x = 0; x < w; x += 3) {
      g.fillStyle = (x % 6 === 0) ? 'rgba(255,255,255,0.055)' : 'rgba(0,0,0,0.075)';
      g.fillRect(x, 0, 1.2, h);
    }
    for (var y = 0; y < h; y += 3) {
      g.fillStyle = (y % 6 === 0) ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.07)';
      g.fillRect(0, y, w, 1.2);
    }
  }
  function makeClothTexture() {
    var c = document.createElement('canvas'); c.width = c.height = 256;
    var g = c.getContext('2d'); drawClothBase(g, 256, 256, '#1c463e', '#163a33');
    var tx = new THREE.CanvasTexture(c); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(4, 4); tx.encoding = THREE.sRGBEncoding; return tx;
  }
  // 圆角矩形（封面硬壳倒角用）
  function roundedRectShape(w, h, r) {
    var s = new THREE.Shape(), x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y);
    s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    return s;
  }
  // 封面徽章：双圆环 + 苯环（凯库勒式）
  function drawCrest(g, cx, cy, r, gold1, gold2) {
    g.save(); g.translate(cx, cy);
    g.strokeStyle = gold1; g.lineWidth = 4; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = gold2; g.lineWidth = 1.6; g.beginPath(); g.arc(0, 0, r - 12, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = gold1; g.lineWidth = 3.4;
    g.beginPath();
    for (var i = 0; i < 6; i++) { var a = Math.PI / 6 + i * Math.PI / 3; var x = Math.cos(a) * r * 0.52, y = Math.sin(a) * r * 0.52; if (i === 0) g.moveTo(x, y); else g.lineTo(x, y); }
    g.closePath(); g.stroke();
    g.beginPath(); g.arc(0, 0, r * 0.30, 0, Math.PI * 2); g.lineWidth = 2.2; g.stroke();
    for (var j = 0; j < 3; j++) {
      var a1 = Math.PI / 6 + j * 2 * Math.PI / 3 + Math.PI / 6, a2 = a1 + Math.PI / 3;
      g.beginPath(); g.lineWidth = 2; g.moveTo(Math.cos(a1) * r * 0.40, Math.sin(a1) * r * 0.40); g.lineTo(Math.cos(a2) * r * 0.40, Math.sin(a2) * r * 0.40); g.stroke();
    }
    g.restore();
  }
  // 精装封面/封底烫金纹理（1:1 映射到封面顶面平面；书页盖住中央，外露的四周是布纹 + 烫金双线框 + 角饰）
  function makeCoverTexture(kind) {
    var cw = 768, ch = 1094;
    var c = document.createElement('canvas'); c.width = cw; c.height = ch;
    var g = c.getContext('2d');
    drawClothBase(g, cw, ch, '#1d4a41', '#153830');
    var lg = g.createLinearGradient(0, 0, cw, ch);
    lg.addColorStop(0, 'rgba(255,245,225,0.10)'); lg.addColorStop(0.45, 'rgba(0,0,0,0)'); lg.addColorStop(1, 'rgba(0,0,0,0.20)');
    g.fillStyle = lg; g.fillRect(0, 0, cw, ch);
    var gold1 = '#e3bd6a', gold2 = '#bd9145';
    function frame(inset, lw, col) { g.strokeStyle = col; g.lineWidth = lw; g.strokeRect(inset, inset, cw - inset * 2, ch - inset * 2); }
    frame(19, 6, gold1); frame(34, 1.8, gold2); frame(56, 1.3, 'rgba(227,189,106,0.75)');
    [[56, 56], [cw - 56, 56], [56, ch - 56], [cw - 56, ch - 56]].forEach(function (p) {
      g.save(); g.translate(p[0], p[1]); g.rotate(Math.PI / 4);
      g.fillStyle = gold1; g.fillRect(-8, -8, 16, 16);
      g.strokeStyle = gold2; g.lineWidth = 1.5; g.strokeRect(-13, -13, 26, 26);
      g.restore();
    });
    // 四边中点小饰
    [[cw / 2, 56], [cw / 2, ch - 56], [56, ch / 2], [cw - 56, ch / 2]].forEach(function (p) {
      g.save(); g.translate(p[0], p[1]); g.rotate(Math.PI / 4);
      g.fillStyle = gold1; g.fillRect(-5, -5, 10, 10);
      g.restore();
    });
    if (kind === 'front') {
      g.fillStyle = gold1; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '700 96px "Noto Serif SC","Songti SC","SimSun",serif';
      g.fillText('有机化学', cw / 2, ch * 0.33);
      g.font = '600 34px Georgia,"Times New Roman",serif';
      g.fillStyle = 'rgba(226,193,120,0.92)';
      g.fillText('ORGANIC  CHEMISTRY', cw / 2, ch * 0.41);
      g.strokeStyle = 'rgba(217,178,94,0.7)'; g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(cw * 0.24, ch * 0.45); g.lineTo(cw * 0.76, ch * 0.45); g.stroke();
      g.font = '500 26px Georgia,serif'; g.fillStyle = 'rgba(226,193,120,0.85)';
      g.fillText('Clayden · Greeves · Warren · Wothers', cw / 2, ch * 0.49);
      g.font = '500 24px "Microsoft YaHei","PingFang SC",sans-serif';
      g.fillText('第二版 · 牛津大学出版社', cw / 2, ch * 0.54);
      drawCrest(g, cw / 2, ch * 0.72, 96, gold1, gold2);
    } else {
      g.fillStyle = 'rgba(226,193,120,0.9)'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '600 42px "Microsoft YaHei","PingFang SC",sans-serif';
      g.fillText('学补 · 3D 立体书', cw / 2, ch * 0.30);
      g.font = '500 24px "Microsoft YaHei",sans-serif';
      g.fillStyle = 'rgba(226,193,120,0.7)';
      g.fillText('结构 · 反应 · 实验', cw / 2, ch * 0.35);
      drawCrest(g, cw / 2, ch * 0.60, 110, gold1, gold2);
    }
    var tx = new THREE.CanvasTexture(c); tx.encoding = THREE.sRGBEncoding; tx.anisotropy = 4; return tx;
  }
  // 书脊：布纹 + 金色纵线 + 中央菱形徽记（u≈0.5 正对上方）
  function makeSpineTexture() {
    var cw = 256, ch = 1024;
    var c = document.createElement('canvas'); c.width = cw; c.height = ch;
    var g = c.getContext('2d');
    drawClothBase(g, cw, ch, '#1c463e', '#143a32');
    g.fillStyle = '#d9b25e';
    g.fillRect(cw * 0.40, 0, 4, ch); g.fillRect(cw * 0.60 - 4, 0, 4, ch);
    g.fillStyle = 'rgba(185,143,66,0.9)';
    g.fillRect(cw * 0.42, 0, 1.6, ch); g.fillRect(cw * 0.58 - 1.6, 0, 1.6, ch);
    g.fillStyle = '#d9b25e'; g.fillRect(0, 26, cw, 10); g.fillRect(0, ch - 36, cw, 10);
    g.save(); g.translate(cw / 2, ch * 0.5); g.rotate(Math.PI / 4);
    g.fillStyle = '#d9b25e'; g.fillRect(-15, -15, 30, 30);
    g.strokeStyle = '#b98f42'; g.lineWidth = 2; g.strokeRect(-24, -24, 48, 48);
    g.restore();
    var tx = new THREE.CanvasTexture(c); tx.encoding = THREE.sRGBEncoding; tx.anisotropy = 4; return tx;
  }
  // 书口（书芯侧边）纸页层纹理：细密页线 + 页间暗线 + 上下端阴影
  function makeEdgeTexture() {
    var c = document.createElement('canvas'); c.width = 256; c.height = 512;
    var g = c.getContext('2d'); g.fillStyle = '#e9ddc6'; g.fillRect(0, 0, 256, 512);
    var rnd = rng(4411);
    for (var y = 0; y < 512; y += 2) {
      var a = rnd();
      g.fillStyle = a > 0.5 ? 'rgba(255,255,255,' + (0.22 + rnd() * 0.22) + ')' : 'rgba(122,96,60,' + (0.12 + rnd() * 0.2) + ')';
      g.fillRect(0, y, 256, 1 + rnd() * 0.8);
    }
    for (var y2 = 0; y2 < 512; y2 += 16) { g.fillStyle = 'rgba(86,62,32,0.22)'; g.fillRect(0, y2, 256, 1.4); }
    var sh = g.createLinearGradient(0, 0, 0, 512); sh.addColorStop(0, 'rgba(80,55,25,0.26)'); sh.addColorStop(0.12, 'rgba(80,55,25,0)'); sh.addColorStop(0.88, 'rgba(80,55,25,0)'); sh.addColorStop(1, 'rgba(80,55,25,0.32)');
    g.fillStyle = sh; g.fillRect(0, 0, 256, 512);
    var sx = g.createLinearGradient(0, 0, 256, 0); sx.addColorStop(0, 'rgba(70,48,20,0.14)'); sx.addColorStop(0.18, 'rgba(70,48,20,0)'); sx.addColorStop(0.82, 'rgba(70,48,20,0)'); sx.addColorStop(1, 'rgba(70,48,20,0.14)');
    g.fillStyle = sx; g.fillRect(0, 0, 256, 512);
    var tx = new THREE.CanvasTexture(c); tx.encoding = THREE.sRGBEncoding; tx.anisotropy = 4; return tx;
  }
  // 桌面接触阴影（书本压在桌上的柔和环境遮蔽）
  function makeContactShadowTexture() {
    var c = document.createElement('canvas'); c.width = c.height = 256;
    var g = c.getContext('2d');
    var gr = g.createRadialGradient(128, 128, 24, 128, 128, 128);
    gr.addColorStop(0, 'rgba(28,18,8,0.55)'); gr.addColorStop(0.55, 'rgba(28,18,8,0.30)'); gr.addColorStop(0.84, 'rgba(28,18,8,0.08)'); gr.addColorStop(1, 'rgba(28,18,8,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    var tx = new THREE.CanvasTexture(c); tx.encoding = THREE.sRGBEncoding; return tx;
  }
  // 环境贴图渐变（PMREM 预滤后供 Standard 材质反射：暖白顶光 + 柔光窗 + 深色地面）
  function makeEnvGradientTexture() {
    var c = document.createElement('canvas'); c.width = 512; c.height = 256;
    var g = c.getContext('2d');
    var gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, '#fff8ec'); gr.addColorStop(0.42, '#efe2cc'); gr.addColorStop(0.55, '#c8b69c'); gr.addColorStop(0.7, '#8a7458'); gr.addColorStop(1, '#3a2c1e');
    g.fillStyle = gr; g.fillRect(0, 0, 512, 256);
    var rg = g.createRadialGradient(120, 60, 10, 120, 60, 150);
    rg.addColorStop(0, 'rgba(255,250,235,1)'); rg.addColorStop(0.5, 'rgba(255,246,228,0.35)'); rg.addColorStop(1, 'rgba(255,246,228,0)');
    g.fillStyle = rg; g.fillRect(0, 0, 512, 256);
    var tx = new THREE.CanvasTexture(c); tx.encoding = THREE.sRGBEncoding; return tx;
  }
  function makeGlowTexture() {
    var c = document.createElement('canvas'); c.width = c.height = 128;
    var g = c.getContext('2d'); var gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }
  // 性能：光晕贴图与装饰几何按实例共享（原先每个模型新建一张 128² 纹理 / 多份 Torus 几何，翻页时随模型反复创建销毁）
  function markShared(o) { if (!o) return o; if (!o.userData) o.userData = {}; o.userData.shared = true; return o; }
  var sharedGlowTex = null;
  function sharedGlow() {
    if (!sharedGlowTex) sharedGlowTex = markShared(makeGlowTexture());
    return sharedGlowTex;
  }
  var ringGeoCache = {}, glowPlaneGeoCache = {}, beamGeoCache = {};
  function ringGeo(r, tube, radial, tubular) {
    var k = r.toFixed(2) + '_' + tube + '_' + radial + '_' + tubular;
    if (!ringGeoCache[k]) ringGeoCache[k] = markShared(new THREE.TorusGeometry(r, tube, radial, tubular));
    return ringGeoCache[k];
  }
  function glowPlaneGeo(size) {
    var k = size.toFixed(2);
    if (!glowPlaneGeoCache[k]) glowPlaneGeoCache[k] = markShared(new THREE.PlaneGeometry(size, size));
    return glowPlaneGeoCache[k];
  }
  function beamGeo(h) {
    var k = h.toFixed(2);
    if (!beamGeoCache[k]) beamGeoCache[k] = markShared(new THREE.CylinderGeometry(0.02, 0.09, h, 12, 1, true));
    return beamGeoCache[k];
  }
  // 书页烘焙暗角 + 拱面柔光：右侧（订口）向书脊柔和压暗成书沟，外侧与上下边缘轻微暗角，并叠加一条极轻的斜向纸面反光
  function makePaperAOTexture() {
    var c = document.createElement('canvas'); c.width = 160; c.height = 512;
    var g = c.getContext('2d');
    g.clearRect(0, 0, 160, 512);
    // 横向：u=1 为订口（书脊侧）最暗，u=0 为外侧页缘轻微暗
    var gh = g.createLinearGradient(0, 0, 160, 0);
    gh.addColorStop(0.0, 'rgba(38,28,16,0.12)');
    gh.addColorStop(0.05, 'rgba(38,28,16,0.0)');
    gh.addColorStop(0.70, 'rgba(38,28,16,0.0)');
    gh.addColorStop(0.86, 'rgba(38,28,16,0.18)');
    gh.addColorStop(0.96, 'rgba(26,18,9,0.34)');
    gh.addColorStop(1.0, 'rgba(18,12,6,0.56)');
    g.fillStyle = gh; g.fillRect(0, 0, 160, 512);
    // 纵向：页顶页底轻微暗角
    var gv = g.createLinearGradient(0, 0, 0, 512);
    gv.addColorStop(0.0, 'rgba(38,28,16,0.12)');
    gv.addColorStop(0.06, 'rgba(38,28,16,0.0)');
    gv.addColorStop(0.94, 'rgba(38,28,16,0.0)');
    gv.addColorStop(1.0, 'rgba(38,28,16,0.14)');
    g.fillStyle = gv; g.fillRect(0, 0, 160, 512);
    // 纸面反光带：沿拱顶（中段）斜向柔光，给平铺纸面一点光泽与弧度感
    g.save();
    g.globalCompositeOperation = 'lighter';
    var hl = g.createLinearGradient(0, 0, 160, 512);
    hl.addColorStop(0.0, 'rgba(255,248,232,0)');
    hl.addColorStop(0.30, 'rgba(255,248,232,0.09)');
    hl.addColorStop(0.52, 'rgba(255,248,232,0.02)');
    hl.addColorStop(0.80, 'rgba(255,248,232,0)');
    g.fillStyle = hl; g.fillRect(0, 0, 160, 512);
    g.restore();
    var tx = new THREE.CanvasTexture(c); tx.encoding = THREE.sRGBEncoding; return tx;
  }
  // ---------- 书页立体几何（拱形弧面） ----------
  var PAGE_ARC = 0.14; // 页面拱起高度（世界单位，约页宽的 4.5%）
  var PAGE_EDGE = 0.024; // 外缘微翘高度（露出纸页厚度）
  // side=+1 右页（书脊在本地 -x 侧），side=-1 左页（书脊在本地 +x 侧）；本地 z 在旋转 -90° 后成为世界 +y
  function makePageGeo(side) {
    var w = W - GAP, h = PAGE_H, sx = 24, sy = 6;
    var g = new THREE.PlaneGeometry(w, h, sx, sy);
    var pos = g.attributes.position;
    for (var i = 0; i < pos.count; i++) {
      var x = pos.getX(i);
      var t = side > 0 ? (x + w / 2) / w : (w / 2 - x) / w;
      t = Math.max(0, Math.min(1, t));
      pos.setZ(i, PAGE_ARC * Math.sin(Math.PI * t) + PAGE_EDGE * t * t * t);
    }
    pos.needsUpdate = true;
    g.computeVertexNormals();
    return g;
  }
  // 书签丝带：沿中缝平铺到书前缘，再以圆弧垂落到桌面（替代原来的水平小条）
  function makeRibbonGeometry() {
    var N = 26, half = 0.026;
    var z0 = H / 2 - 0.36, zEdge = H / 2 + 0.05, zEnd = H / 2 + 0.42;
    var yTop = TOP_Y + 0.022, yTable = TABLE_Y - 0.035;
    var straightN = 15, dropN = N - straightN;
    var pts = [];
    for (var i = 0; i <= N; i++) {
      var z, y;
      if (i <= straightN) {
        var s = i / straightN;
        z = z0 + (zEdge - z0) * s;
        y = yTop + 0.005 * Math.sin(s * Math.PI);
      } else {
        var u = (i - straightN) / dropN;
        var ang = u * Math.PI * 0.5;
        z = zEdge + Math.sin(ang) * (zEnd - zEdge) + u * 0.03;
        y = yTop - (yTop - yTable) * (1 - Math.cos(ang));
      }
      pts.push([z, y]);
    }
    var pos = new Float32Array((N + 1) * 2 * 3), uv = new Float32Array((N + 1) * 2 * 2), idx = [];
    for (var k = 0; k <= N; k++) {
      var p = pts[k];
      pos[k * 6] = -half; pos[k * 6 + 1] = p[1]; pos[k * 6 + 2] = p[0];
      pos[k * 6 + 3] = half; pos[k * 6 + 4] = p[1]; pos[k * 6 + 5] = p[0];
      uv[k * 4] = 0; uv[k * 4 + 1] = 1 - k / N; uv[k * 4 + 2] = 1; uv[k * 4 + 3] = 1 - k / N;
      if (k < N) { var a = k * 2, b = (k + 1) * 2; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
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
      // 性能档位（与 pdfbook.js 的 renderProfile 共用）：low 关阴影/关抗锯齿/停空闲动画；mid 降阴影与像素比；high 保留完整效果
      var profile = (X.DATA && X.DATA.renderProfile) || { level: 'high' };
      this.profile = profile; this.lowPower = profile.level === 'low'; this.midPower = profile.level === 'mid';
      this._dirty = true; this._lastRender = 0; this._visible = true; this._docHidden = false; this._hoverRaf = 0; this._hoverX = 0; this._hoverY = 0;

      this.renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: !this.lowPower && !this.midPower, alpha: true, powerPreference: 'high-performance' });
      this.maxAniso = this.renderer.capabilities.getMaxAnisotropy();
      var dprCap = this.lowPower ? 1 : (this.midPower ? 1.5 : 2);
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
      this.renderer.outputEncoding = THREE.sRGBEncoding;
      this.renderer.shadowMap.enabled = !this.lowPower;
      this.renderer.shadowMap.type = this.midPower ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
      // 按需渲染：只在真正需要重绘的帧更新阴影贴图（原先每帧重算 2048² PCFSoft 阴影）
      this.renderer.shadowMap.autoUpdate = false;
      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(36, 1, 0.1, 120);
      this.raycaster = new THREE.Raycaster();
      this._camTarget = new THREE.Vector3(); this._hlBox = new THREE.Box3(); this._hlTargets = null; this._hlModel = null;
      var initPhi = X.DATA.isPDFBook ? 0.52 : 0.86;
      this.cam = { theta: 0, tTheta: 0, phi: initPhi, tPhi: initPhi, r: 10.4, tR: 10.4, minR: 5, maxR: 17 };
      this.baseR = 10.4;

      this.buildEnvironment();
      this.buildBook();
      this._scheduleEnvMap();
      this.buildPages();
      this.buildModels();
      this.updateBookThickness();
      this.bindEvents();
      this._bindVisibility();
      this.resize();
      this.updateModelVisibility();
      this._animate = this.animate.bind(this);
      this.lastT = performance.now();
      this.raf = requestAnimationFrame(this._animate);
    }

    // 页面不可见（切后台 / 被宿主遮挡 / iframe 滚出视口）时停止渲染，恢复时立即重绘
    _bindVisibility() {
      var self = this;
      try {
        document.addEventListener('visibilitychange', function () {
          self._docHidden = !!document.hidden;
          if (!self._docHidden) { self.lastT = performance.now(); self._dirty = true; }
        });
      } catch (e) { }
      try {
        if (typeof IntersectionObserver !== 'undefined') {
          this._io = new IntersectionObserver(function (entries) {
            var vis = !!(entries && entries[0] && entries[0].isIntersecting);
            if (vis !== self._visible) { self._visible = vis; if (vis) { self.lastT = performance.now(); self._dirty = true; } }
          }, { threshold: 0.01 });
          this._io.observe(this.canvas);
        }
      } catch (e2) { }
    }

    // 页面左右判定（PDF 模式：偶数 index 右页；示范书：偶数 index 左页）
    _isLeftPage(pageIndex) {
      return (X.DATA && X.DATA.isPDFBook) ? (pageIndex % 2 === 1) : (pageIndex % 2 === 0);
    }
    // 弧面页高度（与 makePageGeo 一致）：u 为页面内横向 0..1（外缘→书脊或书脊→外缘），返回距 TOP_Y 的抬升
    _pageArcAt(pageIndex, u) {
      var t = this._isLeftPage(pageIndex) ? (1 - (u == null ? 0.5 : u)) : (u == null ? 0.5 : u);
      t = Math.max(0, Math.min(1, t));
      return 0.002 + PAGE_ARC * Math.sin(Math.PI * t) + PAGE_EDGE * t * t * t;
    }

    // 环境反射贴图（PMREM）：暖白顶光 + 柔光窗 + 深色地面 → 布面封面 / 黄铜 / 球棍模型的高光与反射
    // low 档跳过（一次性生成有成本，且 low 档优先省 GPU）
    // 延后到首屏可交互之后再生成环境反射贴图（PMREM 一次性成本，不阻塞首屏）
    _scheduleEnvMap() {
      if (this.lowPower || !THREE.PMREMGenerator) return;
      var self = this;
      setTimeout(function () {
        if (self.envRT) return;
        self.buildEnvMap();
        self._dirty = true;
      }, 450);
    }
    buildEnvMap() {
      if (this.envRT || this.lowPower || !THREE.PMREMGenerator) return;
      try {
        var pmrem = new THREE.PMREMGenerator(this.renderer);
        var envScene = new THREE.Scene();
        var room = new THREE.Mesh(new THREE.SphereGeometry(30, 16, 10), new THREE.MeshBasicMaterial({ map: makeEnvGradientTexture(), side: THREE.BackSide }));
        envScene.add(room);
        var box1 = new THREE.Mesh(new THREE.PlaneGeometry(13, 9), new THREE.MeshBasicMaterial({ color: new THREE.Color(5.5, 5.0, 4.2) }));
        box1.position.set(-9, 13, 7); box1.lookAt(0, 0, 0); envScene.add(box1);
        var box2 = new THREE.Mesh(new THREE.PlaneGeometry(8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.0, 1.5) }));
        box2.position.set(11, 9, -7); box2.lookAt(0, 0, 0); envScene.add(box2);
        var rt = pmrem.fromScene(envScene, 0.04);
        this.scene.environment = rt.texture;
        this.envRT = rt;
        try { pmrem.dispose(); } catch (e) { }
        room.geometry.dispose(); room.material.map.dispose(); room.material.dispose();
        box1.geometry.dispose(); box1.material.dispose(); box2.geometry.dispose(); box2.material.dispose();
      } catch (e) { console.warn('[BookStage] 环境反射贴图生成失败，已跳过', e); }
    }

    buildEnvironment() {
      var scene = this.scene;
      var tableTex = makeTableTexture();
      tableTex.wrapS = tableTex.wrapT = THREE.RepeatWrapping; tableTex.repeat.set(5, 5);
      var tableMat = new THREE.MeshStandardMaterial({ map: tableTex, color: 0xe9decb, roughness: 0.82, metalness: 0.02, bumpMap: tableTex, bumpScale: 0.008, envMapIntensity: 0.45 });
      var table = new THREE.Mesh(new THREE.PlaneGeometry(70, 70), tableMat);
      table.rotation.x = -Math.PI / 2; table.position.y = TABLE_Y - 0.04; table.receiveShadow = true; scene.add(table);
      // 书本压在桌面上的接触阴影（烘焙径向渐变，书本四周一圈柔和暗影，让书真正“坐”在桌上）
      var contact = new THREE.Mesh(new THREE.PlaneGeometry(4.7, 6.1), new THREE.MeshBasicMaterial({ map: makeContactShadowTexture(), transparent: true, depthWrite: false, opacity: 0.75 }));
      contact.rotation.x = -Math.PI / 2; contact.position.set(0, TABLE_Y - 0.0385, 0.02);
      contact.raycast = function () { }; contact.renderOrder = 1; scene.add(contact);
      scene.add(new THREE.HemisphereLight(0xfff7ea, 0x6e6052, 0.42));
      var amb = new THREE.AmbientLight(0xffffff, 0.10); scene.add(amb);
      var key = new THREE.DirectionalLight(0xfff6ea, 0.95);
      key.position.set(-4.8, 10.5, 6.6);
      key.castShadow = !this.lowPower;
      // 阴影贴图按档位：high 1024（柔和投影足够）、mid 512；low 关闭阴影
      var sm = this.lowPower ? 512 : (this.midPower ? 512 : 1024);
      key.shadow.mapSize.set(sm, sm);
      key.shadow.camera.left = -6.6; key.shadow.camera.right = 6.6; key.shadow.camera.top = 6.6; key.shadow.camera.bottom = -6.6;
      key.shadow.camera.near = 1; key.shadow.camera.far = 30; key.shadow.bias = -0.0005; key.shadow.normalBias = 0.025;
      scene.add(key); this.keyLight = key;
      var fill = new THREE.DirectionalLight(0xdceaff, 0.18); fill.position.set(5.5, 5.2, -4.2); scene.add(fill);
      var rim = new THREE.PointLight(0xffdcaa, 0.12, 24); rim.position.set(2, 4.5, 6); scene.add(rim);
      // 桌面装饰：左侧一本合上的深色笔记本（布面 + 烫金线）
      var deco = new THREE.Group();
      var nbCover = makeClothTexture();
      var b1 = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.12, 2.15), new THREE.MeshStandardMaterial({ map: nbCover, color: 0xd9a79a, roughness: 0.66, metalness: 0.08 }));
      b1.position.y = 0.06; b1.castShadow = true; b1.receiveShadow = true; deco.add(b1);
      var p1 = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.09, 2.02), new THREE.MeshStandardMaterial({ color: 0xf0e6cf, roughness: 0.92 }));
      p1.position.y = 0.155; p1.castShadow = true; deco.add(p1);
      var c2 = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.08, 2.1), new THREE.MeshStandardMaterial({ map: nbCover, roughness: 0.62, metalness: 0.12 }));
      c2.position.y = 0.245; c2.castShadow = true; deco.add(c2);
      // 笔记本烫金细带
      var nbGold = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.004, 2.1), new THREE.MeshStandardMaterial({ color: 0xd8ab58, roughness: 0.32, metalness: 0.75 }));
      nbGold.position.set(0.52, 0.287, 0); deco.add(nbGold);
      deco.position.set(-4.35, TABLE_Y - 0.035, 1.05); deco.rotation.y = 0.3; scene.add(deco);
      // 右侧黄铜笔（金属反射来自环境贴图）
      var pen = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 2.1, 18), new THREE.MeshStandardMaterial({ color: 0xcaa04a, metalness: 0.75, roughness: 0.26, envMapIntensity: 1.1 }));
      pen.rotation.z = Math.PI / 2; pen.rotation.y = 0.45; pen.position.set(4.45, TABLE_Y - 0.02, 1.1); pen.castShadow = true; scene.add(pen);
    }

    buildBook() {
      var book = new THREE.Group(); this.book = book; this.scene.add(book);
      var coverEdge = new THREE.MeshStandardMaterial({ color: 0x0e2b26, roughness: 0.58, metalness: 0.15, envMapIntensity: 0.5 });
      // 精装封面外扩（比书芯宽 0.14 / 高 0.20），外露边条可看到布纹与烫金框线
      var coverW = W + 0.14, coverT = COVER_T, coverH = H + 0.20;
      var coverFaceGeo = new THREE.PlaneGeometry(coverW, coverH);
      // 精装硬壳：圆角 + 倒角挤出（边缘有柔和倒角高光，不再是生硬直角盒）
      var coverGeo = new THREE.ExtrudeGeometry(roundedRectShape(coverW, coverH, 0.07), { depth: coverT - 0.012, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.012, bevelSegments: 2, curveSegments: 6 });
      coverGeo.translate(0, 0, -(coverT - 0.012) / 2);
      [-1, 1].forEach(function (s) {
        var m = new THREE.Mesh(coverGeo, coverEdge);
        m.rotation.x = -Math.PI / 2;
        m.position.set(s * (0.02 + coverW / 2), TABLE_Y + coverT / 2, 0);
        m.castShadow = true; m.receiveShadow = true; book.add(m);
        // 封面/封底顶面：烫金书名 + 布纹 + 双线边框（1:1 映射，bump 用同纹理做布纹/烫金凹凸）
        var ctex = makeCoverTexture(s > 0 ? 'front' : 'back');
        var cface = new THREE.Mesh(coverFaceGeo, new THREE.MeshStandardMaterial({ map: ctex, roughness: 0.56, metalness: 0.22, bumpMap: ctex, bumpScale: 0.003, envMapIntensity: 0.7 }));
        cface.rotation.x = -Math.PI / 2;
        cface.position.set(s * (0.02 + coverW / 2), TABLE_Y + coverT + 0.0012, 0);
        cface.receiveShadow = true;
        book.add(cface);
      });
      // 书脊（布纹 + 金色纵线 + 菱形徽记）
      var spineTex = makeSpineTexture();
      var spineMat = new THREE.MeshStandardMaterial({ map: spineTex, roughness: 0.5, metalness: 0.2, bumpMap: spineTex, bumpScale: 0.004, envMapIntensity: 0.7 });
      var spine = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, coverH, 32, 1, false), spineMat);
      spine.rotation.x = Math.PI / 2; spine.position.set(0, TABLE_Y + 0.062, 0); spine.castShadow = true; book.add(spine);
      var gold = new THREE.MeshStandardMaterial({ color: 0xd8ab58, roughness: 0.28, metalness: 0.8, envMapIntensity: 1.15 });
      [-coverH / 2 + 0.13, -coverH / 6, coverH / 6, coverH / 2 - 0.13].forEach(function (z) {
        var band = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.012, 8, 32), gold);
        band.position.set(0, TABLE_Y + 0.062, z); book.add(band);
      });
      // 护角
      [-1, 1].forEach(function (sx) {
        [-1, 1].forEach(function (sz) {
          var corner = new THREE.Mesh(new THREE.BoxGeometry(0.17, coverT + 0.008, 0.17), gold);
          corner.position.set(sx * (0.02 + coverW - 0.085), TABLE_Y + coverT / 2 + 0.002, sz * (coverH / 2 - 0.085));
          corner.castShadow = true; book.add(corner);
        });
      });
      // 纸页书芯（侧边纸页层纹理 + 凹凸）
      var edgeTex = makeEdgeTexture();
      var edgeMat = new THREE.MeshStandardMaterial({ map: edgeTex, roughness: 0.88, metalness: 0, bumpMap: edgeTex, bumpScale: 0.005, envMapIntensity: 0.25 });
      var paperMat = new THREE.MeshStandardMaterial({ color: 0xece0c8, roughness: 0.95 });
      this.blocks = {};
      var selfBook = this;
      [-1, 1].forEach(function (s) {
        var block = new THREE.Mesh(new THREE.BoxGeometry(W - GAP, BLOCK_T, PAGE_H), [edgeMat, edgeMat, paperMat, paperMat, edgeMat, edgeMat]);
        block.position.set(s * (GAP / 2 + (W - GAP) / 2), TABLE_Y + COVER_T + BLOCK_T / 2, 0);
        block.castShadow = true; block.receiveShadow = true; book.add(block);
        selfBook.blocks[s < 0 ? 'L' : 'R'] = block;
      });
      // 书签丝带：沿中缝平铺到书前缘，再垂落到桌面
      var ribbon = new THREE.Mesh(makeRibbonGeometry(), new THREE.MeshStandardMaterial({ color: 0x8f2836, roughness: 0.4, metalness: 0.05, side: THREE.DoubleSide, envMapIntensity: 0.8 }));
      ribbon.position.set(0, 0, 0); ribbon.castShadow = true; ribbon.receiveShadow = false; book.add(ribbon);
      // 书页：拱形弧面几何（书脊处低、中段拱起、外缘落回书芯顶面），high/mid 用 Lambert 受光产生真实明暗
      this.pageGeoL = makePageGeo(-1); this.pageGeoR = makePageGeo(1);
      var pageMatOpts = { map: null, side: THREE.FrontSide };
      function plane(x, geo) {
        // 纸面按 PDF 像素 1:1 输出（Lambert + 0xcccccc 抵消光照增益，亮度与原 Basic 一致，弧面带来自然明暗）
        var mat = selfBook.lowPower
          ? new THREE.MeshBasicMaterial(pageMatOpts)
          : new THREE.MeshLambertMaterial({ map: null, color: 0xcccccc, side: THREE.FrontSide });
        var m = new THREE.Mesh(geo, mat); m.rotation.x = -Math.PI / 2; m.position.set(x, TOP_Y + 0.002, 0); return m;
      }
      var xL = -(GAP / 2 + (W - GAP) / 2), xR = GAP / 2 + (W - GAP) / 2;
      // 页边厚度条：页面外缘微翘后露出纸页厚度（贴合弧面外缘）
      var stripMat = new THREE.MeshStandardMaterial({ color: 0xf1e7d2, roughness: 0.92 });
      [-1, 1].forEach(function (s) {
        var strip = new THREE.Mesh(new THREE.BoxGeometry(0.014, PAGE_EDGE + 0.004, PAGE_H), stripMat);
        strip.position.set(s * (W - GAP / 2), TOP_Y + 0.002 + PAGE_EDGE / 2, 0);
        strip.raycast = function () { }; book.add(strip);
      });
      this.leftPlane = plane(xL, this.pageGeoL);
      this.rightPlane = plane(xR, this.pageGeoR);
      book.add(this.leftPlane); book.add(this.rightPlane);
      // 阴影承接层：只显示悬浮模型投在纸面上的柔和阴影，贴合弧面（暖黑、略加深）
      var shadowMat = new THREE.ShadowMaterial({ opacity: 0.2, color: 0x2a1c0c });
      function shadowPlane(x, geo) {
        var m = new THREE.Mesh(geo, shadowMat); m.rotation.x = -Math.PI / 2; m.position.set(x, TOP_Y + 0.003, 0);
        m.receiveShadow = true; m.raycast = function () { }; m.renderOrder = 2; return m;
      }
      this.leftShadowPlane = shadowPlane(xL, this.pageGeoL);
      this.rightShadowPlane = shadowPlane(xR, this.pageGeoR);
      book.add(this.leftShadowPlane); book.add(this.rightShadowPlane);
      // 烘焙书沟暗角 + 纸面反光层（右页镜像复用同一贴图，u=1 订口朝书脊）
      var aoTexL = makePaperAOTexture();
      var aoTexR = aoTexL.clone(); aoTexR.needsUpdate = true; aoTexR.wrapS = THREE.RepeatWrapping; aoTexR.repeat.x = -1; aoTexR.offset.x = 1;
      var aoMatL = new THREE.MeshBasicMaterial({ map: aoTexL, transparent: true, depthWrite: false });
      var aoMatR = new THREE.MeshBasicMaterial({ map: aoTexR, transparent: true, depthWrite: false });
      function aoPlane(x, geo, mat) {
        var m = new THREE.Mesh(geo, mat); m.rotation.x = -Math.PI / 2; m.position.set(x, TOP_Y + 0.004, 0);
        m.raycast = function () { }; m.renderOrder = 3; return m;
      }
      this.leftAOPlane = aoPlane(xL, this.pageGeoL, aoMatL);
      this.rightAOPlane = aoPlane(xR, this.pageGeoR, aoMatR);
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

    // 书外空白页：纯色小纹理（原先按 2200×3144 创建一整张空白纹理，白白占用 ~27MB 显存）
    _getBlank() {
      if (!this._blank) {
        var bc = document.createElement('canvas'); bc.width = 64; bc.height = 92;
        var bg = bc.getContext('2d'); bg.fillStyle = '#f7f1e2'; bg.fillRect(0, 0, 64, 92);
        var bt = new THREE.CanvasTexture(bc); bt.encoding = THREE.sRGBEncoding;
        this._blank = { canvas: bc, ctx: bg, texture: bt, hits: [], figHits: [], linkHits: [], quizRect: null, anchor: { u: 0.5, v: 0.3 }, blank: true };
      }
      return this._blank;
    }
    // 原书位图尚未渲染完成时的共享占位页：轻量半分辨率纹理（一次创建，所有未就绪页共用）
    _getLoading() {
      if (!this._loading) {
        var cw = Math.max(256, Math.round(X.PageRenderer.CW * 0.5)), ch = Math.max(366, Math.round(X.PageRenderer.CH * 0.5));
        var bc = document.createElement('canvas'); bc.width = cw; bc.height = ch;
        var bg = bc.getContext('2d');
        function lrr(x, y, w, h, r) {
          r = Math.min(r, w / 2, h / 2);
          bg.beginPath(); bg.moveTo(x + r, y); bg.arcTo(x + w, y, x + w, y + h, r); bg.arcTo(x + w, y + h, x, y + h, r); bg.arcTo(x, y + h, x, y, r); bg.arcTo(x, y, x + w, y, r); bg.closePath();
        }
        // 纸面底色 + 正文骨架示意（确定性伪随机长度，模拟原书排版栏目）
        bg.fillStyle = '#fbf7ec'; bg.fillRect(0, 0, cw, ch);
        bg.fillStyle = 'rgba(31,84,74,0.07)';
        for (var li = 0; li < 10; li++) {
          var lw = (cw - 110) * (0.42 + ((li * 137 + 53) % 100) / 100 * 0.5);
          lrr(55, 80 + li * (ch * 0.052), lw, Math.max(9, ch * 0.012), Math.max(5, ch * 0.006)); bg.fill();
        }
        // 中央状态卡：柔和投影 + 卡体 + 双弧线 + 胶囊文字 + 提示行
        var cardW = Math.min(cw * 0.78, 350), cardH = Math.max(120, ch * 0.2), cx = cw / 2, cy = ch * 0.45;
        bg.fillStyle = 'rgba(24,58,50,0.13)'; lrr(cx - cardW / 2, cy - cardH / 2 + 6, cardW, cardH, 18); bg.fill();
        bg.fillStyle = '#fffdf6'; lrr(cx - cardW / 2, cy - cardH / 2, cardW, cardH, 18); bg.fill();
        bg.strokeStyle = 'rgba(22,128,111,0.3)'; bg.lineWidth = 2; lrr(cx - cardW / 2, cy - cardH / 2, cardW, cardH, 18); bg.stroke();
        bg.lineCap = 'round';
        var rr0 = Math.max(12, cardH * 0.14);
        bg.strokeStyle = 'rgba(30,98,89,0.16)'; bg.lineWidth = Math.max(4, rr0 * 0.26); bg.beginPath(); bg.arc(cx, cy - cardH * 0.26, rr0, 0, 6.283); bg.stroke();
        bg.strokeStyle = '#1e6259'; bg.beginPath(); bg.arc(cx, cy - cardH * 0.26, rr0, -1.57, 2.6); bg.stroke();
        bg.textAlign = 'center'; bg.textBaseline = 'middle';
        bg.fillStyle = 'rgba(14,104,95,0.92)';
        var pw = cardW * 0.72, ph = Math.max(24, cardH * 0.2);
        lrr(cx - pw / 2, cy - ph * 0.28, pw, ph, ph / 2); bg.fill();
        bg.fillStyle = '#fffaf0';
        bg.font = '700 ' + Math.round(ph * 0.52) + 'px "Microsoft YaHei","PingFang SC",sans-serif';
        bg.fillText('正在铺开原书页面…', cx, cy - ph * 0.28 + ph / 2 + 1);
        bg.font = '400 ' + Math.round(ch * 0.02) + 'px "Microsoft YaHei",sans-serif';
        bg.fillStyle = 'rgba(92,112,106,0.8)';
        bg.fillText('矢量渲染中 · 全书分块按需加载', cx, cy + cardH * 0.3);
        var bt = new THREE.CanvasTexture(bc); bt.encoding = THREE.sRGBEncoding; bt.anisotropy = Math.min(4, this.maxAniso || 4);
        this._loading = { canvas: bc, ctx: bg, texture: bt, hits: [], figHits: [], linkHits: [], quizRect: null, anchor: { u: 0.5, v: 0.3 }, loading: true };
      }
      return this._loading;
    }

    getPdfState(index) {
      if (!this.pdfMode) return null;
      var RES = (X.PageRenderer && X.PageRenderer.RES) || 1;
      if (index < 0 || index >= this.pages.length) return this._getBlank();
      var st = this.stateCache.get(index);
      if (st) {
        this.stateCache.delete(index); this.stateCache.set(index, st);
        return st;
      }
      // 原书位图还没渲染好：返回共享占位纹理并触发按需渲染，不再为占位页创建整张 2200×3144 canvas + 上传 27MB 纹理
      if (X.PDFRender && X.PDFRender.getRaw && !X.PDFRender.getRaw(index)) {
        try { X.PDFRender.ensureRaw(index); } catch (e) { }
        return this._getLoading();
      }
      var c = document.createElement('canvas'); c.width = Math.round(X.PageRenderer.CW * RES); c.height = Math.round(X.PageRenderer.CH * RES);
      var tex = new THREE.CanvasTexture(c);
      tex.encoding = THREE.sRGBEncoding; tex.anisotropy = Math.min(8, this.maxAniso || 8);
      // mid/low 档关闭 mipmap：省 1/3 纹理显存与每次上传的 mipmap 生成开销，由各向异性过滤补偿斜视角
      if (this.lowPower || this.midPower) { tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter; }
      else { tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = true; }
      st = { canvas: c, ctx: c.getContext('2d'), texture: tex, hits: [], figHits: [], linkHits: [], quizRect: null, anchor: { u: 0.5, v: 0.3 }, pageIndex: index, renderKey: '' };
      this.stateCache.set(index, st);
      // 合成位图 LRU 上限按档位（low=4, mid=4, high=6）：需同时容纳当前跨页 2 张 + 翻页目标 2 张
      var STATE_CACHE_MAX = this.lowPower || this.midPower ? 4 : 6;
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
    _setPlaneMap(plane, tex) {
      if (plane.material.map === tex) return;
      var had = !!plane.material.map;
      plane.material.map = tex;
      if (!had || !tex) plane.material.needsUpdate = true;
    }
    applySpreadTextures() {
      if (!this.pdfMode) return;
      this._setPlaneMap(this.leftPlane, this.texAt(2 * this.spread));
      this._setPlaneMap(this.rightPlane, this.texAt(2 * this.spread + 1));
      this.leftPlane.visible = true; this.rightPlane.visible = true;
      this._dirty = true;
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
      var glowTex = sharedGlow();
      var self = this;
      this.curatedKeys = Object.keys(this.modelsData).filter(function (k) { return !self.modelsData[k].local; });
      if (this.pdfMode) {
        // 全书模式：只为当前跨页按需构建精编模型（原先启动时一次性构建全部 59 个 → 约 3000 个 Mesh / 2600 个投影体 / 61 张标签纹理）
        this.syncCuratedModels();
        this.syncLocalModels();
        return;
      }
      this.curatedKeys.forEach(function (id, idx) {
        var model = self.modelsData[id];
        var anchor = model.anchor || self.pageStates[model.page].anchor;
        self._makeModelInstance(id, model, anchor, idx, null, glowTex);
      });
    }
    // 当前跨页（及当前选中）的精编模型按需构建，离开跨页即回收，避免初始化阻塞与显存常驻
    syncCuratedModels() {
      if (!this.pdfMode || !this.curatedKeys) return;
      var self = this;
      var onSpread = [this.slotPage(2 * this.spread), this.slotPage(2 * this.spread + 1)];
      this.curatedKeys.forEach(function (id, idx) {
        var model = self.modelsData[id];
        if (!model || !(model.page >= 0 && model.page < self.pages.length)) return;
        var keep = onSpread.indexOf(model.page) >= 0 || id === self.selectedModelId;
        if (!keep || self.modelInstances[id]) return;
        var anchor = model.anchor || { u: 0.5, v: 0.3 };
        self._makeModelInstance(id, model, anchor, idx, null, self._glowTex || (self._glowTex = sharedGlow()));
      });
      Object.keys(this.modelInstances).forEach(function (id) {
        var inst = self.modelInstances[id];
        if (!inst || inst.model.local) return;
        if (onSpread.indexOf(inst.model.page) >= 0 || id === self.selectedModelId) return;
        if (self.highlight && self.highlight.modelId === id) { self.highlight = null; if (self.boxHelper) self.boxHelper.visible = false; }
        if (self._hlModel === id) { self._hlTargets = null; self._hlModel = null; }
        self.book.remove(inst.root);
        try { X.Chem.disposeObject(inst.root); } catch (e) { }
        delete self.modelInstances[id];
      });
    }
    _makeModelInstance(id, model, anchor, idx, opts, glowTex) {
        var self = this;
        opts = opts || {};
        var built = X.Chem.build(model, 'book');
        var root = built.root;
        // 模型悬浮在拱形页面上方：基准高度跟随该页锚点处的弧面抬升
        root.position.set(pageX(model.page, anchor.u), TOP_Y + this._pageArcAt(model.page, anchor.u), pageZ(anchor.v));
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
        // 悬浮投影环（几何按半径共享，避免每个模型/每次翻页重复创建与销毁）
        var ringColor = 0x27b8a8;
        var ringMat = new THREE.MeshBasicMaterial({ color: ringColor, transparent: true, opacity: 0.88, depthWrite: false });
        var rr = model.ringRadius ? (opts.local ? model.ringRadius * baseScale * 1.15 : model.ringRadius) : Math.min(0.98, Math.max(0.62, Math.max(built.size.x, built.size.z) * baseScale * 0.37));
        if (opts.local) rr = Math.max(0.14, Math.min(0.28, rr));
        var ring = new THREE.Mesh(ringGeo(rr, 0.009, 6, 40), ringMat);
        ring.rotation.x = Math.PI / 2; ring.position.y = 0.028; ring.renderOrder = 8; root.add(ring);
        var ring2 = new THREE.Mesh(ringGeo(rr * 0.80, 0.004, 4, 32), ringMat);
        ring2.rotation.x = Math.PI / 2; ring2.position.y = 0.03; ring2.renderOrder = 8; root.add(ring2);
        if (!glowTex) glowTex = sharedGlow();
        var glowMat = new THREE.MeshBasicMaterial({ map: glowTex, color: ringColor, transparent: true, opacity: opts.local ? 0.11 : 0.28, blending: THREE.AdditiveBlending, depthWrite: false });
        var glow = new THREE.Mesh(glowPlaneGeo(rr * 2.6), glowMat);
        glow.rotation.x = -Math.PI / 2; glow.position.y = 0.02; glow.renderOrder = 3; root.add(glow);
        // 竖直柔光柱
        var beamH = Math.max(0.12, baseY - 0.03);
        var beamMat = new THREE.MeshBasicMaterial({ color: ringColor, transparent: true, opacity: opts.local ? 0.0 : 0.10, depthWrite: false });
        var beam = new THREE.Mesh(beamGeo(beamH), beamMat);
        beam.position.y = 0.03 + beamH / 2; beam.renderOrder = 4; beam.visible = !opts.local; root.add(beam);
        // 名称标签：所有模型都带标签，但仅当前选中的模型显示（避免页面被标签堆满）
        // 性能：标签纹理改为首次选中时才生成（原先每个模型初始化即绘制 512×128 canvas 并上传纹理）
        var label = null, topY = baseY;
        {
          var labelMat = new THREE.SpriteMaterial({ transparent: true, depthWrite: false, depthTest: false });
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
          ringRadius: rr, labelY: topY, labelTexReady: false
        };
        return inst;
    }
    _ensureLabelTexture(inst) {
      if (!inst || inst.labelTexReady || !inst.model || !inst.label || !inst.label.material) return;
      inst.labelTexReady = true;
      inst.label.material.map = makeLabelTexture(inst.model);
      inst.label.material.needsUpdate = true;
    }
    syncLocalModels() {
      if (!this.pdfMode || !X.PDFBook) return;
      var self = this, want = {};
      var keyParts = [this.spread, this.selectedModelId || ''];
      for (var side = 0; side < 2; side++) {
        var pi = this.slotPage(this.spread * 2 + side);
        if (pi < 0 || pi >= this.pages.length) continue;
        var pg = this.pages[pi];
        keyParts.push(pi + ':' + ((pg && pg.pins) ? pg.pins.join('.') : ''));
        var mounts = X.PDFBook.getMounts(pi, this.selectedModelId) || [];
        for (var k = 0; k < mounts.length && k < 4; k++) want[mounts[k].id] = mounts[k];
      }
      // 同一跨页 + 同一选中态下重复调用（updateModelVisibility / selectModel 链）直接跳过
      var syncKey = keyParts.join('|');
      if (this._localSyncKey === syncKey) return;
      this._localSyncKey = syncKey;
      // 移除不在当前跨页的局部模型
      Object.keys(this.modelInstances).forEach(function (id) {
        var inst = self.modelInstances[id];
        if (inst && inst.model.local && !want[id]) {
          if (self.selectedModelId === id) self.selectedModelId = null;
          if (self._hlModel === id) { self._hlTargets = null; self._hlModel = null; if (self.boxHelper) self.boxHelper.visible = false; }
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
        self._makeModelInstance(id, model, anchor, idx, opts, self._glowTex || (self._glowTex = sharedGlow()));
        self._dirty = true;
      });
    }

    // ---------- 页面渲染 / 关键词高亮 ----------
    // 只有真正影响本页画面的 activeId 才触发重合成（其它页模型切换不再整页重绘 + 重传 27MB 纹理）
    _pageActiveKey(index, activeId) {
      if (!activeId) return '';
      var hit = false;
      var hits = X.DATA.pageHits && X.DATA.pageHits[index];
      if (hits) { for (var i = 0; i < hits.length; i++) if (hits[i].target === activeId) { hit = true; break; } }
      if (!hit) {
        var m = X.DATA.models[activeId];
        if (m) { if (m.local && m.page === index) hit = true; else if (m.homePage === index) hit = true; }
      }
      if (!hit && typeof activeId === 'string') {
        var pm = activeId.match(/^lf_(\d+)_(\d+)$/);
        if (pm && +pm[1] === index) hit = true;
      }
      return hit ? activeId : '';
    }
    _renderKey(index, activeId) {
      var raw = (X.PDFRender && X.PDFRender.getRaw) ? X.PDFRender.getRaw(index) : null;
      var page = this.pages[index] || {};
      var pins = page.pins || [];
      return (raw ? 'r' : '-') + '|' + this._pageActiveKey(index, activeId) + '|' + (X.DATA.pdfShowOriginal ? 'o' : '') + '|' + pins.join('.');
    }
    renderPage(index, activeId) {
      if (this.pdfMode) {
        var st = this.getPdfState(index);
        // 共享占位/空白纹理不参与合成（否则会污染共享画布）
        if (!st || st.loading || st.blank) return;
        var key = this._renderKey(index, activeId);
        if (st.renderKey === key) return;
        var info = X.PageRenderer.render(st.ctx, this.pages[index], index, activeId || null);
        st.hits = info.hits || []; st.figHits = info.figHits || []; st.linkHits = info.linkHits || [];
        st.quizRect = info.quizRect; if (info.anchor) st.anchor = info.anchor;
        st.renderKey = key;
        st.texture.needsUpdate = true;
        this._dirty = true;
        return;
      }
      var st = this.pageStates[index];
      var info = X.PageRenderer.render(st.ctx, this.pages[index], index, activeId || null);
      st.hits = info.hits; st.quizRect = info.quizRect; st.anchor = info.anchor;
      st.texture.needsUpdate = true;
      this._dirty = true;
    }
    rerenderVisible(activeId) {
      for (var i = 0; i < 2; i++) {
        var idx = this.pdfMode ? this.slotPage(this.spread * 2 + i) : this.spread * 2 + i;
        if (idx >= 0 && idx < this.pages.length) this.renderPage(idx, activeId);
      }
    }
    onPdfReady(index) {
      if (!this.pdfMode) return;
      var st = this.stateCache.get(index);
      if (st) {
        // 已建 state 的页：原书位图就绪后重合成（renderKey 含 ready 标记，只会合成一次）
        this.renderPage(index, this.selectedModelId);
        return;
      }
      // 当前跨页的占位页：位图就绪后创建真实页状态并替换平面贴图
      if (this.slotPage(2 * this.spread) === index || this.slotPage(2 * this.spread + 1) === index) {
        this.getPdfState(index);
        this.applySpreadTextures();
      }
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
        // 选中的精编模型不在当前跨页时按需构建（懒构建模式下必须显式补齐）
        this.syncCuratedModels();
        this.syncLocalModels();
        if (!this.modelInstances[id]) return;
      }
      this.selectedModelId = id || null;
      if (this.pdfMode) this.syncLocalModels();
      for (var k in this.modelInstances) {
        var inst = this.modelInstances[k];
        var active = k === id;
        inst.active = active;
        if (active) this._ensureLabelTexture(inst);
        inst.label.visible = active;
        var col = active ? 0xffad3b : 0x27b8a8;
        inst.ringMat.color.setHex(col); inst.glowMat.color.setHex(col); inst.beamMat.color.setHex(col);
      }
      if (this._hlModel && this._hlModel !== id) { this._hlTargets = null; this._hlModel = null; }
      this.rerenderVisible(id);
      if (this.pdfMode) this.updateModelVisibility();
      this._dirty = true;
    }
    updateModelVisibility() {
      if (this.pdfMode) { this.syncCuratedModels(); this.syncLocalModels(); }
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
      this._dirty = true;
    }
    zoomModel(id, factor) {
      var inst = this.modelInstances[id]; if (!inst) return;
      inst.zoom = clamp(inst.zoom * factor, 0.62, 1.75);
      inst.pivot.scale.setScalar(inst.baseScale * inst.zoom);
      this._dirty = true;
    }
    resetModelTransform(id) {
      var inst = this.modelInstances[id]; if (!inst) return;
      inst.zoom = 1; inst.pivot.scale.setScalar(inst.baseScale);
      inst.pivot.rotation.set(0, 0, 0); inst.dragged = false; inst.dragging = false;
      this._dirty = true;
    }
    setHighlight(modelId, componentId, atomIndex) {
      this._hlTargets = null; this._hlModel = null; this._dirty = true;
      if (!modelId) { this.highlight = null; if (this.boxHelper) this.boxHelper.visible = false; return; }
      this.highlight = { modelId: modelId, componentId: componentId || null, atomIndex: (atomIndex === undefined || atomIndex === null) ? null : atomIndex };
    }
    updateHighlightBox() {
      var h = this.highlight;
      if (!h) { if (this.boxHelper) this.boxHelper.visible = false; return; }
      var inst = this.modelInstances[h.modelId];
      if (!inst || !inst.root.visible) { if (this.boxHelper) this.boxHelper.visible = false; return; }
      // 目标 Mesh 列表只解析一次并缓存（原先每帧 traverse 整棵分子树）
      if (!this._hlTargets || this._hlModel !== h.modelId) {
        var targets = [];
        inst.built.pivot.traverse(function (o) {
          if (!o.isMesh || !isVisibleInTree(o)) return;
          if (h.componentId && o.userData.componentId === h.componentId) targets.push(o);
          if (h.atomIndex !== null && o.userData.atom && o.userData.atom.index === h.atomIndex) targets.push(o);
        });
        this._hlTargets = targets; this._hlModel = h.modelId;
      }
      var targets2 = this._hlTargets;
      if (!targets2 || !targets2.length) { if (this.boxHelper) this.boxHelper.visible = false; return; }
      var box = this._hlBox; box.makeEmpty();
      targets2.forEach(function (m) { m.updateWorldMatrix(true, false); box.expandByObject(m); });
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
      meshF.castShadow = !this.lowPower; meshF.receiveShadow = true; meshB.castShadow = !this.lowPower; meshB.receiveShadow = true;
      // 叶片顶点每帧弯曲：关闭视锥剔除，避免每帧重算包围球
      meshF.frustumCulled = false; meshB.frustumCulled = false;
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
      // 弧面贴合：叶片平放/落下时抬升到拱形页面上方（|cosθ| 在翻到 90° 时为 0，离页抬起），避免与拱面穿插
      var flat = Math.abs(Math.cos(theta));
      for (var i = 0; i <= N; i++) {
        if (i > 0) {
          var sm = (i - 0.5) * ds;
          var alpha = theta + CURL * Math.sin(Math.PI * sm / LEAF_W) * Math.sin(theta);
          x += Math.cos(alpha) * ds; y += Math.sin(alpha) * ds;
        }
        var lt = Math.max(0, Math.min(1, x / LEAF_W));
        var lift = (PAGE_ARC * Math.sin(Math.PI * lt) + PAGE_EDGE * lt * lt * lt) * flat;
        var a = i * 2;
        arr[a * 3] = rootX + x; arr[a * 3 + 1] = Math.max(-0.008, y) + lift; arr[a * 3 + 2] = -LEAF_H / 2;
        arr[(a + 1) * 3] = rootX + x; arr[(a + 1) * 3 + 1] = Math.max(-0.008, y) + lift; arr[(a + 1) * 3 + 2] = LEAF_H / 2;
      }
      leaf.posAttr.needsUpdate = true;
      // 翻页明暗：叶片越接近竖直（θ≈90°）越难被顶部主光照到，双面轻微压暗，落页时恢复本色。
      // 只改材质颜色（颜色会乘到纹理上），无几何/纹理开销，翻到 90° 时最深约 -14%。
      var shade = 1 - 0.14 * Math.abs(Math.sin(theta));
      if (leaf.matF.color && leaf.matF.color.setRGB) leaf.matF.color.setRGB(shade, shade, shade * 0.995);
      if (leaf.matB.color && leaf.matB.color.setRGB) leaf.matB.color.setRGB(shade, shade, shade * 0.995);
      // 叶片材质是 MeshBasicMaterial（不需要法线），每帧省去两次 computeVertexNormals + computeBoundingSphere
      this._dirty = true;
    }
    beginTurn(dir, manual) {
      if (this.turn) return false;
      var s = this.spread;
      if (dir === 'next') {
        if (s >= this.spreadCount - 1) return false;
        var leaf = this.createLeaf(this.texAt(2 * s + 1), this.texAt(2 * s + 2));
        this.turn = { dir: dir, from: s, to: s + 1, p: 0, manual: !!manual, anim: null, leaf: leaf };
        this._setPlaneMap(this.rightPlane, this.texAt(2 * s + 3));
      } else {
        if (s <= 0) return false;
        var leaf2 = this.createLeaf(this.texAt(2 * s - 1), this.texAt(2 * s));
        this.turn = { dir: dir, from: s, to: s - 1, p: 0, manual: !!manual, anim: null, leaf: leaf2 };
        this._setPlaneMap(this.leftPlane, this.texAt(2 * s - 2));
      }
      this.leaf = this.turn.leaf;
      this.book.add(this.leaf.group);
      this.applyTurnPose(0);
      this.hovered = null;
      this._dirty = true;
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
      this._dirty = true;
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
      this._setPlaneMap(this.leftPlane, this.texAt(2 * this.spread));
      this._setPlaneMap(this.rightPlane, this.texAt(2 * this.spread + 1));
      this.leftPlane.visible = true; this.rightPlane.visible = true;
      var doneCb = t.done;
      this.updateModelVisibility();
      if (this.cb.onSpreadChange) this.cb.onSpreadChange(this.spread, dir);
      if (doneCb) doneCb();
      this._dirty = true;
    }
    cancelTurn() {
      var t = this.turn; if (!t) return;
      this.removeLeaf(); this.turn = null;
      this._setPlaneMap(this.leftPlane, this.texAt(2 * this.spread));
      this._setPlaneMap(this.rightPlane, this.texAt(2 * this.spread + 1));
      this._dirty = true;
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
        if (dir === 'next') { leaf = this.createLeaf(this.texAt(2 * s + 1), tgtL); this._setPlaneMap(this.rightPlane, tgtR); }
        else { leaf = this.createLeaf(tgtR, this.texAt(2 * s)); this._setPlaneMap(this.leftPlane, tgtL); }
        this.turn = { dir: dir, from: s, to: target, p: 0, manual: false, anim: null, leaf: leaf, done: done };
        this.leaf = leaf; this.book.add(leaf.group); this.applyTurnPose(0); this.hovered = null;
        this.turn.anim = { fromP: 0, toP: 1, complete: true, elapsed: 0, duration: fast ? 0.55 : 1.0 };
        this._dirty = true;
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
      this._dirty = true;
    }
    setViewShift(x) { this.viewShiftPx = 0; this.viewShiftX = x; this._dirty = true; }
    setViewShiftPx(px) { this.viewShiftPx = px || 0; this.recalcShift(); }
    recalcShift() {
      if (!this.viewShiftPx) { this.viewShiftX = 0; this._dirty = true; return; }
      var w = this.stageEl.clientWidth || 1;
      var worldW = 2 * this.baseR * Math.tan(this.camera.fov * Math.PI / 360) * this.camera.aspect;
      this.viewShiftX = this.viewShiftPx * worldW / w;
      this._dirty = true;
    }
    zoomIn() {
      this.hasUserCamera = true;
      this.cam.tR = clamp(this.cam.tR * 0.72, this.cam.minR, this.cam.maxR);
    }
    zoomOut() {
      this.hasUserCamera = true;
      this.cam.tR = clamp(this.cam.tR * 1.38, this.cam.minR, this.cam.maxR);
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
      this._dirty = true;
    }
    clearPageFocus() {
      this.focusMode = false; this.focusTargetX = null; this.focusTargetY = 0.38;
      this.focusPanX = 0; this.focusPanZ = 0;
      this.computeFit();
      this.cam.tTheta = 0; this.cam.tPhi = this.pdfMode ? 0.52 : 0.86; this.cam.tR = this.baseR; this.hasUserCamera = false;
      this._dirty = true;
    }
    panFocus(dxPx, dyPx) {
      if (!this.focusMode) return;
      var h = this.stageEl.clientHeight || 1;
      var scale = (2 * this.cam.tR * Math.tan(this.camera.fov * Math.PI / 360)) / h;
      this.focusPanX = clamp(this.focusPanX - dxPx * scale, -1.25, 1.25);
      this.focusPanZ = clamp(this.focusPanZ + dyPx * scale, -1.7, 1.7);
      this.hasUserCamera = true;
      this._dirty = true;
    }
    updateCamera(dt) {
      var k = 1 - Math.exp(-dt * 9);
      var c = this.cam;
      c.theta = lerp(c.theta, c.tTheta, k); c.phi = lerp(c.phi, c.tPhi, k); c.r = lerp(c.r, c.tR, k);
      // 收敛吸附：指数逼近到阈值内直接对齐目标，避免相机永不停止的“微动渲染”
      if (Math.abs(c.theta - c.tTheta) < 0.0004) c.theta = c.tTheta;
      if (Math.abs(c.phi - c.tPhi) < 0.0004) c.phi = c.tPhi;
      if (Math.abs(c.r - c.tR) < 0.0015) c.r = c.tR;
      var tx = this.focusMode ? ((this.focusTargetX || 0) + (this.focusPanX || 0)) : this.viewShiftX;
      var ty = this.focusMode ? 0.02 : 0.38;
      var tz = this.focusMode ? (this.focusPanZ || 0) : 0.12;
      var target = this._camTarget.set(tx, ty, tz);
      var sp = Math.sin(c.phi);
      this.camera.position.set(target.x + c.r * sp * Math.sin(c.theta), target.y + c.r * Math.cos(c.phi), target.z + c.r * sp * Math.cos(c.theta));
      this.camera.lookAt(target);
    }
    _cameraMoving() {
      var c = this.cam;
      return Math.abs(c.theta - c.tTheta) > 0.0004 || Math.abs(c.phi - c.tPhi) > 0.0004 || Math.abs(c.r - c.tR) > 0.0015;
    }
    // 是否有动画源：选中模型（呼吸/上浮/自转）、装置演示进行中、拖拽模型
    _hasActiveAnim() {
      if (this.selectedModelId) {
        var sel = this.modelInstances[this.selectedModelId];
        if (sel && sel.root.visible) return true;
      }
      for (var k in this.modelInstances) {
        var inst = this.modelInstances[k];
        if (!inst.root.visible) continue;
        if (inst.dragging) return true;
        if (inst.api && inst.api.isOn && inst.api.isOn()) return true;
      }
      return false;
    }
    _pointerActive() {
      if (this.pinch) return true;
      var p = this.pointer;
      return !!(p && (p.kind === 'model' || p.kind === 'page' || p.kind === 'orbit'));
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
      c.addEventListener('pointerleave', function () { if (!self.pointer) { self._hoverX = -1e9; self._hoverY = -1e9; self.setHover(null); } });
      c.addEventListener('wheel', function (e) { self.onWheel(e); }, { passive: false });
      c.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    }
    setHover(info) {
      var cur = this.hovered;
      if (cur === info) return;
      if (cur && info && cur.type === info.type && cur.modelId === info.modelId && cur.componentId === info.componentId && cur.atom === info.atom
        && cur.dir === info.dir && cur.pageIndex === info.pageIndex && cur.term === info.term && cur.target === info.target
        && cur.figIndex === info.figIndex && cur.targetPage === info.targetPage) return;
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
      // 节流：pointermove 可能 100+Hz，合并到每帧最多一次射线拾取（原先是每次事件都对全部可见模型树 + 书页做 raycast）
      this._hoverX = e.clientX; this._hoverY = e.clientY;
      if (this._hoverRaf) return;
      var self = this;
      this._hoverRaf = requestAnimationFrame(function () {
        self._hoverRaf = 0;
        if (self.pointer || self.turn || self.pinch || self.paused) return;
        self._processHover();
      });
    }
    _processHover() {
      var mh = this.pickModel(this._hoverX, this._hoverY);
      if (mh) { this.setHover({ type: 'model', modelId: mh.modelId, componentId: mh.componentId, atom: mh.atom }); return; }
      var ph = this.pickPageRaw(this._hoverX, this._hoverY);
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
      this._dirty = true;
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
      if (!this.paused) { this.lastT = performance.now(); this._dirty = true; }
    }
    animate(now) {
      this.raf = requestAnimationFrame(this._animate);
      if (this.paused || this._docHidden || !this._visible) { this.lastT = now; return; }
      var rawDt = Math.max(0.001, (now - this.lastT) / 1000);
      var dt = Math.min(0.05, rawDt);
      this.lastT = now;

      // 按需渲染（核心修复）：
      // - 翻页 / 拖拽 / 相机移动 / 显式变更 → 全速渲染
      // - 选中模型呼吸 / 装置演示：high 全速、mid 30fps、low 静止（交互时仍全速）
      // - 其余空闲：high 24fps、mid 12fps 维持非选中模型的悬浮自转；low 档完全静止
      // 原先无论是否有变化都每帧 render + 重算 2048² 阴影，集显/手机持续满载发烫甚至卡死
      var fullSpeed = !!this.turn || this._pointerActive() || this._cameraMoving() || this._dirty;
      if (!fullSpeed) {
        var gap;
        if (this._hasActiveAnim()) gap = this.lowPower ? Infinity : (this.midPower ? 33 : 0);
        else gap = this.lowPower ? Infinity : (this.midPower ? 83 : 42);
        if (gap === Infinity) return;
        if (gap > 0 && now - this._lastRender < gap) return;
      }
      this.time += dt;
      this.updateTurn(Math.min(0.32, rawDt));
      this.updateModels(dt);
      this.updateCamera(dt);
      if (this.highlight) this.updateHighlightBox();
      if (this.renderer.shadowMap.enabled) this.renderer.shadowMap.needsUpdate = true;
      this.renderer.render(this.scene, this.camera);
      this._dirty = false;
      this._lastRender = now;
    }
  }

  BookStage.W = W; BookStage.H = H; BookStage.TOP_Y = TOP_Y;
  X.BookStage = BookStage;
})(window);

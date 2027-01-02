/* ============================================================
 * 蛋仔实验室：第三人称 3D 角色视角的分步实验 + 录屏导出
 * 玩法：WASD/方向键或点击实验台光点移动，E/互动按钮操作；
 *       顺序错误 → 提示 + 高亮正确光点 + “前往正确步骤”引导；
 *       点击“录制全过程” → 完成后自动导出带步骤字幕的 WebM/MP4。
 * ============================================================ */
(function (root) {
  var X = (root.Xuebu = root.Xuebu || {});
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }
  function easeOutBack(t) { var c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); }
  function angleLerp(a, b, t) { var d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI; if (d < -Math.PI) d += Math.PI * 2; return a + d * t; }
  function rr(g, x, y, w, h, r) {
    var q = Math.min(r, w / 2, h / 2); g.beginPath(); g.moveTo(x + q, y);
    g.arcTo(x + w, y, x + w, y + h, q); g.arcTo(x + w, y + h, x, y + h, q); g.arcTo(x, y + h, x, y, q); g.arcTo(x, y, x + w, y, q); g.closePath();
  }
  function canvasTex(w, h, draw) {
    var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'); draw(g, w, h);
    var t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t;
  }
  function std(color, opts) { return new THREE.MeshStandardMaterial(Object.assign({ color: color, roughness: 0.6, metalness: 0.05 }, opts || {})); }

  var STATIONS = [
    { key: 'acid', name: '稀硫酸', short: 'H₂SO₄', x: -2.05, color: 0x3aa7de },
    { key: 'zinc', name: '锌片', short: 'Zn', x: -1.05, color: 0x9aa7ae },
    { key: 'copper', name: '铜片', short: 'Cu', x: 1.05, color: 0xd27d43 },
    { key: 'wire', name: '导线与开关', short: '⚡', x: 2.05, color: 0xf2b84a }
  ];
  var ZONE_Z = 0.34;
  var BENCH_TOP = 0.76;

  class EggLab {
    constructor(modal) {
      this.modal = modal;
      this.inited = false; this.openState = false;
      this.steps = X.DATA.egg.steps;
      this.keys = {};
      this.state = {
        step: 0, errors: 0, completed: false, busy: false, time: 0,
        eggPos: new THREE.Vector3(0, 0, 2.05), facing: Math.PI, targetFacing: Math.PI,
        movingTo: null, pendingStation: null, guideStation: null, anims: [],
        recording: false, recStart: 0, recAutoStop: null, guide: false
      };
      this.eggRoot = null; this.galv = null; this.camDist = 5;
      this.dom = {};
      this._animate = this.animate.bind(this);
      this._resize = this.resize.bind(this);
    }

    // ---------- 初始化 DOM 与场景 ----------
    init() {
      if (this.inited) return;
      this.inited = true;
      var $ = function (id) { return document.getElementById(id); };
      this.dom = {
        canvas: $('eggCanvas'), shell: $('eggShell'), steps: $('eggStepList'), toast: $('eggToast'),
        guideBtn: $('eggGuideBtn'), actBtn: $('eggActBtn'), recordBtn: $('eggRecordBtn'), closeBtn: $('eggCloseBtn'),
        recState: $('eggRecState'), success: $('eggSuccess'), retryBtn: $('eggRetryBtn'), successClose: $('eggSuccessClose'),
        taskTitle: $('eggTaskTitle'), taskDesc: $('eggTaskDesc'), taskNum: $('eggTaskNum'), progress: $('eggProgress'),
        dPad: $('eggDPad'), help: $('eggHelp'), successSub: $('eggSuccessSub')
      };
      this.canvas = this.dom.canvas;
      this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.outputEncoding = THREE.sRGBEncoding;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.02;
      this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(0xdcece6);
      this.camera = new THREE.PerspectiveCamera(44, 1, 0.1, 80);
      this.camLook = new THREE.Vector3(0, 1.05, -1.0);
      this.raycaster = new THREE.Raycaster();
      this.buildScene();
      this.buildEgg();
      this.buildStations();
      this.buildGalvanic();
      this.bindDom();
      this.resetExperiment();
      this.resize();
      window.addEventListener('resize', this._resize);
      this.lastT = performance.now();
      this.raf = requestAnimationFrame(this._animate);
    }

    buildScene() {
      var scene = this.scene;
      scene.add(new THREE.HemisphereLight(0xfff9ee, 0x6f8a80, 0.52));
      var key = new THREE.DirectionalLight(0xfff2df, 0.78); key.position.set(3.8, 7.5, 6.2); key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024); key.shadow.camera.left = -6; key.shadow.camera.right = 6; key.shadow.camera.top = 6; key.shadow.camera.bottom = -6;
      key.shadow.camera.near = 1; key.shadow.camera.far = 25; key.shadow.bias = -0.0005; key.shadow.normalBias = 0.02; scene.add(key);
      var fill = new THREE.DirectionalLight(0xd9ecff, 0.22); fill.position.set(-4, 4, 3); scene.add(fill);

      // 地面
      var floorTex = canvasTex(512, 512, function (g, w, h) {
        var gr = g.createRadialGradient(w * 0.5, h * 0.42, 40, w * 0.5, h * 0.5, w * 0.72);
        gr.addColorStop(0, '#efe8d4'); gr.addColorStop(0.55, '#d9e7dc'); gr.addColorStop(1, '#aecbbf');
        g.fillStyle = gr; g.fillRect(0, 0, w, h);
        g.strokeStyle = 'rgba(45,105,95,0.10)'; g.lineWidth = 2;
        for (var i = 0; i <= 512; i += 64) {
          g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 512); g.stroke();
          g.beginPath(); g.moveTo(0, i); g.lineTo(512, i); g.stroke();
        }
      });
      var floor = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.92 }));
      floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
      // 背面墙与海报
      var wallTex = canvasTex(1024, 512, function (g, w, h) {
        var gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#e9f1ea'); gr.addColorStop(1, '#c8ddd5');
        g.fillStyle = gr; g.fillRect(0, 0, w, h);
        g.fillStyle = 'rgba(255,255,255,0.55)';
        [80, 360, 640].forEach(function (x) { rr(g, x, 72, 210, 260, 22); g.fill(); });
        g.strokeStyle = 'rgba(30,104,94,0.18)'; g.lineWidth = 10;
        [80, 360, 640].forEach(function (x) { rr(g, x, 72, 210, 260, 22); g.stroke(); });
        // 简笔分子装饰
        g.fillStyle = 'rgba(232,140,58,0.32)'; g.beginPath(); g.arc(185, 200, 54, 0, 6.283); g.fill();
        g.fillStyle = 'rgba(240,178,63,0.42)'; g.beginPath(); g.arc(430, 160, 40, 0, 6.283); g.fill();
        g.beginPath(); g.arc(485, 235, 56, 0, 6.283); g.fill();
        g.beginPath(); g.arc(700, 190, 66, 0, 6.283); g.fill();
        g.fillStyle = 'rgba(14,117,107,0.22)'; g.beginPath(); g.arc(750, 250, 28, 0, 6.283); g.fill();
      });
      var wall = new THREE.Mesh(new THREE.PlaneGeometry(18, 6.2), new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.95 }));
      wall.position.set(0, 3.1, -3.35); wall.receiveShadow = true; scene.add(wall);
      var signTex = canvasTex(1024, 192, function (g, w, h) {
        g.clearRect(0, 0, w, h);
        rr(g, 6, 6, w - 12, h - 12, 34); g.fillStyle = '#17544c'; g.fill();
        g.strokeStyle = '#f0b54b'; g.lineWidth = 6; g.stroke();
        g.fillStyle = '#fff9ec'; g.font = '700 72px "Microsoft YaHei","PingFang SC",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText('蛋仔实验室  ·  Zn–Cu 原电池', w / 2, h / 2 + 4);
      });
      var sign = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 0.975), new THREE.MeshBasicMaterial({ map: signTex, transparent: true }));
      sign.position.set(0, 3.72, -3.31); scene.add(sign);

      // 实验台
      var bench = new THREE.Group(); scene.add(bench);
      var topMat = std(0xe9dcc4, { roughness: 0.7 });
      var bodyMat = std(0x235f58, { roughness: 0.6 });
      var top = new THREE.Mesh(new THREE.BoxGeometry(6.7, 0.12, 1.72), topMat);
      top.position.set(0, BENCH_TOP - 0.06, -1.92); top.castShadow = true; top.receiveShadow = true; bench.add(top);
      var body = new THREE.Mesh(new THREE.BoxGeometry(6.36, 0.62, 1.52), bodyMat);
      body.position.set(0, 0.37, -1.92); body.castShadow = true; body.receiveShadow = true; bench.add(body);
      var rim = new THREE.Mesh(new THREE.BoxGeometry(6.76, 0.04, 1.78), std(0x184840, { roughness: 0.5 }));
      rim.position.set(0, 0.685, -1.92); rim.castShadow = true; bench.add(rim);
      for (var d = 0; d < 4; d++) {
        var drawer = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.43, 0.045), std(0x2e736a, { roughness: 0.52 }));
        drawer.position.set(-2.34 + d * 1.56, 0.37, -1.145); bench.add(drawer);
        var knob = new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 12), std(0xe7b757, { metalness: 0.55, roughness: 0.3 }));
        knob.position.set(-2.34 + d * 1.56, 0.4, -1.115); bench.add(knob);
      }
      // 台面小装饰：右侧绿植
      var pot = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.15, 0.26, 20), std(0xd8865f, { roughness: 0.7 }));
      pot.position.set(2.95, BENCH_TOP + 0.13, -2.35); pot.castShadow = true; bench.add(pot);
      var leafMat = std(0x3d8c67, { roughness: 0.7 });
      [[0, 0.48, 0], [-0.12, 0.56, 0.05], [0.13, 0.54, -0.03], [0.03, 0.68, 0.02]].forEach(function (p) {
        var leaf = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 12), leafMat); leaf.scale.set(1, 1.25, 0.8); leaf.position.set(2.95 + p[0], BENCH_TOP + p[1], -2.35 + p[2]); leaf.castShadow = true; bench.add(leaf);
      });
    }

    buildEgg() {
      var g = new THREE.Group(); this.eggRoot = g; g.scale.setScalar(0.82); this.scene.add(g);
      var yellow = std(0xffc64b, { roughness: 0.55 });
      var white = std(0xf8f7f0, { roughness: 0.72 });
      var dark = std(0x26322f, { roughness: 0.35 });
      var body = new THREE.Mesh(new THREE.SphereGeometry(0.5, 32, 24), yellow);
      body.scale.set(1, 1.12, 0.95); body.position.y = 0.72; body.castShadow = true; g.add(body);
      // 白大褂（下半球壳）
      var coat = new THREE.Mesh(new THREE.SphereGeometry(0.515, 32, 18, 0, Math.PI * 2, Math.PI * 0.52, Math.PI * 0.48), white);
      coat.scale.set(1, 1.12, 0.95); coat.position.y = 0.72; coat.castShadow = true; g.add(coat);
      // 大褂纽扣
      [0.54, 0.42, 0.30].forEach(function (y) {
        var btn = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 10), std(0x1f7a70, { roughness: 0.4 }));
        btn.position.set(0, y, 0.492); g.add(btn);
      });
      // 围巾
      var scarf = new THREE.Mesh(new THREE.TorusGeometry(0.452, 0.062, 12, 48), std(0x1b8a80, { roughness: 0.55 }));
      scarf.rotation.x = Math.PI / 2; scarf.position.y = 0.59; scarf.scale.z = 0.95; g.add(scarf);
      var scarfEnd = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.30, 0.06), std(0x16766d, { roughness: 0.55 }));
      scarfEnd.position.set(0.17, 0.46, 0.47); scarfEnd.rotation.z = -0.16; g.add(scarfEnd);
      // 眼睛
      [-1, 1].forEach(function (s) {
        var eye = new THREE.Mesh(new THREE.SphereGeometry(0.085, 18, 14), dark);
        eye.scale.set(0.95, 1.25, 0.55); eye.position.set(s * 0.18, 0.85, 0.443); g.add(eye);
        var gl = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
        gl.position.set(s * 0.18 + 0.028, 0.885, 0.492); g.add(gl);
        var cheek = new THREE.Mesh(new THREE.SphereGeometry(0.085, 16, 10), new THREE.MeshBasicMaterial({ color: 0xffa09d }));
        cheek.scale.set(1, 0.55, 0.22); cheek.position.set(s * 0.325, 0.70, 0.428); g.add(cheek);
      });
      // 微笑
      var smile = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.017, 8, 20, Math.PI), std(0x4b2b1e, { roughness: 0.5 }));
      smile.position.set(0, 0.685, 0.472); smile.rotation.z = Math.PI; g.add(smile);
      // 实验帽
      var cap = new THREE.Mesh(new THREE.SphereGeometry(0.255, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2), white);
      cap.scale.set(1, 0.62, 0.95); cap.position.set(0.07, 1.235, -0.01); cap.rotation.z = -0.13; cap.castShadow = true; g.add(cap);
      var brim = new THREE.Mesh(new THREE.CylinderGeometry(0.275, 0.275, 0.035, 24), std(0x1b8a80, { roughness: 0.5 }));
      brim.scale.z = 0.95; brim.position.set(0.07, 1.245, -0.01); brim.rotation.z = -0.13; g.add(brim);
      // 手臂
      var arms = []; this.arms = arms;
      [-1, 1].forEach(function (s) {
        var arm = new THREE.Group(); arm.position.set(s * 0.475, 0.73, 0.02);
        var a = new THREE.Mesh(new THREE.SphereGeometry(0.14, 18, 14), yellow);
        a.scale.set(0.9, 1.35, 0.85); a.position.y = -0.10; a.castShadow = true; arm.add(a);
        var hand = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), yellow); hand.position.y = -0.25; hand.castShadow = true; arm.add(hand);
        arm.rotation.z = s * 0.1; g.add(arm); g.userData['arm' + s] = arm; arms.push(arm);
      });
      // 脚
      [-1, 1].forEach(function (s) {
        var foot = new THREE.Mesh(new THREE.SphereGeometry(0.145, 18, 12), std(0xe89244, { roughness: 0.6 }));
        foot.scale.set(1, 0.56, 1.38); foot.position.set(s * 0.225, 0.082, 0.09); foot.castShadow = true; g.add(foot);
      });
    }

    makeStationLabel(index) {
      var st = STATIONS[index];
      var tex = canvasTex(512, 140, function (g, w, h) {
        g.clearRect(0, 0, w, h);
        rr(g, 6, 18, w - 12, 104, 52); g.fillStyle = 'rgba(15,57,52,0.93)'; g.fill();
        g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 3; g.stroke();
        g.beginPath(); g.arc(66, 70, 35, 0, 6.283); g.fillStyle = '#ffb648'; g.fill();
        g.fillStyle = '#173d37'; g.font = '700 40px "Microsoft YaHei",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(index + 1), 66, 73);
        g.fillStyle = '#fff9ec'; g.font = '700 38px "Microsoft YaHei",sans-serif'; g.textAlign = 'left'; g.fillText(st.name, 116, 73);
      });
      var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false }));
      sp.scale.set(1.22, 0.333, 1); sp.renderOrder = 30; return sp;
    }

    buildStations() {
      this.stations = [];
      var floorGlowTex = canvasTex(128, 128, function (g) {
        var gr = g.createRadialGradient(64, 64, 4, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,0.85)'); gr.addColorStop(0.55, 'rgba(255,255,255,0.3)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
      });
      var self = this;
      STATIONS.forEach(function (st, i) {
        var grp = new THREE.Group(); self.scene.add(grp);
        // 地面光圈（可点击）
        var ringMat = new THREE.MeshBasicMaterial({ color: st.color, transparent: true, opacity: 0.95, depthWrite: false });
        var ring = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.04, 10, 56), ringMat);
        ring.rotation.x = Math.PI / 2; ring.position.set(st.x, 0.035, ZONE_Z); ring.renderOrder = 6; grp.add(ring);
        var floorDisc = new THREE.Mesh(new THREE.CircleGeometry(0.72, 40), new THREE.MeshBasicMaterial({ map: floorGlowTex, color: st.color, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false }));
        floorDisc.rotation.x = -Math.PI / 2; floorDisc.position.set(st.x, 0.024, ZONE_Z); floorDisc.renderOrder = 5; grp.add(floorDisc);
        // 大一点的透明拾取盘
        var pick = new THREE.Mesh(new THREE.CircleGeometry(0.72, 32), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.001, depthWrite: false }));
        pick.rotation.x = -Math.PI / 2; pick.position.set(st.x, 0.04, ZONE_Z); pick.userData.stationIndex = i; grp.add(pick);
        var hitList = [pick, ring];
        // 台面道具
        var prop = new THREE.Group(); prop.position.set(st.x, BENCH_TOP, -1.80); grp.add(prop);
        if (i === 0) {
          var glass = new THREE.MeshPhongMaterial({ color: 0xcfe9f2, transparent: true, opacity: 0.34, shininess: 120, depthWrite: false, side: THREE.DoubleSide });
          var bottle = new THREE.Group(); prop.add(bottle);
          var bd = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.15, 0.38, 24), glass); bd.position.y = 0.19; bd.renderOrder = 4; bottle.add(bd);
          var liq = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.128, 0.24, 20), new THREE.MeshPhongMaterial({ color: 0x59c2eb, transparent: true, opacity: 0.55, depthWrite: false, shininess: 100 })); liq.position.y = 0.13; liq.renderOrder = 2; bottle.add(liq);
          var neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.10, 20), glass); neck.position.y = 0.42; bottle.add(neck);
          var cap = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.055, 20), std(0x235f58, { roughness: 0.4 })); cap.position.y = 0.49; bottle.add(cap);
          var labTex = canvasTex(256, 128, function (g, w, h) { g.fillStyle = '#fbf5e7'; rr(g, 4, 4, w - 8, h - 8, 14); g.fill(); g.strokeStyle = '#1c6c63'; g.lineWidth = 5; g.stroke(); g.fillStyle = '#173f39'; g.font = '700 46px "Microsoft YaHei",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('稀硫酸', w / 2, h / 2 + 2); });
          var label = new THREE.Mesh(new THREE.PlaneGeometry(.22, .11), new THREE.MeshBasicMaterial({ map: labTex, transparent: true })); label.position.set(0, .20, .139); bottle.add(label);
          self.bottle = bottle;
        } else if (i === 1 || i === 2) {
          var base = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.06, 20), std(0x3f5f59, { roughness: 0.55 }));
          base.position.y = 0.03; base.castShadow = true; prop.add(base);
          var color = i === 1 ? 0xb7c1c7 : 0xd07a3d;
          var plate = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.50, 0.26), std(color, { metalness: 0.78, roughness: 0.3 }));
          plate.position.set(0, 0.30, 0); plate.rotation.z = -0.08; plate.rotation.y = 0.15; plate.castShadow = true; prop.add(plate);
          var tagTex = canvasTex(256, 128, function (g, w, h) {
            g.fillStyle = '#f8f1e0'; rr(g, 4, 4, w - 8, h - 8, 18); g.fill(); g.strokeStyle = '#235f58'; g.lineWidth = 5; g.stroke();
            g.fillStyle = '#173f39'; g.font = '700 56px "Microsoft YaHei",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(i === 1 ? 'Zn 锌片' : 'Cu 铜片', w / 2, h / 2 + 3);
          });
          var plateLabel = new THREE.Mesh(new THREE.PlaneGeometry(.36, .18), new THREE.MeshBasicMaterial({ map: tagTex, transparent: true })); plateLabel.position.set(0, 0.62, 0); prop.add(plateLabel);
        } else {
          var board = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.085, 0.36), std(0x275f57, { roughness: 0.55 }));
          board.position.y = 0.043; board.castShadow = true; prop.add(board);
          var postMat = std(0xe7b450, { metalness: 0.6, roughness: 0.3 });
          [-0.16, 0.16].forEach(function (x) { var post = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, .13, 12), postMat); post.position.set(x, .14, 0); prop.add(post); });
          var lever = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.045, 0.07), std(0xd85043, { roughness: 0.4 })); lever.position.set(0.0, 0.21, 0.03); lever.rotation.z = -0.38; prop.add(lever);
          var coil = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.022, 8, 30, Math.PI * 1.6), std(0x2e3b3c, { roughness: 0.5 })); coil.position.set(0, 0.235, -0.08); coil.rotation.x = 0.4; prop.add(coil);
        }
        prop.traverse(function (o) { if (o.isMesh) { o.userData.stationIndex = i; hitList.push(o); } });
        var sp = self.makeStationLabel(i); sp.position.set(st.x, i % 2 === 0 ? 1.9 : 1.75, -1.84); grp.add(sp);
        var arrow = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.34, 20), new THREE.MeshBasicMaterial({ color: 0xffb23f }));
        arrow.rotation.x = Math.PI; arrow.position.set(st.x, 2.42, -1.84); arrow.visible = false; arrow.renderOrder = 20; grp.add(arrow);
        self.stations.push({ index: i, def: st, group: grp, prop: prop, ring: ring, ringMat: ringMat, floorDisc: floorDisc, arrow: arrow, label: sp, hits: hitList, zone: new THREE.Vector3(st.x, 0, ZONE_Z) });
      });
    }

    buildGalvanic() {
      var g = X.Chem.buildRaw('galvanic');
      this.galv = g;
      var root = g.group;
      root.position.set(0, BENCH_TOP, -1.86); root.scale.setScalar(1.06);
      // 悬空组件在蛋仔场景中为隐藏/降下
      g.parts.liquid.visible = false;
      g.parts.zinc.visible = false; g.parts.copper.visible = false; g.parts.wireGroup.visible = false;
      g.parts.bubbles.forEach(function (b) { b.visible = false; });
      g.api.reset();
      // 台面上的白瓷托盘，让装置更聚焦
      var tray = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.92, 0.045, 48), std(0xf2ead7, { roughness: 0.7 }));
      tray.position.set(0, BENCH_TOP + 0.022, -1.86); tray.receiveShadow = true; this.scene.add(tray);
      this.scene.add(root);
    }

    // ---------- DOM / 输入 ----------
    bindDom() {
      var self = this;
      this.dom.guideBtn.addEventListener('click', function () { self.guideToCorrect(); });
      this.dom.recordBtn.addEventListener('click', function () { if (self.state.recording) self.stopRecording(true); else self.startRecording(); });
      this.dom.closeBtn.addEventListener('click', function () { self.close(); });
      this.dom.retryBtn.addEventListener('click', function () { self.resetExperiment(); });
      this.dom.successClose.addEventListener('click', function () { self.close(); });
      this.dom.actBtn.addEventListener('click', function () { self.interactNearest(); });
      // 方向键（触屏/鼠标按住）
      var btns = this.dom.dPad.querySelectorAll('[data-key]');
      Array.prototype.forEach.call(btns, function (b) {
        var k = b.getAttribute('data-key');
        var activePointer = null;
        var down = function (e) {
          e.preventDefault();
          if (activePointer !== null && e.pointerId !== activePointer) return;
          activePointer = e.pointerId;
          try { b.setPointerCapture(e.pointerId); } catch (err) { /* 老浏览器忽略 */ }
          self.keys[k] = true; b.classList.add('pressed');
        };
        var up = function (e) {
          if (e && e.pointerId !== undefined && activePointer !== null && e.pointerId !== activePointer) return;
          if (e) e.preventDefault();
          activePointer = null; self.keys[k] = false; b.classList.remove('pressed');
        };
        b.addEventListener('pointerdown', down); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
        b.addEventListener('lostpointercapture', up);
        b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
        b.addEventListener('dragstart', function (e) { e.preventDefault(); });
        b.addEventListener('selectstart', function (e) { e.preventDefault(); });
      });
      // 微信长按方向键会弹出文字选择/复制菜单：只拦截按钮上的长按菜单和文本选择，不影响其它输入控件。
      this.modal.addEventListener('contextmenu', function (e) {
        if (e.target && e.target.closest && e.target.closest('button')) e.preventDefault();
      });
      this.modal.addEventListener('selectstart', function (e) {
        if (e.target && e.target.closest && e.target.closest('button')) e.preventDefault();
      });
      // 点击场景里的实验台光点/道具 → 自动走近并操作
      this.canvas.addEventListener('pointerdown', function (e) {
        if (!self.openState || self.state.busy) return;
        var r = self.canvas.getBoundingClientRect();
        var nx = ((e.clientX - r.left) / r.width) * 2 - 1, ny = -((e.clientY - r.top) / r.height) * 2 + 1;
        self.raycaster.setFromCamera({ x: nx, y: ny }, self.camera);
        var hits = self.raycaster.intersectObjects(self.stations.map(function (s) { return s.group; }), true);
        for (var i = 0; i < hits.length; i++) {
          var idx = hits[i].object.userData.stationIndex;
          if (idx !== undefined) { self.goToStation(idx, true); break; }
        }
      });
      this._keydown = function (e) {
        if (!self.openState) return;
        var code = e.code || e.key;
        var map = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right' };
        if (map[code]) { self.keys[map[code]] = true; e.preventDefault(); }
        if (code === 'KeyE' || code === 'Space' || code === 'Enter') { self.interactNearest(); e.preventDefault(); }
      };
      this._keyup = function (e) { var map = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right' }; var k = map[e.code || e.key]; if (k) self.keys[k] = false; };
      this._blur = function () { self.keys = {}; };
      window.addEventListener('keydown', this._keydown); window.addEventListener('keyup', this._keyup); window.addEventListener('blur', this._blur);
    }

    resize() {
      if (!this.inited) return;
      var w = this.dom.shell.clientWidth, h = this.dom.shell.clientHeight;
      if (!w || !h) return;
      this.renderer.setSize(w, h, false);
      var aspect = w / h;
      var fov = aspect < 0.9 ? 48 : 44;
      this.camera.fov = fov; this.camera.aspect = aspect; this.camera.updateProjectionMatrix();
      var needW = aspect < 0.9 ? 2.3 : 3.05;
      this.camDist = Math.max(6.2, needW / (Math.tan(fov * Math.PI / 360) * Math.max(0.42, aspect)));
    }

    // ---------- 流程控制 ----------
    resetExperiment() {
      var s = this.state;
      if (this._exportPreviewEl) { try { this._exportPreviewEl.remove(); } catch (e) { } this._exportPreviewEl = null; }
      if (s.recording) this.stopRecording(false);
      if (s.recAutoStop) { clearTimeout(s.recAutoStop); s.recAutoStop = null; }
      s.step = 0; s.errors = 0; s.completed = false; s.busy = false; s.anims = []; s.movingTo = null; s.pendingStation = null; s.guideStation = null; s.guide = false;
      s.eggPos.set(0, 0, 2.05); s.facing = Math.PI; s.targetFacing = Math.PI;
      this.galv.api.reset();
      this.galv.parts.liquid.visible = false;
      this.galv.parts.liquid.scale.y = 1; this.galv.parts.liquid.position.y = 0.315;
      this.galv.parts.zinc.visible = false; this.galv.parts.copper.visible = false; this.galv.parts.wireGroup.visible = false;
      this.galv.parts.wireGroup.scale.set(1, 1, 1);
      this.galv.parts.zinc.rotation.set(0, 0, 0); this.galv.parts.copper.rotation.set(0, 0, 0);
      this.galv.parts.zinc.position.set(-0.27, 0.41, 0); this.galv.parts.copper.position.set(0.28, 0.41, 0);
      this.dom.success.classList.add('hidden');
      this.hideToast();
      this.updateHUD();
      this.updateRecUI();
      this.eggRoot.position.set(s.eggPos.x, 0, s.eggPos.z); this.eggRoot.rotation.y = Math.PI;
    }
    updateHUD() {
      var s = this.state, d = this.dom;
      if (!d.steps) return;
      var html = '';
      for (var i = 0; i < this.steps.length; i++) {
        var cls = i < s.step ? 'done' : (i === s.step && !s.completed ? 'current' : '');
        html += '<li class="' + cls + '"><span class="egg-step-dot">' + (i < s.step ? '✓' : (i + 1)) + '</span><span>' + this.steps[i].title + '</span></li>';
      }
      d.steps.innerHTML = html;
      if (s.completed) {
        d.taskNum.textContent = '完成';
        d.taskTitle.textContent = '实验成功！';
        d.taskDesc.textContent = '闭合回路形成，电流表指针偏转，铜片表面产生氢气。';
        d.progress.textContent = '4 / 4';
      } else {
        d.taskNum.textContent = String(s.step + 1).padStart(2, '0');
        d.taskTitle.textContent = this.steps[s.step].title;
        d.taskDesc.textContent = this.steps[s.step].desc;
        d.progress.textContent = s.step + ' / 4';
      }
    }
    showToast(text, type, guide) {
      var t = this.dom.toast;
      t.innerHTML = '<span class="egg-toast-ic">' + (type === 'warn' ? '!' : (type === 'good' ? '✓' : 'i')) + '</span><span>' + text + '</span>';
      t.className = 'egg-toast show ' + (type || 'info');
      this.dom.guideBtn.classList.toggle('hidden', !guide);
      if (this._toastTimer) clearTimeout(this._toastTimer);
      this._toastTimer = setTimeout(this.hideToast.bind(this), type === 'warn' ? 7000 : 4200);
    }
    hideToast() { if (this.dom.toast) this.dom.toast.className = 'egg-toast'; if (this.dom.guideBtn) this.dom.guideBtn.classList.add('hidden'); }
    showSuccess() {
      var s = this.state;
      this.dom.successSub.textContent = '你按正确顺序完成了原电池的组装：加入稀硫酸 → 插入锌片 → 插入铜片 → 连接导线并闭合开关。' + (s.errors ? ' 本次共出现 ' + s.errors + ' 次顺序错误，已通过提示纠正。' : ' 全程零失误，操作非常规范！');
      this.dom.success.classList.remove('hidden');
    }
    goToStation(index, auto) {
      var s = this.state; if (s.busy || s.completed) { if (s.completed) this.showToast('实验已完成，点击“再次挑战”可以重新开始。', 'info'); return; }
      var st = this.stations[index];
      s.pendingStation = index; s.movingTo = st.zone.clone(); s.guide = false;
    }
    guideToCorrect() {
      var s = this.state; if (s.completed) return;
      var idx = this.steps[s.step].station;
      this.hideToast(); this.goToStation(idx, true);
      this.showToast('已为你导航到第 ' + (s.step + 1) + ' 步：' + this.steps[s.step].title + '，到达后将自动操作。', 'info');
    }
    interactNearest() {
      var s = this.state; if (!this.openState || s.busy || s.completed || s.movingTo) return;
      var best = -1, bestD = 1.05;
      for (var i = 0; i < this.stations.length; i++) {
        var st = this.stations[i], d = Math.hypot(s.eggPos.x - st.zone.x, s.eggPos.z - st.zone.z);
        if (d < bestD) { bestD = d; best = i; }
      }
      if (best < 0) { this.showToast('走近实验台前的发光圆环，再按 E 互动；也可以直接点击光点或道具。', 'info'); return; }
      this.triggerStation(best);
    }
    triggerStation(i) {
      var s = this.state; if (s.busy || s.completed) return;
      var expected = this.steps[s.step].station;
      if (i !== expected) {
        s.errors++; s.guideStation = expected; s.guide = true;
        this.showToast('顺序不对：' + this.steps[s.step].wrong + ' 已用金色箭头标出正确位置。', 'warn', true);
        this.updateHUD();
        return;
      }
      s.guideStation = null; s.guide = false; this.hideToast();
      this.runStep(s.step);
    }
    addAnim(duration, update, complete) {
      this.state.anims.push({ t: 0, dur: duration, update: update, complete: complete });
    }
    runStep(i) {
      var s = this.state, self = this, p = this.galv.parts;
      s.busy = true; s.targetFacing = Math.PI;
      if (i === 0) {
        p.liquid.visible = true; p.liquid.scale.y = 0.01; p.liquid.position.y = 0.04;
        this.showToast('正在向烧杯中加入稀硫酸…', 'info');
        this.addAnim(1.35, function (t) {
          var e = easeOutCubic(t);
          p.liquid.scale.y = Math.max(0.01, e); p.liquid.position.y = 0.035 + 0.28 * e;
          if (self.bottle) self.bottle.rotation.z = Math.sin(t * Math.PI) * 0.5;
        }, function () { if (self.bottle) self.bottle.rotation.z = 0; self.finishStep(0, '稀硫酸已加入，烧杯中有了自由移动的 H⁺ 和 SO₄²⁻。'); });
      } else if (i === 1) {
        p.zinc.visible = true; p.zinc.position.set(-0.27, 1.0, 0); p.zinc.rotation.z = 0.25;
        this.showToast('正在插入锌片（负极）…', 'info');
        this.addAnim(0.95, function (t) {
          var e = easeOutCubic(t); p.zinc.position.y = lerp(1.0, 0.41, e); p.zinc.rotation.z = lerp(0.25, 0, e);
        }, function () { self.finishStep(1, '锌片已插入，锌比铜活泼，将作为负极失去电子。'); });
      } else if (i === 2) {
        p.copper.visible = true; p.copper.position.set(0.28, 1.0, 0); p.copper.rotation.z = -0.25;
        this.showToast('正在插入铜片（正极）…', 'info');
        this.addAnim(0.95, function (t) {
          var e = easeOutCubic(t); p.copper.position.y = lerp(1.0, 0.41, e); p.copper.rotation.z = lerp(-0.25, 0, e);
        }, function () { self.finishStep(2, '铜片已插入，作正极；两种电极和电解质溶液都已就位。'); });
      } else {
        p.wireGroup.visible = true; p.wireGroup.scale.set(1, 0.01, 1);
        this.showToast('正在连接导线、闭合开关…', 'info');
        var turnedOn = false;
        this.addAnim(1.25, function (t) {
          var e = easeOutBack(Math.min(1, t * 1.1));
          p.wireGroup.scale.y = Math.max(0.01, e);
          if (t > 0.78 && !turnedOn) { turnedOn = true; self.galv.api.setOn(true); }
        }, function () { p.wireGroup.scale.y = 1; self.galv.api.setOn(true); self.finishStep(3, '闭合回路形成！电流表指针偏转，铜片表面产生气泡。'); });
      }
    }
    finishStep(i, msg) {
      var s = this.state;
      s.busy = false; s.step = i + 1;
      if (s.step >= this.steps.length) {
        s.completed = true; s.step = 4;
        this.updateHUD(); this.showSuccess();
        this.showToast('实验完成！Zn + 2H⁺ = Zn²⁺ + H₂↑', 'good');
        if (s.recording) {
          var self = this;
          s.recAutoStop = setTimeout(function () { if (self.state.recording) self.stopRecording(true); }, 1600);
        }
      } else {
        this.updateHUD();
        this.showToast(msg + ' 下一步：' + this.steps[s.step].title + '。', 'good');
      }
    }

    // ---------- 录屏 ----------
    ensureRecorderCanvas() {
      if (!this.recCanvas) {
        this.recCanvas = document.createElement('canvas'); this.recCanvas.width = 960; this.recCanvas.height = 600;
        this.recCtx = this.recCanvas.getContext('2d');
      }
    }
    drawComposite() {
      this.ensureRecorderCanvas();
      var g = this.recCtx, cw = 960, ch = 600, src = this.renderer.domElement;
      var sw = src.width, sh = src.height, sar = sw / sh, tar = cw / ch, cropW, cropH, sx, sy;
      if (sar > tar) { cropH = sh; cropW = sh * tar; sx = (sw - cropW) / 2; sy = 0; }
      else { cropW = sw; cropH = sw / tar; sx = 0; sy = (sh - cropH) / 2; }
      g.drawImage(src, sx, sy, cropW, cropH, 0, 0, cw, ch);
      // 顶部叠加条
      var grad = g.createLinearGradient(0, 0, 0, 108); grad.addColorStop(0, 'rgba(8,38,34,0.88)'); grad.addColorStop(1, 'rgba(8,38,34,0)');
      g.fillStyle = grad; g.fillRect(0, 0, cw, 108);
      g.fillStyle = '#fff8ea'; g.font = '700 27px "Microsoft YaHei","PingFang SC",sans-serif'; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
      g.fillText('学补 · 蛋仔实验室 | Zn–Cu 原电池', 28, 43);
      g.font = '500 19px "Microsoft YaHei",sans-serif'; g.fillStyle = 'rgba(255,255,255,0.82)';
      g.fillText('3D 立体书 · 操作复习录像', 29, 73);
      var s = this.state;
      g.textAlign = 'right'; g.font = '700 23px "Microsoft YaHei",sans-serif'; g.fillStyle = '#ffd27a';
      g.fillText('步骤 ' + Math.min(s.step + 1, 4) + ' / 4   ·   错误 ' + s.errors + ' 次', cw - 28, 43);
      if (s.recording) {
        var sec = Math.max(0, (performance.now() - s.recStart) / 1000);
        g.fillStyle = '#ff6a5e'; g.beginPath(); g.arc(cw - 168, 68, 6, 0, 6.283); g.fill();
        g.fillStyle = '#ffffff'; g.font = '600 19px "Microsoft YaHei",sans-serif'; g.fillText('REC  ' + String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(Math.floor(sec % 60)).padStart(2, '0'), cw - 28, 74);
      }
      // 底部步骤字幕
      var bg = g.createLinearGradient(0, ch - 96, 0, ch); bg.addColorStop(0, 'rgba(8,38,34,0)'); bg.addColorStop(1, 'rgba(8,38,34,0.9)');
      g.fillStyle = bg; g.fillRect(0, ch - 96, cw, 96);
      g.textAlign = 'left'; g.fillStyle = '#fff8ea'; g.font = '700 24px "Microsoft YaHei",sans-serif';
      var caption = s.completed ? '实验完成：Zn + 2H⁺ = Zn²⁺ + H₂↑（电流表偏转、铜片表面产生 H₂）' : ('当前任务：' + this.steps[s.step].desc);
      g.fillText(caption.length > 43 ? caption.slice(0, 42) + '…' : caption, 28, ch - 24);
      g.restore && g.restore();
    }
    startRecording() {
      this.ensureRecorderCanvas();
      if (!this.recCanvas.captureStream || typeof MediaRecorder === 'undefined') {
        this.showToast('当前浏览器不支持画布录制，请使用新版 Chrome / Edge 打开。', 'warn'); return;
      }
      if (this.state.recording) return;
      if (this.state.busy) { this.showToast('请等待当前操作完成后再开始录制。', 'info'); return; }
      this.drawComposite();
      var mimes = ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
      var mime = '';
      for (var i = 0; i < mimes.length; i++) { if (MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(mimes[i])) { mime = mimes[i]; break; } }
      if (!mime) mime = '';
      var self = this, chunks = [];
      try {
        this.recStream = this.recCanvas.captureStream(30);
        this.mediaRecorder = new MediaRecorder(this.recStream, mime ? { mimeType: mime, videoBitsPerSecond: 4200000 } : { videoBitsPerSecond: 4200000 });
      } catch (err) {
        this.showToast('录制启动失败：' + (err && err.message ? err.message : '未知错误'), 'warn'); return;
      }
      var rec = this.mediaRecorder; this.lastVideo = null;
      this._recWantDownload = true;
      rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
      rec.onerror = function () { self.showToast('录制出现错误，请重试。', 'warn'); };
      rec.onstop = (function () {
        var download = self._recWantDownload;
        var type = rec.mimeType || mime || 'video/webm';
        var blob = new Blob(chunks, { type: type });
        self.lastVideo = { blob: blob, size: blob.size, mime: type };
        self.state.recording = false;
        self.updateRecUI();
        if (self.recStream) { try { self.recStream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) { } }
        if (blob.size < 500) { self.showToast('录像数据为空，请确认浏览器允许视频录制后重试。', 'warn'); return; }
        if (download) {
          var url = URL.createObjectURL(blob);
          var ext = /mp4/.test(type) ? 'mp4' : 'webm';
          var d = new Date(), pad = function (n) { return String(n).padStart(2, '0'); };
          var name = '学补_蛋仔实验室_原电池_' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '-' + pad(d.getHours()) + pad(d.getMinutes()) + pad(d.getSeconds()) + '.' + ext;
          self.lastVideo.filename = name;
          self.lastVideo.url = url;
          self.exportRecording(blob, name, ext, url);
        }
      });
      try { rec.start(200); } catch (err) { this.showToast('录制启动失败：' + (err && err.message ? err.message : '未知错误'), 'warn'); return; }
      this.state.recording = true; this.state.recStart = performance.now();
      this.updateRecUI();
      this.showToast('开始录制。完成全部实验步骤后，将自动结束并导出复习录像。', 'info');
    }
    exportRecording(blob, name, ext, localUrl) {
      var ua = navigator.userAgent || '';
      var isWeChat = /MicroMessenger/i.test(ua);
      var isMobile = /Android|iPhone|iPad|iPod|Mobile|HarmonyOS/i.test(ua);
      // 桌面浏览器直接下载 blob。微信/手机浏览器里 blob 下载可能变成 0 字节文件，先上传再走普通 HTTP 下载。
      if (!(isWeChat || isMobile) || !/^https?:$/.test(location.protocol)) {
        this._downloadUrl(localUrl, name);
        this.showToast('操作录像已导出：' + name + '（' + (blob.size / 1048576).toFixed(1) + ' MB）', 'good');
        return;
      }
      var self = this;
      this.showToast('正在保存操作录像…（' + (blob.size / 1048576).toFixed(1) + ' MB）', 'info');
      this._uploadRecording(blob, name).then(function (remoteUrl) {
        self.lastVideo.remoteUrl = remoteUrl;
        self._downloadUrl(remoteUrl, name);
        self.showToast('操作录像已保存：' + name + '（' + (blob.size / 1048576).toFixed(1) + ' MB），正在下载完整文件。', 'good');
      }).catch(function (err) {
        // 上传不可用时不在微信内自动点 blob 链接，避免再次产生 0 字节文件；保留本地预览供长按保存。
        self._showExportPreview(localUrl, name, blob.size);
        var reason = err && err.message ? err.message : '网络不可用';
        self.showToast('微信内不能直接保存文件（' + reason + '）。已改为视频预览，可长按保存，或用右上角“…”在浏览器打开后导出。', 'warn', true);
      });
    }
    _downloadUrl(url, name) {
      var a = document.createElement('a'); a.href = url; a.download = name; a.style.display = 'none';
      document.body.appendChild(a); a.click();
      setTimeout(function () { try { a.remove(); } catch (e) { } }, 800);
    }
    _uploadRecording(blob, name) {
      var base = location.origin;
      return fetch(base + '/api.php?action=check_session', { credentials: 'include', cache: 'no-store' })
        .then(function (res) { return res.json().catch(function () { return null; }); })
        .then(function (csrfJson) {
          var csrf = csrfJson && csrfJson.csrf_token;
          if (!csrf) throw new Error('登录状态已失效');
          var form = new FormData();
          form.append('action', 'lab_record_upload');
          form.append('csrf_token', csrf);
          form.append('name', name);
          form.append('file', blob, name);
          return fetch(base + '/upload.php?action=lab_record_upload', { method: 'POST', body: form, credentials: 'include' });
        })
        .then(function (res) { return res.json().catch(function () { return null; }); })
        .then(function (json) {
          if (!json || !json.success || !json.data || !json.data.url) throw new Error((json && json.message) || '上传失败');
          return new URL(json.data.url, base).href;
        });
    }
    _showExportPreview(url, name, size) {
      try {
        if (this._exportPreviewEl) this._exportPreviewEl.remove();
        var box = document.createElement('div');
        box.className = 'egg-export-preview';
        var title = document.createElement('div'); title.className = 'egg-export-preview-title'; title.textContent = '操作录像预览 · ' + (size / 1048576).toFixed(1) + ' MB';
        var video = document.createElement('video'); video.src = url; video.controls = true; video.playsInline = true;
        video.setAttribute('playsinline', ''); video.setAttribute('webkit-playsinline', ''); video.setAttribute('aria-label', name);
        var hint = document.createElement('div'); hint.className = 'egg-export-preview-hint'; hint.textContent = '长按视频可保存到相册；或点右上角“…”选择在浏览器打开后导出。';
        var close = document.createElement('button'); close.type = 'button'; close.className = 'egg-export-preview-close'; close.textContent = '×'; close.setAttribute('aria-label', '关闭录像预览');
        var self = this;
        close.addEventListener('click', function () { box.remove(); if (self._exportPreviewEl === box) self._exportPreviewEl = null; });
        box.appendChild(close); box.appendChild(title); box.appendChild(video); box.appendChild(hint);
        this.modal.appendChild(box);
        this._exportPreviewEl = box;
      } catch (e) { /* 预览失败不影响提示 */ }
    }
    stopRecording(download) {
      this._recWantDownload = download !== false;
      if (this.state.recAutoStop) { clearTimeout(this.state.recAutoStop); this.state.recAutoStop = null; }
      var rec = this.mediaRecorder;
      if (rec && rec.state !== 'inactive') { try { rec.stop(); } catch (e) { this.state.recording = false; this.updateRecUI(); } }
      else { this.state.recording = false; this.updateRecUI(); }
    }
    updateRecUI() {
      var s = this.state, d = this.dom;
      if (d.recordBtn) {
        d.recordBtn.classList.toggle('recording', s.recording);
        d.recordBtn.innerHTML = s.recording ? '<span class="rec-dot"></span>结束并导出录像' : '<span class="rec-idle">●</span>录制全过程';
      }
      if (d.recState) d.recState.classList.toggle('hidden', !s.recording);
    }

    open() {
      this.init();
      this.openState = true;
      this.modal.classList.remove('hidden');
      document.body.classList.add('egg-open');
      // 等待布局生效后重置尺寸与状态
      var self = this;
      requestAnimationFrame(function () { self.resize(); self.resetExperiment(); self.snapCamera(); self.lastT = performance.now(); });
    }
    snapCamera() {
      var s = this.state;
      this.camera.position.set(s.eggPos.x * 0.48, 2.55 + this.camDist * 0.14, s.eggPos.z + this.camDist);
      this.camLook.set(s.eggPos.x * 0.30, 1.02, -1.25);
      this.camera.lookAt(this.camLook);
    }
    close() {
      if (!this.openState) return;
      if (this.state.recording) this.stopRecording(true);
      this.openState = false; this.keys = {};
      this.modal.classList.add('hidden');
      document.body.classList.remove('egg-open');
      if (this.onClose) this.onClose();
    }

    // ---------- 每帧更新 ----------
    update(dt) {
      var s = this.state, t = s.time;
      // 补间
      for (var i = s.anims.length - 1; i >= 0; i--) {
        var a = s.anims[i]; a.t += dt / a.dur;
        var k = Math.min(1, a.t);
        if (a.update) a.update(k);
        if (k >= 1) { s.anims.splice(i, 1); if (a.complete) a.complete(); }
      }
      var moving = false, dx = 0, dz = 0;
      if (!s.busy && !s.completed) {
        if (s.movingTo) {
          var tx = s.movingTo.x, tz = s.movingTo.z;
          var ddx = tx - s.eggPos.x, ddz = tz - s.eggPos.z, dist = Math.hypot(ddx, ddz);
          if (dist < 0.035) {
            s.eggPos.x = tx; s.eggPos.z = tz; s.movingTo = null; moving = false;
            var pend = s.pendingStation; s.pendingStation = null;
            if (pend !== null) this.triggerStation(pend);
          } else {
            var sp = 2.9; var stepMove = Math.min(dist, sp * dt);
            s.eggPos.x += ddx / dist * stepMove; s.eggPos.z += ddz / dist * stepMove;
            s.targetFacing = Math.atan2(ddx, ddz); moving = true;
          }
        } else {
          dx = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
          dz = (this.keys.down ? 1 : 0) - (this.keys.up ? 1 : 0);
          if (dx || dz) {
            var len = Math.hypot(dx, dz); dx /= len; dz /= len; moving = true;
            s.eggPos.x = clamp(s.eggPos.x + dx * 2.55 * dt, -2.78, 2.78);
            s.eggPos.z = clamp(s.eggPos.z + dz * 2.55 * dt, 0.12, 2.55);
            s.targetFacing = Math.atan2(dx, dz);
          } else if (!s.busy) s.targetFacing = Math.PI;
        }
      }
      s.facing = angleLerp(s.facing, s.targetFacing, 1 - Math.exp(-dt * 10));
      this.eggRoot.position.set(s.eggPos.x, moving ? Math.abs(Math.sin(t * 8)) * 0.055 : Math.sin(t * 2) * 0.014, s.eggPos.z);
      this.eggRoot.rotation.y = s.facing;
      if (this.arms) {
        this.arms[0].rotation.x = moving ? Math.sin(t * 8) * 0.55 : Math.sin(t * 2) * 0.04;
        this.arms[1].rotation.x = moving ? -Math.sin(t * 8) * 0.55 : -Math.sin(t * 2) * 0.04;
      }
      // 光圈/高亮箭头
      var expected = s.completed ? -1 : this.steps[s.step].station;
      for (var j = 0; j < this.stations.length; j++) {
        var st = this.stations[j];
        var done = s.step > j; // 每个站点恰好对应同序号步骤
        var isExpected = j === expected;
        var isGuide = s.guideStation === j;
        var col = done ? 0x34c08a : (isExpected ? 0xffb23f : st.def.color);
        st.ringMat.color.setHex(col); st.floorDisc.material.color.setHex(col);
        var pulse = isExpected ? 1 + Math.sin(t * 5) * 0.05 : 1;
        st.ring.scale.set(pulse, pulse, 1);
        st.floorDisc.material.opacity = 0.34 + (isExpected ? 0.18 + Math.sin(t * 4) * 0.08 : 0);
        st.ringMat.opacity = done ? 0.65 : 0.95;
        st.arrow.visible = isExpected || isGuide;
        if (st.arrow.visible) { st.arrow.position.y = 2.36 + Math.sin(t * 4) * 0.08; st.arrow.material.color.setHex(isGuide ? 0xffd35c : 0xffb23f); }
      }
      // 原电池装置动画
      if (this.galv) this.galv.api.update(dt, t);
      // 相机跟随
      var camY = 2.55 + this.camDist * 0.14;
      var txCam = s.eggPos.x * 0.48, tzCam = s.eggPos.z + this.camDist;
      var k = 1 - Math.exp(-dt * 3.8);
      this.camera.position.x = lerp(this.camera.position.x, txCam, k);
      this.camera.position.y = lerp(this.camera.position.y, camY, k);
      this.camera.position.z = lerp(this.camera.position.z, tzCam, k);
      this.camLook.x = lerp(this.camLook.x, s.eggPos.x * 0.30, k);
      this.camLook.y = lerp(this.camLook.y, 1.02, k);
      this.camLook.z = lerp(this.camLook.z, -1.25, k);
      this.camera.lookAt(this.camLook);
      // 录制状态 UI
      if (s.recording && this.dom.recState) {
        var sec = Math.floor((performance.now() - s.recStart) / 1000);
        this.dom.recState.textContent = '● REC  ' + String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0');
      }
    }
    animate(now) {
      this.raf = requestAnimationFrame(this._animate);
      var rawDt = Math.max(0.001, (now - this.lastT) / 1000);
      var dt = Math.min(0.11, rawDt);
      this.lastT = now;
      if (!this.openState || this.modal.classList.contains('hidden')) return;
      this.state.time += Math.min(0.05, dt);
      this.update(dt);
      this.renderer.render(this.scene, this.camera);
      if (this.state.recording) {
        try { this.drawComposite(); } catch (e) { }
      }
    }
  }

  X.EggLab = EggLab;
})(window);

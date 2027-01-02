/* ============================================================
 * 蛋仔实验室：第三人称 3D 角色视角的分步实验 + 录屏导出
 * 玩法：WASD/方向键或点击实验台光点移动，E/互动按钮操作；
 *       顺序错误 → 提示 + 高亮正确光点 + “前往正确步骤”引导；
 *       点击“录制全过程” → 完成后自动导出带步骤字幕的 WebM/MP4。
 * 多场景：X.DATA.egg.scenes 驱动 12 个化学实验，可在「实验目录」切换，
 *         默认保留 Zn–Cu 原电池（兼容旧验收脚本与既有 DOM API）。
 * ============================================================ */
(function (root) {
  var X = (root.Xuebu = root.Xuebu || {});
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function noopRay() { }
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
  function std(color, opts) { return new THREE.MeshStandardMaterial(Object.assign({ color: color, roughness: 0.55, metalness: 0.08 }, opts || {})); }
  function glassMat() {
    return new THREE.MeshPhongMaterial({ color: 0xd6f0f7, specular: 0xffffff, shininess: 180, transparent: true, opacity: 0.44, depthWrite: false, side: THREE.DoubleSide });
  }
  function liquidMat(color, opacity) {
    var c = color || 0x59c2eb;
    return new THREE.MeshPhongMaterial({ color: c, emissive: c, emissiveIntensity: 0.10, specular: 0xffffff, shininess: 140, transparent: true, opacity: opacity || 0.78, depthWrite: false });
  }
  function accentHex(sc, fallback) {
    var s = (sc && sc.accent) || '';
    return /^#[0-9a-f]{6}$/i.test(s) ? parseInt(s.slice(1), 16) : (fallback || 0x3aa7de);
  }
  function tagTex(text, bg, fg) {
    return canvasTex(256, 128, function (g, w, h) {
      g.fillStyle = bg || '#fbf4e4'; rr(g, 4, 4, w - 8, h - 8, 18); g.fill();
      g.strokeStyle = '#235f58'; g.lineWidth = 6; g.stroke();
      g.fillStyle = fg || '#173f39'; g.font = '700 46px "Microsoft YaHei",sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(String(text).slice(0, 9), w / 2, h / 2 + 3);
    });
  }

  // 纯 WebAudio 合成音效（零外部音频文件，支持静音记忆）
  var EggAudio = {
    ctx: null, muted: false,
    init: function () { try { this.muted = localStorage.getItem('xuebu-egg-muted-v1') === '1'; } catch (e) { } },
    ensure: function () {
      if (this.muted) return null;
      if (!this.ctx) {
        var AC = root.AudioContext || root.webkitAudioContext;
        if (!AC) return null;
        try { this.ctx = new AC(); } catch (e) { return null; }
      }
      if (this.ctx.state === 'suspended') { try { this.ctx.resume(); } catch (e) { } }
      return this.ctx;
    },
    tone: function (freq, dur, type, vol, delay, slideTo) {
      var ctx = this.ensure(); if (!ctx) return;
      try {
        var t0 = ctx.currentTime + (delay || 0);
        var osc = ctx.createOscillator(), gain = ctx.createGain();
        osc.type = type || 'sine'; osc.frequency.setValueAtTime(freq, t0);
        if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.exponentialRampToValueAtTime(vol || 0.07, t0 + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(t0); osc.stop(t0 + dur + 0.02);
      } catch (e) { }
    },
    play: function (kind) {
      if (this.muted) return;
      if (kind === 'act') { this.tone(420, 0.10, 'triangle', 0.045, 0, 620); }
      else if (kind === 'good') { this.tone(587, 0.11, 'triangle', 0.065); this.tone(880, 0.18, 'sine', 0.055, 0.08); }
      else if (kind === 'warn') { this.tone(240, 0.16, 'sawtooth', 0.045, 0, 160); this.tone(180, 0.20, 'triangle', 0.045, 0.10, 120); }
      else if (kind === 'success') { [523, 659, 784, 1046].forEach(function (f, i) { EggAudio.tone(f, 0.28, 'sine', 0.065, i * 0.09); }); }
      else if (kind === 'move') { this.tone(320, 0.045, 'sine', 0.02, 0, 260); }
      else if (kind === 'click') { this.tone(660, 0.06, 'sine', 0.038); }
    },
    toggle: function () {
      this.muted = !this.muted;
      try { localStorage.setItem('xuebu-egg-muted-v1', this.muted ? '1' : '0'); } catch (e) { }
      return this.muted;
    }
  };
  EggAudio.init();

  var ZONE_Z = 0.34;
  var BENCH_TOP = 0.76;
  var PROGRESS_KEY = 'xuebu-egg-scenes-v1';
  var V2_KEY = 'xuebu-egg-v2-v1';
  var STATION_X4 = [-2.05, -1.05, 1.05, 2.05];
  function loadV2() {
    try { return JSON.parse(localStorage.getItem(V2_KEY) || '{}') || {}; } catch (e) { return {}; }
  }
  function saveV2(v) {
    try { localStorage.setItem(V2_KEY, JSON.stringify(v)); } catch (e) { }
  }
  var RANK_ORDER = { B: 1, A: 2, S: 3 };
  // 各 3D 装置的动态部件：初始隐藏，随对应步骤渐进显现并驱动 api.update
  var DYNAMIC_PARTS = {
    distillation: ['flame', 'drops', 'bubbles', 'receiverLiquidPivot'],
    titration: ['drops', 'stirBar'],
    reflux: ['bubbles', 'drops', 'glow'],
    separatory: ['drops', 'collected'],
    chromatography: ['bands', 'drops', 'solvent'],
    filtration: ['drops', 'cake', 'filt'],
    rotavap: ['vapor', 'rliq'],
    sublimation: ['vapor', 'crystals', 'hot']
  };

  function stationXs(n) {
    if (n === 4) return STATION_X4.slice();
    var arr = [], span = 4.2;
    for (var i = 0; i < n; i++) arr.push(n === 1 ? 0 : (-span / 2 + span * i / (n - 1)));
    return arr;
  }

  // ---------- 站点台面 3D 道具构造器 ----------
  function makeStationProp(st) {
    var g = new THREE.Group();
    var gm = glassMat();
    var liq = liquidMat(st.liquid || 0x59c2eb);
    var dark = std(0x3f5f59, { roughness: 0.55 });
    var brass = std(0xe7b450, { metalness: 0.6, roughness: 0.3 });
    var p = st.prop || 'bottle';

    if (p === 'bottle' || p === 'flask' || p === 'beaker' || p === 'shake') {
      var body;
      if (p === 'flask') body = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.19, 0.34, 22), gm);
      else if (p === 'beaker') body = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.145, 0.32, 24), gm);
      else body = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.145, 0.36, 22), gm);
      body.position.y = 0.18; body.renderOrder = 4; g.add(body);
      var lh = p === 'flask' ? 0.13 : 0.18;
      var lr = p === 'flask' ? 0.135 : 0.118;
      var inner = new THREE.Mesh(new THREE.CylinderGeometry(lr * 0.94, lr, lh, 20), liq);
      inner.position.y = 0.04 + lh / 2; inner.renderOrder = 2; g.add(inner);
      if (p === 'bottle' || p === 'shake') {
        var neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.058, 0.10, 18), gm); neck.position.y = 0.41; g.add(neck);
        var cap = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.05, 18), std(0x235f58, { roughness: 0.4 })); cap.position.y = 0.48; g.add(cap);
      }
      var lab = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.12), new THREE.MeshBasicMaterial({ map: tagTex(st.short), transparent: true }));
      lab.position.set(0, 0.21, p === 'flask' ? 0.155 : 0.14); g.add(lab);
      g.userData.liquid = inner;
      if (p === 'shake') g.rotation.z = 0.18;
    } else if (p === 'metal' || p === 'spoon') {
      var base = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.24, 0.06, 20), dark); base.position.y = 0.03; base.castShadow = true; g.add(base);
      if (p === 'metal') {
        var plate = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.46, 0.25), std(st.metal || 0xb7c1c7, { metalness: 0.78, roughness: 0.3 }));
        plate.position.set(0, 0.29, 0); plate.rotation.z = -0.08; plate.rotation.y = 0.15; plate.castShadow = true; g.add(plate);
      } else {
        var bowl = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5), brass);
        bowl.position.set(-0.06, 0.18, 0); g.add(bowl);
        var handle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.34, 10), brass);
        handle.position.set(0.12, 0.18, 0); handle.rotation.z = Math.PI / 2.4; g.add(handle);
        for (var m = 0; m < 5; m++) {
          var chip = new THREE.Mesh(new THREE.DodecahedronGeometry(0.045, 0), std(0xd9c9a3, { roughness: 0.85 }));
          chip.position.set(-0.12 + (m % 3) * 0.06, 0.08 + Math.floor(m / 3) * 0.05, -0.04 + (m % 2) * 0.07); g.add(chip);
        }
      }
      var tagM = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.18), new THREE.MeshBasicMaterial({ map: tagTex(st.label || st.short), transparent: true }));
      tagM.position.set(0, 0.60, 0); g.add(tagM);
    } else if (p === 'switch') {
      var board = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.085, 0.36), std(0x275f57, { roughness: 0.55 }));
      board.position.y = 0.043; board.castShadow = true; g.add(board);
      [-0.16, 0.16].forEach(function (x) { var post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.13, 12), brass); post.position.set(x, 0.14, 0); g.add(post); });
      var lever = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.045, 0.07), std(0xd85043, { roughness: 0.4 }));
      lever.position.set(0, 0.21, 0.03); lever.rotation.z = -0.38; g.add(lever);
      var coil = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.022, 8, 30, Math.PI * 1.6), std(0x2e3b3c, { roughness: 0.5 }));
      coil.position.set(0, 0.235, -0.08); coil.rotation.x = 0.4; g.add(coil);
      g.userData.lever = lever;
    } else if (p === 'thermometer' || p === 'rod' || p === 'wire') {
      var tube = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, p === 'thermometer' ? 0.56 : 0.50, 12), gm);
      tube.position.y = 0.29; tube.rotation.z = -0.16; g.add(tube);
      var col = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, p === 'thermometer' ? 0.44 : 0.46, 10),
        std(p === 'thermometer' ? 0xe8613c : (p === 'wire' ? 0xd7dde0 : 0xb8c6c2), { metalness: p === 'wire' ? 0.85 : 0.1, roughness: 0.3 }));
      col.position.y = 0.27; col.rotation.z = -0.16; g.add(col);
      var bulb = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 10), std(p === 'thermometer' ? 0xd94e3c : 0xc9d2d4, { metalness: 0.3 }));
      bulb.position.set(-0.045, 0.035, 0); g.add(bulb);
      if (p === 'wire') {
        var ring = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.012, 8, 20), std(0xd7dde0, { metalness: 0.85, roughness: 0.25 }));
        ring.position.set(-0.075, 0.52, 0); ring.rotation.y = 0.4; g.add(ring);
      }
      var stand = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.045, 18), dark); stand.position.y = 0.023; g.add(stand);
    } else if (p === 'flame') {
      var lamp = new THREE.Mesh(new THREE.SphereGeometry(0.16, 18, 14), std(0xdbe6e2, { roughness: 0.4 }));
      lamp.scale.y = 0.78; lamp.position.y = 0.13; lamp.castShadow = true; g.add(lamp);
      var wick = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.03, 0.09, 10), std(0x2e3b3c)); wick.position.y = 0.28; g.add(wick);
      var fire = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.22, 14), new THREE.MeshBasicMaterial({ color: 0xffa63a, transparent: true, opacity: 0.9 }));
      fire.position.y = 0.42; fire.visible = false; g.add(fire);
      g.userData.fire = fire;
    } else if (p === 'condenser' || p === 'filter' || p === 'separatory' || p === 'burette') {
      var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.72, 12), std(0x5c726e, { metalness: 0.55 }));
      pole.position.set(-0.22, 0.36, -0.04); g.add(pole);
      var foot = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.05, 18), dark); foot.position.set(-0.22, 0.025, -0.04); g.add(foot);
      var arm = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.03, 0.03), std(0x5c726e, { metalness: 0.55 }));
      arm.position.set(-0.06, 0.62, -0.04); g.add(arm);
      if (p === 'condenser') {
        var tube = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.5, 18), gm);
        tube.position.set(0.06, 0.37, 0.02); tube.rotation.z = 0.28; g.add(tube);
        var jacket = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.34, 18), gm);
        jacket.position.set(0.06, 0.37, 0.02); jacket.rotation.z = 0.28; g.add(jacket);
      } else if (p === 'filter') {
        var ringF = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.016, 8, 24), std(0x5c726e, { metalness: 0.55 }));
        ringF.rotation.x = Math.PI / 2; ringF.position.set(0.06, 0.45, 0); g.add(ringF);
        var funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.035, 0.22, 20, 1, true), gm);
        funnel.position.set(0.06, 0.34, 0); g.add(funnel);
        var paper = new THREE.Mesh(new THREE.ConeGeometry(0.125, 0.19, 20, 1, true), std(0xf6f0df, { roughness: 0.95, side: THREE.DoubleSide }));
        paper.position.set(0.06, 0.34, 0); g.add(paper);
      } else if (p === 'separatory') {
        var pear = new THREE.Mesh(new THREE.SphereGeometry(0.17, 20, 16), gm);
        pear.scale.set(1, 1.3, 1); pear.position.set(0.06, 0.40, 0); g.add(pear);
        var lower = new THREE.Mesh(new THREE.SphereGeometry(0.145, 18, 12, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5), liquidMat(st.liquid || 0x8a5cc9, 0.72));
        lower.scale.set(1, 1.15, 1); lower.position.set(0.06, 0.36, 0); g.add(lower);
        var stop = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.16, 10), gm); stop.position.set(0.06, 0.68, 0); g.add(stop);
        var tap = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, 0.03), brass); tap.position.set(0.06, 0.17, 0); g.add(tap);
      } else {
        var burette = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.56, 14), gm);
        burette.position.set(0.06, 0.37, 0); g.add(burette);
        var bl = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.34, 12), liq);
        bl.position.set(0.06, 0.27, 0); g.add(bl);
        var valve = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.025, 0.025), brass); valve.position.set(0.06, 0.10, 0); g.add(valve);
      }
    } else if (p === 'paper' || p === 'develop') {
      var strip = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.50, 0.012), std(0xf7f2e6, { roughness: 0.95 }));
      strip.position.y = 0.28; g.add(strip);
      var line = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.008, 0.014), std(0x4a5c58)); line.position.set(0, 0.10, 0.005); g.add(line);
      if (p === 'develop') {
        var bandCols = [0xe88a34, 0xe6c84b, 0x3b9b76, 0x6db35c];
        var bands = [];
        bandCols.forEach(function (c) {
          var b = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.026, 0.016), std(c, { roughness: 0.8 }));
          b.position.set(0, 0.12, 0.009); b.visible = false; g.add(b); bands.push(b);
        });
        g.userData.bands = bands;
      }
    } else if (p === 'jar') {
      var jar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.42, 22, 1, true), gm);
      jar.position.y = 0.21; g.add(jar);
      var sol = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.10, 20), liq); sol.position.y = 0.055; g.add(sol);
      var lid = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.175, 0.035, 22), dark); lid.position.y = 0.43; g.add(lid);
    } else if (p === 'watchglass') {
      var wg = new THREE.Mesh(new THREE.SphereGeometry(0.24, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.34), gm);
      wg.scale.y = 0.55; wg.position.y = 0.04; g.add(wg);
      var water = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.012, 20), liquidMat(0x9bd7ee, 0.5)); water.position.y = 0.11; g.add(water);
    } else if (p === 'crystal') {
      var baseC = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.05, 18), dark); baseC.position.y = 0.025; g.add(baseC);
      var cluster = [];
      [[0, 0.14, 0, 0.09], [-0.08, 0.10, 0.03, 0.065], [0.09, 0.11, -0.02, 0.07], [0.02, 0.19, -0.06, 0.055]].forEach(function (c) {
        var cr = new THREE.Mesh(new THREE.OctahedronGeometry(c[3], 0), std(st.liquid || 0x4a86e8, { roughness: 0.22, metalness: 0.25, emissive: (st.liquid || 0x4a86e8), emissiveIntensity: 0.12 }));
        cr.position.set(c[0], c[1], c[2]); cr.castShadow = true; g.add(cr); cluster.push(cr);
      });
      g.userData.cluster = cluster;
    } else if (p === 'vacuum') {
      var pump = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.18, 0.26), std(0x5c726e, { metalness: 0.45, roughness: 0.4 }));
      pump.position.y = 0.09; pump.castShadow = true; g.add(pump);
      var dial = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.03, 20), std(0xf3ecdb));
      dial.rotation.x = Math.PI / 2; dial.position.set(0, 0.22, 0.02); g.add(dial);
      var needle = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.09, 0.012), std(0xd85043));
      needle.position.set(0, 0.245, 0.04); g.add(needle);
      g.userData.needle = needle;
    } else if (p === 'read') {
      var pad = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.03, 0.32), std(0xf6f0df, { roughness: 0.85 }));
      pad.position.set(0, 0.06, 0); pad.rotation.x = -0.22; g.add(pad);
      var chk = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.006, 0.025), std(0x2da883)); chk.position.set(-0.02, 0.09, -0.04); g.add(chk);
      var pen = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.25, 10), brass); pen.position.set(0.18, 0.10, 0.08); pen.rotation.z = 0.5; g.add(pen);
    } else if (p === 'glass') {
      var plate = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.30, 0.018), new THREE.MeshPhongMaterial({ color: 0x3f66c8, transparent: true, opacity: 0.62, shininess: 140, depthWrite: false, side: THREE.DoubleSide }));
      plate.position.y = 0.22; plate.rotation.y = 0.24; g.add(plate);
      var holder = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.06, 0.10), dark); holder.position.y = 0.03; g.add(holder);
    } else {
      var box = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.26), std(st.liquid || 0x63c49a, { roughness: 0.55 }));
      box.position.y = 0.13; box.castShadow = true; g.add(box);
    }
    // 器材底垫、主题色环与接触阴影：浅色台面上也能清晰辨认器皿轮廓
    var pad = new THREE.Mesh(new THREE.CylinderGeometry(0.265, 0.285, 0.018, 28), std(0xe4dbc6, { roughness: 0.8 }));
    pad.position.y = 0.009; pad.receiveShadow = true; g.add(pad);
    var padRing = new THREE.Mesh(new THREE.TorusGeometry(0.268, 0.011, 8, 32), std(st.color || 0x3aa7de, { metalness: 0.45, roughness: 0.3, emissive: st.color || 0x3aa7de, emissiveIntensity: 0.14 }));
    padRing.rotation.x = Math.PI / 2; padRing.position.y = 0.02; g.add(padRing);
    var contact = new THREE.Mesh(new THREE.CircleGeometry(0.33, 24), new THREE.MeshBasicMaterial({ color: 0x1a3c36, transparent: true, opacity: 0.16, depthWrite: false }));
    contact.rotation.x = -Math.PI / 2; contact.position.y = 0.002; g.add(contact);
    if (p === 'bottle' || p === 'flask' || p === 'beaker' || p === 'shake') {
      var lip = new THREE.Mesh(new THREE.TorusGeometry(p === 'flask' ? 0.068 : 0.142, 0.009, 8, 28), std(0x7fb3c2, { metalness: 0.2, roughness: 0.25 }));
      lip.rotation.x = Math.PI / 2; lip.position.y = p === 'flask' ? 0.35 : 0.36; g.add(lip);
    }
    g.scale.setScalar(1.16);
    return g;
  }

  // ---------- 无现成 3D 装置的场景：程序化中央装置 ----------
  function buildCustomApparatus(custom) {
    var g = new THREE.Group();
    var gm = glassMat();
    var parts = { flame: null, drops: null, bubbles: null, liquid: null, crystals: null, mist: null };
    if (custom === 'crystallization') {
      var tripod = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.48, 0.05, 28), std(0x4b5e5a, { metalness: 0.5 }));
      tripod.position.y = 0.24; g.add(tripod);
      [-0.28, 0.28].forEach(function (x) {
        var leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.24, 10), std(0x4b5e5a, { metalness: 0.5 }));
        leg.position.set(x, 0.12, 0); g.add(leg);
      });
      var dish = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.30, 0.09, 28), std(0xf0eadb, { roughness: 0.7 }));
      dish.position.y = 0.31; dish.castShadow = true; g.add(dish);
      var liq = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.03, 26), liquidMat(0x3f8ae0, 0.85));
      liq.position.y = 0.36; g.add(liq); parts.liquid = liq;
      var cr = new THREE.Group(); cr.position.y = 0.37;
      [[0, 0, 0, 0.085], [0.12, 0, 0.06, 0.065], [-0.11, 0, -0.05, 0.06], [0.04, 0, -0.12, 0.05]].forEach(function (c) {
        var m = new THREE.Mesh(new THREE.OctahedronGeometry(c[3], 0), std(0x3f7be0, { roughness: 0.2, metalness: 0.25, emissive: 0x1b4fa8, emissiveIntensity: 0.16 }));
        m.position.set(c[0], c[1] + c[3] * 0.7, c[2]); cr.add(m);
      });
      cr.scale.setScalar(0.01); cr.visible = false; g.add(cr); parts.crystals = cr;
      parts.flame = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.30, 14), new THREE.MeshBasicMaterial({ color: 0xffa63a, transparent: true, opacity: 0.88 }));
      parts.flame.position.y = 0.12; parts.flame.visible = false; g.add(parts.flame);
    } else if (custom === 'gas-prep') {
      var flask = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.29, 0.52, 24), gm);
      flask.position.set(-0.42, 0.26, 0); flask.castShadow = true; g.add(flask);
      var acid = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.22, 0.16, 20), liquidMat(0x9bd7ee, 0.65));
      acid.position.set(-0.42, 0.10, 0); g.add(acid); parts.liquid = acid;
      for (var k = 0; k < 6; k++) {
        var stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.045, 0), std(0xd9c9a3, { roughness: 0.85 }));
        stone.position.set(-0.50 + (k % 3) * 0.08, 0.06 + Math.floor(k / 3) * 0.05, -0.05 + (k % 2) * 0.08); g.add(stone);
      }
      var cork = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.06, 18), std(0x9b6b43)); cork.position.set(-0.42, 0.54, 0); g.add(cork);
      var funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.025, 0.26, 14), gm); funnel.position.set(-0.55, 0.66, 0); g.add(funnel);
      var tube = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.022, 10, 24, Math.PI), gm);
      tube.position.set(-0.12, 0.64, 0); tube.rotation.z = Math.PI; g.add(tube);
      var arm = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.42, 10), gm);
      arm.position.set(0.12, 0.48, 0); arm.rotation.z = -0.16; g.add(arm);
      var jar2 = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.42, 22, 1, true), gm); jar2.position.set(0.36, 0.21, 0); g.add(jar2);
      var lime = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.12, 20), liquidMat(0xeef3ee, 0.78)); lime.position.set(0.36, 0.07, 0); g.add(lime);
      parts.mist = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.13, 20), std(0xdfe7df, { transparent: true, opacity: 0.82 }));
      parts.mist.position.set(0.36, 0.07, 0); parts.mist.visible = false; g.add(parts.mist);
      parts.bubbles = [];
      for (var b = 0; b < 7; b++) {
        var bb = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 }));
        bb.position.set(-0.42 + (b % 3 - 1) * 0.06, 0.12, (b % 2 - 0.5) * 0.08); bb.visible = false; g.add(bb); parts.bubbles.push(bb);
      }
      parts.flame = new THREE.Mesh(new THREE.ConeGeometry(0.001, 0.001, 4), new THREE.MeshBasicMaterial({ visible: false }));
      g.add(parts.flame);
    } else {
      // flame-test：酒精灯 + 铂丝 + 变焰火 + 蓝色钴玻璃
      var lamp = new THREE.Mesh(new THREE.SphereGeometry(0.20, 20, 14), std(0xdbe6e2, { roughness: 0.4 }));
      lamp.scale.y = 0.72; lamp.position.set(-0.18, 0.14, 0); g.add(lamp);
      var wick = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.10, 10), std(0x2e3b3c)); wick.position.set(-0.18, 0.30, 0); g.add(wick);
      var fire = new THREE.Mesh(new THREE.ConeGeometry(0.10, 0.30, 16), new THREE.MeshBasicMaterial({ color: 0xffa63a, transparent: true, opacity: 0.9 }));
      fire.position.set(-0.18, 0.47, 0); fire.visible = false; g.add(fire); parts.flame = fire;
      var wireStand = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.56, 10), std(0x5c726e, { metalness: 0.6 }));
      wireStand.position.set(0.16, 0.28, 0); g.add(wireStand);
      var wireBar = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.02, 0.02), std(0x5c726e, { metalness: 0.6 }));
      wireBar.position.set(0.0, 0.55, 0); g.add(wireBar);
      var pt = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.28, 8), std(0xd7dde0, { metalness: 0.9, roughness: 0.2 }));
      pt.position.set(-0.18, 0.41, 0); g.add(pt);
      var cobalt = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.20, 0.012), new THREE.MeshPhongMaterial({ color: 0x3f66c8, transparent: true, opacity: 0.62, shininess: 150, depthWrite: false, side: THREE.DoubleSide }));
      cobalt.position.set(0.34, 0.34, 0.10); cobalt.rotation.y = -0.4; cobalt.visible = false; g.add(cobalt); parts.crystals = cobalt;
      parts.bubbles = []; parts.mist = null; parts.drops = null;
    }
    var api = {
      reset: function () {
        if (parts.crystals) { parts.crystals.visible = false; if (parts.crystals.scale) parts.crystals.scale.setScalar(0.01); }
        if (parts.flame) parts.flame.visible = false;
        if (parts.mist) parts.mist.visible = false;
        (parts.bubbles || []).forEach(function (b) { b.visible = false; });
      },
      setOn: function (v) { api.on = !!v; },
      on: false,
      update: function (dt, t) {
        if (parts.flame && parts.flame.visible) parts.flame.scale.y = 1 + Math.sin(t * 14) * 0.12;
        if (parts.crystals && parts.crystals.visible && parts.crystals.scale.x < 1) {
          parts.crystals.scale.setScalar(Math.min(1, parts.crystals.scale.x + dt * 0.9));
        }
        (parts.bubbles || []).forEach(function (b, i) {
          if (!b.visible) return;
          b.position.y += dt * (0.25 + (i % 3) * 0.06);
          if (b.position.y > 0.62) b.position.y = 0.11;
        });
      }
    };
    return { group: g, kind: 'apparatus', parts: parts, api: api };
  }

  // ---------- 实验完成时的中央 3D 成果展示（录屏中完整可见） ----------
  function buildShowcase(sc) {
    var g = new THREE.Group(), id = sc.id || '', accent = accentHex(sc, 0x3aa7de);
    var halo = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.014, 8, 40),
      std(0xf0b54b, { metalness: 0.6, roughness: 0.3, emissive: 0xf0b54b, emissiveIntensity: 0.3 }));
    halo.rotation.x = Math.PI / 2; g.add(halo);
    var item = new THREE.Group(); item.position.y = 0.22; g.add(item);
    var gm = glassMat();
    if (id === 'crystallization' || id === 'sublimation') {
      var c = id === 'sublimation' ? 0x8a5cc9 : 0x3f7be0;
      [[0, 0, 0, 0.13], [0.14, 0.02, 0.05, 0.09], [-0.13, -0.01, -0.04, 0.085], [0.03, 0.14, -0.06, 0.07]].forEach(function (p) {
        var m = new THREE.Mesh(new THREE.OctahedronGeometry(p[3], 0), std(c, { roughness: 0.18, metalness: 0.25, emissive: c, emissiveIntensity: 0.22 }));
        m.position.set(p[0], p[1], p[2]); m.rotation.y = p[0] * 3; item.add(m);
      });
    } else if (id === 'chromatography') {
      var strip = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.48, 0.015), std(0xf7f2e6, { roughness: 0.9 })); item.add(strip);
      ['#e88a34', '#e6c84b', '#3b9b76', '#6db35c'].forEach(function (hex, k) {
        var b = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.03, 0.018), std(parseInt(hex.slice(1), 16)));
        b.position.set(0, 0.16 - k * 0.09, 0.006); item.add(b);
      });
    } else if (id === 'flame-test') {
      var f = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.36, 16), new THREE.MeshBasicMaterial({ color: 0xc07bff, transparent: true, opacity: 0.9 }));
      f.position.y = 0.05; item.add(f);
      var core = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.20, 12), new THREE.MeshBasicMaterial({ color: 0xffd23a, transparent: true, opacity: 0.95 }));
      core.position.y = -0.02; item.add(core);
    } else {
      var colorMap = { galvanic: 0x59c2eb, distillation: 0x8ed6f2, titration: 0xef7fa8, reflux: 0xf0c46a, rotavap: 0x88b5d8, separatory: 0x8a5cc9, 'gas-prep': 0xe8efea, filtration: 0xf2ede0 };
      var lc = colorMap[id] || accent;
      var bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.125, 0.28, 20), gm); item.add(bottle);
      var liq = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.105, 0.16, 18), liquidMat(lc, 0.88)); liq.position.y = -0.05; item.add(liq);
      var cap = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.06, 16), std(0xe7b450, { metalness: 0.6 })); cap.position.y = 0.17; item.add(cap);
      if (id === 'gas-prep') {
        for (var k = 0; k < 4; k++) {
          var bb = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75 }));
          bb.position.set((k - 1.5) * 0.04, 0.24 + k * 0.05, 0); item.add(bb);
        }
      }
    }
    return { group: g, item: item };
  }

  // ---------- 通用 3D 特效层（随当前步骤的站点移动） ----------
  function buildFxLayer() {
    var g = new THREE.Group();
    var fx = { group: g, active: 'none', color: 0x59c2eb, t: 0, flame: null, bubbles: [], drops: [], steam: [], crystals: [], bands: [], glow: null };
    var flame = new THREE.Group();
    var outer = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.26, 14), new THREE.MeshBasicMaterial({ color: 0xff9f36, transparent: true, opacity: 0.92 }));
    outer.position.y = 0.14; flame.add(outer);
    var inner = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.15, 12), new THREE.MeshBasicMaterial({ color: 0xffe58f, transparent: true, opacity: 0.95 }));
    inner.position.y = 0.10; flame.add(inner);
    flame.position.y = 0.38; flame.visible = false; g.add(flame); fx.flame = flame;

    for (var i = 0; i < 8; i++) {
      var b = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.72 }));
      b.visible = false; g.add(b); fx.bubbles.push(b);
    }
    for (var d = 0; d < 5; d++) {
      var dr = new THREE.Mesh(new THREE.SphereGeometry(0.019, 8, 6), new THREE.MeshBasicMaterial({ color: 0x59c2eb, transparent: true, opacity: 0.85 }));
      dr.scale.y = 1.45; dr.visible = false; g.add(dr); fx.drops.push(dr);
    }
    for (var s = 0; s < 6; s++) {
      var st = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), new THREE.MeshBasicMaterial({ color: 0xe8f2f0, transparent: true, opacity: 0.34, depthWrite: false }));
      st.visible = false; g.add(st); fx.steam.push(st);
    }
    var crCols = [0x4a86e8, 0x3f7be0, 0x6aa4f5, 0x3a6cc8, 0x8bc0ff, 0x2f5fb0];
    crCols.forEach(function (c, idx) {
      var cr = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), std(c, { roughness: 0.2, metalness: 0.25, emissive: c, emissiveIntensity: 0.16 }));
      cr.position.set((idx % 3 - 1) * 0.10, 0.08, (Math.floor(idx / 3) - 0.5) * 0.10);
      cr.visible = false; g.add(cr); fx.crystals.push(cr);
    });
    [0xe88a34, 0xe6c84b, 0x3b9b76, 0x6db35c].forEach(function (c, idx) {
      var band = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.028, 0.016), std(c, { roughness: 0.8 }));
      band.position.set(0, 0.08 + idx * 0.015, 0.02); band.visible = false; g.add(band); fx.bands.push(band);
    });
    var glow = new THREE.Mesh(new THREE.CircleGeometry(0.17, 24), new THREE.MeshBasicMaterial({ color: 0x59c2eb, transparent: true, opacity: 0.45, depthWrite: false }));
    glow.rotation.x = -Math.PI / 2; glow.position.y = 0.035; glow.visible = false; g.add(glow); fx.glow = glow;
    fx.hideAll = function () {
      fx.active = 'none';
      fx.flame.visible = false; fx.glow.visible = false;
      fx.bubbles.forEach(function (o) { o.visible = false; });
      fx.drops.forEach(function (o) { o.visible = false; });
      fx.steam.forEach(function (o) { o.visible = false; });
      fx.crystals.forEach(function (o) { o.visible = false; });
      fx.bands.forEach(function (o) { o.visible = false; });
    };
    fx.activate = function (kind, color, x, hasPropFire) {
      fx.hideAll();
      fx.active = kind; fx.color = color || 0x59c2eb; fx.t = 0;
      g.position.set(x, BENCH_TOP + 0.02, -1.80);
      if (kind === 'heat' || kind === 'ignite') {
        // 酒精灯站点自带精准火苗时优先用它，避免通用火焰悬浮在灯体之外
        fx.flame.visible = !hasPropFire;
        fx.flame.children[0].material.color.setHex(color === 0xff9f36 || color === 0xffa63a ? 0xff9f36 : (color || 0xff9f36));
      }
      if (kind === 'bubble' || kind === 'vacuum' || kind === 'shake') fx.bubbles.forEach(function (o) { o.visible = true; });
      if (kind === 'drop' || kind === 'filter' || kind === 'collect' || kind === 'separate' || kind === 'test') {
        fx.drops.forEach(function (o) { o.visible = true; o.material.color.setHex(fx.color); });
      }
      if (kind === 'steam') fx.steam.forEach(function (o) { o.visible = true; });
      if (kind === 'crystallize') fx.crystals.forEach(function (o) { o.visible = true; o.material.color.setHex(fx.color); o.material.emissive.setHex(fx.color); });
      if (kind === 'develop') fx.bands.forEach(function (o) { o.visible = true; });
      fx.glow.material.color.setHex(fx.color);
      if (kind === 'pour' || kind === 'drop' || kind === 'test' || kind === 'filter' || kind === 'collect' || kind === 'separate') fx.glow.visible = true;
    };
    fx.update = function (dt, t) {
      if (fx.active === 'none') return;
      fx.t += dt;
      if (fx.flame.visible) { fx.flame.scale.y = 1 + Math.sin(t * 13) * 0.14; fx.flame.rotation.z = Math.sin(t * 9) * 0.06; }
      fx.bubbles.forEach(function (o, i) {
        if (!o.visible) return;
        var ph = (fx.t * (0.42 + (i % 3) * 0.08) + i * 0.13) % 1;
        o.position.set(Math.sin(i * 2.1) * 0.11 + Math.sin(t * 3 + i) * 0.015, 0.14 + ph * 0.48, Math.cos(i * 1.7) * 0.07);
        o.material.opacity = 0.72 * (1 - ph * 0.5);
      });
      fx.drops.forEach(function (o, i) {
        if (!o.visible) return;
        var ph = (fx.t * 0.85 + i * 0.20) % 1;
        o.position.set((i - 2) * 0.038, 0.80 - ph * 0.64, 0.01);
      });
      fx.steam.forEach(function (o, i) {
        if (!o.visible) return;
        var ph = (fx.t * 0.32 + i * 0.17) % 1;
        o.position.set(Math.sin(i * 2.3) * 0.10, 0.16 + ph * 0.54, Math.cos(i * 1.9) * 0.07);
        o.scale.setScalar(0.6 + ph * 1.1);
        o.material.opacity = 0.34 * (1 - ph);
      });
      fx.crystals.forEach(function (o, i) {
        if (!o.visible) return;
        var k = Math.min(1, fx.t * 0.9);
        o.scale.setScalar(Math.max(0.01, k));
        o.rotation.y = t * 0.6 + i;
        o.position.y = 0.07 + k * 0.10 + Math.sin(t * 2 + i) * 0.012;
      });
      if (fx.bands[0].visible) {
        fx.bands.forEach(function (o, i) {
          var k = Math.min(1, fx.t * (0.36 - i * 0.055));
          o.position.y = 0.06 + k * (0.50 - i * 0.095);
        });
      }
      if (fx.glow.visible) fx.glow.material.opacity = 0.28 + Math.sin(t * 4) * 0.10;
    };
    return fx;
  }

  function loadProgress() {
    try { return JSON.parse(localStorage.getItem(PROGRESS_KEY) || '{}') || {}; } catch (e) { return {}; }
  }
  function saveProgress(p) {
    try { localStorage.setItem(PROGRESS_KEY, JSON.stringify(p)); } catch (e) { }
  }

  class EggLab {
    constructor(modal) {
      this.modal = modal;
      this.inited = false; this.openState = false;
      this.scenes = (X.DATA.egg && X.DATA.egg.scenes && X.DATA.egg.scenes.length) ? X.DATA.egg.scenes : [
        { id: 'galvanic', name: 'Zn–Cu 原电池', short: '原电池', icon: '⚡', category: '电化学', level: '基础', accent: '#3aa7de',
          apparatus: 'galvanic', intro: X.DATA.egg.intro, headline: '闭合回路，电流产生了！',
          equation: 'Zn − 2e⁻ = Zn²⁺　｜　2H⁺ + 2e⁻ = H₂↑<br><b>总反应：Zn + 2H⁺ = Zn²⁺ + H₂↑</b>',
          outcome: '你按正确顺序完成了原电池的组装。', knowledge: '',
          stations: [
            { name: '稀硫酸', short: 'H₂SO₄', color: 0x3aa7de, prop: 'bottle', liquid: 0x59c2eb },
            { name: '锌片', short: 'Zn', color: 0x9aa7ae, prop: 'metal', metal: 0xb7c1c7, label: 'Zn 锌片' },
            { name: '铜片', short: 'Cu', color: 0xd27d43, prop: 'metal', metal: 0xd07a3d, label: 'Cu 铜片' },
            { name: '导线与开关', short: '⚡', color: 0xf2b84a, prop: 'switch', liquid: 0xf2b84a }
          ], steps: X.DATA.egg.steps }
      ];
      this.sceneIndex = 0;
      this.steps = this.scenes[0].steps;
      this.progress = loadProgress();
      this.v2 = loadV2();
      this.mode = this.v2.mode === 'exam' ? 'exam' : 'practice';
      this.keys = {};
      this.state = {
        step: 0, errors: 0, completed: false, busy: false, time: 0, doneStations: [],
        eggPos: new THREE.Vector3(0, 0, 2.05), facing: Math.PI, targetFacing: Math.PI,
        movingTo: null, pendingStation: null, pendingScene: null, guideStation: null, anims: [],
        recording: false, recStart: 0, recAutoStop: null, guide: false, apparatusActive: false,
        inspect: false, inspectAngle: 0, inspectDist: 2.9, safetyViolations: 0, safetyCorrect: 0, checkDone: -1
      };
      this.eggRoot = null; this.galv = null; this.activeApparatus = null; this.sceneGroup = null; this.camDist = 5;
      this.dom = {};
      this.catalogCategory = '全部';
      this.hoverStation = -1;
      this._animate = this.animate.bind(this);
      this._resize = this.resize.bind(this);
    }

    currentScene() { return this.scenes[this.sceneIndex]; }
    completedCount() { return this.scenes.filter(function (s) { return !!this.progress[s.id]; }, this).length; }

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
        dPad: $('eggDPad'), help: $('eggHelp'), successSub: $('eggSuccessSub'),
        sceneName: $('eggSceneName'), successTitle: $('eggSuccessTitle'), successEq: $('eggSuccessEq'),
        sceneIcon: $('eggSceneIcon'), sceneTag: $('eggSceneTag'), progressFill: $('eggProgressFill'), successBadge: $('eggSuccessBadge'), successMeta: $('eggSuccessMeta'),
        catalogBtn: $('eggCatalogBtn'), catalog: $('eggCatalog'), catalogClose: $('eggCatalogClose'),
        catalogGrid: $('eggCatalogGrid'), catalogCats: $('eggCatalogCats'), catalogStat: $('eggCatalogStat'),
        catalogBar: $('eggCatalogBar'), nextBtn: $('eggNextBtn'), muteBtn: $('eggMuteBtn'), hoverTip: $('eggHoverTip'),
        modePractice: $('eggModePractice'), modeExam: $('eggModeExam'), inspectBtn: $('eggInspectBtn'),
        inspectOverlay: $('eggInspectOverlay'), inspectLabels: $('eggInspectLabels'), inspectExit: $('eggInspectExit'),
        instrument: $('eggInstrument'), insToggle: $('eggInsToggle'), hazardTag: $('eggHazardTag'),
        obsValue: $('eggObsValue'), obsUnit: $('eggObsUnit'), obsLabel: $('eggObsLabel'), obsBar: $('eggObsBar'), obsNote: $('eggObsNote'),
        microTitle: $('eggMicroTitle'), microToggle: $('eggMicroToggle'), microCanvas: $('eggMicroCanvas'),
        checkStatus: $('eggCheckStatus'), checkCard: $('eggCheckCard'), checkTitle: $('eggCheckTitle'),
        checkPrompt: $('eggCheckPrompt'), checkOptions: $('eggCheckOptions'), checkFeedback: $('eggCheckFeedback'),
        checkTimer: $('eggCheckTimer'), checkClose: $('eggCheckClose'), achieveStrip: $('eggAchieveStrip'),
        report: $('eggReport'), reportTitle: $('eggReportTitle'), reportMeta: $('eggReportMeta'),
        reportTable: $('eggReportTable'), reportBody: $('eggReportBody'), reportClose: $('eggReportClose'),
        reportExport: $('eggReportExport'), reportCopy: $('eggReportCopy'), reportBtn: $('eggReportBtn')
      };
      this.canvas = this.dom.canvas;
      // 性能档位（与立体书共用 X.DATA.renderProfile）：手机/低端设备降低像素比、关闭抗锯齿与软阴影，
      // 静止待机时降帧，避免蛋仔实验室持续满帧渲染导致发烫掉帧。
      var profile = (X.DATA && X.DATA.renderProfile) || { level: 'high' };
      this.profile = profile; this.lowPower = profile.level === 'low'; this.midPower = profile.level === 'mid';
      this._activeGap = this.lowPower ? 40 : (this.midPower ? 33 : 0);
      this._idleGap = this.lowPower ? 100 : (this.midPower ? 66 : 42);
      this._lastRenderAt = 0;
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: !this.lowPower && !this.midPower,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: !this.lowPower && !this.midPower
      });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.lowPower ? 1 : (this.midPower ? 1.5 : 2)));
      this.renderer.outputEncoding = THREE.sRGBEncoding;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.02;
      this.renderer.shadowMap.enabled = !this.lowPower;
      this.renderer.shadowMap.type = this.midPower ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(0xdcece6);
      this.camera = new THREE.PerspectiveCamera(44, 1, 0.1, 80);
      this.camLook = new THREE.Vector3(0, 1.05, -1.0);
      this.raycaster = new THREE.Raycaster();
      this.buildScene();
      this.buildEgg();
      // loadScene 会调用 resetExperiment 清除断点，先留存再恢复
      var savedSession = (this.v2.session || {})[this.currentScene().id];
      this.loadScene(0);
      this.bindDom();
      if (savedSession) {
        this.v2.session = this.v2.session || {};
        this.v2.session[this.currentScene().id] = savedSession;
        this.restoreSession();
      }
      this.resize();
      window.addEventListener('resize', this._resize);
      this.lastT = performance.now();
    }

    buildScene() {
      var scene = this.scene;
      scene.add(new THREE.HemisphereLight(0xfff9ee, 0x6f8a80, 0.44));
      var key = new THREE.DirectionalLight(0xfff2df, 0.92); key.position.set(3.8, 7.5, 6.2); key.castShadow = !this.lowPower;
      var shadowSize = this.lowPower || this.midPower ? 512 : 1024;
      key.shadow.mapSize.set(shadowSize, shadowSize); key.shadow.camera.left = -6; key.shadow.camera.right = 6; key.shadow.camera.top = 6; key.shadow.camera.bottom = -6;
      key.shadow.camera.near = 1; key.shadow.camera.far = 25; key.shadow.bias = -0.0005; key.shadow.normalBias = 0.02; scene.add(key);
      var fill = new THREE.DirectionalLight(0xd9ecff, 0.26); fill.position.set(-4, 4, 3); scene.add(fill);
      this.themeLight = new THREE.DirectionalLight(0x3aa7de, 0.32); this.themeLight.position.set(-2.4, 4.0, -2.8); scene.add(this.themeLight);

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
      var wall = new THREE.Mesh(new THREE.PlaneGeometry(18, 6.2), new THREE.MeshStandardMaterial({ roughness: 0.95 }));
      wall.position.set(0, 3.1, -3.35); wall.receiveShadow = true; scene.add(wall);
      this.wall = wall;
      this.sign = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 0.975), new THREE.MeshBasicMaterial({ transparent: true }));
      this.sign.position.set(0, 3.72, -3.31); scene.add(this.sign);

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
      var pot = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.15, 0.26, 20), std(0xd8865f, { roughness: 0.7 }));
      pot.position.set(2.95, BENCH_TOP + 0.13, -2.35); pot.castShadow = true; bench.add(pot);
      var leafMat = std(0x3d8c67, { roughness: 0.7 });
      [[0, 0.48, 0], [-0.12, 0.56, 0.05], [0.13, 0.54, -0.03], [0.03, 0.68, 0.02]].forEach(function (p) {
        var leaf = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 12), leafMat); leaf.scale.set(1, 1.25, 0.8); leaf.position.set(2.95 + p[0], BENCH_TOP + p[1], -2.35 + p[2]); leaf.castShadow = true; bench.add(leaf);
      });
      this.buildLabEnvironment();
    }

    // ---------- 实验室环境建模强化：通风橱 / 试剂架 / 铁架台 / 洗眼器 / 天平 ----------
    buildLabEnvironment() {
      var env = new THREE.Group(); this.scene.add(env);
      var metal = std(0x8fa39d, { metalness: 0.62, roughness: 0.34 });
      var darkMetal = std(0x3d514d, { metalness: 0.5, roughness: 0.42 });
      var glassPane = new THREE.MeshPhongMaterial({ color: 0xd9f1f4, transparent: true, opacity: 0.16, shininess: 160, depthWrite: false, side: THREE.DoubleSide });
      // 通风橱：立柱 + 顶罩 + 排风管 + 下沿玻璃移门 + 照明灯带
      var hood = new THREE.Group(); hood.position.set(0, 0, -3.18); env.add(hood);
      [-2.45, 2.45].forEach(function (x) {
        var post = new THREE.Mesh(new THREE.BoxGeometry(0.09, 4.5, 0.10), metal); post.position.set(x, 2.25, 0); hood.add(post);
      });
      var canopy = new THREE.Mesh(new THREE.BoxGeometry(5.05, 0.48, 0.42), std(0x275f57, { roughness: 0.55 }));
      canopy.position.set(0, 4.42, 0.14); hood.add(canopy);
      var duct = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.6, 16), metal);
      duct.position.set(0, 5.35, 0.14); hood.add(duct);
      var sash = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 1.15), glassPane);
      sash.position.set(0, 3.72, 0.16); hood.add(sash);
      var sashHandle = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.045, 0.04), metal);
      sashHandle.position.set(0, 3.15, 0.18); hood.add(sashHandle);
      var hoodLight = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.035, 0.06), new THREE.MeshBasicMaterial({ color: 0xfff4d6 }));
      hoodLight.position.set(0, 4.16, 0.30); hood.add(hoodLight);
      // 试剂架与带标签的试剂瓶（随主题色点缀，装饰不参与拾取）
      var shelf = new THREE.Group(); env.add(shelf);
      [-1, 1].forEach(function (side) {
        var board = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.05, 0.32), std(0xd5cbb4, { roughness: 0.75 }));
        board.position.set(side * 3.35, 1.78, -3.02); shelf.add(board);
        var brackets = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.04, 0.04), darkMetal);
        brackets.position.set(side * 3.35, 1.66, -3.14); shelf.add(brackets);
        var labels = side < 0 ? ['HCl', 'NaOH', 'H₂SO₄', 'I₂'] : ['CCl₄', 'CuSO₄', 'NaCl', 'KMnO₄'];
        var cols = [0x9bd7ee, 0x59c2eb, 0xf3df9b, 0x8a5cc9];
        var n = this.lowPower ? 3 : 4;
        for (var k = 0; k < n; k++) {
          var bx = side * 3.35 - 0.54 + k * 0.36;
          var bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.32, 12), glassMat());
          bottle.position.set(bx, 1.97, -3.0); shelf.add(bottle);
          var liq = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.078, 0.14, 12), liquidMat(cols[k], 0.72));
          liq.position.set(bx, 1.90, -3.0); shelf.add(liq);
          var cap = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.05, 10), darkMetal);
          cap.position.set(bx, 2.15, -3.0); shelf.add(cap);
          if (!this.lowPower) {
            var lb = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.085), new THREE.MeshBasicMaterial({ map: tagTex(labels[k], '#f7f2e3', '#173f39'), transparent: true }));
            lb.position.set(bx, 1.98, -2.89); shelf.add(lb);
          }
        }
      }, this);
      // 铁架台与十字夹（实验台左后方）
      var stand = new THREE.Group(); stand.position.set(-3.05, BENCH_TOP, -2.35); env.add(stand);
      var sBase = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.32), darkMetal); sBase.position.y = 0.025; stand.add(sBase);
      var sPole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.15, 10), metal); sPole.position.y = 0.60; stand.add(sPole);
      var boss = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.09, 0.08), darkMetal); boss.position.set(0.05, 0.88, 0); stand.add(boss);
      var clamp = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.012, 8, 22, Math.PI * 1.45), metal);
      clamp.position.set(0.22, 0.88, 0); clamp.rotation.z = 0.3; stand.add(clamp);
      // 水槽与洗眼器（实验台右侧）
      var sink = new THREE.Group(); sink.position.set(3.25, BENCH_TOP, -1.92); env.add(sink);
      var basin = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.18, 0.48), std(0xb9c9c4, { metalness: 0.65, roughness: 0.3 }));
      basin.position.y = 0.09; sink.add(basin);
      var water = new THREE.Mesh(new THREE.PlaneGeometry(0.50, 0.38), liquidMat(0x7ec7e0, 0.62));
      water.rotation.x = -Math.PI / 2; water.position.y = 0.182; sink.add(water);
      var faucet = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.016, 8, 18, Math.PI), metal);
      faucet.position.set(0, 0.30, -0.18); sink.add(faucet);
      var eyewash = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.22, 12), std(0x56c4a4, { roughness: 0.45 }));
      eyewash.position.set(-0.38, 0.11, -0.05); sink.add(eyewash);
      // 电子天平（带数字屏）
      var balance = new THREE.Group(); balance.position.set(-3.15, BENCH_TOP, -1.72); env.add(balance);
      var bBody = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.10, 0.38), std(0xe9ece6, { roughness: 0.5 }));
      bBody.position.y = 0.05; balance.add(bBody);
      var bPan = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.16, 0.025, 20), metal);
      bPan.position.set(0, 0.115, -0.04); balance.add(bPan);
      var bScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.09), new THREE.MeshBasicMaterial({ map: canvasTex(256, 100, function (g, w, h) {
        g.fillStyle = '#173a34'; rr(g, 2, 2, w - 4, h - 4, 8); g.fill();
        g.fillStyle = '#8cf0c0'; g.font = '700 54px Consolas,monospace'; g.textAlign = 'right';
        g.fillText('0.00 g', w - 18, 68);
      }) }));
      bScreen.position.set(0, 0.055, 0.192); balance.add(bScreen);
      // 灭火器（安全规范提示）
      var ext = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.42, 14), std(0xc94536, { roughness: 0.45 }));
      ext.position.set(3.55, 0.21, -2.95); env.add(ext);
      var extTop = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.08, 12), darkMetal);
      extTop.position.set(3.55, 0.46, -2.95); env.add(extTop);
      this.labEnv = env;
    }

    updateSign(scene) {
      var accent = '#' + ('000000' + accentHex(scene, 0x3aa7de).toString(16)).slice(-6);
      var tex = canvasTex(1024, 192, function (g, w, h) {
        g.clearRect(0, 0, w, h);
        rr(g, 6, 6, w - 12, h - 12, 34);
        var bg = g.createLinearGradient(0, 0, w, h);
        bg.addColorStop(0, '#123f3a'); bg.addColorStop(0.6, '#17554c'); bg.addColorStop(1, '#0f3b36');
        g.fillStyle = bg; g.fill();
        g.strokeStyle = accent; g.lineWidth = 7; g.stroke();
        g.fillStyle = accent;
        [28, w - 28].forEach(function (x) { g.beginPath(); g.arc(x, h / 2, 6, 0, 6.283); g.fill(); });
        var title = (scene.icon || '🧪') + '  蛋仔实验室  ·  ' + scene.name;
        var fs = title.length > 20 ? 40 : (title.length > 16 ? 47 : 56);
        g.fillStyle = '#fff9ec'; g.font = '700 ' + fs + 'px "Microsoft YaHei","PingFang SC",sans-serif';
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(title, w / 2, 72);
        g.font = '600 23px "Microsoft YaHei","PingFang SC",sans-serif'; g.fillStyle = accent;
        g.fillText(scene.category + '  ·  ' + scene.level + '  ·  ' + scene.steps.length + ' 步操作', w / 2, 138);
      });
      if (this.sign.material.map) this.sign.material.map.dispose();
      this.sign.material.map = tex; this.sign.material.needsUpdate = true;
    }

    // 背景墙海报随实验主题变化：分类图案 + 器材简笔 + 主题色卡
    updateWall(scene) {
      if (!this.wall) return;
      var hex = accentHex(scene, 0x3aa7de);
      var col = '#' + ('000000' + hex.toString(16)).slice(-6);
      var id = scene.id || '';
      var motif = id === 'galvanic' ? 'cell' : (id === 'chromatography' ? 'bands' :
        (id === 'sublimation' ? 'vapor' : (id === 'gas-prep' ? 'gas' : (id === 'flame-test' ? 'flame' :
          (id === 'titration' ? 'drop' : (id === 'filtration' || id === 'separatory' || id === 'crystallization' ? 'funnel' : 'still'))))));
      var tex = canvasTex(1024, 512, function (g, w, h) {
        var bg = g.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, '#f2f7f1'); bg.addColorStop(1, '#c9dfd4');
        g.fillStyle = bg; g.fillRect(0, 0, w, h);
        g.strokeStyle = col; g.globalAlpha = 0.10; g.lineWidth = 2;
        for (var i = 0; i <= w; i += 48) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); }
        for (var j = 0; j <= h; j += 48) { g.beginPath(); g.moveTo(0, j); g.lineTo(w, j); g.stroke(); }
        g.globalAlpha = 1;
        [80, 360, 640].forEach(function (x, idx) {
          rr(g, x, 72, 210, 260, 22);
          g.fillStyle = 'rgba(255,255,255,0.72)'; g.fill();
          g.strokeStyle = col; g.globalAlpha = idx === 0 ? 0.45 : 0.22; g.lineWidth = idx === 0 ? 5 : 3; g.stroke();
          g.globalAlpha = 1;
          var cx = x + 105, cy = 200;
          g.strokeStyle = col; g.fillStyle = col; g.lineWidth = 6; g.lineCap = 'round';
          if (motif === 'cell' || motif === 'still' || motif === 'drop' || motif === 'funnel' || motif === 'gas') {
            // 烧杯/烧瓶 + 液线 + 器材轮廓
            g.beginPath(); g.moveTo(cx - 46, cy - 42); g.lineTo(cx - 46, cy + 52); g.quadraticCurveTo(cx - 46, cy + 70, cx - 28, cy + 70);
            g.lineTo(cx + 28, cy + 70); g.quadraticCurveTo(cx + 46, cy + 70, cx + 46, cy + 52); g.lineTo(cx + 46, cy - 42); g.stroke();
            g.globalAlpha = 0.35; g.beginPath(); g.arc(cx, cy + 22, 39, 0, Math.PI); g.fill(); g.globalAlpha = 1;
            if (motif === 'cell') {
              g.beginPath(); g.moveTo(cx - 18, cy - 66); g.lineTo(cx - 18, cy + 42); g.moveTo(cx + 18, cy - 66); g.lineTo(cx + 18, cy + 42); g.stroke();
              g.beginPath(); g.moveTo(cx + 4, cy - 78); g.lineTo(cx - 6, cy - 52); g.lineTo(cx + 6, cy - 52); g.lineTo(cx - 4, cy - 26); g.stroke();
            } else if (motif === 'still' || motif === 'funnel') {
              g.beginPath(); g.moveTo(cx, cy - 70); g.lineTo(cx + 30, cy - 40); g.stroke();
              g.beginPath(); g.moveTo(cx + 30, cy - 40); g.lineTo(cx + 62, cy - 40); g.lineTo(cx + 62, cy + 20); g.stroke();
              g.beginPath(); g.arc(cx + 62, cy + 36, 6, 0, 6.283); g.fill();
            } else if (motif === 'drop') {
              g.beginPath(); g.moveTo(cx, cy - 78); g.lineTo(cx, cy - 26); g.stroke();
              g.beginPath(); g.arc(cx, cy - 12, 9, 0, 6.283); g.fill();
            } else {
              [0, 1, 2, 3].forEach(function (k) { g.beginPath(); g.arc(cx - 18 + k * 12, cy + 34 - (k % 2) * 16, 7, 0, 6.283); g.fill(); });
            }
          } else if (motif === 'bands') {
            rr(g, cx - 30, cy - 74, 60, 148, 8); g.lineWidth = 4; g.stroke();
            ['#e88a34', '#e6c84b', '#3b9b76', '#6db35c'].forEach(function (c, k) {
              g.fillStyle = c; g.fillRect(cx - 24, cy + 48 - k * 28, 48, 12);
            });
          } else if (motif === 'vapor') {
            [0, 1, 2, 3].forEach(function (k) {
              g.globalAlpha = 0.28 + k * 0.10;
              g.beginPath(); g.arc(cx - 24 + (k % 2) * 48, cy + 44 - k * 28, 14 + k * 4, 0, 6.283); g.fill();
            });
            g.globalAlpha = 1; g.beginPath(); g.moveTo(cx - 42, cy + 66); g.lineTo(cx + 42, cy + 66); g.stroke();
          } else {
            g.beginPath(); g.moveTo(cx, cy - 76); g.quadraticCurveTo(cx + 48, cy - 10, cx + 30, cy + 44);
            g.quadraticCurveTo(cx, cy + 74, cx - 30, cy + 44); g.quadraticCurveTo(cx - 48, cy - 10, cx, cy - 76); g.fill();
            g.fillStyle = 'rgba(255,248,224,0.85)';
            g.beginPath(); g.moveTo(cx, cy - 30); g.quadraticCurveTo(cx + 22, cy + 10, cx + 12, cy + 42);
            g.quadraticCurveTo(cx, cy + 56, cx - 12, cy + 42); g.quadraticCurveTo(cx - 22, cy + 10, cx, cy - 30); g.fill();
          }
          g.fillStyle = 'rgba(23,63,57,0.68)'; g.font = '700 19px "Microsoft YaHei",sans-serif'; g.textAlign = 'center';
          g.fillText(idx === 0 ? scene.category : (idx === 1 ? scene.level : scene.short), cx, 305);
        });
      });
      if (this.wall.material.map) this.wall.material.map.dispose();
      this.wall.material.map = tex; this.wall.material.needsUpdate = true;
    }

    buildEgg() {
      var g = new THREE.Group(); this.eggRoot = g; g.scale.setScalar(0.82); this.scene.add(g);
      var yellow = std(0xffc64b, { roughness: 0.55 });
      var white = std(0xf8f7f0, { roughness: 0.72 });
      var dark = std(0x26322f, { roughness: 0.35 });
      var body = new THREE.Mesh(new THREE.SphereGeometry(0.5, 32, 24), yellow);
      body.scale.set(1, 1.12, 0.95); body.position.y = 0.72; body.castShadow = true; g.add(body);
      var coat = new THREE.Mesh(new THREE.SphereGeometry(0.515, 32, 18, 0, Math.PI * 2, Math.PI * 0.52, Math.PI * 0.48), white);
      coat.scale.set(1, 1.12, 0.95); coat.position.y = 0.72; coat.castShadow = true; g.add(coat);
      [0.54, 0.42, 0.30].forEach(function (y) {
        var btn = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 10), std(0x1f7a70, { roughness: 0.4 }));
        btn.position.set(0, y, 0.492); g.add(btn);
      });
      var scarf = new THREE.Mesh(new THREE.TorusGeometry(0.452, 0.062, 12, 48), std(0x1b8a80, { roughness: 0.55 }));
      scarf.rotation.x = Math.PI / 2; scarf.position.y = 0.59; scarf.scale.z = 0.95; g.add(scarf);
      var scarfEnd = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.30, 0.06), std(0x16766d, { roughness: 0.55 }));
      scarfEnd.position.set(0.17, 0.46, 0.47); scarfEnd.rotation.z = -0.16; g.add(scarfEnd);
      var eyeMeshes = []; this.eyeMeshes = eyeMeshes;
      [-1, 1].forEach(function (s) {
        var eye = new THREE.Mesh(new THREE.SphereGeometry(0.085, 18, 14), dark);
        eye.scale.set(0.95, 1.25, 0.55); eye.position.set(s * 0.18, 0.85, 0.443); g.add(eye);
        var gl = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
        gl.position.set(s * 0.18 + 0.028, 0.885, 0.492); g.add(gl);
        eyeMeshes.push(eye, gl);
        var cheek = new THREE.Mesh(new THREE.SphereGeometry(0.085, 16, 10), new THREE.MeshBasicMaterial({ color: 0xffa09d }));
        cheek.scale.set(1, 0.55, 0.22); cheek.position.set(s * 0.325, 0.70, 0.428); g.add(cheek);
      });
      var smile = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.017, 8, 20, Math.PI), std(0x4b2b1e, { roughness: 0.5 }));
      smile.position.set(0, 0.685, 0.472); smile.rotation.z = Math.PI; g.add(smile);
      // 实验护目镜（真实实验安全装备）+ 胸前实验室徽章
      var goggleMat = new THREE.MeshPhongMaterial({ color: 0xcbeaf2, transparent: true, opacity: 0.36, shininess: 180, depthWrite: false });
      var goggleFrame = std(0x1b8a80, { roughness: 0.45 });
      [-1, 1].forEach(function (s) {
        var lens = new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 12), goggleMat);
        lens.scale.set(1.0, 0.78, 0.36); lens.position.set(s * 0.18, 0.87, 0.485); g.add(lens);
        var rimG = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.014, 8, 20), goggleFrame);
        rimG.scale.set(1, 0.78, 1); rimG.position.set(s * 0.18, 0.87, 0.49); g.add(rimG);
      });
      var strap = new THREE.Mesh(new THREE.TorusGeometry(0.485, 0.018, 8, 32), goggleFrame);
      strap.rotation.x = Math.PI / 2; strap.position.y = 0.87; g.add(strap);
      var badge = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.07, 0.012), std(0xf2b84a, { metalness: 0.5, roughness: 0.3 }));
      badge.position.set(0.24, 0.50, 0.47); g.add(badge);
      this.eggBadge = badge;
      var cap = new THREE.Mesh(new THREE.SphereGeometry(0.255, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2), white);
      cap.scale.set(1, 0.62, 0.95); cap.position.set(0.07, 1.235, -0.01); cap.rotation.z = -0.13; cap.castShadow = true; g.add(cap);
      var brim = new THREE.Mesh(new THREE.CylinderGeometry(0.275, 0.275, 0.035, 24), std(0x1b8a80, { roughness: 0.5 }));
      brim.scale.z = 0.95; brim.position.set(0.07, 1.245, -0.01); brim.rotation.z = -0.13; g.add(brim);
      var arms = []; this.arms = arms;
      [-1, 1].forEach(function (s) {
        var arm = new THREE.Group(); arm.position.set(s * 0.475, 0.73, 0.02);
        var a = new THREE.Mesh(new THREE.SphereGeometry(0.14, 18, 14), yellow);
        a.scale.set(0.9, 1.35, 0.85); a.position.y = -0.10; a.castShadow = true; arm.add(a);
        var hand = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), yellow); hand.position.y = -0.25; hand.castShadow = true; arm.add(hand);
        arm.rotation.z = s * 0.1; g.add(arm); g.userData['arm' + s] = arm; arms.push(arm);
      });
      [-1, 1].forEach(function (s) {
        var foot = new THREE.Mesh(new THREE.SphereGeometry(0.145, 18, 12), std(0xe89244, { roughness: 0.6 }));
        foot.scale.set(1, 0.56, 1.38); foot.position.set(s * 0.225, 0.082, 0.09); foot.castShadow = true; g.add(foot);
      });
      // 头顶反馈气泡：操作成功打勾 / 顺序错误提醒
      function bubble(symbol, fill) {
        var tex = canvasTex(160, 160, function (c, w, h) {
          c.clearRect(0, 0, w, h);
          c.beginPath(); c.arc(80, 80, 66, 0, 6.283); c.fillStyle = fill; c.fill();
          c.lineWidth = 8; c.strokeStyle = '#fff8e8'; c.stroke();
          c.fillStyle = '#fffdf5'; c.font = '800 92px "Microsoft YaHei",sans-serif';
          c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(symbol, 80, 86);
        });
        var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false }));
        sp.position.set(0, 1.52, 0); sp.scale.setScalar(0.01); sp.visible = false; sp.renderOrder = 45;
        g.add(sp); return sp;
      }
      this.bubbleOk = bubble('✓', '#2da883');
      this.bubbleWarn = bubble('!', '#dc6a42');
      // 实验完成时的金色星点爆发
      var stars = new THREE.Group(); stars.visible = false; g.add(stars); this.eggStars = stars;
      for (var k = 0; k < 8; k++) {
        var star = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), new THREE.MeshBasicMaterial({ color: k % 2 ? 0xffe08a : 0xffb648, transparent: true, opacity: 0.95 }));
        stars.add(star);
      }
    }

    makeStationLabel(index) {
      var st = this.currentScene().stations[index];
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

    // ---------- 按当前场景构建站点与主装置 ----------
    loadScene(index) {
      index = clamp(index | 0, 0, this.scenes.length - 1);
      this.sceneIndex = index;
      this.setHoverStation(-1);
      this.steps = this.currentScene().steps;
      if (!this.inited) return;
      if (this.sceneGroup) {
        this.scene.remove(this.sceneGroup);
        X.Chem.disposeObject(this.sceneGroup);
        this.sceneGroup = null;
      }
      var sc = this.currentScene();
      var accent = accentHex(sc, 0x3aa7de);
      this.scene.background = new THREE.Color(accent).lerp(new THREE.Color(0xf0f6f0), 0.84);
      if (this.themeLight) this.themeLight.color.setHex(accent);
      if (this.dom.shell) this.dom.shell.style.setProperty('--egg-accent', sc.accent || '#3aa7de');
      var grp = new THREE.Group(); this.sceneGroup = grp; this.scene.add(grp);
      this.updateSign(sc);
      this.updateWall(sc);
      if (this.dom.sceneName) this.dom.sceneName.textContent = sc.name + ' · 3D 角色任务';
      if (this.dom.sceneIcon) this.dom.sceneIcon.textContent = sc.icon || '🧪';
      if (this.dom.sceneTag) this.dom.sceneTag.textContent = sc.category + ' · ' + sc.level;
      // 实验台前缘主题灯带
      var strip = new THREE.Mesh(new THREE.BoxGeometry(6.48, 0.028, 0.028), new THREE.MeshBasicMaterial({ color: accent }));
      strip.position.set(0, 0.695, -1.045); grp.add(strip);

      var floorGlowTex = canvasTex(128, 128, function (g) {
        var gr = g.createRadialGradient(64, 64, 4, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,0.85)'); gr.addColorStop(0.55, 'rgba(255,255,255,0.3)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
      });
      var beamTex = canvasTex(64, 128, function (g, w, h) {
        var gr = g.createLinearGradient(0, 0, 0, h);
        gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.5)');
        gr.addColorStop(0.78, 'rgba(255,255,255,0.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr; g.fillRect(0, 0, w, h);
      });
      var backGlowTex = canvasTex(128, 128, function (g) {
        var gr = g.createRadialGradient(64, 64, 4, 64, 64, 64);
        gr.addColorStop(0, 'rgba(255,255,255,0.92)'); gr.addColorStop(0.52, 'rgba(255,255,255,0.42)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
      });
      var xs = stationXs(sc.stations.length);
      var self = this;
      this.bottle = null;
      this.stations = [];
      sc.stations.forEach(function (st, i) {
        var sgrp = new THREE.Group(); grp.add(sgrp);
        var x = xs[i];
        var ringMat = new THREE.MeshBasicMaterial({ color: st.color, transparent: true, opacity: 0.95, depthWrite: false });
        var ring = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.04, 10, 56), ringMat);
        ring.rotation.x = Math.PI / 2; ring.position.set(x, 0.035, ZONE_Z); ring.renderOrder = 6; sgrp.add(ring);
        var floorDisc = new THREE.Mesh(new THREE.CircleGeometry(0.72, 40), new THREE.MeshBasicMaterial({ map: floorGlowTex, color: st.color, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false }));
        floorDisc.rotation.x = -Math.PI / 2; floorDisc.position.set(x, 0.024, ZONE_Z); floorDisc.renderOrder = 5; sgrp.add(floorDisc);
        var pick = new THREE.Mesh(new THREE.CircleGeometry(0.72, 32), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.001, depthWrite: false }));
        pick.rotation.x = -Math.PI / 2; pick.position.set(x, 0.04, ZONE_Z); pick.userData.stationIndex = i; sgrp.add(pick);
        var hits = [pick, ring];
        var prop = makeStationProp(st); prop.position.set(x, BENCH_TOP, -1.80); sgrp.add(prop);
        if (sc.id === 'galvanic' && i === 0) self.bottle = prop;
        prop.traverse(function (o) { if (o.isMesh) { o.userData.stationIndex = i; hits.push(o); } });
        var sp = self.makeStationLabel(i); sp.position.set(x, i % 2 === 0 ? 2.04 : 1.72, -1.84); sp.userData.stationIndex = i; sgrp.add(sp);
        var arrow = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.34, 20), new THREE.MeshBasicMaterial({ color: 0xffb23f }));
        arrow.rotation.x = Math.PI; arrow.position.set(x, 2.42, -1.84); arrow.visible = false; arrow.renderOrder = 20; sgrp.add(arrow);
        // 地面渐隐光幕 + 器材柔光背晕：把「地面光圈 ↔ 台面道具 ↔ 编号标签」串成一条柔和动线
        var beam = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.62),
          new THREE.MeshBasicMaterial({ map: beamTex, color: st.color, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide }));
        beam.position.set(x, 0.32, ZONE_Z); beam.renderOrder = 4; sgrp.add(beam);
        var backGlow = new THREE.Mesh(new THREE.PlaneGeometry(1.02, 1.02),
          new THREE.MeshBasicMaterial({ map: backGlowTex, color: st.color, transparent: true, opacity: 0.34, depthWrite: false }));
        backGlow.position.set(x, BENCH_TOP + 0.34, -2.10); backGlow.renderOrder = 3; sgrp.add(backGlow);
        // 装饰性光效不参与射线拾取，避免遮挡后方道具与地面光圈
        beam.raycast = noopRay; backGlow.raycast = noopRay; arrow.raycast = noopRay;
        self.stations.push({ index: i, def: st, x: x, group: sgrp, prop: prop, baseScale: prop.scale.x, ring: ring, ringMat: ringMat, floorDisc: floorDisc, arrow: arrow, label: sp, beam: beam, backGlow: backGlow, hits: hits, zone: new THREE.Vector3(x, 0, ZONE_Z) });
      });

      var trayBase = new THREE.Mesh(new THREE.CylinderGeometry(0.94, 0.99, 0.04, 48), std(0x245e56, { roughness: 0.5 }));
      trayBase.position.set(0, BENCH_TOP + 0.02, -1.86); trayBase.receiveShadow = true; grp.add(trayBase);
      var tray = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.90, 0.036, 48), std(0xf5eedc, { roughness: 0.65 }));
      tray.position.set(0, BENCH_TOP + 0.055, -1.86); tray.receiveShadow = true; grp.add(tray);
      var trayRing = new THREE.Mesh(new THREE.TorusGeometry(0.90, 0.014, 8, 48), std(accent, { metalness: 0.5, roughness: 0.3, emissive: accent, emissiveIntensity: 0.2 }));
      trayRing.rotation.x = Math.PI / 2; trayRing.position.set(0, BENCH_TOP + 0.055, -1.86); grp.add(trayRing);

      var built = null;
      if (sc.apparatus && X.ChemApparatus && X.ChemApparatus.builders[sc.apparatus]) {
        built = X.Chem.buildRaw(sc.apparatus);
        if (built.api && built.api.reset) built.api.reset();
        built.group.position.set(0, BENCH_TOP + 0.075, -1.86);
        built.group.scale.setScalar(sc.apparatus === 'galvanic' ? 1.10 : 1.06);
        grp.add(built.group);
      } else if (sc.custom) {
        built = buildCustomApparatus(sc.custom);
        built.group.position.set(0, BENCH_TOP + 0.075, -1.86);
        built.group.scale.setScalar(1.05);
        grp.add(built.group);
      }
      this.activeApparatus = built;
      this.galv = (sc.apparatus === 'galvanic') ? built : null;
      if (this.galv) {
        var p = this.galv.parts;
        p.liquid.visible = false; p.zinc.visible = false; p.copper.visible = false; p.wireGroup.visible = false;
        (p.bubbles || []).forEach(function (b) { b.visible = false; });
      }
      this.fx = buildFxLayer(); grp.add(this.fx.group);
      this.showcase = buildShowcase(sc);
      this.showcase.group.position.set(0, BENCH_TOP + 1.68, -1.86);
      this.showcase.group.visible = false; this.showcaseT = 0; grp.add(this.showcase.group);
      // 沉淀 / 浑浊粒子云：由实验步骤驱动显现（石灰水浑浊、晶体析出等）
      var precip = new THREE.Group(); precip.visible = false; precip.position.set(0, BENCH_TOP + 0.18, -1.86);
      for (var q = 0; q < 14; q++) {
        var dot = new THREE.Mesh(new THREE.DodecahedronGeometry(0.018 + (q % 3) * 0.006, 0),
          new THREE.MeshBasicMaterial({ color: 0xf4f1e4, transparent: true, opacity: 0.82 }));
        dot.position.set(Math.cos(q * 2.4) * (0.08 + (q % 4) * 0.035), (q % 5) * 0.045, Math.sin(q * 1.9) * (0.07 + (q % 3) * 0.03));
        precip.add(dot);
      }
      this.precipitate = precip; grp.add(precip);
      // 仪器特写标注锚点（围绕中央装置）
      this.callouts = (sc.inspect || []).map(function (item, idx) {
        var ang = (-0.9 + idx * 0.6);
        return { name: item.name, text: item.text,
          pos: new THREE.Vector3(Math.sin(ang) * 0.62, BENCH_TOP + 0.30 + (idx % 2) * 0.32, -1.86 + Math.cos(ang) * 0.28) };
      });
      this.resetExperiment();
      if (this.dom.catalogGrid) this.renderCatalog();
    }

    applyInitialVisibility() {
      var sc = this.currentScene();
      this.state.apparatusActive = false;
      if (this.galv) {
        var g = this.galv;
        g.api.reset();
        g.parts.liquid.visible = false; g.parts.liquid.scale.y = 1; g.parts.liquid.position.y = 0.315;
        g.parts.zinc.visible = false; g.parts.copper.visible = false; g.parts.wireGroup.visible = false;
        g.parts.wireGroup.scale.set(1, 1, 1);
        g.parts.zinc.rotation.set(0, 0, 0); g.parts.copper.rotation.set(0, 0, 0);
        g.parts.zinc.position.set(-0.27, 0.41, 0); g.parts.copper.position.set(0.28, 0.41, 0);
        (g.parts.bubbles || []).forEach(function (b) { b.visible = false; });
      } else if (this.activeApparatus) {
        var built = this.activeApparatus;
        if (built.api && built.api.reset) built.api.reset();
        var dyn = DYNAMIC_PARTS[sc.apparatus] || [];
        dyn.forEach(function (k) { if (built.parts && built.parts[k]) built.parts[k].visible = false; });
      }
      if (this.stations) {
        this.stations.forEach(function (st) {
          var u = st.prop.userData;
          st.prop.rotation.set(0, 0, st.def.prop === 'shake' ? 0.18 : 0);
          st.prop.position.y = BENCH_TOP;
          if (u.fire) u.fire.visible = false;
          if (u.bands) u.bands.forEach(function (b) { b.visible = false; });
          if (u.lever) u.lever.rotation.z = -0.38;
          if (u.liquid) {
            if (u.baseLiquid === undefined) u.baseLiquid = u.liquid.material.color.getHex();
            u.liquid.material.color.setHex(u.baseLiquid);
            u.liquid.scale.y = 1;
          }
          if (u.cluster) u.cluster.forEach(function (c) { c.scale.setScalar(1); });
        });
      }
      if (this.activeApparatus && this.activeApparatus.parts) {
        var parts = this.activeApparatus.parts;
        if (parts.mist) parts.mist.visible = false;
        if (parts.flame && parts.flame.material && parts.flame.material.color) parts.flame.material.color.setHex(0xffa63a);
        if (parts.crystals && sc.custom === 'flame-test') parts.crystals.visible = false;
      }
      this.state.acting = false; this.state.bubbleTimer = 0; this.state.starTimer = 0;
      if (this.showcase) { this.showcase.group.visible = false; this.showcase.group.scale.setScalar(0.01); this.showcaseT = 0; }
      if (this.bubbleOk) this.bubbleOk.visible = false;
      if (this.bubbleWarn) this.bubbleWarn.visible = false;
      if (this.eggStars) this.eggStars.visible = false;
      if (this.precipitate) this.precipitate.visible = false;
      if (this.fx) this.fx.hideAll();
      if (this.bottle) this.bottle.rotation.z = 0;
    }

    // ---------- DOM / 输入 ----------
    updateMuteUI() {
      if (!this.dom.muteBtn) return;
      this.dom.muteBtn.innerHTML = EggAudio.muted ? '🔇 <span class="egg-mute-txt">静音</span>' : '🔊 <span class="egg-mute-txt">音效</span>';
      this.dom.muteBtn.classList.toggle('muted', EggAudio.muted);
    }
    bindDom() {
      var self = this;
      this.updateMuteUI();
      this.updateModeUI();
      if (this.dom.modePractice) this.dom.modePractice.addEventListener('click', function () { self.setMode('practice'); });
      if (this.dom.modeExam) this.dom.modeExam.addEventListener('click', function () { self.setMode('exam'); });
      if (this.dom.inspectBtn) this.dom.inspectBtn.addEventListener('click', function () { self.toggleInspect(!self.state.inspect); });
      if (this.dom.inspectExit) this.dom.inspectExit.addEventListener('click', function () { self.toggleInspect(false); });
      if (this.dom.inspectLabels) this.dom.inspectLabels.addEventListener('click', function (e) {
        var b = e.target.closest('[data-callout]'); if (!b) return;
        var c = self.callouts && self.callouts[Number(b.getAttribute('data-callout'))];
        if (c) self.showToast(c.name + '：' + c.text, 'info');
      });
      if (this.dom.insToggle) this.dom.insToggle.addEventListener('click', function () {
        var el = self.dom.instrument, on = !el.classList.contains('expanded');
        el.classList.toggle('expanded', on); self.dom.insToggle.setAttribute('aria-expanded', on ? 'true' : 'false');
        self.dom.insToggle.textContent = on ? '收起' : '展开';
      });
      if (this.dom.microToggle) this.dom.microToggle.addEventListener('click', function () {
        var el = self.dom.instrument, off = !el.classList.contains('micro-off');
        el.classList.toggle('micro-off', off); self.dom.microToggle.setAttribute('aria-pressed', off ? 'false' : 'true');
        self.dom.microToggle.textContent = off ? '展开' : '收起';
      });
      if (this.dom.checkClose) this.dom.checkClose.addEventListener('click', function () { self.hideCheckCard(); });
      if (this.dom.reportBtn) this.dom.reportBtn.addEventListener('click', function () { self.showReport(); });
      if (this.dom.reportClose) this.dom.reportClose.addEventListener('click', function () { self.closeReport(); });
      if (this.dom.reportExport) this.dom.reportExport.addEventListener('click', function () { self.exportReport(); });
      if (this.dom.reportCopy) this.dom.reportCopy.addEventListener('click', function () { self.copyReport(); });
      if (this.dom.muteBtn) this.dom.muteBtn.addEventListener('click', function () {
        EggAudio.toggle(); self.updateMuteUI(); if (!EggAudio.muted) EggAudio.play('click');
      });
      this.dom.guideBtn.addEventListener('click', function () { self.guideToCorrect(); });
      this.dom.recordBtn.addEventListener('click', function () { if (self.state.recording) self.stopRecording(true); else self.startRecording(); });
      this.dom.closeBtn.addEventListener('click', function () { self.close(); });
      this.dom.retryBtn.addEventListener('click', function () { self.resetExperiment(); });
      this.dom.successClose.addEventListener('click', function () { self.close(); });
      this.dom.actBtn.addEventListener('click', function () { self.interactNearest(); });
      if (this.dom.nextBtn) this.dom.nextBtn.addEventListener('click', function () {
        var next = (self.sceneIndex + 1) % self.scenes.length;
        self.selectScene(next);
      });
      if (this.dom.catalogBtn) this.dom.catalogBtn.addEventListener('click', function () { self.openCatalog(); });
      if (this.dom.catalogClose) this.dom.catalogClose.addEventListener('click', function () { self.closeCatalog(); });
      if (this.dom.catalog) this.dom.catalog.addEventListener('click', function (e) {
        if (e.target === self.dom.catalog) self.closeCatalog();
      });
      if (this.dom.catalogCats) this.dom.catalogCats.addEventListener('click', function (e) {
        var b = e.target.closest('[data-cat]'); if (!b) return;
        self.catalogCategory = b.getAttribute('data-cat'); self.renderCatalog();
      });
      if (this.dom.catalogGrid) this.dom.catalogGrid.addEventListener('click', function (e) {
        var b = e.target.closest('[data-scene]'); if (!b) return;
        self.selectScene(Number(b.getAttribute('data-scene')));
      });
      var btns = this.dom.dPad.querySelectorAll('[data-key]');
      Array.prototype.forEach.call(btns, function (b) {
        var k = b.getAttribute('data-key');
        var down = function (e) { e.preventDefault(); self.keys[k] = true; b.classList.add('pressed'); };
        var up = function (e) { if (e) e.preventDefault(); self.keys[k] = false; b.classList.remove('pressed'); };
        b.addEventListener('pointerdown', down); b.addEventListener('pointerup', up); b.addEventListener('pointerleave', up); b.addEventListener('pointercancel', up);
      });
      this.canvas.addEventListener('pointerdown', function (e) {
        if (!self.openState || self.state.busy) return;
        if (self.state.inspect) { self._dragInspect = { x: e.clientX, y: e.clientY }; return; }
        var r = self.canvas.getBoundingClientRect();
        var nx = ((e.clientX - r.left) / r.width) * 2 - 1, ny = -((e.clientY - r.top) / r.height) * 2 + 1;
        self.raycaster.setFromCamera({ x: nx, y: ny }, self.camera);
        var groups = self.stations.map(function (s) { return s.group; });
        var hits = self.raycaster.intersectObjects(groups, true);
        for (var i = 0; i < hits.length; i++) {
          var idx = hits[i].object.userData.stationIndex;
          if (idx !== undefined) { self.goToStation(idx, true); break; }
        }
      });
      // 鼠标悬停站点：高亮 + 名称提示
      this.canvas.addEventListener('pointermove', function (e) {
        if (!self.openState) return;
        if (self.state.inspect && self._dragInspect) {
          var dxI = e.clientX - self._dragInspect.x;
          self.state.inspectAngle = clamp(self.state.inspectAngle - dxI * 0.008, -1.15, 1.15);
          self._dragInspect = { x: e.clientX, y: e.clientY };
          return;
        }
        self._hoverXY = { x: e.clientX, y: e.clientY };
        if (self._hoverRaf) return;
        self._hoverRaf = requestAnimationFrame(function () { self._hoverRaf = 0; self.updateHover(); });
      });
      var endInspectDrag = function () { self._dragInspect = null; };
      this.canvas.addEventListener('pointerup', endInspectDrag);
      this.canvas.addEventListener('pointercancel', endInspectDrag);
      this.canvas.addEventListener('pointerleave', function () { endInspectDrag(); self._hoverXY = null; self.setHoverStation(-1); });
      this.canvas.addEventListener('wheel', function (e) {
        if (!self.openState || !self.state.inspect) return;
        e.preventDefault();
        self.state.inspectDist = clamp(self.state.inspectDist + Math.sign(e.deltaY) * 0.18, 1.6, 4.2);
      }, { passive: false });
      this._keydown = function (e) {
        if (!self.openState) return;
        var code = e.code || e.key;
        if (code === 'Escape' && self.dom.catalog && !self.dom.catalog.classList.contains('hidden')) { self.closeCatalog(); e.preventDefault(); return; }
        if (self.dom.catalog && !self.dom.catalog.classList.contains('hidden')) return;
        var map = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right' };
        if (map[code]) { self.keys[map[code]] = true; e.preventDefault(); }
        if (code === 'KeyE' || code === 'Space' || code === 'Enter') { self.interactNearest(); e.preventDefault(); }
        // 数字键 1-4：快速前往对应实验台
        var digit = /^(Digit|Numpad)([1-4])$/.exec(code) || (/^[1-4]$/.test(code) ? [code, '', code] : null);
        if (digit) { self.goToStation(Number(digit[2]) - 1, true); e.preventDefault(); }
      };
      this._keyup = function (e) { var map = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right' }; var k = map[e.code || e.key]; if (k) self.keys[k] = false; };
      this._blur = function () { self.keys = {}; };
      window.addEventListener('keydown', this._keydown); window.addEventListener('keyup', this._keyup); window.addEventListener('blur', this._blur);
    }

    // ---------- 悬停站点高亮 ----------
    updateHover() {
      var self = this, s = this.state;
      if (!this.openState || s.busy || s.completed || !this._hoverXY) { this.setHoverStation(-1); return; }
      var r = this.canvas.getBoundingClientRect();
      var nx = ((this._hoverXY.x - r.left) / r.width) * 2 - 1, ny = -((this._hoverXY.y - r.top) / r.height) * 2 + 1;
      this.raycaster.setFromCamera({ x: nx, y: ny }, this.camera);
      var hits = this.raycaster.intersectObjects(this.stations.map(function (st) { return st.group; }), true);
      var found = -1;
      for (var i = 0; i < hits.length; i++) {
        var idx = hits[i].object.userData.stationIndex;
        if (idx !== undefined) { found = idx; break; }
      }
      this.setHoverStation(found);
    }
    setHoverStation(idx) {
      if (this.hoverStation === idx) { this._placeHoverTip(); return; }
      this.hoverStation = idx;
      if (this.canvas) this.canvas.style.cursor = idx >= 0 ? 'pointer' : '';
      var tip = this.dom && this.dom.hoverTip;
      if (!tip) return;
      if (idx < 0 || !this.stations || !this.stations[idx]) { tip.classList.add('hidden'); return; }
      var st = this.stations[idx];
      tip.innerHTML = '<b>' + (idx + 1) + '</b><span>' + st.def.name + '</span><em>点击前往</em>';
      tip.classList.remove('hidden');
      this._placeHoverTip();
    }
    _placeHoverTip() {
      var tip = this.dom && this.dom.hoverTip;
      if (!tip || tip.classList.contains('hidden') || !this._hoverXY || !this.dom.shell) return;
      var sr = this.dom.shell.getBoundingClientRect();
      var x = clamp(this._hoverXY.x - sr.left + 16, 8, Math.max(8, sr.width - 190));
      var y = clamp(this._hoverXY.y - sr.top - 40, 8, Math.max(8, sr.height - 48));
      tip.style.left = x + 'px'; tip.style.top = y + 'px';
    }

    resize() {
      if (!this.inited) return;
      var w = this.dom.shell.clientWidth, h = this.dom.shell.clientHeight;
      if (!w || !h) return;
      this.renderer.setSize(w, h, false);
      var aspect = w / h;
      var fov = aspect < 0.9 ? 48 : 44;
      this.baseFov = fov;
      this.camera.fov = fov; this.camera.aspect = aspect; this.camera.updateProjectionMatrix();
      var needW = aspect < 0.9 ? 2.3 : 3.05;
      this.camDist = Math.max(6.2, needW / (Math.tan(fov * Math.PI / 360) * Math.max(0.42, aspect)));
    }

    // ---------- 实验目录 ----------
    openCatalog() {
      if (!this.inited) this.init();
      this.renderCatalog();
      this.dom.catalog.classList.remove('hidden');
    }
    closeCatalog() { if (this.dom.catalog) this.dom.catalog.classList.add('hidden'); }
    renderCatalog() {
      var d = this.dom; if (!d.catalogGrid) return;
      var cats = ['全部'];
      this.scenes.forEach(function (s) { if (cats.indexOf(s.category) < 0) cats.push(s.category); });
      d.catalogCats.innerHTML = cats.map(function (c) {
        return '<button type="button" class="egg-cat' + (c === this.catalogCategory ? ' active' : '') + '" data-cat="' + c + '">' + c + '</button>';
      }, this).join('');
      var done = this.completedCount();
      d.catalogStat.textContent = '已完成 ' + done + ' / ' + this.scenes.length + ' 个实验';
      d.catalogBar.style.width = Math.round(done / this.scenes.length * 100) + '%';
      var self = this;
      if (d.achieveStrip) {
        var ach = self.computeAchievements();
        var defs = (X.DATA.egg && X.DATA.egg.achievements) || [];
        d.achieveStrip.innerHTML = defs.map(function (a) {
          var got = !!ach[a.id];
          return '<span class="egg-achieve-chip' + (got ? ' got' : '') + '" title="' + a.desc + '">' + a.icon + ' ' + a.name + '</span>';
        }).join('');
      }
      var list = this.scenes.map(function (s, i) { return { s: s, i: i }; })
        .filter(function (o) { return self.catalogCategory === '全部' || o.s.category === self.catalogCategory; });
      d.catalogGrid.innerHTML = list.map(function (o) {
        var s = o.s, rec = self.progress[s.id], vrec = (self.v2.progress || {})[s.id];
        var sess = (self.v2.session || {})[s.id];
        var badge = rec ? ('✓ 最少 ' + rec.errors + ' 错') : (o.i === self.sceneIndex ? '进行中' : '进入 →');
        var rank = vrec && vrec.rank ? '<span class="esc-rank">' + vrec.rank + ' 级</span>' : '';
        var resume = (!rec && sess && sess.step > 0) ? '<span class="esc-rank">续玩 ' + sess.step + '/4</span>' : '';
        return '<button type="button" class="egg-scene-card' + (o.i === self.sceneIndex ? ' active' : '') + (rec ? ' cleared' : '') + '" data-scene="' + o.i + '">' +
          '<span class="esc-icon" style="--esc:' + (s.accent || '#3aa7de') + '">' + (s.icon || '🧪') + '</span>' +
          '<span class="esc-main"><strong>' + s.name + '</strong><small>' + s.category + ' · ' + s.level + ' · ' + s.steps.length + ' 步</small></span>' +
          '<span class="esc-badge">' + badge + '</span>' + rank + resume +
          '</button>';
      }).join('');
    }
    selectScene(index) {
      this.closeCatalog(); this.hideCheckCard(); this.closeReport();
      if (this.state.inspect) this.toggleInspect(false);
      EggAudio.play('click');
      // 已完成实验正在等待自动停录时切场景，仍应导出录像；中途放弃则不导出
      if (this.state.recording) this.stopRecording(this.state.completed);
      this.loadScene(index);
      var restored = this.restoreSession();
      this.showToast(restored
        ? '已恢复「' + this.currentScene().name + '」上次进度：第 ' + (this.state.step + 1) + ' 步。'
        : '已切换到「' + this.currentScene().name + '」：' + this.currentScene().intro, 'info');
    }

    // ---------- v2：模式 · 仪表 · 决策卡 · 仪器特写 · 实验报告 · 续玩 ----------
    setMode(mode) {
      this.mode = mode === 'exam' ? 'exam' : 'practice';
      this.v2.mode = this.mode; saveV2(this.v2);
      this.updateModeUI();
      this.showToast(this.mode === 'exam'
        ? '已切换考核模式：关键操作须先判定，安全违规计入实验评级。'
        : '已切换练习模式：关键操作判定不阻断实验，作答正确得安全加分。', 'info');
    }
    updateModeUI() {
      if (!this.dom.modePractice) return;
      var exam = this.mode === 'exam';
      this.dom.modePractice.classList.toggle('active', !exam);
      this.dom.modeExam.classList.toggle('active', exam);
      this.dom.modePractice.setAttribute('aria-pressed', String(!exam));
      this.dom.modeExam.setAttribute('aria-pressed', String(exam));
      if (this.dom.checkStatus && this.state.step === 0) {
        this.dom.checkStatus.className = 'egg-check-status';
        this.dom.checkStatus.textContent = exam
          ? '考核模式：关键步骤须先完成安全判定，违规计入评级'
          : '练习模式：关键操作弹出判定卡，作答正确得安全加分';
      }
    }
    updateInstrument() {
      var sc = this.currentScene(), s = this.state, d = this.dom;
      if (!d.obsValue || !sc.observables) return;
      var ob = sc.observables[clamp(s.step - 1, 0, sc.observables.length - 1)];
      d.obsValue.textContent = ob.value; d.obsUnit.textContent = ob.unit;
      d.obsLabel.textContent = ob.label;
      if (d.obsNote) d.obsNote.textContent = ob.note;
      if (d.obsBar) d.obsBar.style.width = Math.round((ob.level || 0) * 100) + '%';
      if (d.hazardTag) d.hazardTag.title = sc.hazard || '安全提示';
      if (d.microTitle && sc.micro) d.microTitle.textContent = sc.micro.title;
      this.drawMicro();
    }
    toggleInspect(on) {
      if (!this.inited) return;
      this.state.inspect = !!on;
      this._dragInspect = null;
      if (this.dom.inspectBtn) {
        this.dom.inspectBtn.setAttribute('aria-pressed', String(this.state.inspect));
        this.dom.inspectBtn.textContent = this.state.inspect ? '🔍 退出特写' : '🔍 仪器特写';
      }
      if (this.dom.inspectOverlay) this.dom.inspectOverlay.classList.toggle('hidden', !this.state.inspect);
      if (this.dom.instrument) this.dom.instrument.style.opacity = this.state.inspect ? '0.35' : '';
      if (this.dom.inspectLabels) {
        this.dom.inspectLabels.innerHTML = this.state.inspect ? (this.callouts || []).map(function (c, i) {
          return '<div class="egg-callout" data-callout="' + i + '" title="' + c.text + '"><b>' + (i + 1) + '</b>' + c.name + '</div>';
        }).join('') : '';
      }
      if (this.state.inspect) this.showToast('仪器特写：拖动旋转视角、滚轮缩放；点击编号标注查看结构要点。', 'info');
    }
    updateCalloutPositions() {
      if (!this.dom.inspectLabels || !this.state.inspect) return;
      var els = this.dom.inspectLabels.querySelectorAll('[data-callout]');
      for (var i = 0; i < els.length; i++) {
        var c = this.callouts[i]; if (!c) continue;
        var v = c.pos.clone().project(this.camera);
        els[i].style.left = clamp((v.x * 0.5 + 0.5) * 100, 8, 92) + '%';
        els[i].style.top = clamp((-v.y * 0.5 + 0.5) * 100, 14, 86) + '%';
      }
    }
    showCheckCard(stepIndex) {
      var sc = this.currentScene(), ck = sc.check, s = this.state;
      if (!ck || ck.at !== stepIndex || s.checkDone === stepIndex || !this.dom.checkCard) return;
      s.checkDone = stepIndex;
      this.dom.checkTitle.textContent = ck.title;
      this.dom.checkPrompt.textContent = ck.prompt;
      this.dom.checkTimer.textContent = ck.danger ? '⚠️ 安全关键' : '关键操作';
      this.dom.checkFeedback.textContent = '';
      this.dom.checkOptions.innerHTML = ck.options.map(function (o, k) {
        return '<button type="button" class="egg-check-opt" data-opt="' + k + '"><b>' + String.fromCharCode(65 + k) + '</b><span>' + o.label + '</span></button>';
      }).join('');
      this.dom.checkCard.classList.remove('hidden');
      var self = this;
      Array.prototype.forEach.call(this.dom.checkOptions.querySelectorAll('[data-opt]'), function (btn) {
        btn.addEventListener('click', function () { self.answerCheck(Number(btn.getAttribute('data-opt')), btn); });
      });
      if (this._checkHideTimer) clearTimeout(this._checkHideTimer);
      this._checkHideTimer = setTimeout(function () { self.hideCheckCard(); }, this.mode === 'exam' ? 16000 : 10000);
    }
    hideCheckCard() {
      if (this._checkHideTimer) { clearTimeout(this._checkHideTimer); this._checkHideTimer = null; }
      var s = this.state;
      if (s && s.pendingStepAfterCheck >= 0) {
        var pending = s.pendingStepAfterCheck; s.pendingStepAfterCheck = -1;
        s.safetyViolations++; s.errors++;
        if (this.dom.checkStatus) {
          this.dom.checkStatus.className = 'egg-check-status fail';
          this.dom.checkStatus.textContent = '⚠ 安全判定未完成，已计入违规并继续实验。';
        }
        s.busy = false;
        this.updateHUD(); this.saveSession();
        if (EggAudio) EggAudio.play('warn');
        this.runStep(pending);
      }
      if (this.dom.checkCard) this.dom.checkCard.classList.add('hidden');
    }
    answerCheck(k, btn) {
      var ck = this.currentScene().check, opt = ck && ck.options[k], s = this.state;
      if (!opt || !this.dom.checkOptions) return;
      Array.prototype.forEach.call(this.dom.checkOptions.querySelectorAll('[data-opt]'), function (b) {
        var o = ck.options[Number(b.getAttribute('data-opt'))];
        b.classList.toggle('ok', !!o.ok);
        if (b === btn && !o.ok) b.classList.add('bad');
      });
      this.dom.checkFeedback.textContent = (opt.ok ? '✓ 判定正确：' : '✕ 判定有误：') + opt.why;
      if (opt.ok) {
        s.safetyCorrect++; EggAudio.play('good');
        this.dom.checkStatus.className = 'egg-check-status pass';
        this.dom.checkStatus.textContent = '✓ 安全判定正确：' + opt.why;
      } else {
        s.safetyViolations++; s.errors++; EggAudio.play('warn');
        this.dom.checkStatus.className = 'egg-check-status fail';
        this.dom.checkStatus.textContent = '⚠ 安全违规已记录：' + opt.why;
        this.updateHUD();
      }
      var pending = s.pendingStepAfterCheck;
      s.pendingStepAfterCheck = -1;
      this.saveSession();
      var self = this;
      setTimeout(function () { self.hideCheckCard(); }, 2200);
      if (pending >= 0) {
        s.busy = false;
        EggAudio.play('act');
        this.runStep(pending);
      }
    }
    // 装置真实状态联动：把每一步的化学变化映射到 3D 装置的液面、颜色、温度柱、指针与沉淀
    syncApparatusState(i, step) {
      var sc = this.currentScene(), p = (this.activeApparatus && this.activeApparatus.parts) || null;
      var sid = sc.id, act = step.act;
      // 装置部件可能是单个 Object3D，也可能是粒子数组，统一安全处理
      function setVis(o, v) {
        if (!o) return;
        if (Array.isArray(o)) o.forEach(function (x) { if (x) x.visible = v; });
        else if (o.visible !== undefined) o.visible = v;
      }
      function setScale(o, s) {
        if (o && o.scale && o.scale.setScalar) o.scale.setScalar(s);
      }
      if (sid === 'galvanic' && p) {
        if (p.needlePivot) p.needlePivot.rotation.z = i >= 3 ? -0.72 : 0;
        if (p.leverPivot) p.leverPivot.rotation.z = i >= 3 ? -0.35 : 0;
        setVis(p.bubbles, i >= 3);
      } else if (sid === 'distillation' && p) {
        if (p.thermoColumn) p.thermoColumn.scale.y = i === 0 ? 0.18 : (i === 1 ? 0.45 : 1.0);
        if (p.receiverLiquidPivot) p.receiverLiquidPivot.scale.y = i >= 3 ? 0.82 : 0.02;
        setVis(p.flame, i >= 2);
      } else if (sid === 'titration' && p) {
        if (p.flaskLiquidMat && i >= 2) p.flaskLiquidMat.color.setHex(i >= 3 ? 0xf092b4 : 0xef7fa8);
        if (p.buretteLiquid) { p.buretteLiquid.scale.y = i >= 3 ? 0.20 : (i >= 1 ? 0.88 : 1); p.buretteLiquid.position.y = i >= 3 ? 0.82 : 1.34; }
        if (p.buretteMeniscus && i >= 3) p.buretteMeniscus.position.y = 0.98;
        if (p.leverPivot) p.leverPivot.rotation.z = i >= 2 ? -0.32 : 0;
      } else if (sid === 'separatory' && p) {
        if (p.lower && p.lower.material) p.lower.material.color.setHex(0x8a5cc9);
        if (p.upper && p.upper.material) p.upper.material.color.setHex(i >= 3 ? 0xe4dbb8 : 0xb38ad8);
        if (p.handle) p.handle.rotation.z = i >= 3 ? 0.5 : 0;
        setVis(p.collected, i >= 3);
      } else if (sid === 'reflux' && p) {
        setVis(p.clamp, i >= 2);
        setVis(p.glow, i >= 3);
      } else if (sid === 'filtration' && p) {
        setScale(p.cake, i >= 2 ? 1 : 0.01);
        setVis(p.filt, i >= 2);
      } else if (sid === 'rotavap' && p) {
        // 接收瓶液位与蒸气粒子由装置 api.update 按进度驱动，此处不覆盖其尺度动画
        setVis(p.water, i >= 1);
      } else if (sid === 'sublimation' && p) {
        // 凝华晶体与碘蒸气由装置 api.update 逐粒显现
        setVis(p.hot, i >= 2);
      } else if (sid === 'chromatography' && p) {
        setVis(p.solvent, i >= 2);
      }
      // 沉淀 / 浑浊粒子云：石灰水检验、胆矾结晶、粗盐过滤
      if (this.precipitate) {
        var showPrecip = (sid === 'gas-prep' && i >= 3) || (sid === 'crystallization' && i >= 3) || (sid === 'filtration' && i >= 2);
        this.precipitate.visible = showPrecip;
        if (showPrecip) {
          this.precipitate.children.forEach(function (d) {
            d.material.color.setHex(sid === 'crystallization' ? 0x4a86e8 : 0xf4f1e4);
          });
        }
      }
    }
    computeRank() {
      var s = this.state, sc = this.currentScene();
      var sec = Math.max(1, Math.round((performance.now() - (s.startTime || performance.now())) / 1000));
      var score = 100 - s.errors * 15 - s.safetyViolations * 20 + (this.mode === 'exam' && sc.check && s.safetyCorrect > 0 ? 5 : 0);
      score = clamp(score, 0, 100);
      var rank = (score >= 95 && sec <= 60 && s.safetyViolations === 0) ? 'S' : (score >= 80 ? 'A' : (score >= 55 ? 'B' : 'C'));
      return { rank: rank, sec: sec, score: score };
    }
    computeAchievements() {
      var self = this;
      var cleared = this.scenes.filter(function (s) { return !!self.progress[s.id]; }).length;
      var recs = Object.keys(this.v2.progress || {}).map(function (k) { return self.v2.progress[k]; });
      return {
        first: cleared >= 1,
        clean: recs.some(function (r) { return r.errors === 0; }),
        safety: recs.some(function (r) { return !!r.safetyPerfect; }),
        half: cleared >= 6,
        all: cleared >= 12,
        s_rank: recs.some(function (r) { return r.rank === 'S'; })
      };
    }
    saveSession() {
      if (!this.inited || this.state.completed) return;
      var id = this.currentScene().id, s = this.state;
      this.v2.session = this.v2.session || {};
      this.v2.session[id] = { step: s.step, errors: s.errors, safetyViolations: s.safetyViolations, safetyCorrect: s.safetyCorrect, checkDone: s.checkDone };
      saveV2(this.v2);
    }
    clearSession() {
      var id = this.currentScene().id;
      if (this.v2.session && this.v2.session[id]) { delete this.v2.session[id]; saveV2(this.v2); }
    }
    restoreSession() {
      var sess = (this.v2.session || {})[this.currentScene().id];
      if (!sess || !sess.step || sess.step >= this.steps.length) return false;
      var s = this.state;
      s.step = clamp(sess.step | 0, 0, this.steps.length - 1);
      s.errors = sess.errors || 0; s.safetyViolations = sess.safetyViolations || 0;
      s.safetyCorrect = sess.safetyCorrect || 0; s.checkDone = -1; s.doneStations = [];
      for (var k = 0; k < s.step; k++) {
        var st = this.steps[k].station;
        if (s.doneStations.indexOf(st) < 0) s.doneStations.push(st);
        this.applyStepOutcome(k, this.steps[k]);
        this.syncApparatusState(k, this.steps[k]);
      }
      var target = this.stations[this.steps[s.step].station];
      if (target) s.eggPos.copy(target.zone);
      if (this.eggRoot) this.eggRoot.position.set(s.eggPos.x, 0, s.eggPos.z);
      this.updateHUD(); this.updateInstrument();
      return true;
    }
    // 微观机理动画（2D 示意画布，低开销，随步骤推进）
    drawMicro() {
      var d = this.dom, sc = this.currentScene(), s = this.state;
      if (!d.microCanvas || !sc.micro) return;
      if (this.dom.instrument.classList.contains('micro-off')) return;
      var now = performance.now();
      if (this._microLast && now - this._microLast < 90) return;
      this._microLast = now;
      var g = d.microCanvas.getContext('2d'), w = d.microCanvas.width, h = d.microCanvas.height, t = s.time || 0;
      g.clearRect(0, 0, w, h);
      g.strokeStyle = 'rgba(140,220,196,0.10)'; g.lineWidth = 1;
      for (var gx = 0; gx < w; gx += 32) { g.beginPath(); g.moveTo(gx, 0); g.lineTo(gx, h); g.stroke(); }
      for (var gy = 0; gy < h; gy += 32) { g.beginPath(); g.moveTo(0, gy); g.lineTo(w, gy); g.stroke(); }
      var sid = sc.id;
      function dot(x, y, r, col, alpha) {
        g.globalAlpha = alpha === undefined ? 1 : alpha; g.fillStyle = col;
        g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill(); g.globalAlpha = 1;
      }
      function label(txt, x, y, col) {
        g.fillStyle = col || '#c9eadc'; g.font = '600 16px "Microsoft YaHei",sans-serif'; g.textAlign = 'center'; g.fillText(txt, x, y);
      }
      if (sid === 'galvanic') {
        g.strokeStyle = '#ffd37a'; g.lineWidth = 3;
        g.beginPath(); g.moveTo(110, 50); g.quadraticCurveTo(260, 12, 410, 50); g.stroke();
        g.fillStyle = '#8b9ea8'; g.fillRect(88, 62, 44, 70); g.fillStyle = '#c26022'; g.fillRect(388, 62, 44, 70);
        label('Zn −', 110, 155); label('Cu +', 410, 155);
        for (var e = 0; e < 5; e++) {
          var ph = (t * 0.5 + e * 0.2) % 1;
          dot(110 + ph * 300, 50 - Math.sin(ph * Math.PI) * 30, 5, '#ffe08a');
        }
        for (var z = 0; z < 3; z++) dot(140 + ((t * 30 + z * 20) % 60), 95 + z * 14, 5, '#9dc2cf', 0.8);
        if (s.step >= 3) for (var b = 0; b < 4; b++) dot(410 + Math.sin(t * 3 + b) * 8, 62 - ((t * 28 + b * 22) % 48), 5, '#ffffff', 0.85);
        label('e⁻ 由 Zn 流向 Cu', 260, 135, '#ffe08a');
      } else if (sid === 'distillation' || sid === 'reflux' || sid === 'rotavap') {
        g.strokeStyle = '#8fd0e8'; g.lineWidth = 3;
        g.strokeRect(70, 96, 120, 48); g.strokeRect(330, 96, 120, 48);
        g.beginPath(); g.moveTo(190, 78); g.lineTo(330, 78); g.stroke();
        g.fillStyle = 'rgba(88,194,235,0.45)'; g.fillRect(74, 118, 112, 23);
        for (var v = 0; v < 6; v++) {
          var vp = (t * 0.55 + v * 0.17) % 1;
          dot(190 + vp * 140, 78 + Math.sin(vp * 9) * 4, 4, '#bfe8f5');
        }
        for (var dr = 0; dr < 3; dr++) dot(340 + dr * 22, 96 + ((t * 38 + dr * 24) % 55), 4, '#59c2eb');
        label(sid === 'rotavap' ? '减压·低温汽化' : '汽化 → 冷凝', 260, 152, '#bfe8f5');
      } else if (sid === 'titration') {
        g.fillStyle = s.step >= 2 ? 'rgba(239,127,168,0.40)' : 'rgba(241,194,155,0.35)';
        g.beginPath(); g.moveTo(190, 82); g.lineTo(330, 82); g.lineTo(300, 142); g.lineTo(220, 142); g.closePath(); g.fill();
        g.strokeStyle = '#bfe8f5'; g.lineWidth = 3; g.stroke();
        for (var h1 = 0; h1 < 5; h1++) dot(214 + (h1 * 24), 104 + Math.sin(t * 2 + h1) * 6, 6, '#f08c6a');
        for (var oh = 0; oh < (s.step >= 2 ? 5 : 2); oh++) {
          var oph = (t * 0.6 + oh * 0.2) % 1;
          dot(260, 20 + oph * 60, 6, '#59c2eb');
        }
        label('H⁺ + OH⁻ → H₂O', 260, 156, '#ffd6e4');
      } else if (sid === 'filtration') {
        g.strokeStyle = '#d9c9a3'; g.lineWidth = 5;
        g.beginPath(); g.moveTo(60, 86); g.lineTo(460, 86); g.stroke();
        for (var p = 0; p < 9; p++) {
          g.clearRect(90 + p * 40, 84, 8, 5);
          dot(90 + p * 40, 60 + ((t * 20 + p * 9) % 20), 7, '#b99a68');
          dot(90 + p * 40, 96 + ((t * 34 + p * 13) % 46), 4, '#7fd4e8');
        }
        label('离子通过 · 泥沙截留', 260, 156, '#d9e8ea');
      } else if (sid === 'separatory') {
        g.strokeStyle = '#bfe8f5'; g.lineWidth = 3;
        g.beginPath(); g.moveTo(190, 24); g.lineTo(330, 24); g.lineTo(305, 142); g.lineTo(215, 142); g.closePath(); g.stroke();
        g.fillStyle = s.step >= 2 ? 'rgba(138,92,201,0.55)' : 'rgba(179,138,216,0.45)';
        g.beginPath(); g.moveTo(222, 92); g.lineTo(298, 92); g.lineTo(305, 142); g.lineTo(215, 142); g.closePath(); g.fill();
        for (var i2 = 0; i2 < 7; i2++) {
          var ip = s.step >= 2 ? Math.min(1, t * 0.5 + i2 * 0.12) : (i2 * 0.12);
          dot(230 + (i2 % 4) * 20, 42 + ip * 76, 4, '#e0b6ff');
        }
        label('I₂(aq) → I₂(CCl₄)', 260, 158, '#e0b6ff');
      } else if (sid === 'chromatography') {
        g.fillStyle = 'rgba(247,242,230,0.9)'; g.fillRect(234, 18, 52, 124);
        var cols = ['#e88a34', '#e6c84b', '#3b9b76', '#6db35c'];
        cols.forEach(function (c, k) {
          var kk = s.step >= 3 ? 1 : Math.max(0.12, t * 0.4 - k * 0.06) % 1;
          dot(260, 128 - kk * (60 + (3 - k) * 16), 8, c);
        });
        label('溶解度大 → 迁移快', 260, 158, '#d9e8a8');
      } else if (sid === 'sublimation' || sid === 'crystallization') {
        g.strokeStyle = '#bfe8f5'; g.lineWidth = 3; g.strokeRect(160, 108, 200, 32);
        var cc = sid === 'sublimation' ? 0x9b6bd0 : 0x4a86e8;
        for (var q2 = 0; q2 < 9; q2++) {
          var qp = (t * 0.45 + q2 * 0.11) % 1;
          dot(180 + (q2 % 5) * 35, 118 - qp * 82, 5, cc, 0.9 - qp * 0.3);
        }
        for (var cr2 = 0; cr2 < 4; cr2++) dot(205 + cr2 * 36, 34 + Math.sin(t * 2 + cr2) * 3, 6, cc, s.step >= 3 ? 1 : 0.25);
        label(sid === 'sublimation' ? 'I₂(s) ⇌ I₂(g)' : 'CuSO₄·5H₂O 晶格', 260, 158, '#c9d8ff');
      } else if (sid === 'gas-prep') {
        g.fillStyle = '#d9c9a3'; g.fillRect(70, 100, 60, 36);
        g.strokeStyle = '#bfe8f5'; g.lineWidth = 3;
        g.beginPath(); g.moveTo(130, 90); g.quadraticCurveTo(260, 40, 360, 90); g.stroke();
        g.strokeRect(360, 96, 100, 42);
        for (var co2 = 0; co2 < 6; co2++) {
          var cp = (t * 0.55 + co2 * 0.16) % 1;
          dot(130 + cp * 230, 90 - Math.sin(cp * Math.PI) * 45, 5, '#eef3ee');
        }
        if (s.step >= 3) for (var ppt = 0; ppt < 6; ppt++) dot(376 + (ppt % 3) * 28, 116 + Math.floor(ppt / 3) * 12, 5, '#fffdf5');
        label('CO₂ + Ca(OH)₂ → CaCO₃↓', 260, 158, '#c8f0dc');
      } else if (sid === 'flame-test') {
        g.strokeStyle = '#8fd0e8'; g.lineWidth = 2;
        [40, 80, 120].forEach(function (yy) { g.beginPath(); g.moveTo(190, yy); g.lineTo(330, yy); g.stroke(); });
        var isK = s.step >= 2, col = isK ? '#c07bff' : '#ffd23a';
        var ep = (t * 0.9) % 1;
        dot(260, 120 - ep * 80, 7, '#8cf0c0');
        if (ep > 0.7) { dot(260, 120, 6, col, (ep - 0.7) * 3); label(isK ? 'K⁺ 紫色 · 钴玻璃' : 'Na⁺ 黄色 589 nm', 260, 156, col); }
      }
      if (sc.micro && sc.micro.flow) {
        g.fillStyle = 'rgba(200,234,220,0.75)'; g.font = '600 11px "Microsoft YaHei",sans-serif'; g.textAlign = 'left';
        g.fillText(sc.micro.flow, 12, 18);
      }
    }
    reportText() {
      var sc = this.currentScene(), s = this.state, info = this.computeRank(), d = new Date();
      var lines = ['学补 · 蛋仔实验室 实验报告', '实验：' + sc.name + '（' + sc.category + ' · ' + sc.level + '）',
        '日期：' + d.toLocaleString(), '模式：' + (this.mode === 'exam' ? '考核模式' : '练习模式') +
        '　用时：' + info.sec + ' 秒　顺序错误：' + s.errors + ' 次　安全违规：' + s.safetyViolations + ' 次　评级：' + info.rank, '', '【分步观测记录】'];
      sc.observables.forEach(function (o, k) {
        lines.push((k + 1) + '. ' + sc.steps[k].title + ' → ' + o.label + '：' + o.value + ' ' + o.unit + '　｜ ' + o.note);
      });
      lines.push('', '【化学方程式 / 原理】', sc.equation.replace(/<br\s*\/?>/g, '\n').replace(/<\/?b>/g, ''));
      lines.push('', '【原理说明】' + sc.report.principle);
      lines.push('【数据处理】' + sc.report.calc);
      lines.push('【安全规范】' + sc.report.safety);
      return lines.join('\n');
    }
    showReport() {
      var sc = this.currentScene(), s = this.state, info = this.computeRank(), d = this.dom;
      if (!d.report) return;
      d.reportTitle.textContent = sc.icon + ' ' + sc.name;
      d.reportMeta.innerHTML = '<span>' + sc.category + ' · ' + sc.level + '</span><span>⏱ ' + info.sec + ' 秒</span><span>✕ ' + s.errors + ' 次错误</span><span>🛡️ ' + s.safetyViolations + ' 次违规</span><span>评级 ' + info.rank + '</span>';
      d.reportTable.innerHTML = '<div class="rth">实验步骤</div><div class="rth">观测量</div><div class="rth">现象与解释</div>' +
        sc.observables.map(function (o, k) {
          return '<div>' + (k + 1) + '. ' + sc.steps[k].title + '</div><div class="rval">' + o.value + ' ' + o.unit + '<br><small>' + o.label + '</small></div><div>' + o.note + '</div>';
        }).join('');
      d.reportBody.innerHTML = '<section><h4>化学方程式与原理</h4>' + sc.equation + '<div>' + sc.report.principle + '</div></section>' +
        '<section><h4>数据处理与结论</h4>' + sc.report.calc + '</section>' +
        '<section class="safety"><h4>⚠️ 安全规范</h4>' + sc.report.safety + '</section>';
      d.report.classList.remove('hidden');
    }
    closeReport() { if (this.dom.report) this.dom.report.classList.add('hidden'); }
    exportReport() {
      var sc = this.currentScene(), txt = this.reportText();
      try {
        var blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
        this._downloadUrl(URL.createObjectURL(blob), '学补_实验报告_' + sc.short + '.txt');
        this.showToast('实验报告已导出为文本文件。', 'good');
      } catch (e) { this.showToast('导出失败，可改用「复制文本」。', 'warn'); }
    }
    copyReport() {
      var txt = this.reportText(), self = this;
      var ok = function () { self.showToast('实验报告已复制到剪贴板。', 'good'); };
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(ok, function () { fallback(); });
        else fallback();
      } catch (e) { fallback(); }
      function fallback() {
        try {
          var ta = document.createElement('textarea'); ta.value = txt; ta.style.cssText = 'position:fixed;left:-9999px;top:0';
          document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); ok();
        } catch (err) { self.showToast('复制失败，可改用「导出实验报告」。', 'warn'); }
      }
    }

    // ---------- 流程控制 ----------
    resetExperiment() {
      var s = this.state;
      if (s.recording) this.stopRecording(false);
      if (s.recAutoStop) { clearTimeout(s.recAutoStop); s.recAutoStop = null; }
      s.step = 0; s.errors = 0; s.completed = false; s.busy = false; s.anims = []; s.movingTo = null; s.startTime = performance.now();
      s.pendingStation = null; s.guideStation = null; s.guide = false; s.doneStations = [];
      s.safetyViolations = 0; s.safetyCorrect = 0; s.checkDone = -1; s.pendingStepAfterCheck = -1;
      s.inspect = false; s.inspectAngle = 0; s.inspectDist = 2.9;
      s.eggPos.set(0, 0, 2.05); s.facing = Math.PI; s.targetFacing = Math.PI;
      this.applyInitialVisibility();
      this.hideCheckCard(); this.closeReport(); this.toggleInspect(false);
      this.clearSession();
      this.setHoverStation(-1);
      if (this.dom.success) this.dom.success.classList.add('hidden');
      this.hideToast();
      this.updateHUD(); this.updateInstrument(); this.updateModeUI();
      this.updateRecUI();
      if (this.eggRoot) { this.eggRoot.position.set(s.eggPos.x, 0, s.eggPos.z); this.eggRoot.rotation.y = Math.PI; }
    }
    updateHUD() {
      var s = this.state, d = this.dom, sc = this.currentScene(), total = this.steps.length;
      if (!d.steps) return;
      var html = '';
      for (var i = 0; i < total; i++) {
        var cls = s.doneStations.indexOf(this.steps[i].station) >= 0 ? 'done' : (i === s.step && !s.completed ? 'current' : '');
        html += '<li class="' + cls + '"><span class="egg-step-dot">' + (cls === 'done' ? '✓' : (i + 1)) + '</span><span>' + this.steps[i].title + '</span><em class="egg-step-station" title="对应实验台第 ' + (this.steps[i].station + 1) + ' 站">' + (this.steps[i].station + 1) + '</em></li>';
      }
      d.steps.innerHTML = html;
      if (d.progressFill) d.progressFill.style.width = Math.round(s.step / total * 100) + '%';
      if (s.completed) {
        d.taskNum.textContent = '完成';
        d.taskTitle.textContent = '实验成功！';
        d.taskDesc.textContent = sc.headline;
        d.progress.textContent = total + ' / ' + total;
      } else {
        d.taskNum.textContent = String(s.step + 1).padStart(2, '0');
        d.taskTitle.textContent = this.steps[s.step].title;
        d.taskDesc.textContent = this.steps[s.step].desc;
        d.progress.textContent = s.step + ' / ' + total;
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
      var s = this.state, sc = this.currentScene(), info = this.computeRank();
      this.clearSession();
      this.v2.progress = this.v2.progress || {};
      var prev = this.v2.progress[sc.id];
      var bestRank = !prev || (RANK_ORDER[info.rank] || 0) > (RANK_ORDER[prev.rank] || 0) ? info.rank : prev.rank;
      this.v2.progress[sc.id] = {
        errors: prev ? Math.min(prev.errors, s.errors) : s.errors,
        rank: bestRank, sec: prev ? Math.min(prev.sec, info.sec) : info.sec,
        safetyPerfect: !!prev && prev.safetyPerfect ? true : (s.safetyViolations === 0 && s.safetyCorrect > 0),
        mode: this.mode, clearedAt: new Date().toISOString()
      };
      saveV2(this.v2);
      if (this.eggBadge && this.computeAchievements().s_rank) this.eggBadge.material.color.setHex(0xffd23a);
      if (this.dom.successBadge) this.dom.successBadge.textContent = (sc.icon || '✓') + ' ' + sc.short + ' · 实验完成 · ' + info.rank + ' 级';
      if (this.dom.successMeta) {
        this.dom.successMeta.className = 'egg-success-meta rank-' + info.rank;
        this.dom.successMeta.innerHTML = '<span>⏱ ' + info.sec + ' 秒</span><span>✕ ' + s.errors + ' 次错误</span><span>🛡️ ' + s.safetyViolations + ' 次违规</span><strong>评级 ' + info.rank + '</strong>';
      }
      if (this.dom.successTitle) this.dom.successTitle.textContent = sc.headline;
      if (this.dom.successEq) this.dom.successEq.innerHTML = sc.equation;
      this.dom.successSub.textContent = sc.outcome + (sc.knowledge ? ' ' + sc.knowledge : '') +
        (s.errors ? ' 本次共出现 ' + s.errors + ' 次顺序错误，已通过提示纠正。' : ' 全程零失误，操作非常规范！');
      this.dom.success.classList.remove('hidden');
      if (this.dom.nextBtn) this.dom.nextBtn.textContent = '下一个实验：' + this.scenes[(this.sceneIndex + 1) % this.scenes.length].short + ' →';
    }
    goToStation(index, auto) {
      var s = this.state; if (s.busy || s.completed) { if (s.completed) this.showToast('实验已完成，点击“再次挑战”或“下一个实验”继续。', 'info'); return; }
      var st = this.stations[index]; if (!st) return;
      s.pendingStation = index; s.movingTo = st.zone.clone(); s.guide = false; EggAudio.play('click');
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
        s.bubbleType = 'warn'; s.bubbleTimer = 1.1; EggAudio.play('warn');
        this.showToast('顺序不对：' + this.steps[s.step].wrong + ' 已用金色箭头标出正确位置。', 'warn', true);
        this.updateHUD();
        return;
      }
      s.guideStation = null; s.guide = false; this.hideToast();
      var ck = this.currentScene().check;
      if (this.mode === 'exam' && ck && ck.at === s.step && s.checkDone !== s.step) {
        s.busy = true;
        s.pendingStepAfterCheck = s.step;
        this.showCheckCard(s.step);
        return;
      }
      this.showCheckCard(s.step);
      this.runStep(s.step);
    }
    addAnim(duration, update, complete) {
      this.state.anims.push({ t: 0, dur: duration, update: update, complete: complete });
    }

    // 原电池：保留原分步动画与 API（兼容验收脚本对 galv.parts 的直接断言）
    runStepGalvanic(i) {
      var s = this.state, self = this, p = this.galv.parts;
      var station = this.stations[this.steps[i].station];
      s.focusX = station ? station.x : 0;
      s.busy = true; s.targetFacing = 0; s.acting = true; EggAudio.play('act');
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
        }, function () { p.wireGroup.scale.y = 1; self.galv.api.setOn(true); self.state.apparatusActive = true; self.finishStep(3, '闭合回路形成！电流表指针偏转，铜片表面产生气泡。'); });
      }
    }

    actFx(act, color) {
      var map = {
        pour: ['pour', color || 0x59c2eb],
        insert: ['bubble', 0xffffff], cover: ['steam', 0xe8f2f0], fold: ['pour', 0xf5efe0],
        heat: ['heat', 0xff9f36], ignite: ['heat', color || 0xffa63a],
        drop: ['drop', color || 0xe37dc7], read: ['pour', 0x2da883],
        filter: ['drop', 0xd9e8ea], shake: ['shake', 0xffffff],
        separate: ['drop', color || 0x8a5cc9], spot: ['drop', 0x5eae6f],
        hang: ['bubble', 0xffffff], develop: ['develop', 0xd9a03b],
        vacuum: ['vacuum', 0xffffff], crystallize: ['crystallize', color || 0x4a86e8],
        connect: ['bubble', 0xffd35c], test: ['drop', 0xeef3ee], collect: ['drop', color || 0x59c2eb]
      };
      return map[act] || ['bubble', 0xffffff];
    }

    revealApparatus(step) {
      var built = this.activeApparatus; if (!built || !built.parts) return;
      var dyn = DYNAMIC_PARTS[this.currentScene().apparatus] || [];
      var show = [];
      if (step.act === 'heat' || step.act === 'ignite') show = ['flame', 'hot', 'bubbles'];
      else if (step.act === 'drop' || step.act === 'filter' || step.act === 'collect' || step.act === 'separate') show = ['drops', 'collected', 'cake', 'filt', 'rliq'];
      else if (step.act === 'develop') show = ['bands', 'solvent'];
      else if (step.act === 'crystallize') show = ['crystals', 'vapor'];
      else if (step.act === 'spin' || step.act === 'vacuum') show = ['vapor', 'rliq', 'bubbles', 'drops'];
      if (step.apiOn) show = dyn.slice();
      show.forEach(function (k) { if (built.parts[k] && !built.parts[k].isLight) built.parts[k].visible = true; });
      if (step.apiOn) {
        if (built.api && built.api.setOn) built.api.setOn(true);
        this.state.apparatusActive = true;
      }
    }

    runStepGeneric(i) {
      var s = this.state, self = this, step = this.steps[i];
      var st = this.stations[step.station];
      var prop = st ? st.prop : null;
      var fxSpec = this.actFx(step.act, st && st.def.liquid);
      s.focusX = st ? st.x : 0;
      s.busy = true; s.targetFacing = 0; s.acting = true; EggAudio.play('act');
      if (this.fx) this.fx.activate(fxSpec[0], fxSpec[1], st ? st.x : 0, !!(st && st.prop.userData.fire));
      this.revealApparatus(step);
      this.showToast('正在' + step.title + '…', 'info');
      if (prop && prop.userData.fire && (step.act === 'heat' || step.act === 'ignite')) prop.userData.fire.visible = true;
      if (prop && prop.userData.bands && step.act === 'develop') prop.userData.bands.forEach(function (b) { b.visible = true; });
      if (prop && prop.userData.liquid && (step.act === 'pour' || step.act === 'drop' || step.act === 'filter' || step.act === 'collect')) {
        prop.userData.liquid.scale.y = 0.05;
      }
      var dur = (step.act === 'shake' || step.act === 'develop' || step.act === 'heat' || step.act === 'spin') ? 1.35 : 1.05;
      this.addAnim(dur, function (t) {
        if (!prop) return;
        var e = easeOutCubic(t);
        if (step.act === 'pour' || step.act === 'drop' || step.act === 'test') {
          prop.rotation.z = -Math.sin(t * Math.PI) * 0.48;
          prop.position.y = BENCH_TOP + Math.sin(t * Math.PI) * 0.14;
        } else if (step.act === 'shake') {
          prop.rotation.z = 0.18 + Math.sin(t * Math.PI * 8) * 0.24;
          prop.position.y = BENCH_TOP + Math.abs(Math.sin(t * Math.PI * 4)) * 0.08;
        } else if (step.act === 'insert' || step.act === 'fold' || step.act === 'spot' || step.act === 'hang' || step.act === 'cover') {
          prop.position.y = BENCH_TOP + (1 - e) * 0.42;
          prop.rotation.z = (1 - e) * 0.28;
        } else if (step.act === 'vacuum' && prop.userData.needle) {
          prop.userData.needle.rotation.z = -e * 1.3;
        } else if (step.act === 'connect' && prop.userData.lever) {
          prop.userData.lever.rotation.z = lerp(-0.38, 0, e);
        }
        if (prop.userData.liquid) prop.userData.liquid.scale.y = Math.max(0.05, e);
        if (prop.userData.cluster) prop.userData.cluster.forEach(function (c) { c.rotation.y = t * 2; });
        if (prop.userData.bands) prop.userData.bands.forEach(function (b, k) {
          b.visible = true; b.position.y = 0.08 + Math.min(1, t * (1 - k * 0.14)) * (0.34 - k * 0.07);
        });
      }, function () {
        if (prop) { prop.rotation.z = st && st.def.prop === 'shake' ? 0.18 : 0; prop.position.y = BENCH_TOP; }
        self.finishStep(i, step.desc);
      });
    }

    runStep(i) {
      if (this.currentScene().id === 'galvanic' && this.galv) this.runStepGalvanic(i);
      else this.runStepGeneric(i);
    }
    spawnBurst(index) {
      var st = this.stations[index]; if (!st || !this.sceneGroup) return;
      var self = this;
      var burst = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.026, 8, 40),
        new THREE.MeshBasicMaterial({ color: 0x39d19a, transparent: true, opacity: 0.92, depthWrite: false, blending: THREE.AdditiveBlending }));
      burst.rotation.x = Math.PI / 2; burst.position.set(st.x, 0.06, ZONE_Z); burst.renderOrder = 12;
      this.sceneGroup.add(burst);
      this.addAnim(0.7, function (t) {
        var e = easeOutCubic(t);
        burst.scale.setScalar(0.7 + e * 1.6);
        burst.material.opacity = 0.92 * (1 - e);
      }, function () {
        if (self.sceneGroup) self.sceneGroup.remove(burst);
        burst.geometry.dispose(); burst.material.dispose();
      });
    }
    applyStepOutcome(i, step) {
      var st = this.stations[step.station], sc = this.currentScene(), built = this.activeApparatus, sid = sc.id;
      if (st && st.prop) {
        var u = st.prop.userData;
        if (u.fire && (step.act === 'heat' || step.act === 'ignite')) u.fire.visible = true;
        if (u.lever && step.act === 'connect') u.lever.rotation.z = 0;
        if (u.cluster && step.act === 'crystallize') u.cluster.forEach(function (c) { c.scale.setScalar(1.25); });
      }
      if (!this.fx) return;
      if (step.act === 'crystallize') this.fx.activate('crystallize', (st && st.def.liquid) || 0x4a86e8, st ? st.x : 0);
      else if (step.act === 'develop') this.fx.activate('develop', 0xd9a03b, st ? st.x : 0);
      else if (sid === 'titration' && step.act === 'drop') {
        var flaskSt = this.stations[0];
        if (flaskSt && flaskSt.prop.userData.liquid) flaskSt.prop.userData.liquid.material.color.setHex(0xef7fa8);
      } else if (sid === 'sublimation' && step.act === 'heat') {
        this.fx.activate('steam', 0xb47be0, st ? st.x : 0);
      } else if (sid === 'gas-prep' && step.act === 'test' && built && built.parts && built.parts.mist) {
        built.parts.mist.visible = true;
      } else if (sid === 'flame-test' && step.act === 'ignite' && built && built.parts && built.parts.flame) {
        var isK = i >= 2;
        built.parts.flame.material.color.setHex(isK ? 0xc07bff : 0xffd23a);
        built.parts.flame.visible = true;
        if (built.parts.crystals) built.parts.crystals.visible = isK;
      }
    }
    finishStep(i, msg) {
      var s = this.state, step = this.steps[i];
      this.applyStepOutcome(i, step);
      this.syncApparatusState(i, step);
      s.busy = false; s.acting = false; s.targetFacing = Math.PI; s.step = i + 1;
      this.updateInstrument();
      if (!s.completed) this.saveSession();
      s.bubbleType = 'ok'; s.bubbleTimer = 1.0;
      this.spawnBurst(step.station);
      if (s.doneStations.indexOf(step.station) < 0) s.doneStations.push(step.station);
      EggAudio.play(s.step >= this.steps.length ? 'success' : 'good');
      if (s.step >= this.steps.length) {
        s.completed = true; s.step = this.steps.length; s.starTimer = 1.4;
        if (this.showcase) { this.showcase.group.visible = true; this.showcaseT = 0; }
        var sid = this.currentScene().id;
        var old = this.progress[sid];
        if (!old || s.errors < old.errors) this.progress[sid] = { errors: s.errors, clearedAt: new Date().toISOString() };
        saveProgress(this.progress);
        this.updateHUD(); this.showSuccess();
        this.showToast('实验完成！' + this.currentScene().headline, 'good');
        if (this.dom.catalogGrid) this.renderCatalog();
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
      var grad = g.createLinearGradient(0, 0, 0, 108); grad.addColorStop(0, 'rgba(8,38,34,0.88)'); grad.addColorStop(1, 'rgba(8,38,34,0)');
      g.fillStyle = grad; g.fillRect(0, 0, cw, 108);
      g.fillStyle = '#fff8ea'; g.font = '700 27px "Microsoft YaHei","PingFang SC",sans-serif'; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
      var recSc = this._recScene || { name: this.currentScene().name, short: this.currentScene().short, total: this.steps.length };
      g.fillText('学补 · 蛋仔实验室 | ' + recSc.name, 28, 43);
      g.font = '500 19px "Microsoft YaHei",sans-serif'; g.fillStyle = 'rgba(255,255,255,0.82)';
      g.fillText('3D 立体书 · 操作复习录像', 29, 73);
      var s = this.state, total = recSc.total;
      g.textAlign = 'right'; g.font = '700 23px "Microsoft YaHei",sans-serif'; g.fillStyle = '#ffd27a';
      g.fillText('步骤 ' + Math.min(s.step + 1, total) + ' / ' + total + '   ·   错误 ' + s.errors + ' 次', cw - 28, 43);
      if (s.recording) {
        var sec = Math.max(0, (performance.now() - s.recStart) / 1000);
        g.fillStyle = '#ff6a5e'; g.beginPath(); g.arc(cw - 168, 68, 6, 0, 6.283); g.fill();
        g.fillStyle = '#ffffff'; g.font = '600 19px "Microsoft YaHei",sans-serif'; g.fillText('REC  ' + String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(Math.floor(sec % 60)).padStart(2, '0'), cw - 28, 74);
      }
      var bg = g.createLinearGradient(0, ch - 116, 0, ch); bg.addColorStop(0, 'rgba(8,38,34,0)'); bg.addColorStop(1, 'rgba(8,38,34,0.92)');
      g.fillStyle = bg; g.fillRect(0, ch - 116, cw, 116);
      g.textAlign = 'left'; g.fillStyle = '#fff8ea'; g.font = '700 24px "Microsoft YaHei",sans-serif';
      var caption = s.completed ? ('实验完成：' + recSc.short + ' · ' + (this.mode === 'exam' ? '考核模式' : '练习模式')) : ('当前任务：' + (this.steps[s.step] ? this.steps[s.step].desc : ''));
      g.fillText(caption.length > 43 ? caption.slice(0, 42) + '…' : caption, 28, ch - 60);
      var scObs = this.currentScene(), recObs = (scObs.observables || [])[clamp(s.step - 1, 0, (scObs.observables || []).length - 1)];
      var obsLine = s.completed
        ? ('评级 ' + this.computeRank().rank + ' · 安全违规 ' + s.safetyViolations + ' 次 · ' + (scObs.report ? scObs.report.conclusion : ''))
        : (recObs ? ('实时观测 · ' + recObs.label + '：' + recObs.value + ' ' + recObs.unit + ' · ' + recObs.note) : '');
      g.font = '500 18px "Microsoft YaHei","PingFang SC",sans-serif'; g.fillStyle = '#a8e6cf';
      g.fillText(obsLine.length > 56 ? obsLine.slice(0, 55) + '…' : obsLine, 28, ch - 24);
    }
    startRecording() {
      this.ensureRecorderCanvas();
      if (!this.recCanvas.captureStream || typeof MediaRecorder === 'undefined') {
        this.showToast('当前浏览器不支持画布录制，请使用新版 Chrome / Edge 打开。', 'warn'); return;
      }
      if (this.state.recording) return;
      if (this.state.busy) { this.showToast('请等待当前操作完成后再开始录制。', 'info'); return; }
      // 中低端档位关闭了 preserveDrawingBuffer：先同步渲染一帧再合成，保证起始帧不为空白
      try { this.update(0.0001); this.renderer.render(this.scene, this.camera); } catch (e) { }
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
      this._recScene = { name: this.currentScene().name, short: this.currentScene().short, total: this.steps.length };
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
          var recShort = (self._recScene && self._recScene.short) || self.currentScene().short;
          var name = '学补_蛋仔实验室_' + recShort + '_' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '-' + pad(d.getHours()) + pad(d.getMinutes()) + pad(d.getSeconds()) + '.' + ext;
          self.lastVideo.filename = name;
          self.lastVideo.url = url;
          self.exportRecording(blob, name, ext, url, type);
        }
      });
      try { rec.start(200); } catch (err) { this.showToast('录制启动失败：' + (err && err.message ? err.message : '未知错误'), 'warn'); return; }
      this.state.recording = true; this.state.recStart = performance.now();
      this.updateRecUI();
      this.showToast('开始录制。完成全部实验步骤后，将自动结束并导出复习录像。', 'info');
    }
    // 导出操作录像：桌面浏览器直接下载 blob；微信/手机浏览器里 blob 链接会被拦成「打不开该文件」或 0 字节，
    // 改为上传到服务端后走普通 HTTP 下载，并在微信内提供可播放的预览面板（可长按保存 / 在浏览器打开）。
    exportRecording(blob, name, ext, localUrl, mime) {
      var vMime = mime || (this.lastVideo && this.lastVideo.mime) || (/mp4/.test(ext || '') ? 'video/mp4' : 'video/webm');
      var ua = navigator.userAgent || '';
      var isWeChat = /MicroMessenger/i.test(ua);
      var isMobile = /Android|iPhone|iPad|iPod|Mobile|HarmonyOS/i.test(ua);
      if (!(isWeChat || isMobile) || !/^https?:$/.test(location.protocol)) {
        this._downloadUrl(localUrl, name);
        this.showToast('操作录像已导出：' + name + '（' + (blob.size / 1048576).toFixed(1) + ' MB）', 'good');
        return;
      }
      var self = this;
      self.lastVideo = self.lastVideo || { blob: blob, size: blob.size, mime: vMime };
      this.showToast('正在保存操作录像…（' + (blob.size / 1048576).toFixed(1) + ' MB）', 'info');
      this._uploadRecording(blob, name).then(function (info) {
        self.lastVideo.remoteUrl = info.url;
        self.lastVideo.remoteName = info.name || name;
        if (isWeChat) {
          // 微信内不自动跳转下载链接：直接点击下载在微信里常提示「打不开该文件」。
          // 改为在页面内展示视频预览 + 明确的保存入口，用户在微信里即可播放/长按保存。
          self._showExportPanel({ url: self._remoteInlineUrl(info.url), downloadUrl: info.url, name: info.name || name, size: blob.size, mode: 'remote', mime: vMime });
          self.showToast('操作录像已生成，可点击播放预览或保存录像文件。', 'good');
        } else {
          self._downloadUrl(info.url, info.name || name);
          self.showToast('操作录像已导出：' + name + '（' + (blob.size / 1048576).toFixed(1) + ' MB）', 'good');
        }
      }).catch(function (err) {
        // 上传不可用：在微信内不自动点 blob 链接（避免再次出现打不开/0 字节），改为本地预览 + 引导在浏览器打开。
        self._showExportPanel({ url: localUrl, downloadUrl: '', name: name, size: blob.size, mode: 'local', mime: vMime });
        var reason = (err && err.message) ? err.message : '网络不可用';
        self.showToast('微信内不能直接保存文件（' + reason + '）。已改为视频预览，可长按视频保存，或用右上角“…”选择在浏览器打开后导出。', 'warn');
      });
    }
    _remoteInlineUrl(url) { return url + (url.indexOf('?') >= 0 ? '&' : '?') + 'inline=1'; }
    _downloadUrl(url, name) {
      var a = document.createElement('a'); a.href = url; a.download = name || ''; a.style.display = 'none';
      document.body.appendChild(a); a.click();
      setTimeout(function () { try { a.remove(); } catch (e) { } }, 800);
    }
    _uploadRecording(blob, name) {
      var base = location.origin;
      return fetch(base + '/api.php?action=check_session', { credentials: 'include', cache: 'no-store' })
        .then(function (res) { return res.json().catch(function () { return null; }); })
        .then(function (json) {
          var csrf = json && json.csrf_token;
          if (!csrf) throw new Error('登录状态已失效');
          if (!json.success) throw new Error('请先登录后再导出录像');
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
          return { url: new URL(json.data.url, base).href, name: json.data.name || name };
        });
    }
    _showExportPanel(opts) {
      try {
        if (this._exportPreviewEl) { this._exportPreviewEl.remove(); this._exportPreviewEl = null; }
        var self = this;
        var box = document.createElement('div');
        box.className = 'egg-export-panel'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'false'); box.setAttribute('aria-label', '操作录像预览与保存');
        var head = document.createElement('div'); head.className = 'egg-export-head';
        var title = document.createElement('div'); title.className = 'egg-export-preview-title'; title.textContent = '操作录像 · ' + (opts.size / 1048576).toFixed(1) + ' MB';
        var close = document.createElement('button'); close.type = 'button'; close.className = 'egg-export-preview-close'; close.textContent = '×'; close.setAttribute('aria-label', '关闭录像预览');
        close.addEventListener('click', function () { box.remove(); if (self._exportPreviewEl === box) self._exportPreviewEl = null; });
        head.appendChild(title); head.appendChild(close);
        var video = document.createElement('video'); video.src = opts.url; video.controls = true; video.playsInline = true; video.preload = 'metadata'; video.setAttribute('playsinline', ''); video.setAttribute('webkit-playsinline', ''); video.setAttribute('aria-label', opts.name);
        var actions = document.createElement('div'); actions.className = 'egg-export-actions';
        if (opts.mode === 'remote' && opts.downloadUrl) {
          var save = document.createElement('a'); save.className = 'egg-export-save'; save.href = opts.downloadUrl; save.download = opts.name || ''; save.textContent = '保存录像文件';
          save.setAttribute('aria-label', '保存录像文件');
          actions.appendChild(save);
          var copy = document.createElement('button'); copy.type = 'button'; copy.className = 'egg-export-copy'; copy.textContent = '复制下载链接';
          copy.addEventListener('click', function () {
            var done = function () { copy.textContent = '已复制链接'; setTimeout(function () { copy.textContent = '复制下载链接'; }, 1800); };
            try {
              if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(opts.downloadUrl).then(done, function () { fallbackCopy(); }); }
              else fallbackCopy();
            } catch (e) { fallbackCopy(); }
            function fallbackCopy() {
              try { var ta = document.createElement('textarea'); ta.value = opts.downloadUrl; ta.style.cssText = 'position:fixed;left:-9999px;top:0'; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); done(); } catch (err) { }
            }
          });
          actions.appendChild(copy);
        }
        box.appendChild(head); box.appendChild(video);
        if (actions.childNodes.length) box.appendChild(actions);
        var hint = document.createElement('div'); hint.className = 'egg-export-preview-hint';
        hint.textContent = opts.mode === 'remote'
          ? '点击视频可播放预览；长按视频可保存到相册。若点「保存录像文件」后微信提示无法打开，请点右上角“…”选择「在浏览器打开」再下载。'
          : '长按视频可保存到相册；或点右上角“…”选择「在浏览器打开」后再导出录像文件。';
        box.appendChild(hint);
        this.modal.appendChild(box);
        this._exportPreviewEl = box;
      } catch (e) { /* 预览面板失败不影响提示 */ }
    }
    stopRecording(download) {
      var rec = this.mediaRecorder;
      if (!this.state.recording && (!rec || rec.state === 'inactive')) return;
      this._recWantDownload = download !== false;
      if (this.state.recAutoStop) { clearTimeout(this.state.recAutoStop); this.state.recAutoStop = null; }
      // 立即翻转状态：MediaRecorder.stop() 为异步，防止紧随其后的 resetExperiment 二次调用覆盖下载意图
      this.state.recording = false;
      this.updateRecUI();
      if (rec && rec.state !== 'inactive') { try { rec.stop(); } catch (e) { } }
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
      EggAudio.ensure();
      this.openState = true;
      this.modal.classList.remove('hidden');
      document.body.classList.add('egg-open');
      var self = this;
      this.lastT = performance.now();
      if (!this._running) { this._running = true; this.raf = requestAnimationFrame(this._animate); }
      requestAnimationFrame(function () { self.resize(); self.snapCamera(); self.lastT = performance.now(); });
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
      this.closeCatalog();
      this.setHoverStation(-1);
      this.openState = false; this.keys = {};
      this._running = false;
      try { cancelAnimationFrame(this.raf); } catch (e) { }
      if (this._exportPreviewEl) { try { this._exportPreviewEl.remove(); } catch (e) { } this._exportPreviewEl = null; }
      this.modal.classList.add('hidden');
      document.body.classList.remove('egg-open');
      if (this.onClose) this.onClose();
    }

    // ---------- 每帧更新 ----------
    update(dt) {
      var s = this.state, t = s.time;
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
      if (moving) { s.stepTimer = (s.stepTimer || 0) + dt; if (s.stepTimer > 0.30) { s.stepTimer = 0; EggAudio.play('move'); } }
      else s.stepTimer = 0.26;
      s.facing = angleLerp(s.facing, s.targetFacing, 1 - Math.exp(-dt * 10));
      var hop = s.completed ? Math.abs(Math.sin(t * 5.2)) * 0.12 : 0;
      this.eggRoot.position.set(s.eggPos.x, (moving ? Math.abs(Math.sin(t * 8)) * 0.055 : Math.sin(t * 2) * 0.014) + (s.acting ? Math.abs(Math.sin(t * 9)) * 0.025 : 0) + hop, s.eggPos.z);
      this.eggRoot.rotation.y = s.facing;
      this.eggRoot.rotation.x = s.acting ? -0.09 : (s.completed ? Math.sin(t * 5.2) * 0.05 : (moving ? Math.sin(t * 8) * 0.03 : 0));
      // 自然眨眼：每 3.6 秒快速眯眼一次
      if (this.eyeMeshes) {
        var blink = (t % 3.6) < 0.13 ? (1 - Math.abs((t % 3.6) - 0.065) / 0.065) : 0;
        var ey = 1 - blink * 0.88;
        this.eyeMeshes.forEach(function (o) {
          if (o.userData.baseScaleY === undefined) o.userData.baseScaleY = o.scale.y;
          o.scale.y = o.userData.baseScaleY * ey;
        });
      }
      if (this.arms) {
        if (s.completed) {
          this.arms[0].rotation.x = -1.55 + Math.sin(t * 9) * 0.22;
          this.arms[1].rotation.x = -1.55 - Math.sin(t * 9) * 0.22;
          this.arms[0].rotation.z = -0.32; this.arms[1].rotation.z = 0.32;
        } else if (s.acting) {
          this.arms[0].rotation.x = -1.05 + Math.sin(t * 10) * 0.18;
          this.arms[1].rotation.x = -0.92 - Math.sin(t * 10) * 0.18;
          this.arms[0].rotation.z = -0.1; this.arms[1].rotation.z = 0.1;
        } else {
          this.arms[0].rotation.x = moving ? Math.sin(t * 8) * 0.55 : Math.sin(t * 2) * 0.04;
          this.arms[1].rotation.x = moving ? -Math.sin(t * 8) * 0.55 : -Math.sin(t * 2) * 0.04;
          this.arms[0].rotation.z = -0.1; this.arms[1].rotation.z = 0.1;
        }
      }
      // 头顶反馈气泡与完成星点
      if (s.bubbleTimer > 0) {
        s.bubbleTimer = Math.max(0, s.bubbleTimer - dt);
        var pop = easeOutBack(Math.min(1, (1 - s.bubbleTimer) * 4)) * (s.bubbleTimer < 0.22 ? s.bubbleTimer / 0.22 : 1);
        var bScale = Math.max(0.01, 0.38 * pop);
        this.bubbleOk.visible = s.bubbleType === 'ok'; this.bubbleWarn.visible = s.bubbleType === 'warn';
        this.bubbleOk.scale.setScalar(bScale); this.bubbleWarn.scale.setScalar(bScale);
        this.bubbleOk.position.y = 1.56 + Math.sin(t * 6) * 0.03;
        this.bubbleWarn.position.y = 1.56 + Math.sin(t * 6) * 0.03;
      } else {
        this.bubbleOk.visible = false; this.bubbleWarn.visible = false;
      }
      if (s.starTimer > 0) {
        s.starTimer = Math.max(0, s.starTimer - dt);
        var sp = 1 - s.starTimer / 1.4;
        this.eggStars.visible = true; this.eggStars.rotation.y = t * 2.6;
        this.eggStars.children.forEach(function (o, idx) {
          var ang = idx * Math.PI / 4, rad = 0.44 + sp * 0.58;
          o.position.set(Math.cos(ang) * rad, 0.62 + Math.sin(sp * Math.PI) * 0.60 + (idx % 3) * 0.08, Math.sin(ang) * rad);
          o.scale.setScalar(Math.max(0.01, (1 - sp) * 0.95));
        });
      } else if (this.eggStars) this.eggStars.visible = false;
      var expected = s.completed ? -1 : this.steps[s.step].station;
      if ((s.busy || s.completed) && this.hoverStation >= 0) this.setHoverStation(-1);
      for (var j = 0; j < this.stations.length; j++) {
        var st = this.stations[j];
        var done = s.doneStations.indexOf(j) >= 0;
        var isExpected = j === expected;
        var isGuide = s.guideStation === j;
        var isHover = j === this.hoverStation && !s.busy && !s.completed;
        var col = done ? 0x34c08a : (isExpected ? 0xffb23f : st.def.color);
        st.ringMat.color.setHex(col); st.floorDisc.material.color.setHex(col);
        if (st.beam) { st.beam.material.color.setHex(col); st.beam.material.opacity = isExpected ? 0.46 + Math.sin(t * 4) * 0.08 : (isHover ? 0.34 + Math.sin(t * 6) * 0.05 : (done ? 0.12 : 0.08)); }
        if (st.backGlow) { st.backGlow.material.color.setHex(col); st.backGlow.material.opacity = isExpected ? 0.46 + Math.sin(t * 3) * 0.06 : (isHover ? 0.44 : (done ? 0.28 : 0.30)); }
        var pulse = isExpected ? 1 + Math.sin(t * 5) * 0.05 : (isHover ? 1.08 + Math.sin(t * 6) * 0.04 : 1);
        st.ring.scale.set(pulse, pulse, 1);
        if (st.prop) {
          var hs = isHover ? 1.05 + Math.sin(t * 6) * 0.02 : 1;
          st.prop.scale.setScalar((st.baseScale || 1.16) * hs);
        }
        st.floorDisc.material.opacity = 0.34 + (isExpected ? 0.18 + Math.sin(t * 4) * 0.08 : (isHover ? 0.14 : 0));
        st.ringMat.opacity = done ? 0.65 : 0.95;
        st.arrow.visible = isExpected || isGuide;
        if (st.arrow.visible) { st.arrow.position.y = 2.36 + Math.sin(t * 4) * 0.08; st.arrow.material.color.setHex(isGuide ? 0xffd35c : 0xffb23f); }
      }
      if (this.activeApparatus && this.activeApparatus.api && this.activeApparatus.api.update && s.apparatusActive) {
        this.activeApparatus.api.update(dt, t);
      }
      if (this.fx) this.fx.update(dt, t);
      if (this.showcase && this.showcase.group.visible) {
        this.showcaseT += dt;
        this.showcase.group.scale.setScalar(Math.max(0.01, easeOutBack(Math.min(1, this.showcaseT / 0.65))));
        this.showcase.item.rotation.y = t * 1.4;
        this.showcase.group.position.y = BENCH_TOP + 1.68 + Math.sin(t * 2.4) * 0.06;
      }
      if (s.inspect) {
        // 仪器特写：围绕中央装置环绕观察，拖动改角度、滚轮调距离
        var ang = s.inspectAngle || 0, dist = s.inspectDist || 2.9;
        var ki = 1 - Math.exp(-dt * 9);
        this.camera.position.x = lerp(this.camera.position.x, Math.sin(ang) * dist, ki);
        this.camera.position.y = lerp(this.camera.position.y, BENCH_TOP + 0.92 + dist * 0.15, ki);
        this.camera.position.z = lerp(this.camera.position.z, -1.86 + Math.cos(ang) * dist, ki);
        this.camLook.x = lerp(this.camLook.x, 0, ki);
        this.camLook.y = lerp(this.camLook.y, BENCH_TOP + 0.62, ki);
        this.camLook.z = lerp(this.camLook.z, -1.86, ki);
        this.camera.lookAt(this.camLook);
      } else {
        var focus = s.acting ? (s.focusX || 0) : 0;
        var camY = 2.55 + this.camDist * 0.14 - (s.acting ? 0.10 : 0);
        var txCam = s.eggPos.x * 0.48 + focus * 0.32, tzCam = s.eggPos.z + this.camDist - (s.acting ? 0.55 : 0);
        var k = 1 - Math.exp(-dt * (s.acting ? 4.6 : 3.4));
        this.camera.position.x = lerp(this.camera.position.x, txCam, k);
        this.camera.position.y = lerp(this.camera.position.y, camY, k);
        this.camera.position.z = lerp(this.camera.position.z, tzCam, k);
        this.camLook.x = lerp(this.camLook.x, s.eggPos.x * 0.30 + focus * 0.40, k);
        this.camLook.y = lerp(this.camLook.y, 1.02 + (s.acting ? 0.12 : 0), k);
        this.camLook.z = lerp(this.camLook.z, -1.25 - (s.acting ? 0.15 : 0), k);
        this.camera.lookAt(this.camLook);
      }
      if (s.recording && this.dom.recState) {
        var sec = Math.floor((performance.now() - s.recStart) / 1000);
        this.dom.recState.textContent = '● REC  ' + String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0');
      }
    }
    _needsActiveFrame() {
      var s = this.state;
      if (s.busy || s.acting || s.recording || s.apparatusActive) return true;
      if (s.anims && s.anims.length) return true;
      if (s.movingTo || this.keys.up || this.keys.down || this.keys.left || this.keys.right) return true;
      if (s.bubbleTimer > 0 || s.starTimer > 0) return true;
      if (this.showcase && this.showcase.group.visible) return true;
      if (s.completed || s.inspect) return true;
      return false;
    }
    animate(now) {
      if (!this.openState || this.modal.classList.contains('hidden')) { this._running = false; return; }
      this.raf = requestAnimationFrame(this._animate);
      // 切到后台标签页/被遮挡时不渲染，回来时重新计时，避免后台空转耗电
      if (typeof document !== 'undefined' && document.hidden) { this.lastT = now; return; }
      // 按档位限制帧率：high 不限帧；mid ≈30fps / 待机≈15fps；low ≈25fps / 待机≈10fps
      var gap = this._needsActiveFrame() ? this._activeGap : this._idleGap;
      if (gap && now - this._lastRenderAt < gap - 1) return;
      this._lastRenderAt = now;
      var rawDt = Math.max(0.001, (now - this.lastT) / 1000);
      var dt = Math.min(0.11, rawDt);
      this.lastT = now;
      this.state.time += Math.min(0.05, dt);
      this.update(dt);
      this.renderer.render(this.scene, this.camera);
      this.drawMicro();
      if (this.state.inspect) this.updateCalloutPositions();
      if (this.state.recording) {
        try { this.drawComposite(); } catch (e) { }
      }
    }
  }

  X.EggLab = EggLab;
})(window);

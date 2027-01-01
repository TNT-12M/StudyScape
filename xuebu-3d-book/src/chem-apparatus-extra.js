/* ============================================================
 * 有机化学扩展模型：回流 / 分液 / 柱色谱 / 抽滤 / 旋蒸 / 升华
 * 以及 3D 谱图台（NMR / IR / MS）与分子轨道模型
 * 统一 API：update(dt,t) toggle() setOn(v) isOn() reset() getReading()
 * ============================================================ */
(function (root) {
  var X = (root.Xuebu = root.Xuebu || {});
  var YA = new THREE.Vector3(0, 1, 0);
  function std(c, o) { return new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.46, metalness: 0.06 }, o || {})); }
  function glass(c, op) { return new THREE.MeshPhongMaterial({ color: c || 0xcfeaf2, transparent: true, opacity: op === undefined ? 0.26 : op, shininess: 140, specular: 0xffffff, side: THREE.DoubleSide, depthWrite: false }); }
  function liquid(c, op) { return new THREE.MeshPhongMaterial({ color: c, transparent: true, opacity: op === undefined ? 0.62 : op, shininess: 110, specular: 0xffffff, depthWrite: false }); }
  function M(geo, mat, x, y, z) { var m = new THREE.Mesh(geo, mat); if (x !== undefined) m.position.set(x || 0, y || 0, z || 0); m.castShadow = true; return m; }
  function tag(o, cid, sw) { o.traverse(function (m) { if (m.isMesh) { m.userData.componentId = cid; if (sw) m.userData.switch = true; } }); return o; }
  function tube(parent, pts, r, mat) {
    var v = pts.map(function (p) { return new THREE.Vector3(p[0], p[1], p[2]); });
    var geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(v), 64, r, 10, false);
    var m = new THREE.Mesh(geo, mat); m.castShadow = true; parent.add(m); return m;
  }
  function ring(parent, R, tr, mat, x, y, z) { var m = M(new THREE.TorusGeometry(R, tr, 8, 40), mat, x, y, z); m.rotation.x = Math.PI / 2; parent.add(m); return m; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function stand(parent, x, topY) {
    var g = new THREE.Group(); var metal = std(0x41525a, { metalness: 0.75, roughness: 0.35 });
    g.add(M(new THREE.BoxGeometry(0.72, 0.07, 0.5), metal, x, 0.035, 0));
    g.add(M(new THREE.CylinderGeometry(0.035, 0.035, topY, 12), metal, x, topY / 2, 0));
    parent.add(g); return g;
  }

  // ---------- 回流冷凝装置 ----------
  function buildReflux() {
    var g = new THREE.Group();
    var glassM = glass(0xbfe4ef, 0.28), rim = glass(0xe6f7fc, 0.72);
    var metal = std(0x3b4a51, { metalness: 0.72, roughness: 0.38 });
    var liquidM = liquid(0xe9a23b, 0.72), vaporM = liquid(0xffe0a3, 0.28);
    // 铁架台
    var st = stand(g, -0.82, 2.55);
    var clamp = new THREE.Group();
    var cbar = M(new THREE.CylinderGeometry(0.03, 0.03, 0.62, 10), metal, -0.5, 1.52, 0); cbar.rotation.z = Math.PI / 2; clamp.add(cbar);
    ring(clamp, 0.16, 0.03, metal, -0.19, 1.52, 0); tag(clamp, 'clamp'); g.add(clamp);
    // 圆底烧瓶
    var flask = new THREE.Group();
    flask.add(M(new THREE.SphereGeometry(0.42, 40, 28), glassM, 0, 0.47, 0));
    flask.add(M(new THREE.CylinderGeometry(0.13, 0.15, 0.46, 32, 1, true), glassM, 0, 1.06, 0));
    ring(flask, 0.135, 0.02, rim, 0, 1.28, 0); tag(flask, 'flask'); g.add(flask);
    var liq = M(new THREE.SphereGeometry(0.385, 32, 22), liquidM, 0, 0.43, 0); liq.scale.set(1, 0.78, 1); g.add(liq); tag(liq, 'liquid');
    // 球形冷凝管
    var cond = new THREE.Group();
    cond.add(M(new THREE.CylinderGeometry(0.16, 0.16, 1.25, 32, 1, true), glassM, 0, 1.78, 0));
    var inner = M(new THREE.CylinderGeometry(0.055, 0.055, 1.24, 20, 1, true), rim, 0, 1.78, 0); cond.add(inner);
    for (var i = 0; i < 5; i++) ring(cond, 0.115, 0.032, glassM, 0, 1.34 + i * 0.22, 0);
    ring(cond, 0.165, 0.026, rim, 0, 1.16, 0); ring(cond, 0.165, 0.026, rim, 0, 2.4, 0);
    tag(cond, 'condenser'); g.add(cond);
    // 冷凝水进出管
    var jacket = new THREE.Group();
    var waterM = std(0x4aa3de, { roughness: 0.35 });
    var w1 = M(new THREE.CylinderGeometry(0.045, 0.045, 0.34, 14), waterM, 0.34, 1.28, 0); w1.rotation.z = Math.PI / 2; jacket.add(w1);
    var w2 = M(new THREE.CylinderGeometry(0.045, 0.045, 0.34, 14), waterM, 0.34, 2.24, 0); w2.rotation.z = Math.PI / 2; jacket.add(w2);
    tag(jacket, 'jacket'); g.add(jacket);
    // 顶部干燥管
    var stem = new THREE.Group(); stem.add(M(new THREE.CylinderGeometry(0.055, 0.055, 0.3, 18, 1, true), rim, 0.12, 2.56, 0)); tag(stem, 'stem'); g.add(stem);
    // 电热套
    var heat = new THREE.Group();
    heat.add(M(new THREE.CylinderGeometry(0.55, 0.58, 0.34, 36), std(0x1f5a54, { roughness: 0.55 }), 0, 0.17, 0));
    heat.add(M(new THREE.CylinderGeometry(0.46, 0.46, 0.03, 32), std(0x3a2a22, { roughness: 0.6 }), 0, 0.35, 0));
    var kn = M(new THREE.CylinderGeometry(0.075, 0.075, 0.08, 20), std(0xe5ae47, { metalness: 0.5, roughness: 0.3 }), 0.32, 0.22, 0.54); kn.rotation.x = Math.PI / 2; heat.add(kn);
    tag(heat, 'heater', true); g.add(heat);
    var glowMat = new THREE.MeshBasicMaterial({ color: 0xff6a2a, transparent: true, opacity: 0 });
    var glow = M(new THREE.CylinderGeometry(0.47, 0.47, 0.18, 30, 1, true), glowMat, 0, 0.38, 0); g.add(glow);
    // 气泡与回流液滴
    var bubbles = [];
    for (var b = 0; b < 12; b++) {
      var bm = M(new THREE.SphereGeometry(0.028 + (b % 3) * 0.01, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff2cf, transparent: true, opacity: 0.85 }), 0, 0.36, 0);
      bm.userData.phase = b / 12; g.add(bm); bubbles.push(bm);
    }
    var drops = [];
    for (var d = 0; d < 6; d++) {
      var dm = M(new THREE.SphereGeometry(0.038, 12, 8), liquidM, 0, 1.2, 0); dm.scale.y = 1.5; dm.userData.phase = d / 6; g.add(dm); drops.push(dm);
    }
    var state = { on: false, t: 0 };
    function update(dt, elapsed) {
      var k = Math.min(1, dt * 6);
      glowMat.opacity += ((state.on ? 0.55 + Math.sin(elapsed * 6) * 0.12 : 0) - glowMat.opacity) * k;
      if (state.on) state.t += dt;
      for (var i = 0; i < bubbles.length; i++) {
        var bb = bubbles[i]; bb.visible = state.on;
        if (state.on) { var u = (bb.userData.phase + state.t * 0.42) % 1; bb.position.set(Math.sin(i * 2.1) * 0.22 * (1 - u * 0.4), 0.32 + u * 0.75, Math.cos(i * 1.7) * 0.18); bb.scale.setScalar(1 - u * 0.35); }
      }
      for (var j = 0; j < drops.length; j++) {
        var dd = drops[j]; dd.visible = state.on;
        if (state.on) { var v = (dd.userData.phase + state.t * 0.5) % 1; dd.position.set(Math.sin(j * 3.3) * 0.03, 2.1 - v * 1.35, 0.02); dd.scale.set(1, 1.4 + v * 0.6, 1); }
      }
      liq.position.y = 0.43 + (state.on ? Math.sin(elapsed * 5) * 0.006 : 0);
    }
    return { group: g, kind: 'apparatus', parts: { flask: flask, condenser: cond, heater: heat, jacket: jacket, clamp: clamp, bubbles: bubbles, drops: drops, glow: glow }, update: update, setOn: function (v) { state.on = !!v; if (state.on && state.t > 1e4) state.t = 0; }, isOn: function () { return state.on; }, toggle: function () { state.on = !state.on; return state.on; }, reset: function () { state.on = false; state.t = 0; }, getProgress: function () { return state.t ? 0.5 + 0.5 * Math.sin(state.t) : 0; } };
  }

  // ---------- 分液漏斗萃取 ----------
  function buildSeparatory() {
    var g = new THREE.Group();
    var glassM = glass(0xc7e9f4, 0.30), rim = glass(0xe8f8fd, 0.72);
    var metal = std(0x3b4a51, { metalness: 0.72, roughness: 0.38 });
    stand(g, -0.85, 2.55);
    var ring1 = ring(g, 0.25, 0.03, metal, -0.08, 1.95, 0); ring(g, 0.22, 0.025, metal, -0.08, 1.15, 0);
    // 梨形分液漏斗：颈+梨体+下管
    var funnel = new THREE.Group();
    funnel.add(M(new THREE.CylinderGeometry(0.09, 0.10, 0.34, 24, 1, true), glassM, 0, 2.3, 0));
    var pts = [];
    var prof = [[0.085, 1.08], [0.19, 1.14], [0.33, 1.32], [0.37, 1.58], [0.34, 1.84], [0.20, 2.05], [0.095, 2.14]];
    for (var i = 0; i < prof.length; i++) pts.push(new THREE.Vector2(prof[i][0], prof[i][1]));
    var bodyGeo = new THREE.LatheGeometry(pts, 36);
    funnel.add(new THREE.Mesh(bodyGeo, glassM));
    funnel.add(M(new THREE.CylinderGeometry(0.042, 0.042, 0.68, 18, 1, true), glassM, 0, 0.72, 0));
    funnel.add(M(new THREE.CylinderGeometry(0.095, 0.095, 0.05, 24), std(0x2c3d43, { roughness: 0.5 }), 0, 2.48, 0));
    tag(funnel, 'funnel'); g.add(funnel);
    // 两相液体（下相水/蓝色，上相有机/琥珀色）：用球体压扁表现梨形
    var lower = M(new THREE.SphereGeometry(0.30, 28, 20), liquid(0x3aa0d8, 0.72), 0, 1.38, 0); lower.scale.set(0.92, 0.82, 0.92); g.add(lower); tag(lower, 'lower');
    var upper = M(new THREE.SphereGeometry(0.30, 28, 18), liquid(0xe7a13a, 0.72), 0, 1.62, 0); upper.scale.set(1.05, 0.62, 1.05); g.add(upper); tag(upper, 'upper');
    // 旋塞
    var stop = new THREE.Group();
    stop.add(M(new THREE.CylinderGeometry(0.085, 0.085, 0.2, 24), glassM, 0, 1.03, 0));
    var handle = M(new THREE.BoxGeometry(0.42, 0.055, 0.09), std(0x2f8a9c, { roughness: 0.4 }), 0.13, 1.03, 0); stop.add(handle);
    stop.add(M(new THREE.SphereGeometry(0.055, 14, 10), std(0xd8483b, { roughness: 0.35 }), 0.35, 1.03, 0));
    tag(stop, 'stopcock', true); g.add(stop);
    // 接收烧杯
    var beaker = new THREE.Group();
    beaker.add(M(new THREE.CylinderGeometry(0.34, 0.31, 0.62, 34, 1, true), glassM, 0.05, 0.33, 0));
    beaker.add(M(new THREE.CylinderGeometry(0.31, 0.31, 0.035, 30), glassM, 0.05, 0.02, 0));
    tag(beaker, 'beaker'); g.add(beaker);
    var collected = M(new THREE.CylinderGeometry(0.30, 0.29, 0.36, 30), liquid(0x3aa0d8, 0.65), 0.05, 0.18, 0); collected.scale.y = 0.02; g.add(collected);
    // 下落液滴
    var drops = [];
    for (var d = 0; d < 7; d++) { var dm = M(new THREE.SphereGeometry(0.035, 10, 8), liquid(0x3aa0d8, 0.82), 0.02, 0.6, 0); dm.visible = false; g.add(dm); drops.push(dm); }
    var state = { on: false, t: 0 };
    function update(dt, elapsed) {
      var k = Math.min(1, dt * 2.6);
      if (state.on) state.t = Math.min(1, state.t + dt * 0.18);
      var drain = state.t;
      var h = (1 - drain * 0.92);
      lower.scale.y = Math.max(0.03, 0.82 * h); lower.position.y = 1.78 - 0.4 * h;
      upper.scale.y = Math.max(0.25, 0.62 * (1 - drain * 0.25)); upper.position.y = 1.94 - 0.12 * Math.max(0.25, 1 - drain * 0.25);
      handle.rotation.y = state.on ? Math.sin(elapsed * 2.2) * 0.25 + 0.6 : 0;
      collected.scale.y = 0.02 + drain * 0.94; collected.position.y = 0.02 + 0.18 * (0.02 + drain * 0.94);
      for (var i = 0; i < drops.length; i++) {
        var d = drops[i]; d.visible = state.on && state.t < 0.99;
        if (d.visible) { var u = ((i / drops.length) + elapsed * 1.1) % 1; d.position.set(0.02, 0.92 - u * 0.82, 0); d.scale.set(1, 1.3 + u, 1); }
      }
    }
    return { group: g, kind: 'apparatus', parts: { lower: lower, upper: upper, collected: collected, drops: drops, stop: stop, handle: handle }, update: update, setOn: function (v) { state.on = !!v; if (state.on && state.t >= 0.999) state.t = 0; }, isOn: function () { return state.on && state.t < 0.999; }, toggle: function () { state.on = !state.on; if (state.on && state.t >= 0.999) state.t = 0; return state.on; }, reset: function () { state.on = false; state.t = 0; }, getProgress: function () { return state.t; } };
  }

  // ---------- 柱色谱 ----------
  function buildChromatography() {
    var g = new THREE.Group();
    var glassM = glass(0xc4e6f2, 0.24), rim = glass(0xe6f7fc, 0.68);
    var metal = std(0x3b4a51, { metalness: 0.7, roughness: 0.4 });
    stand(g, -0.78, 2.55);
    var col = new THREE.Group();
    col.add(M(new THREE.CylinderGeometry(0.17, 0.17, 1.95, 32, 1, true), glassM, 0, 1.5, 0));
    col.add(M(new THREE.CylinderGeometry(0.06, 0.06, 0.42, 18, 1, true), glassM, 0, 0.36, 0));
    col.add(M(new THREE.CylinderGeometry(0.095, 0.095, 0.45, 24, 1, true), glassM, 0, 2.66, 0));
    ring(col, 0.115, 0.03, rim, 0, 2.42, 0); ring(col, 0.18, 0.025, rim, 0, 2.48, 0);
    tag(col, 'column'); g.add(col);
    var silica = M(new THREE.CylinderGeometry(0.152, 0.152, 1.55, 30), std(0xf5f1e6, { roughness: 0.95, transparent: true, opacity: 0.78 }), 0, 1.32, 0); g.add(silica); tag(silica, 'silica');
    var frit = M(new THREE.CylinderGeometry(0.15, 0.15, 0.035, 24), std(0xbfc8cc, { roughness: 0.7 }), 0, 0.55, 0); g.add(frit);
    var solvent = M(new THREE.CylinderGeometry(0.166, 0.166, 0.16, 26), liquid(0xb9dff2, 0.24), 0, 2.38, 0); g.add(solvent); tag(solvent, 'solvent');
    // 彩色样品带
    var bands = [];
    var cols = [0xe9653a, 0xd24b8a, 0x4f9c52];
    for (var i = 0; i < 3; i++) {
      var m = M(new THREE.CylinderGeometry(0.148, 0.148, 0.085, 28), liquid(cols[i], 0.9), 0, 2.22 - i * 0.02, 0);
      m.userData.baseY = 2.22 - i * 0.02; m.userData.speed = 0.075 + i * 0.055; m.userData.start = i * 0.05; g.add(m); bands.push(m);
    }
    // 旋塞/活塞
    var stop = new THREE.Group(); stop.add(M(new THREE.CylinderGeometry(0.085, 0.085, 0.16, 22), glassM, 0, 0.42, 0)); stop.add(M(new THREE.BoxGeometry(0.34, 0.05, 0.08), std(0x2f8a9c), 0.08, 0.42, 0)); tag(stop, 'stopcock', true); g.add(stop);
    // 锥形瓶接收
    var flask = new THREE.Group();
    var fpx = [[0.05, 0.0], [0.3, 0.0], [0.32, 0.05], [0.2, 0.45], [0.065, 0.75], [0.06, 0.92], [0.08, 0.94]];
    var fp = []; for (var j = 0; j < fpx.length; j++) fp.push(new THREE.Vector2(fpx[j][0], fpx[j][1]));
    flask.add(new THREE.Mesh(new THREE.LatheGeometry(fp, 30), glassM));
    tag(flask, 'flask'); g.add(flask);
    var frac = M(new THREE.CylinderGeometry(0.19, 0.19, 0.2, 26), liquid(0x3aa0d8, 0.6), 0, 0.14, 0); frac.scale.y = 0.05; g.add(frac);
    var drops = [];
    for (var d = 0; d < 5; d++) { var dm = M(new THREE.SphereGeometry(0.03, 10, 8), liquid(0x4f9c52, 0.85), 0, 0.3, 0); dm.visible = false; g.add(dm); drops.push(dm); }
    var state = { on: false, t: 0 };
    function update(dt, elapsed) {
      if (state.on) state.t = Math.min(1, state.t + dt * 0.075);
      for (var i = 0; i < bands.length; i++) {
        var b = bands[i]; var u = Math.max(0, Math.min(1, (state.t - b.userData.start) / (0.85 - i * 0.16)));
        b.position.y = Math.max(0.62, b.userData.baseY - u * 1.45);
        b.visible = b.position.y > 0.6;
      }
      frac.scale.y = 0.05 + state.t * 0.9; frac.position.y = 0.06 + 0.1 * state.t;
      for (var j = 0; j < drops.length; j++) {
        var d = drops[j]; d.visible = state.on && state.t > 0.2 && state.t < 0.98;
        if (d.visible) { var uu = ((j / drops.length) + elapsed * 0.9) % 1; d.position.set(0, 0.8 - uu * 0.52, 0); d.material.color.setHex([0xe9653a, 0xd24b8a, 0x4f9c52][Math.floor(elapsed * 1.6 + j) % 3]); }
      }
    }
    return { group: g, kind: 'apparatus', parts: { bands: bands, frac: frac, drops: drops, solvent: solvent }, update: update, setOn: function (v) { state.on = !!v; if (state.on && state.t >= 0.999) state.t = 0; }, isOn: function () { return state.on && state.t < 0.999; }, toggle: function () { state.on = !state.on; if (state.on && state.t >= 0.999) state.t = 0; return state.on; }, reset: function () { state.on = false; state.t = 0; }, getProgress: function () { return state.t; } };
  }

  // ---------- 减压抽滤 ----------
  function buildFiltration() {
    var g = new THREE.Group();
    var glassM = glass(0xc8e8f3, 0.28), rim = glass(0xe6f7fc, 0.68);
    var porcelain = std(0xf2efe6, { roughness: 0.35, metalness: 0.02 });
    // 抽滤瓶
    var flask = new THREE.Group();
    var pts = [[0.1, 0], [0.42, 0], [0.46, 0.06], [0.44, 0.55], [0.3, 0.86], [0.115, 1.02], [0.11, 1.14], [0.14, 1.14]];
    var vs = []; for (var i = 0; i < pts.length; i++) vs.push(new THREE.Vector2(pts[i][0], pts[i][1]));
    flask.add(new THREE.Mesh(new THREE.LatheGeometry(vs, 36), glassM));
    // 支管
    var arm = M(new THREE.CylinderGeometry(0.07, 0.07, 0.46, 20, 1, true), glassM, 0.58, 0.92, 0); arm.rotation.z = Math.PI / 2; arm.userData.componentId = 'flask'; flask.add(arm);
    tag(flask, 'flask'); g.add(flask);
    // 布氏漏斗
    var funnel = new THREE.Group();
    funnel.add(M(new THREE.CylinderGeometry(0.48, 0.12, 0.34, 36, 1, true), porcelain, 0, 1.42, 0));
    ring(funnel, 0.48, 0.045, porcelain, 0, 1.59, 0);
    funnel.add(M(new THREE.CylinderGeometry(0.055, 0.055, 0.38, 20, 1, true), glassM, 0, 1.14, 0));
    funnel.add(M(new THREE.CylinderGeometry(0.10, 0.22, 0.06, 30), porcelain, 0, 1.3, 0));
    tag(funnel, 'funnel'); g.add(funnel);
    // 滤纸与滤饼
    var paper = M(new THREE.CylinderGeometry(0.40, 0.40, 0.03, 36), std(0xfffdf6, { roughness: 0.95, side: THREE.DoubleSide }), 0, 1.315, 0); g.add(paper); tag(paper, 'paper');
    var cake = M(new THREE.CylinderGeometry(0.26, 0.29, 0.09, 28), std(0xfbf8ec, { roughness: 0.98 }), 0, 1.34, 0); cake.scale.set(0.25, 0.1, 0.25); g.add(cake); tag(cake, 'cake');
    // 滤液
    var filt = M(new THREE.CylinderGeometry(0.39, 0.4, 0.34, 30), liquid(0x3aa0d8, 0.62), 0, 0.24, 0); filt.scale.y = 0.05; g.add(filt); tag(filt, 'filtrate');
    // 真空管
    var vac = new THREE.Group(); var vt = tube(vac, [[0.78, 0.92, 0], [1.02, 0.92, 0], [1.12, 0.8, 0], [1.12, 0.3, 0]], 0.035, std(0x2f8a9c, { roughness: 0.4 })); tag(vac, 'vacuum'); g.add(vac);
    var drops = [];
    for (var d = 0; d < 6; d++) { var dm = M(new THREE.SphereGeometry(0.033, 10, 8), liquid(0x3aa0d8, 0.85), 0, 0.97, 0); dm.visible = false; g.add(dm); drops.push(dm); }
    var state = { on: false, t: 0 };
    function update(dt, elapsed) {
      if (state.on) state.t = Math.min(1, state.t + dt * 0.13);
      filt.scale.y = 0.05 + state.t * 0.88; filt.position.y = 0.06 + 0.15 * state.t;
      cake.scale.set(0.25 + state.t * 0.92, 0.1 + state.t * 1.2, 0.25 + state.t * 0.92); cake.position.y = 1.34 + 0.04 * state.t;
      for (var j = 0; j < drops.length; j++) {
        var d = drops[j]; d.visible = state.on && state.t < 0.99;
        if (d.visible) { var u = ((j / drops.length) + elapsed * 1.2) % 1; d.position.set(Math.sin(j * 2) * 0.02, 1.1 - u * 0.25, Math.cos(j * 2) * 0.02); }
      }
    }
    return { group: g, kind: 'apparatus', parts: { cake: cake, filt: filt, drops: drops }, update: update, setOn: function (v) { state.on = !!v; if (state.on && state.t >= 0.999) state.t = 0; }, isOn: function () { return state.on && state.t < 0.999; }, toggle: function () { state.on = !state.on; if (state.on && state.t >= 0.999) state.t = 0; return state.on; }, reset: function () { state.on = false; state.t = 0; }, getProgress: function () { return state.t; } };
  }

  // ---------- 旋转蒸发仪 ----------
  function buildRotavap() {
    var g = new THREE.Group();
    var glassM = glass(0xc8e8f3, 0.28), rim = glass(0xe6f7fc, 0.65);
    var metal = std(0xdfe4e6, { metalness: 0.35, roughness: 0.42 });
    var dark = std(0x273b3f, { metalness: 0.3, roughness: 0.45 });
    // 底座
    g.add(M(new THREE.BoxGeometry(2.7, 0.12, 0.9), dark, 0, 0.06, 0));
    g.add(M(new THREE.BoxGeometry(0.55, 0.55, 0.6), std(0x2c6963, { roughness: 0.5 }), 0.0, 0.36, 0));
    g.add(M(new THREE.BoxGeometry(0.34, 0.62, 0.46), std(0x286762, { roughness: 0.5 }), 0.75, 0.7, 0));
    // 水浴锅
    var bath = new THREE.Group();
    bath.add(M(new THREE.CylinderGeometry(0.55, 0.55, 0.36, 36, 1, true), std(0x8c9a9c, { metalness: 0.65, roughness: 0.32 }), -0.55, 0.42, 0));
    bath.add(M(new THREE.CylinderGeometry(0.55, 0.55, 0.04, 36), std(0x6b7a7c, { metalness: 0.65, roughness: 0.35 }), -0.55, 0.24, 0));
    tag(bath, 'bath'); g.add(bath);
    var water = M(new THREE.CylinderGeometry(0.52, 0.52, 0.08, 34), liquid(0x3b9fd6, 0.55), -0.55, 0.53, 0); g.add(water); tag(water, 'bathwater');
    // 蒸发瓶（绕自身轴旋转：放在旋转组里）
    var rot = new THREE.Group(); rot.position.set(-0.18, 0.98, 0); rot.rotation.z = 0.72; g.add(rot);
    var flask = new THREE.Group(); flask.add(M(new THREE.SphereGeometry(0.33, 36, 24), glassM, -0.05, 0, 0)); flask.add(M(new THREE.CylinderGeometry(0.055, 0.075, 0.42, 20, 1, true), glassM, 0.22, 0, 0));
    var fliq = M(new THREE.SphereGeometry(0.28, 28, 20), liquid(0xe7a23b, 0.72), -0.05, -0.03, 0); fliq.scale.set(1, 0.55, 1); flask.add(fliq);
    rot.add(flask); tag(flask, 'flask'); g.add(rot);
    // 蒸气导管 + 冷凝管（斜立）
    var cond = new THREE.Group();
    var cpts = [[0.36, 1.02, 0], [0.72, 1.06, 0], [0.86, 1.25, 0], [0.9, 1.55, 0], [0.92, 2.1, 0]];
    tube(cond, cpts, 0.07, glassM);
    var coil = M(new THREE.CylinderGeometry(0.16, 0.16, 1.05, 26, 1, true), glassM, 0.92, 1.9, 0); coil.rotation.z = 0.06; cond.add(coil);
    var inner = M(new THREE.CylinderGeometry(0.065, 0.065, 1.0, 20, 1, true), rim, 0.92, 1.9, 0); inner.rotation.z = 0.06; cond.add(inner);
    tag(cond, 'condenser'); g.add(cond);
    // 接收瓶
    var rec = new THREE.Group(); rec.add(M(new THREE.SphereGeometry(0.28, 32, 22), glassM, 0.9, 0.36, 0)); rec.add(M(new THREE.CylinderGeometry(0.06, 0.08, 0.26, 18, 1, true), glassM, 0.9, 0.68, 0)); tag(rec, 'receiver'); g.add(rec);
    var rliq = M(new THREE.SphereGeometry(0.23, 24, 18), liquid(0x3aa0d8, 0.7), 0.9, 0.34, 0); rliq.scale.y = 0.03; g.add(rliq);
    // 真空管
    var vac = new THREE.Group(); tube(vac, [[1.15, 1.55, 0], [1.32, 1.55, 0], [1.36, 0.3, 0]], 0.035, std(0x2f8a9c)); tag(vac, 'vacuum'); g.add(vac);
    var vapor = [];
    for (var i = 0; i < 8; i++) { var vm = M(new THREE.SphereGeometry(0.028, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffe4b0, transparent: true, opacity: 0.75 }), 0, 0, 0); vm.visible = false; g.add(vm); vapor.push(vm); }
    var state = { on: false, t: 0 };
    function update(dt, elapsed) {
      if (state.on) state.t = Math.min(1, state.t + dt * 0.12);
      if (state.on) rot.rotation.x += dt * 7.5;
      fliq.scale.y = Math.max(0.12, 0.55 * (1 - state.t * 0.9)); fliq.position.y = -0.03 - 0.16 * (0.55 - fliq.scale.y);
      rliq.scale.y = 0.03 + 0.9 * state.t; rliq.position.y = 0.18 + 0.1 * state.t;
      for (var i = 0; i < vapor.length; i++) { var v = vapor[i]; v.visible = state.on && state.t < 0.99; if (v.visible) { var u = ((i / vapor.length) + elapsed * 0.45) % 1; v.position.set(lerp(0.5, 0.92, u), lerp(1.02, 1.9, u), Math.sin(i * 2) * 0.05); } }
    }
    return { group: g, kind: 'apparatus', parts: { rot: rot, fliq: fliq, rliq: rliq, water: water, vapor: vapor }, update: update, setOn: function (v) { state.on = !!v; if (state.on && state.t >= 0.999) state.t = 0; }, isOn: function () { return state.on && state.t < 0.999; }, toggle: function () { state.on = !state.on; if (state.on && state.t >= 0.999) state.t = 0; return state.on; }, reset: function () { state.on = false; state.t = 0; rot.rotation.x = 0; }, getProgress: function () { return state.t; } };
  }

  // ---------- 升华装置 ----------
  function buildSublimation() {
    var g = new THREE.Group();
    var glassM = glass(0xc8e8f3, 0.25), rim = glass(0xe6f7fc, 0.66);
    var glass2 = glass(0x9fd9ee, 0.42);
    // 加热底座
    g.add(M(new THREE.CylinderGeometry(0.56, 0.6, 0.22, 34), std(0x1f5a54, { roughness: 0.55 }), 0, 0.11, 0));
    var hot = M(new THREE.CylinderGeometry(0.42, 0.42, 0.03, 28), std(0xd9573a, { roughness: 0.6 }), 0, 0.235, 0); g.add(hot); tag(hot, 'heater');
    // 外层烧杯/钟罩（透明）
    var flask = new THREE.Group();
    flask.add(M(new THREE.CylinderGeometry(0.46, 0.42, 1.15, 36, 1, true), glassM, 0, 0.82, 0));
    flask.add(M(new THREE.CylinderGeometry(0.42, 0.42, 0.04, 32), glassM, 0, 0.25, 0));
    var dome = M(new THREE.SphereGeometry(0.47, 30, 16, 0, Math.PI * 2, 0, Math.PI / 2), glassM, 0, 1.38, 0); dome.scale.y = 0.45; flask.add(dome);
    tag(flask, 'flask'); g.add(flask);
    // 冷指（插入顶部）
    var cold = new THREE.Group();
    cold.add(M(new THREE.CylinderGeometry(0.13, 0.13, 0.8, 24, 1, true), glass2, 0, 1.78, 0));
    var bulb = M(new THREE.SphereGeometry(0.2, 26, 20), glass2, 0, 1.27, 0); bulb.scale.y = 1.2; cold.add(bulb);
    cold.add(M(new THREE.CylinderGeometry(0.15, 0.15, 0.06, 24), std(0x37474f, { roughness: 0.5 }), 0, 2.2, 0));
    cold.add(M(new THREE.CylinderGeometry(0.06, 0.06, 0.16, 16), glass2, 0.22, 2.2, 0));
    tag(cold, 'coldfinger'); g.add(cold);
    // 原料固体粉末（紫色碘/萘风格）
    var solidMat = std(0x6f3fa0, { roughness: 0.85 });
    var solid = M(new THREE.CylinderGeometry(0.3, 0.34, 0.16, 28), solidMat, 0, 0.33, 0); g.add(solid); tag(solid, 'solid');
    // 冷指上凝华晶体
    var crystals = [];
    for (var i = 0; i < 20; i++) {
      var cm = M(new THREE.OctahedronGeometry(0.035 + (i % 3) * 0.012, 0), std(i % 2 ? 0x6d3fa2 : 0x8e63c4, { roughness: 0.4, metalness: 0.15 }), 0, 1.27, 0);
      cm.visible = false; g.add(cm); crystals.push(cm);
    }
    // 蒸气粒子
    var vapor = [];
    for (var j = 0; j < 14; j++) { var vm = M(new THREE.SphereGeometry(0.024, 8, 6), new THREE.MeshBasicMaterial({ color: 0xb98fe6, transparent: true, opacity: 0.65 }), 0, 0.4, 0); vm.visible = false; g.add(vm); vapor.push(vm); }
    var state = { on: false, t: 0 };
    function update(dt, elapsed) {
      if (state.on) state.t = Math.min(1, state.t + dt * 0.1);
      solid.scale.set(1 - state.t * 0.55, Math.max(0.2, 1 - state.t * 0.75), 1 - state.t * 0.55);
      hot.material.emissive && hot.material.emissive.setHex(state.on ? 0x6a1c0c : 0x000000);
      for (var i = 0; i < vapor.length; i++) { var v = vapor[i]; v.visible = state.on && state.t < 0.99; if (v.visible) { var u = ((i / vapor.length) + elapsed * 0.25) % 1; v.position.set(Math.sin(i * 2.3) * 0.25 * (1 - u * 0.6), 0.4 + u * 0.88, Math.cos(i * 1.9) * 0.25 * (1 - u * 0.6)); } }
      for (var j = 0; j < crystals.length; j++) {
        var c = crystals[j], k = j / crystals.length;
        c.visible = state.t > k * 0.9 + 0.05;
        if (c.visible) { var a = j * 2.4, yy = 1.08 + (j % 5) * 0.075; c.position.set(Math.sin(a) * 0.13 * Math.sqrt(1 - Math.pow((yy - 1.27) / 0.24, 2) + 0.05), yy, Math.cos(a) * 0.13); c.rotation.y = elapsed + j; }
      }
    }
    return { group: g, kind: 'apparatus', parts: { solid: solid, crystals: crystals, vapor: vapor, hot: hot }, update: update, setOn: function (v) { state.on = !!v; if (state.on && state.t >= 0.999) state.t = 0; }, isOn: function () { return state.on && state.t < 0.999; }, toggle: function () { state.on = !state.on; if (state.on && state.t >= 0.999) state.t = 0; return state.on; }, reset: function () { state.on = false; state.t = 0; }, getProgress: function () { return state.t; } };
  }

  // ---------- 3D 谱图台（NMR/IR/MS） ----------
  var SPEC = {
    nmr: { title: '¹H NMR', xlabel: '化学位移 δ / ppm', range: [0, 10], peaks: [
      { x: 0.9, h: 0.9, w: 0.16, label: 'δ 0.9 · 三重峰 (t)', desc: '邻近 CH₂ 的 CH₃：受相邻 2 个等价氢耦合裂分为三重峰（n+1=3），处于高场烷基区。', color: 0x2b8f86 },
      { x: 2.1, h: 0.62, w: 0.13, label: 'δ 2.1 · 单峰 (s)', desc: '与羰基或杂原子相邻、无邻氢的甲基/亚甲基，表现为单峰，常略去活泼氢。', color: 0x2b8f86 },
      { x: 3.65, h: 0.78, w: 0.2, label: 'δ 3.65 · 四重峰 (q)', desc: '与氧相连的 CH₂：去屏蔽使 δ 增大；相邻 CH₃ 使信号裂分为四重峰（n+1=4）。', color: 0xd06a2c },
      { x: 7.26, h: 0.52, w: 0.3, label: 'δ 7.26 · 芳环多重峰', desc: '苯环上的氢处于强去屏蔽区，出现在 δ 7–8；复杂偶合表现为多重峰。', color: 0x3a6fa8 } ] },
    ir: { title: 'IR 红外光谱', xlabel: '波数 / cm⁻¹（示意）', range: [4000, 600], peaks: [
      { x: 3350, h: 0.72, w: 220, label: '3350 cm⁻¹ · O—H 伸缩', desc: '醇/酚 O—H 伸缩通常宽而强（3300–3600）；氢键使其更宽。', color: 0x2b8f86 },
      { x: 2960, h: 0.82, w: 130, label: '2960 cm⁻¹ · C—H 伸缩', desc: '饱和 sp³ C—H 伸缩位于 3000 cm⁻¹ 以下（2850–2960）；不饱和 C—H 在 3000 以上。', color: 0x2b8f86 },
      { x: 1715, h: 1.0, w: 85, label: '1715 cm⁻¹ · C=O 伸缩', desc: '羰基 C=O 强吸收，位置随羰基类型（醛酮、酯、酰胺、酸）变化，是 IR 最重要的特征峰。', color: 0xd06a2c },
      { x: 1050, h: 0.66, w: 110, label: '1050 cm⁻¹ · C—O 伸缩', desc: '醇/醚/酯的 C—O 单键伸缩，常在指纹区 1000–1300 cm⁻¹，吸收强。', color: 0x3a6fa8 } ] },
    ms: { title: 'EI-MS 质谱', xlabel: '质荷比 m/z', range: [10, 120], peaks: [
      { x: 43, h: 1.0, w: 1.1, label: 'm/z 43 · 基峰', desc: '相对丰度 100% 的基峰，常是稳定的酰基正离子 CH₃CO⁺ 等碎片，可用于推断结构片段。', color: 0xd06a2c },
      { x: 58, h: 0.62, w: 1.1, label: 'm/z 58 · 重排碎片', desc: '经麦氏重排（McLafferty）等裂解产生的偶电子离子峰，常提示羰基 γ-H 的存在。', color: 0x2b8f86 },
      { x: 72, h: 0.36, w: 1.0, label: 'm/z 72', desc: '分子离子或较大碎片离子；分子离子峰对应相对分子质量（单电荷）。', color: 0x2b8f86 },
      { x: 99, h: 0.22, w: 1.0, label: 'm/z 99', desc: '含同位素或失氢/加氢的碎片峰，需结合氮规则与同位素峰群判断元素组成。', color: 0x3a6fa8 } ] }
  };
  function buildSpectrum(model) {
    var variant = (model && model.variant) || 'nmr';
    var spec = SPEC[variant] || SPEC.nmr;
    var g = new THREE.Group();
    var base = new THREE.Group();
    base.add(M(new THREE.BoxGeometry(3.0, 0.08, 1.0), std(0x1b3d39, { roughness: 0.55 }), 0, 0.04, 0));
    base.add(M(new THREE.BoxGeometry(2.7, 0.035, 0.68), std(0xf7f2e5, { roughness: 0.85 }), 0, 0.095, 0));
    // 坐标轴
    var axisM = std(0x203c35, { roughness: 0.5 });
    base.add(M(new THREE.BoxGeometry(2.45, 0.022, 0.032), axisM, 0, 0.16, 0.28));
    base.add(M(new THREE.BoxGeometry(0.025, 0.95, 0.035), axisM, -1.22, 0.62, 0.28));
    // 刻度线
    for (var i = 0; i <= 10; i++) {
      var tk = M(new THREE.BoxGeometry(0.014, i % 5 === 0 ? 0.14 : 0.08, 0.03), axisM, -1.12 + i * 0.235, 0.16, 0.28); base.add(tk);
    }
    tag(base, 'switch', true); g.add(base);
    var bars = []; var range = spec.range;
    spec.peaks.forEach(function (pk, idx) {
      var frac = (pk.x - range[0]) / (range[1] - range[0]);
      if (variant === 'ir') frac = 1 - frac; // 4000 在左 → 600 在右：从原范围映射
      var x = -1.05 + frac * 2.1;
      var h = 0.18 + pk.h * 0.78;
      var geo = new THREE.BoxGeometry(Math.max(0.055, 2.1 * pk.w / Math.abs(range[1]-range[0])), h, 0.085);
      geo.translate(0, h / 2, 0);
      var mat = new THREE.MeshStandardMaterial({ color: pk.color, roughness: 0.35, metalness: 0.12, emissive: pk.color, emissiveIntensity: 0.12, transparent: true, opacity: 0.94 });
      var bar = new THREE.Mesh(geo, mat); bar.position.set(x, 0.12, 0.16 - idx * 0.06); bar.castShadow = true;
      bar.userData.componentId = 'peak_' + idx; bar.userData.peak = true; g.add(bar); bars.push(bar);
      // 顶端发光球
      var cap = M(new THREE.SphereGeometry(0.045, 14, 10), new THREE.MeshBasicMaterial({ color: pk.color }), x, h + 0.13, bar.position.z); cap.userData.peak = true; cap.userData.componentId = 'peak_' + idx; g.add(cap); bars[bars.length - 1].userData.cap = cap;
    });
    // 扫描光标
    var cursorMat = new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.75 });
    var cursor = M(new THREE.BoxGeometry(0.035, 1.05, 0.045), cursorMat, -1.05, 0.68, 0.2); cursor.visible = false; g.add(cursor);
    var state = { on: false, t: 0, idx: 0 };
    function update(dt, elapsed) {
      for (var k = 0; k < bars.length; k++) {
        var bar = bars[k], target = state.on ? 1.12 + Math.sin(elapsed * 3 + k * 1.2) * 0.07 : 1.0;
        bar.scale.y += (target - bar.scale.y) * Math.min(1, dt * 5);
        var top = 0.12 + (bar.geometry.parameters.height) * bar.scale.y;
        if (bar.userData.cap) { bar.userData.cap.position.y = top + 0.01; bar.userData.cap.scale.setScalar(state.on ? 1 + Math.sin(elapsed * 4 + k) * 0.25 : 0.8); }
        bar.material.emissiveIntensity = 0.12 + (state.on ? 0.2 + Math.sin(elapsed * 3 + k) * 0.1 : 0);
      }
      if (state.on) { state.t = (state.t + dt * 0.22) % 1; cursor.visible = true; cursor.position.x = -1.05 + state.t * 2.1; state.idx = Math.min(bars.length - 1, Math.floor(state.t * bars.length)); }
      else cursor.visible = false;
    }
    var api = { group: g, kind: 'apparatus', parts: { bars: bars, cursor: cursor }, update: update, setOn: function (v) { state.on = !!v; }, isOn: function () { return state.on; }, toggle: function () { state.on = !state.on; return state.on; }, reset: function () { state.on = false; state.t = 0; }, getReading: function () { return spec.title + ' · ' + spec.xlabel; } };
    return api;
  }

  // ---------- 分子轨道模型 ----------
  function buildOrbital() {
    var g = new THREE.Group();
    var cMat = std(0x3b4c54, { roughness: 0.4, metalness: 0.1 });
    var plusMat = new THREE.MeshPhongMaterial({ color: 0xe0553f, transparent: true, opacity: 0.55, shininess: 90, side: THREE.DoubleSide, depthWrite: false });
    var minusMat = new THREE.MeshPhongMaterial({ color: 0x3f7ad6, transparent: true, opacity: 0.55, shininess: 90, side: THREE.DoubleSide, depthWrite: false });
    var bondMat = std(0x8a9b98, { roughness: 0.45 });
    // σ 骨架：两个碳 + 键轴
    var c1 = M(new THREE.SphereGeometry(0.16, 24, 18), cMat, -0.62, 0, 0); var c2 = M(new THREE.SphereGeometry(0.16, 24, 18), cMat, 0.62, 0, 0);
    g.add(c1); g.add(c2); var sig = M(new THREE.CylinderGeometry(0.045, 0.045, 1.1, 16), bondMat, 0, 0, 0); sig.rotation.z = Math.PI / 2; g.add(sig); tag(sig, 'sigma'); tag(c1, 'carbon'); tag(c2, 'carbon');
    // p 轨道（每个原子上下两瓣）：用椭球
    var lobes = [];
    [-0.62, 0.62].forEach(function (x, ai) {
      var upGeo = new THREE.SphereGeometry(0.28, 24, 18); upGeo.scale(0.72, 1.5, 1.0);
      var up = new THREE.Mesh(upGeo, plusMat); up.position.set(x, 0.46, 0); g.add(up); lobes.push({ mesh: up, atom: ai, sign: 1, componentId: ai === 0 ? 'lobe_left' : 'lobe_right' });
      var dn = new THREE.Mesh(upGeo, minusMat); dn.position.set(x, -0.46, 0); g.add(dn); lobes.push({ mesh: dn, atom: ai, sign: -1, componentId: ai === 0 ? 'lobe_left' : 'lobe_right' });
    });
    // π 成键/反键离域云（两个大瓣 z 方向亦可旋转看）
    var cloudGeo = new THREE.SphereGeometry(0.36, 28, 20); cloudGeo.scale(1.75, 0.72, 0.8);
    var cloudP = new THREE.Mesh(cloudGeo, new THREE.MeshPhongMaterial({ color: 0xe0553f, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false })); cloudP.position.set(0, 0.66, 0); g.add(cloudP);
    var cloudM = new THREE.Mesh(cloudGeo, new THREE.MeshPhongMaterial({ color: 0x3f7ad6, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false })); cloudM.position.set(0, -0.66, 0); g.add(cloudM);
    var nodeMat = new THREE.MeshBasicMaterial({ color: 0x1b2d2b, transparent: true, opacity: 0 }); // 节面
    var node = M(new THREE.BoxGeometry(0.025, 1.55, 1.1), nodeMat, 0, 0, 0); g.add(node);
    lobes.forEach(function (l) { l.mesh.userData.componentId = l.componentId; l.mesh.userData.lobe = true; });
    var state = { on: false, t: 0 };
    function update(dt, elapsed) {
      var s = 1 + Math.sin(elapsed * 2.2) * 0.04;
      for (var i = 0; i < lobes.length; i++) {
        var l = lobes[i], anti = state.on;
        // 反键 π*：相邻碳 p 轨道相位相反（左原子上正下负，右原子上负下正），并在键中点出现节面
        var flip = anti && l.atom === 1;
        var sign = flip ? -l.sign : l.sign;
        l.mesh.material = sign > 0 ? plusMat : minusMat;
        l.mesh.scale.setScalar(s);
      }
      cloudP.material.color.setHex(state.on ? 0xd9a03a : 0xe0553f); cloudM.material.color.setHex(state.on ? 0xd9a03a : 0x3f7ad6);
      cloudP.material.opacity = state.on ? 0.1 : 0.22; cloudM.material.opacity = state.on ? 0.1 : 0.22;
      nodeMat.opacity = state.on ? 0.55 + Math.sin(elapsed * 3) * 0.15 : 0;
      node.rotation.y += dt * 0.5;
    }
    return { group: g, kind: 'apparatus', parts: { lobes: lobes, node: node }, update: update, setOn: function (v) { state.on = !!v; }, isOn: function () { return state.on; }, toggle: function () { state.on = !state.on; return state.on; }, reset: function () { state.on = false; }, getReading: function () { return state.on ? 'π* 反键轨道：相邻 p 轨道反相，键中点存在节面' : 'π 成键轨道：相邻 p 轨道同相重叠，电子云离域在两个碳之间'; } };
  }

  var builders = X.ChemApparatus ? X.ChemApparatus.builders : {};
  builders.reflux = buildReflux; builders.separatory = buildSeparatory; builders.chromatography = buildChromatography;
  builders.filtration = buildFiltration; builders.rotavap = buildRotavap; builders.sublimation = buildSublimation;
  builders.spectrum = buildSpectrum; builders.orbital = buildOrbital;
  X.ChemApparatusExtra = { SPEC: SPEC, builders: builders };
})(window);

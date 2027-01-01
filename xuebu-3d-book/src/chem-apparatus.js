/* ============================================================
 * 实验装置模型：原电池 / 蒸馏 / 酸碱滴定
 * 每个装置返回统一的 api：update(dt,t) / toggle() / setOn(v) /
 * isOn() / reset() 与 parts（供蛋仔模式分步装配使用）。
 * ============================================================ */
(function (root) {
  var X = (root.Xuebu = root.Xuebu || {});
  var Y_AXIS = new THREE.Vector3(0, 1, 0);
  var V3 = function (x, y, z) { return new THREE.Vector3(x, y, z); };

  function std(color, opts) {
    return new THREE.MeshStandardMaterial(Object.assign({ color: color, roughness: 0.48, metalness: 0.05 }, opts || {}));
  }
  function glass(color, opacity, extra) {
    return new THREE.MeshPhongMaterial(Object.assign({
      color: color || 0xd2edf5, transparent: true, opacity: opacity === undefined ? 0.22 : opacity,
      shininess: 140, specular: 0xffffff, side: THREE.DoubleSide, depthWrite: false
    }, extra || {}));
  }
  function fluid(color, opacity) {
    return new THREE.MeshPhongMaterial({
      color: color, transparent: true, opacity: opacity === undefined ? 0.5 : opacity,
      shininess: 110, specular: 0xffffff, depthWrite: false
    });
  }
  function mesh(geo, mat, x, y, z) {
    var m = new THREE.Mesh(geo, mat);
    if (x !== undefined) m.position.set(x, y || 0, z || 0);
    return m;
  }
  function tag(obj, cid, isSwitch) {
    obj.traverse(function (o) {
      if (o.isMesh) {
        o.userData.componentId = cid;
        if (isSwitch) o.userData.switch = true;
      }
    });
    return obj;
  }
  function cylBetween(parent, a, b, radius, mat, radialSeg, openEnded) {
    var dir = new THREE.Vector3().subVectors(b, a), len = dir.length();
    var m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, radialSeg || 16, 1, !!openEnded), mat);
    m.position.copy(a).addScaledVector(dir, 0.5);
    m.quaternion.setFromUnitVectors(Y_AXIS, dir.clone().normalize());
    m.castShadow = true;
    parent.add(m);
    return m;
  }
  function tube(parent, points, radius, mat, segments, radial) {
    var vecs = points.map(function (p) { return V3(p[0], p[1], p[2]); });
    var curve = new THREE.CatmullRomCurve3(vecs);
    var m = new THREE.Mesh(new THREE.TubeGeometry(curve, segments || 72, radius, radial || 10, false), mat);
    m.castShadow = true; parent.add(m);
    return { mesh: m, curve: curve };
  }
  function ring(parent, radius, tubeRadius, mat, x, y, z) {
    var m = new THREE.Mesh(new THREE.TorusGeometry(radius, tubeRadius, 10, 44), mat);
    m.rotation.x = Math.PI / 2; m.position.set(x, y, z); parent.add(m); return m;
  }
  function lerp(a, b, t) { return a + (b - a) * t; }

  // ---------- Canvas 纹理：电流表表盘 ----------
  function makeDialTexture() {
    var c = document.createElement('canvas'); c.width = c.height = 256;
    var g = c.getContext('2d');
    g.clearRect(0, 0, 256, 256);
    g.beginPath(); g.arc(128, 128, 122, 0, 6.2832); g.fillStyle = '#f7f0dd'; g.fill();
    g.lineWidth = 10; g.strokeStyle = '#24352f'; g.stroke();
    g.strokeStyle = '#24352f'; g.fillStyle = '#24352f';
    for (var i = 0; i <= 10; i++) {
      var a = (-125 + i * 25) * Math.PI / 180;
      var r1 = i % 5 === 0 ? 82 : 92, r2 = 107;
      g.lineWidth = i % 5 === 0 ? 5 : 3;
      g.beginPath();
      g.moveTo(128 + Math.sin(a) * r1, 160 - Math.cos(a) * r1);
      g.lineTo(128 + Math.sin(a) * r2, 160 - Math.cos(a) * r2);
      g.stroke();
    }
    g.font = '700 32px "Microsoft YaHei",sans-serif'; g.textAlign = 'center';
    g.fillText('A', 128, 198);
    g.font = '600 20px "Microsoft YaHei",sans-serif'; g.fillStyle = '#0e756b';
    g.fillText('电流表', 128, 228);
    var tx = new THREE.CanvasTexture(c); tx.encoding = THREE.sRGBEncoding; tx.anisotropy = 4;
    return tx;
  }

  // ---------- Canvas 纹理：滴定管刻度 ----------
  function makeGraduationTexture() {
    var c = document.createElement('canvas'); c.width = 160; c.height = 720;
    var g = c.getContext('2d');
    g.clearRect(0, 0, 160, 720);
    g.fillStyle = 'rgba(255,253,244,0.88)'; g.fillRect(18, 8, 124, 704);
    g.strokeStyle = '#205d70'; g.fillStyle = '#205d70';
    for (var i = 0; i <= 50; i++) {
      var y = 22 + i * 13.5;
      var major = i % 5 === 0, mid = i % 5 === 0;
      g.lineWidth = major ? 3 : 2;
      g.beginPath(); g.moveTo(78, y); g.lineTo(major ? 126 : 106, y); g.stroke();
      if (major && i % 10 === 0) {
        g.font = '600 20px "Microsoft YaHei",sans-serif'; g.textAlign = 'left';
        g.fillText(String(i), 26, y + 6);
      }
    }
    var tx = new THREE.CanvasTexture(c); tx.encoding = THREE.sRGBEncoding; tx.anisotropy = 4;
    return tx;
  }

  // ============================================================
  // 原电池
  // ============================================================
  function buildGalvanic() {
    var group = new THREE.Group();
    var glassM = glass(0x9fcfe0, 0.32), rimM = glass(0xd8f0f7, 0.72);
    var liquidMat = fluid(0x2b9fd2, 0.58);
    var zincMat = std(0x8b9ea8, { metalness: 0.78, roughness: 0.3 });
    var copperMat = std(0xc26022, { metalness: 0.8, roughness: 0.28 });
    var wireMat = std(0x273035, { metalness: 0.35, roughness: 0.45 });
    var goldMat = std(0xe9b34d, { metalness: 0.72, roughness: 0.28 });
    var darkMat = std(0x1d2a2a, { roughness: 0.45 });
    var redMat = std(0xd94b3d, { roughness: 0.4 });

    // 烧杯
    var beaker = new THREE.Group(); group.add(beaker);
    var wall = mesh(new THREE.CylinderGeometry(0.60, 0.56, 0.92, 44, 1, true), glassM, 0, 0.46, 0);
    wall.renderOrder = 6; beaker.add(wall);
    var bottom = mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.035, 32), glassM, 0, 0.0175, 0);
    bottom.renderOrder = 6; beaker.add(bottom);
    var rim = ring(beaker, 0.60, 0.026, rimM, 0, 0.92, 0); rim.renderOrder = 7;
    tag(beaker, 'electrolyte');

    // 电解液
    var liquid = mesh(new THREE.CylinderGeometry(0.558, 0.53, 0.56, 38), liquidMat, 0, 0.315, 0);
    liquid.renderOrder = 2; group.add(liquid); tag(liquid, 'electrolyte');

    // 电极
    var zinc = mesh(new THREE.BoxGeometry(0.12, 1.02, 0.36), zincMat, -0.27, 0.41, 0);
    zinc.castShadow = true; group.add(zinc); tag(zinc, 'zinc');
    var copper = mesh(new THREE.BoxGeometry(0.12, 1.02, 0.36), copperMat, 0.28, 0.41, 0);
    copper.castShadow = true; group.add(copper); tag(copper, 'copper');

    // 导线、电流表、开关
    var wireGroup = new THREE.Group(); group.add(wireGroup);
    var wirePts = [
      [-0.27, 0.94, 0], [-0.27, 1.38, 0], [-0.21, 1.53, 0], [-0.15, 1.56, 0], [0, 1.56, -0.02],
      [0.15, 1.56, 0], [0.42, 1.53, 0], [0.58, 1.42, 0], [0.58, 1.14, 0], [0.38, 1.14, 0],
      [0.37, 1.0, 0], [0.28, 0.94, 0]
    ];
    var wireObj = tube(wireGroup, wirePts, 0.019, wireMat, 150, 10);
    tag(wireObj.mesh, 'wire');

    var meter = new THREE.Group(); wireGroup.add(meter);
    var body = mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.08, 40), darkMat, 0, 1.57, 0.06);
    body.rotation.x = Math.PI / 2; body.castShadow = true; meter.add(body);
    var faceMat = new THREE.MeshBasicMaterial({ map: makeDialTexture() });
    var face = mesh(new THREE.CircleGeometry(0.185, 40), faceMat, 0, 1.57, 0.102);
    meter.add(face);
    var needlePivot = new THREE.Group(); needlePivot.position.set(0, 1.57, 0.114); meter.add(needlePivot);
    var needleGeo = new THREE.BoxGeometry(0.014, 0.135, 0.012); needleGeo.translate(0, 0.055, 0);
    needlePivot.add(mesh(needleGeo, redMat, 0, 0, 0));
    needlePivot.add(mesh(new THREE.SphereGeometry(0.026, 12, 10), goldMat, 0, 0, 0.008));
    needlePivot.rotation.z = -0.58;
    tag(meter, 'meter');

    var switchGroup = new THREE.Group(); wireGroup.add(switchGroup);
    switchGroup.add(mesh(new THREE.BoxGeometry(0.34, 0.04, 0.16), darkMat, 0.48, 1.04, 0));
    [0.38, 0.58].forEach(function (x) {
      switchGroup.add(mesh(new THREE.CylinderGeometry(0.027, 0.027, 0.10, 14), goldMat, x, 1.09, 0));
    });
    var leverPivot = new THREE.Group(); leverPivot.position.set(0.38, 1.135, 0); switchGroup.add(leverPivot);
    var leverArm = mesh(new THREE.BoxGeometry(0.23, 0.035, 0.065), copperMat, 0.115, 0, 0);
    leverArm.castShadow = true; leverPivot.add(leverArm);
    leverPivot.add(mesh(new THREE.SphereGeometry(0.048, 16, 12), redMat, 0.23, 0, 0));
    leverPivot.rotation.z = 0.85;
    tag(switchGroup, 'switch', true);

    // 电子流粒子
    var particles = [];
    for (var i = 0; i < 10; i++) {
      var p = mesh(new THREE.SphereGeometry(0.034, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffc447 }), 0, 0, 0);
      p.visible = false; p.userData.componentId = 'wire'; wireGroup.add(p); particles.push(p);
    }
    // 铜电极表面的氢气泡
    var bubbles = [];
    var bubbleMat = new THREE.MeshPhongMaterial({ color: 0xf4feff, transparent: true, opacity: 0.92, shininess: 120, depthWrite: false });
    for (var b = 0; b < 14; b++) {
      var bm = mesh(new THREE.SphereGeometry(0.023 + (b % 3) * 0.005, 12, 10), bubbleMat, 0.28, 0.2, 0);
      bm.userData.componentId = 'copper'; bm.userData.bubble = {
        dx: ((b * 37) % 9 - 4) * 0.027, dz: ((b * 53) % 11 - 5) * 0.028,
        phase: (b * 0.173) % 0.6, speed: 0.18 + (b % 5) * 0.045
      };
      bm.visible = false; bm.renderOrder = 4; group.add(bm); bubbles.push(bm);
    }

    var state = { on: false, phase: 0, elapsed: 0 };
    function update(dt, elapsed) {
      state.elapsed += dt;
      var leverTarget = state.on ? 0 : 0.85;
      leverPivot.rotation.z += (leverTarget - leverPivot.rotation.z) * Math.min(1, dt * 8);
      var needleTarget = state.on ? 0.38 : -0.58;
      needlePivot.rotation.z += (needleTarget - needlePivot.rotation.z) * Math.min(1, dt * 5);
      if (state.on) state.phase = (state.phase + dt * 0.13) % 1;
      for (var k = 0; k < particles.length; k++) {
        particles[k].visible = state.on;
        if (state.on) {
          var tt = (state.phase + k / particles.length) % 1;
          particles[k].position.copy(wireObj.curve.getPointAt(tt));
        }
      }
      for (var j = 0; j < bubbles.length; j++) {
        var bb = bubbles[j]; bb.visible = state.on;
        if (state.on) {
          var data = bb.userData.bubble;
          var up = (data.phase + elapsed * data.speed) % 0.6;
          bb.position.set(0.28 + data.dx + Math.sin(elapsed * 3 + j) * 0.015, 0.08 + up, data.dz);
        }
      }
    }
    function setOn(v) { state.on = !!v; if (!state.on) state.phase = 0; }
    return {
      group: group, kind: 'apparatus',
      parts: { liquid: liquid, zinc: zinc, copper: copper, wireGroup: wireGroup, particles: particles, bubbles: bubbles, leverPivot: leverPivot, needlePivot: needlePivot, curve: wireObj.curve },
      update: update, setOn: setOn, isOn: function () { return state.on; },
      toggle: function () { setOn(!state.on); return state.on; },
      reset: function () { state.on = false; state.phase = 0; leverPivot.rotation.z = 0.85; needlePivot.rotation.z = -0.58; }
    };
  }

  // ============================================================
  // 蒸馏装置
  // ============================================================
  function buildDistillation() {
    var group = new THREE.Group();
    var glassM = glass(0x9fcfe0, 0.31), rimM = glass(0xdcf3fa, 0.72);
    var metal = std(0x3b4a51, { metalness: 0.72, roughness: 0.38 });
    var dark = std(0x2d3639, { roughness: 0.62 });
    var blue = std(0x3b8fd4, { roughness: 0.38, metalness: 0.08 });
    var liquidA = fluid(0xd47a1d, 0.72);
    var liquidSurf = fluid(0xffb24d, 0.86);
    var liquidB = fluid(0x36a5dc, 0.68);
    var redM = std(0xe14a3a, { roughness: 0.35 });

    // 铁架台
    var stand = new THREE.Group(); group.add(stand);
    var base = mesh(new THREE.BoxGeometry(0.92, 0.06, 0.54), metal, -0.68, 0.03, 0); base.castShadow = true; stand.add(base);
    var rod = mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.86, 16), metal, -0.68, 0.96, -0.12); rod.castShadow = true; stand.add(rod);
    cylBetween(stand, V3(-0.68, 1.0, -0.1), V3(-0.34, 1.0, -0.02), 0.022, metal, 12);
    var clamp1 = ring(stand, 0.115, 0.022, metal, -0.2, 1.04, 0);
    cylBetween(stand, V3(-0.68, 1.13, -0.1), V3(0.32, 1.13, -0.08), 0.022, metal, 12);
    var clamp2 = ring(stand, 0.13, 0.022, metal, 0.32, 1.13, -0.02);
    tag(stand, 'stand');

    // 酒精灯
    var lamp = new THREE.Group(); group.add(lamp);
    lamp.add(mesh(new THREE.CylinderGeometry(0.155, 0.17, 0.2, 28), glass(0xd9eef3, 0.38), -0.2, 0.1, 0));
    var alc = mesh(new THREE.CylinderGeometry(0.125, 0.135, 0.085, 24), fluid(0xd8effa, 0.5), -0.2, 0.075, 0);
    alc.renderOrder = 3; lamp.add(alc);
    lamp.add(mesh(new THREE.CylinderGeometry(0.085, 0.10, 0.04, 20), metal, -0.2, 0.215, 0));
    lamp.add(mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.075, 10), dark, -0.2, 0.26, 0));
    var flame = new THREE.Group(); flame.position.set(-0.2, 0.285, 0); group.add(flame);
    var outerFlame = mesh(new THREE.ConeGeometry(0.075, 0.26, 20), new THREE.MeshBasicMaterial({ color: 0xff9a2e, transparent: true, opacity: 0.88 }), 0, 0.13, 0);
    var innerFlame = mesh(new THREE.ConeGeometry(0.042, 0.15, 18), new THREE.MeshBasicMaterial({ color: 0xffefad }), 0, 0.075, 0);
    flame.add(outerFlame); flame.add(innerFlame); flame.visible = false;
    tag(lamp, 'lamp', true);
    tag(flame, 'lamp'); flame.traverse(function (o) { if (o.isMesh) o.userData.switch = true; });

    // 圆底烧瓶
    var flaskGlass = new THREE.Group(); group.add(flaskGlass);
    var ball = mesh(new THREE.SphereGeometry(0.33, 36, 26), glassM, -0.2, 0.78, 0);
    ball.renderOrder = 6; flaskGlass.add(ball);
    var neck = mesh(new THREE.CylinderGeometry(0.095, 0.10, 0.36, 28, 1, true), glassM, -0.2, 1.19, 0);
    neck.renderOrder = 6; flaskGlass.add(neck);
    var nrim = ring(flaskGlass, 0.095, 0.018, rimM, -0.2, 1.37, 0); nrim.renderOrder = 7;
    tag(flaskGlass, 'flask');
    // 烧瓶内液体（以底部为轴缩放）
    var flaskLiquidPivot = new THREE.Group(); flaskLiquidPivot.position.set(-0.2, 0.505, 0); group.add(flaskLiquidPivot);
    var hemi = mesh(new THREE.SphereGeometry(0.285, 30, 18, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), liquidA, 0, 0.28, 0);
    hemi.renderOrder = 2; flaskLiquidPivot.add(hemi);
    var surf = mesh(new THREE.CircleGeometry(0.284, 30), liquidSurf, 0, 0.282, 0);
    surf.rotation.x = -Math.PI / 2; surf.renderOrder = 3; flaskLiquidPivot.add(surf);
    tag(flaskLiquidPivot, 'flask');
    // 气泡
    var bubbles = [];
    var bmat = fluid(0xffd487, 0.84);
    for (var bi = 0; bi < 7; bi++) {
      var bb = mesh(new THREE.SphereGeometry(0.026 + (bi % 3) * 0.006, 12, 10), bmat, -0.2, 0.58, 0);
      bb.visible = false; bb.renderOrder = 4; bb.userData.componentId = 'flask';
      bb.userData.base = V3(-0.2 + ((bi * 31) % 7 - 3) * 0.032, 0.54, ((bi * 17) % 7 - 3) * 0.028);
      bb.userData.phase = (bi * 0.19) % 1;
      group.add(bb); bubbles.push(bb);
    }

    // 蒸馏头、支管
    var head = new THREE.Group(); group.add(head);
    var vtube = mesh(new THREE.CylinderGeometry(0.073, 0.075, 0.30, 26, 1, true), glassM, -0.2, 1.48, 0);
    vtube.renderOrder = 6; head.add(vtube);
    var sideArm = tube(head, [[-0.2, 1.40, 0], [-0.10, 1.40, 0], [-0.02, 1.37, 0], [0.04, 1.34, 0]], 0.06, glassM, 24, 14);
    sideArm.mesh.renderOrder = 6;
    var headJunction = mesh(new THREE.SphereGeometry(0.105, 24, 18), glassM, -0.2, 1.39, 0);
    headJunction.renderOrder = 6; head.add(headJunction);
    tag(head, 'flask');

    // 温度计
    var thermo = new THREE.Group(); group.add(thermo);
    var tglass = mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.55, 16), glass(0xeaf9ff, 0.34), -0.2, 1.62, 0);
    tglass.renderOrder = 7; thermo.add(tglass);
    thermo.add(mesh(new THREE.SphereGeometry(0.036, 16, 12), redM, -0.2, 1.385, 0.01));
    var thermoColumn = mesh(new THREE.CylinderGeometry(0.013, 0.013, 1, 12), new THREE.MeshBasicMaterial({ color: 0xe24d3c }), -0.2, 1.48, 0.0);
    thermoColumn.scale.y = 0.18; thermoColumn.position.y = 1.39 + 0.09;
    thermo.add(thermoColumn);
    tag(thermo, 'thermometer');

    // 直形冷凝管（沿 A→B 倾斜）
    var condenser = new THREE.Group(); group.add(condenser);
    var A = V3(0.04, 1.34, 0), B = V3(1.08, 0.73, 0);
    var cdir = new THREE.Vector3().subVectors(B, A).normalize();
    var cOuter = cylBetween(condenser, A, B, 0.12, glassM, 30, true); cOuter.renderOrder = 6;
    var cInner = cylBetween(condenser, A.clone().addScaledVector(cdir, -0.04), B.clone().addScaledVector(cdir, 0.04), 0.045, glass(0xe3f7ff, 0.32), 20, false);
    cInner.renderOrder = 5;
    // 冷却水进出口（下进上出）
    var lowerP = B.clone().addScaledVector(cdir, -0.26);
    var upperP = A.clone().addScaledVector(cdir, 0.26);
    cylBetween(condenser, lowerP, lowerP.clone().add(V3(0, -0.15, 0)), 0.034, blue, 12);
    cylBetween(condenser, upperP, upperP.clone().add(V3(0, 0.15, 0)), 0.034, blue, 12);
    // 冷却水软管
    tube(condenser, [[lowerP.x, lowerP.y - 0.14, 0], [lowerP.x + 0.12, 0.44, 0.12], [0.72, 0.11, 0.2], [0.5, 0.04, 0.22]], 0.022, blue, 32, 8);
    tube(condenser, [[upperP.x, upperP.y + 0.14, 0], [upperP.x - 0.05, 1.5, -0.12], [-0.15, 1.42, -0.2], [-0.42, 1.28, -0.2]], 0.022, blue, 32, 8);
    // 卡在铁架台横杆上的冷凝管夹
    var clampC = mesh(new THREE.TorusGeometry(0.13, 0.022, 8, 30), metal, 0.32, 1.13, -0.02);
    clampC.rotation.x = Math.PI / 2; clampC.rotation.z = Math.atan2(cdir.y, cdir.x); condenser.add(clampC);
    tag(condenser, 'condenser');

    // 尾接管与接收瓶
    var receiver = new THREE.Group(); group.add(receiver);
    var adapter = tube(receiver, [[1.08, 0.73, 0], [1.17, 0.74, 0], [1.25, 0.69, 0], [1.25, 0.55, 0]], 0.05, glassM, 28, 12);
    adapter.mesh.renderOrder = 6;
    var rcone = mesh(new THREE.CylinderGeometry(0.095, 0.265, 0.42, 30, 1, true), glassM, 1.25, 0.23, 0);
    rcone.renderOrder = 6; receiver.add(rcone);
    var rbottom = mesh(new THREE.CylinderGeometry(0.265, 0.265, 0.022, 30), glass(0xd9f2fa, 0.3), 1.25, 0.018, 0);
    rbottom.renderOrder = 6; receiver.add(rbottom);
    var rneck = mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.12, 24, 1, true), glassM, 1.25, 0.50, 0);
    rneck.renderOrder = 6; receiver.add(rneck);
    var rrim = ring(receiver, 0.095, 0.017, rimM, 1.25, 0.56, 0); rrim.renderOrder = 7;
    tag(receiver, 'receiver');
    var receiverLiquidPivot = new THREE.Group(); receiverLiquidPivot.position.set(1.25, 0.04, 0); group.add(receiverLiquidPivot);
    var rliq = mesh(new THREE.CylinderGeometry(0.07, 0.20, 0.22, 26), liquidB, 0, 0.11, 0);
    rliq.renderOrder = 2; receiverLiquidPivot.add(rliq);
    var rsurf = mesh(new THREE.CircleGeometry(0.07, 20), fluid(0x9adcf2, 0.6), 0, 0.22, 0);
    rsurf.rotation.x = -Math.PI / 2; rsurf.renderOrder = 3; receiverLiquidPivot.add(rsurf);
    receiverLiquidPivot.scale.y = 0.25;
    tag(receiverLiquidPivot, 'receiver');

    // 冷凝液滴
    var drops = [];
    var dropMat = fluid(0x52bce9, 0.95);
    for (var di = 0; di < 6; di++) {
      var dm = mesh(new THREE.SphereGeometry(0.028, 12, 10), dropMat, 1.16, 0.66, 0);
      dm.visible = false; dm.renderOrder = 4; dm.userData.componentId = 'receiver'; group.add(dm); drops.push(dm);
    }

    var state = { t: 0, on: false, elapsed: 0 };
    function update(dt, elapsed) {
      state.elapsed += dt;
      if (state.on) state.t = Math.min(1, state.t + dt / 10);
      else state.t = Math.max(0, state.t - dt / 3.2);
      flame.visible = state.on;
      if (state.on) {
        var flick = 0.93 + Math.sin(elapsed * 17) * 0.06 + Math.sin(elapsed * 29) * 0.04;
        flame.scale.set(1, flick, 1);
      }
      flaskLiquidPivot.scale.y = 1 - 0.42 * state.t;
      receiverLiquidPivot.scale.y = 0.25 + 0.75 * state.t;
      var colH = 0.18 + 0.28 * state.t;
      thermoColumn.scale.y = colH; thermoColumn.position.y = 1.39 + colH / 2;
      for (var i = 0; i < drops.length; i++) {
        var d = drops[i]; d.visible = state.on;
        if (state.on) {
          var p = (state.elapsed * 0.9 + i / drops.length) % 1;
          d.position.set(1.08 + 0.17 * p, 0.73 - 0.25 * p - Math.sin(p * Math.PI) * 0.02, 0);
        }
      }
      for (var b = 0; b < bubbles.length; b++) {
        var bb = bubbles[b]; bb.visible = state.on;
        if (state.on) {
          var u = (state.elapsed * 0.34 + bb.userData.phase) % 1;
          bb.position.copy(bb.userData.base); bb.position.y += u * (0.30 - 0.18 * state.t);
          bb.position.x += Math.sin(state.elapsed * 3 + b) * 0.02;
        }
      }
    }
    function setOn(v) { state.on = !!v; if (state.on && state.t >= 0.999) state.t = 0; }
    return {
      group: group, kind: 'apparatus',
      parts: { flaskLiquidPivot: flaskLiquidPivot, receiverLiquidPivot: receiverLiquidPivot, thermoColumn: thermoColumn, flame: flame, drops: drops, bubbles: bubbles, lamp: lamp },
      update: update, setOn: setOn, isOn: function () { return state.on; },
      toggle: function () { setOn(!state.on); return state.on; },
      reset: function () { state.on = false; state.t = 0; flame.visible = false; flaskLiquidPivot.scale.y = 1; receiverLiquidPivot.scale.y = 0.25; },
      getProgress: function () { return state.t; }
    };
  }

  // ============================================================
  // 滴定装置
  // ============================================================
  function buildTitration() {
    var group = new THREE.Group();
    var glassM = glass(0x9fcfe0, 0.31), rimM = glass(0xdcf3fa, 0.72);
    var metal = std(0x3b4a51, { metalness: 0.72, roughness: 0.38 });
    var dark = std(0x26343a, { roughness: 0.45 });
    var blue = std(0x3b8fd4, { roughness: 0.36, metalness: 0.1 });
    var red = std(0xd95046, { roughness: 0.38 });
    var white = std(0xf6f4ed, { roughness: 0.65 });

    // 铁架台
    var stand = new THREE.Group(); group.add(stand);
    var base = mesh(new THREE.BoxGeometry(0.76, 0.055, 0.5), metal, -0.52, 0.0275, 0); base.castShadow = true; stand.add(base);
    var rod = mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.92, 16), metal, -0.52, 0.96, -0.1); rod.castShadow = true; stand.add(rod);
    cylBetween(stand, V3(-0.52, 1.43, -0.08), V3(-0.04, 1.43, 0), 0.024, metal, 12);
    var clamp = ring(stand, 0.082, 0.022, metal, 0, 1.44, 0);
    tag(stand, 'stand');

    // 白瓷板
    var tile = new THREE.Group(); group.add(tile);
    var tdisk = mesh(new THREE.CylinderGeometry(0.35, 0.36, 0.035, 40), white, 0, 0.018, 0.06);
    tdisk.receiveShadow = true; tile.add(tdisk);
    var tline = ring(tile, 0.24, 0.006, std(0xc9c4b4, { roughness: 0.8 }), 0, 0.037, 0.06);
    tag(tile, 'tile');

    // 锥形瓶
    var flask = new THREE.Group(); group.add(flask);
    var fbody = mesh(new THREE.CylinderGeometry(0.10, 0.265, 0.40, 32, 1, true), glassM, 0, 0.245, 0.06);
    fbody.renderOrder = 6; flask.add(fbody);
    var fbottom = mesh(new THREE.CylinderGeometry(0.265, 0.265, 0.022, 32), glass(0xd9f2fa, 0.28), 0, 0.05, 0.06);
    fbottom.renderOrder = 6; flask.add(fbottom);
    var fneck = mesh(new THREE.CylinderGeometry(0.10, 0.10, 0.125, 28, 1, true), glassM, 0, 0.505, 0.06);
    fneck.renderOrder = 6; flask.add(fneck);
    var frim = ring(flask, 0.10, 0.017, rimM, 0, 0.57, 0.06); frim.renderOrder = 7;
    tag(flask, 'flask');
    var flaskLiquidMat = fluid(0xf6edcf, 0.68);
    var flaskLiquid = mesh(new THREE.CylinderGeometry(0.074, 0.19, 0.23, 28), flaskLiquidMat, 0, 0.17, 0.06);
    flaskLiquid.renderOrder = 2; flask.add(flaskLiquid); tag(flaskLiquid, 'flask');
    var stirBar = mesh(new THREE.BoxGeometry(0.12, 0.014, 0.02), white, 0, 0.075, 0.06);
    stirBar.castShadow = false; flask.add(stirBar); tag(stirBar, 'flask');

    // 滴定管
    var burette = new THREE.Group(); group.add(burette);
    var btube = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.98, 28, 1, true), glassM, 0, 1.39, 0);
    btube.renderOrder = 6; burette.add(btube);
    var btop = mesh(new THREE.CylinderGeometry(0.088, 0.06, 0.10, 28, 1, true), glassM, 0, 1.925, 0);
    btop.renderOrder = 6; burette.add(btop);
    var brim = ring(burette, 0.088, 0.018, rimM, 0, 1.975, 0); brim.renderOrder = 7;
    var btip = mesh(new THREE.CylinderGeometry(0.028, 0.022, 0.16, 18, 1, true), glassM, 0, 0.73, 0.04);
    btip.renderOrder = 6; burette.add(btip);
    tag(burette, 'burette');
    // 刻度板
    var gradMat = new THREE.MeshBasicMaterial({ map: makeGraduationTexture(), transparent: true, depthWrite: false });
    var grad = mesh(new THREE.PlaneGeometry(0.17, 0.87), gradMat, 0, 1.40, -0.063);
    grad.renderOrder = 1; burette.add(grad);
    // 管内标准溶液
    var bLiquidMat = fluid(0x3aa5da, 0.66);
    var bLiquid = mesh(new THREE.CylinderGeometry(0.044, 0.044, 1, 20), bLiquidMat, 0, 1.34, 0);
    bLiquid.scale.y = 0.88; bLiquid.position.y = 0.90 + 0.44; bLiquid.renderOrder = 3;
    burette.add(bLiquid); tag(bLiquid, 'burette');
    var bMeniscus = mesh(new THREE.CircleGeometry(0.044, 20), fluid(0x9be0fa, 0.8), 0, 1.78, 0);
    bMeniscus.rotation.x = -Math.PI / 2; bMeniscus.renderOrder = 4; burette.add(bMeniscus); tag(bMeniscus, 'burette');

    // 旋塞（可点击开关）
    var stopcock = new THREE.Group(); group.add(stopcock);
    cylBetween(stopcock, V3(-0.105, 0.84, 0.04), V3(0.105, 0.84, 0.04), 0.055, glass(0xdff3fa, 0.52), 20, false);
    var leverPivot = new THREE.Group(); leverPivot.position.set(0, 0.84, 0.115); stopcock.add(leverPivot);
    leverPivot.add(mesh(new THREE.BoxGeometry(0.27, 0.034, 0.05), blue, 0, 0, 0));
    leverPivot.add(mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.05, 18), dark, 0, 0, -0.03));
    leverPivot.add(mesh(new THREE.SphereGeometry(0.04, 14, 12), red, 0.135, 0, 0));
    tag(stopcock, 'stopcock', true);

    // 液滴
    var drops = [];
    var dmat = fluid(0x4fb8e6, 0.95);
    for (var i = 0; i < 4; i++) {
      var d = mesh(new THREE.SphereGeometry(0.03, 12, 10), dmat, 0, 0.62, 0.04);
      d.visible = false; d.renderOrder = 4; d.userData.componentId = 'stopcock'; group.add(d); drops.push(d);
    }

    var state = { t: 0, on: false, elapsed: 0 };
    function update(dt, elapsed) {
      state.elapsed += dt;
      if (state.on) {
        state.t = Math.min(1, state.t + dt / 8.5);
        if (state.t >= 1) state.on = false;
      }
      leverPivot.rotation.z += ((state.on ? Math.PI / 2 : 0) - leverPivot.rotation.z) * Math.min(1, dt * 10);
      var h = 0.88 - 0.48 * state.t;
      bLiquid.scale.y = h; bLiquid.position.y = 0.90 + h / 2;
      bMeniscus.position.y = 0.90 + h;
      var p = Math.max(0, Math.min(1, (state.t - 0.68) / 0.32));
      p = p * p * (3 - 2 * p);
      flaskLiquidMat.color.setRGB(lerp(0.965, 1.0, p), lerp(0.94, 0.52, p), lerp(0.86, 0.68, p));
      for (var k = 0; k < drops.length; k++) {
        var d = drops[k]; d.visible = state.on;
        if (state.on) {
          var u = (state.elapsed * 2.3 + k / drops.length) % 1;
          d.position.set(0, 0.64 - 0.09 * u, 0.04);
        }
      }
      if (state.on) stirBar.rotation.y += dt * 9;
    }
    function setOn(v) {
      state.on = !!v;
      if (state.on && state.t >= 0.999) state.t = 0;
    }
    return {
      group: group, kind: 'apparatus',
      parts: { buretteLiquid: bLiquid, buretteMeniscus: bMeniscus, leverPivot: leverPivot, drops: drops, stirBar: stirBar, flaskLiquid: flaskLiquid, flaskLiquidMat: flaskLiquidMat },
      update: update, setOn: setOn, isOn: function () { return state.on; },
      toggle: function () { setOn(!state.on); return state.on; },
      reset: function () { state.on = false; state.t = 0; leverPivot.rotation.z = 0; bLiquid.scale.y = 0.88; bLiquid.position.y = 1.34; bMeniscus.position.y = 1.78; flaskLiquidMat.color.setRGB(0.965, 0.94, 0.86); },
      getReading: function () { return (state.t * 20).toFixed(2) + ' mL'; },
      getProgress: function () { return state.t; }
    };
  }

  X.ChemApparatus = { builders: { galvanic: buildGalvanic, distillation: buildDistillation, titration: buildTitration } };
})(window);

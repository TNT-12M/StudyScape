/* ============================================================
 * 分子球棍模型（CPK 精修版）
 * - 输入：Å 级三维坐标 atoms=[[元素,x,y,z],...]、bonds=[[a,b,键级],...]
 * - 输出：带元素半键着色、双键/三键、芳香环虚线内键的高精度球棍模型
 * - 键长与键角值保存在 DATA.models[*].metrics 与节点 userData.atom.pos 中
 * - 几何体/材质按元素缓存并标记 shared，供 X.Chem.disposeObject 跳过
 * ============================================================ */
(function (root) {
  var X = (root.Xuebu = root.Xuebu || {});
  var SCALE = 0.37; // Å → 场景单位

  // CPK 配色 + 接近真实共价半径的比例（场景单位已按 SCALE 缩放）
  var ELEMENTS = {
    H:  { name: '氢', color: 0xeef2f5, radius: 0.235, metalness: 0.02, roughness: 0.34 },
    C:  { name: '碳', color: 0x2c3b44, radius: 0.335, metalness: 0.10, roughness: 0.30 },
    N:  { name: '氮', color: 0x3568d4, radius: 0.345, metalness: 0.10, roughness: 0.30 },
    O:  { name: '氧', color: 0xe5483b, radius: 0.340, metalness: 0.08, roughness: 0.28 },
    S:  { name: '硫', color: 0xe0a52b, radius: 0.435, metalness: 0.14, roughness: 0.30 },
    P:  { name: '磷', color: 0xec7b24, radius: 0.420, metalness: 0.12, roughness: 0.32 },
    F:  { name: '氟', color: 0x4fc47b, radius: 0.290, metalness: 0.06, roughness: 0.32 },
    Cl: { name: '氯', color: 0x2eaa58, radius: 0.360, metalness: 0.08, roughness: 0.32 },
    Br: { name: '溴', color: 0xa4432a, radius: 0.390, metalness: 0.10, roughness: 0.34 },
    I:  { name: '碘', color: 0x7a3fa2, radius: 0.420, metalness: 0.10, roughness: 0.34 },
    B:  { name: '硼', color: 0xe8a08a, radius: 0.360, metalness: 0.08, roughness: 0.32 },
    Si: { name: '硅', color: 0xb7a58f, radius: 0.420, metalness: 0.16, roughness: 0.32 },
    Se: { name: '硒', color: 0xf0a030, radius: 0.430, metalness: 0.14, roughness: 0.30 },
    Li: { name: '锂', color: 0xc24ad6, radius: 0.320, metalness: 0.10, roughness: 0.34 },
    Mg: { name: '镁', color: 0x6fcf6a, radius: 0.390, metalness: 0.16, roughness: 0.32 },
    Na: { name: '钠', color: 0xab6ad6, radius: 0.360, metalness: 0.10, roughness: 0.34 },
    K:  { name: '钾', color: 0x8a5ad6, radius: 0.410, metalness: 0.10, roughness: 0.34 },
    Cu: { name: '铜', color: 0xc8743a, radius: 0.390, metalness: 0.55, roughness: 0.30 },
    Zn: { name: '锌', color: 0x8d9da8, radius: 0.390, metalness: 0.50, roughness: 0.30 },
    Fe: { name: '铁', color: 0xd0663a, radius: 0.390, metalness: 0.55, roughness: 0.30 },
    Pd: { name: '钯', color: 0x8ab6c9, radius: 0.410, metalness: 0.55, roughness: 0.28 },
    Pt: { name: '铂', color: 0xa9b4ba, radius: 0.430, metalness: 0.60, roughness: 0.26 }
  };
  var FALLBACK = { name: '原子', color: 0x9a7fc4, radius: 0.40, metalness: 0.08, roughness: 0.34 };

  // 共享几何/材质缓存（disposeObject 会跳过带 userData.shared 的对象）
  // 性能：球/柱细分按书页上的实际显示尺寸收敛（原 28×20 球、18 段柱在 0.5~1 场景单位的悬浮模型上过密）
  var geoCache = {}, matCache = {};
  function sphereGeo(r) {
    var key = 's' + r.toFixed(3);
    if (!geoCache[key]) {
      var g = new THREE.SphereGeometry(r, 16, 12);
      g.userData.shared = true; geoCache[key] = g;
    }
    return geoCache[key];
  }
  function cylinderGeo(r) {
    var key = 'c' + r.toFixed(4);
    if (!geoCache[key]) {
      var g = new THREE.CylinderGeometry(r, r, 1, 10, 1, false);
      g.userData.shared = true; geoCache[key] = g;
    }
    return geoCache[key];
  }
  function atomMaterial(sym) {
    var key = 'a_' + sym;
    if (!matCache[key]) {
      var el = ELEMENTS[sym] || FALLBACK;
      var m = new THREE.MeshStandardMaterial({
        color: el.color, roughness: Math.min(0.5, Math.max(0.42, el.roughness)), metalness: 0,
        emissive: el.color, emissiveIntensity: 0.02
      });
      m.userData.shared = true; matCache[key] = m;
    }
    return matCache[key];
  }
  function bondMaterial(sym) {
    var key = 'b_' + sym;
    if (!matCache[key]) {
      var el = ELEMENTS[sym] || FALLBACK;
      var c = new THREE.Color(el.color);
      // 半键颜色：比原子球稍深、稍降饱和，避免与球体混成一片
      var hsl = { h: 0, s: 0, l: 0 }; c.getHSL(hsl);
      c.setHSL(hsl.h, Math.min(0.62, hsl.s * 0.88), Math.max(0.24, Math.min(0.62, hsl.l * 0.74)));
      var m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.48, metalness: 0.06 });
      m.userData.shared = true; matCache[key] = m;
    }
    return matCache[key];
  }
  function dashMaterial() {
    if (!matCache.dash) {
      var m = new THREE.MeshStandardMaterial({ color: 0x51636c, roughness: 0.40, metalness: 0.20 });
      m.userData.shared = true; matCache.dash = m;
    }
    return matCache.dash;
  }

  function atom(sym, x, y, z) { return [sym, x, y, z]; }
  function bond(a, b, order) { return [a, b, order || 1]; }

  function build(atoms, bonds) {
    atoms = atoms || []; bonds = bonds || [];
    var group = new THREE.Group();
    var minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9, minZ = 1e9, maxZ = -1e9;
    atoms.forEach(function (a) {
      minX = Math.min(minX, a[1]); maxX = Math.max(maxX, a[1]);
      minY = Math.min(minY, a[2]); maxY = Math.max(maxY, a[2]);
      minZ = Math.min(minZ, a[3]); maxZ = Math.max(maxZ, a[3]);
    });
    var cx = (minX + maxX) / 2, cy = (minY + maxY) / 2, cz = (minZ + maxZ) / 2;
    var atomMeshes = [], scenePos = [];
    atoms.forEach(function (a, i) {
      var el = ELEMENTS[a[0]] || FALLBACK;
      var mesh = new THREE.Mesh(sphereGeo(el.radius * SCALE), atomMaterial(a[0]));
      mesh.position.set((a[1] - cx) * SCALE, (a[2] - cy) * SCALE, (a[3] - cz) * SCALE);
      mesh.castShadow = true; mesh.receiveShadow = false;
      mesh.userData.atom = { symbol: a[0], name: el.name, index: i, pos: [a[1], a[2], a[3]], el: a[0] };
      mesh.userData.modelPart = 'atom';
      group.add(mesh); atomMeshes.push(mesh); scenePos.push(mesh.position.clone());
    });

    var adj = atoms.map(function () { return []; });
    bonds.forEach(function (b) { if (adj[b[0]] && adj[b[1]]) { adj[b[0]].push(b[1]); adj[b[1]].push(b[0]); } });

    var yAxis = new THREE.Vector3(0, 1, 0);
    function cylinder(p1, p2, radius, mat, parent, bondLen) {
      var dir = new THREE.Vector3().subVectors(p2, p1);
      var len = dir.length(); if (len < 1e-5) return null;
      var mesh = new THREE.Mesh(cylinderGeo(radius), mat);
      mesh.scale.set(1, len, 1);
      mesh.position.copy(p1).add(p2).multiplyScalar(0.5);
      mesh.quaternion.setFromUnitVectors(yAxis, dir.clone().normalize());
      mesh.castShadow = true; mesh.receiveShadow = false;
      mesh.userData.bond = true;
      mesh.userData.bondLen = bondLen || 0;
      parent.add(mesh);
      return mesh;
    }
    // 一段键拆成两半，分别用两端元素的 CPK 半键色
    function halfBond(parent, aIdx, bIdx, offset, radius, order) {
      var pa = scenePos[aIdx], pb = scenePos[bIdx];
      var oa = atoms[aIdx], ob = atoms[bIdx];
      var len = Math.sqrt(Math.pow(oa[1] - ob[1], 2) + Math.pow(oa[2] - ob[2], 2) + Math.pow(oa[3] - ob[3], 2));
      var mid = new THREE.Vector3().addVectors(pa, pb).multiplyScalar(0.5);
      var p1 = pa.clone().add(offset), p2 = pb.clone().add(offset), pm = mid.clone().add(offset);
      cylinder(p1, pm, radius, bondMaterial(atoms[aIdx][0]), parent, len);
      cylinder(pm, p2, radius, bondMaterial(atoms[bIdx][0]), parent, len);
    }
    // 芳香键内侧短虚线：沿键轴取若干小段，偏向环中心
    function aromaticDashes(parent, aIdx, bIdx, offset) {
      var pa = scenePos[aIdx], pb = scenePos[bIdx];
      var aa = pa.clone().add(offset), bb = pb.clone().add(offset);
      var dir = new THREE.Vector3().subVectors(bb, aa);
      var frags = [[0.20, 0.30], [0.35, 0.45], [0.50, 0.60], [0.65, 0.75]];
      frags.forEach(function (fr) {
        var p1 = aa.clone().addScaledVector(dir, fr[0]);
        var p2 = aa.clone().addScaledVector(dir, fr[1]);
        cylinder(p1, p2, 0.016, dashMaterial(), parent);
      });
    }
    // 对芳香键寻找包含它的最小环（≤6 元），计算指向环内的偏移
    function ringOffset(aIdx, bIdx, fallbackDir) {
      var queue = [[aIdx]], seen = {}; seen[aIdx] = 1;
      var path = null;
      for (var qi = 0; qi < queue.length && !path && queue[qi].length <= 7; qi++) {
        var cur = queue[qi], head = cur[cur.length - 1];
        for (var k = 0; k < adj[head].length; k++) {
          var nx = adj[head][k];
          if (cur.length === 1 && nx === bIdx) continue; // 不走直接键
          if (nx === bIdx) { path = cur.concat([bIdx]); break; }
          if (!seen[nx] && cur.length < 6) { seen[nx] = 1; queue.push(cur.concat([nx])); }
        }
      }
      var center = new THREE.Vector3();
      if (path && path.length >= 3) {
        path.forEach(function (idx) { center.add(scenePos[idx]); });
        center.multiplyScalar(1 / path.length);
      } else {
        center.addVectors(scenePos[aIdx], scenePos[bIdx]).multiplyScalar(0.5).addScaledVector(fallbackDir, 1);
      }
      var mid = new THREE.Vector3().addVectors(scenePos[aIdx], scenePos[bIdx]).multiplyScalar(0.5);
      var dir = new THREE.Vector3().subVectors(scenePos[bIdx], scenePos[aIdx]); dir.normalize();
      var off = new THREE.Vector3().subVectors(center, mid);
      off.addScaledVector(dir, -off.dot(dir));
      if (off.lengthSq() < 1e-4) off.copy(fallbackDir);
      return off.normalize();
    }

    bonds.forEach(function (b) {
      var a = b[0], c = b[1], rawOrder = Number(b[2]) || 1;
      if (!scenePos[a] || !scenePos[c]) return;
      var p1 = scenePos[a], p2 = scenePos[c];
      var dir = new THREE.Vector3().subVectors(p2, p1); var len = dir.length(); dir.normalize();
      var perp = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 0, 1));
      if (perp.lengthSq() < 1e-4) perp.set(1, 0, 0);
      perp.normalize();
      var order = rawOrder >= 2.5 ? Math.round(rawOrder) : rawOrder;
      var modelRoot = group;
      if (rawOrder >= 1.4 && rawOrder < 1.8) {
        // 芳香键：一条实心 σ 骨架 + 环内侧虚线（离域 π 的经典画法）
        halfBond(modelRoot, a, c, new THREE.Vector3(), 0.046, 1.5);
        var inward = ringOffset(a, c, perp);
        aromaticDashes(modelRoot, a, c, inward.multiplyScalar(0.076));
      } else {
        var ord = order >= 3 ? 3 : (order >= 2 ? 2 : 1);
        var offs = ord === 3 ? [-0.085, 0, 0.085] : (ord === 2 ? [-0.068, 0.068] : [0]);
        var r = ord === 3 ? 0.023 : (ord === 2 ? 0.028 : 0.050);
        offs.forEach(function (off) { halfBond(modelRoot, a, c, perp.clone().multiplyScalar(off), r, ord); });
      }
    });
    group.userData.atoms = atomMeshes;
    return { group: group, atoms: atomMeshes, kind: 'molecule' };
  }

  // 兜底手建构建器（正常由 RDKit 图数据覆盖；PDF 未加载时仍可用）
  var builders = {
    s8: function () {
      var R = 2.337, h = 0.50, atoms = [], bonds = [];
      for (var i = 0; i < 8; i++) { var a = i * Math.PI / 4; atoms.push(atom('S', R * Math.cos(a), R * Math.sin(a), (i % 2 === 0 ? h : -h))); }
      for (var j = 0; j < 8; j++) bonds.push(bond(j, (j + 1) % 8, 1));
      return build(atoms, bonds);
    },
    so2: function () {
      var atoms = [atom('S', 0, 0, 0), atom('O', 1.235, 0.72, 0), atom('O', -1.235, 0.72, 0)];
      return build(atoms, [bond(0, 1, 2), bond(0, 2, 2)]);
    },
    nh3: function () {
      var atoms = [atom('N', 0, 0.376, 0)], r = 0.939;
      [Math.PI / 2, Math.PI / 2 + 2 * Math.PI / 3, Math.PI / 2 + 4 * Math.PI / 3].forEach(function (a) { atoms.push(atom('H', r * Math.cos(a), 0, r * Math.sin(a))); });
      return build(atoms, [bond(0, 1), bond(0, 2), bond(0, 3)]);
    },
    c2h4: function () {
      var atoms = [atom('C', -0.67, 0, 0), atom('C', 0.67, 0, 0), atom('H', -1.23, 0.923, 0), atom('H', -1.23, -0.923, 0), atom('H', 1.23, 0.923, 0), atom('H', 1.23, -0.923, 0)];
      return build(atoms, [bond(0, 1, 2), bond(0, 2), bond(0, 3), bond(1, 4), bond(1, 5)]);
    },
    ethanol: function () {
      var atoms = [atom('C', -1.27, 0, 0), atom('C', 0.26, 0, 0), atom('O', 0.736, 1.348, 0), atom('H', 1.651, 1.348, 0.289), atom('H', 0.623, -0.514, 0.890), atom('H', 0.623, -0.514, -0.890), atom('H', -1.633, 1.028, 0), atom('H', -1.633, -0.514, 0.890), atom('H', -1.633, -0.514, -0.890)];
      return build(atoms, [bond(0, 1), bond(1, 2), bond(2, 3), bond(1, 4), bond(1, 5), bond(0, 6), bond(0, 7), bond(0, 8)]);
    },
    'ethyl-acetate': function () {
      var atoms = [atom('C', 0, 0, 0), atom('O', 0, 1.22, 0), atom('O', 1.141, -0.741, 0), atom('C', -1.258, -0.818, 0), atom('C', 2.375, 0.001, 0), atom('C', 3.548, -0.966, 0), atom('H', -2.122, -0.154, 0), atom('H', -1.282, -1.448, 0.890), atom('H', -1.282, -1.448, -0.890), atom('H', 2.421, 0.628, 0.890), atom('H', 2.421, 0.628, -0.890), atom('H', 4.482, -0.404, 0), atom('H', 3.501, -1.594, 0.890), atom('H', 3.501, -1.594, -0.890)];
      return build(atoms, [bond(0, 1, 2), bond(0, 2), bond(0, 3), bond(2, 4), bond(4, 5), bond(3, 6), bond(3, 7), bond(3, 8), bond(4, 9), bond(4, 10), bond(5, 11), bond(5, 12), bond(5, 13)]);
    }
  };

  X.ChemMolecules = { ELEMENTS: ELEMENTS, SCALE: SCALE, build: build, builders: builders };
})(window);

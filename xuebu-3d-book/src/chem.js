/* ============================================================
 * 3D 模型总装：按 DATA.models[*].builder 选择分子/装置构造器
 * build(model, mode) → { root, pivot, orient, built, api, fitScale, size }
 * mode: 'book'（贴合书页的倾斜姿态）| 'inspect'（正面检视）
 * ============================================================ */
(function (root) {
  var X = (root.Xuebu = root.Xuebu || {});

  function build(model, mode) {
    mode = mode || 'book';
    var built;
    if (model.type === 'molecule') {
      if (model.graph && model.graph.a && model.graph.b) built = X.ChemMolecules.build(model.graph.a, model.graph.b);
      else if (model.builder === 'graph') built = X.ChemMolecules.build(model.a || [], model.b || []);
      else built = X.ChemMolecules.builders[model.builder]();
    } else built = X.ChemApparatus.builders[model.builder](model);

    var rootGroup = new THREE.Group();
    var pivot = new THREE.Group();
    var orient = new THREE.Group();
    rootGroup.add(pivot); pivot.add(orient); orient.add(built.group);
    if (model.type === 'molecule') {
      if (mode !== 'inspect') orient.rotation.x = -1.14;
      else orient.rotation.x = 0;
    } else {
      orient.rotation.y = mode === 'inspect' ? -0.18 : -0.22;
    }
    orient.updateMatrixWorld(true);
    var box = new THREE.Box3().setFromObject(built.group);
    var center = box.getCenter(new THREE.Vector3());
    var size = box.getSize(new THREE.Vector3());
    if (mode === 'inspect') {
      orient.position.set(-center.x, -center.y, -center.z);
    } else {
      orient.position.x -= center.x;
      orient.position.z -= center.z;
      if (model.type === 'molecule') orient.position.y -= center.y;
      // 装置以底部为支点（不减去 center.y）
    }
    var fitScale = 1;
    if (mode === 'book') {
      if (model.type === 'molecule') fitScale = Math.min(1, 2.0 / Math.max(size.x, size.z));
      else fitScale = Math.min(1, 2.05 / size.x, 1.5 / size.y);
    }
    orient.updateMatrixWorld(true);
    return {
      root: rootGroup, pivot: pivot, orient: orient, built: built,
      api: built.api || (built.kind === 'apparatus' ? built : null),
      fitScale: fitScale, size: size, center: center
    };
  }

  function buildRaw(modelId) {
    var model = X.DATA.models[modelId];
    if (!model) throw new Error('Unknown model: ' + modelId);
    if (model.type === 'molecule') return X.ChemMolecules.builders[model.builder]();
    var raw = X.ChemApparatus.builders[model.builder](model);
    if (!raw.api) raw.api = raw;
    return raw;
  }

  function disposeObject(obj) {
    if (!obj) return;
    obj.traverse(function (o) {
      if (o.geometry && !(o.geometry.userData && o.geometry.userData.shared)) o.geometry.dispose();
      if (o.material) {
        var mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach(function (m) {
          if (!m) return;
          if (m.userData && m.userData.shared) return;
          // 共享贴图（如全模型共用的柔光光晕）不能随单个模型销毁
          if (m.map && m.map.dispose && !(m.map.userData && m.map.userData.shared)) m.map.dispose();
          m.dispose();
        });
      }
    });
  }

  X.Chem = { build: build, buildRaw: buildRaw, disposeObject: disposeObject };
})(window);

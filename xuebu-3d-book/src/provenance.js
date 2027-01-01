/* ============================================================
 * 学补 · 模型来源与精度（路线图 02 · P0）
 * 每个可交互模型/实例都必须能立刻回答三件事：
 *   1) 这是什么来源（力场优化 / 教材二维推断 / 教学示意 …）
 *   2) 用什么方法得到
 *   3) 数字能不能当「实测」用 → 由 kind 决定显示精度与措辞
 * 本模块不改变任何坐标，只负责「怎么说」。
 *   - 精编分子（RDKit ETKDGv3 + MMFF94）：显示 ≈ 三位小数，注明力场优化、非实验测定
 *   - 教材矢量推断骨架：只显示 ≈ 一位小数（键角取整），注明示意估算、非实测
 *   - 装置/谱图/轨道：教学示意，不做实测措辞
 * ============================================================ */
(function (root) {
  var X = (root.Xuebu = root.Xuebu || {});

  var KINDS = {
    forcefield: {
      id: 'forcefield', label: '力场优化构象', css: 'prov-ff',
      method: 'RDKit ETKDGv3 嵌入 + MMFF94 力场优化',
      detail: '三维坐标为单分子力场优化结果，属计算近似值、非实验测定；显示精度为近似值。',
      review: '算法生成 · 未人工复核',
      lengthDigits: 3, angleDigits: 1,
      hint: '数值由三维坐标计算 · 力场优化构象（近似值，非实验测定）'
    },
    inferred: {
      id: 'inferred', label: '教材矢量推断骨架', css: 'prov-vec',
      method: '由教材 PDF 二维键线图推断（二维几何 + 单键交替抬升的示意坐标）',
      detail: '只表达拓扑连接与大致空间骨架，坐标并非晶体学/量化结果；几何量仅作数量级示意。',
      review: '探索性骨架 · 未人工复核',
      lengthDigits: 1, angleDigits: 0,
      hint: '由二维推断骨架估算（约一位小数 / 键角取整，仅作示意，非实测）'
    },
    schematic: {
      id: 'schematic', label: '教学示意装置', css: 'prov-sch',
      method: '程序化几何建模（装置形状与部件为教学示意）',
      detail: '用于理解结构与操作原理，不代表真实仪器的尺寸或工况。',
      review: '教学示意 · 未人工复核',
      hint: '教学示意模型，非实测数据'
    },
    spectrum: {
      id: 'spectrum', label: '教学示意谱图', css: 'prov-sch',
      method: '程序化示意峰形（化学位移 / 峰位为示意值）',
      detail: '不代表实验谱图或标准谱库数据。',
      review: '教学示意 · 未人工复核',
      hint: '教学示意谱图，峰位与强度非实测'
    },
    orbital: {
      id: 'orbital', label: '教学示意轨道', css: 'prov-sch',
      method: '程序化轨道形状与相位示意',
      detail: '示意成键/反键轨道相位，非量化计算结果。',
      review: '教学示意 · 未人工复核',
      hint: '教学示意轨道，非量化计算'
    }
  };

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function baseOf(m, D) {
    if (!m) return null;
    if (m.localRef && D && D.models && D.models[m.localRef]) return D.models[m.localRef];
    return m;
  }

  function of(m) {
    var D = X.DATA || {};
    var b = baseOf(m, D);
    if (!b) return KINDS.schematic;
    var id = String(b.id || '');
    if (b.src === 'vector-inferred' || /^lf_/.test(id)) return KINDS.inferred;
    if (b.type === 'molecule') return KINDS.forcefield;
    if (b.builder === 'spectrum') return KINDS.spectrum;
    if (b.builder === 'orbital') return KINDS.orbital;
    return KINDS.schematic;
  }

  // 去掉源数据里与「力场优化」定位不符的「实测」字样（仅措辞，不改数值）
  function tidyNote(note) {
    return String(note == null ? '' : note)
      .replace(/三维构象实测距离/g, '力场优化近似距离')
      .replace(/实测距离/g, '力场优化近似距离')
      .replace(/实测/g, '计算');
  }

  function fmtLength(m, v) {
    var n = Number(v); if (!isFinite(n)) return '';
    var p = of(m);
    if (p.lengthDigits === 3) return '≈' + n.toFixed(3) + ' Å';
    if (p.lengthDigits === 1) return '≈' + n.toFixed(1) + ' Å';
    return '≈' + n.toFixed(2) + ' Å';
  }
  function fmtAngle(m, v) {
    var n = Number(v); if (!isFinite(n)) return '';
    var p = of(m);
    if (p.angleDigits === 0) return '≈' + Math.round(n) + '°';
    return '≈' + n.toFixed(p.angleDigits == null ? 1 : p.angleDigits) + '°';
  }

  function badgeHtml(m) {
    var p = of(m);
    return '<span class="prov-badge ' + p.css + '" title="' + esc(p.method) + '">' + esc(p.label) + '</span>';
  }

  function blockHtml(m) {
    var p = of(m);
    return '<div class="prov-box"><div class="prov-row">' + badgeHtml(m) + '<span class="prov-review">' + esc(p.review) + '</span></div>' +
      '<div class="prov-detail"><b>来源与方法：</b>' + esc(p.method) + '。' + esc(p.detail) + '</div></div>';
  }

  // 对外：格式化 + 徽章 + 提示
  X.Provenance = {
    KINDS: KINDS, of: of, tidyNote: tidyNote,
    fmtLength: fmtLength, fmtAngle: fmtAngle,
    badgeHtml: badgeHtml, blockHtml: blockHtml
  };
})(window);

/* ============================================================
 * 学补 · 检索规范化与相关性排序（P2-06 检索升级）
 * ------------------------------------------------------------
 * 1) normalize：NFKC 全半角统一 + 小写 + 上下标数字转普通数字 + 空白规整（长度 1:1 保留，便于原文高亮切片）
 * 2) 同义词组：乙醇/ethanol/酒精、乙酸乙酯/ethyl acetate、SN1/亲核取代…（归一化后命中任一词即扩展全组）
 * 3) 排序：字段权重（标题 8 / 小节 4 / 正文 1）+ 词频对数饱和 + 完整短语命中加成
 * UMD：Node 可 require 单测；浏览器挂 Xuebu.SearchNorm。
 * ============================================================ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.Xuebu = root.Xuebu || {}; root.Xuebu.SearchNorm = factory(); }
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  var SUB = { '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4', '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9', '⁻': '-', '⁺': '+', '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9' };

  // 长度 1:1 的规范化（不压缩连续空白，仅去首尾），保证规范化串与原串下标一一对应
  function normalize(s) {
    s = String(s == null ? '' : s);
    var out = '';
    for (var i = 0; i < s.length; i++) {
      var ch = s[i], code = s.charCodeAt(i);
      if (SUB[ch] !== undefined) { out += SUB[ch]; continue; }
      if (ch === '\u3000') { out += ' '; continue; }
      if (ch === '\u00a0') { out += ' '; continue; }
      if (code >= 0xFF01 && code <= 0xFF5E) { out += String.fromCharCode(code - 0xFEE0); continue; } // 全角 ASCII
      out += ch;
    }
    return out.replace(/[A-Z]/g, function (c) { return c.toLowerCase(); });
  }
  function compact(s) { return normalize(s).replace(/\s+/g, ''); }

  // 同义词组（全部小写/规范化写法）
  var SYNONYM_GROUPS = [
    ['乙醇', '酒精', 'ethanol', 'etoh'],
    ['乙酸乙酯', 'ethyl acetate', 'etoac'],
    ['乙酸', '醋酸', 'acetic acid'],
    ['苯', 'benzene', 'c6h6'],
    ['芳香', 'aromatic', '芳烃', 'arene'],
    ['羰基', 'carbonyl', 'c=o'],
    ['亲核取代', 'nucleophilic substitution', 'sn1', 'sn2'],
    ['消除', 'elimination', 'e1', 'e2'],
    ['自由基', 'free radical', 'radical'],
    ['对映体', 'enantiomer', '对映异构体'],
    ['手性', 'chirality', 'chiral'],
    ['杂化', 'hybridization', 'hybridisation', 'hybridisation'],
    ['格氏试剂', '格利雅试剂', 'grignard', 'grignard reagent'],
    ['羟醛缩合', 'aldol', 'aldol condensation', 'aldol reaction'],
    ['烯醇', '烯醇盐', 'enol', 'enolate'],
    ['缩醛', 'acetal'],
    ['半缩醛', 'hemiacetal'],
    ['酯化', 'esterification'],
    ['电负性', 'electronegativity'],
    ['键长', 'bond length'],
    ['键角', 'bond angle'],
    ['共振', 'resonance'],
    ['构象', 'conformation'],
    ['碳正离子', 'carbocation'],
    ['马氏规则', '马尔科夫尼科夫规则', 'markovnikov', 'markovnikov rule'],
    ['休克尔规则', 'huckel', 'hückel', 'huckel rule'],
    ['顺反异构', 'ez异构', 'e/z', 'cis-trans'],
    ['甲烷', 'methane', 'ch4'],
    ['氨', 'ammonia', 'nh3'],
    ['水', 'water', 'h2o'],
    ['二氧化硫', 'sulfur dioxide', 'so2'],
    ['乙炔', 'acetylene', 'ethyne', 'c2h2'],
    ['乙烯', 'ethylene', 'ethene', 'c2h4'],
    ['八元硫环', 's8', '硫八'],
    ['亲电加成', 'electrophilic addition'],
    ['亲电取代', 'electrophilic aromatic substitution', 'eas'],
    ['构型', 'configuration'],
    ['非对映体', 'diastereomer'],
    ['内消旋', 'meso'],
    ['还原糖', '还原性糖'],
    ['聚合', 'polymerization'],
    ['缩聚', 'condensation polymerization'],
    ['加聚', 'addition polymerization']
  ];
  // 归一化后的同义词 map
  var SYN_MAP = null;
  function buildSynMap() {
    var m = {};
    SYNONYM_GROUPS.forEach(function (g) {
      var norm = g.map(function (w) { return compact(w); }).filter(Boolean);
      norm.forEach(function (w) { m[w] = norm; });
    });
    SYN_MAP = m;
  }
  // 把查询扩展为 [原词(归一化紧凑), 所有同义词]
  function expandTerms(query) {
    var q = compact(query);
    var raw = normalize(query).trim();
    if (!raw) return { compact: '', display: '', terms: [] };
    var syn = SYN_MAP ? SYN_MAP[q] : (buildSynMap(), SYN_MAP[q]);
    var terms = [q];
    if (syn) syn.forEach(function (w) { if (terms.indexOf(w) < 0) terms.push(w); });
    return { compact: q, display: raw, terms: terms };
  }

  function countOccurrences(hay, needle) {
    if (!hay || !needle) return 0;
    var n = 0, pos = 0;
    while (true) { var i = hay.indexOf(needle, pos); if (i < 0) break; n++; pos = i + needle.length; if (n >= 20) break; }
    return n;
  }

  // 给一条文档打分：docs = { title, section, text }（原文），exp = expandTerms 结果
  function scoreDoc(doc, exp) {
    var title = compact(doc.title || ''), section = compact(doc.section || ''), text = compact(doc.text || '');
    var score = 0;
    exp.terms.forEach(function (t, ti) {
      var w = ti === 0 ? 1.25 : 1.0; // 原词略高于同义词
      score += w * (countOccurrences(title, t) > 0 ? 8 : 0);
      score += w * (countOccurrences(section, t) > 0 ? 4 : 0);
      var n = countOccurrences(text, t);
      score += w * Math.log(1 + n) * 1.1;
    });
    // 完整短语出现在标题：
    if (exp.compact && title.indexOf(exp.compact) >= 0) score += 10;
    return score;
  }

  // 在原文里找最佳高亮区间（规范化下标 1:1，可用原文 slice）；返回 {start, end, raw}
  function locate(text, exp) {
    var raw = String(text == null ? '' : text);
    var low = normalize(raw);
    var best = -1, bestLen = 0;
    exp.terms.forEach(function (t) {
      if (!t) return;
      var i = low.indexOf(t);
      if (i >= 0 && (best < 0 || i < best || (i === best && t.length > bestLen))) { best = i; bestLen = t.length; }
    });
    if (best < 0) return null;
    return { start: best, end: best + bestLen, raw: raw.slice(best, best + bestLen) };
  }

  // 通用的带分数结果排序：results: [{doc, score}], 降序，同分按 page 升序
  function rank(list) {
    return list.slice().sort(function (a, b) { return (b.score - a.score) || ((a.page || 0) - (b.page || 0)); });
  }

  return {
    SYNONYM_GROUPS: SYNONYM_GROUPS, normalize: normalize, compact: compact, expandTerms: expandTerms,
    scoreDoc: scoreDoc, locate: locate, rank: rank, countOccurrences: countOccurrences
  };
});

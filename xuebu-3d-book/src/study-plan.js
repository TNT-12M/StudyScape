/* ============================================================
 * 学补 · 间隔复习调度 + 化工材料专业学习路径（P2-06 / P0-01 学习闭环）
 * ------------------------------------------------------------
 * 间隔复习：Leitner 盒式调度（简化 SM-2）
 *   box 0（答错/新错题）→ 立即到期；答对升级：box1=1天、box2=3天、box3=7天、box4=14天；
 *   答对且未到期前不重复安排；答错回落 box0 并 lapses+1（错题本）。
 * 学习路径：一条可试点的专业主线（7 个微单元），按主题而非章序组织；
 *   单元 = 目标 + 先修 + 预计时长 + 概念清单 + 3D 模型任务 + 检索锚点。
 * UMD：Node 可 require 单测；浏览器挂 Xuebu.StudyPlan。
 * ============================================================ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.Xuebu = root.Xuebu || {}; root.Xuebu.StudyPlan = factory(); }
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  var DAY = 24 * 60 * 60 * 1000;
  var INTERVALS_DAYS = [0, 1, 3, 7, 14];

  function reviewAfterAnswer(prev, correct, now) {
    now = Number(now) || Date.now();
    prev = prev || { box: 0, dueAt: 0, lapses: 0, intervalDays: 0, updatedAt: 0 };
    if (!correct) {
      return { box: 0, dueAt: now, lapses: (Number(prev.lapses) || 0) + 1, intervalDays: 0, updatedAt: now };
    }
    var nb = Math.min(4, (Number(prev.box) || 0) + 1);
    var days = INTERVALS_DAYS[nb];
    return { box: nb, dueAt: now + days * DAY, lapses: Number(prev.lapses) || 0, intervalDays: days, updatedAt: now };
  }

  // 到期错题/复习项（dueAt <= now）
  function dueReviews(state, now) {
    now = Number(now) || Date.now();
    var out = [], rs = (state && state.reviews) || {};
    for (var cid in rs) {
      if (!Object.prototype.hasOwnProperty.call(rs, cid)) continue;
      var r = rs[cid];
      if (r && r.dueAt <= now && r.box === 0) out.push(cid); // box 0 = 答错待巩固（错题本）
    }
    return out;
  }
  // 所有到期的复习（含间隔到期的盒子）
  function dueAll(state, now) {
    now = Number(now) || Date.now();
    var out = [], rs = (state && state.reviews) || {};
    for (var cid in rs) {
      if (!Object.prototype.hasOwnProperty.call(rs, cid)) continue;
      var r = rs[cid];
      if (r && r.dueAt <= now) out.push(cid);
    }
    return out;
  }
  // 未来 windowDays 天内到期的复习（不包含已到期的）
  function upcoming(state, now, windowDays) {
    now = Number(now) || Date.now();
    var limit = now + (windowDays || 7) * DAY;
    var out = [], rs = (state && state.reviews) || {};
    for (var cid in rs) {
      if (!Object.prototype.hasOwnProperty.call(rs, cid)) continue;
      var r = rs[cid];
      if (r && r.dueAt > now && r.dueAt <= limit) out.push({ cid: cid, dueAt: r.dueAt, box: r.box });
    }
    out.sort(function (a, b) { return a.dueAt - b.dueAt; });
    return out;
  }
  // 错题本（盒子 0 或最近一次答错）
  function wrongBook(state) {
    var out = [], rs = (state && state.reviews) || {};
    for (var cid in rs) {
      if (!Object.prototype.hasOwnProperty.call(rs, cid)) continue;
      if (rs[cid] && rs[cid].box === 0) out.push({ cid: cid, lapses: rs[cid].lapses, dueAt: rs[cid].dueAt });
    }
    out.sort(function (a, b) { return (b.lapses || 0) - (a.lapses || 0); });
    return out;
  }
  function isMastered(state, cid) {
    var m = state && state.conceptMastery && state.conceptMastery[cid];
    return !!(m && m.mastered);
  }
  function countMastered(state, conceptIds) {
    var n = 0; (conceptIds || []).forEach(function (c) { if (isMastered(state, c)) n++; }); return n;
  }

  // ---------- 专业学习路径（试点主线；每条路径 = 微单元数组）----------
  var PATHS = [
    {
      id: 'chem-materials-core', title: '化工材料 · 有机化学核心主线', audience: '化工材料专业大一/大二 · 自学者与教师演示',
      summary: '不按 1298 页平铺，而按 7 个 15–30 分钟微单元走完「结构→立体化学→取代消除→羰基→芳香→金属/自由基→综合合成」。每个单元先读要点、再进 3D 模型看几何、最后做本单元概念精练。',
      roles: [
        { id: 'self', label: '自学者', tip: '按顺序完成 7 个微单元；先看「模型」再做题；错题进入错题本，按 1/3/7/14 天间隔回来复习。' },
        { id: 'teacher', label: '课堂演示', tip: '每单元先投屏打开对应 3D 模型讲解，再用一道「应用」层题目当堂测；学生的错因（常见误解）可直接作为讲评提示。' }
      ],
      units: [
        { id: 'u1', title: '分子结构与表征基础', minutes: 20, prereq: [], concepts: ['hybridization', 'bond-polarity', 'resonance', 'acidity'],
          goal: '能用量子化/杂化观点解释键角、键极性与酸性强弱；区分共振式与互变异构。',
          task: '打开甲烷（109.5°）、氨（107°）、水（104.5°）与苯（1.5 芳香键）模型旋转观察；比较共轭碱稳定性判断 pKa 顺序。',
          anchorTerm: '杂化', anchorModel: 'methane' },
        { id: 'u2', title: '构象与立体化学', minutes: 20, prereq: ['u1'], concepts: ['conformation', 'chirality', 'stereoisomers'],
          goal: '会画环己烷椅式并区分直立/平伏键；能判定 R/S、E/Z、对映/非对映/内消旋。',
          task: '旋转环己烷与手性分子模型（含酒石酸内消旋体），找对称面；给 2-丁烯判断 E/Z。',
          anchorTerm: '手性', anchorModel: 'benzene' },
        { id: 'u3', title: '亲核取代与消除', minutes: 20, prereq: ['u2'], concepts: ['sn1-sn2', 'elimination'],
          goal: '能根据底物结构、试剂与溶剂判断 SN1/SN2/E1/E2 竞争；预测构型翻转/外消旋与 Zaitsev 产物。',
          task: '比较 2-溴丁烷与 2-溴-2-甲基丙烷在强碱下的消除产物；用乙醇模型体会 β-H 与 C—X 的反式共平面要求。',
          anchorTerm: '亲核取代', anchorModel: 'ethanol' },
        { id: 'u4', title: '羰基化学', minutes: 30, prereq: ['u3'], concepts: ['carbonyl-addition', 'acetal', 'enolate', 'aldol', 'esterification'],
          goal: '掌握羰基亲核加成活性顺序、缩醛保护、α-H 酸性/烯醇、羟醛缩合与酰基取代。',
          task: '用乙醛/丙酮模型看平面羰基（sp²）；用乙醇/乙酸乙酯模型理解酯化与酰基取代；预测羟醛缩合产物。',
          anchorTerm: '醛', anchorModel: 'ethanol' },
        { id: 'u5', title: '烯烃与芳香化学', minutes: 20, prereq: ['u1', 'u3'], concepts: ['electrophilic-addition', 'aromaticity', 'electrophilic-aromatic'],
          goal: '判断马氏规则与碳正离子重排；用休克尔规则判断芳香性；预测定位基的邻对位/间位效应。',
          task: '打开乙烯与苯模型看 π 电子云平面；对硝化、卤代、傅克酰基化定位作出预测。',
          anchorTerm: '芳香', anchorModel: 'benzene' },
        { id: 'u6', title: '自由基与有机金属', minutes: 15, prereq: ['u5'], concepts: ['radical', 'organometallic'],
          goal: '掌握自由基稳定性顺序与卤代选择性；理解格氏试剂的制备限制与亲核性。',
          task: '比较 1°/2°/3° 自由基稳定性；列出格氏试剂不能存在（水/酸/羰基）的官能团清单。',
          anchorTerm: '自由基', anchorModel: 'galvanic' },
        { id: 'u7', title: '综合合成与材料应用', minutes: 20, prereq: ['u4', 'u5', 'u6'], concepts: ['synthesis'],
          goal: '能从目标分子出发做逆合成切断（极性匹配/极性反转），并处理羰基保护与官能团兼容。',
          task: '把前六单元的模型与反应串成 3 步合成路线；每个中间体检查是否需要保护羰基/羟基。',
          anchorTerm: '合成', anchorModel: 'ethyl-acetate' }
      ]
    }
  ];

  function pathProgress(state, path) {
    var total = 0, mastered = 0, units = [];
    (path.units || []).forEach(function (u) {
      var m = countMastered(state, u.concepts);
      total += u.concepts.length; mastered += m;
      units.push({ id: u.id, mastered: m, total: u.concepts.length, done: m >= u.concepts.length });
    });
    return { total: total, mastered: mastered, units: units, pct: total ? Math.round(mastered / total * 100) : 0 };
  }

  return {
    DAY: DAY, INTERVALS_DAYS: INTERVALS_DAYS, PATHS: PATHS,
    reviewAfterAnswer: reviewAfterAnswer, dueReviews: dueReviews, dueAll: dueAll, upcoming: upcoming, wrongBook: wrongBook,
    isMastered: isMastered, countMastered: countMastered, pathProgress: pathProgress
  };
});

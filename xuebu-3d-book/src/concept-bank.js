/* ============================================================
 * 学补 · 概念驱动题库（P0-01 下一版本 · 核心章节试点）
 * ------------------------------------------------------------
 * 与旧版「按页复制模板题」不同：
 *  - 题目挂在稳定概念 ID 上（conceptId），页面只引用概念（按页正文/标题命中），不再按页复制题面；
 *  - 每题带：题型、认知层级（remember/understand/apply）、难度、解析、常见误解（错因）、错因跳转、版本；
 *  - reviewStatus = 'provisional'（AI 起草 + 规则复核，待任课教师人工确认；不冒充「已人工审核」）。
 *  - 掌握口径：按概念去重统计（20 个概念），同一概念的多个变式答对不重复计入分母。
 * 首批 20 个概念 × 4 题 = 80 题，覆盖 Clayden 核心章节主线。
 * UMD：Node 可 require 单测；浏览器挂 Xuebu.ConceptBank。
 * ============================================================ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.Xuebu = root.Xuebu || {}; root.Xuebu.ConceptBank = factory(); }
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  var VERSION = '2027.01-core-pilot-v1';
  var REVIEW_STATUS = 'provisional';

  var CONCEPTS = [
    { id: 'hybridization', label: '杂化与 VSEPR 几何', terms: ['杂化', 'sp3', 'sp²', 'sp2', 'vsepr', '键角'], modelHints: ['methane', 'ammonia', 'so2', 's8'] },
    { id: 'bond-polarity', anchorPage: 124, label: '键的极性与电负性', terms: ['电负性', '偶极', '极性'], modelHints: ['methane', 'ammonia', 'ethanol'] },
    { id: 'acidity', label: '有机酸性与共轭碱', terms: ['pka', 'pKa', '酸性', '共轭碱'], modelHints: ['ethanol'] },
    { id: 'conformation', label: '构象与环己烷椅式', terms: ['构象', '椅式', '直立键', '平伏键', '交叉式'], modelHints: ['methane', 'ethanol'] },
    { id: 'chirality', anchorPage: 331, label: '手性与 R/S', terms: ['手性', '对映体', '旋光', '不对称碳'], modelHints: ['methane', 'ethanol'] },
    { id: 'stereoisomers', label: '立体异构关系（对映/非对映/内消旋/E-Z）', terms: ['立体异构', '非对映', '内消旋', '顺反', 'e/z'], modelHints: ['c2h4', 'ethyl-acetate'] },
    { id: 'resonance', anchorPage: 175, label: '共振与共轭', terms: ['共振', '共轭', '离域'], modelHints: ['benzene', 'so2'] },
    { id: 'aromaticity', anchorPage: 185, label: '芳香性与休克尔规则', terms: ['芳香', '休克尔', '苯环', '吡啶'], modelHints: ['benzene'] },
    { id: 'sn1-sn2', label: '亲核取代 SN1 / SN2', terms: ['亲核取代', 'sn1', 'sn2', '卤代烃'], modelHints: ['ethanol'] },
    { id: 'elimination', anchorPage: 415, label: '消除 E1 / E2 与 Zaitsev', terms: ['消除反应', 'e2', 'e1', 'zaitsev', '烯烃'], modelHints: ['c2h4'] },
    { id: 'electrophilic-addition', label: '烯烃亲电加成与马氏规则', terms: ['亲电加成', '马氏', '碳正离子'], modelHints: ['c2h4', 'acetylene'] },
    { id: 'electrophilic-aromatic', anchorPage: 508, label: '苯亲电取代与定位效应', terms: ['亲电取代', '硝化', '卤代', '傅-克', '傅克'], modelHints: ['benzene'] },
    { id: 'carbonyl-addition', label: '羰基亲核加成与活性顺序', terms: ['亲核加成', '羰基', '格氏'], modelHints: ['methane', 'ethanol'] },
    { id: 'acetal', label: '缩醛 / 半缩醛与羰基保护', terms: ['缩醛', '半缩醛', '保护基'], modelHints: ['ethanol'] },
    { id: 'enolate', label: 'α-H 酸性、烯醇与烯醇盐', terms: ['烯醇', 'α-氢', 'α-h', '互变异构'], modelHints: ['ethanol', 'ethyl-acetate'] },
    { id: 'aldol', label: '羟醛缩合', terms: ['羟醛', 'aldol', '缩合'], modelHints: ['ethanol'] },
    { id: 'organometallic', label: '格氏试剂与有机金属', terms: ['格氏', '有机金属', '有机锂', 'mgbr'], modelHints: ['ethanol'] },
    { id: 'radical', label: '自由基稳定性与卤代选择性', terms: ['自由基', '链增长', '氧化数', '光照'], modelHints: ['methane'] },
    { id: 'esterification', label: '羧酸衍生物与酯化', terms: ['酯化', '羧酸衍生物', '酰氯', '酯水解', '皂化'], modelHints: ['ethyl-acetate'] },
    { id: 'synthesis', label: '逆合成与保护基策略', terms: ['逆合成', '合成子', '极性匹配', '保护基'], modelHints: ['ethyl-acetate', 'benzene'] }
  ];

  function q(id, conceptId, type, level, difficulty, stem, answerOrOptions, explanation, misconception, wrongLinks) {
    var o = { id: 'cb_' + conceptId.replace(/-/g, '_') + '_' + id, conceptId: conceptId, type: type, level: level, difficulty: difficulty,
      stem: stem, explanation: explanation, misconception: misconception || '', reviewStatus: REVIEW_STATUS, version: VERSION, humanReviewed: false };
    if (type === 'single') { o.options = answerOrOptions; o.answer = q._answer; o.wrongLinks = wrongLinks || {}; }
    else if (type === 'judge') { o.answer = !!answerOrOptions; if (wrongLinks) o.wrongLinks = wrongLinks; }
    else { o.answers = answerOrOptions; }
    return o;
  }
  function single(id, cid, level, diff, stem, options, answer, explanation, misconception, wrongLinks) {
    q._answer = answer; return q(id, cid, 'single', level, diff, stem, options, explanation, misconception, wrongLinks);
  }
  function judge(id, cid, level, diff, stem, answer, explanation, misconception) {
    return q(id, cid, 'judge', level, diff, stem, answer, explanation, misconception);
  }
  function fill(id, cid, level, diff, stem, answers, explanation, misconception) {
    return q(id, cid, 'fill', level, diff, stem, answers, explanation, misconception);
  }

  var QUESTIONS = [
    // ===== hybridization =====
    single('1', 'hybridization', 'remember', 1, '甲烷分子中碳原子的杂化方式以及 H—C—H 键角约为？',
      ['sp² 杂化，约 120°', 'sp 杂化，180°', 'sp³ 杂化，约 109.5°', 'sp³ 杂化，约 90°'], 2,
      '碳的 2s 与三个 2p 轨道杂化成 4 个等价的 sp³ 杂化轨道，指向正四面体顶点，H—C—H 键角约 109.5°（甲烷模型中实测 ≈109.5°）。',
      '把四面体键角误当成 90° 或 120°。', { '0': 'model:benzene', '1': 'model:acetylene' }),
    single('2', 'hybridization', 'understand', 2, 'NH₃ 的 H—N—H 键角（约 107°）比 CH₄ 的 H—C—H（109.5°）小，主要原因是？',
      ['N 的孤对电子占据的空间更大，对成键电子对的排斥更强', 'N—H 键比 C—H 键短，所以键角一定更小', 'NH₃ 是平面三角形，只是测量误差', 'N 原子半径大于 C，使成键电子对彼此分离'], 0,
      'VSEPR：孤对-成键电子对排斥 > 成键-成键排斥。NH₃ 中心 N 有 3 个 σ 键 + 1 对孤电子（4 对电子，四面体电子几何），孤对把三个 N—H 键往下压，分子呈三角锥，键角约 107°。',
      '以为孤对电子不参与排斥，或以为 NH₃ 是平面分子。', { '1': 'concept:hybridization', '2': 'concept:hybridization' }),
    judge('3', 'hybridization', 'understand', 2, 'BF₃ 是平面三角形（sp² 杂化），而 NH₃ 是三角锥形（sp³ 杂化），原因是中心原子价层电子对数不同：BF₃ 有 3 对，NH₃ 有 4 对（含 1 对孤对）。',
      true, 'BF₃ 中心 B：3 个 σ 键、无孤对 → 3 对电子 → sp² 平面三角，键角 120°；NH₃ 中心 N：3 个 σ 键 + 1 对孤对 → 4 对 → sp³ 三角锥。',
      '看到 AB₃ 就一律当作平面三角形，忽略孤对电子。'),
    fill('4', 'hybridization', 'apply', 2, '乙炔 C₂H₂ 中每个碳原子的杂化方式为____（填 sp、sp² 或 sp³）。',
      ['sp', 'sp杂化'], '每个碳与 H 成 σ 键、与另一 C 成 σ 键，并各用 1 个 p 轨道形成两个互相垂直的 π 键 → sp 杂化，C≡C—H 键角 180°（乙炔模型）。',
      '把三键碳误判成 sp²。'),

    // ===== bond-polarity =====
    single('1', 'bond-polarity', 'remember', 1, '按鲍林电负性，下列顺序正确的是？',
      ['F > O > N > C', 'C > N > O > F', 'O > F > N > C', 'N > C > F > O'], 0,
      '鲍林电负性：F≈3.98 > O≈3.44 > N≈3.04 > C≈2.55。电负性差越大，键的极性通常越大。',
      '记成 O 比 F 电负性大，或把 C 当成比 N 更电负。', { '1': 'concept:bond-polarity' }),
    single('2', 'bond-polarity', 'understand', 2, '下列分子中，永久偶极矩最大的是？',
      ['CH₄', 'CH₃Cl', 'CH₃OH', 'CCl₄'], 1,
      'CH₃Cl（μ≈1.87 D）略大于 CH₃OH（μ≈1.70 D）；CH₄ 与 CCl₄ 高度对称，键偶极矢量和为零。C—Cl 键长较长，与极性共同使 CH₃Cl 的偶极矩略大。',
      '以为分子里有极性键就一定有永久偶极，忽略对称抵消。', { '0': 'concept:bond-polarity', '2': 'concept:bond-polarity', '3': 'concept:bond-polarity' }),
    judge('3', 'bond-polarity', 'apply', 3, '因为 F 的电负性大于 Cl，所以 CH₃F 的偶极矩一定大于 CH₃Cl。',
      false, '偶极矩 μ = q × d：C—F 电荷分离更大，但 C—Cl 键长更长；实测 CH₃Cl（1.87 D）略大于 CH₃F（1.85 D）。电负性差不是唯一决定因素。',
      '只看电负性差而忽略键长对偶极矩的贡献。'),
    fill('4', 'bond-polarity', 'understand', 2, 'NH₃ 与 BF₃ 中，易作为 Lewis 碱（提供孤对电子）的是____（写化学式）。',
      ['NH3', 'NH₃', '氨', 'ammonia'], 'NH₃ 的 N 上有一对孤对电子，可作 Lewis 碱（也是 Brønsted 碱）；BF₃ 的 B 缺电子（6 电子），是 Lewis 酸。',
      '把「缺电子」的 BF₃ 当成碱。'),

    // ===== acidity =====
    single('1', 'acidity', 'understand', 2, '下列化合物的酸性由强到弱的正确顺序是？',
      ['乙酸 > 苯酚 > 乙醇 > 乙烷', '乙醇 > 乙酸 > 苯酚 > 乙烷', '苯酚 > 乙酸 > 乙烷 > 乙醇', '乙烷 > 乙醇 > 苯酚 > 乙酸'], 0,
      'pKa：乙酸≈4.8 < 苯酚≈10.0 < 乙醇≈16 < 乙烷≈50。酸性强弱看共轭碱的稳定性：羧酸根共振离域 > 酚氧电荷离域在苯环 > 烷氧负离子定域 > 烷基负离子。',
      '把醇和羧酸混为一谈，或认为乙烷上的 H 也有明显酸性。', { '1': 'concept:acidity', '2': 'concept:acidity' }),
    single('2', 'acidity', 'apply', 2, '与苯酚相比，对硝基苯酚的酸性如何？',
      ['对硝基苯酚更强，因为 —NO₂ 吸电子，分散酚氧负离子的负电荷', '苯酚更强，因为 —NO₂ 是给电子基', '两者酸性完全相同', '对硝基苯酚更弱，因为 —NO₂ 增加了位阻'], 0,
      '对硝基是邻对位定位的强吸电子基（诱导 + 共振），能离域并稳定对位酚氧负离子，使酚羟基更易解离，pKa 降低（对硝基苯酚 pKa≈7.2 vs 苯酚≈10）。',
      '把「硝基」误判为给电子基，或者混淆给电子稳定正电荷、吸电子稳定负电荷。', { '1': 'concept:acidity', '2': 'concept:acidity' }),
    judge('3', 'acidity', 'understand', 2, '羧酸的酸性明显强于醇，主要原因是羧酸根阴离子的负电荷能通过共振在两个氧之间离域而稳定。',
      true, '羧酸根 RCOO⁻ 的两个 C—O 键等价（约 1.25 Å），负电荷平均离域在 2 个氧上；醇钠中的烷氧负电荷是定域的，所以醇 pKa≈16 而羧酸≈5。',
      '认为羧酸酸性强只是因为羧基「更像无机酸」，说不清共轭碱稳定化。'),
    fill('4', 'acidity', 'apply', 1, '乙酸的 pKa≈4.8，乙醇的 pKa≈16；两者中酸性更强的是____（填物质名称）。',
      ['乙酸', '醋酸', 'acetic acid', 'ch3cooh'], 'pKa 越小酸性越强：乙酸（4.8）> 乙醇（16）。',
      '把 pKa 大当成酸性强（方向上弄反）。'),

    // ===== conformation =====
    single('1', 'conformation', 'remember', 1, '环己烷的最稳定构象是？',
      ['船式', '椅式', '半椅式', '扭船式'], 1,
      '椅式构象所有 C—C—C 键角接近 109.5°，邻位交叉最小，没有船式的旗杆氢排斥和重叠张力，能量最低。',
      '以为船式更稳定，或把椅式与平面六边形混淆。', { '0': 'concept:conformation', '2': 'concept:conformation', '3': 'concept:conformation' }),
    single('2', 'conformation', 'understand', 2, '甲基环己烷中，大体积的甲基最优先占据什么位置？',
      ['直立键（a 键），因为更靠近环平面', '平伏键（e 键），避免 1,3-二直立相互作用', '两种位置完全等能量', '优先在环内的角碳上'], 1,
      '平伏键向环外伸展，避免与同侧 1,3-位的直立氢产生 1,3-二直立（1,3-diaxial）排斥；甲基环己烷 e 构象比 a 构象稳定约 7 kJ/mol。',
      '只看「直立键画在平面上下更清晰」而忽略空间排斥。', { '0': 'concept:conformation' }),
    judge('3', 'conformation', 'understand', 1, '乙烷的重叠式构象比交叉式稳定，因为重叠式中 C—H 键电子云彼此远离、排斥最小。',
      false, '恰好相反：重叠式中 C—H 键沿 C—C 轴投影彼此重叠，电子云排斥最大，存在扭转张力（约 12 kJ/mol）；交叉式（二面角 60°）能量最低。',
      '把「重叠」误认为成键更稳定。'),
    fill('4', 'conformation', 'remember', 1, '正丁烷绕 C2—C3 单键旋转时，最稳定的对位交叉式（anti）中两个甲基的二面角为____°。',
      ['180', '180度'], '最稳定构象是两个甲基相距最远的对位交叉式，二面角 180°；邻位交叉（gauche）约 60°，有约 3.8 kJ/mol 的额外排斥。',
      '把对位交叉与邻位交叉的二面角互换。'),

    // ===== chirality =====
    single('1', 'chirality', 'remember', 1, '下列分子中具有手性中心（可标 R/S）的是？',
      ['CHBrClF', 'CH₂Cl₂', 'CH₃CH₃', 'CCl₄'], 0,
      'CHBrClF 的碳连有 H、Br、Cl、F 四个不同基团，是手性中心；其余分子的碳都至少有两个相同基团，不是手性中心。',
      '只要看到卤原子就认为有手性中心，忽略「四个基团必须不同」。', { '1': 'concept:chirality', '2': 'concept:chirality', '3': 'concept:chirality' }),
    single('2', 'chirality', 'understand', 2, '(R)-2-丁醇与 (S)-2-丁醇互为？',
      ['同一化合物的两种画法', '对映异构体', '非对映异构体', '构造异构体'], 1,
      '(R) 与 (S) 互为镜像且不能重合，是对映异构体：比旋光度数值相等、符号相反；在非手性环境中熔点、沸点、溶解度等相同。',
      '把 R/S 差异当成非对映或构造差异。', { '0': 'concept:chirality', '2': 'concept:stereoisomers', '3': 'concept:stereoisomers' }),
    judge('3', 'chirality', 'apply', 3, '一个分子只要有手性中心，就一定有手性（存在旋光性）。',
      false, '内消旋酒石酸有两个手性中心，但分子内部有对称面，两个手性中心的旋光性相互抵消，整体不旋光。判断整体手性要看是否有对称面/对称中心等。',
      '把「含有手性中心」与「分子整体手性」画等号，忽略内消旋体。'),
    fill('4', 'chirality', 'understand', 2, '含有 2 个手性中心但分子内部有对称面、整体不旋光的立体异构体称为____体。',
      ['内消旋', 'meso', '内消旋体'], '典型例子是内消旋酒石酸（meso-tartaric acid, 2R,3S），分子内对称面使其整体无手性。',
      '把它与「外消旋体」（一对对映体的等量混合物）混淆；外消旋体是混合物，内消旋体是单一化合物。'),

    // ===== stereoisomers =====
    single('1', 'stereoisomers', 'remember', 1, '2-丁烯（CH₃CH=CHCH₃）共有几种立体异构体（顺/反，即 Z/E）？',
      ['1 种', '2 种', '3 种', '4 种'], 1,
      '2-丁烯的每个双键碳上都连有 H 和 CH₃ 两个不同基团，存在顺-2-丁烯（Z）与反-2-丁烯（E）两种立体异构体。',
      '漏掉顺反异构，以为双键不能产生立体异构。', { '0': 'model:c2h4' }),
    single('2', 'stereoisomers', 'apply', 3, '2,3-二氯丁烷（CH₃CHClCHClCH₃）有多少种立体异构体？',
      ['2 种', '3 种', '4 种', '5 种'], 1,
      '两个手性中心： (2R,3R) 与 (2S,3S) 是一对对映体； (2R,3S) 有内对称面，是内消旋体（meso），与 (2S,3R) 为同一化合物。因此共 2+1=3 种立体异构体。',
      '把每个手性中心都算 2 种而直接说 4 种，漏掉内消旋体使数目减少。'),
    judge('3', 'stereoisomers', 'understand', 2, '一对对映体在非手性溶剂中的熔点、沸点都不相同，比旋光度数值也彼此不同。',
      false, '对映体在非手性环境中的熔点、沸点、密度、溶解度完全相同；比旋光度数值相等但符号相反（物理性质上只有旋光方向相反）。',
      '以为对映体的熔点或密度也不相同。'),
    fill('4', 'stereoisomers', 'remember', 1, '当双键的同一个碳上连有两个相同的 H 时，该双键____（有 / 无）顺反异构。',
      ['无', '没有', 'no'], '顺反（E/Z）异构要求每个双键碳上连的两个基团不同；若某一端有两个相同的 H，则两种排布重合，无顺反异构。',
      '看到 C=C 就以为一定有顺反异构。'),

    // ===== resonance =====
    single('1', 'resonance', 'remember', 1, '关于共振式（共振极限式），下列说法正确的是？',
      ['它们是同一分子（共振杂化体）的不同电子离域描述，不是相互转化的异构体', '它们是可迅速相互转化的同分异构体', '它们通过单键自由旋转相互转化', '它们是能量不同的两个稳定分子'], 0,
      '共振式只是在固定原子位置下，电子（π 电子和孤对）不同分布形式的书面表示；真实分子是共振杂化体，不是多个分子快速切换。',
      '把共振与互变异构或分子间平衡混淆。', { '1': 'concept:resonance', '2': 'concept:resonance', '3': 'concept:resonance' }),
    single('2', 'resonance', 'understand', 2, '羧酸根阴离子 RCOO⁻ 的两个 C—O 键完全等价（约 1.25 Å），原因是？',
      ['共振使双键和负电荷在两个氧之间离域', '两个氧通过快速的单双键互变平衡', 'C—O 单键本来就是 1.25 Å', '羧酸根是环状结构'], 0,
      '两个共振式叠加成共振杂化体：每个 C—O 键的键级约 1.5，负电荷平均分布在两个氧上，所以两键等长且介于 C=O（1.20 Å）与 C—O（1.34 Å）之间。',
      '把共振杂化当成两种结构的快速化学平衡。', { '1': 'concept:resonance', '2': 'concept:resonance', '3': 'concept:resonance' }),
    judge('3', 'resonance', 'understand', 1, '共振结构之间用平衡箭头 ⇌ 表示（发生真实的动态转化），而互变异构之间用双头箭头 ↔ 表示（无原子核移动）。',
      false, '共振是电子分布的不同描述，原子核位置不变（↔）；互变异构是氢原子与双键位置的真实迁移，存在平衡（⇌）。',
      '两种箭头混用，把共振写成了化学平衡。'),
    fill('4', 'resonance', 'remember', 2, '苯的共振杂化体中，每个 C—C 键的键级约为____（填一位小数，如 1.5）。',
      ['1.5', '1.50', '3/2'], '苯的共振杂化体中六个 C—C 键完全等价，键级为 1.5（介于单键 1 与双键 2 之间），苯模型中键级用 1.5 芳香键渲染。',
      '认为苯是单双键交替、键长不等。'),

    // ===== aromaticity =====
    single('1', 'aromaticity', 'remember', 1, '下列环系中符合休克尔 4n+2 规则、具有芳香性的是？',
      ['环丁二烯（4π 电子）', '苯（6π 电子）', '环辛四烯（8π 电子）', '环丁烯'], 1,
      '休克尔规则：平面、环状、闭合共轭且 π 电子数 = 4n+2。苯有 6 个 π 电子（n=1）且平面闭合共轭 → 芳香；环丁二烯 4π 反芳香，环辛四烯 8π 且盆形非平面，环丁烯不闭合共轭。',
      '以为所有有双键的环都芳香，或把 4n 与 4n+2 弄反。', { '0': 'concept:aromaticity', '2': 'concept:aromaticity', '3': 'concept:aromaticity' }),
    single('2', 'aromaticity', 'understand', 2, '吡啶（pyridine）呈弱碱性且具有芳香性，原因是？',
      ['环内 6 个 π 电子形成闭合共轭芳香体系；N 上孤对位于 sp² 轨道、在环平面内不参与 π 体系', 'N 的孤对参与 π 体系形成 8π 电子的芳香体系', '吡啶非芳香，只靠 N 的孤对显碱性', 'N 提供 2 个 π 电子形成 4π 芳香体系'], 0,
      '吡啶的 N 为 sp² 杂化：一个电子参与环内 π 共轭（类似苯的 CH），孤对在 sp² 轨道中、位于环平面内，因此环内仍是 6π 芳香体系，同时孤对可以结合质子（pKaH≈5.2）显弱碱性。',
      '把吡啶 N 的孤对当成参与芳香体系（那是吡咯的情形），或以为芳香吡啶不能有碱性。', { '1': 'concept:aromaticity', '2': 'concept:aromaticity', '3': 'concept:aromaticity' }),
    judge('3', 'aromaticity', 'apply', 3, '萘有 10 个 π 电子（n=2）因此具有芳香性；但萘的两个环并不完全等价，某些键比苯环的键更长、更接近单键。',
      true, '萘的 10 个 π 电子离域在整个双环体系（芳香）；但不像苯那样完全均等：α-β 键（1,2-位，约 1.36 Å）比 β-β（2,3-位，约 1.40 Å）更短，共振式分析显示各键键级不同。',
      '以为只要芳香，所有键就都像苯一样完全等价。'),
    fill('4', 'aromaticity', 'remember', 1, '苯的 π 电子数为____。',
      ['6', '六'], '苯环六个碳各提供 1 个 p 电子，共 6 个 π 电子，符合 4n+2（n=1）。',
      '把六个 C 的 6 个 σ 电子也算进 π 体系。'),

    // ===== sn1-sn2 =====
    single('1', 'sn1-sn2', 'understand', 2, '下列卤代烃中，SN2 反应活性最高的是？',
      ['CH₃Br', '(CH₃)₃CBr', '(CH₃)₂CHBr', 'CH₃CH₂Br'], 0,
      'SN2 为一步协同、背面进攻的 bimolecular 反应，位阻越小越快：甲基 > 伯 > 仲 > 叔。CH₃Br 无 β-碳位阻，活性最高；(CH₃)₃CBr 走 SN1。',
      '认为叔卤代烃 SN2 最快（把碳正离子稳定性用于 SN2）。', { '1': 'concept:sn1-sn2', '2': 'concept:sn1-sn2', '3': 'concept:sn1-sn2' }),
    single('2', 'sn1-sn2', 'remember', 2, 'SN1 反应（第一决速步）的决速步骤是？',
      ['亲核试剂进攻底物', 'C—X 键异裂生成碳正离子和卤离子', '质子从溶剂转移到底物', '卤离子的质子化'], 1,
      'SN1 分两步：第一步（慢、决速）是 C—X 键解离生成平面三角形的碳正离子中间体；第二步亲核试剂快速进攻。速率只与底物浓度有关。',
      '把 SN1 与 SN2 的决速步混淆。', { '0': 'concept:sn1-sn2', '2': 'concept:sn1-sn2', '3': 'concept:sn1-sn2' }),
    judge('3', 'sn1-sn2', 'apply', 2, '纯的 (R)-2-溴辛烷与 OH⁻ 在非质子极性溶剂中严格按 SN2 反应，主要生成构型保持的 (R)-2-辛醇。',
      false, 'SN2 是亲核试剂从离去基团背面进攻，手性中心发生瓦尔登翻转（Walden inversion）；若为 SN1 则经平面碳正离子得到外消旋混合物。',
      '把 SN2 的立体化学说成外消旋化。'),
    fill('4', 'sn1-sn2', 'apply', 2, '叔卤代烃在强碱、加热条件下更倾向于发生____反应（填 消除 或 取代）。',
      ['消除', '消去', 'elimination'], '叔卤代烃易生成稳定的 3° 碳正离子（利于 SN1/E1），但强碱、加热条件下 E2 消除更占优势，生成烯烃；1° 卤代烃用强亲核试剂则走 SN2。',
      '不看条件只记「三级卤代烃容易取代」。'),

    // ===== elimination =====
    single('1', 'elimination', 'remember', 1, 'E2 消除反应通常要求离去基团与 β-H 处于什么位置？',
      ['同侧重叠（二面角 0°）', '反式共平面（二面角约 180°）', '垂直（约 90°）', '任意位置都可以'], 1,
      'E2 是碱夺取 β-H 与 C—X 断裂协同进行，要求 H—C—C—X 二面角约 180°（反式共平面 anti-periplanar），轨道重叠最好。',
      '把 E2 的立体化学要求与 E1 混淆或忽略。', { '0': 'concept:elimination', '2': 'concept:elimination', '3': 'concept:elimination' }),
    single('2', 'elimination', 'apply', 2, '2-溴丁烷与乙醇钠/乙醇加热，按 Zaitsev 规则主要生成的烯烃是？',
      ['1-丁烯', '顺-2-丁烯', '反-2-丁烯', '丁烷'], 2,
      '消除优先生成取代更多、更稳定的烯烃（Zaitsev），即 2-丁烯；其中反-2-丁烯（E）因位阻小、更稳定而为主。1-丁烯是少数。',
      '以为生成双键在端位的 1-丁烯为主（误用 Hofmann 规则）。', { '0': 'concept:elimination', '1': 'concept:elimination' }),
    judge('3', 'elimination', 'understand', 2, 'Zaitsev 规则说消除通常优先生成取代较多的稳定烯烃；但用大位阻碱（如 t-BuOK）时可转为 Hofmann 产物（少取代烯烃）。',
      true, '大位阻碱不易接近内部 β-H，转而攫取端位更易接近的氢，得到 Hofmann（少取代）烯烃为主。',
      '把 Zaitsev/Hofmann 产物对应到碱的位阻上弄反。'),
    fill('4', 'elimination', 'understand', 2, 'E1 消除的第一步（决速步）与 SN1 相同，都是先解离生成____中间体。',
      ['碳正离子', '碳正', '碳阳离子', 'carbocation'], 'E1 与 SN1 共享碳正离子中间体：底物先离解成碳正离子（慢），然后 β-H 被碱夺走（快）生成烯烃。',
      '以为 E1 是协同的一步反应。'),

    // ===== electrophilic-addition =====
    single('1', 'electrophilic-addition', 'remember', 1, '丙烯与 HBr 加成，按马氏规则的主要产物是？',
      ['1-溴丙烷', '2-溴丙烷', '1,2-二溴丙烷', '丙烷'], 1,
      'H⁺ 加到含氢较多的端碳，生成较稳定的 2° 碳正离子 [CH₃—CH⁺—CH₃]，Br⁻ 进攻得到 2-溴丙烷（马氏产物）。',
      '把 H 加到取代较多的碳上（反马氏）。', { '0': 'concept:electrophilic-addition', '2': 'concept:electrophilic-addition', '3': 'concept:electrophilic-addition' }),
    single('2', 'electrophilic-addition', 'understand', 2, '下列碳正离子最稳定的是？',
      ['CH₃⁺', 'CH₃CH₂⁺', '(CH₃)₂CH⁺', '(CH₃)₃C⁺'], 3,
      '碳正离子稳定性：3° > 2° > 1° > 甲基，因为更多烷基通过超共轭与诱导分散正电荷；(CH₃)₃C⁺ 最稳定。',
      '以为正电荷越集中越稳定，或不清楚取代越多越稳定。', { '0': 'concept:electrophilic-addition', '1': 'concept:electrophilic-addition', '2': 'concept:electrophilic-addition' }),
    judge('3', 'electrophilic-addition', 'apply', 3, '丙烯与 HCl 在过氧化物存在下同样发生高效自由基加成，主要得到反马氏产物 1-氯丙烷。',
      false, '过氧化物引发自由基链反应：Br· 加成到末端碳生成更稳定的 2° 碳自由基，随后攫 H 得到 1-溴丙烷（反马氏）。注意该过氧化物效应只对 HBr 明显，HCl/HI 不适用。',
      '把过氧化物效应推广到所有卤化氢，或把产物记成 2-溴丙烷。'),
    fill('4', 'electrophilic-addition', 'remember', 1, '烯烃亲电加成的第一步是亲电试剂（如 H⁺）进攻 π 电子，生成的中间体是____离子。',
      ['碳正', '碳正离子', '碳阳离子', 'carbocation'], '第一步 π 电子进攻亲电试剂（H⁺），形成碳正离子中间体（决速步）；第二步亲核试剂（Br⁻）进攻碳正离子。',
      '以为先由亲核试剂进攻双键。'),

    // ===== electrophilic-aromatic =====
    single('1', 'electrophilic-aromatic', 'apply', 2, '硝基苯继续硝化的主要产物是？',
      ['邻二硝基苯', '间二硝基苯', '对二硝基苯', '1,2,4-三硝基苯'], 1,
      '—NO₂ 强吸电子，使苯环钝化且是间位定位基；亲电试剂（NO₂⁺）优先进攻间位（相对邻对位更不被 δ+ 排斥），主要生成间二硝基苯（1,3-）。',
      '把 —NO₂ 误当邻对位定位基，或者以为「苯环上已有硝基会更容易再硝化」。', { '0': 'concept:electrophilic-aromatic', '2': 'concept:electrophilic-aromatic', '3': 'concept:electrophilic-aromatic' }),
    single('2', 'electrophilic-aromatic', 'understand', 2, '甲苯发生硝化/溴代等亲电取代时，主要进入苯环的什么位置？',
      ['邻位和对位为主', '间位为主', '只生成间位', '不发生取代'], 0,
      '—CH₃ 是给电子基（诱导 + 超共轭），稳定邻/对位进攻的碳正离子中间体（σ-络合物），因此甲苯比苯更活泼且为邻对位定位基。',
      '把甲基误当成间位定位基，或者与羧基 —COOH 混淆。', { '1': 'concept:electrophilic-aromatic', '2': 'concept:electrophilic-aromatic', '3': 'concept:electrophilic-aromatic' }),
    judge('3', 'electrophilic-aromatic', 'understand', 3, '—F、—Cl、—Br 等卤素是邻对位定位基，但使苯环钝化（吸电子诱导效应大于给电子共轭效应）。',
      true, '卤素的孤对可给电子共轭（对邻/对位 EAS 中间体有额外稳定作用 → 邻对位定位），但诱导吸电子更强（→ 整体钝化，反应比苯慢）。',
      '只看到卤素吸电子就判为间位定位，或以为钝化基一律间位定位。'),
    fill('4', 'electrophilic-aromatic', 'remember', 1, '苯与浓硝酸/浓硫酸（混酸）反应生成硝基苯，该反应属于____取代反应（填 亲电 / 亲核 / 自由基）。',
      ['亲电', '亲电取代', 'electrophilic'], '苯环 π 电子进攻硝鎓离子 NO₂⁺，经 σ-络合物（芳鎓离子）失去 H⁺ 得到硝基苯；这是经典的芳香亲电取代（EAS）。',
      '把苯的硝化当成亲核取代（被离去基取代）。'),

    // ===== carbonyl-addition =====
    single('1', 'carbonyl-addition', 'understand', 2, '下列羰基化合物与 NaHSO₃ 加成最易的是？',
      ['乙醛', '丙酮', '乙酸乙酯', 'N,N-二甲基乙酰胺'], 0,
      '羰基亲核加成活性：醛 > 酮（位阻小、烷基给电子少）；酯与酰胺的羰基与杂原子孤对共振稳定、亲核加成难（走酰基取代）。乙醛最容易。',
      '以为酯比醛更活泼（只看到 O 电负性）。', { '1': 'concept:carbonyl-addition', '2': 'concept:esterification', '3': 'concept:esterification' }),
    single('2', 'carbonyl-addition', 'apply', 2, '甲基溴化镁（CH₃MgBr）与丙酮反应后水解，主要产物是？',
      ['乙醇', '2-丙醇', '2-甲基-2-丙醇（叔丁醇）', '乙酸'], 2,
      '格氏试剂 CH₃⁻ 进攻丙酮（酮）的羰基碳，生成叔烷氧镁卤化物；水解得到叔醇：2-甲基-2-丙醇。甲醛→伯醇、其他醛→仲醇、酮→叔醇。',
      '把酮加 CH₃MgBr 也当成仲醇，或误认为生成乙醇。', { '0': 'model:ethanol', '1': 'model:ethanol', '3': 'model:ethyl-acetate' }),
    judge('3', 'carbonyl-addition', 'remember', 1, '醛酮的羰基碳为 sp³ 杂化、四面体构型；C=O 由两个 σ 键组成，碳不带正电性，不易被亲核试剂进攻。',
      false, '羰基碳 sp²、平面三角，O 电负性高使 C=O 极化（Cδ⁺）；亲核试剂进攻 π* 轨道破坏 C=O π 键，氧成负离子后再质子化。',
      '以为羰基碳是 sp³ 或四面体。'),
    fill('4', 'carbonyl-addition', 'remember', 2, '乙醛 CH₃CHO 与 HCN 发生亲核加成，主要生成的产物类型是____（填 缩醛 / 氰醇 / 酯）。',
      ['氰醇', '羟腈', 'cyanohydrin'], 'CN⁻ 亲核进攻醛羰基，氧负离子质子化，生成 α-羟基腈（氰醇/羟腈）：CH₃CH(OH)CN。',
      '把 HCN 加成的产物当成缩醛（那是醇在酸催化下的反应）。'),

    // ===== acetal =====
    single('1', 'acetal', 'apply', 2, '乙醛与过量甲醇在干燥 HCl 气体催化下反应，主要有机产物是？',
      ['乙醛缩二甲醇（二甲基缩醛）', '1-甲氧基乙醇（半缩醛）', '乙醇', '甲酸甲酯'], 0,
      '醛 + 2 分子醇在无水酸催化下生成缩醛（醛缩二甲醇，CH₃CH(OMe)₂）+ H₂O；半缩醛是中间体但不稳定，会继续反应。',
      '只停在半缩醛，或把缩醛与酯混淆。', { '1': 'concept:acetal', '2': 'model:ethanol', '3': 'concept:esterification' }),
    single('2', 'acetal', 'understand', 2, '在有机合成中，缩醛保护羰基的主要优势是？',
      ['对碱、氧化剂和亲核试剂稳定，可在稀酸水溶液中脱保护', '对强酸稳定，可用强碱脱保护', '提高羰基的亲电性，使加成更快', '让分子永不水解'], 0,
      '缩醛相当于羰基的「保护伞」：耐碱、耐亲核试剂、耐氧化/还原；在稀酸水溶液中水解恢复醛酮。这样可以在有碱/格氏试剂的条件下保全羰基。',
      '把缩醛的稳定性说成耐酸（实际它正好在酸中水解）。', { '1': 'concept:acetal', '2': 'concept:acetal', '3': 'concept:acetal' }),
    judge('3', 'acetal', 'understand', 2, '葡萄糖在水溶液中主要以吡喃糖环状半缩醛形式存在；半缩醛不稳定，在无水酸催化下可继续与第二分子醇生成缩醛。',
      true, '糖的 C1 羰基被 C5 上的羟基分子内进攻形成六元环半缩醛（吡喃葡萄糖）；半缩醛在酸催化下可进一步成缩醛（糖苷）。',
      '以为糖都是开链醛式，忽略环状半缩醛。'),
    fill('4', 'acetal', 'apply', 2, '乙醛缩二甲醇在稀盐酸水溶液中水解，生成乙醛和____（填 2 个字）。',
      ['甲醇', 'methanol', 'ch3oh'], '缩醛在稀酸水溶液中水解：乙醛缩二甲醇 + H₂O → 乙醛 + 2 甲醇。',
      '以为缩醛水解生成甲酸或甲醚。'),

    // ===== enolate =====
    single('1', 'enolate', 'remember', 2, '丙酮 α-H 的 pKa 约为？',
      ['5', '10', '20', '50'], 2,
      '丙酮 α-CH₃ 的 pKa≈19.3：去质子化后生成的烯醇负离子可将负电荷共振到电负性更大的氧上而稳定，所以比普通烷基氢（≈50）酸性强很多，但仍弱于醇（≈16）。',
      '把羰基 α-H 的 pKa 误以为像羧酸一样 5 左右。', { '0': 'concept:acidity', '1': 'model:benzene', '3': 'concept:acidity' }),
    single('2', 'enolate', 'apply', 3, '丙酮与氯气在 NaOH 水溶液中反应（卤仿反应），主要有机产物是？',
      ['三氯甲烷（氯仿）和乙酸钠', '2-氯丙烷', '丙酮肟', '乙酸乙酯'], 0,
      '甲基酮 RCOCH₃ 在碱中与 X₂ 反应：α-甲基被连续三卤代 → CX₃COCH₃ → 碱水解断裂生成 CX₃H（卤仿）和 RCOO⁻。丙酮 → CHCl₃ + CH₃COONa。',
      '以为只发生单卤代，或把卤仿反应与酯化混淆。', { '1': 'concept:enolate', '2': 'concept:enolate', '3': 'concept:esterification' }),
    judge('3', 'enolate', 'understand', 2, '酮-烯醇互变异构是质子转移并伴随 C=O π 键与 C—H 键的交换，属于真实的结构平衡，而不是共振式。',
      true, '互变异构涉及氢原子在 α-碳与羰基氧之间的转移（形成 C=C—OH 的烯醇），平衡常数通常很小（丙酮烯醇式约 10⁻⁶），但反应可被酸碱催化。',
      '把互变异构当成共振（原子核位置是否改变是根本判据）。'),
    fill('4', 'enolate', 'understand', 2, '丙酮的烯醇负离子带负电荷离域在氧和 α-碳上，其亲核反应主要发生在____碳上（填 α / β / 羰基）。',
      ['α', 'alpha', '阿尔法', 'α-碳', 'α碳'], '烯醇负离子的两个共振式：负电荷主要在电负性大的氧上，但前沿电子密度（HOMO）在 α-碳，亲核取代/加成主要发生在 α-碳。',
      '看到负电荷在 O 上就以为亲核也在 O（O 亲核会得烯醇醚，但 C-亲核对成键更常见）。'),

    // ===== aldol =====
    single('1', 'aldol', 'remember', 2, '两分子乙醛在稀 NaOH 作用下羟醛缩合的产物是？',
      ['3-羟基丁醛（β-羟基丁醛）', '丁醛', '2-丁酮', '乙酸乙酯'], 0,
      '烯醇负离子（来自一分子乙醛的 α-碳）进攻另一分子乙醛的羰基，得到 β-羟基醛：CH₃CH(OH)CH₂CHO（3-羟基丁醛）。',
      '以为缩合直接脱水成烯醛（那是羟醛缩合的脱水后续步骤），或把碳数算错。', { '1': 'concept:aldol', '2': 'concept:aldol', '3': 'concept:esterification' }),
    single('2', 'aldol', 'understand', 2, 'β-羟基醛/酮的羟醛加合物在加热（或酸/碱催化）下容易进一步脱水，产物是？',
      ['α,β-不饱和醛/酮', '饱和羧酸', '缩醛', '环氧化物'], 0,
      '脱水生成 C=C—C=O 共轭体系（如巴豆醛），共轭使产物稳定，且加热/酸碱催化都可促进，方向上有利。',
      '把脱水产物当成饱和醇或羧酸。', { '1': 'concept:esterification', '2': 'concept:acetal', '3': 'concept:aldol' }),
    judge('3', 'aldol', 'apply', 3, '苯甲醛自身带有 α-H，因此在稀 NaOH 中可以独立发生羟醛自缩合生成 3-羟基-2-苯基丙醛。',
      false, '无 α-H 的醛只能作亲电受体；丙酮的 α-碳作亲核烯醇负离子进攻 → β-羟基酮后脱水 → 共轭烯酮 PhCH=CHCOCH₃。',
      '以为苯甲醛也能生成烯醇负离子。'),
    fill('4', 'aldol', 'understand', 2, '羟醛缩合的第一步是碱夺取羰基化合物的 α-H，生成____负离子。',
      ['烯醇', '烯醇负', '烯醇负离子', 'enolate', 'enolate 离子'], '碱（OH⁻/RO⁻）夺取 α-H 生成烯醇负离子（enolate），它是亲核试剂，进攻另一分子羰基。',
      '以为第一步是亲核进攻羰基（那是后续步骤）。'),

    // ===== organometallic =====
    single('1', 'organometallic', 'remember', 1, '下列哪组条件最适合由溴乙烷制备乙基溴化镁（格氏试剂）？',
      ['溴乙烷 + 镁粉在无水乙醚中', '溴乙烷 + 镁粉在水溶液中', '溴乙烷 + NaOH 水溶液', '乙醇与 MgBr₂ 在乙醚中'], 0,
      '格氏试剂制备需无水、无质子溶剂（干燥乙醚或 THF）与镁屑；水/醇/酸会立即质子化格氏试剂生成烃。',
      '忽略「无水」条件，或误以为醇和 MgBr₂ 就能生成格氏试剂。', { '1': 'concept:organometallic', '2': 'concept:organometallic', '3': 'concept:organometallic' }),
    single('2', 'organometallic', 'remember', 2, '乙基溴化镁（C₂H₅MgBr）与过量水反应的有机产物是？',
      ['乙烷', '乙醇', '乙烯', '乙炔'], 0,
      'C₂H₅MgBr 是强碱：C₂H₅⁻ + H₂O → C₂H₆（乙烷）+ Mg(OH)Br。这就是为什么格氏反应必须在无水条件下进行。',
      '以为水解生成乙醇（那是酯/卤代烃的水解）。', { '1': 'model:ethanol', '2': 'concept:elimination', '3': 'concept:elimination' }),
    judge('3', 'organometallic', 'understand', 2, '格氏试剂（RMgX）中 C—Mg 键的电子对偏向 Mg（Cδ⁺—Mgδ⁻），因此有机基团是亲电试剂。',
      false, 'C 电负性（2.55）> Mg（1.31），电子偏向碳；碳负离子等价物可进攻醛酮羰基、CO₂、腈等，也会与水/醇/酸的质子反应。',
      '以为格氏试剂是亲电试剂。'),
    fill('4', 'organometallic', 'apply', 2, '丙酮与 CH₃MgBr 加成后水解，生成的醇属于____醇（填 伯 / 仲 / 叔）。',
      ['叔', '叔醇', '三级', 'tertiary', '3'], '酮与格氏试剂加成 → 叔醇；甲醛 → 伯醇；其他醛 → 仲醇。丙酮 + CH₃MgBr → (CH₃)₃COH（叔丁醇）。',
      '把酮的产物当成仲醇。'),

    // ===== radical =====
    single('1', 'radical', 'apply', 2, '丙烷在光照下与 Br₂ 反应，主要的一溴代产物是？',
      ['1-溴丙烷', '2-溴丙烷', '1,2-二溴丙烷', '三溴甲烷'], 1,
      '自由基溴代选择性高：Br· 夺氢的过渡态更接近碳自由基，更反映 2° 自由基比 1° 稳定，因此主要得到 2-溴丙烷（以及少量 1-溴丙烷）。',
      '以为溴代和氯代一样没有选择性，或把主产物记成 1-溴丙烷。', { '0': 'concept:radical', '2': 'concept:radical', '3': 'concept:radical' }),
    single('2', 'radical', 'remember', 2, '下列自由基中最稳定的是？',
      ['CH₃·', 'CH₃CH₂·', '(CH₃)₃C·', 'H·'], 2,
      '自由基稳定性：3° > 2° > 1° > 甲基 > H·，烷基通过超共轭/诱导稳定单电子；(CH₃)₃C· 是叔自由基最稳定。苄基/烯丙基因共振更稳定。',
      '把自由基稳定性顺序与碳正离子相反，或认为 H· 最稳定。', { '0': 'concept:radical', '1': 'concept:radical', '3': 'concept:radical' }),
    judge('3', 'radical', 'understand', 2, '甲烷与氯气在光照下的自由基取代包括链引发（Cl₂ 光解）、链增长（Cl· 夺 H 生成 CH₃·，CH₃· 再夺 Cl 生成 CH₃Cl）和链终止。',
      true, '链引发：Cl₂ → 2Cl·（光照）；链增长：Cl· + CH₄ → HCl + CH₃·（慢、决速），CH₃· + Cl₂ → CH₃Cl + Cl·；链终止：自由基相互结合。',
      '漏掉链增长里「夺氢」这步的细节，或认为反应是离子型。'),
    fill('4', 'radical', 'remember', 1, '甲烷与氯气在光照下的取代反应属于____反应（填 亲电 / 亲核 / 自由基）。',
      ['自由基', '自由基取代', 'free radical', 'radical'], '光照使 Cl₂ 均裂产生氯自由基，反应按自由基链机理进行。',
      '没注意光照条件，误判成亲电取代。'),

    // ===== esterification =====
    single('1', 'esterification', 'understand', 2, '下列化合物与乙醇反应生成酯最快的是？',
      ['乙酰胺 CH₃CONH₂', '乙酸乙酯 CH₃COOEt', '乙酸 CH₃COOH', '乙酰氯 CH₃COCl'], 3,
      '亲核酰基取代活性：酰氯 > 酸酐 > 酯 > 酰胺。酰氯的羰基亲电性最强（Cl⁻ 是极好的离去基团，共振给电子弱），与醇反应迅速放热生成酯 + HCl。',
      '把酰胺当最活泼（实际酰胺共振稳定最强、最不活泼）。', { '0': 'concept:esterification', '1': 'concept:esterification', '2': 'concept:esterification' }),
    single('2', 'esterification', 'remember', 2, '羧酸与 SOCl₂ 反应的主要产物是？',
      ['酰氯 RCOCl + SO₂ + HCl', '酯 + H₂O', '醇 + CO₂', '酰胺 + HCl'], 0,
      'SOCl₂ 把羧酸转化为酰氯：RCOOH + SOCl₂ → RCOCl + SO₂↑ + HCl↑；副产物是气体，易离开体系，适合制备酰氯。',
      '把 SOCl₂ 当成脱水剂生成酸酐，或以为生成酯。', { '1': 'concept:esterification', '2': 'concept:esterification', '3': 'concept:esterification' }),
    judge('3', 'esterification', 'understand', 2, 'Fischer 酯化（羧酸 + 醇，酸催化）是可逆反应；使用过量醇或移除生成的水可提高酯的产率。',
      true, 'Fischer 酯化经四面体中间体、水消除得到酯；平衡常数不大，常用过量醇或分水装置把平衡推向产物；酸催化可逆，碱水解（皂化）则不可逆。',
      '以为酯化一反应到底，不需要控制平衡。'),
    fill('4', 'esterification', 'apply', 2, '乙酸乙酯在 NaOH 水溶液中加热水解（皂化），生成的有机产物是乙酸钠和____。',
      ['乙醇', '酒精', 'ethanol', 'etoh'], '酯的碱性水解：CH₃COOEt + NaOH → CH₃COONa + EtOH；羧酸根负离子稳定了乙酰基端，使水解不可逆。',
      '以为皂化生成乙酸（酸性水解才生成乙酸）。'),

    // ===== synthesis =====
    single('1', 'synthesis', 'apply', 3, '以乙醛为唯一碳源合成 2-丁烯醛（巴豆醛，CH₃CH=CHCHO），最直接合理的路线是？',
      ['两分子乙醛经羟醛缩合，再加热脱水', '乙醇在浓硫酸中分子内脱水', '乙炔选择性水合', '乙酸乙酯与乙醇在酸催化下反应'], 0,
      '两分子乙醛羟醛缩合得到 3-羟基丁醛，加热/酸催化脱水生成 α,β-不饱和醛——巴豆醛。这是最直接的碳链增长（C2→C4）+ 成烯方法。',
      '没想到羟醛缩合能增长碳链，或不识别巴豆醛的 α,β-不饱和结构。', { '1': 'concept:elimination', '2': 'concept:enolate', '3': 'concept:esterification' }),
    single('2', 'synthesis', 'understand', 2, '欲在分子中保留酮羰基的同时，用格氏试剂对另一个位点做功或使用强亲核试剂，通常先如何保护酮羰基？',
      ['与乙二醇在酸催化下生成环状缩醛（缩酮）', '加入稀 HCl', '用 NaBH₄ 还原为醇', '用 NaOH 水溶液处理'], 0,
      '酮/醛与乙二醇在酸催化下生成 1,3-二氧戊环类缩酮（缩醛保护），耐碱、耐格氏试剂；反应结束后用稀酸水解脱除恢复羰基。',
      '用还原剂把酮还原（破坏了要保留的羰基），或忽略保护基步骤。', { '1': 'concept:acetal', '2': 'concept:acetal', '3': 'concept:acetal' }),
    judge('3', 'synthesis', 'apply', 3, '噻唑盐（N-杂环卡宾前体）催化的安息香缩合把醛的酰基碳由亲电变为亲核（umpolung），相当于「酰基负离子等当物」。',
      true, '安息香缩合中，苯甲醛的羰基碳正常是亲电（δ+）；NHC 加成为 Breslow 中间体后发生极性反转（umpolung），使该碳成为亲核的酰基负离子等当物进攻另一分子苯甲醛。',
      '把安息香缩合简单当成普通羟醛缩合；忽视「极性反转」的概念。'),
    fill('4', 'synthesis', 'understand', 2, '乙醛与乙二醇在酸催化下生成环状缩醛；要脱除这个保护基，需要加入____（填 酸 / 碱）并在水存在下水解。',
      ['酸', '酸性', '稀酸', '酸催化', 'hcl', '盐酸', '稀盐酸'], '缩醛耐碱、耐亲核，但遇酸水解。标准脱保护：稀酸（如 1 M HCl/THF 或 H₃O⁺）水解恢复醛。',
      '以为缩醛可用碱脱保护（它正是耐碱的，碱保护醛的常用策略）。')
  ];

  // 选项均衡后处理：40 道单选按出现顺序轮转正确项至 A/B/C/D 各 10 次（避免「正确答案偏向 A」的猜测规律）；
  // 同时把 wrongLinks 的键同步从旧选项序号映射到新选项序号，保持错因链接指向原干扰项语义。
  (function balanceOptions() {
    var singleIdx = 0;
    QUESTIONS.forEach(function (q) {
      if (q.type !== 'single') return;
      var target = singleIdx % 4;
      singleIdx++;
      var n = q.options.length;
      var shift = ((target - q.answer) % n + n) % n; // 新选项 new[j] = old[(j - shift + n) % n]
      var oldOptions = q.options.slice(), oldWL = q.wrongLinks || {};
      var newOptions = [], newWL = {};
      for (var j = 0; j < n; j++) {
        var from = ((j - shift) % n + n) % n;
        newOptions.push(oldOptions[from]);
        if (Object.prototype.hasOwnProperty.call(oldWL, String(from))) newWL[j] = oldWL[String(from)];
      }
      q.options = newOptions;
      q.wrongLinks = newWL;
      q.optionRotation = shift;
      q.answer = target;
    });
  })();

  // 校验题库结构（构建质量门禁用）→ 返回问题列表
  function validate() {
    var errs = [], seen = {}, seenIds = {};
    var conceptIds = {};
    CONCEPTS.forEach(function (c) { if (conceptIds[c.id]) errs.push('重复概念 ID: ' + c.id); conceptIds[c.id] = c; if (!c.label || !c.terms || !c.terms.length) errs.push('概念缺少 label/terms: ' + c.id); });
    var counts = {}; var perConceptStem = {};
    QUESTIONS.forEach(function (q) {
      if (!conceptIds[q.conceptId]) errs.push('题目引用未知概念: ' + q.id + ' → ' + q.conceptId);
      if (seenIds[q.id]) errs.push('重复题号: ' + q.id); seenIds[q.id] = 1;
      counts[q.conceptId] = (counts[q.conceptId] || 0) + 1;
      if (['single', 'judge', 'fill'].indexOf(q.type) < 0) errs.push('题型非法: ' + q.id);
      if (['remember', 'understand', 'apply'].indexOf(q.level) < 0) errs.push('认知层级非法: ' + q.id);
      if (!(q.difficulty >= 1 && q.difficulty <= 3)) errs.push('难度越界: ' + q.id);
      if (!q.explanation || q.explanation.length < 12) errs.push('解析过短: ' + q.id);
      if (!q.misconception) errs.push('缺少常见误解: ' + q.id);
      if (q.type === 'single') {
        if (!Array.isArray(q.options) || q.options.length !== 4) errs.push('单选项数≠4: ' + q.id);
        if (!(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < 4)) errs.push('单选答案索引非法: ' + q.id);
        if (new Set(q.options).size !== q.options.length) errs.push('单选选项重复: ' + q.id);
        for (var wk in (q.wrongLinks || {})) { if (Number(wk) === q.answer) errs.push('错因映射指向正确项: ' + q.id); if (!/^(model|concept):[A-Za-z0-9_-]+$/.test(q.wrongLinks[wk])) errs.push('wrongLinks 格式非法: ' + q.id); }
      }
      if (q.type === 'judge' && typeof q.answer !== 'boolean') errs.push('判断题答案非布尔: ' + q.id);
      if (q.type === 'fill' && (!Array.isArray(q.answers) || !q.answers.length)) errs.push('填空题缺少答案: ' + q.id);
      if (q.reviewStatus !== REVIEW_STATUS || q.humanReviewed !== false) errs.push('审核状态标注异常: ' + q.id);
      var key = q.conceptId + '|' + q.stem.replace(/\s+/g, '');
      if (perConceptStem[key]) errs.push('同概念题面重复: ' + q.id); perConceptStem[key] = 1;
    });
    Object.keys(conceptIds).forEach(function (cid) {
      if ((counts[cid] || 0) < 4) errs.push('概念题量不足 4: ' + cid + ' 仅 ' + (counts[cid] || 0));
    });
    return errs;
  }

  function getConcept(id) { for (var i = 0; i < CONCEPTS.length; i++) if (CONCEPTS[i].id === id) return CONCEPTS[i]; return null; }
  function questionById(id) { for (var i = 0; i < QUESTIONS.length; i++) if (QUESTIONS[i].id === id) return QUESTIONS[i]; return null; }
  function questionsForConcept(cid) { return QUESTIONS.filter(function (q) { return q.conceptId === cid; }); }
  function questionsByLevel(cid, level) { return questionsForConcept(cid).filter(function (q) { return q.level === level; }); }

  // 规范化填空答案：全角→半角、下标数字→普通、去首尾空白/标点、小写
  function normFill(s) {
    return String(s == null ? '' : s).trim().toLowerCase()
      .replace(/[₀₁₂₃₄₅₆₇₈₉]/g, function (c) { return '₀₁₂₃₄₅₆₇₈₉'.indexOf(c) + ''; })
      .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, function (c) { return '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c) + ''; })
      .replace(/[０-９Ａ-Ｚａ-ｚ]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); })
      .replace(/\s+/g, '').replace(/[。．.，,；;]+$/g, '');
  }
  function checkAnswer(q, given) {
    if (!q) return false;
    if (q.type === 'single') return Number(given) === q.answer;
    if (q.type === 'judge') return (given === true || given === 'true') === q.answer;
    if (q.type === 'fill') { var n = normFill(given); return !!n && (q.answers || []).some(function (a) { return normFill(a) === n; }); }
    return false;
  }
  function answerText(q) {
    if (q.type === 'single') return 'ABCD'[q.answer] + '. ' + q.options[q.answer];
    if (q.type === 'judge') return q.answer ? '正确' : '错误';
    return (q.answers || [])[0] || '';
  }
  function wrongLinkTarget(q, given) {
    if (!q || q.type !== 'single') return null;
    var v = (q.wrongLinks || {})[String(given)];
    if (!v) return null;
    var m = /^(model|concept):(.+)$/.exec(v);
    return m ? { kind: m[1], id: m[2] } : null;
  }

  // 概念 ↔ 页面：按标题/小节/正文命中打分，返回最相关至多 limit 个概念（命中太弱返回空 → 低置信页不强配）
  function scoreConceptOnPage(concept, page) {
    var title = String(page.title || '').toLowerCase(), sec = String(page.section || '').toLowerCase(), txt = String(page.txt || '').toLowerCase();
    var score = 0;
    for (var i = 0; i < concept.terms.length; i++) {
      var term = String(concept.terms[i]).toLowerCase(); if (!term) continue;
      if (title.indexOf(term) >= 0) score += 6;
      if (sec.indexOf(term) >= 0) score += 3;
      var pos = -1, cnt = 0;
      while ((pos = txt.indexOf(term, pos + 1)) >= 0 && cnt < 4) cnt++;
      score += cnt * 1.2;
    }
    return score;
  }
  function conceptsForPage(page, limit) {
    if (!page) return [];
    var list = [];
    for (var i = 0; i < CONCEPTS.length; i++) {
      var s = scoreConceptOnPage(CONCEPTS[i], page);
      if (s >= 1.2) list.push({ concept: CONCEPTS[i], score: s });
    }
    list.sort(function (a, b) { return b.score - a.score; });
    return list.slice(0, limit || 2).map(function (x) { return x.concept.id; });
  }
  // 概念锚点：在页面列表中找到首处命中该概念的页（优先 title 命中）
  function anchorOf(conceptId, pages) {
    var c = getConcept(conceptId); if (!c || !pages) return -1;
    if (c.anchorPage != null && c.anchorPage >= 0 && c.anchorPage < pages.length) return c.anchorPage;
    var best = -1, bestScore = 0;
    for (var i = 0; i < pages.length; i++) {
      var p = pages[i]; if (!p || /^(封面|目录|索引|版权|致谢)/.test(String(p.title || '') + String(p.chapter || ''))) continue;
      var s = scoreConceptOnPage(c, p);
      if (s > bestScore) { bestScore = s; best = i; }
    }
    return best;
  }
  var counts = {}; QUESTIONS.forEach(function (q) { counts[q.conceptId] = (counts[q.conceptId] || 0) + 1; });

  return {
    VERSION: VERSION, REVIEW_STATUS: REVIEW_STATUS, CONCEPTS: CONCEPTS, QUESTIONS: QUESTIONS, COUNTS: counts,
    validate: validate, getConcept: getConcept, questionById: questionById, questionsForConcept: questionsForConcept, questionsByLevel: questionsByLevel,
    normFill: normFill, checkAnswer: checkAnswer, answerText: answerText, wrongLinkTarget: wrongLinkTarget,
    scoreConceptOnPage: scoreConceptOnPage, conceptsForPage: conceptsForPage, anchorOf: anchorOf
  };
});

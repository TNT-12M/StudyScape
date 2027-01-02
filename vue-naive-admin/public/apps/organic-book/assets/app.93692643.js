
/* ===== src/data.js ===== */
/* ============================================================
 * 学补 · 3D 立体书 —— 可编辑课程内容
 * 改章节：pages / chapters；换模型：models + src/chem.js；
 * 改习题：quizzes；改知识串联：graph；改蛋仔任务：egg。
 * 坐标约定：page 为 0 基页码；模型与习题均按 id 关联。
 * ============================================================ */
(function (root) {
  var X = (root.Xuebu = root.Xuebu || {});

  var models = {
    s8: {
      id: 's8', type: 'molecule', builder: 's8', page: 0,
      name: 'S₈', cn: '环八硫', formula: 'S₈', color: '#e6a532',
      tagline: '皇冠形 · 非极性分子晶体',
      summary: '8 个硫原子首尾相连，形成一个褶皱的八元环。每个硫原子与相邻的两个硫原子成键，分子像一个立体的皇冠。',
      metrics: [
        { label: 'S—S 键长', value: '205 pm', note: '约 2.05 Å' },
        { label: 'S—S—S 键角', value: '≈108°', note: '略小于四面体角' },
        { label: '环内二面角', value: '≈98°', note: '褶皱皇冠构象' }
      ],
      keywords: ['S₈', '皇冠形', '八元环', 'S—S 单键', '非极性'],
      principle: 'S₈ 是分子晶体：分子之间靠较弱的范德华力结合，因此熔点不高（约 115 ℃）、质脆、难溶于水而易溶于 CS₂。加热时环状分子会被破坏，重新组合成链状分子。'
    },
    so2: {
      id: 'so2', type: 'molecule', builder: 'so2', page: 1,
      name: 'SO₂', cn: '二氧化硫', formula: 'SO₂', color: '#e8613c',
      tagline: '折线形（V 形）· 极性分子',
      summary: '硫原子位于中心，两个氧原子位于两侧，键角约 119.5°。硫原子上的一对孤对电子使分子呈折线形，正负电荷中心不重合。',
      metrics: [
        { label: 'S=O 键长', value: '143 pm', note: '约 1.43 Å' },
        { label: 'O—S—O 键角', value: '119.5°', note: '接近 120°' },
        { label: '分子构型', value: '折线形', note: 'V 形 · 极性' }
      ],
      keywords: ['SO₂', '折线形', 'V 形', '极性', 'S—O 键', '孤对电子'],
      principle: 'SO₂ 易溶于水生成亚硫酸；S 为 +4 价，既有氧化性又有还原性。它能漂白品红溶液，工业烟气中的 SO₂ 常用碱性浆液吸收。'
    },
    nh3: {
      id: 'nh3', type: 'molecule', builder: 'nh3', page: 2,
      name: 'NH₃', cn: '氨', formula: 'NH₃', color: '#4f8ee8',
      tagline: '三角锥形 · 极性分子',
      summary: '氮原子采取 sp³ 杂化，其中一对孤对电子占据一个杂化轨道，使三个 N—H 键像三角锥的三条棱一样伸展。',
      metrics: [
        { label: 'N—H 键长', value: '101 pm', note: '约 1.01 Å' },
        { label: 'H—N—H 键角', value: '≈107°', note: '略小于 109.5°' },
        { label: '中心 N 杂化', value: 'sp³', note: '含 1 对孤对电子' }
      ],
      keywords: ['NH₃', '三角锥形', '孤对电子', 'sp³ 杂化', '107°', '氢键'],
      principle: '孤对电子使 NH₃ 成为路易斯碱，能接受 H⁺ 生成 NH₄⁺。N—H 键的极性与孤对电子使氨分子之间形成氢键，所以氨极易溶于水，水溶液显弱碱性。'
    },
    c2h4: {
      id: 'c2h4', type: 'molecule', builder: 'c2h4', page: 3,
      name: 'C₂H₄', cn: '乙烯', formula: 'C₂H₄', color: '#2fa78f',
      tagline: '平面结构 · 含 C=C 双键',
      summary: '两个碳原子以双键相连，所有六个原子处于同一平面。碳原子采取 sp² 杂化，未参与杂化的 p 轨道肩并肩重叠形成 π 键。',
      metrics: [
        { label: 'C=C 键长', value: '134 pm', note: '约 1.34 Å' },
        { label: 'C—H 键长', value: '108 pm', note: '约 1.08 Å' },
        { label: 'H—C—H 键角', value: '≈117°', note: 'H—C=C 约 121°' }
      ],
      keywords: ['C₂H₄', '同一平面', '双键', 'sp² 杂化', 'π 键', '加成反应', '聚乙烯'],
      principle: 'π 键的电子云分布在双键平面的上下两侧，较易断裂，因此乙烯容易发生加成反应和加聚反应。乙烯水化可制乙醇，聚合则得到聚乙烯。'
    },
    ethanol: {
      id: 'ethanol', type: 'molecule', builder: 'ethanol', page: 4,
      name: 'C₂H₅OH', cn: '乙醇', formula: 'C₂H₆O', color: '#b16bd8',
      tagline: '含羟基 —OH · 氢键供体',
      summary: '乙烷分子中的一个氢原子被羟基取代即得到乙醇。羟基中的 O—H 键极性强，使乙醇分子之间以及乙醇与水分子之间都能形成氢键。',
      metrics: [
        { label: 'C—C 键长', value: '153 pm', note: '约 1.53 Å' },
        { label: 'C—O 键长', value: '143 pm', note: '约 1.43 Å' },
        { label: 'O—H 键长', value: '96 pm', note: '约 0.96 Å' }
      ],
      keywords: ['乙醇', '羟基', '氢键', '互溶', '酯化反应', '乙酸乙酯'],
      principle: '羟基是乙醇的官能团：O—H 键可断裂表现弱酸性，C—O 键可在酯化反应中断裂。乙醇可被氧化为乙醛、乙酸，也可在浓硫酸催化下与乙酸发生酯化反应。'
    },
    'ethyl-acetate': {
      id: 'ethyl-acetate', type: 'molecule', builder: 'ethyl-acetate', page: 5,
      name: 'CH₃COOCH₂CH₃', cn: '乙酸乙酯', formula: 'C₄H₈O₂', color: '#e0799a',
      tagline: '含酯基 —COO— · 低级酯',
      summary: '乙酸乙酯由乙酰基与乙氧基通过酯基相连。酯基中的羰基碳采取 sp² 杂化，C=O 与 C—O 键长介于相应单、双键之间。',
      metrics: [
        { label: 'C=O 键长', value: '121 pm', note: '约 1.21 Å' },
        { label: 'C—O 键长', value: '136 pm', note: '酯基单键，约 1.36 Å' },
        { label: 'C—C 键长', value: '153 pm', note: '乙基骨架' }
      ],
      keywords: ['乙酸乙酯', '酯基', 'C=O 键长', '酯化反应', '饱和碳酸钠溶液', '分层'],
      principle: '低级酯通常是无色、有芳香气味的液体，难溶于水，密度比水小，易溶于有机溶剂。酯化反应可逆，浓硫酸起催化与吸水作用；饱和 Na₂CO₃ 溶液用于吸收乙酸、溶解乙醇并降低酯的溶解度。'
    },
    galvanic: {
      id: 'galvanic', type: 'apparatus', builder: 'galvanic', page: 6, ringRadius: 0.78,
      name: 'Galvanic Cell', cn: '锌铜原电池', formula: 'Zn | H₂SO₄ | Cu', color: '#e6a532',
      tagline: '化学能 → 电能 · 闭合回路',
      summary: '锌片与铜片插入稀硫酸，用导线经开关和电流表连接。闭合开关后，较活泼的锌失去电子，电子沿导线流向铜，氢离子在铜表面得电子生成氢气。',
      equation: '负极：Zn − 2e⁻ = Zn²⁺　　正极：2H⁺ + 2e⁻ = H₂↑　　总反应：Zn + 2H⁺ = Zn²⁺ + H₂↑',
      metrics: [
        { label: '负极材料', value: 'Zn', note: '氧化反应 · 失电子' },
        { label: '正极材料', value: 'Cu', note: '还原反应 · H⁺ 得电子' },
        { label: '电子流向', value: 'Zn → Cu', note: '经外电路 · 与电流反向' }
      ],
      keywords: ['原电池', '化学能', '负极', '氧化反应', '还原反应', '闭合回路', '化学电源'],
      principle: '原电池的本质是自发的氧化还原反应分开进行：还原剂在负极失电子，氧化剂在正极得电子，电子经外电路定向移动形成电流。内电路中离子定向迁移，保持溶液电中性。',
      components: [
        { id: 'zinc', name: '锌片 Zn', role: '负极', desc: '锌比铜活泼，失去电子被氧化：Zn − 2e⁻ = Zn²⁺。锌片逐渐溶解。' },
        { id: 'copper', name: '铜片 Cu', role: '正极', desc: '铜作导体不参与反应，溶液中的 H⁺ 在其表面得电子：2H⁺ + 2e⁻ = H₂↑，可观看到气泡。' },
        { id: 'electrolyte', name: '稀硫酸', role: '电解质溶液', desc: '提供自由移动的 H⁺ 和 SO₄²⁻，使内电路导通；阳离子向正极迁移，阴离子向负极迁移。' },
        { id: 'wire', name: '导线', role: '外电路', desc: '连接锌片、电流表、开关和铜片，电子从锌经导线流向铜，电流方向相反。' },
        { id: 'meter', name: '电流表', role: '检测电流', desc: '闭合开关后指针发生偏转，证明回路中有电流通过，化学能转化为电能。' },
        { id: 'switch', name: '开关', role: '控制回路', desc: '断开时外电路不闭合，电子不流动；闭合后形成闭合回路，电流表偏转、铜片表面产生气泡。点击开关可直接切换。' }
      ]
    },
    distillation: {
      id: 'distillation', type: 'apparatus', builder: 'distillation', page: 7, ringRadius: 0.86,
      name: 'Distillation', cn: '蒸馏装置', formula: '沸点差 · 汽化 → 冷凝', color: '#3d8bd9',
      tagline: '按沸点差异分离液体混合物',
      summary: '圆底烧瓶中的液体受热汽化，蒸气进入冷凝管被冷却水冷凝，再沿接收管流入锥形瓶。沸点较低的组分先被蒸出，从而实现分离或提纯。',
      equation: '汽化（吸热）→ 冷凝（放热）；温度计水银球与支管口下沿齐平',
      metrics: [
        { label: '温度计位置', value: '支管口', note: '测量馏出蒸气温度' },
        { label: '冷却水流向', value: '下进上出', note: '逆流冷却 · 效果好' },
        { label: '分离依据', value: '沸点差', note: '各组分沸点不同' }
      ],
      keywords: ['蒸馏', '沸点', '蒸馏烧瓶', '温度计', '冷凝管', '接收瓶'],
      principle: '蒸馏适用于分离沸点相差较大的液体混合物或除去难挥发性杂质。加热时低沸点组分先汽化；冷凝管使蒸气液化并流入接收瓶。若加热易分解或沸点过高，可改用减压蒸馏。',
      components: [
        { id: 'flask', name: '圆底烧瓶', role: '汽化', desc: '盛放待分离的液体混合物。加热后沸点较低的组分先汽化，蒸气进入蒸馏头。' },
        { id: 'thermometer', name: '温度计', role: '测温', desc: '水银球与支管口下沿齐平，测量的是馏出蒸气的温度，而不是液体的温度。' },
        { id: 'condenser', name: '直形冷凝管', role: '冷凝', desc: '蒸气在内管流动，冷却水在外套管中下口进、上口出，逆流冷凝效果更好。' },
        { id: 'receiver', name: '接收瓶', role: '收集馏分', desc: '收集冷凝后的液体。沸点较低的馏分先进入接收瓶；若要分离多个馏分，可更换接收瓶。' },
        { id: 'lamp', name: '酒精灯', role: '热源', desc: '为汽化提供热量。加热时先均匀预热，再固定加热；点击酒精灯可点燃或熄灭。' },
        { id: 'stand', name: '铁架台', role: '固定支撑', desc: '固定烧瓶和冷凝管，使装置稳定、整齐。冷凝管应与烧瓶支管保持适当的倾斜角度。' }
      ]
    },
    titration: {
      id: 'titration', type: 'apparatus', builder: 'titration', page: 8, ringRadius: 0.7,
      name: 'Titration', cn: '酸碱滴定装置', formula: 'NaOH → HCl', color: '#e8679b',
      tagline: '已知浓度标准液 · 测定待测液浓度',
      summary: '把已知浓度的 NaOH 标准溶液装入滴定管，逐滴加入盛有待测盐酸和酚酞的锥形瓶。当溶液由无色变为浅红色且半分钟不褪色时达到滴定终点。',
      equation: 'H⁺ + OH⁻ = H₂O　　c(HCl) = c(NaOH) × V(NaOH) ÷ V(HCl)',
      metrics: [
        { label: '标准溶液', value: '0.1000 mol/L', note: 'NaOH 溶液' },
        { label: '待测溶液', value: '20.00 mL', note: '盐酸（含酚酞）' },
        { label: '终点现象', value: '浅红色', note: '半分钟内不褪色' }
      ],
      keywords: ['中和滴定', '标准溶液', '滴定管', '锥形瓶', '酚酞', '浓度'],
      principle: '中和滴定的关键是准确测量消耗标准溶液的体积。滴定管需用标准溶液润洗并排尽气泡；接近终点时逐滴加入并边滴边振荡。强碱滴定强酸常用酚酞，终点由无色变为浅红色。',
      components: [
        { id: 'burette', name: '滴定管', role: '精密量取', desc: '盛放已知浓度的 NaOH 标准溶液。使用前需检漏、用标准液润洗并排尽尖嘴处的气泡。' },
        { id: 'stopcock', name: '旋塞', role: '控制流速', desc: '旋转旋塞控制标准溶液逐滴流下。接近终点时应逐滴甚至半滴加入，避免过量。点击旋塞可开始或暂停滴定。' },
        { id: 'flask', name: '锥形瓶', role: '反应容器', desc: '盛放 20.00 mL 待测盐酸和酚酞指示剂。滴定时瓶口不能对着人，边滴边振荡使反应充分。' },
        { id: 'stand', name: '铁架台', role: '固定', desc: '固定滴定管，使滴定管尖嘴位于锥形瓶口正上方，便于观察液滴和颜色变化。' },
        { id: 'tile', name: '白瓷板', role: '衬托颜色', desc: '放在锥形瓶下方，便于观察溶液由无色到浅红色的微小颜色变化。' }
      ]
    }
  };

  var pages = [
    {
      id: 'p0', no: 2, chapter: '第一章', chapterTitle: '分子构型与物质性质', section: '1.1 分子构型',
      title: '皇冠形的 S₈', subtitle: 'S₈ · CROWN MOLECULE', modelId: 's8',
      lead: '硫元素在自然界中既以游离态存在于火山口附近，也以化合态存在于硫酸盐和硫化物矿石中。单质硫最常见的同素异形体是环八硫（S₈），它的分子结构决定了硫的熔点、溶解性与反应活性。',
      paragraphs: [
        { text: 'S₈ 分子由 8 个硫原子首尾相连构成一个褶皱的八元环，空间形状像一顶皇冠。每个硫原子与相邻的 2 个硫原子形成 S—S 单键，键长约 205 pm，S—S—S 键角约 108°，分子整体呈非极性。' },
        { text: 'S₈ 是分子晶体，熔点约 115 ℃，不溶于水，微溶于乙醇，易溶于二硫化碳。加热时环状分子先被破坏，硫原子重新组合成更长的链状分子，黏度先增大后减小。' }
      ],
      keywords: [
        { term: '环八硫', target: 's8' }, { term: 'S₈', target: 's8' }, { term: '八元环', target: 's8' },
        { term: '皇冠', target: 's8' }, { term: 'S—S 单键', target: 's8' }, { term: '非极性', target: 's8' },
        { term: '分子晶体', target: 's8' }
      ],
      caption: '图 1-1　S₈ 的皇冠形结构（S—S 键长约 205 pm，键角约 108°）'
    },
    {
      id: 'p1', no: 3, chapter: '第一章', chapterTitle: '分子构型与物质性质', section: '1.2 分子极性',
      title: '折线形的 SO₂', subtitle: 'SO₂ · BENT & POLAR', modelId: 'so2',
      lead: '二氧化硫是大气污染物之一，也是工业制硫酸的重要中间体。与直线形的 CO₂ 不同，SO₂ 的分子构型是折线形，因此它具有极性。',
      paragraphs: [
        { text: 'SO₂ 分子中，硫原子位于中心，两个氧原子位于两侧，S—O 键长约 143 pm，O—S—O 键角约 119.5°。硫原子还存在一对孤对电子，使分子呈 V 形并产生极性。' },
        { text: 'SO₂ 易溶于水，与水反应生成亚硫酸；它既有氧化性又有还原性，能使品红溶液褪色。工业上常用碱性吸收剂脱除烟气中的 SO₂，实现达标排放。' }
      ],
      keywords: [
        { term: 'SO₂', target: 'so2' }, { term: '折线形', target: 'so2' }, { term: 'V 形', target: 'so2' },
        { term: '极性', target: 'so2' }, { term: 'S—O 键长', target: 'so2' }, { term: '119.5°', target: 'so2' },
        { term: '孤对电子', target: 'so2' }, { term: '品红溶液褪色', target: 'so2' }
      ],
      caption: '图 1-2　SO₂ 的折线形结构（S=O 键长约 143 pm，键角约 119.5°）'
    },
    {
      id: 'p2', no: 4, chapter: '第一章', chapterTitle: '分子构型与物质性质', section: '1.3 杂化与孤对电子',
      title: '三角锥形的 NH₃', subtitle: 'NH₃ · TRIGONAL PYRAMIDAL', modelId: 'nh3',
      lead: '氨是合成硝酸、氮肥和胺类化合物的基础原料。NH₃ 分子中氮原子含有一对孤对电子，使分子呈三角锥形，并能接受质子形成铵根离子 NH₄⁺。',
      paragraphs: [
        { text: 'NH₃ 分子中，N—H 键长约 101 pm，H—N—H 键角约 107°，略小于四面体角 109.5°。氮原子采取 sp³ 杂化，四个杂化轨道中有一个被孤对电子占据。' },
        { text: '由于 N—H 键具有较强的极性且氮原子上有孤对电子，NH₃ 分子间能形成氢键，因此氨极易溶于水。氨水显弱碱性，能与酸反应生成铵盐。' }
      ],
      keywords: [
        { term: 'NH₃', target: 'nh3' }, { term: '三角锥形', target: 'nh3' }, { term: 'N—H 键长', target: 'nh3' },
        { term: '107°', target: 'nh3' }, { term: 'sp³ 杂化', target: 'nh3' }, { term: '孤对电子', target: 'nh3' },
        { term: '氢键', target: 'nh3' }, { term: '极易溶于水', target: 'nh3' }
      ],
      caption: '图 1-3　NH₃ 的三角锥形结构（N—H 键长约 101 pm，键角约 107°）'
    },
    {
      id: 'p3', no: 5, chapter: '第一章', chapterTitle: '分子构型与物质性质', section: '1.4 不饱和烃',
      title: '平面的 C₂H₄', subtitle: 'C₂H₄ · PLANAR ALKENE', modelId: 'c2h4',
      lead: '乙烯是最简单的烯烃，也是衡量一个国家石油化工发展水平的重要标志。C₂H₄ 分子中两个碳原子以双键相连，所有原子处于同一平面，这种结构使它容易发生加成和聚合反应。',
      paragraphs: [
        { text: 'C₂H₄ 分子中，C=C 键长约 134 pm，C—H 键长约 108 pm，H—C—H 键角约 117°，H—C=C 键角约 121°。碳原子采取 sp² 杂化，未参与杂化的 p 轨道肩并肩重叠形成 π 键。' },
        { text: '乙烯的 π 键较易断裂，能与溴、氢气、水等发生加成反应；工业上也可由乙烯水化制得乙醇。一定条件下，乙烯聚合生成聚乙烯，它是产量最大的通用塑料之一。' }
      ],
      keywords: [
        { term: 'C₂H₄', target: 'c2h4' }, { term: '同一平面', target: 'c2h4' }, { term: '双键', target: 'c2h4' },
        { term: 'C=C 键长', target: 'c2h4' }, { term: '134 pm', target: 'c2h4' }, { term: 'H—C—H 键角', target: 'c2h4' },
        { term: 'sp² 杂化', target: 'c2h4' }, { term: 'π 键', target: 'c2h4' }, { term: '加成反应', target: 'c2h4' },
        { term: '乙醇', target: 'ethanol' }, { term: '聚乙烯', target: 'c2h4' }
      ],
      caption: '图 1-4　C₂H₄ 的平面结构（C=C 键长约 134 pm，H—C—H 键角约 117°）'
    },
    {
      id: 'p4', no: 6, chapter: '第二章', chapterTitle: '有机合成与材料', section: '2.1 醇类',
      title: '乙醇：羟基决定性质', subtitle: 'C₂H₅OH · HYDROXYL GROUP', modelId: 'ethanol',
      lead: '乙醇（C₂H₅OH）俗称酒精，是重要的基础化工原料和清洁燃料。分子中的羟基 —OH 是决定其物理性质和化学反应的核心官能团。',
      paragraphs: [
        { text: '乙醇分子中，C—C 键长约 153 pm，C—O 键长约 143 pm，O—H 键长约 96 pm，C—O—H 键角约 108°。羟基中的氧原子电负性较大，使 O—H 键极性增强，乙醇分子间可以形成氢键。' },
        { text: '乙醇能与水以任意比例互溶，沸点约 78 ℃。乙醇可被氧化为乙醛，进而氧化为乙酸；在浓硫酸催化和加热条件下，乙酸与乙醇发生酯化反应生成乙酸乙酯。工业上乙烯催化水化也可制得乙醇。' }
      ],
      keywords: [
        { term: '乙醇', target: 'ethanol' }, { term: '羟基', target: 'ethanol' }, { term: 'O—H 键长约 96 pm', target: 'ethanol' },
        { term: '氢键', target: 'ethanol' }, { term: '互溶', target: 'ethanol' }, { term: '酯化反应', target: 'ethyl-acetate' },
        { term: '乙酸乙酯', target: 'ethyl-acetate' }, { term: '乙烯', target: 'c2h4' }
      ],
      caption: '图 2-1　乙醇的球棍模型（C—O 键长约 143 pm，O—H 键长约 96 pm）'
    },
    {
      id: 'p5', no: 7, chapter: '第二章', chapterTitle: '有机合成与材料', section: '2.2 酯化反应',
      title: '乙酸乙酯：酯基与酯化', subtitle: 'ETHYL ACETATE · ESTERIFICATION', modelId: 'ethyl-acetate',
      lead: '乙酸乙酯（CH₃COOCH₂CH₃）是一种常见的酯，具有芳香气味，广泛用作涂料溶剂、胶黏剂溶剂和食品香精。它由乙酸与乙醇在浓硫酸催化下发生酯化反应制得。',
      paragraphs: [
        { text: '乙酸乙酯分子中含有酯基 —COO—，其中 C=O 键长约 121 pm，C—O 键长约 136 pm。酯基中的羰基碳原子采取 sp² 杂化，C=O 与 C—O 共同构成分子的极性中心。' },
        { text: '酯化反应是可逆反应，浓硫酸既作催化剂又作吸水剂。实验室制备时，常将产生的蒸气通入饱和碳酸钠溶液：中和挥发出来的乙酸、溶解乙醇，并降低乙酸乙酯的溶解度，便于分层收集。' }
      ],
      keywords: [
        { term: '乙酸乙酯', target: 'ethyl-acetate' }, { term: '酯基', target: 'ethyl-acetate' },
        { term: 'C=O 键长约 121 pm', target: 'ethyl-acetate' }, { term: 'C—O 键长约 136 pm', target: 'ethyl-acetate' },
        { term: '酯化反应', target: 'ethyl-acetate' }, { term: '饱和碳酸钠溶液', target: 'ethyl-acetate' },
        { term: '分层', target: 'ethyl-acetate' }, { term: '乙醇', target: 'ethanol' }
      ],
      caption: '图 2-2　乙酸乙酯的球棍模型（C=O 键长 121 pm，C—O 键长 136 pm）'
    },
    {
      id: 'p6', no: 8, chapter: '第三章', chapterTitle: '实验探究与定量分析', section: '3.1 电化学实验',
      title: '原电池：让电子定向移动', subtitle: 'GALVANIC CELL · CHEMICAL POWER', modelId: 'galvanic',
      lead: '原电池是把化学能直接转化为电能的装置。以锌片、铜片和稀硫酸构成的原电池为例：较活泼的锌失去电子，电子经外电路流向铜，溶液中的氢离子在铜表面得到电子生成氢气。',
      paragraphs: [
        { text: '负极（Zn）：Zn − 2e⁻ = Zn²⁺，发生氧化反应；正极（Cu）：2H⁺ + 2e⁻ = H₂↑，发生还原反应。总反应为 Zn + 2H⁺ = Zn²⁺ + H₂↑。' },
        { text: '外电路中电子从负极流向正极，电流方向与电子流向相反；内电路中，阳离子向正极迁移，阴离子向负极迁移，形成闭合回路。原电池广泛用于化学电源，是电化学工业的基础。' }
      ],
      keywords: [
        { term: '原电池', target: 'galvanic' }, { term: '化学能', target: 'galvanic' }, { term: '负极', target: 'galvanic' },
        { term: '氧化反应', target: 'galvanic' }, { term: '正极', target: 'galvanic' }, { term: '还原反应', target: 'galvanic' },
        { term: '闭合回路', target: 'galvanic' }, { term: '化学电源', target: 'galvanic' }
      ],
      caption: '图 3-1　锌铜稀硫酸原电池（闭合开关后电流表指针偏转，铜片表面产生气泡）'
    },
    {
      id: 'p7', no: 9, chapter: '第三章', chapterTitle: '实验探究与定量分析', section: '3.2 分离提纯',
      title: '蒸馏：按沸点分离液体', subtitle: 'DISTILLATION · SEPARATION BY BOILING POINT', modelId: 'distillation',
      lead: '蒸馏是利用混合物中各组分沸点不同进行分离和提纯的方法。实验室蒸馏通常用于分离沸点相差较大的液体混合物，或除去液体中的难挥发性杂质，如制取蒸馏水。',
      paragraphs: [
        { text: '装置由蒸馏烧瓶、温度计、直形冷凝管、接收瓶等组成。温度计水银球应与蒸馏烧瓶支管口下沿齐平，用于测量蒸气温度；冷凝管中冷却水应下口进、上口出。' },
        { text: '加热时，沸点较低的组分先汽化，蒸气经冷凝管冷却后流入接收瓶；沸点较高的组分留在烧瓶中。若液体沸点过高或易分解，可采用减压蒸馏；分离互溶液体时还可结合分馏。' }
      ],
      keywords: [
        { term: '蒸馏', target: 'distillation' }, { term: '沸点', target: 'distillation' }, { term: '蒸馏烧瓶', target: 'distillation' },
        { term: '温度计', target: 'distillation' }, { term: '冷凝管', target: 'distillation' }, { term: '接收瓶', target: 'distillation' }
      ],
      caption: '图 3-2　实验室蒸馏装置（温度计水银球与支管口下沿齐平，冷却水下进上出）'
    },
    {
      id: 'p8', no: 10, chapter: '第三章', chapterTitle: '实验探究与定量分析', section: '3.3 定量分析',
      title: '滴定：用标准溶液定量', subtitle: 'TITRATION · QUANTITATIVE ANALYSIS', modelId: 'titration',
      lead: '酸碱中和滴定是定量分析的基本方法。用已知浓度的标准溶液与待测溶液完全反应，根据消耗标准溶液的体积，可计算待测溶液的物质的量浓度。',
      paragraphs: [
        { text: '滴定管是精密量取液体体积的仪器，需先用标准溶液润洗并排尽尖嘴处的气泡。滴定接近终点时，应逐滴加入标准溶液，边滴边振荡锥形瓶，直至指示剂颜色发生明显变化且半分钟内不褪色。' },
        { text: '强碱滴定强酸常用酚酞作指示剂，终点时溶液由无色变为浅红色。若用 0.1000 mol/L NaOH 标准溶液滴定 20.00 mL 盐酸，终点消耗 NaOH 溶液 20.00 mL，则盐酸浓度为 0.1000 mol/L。' }
      ],
      keywords: [
        { term: '中和滴定', target: 'titration' }, { term: '标准溶液', target: 'titration' }, { term: '滴定管', target: 'titration' },
        { term: '锥形瓶', target: 'titration' }, { term: '酚酞', target: 'titration' }, { term: '浓度', target: 'titration' }
      ],
      caption: '图 3-3　酸碱滴定装置（0.1000 mol/L NaOH 滴定 20.00 mL 盐酸，酚酞作指示剂）'
    },
    {
      id: 'p9', no: 11, chapter: '第三章', chapterTitle: '实验探究与定量分析', section: '3.4 综合探究',
      title: '从结构到材料的知识网络', subtitle: 'STRUCTURE · REACTION · EXPERIMENT', modelId: null,
      lead: '从分子结构到材料制备，从能量转化到分离检测，化学实验始终围绕“结构决定性质、性质决定用途”这一主线展开。把零散的知识点连成网络，才能真正理解化工材料背后的化学原理。',
      paragraphs: [
        { text: '分子的空间构型决定其极性、分子间作用力和反应选择性：S₈ 的皇冠形结构与 NH₃ 的三角锥形结构都是非平面构型，C₂H₄ 的平面结构则与其加聚反应密切相关。' },
        { text: '乙醇的酯化产物乙酸乙酯可通过蒸馏与反应混合物分离；原电池展示了化学能向电能的转化；滴定则通过精确的体积测量把化学反应与定量计算联系起来。这些方法共同构成了化工生产与质量检测的基础。' }
      ],
      keywords: [
        { term: '空间构型', target: 's8' }, { term: '皇冠形', target: 's8' }, { term: '三角锥形', target: 'nh3' },
        { term: '平面结构', target: 'c2h4' }, { term: '酯化产物', target: 'ethyl-acetate' }, { term: '蒸馏', target: 'distillation' },
        { term: '原电池', target: 'galvanic' }, { term: '滴定', target: 'titration' }
      ],
      caption: '图 3-4　本章知识网络：分子构型 → 有机合成 → 实验探究'
    }
  ];

  var quizzes = {
    p0: [
      { id: 'p0q1', type: 'single', stem: 'S₈ 分子的空间构型是（　）。', options: ['平面正八边形', '皇冠形八元环', '直线形', '三角锥形'], answer: 1, wrongLinks: { 0: 'c2h4', 2: 'so2', 3: 'nh3' }, explanation: 'S₈ 是褶皱的皇冠形八元环，不是平面结构。每个硫原子与相邻的 2 个硫原子成键，S—S 键长约 205 pm。' },
      { id: 'p0q2', type: 'judge', stem: 'S₈ 分子中所有硫原子共平面。', answer: false, link: 's8', explanation: 'S₈ 分子呈皇冠形，环上硫原子交替位于平面的两侧，并不共平面。' },
      { id: 'p0q3', type: 'fill', stem: 'S₈ 分子中每个硫原子与相邻的 ____ 个硫原子成键。', answers: ['2', '两', '二'], link: 's8', explanation: '每个硫原子与相邻的 2 个硫原子形成 2 个 S—S 单键，8 个硫原子首尾相连成环。' }
    ],
    p1: [
      { id: 'p1q1', type: 'single', stem: 'SO₂ 分子的空间构型是（　）。', options: ['直线形', '折线形（V 形）', '三角锥形', '平面三角形'], answer: 1, wrongLinks: { 0: 'so2', 2: 'nh3', 3: 'c2h4' }, explanation: 'SO₂ 中心硫原子上有一对孤对电子，两个 S=O 键构成 V 形，键角约 119.5°，是极性分子。' },
      { id: 'p1q2', type: 'judge', stem: 'SO₂ 是极性分子，分子中正负电荷中心不重合。', answer: true, link: 'so2', explanation: 'SO₂ 呈折线形，S—O 键有极性且空间不对称，正负电荷中心不重合，因此是极性分子。' },
      { id: 'p1q3', type: 'fill', stem: 'SO₂ 中 S=O 键的键长约为 ____ pm（填整数）。', answers: ['143', '143pm'], link: 'so2', explanation: 'SO₂ 中 S=O 键长约 143 pm（约 1.43 Å），O—S—O 键角约 119.5°。' }
    ],
    p2: [
      { id: 'p2q1', type: 'single', stem: 'NH₃ 分子的空间构型是（　）。', options: ['平面三角形', '三角锥形', '直线形', '正四面体形'], answer: 1, wrongLinks: { 0: 'c2h4', 2: 'so2', 3: 'nh3' }, explanation: '氮原子采取 sp³ 杂化，其中一对杂化轨道被孤对电子占据，三个 N—H 键指向三角锥的三个顶点。' },
      { id: 'p2q2', type: 'judge', stem: 'NH₃ 分子中 H—N—H 键角约为 107°，分子呈三角锥形。', answer: true, link: 'nh3', explanation: '孤对电子对成键电子对有更强的排斥作用，使 H—N—H 键角约为 107°，略小于 109.5°。' },
      { id: 'p2q3', type: 'fill', stem: 'NH₃ 分子中氮原子采取 ____ 杂化（填 sp、sp² 或 sp³）。', answers: ['sp3', 'sp³'], link: 'nh3', explanation: 'NH₃ 中 N 为 sp³ 杂化，四个杂化轨道中一个被孤对电子占据，分子呈三角锥形。' }
    ],
    p3: [
      { id: 'p3q1', type: 'single', stem: '乙烯（C₂H₄）分子中所有原子（　）。', options: ['共平面', '共直线', '在一条折线上', '构成三角锥'], answer: 0, wrongLinks: { 1: 'so2', 2: 'so2', 3: 'nh3' }, explanation: '乙烯中两个碳原子均为 sp² 杂化，所有原子处于同一平面，键角约 120°（H—C—H 约 117°）。' },
      { id: 'p3q2', type: 'judge', stem: '乙烯分子中 C=C 双键的键长比 C—C 单键短。', answer: true, link: 'c2h4', explanation: 'C=C 键长约 134 pm，C—C 单键约 154 pm；双键中 π 键的存在使碳原子间结合更紧密。' },
      { id: 'p3q3', type: 'fill', stem: '乙烯分子中 H—C—H 键角约为 ____ °（填整数）。', answers: ['117', '117°', '117度'], link: 'c2h4', explanation: 'C₂H₄ 中 H—C—H 键角约 117°，H—C=C 键角约 121°，C=C 键长约 134 pm。' }
    ],
    p4: [
      { id: 'p4q1', type: 'single', stem: '乙醇分子中含有的官能团是（　）。', options: ['羟基 —OH', '羧基 —COOH', '酯基 —COO—', '碳碳双键 C=C'], answer: 0, wrongLinks: { 1: 'ethyl-acetate', 2: 'ethyl-acetate', 3: 'c2h4' }, explanation: '乙醇的结构简式为 CH₃CH₂OH，官能团是羟基 —OH；酯基存在于乙酸乙酯中，碳碳双键存在于乙烯中。' },
      { id: 'p4q2', type: 'judge', stem: '乙醇能与水以任意比例互溶，是因为羟基能与水分子形成氢键。', answer: true, link: 'ethanol', explanation: '乙醇的 —OH 既能给出氢形成氢键，又能接受氢键，因此与极性水分子相容，能以任意比例互溶。' },
      { id: 'p4q3', type: 'fill', stem: '乙醇分子中 O—H 键的键长约为 ____ pm（填整数）。', answers: ['96', '96pm'], link: 'ethanol', explanation: '乙醇中 O—H 键长约 96 pm（约 0.96 Å），C—O 键长约 143 pm，C—C 键长约 153 pm。' }
    ],
    p5: [
      { id: 'p5q1', type: 'single', stem: '乙酸乙酯的结构简式是（　）。', options: ['CH₃COOCH₂CH₃', 'CH₃CH₂COOCH₃', 'CH₃COOH', 'CH₃COCH₃'], answer: 0, wrongLinks: { 1: 'ethyl-acetate', 2: 'ethanol', 3: 'ethyl-acetate' }, explanation: '乙酸乙酯由乙酸（CH₃COOH）与乙醇（CH₃CH₂OH）酯化生成，结构简式为 CH₃COOCH₂CH₃，官能团是酯基 —COO—。' },
      { id: 'p5q2', type: 'judge', stem: '乙酸乙酯难溶于水，密度比水小，可用作溶剂和香料。', answer: true, link: 'ethyl-acetate', explanation: '低级酯通常是无色、有芳香气味的液体，难溶于水且密度小于水，是常用的有机溶剂和香料成分。' },
      { id: 'p5q3', type: 'fill', stem: '乙酸乙酯分子中 C=O 键的键长约为 ____ pm（填整数）。', answers: ['121', '121pm'], link: 'ethyl-acetate', explanation: '乙酸乙酯中 C=O 键长约 121 pm，酯基 C—O 单键约 136 pm，C—C 键约 153 pm。' }
    ],
    p6: [
      { id: 'p6q1', type: 'single', stem: '锌铜稀硫酸原电池中，负极及负极反应是（　）。', options: ['铜；2H⁺ + 2e⁻ = H₂↑', '锌；Zn − 2e⁻ = Zn²⁺', '铜；Cu − 2e⁻ = Cu²⁺', '锌；2H⁺ + 2e⁻ = H₂↑'], answer: 1, wrongLinks: { 0: 'galvanic', 2: 'galvanic', 3: 'galvanic' }, explanation: '锌比铜活泼，作负极失去电子被氧化：Zn − 2e⁻ = Zn²⁺；铜作正极，H⁺ 在铜表面得电子生成 H₂。' },
      { id: 'p6q2', type: 'judge', stem: '原电池中电子从锌电极经外电路流向铜电极。', answer: true, link: 'galvanic', explanation: '锌为负极，失去的电子经导线流向正极铜；电流方向与电子流向相反（铜 → 锌）。' },
      { id: 'p6q3', type: 'fill', stem: '锌铜原电池中，正极的电极反应式为 2H⁺ + 2e⁻ = ____↑。', answers: ['h2', 'h₂', '氢气'], link: 'galvanic', explanation: '正极上溶液中的 H⁺ 得电子被还原为氢气：2H⁺ + 2e⁻ = H₂↑。' }
    ],
    p7: [
      { id: 'p7q1', type: 'single', stem: '实验室蒸馏时，温度计水银球应位于（　）。', options: ['蒸馏烧瓶支管口下沿处', '液面以下', '烧瓶底部', '冷凝管出口处'], answer: 0, wrongLinks: { 1: 'distillation', 2: 'distillation', 3: 'distillation' }, explanation: '温度计用于测量馏出蒸气的温度，水银球应与蒸馏烧瓶支管口下沿齐平，不能插入液体中。' },
      { id: 'p7q2', type: 'judge', stem: '直形冷凝管中冷却水应从下口进、上口出，以增强冷凝效果。', answer: true, link: 'distillation', explanation: '冷却水下进上出可与蒸气形成逆流换热，使蒸气充分冷凝，冷凝效果更好。' },
      { id: 'p7q3', type: 'fill', stem: '蒸馏是利用混合物中各组分 ____ 不同进行分离的方法。', answers: ['沸点', '沸点差'], link: 'distillation', explanation: '蒸馏利用各组分沸点不同：低沸点组分先汽化，经冷凝后收集，高沸点组分留在烧瓶中。' }
    ],
    p8: [
      { id: 'p8q1', type: 'single', stem: '用已知浓度的 NaOH 标准溶液滴定未知浓度的盐酸，宜选用的指示剂是（　）。', options: ['酚酞', '石蕊', '淀粉', 'KMnO₄ 溶液'], answer: 0, wrongLinks: { 1: 'titration', 2: 'titration', 3: 'titration' }, explanation: '强碱滴定强酸可选酚酞作指示剂，终点时溶液由无色变为浅红色且半分钟内不褪色；石蕊颜色变化不够敏锐，淀粉用于碘的检验。' },
      { id: 'p8q2', type: 'judge', stem: '滴定接近终点时，应逐滴加入标准溶液，并边滴边振荡锥形瓶。', answer: true, link: 'titration', explanation: '接近终点时滴入半滴都可能改变结果，必须逐滴加入并振荡使反应充分，同时注意观察颜色变化。' },
      { id: 'p8q3', type: 'fill', stem: '用 0.1000 mol/L NaOH 标准溶液滴定 20.00 mL 盐酸，达终点时消耗 NaOH 溶液 20.00 mL，则盐酸的物质的量浓度为 ____ mol/L。', answers: ['0.1', '0.10', '0.100', '0.1000'], link: 'titration', explanation: '终点时 n(HCl) = n(NaOH)，c(HCl) × 20.00 mL = 0.1000 mol/L × 20.00 mL，解得 c(HCl) = 0.1000 mol/L。' }
    ],
    p9: [
      { id: 'p9q1', type: 'single', stem: '下列分子中，所有原子一定共平面的是（　）。', options: ['NH₃', 'C₂H₄', 'CH₃CH₂OH', 'S₈'], answer: 1, wrongLinks: { 0: 'nh3', 2: 'ethanol', 3: 's8' }, explanation: 'C₂H₄ 中两个碳原子均为 sp² 杂化，六个原子处于同一平面；NH₃ 为三角锥形，乙醇含 sp³ 碳原子，S₈ 为皇冠形。' },
      { id: 'p9q2', type: 'judge', stem: '原电池把化学能转化为电能，蒸馏利用沸点差异分离物质，滴定通过定量反应测定浓度。', answer: true, link: 'galvanic', explanation: '三句话分别概括了电化学、分离提纯和定量分析的核心原理，都是化工生产与检测的重要基础。' },
      { id: 'p9q3', type: 'fill', stem: '在锌铜原电池中，负极材料是 ____（填元素符号）。', answers: ['zn', '锌'], link: 'galvanic', explanation: '锌比铜活泼，锌作负极失去电子：Zn − 2e⁻ = Zn²⁺。' }
    ]
  };

  var graph = {
    nodes: [
      { id: 's8', label: 'S₈', kind: 'model', desc: '皇冠形八元环' },
      { id: 'so2', label: 'SO₂', kind: 'model', desc: '折线形极性分子' },
      { id: 'nh3', label: 'NH₃', kind: 'model', desc: '三角锥形分子' },
      { id: 'c2h4', label: 'C₂H₄', kind: 'model', desc: '平面双键分子' },
      { id: 'ethanol', label: '乙醇', kind: 'model', desc: '羟基官能团' },
      { id: 'ethyl-acetate', label: '乙酸乙酯', kind: 'model', desc: '酯基与酯化' },
      { id: 'galvanic', label: '原电池', kind: 'model', desc: '化学能→电能' },
      { id: 'distillation', label: '蒸馏', kind: 'model', desc: '沸点差分离' },
      { id: 'titration', label: '滴定', kind: 'model', desc: '定量分析' },
      { id: 'shape', label: '空间构型', kind: 'concept', target: 's8', desc: '构型决定极性、反应选择性' },
      { id: 'polar', label: '分子极性', kind: 'concept', target: 'so2', desc: '键的极性 + 空间不对称' },
      { id: 'functional', label: '官能团', kind: 'concept', target: 'ethanol', desc: '决定有机物的特征反应' },
      { id: 'energy', label: '化学能与电能', kind: 'concept', target: 'galvanic', desc: '氧化还原反应分开进行' },
      { id: 'separation', label: '分离提纯', kind: 'concept', target: 'distillation', desc: '利用物理性质差异' },
      { id: 'quant', label: '定量分析', kind: 'concept', target: 'titration', desc: '准确的体积测量与计算' }
    ],
    edges: [
      ['s8', 'shape', '褶皱环'], ['so2', 'shape', '折线形'], ['nh3', 'shape', '三角锥'], ['c2h4', 'shape', '平面型'],
      ['so2', 'polar', '正负电荷中心不重合'], ['nh3', 'polar', '孤对电子'], ['ethanol', 'polar', '—OH 形成氢键'],
      ['ethanol', 'functional', '羟基 —OH'], ['ethyl-acetate', 'functional', '酯基 —COO—'], ['c2h4', 'functional', 'C=C 双键'],
      ['galvanic', 'energy', '化学能 → 电能'], ['distillation', 'separation', '沸点差'], ['titration', 'quant', '中和滴定'],
      ['ethanol', 'ethyl-acetate', '酯化反应'], ['ethyl-acetate', 'distillation', '产物分离'], ['ethyl-acetate', 'titration', '酯的定量测定'],
      ['c2h4', 'ethanol', '水化制醇'], ['so2', 'nh3', '孤对电子对比'], ['nh3', 'ethanol', '氢键与溶解性']
    ]
  };

  // 蛋仔实验室：多实验场景数据。保留 egg.steps 指向默认场景，兼容旧调用方。
  // station.prop 决定台面 3D 道具造型；step.act 决定分步动画；apparatus 复用 X.ChemApparatus 的 3D 装置。
  var eggScenes = [
    {
      id: 'galvanic', name: 'Zn–Cu 原电池', short: '原电池', icon: '⚡', category: '电化学', level: '基础',
      accent: '#3aa7de', apparatus: 'galvanic',
      intro: '控制蛋仔走近实验台，按正确顺序完成原电池组装。顺序错误会得到提示，并引导你回到正确步骤。',
      headline: '闭合回路，电流产生了！',
      equation: 'Zn − 2e⁻ = Zn²⁺　｜　2H⁺ + 2e⁻ = H₂↑<br><b>总反应：Zn + 2H⁺ = Zn²⁺ + H₂↑</b>',
      outcome: '你按正确顺序完成了原电池的组装：加入稀硫酸 → 插入锌片 → 插入铜片 → 连接导线并闭合开关。',
      knowledge: '较活泼的锌作负极失电子，电子经外电路流向铜片（正极），H⁺ 在铜片表面得电子生成氢气。',
      stations: [
        { name: '稀硫酸', short: 'H₂SO₄', color: 0x3aa7de, prop: 'bottle', liquid: 0x59c2eb },
        { name: '锌片', short: 'Zn', color: 0x9aa7ae, prop: 'metal', metal: 0xb7c1c7, label: 'Zn 锌片' },
        { name: '铜片', short: 'Cu', color: 0xd27d43, prop: 'metal', metal: 0xd07a3d, label: 'Cu 铜片' },
        { name: '导线与开关', short: '⚡', color: 0xf2b84a, prop: 'switch', liquid: 0xf2b84a }
      ],
      steps: [
        { id: 'acid', title: '加入稀硫酸', station: 0, act: 'pour', desc: '走近「稀硫酸」试剂瓶，向烧杯中加入适量稀硫酸。', wrong: '烧杯还是空的。先加入稀硫酸，为溶液提供自由移动的 H⁺ 和 SO₄²⁻。' },
        { id: 'zinc', title: '插入锌片', station: 1, act: 'insert', desc: '取锌片插入稀硫酸中。锌比铜活泼，将作为负极。', wrong: '还要先放入较活泼的金属锌片，它才能作负极失去电子。' },
        { id: 'copper', title: '插入铜片', station: 2, act: 'insert', desc: '取铜片插入稀硫酸中，与锌片相对，铜作正极。', wrong: '现在还不能接通电路。按顺序，应在锌片之后放入铜片作正极。' },
        { id: 'wire', title: '连接导线并闭合开关', station: 3, act: 'connect', apiOn: true, desc: '用导线和开关把锌片、铜片经电流表连成闭合回路，观察现象。', wrong: '外电路还没连好。先放入两种电极，再连接导线并闭合开关。' }
      ]
    },
    {
      id: 'distillation', name: '粗盐水的蒸馏提纯', short: '蒸馏提纯', icon: '💧', category: '分离提纯', level: '基础',
      accent: '#4aa9de', apparatus: 'distillation',
      intro: '利用水与无机盐的沸点差，把粗盐水中的水蒸馏出来，得到纯净的馏出液。',
      headline: '沸点差让水纯净馏出！',
      equation: 'NaCl(aq) + H₂O(l) →（加热蒸馏） H₂O(l) 馏出 + NaCl(s) 残留<br><b>原理：利用沸点差进行物理分离，沸石防暴沸</b>',
      outcome: '你完成了加液与沸石 → 装温度计 → 加热沸腾 → 冷凝收集的规范蒸馏流程。',
      knowledge: '温度计水银球应与蒸馏烧瓶支管口下沿齐平；冷凝水须下进上出，才能充满夹层充分冷凝。',
      stations: [
        { name: '粗盐水与沸石', short: 'NaCl(aq)', color: 0x4aa9de, prop: 'beaker', liquid: 0x8ccbe8 },
        { name: '温度计', short: '100 ℃', color: 0xe07b53, prop: 'thermometer', liquid: 0xe8613c },
        { name: '酒精灯', short: 'Δ', color: 0xe8613c, prop: 'flame', liquid: 0xf2a13b },
        { name: '冷凝接收', short: 'H₂O', color: 0x63c49a, prop: 'condenser', liquid: 0x59c2eb }
      ],
      steps: [
        { id: 'fill', title: '加入粗盐水与沸石', station: 0, act: 'pour', desc: '向蒸馏烧瓶加入粗盐水与几粒沸石，液体不超过容积的 2/3。', wrong: '蒸馏烧瓶还是空的。先加入粗盐水与沸石，防止加热时暴沸。' },
        { id: 'thermo', title: '安装温度计', station: 1, act: 'insert', desc: '装好温度计，使水银球上沿与蒸馏烧瓶支管口下沿齐平。', wrong: '先安装温度计并校准位置，才能准确测量馏出蒸气的温度。' },
        { id: 'heat', title: '点燃酒精灯加热', station: 2, act: 'heat', apiOn: true, desc: '先通冷凝水，再点燃酒精灯加热至沸腾，观察温度计示数稳定在约 100 ℃。', wrong: '还没开始加热，水不会汽化。应先通冷凝水，再点燃酒精灯。' },
        { id: 'collect', title: '冷凝收集馏出液', station: 3, act: 'collect', desc: '用牛角管与接收瓶收集冷凝后的纯净水，盐分留在烧瓶中。', wrong: '最后一步是收集：保持冷凝水流动，用洁净接收瓶接取馏出液。' }
      ]
    },
    {
      id: 'titration', name: '酸碱中和滴定', short: '中和滴定', icon: '🧪', category: '定量分析', level: '进阶',
      accent: '#d16cb5', apparatus: 'titration',
      intro: '用已知浓度的 NaOH 标准液滴定未知浓度盐酸，以酚酞变色判定终点并计算浓度。',
      headline: '半滴之差，浓度见分晓！',
      equation: 'HCl + NaOH = NaCl + H₂O<br><b>c(HCl) = c(NaOH) × V(NaOH) / V(HCl)</b>',
      outcome: '你完成了移取待测液 → 装标准液 → 加指示剂滴定 → 读数计算的完整定量分析流程。',
      knowledge: '酚酞在酸性中无色，恰好过量半滴 NaOH 时呈浅红色且 30 秒不褪，即为滴定终点。',
      stations: [
        { name: '待测盐酸', short: 'HCl', color: 0xe07b53, prop: 'flask', liquid: 0xf1c29b },
        { name: 'NaOH 标准液', short: 'NaOH', color: 0x4aa9de, prop: 'burette', liquid: 0x59c2eb },
        { name: '酚酞指示剂', short: '酚酞', color: 0xd16cb5, prop: 'bottle', liquid: 0xe37dc7 },
        { name: '读数与计算', short: 'V', color: 0xf2b84a, prop: 'read', liquid: 0xf2b84a }
      ],
      steps: [
        { id: 'pipette', title: '移取 20.00 mL 待测盐酸', station: 0, act: 'pour', desc: '用酸式滴定管或移液管准确移取 20.00 mL 待测盐酸于锥形瓶。', wrong: '锥形瓶还是空的。先准确移取定量待测盐酸，才能计算浓度。' },
        { id: 'burette', title: '装 NaOH 标准液并排气泡', station: 1, act: 'insert', desc: '用标准液润洗碱式滴定管后装液，排尽尖嘴气泡并记录初读数。', wrong: '先装好 NaOH 标准液并排尽尖嘴气泡，否则读数会偏大。' },
        { id: 'indicator', title: '加酚酞并滴定至终点', station: 2, act: 'drop', apiOn: true, desc: '滴入 2～3 滴酚酞，边滴边摇动锥形瓶，至溶液呈浅红色且 30 秒不褪。', wrong: '还要先加酚酞指示剂，再逐滴滴定，凭颜色突变判断终点。' },
        { id: 'record', title: '记录终读数并计算', station: 3, act: 'read', desc: '平视凹液面最低处读终读数，按 1:1 中和关系求盐酸浓度。', wrong: '最后记录终点读数并计算，视线要与凹液面最低点相平。' }
      ]
    },
    {
      id: 'filtration', name: '粗盐提纯：溶解与过滤', short: '过滤提纯', icon: '🧂', category: '分离提纯', level: '基础',
      accent: '#d9b46c', apparatus: 'filtration',
      intro: '按「溶解 → 过滤 → 蒸发」三步除去粗盐中的泥沙，得到较纯净的食盐晶体。',
      headline: '泥沙尽去，精盐析出！',
      equation: '粗盐（NaCl + 泥沙）→（溶解·过滤·蒸发） NaCl 晶体<br><b>「一贴、二低、三靠」是过滤操作要领</b>',
      outcome: '你完成了加水溶解 → 折叠滤纸 → 引流过滤 → 蒸发结晶的粗盐提纯流程。',
      knowledge: '过滤时滤纸紧贴漏斗内壁、液面低于滤纸边缘；倾倒时烧杯尖嘴靠玻璃棒、玻璃棒靠三层滤纸、漏斗下端靠烧杯内壁。',
      stations: [
        { name: '粗盐与水', short: 'NaCl', color: 0xd9b46c, prop: 'beaker', liquid: 0xd9e8ea },
        { name: '玻璃棒', short: '搅拌', color: 0x9aa7ae, prop: 'rod', liquid: 0x9aa7ae },
        { name: '滤纸漏斗', short: '过滤', color: 0xe9e2cf, prop: 'filter', liquid: 0xf5efe0 },
        { name: '蒸发皿', short: 'Δ', color: 0xe8613c, prop: 'flame', liquid: 0xf2a13b }
      ],
      steps: [
        { id: 'dissolve', title: '加水溶解粗盐', station: 0, act: 'pour', desc: '在烧杯中加入粗盐和适量蒸馏水，用玻璃棒搅拌至食盐充分溶解。', wrong: '先加水溶解粗盐，让 NaCl 进入溶液、泥沙保持不溶。' },
        { id: 'fold', title: '折叠滤纸放入漏斗', station: 1, act: 'fold', desc: '将圆形滤纸对折两次成圆锥，一边三层一边一层，润湿使其紧贴漏斗壁。', wrong: '要先折好滤纸并紧贴漏斗内壁，不能直接倾倒浑浊液。' },
        { id: 'filter', title: '玻璃棒引流过滤', station: 2, act: 'filter', apiOn: true, desc: '沿玻璃棒缓慢倾倒悬浊液，液面始终低于滤纸边缘，滤液用烧杯承接。', wrong: '滤纸和漏斗还没就位。按「一贴二低三靠」完成过滤。' },
        { id: 'evaporate', title: '蒸发滤液得到精盐', station: 3, act: 'heat', desc: '将滤液倒入蒸发皿加热，边加热边搅拌，出现较多固体时停止加热用余热蒸干。', wrong: '最后一步是蒸发滤液，析出精盐晶体，勿蒸至全干再停火。' }
      ]
    },
    {
      id: 'separatory', name: '碘水萃取与分液', short: '萃取分液', icon: '🫗', category: '分离提纯', level: '进阶',
      accent: '#8a5cc9', apparatus: 'separatory',
      intro: '用与水不互溶且对碘溶解能力更强的四氯化碳萃取碘水，再分液分离两层。',
      headline: '紫红下层，萃取成功！',
      equation: 'I₂(aq) ⇌ I₂(CCl₄)<br><b>CCl₄ 密度大于水，碘在其中呈紫红色，位于下层</b>',
      outcome: '你完成了加碘水 → 加萃取剂 → 振荡放气 → 静置分液的萃取操作。',
      knowledge: '萃取剂须与原溶剂不互溶、不与溶质反应且溶质在其中溶解度显著更大；振荡时倒置并反复旋开活塞放气。',
      stations: [
        { name: '碘水', short: 'I₂(aq)', color: 0x8a5cc9, prop: 'beaker', liquid: 0xb38ad8 },
        { name: '四氯化碳', short: 'CCl₄', color: 0x63c49a, prop: 'bottle', liquid: 0x7fd4b0 },
        { name: '振荡放气', short: '⇅', color: 0xf2b84a, prop: 'shake', liquid: 0xf2b84a },
        { name: '分液漏斗', short: '分层', color: 0x4aa9de, prop: 'separatory', liquid: 0x8a5cc9 }
      ],
      steps: [
        { id: 'iodine', title: '向分液漏斗加入碘水', station: 0, act: 'pour', desc: '检漏后向分液漏斗加入一定量碘水，呈棕黄色。', wrong: '先向分液漏斗加入碘水，再考虑萃取剂。' },
        { id: 'solvent', title: '加入四氯化碳萃取剂', station: 1, act: 'pour', desc: '加入适量 CCl₄，它与水不互溶且碘在其中溶解度更大。', wrong: '还需加入与水不互溶的萃取剂 CCl₄，才能把碘转移到有机层。' },
        { id: 'shake', title: '振荡并多次放气', station: 2, act: 'shake', desc: '盖紧塞子倒置振荡，间歇旋开活塞放气，使两相充分接触。', wrong: '加完两种液体后要倒置振荡并放气，碘才会充分转移到 CCl₄ 层。' },
        { id: 'separate', title: '静置分层后分液', station: 3, act: 'separate', apiOn: true, desc: '静置至界面清晰：下层紫红色 CCl₄ 层由活塞放出，上层水相从上口倒出。', wrong: '最后静置分层再分液：下层从活塞放出，上层从上口倒出。' }
      ]
    },
    {
      id: 'reflux', name: '乙酸乙酯的制备与回流', short: '酯化回流', icon: '🧴', category: '有机合成', level: '挑战',
      accent: '#e07b53', apparatus: 'reflux',
      intro: '乙醇与冰乙酸在浓硫酸催化下加热酯化，用球形冷凝管回流减少挥发损失。',
      headline: '果香酯化，回流守恒！',
      equation: 'CH₃COOH + C₂H₅OH ⇌（浓 H₂SO₄，Δ） CH₃COOC₂H₅ + H₂O<br><b>可逆反应：冷凝回流与过量乙醇提高酯产率</b>',
      outcome: '你完成了投料 → 加催化剂与沸石 → 装回流冷凝管 → 水浴加热回流的酯化操作。',
      knowledge: '浓硫酸兼具催化与吸水作用；冷凝水由下口进、上口出；不能用明火直接加热易燃的乙醇与乙酸乙酯。',
      stations: [
        { name: '乙醇与乙酸', short: 'C₂H₅OH', color: 0xe07b53, prop: 'bottle', liquid: 0xf0b27a },
        { name: '浓硫酸与沸石', short: 'H₂SO₄', color: 0xf2b84a, prop: 'bottle', liquid: 0xe8c05b },
        { name: '回流冷凝管', short: '↺', color: 0x4aa9de, prop: 'condenser', liquid: 0x59c2eb },
        { name: '水浴加热', short: 'Δ', color: 0xe8613c, prop: 'flame', liquid: 0xf2a13b }
      ],
      steps: [
        { id: 'mix', title: '加入乙醇与冰乙酸', station: 0, act: 'pour', desc: '在圆底烧瓶中依次加入乙醇与冰乙酸，并投入几粒沸石。', wrong: '先加入乙醇与冰乙酸作为反应物，再考虑催化剂。' },
        { id: 'catalyst', title: '缓慢加入浓硫酸', station: 1, act: 'pour', desc: '边振荡边沿壁缓慢加入浓硫酸，切勿一次猛加，防止剧烈放热飞溅。', wrong: '先加浓硫酸催化并吸水，且必须缓慢沿壁加入。' },
        { id: 'condenser', title: '安装球形回流冷凝管', station: 2, act: 'insert', desc: '垂直装好球形冷凝管，夹子夹在中上部，冷凝水下进上出。', wrong: '要装好回流冷凝管，否则易挥发反应物会损失、产率下降。' },
        { id: 'reflux', title: '水浴加热回流', station: 3, act: 'heat', apiOn: true, desc: '用水浴温和加热保持微沸约 15 分钟，观察冷凝管中不断有液滴回流。', wrong: '最后水浴加热回流，让酯化充分进行，禁止明火直烧。' }
      ]
    },
    {
      id: 'chromatography', name: '菠菜色素纸上层析', short: '色素层析', icon: '🍃', category: '分析化学', level: '进阶',
      accent: '#4a9b65', apparatus: 'chromatography',
      intro: '用毛细管在滤纸条上点样菠菜色素提取液，借展开剂分离出四条光合色素带。',
      headline: '四条色带，层层分明！',
      equation: '胡萝卜素（橙黄）· 叶黄素（黄）· 叶绿素 a（蓝绿）· 叶绿素 b（黄绿）<br><b>原理：溶解度与吸附力差异造成迁移速率不同</b>',
      outcome: '你完成了剪滤纸划基线 → 毛细点样 → 悬挂层析缸 → 展开观察四条色素带的层析实验。',
      knowledge: '点样斑点要小而浓，基线须高于展开剂液面；溶解度最大的胡萝卜素跑得最快，位于最上方。',
      stations: [
        { name: '滤纸与基线', short: '滤纸', color: 0xe9e2cf, prop: 'paper', liquid: 0xf5efe0 },
        { name: '色素提取液', short: '色素', color: 0x4a9b65, prop: 'bottle', liquid: 0x5eae6f },
        { name: '层析缸', short: '展开剂', color: 0x4aa9de, prop: 'jar', liquid: 0x8ccbe8 },
        { name: '观察色带', short: '4 带', color: 0xd9a03b, prop: 'develop', liquid: 0xd9a03b }
      ],
      steps: [
        { id: 'strip', title: '剪取滤纸条并划基线', station: 0, act: 'fold', desc: '将滤纸剪成长条，一端剪去两角，在距底端约 1 cm 处轻划铅笔基线。', wrong: '先准备好滤纸条与铅笔基线，不能用钢笔（墨水会随展开剂扩散）。' },
        { id: 'spot', title: '毛细管点样', station: 1, act: 'spot', desc: '用毛细管蘸取菠菜色素提取液，在基线中央点样，干后重复 3～5 次使斑点浓小。', wrong: '还要用毛细管反复点样，斑点越细小、越浓，分离效果越好。' },
        { id: 'hang', title: '悬挂滤纸于层析缸', station: 2, act: 'hang', desc: '将滤纸下端浸入展开剂但不没过基线，加盖密封防止展开剂挥发。', wrong: '先把滤纸悬挂进层析缸，且基线必须高于展开剂液面。' },
        { id: 'develop', title: '展开并观察四条色素带', station: 3, act: 'develop', apiOn: true, desc: '待展开剂前沿接近顶端时取出滤纸，自上而下观察橙黄、黄、蓝绿、黄绿四条色带。', wrong: '最后让展开剂上行展开，才能把混合色素分离成四条色带。' }
      ]
    },
    {
      id: 'sublimation', name: '碘的升华与凝华', short: '碘的升华', icon: '💜', category: '物态变化', level: '基础',
      accent: '#8a5cc9', apparatus: 'sublimation',
      intro: '温和加热碘晶体，观察固态碘直接变为紫色蒸气，遇冷又凝华成闪亮晶簇。',
      headline: '紫气升腾，凝华成晶！',
      equation: 'I₂(s) ⇌（加热 / 冷却） I₂(g)<br><b>升华与凝华都是物理变化，可用于提纯易升华物质</b>',
      outcome: '你完成了加碘晶体 → 盖冷表面皿 → 温水浴加热 → 观察紫色蒸气与凝华晶簇的实验。',
      knowledge: '碘的熔点 113.5 ℃、沸点 184.4 ℃，水浴加热可避免熔化，让碘直接升华；冷水使表面皿底部凝华出针状晶簇。',
      stations: [
        { name: '碘晶体', short: 'I₂(s)', color: 0x8a5cc9, prop: 'crystal', liquid: 0x6e43a8 },
        { name: '冷表面皿', short: '冷却', color: 0x9aa7ae, prop: 'watchglass', liquid: 0xbcc8cc },
        { name: '温水浴', short: 'Δ', color: 0xe8613c, prop: 'flame', liquid: 0xf2a13b },
        { name: '凝华晶簇', short: 'I₂(g)', color: 0xb47be0, prop: 'crystal', liquid: 0xb47be0 }
      ],
      steps: [
        { id: 'iodine', title: '放入少量碘晶体', station: 0, act: 'pour', desc: '在蒸发皿中放入少量碘晶体，铺成薄层便于均匀受热。', wrong: '先在蒸发皿中放入碘晶体，才能观察后续升华现象。' },
        { id: 'cover', title: '盖上盛冷水的表面皿', station: 1, act: 'cover', desc: '在蒸发皿上盖一只盛有冷水的表面皿，作为凝华冷面。', wrong: '要先盖好冷水表面皿，碘蒸气遇到冷面才会凝华成晶体。' },
        { id: 'heat', title: '温水浴缓慢加热', station: 2, act: 'heat', apiOn: true, desc: '把蒸发皿置于热水浴上温和加热，观察紫色碘蒸气充满器皿。', wrong: '现在需要温水浴加热提供升华能量，温度不要超过碘的熔点。' },
        { id: 'crystal', title: '观察凝华晶簇', station: 3, act: 'crystallize', desc: '停止加热，观察表面皿底部析出带金属光泽的针状碘晶簇。', wrong: '最后停止加热，观察冷面上凝华出的闪亮碘晶体。' }
      ]
    },
    {
      id: 'rotavap', name: '旋转蒸发浓缩提取液', short: '旋蒸浓缩', icon: '🌀', category: '有机实验', level: '挑战',
      accent: '#4aa9de', apparatus: 'rotavap',
      intro: '减压条件下旋转蒸发瓶形成薄膜，低温快速蒸除溶剂、浓缩热敏提取液。',
      headline: '减压旋蒸，温和浓缩！',
      equation: '减压 → 溶剂沸点降低 → 低温蒸出并冷凝回收<br><b>旋转成膜增大蒸发面积，适合热敏性天然产物</b>',
      outcome: '你完成了装液 → 设定水浴与转速 → 开启真空 → 旋转蒸发收集浓缩液的规范流程。',
      knowledge: '必须先建立真空再开始旋转加热，结束时先解除真空再停转，避免倒吸与暴沸。',
      stations: [
        { name: '蒸发瓶', short: '提取液', color: 0x4aa9de, prop: 'flask', liquid: 0x88b5d8 },
        { name: '恒温水浴', short: '40 ℃', color: 0xe8613c, prop: 'flame', liquid: 0xf2a13b },
        { name: '真空泵', short: '减压', color: 0x9aa7ae, prop: 'vacuum', liquid: 0x9aa7ae },
        { name: '接收瓶', short: '浓缩', color: 0x63c49a, prop: 'flask', liquid: 0x63c49a }
      ],
      steps: [
        { id: 'load', title: '装入待浓缩提取液', station: 0, act: 'pour', desc: '将提取液装入旋转蒸发瓶，不超过瓶容积的 1/2，并安装到位。', wrong: '先把待浓缩提取液装入蒸发瓶并夹紧接口，才能抽真空。' },
        { id: 'bath', title: '设定水浴温度与转速', station: 1, act: 'insert', desc: '设定水浴约 40 ℃ 与适中转速，让瓶壁形成均匀液膜。', wrong: '先设定温和的水浴温度与转速，避免局部过热。' },
        { id: 'vacuum', title: '开启真空泵降低沸点', station: 2, act: 'vacuum', desc: '缓慢开启真空泵至合适真空度，观察溶剂沸点降低、开始平稳蒸出。', wrong: '必须先建立减压环境，才能低温蒸出溶剂。' },
        { id: 'spin', title: '旋转蒸发并收集浓缩液', station: 3, act: 'spin', apiOn: true, desc: '保持旋转至无明显馏出，先放气解除真空再停转，取下浓缩液。', wrong: '最后保持旋转蒸出溶剂，结束时先解除真空再停机，防止倒吸。' }
      ]
    },
    {
      id: 'crystallization', name: '硫酸铜晶体的制备', short: '胆矾结晶', icon: '🔵', category: '无机制备', level: '进阶',
      accent: '#4a86e8', apparatus: null, custom: 'crystallization',
      intro: '氧化铜溶于稀硫酸生成硫酸铜，经趁热过滤、蒸发浓缩与冷却结晶培养蓝色胆矾。',
      headline: '蓝色胆矾，棱角生辉！',
      equation: 'CuO + H₂SO₄ = CuSO₄ + H₂O<br><b>CuSO₄ + 5H₂O = CuSO₄·5H₂O（蓝色三斜晶体）</b>',
      outcome: '你完成了酸溶 → 趁热过滤 → 蒸发浓缩 → 冷却结晶培养胆矾的完整无机制备流程。',
      knowledge: '趁热过滤可防止 CuSO₄ 提前结晶损失；蒸发至表面出现晶膜即停，缓慢冷却才能长出大而完整的晶体。',
      stations: [
        { name: 'CuO 与稀硫酸', short: 'CuSO₄', color: 0x3aa7de, prop: 'beaker', liquid: 0x4a9bde },
        { name: '趁热过滤', short: '滤杂', color: 0x9aa7ae, prop: 'filter', liquid: 0xe9e2cf },
        { name: '蒸发浓缩', short: '晶膜', color: 0xe8613c, prop: 'flame', liquid: 0xf2a13b },
        { name: '冷却结晶', short: 'CuSO₄·5H₂O', color: 0x4a86e8, prop: 'crystal', liquid: 0x3f7be0 }
      ],
      steps: [
        { id: 'dissolve', title: '氧化铜溶于稀硫酸', station: 0, act: 'pour', desc: '在烧杯中加入 CuO 粉末并缓慢倒入稀硫酸，微热搅拌至黑色固体基本溶解，溶液呈蓝色。', wrong: '先让 CuO 与稀硫酸反应生成蓝色 CuSO₄ 溶液，才能进行后续提纯。' },
        { id: 'hotfilter', title: '趁热过滤除去杂质', station: 1, act: 'filter', desc: '趁热过滤除去过量 CuO 与不溶杂质，滤液收集在洁净蒸发皿中。', wrong: '要趁热过滤，避免温度下降使 CuSO₄ 提前析出在滤纸上造成损失。' },
        { id: 'concentrate', title: '蒸发浓缩至出现晶膜', station: 2, act: 'heat', desc: '加热蒸发滤液，边加热边搅拌，至液面出现薄晶膜时立即停止加热。', wrong: '先蒸发浓缩至近饱和（出现晶膜），浓度不足无法结晶。' },
        { id: 'crystallize', title: '冷却并投晶种结晶', station: 3, act: 'crystallize', desc: '自然冷却后投入一小粒晶种，静置让蓝色 CuSO₄·5H₂O 晶体缓慢长大。', wrong: '最后缓慢冷却、投入晶种，才能培养出完整的大晶体。' }
      ]
    },
    {
      id: 'gas-prep', name: '二氧化碳的制取与检验', short: 'CO₂ 制取', icon: '🫧', category: '气体实验', level: '基础',
      accent: '#63c49a', apparatus: null, custom: 'gas-prep',
      intro: '用大理石与稀盐酸在常温制气，向上排空气收集 CO₂，并用澄清石灰水验证。',
      headline: '石灰水变浑浊，CO₂ 确认！',
      equation: 'CaCO₃ + 2HCl = CaCl₂ + H₂O + CO₂↑<br><b>CO₂ + Ca(OH)₂ = CaCO₃↓ + H₂O（石灰水变浑浊）</b>',
      outcome: '你完成了装大理石 → 加稀盐酸 → 向上排空气收集 → 通入石灰水检验的气体实验流程。',
      knowledge: 'CO₂ 密度比空气大且能溶于水，故用向上排空气法收集；不能用稀硫酸代替稀盐酸，否则生成微溶 CaSO₄ 覆盖大理石使反应停止。',
      stations: [
        { name: '大理石', short: 'CaCO₃', color: 0xd9c9a3, prop: 'spoon', liquid: 0xd9c9a3 },
        { name: '稀盐酸', short: 'HCl', color: 0x4aa9de, prop: 'bottle', liquid: 0x9bd7ee },
        { name: '集气瓶', short: 'CO₂', color: 0x63c49a, prop: 'jar', liquid: 0x63c49a },
        { name: '澄清石灰水', short: 'Ca(OH)₂', color: 0xe9e2cf, prop: 'beaker', liquid: 0xeef3ee }
      ],
      steps: [
        { id: 'marble', title: '装入大理石块', station: 0, act: 'pour', desc: '在锥形瓶中放入几块大理石（CaCO₃），装好带导管的双孔塞。', wrong: '先加入大理石固体并塞紧导管，再加酸，避免气体逸散。' },
        { id: 'acid', title: '加入稀盐酸', station: 1, act: 'pour', desc: '经长颈漏斗加入稀盐酸至浸没下端管口，形成液封，观察持续冒出气泡。', wrong: '还需加入稀盐酸与 CaCO₃ 反应才能持续产生 CO₂，注意长颈漏斗下端要液封。' },
        { id: 'collect', title: '向上排空气法收集', station: 2, act: 'collect', desc: '将导管伸到集气瓶底部，因 CO₂ 密度大于空气，用向上排空气法收集。', wrong: 'CO₂ 比空气重，要先把导管伸到集气瓶底部向上排空气收集。' },
        { id: 'test', title: '通入澄清石灰水检验', station: 3, act: 'test', desc: '把气体通入澄清石灰水，生成白色 CaCO₃ 沉淀使溶液变浑浊，证明是 CO₂。', wrong: '最后把气体通入澄清石灰水，变浑浊才是 CO₂ 的特征检验。' }
      ]
    },
    {
      id: 'flame-test', name: '焰色反应与离子检验', short: '焰色反应', icon: '🔥', category: '离子检验', level: '进阶',
      accent: '#f2b84a', apparatus: null, custom: 'flame-test',
      intro: '用洁净铂丝分别蘸取钠盐、钾盐在酒精灯外焰灼烧，观察金属离子的特征焰色。',
      headline: '钠黄钾紫，特征焰色！',
      equation: 'Na⁺：黄色焰　｜　K⁺：紫色焰（透过蓝色钴玻璃滤去黄光）<br><b>原理：电子受热跃迁后回落，发射特征波长光（物理变化）</b>',
      outcome: '你完成了盐酸洗丝灼烧 → 钠盐黄焰 → 钾盐紫焰 → 记录清洗的离子检验流程。',
      knowledge: '每次蘸取样品前铂丝须用稀盐酸洗净并灼烧至火焰无色；观察钾的紫色焰必须透过蓝色钴玻璃滤去微量钠的黄光。',
      stations: [
        { name: '稀盐酸清洗', short: 'HCl', color: 0x4aa9de, prop: 'beaker', liquid: 0x9bd7ee },
        { name: '铂丝与酒精灯', short: 'Pt', color: 0xe8613c, prop: 'wire', liquid: 0xf2a13b },
        { name: '钠盐 NaCl', short: 'Na⁺', color: 0xf2b84a, prop: 'bottle', liquid: 0xffd35c },
        { name: '钾盐与钴玻璃', short: 'K⁺', color: 0x8a5cc9, prop: 'glass', liquid: 0x7e6bd0 }
      ],
      steps: [
        { id: 'clean', title: '铂丝盐酸洗净并灼烧至无色', station: 0, act: 'insert', desc: '将铂丝蘸稀盐酸后在酒精灯外焰反复灼烧，直至火焰恢复无色。', wrong: '先洗净铂丝并灼烧至无色，否则残留离子会干扰焰色判断。' },
        { id: 'sodium', title: '蘸取 NaCl 灼烧观察黄焰', station: 1, act: 'ignite', desc: '用洁净铂丝蘸取 NaCl 溶液置于外焰，观察明亮的黄色火焰。', wrong: '先蘸取 NaCl 灼烧，钠离子的特征焰色是明亮的黄色。' },
        { id: 'potassium', title: '蘸取 KCl 透过钴玻璃观察', station: 2, act: 'ignite', desc: '洗净铂丝后蘸 KCl 灼烧，透过蓝色钴玻璃滤去黄光，看到紫色火焰。', wrong: '检验钾离子要透过蓝色钴玻璃滤去钠的黄光，才能看清紫色焰。' },
        { id: 'record', title: '记录焰色并清洗收尾', station: 3, act: 'read', desc: '记录 Na⁺ 黄色、K⁺ 紫色，实验结束用稀盐酸洗净铂丝并灼烧至无色。', wrong: '最后记录特征焰色并把铂丝洗净归位，完成检验。' }
      ]
    }
  ];

  // 蛋仔实验室 v2：真实观测量、关键操作安全判定、仪器特写标注与实验报告。
  // 全部为分步对应的教学观测值（非实验测定值），与 3D 动画、仪表盘与实验报告同源。
  var eggV2 = {
    galvanic: {
      hazard: '稀硫酸具有腐蚀性，操作时佩戴护目镜；接线前先断开开关',
      observables: [
        { label: '电流表 I', value: '0.00', unit: 'mA', note: '烧杯中尚无电解质溶液，离子不能定向迁移', level: 0 },
        { label: 'Zn 电极', value: '−0.76', unit: 'V', note: '锌比氢活泼，将作负极失电子：Zn − 2e⁻ → Zn²⁺', level: 0.25 },
        { label: '开路电动势', value: '0.76', unit: 'V', note: '两极已插入稀硫酸，但外电路未闭合，无持续电流', level: 0.5 },
        { label: '电流表 I', value: '0.82', unit: 'mA', note: '闭合回路形成：电子由 Zn 经外电路流向 Cu，铜片表面析出 H₂ 气泡', level: 0.82 }
      ],
      check: {
        at: 3, title: '⚡ 外电路接线判定', danger: true,
        prompt: '用导线与电流表连接 Zn 片、Cu 片时，哪种接法规范且安全？',
        options: [
          { label: '先断开开关，Zn 接电流表负接线柱、Cu 接正接线柱后闭合', ok: true, why: '电子由负极 Zn 流出，电流由正极 Cu 经外电路流回；先断开再接线可防短路打火。' },
          { label: '不分极性直接把电流表并到烧杯两端', ok: false, why: '电流表应串联在外电路中，并联会造成短路并烧坏电表。' },
          { label: '带电接线，指针反偏不影响读数', ok: false, why: '指针反偏说明正负接线柱接反，须断开后对调，不可带电操作。' }
        ]
      },
      inspect: [
        { name: '稀硫酸电解质', text: 'H₂SO₄ 电离出自由移动的 H⁺ 与 SO₄²⁻，构成内电路' },
        { name: '锌片（负极）', text: 'Zn − 2e⁻ = Zn²⁺，发生氧化反应，锌片逐渐溶解' },
        { name: '铜片（正极）', text: '2H⁺ + 2e⁻ = H₂↑，发生还原反应，表面有气泡' },
        { name: '电流表与开关', text: '外电路闭合后指针偏转；断开时电流立即归零' }
      ],
      micro: { title: '原电池微观机理', flow: 'Zn → 2e⁻ → 外电路 → Cu；H⁺ 在 Cu 表面得电子', notes: ['负极 Zn 失电子溶解为 Zn²⁺', '电子沿导线定向移动形成电流', '正极 H⁺ 得电子生成 H₂ 气泡'] },
      report: { principle: '较活泼金属作负极发生氧化反应，较不活泼金属作正极发生还原反应，化学能转化为电能。', calc: '理论关系：每溶解 65.4 g Zn 放出 22.4 L H₂（标准状况）；本实验电流表读数 0.82 mA。', safety: '稀硫酸有腐蚀性；接线前断开开关，电流表串联且不得超量程。', conclusion: '闭合回路，电流产生了！' }
    },
    distillation: {
      hazard: '加热与玻璃仪器高温烫伤风险；冷凝水须先通后热、下进上出',
      observables: [
        { label: '烧瓶液位', value: '60', unit: '%', note: '粗盐水与沸石加入量不超过容积 2/3，沸石防止暴沸', level: 0.6 },
        { label: '水银球位置', value: '支管口', unit: '齐平', note: '水银球上沿与支管口下沿齐平，测馏出蒸气温度', level: 0.55 },
        { label: '蒸气温度', value: '100.0', unit: '℃', note: '水沸腾后温度稳定在 100 ℃ 左右，冷凝水下进上出充满夹层', level: 0.9 },
        { label: '馏出液体积', value: '25.0', unit: 'mL', note: 'NaCl 不挥发留在烧瓶，接收瓶中得到纯净水', level: 1 }
      ],
      check: {
        at: 2, title: '💧 冷凝水方向判定', danger: true,
        prompt: '点灯加热前，冷凝水应该怎么接、怎么开？',
        options: [
          { label: '下口进水、上口出水，先通冷凝水再点灯', ok: true, why: '下进上出可让夹层充满水并逆流换热；先通水避免热蒸气骤然进入干冷管导致炸裂与逸散。' },
          { label: '上口进水、下口出水，先点灯再开水', ok: false, why: '上进下出夹层下半部会留空气，冷凝面积骤减，且热蒸气先到易烫伤。' },
          { label: '只要注满一次冷凝水即可，不必持续流通', ok: false, why: '水会迅速升温失去冷凝能力，必须持续流动带走热量。' }
        ]
      },
      inspect: [
        { name: '蒸馏烧瓶与沸石', text: '液体不超过 2/3；沸石提供汽化中心防止暴沸' },
        { name: '温度计水银球', text: '上沿与蒸馏烧瓶支管口下沿齐平，读的是蒸气温度' },
        { name: '冷凝水进出口', text: '下口进、上口出，保证夹层充满水并充分换热' },
        { name: '牛角管与接收瓶', text: '馏出液顺牛角管流入洁净接收瓶，盐分留在烧瓶' }
      ],
      micro: { title: '蒸馏微观机理', flow: 'H₂O(l) → H₂O(g) →（冷凝）H₂O(l)；NaCl 留在烧瓶', notes: ['加热使水分子克服分子间作用力汽化', 'Na⁺、Cl⁻ 不挥发，留在残液中', '蒸气在冷凝夹层放热液化'] },
      report: { principle: '利用液态混合物各组分沸点差进行分离，水的沸点 100 ℃，NaCl 沸点约 1465 ℃。', calc: '温度计稳定在 100.0 ℃ 表明馏出物为水；25.0 mL 馏出液中不含 NaCl。', safety: '先通冷凝水后点灯，下进上出；不可蒸干，防烧瓶炸裂。', conclusion: '沸点差让水纯净馏出！' }
    },
    titration: {
      hazard: 'NaOH 具强腐蚀性；滴定时控制半滴终点并平视凹液面读数',
      observables: [
        { label: '待测液 V(HCl)', value: '20.00', unit: 'mL', note: '移液管准确移取；锥形瓶内残留少量蒸馏水不影响物质的量', level: 0.4 },
        { label: '滴定管初读数', value: '0.00', unit: 'mL', note: '碱式滴定管先用标准液润洗，尖嘴气泡已排尽', level: 0 },
        { label: '终点 pH', value: '8.35', unit: 'pH', note: '酚酞呈浅红色且 30 秒不褪，恰好达到滴定终点', level: 0.84 },
        { label: '计算 c(HCl)', value: '0.1000', unit: 'mol/L', note: '消耗 0.1000 mol/L NaOH 20.00 mL，1:1 中和', level: 0.9 }
      ],
      check: {
        at: 2, title: '🧪 滴定终点判定', danger: false,
        prompt: '接近滴定终点（溶液局部刚现浅红）时，规范操作是？',
        options: [
          { label: '放慢为半滴加入，冲洗锥形瓶内壁并摇匀，浅红 30 s 不褪即停', ok: true, why: '半滴控制防止过量；冲洗内壁确保附着液滴参与反应，30 s 不褪是真终点判据。' },
          { label: '一次快速加到深红色，颜色越明显越好', ok: false, why: '深红说明 NaOH 过量，会导致测定浓度偏高。' },
          { label: '尖嘴气泡不必排，最后读数相减即可', ok: false, why: '气泡排出时会被误计为消耗体积，造成系统误差。' }
        ]
      },
      inspect: [
        { name: '碱式滴定管', text: '标准液润洗 2～3 次，排尽尖嘴气泡，初读数平视凹液面最低点' },
        { name: '锥形瓶与酚酞', text: '酸性无色，过量半滴 NaOH 即呈浅红色且 30 s 不褪' },
        { name: '滴定台与白纸', text: '锥形瓶下垫白纸便于准确辨认颜色突变' },
        { name: '刻度读数', text: '视线与凹液面最低处相平，读到 0.01 mL' }
      ],
      micro: { title: '中和反应微观机理', flow: 'H⁺ + OH⁻ → H₂O；Na⁺、Cl⁻ 留在溶液中', notes: ['酚酞在 pH < 8.2 时无色', '终点时 OH⁻ 略过量使 pH 跃升至约 8.3', '每 1 mol H⁺ 恰好消耗 1 mol OH⁻'] },
      report: { principle: '强酸强碱按 1:1 完全中和，以酚酞颜色突跃指示终点。', calc: 'c(HCl) = c(NaOH) × V(NaOH) / V(HCl) = 0.1000 × 20.00 / 20.00 = 0.1000 mol/L。', safety: 'NaOH 具腐蚀性，滴定时佩戴护目镜；读数平视凹液面最低处。', conclusion: '半滴之差，浓度见分晓！' }
    },
    filtration: {
      hazard: '蒸发皿与热滤液高温；过滤严禁液面高于滤纸边缘',
      observables: [
        { label: 'NaCl 溶解率', value: '86', unit: '%', note: '加水并用玻璃棒搅拌，NaCl 进入溶液，泥沙不溶', level: 0.86 },
        { label: '滤纸状态', value: '紧贴', unit: '无气泡', note: '对折两次成圆锥，一边三层一边一层，润湿贴壁', level: 0.5 },
        { label: '滤液浊度', value: '0.5', unit: 'NTU', note: '遵守「一贴二低三靠」，滤液澄清透明无泥沙', level: 0.95 },
        { label: '精盐收率', value: '91', unit: '%', note: '出现较多固体时停火，利用余热蒸干避免飞溅', level: 0.91 }
      ],
      check: {
        at: 2, title: '🧂 过滤「三靠」判定', danger: false,
        prompt: '向漏斗倾倒悬浊液时，哪项符合「一贴二低三靠」？',
        options: [
          { label: '烧杯尖嘴靠玻璃棒、玻璃棒靠三层滤纸、漏斗下端靠烧杯内壁', ok: true, why: '玻璃棒引流防外洒，三层滤纸一侧更厚不易破，漏斗下端贴壁防液滴飞溅。' },
          { label: '玻璃棒抵一层滤纸、漏斗悬空滴落，液面可略高于滤纸', ok: false, why: '一层滤纸易被戳破，液面高于滤纸会让泥沙从缝隙直接漏下。' },
          { label: '直接快速倾倒，不需要玻璃棒', ok: false, why: '直接倾倒容易溅出并使液面超过滤纸边缘，过滤失败。' }
        ]
      },
      inspect: [
        { name: '滤纸与漏斗', text: '滤纸紧贴漏斗壁，液面低于滤纸边缘，滤纸边缘低于漏斗边缘' },
        { name: '玻璃棒引流', text: '烧杯尖嘴靠玻璃棒，玻璃棒轻靠三层滤纸一侧' },
        { name: '漏斗颈与承接烧杯', text: '漏斗下端管口紧贴烧杯内壁，防止滤液飞溅' },
        { name: '蒸发皿与余热', text: '出现较多固体时停止加热，用余热蒸干' }
      ],
      micro: { title: '过滤微观机理', flow: 'NaCl(aq) + 泥沙 → 滤纸孔隙 → 澄清 NaCl(aq)；泥沙被截留', notes: ['滤纸孔隙允许水合离子通过', '泥沙颗粒大于孔隙被截留', '蒸发时水分子逸出，Na⁺ 与 Cl⁻ 结晶为 NaCl'] },
      report: { principle: '利用溶解性差异与滤纸孔径筛分实现固液分离，再蒸发结晶回收食盐。', calc: '本轮精盐收率 91%，滤液浊度 0.5 NTU，泥沙去除完全。', safety: '热滤液转移防烫伤；蒸发出现较多固体即停火，用余热蒸干。', conclusion: '泥沙尽去，精盐析出！' }
    },
    separatory: {
      hazard: 'CCl₄ 挥发有毒且密度大；振荡后必须及时倒置放气',
      observables: [
        { label: '水相颜色', value: '棕黄', unit: 'I₂(aq)', note: '碘在水中溶解度较小，呈棕黄色', level: 0.3 },
        { label: '萃取剂密度', value: '1.59', unit: 'g/cm³', note: 'CCl₄ 与水不互溶且密度大于水，位于下层', level: 0.6 },
        { label: '振荡放气', value: '3', unit: '次', note: '倒置振荡并间歇旋开活塞泄压，防止塞子冲出', level: 0.75 },
        { label: '分层结果', value: '紫红下层', unit: 'CCl₄', note: 'I₂ 在 CCl₄ 中溶解度约为水中的 85 倍，上层水相近乎无色', level: 1 }
      ],
      check: {
        at: 2, title: '🫗 萃取放气安全判定', danger: true,
        prompt: '盖紧分液漏斗倒置振荡时，为什么要间歇旋开活塞？',
        options: [
          { label: '释放 CCl₄ 挥发造成的内压，防止玻璃塞被冲出', ok: true, why: '振荡使挥发加剧，漏斗内压升高；倒置朝向无人处旋开活塞放气是标准安全操作。' },
          { label: '让空气进入以便再补加水相', ok: false, why: '萃取过程不需要补加水，放气是为了泄压。' },
          { label: '让两相混合得更浑浊以加快萃取', ok: false, why: '放气与混合无关，过度浑浊反而延长静置分层时间。' }
        ]
      },
      inspect: [
        { name: '玻璃塞与漏斗口', text: '检漏后使用；倒置振荡时一手压紧玻璃塞、一手托住活塞' },
        { name: '活塞与放气方向', text: '倒置后朝向无人处旋开活塞放气，避免正对他人' },
        { name: '下层 CCl₄ 相', text: '密度 1.59 g/cm³ 大于水，溶有 I₂ 呈紫红色，由活塞放出' },
        { name: '上层水相', text: '密度小位于上层，分液后应从上口倒出，不可经活塞放出' }
      ],
      micro: { title: '萃取分配微观机理', flow: 'I₂(aq) ⇌ I₂(CCl₄)；分配系数 K ≈ 85', notes: ['I₂ 在两相间动态分配', 'CCl₄ 与水不互溶、密度更大', '多次少量萃取比一次大量萃取更高效'] },
      report: { principle: '利用溶质在两种互不相溶溶剂中溶解度差异实现转移与分离。', calc: 'K = c(I₂ in CCl₄) / c(I₂ in H₂O) ≈ 85；下层紫红 CCl₄ 相由活塞放出，上层水相从上口倒出。', safety: 'CCl₄ 有毒且易挥发，在通风橱操作；倒置振荡朝向无人处放气。', conclusion: '紫红下层，萃取成功！' }
    },
    reflux: {
      hazard: '乙醇与乙酸乙酯易燃，严禁明火直烧；浓硫酸缓慢沿壁加入',
      observables: [
        { label: '反应物配比', value: '乙醇过量', unit: '投料', note: '乙醇过量推动酯化平衡向右移动，提高乙酸转化率', level: 0.35 },
        { label: '浓硫酸用量', value: '2.0', unit: 'mL', note: '沿烧瓶壁缓慢加入并不断振荡，防剧烈放热飞溅', level: 0.45 },
        { label: '回流冷凝水', value: '下进上出', unit: '持续', note: '球形冷凝管增大冷凝面积， volatile 组分回流不损失', level: 0.7 },
        { label: '水浴温度', value: '80', unit: '℃', note: '温和保持微沸 15 min，无明火，冷凝液滴持续回流', level: 0.85 }
      ],
      check: {
        at: 3, title: '🧴 易燃体系加热判定', danger: true,
        prompt: '加热含乙醇、乙酸乙酯的反应液，哪种方式安全规范？',
        options: [
          { label: '水浴加热（≤80 ℃）并保持冷凝水流通，严禁明火', ok: true, why: '乙醇与乙酸乙酯蒸气易燃，水浴控温均匀且无明火；持续冷凝可防止挥发损失。' },
          { label: '用酒精灯直接灼烧烧瓶底部，升温更快', ok: false, why: '易燃蒸气遇明火可能引燃或爆燃，严禁直火加热。' },
          { label: '关闭冷凝水让蒸气逸出，减少回流', ok: false, why: '反应物和产物会大量挥发损失，产率下降且污染空气。' }
        ]
      },
      inspect: [
        { name: '圆底烧瓶与沸石', text: '投料后加沸石防暴沸；浓硫酸须沿壁缓慢加入' },
        { name: '球形冷凝管', text: '垂直安装夹在中上部，冷凝水下进上出' },
        { name: '水浴锅', text: '温和均匀加热，避免明火直烧易燃有机物' },
        { name: '回流液滴', text: '蒸气冷凝后流回烧瓶，减少乙醇与乙酸乙酯损失' }
      ],
      micro: { title: '酯化平衡微观机理', flow: 'CH₃COOH + C₂H₅OH ⇌ CH₃COOC₂H₅ + H₂O', notes: ['浓硫酸兼作催化剂与吸水剂', '过量乙醇推动可逆平衡右移', '冷凝回流减少挥发损失'] },
      report: { principle: '羧酸与醇在酸催化下发生可逆酯化反应，浓硫酸催化并吸水，冷凝回流提高产率。', calc: '可逆平衡：增大乙醇浓度与不断回流 volatile 组分均使平衡向生成乙酸乙酯方向移动。', safety: '浓硫酸沿壁缓加；乙醇与乙酸乙酯易燃，必须水浴加热并禁明火。', conclusion: '果香酯化，回流守恒！' }
    },
    chromatography: {
      hazard: '展开剂易燃易挥发，层析缸须加盖密封并远离火源',
      observables: [
        { label: '铅笔基线', value: '1.0', unit: 'cm', note: '距滤纸底端 1 cm，须高于展开剂液面；不可用钢笔', level: 0.2 },
        { label: '点样斑点', value: '2', unit: 'mm', note: '毛细管点样，干后重复 3～5 次，斑点小而浓', level: 0.4 },
        { label: '展开剂液面', value: '< 基线', unit: '密封', note: '层析缸加盖防挥发，展开剂不能没过基线', level: 0.65 },
        { label: '色素带顺序', value: '橙黄→黄→蓝绿→黄绿', unit: '4 带', note: '自上而下：胡萝卜素、叶黄素、叶绿素 a、叶绿素 b', level: 1 }
      ],
      check: {
        at: 2, title: '🍃 层析基线判定', danger: false,
        prompt: '把滤纸条悬挂进层析缸时，为什么基线必须高于展开剂液面？',
        options: [
          { label: '防止色素直接溶解到展开剂槽中，确保随前沿上行分离', ok: true, why: '若基线被浸入，色素会直接扩散进缸底溶剂，滤纸上无法形成清晰色带。' },
          { label: '防止滤纸被浸湿后变软撕裂', ok: false, why: '滤纸下端本来就要浸入展开剂，关键是斑点不能浸入。' },
          { label: '让展开剂更快挥发到顶端', ok: false, why: '层析依靠毛细上升与密封饱和蒸气，而非挥发。' }
        ]
      },
      inspect: [
        { name: '铅笔基线', text: '距底端约 1 cm；石墨不溶于展开剂，钢笔墨水会扩散' },
        { name: '毛细点样斑', text: '斑点小而浓，干后重复点样，避免拖尾' },
        { name: '层析缸与密封盖', text: '展开剂液面低于基线，加盖保持缸内蒸气饱和' },
        { name: '四条色素带', text: '胡萝卜素溶解度最大跑最远，叶绿素 b 吸附最强最慢' }
      ],
      micro: { title: '纸上层析微观机理', flow: '固定相（滤纸吸附水）/ 流动相（展开剂）；溶解度 × 吸附力决定 Rf', notes: ['溶解度大、吸附弱 → Rf 大、迁移快', '胡萝卜素（橙黄）Rf 最大', '叶绿素 b（黄绿）Rf 最小'] },
      report: { principle: '各色素在固定相与流动相间的分配与吸附能力不同，随展开剂上行速度不同而分离。', calc: '迁移顺序：胡萝卜素 > 叶黄素 > 叶绿素 a > 叶绿素 b；观察到自上而下四条清晰色带。', safety: '展开剂挥发易燃，层析缸加盖密封并远离火源。', conclusion: '四条色带，层层分明！' }
    },
    sublimation: {
      hazard: '水浴温度必须低于碘熔点 113.5 ℃；碘蒸气有刺激性',
      observables: [
        { label: '碘晶体用量', value: '0.2', unit: 'g', note: '薄层铺开便于均匀受热，减少飞溅损失', level: 0.25 },
        { label: '冷面温度', value: '18', unit: '℃', note: '表面皿盛冷水作凝华面，温差驱动碘蒸气沉积', level: 0.4 },
        { label: '水浴温度', value: '85', unit: '℃', note: '低于碘熔点 113.5 ℃，保证固态直接变为蒸气', level: 0.75 },
        { label: '凝华产物', value: '针状晶簇', unit: 'I₂(s)', note: '表面皿底部出现带金属光泽的紫黑色针状晶体', level: 1 }
      ],
      check: {
        at: 2, title: '💜 升华温控判定', danger: false,
        prompt: '加热碘晶体时，为什么选择温水浴而不是酒精灯直接灼烧？',
        options: [
          { label: '水浴温度低于碘熔点 113.5 ℃，避免熔化，保证直接升华', ok: true, why: '控制温度低于熔点是观察「固→气→固」相变的关键，直火会局部超过熔点。' },
          { label: '直火能让碘熔化得更快，便于观察紫气', ok: false, why: '熔化后是液态碘沸腾，不再是升华现象，且有碘蒸气骤然逸散风险。' },
          { label: '水浴能让碘与氧气反应生成紫色气体', ok: false, why: '升华与凝华都是物理变化，紫色气体是 I₂(g)，并非新物质。' }
        ]
      },
      inspect: [
        { name: '蒸发皿与碘层', text: '碘晶体薄层铺开，受热均匀' },
        { name: '冷水表面皿', text: '作为凝华冷面，底部温度低使 I₂(g) 直接变为针状晶体' },
        { name: '温水浴', text: '温度控制在 85 ℃ 左右，低于碘的熔点 113.5 ℃' },
        { name: '凝华晶簇', text: '具金属光泽的紫黑色针状 I₂ 晶体，可用于提纯易升华物质' }
      ],
      micro: { title: '升华与凝华微观机理', flow: 'I₂(s) →（吸热）I₂(g) →（遇冷放热）I₂(s)', notes: ['碘分子从晶格直接逸出成为气体', '跳过液态，属于物理变化', '冷水表面皿提供凝华成核界面'] },
      report: { principle: '碘在低于熔点的温度下蒸气压已足够高，可直接升华，遇冷凝华提纯。', calc: '水浴 85 ℃ < 熔点 113.5 ℃，排除熔化路径；冷面 18 ℃ 促使针状晶簇析出。', safety: '碘蒸气有刺激性，在通风处操作；勿用明火直烧。', conclusion: '紫气升腾，凝华成晶！' }
    },
    rotavap: {
      hazard: '减压玻璃器皿须检漏；结束时先解除真空再停机以防倒吸',
      observables: [
        { label: '蒸发瓶装液', value: '≤ 1/2', unit: '容积', note: '不超过半满，防止旋转时液体冲入冷凝管', level: 0.45 },
        { label: '水浴 / 转速', value: '40 / 120', unit: '℃ / rpm', note: '温和加热并旋转成膜，增大蒸发面积保护热敏成分', level: 0.5 },
        { label: '真空度', value: '−0.09', unit: 'MPa', note: '减压使溶剂沸点显著下降，可在低温平稳蒸出', level: 0.85 },
        { label: '浓缩体积', value: '50 → 8', unit: 'mL', note: '无明显馏出后先放气解除真空再停转，防倒吸', level: 0.95 }
      ],
      check: {
        at: 3, title: '🌀 旋蒸停机顺序判定', danger: true,
        prompt: '旋转蒸发结束时的规范停机顺序是？',
        options: [
          { label: '先缓慢放气解除真空，再停止旋转与水浴加热', ok: true, why: '带真空直接停转易导致溶剂倒吸或压力突变引起玻璃件脱落。' },
          { label: '先停转停热，再慢慢放气', ok: false, why: '真空状态下静止易暴沸、倒吸，且瓶内残液可能冲入冷凝管。' },
          { label: '直接拔掉真空管，立刻取下蒸发瓶', ok: false, why: '骤然进气与热瓶口有烫伤和玻璃破损风险。' }
        ]
      },
      inspect: [
        { name: '旋转蒸发瓶', text: '不超过半满，倾斜旋转在瓶壁形成均匀液膜' },
        { name: '恒温水浴锅', text: '约 40 ℃ 温和加热，适合热敏性天然产物' },
        { name: '真空表与放气阀', text: '先建立真空再加热；结束时先放气解除真空' },
        { name: '冷凝回收瓶', text: '蒸出的溶剂经冷凝回收，避免进入实验室空气' }
      ],
      micro: { title: '减压旋蒸微观机理', flow: '低压 → 沸点下降 → 液膜低温汽化 → 冷凝回收', notes: ['旋转成膜增大气液接触面积', '真空降低外界压强，沸点随之下降', '先放气再停转避免倒吸'] },
      report: { principle: '减压降低溶剂沸点，旋转形成薄膜增大蒸发面积，实现热敏提取液的低温快速浓缩。', calc: '体积由 50 mL 浓缩至 8 mL（浓缩约 6.3 倍），真空度 −0.09 MPa，水浴 40 ℃。', safety: '玻璃接口先检漏并涂真空脂；结束时先解除真空再停转。', conclusion: '减压旋蒸，温和浓缩！' }
    },
    crystallization: {
      hazard: '热溶液与蒸发皿高温；蒸发至晶膜出现即停，勿蒸干',
      observables: [
        { label: 'CuSO₄ 溶液', value: '蓝色', unit: 'Cu²⁺', note: 'CuO + H₂SO₄ = CuSO₄ + H₂O，Cu²⁺ 水合呈蓝色', level: 0.35 },
        { label: '趁热过滤', value: '70', unit: '℃', note: '除去过量 CuO 与不溶杂质，防止 CuSO₄ 提前结晶损失', level: 0.55 },
        { label: '液面晶膜', value: '出现', unit: '近饱和', note: '蒸发浓缩至表面刚出现薄晶膜即停止加热', level: 0.8 },
        { label: '培养晶体', value: 'CuSO₄·5H₂O', unit: '三斜', note: '缓慢冷却并投入晶种，长出大而完整的蓝色胆矾', level: 1 }
      ],
      check: {
        at: 2, title: '🔵 蒸发终点判定', danger: false,
        prompt: '蒸发浓缩 CuSO₄ 滤液时，应在什么时候停止加热？',
        options: [
          { label: '液面刚出现薄晶膜即停热，缓慢冷却再投晶种', ok: true, why: '此时接近饱和，缓慢冷却可长出完整大晶体；蒸干会失去结晶水并导致飞溅。' },
          { label: '蒸到完全干燥，得到蓝色粉末', ok: false, why: '蒸干会使晶体细小、失去结晶水变成白色无水 CuSO₄，且易飞溅。' },
          { label: '一沸腾就立刻倒出冷却，无需浓缩', ok: false, why: '浓度远未达到饱和，冷却后几乎不会析晶。' }
        ]
      },
      inspect: [
        { name: '酸溶烧杯', text: 'CuO 与稀硫酸反应生成蓝色 CuSO₄ 溶液' },
        { name: '趁热过滤', text: '滤去过量 CuO，避免温度下降使产品提前析出在滤纸上' },
        { name: '蒸发皿晶膜', text: '液面出现薄晶膜表明接近饱和，应立即停热' },
        { name: '晶种与三斜晶体', text: '缓慢冷却并投晶种，培养 CuSO₄·5H₂O 蓝色大晶体' }
      ],
      micro: { title: '结晶微观机理', flow: 'Cu²⁺ + SO₄²⁻ + 5H₂O → CuSO₄·5H₂O(s)', notes: ['浓缩使离子积超过溶度积', '缓慢冷却利于晶核长大而非爆发成核', '晶种提供规整成核界面'] },
      report: { principle: '先酸溶制备 CuSO₄，再趁热过滤、蒸发浓缩、冷却结晶培养五水硫酸铜。', calc: 'CuO + H₂SO₄ = CuSO₄ + H₂O；CuSO₄ + 5H₂O = CuSO₄·5H₂O（蓝色三斜晶体）。', safety: '趁热过滤防烫；蒸发至出现晶膜即停火，严禁蒸干。', conclusion: '蓝色胆矾，棱角生辉！' }
    },
    'gas-prep': {
      hazard: '稀盐酸具刺激性；长颈漏斗下端必须液封，导气管畅通',
      observables: [
        { label: '大理石质量', value: '10.0', unit: 'g', note: '先装固体并塞紧带导管的双孔塞，再经漏斗加酸', level: 0.3 },
        { label: '长颈漏斗', value: '液封', unit: '浸没', note: '下端管口浸入液面以下，防止 CO₂ 从漏斗口逸出', level: 0.55 },
        { label: '收集方式', value: '向上排空气', unit: 'CO₂', note: 'CO₂ 密度 1.98 g/L 大于空气且能溶于水，导管伸至集气瓶底', level: 0.8 },
        { label: '石灰水检验', value: '变浑浊', unit: 'CaCO₃↓', note: 'CO₂ + Ca(OH)₂ = CaCO₃↓ + H₂O，生成白色沉淀', level: 1 }
      ],
      check: {
        at: 1, title: '🫧 气密与液封判定', danger: false,
        prompt: '经长颈漏斗加入稀盐酸时，为什么漏斗下端必须浸没在液面以下？',
        options: [
          { label: '形成液封，防止生成的 CO₂ 从漏斗口逸散', ok: true, why: '若下端露出液面，容器内正压会把气体从漏斗口推出，集气瓶中收集不到 CO₂。' },
          { label: '让盐酸与大理石反应更慢一些', ok: false, why: '反应速率由酸浓度与接触面积决定，与液封无关。' },
          { label: '便于观察大理石的颜色变化', ok: false, why: '液封的目的是保证装置气密，与颜色观察无关。' }
        ]
      },
      inspect: [
        { name: '锥形瓶与大理石', text: 'CaCO₃ 固体先装，塞紧双孔塞后再加稀盐酸' },
        { name: '长颈漏斗液封', text: '下端管口必须浸没液面以下，阻断气体逸出通道' },
        { name: '集气瓶与导管', text: '导管伸到集气瓶底部，向上排空气收集密度较大的 CO₂' },
        { name: '澄清石灰水', text: '通入 CO₂ 生成 CaCO₃ 白色沉淀，溶液变浑浊' }
      ],
      micro: { title: '制气与检验微观机理', flow: 'CaCO₃ + 2HCl → CaCl₂ + H₂O + CO₂↑；CO₂ + Ca(OH)₂ → CaCO₃↓ + H₂O', notes: ['不能用稀硫酸代替盐酸：CaSO₄ 微溶覆膜会阻止反应', 'CO₂ 密度大于空气且能溶于水，故向上排空气收集', 'CaCO₃ 白色沉淀是 CO₂ 的特征检验'] },
      report: { principle: '块状大理石与稀盐酸常温反应制 CO₂，向上排空气收集并用澄清石灰水检验。', calc: 'CaCO₃ + 2HCl = CaCl₂ + H₂O + CO₂↑；CO₂ + Ca(OH)₂ = CaCO₃↓ + H₂O。', safety: '稀盐酸具刺激性，加酸防飞溅；检查装置气密性与长颈漏斗液封。', conclusion: '石灰水变浑浊，CO₂ 确认！' }
    },
    'flame-test': {
      hazard: '灼烧铂丝防烫伤；透过蓝色钴玻璃观察钾焰以滤去钠黄光',
      observables: [
        { label: '铂丝灼烧', value: '无色焰', unit: '洁净', note: '稀盐酸洗净后灼烧至火焰恢复无色，排除残留离子干扰', level: 0.15 },
        { label: 'Na⁺ 特征焰', value: '黄色', unit: '589 nm', note: '钠离子受热发射特征黄光，火焰明亮', level: 0.6 },
        { label: 'K⁺ 特征焰', value: '紫色', unit: '钴玻璃', note: '透过蓝色钴玻璃滤去微量钠黄光，可见钾的紫色焰', level: 0.85 },
        { label: '检验结论', value: 'Na 黄 / K 紫', unit: '物理变化', note: '电子受热跃迁后回落发射特征波长光，无新物质生成', level: 1 }
      ],
      check: {
        at: 2, title: '🔥 钴玻璃使用判定', danger: false,
        prompt: '观察钾盐的紫色焰色时，为什么要透过蓝色钴玻璃？',
        options: [
          { label: '滤去微量钠离子产生的强黄光，避免掩盖钾的紫色焰', ok: true, why: '钠的黄色焰极灵敏且强度高，钴玻璃选择性吸收黄光，使钾的紫色可见。' },
          { label: '让酒精灯外焰温度更高', ok: false, why: '钴玻璃不改变火焰温度，只起滤光作用。' },
          { label: '防止铂丝被烧断', ok: false, why: '铂丝耐高温，与是否使用钴玻璃无关。' }
        ]
      },
      inspect: [
        { name: '酒精灯外焰', text: '外焰温度最高、燃烧充分，用于灼烧铂丝' },
        { name: '洁净铂丝', text: '每次蘸样前用稀盐酸洗净并灼烧至火焰无色' },
        { name: '蓝色钴玻璃', text: '滤去钠的 589 nm 黄光，便于观察钾的紫色焰' },
        { name: '特征焰色', text: 'Na⁺ 黄色、K⁺ 紫色，属原子发射光谱现象（物理变化）' }
      ],
      micro: { title: '焰色反应微观机理', flow: '离子受热 → 电子跃迁至激发态 → 回落基态 → 发射特征波长光子', notes: ['Na⁺ 发射 589 nm 附近黄光', 'K⁺ 紫色焰易被微量钠黄光掩盖', '无新物质生成，属物理变化'] },
      report: { principle: '金属离子中电子受热跃迁后回落，发射特征波长的光，可用于阳离子定性检验。', calc: 'Na⁺：明亮黄色（589 nm）；K⁺：紫色（透过蓝色钴玻璃滤黄光后观察）。', safety: '灼烧后的铂丝与灯芯高温防烫；每次换样前须盐酸洗丝并灼烧至无色。', conclusion: '钠黄钾紫，特征焰色！' }
    }
  };
  eggScenes.forEach(function (sc) {
    var v2 = eggV2[sc.id];
    if (v2) Object.assign(sc, v2);
  });

  var egg = {
    title: '蛋仔实验室', experiment: eggScenes[0].name,
    intro: eggScenes[0].intro,
    steps: eggScenes[0].steps,
    scenes: eggScenes,
    achievements: [
      { id: 'first', icon: '🥚', name: '初入实验室', desc: '完成任意 1 个实验' },
      { id: 'clean', icon: '🛡️', name: '零失误规范操作', desc: '任意实验 0 顺序错误完成' },
      { id: 'safety', icon: '⚠️', name: '安全之星', desc: '考核模式 3 次关键操作全部判定正确' },
      { id: 'half', icon: '🔬', name: '半程研究员', desc: '完成 6 个不同实验' },
      { id: 'all', icon: '🏆', name: '实验全能王', desc: '完成全部 12 个实验' },
      { id: 's_rank', icon: '⭐', name: 'S 级实验家', desc: '任意实验获得 S 评级' }
    ]
  };

  X.DATA = {
    meta: {
      brand: '学补', title: '3D 立体书', course: '化工材料专业 · 基础化学与实验',
      edition: '交互增强版', totalPages: pages.length
    },
    chapters: [
      { id: 'ch1', title: '第一章　分子构型与物质性质', short: '分子构型与物质性质', spreads: [0, 1] },
      { id: 'ch2', title: '第二章　有机合成与材料', short: '有机合成与材料', spreads: [2] },
      { id: 'ch3', title: '第三章　实验探究与定量分析', short: '实验探究与定量分析', spreads: [3, 4] }
    ],
    spreads: [
      { title: '构型决定性质', chapter: '第一章', pages: [0, 1] },
      { title: '从杂化到不饱和键', chapter: '第一章', pages: [2, 3] },
      { title: '官能团与酯化反应', chapter: '第二章', pages: [4, 5] },
      { title: '原电池与蒸馏实验', chapter: '第三章', pages: [6, 7] },
      { title: '滴定与综合探究', chapter: '第三章', pages: [8, 9] }
    ],
    models: models,
    pages: pages,
    quizzes: quizzes,
    graph: graph,
    egg: egg
  };
})(window);


/* ===== src/extra-models.js ===== */
/* 自动生成：scripts/make_extra_js.py — 精标有机分子（RDKit）与扩展装置/谱图/轨道模型元数据 */
(function(root){
  var X = root.Xuebu = root.Xuebu || {}; if (!X.DATA) return; var D = X.DATA; var M = D.models = D.models || {};
  var extraMols = [{"id":"benzene","type":"molecule","builder":"graph","graph":{"a":[["C",0.811,-1.135,0.013],["C",1.388,0.134,-0.024],["C",0.578,1.269,-0.037],["C",-0.811,1.135,-0.013],["C",-1.388,-0.134,0.024],["C",-0.578,-1.269,0.037],["H",1.442,-2.019,0.024],["H",2.47,0.238,-0.043],["H",1.028,2.258,-0.067],["H",-1.442,2.019,-0.024],["H",-2.47,-0.238,0.043],["H",-1.028,-2.258,0.067]],"b":[[0,1,1.5],[1,2,1.5],[2,3,1.5],[3,4,1.5],[4,5,1.5],[5,0,1.5],[0,6,1],[1,7,1],[2,8,1],[3,9,1],[4,10,1],[5,11,1]]},"name":"C₆H₆","cn":"苯","formula":"C6H6","tagline":"芳香环 · π 电子离域","color":"#2fa78f","keywords":["苯","芳香性","苯环","芳烃","C6H6","C6H6","苯"],"metrics":[{"label":"分子式","value":"C6H6","note":"RDKit 三维构象 · 显式全氢"},{"label":"键长范围","value":"1.09–1.39 Å","note":"三维构象实测距离"},{"label":"键角范围","value":"120.0°","note":"全部成键角（含 H）"}],"summary":"苯环是平面正六边形，6 个碳均为 sp² 杂化，6 个 p 轨道侧向重叠形成闭合大 π 键（π₆⁶）。键长完全等同，介于单键和双键之间。","principle":"苯不易发生加成而容易发生亲电取代；闭环离域能（约 150 kJ/mol）赋予它显著的芳香稳定性。","src":"rdkit"},{"id":"methane","type":"molecule","builder":"graph","graph":{"a":[["C",0.0,0.0,0.0],["H",-0.674,0.855,-0.092],["H",-0.396,-0.839,-0.576],["H",0.084,-0.286,1.051],["H",0.986,0.271,-0.383]],"b":[[0,1,1],[0,2,1],[0,3,1],[0,4,1]]},"name":"CH₄","cn":"甲烷","formula":"CH4","tagline":"正四面体 · sp³ 杂化","color":"#2fa78f","keywords":["甲烷","CH4","正四面体","CH4","甲烷"],"metrics":[{"label":"分子式","value":"CH4","note":"RDKit 三维构象 · 显式全氢"},{"label":"键长范围","value":"1.09–1.09 Å","note":"三维构象实测距离"},{"label":"键角范围","value":"109.5°","note":"全部成键角（含 H）"}],"summary":"甲烷是最简单的烷烃，碳原子以 4 个等同的 sp³ 杂化轨道与 4 个氢成键，构型为正四面体。","principle":"四个 C—H σ 键等价，键角严格 109.5°；甲烷是天然气主要成分，室温下化学性质相对稳定。","src":"rdkit"},{"id":"ethane","type":"molecule","builder":"graph","graph":{"a":[["C",-0.756,0.003,-0.022],["C",0.756,-0.003,0.022],["H",-1.17,-0.1,0.985],["H",-1.124,0.938,-0.453],["H",-1.125,-0.827,-0.632],["H",1.125,0.827,0.632],["H",1.17,0.099,-0.985],["H",1.124,-0.938,0.453]],"b":[[0,1,1],[0,2,1],[0,3,1],[0,4,1],[1,5,1],[1,6,1],[1,7,1]]},"name":"C₂H₆","cn":"乙烷","formula":"C2H6","tagline":"sp³—sp³ · 可绕 C—C 单键旋转","color":"#2fa78f","keywords":["乙烷","构象","交叉式","重叠式","C2H6","乙烷"],"metrics":[{"label":"分子式","value":"C2H6","note":"RDKit 三维构象 · 显式全氢"},{"label":"键长范围","value":"1.09–1.51 Å","note":"三维构象实测距离"},{"label":"键角范围","value":"108°–111°","note":"全部成键角（含 H）"}],"summary":"乙烷由两个四面体碳通过 C—C σ 键相连，绕单键旋转产生交叉式与重叠式构象。","principle":"交叉式构象比重叠式能量低约 12 kJ/mol，能垒小所以室温下构象快速互变。","src":"rdkit"},{"id":"acetylene","type":"molecule","builder":"graph","graph":{"a":[["C",-0.598,0.236,0.011],["C",0.598,0.149,-0.011],["H",-1.661,0.312,0.032],["H",1.661,0.073,-0.032]],"b":[[0,1,3],[0,2,1],[1,3,1]]},"name":"C₂H₂","cn":"乙炔","formula":"C2H2","tagline":"直线形 · 三键 · sp 杂化","color":"#2fa78f","keywords":["乙炔","炔烃","三键","直线形","C2H2","乙炔"],"metrics":[{"label":"分子式","value":"C2H2","note":"RDKit 三维构象 · 显式全氢"},{"label":"键长范围","value":"1.07–1.20 Å","note":"三维构象实测距离"},{"label":"键角范围","value":"180.0°","note":"全部成键角（含 H）"}],"summary":"乙炔含碳碳三键（一个 σ 键和两个 π 键），两个碳均为 sp 杂化，H—C≡C—H 呈直线形。","principle":"sp 杂化轨道 s 成分高使乙炔 C—H 键短且酸性强于乙烯和乙烷（pKa≈25），可与强碱反应生成炔负离子。","src":"rdkit"},{"id":"cyclohexane","type":"molecule","builder":"graph","graph":{"a":[["C",0.337,-1.377,-0.282],["C",1.459,-0.342,-0.181],["C",0.961,1.073,0.121],["C",-0.44,1.31,-0.424],["C",-1.459,0.342,0.181],["C",-0.858,-1.006,0.585],["H",0.01,-1.457,-1.327],["H",0.72,-2.364,0.0],["H",2.169,-0.639,0.601],["H",2.024,-0.344,-1.121],["H",1.661,1.806,-0.296],["H",0.955,1.231,1.207],["H",-0.754,2.342,-0.231],["H",-0.426,1.187,-1.515],["H",-2.268,0.186,-0.543],["H",-1.925,0.797,1.064],["H",-0.539,-0.961,1.635],["H",-1.628,-1.784,0.527]],"b":[[0,1,1],[1,2,1],[2,3,1],[3,4,1],[4,5,1],[5,0,1],[0,6,1],[0,7,1],[1,8,1],[1,9,1],[2,10,1],[2,11,1],[3,12,1],[3,13,1],[4,14,1],[4,15,1],[5,16,1],[5,17,1]]},"name":"C₆H₁₂","cn":"环己烷","formula":"C6H12","tagline":"椅式构象 · 无角张力","color":"#2fa78f","keywords":["环己烷","椅式","构象","椅式构象","C6H12","环己烷"],"metrics":[{"label":"分子式","value":"C6H12","note":"RDKit 三维构象 · 显式全氢"},{"label":"键长范围","value":"1.10–1.53 Å","note":"三维构象实测距离"},{"label":"键角范围","value":"106°–114°","note":"全部成键角（含 H）"}],"summary":"椅式构象中 6 个碳偏离平面、交错排布，键角接近 109.5°，几乎不存在环张力。","principle":"椅式构象中 6 根 C—H 为直立键（a 键）、6 根为平伏键（e 键）；取代基倾向于占据平伏键以减少 1,3-二直立相互作用。","src":"rdkit"},{"id":"phenol","type":"molecule","builder":"graph","graph":{"a":[["O",2.489,-0.041,0.138],["C",1.128,-0.005,0.069],["C",0.399,-1.076,-0.441],["C",-0.993,-0.995,-0.493],["C",-1.645,0.152,-0.037],["C",-0.905,1.22,0.472],["C",0.486,1.141,0.525],["H",2.793,-0.894,-0.212],["H",0.893,-1.974,-0.799],["H",-1.572,-1.825,-0.889],["H",-2.729,0.214,-0.079],["H",-1.411,2.114,0.827],["H",1.068,1.969,0.92]],"b":[[0,1,1],[1,2,1.5],[2,3,1.5],[3,4,1.5],[4,5,1.5],[5,6,1.5],[6,1,1.5],[0,7,1],[2,8,1],[3,9,1],[4,10,1],[5,11,1],[6,12,1]]},"name":"C₆H₆O","cn":"苯酚","formula":"C6H6O","tagline":"羟基直接连苯环","color":"#2fa78f","keywords":["苯酚","酚羟基","苯酚的酸性","C6H6O","苯酚"],"metrics":[{"label":"分子式","value":"C6H6O","note":"RDKit 三维构象 · 显式全氢"},{"label":"键长范围","value":"0.97–1.40 Å","note":"三维构象实测距离"},{"label":"键角范围","value":"108°–121°","note":"全部成键角（含 H）"}],"summary":"苯酚羟基氧上的孤对电子与苯环 π 体系共轭，使 O—H 键极性增强、邻对位电子云密度升高。","principle":"苯酚 pKa≈10，酸性强于醇；能与 FeCl₃ 显紫色，易发生邻对位亲电取代（如溴水直接生成三溴苯酚沉淀）。","src":"rdkit"},{"id":"methanol","type":"molecule","builder":"graph","graph":{"a":[["C",-0.371,0.02,-0.009],["O",0.901,-0.531,-0.3],["H",-0.521,0.04,1.073],["H",-0.431,1.032,-0.415],["H",-1.141,-0.602,-0.471],["H",1.564,0.041,0.122]],"b":[[0,1,1],[0,2,1],[0,3,1],[0,4,1],[1,5,1]]},"name":"CH₄O","cn":"甲醇","formula":"CH4O","tagline":"最简单的醇","color":"#2fa78f","keywords":["甲醇","CH3OH","CH4O","甲醇"],"metrics":[{"label":"分子式","value":"CH4O","note":"RDKit 三维构象 · 显式全氢"},{"label":"键长范围","value":"0.97–1.42 Å","note":"三维构象实测距离"},{"label":"键角范围","value":"107°–110°","note":"全部成键角（含 H）"}],"summary":"甲醇分子含一个羟基，氧原子近似 sp³ 杂化并有两对孤对电子，C—O—H 键角约 108.5°。","principle":"甲醇与水互溶并形成氢键；可发生酯化、氧化（生成甲醛/甲酸）以及与卤化氢的亲核取代。","src":"rdkit"},{"id":"acetic-acid","type":"molecule","builder":"graph","graph":{"a":[["C",-0.949,-0.09,-0.139],["C",0.492,0.284,-0.031],["O",1.0,1.331,-0.392],["O",1.233,-0.688,0.532],["H",-1.502,0.733,-0.602],["H",-1.361,-0.271,0.856],["H",-1.055,-0.978,-0.767],["H",2.142,-0.32,0.542]],"b":[[0,1,1],[1,2,2],[1,3,1],[0,4,1],[0,5,1],[0,6,1],[3,7,1]]},"name":"C₂H₄O₂","cn":"乙酸","formula":"C2H4O2","tagline":"羧基 · 酸性与酯化","color":"#2fa78f","keywords":["乙酸","醋酸","羧酸","羧基","C2H4O2","乙酸"],"metrics":[{"label":"分子式","value":"C2H4O2","note":"RDKit 三维构象 · 显式全氢"},{"label":"键长范围","value":"0.98–1.49 Å","note":"三维构象实测距离"},{"label":"键角范围","value":"104°–127°","note":"全部成键角（含 H）"}],"summary":"乙酸含羧基 —COOH，由羰基和羟基直接相连组成，羧酸根因 p-π 共轭而稳定。","principle":"乙酸 pKa≈4.76，是典型的弱酸；与醇在酸催化下发生酯化反应，脱去水生成酯。","src":"rdkit"},{"id":"acetone","type":"molecule","builder":"graph","graph":{"a":[["C",-1.275,0.196,0.072],["C",0.068,0.131,-0.603],["O",0.203,0.391,-1.798],["C",1.238,-0.267,0.255],["H",-2.038,0.494,-0.652],["H",-1.245,0.933,0.878],["H",-1.532,-0.789,0.471],["H",1.072,-1.268,0.66],["H",2.151,-0.276,-0.348],["H",1.359,0.454,1.067]],"b":[[0,1,1],[1,2,2],[1,3,1],[0,4,1],[0,5,1],[0,6,1],[3,7,1],[3,8,1],[3,9,1]]},"name":"C₃H₆O","cn":"丙酮","formula":"C3H6O","tagline":"酮羰基 · 亲核加成中心","color":"#2fa78f","keywords":["丙酮","酮","酮羰基","C3H6O","丙酮"],"metrics":[{"label":"分子式","value":"C3H6O","note":"RDKit 三维构象 · 显式全氢"},{"label":"键长范围","value":"1.09–1.50 Å","note":"三维构象实测距离"},{"label":"键角范围","value":"109°–122°","note":"全部成键角（含 H）"}],"summary":"丙酮分子含酮羰基 C=O，羰基碳为 sp² 杂化、平面三角形，C=O 双键具有较强极性（O δ⁻、C δ⁺）。","principle":"羰基碳带部分正电荷，易受亲核试剂进攻发生加成反应，如与 HCN、格氏试剂加成，也可形成烯醇负离子。","src":"rdkit"},{"id":"acetaldehyde","type":"molecule","builder":"graph","graph":{"a":[["C",-0.649,-0.051,-0.016],["C",0.843,0.073,0.022],["O",1.605,-0.848,-0.253],["H",-1.049,0.669,-0.733],["H",-0.933,-1.062,-0.318],["H",-1.05,0.158,0.979],["H",1.232,1.062,0.318]],"b":[[0,1,1],[1,2,2],[0,3,1],[0,4,1],[0,5,1],[1,6,1]]},"name":"C₂H₄O","cn":"乙醛","formula":"C2H4O","tagline":"醛基 · 易氧化易加成","color":"#2fa78f","keywords":["乙醛","醛","醛基","C2H4O","乙醛"],"metrics":[{"label":"分子式","value":"C2H4O","note":"RDKit 三维构象 · 显式全氢"},{"label":"键长范围","value":"1.09–1.50 Å","note":"三维构象实测距离"},{"label":"键角范围","value":"109°–123°","note":"全部成键角（含 H）"}],"summary":"乙醛含醛基 —CHO，羰基碳上连有一个氢，比酮多一个容易被氧化的 C—H 键。","principle":"乙醛能被银氨溶液氧化为乙酸铵（银镜反应），也能与氢氰酸、亚硫酸氢钠、醇等发生加成。","src":"rdkit"},{"id":"formaldehyde","type":"molecule","builder":"graph","graph":{"a":[["C",-0.012,0.002,0.0],["O",1.201,-0.167,-0.013],["H",-0.466,1.005,-0.001],["H",-0.722,-0.841,0.014]],"b":[[0,1,2],[0,2,1],[0,3,1]]},"name":"CH₂O","cn":"甲醛","formula":"CH2O","tagline":"最简单的醛","color":"#2fa78f","keywords":["甲醛","福尔马林","CH2O","甲醛"],"metrics":[{"label":"分子式","value":"CH2O","note":"RDKit 三维构象 · 显式全氢"},{"label":"键长范围","value":"1.10–1.22 Å","note":"三维构象实测距离"},{"label":"键角范围","value":"116°–122°","note":"全部成键角（含 H）"}],"summary":"甲醛 HCHO 中羰基碳连接两个氢，H—C—H 键角约 116°，整个分子为平面形。","principle":"甲醛常温下为刺激性气体，40% 水溶液称福尔马林；极易发生聚合与亲核加成反应。","src":"rdkit"},{"id":"diethyl-ether","type":"molecule","builder":"graph","graph":{"a":[["C",2.279,0.795,0.234],["C",1.239,-0.285,0.013],["O",-0.052,0.319,0.048],["C",-1.089,-0.638,-0.153],["C",-2.422,0.081,-0.102],["H",3.289,0.374,0.215],["H",2.122,1.292,1.197],["H",2.204,1.567,-0.539],["H",1.398,-0.762,-0.96],["H",1.315,-1.042,0.802],["H",-1.046,-1.4,0.633],["H",-0.963,-1.12,-1.128],["H",-3.249,-0.619,-0.252],["H",-2.471,0.857,-0.872],["H",-2.553,0.581,0.863]],"b":[[0,1,1],[1,2,1],[2,3,1],[3,4,1],[0,5,1],[0,6,1],[0,7,1],[1,8,1],[1,9,1],[3,10,1],[3,11,1],[4,12,1],[4,13,1],[4,14,1]]},"name":"C₄H₁₀O","cn":"乙醚","formula":"C4H10O","tagline":"醚键 C—O—C · 极性弱","color":"#2fa78f","keywords":["乙醚","醚","醚键","C4H10O","乙醚"],"metrics":[{"label":"分子式","value":"C4H10O","note":"RDKit 三维构象 · 显式全氢"},{"label":"键长范围","value":"1.09–1.52 Å","note":"三维构象实测距离"},{"label":"键角范围","value":"107°–112°","note":"全部成键角（含 H）"}],"summary":"乙醚由两个乙基通过氧原子相连，C—O—C 键角约 112°，氧原子上有两对孤对电子。","principle":"乙醚是常用有机溶剂，沸点低（34.5 ℃）易挥发且高度易燃；氧原子上孤对电子使其可接受质子形成盐。","src":"rdkit"},{"id":"bromoethane","type":"molecule","builder":"graph","graph":{"a":[["C",-0.782,0.152,0.062],["C",0.648,-0.328,-0.022],["Br",1.832,1.176,-0.367],["H",-1.453,-0.69,0.256],["H",-0.911,0.881,0.869],["H",-1.098,0.628,-0.873],["H",0.788,-1.037,-0.841],["H",0.977,-0.782,0.916]],"b":[[0,1,1],[1,2,1],[0,3,1],[0,4,1],[0,5,1],[1,6,1],[1,7,1]]},"name":"C₂H₅Br","cn":"溴乙烷","formula":"C2H5Br","tagline":"C—Br 键 · SN2/SN1 典型底物","color":"#2fa78f","keywords":["溴乙烷","卤代烃","亲核取代","C2H5Br","溴乙烷"],"metrics":[{"label":"分子式","value":"C2H5Br","note":"RDKit 三维构象 · 显式全氢"},{"label":"键长范围","value":"1.09–1.94 Å","note":"三维构象实测距离"},{"label":"键角范围","value":"107°–112°","note":"全部成键角（含 H）"}],"summary":"溴乙烷中 C—Br 键极化（C δ+、Br δ−），C—Br 键长约 1.95 Å、键能较 C—Cl 更低。","principle":"溴离子是良好的离去基团，溴乙烷可发生 SN2（如与 CN⁻ 增碳）与消除反应（醇钠加热生成乙烯）。","src":"rdkit"},{"id":"chloromethane","type":"molecule","builder":"graph","graph":{"a":[["C",-0.139,-0.007,0.0],["Cl",1.626,0.08,-0.005],["H",-0.472,-0.555,-0.884],["H",-0.468,-0.525,0.904],["H",-0.546,1.007,-0.015]],"b":[[0,1,1],[0,2,1],[0,3,1],[0,4,1]]},"name":"CH₃Cl","cn":"氯甲烷","formula":"CH3Cl","tagline":"C—Cl 极性键","color":"#2fa78f","keywords":["氯甲烷","氯代","CH3Cl","氯甲烷"],"metrics":[{"label":"分子式","value":"CH3Cl","note":"RDKit 三维构象 · 显式全氢"},{"label":"键长范围","value":"1.09–1.77 Å","note":"三维构象实测距离"},{"label":"键角范围","value":"109.1°","note":"全部成键角（含 H）"}],"summary":"氯甲烷是最简单的氯代烃，四面体构型，C—Cl 键使分子具有较强偶极矩。","principle":"氯甲烷可经甲醇与 HCl 取代制备，也是甲基化试剂；卤代烷中 C—X 键极性影响反应活性。","src":"rdkit"},{"id":"propan2ol","type":"molecule","builder":"graph","graph":{"a":[["C",1.233,-0.162,0.426],["C",0.091,0.284,-0.474],["C",-1.153,-0.569,-0.277],["O",-0.224,1.645,-0.192],["H",2.107,0.482,0.28],["H",0.957,-0.081,1.483],["H",1.522,-1.197,0.217],["H",0.409,0.232,-1.521],["H",-1.965,-0.212,-0.92],["H",-0.955,-1.619,-0.512],["H",-1.517,-0.503,0.754],["H",-0.507,1.7,0.737]],"b":[[0,1,1],[1,2,1],[1,3,1],[0,4,1],[0,5,1],[0,6,1],[1,7,1],[2,8,1],[2,9,1],[2,10,1],[3,11,1]]},"name":"C₃H₈O","cn":"异丙醇","formula":"C3H8O","tagline":"仲醇","color":"#2fa78f","keywords":["异丙醇","仲醇","C3H8O","异丙醇"],"metrics":[{"label":"分子式","value":"C3H8O","note":"RDKit 三维构象 · 显式全氢"},{"label":"键长范围","value":"0.97–1.52 Å","note":"三维构象实测距离"},{"label":"键角范围","value":"107°–112°","note":"全部成键角（含 H）"}],"summary":"异丙醇羟基连在仲碳上，是常用溶剂与消毒剂。","principle":"异丙醇氧化生成丙酮，脱水生成丙烯；仲醇在酸性条件下较易发生 E1 消除。","src":"rdkit"},{"id":"t-butanol","type":"molecule","builder":"graph","graph":{"a":[["C",0.767,-1.189,-0.287],["C",0.027,0.04,0.24],["C",-1.422,0.053,-0.245],["C",0.745,1.321,-0.18],["O",0.029,-0.006,1.667],["H",0.812,-1.194,-1.381],["H",0.278,-2.112,0.044],["H",1.791,-1.224,0.103],["H",-1.481,0.106,-1.337],["H",-1.953,-0.846,0.087],["H",-1.966,0.906,0.175],["H",0.245,2.203,0.236],["H",1.771,1.337,0.206],["H",0.783,1.425,-1.269],["H",-0.428,-0.82,1.941]],"b":[[0,1,1],[1,2,1],[1,3,1],[1,4,1],[0,5,1],[0,6,1],[0,7,1],[2,8,1],[2,9,1],[2,10,1],[3,11,1],[3,12,1],[3,13,1],[4,14,1]]},"name":"C₄H₁₀O","cn":"叔丁醇","formula":"C4H10O","tagline":"叔醇 · 碳正离子稳定","color":"#2fa78f","keywords":["叔丁醇","叔醇","叔丁基","C4H10O","叔丁醇"],"metrics":[{"label":"分子式","value":"C4H10O","note":"RDKit 三维构象 · 显式全氢"},{"label":"键长范围","value":"0.97–1.53 Å","note":"三维构象实测距离"},{"label":"键角范围","value":"106°–112°","note":"全部成键角（含 H）"}],"summary":"叔丁醇中心碳连接三个甲基和一个羟基，空间位阻较大。","principle":"叔醇与氢卤酸（Lucas 试剂）立即反应经 SN1 机理生成卤代烃，因叔碳正离子较稳定。","src":"rdkit"},{"id":"methylamine","type":"molecule","builder":"graph","graph":{"a":[["C",-0.575,0.001,0.008],["N",0.836,0.168,0.311],["H",-1.06,-0.595,0.786],["H",-0.704,-0.504,-0.953],["H",-1.069,0.975,-0.037],["H",1.29,-0.744,0.321],["H",1.282,0.699,-0.435]],"b":[[0,1,1],[0,2,1],[0,3,1],[0,4,1],[1,5,1],[1,6,1]]},"name":"CH₅N","cn":"甲胺","formula":"CH5N","tagline":"脂肪胺 · 孤对电子","color":"#2fa78f","keywords":["甲胺","胺","氨基","CH5N","甲胺"],"metrics":[{"label":"分子式","value":"CH5N","note":"RDKit 三维构象 · 显式全氢"},{"label":"键长范围","value":"1.02–1.45 Å","note":"三维构象实测距离"},{"label":"键角范围","value":"106°–111°","note":"全部成键角（含 H）"}],"summary":"甲胺氮原子采取 sp³ 杂化，一对孤对电子赋予其路易斯碱性（N—H—C 角约 108°）。","principle":"甲胺碱性强于氨（给电子甲基效应），可与酸生成盐；与酰氯反应生成酰胺。","src":"rdkit"},{"id":"aniline","type":"molecule","builder":"graph","graph":{"a":[["N",2.314,0.168,-0.095],["C",0.918,0.058,-0.096],["C",0.307,-1.165,0.195],["C",-1.082,-1.26,0.311],["C",-1.872,-0.12,0.178],["C",-1.269,1.115,-0.051],["C",0.121,1.203,-0.167],["H",2.659,0.972,-0.609],["H",2.79,-0.69,-0.355],["H",0.91,-2.058,0.334],["H",-1.544,-2.221,0.52],["H",-2.952,-0.19,0.274],["H",-1.877,2.012,-0.127],["H",0.577,2.178,-0.313]],"b":[[0,1,1],[1,2,1.5],[2,3,1.5],[3,4,1.5],[4,5,1.5],[5,6,1.5],[6,1,1.5],[0,7,1],[0,8,1],[2,9,1],[3,10,1],[4,11,1],[5,12,1],[6,13,1]]},"name":"C₆H₇N","cn":"苯胺","formula":"C6H7N","tagline":"芳胺 · 孤对电子离域","color":"#2fa78f","keywords":["苯胺","芳胺","C6H7N","苯胺"],"metrics":[{"label":"分子式","value":"C6H7N","note":"RDKit 三维构象 · 显式全氢"},{"label":"键长范围","value":"1.01–1.40 Å","note":"三维构象实测距离"},{"label":"键角范围","value":"112°–121°","note":"全部成键角（含 H）"}],"summary":"苯胺中氨基直接连在苯环上，氮原子孤对电子部分离域到苯环，使碱性减弱而邻对位活性增强。","principle":"苯胺易被氧化；碱性弱于脂肪胺，能与溴水立即生成 2,4,6-三溴苯胺白色沉淀。","src":"rdkit"},{"id":"styrene","type":"molecule","builder":"graph","graph":{"a":[["C",2.859,0.259,0.194],["C",1.82,-0.585,0.239],["C",0.397,-0.241,0.069],["C",-0.551,-1.273,0.15],["C",-1.916,-1.012,-0.002],["C",-2.354,0.288,-0.237],["C",-1.428,1.324,-0.32],["C",-0.062,1.061,-0.168],["H",2.757,1.324,0.023],["H",3.869,-0.115,0.334],["H",2.033,-1.638,0.417],["H",-0.237,-2.298,0.333],["H",-2.635,-1.824,0.064],["H",-3.415,0.494,-0.355],["H",-1.765,2.341,-0.503],["H",0.629,1.896,-0.239]],"b":[[0,1,2],[1,2,1],[2,3,1.5],[3,4,1.5],[4,5,1.5],[5,6,1.5],[6,7,1.5],[7,2,1.5],[0,8,1],[0,9,1],[1,10,1],[3,11,1],[4,12,1],[5,13,1],[6,14,1],[7,15,1]]},"name":"C₈H₈","cn":"苯乙烯","formula":"C8H8","tagline":"芳烯 · 共轭体系","color":"#2fa78f","keywords":["苯乙烯","聚苯乙烯","C8H8","苯乙烯"],"metrics":[{"label":"分子式","value":"C8H8","note":"RDKit 三维构象 · 显式全氢"},{"label":"键长范围","value":"1.08–1.47 Å","note":"三维构象实测距离"},{"label":"键角范围","value":"116°–127°","note":"全部成键角（含 H）"}],"summary":"苯乙烯由苯环与乙烯基相连，侧链碳碳双键与苯环大 π 体系形成共轭。","principle":"侧链双键可发生自由基或离子型加聚生成聚苯乙烯；因共轭稳定，聚合活性高于普通烯烃。","src":"rdkit"},{"id":"naphthalene","type":"molecule","builder":"graph","graph":{"a":[["C",2.402,-0.799,-0.059],["C",2.461,0.591,-0.04],["C",1.284,1.34,-0.006],["C",0.03,0.706,0.01],["C",-1.164,1.445,0.044],["C",-2.402,0.799,0.059],["C",-2.461,-0.591,0.04],["C",-1.284,-1.34,0.006],["C",-0.03,-0.706,-0.01],["C",1.164,-1.445,-0.044],["H",3.318,-1.383,-0.085],["H",3.424,1.095,-0.051],["H",1.351,2.425,0.009],["H",-1.137,2.532,0.059],["H",-3.318,1.383,0.085],["H",-3.424,-1.095,0.051],["H",-1.351,-2.425,-0.009],["H",1.137,-2.532,-0.059]],"b":[[0,1,1.5],[1,2,1.5],[2,3,1.5],[3,4,1.5],[4,5,1.5],[5,6,1.5],[6,7,1.5],[7,8,1.5],[8,9,1.5],[9,0,1.5],[8,3,1.5],[0,10,1],[1,11,1],[2,12,1],[4,13,1],[5,14,1],[6,15,1],[7,16,1],[9,17,1]]},"name":"C₁₀H₈","cn":"萘","formula":"C10H8","tagline":"稠环芳烃 · 双苯环","color":"#2fa78f","keywords":["萘","稠环","C10H8","萘"],"metrics":[{"label":"分子式","value":"C10H8","note":"RDKit 三维构象 · 显式全氢"},{"label":"键长范围","value":"1.09–1.41 Å","note":"三维构象实测距离"},{"label":"键角范围","value":"119°–121°","note":"全部成键角（含 H）"}],"summary":"萘由两个共用一条边的苯环稠合而成，10 个碳共平面，10 个 π 电子满足 4n+2（n=2）。","principle":"萘的芳香性弱于苯且环上电子密度不完全等同：α 位电子云密度高、亲电取代优先发生在 α 位。","src":"rdkit"},{"id":"pyridine","type":"molecule","builder":"graph","graph":{"a":[["C",-0.104,1.179,0.024],["C",-1.238,0.374,0.013],["C",-1.065,-1.001,-0.015],["N",0.142,-1.607,-0.033],["C",1.225,-0.799,-0.022],["C",1.153,0.585,0.006],["H",-0.2,2.261,0.046],["H",-2.232,0.805,0.027],["H",-1.919,-1.672,-0.024],["H",2.183,-1.31,-0.037],["H",2.056,1.185,0.014]],"b":[[0,1,1.5],[1,2,1.5],[2,3,1.5],[3,4,1.5],[4,5,1.5],[5,0,1.5],[0,6,1],[1,7,1],[2,8,1],[4,9,1],[5,10,1]]},"name":"C₅H₅N","cn":"吡啶","formula":"C5H5N","tagline":"六元芳杂环 · 碱性氮","color":"#2fa78f","keywords":["吡啶","芳杂环","C5H5N","吡啶"],"metrics":[{"label":"分子式","value":"C5H5N","note":"RDKit 三维构象 · 显式全氢"},{"label":"键长范围","value":"1.08–1.39 Å","note":"三维构象实测距离"},{"label":"键角范围","value":"115°–124°","note":"全部成键角（含 H）"}],"summary":"吡啶环上一个 CH 被 N 取代，氮孤对电子位于环平面内 sp² 轨道中，不参与芳香 π₆ 体系。","principle":"吡啶有弱碱性，孤对电子在环平面内可与质子结合；环上电子云密度偏低，亲电取代困难且主要在 β 位。","src":"rdkit"},{"id":"pyrrole","type":"molecule","builder":"graph","graph":{"a":[["C",1.195,0.024,-0.007],["C",0.334,1.147,0.04],["C",-0.959,0.673,0.031],["N",-0.908,-0.696,-0.019],["C",0.401,-1.101,-0.043],["H",2.277,0.035,-0.014],["H",0.626,2.188,0.077],["H",-1.908,1.191,0.057],["H",-1.712,-1.311,-0.037],["H",0.654,-2.151,-0.084]],"b":[[0,1,1.5],[1,2,1.5],[2,3,1.5],[3,4,1.5],[4,0,1.5],[0,5,1],[1,6,1],[2,7,1],[3,8,1],[4,9,1]]},"name":"C₄H₅N","cn":"吡咯","formula":"C4H5N","tagline":"五元芳杂环 · N 供电子","color":"#2fa78f","keywords":["吡咯","C4H5N","吡咯"],"metrics":[{"label":"分子式","value":"C4H5N","note":"RDKit 三维构象 · 显式全氢"},{"label":"键长范围","value":"1.01–1.42 Å","note":"三维构象实测距离"},{"label":"键角范围","value":"107°–131°","note":"全部成键角（含 H）"}],"summary":"吡咯氮原子的一对孤对电子参与构成芳香性 6π 电子体系，所以氮上氢酸性增强、碱性极弱。","principle":"吡咯亲电取代活性很高，主要发生在 α 位；芳香性稳定了分子。","src":"rdkit"},{"id":"furan","type":"molecule","builder":"graph","graph":{"a":[["C",-0.974,0.256,0.209],["C",0.229,0.996,0.113],["C",1.214,0.088,-0.198],["O",0.691,-1.162,-0.299],["C",-0.64,-1.053,-0.05],["H",-1.963,0.628,0.439],["H",0.364,2.059,0.253],["H",2.278,0.164,-0.372],["H",-1.2,-1.976,-0.094]],"b":[[0,1,1.5],[1,2,1.5],[2,3,1.5],[3,4,1.5],[4,0,1.5],[0,5,1],[1,6,1],[2,7,1],[4,8,1]]},"name":"C₄H₄O","cn":"呋喃","formula":"C4H4O","tagline":"五元含氧芳杂环","color":"#2fa78f","keywords":["呋喃","C4H4O","呋喃"],"metrics":[{"label":"分子式","value":"C4H4O","note":"RDKit 三维构象 · 显式全氢"},{"label":"键长范围","value":"1.08–1.42 Å","note":"三维构象实测距离"},{"label":"键角范围","value":"106°–134°","note":"全部成键角（含 H）"}],"summary":"呋喃氧原子的一对 p 孤对电子参与芳香 6π 体系，另一对孤对电子位于环平面内。","principle":"呋喃芳香性弱于吡咯、稳定性较低，较易发生加成与 Diels–Alder 反应（作为双烯体）。","src":"rdkit"},{"id":"thiophene","type":"molecule","builder":"graph","graph":{"a":[["C",-0.781,0.551,0.313],["C",0.626,0.755,0.219],["C",1.275,-0.346,-0.294],["S",0.192,-1.62,-0.66],["C",-1.152,-0.699,-0.132],["H",-1.486,1.283,0.688],["H",1.137,1.664,0.512],["H",2.335,-0.468,-0.473],["H",-2.147,-1.12,-0.174]],"b":[[0,1,1.5],[1,2,1.5],[2,3,1.5],[3,4,1.5],[4,0,1.5],[0,5,1],[1,6,1],[2,7,1],[4,8,1]]},"name":"C₄H₄S","cn":"噻吩","formula":"C4H4S","tagline":"五元含硫芳杂环","color":"#2fa78f","keywords":["噻吩","C4H4S","噻吩"],"metrics":[{"label":"分子式","value":"C4H4S","note":"RDKit 三维构象 · 显式全氢"},{"label":"键长范围","value":"1.08–1.71 Å","note":"三维构象实测距离"},{"label":"键角范围","value":"92°–128°","note":"全部成键角（含 H）"}],"summary":"噻吩环内含硫原子，硫的一对 p 电子参与芳环 π₆ 体系，环较为稳定。","principle":"噻吩常存在于煤焦油中，亲电取代优先在 α 位；脱硫可加氢生成丁烷。","src":"rdkit"},{"id":"cyclohexene","type":"molecule","builder":"graph","graph":{"a":[["C",0.829,1.152,0.654],["C",-0.426,1.472,0.305],["C",-1.379,0.494,-0.32],["C",-0.901,-0.957,-0.218],["C",0.59,-1.074,-0.523],["C",1.423,-0.207,0.425],["H",1.464,1.9,1.122],["H",-0.791,2.481,0.478],["H",-2.359,0.582,0.163],["H",-1.513,0.768,-1.373],["H",-1.095,-1.336,0.793],["H",-1.478,-1.583,-0.908],["H",0.772,-0.763,-1.56],["H",0.909,-2.119,-0.444],["H",2.433,-0.099,0.014],["H",1.522,-0.709,1.394]],"b":[[0,1,2],[1,2,1],[2,3,1],[3,4,1],[4,5,1],[5,0,1],[0,6,1],[1,7,1],[2,8,1],[2,9,1],[3,10,1],[3,11,1],[4,12,1],[4,13,1],[5,14,1],[5,15,1]]},"name":"C₆H₁₀","cn":"环己烯","formula":"C6H10","tagline":"环烯 · 半椅式","color":"#2fa78f","keywords":["环己烯","C6H10","环己烯"],"metrics":[{"label":"分子式","value":"C6H10","note":"RDKit 三维构象 · 显式全氢"},{"label":"键长范围","value":"1.09–1.53 Å","note":"三维构象实测距离"},{"label":"键角范围","value":"107°–123°","note":"全部成键角（含 H）"}],"summary":"环己烯含一个双键，双键碳及相邻原子趋于平面，环采取半椅式构象。","principle":"环己烯可发生亲电加成（加溴使溴水褪色）、加氢还原为环己烷。","src":"rdkit"},{"id":"butadiene","type":"molecule","builder":"graph","graph":{"a":[["C",1.809,0.11,-0.272],["C",0.549,0.467,0.002],["C",-0.549,-0.467,-0.002],["C",-1.809,-0.11,0.272],["H",2.606,0.848,-0.257],["H",2.081,-0.912,-0.516],["H",0.334,1.507,0.24],["H",-0.334,-1.507,-0.24],["H",-2.606,-0.848,0.257],["H",-2.081,0.912,0.516]],"b":[[0,1,2],[1,2,1],[2,3,2],[0,4,1],[0,5,1],[1,6,1],[2,7,1],[3,8,1],[3,9,1]]},"name":"C₄H₆","cn":"1,3-丁二烯","formula":"C4H6","tagline":"共轭二烯 · s-cis / s-trans","color":"#2fa78f","keywords":["丁二烯","共轭二烯","1,3-丁二烯","C4H6","1,3-丁二烯"],"metrics":[{"label":"分子式","value":"C4H6","note":"RDKit 三维构象 · 显式全氢"},{"label":"键长范围","value":"1.09–1.44 Å","note":"三维构象实测距离"},{"label":"键角范围","value":"117°–123°","note":"全部成键角（含 H）"}],"summary":"1,3-丁二烯中两个双键隔单键相连，4 个 p 轨道形成离域 π₄⁴ 体系，C2—C3 单键具部分双键性。","principle":"1,3-丁二烯可发生 1,2-加成与 1,4-加成，与亲双烯体发生 Diels–Alder [4+2] 环加成生成环己烯衍生物。","src":"rdkit"},{"id":"glycerol","type":"molecule","builder":"graph","graph":{"a":[["O",-1.774,-0.784,1.073],["C",-1.335,0.238,0.19],["C",0.049,-0.061,-0.388],["O",0.417,0.935,-1.355],["C",1.127,-0.084,0.7],["O",2.397,-0.338,0.094],["H",-1.89,-1.601,0.557],["H",-1.327,1.188,0.735],["H",-2.073,0.347,-0.613],["H",0.05,-1.029,-0.903],["H",-0.222,0.881,-2.087],["H",1.197,0.883,1.209],["H",0.938,-0.865,1.442],["H",2.446,0.289,-0.655]],"b":[[0,1,1],[1,2,1],[2,3,1],[2,4,1],[4,5,1],[0,6,1],[1,7,1],[1,8,1],[2,9,1],[3,10,1],[4,11,1],[4,12,1],[5,13,1]]},"name":"C₃H₈O₃","cn":"甘油（丙三醇）","formula":"C3H8O3","tagline":"三元醇 · 多羟基氢键","color":"#2fa78f","keywords":["甘油","丙三醇","C3H8O3","甘油（丙三醇）"],"metrics":[{"label":"分子式","value":"C3H8O3","note":"RDKit 三维构象 · 显式全氢"},{"label":"键长范围","value":"0.97–1.53 Å","note":"三维构象实测距离"},{"label":"键角范围","value":"105°–112°","note":"全部成键角（含 H）"}],"summary":"甘油分子含三个羟基，分子内与分子间形成大量氢键，故黏度大、吸湿性强。","principle":"甘油是油脂水解产物，可与脂肪酸酯化生成甘油三酯，也可与硝酸酯化制硝化甘油。","src":"rdkit"},{"id":"lactic-acid","type":"molecule","builder":"graph","graph":{"a":[["C",-1.442,0.557,0.145],["C",-0.137,0.143,-0.511],["O",-0.349,-1.105,-1.17],["C",0.99,0.06,0.519],["O",1.157,0.763,1.501],["O",1.887,-0.906,0.205],["H",-2.248,0.604,-0.595],["H",-1.355,1.534,0.63],["H",-1.747,-0.174,0.902],["H",0.159,0.876,-1.269],["H",0.54,-1.495,-1.287],["H",2.545,-0.857,0.931]],"b":[[0,1,1],[1,2,1],[1,3,1],[3,4,2],[3,5,1],[0,6,1],[0,7,1],[0,8,1],[1,9,1],[2,10,1],[5,11,1]]},"name":"C₃H₆O₃","cn":"乳酸","formula":"C3H6O3","tagline":"α-羟基酸 · 手性中心","color":"#2fa78f","keywords":["乳酸","羟基酸","C3H6O3","乳酸"],"metrics":[{"label":"分子式","value":"C3H6O3","note":"RDKit 三维构象 · 显式全氢"},{"label":"键长范围","value":"0.98–1.53 Å","note":"三维构象实测距离"},{"label":"键角范围","value":"104°–128°","note":"全部成键角（含 H）"}],"summary":"乳酸（2-羟基丙酸）的 α 碳连有 OH、H、CH₃ 和 COOH 四个不同基团，是手性碳原子。","principle":"乳酸存在一对对映异构体；肌肉剧烈运动的糖酵解过程会产生乳酸，聚合可得生物降解塑料 PLA。","src":"rdkit"},{"id":"aspirin","type":"molecule","builder":"graph","graph":{"a":[["C",-2.591,-2.275,0.067],["C",-1.704,-1.155,-0.387],["O",-1.522,-0.847,-1.557],["O",-1.162,-0.529,0.731],["C",-0.248,0.474,0.395],["C",-0.717,1.791,0.431],["C",0.15,2.84,0.135],["C",1.481,2.574,-0.184],["C",1.952,1.257,-0.202],["C",1.092,0.188,0.096],["C",1.592,-1.212,0.108],["O",0.973,-2.21,0.425],["O",2.878,-1.304,-0.283],["H",-2.974,-2.809,-0.807],["H",-3.435,-1.873,0.632],["H",-2.019,-2.979,0.677],["H",-1.754,1.997,0.681],["H",-0.211,3.866,0.15],["H",2.158,3.394,-0.419],["H",2.996,1.078,-0.446],["H",3.065,-2.265,-0.244]],"b":[[0,1,1],[1,2,2],[1,3,1],[3,4,1],[4,5,1.5],[5,6,1.5],[6,7,1.5],[7,8,1.5],[8,9,1.5],[9,10,1],[10,11,2],[10,12,1],[9,4,1.5],[0,13,1],[0,14,1],[0,15,1],[5,16,1],[6,17,1],[7,18,1],[8,19,1],[12,20,1]]},"name":"C₉H₈O₄","cn":"阿司匹林","formula":"C9H8O4","tagline":"乙酰氧基 + 羧基","color":"#2fa78f","keywords":["阿司匹林","乙酰水杨酸","C9H8O4","阿司匹林"],"metrics":[{"label":"分子式","value":"C9H8O4","note":"RDKit 三维构象 · 显式全氢"},{"label":"键长范围","value":"0.98–1.50 Å","note":"三维构象实测距离"},{"label":"键角范围","value":"104°–127°","note":"全部成键角（含 H）"}],"summary":"阿司匹林化学名为乙酰水杨酸，同时含有酯基（乙酰氧基）和羧基。","principle":"在人体内水解生成水杨酸发挥解热镇痛作用；制备上由水杨酸与乙酸酐酯化制得。","src":"rdkit"},{"id":"isoprene","type":"molecule","builder":"graph","graph":{"a":[["C",-0.937,1.565,0.846],["C",0.191,0.849,0.764],["C",0.41,-0.318,-0.076],["C",1.6,-0.941,-0.057],["C",-0.703,-0.815,-0.96],["H",-1.827,1.332,0.271],["H",-0.993,2.423,1.509],["H",1.031,1.165,1.384],["H",2.419,-0.605,0.57],["H",1.79,-1.814,-0.674],["H",-0.404,-1.697,-1.537],["H",-1.576,-1.099,-0.362],["H",-1.002,-0.044,-1.678]],"b":[[0,1,2],[1,2,1],[2,3,2],[2,4,1],[0,5,1],[0,6,1],[1,7,1],[3,8,1],[3,9,1],[4,10,1],[4,11,1],[4,12,1]]},"name":"C₅H₈","cn":"异戊二烯","formula":"C5H8","tagline":"萜类结构单元","color":"#2fa78f","keywords":["异戊二烯","萜","C5H8","异戊二烯"],"metrics":[{"label":"分子式","value":"C5H8","note":"RDKit 三维构象 · 显式全氢"},{"label":"键长范围","value":"1.08–1.51 Å","note":"三维构象实测距离"},{"label":"键角范围","value":"107°–126°","note":"全部成键角（含 H）"}],"summary":"异戊二烯即 2-甲基-1,3-丁二烯，是共轭二烯，也是天然萜类与橡胶的基本五碳构筑单元。","principle":"异戊二烯聚合得到聚异戊二烯（天然橡胶），天然产物合成中常遵循异戊二烯规则。","src":"rdkit"},{"id":"retinal","type":"molecule","builder":"graph","graph":{"a":[["C",-2.29,2.208,1.726],["C",-3.11,1.432,0.72],["C",-2.761,0.233,0.192],["C",-1.508,-0.433,0.543],["C",-0.298,0.039,0.197],["C",0.999,-0.582,0.484],["C",0.985,-1.88,1.254],["C",2.113,0.042,0.047],["C",3.49,-0.384,0.214],["C",4.529,0.322,-0.266],["C",5.95,-0.023,-0.145],["C",6.296,-1.352,0.48],["C",6.857,0.858,-0.615],["C",8.336,0.736,-0.56],["O",8.952,0.012,0.208],["C",-3.655,-0.529,-0.811],["C",-4.349,-1.704,-0.087],["C",-2.847,-1.102,-1.999],["C",-4.73,0.409,-1.421],["C",-5.417,1.262,-0.368],["C",-4.403,2.133,0.361],["H",-2.909,2.475,2.59],["H",-1.918,3.132,1.27],["H",-1.434,1.657,2.12],["H",-1.62,-1.376,1.069],["H",-0.266,0.977,-0.358],["H",0.512,-1.74,2.232],["H",0.431,-2.647,0.701],["H",1.979,-2.291,1.445],["H",1.998,0.979,-0.5],["H",3.668,-1.306,0.755],["H",4.312,1.252,-0.791],["H",6.085,-1.335,1.555],["H",7.339,-1.642,0.348],["H",5.713,-2.159,0.02],["H",6.538,1.781,-1.09],["H",8.863,1.391,-1.274],["H",-4.891,-1.372,0.806],["H",-3.627,-2.463,0.235],["H",-5.068,-2.204,-0.746],["H",-2.142,-1.879,-1.682],["H",-2.275,-0.316,-2.507],["H",-3.512,-1.559,-2.741],["H",-4.268,1.076,-2.162],["H",-5.484,-0.176,-1.963],["H",-5.949,0.627,0.35],["H",-6.175,1.899,-0.839],["H",-4.156,3.0,-0.265],["H",-4.882,2.524,1.267]],"b":[[0,1,1],[1,2,2],[2,3,1],[3,4,2],[4,5,1],[5,6,1],[5,7,2],[7,8,1],[8,9,2],[9,10,1],[10,11,1],[10,12,2],[12,13,1],[13,14,2],[2,15,1],[15,16,1],[15,17,1],[15,18,1],[18,19,1],[19,20,1],[20,1,1],[0,21,1],[0,22,1],[0,23,1],[3,24,1],[4,25,1],[6,26,1],[6,27,1],[6,28,1],[7,29,1],[8,30,1],[9,31,1],[11,32,1],[11,33,1],[11,34,1],[12,35,1],[13,36,1],[16,37,1],[16,38,1],[16,39,1],[17,40,1],[17,41,1],[17,42,1],[18,43,1],[18,44,1],[19,45,1],[19,46,1],[20,47,1],[20,48,1]]},"name":"C₂₀H₂₈O","cn":"视黄醛","formula":"C20H28O","tagline":"维生素 A 衍生物 · 共轭多烯醛","color":"#2fa78f","keywords":["视黄醛","维生素 A","视觉色素","C20H28O","视黄醛"],"metrics":[{"label":"分子式","value":"C20H28O","note":"RDKit 三维构象 · 显式全氢"},{"label":"键长范围","value":"1.08–1.55 Å","note":"三维构象实测距离"},{"label":"键角范围","value":"105°–128°","note":"全部成键角（含 H）"}],"summary":"视黄醛是由环己烯端环与共轭多烯链及末端醛基组成的天然共轭分子。","principle":"11-顺式视黄醛与视蛋白结合形成视觉色素（视紫红质）；吸收可见光后异构化为全反式构象，引发神经信号传导。","src":"rdkit"},{"id":"serotonin","type":"molecule","builder":"graph","graph":{"a":[["N",3.433,-0.809,0.504],["C",2.649,0.421,0.637],["C",1.861,0.779,-0.632],["C",0.658,-0.084,-0.861],["C",0.607,-1.227,-1.636],["N",-0.665,-1.726,-1.587],["C",-1.462,-0.924,-0.804],["C",-2.819,-1.045,-0.48],["C",-3.374,-0.07,0.353],["C",-2.596,0.973,0.836],["O",-3.204,1.89,1.646],["C",-1.242,1.088,0.51],["C",-0.659,0.116,-0.332],["H",3.985,-0.952,1.348],["H",4.09,-0.719,-0.268],["H",3.342,1.24,0.861],["H",1.973,0.322,1.494],["H",1.533,1.824,-0.554],["H",2.521,0.738,-1.509],["H",1.377,-1.733,-2.203],["H",-0.979,-2.565,-2.053],["H",-3.424,-1.863,-0.857],["H",-4.424,-0.13,0.627],["H",-2.544,2.551,1.908],["H",-0.638,1.903,0.889]],"b":[[0,1,1],[1,2,1],[2,3,1],[3,4,1.5],[4,5,1.5],[5,6,1.5],[6,7,1.5],[7,8,1.5],[8,9,1.5],[9,10,1],[9,11,1.5],[11,12,1.5],[12,3,1.5],[12,6,1.5],[0,13,1],[0,14,1],[1,15,1],[1,16,1],[2,17,1],[2,18,1],[4,19,1],[5,20,1],[7,21,1],[8,22,1],[10,23,1],[11,24,1]]},"name":"C₁₀H₁₂N₂O","cn":"5-羟色胺","formula":"C10H12N2O","tagline":"吲哚类单胺神经递质","color":"#2fa78f","keywords":["血清素","5-羟色胺","神经递质胺","C10H12N2O","5-羟色胺"],"metrics":[{"label":"分子式","value":"C10H12N2O","note":"RDKit 三维构象 · 显式全氢"},{"label":"键长范围","value":"0.97–1.54 Å","note":"三维构象实测距离"},{"label":"键角范围","value":"106°–134°","note":"全部成键角（含 H）"}],"summary":"5-羟色胺（血清素）由吲哚环、酚羟基和侧链乙胺组成，含有 N—H、O—H 两类氢键位点。","principle":"它是重要的神经递质，由色氨酸代谢生成，调节情绪、睡眠和肠道运动；其吲哚环具芳香性。","src":"rdkit"},{"id":"paracetamol","type":"molecule","builder":"graph","graph":{"a":[["C",3.679,0.433,-0.21],["C",2.224,0.804,-0.355],["O",1.899,1.904,-0.786],["N",1.383,-0.207,0.072],["C",-0.028,-0.204,0.083],["C",-0.811,0.862,-0.365],["C",-2.208,0.788,-0.322],["C",-2.82,-0.357,0.172],["O",-4.177,-0.471,0.231],["C",-2.059,-1.427,0.621],["C",-0.665,-1.351,0.577],["H",3.84,-0.623,-0.448],["H",4.278,1.031,-0.904],["H",4.003,0.633,0.815],["H",1.824,-1.047,0.426],["H",-0.365,1.771,-0.757],["H",-2.79,1.632,-0.677],["H",-4.569,0.349,-0.113],["H",-2.548,-2.318,1.005],["H",-0.09,-2.201,0.934]],"b":[[0,1,1],[1,2,2],[1,3,1],[3,4,1],[4,5,1.5],[5,6,1.5],[6,7,1.5],[7,8,1],[7,9,1.5],[9,10,1.5],[10,4,1.5],[0,11,1],[0,12,1],[0,13,1],[3,14,1],[5,15,1],[6,16,1],[8,17,1],[9,18,1],[10,19,1]]},"name":"C₈H₉NO₂","cn":"对乙酰氨基酚","formula":"C8H9NO2","tagline":"酰胺 + 酚羟基 · 解热镇痛药","color":"#2fa78f","keywords":["扑热息痛","对乙酰氨基酚","C8H9NO2","对乙酰氨基酚"],"metrics":[{"label":"分子式","value":"C8H9NO2","note":"RDKit 三维构象 · 显式全氢"},{"label":"键长范围","value":"0.97–1.51 Å","note":"三维构象实测距离"},{"label":"键角范围","value":"108°–128°","note":"全部成键角（含 H）"}],"summary":"对乙酰氨基酚（扑热息痛）同时含有酰胺键和酚羟基，分子式 C₈H₉NO₂。","principle":"它是常用解热镇痛药，通过酰胺化的酚羟基与乙酰基相连；水解可生成对氨基苯酚与乙酸。","src":"rdkit"},{"id":"caffeine","type":"molecule","builder":"graph","graph":{"a":[["C",2.98,-1.49,-0.078],["N",2.131,-0.341,-0.264],["C",2.543,0.928,-0.576],["N",1.524,1.759,-0.678],["C",0.431,0.988,-0.421],["C",0.769,-0.306,-0.163],["C",-0.184,-1.316,0.135],["O",0.131,-2.48,0.366],["N",-1.498,-0.838,0.134],["C",-2.567,-1.773,0.424],["C",-1.888,0.493,-0.128],["O",-3.079,0.82,-0.106],["N",-0.876,1.411,-0.41],["C",-1.194,2.799,-0.691],["H",2.842,-1.864,0.939],["H",2.703,-2.25,-0.813],["H",4.023,-1.199,-0.225],["H",3.584,1.191,-0.716],["H",-3.118,-1.422,1.303],["H",-3.255,-1.803,-0.427],["H",-2.2,-2.784,0.618],["H",-2.269,2.988,-0.647],["H",-0.697,3.435,0.049],["H",-0.835,3.052,-1.693]],"b":[[0,1,1],[1,2,1.5],[2,3,1.5],[3,4,1.5],[4,5,1.5],[5,6,1],[6,7,2],[6,8,1],[8,9,1],[8,10,1],[10,11,2],[10,12,1],[12,13,1],[5,1,1.5],[12,4,1],[0,14,1],[0,15,1],[0,16,1],[2,17,1],[9,18,1],[9,19,1],[9,20,1],[13,21,1],[13,22,1],[13,23,1]]},"name":"C₈H₁₀N₄O₂","cn":"咖啡因","formula":"C8H10N4O2","tagline":"黄嘌呤生物碱 · 稠合含氮杂环","color":"#2fa78f","keywords":["咖啡因","C8H10N4O2","咖啡因"],"metrics":[{"label":"分子式","value":"C8H10N4O2","note":"RDKit 三维构象 · 显式全氢"},{"label":"键长范围","value":"1.08–1.45 Å","note":"三维构象实测距离"},{"label":"键角范围","value":"104°–132°","note":"全部成键角（含 H）"}],"summary":"咖啡因（1,3,7-三甲基黄嘌呤）是含两个稠合杂环、三个甲基和三个羰基的生物碱分子。","principle":"咖啡因广泛存在于咖啡、茶和可可中，可刺激中枢神经系统；难溶于冷水但易溶于热水，可用升华提纯。","src":"rdkit"},{"id":"ibuprofen","type":"molecule","builder":"graph","graph":{"a":[["C",-3.283,0.523,-1.107],["C",-3.285,-0.242,0.219],["C",-4.681,-0.186,0.844],["C",-2.247,0.319,1.211],["C",-0.816,0.113,0.777],["C",-0.045,1.19,0.327],["C",1.279,0.998,-0.078],["C",1.864,-0.276,-0.04],["C",3.299,-0.513,-0.487],["C",3.508,-0.137,-1.954],["C",4.325,0.212,0.368],["O",4.209,1.28,0.946],["O",5.506,-0.445,0.413],["C",1.088,-1.353,0.415],["C",-0.236,-1.16,0.818],["H",-2.324,0.42,-1.625],["H",-3.474,1.59,-0.951],["H",-4.058,0.136,-1.778],["H",-3.057,-1.294,0.005],["H",-4.715,-0.765,1.773],["H",-4.973,0.844,1.074],["H",-5.43,-0.606,0.163],["H",-2.435,1.387,1.383],["H",-2.371,-0.163,2.19],["H",-0.468,2.191,0.288],["H",1.853,1.86,-0.412],["H",3.507,-1.587,-0.381],["H",4.519,-0.404,-2.282],["H",2.794,-0.66,-2.6],["H",3.389,0.939,-2.12],["H",6.066,0.129,0.978],["H",1.506,-2.356,0.459],["H",-0.813,-2.013,1.168]],"b":[[0,1,1],[1,2,1],[1,3,1],[3,4,1],[4,5,1.5],[5,6,1.5],[6,7,1.5],[7,8,1],[8,9,1],[8,10,1],[10,11,2],[10,12,1],[7,13,1.5],[13,14,1.5],[14,4,1.5],[0,15,1],[0,16,1],[0,17,1],[1,18,1],[2,19,1],[2,20,1],[2,21,1],[3,22,1],[3,23,1],[5,24,1],[6,25,1],[8,26,1],[9,27,1],[9,28,1],[9,29,1],[12,30,1],[13,31,1],[14,32,1]]},"name":"C₁₃H₁₈O₂","cn":"布洛芬","formula":"C13H18O2","tagline":"芳基丙酸类非甾体抗炎药","color":"#2fa78f","keywords":["布洛芬","C13H18O2","布洛芬"],"metrics":[{"label":"分子式","value":"C13H18O2","note":"RDKit 三维构象 · 显式全氢"},{"label":"键长范围","value":"0.98–1.54 Å","note":"三维构象实测距离"},{"label":"键角范围","value":"104°–128°","note":"全部成键角（含 H）"}],"summary":"布洛芬分子含取代苯环、羧基和烷基侧链，α 碳为手性中心（药用常为外消旋体或单一 S 对映体）。","principle":"是非甾体抗炎药（NSAIDs）代表，通过抑制环氧合酶发挥解热镇痛抗炎作用；含羧基具弱酸性。","src":"rdkit"},{"id":"glucose","type":"molecule","builder":"graph","graph":{"a":[["O",3.214,0.558,0.518],["C",2.442,-0.528,0.017],["C",0.935,-0.33,0.244],["O",0.268,-1.524,-0.188],["C",-1.106,-1.379,-0.527],["O",-1.759,-2.565,-0.09],["C",-1.81,-0.184,0.143],["O",-1.808,-0.382,1.572],["C",-1.091,1.127,-0.175],["O",-1.7,1.765,-1.307],["C",0.401,0.911,-0.487],["O",1.13,2.105,-0.17],["H",2.929,1.354,0.025],["H",2.778,-1.442,0.519],["H",2.664,-0.658,-1.048],["H",0.784,-0.208,1.324],["H",-1.194,-1.311,-1.617],["H",-1.331,-3.278,-0.594],["H",-2.861,-0.149,-0.163],["H",-2.019,-1.333,1.689],["H",-1.206,1.822,0.666],["H",-1.217,2.602,-1.444],["H",0.52,0.765,-1.568],["H",1.035,2.262,0.79]],"b":[[0,1,1],[1,2,1],[2,3,1],[3,4,1],[4,5,1],[4,6,1],[6,7,1],[6,8,1],[8,9,1],[8,10,1],[10,11,1],[10,2,1],[0,12,1],[1,13,1],[1,14,1],[2,15,1],[4,16,1],[5,17,1],[6,18,1],[7,19,1],[8,20,1],[9,21,1],[10,22,1],[11,23,1]]},"name":"C₆H₁₂O₆","cn":"葡萄糖","formula":"C6H12O6","tagline":"六元吡喃环单糖 · 多羟基","color":"#2fa78f","keywords":["葡萄糖","单糖","C6H12O6","葡萄糖"],"metrics":[{"label":"分子式","value":"C6H12O6","note":"RDKit 三维构象 · 显式全氢"},{"label":"键长范围","value":"0.97–1.54 Å","note":"三维构象实测距离"},{"label":"键角范围","value":"104°–116°","note":"全部成键角（含 H）"}],"summary":"葡萄糖是六碳单糖，在水溶液中主要以六元吡喃环半缩醛形式存在，环上带多个羟基和伯醇侧链。","principle":"具有多个手性碳、能发生银镜反应与费林反应（变旋平衡中的开链醛基）；是人体重要的能量来源。","src":"rdkit"},{"id":"glycine","type":"molecule","builder":"graph","graph":{"a":[["N",-1.634,0.328,0.191],["C",-0.512,-0.573,-0.134],["C",0.823,0.147,-0.006],["O",0.996,1.312,0.317],["O",1.871,-0.648,-0.297],["H",-1.477,0.705,1.128],["H",-1.568,1.148,-0.417],["H",-0.626,-0.929,-1.162],["H",-0.524,-1.422,0.555],["H",2.652,-0.068,-0.177]],"b":[[0,1,1],[1,2,1],[2,3,2],[2,4,1],[0,5,1],[0,6,1],[1,7,1],[1,8,1],[4,9,1]]},"name":"C₂H₅NO₂","cn":"甘氨酸","formula":"C2H5NO2","tagline":"最简单的氨基酸 · 非手性","color":"#2fa78f","keywords":["甘氨酸","C2H5NO2","甘氨酸"],"metrics":[{"label":"分子式","value":"C2H5NO2","note":"RDKit 三维构象 · 显式全氢"},{"label":"键长范围","value":"0.98–1.52 Å","note":"三维构象实测距离"},{"label":"键角范围","value":"104°–127°","note":"全部成键角（含 H）"}],"summary":"甘氨酸是侧链为氢的 α-氨基酸，分子式 C₂H₅NO₂，α 碳连有两个氢所以不是手性碳。","principle":"可形成两性离子，是蛋白质中允许链段灵活构象的非手性氨基酸。","src":"rdkit"},{"id":"alanine","type":"molecule","builder":"graph","graph":{"a":[["C",-0.865,1.016,0.497],["C",-0.244,-0.332,0.155],["N",-0.993,-0.921,-0.973],["C",1.244,-0.223,-0.209],["O",1.84,-0.916,-1.022],["O",1.925,0.674,0.531],["H",-0.394,1.45,1.386],["H",-0.743,1.733,-0.322],["H",-1.935,0.917,0.71],["H",-0.312,-1.006,1.016],["H",-1.891,-1.266,-0.641],["H",-0.474,-1.732,-1.318],["H",2.842,0.604,0.19]],"b":[[0,1,1],[1,2,1],[1,3,1],[3,4,2],[3,5,1],[0,6,1],[0,7,1],[0,8,1],[1,9,1],[2,10,1],[2,11,1],[5,12,1]]},"name":"C₃H₇NO₂","cn":"丙氨酸","formula":"C3H7NO2","tagline":"α-氨基酸 · 甲基侧链","color":"#2fa78f","keywords":["丙氨酸","C3H7NO2","丙氨酸"],"metrics":[{"label":"分子式","value":"C3H7NO2","note":"RDKit 三维构象 · 显式全氢"},{"label":"键长范围","value":"0.98–1.53 Å","note":"三维构象实测距离"},{"label":"键角范围","value":"104°–126°","note":"全部成键角（含 H）"}],"summary":"丙氨酸含氨基、羧基与甲基侧链，α 碳连接四个不同基团（CH₃、NH₂、COOH、H），是手性中心。","principle":"参与蛋白质的构建；可经转氨作用生成丙酮酸，是糖异生和糖酵解联系的中间体。","src":"rdkit"},{"id":"dopamine","type":"molecule","builder":"graph","graph":{"a":[["N",-3.84,-0.171,-0.485],["C",-2.393,-0.341,-0.621],["C",-1.646,0.333,0.535],["C",-0.151,0.158,0.408],["C",0.488,-0.944,1.001],["C",1.87,-1.124,0.873],["C",2.608,-0.199,0.146],["O",3.961,-0.32,-0.016],["C",1.98,0.892,-0.448],["O",2.713,1.794,-1.164],["C",0.61,1.079,-0.326],["H",-4.302,-0.601,-1.285],["H",-4.071,0.822,-0.526],["H",-2.071,0.079,-1.581],["H",-2.165,-1.412,-0.643],["H",-1.882,1.405,0.569],["H",-1.98,-0.079,1.496],["H",-0.092,-1.671,1.567],["H",2.339,-1.982,1.342],["H",4.249,-1.118,0.459],["H",3.631,1.46,-1.106],["H",0.144,1.938,-0.8]],"b":[[0,1,1],[1,2,1],[2,3,1],[3,4,1.5],[4,5,1.5],[5,6,1.5],[6,7,1],[6,8,1.5],[8,9,1],[8,10,1.5],[10,3,1.5],[0,11,1],[0,12,1],[1,13,1],[1,14,1],[2,15,1],[2,16,1],[4,17,1],[5,18,1],[7,19,1],[9,20,1],[10,21,1]]},"name":"C₈H₁₁NO₂","cn":"多巴胺","formula":"C8H11NO2","tagline":"儿茶酚 + 乙胺侧链","color":"#2fa78f","keywords":["多巴胺","儿茶酚胺","C8H11NO2","多巴胺"],"metrics":[{"label":"分子式","value":"C8H11NO2","note":"RDKit 三维构象 · 显式全氢"},{"label":"键长范围","value":"0.97–1.53 Å","note":"三维构象实测距离"},{"label":"键角范围","value":"104°–122°","note":"全部成键角（含 H）"}],"summary":"多巴胺是邻苯二酚（儿茶酚）环上带有乙胺侧链的神经递质分子。","principle":"既是神经递质又是合成肾上腺素、去甲肾上腺素的前体；邻二酚结构易被氧化。","src":"rdkit"},{"id":"adrenaline","type":"molecule","builder":"graph","graph":{"a":[["C",-3.659,1.361,0.196],["N",-2.592,1.864,-0.663],["C",-1.26,1.396,-0.218],["C",-1.006,-0.092,-0.566],["O",-1.335,-0.302,-1.944],["C",0.427,-0.492,-0.289],["C",1.417,-0.426,-1.287],["C",2.744,-0.765,-1.006],["C",3.084,-1.166,0.276],["O",4.392,-1.432,0.562],["C",2.111,-1.266,1.264],["O",2.43,-1.739,2.505],["C",0.793,-0.916,1.0],["H",-3.749,0.272,0.135],["H",-3.506,1.652,1.24],["H",-4.614,1.782,-0.132],["H",-2.599,2.884,-0.615],["H",-0.525,2.008,-0.757],["H",-1.107,1.589,0.85],["H",-1.674,-0.741,0.012],["H",-2.089,0.302,-2.102],["H",1.153,-0.107,-2.294],["H",3.502,-0.699,-1.781],["H",4.538,-1.109,1.469],["H",3.071,-2.459,2.354],["H",0.052,-0.993,1.791]],"b":[[0,1,1],[1,2,1],[2,3,1],[3,4,1],[3,5,1],[5,6,1.5],[6,7,1.5],[7,8,1.5],[8,9,1],[8,10,1.5],[10,11,1],[10,12,1.5],[12,5,1.5],[0,13,1],[0,14,1],[0,15,1],[1,16,1],[2,17,1],[2,18,1],[3,19,1],[4,20,1],[6,21,1],[7,22,1],[9,23,1],[11,24,1],[12,25,1]]},"name":"C₉H₁₃NO₃","cn":"肾上腺素","formula":"C9H13NO3","tagline":"儿茶酚胺类激素","color":"#2fa78f","keywords":["肾上腺素","肾上腺激素","C9H13NO3","肾上腺素"],"metrics":[{"label":"分子式","value":"C9H13NO3","note":"RDKit 三维构象 · 显式全氢"},{"label":"键长范围","value":"0.97–1.55 Å","note":"三维构象实测距离"},{"label":"键角范围","value":"104°–122°","note":"全部成键角（含 H）"}],"summary":"肾上腺素分子含儿茶酚环、侧链羟基与 N-甲基仲胺基，具有一个手性碳。","principle":"是重要的激素与神经递质，参与应激反应；酚羟基与醇羟基使其兼具酸碱和氧化特性。","src":"rdkit"},{"id":"s8","type":"molecule","builder":"graph","graph":{"a":[["S",0.54,1.938,0.843],["S",-1.093,2.229,-0.366],["S",-1.943,0.417,-0.826],["S",-1.831,-0.717,0.874],["S",-0.716,-2.373,0.389],["S",0.819,-1.829,-0.86],["S",2.194,-0.816,0.257],["S",2.03,1.152,-0.311]],"b":[[0,1,1],[1,2,1],[2,3,1],[3,4,1],[4,5,1],[5,6,1],[6,7,1],[7,0,1]]},"name":"S₈","cn":"环八硫","formula":"S8","tagline":"皇冠形 · D4d 构象 · 非极性分子晶体","color":"#2fa78f","keywords":["S₈","皇冠形","八元环","S—S 单键","非极性","S8","环八硫"],"metrics":[{"label":"分子式","value":"S8","note":"RDKit 三维构象 · 显式全氢"},{"label":"键长范围","value":"2.04–2.05 Å","note":"三维构象实测距离"},{"label":"键角范围","value":"106°–110°","note":"全部成键角（含 H）"}],"summary":"8 个硫原子首尾相连形成褶皱的八元环，每个硫与相邻两个硫成键，D4d 构象像一顶立体的皇冠；S—S 约 2.05 Å，S—S—S 约 108°。","principle":"S₈ 是分子晶体：分子间靠较弱的范德华力结合，熔点不高（约 115 ℃）、质脆，难溶于水而易溶于 CS₂；加热时环状分子破坏并重组为更长链状分子，黏度先增后减。","src":"rdkit"},{"id":"so2","type":"molecule","builder":"graph","graph":{"a":[["S",0.0,0.0,0.0],["O",-1.237,0.722,0.0],["O",1.237,0.722,0.0]],"b":[[0,1,2],[0,2,2]]},"name":"SO₂","cn":"二氧化硫","formula":"O2S","tagline":"折线形（V 形）· 极性分子 · 孤对电子","color":"#2fa78f","keywords":["SO₂","折线形","V 形","极性","S—O 键","孤对电子","O2S","二氧化硫"],"metrics":[{"label":"分子式","value":"O2S","note":"RDKit 三维构象 · 显式全氢"},{"label":"键长范围","value":"1.43–1.43 Å","note":"三维构象实测距离"},{"label":"键角范围","value":"119.5°","note":"全部成键角（含 H）"}],"summary":"硫原子位于中心，两个氧原子位于两侧，O—S—O 约 119.5°，S=O 约 1.43 Å；硫上的一对孤对电子使分子呈折线形，正负电荷中心不重合。","principle":"SO₂ 易溶于水生成亚硫酸；S 为 +4 价，既有氧化性又有还原性，能漂白品红溶液，工业烟气中的 SO₂ 常用碱性浆液吸收。","src":"rdkit"},{"id":"nh3","type":"molecule","builder":"graph","graph":{"a":[["N",0.005,0.005,0.296],["H",0.916,-0.201,-0.112],["H",-0.633,-0.697,-0.076],["H",-0.288,0.893,-0.107]],"b":[[0,1,1],[0,2,1],[0,3,1]]},"name":"NH₃","cn":"氨","formula":"H3N","tagline":"三角锥形 · sp³ 杂化 · 一对孤对电子","color":"#2fa78f","keywords":["NH₃","三角锥形","孤对电子","sp³ 杂化","107°","氢键","H3N","氨"],"metrics":[{"label":"分子式","value":"H3N","note":"RDKit 三维构象 · 显式全氢"},{"label":"键长范围","value":"1.02–1.02 Å","note":"三维构象实测距离"},{"label":"键角范围","value":"106.0°","note":"全部成键角（含 H）"}],"summary":"氮原子采取 sp³ 杂化，三个 N—H 键指向三角锥的三个顶点，键长约 1.01 Å，H—N—H 约 107°；一对孤对电子占据第四个杂化轨道，使分子具有较大偶极矩。","principle":"孤对电子使 NH₃ 成为路易斯碱，能接受 H⁺ 生成 NH₄⁺；N—H 键的极性与孤对电子使氨分子之间形成氢键，所以氨极易溶于水，水溶液显弱碱性。","src":"rdkit"},{"id":"c2h4","type":"molecule","builder":"graph","graph":{"a":[["C",0.521,0.103,0.405],["C",-0.521,-0.103,-0.405],["H",1.299,-0.646,0.518],["H",0.616,1.023,0.973],["H",-0.616,-1.023,-0.973],["H",-1.299,0.646,-0.518]],"b":[[0,1,2],[0,2,1],[0,3,1],[1,4,1],[1,5,1]]},"name":"C₂H₄","cn":"乙烯","formula":"C2H4","tagline":"平面结构 · C=C 双键 · sp² 杂化","color":"#2fa78f","keywords":["C₂H₄","同一平面","双键","sp² 杂化","π 键","加成反应","聚乙烯","C2H4","乙烯"],"metrics":[{"label":"分子式","value":"C2H4","note":"RDKit 三维构象 · 显式全氢"},{"label":"键长范围","value":"1.09–1.34 Å","note":"三维构象实测距离"},{"label":"键角范围","value":"118°–121°","note":"全部成键角（含 H）"}],"summary":"两个碳原子以双键相连（C=C 约 1.34 Å），C—H 约 1.08 Å，H—C—H 约 117.4°；六个原子共平面，两个碳均为 sp² 杂化，未参与杂化的 p 轨道肩并肩重叠形成 π 键。","principle":"π 键的电子云分布在双键平面的上下两侧，较易断裂，因此乙烯容易发生加成反应和加聚反应；乙烯水化可制乙醇，聚合则得到聚乙烯。","src":"rdkit"},{"id":"ethanol","type":"molecule","builder":"graph","graph":{"a":[["C",-0.886,0.164,-0.073],["C",0.473,-0.504,-0.048],["O",1.385,0.279,0.707],["H",-0.821,1.157,-0.529],["H",-1.606,-0.436,-0.637],["H",-1.264,0.306,0.945],["H",0.869,-0.626,-1.061],["H",0.405,-1.492,0.417],["H",1.446,1.151,0.28]],"b":[[0,1,1],[1,2,1],[0,3,1],[0,4,1],[0,5,1],[1,6,1],[1,7,1],[2,8,1]]},"name":"C₂H₅OH","cn":"乙醇","formula":"C2H6O","tagline":"含羟基 —OH · 氢键供体","color":"#2fa78f","keywords":["乙醇","羟基","氢键","互溶","酯化反应","乙酸乙酯","C2H6O","乙醇"],"metrics":[{"label":"分子式","value":"C2H6O","note":"RDKit 三维构象 · 显式全氢"},{"label":"键长范围","value":"0.97–1.51 Å","note":"三维构象实测距离"},{"label":"键角范围","value":"107°–111°","note":"全部成键角（含 H）"}],"summary":"乙烷分子中的一个氢被羟基取代即得乙醇：C—C 约 1.53 Å、C—O 约 1.43 Å、O—H 约 0.96 Å；氧原子 sp³ 杂化，C—O—H 约 108°，整个分子呈锯齿式构象。","principle":"羟基是乙醇的官能团：O—H 键可断裂表现弱酸性，C—O 键可在酯化反应中断裂；羟基使乙醇分子间及与水分子间都能形成氢键，故与水互溶。浓硫酸催化下与乙酸发生可逆酯化生成乙酸乙酯。","src":"rdkit"},{"id":"ethyl-acetate","type":"molecule","builder":"graph","graph":{"a":[["C",-2.089,0.882,0.469],["C",-1.172,-0.281,0.147],["O",0.161,0.224,0.005],["C",1.089,-0.727,-0.288],["C",2.443,-0.1,-0.414],["O",0.864,-1.921,-0.429],["H",-2.051,1.635,-0.326],["H",-1.771,1.379,1.392],["H",-3.122,0.544,0.587],["H",-1.205,-1.015,0.96],["H",-1.489,-0.754,-0.79],["H",3.18,-0.873,-0.65],["H",2.723,0.372,0.531],["H",2.438,0.634,-1.225]],"b":[[0,1,1],[1,2,1],[2,3,1],[3,4,1],[3,5,2],[0,6,1],[0,7,1],[0,8,1],[1,9,1],[1,10,1],[4,11,1],[4,12,1],[4,13,1]]},"name":"CH₃COOCH₂CH₃","cn":"乙酸乙酯","formula":"C4H8O2","tagline":"酯基 —COO— · 低级酯 · 平面酯基","color":"#2fa78f","keywords":["乙酸乙酯","酯基","C=O 键长","酯化反应","饱和碳酸钠溶液","分层","C4H8O2","乙酸乙酯"],"metrics":[{"label":"分子式","value":"C4H8O2","note":"RDKit 三维构象 · 显式全氢"},{"label":"键长范围","value":"1.09–1.52 Å","note":"三维构象实测距离"},{"label":"键角范围","value":"107°–126°","note":"全部成键角（含 H）"}],"summary":"乙酸乙酯由乙酰基与乙氧基通过酯基 —COO— 相连：羰基 C=O 约 1.21 Å，酯基 C—O 约 1.36 Å（具部分双键性，比普通 C—O 短），C—O—C 约 117°，酯基片段近平面。","principle":"低级酯通常是无色、有芳香气味的液体，难溶于水、密度比水小，易溶于有机溶剂。酯化反应可逆，浓硫酸起催化与吸水作用；饱和 Na₂CO₃ 溶液用于吸收乙酸、溶解乙醇并降低乙酸乙酯的溶解度。","src":"rdkit"}];
  extraMols.forEach(function(m){ m.page = m.page || 0; m.ringRadius = 0.6; M[m.id] = m; });
  var extraApps = [{"id":"reflux","type":"apparatus","builder":"reflux","name":"Reflux","cn":"加热回流装置","formula":"圆底烧瓶 + 球形冷凝管 + 电热套","color":"#e6a532","tagline":"长时间加热 · 蒸气冷凝回流","summary":"圆底烧瓶盛放反应液并加入沸石，竖直连接冷凝管，下端进水、上端出水。加热至微沸后，蒸气在冷凝管内壁液化并回流到烧瓶中，使反应在溶剂沸点附近持续进行。","equation":"反应物 + 溶剂（回流）→ 产物；冷凝水：下进上出","metrics":[{"label":"反应温度","value":"溶剂沸点","note":"蒸气温度稳定"},{"label":"冷却水流向","value":"下进上出","note":"逆流换热"},{"label":"防暴沸","value":"加沸石/搅拌","note":"忘加时须冷却后补加"}],"keywords":["回流","加热回流","冷凝管","圆底烧瓶","沸石"],"principle":"回流是有机合成最常用的加热方式：冷凝管把蒸气冷凝回烧瓶，既维持恒定反应温度又避免溶剂流失。若反应放热剧烈或有气体生成，应控制加热速率或改用滴加/分水器等装置。","components":[{"id":"flask","name":"圆底烧瓶","role":"反应容器","desc":"盛放反应物与溶剂；加入沸石或磁子防暴沸，液体体积不超过容积的 2/3。"},{"id":"condenser","name":"冷凝管","role":"冷凝回流","desc":"内管通蒸气、外套通冷却水；球形内芯增大冷凝面积，使蒸气充分液化后滴回烧瓶。"},{"id":"jacket","name":"冷凝水夹套","role":"逆流冷却","desc":"冷却水从下口进入、上口流出，充满夹套排出气泡，冷却效果好。"},{"id":"heater","name":"电热套/加热源","role":"供热","desc":"点击开启加热：烧瓶内液体微沸产生气泡，蒸气上升并在冷凝管中液化回流。"},{"id":"clamp","name":"铁架台与铁夹","role":"固定支撑","desc":"固定烧瓶与冷凝管，保证装置稳固、连接处不漏气。"},{"id":"stem","name":"干燥管/尾气管","role":"隔绝湿气","desc":"需无水条件时在顶部接干燥管；有刺激性/有毒气体则应接气体吸收装置。"}],"page":0,"ringRadius":0.8,"src":"apparatus-extra"},{"id":"separatory","type":"apparatus","builder":"separatory","name":"Extraction","cn":"分液漏斗萃取装置","formula":"分液漏斗 + 烧杯 + 铁圈","color":"#3d8bd9","tagline":"液-液萃取 · 振荡分液","summary":"分液漏斗梨形容器装入互不相溶的两种溶剂与待萃取溶液，加入萃取剂后振荡、放气、静置分层。溶质按分配系数转移到溶解度更大的溶剂中；下层由下口放出，上层由上口倒出。","equation":"分配定律：c₁/c₂ = K（一定温度下近似为常数）","metrics":[{"label":"萃取依据","value":"分配系数不同","note":"溶质在两相溶解度差异"},{"label":"液体走向","value":"下层下口 / 上层上口","note":"防止交叉污染"},{"label":"操作要点","value":"振荡后放气","note":"手握瓶颈、旋塞朝内"}],"keywords":["萃取","分液","分液漏斗","有机层","水层","分配系数"],"principle":"液-液萃取利用物质在互不相溶两溶剂中溶解度和分配系数不同实现转移。多次少量萃取比一次同体积萃取效率高；洗涤是去除杂质，萃取是提取目标物，两者操作相似但目的不同。","components":[{"id":"funnel","name":"分液漏斗","role":"萃取容器","desc":"梨形分液漏斗适合振荡萃取；装液量不宜超过容积的 2/3。"},{"id":"upper","name":"上层液体（有机相）","role":"密度较小","desc":"如乙醚/乙酸乙酯萃取水溶液中的有机物时，有机相常在上层（密度小于水）。"},{"id":"lower","name":"下层液体（水相）","role":"密度较大","desc":"当使用 CCl₄、CH₂Cl₂ 等密度大的萃取剂时，有机相在下层。"},{"id":"stopcock","name":"旋塞","role":"控制流速","desc":"点击旋塞开始分液：下层液体沿漏斗颈流入烧杯，上层从分液漏斗上口倒出。"},{"id":"beaker","name":"接收烧杯","role":"收集液体","desc":"承接放出的下层液体；分液时漏斗下端尖嘴应紧贴烧杯内壁防飞溅。"}],"page":0,"ringRadius":0.8,"src":"apparatus-extra"},{"id":"chromatography","type":"apparatus","builder":"chromatography","name":"Column Chromatography","cn":"柱色谱分离装置","formula":"层析柱 + 硅胶 + 洗脱剂","color":"#8a62c9","tagline":"按极性差异 · 逐带洗脱","summary":"玻璃层析柱中装填硅胶（极性固定相），样品加在顶部，洗脱剂从上向下流动。各组分在固定相与流动相间反复吸附-解吸，极性小、与硅胶作用弱的组分移动快先流出，极性大的后流出，从而分段收集。","equation":"洗脱顺序：极性小（Rf 大）先出柱 → 极性大后出柱","metrics":[{"label":"固定相","value":"硅胶 SiO₂","note":"表面 Si—OH 呈极性"},{"label":"流动相","value":"石油醚/乙酸乙酯等","note":"按比例调极性"},{"label":"检视","value":"TLC 跟踪","note":"按 Rf 判断收集时机"}],"keywords":["柱色谱","柱层析","硅胶","洗脱剂","色谱","层析"],"principle":"柱色谱是制备性分离混合物的常用方法；薄层色谱（TLC）可用来筛选展开剂比例。正相硅胶柱中增加洗脱剂极性（如加入乙酸乙酯）会加快洗脱。点击活塞可观察三色样品带因极性不同而下移速率不同，依次流出。","components":[{"id":"column","name":"玻璃层析柱","role":"分离场所","desc":"带砂芯板与活塞的竖直玻璃柱，均匀装填固定相，不可有气泡或裂纹。"},{"id":"silica","name":"硅胶固定相","role":"极性吸附剂","desc":"表面 Si—OH 与极性基团形成氢键/偶极作用；样品各组分因极性差异受阻滞程度不同。"},{"id":"solvent","name":"洗脱剂","role":"流动相","desc":"由柱顶连续加入（可加少量沙层防冲）；极性应与目标 TLC 的 Rf≈0.2–0.3 相匹配。"},{"id":"stopcock","name":"活塞/旋塞","role":"控制洗脱","desc":"点击活塞开始洗脱：三色样品带以不同速度向下迁移，接收瓶中出现流出液。"},{"id":"flask","name":"接收瓶","role":"分部收集","desc":"按颜色带/紫外或 TLC 检测分段收集不同组分流出液。"}],"page":0,"ringRadius":0.8,"src":"apparatus-extra"},{"id":"filtration","type":"apparatus","builder":"filtration","name":"Suction Filtration","cn":"减压抽滤装置","formula":"布氏漏斗 + 抽滤瓶 + 真空","color":"#2f8f9f","tagline":"固液快速分离 · 布氏漏斗","summary":"布氏漏斗内铺略小于内径的滤纸并润湿，装好抽滤瓶，通过支管连接真空泵/循环水泵。开启抽气后固液混合物在压差下快速过滤，晶体截留在滤纸上形成滤饼，滤液进入抽滤瓶。","equation":"抽滤结束：先拔下胶管（通大气）→ 再关泵，防倒吸","metrics":[{"label":"滤纸尺寸","value":"略小于漏斗内径","note":"平铺润湿并紧贴"},{"label":"压力差","value":"抽滤瓶减压","note":"加快过滤速率"},{"label":"操作顺序","value":"先开泵后过滤 / 先拔管后关泵","note":"防止倒吸"}],"keywords":["抽滤","布氏漏斗","减压过滤","过滤","抽滤瓶"],"principle":"减压抽滤用于重结晶收获晶体或分离不溶性固体。若滤液有强腐蚀性/有机溶剂需选择匹配的耐压装置与防倒吸安全瓶；若目标产物是滤液则切勿抽得太干。","components":[{"id":"funnel","name":"布氏漏斗","role":"放置滤纸与滤饼","desc":"瓷质多孔板，滤纸平铺润湿紧贴，混合液倒入后打开真空泵抽滤。"},{"id":"paper","name":"滤纸","role":"过滤介质","desc":"直径略小于漏斗内径，过大会边缘起皱漏滤；用溶剂润湿使紧贴。"},{"id":"cake","name":"滤饼（晶体）","role":"目标固体","desc":"抽滤过程中晶体在滤纸上逐渐堆积，最后用少量冷溶剂洗涤、压干。"},{"id":"flask","name":"抽滤瓶","role":"承接滤液","desc":"厚壁锥形瓶，耐受一定负压，经支管抽气。"},{"id":"filtrate","name":"母液/滤液","role":"透过液","desc":"含可溶性杂质或目标滤液；抽滤瓶内液面逐渐上升。"},{"id":"vacuum","name":"真空泵接口","role":"产生压差","desc":"循环水泵/隔膜泵经橡胶管与支管相连，提供负压降低过滤阻力。"}],"page":0,"ringRadius":0.8,"src":"apparatus-extra"},{"id":"rotavap","type":"apparatus","builder":"rotavap","name":"Rotary Evaporator","cn":"旋转蒸发仪","formula":"旋转瓶 + 水浴 + 冷凝管 + 接收瓶","color":"#2a9d8f","tagline":"减压 · 旋转 · 温和浓缩","summary":"旋转蒸发瓶在水浴中减压旋转，使溶剂在较低温度下迅速蒸发；蒸气管经冷凝管被冷凝并收集到接收瓶。旋转形成薄液膜，增大蒸发面积并避免暴沸，适合浓缩对热敏感或较大量溶液。","equation":"减压 → 溶剂沸点降低 → 旋转薄膜蒸发 → 冷凝回收","metrics":[{"label":"核心优势","value":"低温快速浓缩","note":"旋转薄膜 + 减压"},{"label":"水浴温度","value":"依溶剂沸点/真空度","note":"一般温和加热"},{"label":"结束操作","value":"先停旋转/通气再取瓶","note":"防倒吸与暴沸"}],"keywords":["旋转蒸发","旋蒸","减压蒸馏","旋转蒸发仪","浓缩"],"principle":"旋转蒸发集减压、加热、旋转于一体：降低系统压力使溶剂沸点下降，旋转增加蒸发面积并防止暴沸，冷凝管回收溶剂。对易发泡或有固体的体系需控温、控真空度。","components":[{"id":"bath","name":"水浴锅","role":"均匀供热","desc":"提供均匀、可控的加热；浴温不宜过高以免暴沸或物料分解。"},{"id":"flask","name":"旋转蒸发瓶","role":"蒸发容器","desc":"点击开关后绕轴旋转，液体铺展为薄膜，温度均匀、蒸发迅速。"},{"id":"condenser","name":"冷凝管","role":"冷凝溶剂蒸气","desc":"溶剂蒸气在冷凝管内壁液化，沿管流入接收瓶。"},{"id":"receiver","name":"接收瓶","role":"回收溶剂","desc":"收集蒸出的溶剂；体积不得超过瓶容积。"},{"id":"vacuum","name":"真空接口","role":"减压","desc":"外接真空泵/循环水泵；操作结束先缓慢通气至常压。"}],"page":0,"ringRadius":0.8,"src":"apparatus-extra"},{"id":"sublimation","type":"apparatus","builder":"sublimation","name":"Sublimation","cn":"升华提纯装置","color":"#7d5bb5","tagline":"固→气→固 · 冷指凝华","summary":"利用某些固体在低于熔点时蒸气压较大的性质，加热使其直接升华成蒸气，蒸气在冷的表面（冷指或漏斗）重新凝华结晶，与不挥发的杂质分离，达到提纯目的。","equation":"固体（受热）→ 蒸气 → 冷表面凝华（高纯晶体）","metrics":[{"label":"分离原理","value":"升华 / 凝华","note":"避免液态出现"},{"label":"适用样品","value":"碘、萘、咖啡因等","note":"杂质不具挥发性"},{"label":"收集方式","value":"冷指表面结晶","note":"刮下即为纯化固体"}],"keywords":["升华","凝华","冷指","升华提纯","咖啡因"],"principle":"升华提纯适合易升华且杂质不挥发的固体。装置可减压降低升华温度。含咖啡因的茶/咖啡提取物正是经升华得到咖啡因白色针状晶体；碘升华可由紫黑色直接变为紫色蒸气，遇冷凝华。","components":[{"id":"solid","name":"粗样品","role":"待纯化固体","desc":"含目标升华组分与不挥发杂质；随升华进行而逐渐减少。"},{"id":"coldfinger","name":"冷指","role":"低温凝华表面","desc":"通冷却水保持低温，升华的蒸气在其外表面结晶为纯净晶体。"},{"id":"flask","name":"升华容器","role":"密封罩体","desc":"防止蒸气逸散，必要时减压或通惰性气体。"},{"id":"heater","name":"加热源","role":"提供升华能量","desc":"加热温度低于样品熔点，使蒸气压足够升华。"}],"page":0,"ringRadius":0.8,"src":"apparatus-extra"},{"id":"nmr3d","type":"apparatus","builder":"spectrum","variant":"nmr","name":"¹H NMR","cn":"3D 核磁共振氢谱台","formula":"化学位移 δ / ppm · 积分 · 裂分","color":"#2b8f86","tagline":"点击峰柱 · 旋转查看谱图","summary":"把 ¹H NMR 谱图立体化：横轴为化学位移 δ（ppm），柱高示意吸收强度/积分。点击不同峰柱查看其化学位移、裂分与结构归属；开启扫描可观察光标依次扫过各峰。","equation":"δ = 化学位移；裂分遵循 n+1 规则（受邻位等价氢影响）","metrics":[{"label":"横坐标","value":"δ / ppm","note":"从左高场低 δ 到右？"},{"label":"积分","value":"峰面积∝H 数","note":"给出各类氢相对数目"},{"label":"裂分","value":"n+1 峰","note":"由邻位等价氢数决定"}],"keywords":["NMR","核磁共振氢谱","化学位移","积分","耦合","裂分"],"principle":"核磁共振氢谱是有机结构鉴定最有力的工具之一：δ 值反映氢核的电子云屏蔽环境，积分面积比给出各类氢的相对数量，耦合裂分和耦合常数 J 提供相邻氢的连接关系。","components":[{"id":"peak_0","name":"峰 A · δ 0.9（t）","role":"高场甲基","desc":"典型烷基 CH₃，邻近一个 CH₂ 时裂分为三重峰。"},{"id":"peak_1","name":"峰 B · δ 2.1（s）","role":"单峰","desc":"与羰基/杂原子相邻但无邻氢耦合，如 CH₃CO— 的甲基单峰。"},{"id":"peak_2","name":"峰 C · δ 3.65（q）","role":"连氧 CH₂","desc":"氧/卤素去屏蔽使化学位移增大；与甲基相邻裂分为四重峰（典型乙基—OCH₂CH₃）。"},{"id":"peak_3","name":"峰 D · δ 7.26","role":"芳香氢","desc":"苯环去屏蔽区 δ 7–8，常呈复杂多重峰。"}],"page":0,"ringRadius":1.05,"src":"apparatus-extra"},{"id":"ir3d","type":"apparatus","builder":"spectrum","variant":"ir","name":"IR","cn":"3D 红外光谱台","formula":"波数 / cm⁻¹ · 官能团特征吸收","color":"#c96f2f","tagline":"点击吸收峰 · 识别官能团","summary":"将红外吸收峰立体化为 3D 柱形谱：左侧高波数、右侧指纹区。点击各峰查看官能团归属和振动类型，帮助识别 O—H、C—H、C=O、C—O 等特征吸收。","equation":"ν̃ = 1303 × √(k/μ) cm⁻¹（键力常数越大/折合质量越小，波数越高）","metrics":[{"label":"横坐标","value":"波数 cm⁻¹","note":"从左 4000 到右 ~600"},{"label":"强度依据","value":"偶极矩变化","note":"极性键振动吸收强"},{"label":"特征区","value":"官能团区/指纹区","note":"1500 cm⁻¹ 常为分界"}],"keywords":["红外光谱","IR","波数","cm−1","羰基吸收"],"principle":"红外光谱利用分子振动能级跃迁：只有偶极矩发生变化的振动才吸收红外光。官能团区（4000–1500 cm⁻¹）特征性强，指纹区（1500–600 cm⁻¹）细节丰富可用于对照鉴定。","components":[{"id":"peak_0","name":"3350 cm⁻¹ · O—H","role":"羟基伸缩","desc":"醇/酚 O—H 群峰宽强；氢键使峰变宽向低波数移动。"},{"id":"peak_1","name":"2960 cm⁻¹ · C—H","role":"饱和 C—H 伸缩","desc":"sp³ C—H 在 3000 cm⁻¹ 以下；sp² C—H 通常在 3000 以上。"},{"id":"peak_2","name":"1715 cm⁻¹ · C=O","role":"羰基伸缩","desc":"羰基峰强而明确；醛酮约 1705–1725，酯约 1735–1750，酰胺约 1630–1690（共轭使波数降低）。"},{"id":"peak_3","name":"1050 cm⁻¹ · C—O","role":"C—O 伸缩","desc":"醇、醚、酯的 C—O 伸缩强吸收位于指纹区 1000–1300 cm⁻¹。"}],"page":0,"ringRadius":1.05,"src":"apparatus-extra"},{"id":"ms3d","type":"apparatus","builder":"spectrum","variant":"ms","name":"EI-MS","cn":"3D 质谱台","formula":"m/z · 分子离子与碎片离子","color":"#b5553c","tagline":"点击质荷比峰 · 推断分子质量","summary":"电子轰击质谱（EI-MS）用高能电子轰击分子使其失去电子并碎裂，记录正离子质荷比 m/z 与相对丰度。点击各峰查看代表意义：基峰、分子离子峰、重排碎片峰等。","equation":"M + e⁻ → M⁺• + 2e⁻；碎片如 CH₃CO⁺（m/z 43）","metrics":[{"label":"横坐标","value":"m/z","note":"质荷比"},{"label":"最强峰","value":"基峰 = 100%","note":"相对丰度参照"},{"label":"分子量","value":"分子离子峰 m/z","note":"高分辨可得精确分子式"}],"keywords":["质谱","质荷比","碎片离子","分子离子","基峰","EI"],"principle":"质谱（MS）通过测定离子质荷比而确定相对分子质量与结构片段。EI 是硬电离源，碎片丰富适合结构解析；ESI/MALDI 等软电离更适合大分子与真核分子。","components":[{"id":"peak_0","name":"m/z 43 · 基峰","role":"稳定碎片离子","desc":"相对丰度 100%，如乙酰基正离子 CH₃CO⁺，提示分子中有乙酰基或相关结构。"},{"id":"peak_1","name":"m/z 58 · 重排碎片","role":"偶电子离子","desc":"常由麦氏重排（McLafferty）产生，需要羰基和 γ-H 的六元环过渡态。"},{"id":"peak_2","name":"m/z 72","role":"大碎片/分子离子","desc":"可能是失去较小中性分子（如 H₂O、CO）后的碎片离子。"},{"id":"peak_3","name":"m/z 99","role":"同位素/失氢峰","desc":"需结合同位素峰（M+1、M+2）和氮规则综合判断。"}],"page":0,"ringRadius":1.05,"src":"apparatus-extra"},{"id":"orbital","type":"apparatus","builder":"orbital","name":"π Orbital","cn":"π 分子轨道 3D 模型","formula":"p 轨道重叠 · 成键 / 反键","color":"#d9643c","tagline":"红蓝代表不同相位 · 点击切换 π/π*","summary":"展示两个碳原子的 p 轨道肩并肩重叠形成 π 键的模型：红、蓝两色半透明瓣表示 p 轨道的正负相位（波函数符号）。开启演示切换到 π* 反键轨道：相邻 p 轨道相位相反，中间出现节面，电子云密度为零。","equation":"π 成键：同相重叠（+/+ 与 −/−）；π* 反键：反相重叠（+/−），出现节面","metrics":[{"label":"成键轨道","value":"π（无节面）","note":"电子云集中在核间区"},{"label":"反键轨道","value":"π*（有节面）","note":"键中点电子云密度为零"},{"label":"轨道对称","value":"同相成键/反相成键","note":"奇偶对称性决定允许的周环反应"}],"keywords":["分子轨道","π 轨道","π*","成键轨道","反键轨道","HOMO","LUMO","节面","轨道对称"],"principle":"分子轨道由原子轨道线性组合而成：相位相同组合为成键轨道，电子云集中在键轴附近使体系能量降低；相位相反组合为反键轨道，出现节面（电子概率为零处），能量升高。Diels–Alder、电环化等周环反应的立体选择性由 HOMO/LUMO 的轨道对称性决定。","components":[{"id":"carbon","name":"碳原子核","role":"提供 2p 轨道","desc":"每个碳原子用一个 2p 轨道参与 π 键形成；三个 sp² 轨道形成 σ 骨架。"},{"id":"lobe_left","name":"左侧 p 轨道（+ / −）","role":"相位标记","desc":"红色与蓝色分别表示波函数的相反相位，不是正负电荷。"},{"id":"lobe_right","name":"右侧 p 轨道（+ / −）","role":"决定成键/反键","desc":"与左侧同相组合 → π 成键轨道；反相组合 → π* 反键轨道。"},{"id":"sigma","name":"C—C σ 键","role":"σ 骨架","desc":"沿键轴头碰头重叠，电子云围绕键轴呈圆柱对称。"},{"id":"node","name":"节面（反键时出现）","role":"电子云为零","desc":"π* 反键轨道在两核中间平面有一个垂直节面，此处电子云密度为零。"}],"page":0,"ringRadius":1.05,"src":"apparatus-extra"}];
  extraApps.forEach(function(m){ M[m.id] = m; });
  // 扩展知识图谱：在原有 15 节点基础上加入核心分子、官能团概念与实验装置
  var G = D.graph || (D.graph = { nodes: [], edges: [] });
  var existing = {}; G.nodes.forEach(function(n){ existing[n.id] = 1; });
  var newNodes = [
    {id:"benzene", label:"苯", kind:"model", target:"benzene"}, {id:"methane", label:"甲烷", kind:"model", target:"methane"},
    {id:"ethane", label:"乙烷", kind:"model", target:"ethane"}, {id:"acetylene", label:"乙炔", kind:"model", target:"acetylene"},
    {id:"cyclohexane", label:"环己烷", kind:"model", target:"cyclohexane"}, {id:"phenol", label:"苯酚", kind:"model", target:"phenol"},
    {id:"ethanol", label:"乙醇", kind:"model", target:"ethanol"}, {id:"acetic-acid", label:"乙酸", kind:"model", target:"acetic-acid"},
    {id:"acetone", label:"丙酮", kind:"model", target:"acetone"}, {id:"acetaldehyde", label:"乙醛", kind:"model", target:"acetaldehyde"},
    {id:"ethyl-acetate", label:"乙酸乙酯", kind:"model", target:"ethyl-acetate"}, {id:"pyridine", label:"吡啶", kind:"model", target:"pyridine"},
    {id:"pyrrole", label:"吡咯", kind:"model", target:"pyrrole"}, {id:"butadiene", label:"丁二烯", kind:"model", target:"butadiene"},
    {id:"lactic-acid", label:"乳酸", kind:"model", target:"lactic-acid"}, {id:"aspirin", label:"阿司匹林", kind:"model", target:"aspirin"},
    {id:"styrene", label:"苯乙烯", kind:"model", target:"styrene"}, {id:"naphthalene", label:"萘", kind:"model", target:"naphthalene"},
    {id:"aniline", label:"苯胺", kind:"model", target:"aniline"}, {id:"reflux", label:"回流装置", kind:"model", target:"reflux"},
    {id:"separatory", label:"分液萃取", kind:"model", target:"separatory"}, {id:"chromatography", label:"柱色谱", kind:"model", target:"chromatography"},
    {id:"filtration", label:"减压抽滤", kind:"model", target:"filtration"}, {id:"rotavap", label:"旋转蒸发", kind:"model", target:"rotavap"},
    {id:"sublimation", label:"升华提纯", kind:"model", target:"sublimation"}, {id:"nmr3d", label:"¹H NMR", kind:"model", target:"nmr3d"},
    {id:"ir3d", label:"IR 光谱", kind:"model", target:"ir3d"}, {id:"ms3d", label:"质谱", kind:"model", target:"ms3d"},
    {id:"orbital", label:"π 轨道", kind:"model", target:"orbital"}, {id:"distillation", label:"蒸馏", kind:"model", target:"distillation"},
    {id:"titration", label:"滴定", kind:"model", target:"titration"}, {id:"galvanic", label:"原电池", kind:"model", target:"galvanic"},
    {id:"c-nucleophile", label:"亲核试剂", kind:"concept", desc:"富电子、能向缺电子中心提供电子对形成新键的物种，如 CN⁻、OH⁻、烯醇负离子、格氏试剂。"},
    {id:"c-electrophile", label:"亲电试剂", kind:"concept", desc:"缺电子、能接受电子对的物种，如 H⁺、Br⁺、碳正离子、羰基碳（δ⁺）。"},
    {id:"c-aromatic", label:"芳香性", kind:"concept", desc:"平面环状共轭体系满足 4n+2 个 π 电子时具有的特殊稳定性，如苯、吡啶、吡咯。"},
    {id:"c-stereo", label:"立体化学", kind:"concept", desc:"研究分子的三维空间排列（构型与构象）及其对性质和反应立体选择性的影响。"},
    {id:"c-spectro", label:"波谱分析", kind:"concept", desc:"NMR、IR、MS、UV 等测定分子结构的方法：化学位移、特征吸收与质荷比。"},
    {id:"c-retro", label:"逆合成分析", kind:"concept", desc:"从目标分子逆向切断为更简单前体的合成设计逻辑。"},
    {id:"c-free-radical", label:"自由基反应", kind:"concept", desc:"经均裂产生带未成对电子自由基的链式反应，如烷烃卤代、聚合。"},
    {id:"c-elimination", label:"消除反应", kind:"concept", desc:"从相邻原子脱去小分子形成 π 键，遵循 Zaitsev 规则与反式共平面要求。"},
  ];
  newNodes.forEach(function(n){ if (!existing[n.id]) { G.nodes.push(n); existing[n.id] = 1; } });
  var newEdges = [["benzene","c-aromatic","具有"],["benzene","c-electrophile","易发生亲电取代"],["benzene","phenol","羟基取代"],["benzene","aniline","氨基取代"],["benzene","naphthalene","稠环同系"],["benzene","styrene","侧链乙烯基"],["benzene","aspirin","含苯环药物"],["benzene","pyridine","杂环类似物"],["benzene","pyrrole","五元杂环对比"],["methane","c-free-radical","氯代经自由基"],["methane","ethane","同系物"],["ethane","cyclohexane","构象对比"],["ethane","acetylene","不饱和度对比"],["c2h4","c-electrophile","亲电加成"],["c2h4","c-free-radical","加聚"],["c2h4","styrene","苯乙烯聚合"],["acetylene","c-nucleophile","末端炔氢酸性"],["c2h4","c2h4",""],["ethanol","c-nucleophile","O亲核/弱酸"],["ethanol","acetic-acid","酯化"],["ethanol","ethyl-acetate","酯化产物"],["acetic-acid","aspirin","羧基衍生"],["acetone","c-electrophile","羰基碳亲电"],["acetaldehyde","acetone","羰基同系"],["acetone","c-nucleophile","烯醇负离子"],["c2h4","acetone","羟醛前体"],["cyclohexane","c-stereo","构象/直立平伏"],["lactic-acid","c-stereo","手性中心"],["c2h4","butadiene","共轭二烯"],["butadiene","benzene","Diels-Alder"],["pyridine","c-aromatic","芳杂环"],["pyrrole","c-aromatic","6π供电"],["reflux","distillation","加热装置"],["reflux","chromatography","合成-纯化"],["separatory","c-nucleophile","后处理萃取"],["rotavap","distillation","减压蒸馏"],["chromatography","c-spectro","TLC跟踪"],["filtration","c-stereo","结晶手性拆分"],["sublimation","c-spectro","咖啡因升华"],["nmr3d","c-spectro","结构鉴定"],["ir3d","c-spectro","官能团识别"],["ms3d","c-spectro","分子质量与碎片"],["orbital","c-aromatic","π 体系"],["orbital","c-pericyclic","轨道对称"],["c2h4","orbital","π 键"],["c-pericyclic","c-stereo","立体专一性"],["c-retro","benzene","逆推切断"],["c-retro","aspirin","逆推合成"],["c-elimination","c-electrophile","竞争关系"],["c-elimination","c-nucleophile","强碱/亲核竞争"],["c2h4","c-elimination","消除产物"],["c-free-radical","c-stereo","自由基立体化学"]].filter(function(e){ return e[2] && existing[e[0]] && existing[e[1]]; });
  var ekey = {}; G.edges.forEach(function(e){ ekey[e[0]+"|"+e[1]+"|"+e[2]] = 1; ekey[e[1]+"|"+e[0]+"|"+e[2]] = 1; });
  newEdges.forEach(function(e){ var k = e[0]+"|"+e[1]+"|"+e[2]; if (!ekey[k]) { G.edges.push(e); ekey[k] = 1; } });
})(window);

/* ===== src/provenance.js ===== */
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


/* ===== src/quiz-quality.js ===== */
/* ============================================================
 * 学补 · 题库质量闸（路线图 01 · P0 首个修补轮）
 * 现有 3894 道题来自 38 套按页模板，存在三类系统性偏差：
 *   1) 单选正确项恒为 A；2) 判断题恒为「正确」；3) 封面/目录/索引等非教学页也发题。
 * 本模块在数据装配时做确定性的规范化（同一 qid 结果永远一致）：
 *   - 非教学页（封面/标题页/版权页/目录/缩写对照/致谢/索引/元素周期表/前置）不再发题；
 *   - 单选选项按 qid 哈希稳定轮转 4 档，错误选项的关联模型同步重映射；
 *   - 判断题按 qid 哈希稳定取「原句（正确）」或「配对的反例句（错误）」并同步解析；
 *   - 全部题目标记为 legacy-warmup（旧版模板题，仅作概念热身，不计入正式能力评价）。
 * 人工审核的新题库上线后，由新题库替换本层；本层不新增题量。
 * ============================================================ */
(function (root) {
  var X = (root.Xuebu = root.Xuebu || {});

  // 非教学页：按「章」名判断（meta.pages[i].chapter 即章标题）
  var NON_TEACHING = /封面|标题页|版权页|目录|缩写对照|致谢|索引|元素周期表|前置/;

  // 38 套在用模板的判断题「反例句」：key = 原正确陈述；value = [错误陈述, 针对错误陈述的解析]
  var JUDGE_FALSE = {
    '有机化学主要研究含碳化合物的结构、性质、合成与反应机理。': [
      '有机化合物一定都含有氧元素，并且都能溶于水。',
      '有机化合物的本质特征是含碳的共价骨架；氧不是必需元素（如烃类），且大多数有机物难溶于水。'
    ],
    'sp² 杂化的原子采用平面三角形构型，未参与杂化的 p 轨道垂直于该平面。': [
      'sp² 杂化的原子采用四面体构型，未参与杂化的 p 轨道位于杂化轨道所在的平面内。',
      'sp² 杂化由 1 个 s 与 2 个 p 轨道混合，三个杂化轨道在同一平面呈 120°（平面三角形）；未杂化的 p 轨道垂直于该平面。'
    ],
    '在键线式中，杂原子（O、N、卤素等）及其所连氢原子一般应明确标出。': [
      '在键线式中，杂原子（O、N、卤素等）及其所连的氢原子也可以省略不写。',
      '键线式可省略的是碳符号和与碳相连的氢；杂原子及其相连的氢必须明确标出，否则结构不唯一。'
    ],
    '对映异构体的分子结构互为镜像且不能重合，除旋光方向外物理化学性质在非手性环境中基本相同。': [
      '对映异构体的分子结构互为镜像且可以重合，二者的物理化学性质完全相同。',
      '对映体互为镜像且不能重合；在非手性环境中性质基本相同，但旋光方向相反。'
    ],
    '环己烷椅式构象中的直立键（a 键）与平伏键（e 键）在室温下可经环翻转相互转化。': [
      '环己烷的 a 键与 e 键经环翻转后保持不变，室温下不能相互转化。',
      '说法有误：环翻转使原来的 a 键变 e、e 键变 a，室温下能垒约 42 kJ/mol、翻转很快，a/e 互换后并不保持不变。'
    ],
    '外消旋体是等物质的量的两种对映体的混合物，整体上不表现旋光性。': [
      '外消旋体是两种不同对映体的等量混合物，整体上旋光性会显著增强。',
      '等量对映体的旋光相互抵消，外消旋体（±）整体上不表现旋光性。'
    ],
    '烯烃的亲电双键部位电子云密度高，容易受到亲电试剂的进攻。': [
      '烯烃的 C=C 双键电子云密度很低，容易受到亲核试剂的进攻。',
      'C=C 的 π 电子云暴露在双键平面上下、密度较高，容易受到缺电子的亲电试剂进攻。'
    ],
    '叔丁基溴在强极性溶剂中水解主要经 SN1 机理，先离解生成稳定的叔丁基碳正离子。': [
      '叔丁基溴在强极性溶剂中水解主要经 SN2 机理，生成构型完全反转的产物。',
      '叔丁基溴空间位阻大，离解生成的叔丁基碳正离子稳定，主要走 SN1 机理并外消旋化。'
    ],
    'E2 消除是一步协同过程：碱进攻 β-H，同时 C—H 键断裂、C=C π 键形成并离去基团离去。': [
      'E2 消除是分步过程，先生成碳正离子中间体，再失去质子。',
      'E2 是一步协同：碱进攻 β-H 的同时 C—H 断裂、C=C π 键形成并离去基团离去，无碳正离子中间体。'
    ],
    '醛的羰基碳上连有氢，空间位阻小且无给电子烷基，因此醛通常比酮更容易发生亲核加成。': [
      '醛的羰基碳上连着烃基，空间位阻大，因此醛通常比酮更难发生亲核加成。',
      '醛的羰基碳上连的是氢，位阻小且无给电子烷基，亲核加成活性高于酮。'
    ],
    '两分子乙醛在稀碱作用下发生羟醛缩合，生成 β-羟基醛，加热脱水可生成 α,β-不饱和醛。': [
      '两分子乙醛在稀碱作用下发生羟醛缩合，直接生成 α,β-不饱和醛，不需要脱水步骤。',
      '羟醛缩合先生成 β-羟基醛；只有加热脱水后才生成 α,β-不饱和醛。'
    ],
    '酸性强弱可用 pKa 判断：pKa 越小，酸性越强，其共轭碱碱性越弱。': [
      'pKa 越大，酸性越强，其共轭碱的碱性也越弱。',
      'pKa 越小（Ka 越大）酸性越强；酸越强，其共轭碱越弱。'
    ],
    '呋喃、吡咯、噻吩都能发生亲电取代，且五元芳杂环通常 α 位更活泼。': [
      '呋喃、吡咯、噻吩都很难发生亲电取代，且五元芳杂环的 β 位最活泼。',
      '三者均为富电子芳杂环，易发生亲电取代；α 位中间体的共振结构更多、更稳定，故 α 位更活泼。'
    ],
    '共轭二烯与 HBr 反应时既可发生 1,2-加成，也可在更高温度下生成热力学更稳定的 1,4-加成产物。': [
      '共轭二烯与 HBr 反应只发生 1,4-加成，且低温下主要得到 1,4-产物。',
      '1,2-与 1,4-加成均可发生：低温动力学控制得 1,2-产物，高温热力学控制得 1,4-产物。'
    ],
    '格氏试剂对水、醇、羧酸等含活泼氢的质子源非常敏感，制备和使用必须在无水条件下进行。': [
      '格氏试剂对水、醇等含活泼氢的物质不敏感，可以在水溶液中制备和使用。',
      'C—Mg 键极性很强，格氏试剂会立即夺取活泼氢生成烃而分解，必须无水、无活泼氢条件下制备和使用。'
    ],
    '“化学选择性”指在分子中存在多个反应位点时，反应优先发生在其中某一官能团上。': [
      '“化学选择性”指同一官能团在分子中不同位置的优先反应。',
      '同一官能团在不同位置的选择性是区域选择性；化学选择性指多个官能团中哪一个优先反应。'
    ],
    '红外光谱中，羰基（C=O）伸缩振动通常在约 1700 cm⁻¹ 附近出现强吸收峰。': [
      '红外光谱中，羰基（C=O）伸缩振动通常在 3000–3300 cm⁻¹ 出现尖锐强峰。',
      'C=O 伸缩振动一般在约 1700 cm⁻¹ 附近出现强吸收峰；3000–3300 cm⁻¹ 主要是 O—H、N—H 伸缩。'
    ],
    '¹H NMR 谱图中某组峰的积分面积与该组等价氢原子的数目成正比。': [
      '¹H NMR 谱图中某组峰的积分面积与该组等价氢原子的数目成反比。',
      '积分面积与产生该信号的等价氢核数目成正比，可用于确定氢的分布比。'
    ],
    '红外光谱中，O—H、N—H 和 C—H 的伸缩振动一般分布在 3000–4000 cm⁻¹ 区域，且 N—H、O—H 常出现较宽的强峰。': [
      '红外光谱中，O—H、N—H 的伸缩振动一般出现在 2000 cm⁻¹ 以下，且峰形尖锐狭窄。',
      'X—H 伸缩振动在约 3000–4000 cm⁻¹；其中 O—H、N—H 因氢键常出现较宽的强峰。'
    ],
    'SO₂ 分子为折线形（V 形）极性分子，S 原子上有一对孤对电子。': [
      'SO₂ 是直线形的非极性分子，中心 S 原子上没有孤对电子。',
      'SO₂ 中心 S 为 sp² 杂化，有一对孤对电子，分子呈 V 形（O—S—O≈119.5°），是极性分子。'
    ],
    '硅原子体积比碳大，Si—Si 键较弱且不能形成稳定的硅烯双键，但 Si—O 键非常牢固。': [
      '硅原子半径比碳小，Si—Si 键很强，且 Si=Si 双键稳定。',
      '硅原子半径更大，Si—Si 键较弱，Si=Si 不稳定；但 Si—O 键非常牢固。'
    ],
    'Wittig 反应可以高选择性地将醛酮羰基 C=O 转化为 C=C 双键，且不改变分子中其他位置的原有双键构型。': [
      'Wittig 反应将醛酮羰基 C=O 转化为 C≡C 三键，并会改变分子中其他位置的原有双键构型。',
      'Wittig 反应把羰基 C=O 高选择性地转化为 C=C 双键，且不改变其他位置的原有双键构型。'
    ],
    '合成子是一个理想化的带电或带自由基的片段，实际用于反应的等效试剂称为合成等价物。': [
      '合成子是实际用于反应的试剂，而合成等价物只是理想化的带电片段。',
      '合成子是理想化片段；用于实际反应的等效试剂才叫合成等价物，如 C-合成子常用酰氯、酸酐或醛代替。'
    ],
    'Diels–Alder 反应是协同周环反应，受轨道对称性守恒控制，具有高度的立体专一性（顺式加成）。': [
      'Diels–Alder 反应是分步的离子型反应，不受轨道对称性控制，没有立体专一性。',
      'Diels–Alder 是 [4+2] 协同周环反应，受轨道对称性守恒控制，具有高度立体专一性（顺式加成）。'
    ],
    '碳正离子重排的驱动力通常是生成更稳定的碳正离子（如由仲碳正离子重排为叔碳正离子）。': [
      '碳正离子重排的驱动力是把稳定的碳正离子转变为更不稳定的碳正离子。',
      '重排的驱动力是生成更稳定的碳正离子（如仲→叔），使体系能量降低。'
    ],
    '自由基反应通常经链引发、链增长、链终止三个阶段进行，少量过氧化物可作引发剂。': [
      '自由基反应只有链增长一步，不需要引发剂。',
      '自由基反应通常经链引发、链增长、链终止三阶段；过氧化物等可作引发剂。'
    ],
    '卡宾可与烯烃发生协同顺式加成生成环丙烷衍生物，单线态卡宾对该反应具有立体专一性。': [
      '卡宾与烯烃发生反式加成生成环丁烷衍生物，没有立体专一性。',
      '单线态卡宾与烯烃 π 轨道协同、顺式加成生成环丙烷衍生物，具有立体专一性。'
    ],
    '过渡金属催化的交叉偶联反应（如 Suzuki、Heck 偶联）是构筑复杂有机分子碳骨架的重要手段。': [
      '过渡金属催化的交叉偶联反应主要构筑 C—O 键，不能用于形成 C—C 键。',
      'Pd/Ni 等催化的 Suzuki、Heck 等交叉偶联是构筑 C—C 键、拼接复杂碳骨架的重要手段。'
    ],
    '不对称合成旨在利用手性催化剂、手性辅基或手性池原料，使反应主要生成目标对映体。': [
      '不对称合成只能使用手性催化剂，不能使用手性辅基或手性池原料。',
      '不对称合成可利用手性催化剂、手性辅基或手性池原料，使反应主要生成目标对映体。'
    ],
    '氨基酸分子中同时含有氨基（碱性）和羧基（酸性），因此能以两性离子形式存在，等电点时净电荷为零。': [
      '氨基酸分子只含碱性氨基、不含羧基，因此不能以两性离子形式存在。',
      '氨基酸同时含氨基（碱性）和羧基（酸性），能以两性离子存在；等电点时净电荷为零。'
    ],
    '对于一个基元反应或总反应，决速步是反应机理中活化能最高、反应最慢的一步，决定整体反应速率。': [
      '决速步是反应机理中活化能最低、反应最快的一步。',
      '决速步是活化能最高、反应最慢的一步，多步反应的总速率由它控制。'
    ],
    '聚苯乙烯由苯乙烯单体加聚而成，苯环作为侧基使聚合物链刚性增大、玻璃化转变温度升高。': [
      '聚苯乙烯由苯乙烯缩聚而成，苯环侧基使聚合物链更柔顺、玻璃化转变温度降低。',
      '苯乙烯经 C=C 加聚得聚苯乙烯；刚性苯环侧基使链刚性增大、玻璃化转变温度升高。'
    ],
    '硅胶薄层色谱属于正相色谱：固定相极性大，流动相极性相对小；增加展开剂极性会使样品的 Rf 值增大。': [
      '硅胶薄层色谱属于反相色谱；降低展开剂极性会使样品的 Rf 值增大。',
      '硅胶 TLC 为正相色谱（固定相极性大）；提高展开剂极性可增强洗脱能力、使 Rf 增大。'
    ],
    'sp³ 杂化轨道由 1 个 s 轨道与 3 个 p 轨道混合而成，4 个杂化轨道能量相等、互成 109.5°。': [
      'sp³ 杂化轨道由 1 个 s 轨道与 2 个 p 轨道混合而成，4 个杂化轨道互成 120°。',
      'sp³ = 1 个 s + 3 个 p 轨道，得 4 个等价杂化轨道，呈正四面体，互成 109.5°。'
    ],
    '醚久置空气中易被氧化生成过氧化物，蒸馏乙醚前需检验并除去过氧化物以防爆炸；醚可被浓 HI 裂解生成碘代烷和醇。': [
      '醚在空气中久置不易被氧化，蒸馏乙醚前无需检验过氧化物。',
      '醚的 α-H 易被空气氧化成过氧化物，蒸馏乙醚前必须检验并除去；醚也可被浓 HI 裂解生成碘代烷和醇。'
    ],
    '芳香伯胺可与亚硝酸在低温（0–5 ℃）下反应生成重氮盐，重氮盐可水解为酚或与芳胺偶合生成偶氮染料。': [
      '芳香伯胺与亚硝酸在高温下生成重氮盐，重氮盐既不能水解也不能偶合。',
      '芳香伯胺在低温（0–5 ℃）与亚硝酸生成重氮盐；重氮盐可水解成酚，也可与芳胺偶合成偶氮染料。'
    ],
    '辅酶 NADH 在生物氧化还原中作为氢负离子（H⁻）供体，将电子传递给还原性底物。': [
      '辅酶 NADH 在生物氧化还原中作为氧原子供体，把底物氧化。',
      'NADH 的烟酰胺环可提供氢负离子 H⁻，自身被氧化为 NAD⁺，把电子传给还原性底物。'
    ],
    '无论是何种化学品，使用前都应查阅安全标签与安全技术说明书（SDS），了解其危险性、防护与应急处理方法。': [
      '只有有毒的化学品才需要查阅安全标签与 SDS，普通试剂无需了解其危险性。',
      '任何化学品使用前都应查阅安全标签与 SDS，了解危险性、防护与应急处理方法。'
    ]
  };

  // FNV-1a 32bit：对 qid 做稳定哈希
  function hashStr(s) {
    var h = 0x811c9dc5;
    s = String(s || '');
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0;
    }
    return h >>> 0;
  }

  function isTeachingPage(page) {
    return !NON_TEACHING.test(String((page && page.chapter) || ''));
  }

  // 单选：稳定轮转选项（正确项不再恒为 A），wrongLinks 同步重映射
  function normalizeSingle(q, h) {
    var k = h % 4;
    if (!k) return;
    var opts = q.options, n = opts.length;
    if (!n) return;
    var newOpts = [], newWrong = {};
    for (var i = 0; i < n; i++) newOpts[i] = opts[(i + k) % n];
    if (q.wrongLinks) for (var j = 0; j < n; j++) {
      var oldIdx = (j + k) % n, target = q.wrongLinks[String(oldIdx)];
      if (target) newWrong[String(j)] = target;
    }
    q.answer = (Number(q.answer) - k + n) % n;
    q.options = newOpts;
    if (q.wrongLinks) q.wrongLinks = newWrong;
    q.optionRotation = k;
  }

  // 判断：按哈希取「原句·正确」或「反例句·错误」，解析同步
  function normalizeJudge(q, h) {
    var flip = (h & 1) === 1;
    if (!flip) return; // 保留原句（正确）
    var neg = JUDGE_FALSE[q.stem];
    if (!neg) return; // 无配对反例的题保持正确，不硬造错误说法
    q.originalStem = q.stem;
    q.stem = neg[0];
    q.explanation = neg[1];
    q.answer = false;
    q.legacyFlipped = true;
  }

  function normalizePage(page) {
    if (!isTeachingPage(page)) return [];
    var out = [], src = (page && page.q) || [];
    for (var i = 0; i < src.length; i++) {
      var q = src[i];
      var c = {};
      for (var k in q) if (Object.prototype.hasOwnProperty.call(q, k)) c[k] = q[k];
      if (c.type === 'single') { c.options = (c.options || []).slice(); if (c.wrongLinks) { var w = {}; for (var wk in c.wrongLinks) w[wk] = c.wrongLinks[wk]; c.wrongLinks = w; } normalizeSingle(c, hashStr(c.id)); }
      else if (c.type === 'judge') normalizeJudge(c, hashStr(c.id));
      c.legacy = true;
      c.version = 'legacy-warmup-2027.01';
      out.push(c);
    }
    return out;
  }

  X.QuizQuality = {
    version: 'legacy-warmup-2027.01',
    NON_TEACHING: NON_TEACHING,
    JUDGE_FALSE: JUDGE_FALSE,
    hashStr: hashStr,
    isTeachingPage: isTeachingPage,
    normalizePage: normalizePage
  };
})(window);


/* ===== src/pageRenderer.js ===== */
/* ============================================================
 * 教材页面渲染器（Canvas 2D → 3D 页纹理）
 * 保持“标题—导语—正文—图区—随堂检测—页脚”的教材版式。
 * 同时输出可点击热区：关键词 rect / 随堂检测 rect。
 * ============================================================ */
(function (root) {
  var X = (root.Xuebu = root.Xuebu || {});
  var CW = 960, CH = 1344;
  var INK = '#24352f', MUTED = '#6d7c72', ACCENT = '#0e756b', AMBER = '#c47832';
  var SANS = '"Microsoft YaHei","PingFang SC","Noto Sans SC","Hiragino Sans GB",sans-serif';
  var SERIF = '"Noto Serif SC","Songti SC","STSong","SimSun",serif';

  function rr(ctx, x, y, w, h, r) {
    var q = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + q, y);
    ctx.arcTo(x + w, y, x + w, y + h, q);
    ctx.arcTo(x + w, y + h, x, y + h, q);
    ctx.arcTo(x, y + h, x, y, q);
    ctx.arcTo(x, y, x + w, y, q);
    ctx.closePath();
  }

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function makePaper(pageIndex) {
    var c = document.createElement('canvas');
    c.width = CW; c.height = CH;
    var g = c.getContext('2d');
    var bg = g.createLinearGradient(0, 0, 0, CH);
    bg.addColorStop(0, '#fbf6e9'); bg.addColorStop(0.5, '#f8f1e0'); bg.addColorStop(1, '#f1e7d2');
    g.fillStyle = bg; g.fillRect(0, 0, CW, CH);
    // 纸张纤维与细小斑点
    var rnd = mulberry32(9187 + pageIndex * 7919);
    for (var i = 0; i < 1150; i++) {
      var x = rnd() * CW, y = rnd() * CH, a = rnd();
      g.fillStyle = a > 0.5 ? 'rgba(120,96,60,' + (0.018 + rnd() * 0.035) + ')' : 'rgba(255,255,255,' + (0.05 + rnd() * 0.08) + ')';
      g.beginPath(); g.arc(x, y, 0.5 + rnd() * 1.5, 0, 6.283); g.fill();
    }
    g.lineWidth = 0.7;
    for (var j = 0; j < 80; j++) {
      var sx = rnd() * CW, sy = rnd() * CH, len = 10 + rnd() * 34;
      g.strokeStyle = 'rgba(130,105,70,' + (0.025 + rnd() * 0.03) + ')';
      g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + len, sy + (rnd() - 0.5) * 5); g.stroke();
    }
    // 书脊侧（内缝）阴影
    var inner = g.createLinearGradient(pageIndex % 2 === 0 ? CW - 95 : 0, 0, pageIndex % 2 === 0 ? CW : 95, 0);
    if (pageIndex % 2 === 0) {
      inner.addColorStop(0, 'rgba(70,48,22,0)'); inner.addColorStop(0.72, 'rgba(70,48,22,0.055)'); inner.addColorStop(1, 'rgba(50,32,12,0.22)');
    } else {
      inner.addColorStop(0, 'rgba(50,32,12,0.22)'); inner.addColorStop(0.28, 'rgba(70,48,22,0.055)'); inner.addColorStop(1, 'rgba(70,48,22,0)');
    }
    g.fillStyle = inner; g.fillRect(0, 0, CW, CH);
    // 页边微黄
    var edge = g.createLinearGradient(0, 0, 0, CH);
    edge.addColorStop(0, 'rgba(160,120,60,0.07)'); edge.addColorStop(0.08, 'rgba(160,120,60,0)');
    edge.addColorStop(0.92, 'rgba(150,110,55,0)'); edge.addColorStop(1, 'rgba(150,110,55,0.10)');
    g.fillStyle = edge; g.fillRect(0, 0, CW, CH);
    return c;
  }

  var PUNCT = /^[，。；：、！？）》”’】…—,.;:!?)]$/;
  function tokenize(text) {
    var raw = text.match(/[A-Za-z0-9₀-₉⁺⁻²³·—=+−/%.]+|[\u4e00-\u9fff]|[^\s]/g) || [];
    // 让标点尽量跟随前一个词，避免出现在行首
    var withOffsets = [], pos = 0;
    var reTok = /[A-Za-z0-9₀-₉⁺⁻²³·—=+−/%.]+|[\u4e00-\u9fff]|[^\s]|\s+/g, m;
    while ((m = reTok.exec(text))) withOffsets.push({ text: m[0], start: m.index, end: m.index + m[0].length, space: /^\s+$/.test(m[0]) });
    var merged = [];
    for (var i = 0; i < withOffsets.length; i++) {
      var t = withOffsets[i];
      if (!t.space && PUNCT.test(t.text) && merged.length && !merged[merged.length - 1].space) {
        var p = merged[merged.length - 1];
        p.text += t.text; p.end = t.end; p.closePunct = true;
      } else merged.push({ text: t.text, start: t.start, end: t.end, space: t.space, closePunct: false });
    }
    return merged;
  }

  function findMatches(text, keywords) {
    var out = [];
    (keywords || []).forEach(function (k) {
      var from = 0, at;
      while ((at = text.indexOf(k.term, from)) !== -1) {
        out.push({ start: at, end: at + k.term.length, target: k.target, term: k.term });
        from = at + Math.max(1, k.term.length);
      }
    });
    out.sort(function (a, b) { return a.start - b.start || (b.end - b.start) - (a.end - a.start); });
    var chosen = [], lastEnd = -1;
    out.forEach(function (m) { if (m.start >= lastEnd) { chosen.push(m); lastEnd = m.end; } });
    return chosen;
  }

  // 将一段文字排成行；返回 [{tokens:[{text,x,w,hit,...}]}]
  function layoutText(ctx, text, font, maxWidth, keywords) {
    ctx.font = font;
    var tokens = tokenize(text);
    var matches = findMatches(text, keywords);
    function matchAt(tok) {
      for (var i = 0; i < matches.length; i++) if (matches[i].start <= tok.start && tok.start < matches[i].end) return matches[i];
      return null;
    }
    var lines = [], line = [], x = 0, pendingSpace = 0;
    for (var i = 0; i < tokens.length; i++) {
      var t = tokens[i];
      var w = ctx.measureText(t.text).width;
      if (t.space) { if (line.length) pendingSpace = Math.max(pendingSpace, w); continue; }
      var add = line.length ? pendingSpace : 0;
      if (line.length && x + add + w > maxWidth) {
        lines.push(line); line = []; x = 0; pendingSpace = 0; add = 0;
      }
      var hit = t.closePunct ? null : matchAt(t);
      line.push({ text: t.text, x: x + add, w: w, hit: hit });
      x += add + w; pendingSpace = 0;
    }
    if (line.length) lines.push(line);
    return lines;
  }

  function drawLines(ctx, lines, x0, startY, lineHeight, fontSize, color, activeId, hits, draw) {
    ctx.font = ctx._font;
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
    for (var li = 0; li < lines.length; li++) {
      var baseline = startY + li * lineHeight;
      var line = lines[li];
      for (var ti = 0; ti < line.length; ti++) {
        var t = line[ti];
        var x = x0 + t.x;
        var active = t.hit && t.hit.target === activeId;
        if (draw && t.hit) {
          if (active) {
            ctx.fillStyle = 'rgba(255,190,70,0.50)';
            rr(ctx, x - 2, baseline - fontSize * 0.9, t.w + 4, fontSize * 1.17, 5); ctx.fill();
          }
          ctx.save();
          ctx.strokeStyle = active ? '#b85c12' : 'rgba(14,117,107,0.55)';
          ctx.lineWidth = active ? 2.6 : 1.6;
          if (!active) ctx.setLineDash([2, 5]);
          ctx.beginPath(); ctx.moveTo(x, baseline + fontSize * 0.2); ctx.lineTo(x + t.w, baseline + fontSize * 0.2); ctx.stroke();
          ctx.restore();
        }
        if (draw) {
          ctx.fillStyle = t.hit ? (active ? '#8a3b08' : '#0b665e') : color;
          ctx.fillText(t.text, x, baseline);
        }
        if (t.hit && draw) {
          hits.push({ x: x - 3, y: baseline - fontSize * 0.95, w: t.w + 6, h: fontSize * 1.25, target: t.hit.target, term: t.hit.term });
        }
      }
    }
    return startY + lines.length * lineHeight;
  }

  function drawFigureBox(ctx, page, model) {
    var x = 84, y = 900, w = 792, h = 212;
    ctx.save();
    var g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, '#f3ead8'); g.addColorStop(1, '#ebdfc7');
    rr(ctx, x, y, w, h, 18); ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = 'rgba(160,132,86,0.62)'; ctx.lineWidth = 2; ctx.setLineDash([9, 8]); ctx.stroke();
    ctx.setLineDash([]);
    // 角落水印：分子或装置线稿
    ctx.save(); ctx.globalAlpha = 0.22; ctx.strokeStyle = ACCENT; ctx.lineWidth = 2.2;
    var cx = x + w - 118, cy = y + h / 2 + 2;
    ctx.beginPath(); ctx.arc(cx, cy, 61, 0, 6.283); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(cx, cy, 86, 28, -0.55, 0, 6.283); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(cx, cy, 86, 28, 0.55, 0, 6.283); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, 8, 0, 6.283); ctx.fillStyle = ACCENT; ctx.fill();
    ctx.restore();
    // 标签
    ctx.font = '600 19px ' + SANS;
    var label = model ? '3D 交互模型' : '知识网络';
    var lw = ctx.measureText(label).width + 30;
    rr(ctx, x + 24, y + 20, lw, 34, 17); ctx.fillStyle = 'rgba(14,117,107,0.11)'; ctx.fill();
    ctx.fillStyle = ACCENT; ctx.textBaseline = 'middle'; ctx.fillText(label, x + 39, y + 38);
    ctx.textBaseline = 'alphabetic';
    if (model) {
      ctx.fillStyle = INK; ctx.font = '700 30px ' + SANS;
      ctx.fillText(model.name + '　' + model.cn, x + 26, y + 98);
      ctx.font = '400 19px ' + SERIF; ctx.fillStyle = MUTED;
      var cap = page.caption || '';
      wrapPlain(ctx, cap, x + 26, y + 132, 500, 25, 2);
      ctx.font = '600 18px ' + SANS; ctx.fillStyle = ACCENT;
      ctx.fillText('轻点悬浮模型 · 拖拽旋转 · 滚轮缩放', x + 26, y + 188);
    } else {
      ctx.fillStyle = INK; ctx.font = '700 30px ' + SANS;
      ctx.fillText('结构 → 反应 → 实验', x + 26, y + 98);
      ctx.font = '400 19px ' + SERIF; ctx.fillStyle = MUTED;
      ctx.fillText('打开右侧「知识串联」，点击任意节点即可跳转到对应章节。', x + 26, y + 132);
      ctx.font = '600 18px ' + SANS; ctx.fillStyle = ACCENT;
      ctx.fillText('9 个模型 · 6 个核心概念 · 19 条关联', x + 26, y + 188);
    }
    ctx.restore();
  }

  function wrapPlain(ctx, text, x, y, maxW, lineH, maxLines) {
    var line = '', lines = [];
    for (var i = 0; i < text.length; i++) {
      var test = line + text[i];
      if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = text[i]; } else line = test;
    }
    if (line) lines.push(line);
    for (var j = 0; j < Math.min(lines.length, maxLines); j++) {
      var out = lines[j];
      if (j === maxLines - 1 && lines.length > maxLines) out = out.slice(0, -1) + '…';
      ctx.fillText(out, x, y + j * lineH);
    }
  }

  function drawQuizBadge(ctx) {
    var x = 84, y = 1166, w = 792, h = 118;
    ctx.save();
    var g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, '#0e5f57'); g.addColorStop(0.62, '#117469'); g.addColorStop(1, '#16857a');
    rr(ctx, x, y, w, h, 22); ctx.fillStyle = g; ctx.fill();
    // 装饰圆
    ctx.save(); rr(ctx, x, y, w, h, 22); ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x + w - 34, y + 16, 84, 0, 6.283); ctx.stroke();
    ctx.beginPath(); ctx.arc(x + w - 34, y + 16, 108, 0, 6.283); ctx.stroke();
    ctx.restore();
    ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff'; ctx.font = '700 30px ' + SANS; ctx.fillText('随堂检测', x + 30, y + 50);
    ctx.fillStyle = 'rgba(255,255,255,0.82)'; ctx.font = '500 20px ' + SANS;
    ctx.fillText('单选 · 判断 · 填空　即时反馈与错题关联', x + 30, y + 88);
    // 右侧按钮
    rr(ctx, x + w - 204, y + 34, 174, 50, 25); ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.38)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = '600 21px ' + SANS; ctx.textAlign = 'center';
    ctx.fillText('开始作答  →', x + w - 117, y + 67);
    ctx.textAlign = 'left';
    ctx.restore();
    return { x: x, y: y, w: w, h: h };
  }

  function drawFooter(ctx, page, pageIndex) {
    var left = pageIndex % 2 === 0;
    ctx.save();
    ctx.strokeStyle = 'rgba(60,78,68,0.22)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(84, 1306); ctx.lineTo(CW - 84, 1306); ctx.stroke();
    ctx.font = '500 18px ' + SANS; ctx.fillStyle = MUTED; ctx.textAlign = 'center';
    ctx.fillText('学补 · 化工材料专业 3D 立体书', CW / 2, 1334);
    ctx.font = '700 21px ' + SANS; ctx.fillStyle = ACCENT;
    ctx.textAlign = left ? 'left' : 'right';
    ctx.fillText('—  ' + String(page.no).padStart(2, '0') + '  —', left ? 84 : CW - 84, 1334);
    ctx.restore();
  }

  function render(ctx, page, pageIndex, activeId) {
    if (!ctx.canvas._paperBg) ctx.canvas._paperBg = makePaper(pageIndex);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, CW, CH);
    ctx.drawImage(ctx.canvas._paperBg, 0, 0);
    var model = page.modelId ? X.DATA.models[page.modelId] : null;
    var hits = [];
    var kw = page.keywords || [];

    // 页眉
    ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
    ctx.font = '700 21px ' + SANS; ctx.fillStyle = ACCENT;
    ctx.fillText(page.chapter + '　/　' + page.chapterTitle, 84, 82);
    ctx.textAlign = 'right'; ctx.font = '500 17px ' + SANS; ctx.fillStyle = MUTED;
    ctx.fillText('3D 立体书 · ' + X.DATA.meta.edition, CW - 84, 82);
    ctx.strokeStyle = 'rgba(32,56,48,0.22)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(84, 104); ctx.lineTo(CW - 84, 104); ctx.stroke();

    // 节标签
    ctx.textAlign = 'left'; ctx.font = '700 21px ' + SANS;
    var chipText = page.section;
    var chipW = Math.min(330, ctx.measureText(chipText).width + 40);
    rr(ctx, 84, 126, chipW, 40, 20); ctx.fillStyle = ACCENT; ctx.fill();
    ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle'; ctx.fillText(chipText, 104, 147);
    ctx.textBaseline = 'alphabetic';
    // 标题
    var titleSize = page.title.length > 10 ? 62 : 68;
    ctx.font = '700 ' + titleSize + 'px ' + SERIF; ctx.fillStyle = '#172c26';
    ctx.fillText(page.title, 82, 250);
    ctx.font = '600 20px ' + SANS; ctx.fillStyle = 'rgba(56,85,78,0.72)';
    ctx.fillText(page.subtitle, 84, 294);
    // 分隔线
    ctx.strokeStyle = '#d2c4a8'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(162, 322); ctx.lineTo(CW - 84, 322); ctx.stroke();
    ctx.strokeStyle = AMBER; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(84, 322); ctx.lineTo(146, 322); ctx.stroke(); ctx.lineCap = 'butt';

    // 导语
    var leadFont = '600 30px ' + SERIF;
    var leadLine = 48;
    var leadLines = layoutText(ctx, page.lead, leadFont, 792, kw);
    ctx._font = leadFont;
    var yNext = drawLines(ctx, leadLines, 84, 374, leadLine, 30, '#203c35', activeId, hits, true);

    // 正文：自动挑选能放入图区上方的字号
    var choices = [29.2, 28.5, 27.8, 27.1, 26.4, 25.7];
    var chosen = null;
    for (var ci = 0; ci < choices.length; ci++) {
      var fs = choices[ci], lh = Math.round(fs * 1.66 * 10) / 10;
      var fnt = '400 ' + fs + 'px ' + SERIF;
      var firstBody = yNext + 16;
      var lastEnd = firstBody, paras = [];
      for (var pi = 0; pi < page.paragraphs.length; pi++) {
        var lines = layoutText(ctx, page.paragraphs[pi].text, fnt, 792, kw);
        paras.push(lines);
        lastEnd = lastEnd + lines.length * lh + (pi < page.paragraphs.length - 1 ? 15 : 0);
      }
      // 减去末尾多加的段间距（估算即可）
      chosen = { fs: fs, lh: lh, font: fnt, first: firstBody, paras: paras, end: lastEnd };
      if (lastEnd <= 880) break;
    }
    ctx._font = chosen.font;
    var by = chosen.first;
    for (var pj = 0; pj < chosen.paras.length; pj++) {
      by = drawLines(ctx, chosen.paras[pj], 84, by, chosen.lh, chosen.fs, INK, activeId, hits, true);
      if (pj < chosen.paras.length - 1) by += 15;
    }
    ctx._textEnd = by;

    drawFigureBox(ctx, page, model);
    var quizRect = drawQuizBadge(ctx);
    drawFooter(ctx, page, pageIndex);

    // 右下角翻页折角提示
    if (pageIndex % 2 === 1) {
      ctx.save(); ctx.globalAlpha = 0.55; ctx.fillStyle = '#b7a683';
      ctx.beginPath(); ctx.moveTo(CW - 30, 1290); ctx.lineTo(CW - 5, 1290); ctx.lineTo(CW - 5, 1266); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    return {
      hits: hits,
      quizRect: quizRect,
      anchor: { u: 0.5, v: 1 - 1034 / CH },
      textEnd: by
    };
  }

  X.PageRenderer = { CW: CW, CH: CH, render: render };
})(window);


/* ===== src/chem-molecules.js ===== */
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


/* ===== src/chem-apparatus.js ===== */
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


/* ===== src/chem-apparatus-extra.js ===== */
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


/* ===== src/chem.js ===== */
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


/* ===== src/book.js ===== */
/* ============================================================
 * 3D 立体书舞台
 * - 真实厚度：布面精装封面 + 纸页书芯 + 侧边纸页纹理
 * - 物理翻页：48 段可弯曲纸页，绕书脊旋转，可拖拽页角
 * - 纸面纹理：PageRenderer 渲染的 960×1344 教材页
 * - 模型：悬浮于图区上方，可点选、拖拽旋转、滚轮缩放
 * ============================================================ */
(function (root) {
  var X = (root.Xuebu = root.Xuebu || {});
  var W = 3.15, H = 4.4, GAP = 0.04, PAGE_H = H - 0.07;
  var TABLE_Y = -0.11, COVER_T = 0.045, BLOCK_T = 0.115;
  var TOP_Y = TABLE_Y + COVER_T + BLOCK_T; // 0.05
  var LEAF_W = W - GAP, LEAF_H = H - 0.07, SEGS = 48, CURL = 0.56;

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function easeInOutCubic(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }

  // ---------- 环境贴图 ----------
  // ---------- 环境贴图 / 纹理 ----------
  function rng(a) { return function () { a |= 0; a = (a + 0x6d2b79f5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function makeTableTexture() {
    var c = document.createElement('canvas'); c.width = c.height = 1024;
    var g = c.getContext('2d');
    var gr = g.createRadialGradient(470, 420, 50, 512, 512, 760);
    gr.addColorStop(0, '#efe5d4'); gr.addColorStop(0.5, '#e2d5c0'); gr.addColorStop(1, '#c6b49b');
    g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024);
    var rnd = rng(77123);
    // 长木纹
    for (var i = 0; i < 90; i++) {
      var y = rnd() * 1024, x = rnd() * 1024 - 100, len = 240 + rnd() * 620;
      g.strokeStyle = 'rgba(112,82,46,' + (0.08 + rnd() * 0.09) + ')'; g.lineWidth = 1.2 + rnd() * 2.6;
      g.beginPath(); g.moveTo(x, y);
      g.bezierCurveTo(x + len * 0.3, y + (rnd() - 0.5) * 14, x + len * 0.65, y + (rnd() - 0.5) * 14, x + len, y + (rnd() - 0.5) * 10);
      g.stroke();
    }
    // 细短纹
    for (var j = 0; j < 360; j++) {
      var x2 = rnd() * 1024, y2 = rnd() * 1024, l2 = 30 + rnd() * 120;
      g.strokeStyle = 'rgba(120,90,52,' + (0.05 + rnd() * 0.06) + ')'; g.lineWidth = 0.7 + rnd() * 0.9;
      g.beginPath(); g.moveTo(x2, y2); g.lineTo(x2 + l2, y2 + (rnd() - 0.5) * 4); g.stroke();
    }
    // 木孔
    for (var k = 0; k < 1400; k++) {
      g.fillStyle = 'rgba(96,70,40,' + (0.03 + rnd() * 0.05) + ')';
      g.fillRect(rnd() * 1024, rnd() * 1024, 1 + rnd() * 2, 0.8 + rnd() * 1.2);
    }
    // 桌面受光：左上来光更亮，右下渐暗
    var lg = g.createLinearGradient(0, 0, 1024, 1024);
    lg.addColorStop(0, 'rgba(255,250,240,0.16)'); lg.addColorStop(0.5, 'rgba(255,250,240,0)'); lg.addColorStop(1, 'rgba(60,40,18,0.14)');
    g.fillStyle = lg; g.fillRect(0, 0, 1024, 1024);
    var tx = new THREE.CanvasTexture(c); tx.encoding = THREE.sRGBEncoding; tx.anisotropy = 4; return tx;
  }
  // 布面精装底纹（经纬织纹 + 明暗渐变），用于封面/书脊/笔记本
  function drawClothBase(g, w, h, base1, base2) {
    var gr = g.createLinearGradient(0, 0, w, h);
    gr.addColorStop(0, base1); gr.addColorStop(1, base2);
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (var x = 0; x < w; x += 3) {
      g.fillStyle = (x % 6 === 0) ? 'rgba(255,255,255,0.055)' : 'rgba(0,0,0,0.075)';
      g.fillRect(x, 0, 1.2, h);
    }
    for (var y = 0; y < h; y += 3) {
      g.fillStyle = (y % 6 === 0) ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.07)';
      g.fillRect(0, y, w, 1.2);
    }
  }
  function makeClothTexture() {
    var c = document.createElement('canvas'); c.width = c.height = 256;
    var g = c.getContext('2d'); drawClothBase(g, 256, 256, '#1c463e', '#163a33');
    var tx = new THREE.CanvasTexture(c); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(4, 4); tx.encoding = THREE.sRGBEncoding; return tx;
  }
  // 圆角矩形（封面硬壳倒角用）
  function roundedRectShape(w, h, r) {
    var s = new THREE.Shape(), x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y);
    s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    return s;
  }
  // 封面徽章：双圆环 + 苯环（凯库勒式）
  function drawCrest(g, cx, cy, r, gold1, gold2) {
    g.save(); g.translate(cx, cy);
    g.strokeStyle = gold1; g.lineWidth = 4; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = gold2; g.lineWidth = 1.6; g.beginPath(); g.arc(0, 0, r - 12, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = gold1; g.lineWidth = 3.4;
    g.beginPath();
    for (var i = 0; i < 6; i++) { var a = Math.PI / 6 + i * Math.PI / 3; var x = Math.cos(a) * r * 0.52, y = Math.sin(a) * r * 0.52; if (i === 0) g.moveTo(x, y); else g.lineTo(x, y); }
    g.closePath(); g.stroke();
    g.beginPath(); g.arc(0, 0, r * 0.30, 0, Math.PI * 2); g.lineWidth = 2.2; g.stroke();
    for (var j = 0; j < 3; j++) {
      var a1 = Math.PI / 6 + j * 2 * Math.PI / 3 + Math.PI / 6, a2 = a1 + Math.PI / 3;
      g.beginPath(); g.lineWidth = 2; g.moveTo(Math.cos(a1) * r * 0.40, Math.sin(a1) * r * 0.40); g.lineTo(Math.cos(a2) * r * 0.40, Math.sin(a2) * r * 0.40); g.stroke();
    }
    g.restore();
  }
  // 精装封面/封底烫金纹理（1:1 映射到封面顶面平面；书页盖住中央，外露的四周是布纹 + 烫金双线框 + 角饰）
  function makeCoverTexture(kind) {
    var cw = 768, ch = 1094;
    var c = document.createElement('canvas'); c.width = cw; c.height = ch;
    var g = c.getContext('2d');
    drawClothBase(g, cw, ch, '#1d4a41', '#153830');
    var lg = g.createLinearGradient(0, 0, cw, ch);
    lg.addColorStop(0, 'rgba(255,245,225,0.10)'); lg.addColorStop(0.45, 'rgba(0,0,0,0)'); lg.addColorStop(1, 'rgba(0,0,0,0.20)');
    g.fillStyle = lg; g.fillRect(0, 0, cw, ch);
    var gold1 = '#e3bd6a', gold2 = '#bd9145';
    function frame(inset, lw, col) { g.strokeStyle = col; g.lineWidth = lw; g.strokeRect(inset, inset, cw - inset * 2, ch - inset * 2); }
    frame(19, 6, gold1); frame(34, 1.8, gold2); frame(56, 1.3, 'rgba(227,189,106,0.75)');
    [[56, 56], [cw - 56, 56], [56, ch - 56], [cw - 56, ch - 56]].forEach(function (p) {
      g.save(); g.translate(p[0], p[1]); g.rotate(Math.PI / 4);
      g.fillStyle = gold1; g.fillRect(-8, -8, 16, 16);
      g.strokeStyle = gold2; g.lineWidth = 1.5; g.strokeRect(-13, -13, 26, 26);
      g.restore();
    });
    // 四边中点小饰
    [[cw / 2, 56], [cw / 2, ch - 56], [56, ch / 2], [cw - 56, ch / 2]].forEach(function (p) {
      g.save(); g.translate(p[0], p[1]); g.rotate(Math.PI / 4);
      g.fillStyle = gold1; g.fillRect(-5, -5, 10, 10);
      g.restore();
    });
    if (kind === 'front') {
      g.fillStyle = gold1; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '700 96px "Noto Serif SC","Songti SC","SimSun",serif';
      g.fillText('有机化学', cw / 2, ch * 0.33);
      g.font = '600 34px Georgia,"Times New Roman",serif';
      g.fillStyle = 'rgba(226,193,120,0.92)';
      g.fillText('ORGANIC  CHEMISTRY', cw / 2, ch * 0.41);
      g.strokeStyle = 'rgba(217,178,94,0.7)'; g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(cw * 0.24, ch * 0.45); g.lineTo(cw * 0.76, ch * 0.45); g.stroke();
      g.font = '500 26px Georgia,serif'; g.fillStyle = 'rgba(226,193,120,0.85)';
      g.fillText('Clayden · Greeves · Warren · Wothers', cw / 2, ch * 0.49);
      g.font = '500 24px "Microsoft YaHei","PingFang SC",sans-serif';
      g.fillText('第二版 · 牛津大学出版社', cw / 2, ch * 0.54);
      drawCrest(g, cw / 2, ch * 0.72, 96, gold1, gold2);
    } else {
      g.fillStyle = 'rgba(226,193,120,0.9)'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '600 42px "Microsoft YaHei","PingFang SC",sans-serif';
      g.fillText('学补 · 3D 立体书', cw / 2, ch * 0.30);
      g.font = '500 24px "Microsoft YaHei",sans-serif';
      g.fillStyle = 'rgba(226,193,120,0.7)';
      g.fillText('结构 · 反应 · 实验', cw / 2, ch * 0.35);
      drawCrest(g, cw / 2, ch * 0.60, 110, gold1, gold2);
    }
    var tx = new THREE.CanvasTexture(c); tx.encoding = THREE.sRGBEncoding; tx.anisotropy = 4; return tx;
  }
  // 书脊：布纹 + 金色纵线 + 中央菱形徽记（u≈0.5 正对上方）
  function makeSpineTexture() {
    var cw = 256, ch = 1024;
    var c = document.createElement('canvas'); c.width = cw; c.height = ch;
    var g = c.getContext('2d');
    drawClothBase(g, cw, ch, '#1c463e', '#143a32');
    g.fillStyle = '#d9b25e';
    g.fillRect(cw * 0.40, 0, 4, ch); g.fillRect(cw * 0.60 - 4, 0, 4, ch);
    g.fillStyle = 'rgba(185,143,66,0.9)';
    g.fillRect(cw * 0.42, 0, 1.6, ch); g.fillRect(cw * 0.58 - 1.6, 0, 1.6, ch);
    g.fillStyle = '#d9b25e'; g.fillRect(0, 26, cw, 10); g.fillRect(0, ch - 36, cw, 10);
    g.save(); g.translate(cw / 2, ch * 0.5); g.rotate(Math.PI / 4);
    g.fillStyle = '#d9b25e'; g.fillRect(-15, -15, 30, 30);
    g.strokeStyle = '#b98f42'; g.lineWidth = 2; g.strokeRect(-24, -24, 48, 48);
    g.restore();
    var tx = new THREE.CanvasTexture(c); tx.encoding = THREE.sRGBEncoding; tx.anisotropy = 4; return tx;
  }
  // 书口（书芯侧边）纸页层纹理：细密页线 + 页间暗线 + 上下端阴影
  function makeEdgeTexture() {
    var c = document.createElement('canvas'); c.width = 256; c.height = 512;
    var g = c.getContext('2d'); g.fillStyle = '#e9ddc6'; g.fillRect(0, 0, 256, 512);
    var rnd = rng(4411);
    for (var y = 0; y < 512; y += 2) {
      var a = rnd();
      g.fillStyle = a > 0.5 ? 'rgba(255,255,255,' + (0.22 + rnd() * 0.22) + ')' : 'rgba(122,96,60,' + (0.12 + rnd() * 0.2) + ')';
      g.fillRect(0, y, 256, 1 + rnd() * 0.8);
    }
    for (var y2 = 0; y2 < 512; y2 += 16) { g.fillStyle = 'rgba(86,62,32,0.22)'; g.fillRect(0, y2, 256, 1.4); }
    var sh = g.createLinearGradient(0, 0, 0, 512); sh.addColorStop(0, 'rgba(80,55,25,0.26)'); sh.addColorStop(0.12, 'rgba(80,55,25,0)'); sh.addColorStop(0.88, 'rgba(80,55,25,0)'); sh.addColorStop(1, 'rgba(80,55,25,0.32)');
    g.fillStyle = sh; g.fillRect(0, 0, 256, 512);
    var sx = g.createLinearGradient(0, 0, 256, 0); sx.addColorStop(0, 'rgba(70,48,20,0.14)'); sx.addColorStop(0.18, 'rgba(70,48,20,0)'); sx.addColorStop(0.82, 'rgba(70,48,20,0)'); sx.addColorStop(1, 'rgba(70,48,20,0.14)');
    g.fillStyle = sx; g.fillRect(0, 0, 256, 512);
    var tx = new THREE.CanvasTexture(c); tx.encoding = THREE.sRGBEncoding; tx.anisotropy = 4; return tx;
  }
  // 桌面接触阴影（书本压在桌上的柔和环境遮蔽）
  function makeContactShadowTexture() {
    var c = document.createElement('canvas'); c.width = c.height = 256;
    var g = c.getContext('2d');
    var gr = g.createRadialGradient(128, 128, 24, 128, 128, 128);
    gr.addColorStop(0, 'rgba(28,18,8,0.55)'); gr.addColorStop(0.55, 'rgba(28,18,8,0.30)'); gr.addColorStop(0.84, 'rgba(28,18,8,0.08)'); gr.addColorStop(1, 'rgba(28,18,8,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    var tx = new THREE.CanvasTexture(c); tx.encoding = THREE.sRGBEncoding; return tx;
  }
  // 环境贴图渐变（PMREM 预滤后供 Standard 材质反射：暖白顶光 + 柔光窗 + 深色地面）
  function makeEnvGradientTexture() {
    var c = document.createElement('canvas'); c.width = 512; c.height = 256;
    var g = c.getContext('2d');
    var gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, '#fff8ec'); gr.addColorStop(0.42, '#efe2cc'); gr.addColorStop(0.55, '#c8b69c'); gr.addColorStop(0.7, '#8a7458'); gr.addColorStop(1, '#3a2c1e');
    g.fillStyle = gr; g.fillRect(0, 0, 512, 256);
    var rg = g.createRadialGradient(120, 60, 10, 120, 60, 150);
    rg.addColorStop(0, 'rgba(255,250,235,1)'); rg.addColorStop(0.5, 'rgba(255,246,228,0.35)'); rg.addColorStop(1, 'rgba(255,246,228,0)');
    g.fillStyle = rg; g.fillRect(0, 0, 512, 256);
    var tx = new THREE.CanvasTexture(c); tx.encoding = THREE.sRGBEncoding; return tx;
  }
  function makeGlowTexture() {
    var c = document.createElement('canvas'); c.width = c.height = 128;
    var g = c.getContext('2d'); var gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }
  // 性能：光晕贴图与装饰几何按实例共享（原先每个模型新建一张 128² 纹理 / 多份 Torus 几何，翻页时随模型反复创建销毁）
  function markShared(o) { if (!o) return o; if (!o.userData) o.userData = {}; o.userData.shared = true; return o; }
  var sharedGlowTex = null;
  function sharedGlow() {
    if (!sharedGlowTex) sharedGlowTex = markShared(makeGlowTexture());
    return sharedGlowTex;
  }
  var ringGeoCache = {}, glowPlaneGeoCache = {}, beamGeoCache = {};
  function ringGeo(r, tube, radial, tubular) {
    var k = r.toFixed(2) + '_' + tube + '_' + radial + '_' + tubular;
    if (!ringGeoCache[k]) ringGeoCache[k] = markShared(new THREE.TorusGeometry(r, tube, radial, tubular));
    return ringGeoCache[k];
  }
  function glowPlaneGeo(size) {
    var k = size.toFixed(2);
    if (!glowPlaneGeoCache[k]) glowPlaneGeoCache[k] = markShared(new THREE.PlaneGeometry(size, size));
    return glowPlaneGeoCache[k];
  }
  function beamGeo(h) {
    var k = h.toFixed(2);
    if (!beamGeoCache[k]) beamGeoCache[k] = markShared(new THREE.CylinderGeometry(0.02, 0.09, h, 12, 1, true));
    return beamGeoCache[k];
  }
  // 书页烘焙暗角 + 拱面柔光：右侧（订口）向书脊柔和压暗成书沟，外侧与上下边缘轻微暗角，并叠加一条极轻的斜向纸面反光
  function makePaperAOTexture() {
    var c = document.createElement('canvas'); c.width = 160; c.height = 512;
    var g = c.getContext('2d');
    g.clearRect(0, 0, 160, 512);
    // 横向：u=1 为订口（书脊侧）最暗，u=0 为外侧页缘轻微暗
    var gh = g.createLinearGradient(0, 0, 160, 0);
    gh.addColorStop(0.0, 'rgba(38,28,16,0.12)');
    gh.addColorStop(0.05, 'rgba(38,28,16,0.0)');
    gh.addColorStop(0.70, 'rgba(38,28,16,0.0)');
    gh.addColorStop(0.86, 'rgba(38,28,16,0.18)');
    gh.addColorStop(0.96, 'rgba(26,18,9,0.34)');
    gh.addColorStop(1.0, 'rgba(18,12,6,0.56)');
    g.fillStyle = gh; g.fillRect(0, 0, 160, 512);
    // 纵向：页顶页底轻微暗角
    var gv = g.createLinearGradient(0, 0, 0, 512);
    gv.addColorStop(0.0, 'rgba(38,28,16,0.12)');
    gv.addColorStop(0.06, 'rgba(38,28,16,0.0)');
    gv.addColorStop(0.94, 'rgba(38,28,16,0.0)');
    gv.addColorStop(1.0, 'rgba(38,28,16,0.14)');
    g.fillStyle = gv; g.fillRect(0, 0, 160, 512);
    // 纸面反光带：沿拱顶（中段）斜向柔光，给平铺纸面一点光泽与弧度感
    g.save();
    g.globalCompositeOperation = 'lighter';
    var hl = g.createLinearGradient(0, 0, 160, 512);
    hl.addColorStop(0.0, 'rgba(255,248,232,0)');
    hl.addColorStop(0.30, 'rgba(255,248,232,0.09)');
    hl.addColorStop(0.52, 'rgba(255,248,232,0.02)');
    hl.addColorStop(0.80, 'rgba(255,248,232,0)');
    g.fillStyle = hl; g.fillRect(0, 0, 160, 512);
    g.restore();
    var tx = new THREE.CanvasTexture(c); tx.encoding = THREE.sRGBEncoding; return tx;
  }
  // ---------- 书页立体几何（拱形弧面） ----------
  var PAGE_ARC = 0.14; // 页面拱起高度（世界单位，约页宽的 4.5%）
  var PAGE_EDGE = 0.024; // 外缘微翘高度（露出纸页厚度）
  // side=+1 右页（书脊在本地 -x 侧），side=-1 左页（书脊在本地 +x 侧）；本地 z 在旋转 -90° 后成为世界 +y
  function makePageGeo(side) {
    var w = W - GAP, h = PAGE_H, sx = 24, sy = 6;
    var g = new THREE.PlaneGeometry(w, h, sx, sy);
    var pos = g.attributes.position;
    for (var i = 0; i < pos.count; i++) {
      var x = pos.getX(i);
      var t = side > 0 ? (x + w / 2) / w : (w / 2 - x) / w;
      t = Math.max(0, Math.min(1, t));
      pos.setZ(i, PAGE_ARC * Math.sin(Math.PI * t) + PAGE_EDGE * t * t * t);
    }
    pos.needsUpdate = true;
    g.computeVertexNormals();
    return g;
  }
  // 书签丝带：沿中缝平铺到书前缘，再以圆弧垂落到桌面（替代原来的水平小条）
  function makeRibbonGeometry() {
    var N = 26, half = 0.026;
    var z0 = H / 2 - 0.36, zEdge = H / 2 + 0.05, zEnd = H / 2 + 0.42;
    var yTop = TOP_Y + 0.022, yTable = TABLE_Y - 0.035;
    var straightN = 15, dropN = N - straightN;
    var pts = [];
    for (var i = 0; i <= N; i++) {
      var z, y;
      if (i <= straightN) {
        var s = i / straightN;
        z = z0 + (zEdge - z0) * s;
        y = yTop + 0.005 * Math.sin(s * Math.PI);
      } else {
        var u = (i - straightN) / dropN;
        var ang = u * Math.PI * 0.5;
        z = zEdge + Math.sin(ang) * (zEnd - zEdge) + u * 0.03;
        y = yTop - (yTop - yTable) * (1 - Math.cos(ang));
      }
      pts.push([z, y]);
    }
    var pos = new Float32Array((N + 1) * 2 * 3), uv = new Float32Array((N + 1) * 2 * 2), idx = [];
    for (var k = 0; k <= N; k++) {
      var p = pts[k];
      pos[k * 6] = -half; pos[k * 6 + 1] = p[1]; pos[k * 6 + 2] = p[0];
      pos[k * 6 + 3] = half; pos[k * 6 + 4] = p[1]; pos[k * 6 + 5] = p[0];
      uv[k * 4] = 0; uv[k * 4 + 1] = 1 - k / N; uv[k * 4 + 2] = 1; uv[k * 4 + 3] = 1 - k / N;
      if (k < N) { var a = k * 2, b = (k + 1) * 2; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }
  function makeLabelTexture(model) {
    var c = document.createElement('canvas'); c.width = 512; c.height = 128;
    var g = c.getContext('2d');
    g.clearRect(0, 0, 512, 128);
    var text = model.cn + ' · ' + model.name;
    g.font = '700 38px "Microsoft YaHei","PingFang SC",sans-serif';
    var tw = Math.min(460, g.measureText(text).width);
    var w = tw + 64, x = (512 - w) / 2, y = 22, h = 80;
    g.fillStyle = 'rgba(16,52,48,0.90)';
    g.beginPath(); g.moveTo(x + h / 2, y); g.arcTo(x + w, y, x + w, y + h, h / 2); g.arcTo(x + w, y + h, x, y + h, h / 2); g.arcTo(x, y + h, x, y, h / 2); g.arcTo(x, y, x + w, y, h / 2); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#fffaf0'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, 256, y + h / 2 + 2, 450);
    var tx = new THREE.CanvasTexture(c); tx.encoding = THREE.sRGBEncoding; tx.anisotropy = 4; return tx;
  }

  function pageX(pageIndex, u) {
    // 真实书页：PDF 模式下 pageIndex=0（PDF 第 1 页）在右页；偶数 index → 右页、奇数 index → 左页
    if (X.DATA && X.DATA.isPDFBook) {
      var isLeft = pageIndex % 2 === 1;
      return isLeft ? (-(W - GAP / 2) + u * (W - GAP)) : (GAP / 2 + u * (W - GAP));
    }
    return pageIndex % 2 === 0 ? -(GAP + u * (W - GAP)) : GAP + u * (W - GAP);
  }
  function pageZ(v) { return (0.5 - v) * PAGE_H; }
  function rectHas(r, x, y) { return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h; }
  function isVisibleInTree(obj) {
    for (var o = obj; o; o = o.parent) if (o.visible === false) return false;
    return true;
  }

  class BookStage {
    constructor(canvas, stageEl, callbacks) {
      this.canvas = canvas; this.stageEl = stageEl; this.cb = callbacks || {};
      this.pages = X.DATA.pages; this.modelsData = X.DATA.models;
      this.spreadCount = X.DATA.isPDFBook ? Math.ceil((this.pages.length + 1) / 2) : Math.ceil(this.pages.length / 2);
      this.spread = X.DATA.startSpread || 0; this.turn = null; this.time = 0; this.paused = false;
      this.selectedModelId = null; this.highlight = null; this.boxHelper = null;
      this.pointer = null; this.hovered = null; this.hasUserCamera = false;
      this.viewShiftX = 0.35; this.viewShiftPx = 0;
      this.focusMode = false; this.focusPageIndex = null; this.focusFitR = 8; this.focusTargetY = 0.06;
      this.focusPanX = 0; this.focusPanZ = 0; this.touches = {}; this.pinch = null; this.afterPinch = false; this.lastTap = null;
      // 性能档位（与 pdfbook.js 的 renderProfile 共用）：low 关阴影/关抗锯齿/停空闲动画；mid 降阴影与像素比；high 保留完整效果
      var profile = (X.DATA && X.DATA.renderProfile) || { level: 'high' };
      this.profile = profile; this.lowPower = profile.level === 'low'; this.midPower = profile.level === 'mid';
      this._dirty = true; this._lastRender = 0; this._visible = true; this._docHidden = false; this._hoverRaf = 0; this._hoverX = 0; this._hoverY = 0;

      this.renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: !this.lowPower && !this.midPower, alpha: true, powerPreference: 'high-performance' });
      this.maxAniso = this.renderer.capabilities.getMaxAnisotropy();
      var dprCap = this.lowPower ? 1 : (this.midPower ? 1.5 : 2);
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
      this.renderer.outputEncoding = THREE.sRGBEncoding;
      this.renderer.shadowMap.enabled = !this.lowPower;
      this.renderer.shadowMap.type = this.midPower ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
      // 按需渲染：只在真正需要重绘的帧更新阴影贴图（原先每帧重算 2048² PCFSoft 阴影）
      this.renderer.shadowMap.autoUpdate = false;
      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(36, 1, 0.1, 120);
      this.raycaster = new THREE.Raycaster();
      this._camTarget = new THREE.Vector3(); this._hlBox = new THREE.Box3(); this._hlTargets = null; this._hlModel = null;
      var initPhi = X.DATA.isPDFBook ? 0.52 : 0.86;
      this.cam = { theta: 0, tTheta: 0, phi: initPhi, tPhi: initPhi, r: 10.4, tR: 10.4, minR: 5, maxR: 17 };
      this.baseR = 10.4;

      this.buildEnvironment();
      this.buildBook();
      this._scheduleEnvMap();
      this.buildPages();
      this.buildModels();
      this.updateBookThickness();
      this.bindEvents();
      this._bindVisibility();
      this.resize();
      this.updateModelVisibility();
      this._animate = this.animate.bind(this);
      this.lastT = performance.now();
      this.raf = requestAnimationFrame(this._animate);
    }

    // 页面不可见（切后台 / 被宿主遮挡 / iframe 滚出视口）时停止渲染，恢复时立即重绘
    _bindVisibility() {
      var self = this;
      try {
        document.addEventListener('visibilitychange', function () {
          self._docHidden = !!document.hidden;
          if (!self._docHidden) { self.lastT = performance.now(); self._dirty = true; }
        });
      } catch (e) { }
      try {
        if (typeof IntersectionObserver !== 'undefined') {
          this._io = new IntersectionObserver(function (entries) {
            var vis = !!(entries && entries[0] && entries[0].isIntersecting);
            if (vis !== self._visible) { self._visible = vis; if (vis) { self.lastT = performance.now(); self._dirty = true; } }
          }, { threshold: 0.01 });
          this._io.observe(this.canvas);
        }
      } catch (e2) { }
    }

    // 页面左右判定（PDF 模式：偶数 index 右页；示范书：偶数 index 左页）
    _isLeftPage(pageIndex) {
      return (X.DATA && X.DATA.isPDFBook) ? (pageIndex % 2 === 1) : (pageIndex % 2 === 0);
    }
    // 弧面页高度（与 makePageGeo 一致）：u 为页面内横向 0..1（外缘→书脊或书脊→外缘），返回距 TOP_Y 的抬升
    _pageArcAt(pageIndex, u) {
      var t = this._isLeftPage(pageIndex) ? (1 - (u == null ? 0.5 : u)) : (u == null ? 0.5 : u);
      t = Math.max(0, Math.min(1, t));
      return 0.002 + PAGE_ARC * Math.sin(Math.PI * t) + PAGE_EDGE * t * t * t;
    }

    // 环境反射贴图（PMREM）：暖白顶光 + 柔光窗 + 深色地面 → 布面封面 / 黄铜 / 球棍模型的高光与反射
    // low 档跳过（一次性生成有成本，且 low 档优先省 GPU）
    // 延后到首屏可交互之后再生成环境反射贴图（PMREM 一次性成本，不阻塞首屏）
    _scheduleEnvMap() {
      if (this.lowPower || !THREE.PMREMGenerator) return;
      var self = this;
      setTimeout(function () {
        if (self.envRT) return;
        self.buildEnvMap();
        self._dirty = true;
      }, 450);
    }
    buildEnvMap() {
      if (this.envRT || this.lowPower || !THREE.PMREMGenerator) return;
      try {
        var pmrem = new THREE.PMREMGenerator(this.renderer);
        var envScene = new THREE.Scene();
        var room = new THREE.Mesh(new THREE.SphereGeometry(30, 16, 10), new THREE.MeshBasicMaterial({ map: makeEnvGradientTexture(), side: THREE.BackSide }));
        envScene.add(room);
        var box1 = new THREE.Mesh(new THREE.PlaneGeometry(13, 9), new THREE.MeshBasicMaterial({ color: new THREE.Color(5.5, 5.0, 4.2) }));
        box1.position.set(-9, 13, 7); box1.lookAt(0, 0, 0); envScene.add(box1);
        var box2 = new THREE.Mesh(new THREE.PlaneGeometry(8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.0, 1.5) }));
        box2.position.set(11, 9, -7); box2.lookAt(0, 0, 0); envScene.add(box2);
        var rt = pmrem.fromScene(envScene, 0.04);
        this.scene.environment = rt.texture;
        this.envRT = rt;
        try { pmrem.dispose(); } catch (e) { }
        room.geometry.dispose(); room.material.map.dispose(); room.material.dispose();
        box1.geometry.dispose(); box1.material.dispose(); box2.geometry.dispose(); box2.material.dispose();
      } catch (e) { console.warn('[BookStage] 环境反射贴图生成失败，已跳过', e); }
    }

    buildEnvironment() {
      var scene = this.scene;
      var tableTex = makeTableTexture();
      tableTex.wrapS = tableTex.wrapT = THREE.RepeatWrapping; tableTex.repeat.set(5, 5);
      var tableMat = new THREE.MeshStandardMaterial({ map: tableTex, color: 0xe9decb, roughness: 0.82, metalness: 0.02, bumpMap: tableTex, bumpScale: 0.008, envMapIntensity: 0.45 });
      var table = new THREE.Mesh(new THREE.PlaneGeometry(70, 70), tableMat);
      table.rotation.x = -Math.PI / 2; table.position.y = TABLE_Y - 0.04; table.receiveShadow = true; scene.add(table);
      // 书本压在桌面上的接触阴影（烘焙径向渐变，书本四周一圈柔和暗影，让书真正“坐”在桌上）
      var contact = new THREE.Mesh(new THREE.PlaneGeometry(4.7, 6.1), new THREE.MeshBasicMaterial({ map: makeContactShadowTexture(), transparent: true, depthWrite: false, opacity: 0.75 }));
      contact.rotation.x = -Math.PI / 2; contact.position.set(0, TABLE_Y - 0.0385, 0.02);
      contact.raycast = function () { }; contact.renderOrder = 1; scene.add(contact);
      scene.add(new THREE.HemisphereLight(0xfff7ea, 0x6e6052, 0.42));
      var amb = new THREE.AmbientLight(0xffffff, 0.10); scene.add(amb);
      var key = new THREE.DirectionalLight(0xfff6ea, 0.95);
      key.position.set(-4.8, 10.5, 6.6);
      key.castShadow = !this.lowPower;
      // 阴影贴图按档位：high 1024（柔和投影足够）、mid 512；low 关闭阴影
      var sm = this.lowPower ? 512 : (this.midPower ? 512 : 1024);
      key.shadow.mapSize.set(sm, sm);
      key.shadow.camera.left = -6.6; key.shadow.camera.right = 6.6; key.shadow.camera.top = 6.6; key.shadow.camera.bottom = -6.6;
      key.shadow.camera.near = 1; key.shadow.camera.far = 30; key.shadow.bias = -0.0005; key.shadow.normalBias = 0.025;
      scene.add(key); this.keyLight = key;
      var fill = new THREE.DirectionalLight(0xdceaff, 0.18); fill.position.set(5.5, 5.2, -4.2); scene.add(fill);
      var rim = new THREE.PointLight(0xffdcaa, 0.12, 24); rim.position.set(2, 4.5, 6); scene.add(rim);
      // 桌面装饰：左侧一本合上的深色笔记本（布面 + 烫金线）
      var deco = new THREE.Group();
      var nbCover = makeClothTexture();
      var b1 = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.12, 2.15), new THREE.MeshStandardMaterial({ map: nbCover, color: 0xd9a79a, roughness: 0.66, metalness: 0.08 }));
      b1.position.y = 0.06; b1.castShadow = true; b1.receiveShadow = true; deco.add(b1);
      var p1 = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.09, 2.02), new THREE.MeshStandardMaterial({ color: 0xf0e6cf, roughness: 0.92 }));
      p1.position.y = 0.155; p1.castShadow = true; deco.add(p1);
      var c2 = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.08, 2.1), new THREE.MeshStandardMaterial({ map: nbCover, roughness: 0.62, metalness: 0.12 }));
      c2.position.y = 0.245; c2.castShadow = true; deco.add(c2);
      // 笔记本烫金细带
      var nbGold = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.004, 2.1), new THREE.MeshStandardMaterial({ color: 0xd8ab58, roughness: 0.32, metalness: 0.75 }));
      nbGold.position.set(0.52, 0.287, 0); deco.add(nbGold);
      deco.position.set(-4.35, TABLE_Y - 0.035, 1.05); deco.rotation.y = 0.3; scene.add(deco);
      // 右侧黄铜笔（金属反射来自环境贴图）
      var pen = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 2.1, 18), new THREE.MeshStandardMaterial({ color: 0xcaa04a, metalness: 0.75, roughness: 0.26, envMapIntensity: 1.1 }));
      pen.rotation.z = Math.PI / 2; pen.rotation.y = 0.45; pen.position.set(4.45, TABLE_Y - 0.02, 1.1); pen.castShadow = true; scene.add(pen);
    }

    buildBook() {
      var book = new THREE.Group(); this.book = book; this.scene.add(book);
      var coverEdge = new THREE.MeshStandardMaterial({ color: 0x0e2b26, roughness: 0.58, metalness: 0.15, envMapIntensity: 0.5 });
      // 精装封面外扩（比书芯宽 0.14 / 高 0.20），外露边条可看到布纹与烫金框线
      var coverW = W + 0.14, coverT = COVER_T, coverH = H + 0.20;
      var coverFaceGeo = new THREE.PlaneGeometry(coverW, coverH);
      // 精装硬壳：圆角 + 倒角挤出（边缘有柔和倒角高光，不再是生硬直角盒）
      var coverGeo = new THREE.ExtrudeGeometry(roundedRectShape(coverW, coverH, 0.07), { depth: coverT - 0.012, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.012, bevelSegments: 2, curveSegments: 6 });
      coverGeo.translate(0, 0, -(coverT - 0.012) / 2);
      [-1, 1].forEach(function (s) {
        var m = new THREE.Mesh(coverGeo, coverEdge);
        m.rotation.x = -Math.PI / 2;
        m.position.set(s * (0.02 + coverW / 2), TABLE_Y + coverT / 2, 0);
        m.castShadow = true; m.receiveShadow = true; book.add(m);
        // 封面/封底顶面：烫金书名 + 布纹 + 双线边框（1:1 映射，bump 用同纹理做布纹/烫金凹凸）
        var ctex = makeCoverTexture(s > 0 ? 'front' : 'back');
        var cface = new THREE.Mesh(coverFaceGeo, new THREE.MeshStandardMaterial({ map: ctex, roughness: 0.56, metalness: 0.22, bumpMap: ctex, bumpScale: 0.003, envMapIntensity: 0.7 }));
        cface.rotation.x = -Math.PI / 2;
        cface.position.set(s * (0.02 + coverW / 2), TABLE_Y + coverT + 0.0012, 0);
        cface.receiveShadow = true;
        book.add(cface);
      });
      // 书脊（布纹 + 金色纵线 + 菱形徽记）
      var spineTex = makeSpineTexture();
      var spineMat = new THREE.MeshStandardMaterial({ map: spineTex, roughness: 0.5, metalness: 0.2, bumpMap: spineTex, bumpScale: 0.004, envMapIntensity: 0.7 });
      var spine = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, coverH, 32, 1, false), spineMat);
      spine.rotation.x = Math.PI / 2; spine.position.set(0, TABLE_Y + 0.062, 0); spine.castShadow = true; book.add(spine);
      var gold = new THREE.MeshStandardMaterial({ color: 0xd8ab58, roughness: 0.28, metalness: 0.8, envMapIntensity: 1.15 });
      [-coverH / 2 + 0.13, -coverH / 6, coverH / 6, coverH / 2 - 0.13].forEach(function (z) {
        var band = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.012, 8, 32), gold);
        band.position.set(0, TABLE_Y + 0.062, z); book.add(band);
      });
      // 护角
      [-1, 1].forEach(function (sx) {
        [-1, 1].forEach(function (sz) {
          var corner = new THREE.Mesh(new THREE.BoxGeometry(0.17, coverT + 0.008, 0.17), gold);
          corner.position.set(sx * (0.02 + coverW - 0.085), TABLE_Y + coverT / 2 + 0.002, sz * (coverH / 2 - 0.085));
          corner.castShadow = true; book.add(corner);
        });
      });
      // 纸页书芯（侧边纸页层纹理 + 凹凸）
      var edgeTex = makeEdgeTexture();
      var edgeMat = new THREE.MeshStandardMaterial({ map: edgeTex, roughness: 0.88, metalness: 0, bumpMap: edgeTex, bumpScale: 0.005, envMapIntensity: 0.25 });
      var paperMat = new THREE.MeshStandardMaterial({ color: 0xece0c8, roughness: 0.95 });
      this.blocks = {};
      var selfBook = this;
      [-1, 1].forEach(function (s) {
        var block = new THREE.Mesh(new THREE.BoxGeometry(W - GAP, BLOCK_T, PAGE_H), [edgeMat, edgeMat, paperMat, paperMat, edgeMat, edgeMat]);
        block.position.set(s * (GAP / 2 + (W - GAP) / 2), TABLE_Y + COVER_T + BLOCK_T / 2, 0);
        block.castShadow = true; block.receiveShadow = true; book.add(block);
        selfBook.blocks[s < 0 ? 'L' : 'R'] = block;
      });
      // 书签丝带：沿中缝平铺到书前缘，再垂落到桌面
      var ribbon = new THREE.Mesh(makeRibbonGeometry(), new THREE.MeshStandardMaterial({ color: 0x8f2836, roughness: 0.4, metalness: 0.05, side: THREE.DoubleSide, envMapIntensity: 0.8 }));
      ribbon.position.set(0, 0, 0); ribbon.castShadow = true; ribbon.receiveShadow = false; book.add(ribbon);
      // 书页：拱形弧面几何（书脊处低、中段拱起、外缘落回书芯顶面），high/mid 用 Lambert 受光产生真实明暗
      this.pageGeoL = makePageGeo(-1); this.pageGeoR = makePageGeo(1);
      var pageMatOpts = { map: null, side: THREE.FrontSide };
      function plane(x, geo) {
        // 纸面按 PDF 像素 1:1 输出（Lambert + 0xcccccc 抵消光照增益，亮度与原 Basic 一致，弧面带来自然明暗）
        var mat = selfBook.lowPower
          ? new THREE.MeshBasicMaterial(pageMatOpts)
          : new THREE.MeshLambertMaterial({ map: null, color: 0xcccccc, side: THREE.FrontSide });
        var m = new THREE.Mesh(geo, mat); m.rotation.x = -Math.PI / 2; m.position.set(x, TOP_Y + 0.002, 0); return m;
      }
      var xL = -(GAP / 2 + (W - GAP) / 2), xR = GAP / 2 + (W - GAP) / 2;
      // 页边厚度条：页面外缘微翘后露出纸页厚度（贴合弧面外缘）
      var stripMat = new THREE.MeshStandardMaterial({ color: 0xf1e7d2, roughness: 0.92 });
      [-1, 1].forEach(function (s) {
        var strip = new THREE.Mesh(new THREE.BoxGeometry(0.014, PAGE_EDGE + 0.004, PAGE_H), stripMat);
        strip.position.set(s * (W - GAP / 2), TOP_Y + 0.002 + PAGE_EDGE / 2, 0);
        strip.raycast = function () { }; book.add(strip);
      });
      this.leftPlane = plane(xL, this.pageGeoL);
      this.rightPlane = plane(xR, this.pageGeoR);
      book.add(this.leftPlane); book.add(this.rightPlane);
      // 阴影承接层：只显示悬浮模型投在纸面上的柔和阴影，贴合弧面（暖黑、略加深）
      var shadowMat = new THREE.ShadowMaterial({ opacity: 0.2, color: 0x2a1c0c });
      function shadowPlane(x, geo) {
        var m = new THREE.Mesh(geo, shadowMat); m.rotation.x = -Math.PI / 2; m.position.set(x, TOP_Y + 0.003, 0);
        m.receiveShadow = true; m.raycast = function () { }; m.renderOrder = 2; return m;
      }
      this.leftShadowPlane = shadowPlane(xL, this.pageGeoL);
      this.rightShadowPlane = shadowPlane(xR, this.pageGeoR);
      book.add(this.leftShadowPlane); book.add(this.rightShadowPlane);
      // 烘焙书沟暗角 + 纸面反光层（右页镜像复用同一贴图，u=1 订口朝书脊）
      var aoTexL = makePaperAOTexture();
      var aoTexR = aoTexL.clone(); aoTexR.needsUpdate = true; aoTexR.wrapS = THREE.RepeatWrapping; aoTexR.repeat.x = -1; aoTexR.offset.x = 1;
      var aoMatL = new THREE.MeshBasicMaterial({ map: aoTexL, transparent: true, depthWrite: false });
      var aoMatR = new THREE.MeshBasicMaterial({ map: aoTexR, transparent: true, depthWrite: false });
      function aoPlane(x, geo, mat) {
        var m = new THREE.Mesh(geo, mat); m.rotation.x = -Math.PI / 2; m.position.set(x, TOP_Y + 0.004, 0);
        m.raycast = function () { }; m.renderOrder = 3; return m;
      }
      this.leftAOPlane = aoPlane(xL, this.pageGeoL, aoMatL);
      this.rightAOPlane = aoPlane(xR, this.pageGeoR, aoMatR);
      book.add(this.leftAOPlane); book.add(this.rightAOPlane);
    }

    buildPages() {
      if (X.DATA.isPDFBook && X.PDFRender) {
        this.pdfMode = true;
        this.stateCache = new Map();
        var selfPdf = this;
        this._blank = null;
        this.pageStates = new Proxy({}, {
          get: function (t, prop) {
            if (typeof prop === 'string' && /^\d+$/.test(prop)) return selfPdf.getPdfState(+prop);
            return t[prop];
          }
        });
        this.textures = new Proxy({}, {
          get: function (t, prop) {
            if (typeof prop === 'string' && /^\d+$/.test(prop)) return selfPdf.getPdfState(+prop).texture;
            return t[prop];
          }
        });
        this.applySpreadTextures();
        return;
      }
      var cw = X.PageRenderer.CW, ch = X.PageRenderer.CH;
      this.pageStates = this.pages.map(function (page, i) {
        var c = document.createElement('canvas'); c.width = cw; c.height = ch;
        var ctx = c.getContext('2d');
        var tex = new THREE.CanvasTexture(c);
        tex.encoding = THREE.sRGBEncoding; tex.anisotropy = Math.min(8, this.maxAniso || 4);
        tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = true;
        var st = { canvas: c, ctx: ctx, texture: tex, hits: [], quizRect: { x: 0, y: 0, w: 0, h: 0 }, anchor: { u: 0.5, v: 0.255 } };
        var info = X.PageRenderer.render(ctx, page, i, null);
        st.hits = info.hits; st.quizRect = info.quizRect; st.anchor = info.anchor;
        tex.needsUpdate = true;
        return st;
      }, this);
      this.textures = this.pageStates.map(function (s) { return s.texture; });
      this.leftPlane.material.map = this.textures[0]; this.leftPlane.material.needsUpdate = true;
      this.rightPlane.material.map = this.textures[1]; this.rightPlane.material.needsUpdate = true;
      this.setSpread = 0;
    }

    // 书外空白页：纯色小纹理（原先按 2200×3144 创建一整张空白纹理，白白占用 ~27MB 显存）
    _getBlank() {
      if (!this._blank) {
        var bc = document.createElement('canvas'); bc.width = 64; bc.height = 92;
        var bg = bc.getContext('2d'); bg.fillStyle = '#f7f1e2'; bg.fillRect(0, 0, 64, 92);
        var bt = new THREE.CanvasTexture(bc); bt.encoding = THREE.sRGBEncoding;
        this._blank = { canvas: bc, ctx: bg, texture: bt, hits: [], figHits: [], linkHits: [], quizRect: null, anchor: { u: 0.5, v: 0.3 }, blank: true };
      }
      return this._blank;
    }
    // 原书位图尚未渲染完成时的共享占位页：轻量半分辨率纹理（一次创建，所有未就绪页共用）
    _getLoading() {
      if (!this._loading) {
        var cw = Math.max(256, Math.round(X.PageRenderer.CW * 0.5)), ch = Math.max(366, Math.round(X.PageRenderer.CH * 0.5));
        var bc = document.createElement('canvas'); bc.width = cw; bc.height = ch;
        var bg = bc.getContext('2d');
        function lrr(x, y, w, h, r) {
          r = Math.min(r, w / 2, h / 2);
          bg.beginPath(); bg.moveTo(x + r, y); bg.arcTo(x + w, y, x + w, y + h, r); bg.arcTo(x + w, y + h, x, y + h, r); bg.arcTo(x, y + h, x, y, r); bg.arcTo(x, y, x + w, y, r); bg.closePath();
        }
        // 纸面底色 + 正文骨架示意（确定性伪随机长度，模拟原书排版栏目）
        bg.fillStyle = '#fbf7ec'; bg.fillRect(0, 0, cw, ch);
        bg.fillStyle = 'rgba(31,84,74,0.07)';
        for (var li = 0; li < 10; li++) {
          var lw = (cw - 110) * (0.42 + ((li * 137 + 53) % 100) / 100 * 0.5);
          lrr(55, 80 + li * (ch * 0.052), lw, Math.max(9, ch * 0.012), Math.max(5, ch * 0.006)); bg.fill();
        }
        // 中央状态卡：柔和投影 + 卡体 + 双弧线 + 胶囊文字 + 提示行
        var cardW = Math.min(cw * 0.78, 350), cardH = Math.max(120, ch * 0.2), cx = cw / 2, cy = ch * 0.45;
        bg.fillStyle = 'rgba(24,58,50,0.13)'; lrr(cx - cardW / 2, cy - cardH / 2 + 6, cardW, cardH, 18); bg.fill();
        bg.fillStyle = '#fffdf6'; lrr(cx - cardW / 2, cy - cardH / 2, cardW, cardH, 18); bg.fill();
        bg.strokeStyle = 'rgba(22,128,111,0.3)'; bg.lineWidth = 2; lrr(cx - cardW / 2, cy - cardH / 2, cardW, cardH, 18); bg.stroke();
        bg.lineCap = 'round';
        var rr0 = Math.max(12, cardH * 0.14);
        bg.strokeStyle = 'rgba(30,98,89,0.16)'; bg.lineWidth = Math.max(4, rr0 * 0.26); bg.beginPath(); bg.arc(cx, cy - cardH * 0.26, rr0, 0, 6.283); bg.stroke();
        bg.strokeStyle = '#1e6259'; bg.beginPath(); bg.arc(cx, cy - cardH * 0.26, rr0, -1.57, 2.6); bg.stroke();
        bg.textAlign = 'center'; bg.textBaseline = 'middle';
        bg.fillStyle = 'rgba(14,104,95,0.92)';
        var pw = cardW * 0.72, ph = Math.max(24, cardH * 0.2);
        lrr(cx - pw / 2, cy - ph * 0.28, pw, ph, ph / 2); bg.fill();
        bg.fillStyle = '#fffaf0';
        bg.font = '700 ' + Math.round(ph * 0.52) + 'px "Microsoft YaHei","PingFang SC",sans-serif';
        bg.fillText('正在铺开原书页面…', cx, cy - ph * 0.28 + ph / 2 + 1);
        bg.font = '400 ' + Math.round(ch * 0.02) + 'px "Microsoft YaHei",sans-serif';
        bg.fillStyle = 'rgba(92,112,106,0.8)';
        bg.fillText('矢量渲染中 · 全书分块按需加载', cx, cy + cardH * 0.3);
        var bt = new THREE.CanvasTexture(bc); bt.encoding = THREE.sRGBEncoding; bt.anisotropy = Math.min(4, this.maxAniso || 4);
        this._loading = { canvas: bc, ctx: bg, texture: bt, hits: [], figHits: [], linkHits: [], quizRect: null, anchor: { u: 0.5, v: 0.3 }, loading: true };
      }
      return this._loading;
    }

    getPdfState(index) {
      if (!this.pdfMode) return null;
      var RES = (X.PageRenderer && X.PageRenderer.RES) || 1;
      if (index < 0 || index >= this.pages.length) return this._getBlank();
      var st = this.stateCache.get(index);
      if (st) {
        this.stateCache.delete(index); this.stateCache.set(index, st);
        return st;
      }
      // 原书位图还没渲染好：返回共享占位纹理并触发按需渲染，不再为占位页创建整张 2200×3144 canvas + 上传 27MB 纹理
      if (X.PDFRender && X.PDFRender.getRaw && !X.PDFRender.getRaw(index)) {
        try { X.PDFRender.ensureRaw(index); } catch (e) { }
        return this._getLoading();
      }
      var c = document.createElement('canvas'); c.width = Math.round(X.PageRenderer.CW * RES); c.height = Math.round(X.PageRenderer.CH * RES);
      var tex = new THREE.CanvasTexture(c);
      tex.encoding = THREE.sRGBEncoding; tex.anisotropy = Math.min(8, this.maxAniso || 8);
      // mid/low 档关闭 mipmap：省 1/3 纹理显存与每次上传的 mipmap 生成开销，由各向异性过滤补偿斜视角
      if (this.lowPower || this.midPower) { tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter; }
      else { tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = true; }
      st = { canvas: c, ctx: c.getContext('2d'), texture: tex, hits: [], figHits: [], linkHits: [], quizRect: null, anchor: { u: 0.5, v: 0.3 }, pageIndex: index, renderKey: '' };
      this.stateCache.set(index, st);
      // 合成位图 LRU 上限按档位（low=4, mid=4, high=6）：需同时容纳当前跨页 2 张 + 翻页目标 2 张
      var STATE_CACHE_MAX = this.lowPower || this.midPower ? 4 : 6;
      while (this.stateCache.size > STATE_CACHE_MAX) {
        var oldestKey = this.stateCache.keys().next().value;
        var oldest = this.stateCache.get(oldestKey);
        if (oldestKey === index) break;
        this.stateCache.delete(oldestKey);
        try { if (oldest && oldest.texture) oldest.texture.dispose(); } catch (e) { }
        try { if (oldest && oldest.canvas) { oldest.canvas.width = 1; oldest.canvas.height = 1; } } catch (e2) { }
      }
      this.renderPage(index, this.selectedModelId);
      return st;
    }
    _setPlaneMap(plane, tex) {
      if (plane.material.map === tex) return;
      var had = !!plane.material.map;
      plane.material.map = tex;
      if (!had || !tex) plane.material.needsUpdate = true;
    }
    applySpreadTextures() {
      if (!this.pdfMode) return;
      this._setPlaneMap(this.leftPlane, this.texAt(2 * this.spread));
      this._setPlaneMap(this.rightPlane, this.texAt(2 * this.spread + 1));
      this.leftPlane.visible = true; this.rightPlane.visible = true;
      this._dirty = true;
    }
    slotPage(slot) {
      if (!this.pdfMode) return slot;
      var pi = slot - 1;
      return (pi >= 0 && pi < this.pages.length) ? pi : -1;
    }
    texAt(slot) {
      if (this.pdfMode) return this.getPdfState(this.slotPage(slot)).texture;
      return this.textures[slot];
    }
    updateBookThickness() {
      if (!this.blocks) return;
      var n = this.pages.length || 1;
      var total = this.pdfMode ? 0.108 : BLOCK_T;
      var leftPages = this.pdfMode ? Math.min(n, Math.max(1, 2 * this.spread)) : Math.min(n, 2 * this.spread + 2);
      var fL = this.pdfMode ? (leftPages - 1) / n : leftPages / n, fR = 1 - fL;
      if (this.pdfMode && this.spread === 0) { fL = 0; fR = 1; }
      var thL = Math.max(0.012, total * fL), thR = Math.max(0.012, total * fR);
      this.blocks.L.scale.y = thL / BLOCK_T; this.blocks.L.position.y = TABLE_Y + COVER_T + thL / 2;
      this.blocks.R.scale.y = thR / BLOCK_T; this.blocks.R.position.y = TABLE_Y + COVER_T + thR / 2;
    }

    buildModels() {
      this.modelInstances = {};
      var glowTex = sharedGlow();
      var self = this;
      this.curatedKeys = Object.keys(this.modelsData).filter(function (k) { return !self.modelsData[k].local; });
      if (this.pdfMode) {
        // 全书模式：只为当前跨页按需构建精编模型（原先启动时一次性构建全部 59 个 → 约 3000 个 Mesh / 2600 个投影体 / 61 张标签纹理）
        this.syncCuratedModels();
        this.syncLocalModels();
        return;
      }
      this.curatedKeys.forEach(function (id, idx) {
        var model = self.modelsData[id];
        var anchor = model.anchor || self.pageStates[model.page].anchor;
        self._makeModelInstance(id, model, anchor, idx, null, glowTex);
      });
    }
    // 当前跨页（及当前选中）的精编模型按需构建，离开跨页即回收，避免初始化阻塞与显存常驻
    syncCuratedModels() {
      if (!this.pdfMode || !this.curatedKeys) return;
      var self = this;
      var onSpread = [this.slotPage(2 * this.spread), this.slotPage(2 * this.spread + 1)];
      this.curatedKeys.forEach(function (id, idx) {
        var model = self.modelsData[id];
        if (!model || !(model.page >= 0 && model.page < self.pages.length)) return;
        var keep = onSpread.indexOf(model.page) >= 0 || id === self.selectedModelId;
        if (!keep || self.modelInstances[id]) return;
        var anchor = model.anchor || { u: 0.5, v: 0.3 };
        self._makeModelInstance(id, model, anchor, idx, null, self._glowTex || (self._glowTex = sharedGlow()));
      });
      Object.keys(this.modelInstances).forEach(function (id) {
        var inst = self.modelInstances[id];
        if (!inst || inst.model.local) return;
        if (onSpread.indexOf(inst.model.page) >= 0 || id === self.selectedModelId) return;
        if (self.highlight && self.highlight.modelId === id) { self.highlight = null; if (self.boxHelper) self.boxHelper.visible = false; }
        if (self._hlModel === id) { self._hlTargets = null; self._hlModel = null; }
        self.book.remove(inst.root);
        try { X.Chem.disposeObject(inst.root); } catch (e) { }
        delete self.modelInstances[id];
      });
    }
    _makeModelInstance(id, model, anchor, idx, opts, glowTex) {
        var self = this;
        opts = opts || {};
        var built = X.Chem.build(model, 'book');
        var root = built.root;
        // 模型悬浮在拱形页面上方：基准高度跟随该页锚点处的弧面抬升
        root.position.set(pageX(model.page, anchor.u), TOP_Y + this._pageArcAt(model.page, anchor.u), pageZ(anchor.v));
        root.visible = false; self.book.add(root);
        var baseY = model.type === 'molecule' ? (opts.local ? 0.22 : 0.34) : 0.17;
        built.pivot.position.y = baseY;
        var baseScale = built.fitScale * (opts.scaleFactor || 1);
        if (opts.fitBox) {
          var fb = opts.fitBox;
          baseScale = Math.min(fb.w / Math.max(0.2, built.size.x), fb.h / Math.max(0.2, built.size.y));
        }
        if (opts.local && opts.rectFrac) {
          var wr = Math.max(0.03, opts.rectFrac[2] - opts.rectFrac[0]);
          var hr = Math.max(0.03, opts.rectFrac[3] - opts.rectFrac[1]);
          var worldW = Math.max(0.15, built.size.x * built.fitScale);
          var worldH = Math.max(0.15, built.size.y * built.fitScale);
          var sfLocal = Math.min((wr * 3.11 * 0.86) / worldW, (hr * 4.36 * 0.86) / worldH);
          baseScale = Math.max(0.16, Math.min(0.92, sfLocal));
        }
        built.pivot.scale.setScalar(baseScale);
        root.traverse(function (o) { if (o.isMesh) { o.userData.modelId = id; o.userData.localModel = !!opts.local; } });
        // 悬浮投影环（几何按半径共享，避免每个模型/每次翻页重复创建与销毁）
        var ringColor = 0x27b8a8;
        var ringMat = new THREE.MeshBasicMaterial({ color: ringColor, transparent: true, opacity: 0.88, depthWrite: false });
        var rr = model.ringRadius ? (opts.local ? model.ringRadius * baseScale * 1.15 : model.ringRadius) : Math.min(0.98, Math.max(0.62, Math.max(built.size.x, built.size.z) * baseScale * 0.37));
        if (opts.local) rr = Math.max(0.14, Math.min(0.28, rr));
        var ring = new THREE.Mesh(ringGeo(rr, 0.009, 6, 40), ringMat);
        ring.rotation.x = Math.PI / 2; ring.position.y = 0.028; ring.renderOrder = 8; root.add(ring);
        var ring2 = new THREE.Mesh(ringGeo(rr * 0.80, 0.004, 4, 32), ringMat);
        ring2.rotation.x = Math.PI / 2; ring2.position.y = 0.03; ring2.renderOrder = 8; root.add(ring2);
        if (!glowTex) glowTex = sharedGlow();
        var glowMat = new THREE.MeshBasicMaterial({ map: glowTex, color: ringColor, transparent: true, opacity: opts.local ? 0.11 : 0.28, blending: THREE.AdditiveBlending, depthWrite: false });
        var glow = new THREE.Mesh(glowPlaneGeo(rr * 2.6), glowMat);
        glow.rotation.x = -Math.PI / 2; glow.position.y = 0.02; glow.renderOrder = 3; root.add(glow);
        // 竖直柔光柱
        var beamH = Math.max(0.12, baseY - 0.03);
        var beamMat = new THREE.MeshBasicMaterial({ color: ringColor, transparent: true, opacity: opts.local ? 0.0 : 0.10, depthWrite: false });
        var beam = new THREE.Mesh(beamGeo(beamH), beamMat);
        beam.position.y = 0.03 + beamH / 2; beam.renderOrder = 4; beam.visible = !opts.local; root.add(beam);
        // 名称标签：所有模型都带标签，但仅当前选中的模型显示（避免页面被标签堆满）
        // 性能：标签纹理改为首次选中时才生成（原先每个模型初始化即绘制 512×128 canvas 并上传纹理）
        var label = null, topY = baseY;
        {
          var labelMat = new THREE.SpriteMaterial({ transparent: true, depthWrite: false, depthTest: false });
          label = new THREE.Sprite(labelMat);
          topY = model.type === 'molecule'
            ? baseY + built.size.y * baseScale * 0.55 + (opts.local ? 0.30 : 0.42)
            : baseY + built.size.y * baseScale + (opts.local ? 0.18 : 0.24);
          label.position.set(0, topY, 0);
          if (opts.local) label.scale.set(1.18, 0.295, 1); else label.scale.set(1.65, 0.4125, 1);
          label.renderOrder = 999; label.visible = false; label.material.opacity = 1; root.add(label);
        }
        var inst = self.modelInstances[id] = {
          id: id, model: model, built: built, root: root, pivot: built.pivot, orient: built.orient, api: built.api,
          baseY: baseY, baseScale: baseScale, zoom: 1, phase: idx * 0.93, active: false, dragged: false, dragging: false,
          ring: ring, ring2: ring2, glow: glow, beam: beam, label: label || { visible: false, material: { opacity: 1 } }, ringMat: ringMat, glowMat: glowMat, beamMat: beamMat,
          ringRadius: rr, labelY: topY, labelTexReady: false
        };
        return inst;
    }
    _ensureLabelTexture(inst) {
      if (!inst || inst.labelTexReady || !inst.model || !inst.label || !inst.label.material) return;
      inst.labelTexReady = true;
      inst.label.material.map = makeLabelTexture(inst.model);
      inst.label.material.needsUpdate = true;
    }
    syncLocalModels() {
      if (!this.pdfMode || !X.PDFBook) return;
      var self = this, want = {};
      var keyParts = [this.spread, this.selectedModelId || ''];
      for (var side = 0; side < 2; side++) {
        var pi = this.slotPage(this.spread * 2 + side);
        if (pi < 0 || pi >= this.pages.length) continue;
        var pg = this.pages[pi];
        keyParts.push(pi + ':' + ((pg && pg.pins) ? pg.pins.join('.') : ''));
        var mounts = X.PDFBook.getMounts(pi, this.selectedModelId) || [];
        for (var k = 0; k < mounts.length && k < 4; k++) want[mounts[k].id] = mounts[k];
      }
      // 同一跨页 + 同一选中态下重复调用（updateModelVisibility / selectModel 链）直接跳过
      var syncKey = keyParts.join('|');
      if (this._localSyncKey === syncKey) return;
      this._localSyncKey = syncKey;
      // 移除不在当前跨页的局部模型
      Object.keys(this.modelInstances).forEach(function (id) {
        var inst = self.modelInstances[id];
        if (inst && inst.model.local && !want[id]) {
          if (self.selectedModelId === id) self.selectedModelId = null;
          if (self._hlModel === id) { self._hlTargets = null; self._hlModel = null; if (self.boxHelper) self.boxHelper.visible = false; }
          self.book.remove(inst.root);
          try { X.Chem.disposeObject(inst.root); } catch (e) { }
          delete self.modelInstances[id];
        }
      });
      var idx = 100;
      Object.keys(want).forEach(function (id) {
        idx++;
        if (self.modelInstances[id]) return;
        var w = want[id], model = w.model, opts = w.opts || { local: true };
        var anchor = model.anchor || { u: 0.5, v: 0.3 };
        self._makeModelInstance(id, model, anchor, idx, opts, self._glowTex || (self._glowTex = sharedGlow()));
        self._dirty = true;
      });
    }

    // ---------- 页面渲染 / 关键词高亮 ----------
    // 只有真正影响本页画面的 activeId 才触发重合成（其它页模型切换不再整页重绘 + 重传 27MB 纹理）
    _pageActiveKey(index, activeId) {
      if (!activeId) return '';
      var hit = false;
      var hits = X.DATA.pageHits && X.DATA.pageHits[index];
      if (hits) { for (var i = 0; i < hits.length; i++) if (hits[i].target === activeId) { hit = true; break; } }
      if (!hit) {
        var m = X.DATA.models[activeId];
        if (m) { if (m.local && m.page === index) hit = true; else if (m.homePage === index) hit = true; }
      }
      if (!hit && typeof activeId === 'string') {
        var pm = activeId.match(/^lf_(\d+)_(\d+)$/);
        if (pm && +pm[1] === index) hit = true;
      }
      return hit ? activeId : '';
    }
    _renderKey(index, activeId) {
      var raw = (X.PDFRender && X.PDFRender.getRaw) ? X.PDFRender.getRaw(index) : null;
      var page = this.pages[index] || {};
      var pins = page.pins || [];
      return (raw ? 'r' : '-') + '|' + this._pageActiveKey(index, activeId) + '|' + (X.DATA.pdfShowOriginal ? 'o' : '') + '|' + pins.join('.');
    }
    renderPage(index, activeId) {
      if (this.pdfMode) {
        var st = this.getPdfState(index);
        // 共享占位/空白纹理不参与合成（否则会污染共享画布）
        if (!st || st.loading || st.blank) return;
        var key = this._renderKey(index, activeId);
        if (st.renderKey === key) return;
        var info = X.PageRenderer.render(st.ctx, this.pages[index], index, activeId || null);
        st.hits = info.hits || []; st.figHits = info.figHits || []; st.linkHits = info.linkHits || [];
        st.quizRect = info.quizRect; if (info.anchor) st.anchor = info.anchor;
        st.renderKey = key;
        st.texture.needsUpdate = true;
        this._dirty = true;
        return;
      }
      var st = this.pageStates[index];
      var info = X.PageRenderer.render(st.ctx, this.pages[index], index, activeId || null);
      st.hits = info.hits; st.quizRect = info.quizRect; st.anchor = info.anchor;
      st.texture.needsUpdate = true;
      this._dirty = true;
    }
    rerenderVisible(activeId) {
      for (var i = 0; i < 2; i++) {
        var idx = this.pdfMode ? this.slotPage(this.spread * 2 + i) : this.spread * 2 + i;
        if (idx >= 0 && idx < this.pages.length) this.renderPage(idx, activeId);
      }
    }
    onPdfReady(index) {
      if (!this.pdfMode) return;
      var st = this.stateCache.get(index);
      if (st) {
        // 已建 state 的页：原书位图就绪后重合成（renderKey 含 ready 标记，只会合成一次）
        this.renderPage(index, this.selectedModelId);
        return;
      }
      // 当前跨页的占位页：位图就绪后创建真实页状态并替换平面贴图
      if (this.slotPage(2 * this.spread) === index || this.slotPage(2 * this.spread + 1) === index) {
        this.getPdfState(index);
        this.applySpreadTextures();
      }
    }
    refreshPageModels() {
      if (!this.pdfMode) return;
      this.syncLocalModels();
      this.rerenderVisible(this.selectedModelId);
      this.updateModelVisibility();
    }
    selectModel(id) {
      if (id && !this.modelInstances[id]) {
        if (!this.pdfMode) return;
        this.selectedModelId = id;
        // 选中的精编模型不在当前跨页时按需构建（懒构建模式下必须显式补齐）
        this.syncCuratedModels();
        this.syncLocalModels();
        if (!this.modelInstances[id]) return;
      }
      this.selectedModelId = id || null;
      if (this.pdfMode) this.syncLocalModels();
      for (var k in this.modelInstances) {
        var inst = this.modelInstances[k];
        var active = k === id;
        inst.active = active;
        if (active) this._ensureLabelTexture(inst);
        inst.label.visible = active;
        var col = active ? 0xffad3b : 0x27b8a8;
        inst.ringMat.color.setHex(col); inst.glowMat.color.setHex(col); inst.beamMat.color.setHex(col);
      }
      if (this._hlModel && this._hlModel !== id) { this._hlTargets = null; this._hlModel = null; }
      this.rerenderVisible(id);
      if (this.pdfMode) this.updateModelVisibility();
      this._dirty = true;
    }
    updateModelVisibility() {
      if (this.pdfMode) { this.syncCuratedModels(); this.syncLocalModels(); }
      for (var k in this.modelInstances) {
        var inst = this.modelInstances[k];
        var onPage = this.slotPage(2 * this.spread) === inst.model.page || this.slotPage(2 * this.spread + 1) === inst.model.page;
        var visible = this.pdfMode
          ? (onPage && (!!inst.model.local || inst.id === this.selectedModelId))
          : (Math.floor(inst.model.page / 2) === this.spread);
        inst.root.visible = visible;
        inst.label.visible = !!inst.active;
      }
      this.updateBookThickness();
      this._dirty = true;
    }
    zoomModel(id, factor) {
      var inst = this.modelInstances[id]; if (!inst) return;
      inst.zoom = clamp(inst.zoom * factor, 0.62, 1.75);
      inst.pivot.scale.setScalar(inst.baseScale * inst.zoom);
      this._dirty = true;
    }
    resetModelTransform(id) {
      var inst = this.modelInstances[id]; if (!inst) return;
      inst.zoom = 1; inst.pivot.scale.setScalar(inst.baseScale);
      inst.pivot.rotation.set(0, 0, 0); inst.dragged = false; inst.dragging = false;
      this._dirty = true;
    }
    setHighlight(modelId, componentId, atomIndex) {
      this._hlTargets = null; this._hlModel = null; this._dirty = true;
      if (!modelId) { this.highlight = null; if (this.boxHelper) this.boxHelper.visible = false; return; }
      this.highlight = { modelId: modelId, componentId: componentId || null, atomIndex: (atomIndex === undefined || atomIndex === null) ? null : atomIndex };
    }
    updateHighlightBox() {
      var h = this.highlight;
      if (!h) { if (this.boxHelper) this.boxHelper.visible = false; return; }
      var inst = this.modelInstances[h.modelId];
      if (!inst || !inst.root.visible) { if (this.boxHelper) this.boxHelper.visible = false; return; }
      // 目标 Mesh 列表只解析一次并缓存（原先每帧 traverse 整棵分子树）
      if (!this._hlTargets || this._hlModel !== h.modelId) {
        var targets = [];
        inst.built.pivot.traverse(function (o) {
          if (!o.isMesh || !isVisibleInTree(o)) return;
          if (h.componentId && o.userData.componentId === h.componentId) targets.push(o);
          if (h.atomIndex !== null && o.userData.atom && o.userData.atom.index === h.atomIndex) targets.push(o);
        });
        this._hlTargets = targets; this._hlModel = h.modelId;
      }
      var targets2 = this._hlTargets;
      if (!targets2 || !targets2.length) { if (this.boxHelper) this.boxHelper.visible = false; return; }
      var box = this._hlBox; box.makeEmpty();
      targets2.forEach(function (m) { m.updateWorldMatrix(true, false); box.expandByObject(m); });
      if (box.isEmpty()) { if (this.boxHelper) this.boxHelper.visible = false; return; }
      if (!this.boxHelper) {
        this.boxHelper = new THREE.Box3Helper(box.clone(), 0xffb347);
        this.boxHelper.material.depthTest = false; this.boxHelper.material.transparent = true; this.boxHelper.material.opacity = 0.95;
        this.boxHelper.renderOrder = 999; this.scene.add(this.boxHelper);
      }
      this.boxHelper.box.copy(box);
      this.boxHelper.visible = true;
    }

    // ---------- 物理翻页 ----------
    createLeaf(frontTexture, backTexture) {
      var N = SEGS;
      var count = (N + 1) * 2;
      var pos = new Float32Array(count * 3);
      var uvF = new Float32Array(count * 2);
      var uvB = new Float32Array(count * 2);
      var idx = [];
      for (var i = 0; i <= N; i++) {
        var u = i / N;
        for (var j = 0; j < 2; j++) {
          var k = i * 2 + j;
          uvF[k * 2] = u; uvF[k * 2 + 1] = j === 0 ? 1 : 0;
          uvB[k * 2] = 1 - u; uvB[k * 2 + 1] = j === 0 ? 1 : 0;
        }
        if (i < N) {
          var a = i * 2, b = (i + 1) * 2, c = i * 2 + 1, d = (i + 1) * 2 + 1;
          idx.push(a, c, b, b, c, d);
        }
      }
      var geoF = new THREE.BufferGeometry();
      geoF.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geoF.setIndex(idx);
      var geoB = new THREE.BufferGeometry();
      geoB.setAttribute('position', geoF.getAttribute('position'));
      geoB.setIndex(idx);
      geoB.setAttribute('uv', new THREE.BufferAttribute(uvB, 2));
      // 确保背面几何不意外带 uv；front 使用 uvF
      geoF.setAttribute('uv', new THREE.BufferAttribute(uvF, 2));
      // 两套几何共用 position buffer，但分别计算法线
      var matF = new THREE.MeshBasicMaterial({ map: frontTexture, side: THREE.FrontSide });
      var matB = new THREE.MeshBasicMaterial({ map: backTexture, side: THREE.BackSide });
      var meshF = new THREE.Mesh(geoF, matF), meshB = new THREE.Mesh(geoB, matB);
      meshF.castShadow = !this.lowPower; meshF.receiveShadow = true; meshB.castShadow = !this.lowPower; meshB.receiveShadow = true;
      // 叶片顶点每帧弯曲：关闭视锥剔除，避免每帧重算包围球
      meshF.frustumCulled = false; meshB.frustumCulled = false;
      var group = new THREE.Group(); group.position.y = TOP_Y + 0.008; group.add(meshF); group.add(meshB);
      geoF.attributes.position.setUsage(THREE.DynamicDrawUsage);
      var leaf = { group: group, geoF: geoF, geoB: geoB, matF: matF, matB: matB, posAttr: geoF.getAttribute('position') };
      this.updateLeafPose(leaf, 0);
      return leaf;
    }
    updateLeafPose(leaf, theta) {
      var arr = leaf.posAttr.array, N = SEGS, ds = LEAF_W / N;
      var x = 0, y = 0;
      var rootX = GAP / 2;
      // 弧面贴合：叶片平放/落下时抬升到拱形页面上方（|cosθ| 在翻到 90° 时为 0，离页抬起），避免与拱面穿插
      var flat = Math.abs(Math.cos(theta));
      for (var i = 0; i <= N; i++) {
        if (i > 0) {
          var sm = (i - 0.5) * ds;
          var alpha = theta + CURL * Math.sin(Math.PI * sm / LEAF_W) * Math.sin(theta);
          x += Math.cos(alpha) * ds; y += Math.sin(alpha) * ds;
        }
        var lt = Math.max(0, Math.min(1, x / LEAF_W));
        var lift = (PAGE_ARC * Math.sin(Math.PI * lt) + PAGE_EDGE * lt * lt * lt) * flat;
        var a = i * 2;
        arr[a * 3] = rootX + x; arr[a * 3 + 1] = Math.max(-0.008, y) + lift; arr[a * 3 + 2] = -LEAF_H / 2;
        arr[(a + 1) * 3] = rootX + x; arr[(a + 1) * 3 + 1] = Math.max(-0.008, y) + lift; arr[(a + 1) * 3 + 2] = LEAF_H / 2;
      }
      leaf.posAttr.needsUpdate = true;
      // 翻页明暗：叶片越接近竖直（θ≈90°）越难被顶部主光照到，双面轻微压暗，落页时恢复本色。
      // 只改材质颜色（颜色会乘到纹理上），无几何/纹理开销，翻到 90° 时最深约 -14%。
      var shade = 1 - 0.14 * Math.abs(Math.sin(theta));
      if (leaf.matF.color && leaf.matF.color.setRGB) leaf.matF.color.setRGB(shade, shade, shade * 0.995);
      if (leaf.matB.color && leaf.matB.color.setRGB) leaf.matB.color.setRGB(shade, shade, shade * 0.995);
      // 叶片材质是 MeshBasicMaterial（不需要法线），每帧省去两次 computeVertexNormals + computeBoundingSphere
      this._dirty = true;
    }
    beginTurn(dir, manual) {
      if (this.turn) return false;
      var s = this.spread;
      if (dir === 'next') {
        if (s >= this.spreadCount - 1) return false;
        var leaf = this.createLeaf(this.texAt(2 * s + 1), this.texAt(2 * s + 2));
        this.turn = { dir: dir, from: s, to: s + 1, p: 0, manual: !!manual, anim: null, leaf: leaf };
        this._setPlaneMap(this.rightPlane, this.texAt(2 * s + 3));
      } else {
        if (s <= 0) return false;
        var leaf2 = this.createLeaf(this.texAt(2 * s - 1), this.texAt(2 * s));
        this.turn = { dir: dir, from: s, to: s - 1, p: 0, manual: !!manual, anim: null, leaf: leaf2 };
        this._setPlaneMap(this.leftPlane, this.texAt(2 * s - 2));
      }
      this.leaf = this.turn.leaf;
      this.book.add(this.leaf.group);
      this.applyTurnPose(0);
      this.hovered = null;
      this._dirty = true;
      return true;
    }
    applyTurnPose(p) {
      if (!this.turn) return;
      this.turn.p = clamp(p, 0, 1);
      var theta = this.turn.dir === 'next' ? Math.PI * this.turn.p : Math.PI * (1 - this.turn.p);
      this.updateLeafPose(this.turn.leaf, theta);
    }
    animateTurn(fromP, toP, complete, duration) {
      if (!this.turn) return;
      this.turn.manual = false;
      this.turn.anim = { fromP: fromP, toP: toP, complete: complete, elapsed: 0, duration: Math.max(0.16, duration || 1.1) };
      this._dirty = true;
    }
    updateTurn(dt) {
      var t = this.turn; if (!t || !t.anim) return;
      t.anim.elapsed += dt;
      var k = clamp(t.anim.elapsed / t.anim.duration, 0, 1);
      var e = easeInOutCubic(k);
      this.applyTurnPose(lerp(t.anim.fromP, t.anim.toP, e));
      if (k >= 1) {
        if (t.anim.complete) this.finishTurn(); else this.cancelTurn();
      }
    }
    removeLeaf() {
      var t = this.turn;
      if (t && t.leaf) {
        this.book.remove(t.leaf.group);
        t.leaf.geoF.dispose(); t.leaf.geoB.dispose(); t.leaf.matF.dispose(); t.leaf.matB.dispose();
      }
      this.leaf = null;
    }
    finishTurn() {
      var t = this.turn; if (!t) return;
      var dir = t.dir; this.removeLeaf(); this.turn = null; this.spread = t.to;
      this._setPlaneMap(this.leftPlane, this.texAt(2 * this.spread));
      this._setPlaneMap(this.rightPlane, this.texAt(2 * this.spread + 1));
      this.leftPlane.visible = true; this.rightPlane.visible = true;
      var doneCb = t.done;
      this.updateModelVisibility();
      if (this.cb.onSpreadChange) this.cb.onSpreadChange(this.spread, dir);
      if (doneCb) doneCb();
      this._dirty = true;
    }
    cancelTurn() {
      var t = this.turn; if (!t) return;
      this.removeLeaf(); this.turn = null;
      this._setPlaneMap(this.leftPlane, this.texAt(2 * this.spread));
      this._setPlaneMap(this.rightPlane, this.texAt(2 * this.spread + 1));
      this._dirty = true;
    }
    goNext(fast) {
      if (this.turn) return false;
      if (!this.beginTurn('next', false)) return false;
      this.animateTurn(0, 1, true, fast ? 0.62 : 1.18); return true;
    }
    goPrev(fast) {
      if (this.turn) return false;
      if (!this.beginTurn('prev', false)) return false;
      this.animateTurn(0, 1, true, fast ? 0.62 : 1.18); return true;
    }
    goToSpread(target, fast, done) {
      if (this.pdfMode) return this.pdfGoToSpread(target, fast, done);
      var self = this;
      target = clamp(target, 0, this.spreadCount - 1);
      if (this.turn) { if (done) setTimeout(function () { self.goToSpread(target, fast, done); }, 120); return; }
      if (this.spread === target) { if (done) done(); return; }
      var dir = target > this.spread ? 'next' : 'prev';
      if (!this.beginTurn(dir, false)) { if (done) done(); return; }
      var self2 = this;
      this.turn.anim = { fromP: 0, toP: 1, complete: true, elapsed: 0, duration: fast ? 0.42 : 0.72 };
      var watch = setInterval(function () {
        if (self2.turn && self2.turn.anim && self2.turn.anim._jump === undefined) self2.turn.anim._jump = true;
        if (!self2.turn) { clearInterval(watch); if (self2.spread !== target) self2.goToSpread(target, fast, done); else if (done) done(); }
      }, 60);
    }
    pdfGoToSpread(target, fast, done) {
      var self = this;
      target = clamp(target, 0, this.spreadCount - 1);
      if (this.turn || this._pdfJumping) { if (done) setTimeout(function () { self.pdfGoToSpread(target, fast, done); }, 140); return; }
      if (target === this.spread) { if (done) done(); return; }
      this._pdfJumping = true;
      var ids = [2 * target, 2 * target + 1, 2 * this.spread, 2 * this.spread + 1, 2 * target - 1, 2 * target + 2].map(function (sl) { return self.slotPage(sl); }).filter(function (pi) { return pi >= 0; });
      X.PDFRender.prefetch(ids).then(function () { self._pdfJumping = false; self._performPdfJump(target, fast, done); }, function () { self._pdfJumping = false; self._performPdfJump(target, fast, done); });
    }
    _performPdfJump(target, fast, done) {
      var self = this;
      if (this.turn) { setTimeout(function () { self._performPdfJump(target, fast, done); }, 140); return; }
      var s = this.spread; if (target === s) { if (done) done(); return; }
      var dir = target > s ? 'next' : 'prev';
      if (Math.abs(target - s) > 1) {
        var leaf, tgtL = this.texAt(2 * target), tgtR = this.texAt(2 * target + 1);
        if (dir === 'next') { leaf = this.createLeaf(this.texAt(2 * s + 1), tgtL); this._setPlaneMap(this.rightPlane, tgtR); }
        else { leaf = this.createLeaf(tgtR, this.texAt(2 * s)); this._setPlaneMap(this.leftPlane, tgtL); }
        this.turn = { dir: dir, from: s, to: target, p: 0, manual: false, anim: null, leaf: leaf, done: done };
        this.leaf = leaf; this.book.add(leaf.group); this.applyTurnPose(0); this.hovered = null;
        this.turn.anim = { fromP: 0, toP: 1, complete: true, elapsed: 0, duration: fast ? 0.55 : 1.0 };
        this._dirty = true;
      } else {
        if (!this.beginTurn(dir, false)) { if (done) done(); return; }
        this.turn.done = done;
        this.animateTurn(0, 1, true, fast ? 0.55 : 1.0);
      }
    }

    // ---------- 相机 ----------
    computeFit() {
      var w = this.stageEl.clientWidth || 1, h = this.stageEl.clientHeight || 1;
      var aspect = w / h;
      var fov = aspect < 0.85 ? 44 : (aspect < 1.3 ? 39 : 36);
      this.camera.fov = fov;
      if (this.pdfMode) {
        this.baseR = Math.max(8.6, 3.55 / (Math.tan(fov * Math.PI / 360) * Math.max(0.5, aspect)));
        if (aspect < 0.85) this.baseR = Math.max(this.baseR, 9.6);
      } else {
        this.baseR = Math.max(11.25, 3.62 / (Math.tan(fov * Math.PI / 360) * Math.max(0.36, aspect)));
        if (aspect < 0.85) this.baseR = Math.max(this.baseR, 12.6);
      }
      this.cam.minR = this.baseR * 0.56; this.cam.maxR = this.baseR * 1.7;
    }
    resize() {
      var w = this.stageEl.clientWidth, h = this.stageEl.clientHeight;
      if (!w || !h) return;
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.computeFit();
      this.camera.updateProjectionMatrix();
      this.recalcShift();
      if (this.focusMode) {
        var oldFit = this.focusFitR || this.baseR;
        var ratio = this.cam.tR / oldFit;
        var nf = this.computeFocusFit();
        this.focusFitR = nf;
        this.cam.tR = clamp(nf * ratio, this.cam.minR, this.cam.maxR);
        var cx = GAP / 2 + (W - GAP) / 2;
        var fidx = this.focusPageIndex != null ? this.focusPageIndex : 0;
        this.focusTargetX = (this.pdfMode ? ((fidx + 1) % 2 === 0) : (fidx % 2 === 0)) ? -cx : cx;
      }
      else if (!this.hasUserCamera) { this.cam.r = this.cam.tR = this.baseR; }
      else this.cam.tR = clamp(this.cam.tR, this.cam.minR, this.cam.maxR);
      this._dirty = true;
    }
    setViewShift(x) { this.viewShiftPx = 0; this.viewShiftX = x; this._dirty = true; }
    setViewShiftPx(px) { this.viewShiftPx = px || 0; this.recalcShift(); }
    recalcShift() {
      if (!this.viewShiftPx) { this.viewShiftX = 0; this._dirty = true; return; }
      var w = this.stageEl.clientWidth || 1;
      var worldW = 2 * this.baseR * Math.tan(this.camera.fov * Math.PI / 360) * this.camera.aspect;
      this.viewShiftX = this.viewShiftPx * worldW / w;
      this._dirty = true;
    }
    zoomIn() {
      this.hasUserCamera = true;
      this.cam.tR = clamp(this.cam.tR * 0.72, this.cam.minR, this.cam.maxR);
    }
    zoomOut() {
      this.hasUserCamera = true;
      this.cam.tR = clamp(this.cam.tR * 1.38, this.cam.minR, this.cam.maxR);
    }
    topView() {
      this.hasUserCamera = true;
      this.cam.tTheta = 0; this.cam.tPhi = 0.03;
      this.cam.tR = this.focusMode ? this.focusFitR : this.baseR * 0.86;
    }
    resetView() {
      this.hasUserCamera = false;
      this.focusTarget = null;
      if (this.focusMode) { this.focusSinglePage(this.focusPageIndex, false); return; }
      this.cam.tTheta = 0; this.cam.tPhi = this.pdfMode ? 0.52 : 0.86; this.cam.tR = this.baseR;
    }
    // 按单页实际宽高求舒适视距：窄竖屏铺满宽度，给顶部工具与底部翻页栏留出空白
    computeFocusFit() {
      var w = this.stageEl.clientWidth || 1, h = this.stageEl.clientHeight || 1;
      var aspect = Math.max(0.28, w / h);
      var tanHalf = Math.tan(this.camera.fov * Math.PI / 360);
      var padX = w < 500 ? 1.09 : 1.12, padY = w < 500 ? 1.13 : 1.10;
      var rW = ((W - GAP) * 0.5 * padX) / (tanHalf * aspect);
      var rH = (H * 0.5 * padY) / tanHalf;
      return Math.max(2.6, Math.max(rW, rH));
    }
    focusSinglePage(pageIndex, keepOrientation) {
      var idx = (pageIndex == null) ? (this.focusPageIndex != null ? this.focusPageIndex : 0) : pageIndex;
      this.focusPageIndex = idx;
      this.computeFit();
      var fitR = this.computeFocusFit();
      this.focusFitR = fitR;
      this.hasUserCamera = true;
      var isLeft = this.pdfMode ? ((idx + 1) % 2 === 0) : (idx % 2 === 0);
      var cx = GAP / 2 + (W - GAP) / 2;
      this.focusTargetX = isLeft ? -cx : cx;
      this.focusTargetY = 0.02;
      this.focusPanX = 0; this.focusPanZ = 0;
      this.focusMode = true;
      this.cam.minR = Math.max(1.6, fitR * 0.4);
      this.cam.maxR = Math.max(this.baseR * 1.8, fitR * 2.6);
      if (!keepOrientation) { this.cam.tTheta = 0; this.cam.tPhi = 0.012; }
      this.cam.tR = fitR;
      this._dirty = true;
    }
    clearPageFocus() {
      this.focusMode = false; this.focusTargetX = null; this.focusTargetY = 0.38;
      this.focusPanX = 0; this.focusPanZ = 0;
      this.computeFit();
      this.cam.tTheta = 0; this.cam.tPhi = this.pdfMode ? 0.52 : 0.86; this.cam.tR = this.baseR; this.hasUserCamera = false;
      this._dirty = true;
    }
    panFocus(dxPx, dyPx) {
      if (!this.focusMode) return;
      var h = this.stageEl.clientHeight || 1;
      var scale = (2 * this.cam.tR * Math.tan(this.camera.fov * Math.PI / 360)) / h;
      this.focusPanX = clamp(this.focusPanX - dxPx * scale, -1.25, 1.25);
      this.focusPanZ = clamp(this.focusPanZ + dyPx * scale, -1.7, 1.7);
      this.hasUserCamera = true;
      this._dirty = true;
    }
    updateCamera(dt) {
      var k = 1 - Math.exp(-dt * 9);
      var c = this.cam;
      c.theta = lerp(c.theta, c.tTheta, k); c.phi = lerp(c.phi, c.tPhi, k); c.r = lerp(c.r, c.tR, k);
      // 收敛吸附：指数逼近到阈值内直接对齐目标，避免相机永不停止的“微动渲染”
      if (Math.abs(c.theta - c.tTheta) < 0.0004) c.theta = c.tTheta;
      if (Math.abs(c.phi - c.tPhi) < 0.0004) c.phi = c.tPhi;
      if (Math.abs(c.r - c.tR) < 0.0015) c.r = c.tR;
      var tx = this.focusMode ? ((this.focusTargetX || 0) + (this.focusPanX || 0)) : this.viewShiftX;
      var ty = this.focusMode ? 0.02 : 0.38;
      var tz = this.focusMode ? (this.focusPanZ || 0) : 0.12;
      var target = this._camTarget.set(tx, ty, tz);
      var sp = Math.sin(c.phi);
      this.camera.position.set(target.x + c.r * sp * Math.sin(c.theta), target.y + c.r * Math.cos(c.phi), target.z + c.r * sp * Math.cos(c.theta));
      this.camera.lookAt(target);
    }
    _cameraMoving() {
      var c = this.cam;
      return Math.abs(c.theta - c.tTheta) > 0.0004 || Math.abs(c.phi - c.tPhi) > 0.0004 || Math.abs(c.r - c.tR) > 0.0015;
    }
    // 是否有动画源：选中模型（呼吸/上浮/自转）、装置演示进行中、拖拽模型
    _hasActiveAnim() {
      if (this.selectedModelId) {
        var sel = this.modelInstances[this.selectedModelId];
        if (sel && sel.root.visible) return true;
      }
      for (var k in this.modelInstances) {
        var inst = this.modelInstances[k];
        if (!inst.root.visible) continue;
        if (inst.dragging) return true;
        if (inst.api && inst.api.isOn && inst.api.isOn()) return true;
      }
      return false;
    }
    _pointerActive() {
      if (this.pinch) return true;
      var p = this.pointer;
      return !!(p && (p.kind === 'model' || p.kind === 'page' || p.kind === 'orbit'));
    }
    updateModels(dt) {
      var t = this.time;
      for (var k in this.modelInstances) {
        var inst = this.modelInstances[k];
        if (!inst.root.visible) continue;
        if (inst.model.type === 'molecule' && !inst.dragged && !inst.dragging) inst.pivot.rotation.y += dt * 0.22;
        inst._lift = lerp(inst._lift || 0, inst.active ? 0.14 : 0, Math.min(1, dt * 10));
        inst.pivot.position.y = inst.baseY + inst._lift + Math.sin(t * 1.45 + inst.phase) * 0.022;
        if (inst.api) inst.api.update(dt, t);
        var s = 1 + (inst.active ? Math.sin(t * 3.1 + inst.phase) * 0.035 : 0);
        inst.ring.scale.set(s, s, 1); inst.ring2.scale.set(s, s, 1);
        if (inst.active) { inst.ring.rotation.z += dt * 0.25; inst.glowMat.opacity = 0.34 + Math.sin(t * 2.5 + inst.phase) * 0.08; }
        else inst.glowMat.opacity = inst.model.local ? 0.11 : 0.28;
      }
    }

    // ---------- 射线拾取 ----------
    ndc(clientX, clientY) {
      var r = this.canvas.getBoundingClientRect();
      return { x: ((clientX - r.left) / r.width) * 2 - 1, y: -((clientY - r.top) / r.height) * 2 + 1 };
    }
    pickModel(clientX, clientY) {
      var n = this.ndc(clientX, clientY);
      this.raycaster.setFromCamera(n, this.camera);
      var roots = [];
      for (var k in this.modelInstances) if (this.modelInstances[k].root.visible) roots.push(this.modelInstances[k].root);
      if (!roots.length) return null;
      var hits = this.raycaster.intersectObjects(roots, true);
      for (var i = 0; i < hits.length; i++) {
        var o = hits[i].object;
        if (!isVisibleInTree(o)) continue;
        var id = o.userData.modelId;
        if (id) {
          return {
            modelId: id, object: o, point: hits[i].point,
            componentId: o.userData.componentId || null, isSwitch: !!o.userData.switch, atom: o.userData.atom || null,
            bondLen: o.userData.bondLen || 0
          };
        }
      }
      return null;
    }
    pickPageRaw(clientX, clientY) {
      var n = this.ndc(clientX, clientY);
      this.raycaster.setFromCamera(n, this.camera);
      var hits = this.raycaster.intersectObjects([this.leftPlane, this.rightPlane], false);
      if (!hits.length) return null;
      var h = hits[0];
      if (!h.uv) return null;
      var isLeft = h.object === this.leftPlane;
      // PDF 模式：左页为 2*spread-1、右页为 2*spread（slotPage 统一换算），非 PDF 模式原样返回
      var pageIndex = this.slotPage(this.spread * 2 + (isLeft ? 0 : 1));
      return { pageIndex: pageIndex, uv: { x: h.uv.x, y: h.uv.y }, point: h.point, side: isLeft ? 'L' : 'R' };
    }
    pageInfoFromHit(hit) {
      if (!hit) return null;
      var st = this.pageStates[hit.pageIndex];
      var cx = hit.uv.x * X.PageRenderer.CW, cy = (1 - hit.uv.y) * X.PageRenderer.CH;
      if (st.quizRect && rectHas(st.quizRect, cx, cy)) return { type: 'quiz', pageIndex: hit.pageIndex };
      if (st.figHits) {
        for (var fi = st.figHits.length - 1; fi >= 0; fi--) {
          var fr = st.figHits[fi];
          if (rectHas(fr, cx, cy)) return { type: 'figure', pageIndex: hit.pageIndex, figIndex: fr.fig };
        }
      }
      for (var i = st.hits.length - 1; i >= 0; i--) {
        var r = st.hits[i];
        if (rectHas(r, cx, cy)) return { type: 'keyword', term: r.term, target: r.target, pageIndex: hit.pageIndex };
      }
      if (st.linkHits) {
        for (var li = st.linkHits.length - 1; li >= 0; li--) {
          var lr = st.linkHits[li];
          if (rectHas(lr, cx, cy)) return { type: 'link', targetPage: lr.page, term: '原书交叉引用', pageIndex: hit.pageIndex };
        }
      }
      return { type: 'page', pageIndex: hit.pageIndex };
    }
    inCorner(hit) {
      if (!hit) return null;
      // 书上右下角（右页外缘底部）= 翻下一页；左下角（左页外缘底部）= 翻上一页
      if (hit.side === 'R' && hit.uv.x > 0.86 && hit.uv.y < 0.17) return 'next';
      if (hit.side === 'L' && hit.uv.x < 0.14 && hit.uv.y < 0.17) return 'prev';
      return null;
    }

    // ---------- 指针事件 ----------
    bindEvents() {
      var self = this, c = this.canvas;
      c.style.touchAction = 'none';
      c.addEventListener('pointerdown', function (e) { self.onPointerDown(e); });
      c.addEventListener('pointermove', function (e) { self.onPointerMove(e); });
      c.addEventListener('pointerup', function (e) { self.onPointerUp(e); });
      c.addEventListener('pointercancel', function (e) { self.onPointerCancel(e); });
      c.addEventListener('pointerleave', function () { if (!self.pointer) { self._hoverX = -1e9; self._hoverY = -1e9; self.setHover(null); } });
      c.addEventListener('wheel', function (e) { self.onWheel(e); }, { passive: false });
      c.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    }
    setHover(info) {
      var cur = this.hovered;
      if (cur === info) return;
      if (cur && info && cur.type === info.type && cur.modelId === info.modelId && cur.componentId === info.componentId && cur.atom === info.atom
        && cur.dir === info.dir && cur.pageIndex === info.pageIndex && cur.term === info.term && cur.target === info.target
        && cur.figIndex === info.figIndex && cur.targetPage === info.targetPage) return;
      this.hovered = info;
      this.canvas.style.cursor = !info ? 'grab' : (info.type === 'corner' ? 'ew-resize' : 'pointer');
      if (this.cb.onHover) this.cb.onHover(info);
    }
    _touchDist() {
      var ids = Object.keys(this.touches); if (ids.length < 2) return 10;
      var a = this.touches[ids[0]], b = this.touches[ids[1]];
      return Math.max(8, Math.hypot(a.x - b.x, a.y - b.y));
    }
    _touchMid() {
      var ids = Object.keys(this.touches);
      if (ids.length < 2) { var p = this.touches[ids[0]] || { x: 0, y: 0 }; return { x: p.x, y: p.y }; }
      var a = this.touches[ids[0]], b = this.touches[ids[1]];
      return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    }
    _dispatchPageClick(p) {
      var info = this.pageInfoFromHit(p.pageHit);
      if (!info) return;
      if (info.type === 'quiz') { if (this.cb.onQuizClick) this.cb.onQuizClick(info.pageIndex); }
      else if (info.type === 'keyword') { if (this.cb.onKeywordClick) this.cb.onKeywordClick(info.target, info.pageIndex, info.term); }
      else if (info.type === 'figure') { if (this.cb.onFigureClick) this.cb.onFigureClick(info.pageIndex, info.figIndex); }
      else if (info.type === 'link') { if (this.cb.onLinkClick) this.cb.onLinkClick(info.pageIndex, info.targetPage); }
      else { if (this.cb.onPageClick) this.cb.onPageClick(info.pageIndex); }
    }
    onPointerDown(e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (this.turn) return;
      var self = this;
      try { this.canvas.setPointerCapture(e.pointerId); } catch (err) { }
      if (e.pointerType === 'touch') {
        this.touches[e.pointerId] = { x: e.clientX, y: e.clientY };
        var tc = Object.keys(this.touches).length;
        if (tc === 1) this.afterPinch = false;
        if (tc >= 2) {
          // 双指缩放：中断单指手势与拖拽模型，按双指间距平滑缩放镜头
          if (this.pointer && this.pointer.kind === 'model') { var dm = this.modelInstances[this.pointer.modelId]; if (dm) dm.dragging = false; }
          this.pointer = null;
          this.afterPinch = true;
          var m0 = this._touchMid();
          this.pinch = { d: this._touchDist(), r: this.cam.tR, mx: m0.x, my: m0.y };
          this.setHover(null);
          return;
        }
      }
      if (this.afterPinch) return;
      this.pinch = null;
      var p = { id: e.pointerId, startX: e.clientX, startY: e.clientY, lastX: e.clientX, lastY: e.clientY, moved: false, panned: false, kind: 'orbit' };
      this.pointer = p;
      var mh = this.pickModel(e.clientX, e.clientY);
      if (mh) {
        p.kind = 'model'; p.modelId = mh.modelId; p.hit = mh;
        var inst = this.modelInstances[mh.modelId]; inst.dragging = true; inst.dragged = true;
        this.setHover(null);
        if (this.cb.onModelPress) this.cb.onModelPress(mh.modelId, mh);
        return;
      }
      var ph = this.pickPageRaw(e.clientX, e.clientY);
      if (ph) {
        if (this.focusMode) {
          // 单页阅读态：不触发页角卷曲，改用左右滑动翻页 + 点按热区/双击缩放
          p.kind = 'focusSwipe'; p.pageHit = ph;
          this.setHover(null);
          return;
        }
        var corner = this.inCorner(ph);
        if (corner && this.beginTurn(corner, true)) {
          p.kind = 'page'; p.dir = corner; p.turn = this.turn; p.pageHit = ph;
          this.setHover(null);
          return;
        }
        p.kind = 'orbitOrPage'; p.pageHit = ph;
      }
      this.setHover(null);
    }
    onPointerMove(e) {
      if (e.pointerType === 'touch' && this.touches[e.pointerId]) {
        this.touches[e.pointerId] = { x: e.clientX, y: e.clientY };
      }
      if (this.pinch) {
        var mid = this._touchMid();
        var nd = this._touchDist();
        this.hasUserCamera = true;
        this.cam.tR = clamp(this.pinch.r * (this.pinch.d / nd), this.cam.minR, this.cam.maxR);
        if (this.focusMode) this.panFocus(mid.x - this.pinch.mx, mid.y - this.pinch.my);
        this.pinch.mx = mid.x; this.pinch.my = mid.y;
        return;
      }
      var p = this.pointer;
      if (!p) { this.handleHoverMove(e); return; }
      if (p.id !== e.pointerId) return;
      var dx = e.clientX - p.lastX, dy = e.clientY - p.lastY;
      p.lastX = e.clientX; p.lastY = e.clientY;
      var total = Math.hypot(e.clientX - p.startX, e.clientY - p.startY);
      if (p.kind === 'model') {
        if (total > 4) p.moved = true;
        if (p.moved) {
          var inst = this.modelInstances[p.modelId];
          if (inst) {
            inst.pivot.rotation.y += dx * 0.011;
            var lim = inst.model.type === 'molecule' ? 0.95 : 0.5;
            inst.pivot.rotation.x = clamp(inst.pivot.rotation.x + dy * 0.008, -lim, lim);
          }
        }
        return;
      }
      if (p.kind === 'page') {
        var range = Math.min(window.innerWidth * 0.24, 320);
        var prog = p.dir === 'next' ? (p.startX - e.clientX) / range : (e.clientX - p.startX) / range;
        if (prog > 0.01) p.moved = true;
        if (this.turn && this.turn === p.turn) this.applyTurnPose(clamp(prog, 0, 1));
        return;
      }
      if (p.kind === 'focusSwipe') {
        if (total > 7) p.moved = true;
        // 放大后单指拖动平移书页；未放大时把横向滑动留给翻页手势
        if (p.moved && this.cam.tR < (this.focusFitR || this.baseR) * 0.93) {
          this.panFocus(dx, dy); p.panned = true;
        }
        return;
      }
      if (total > 5 && (p.kind === 'orbit' || p.kind === 'orbitOrPage')) {
        p.moved = true; p.kind = 'orbit';
        this.hasUserCamera = true;
      }
      if (p.kind === 'orbit') {
        this.cam.tTheta -= dx * 0.0062;
        this.cam.tPhi = clamp(this.cam.tPhi - dy * 0.005, 0.035, 1.42);
      }
    }
    onPointerUp(e) {
      if (e.pointerType === 'touch' && this.touches[e.pointerId]) delete this.touches[e.pointerId];
      if (this.pinch) {
        if (Object.keys(this.touches).length < 2) this.pinch = null;
        try { this.canvas.releasePointerCapture(e.pointerId); } catch (err) { }
        return;
      }
      if (this.afterPinch && e.pointerType === 'touch') {
        try { this.canvas.releasePointerCapture(e.pointerId); } catch (err) { }
        return;
      }
      var p = this.pointer; if (!p || p.id !== e.pointerId) return;
      this.pointer = null;
      try { this.canvas.releasePointerCapture(e.pointerId); } catch (err) { }
      if (p.kind === 'model') {
        var inst = this.modelInstances[p.modelId]; if (inst) inst.dragging = false;
        if (!p.moved && this.cb.onModelClick) this.cb.onModelClick(p.modelId, p.hit);
        return;
      }
      if (p.kind === 'page') {
        if (this.turn && this.turn === p.turn) {
          var prog = this.turn.p;
          if (prog > 0.28) this.animateTurn(prog, 1, true, Math.max(0.18, (1 - prog) * 0.95));
          else this.animateTurn(prog, 0, false, Math.max(0.15, prog * 0.9));
        }
        return;
      }
      if (p.kind === 'focusSwipe') {
        var sdx = e.clientX - p.startX, sdy = e.clientY - p.startY;
        var adx = Math.abs(sdx), ady = Math.abs(sdy);
        if (!p.panned && adx >= 42 && adx > ady * 1.15) {
          var dir = sdx < 0 ? 'next' : 'prev';
          if (this.cb.onSwipePage) this.cb.onSwipePage(dir);
          else if (dir === 'next') this.goNext(true); else this.goPrev(true);
          this.lastTap = null;
          return;
        }
        if (p.moved) return;
        var now = performance.now(), lt = this.lastTap;
        var dbl = !!(lt && now - lt.t < 330 && Math.hypot(e.clientX - lt.x, e.clientY - lt.y) < 34);
        this.lastTap = dbl ? null : { t: now, x: e.clientX, y: e.clientY };
        if (dbl && this.focusMode) {
          this.hasUserCamera = true;
          if (this.cam.tR < (this.focusFitR || this.baseR) * 0.94) this.cam.tR = this.focusFitR;
          else this.cam.tR = Math.max(this.cam.minR, (this.focusFitR || this.baseR) * 0.62);
          return;
        }
        if (p.pageHit) this._dispatchPageClick(p);
        return;
      }
      if (p.kind === 'orbitOrPage' && !p.moved && p.pageHit) {
        this._dispatchPageClick(p);
      }
    }
    onPointerCancel(e) {
      if (e.pointerType === 'touch' && this.touches[e.pointerId]) delete this.touches[e.pointerId];
      if (this.pinch) { if (Object.keys(this.touches).length < 2) this.pinch = null; return; }
      var p = this.pointer; if (!p || p.id !== e.pointerId) return;
      this.pointer = null;
      if (p.kind === 'model') { var inst = this.modelInstances[p.modelId]; if (inst) inst.dragging = false; }
      if (p.kind === 'page' && this.turn && this.turn === p.turn) this.animateTurn(this.turn.p, 0, false, 0.25);
    }
    handleHoverMove(e) {
      // 节流：pointermove 可能 100+Hz，合并到每帧最多一次射线拾取（原先是每次事件都对全部可见模型树 + 书页做 raycast）
      this._hoverX = e.clientX; this._hoverY = e.clientY;
      if (this._hoverRaf) return;
      var self = this;
      this._hoverRaf = requestAnimationFrame(function () {
        self._hoverRaf = 0;
        if (self.pointer || self.turn || self.pinch || self.paused) return;
        self._processHover();
      });
    }
    _processHover() {
      var mh = this.pickModel(this._hoverX, this._hoverY);
      if (mh) { this.setHover({ type: 'model', modelId: mh.modelId, componentId: mh.componentId, atom: mh.atom }); return; }
      var ph = this.pickPageRaw(this._hoverX, this._hoverY);
      if (!ph) { this.setHover(null); return; }
      var corner = this.focusMode ? null : this.inCorner(ph);
      if (corner) { this.setHover({ type: 'corner', dir: corner, pageIndex: ph.pageIndex }); return; }
      var info = this.pageInfoFromHit(ph);
      if (info && (info.type === 'keyword' || info.type === 'quiz' || info.type === 'figure' || info.type === 'link')) this.setHover(info);
      else this.setHover(null);
    }
    onWheel(e) {
      e.preventDefault();
      if (this.turn) return;
      this._dirty = true;
      var mh = this.pickModel(e.clientX, e.clientY);
      if (mh) {
        var inst = this.modelInstances[mh.modelId];
        if (inst) {
          var f = e.deltaY > 0 ? 0.92 : 1.085;
          inst.zoom = clamp(inst.zoom * f, 0.62, 1.75);
          inst.pivot.scale.setScalar(inst.baseScale * inst.zoom);
          return;
        }
      }
      this.hasUserCamera = true;
      var cf = e.deltaY > 0 ? 1.075 : 0.93;
      this.cam.tR = clamp(this.cam.tR * cf, this.cam.minR, this.cam.maxR);
    }

    // ---------- 主循环 ----------
    setPaused(p) {
      this.paused = !!p;
      if (!this.paused) { this.lastT = performance.now(); this._dirty = true; }
    }
    animate(now) {
      this.raf = requestAnimationFrame(this._animate);
      if (this.paused || this._docHidden || !this._visible) { this.lastT = now; return; }
      var rawDt = Math.max(0.001, (now - this.lastT) / 1000);
      var dt = Math.min(0.05, rawDt);
      this.lastT = now;

      // 按需渲染（核心修复）：
      // - 翻页 / 拖拽 / 相机移动 / 显式变更 → 全速渲染
      // - 选中模型呼吸 / 装置演示：high 全速、mid 30fps、low 静止（交互时仍全速）
      // - 其余空闲：high 24fps、mid 12fps 维持非选中模型的悬浮自转；low 档完全静止
      // 原先无论是否有变化都每帧 render + 重算 2048² 阴影，集显/手机持续满载发烫甚至卡死
      var fullSpeed = !!this.turn || this._pointerActive() || this._cameraMoving() || this._dirty;
      if (!fullSpeed) {
        var gap;
        if (this._hasActiveAnim()) gap = this.lowPower ? Infinity : (this.midPower ? 33 : 0);
        else gap = this.lowPower ? Infinity : (this.midPower ? 83 : 42);
        if (gap === Infinity) return;
        if (gap > 0 && now - this._lastRender < gap) return;
      }
      this.time += dt;
      this.updateTurn(Math.min(0.32, rawDt));
      this.updateModels(dt);
      this.updateCamera(dt);
      if (this.highlight) this.updateHighlightBox();
      if (this.renderer.shadowMap.enabled) this.renderer.shadowMap.needsUpdate = true;
      this.renderer.render(this.scene, this.camera);
      this._dirty = false;
      this._lastRender = now;
    }
  }

  BookStage.W = W; BookStage.H = H; BookStage.TOP_Y = TOP_Y;
  X.BookStage = BookStage;
})(window);


/* ===== src/egg.js ===== */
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


/* ===== src/search-normalize.js ===== */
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


/* ===== src/concept-bank.js ===== */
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


/* ===== src/study-plan.js ===== */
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


/* ===== src/progress-merge.js ===== */
/* ============================================================
 * 学补 · 学习进度 v3 纯逻辑（P1-04 进度可靠 / 可合并 / 可迁移）
 * ------------------------------------------------------------
 * 状态结构（schemaVersion: 3，向下兼容 v2 的 correct/attempts 与 v1 的 correct）：
 * {
 *   schemaVersion: 3, revision: <int>, updatedAt: <ms>,
 *   correct: { qid: true }, attempts: { qid: {...} },            // 旧版热身（契约不变）
 *   conceptAttempts: { cqid: { count, lastCorrect, lastAt, firstCorrectAt, lastCorrectAt, lastGiven } },
 *   conceptMastery: { cid: { correct, attempts, firstCorrectAt, lastCorrectAt, lastAt, lastCorrect, transferPassed, mastered, masteredAt } },
 *   reviews: { cid: { box, dueAt, lapses, intervalDays, updatedAt } },
 *   history: [ { cid, qid, correct, at, level, mode } ],         // 保留最近 500 条
 *   reading: { page, updatedAt },
 *   tombstones: { resetAt: <ms> }                                // 重置 = 写入墓碑，防止旧端把进度「复活」
 * }
 * 合并语义：按 itemId / conceptId 合并，取较新尝试（lastAt）；reading 取 updatedAt 较新者；
 * 早于墓碑 resetAt 的记录一律作废；结果与输入顺序无关（commutative）。
 * UMD：Node 下可直接 require 做单元测试；浏览器挂 Xuebu.ProgressStore。
 * ============================================================ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.Xuebu = root.Xuebu || {}; root.Xuebu.ProgressStore = factory(); }
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  var SCHEMA = 3;
  var MASTER_INTERVAL_MS = 24 * 60 * 60 * 1000; // 「间隔后再答对」= 距首次答对 ≥ 24h
  var HISTORY_MAX = 500;
  var ID_RE = /^[A-Za-z0-9_:\-]{1,80}$/;
  var MAX_KEYS = 6000;

  function isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
  function num(v, d) { v = Number(v); return isFinite(v) ? v : (d || 0); }
  function nz(v) { v = Number(v); return isFinite(v) && v > 0 ? v : 0; }
  function idOk(k) { return typeof k === 'string' && ID_RE.test(k); }
  function clone(o) { try { return JSON.parse(JSON.stringify(o)); } catch (e) { return {}; } }

  // 把任意版本（v1 只有 correct / v2 / v3）归一化成完整 v3 结构（不修改入参）
  function normalize(raw) {
    raw = isObj(raw) ? raw : {};
    var out = {
      schemaVersion: SCHEMA, revision: Math.max(0, Math.floor(num(raw.revision, 0))), updatedAt: nz(raw.updatedAt),
      correct: {}, attempts: {}, conceptAttempts: {}, conceptMastery: {}, reviews: {}, history: [],
      reading: { page: -1, updatedAt: 0 }, tombstones: { resetAt: 0 }
    };
    if (isObj(raw.tombstones)) out.tombstones.resetAt = Math.max(0, num(raw.tombstones.resetAt, 0));
    var resetAt = out.tombstones.resetAt;

    // v1 / v2 / v3：correct + attempts（attempts 是更完整的事实来源，correct 只作 v1 补充）
    if (isObj(raw.attempts)) {
      for (var k2 in raw.attempts) {
        if (!Object.prototype.hasOwnProperty.call(raw.attempts, k2) || !idOk(k2) || !isObj(raw.attempts[k2])) continue;
        var a2 = normWarmAttempt(raw.attempts[k2]);
        if (a2.lastAt < resetAt && resetAt) continue;
        out.attempts[k2] = a2; if (a2.lastCorrect) out.correct[k2] = true;
      }
    }
    if (isObj(raw.correct)) {
      for (var k in raw.correct) {
        if (!Object.prototype.hasOwnProperty.call(raw.correct, k) || !idOk(k) || !raw.correct[k]) continue;
        if (out.attempts[k]) { if (out.attempts[k].lastCorrect) out.correct[k] = true; continue; }
        // v1 只有 correct 布尔：视为历史上答对一次（无时间戳；墓碑存在时丢弃，防复活）
        if (!resetAt) { out.correct[k] = true; out.attempts[k] = { count: 1, lastCorrect: true, lastAt: 0, firstCorrectAt: 0, lastCorrectAt: 0 }; }
      }
    }

    // 概念题作答记录
    if (isObj(raw.conceptAttempts)) {
      for (var cq in raw.conceptAttempts) {
        if (!Object.prototype.hasOwnProperty.call(raw.conceptAttempts, cq) || !idOk(cq) || !isObj(raw.conceptAttempts[cq])) continue;
        var ca = normConceptAttempt(raw.conceptAttempts[cq]);
        if (ca.lastAt < resetAt) continue;
        out.conceptAttempts[cq] = ca;
      }
    }
    // 概念掌握（合并/单端都走同一套 recalc）
    if (isObj(raw.conceptMastery)) {
      for (var cid in raw.conceptMastery) {
        if (!Object.prototype.hasOwnProperty.call(raw.conceptMastery, cid) || !idOk(cid) || !isObj(raw.conceptMastery[cid])) continue;
        var cm = normalizeMastery(raw.conceptMastery[cid]);
        if (cm.lastAt < resetAt) continue;
        out.conceptMastery[cid] = recalcMastery(cm);
      }
    }
    // 间隔复习
    if (isObj(raw.reviews)) {
      for (var rid in raw.reviews) {
        if (!Object.prototype.hasOwnProperty.call(raw.reviews, rid) || !idOk(rid) || !isObj(raw.reviews[rid])) continue;
        var rv = normReview(raw.reviews[rid]);
        if (rv.updatedAt < resetAt) continue;
        out.reviews[rid] = rv;
      }
    }
    // 历史
    if (Array.isArray(raw.history)) {
      var seen = {};
      for (var hi = 0; hi < raw.history.length; hi++) {
        var h = raw.history[hi];
        if (!isObj(h) || !idOk(h.cid || '') || !idOk(h.qid || '')) continue;
        var hat = nz(h.at); if (!hat || hat < resetAt) continue;
        var hkey = h.cid + '|' + h.qid + '|' + hat;
        if (seen[hkey]) continue; seen[hkey] = 1;
        out.history.push({ cid: String(h.cid), qid: String(h.qid), correct: !!h.correct, at: hat, level: String(h.level || ''), mode: String(h.mode || 'quiz') });
      }
      out.history.sort(function (a, b) { return b.at - a.at; });
      if (out.history.length > HISTORY_MAX) out.history = out.history.slice(0, HISTORY_MAX);
    }
    if (isObj(raw.reading) && nz(raw.reading.updatedAt) >= resetAt) {
      out.reading = { page: Math.max(-1, Math.floor(num(raw.reading.page, -1))), updatedAt: nz(raw.reading.updatedAt) };
    }
    return out;
  }

  function normWarmAttempt(a) {
    var out = {
      count: Math.max(0, Math.floor(num(a.count, 0))),
      lastCorrect: !!a.lastCorrect,
      lastAt: nz(a.lastAt),
      firstCorrectAt: nz(a.firstCorrectAt),
      lastCorrectAt: nz(a.lastCorrectAt)
    };
    if (a.lastGiven != null) {
      if (typeof a.lastGiven === 'string' || typeof a.lastGiven === 'number' || typeof a.lastGiven === 'boolean') out.lastGiven = typeof a.lastGiven === 'string' ? a.lastGiven.slice(0, 80) : a.lastGiven;
    }
    return out;
  }
  function normConceptAttempt(a) {
    var out = {
      count: Math.max(0, Math.floor(num(a.count, 0))),
      lastCorrect: !!a.lastCorrect,
      lastAt: nz(a.lastAt),
      firstCorrectAt: nz(a.firstCorrectAt),
      lastCorrectAt: nz(a.lastCorrectAt)
    };
    if (a.lastGiven != null) out.lastGiven = String(a.lastGiven).slice(0, 80);
    return out;
  }
  function normalizeMastery(m) {
    return {
      correct: !!m.correct, attempts: Math.max(0, Math.floor(num(m.attempts, 0))),
      firstCorrectAt: nz(m.firstCorrectAt), lastCorrectAt: nz(m.lastCorrectAt), lastAt: nz(m.lastAt),
      lastCorrect: !!m.lastCorrect, transferPassed: !!m.transferPassed,
      mastered: !!m.mastered, masteredAt: nz(m.masteredAt)
    };
  }
  // 掌握判定：最近一次作答必须正确；且（在新情境应用层正确迁移过）或（首次答对与最近答对间隔 ≥ 24h）
  function recalcMastery(m) {
    m.correct = !!m.lastCorrect;
    var intervalOk = m.lastCorrect && m.firstCorrectAt > 0 && (m.lastCorrectAt - m.firstCorrectAt) >= MASTER_INTERVAL_MS;
    m.mastered = !!(m.lastCorrect && (m.transferPassed || intervalOk));
    if (m.mastered && !m.masteredAt) m.masteredAt = m.lastCorrectAt || m.lastAt || 0;
    if (!m.mastered) m.masteredAt = 0;
    return m;
  }
  function normReview(r) {
    return {
      box: Math.max(0, Math.min(4, Math.floor(num(r.box, 0)))),
      dueAt: nz(r.dueAt), lapses: Math.max(0, Math.floor(num(r.lapses, 0))),
      intervalDays: Math.max(0, num(r.intervalDays, 0)), updatedAt: nz(r.updatedAt)
    };
  }

  // 合并两个尝试记录：按 lastAt 取较新者，count 取 max（幂等：同一记录重复合并不膨胀），firstCorrectAt 取最早，lastCorrectAt 取最大
  function mergeWarm(a, b) {
    if (!a) return b; if (!b) return a;
    var newer = (b.lastAt > a.lastAt) ? b : a;
    var out = normWarmAttempt(newer);
    out.count = Math.max(a.count || 0, b.count || 0);
    var fcs = [a.firstCorrectAt, b.firstCorrectAt].filter(function (x) { return x > 0; });
    out.firstCorrectAt = fcs.length ? Math.min.apply(null, fcs) : 0;
    out.lastCorrectAt = Math.max(a.lastCorrectAt || 0, b.lastCorrectAt || 0);
    return out;
  }
  function mergeConceptAttempt(a, b) {
    if (!a) return b; if (!b) return a;
    var newer = (b.lastAt > a.lastAt) ? b : a;
    var out = normConceptAttempt(newer);
    out.count = Math.max(a.count || 0, b.count || 0);
    var fcs = [a.firstCorrectAt, b.firstCorrectAt].filter(function (x) { return x > 0; });
    out.firstCorrectAt = fcs.length ? Math.min.apply(null, fcs) : 0;
    out.lastCorrectAt = Math.max(a.lastCorrectAt || 0, b.lastCorrectAt || 0);
    return out;
  }
  function mergeMastery(a, b) {
    if (!a) return b; if (!b) return a;
    var newer = (b.lastAt > a.lastAt) ? b : a;
    var out = normalizeMastery(newer);
    out.attempts = Math.max(a.attempts || 0, b.attempts || 0);
    var fcs = [a.firstCorrectAt, b.firstCorrectAt].filter(function (x) { return x > 0; });
    out.firstCorrectAt = fcs.length ? Math.min.apply(null, fcs) : 0;
    out.lastCorrectAt = Math.max(a.lastCorrectAt || 0, b.lastCorrectAt || 0);
    out.transferPassed = !!(a.transferPassed || b.transferPassed);
    return recalcMastery(out);
  }

  // 合并：确定性的、顺序无关的按条目合并
  function merge(a, b) {
    var A = normalize(a), B = normalize(b);
    var out = {
      schemaVersion: SCHEMA, revision: Math.max(A.revision, B.revision) + 1,
      updatedAt: Math.max(A.updatedAt, B.updatedAt),
      correct: {}, attempts: {}, conceptAttempts: {}, conceptMastery: {}, reviews: {}, history: [],
      reading: { page: -1, updatedAt: 0 }, tombstones: { resetAt: Math.max(A.tombstones.resetAt, B.tombstones.resetAt) }
    };
    if (out.updatedAt < out.tombstones.resetAt) out.updatedAt = out.tombstones.resetAt;
    var resetAt = out.tombstones.resetAt;

    var k;
    for (k in A.attempts) out.attempts[k] = A.attempts[k];
    for (k in B.attempts) {
      if (A.attempts[k]) out.attempts[k] = mergeWarm(A.attempts[k], B.attempts[k]);
      else out.attempts[k] = B.attempts[k];
    }
    for (k in out.attempts) { if ((out.attempts[k].lastAt || 0) < resetAt) delete out.attempts[k]; else if (out.attempts[k].lastCorrect) out.correct[k] = true; }

    for (k in A.conceptAttempts) out.conceptAttempts[k] = A.conceptAttempts[k];
    for (k in B.conceptAttempts) out.conceptAttempts[k] = A.conceptAttempts[k] ? mergeConceptAttempt(A.conceptAttempts[k], B.conceptAttempts[k]) : B.conceptAttempts[k];
    for (k in out.conceptAttempts) { if ((out.conceptAttempts[k].lastAt || 0) < resetAt) delete out.conceptAttempts[k]; }

    for (k in A.conceptMastery) out.conceptMastery[k] = A.conceptMastery[k];
    for (k in B.conceptMastery) out.conceptMastery[k] = A.conceptMastery[k] ? mergeMastery(A.conceptMastery[k], B.conceptMastery[k]) : B.conceptMastery[k];
    for (k in out.conceptMastery) { if ((out.conceptMastery[k].lastAt || 0) < resetAt) delete out.conceptMastery[k]; }

    // 复习：取 updatedAt 较新一端；相同时取盒子等级高的一端；都相等取 lapses 较小者（更稳定）——确定性
    var rkeys = {};
    for (k in A.reviews) rkeys[k] = 1; for (k in B.reviews) rkeys[k] = 1;
    for (k in rkeys) {
      var ra = A.reviews[k], rb = B.reviews[k], pick;
      if (!ra) pick = rb; else if (!rb) pick = ra;
      else if (ra.updatedAt !== rb.updatedAt) pick = ra.updatedAt > rb.updatedAt ? ra : rb;
      else if (ra.box !== rb.box) pick = ra.box > rb.box ? ra : rb;
      else pick = (ra.lapses <= rb.lapses) ? ra : rb;
      if (pick.updatedAt >= resetAt) out.reviews[k] = pick;
    }

    // 历史去重合并
    var seen = {}, merged = [];
    A.history.concat(B.history).forEach(function (h) { var key = h.cid + '|' + h.qid + '|' + h.at; if (!seen[key]) { seen[key] = 1; merged.push(h); } });
    merged.sort(function (x, y) { return y.at - x.at; });
    out.history = merged.slice(0, HISTORY_MAX);

    // 阅读位置：取 updatedAt 较新者
    out.reading = (A.reading.updatedAt >= B.reading.updatedAt) ? A.reading : B.reading;
    if (out.reading.updatedAt < resetAt) out.reading = { page: -1, updatedAt: 0 };
    return out;
  }

  // 导出 / 导入（带格式信封与数据清洗，防大对象与注入）
  function exportText(state) {
    var s = normalize(state);
    return JSON.stringify({ format: 'xuebu-progress', exportedAt: new Date().toISOString(), data: s }, null, 0);
  }
  function parseImported(text) {
    if (typeof text !== 'string' || text.length > 2 * 1024 * 1024) throw new Error('进度文件过大或格式无效');
    var obj;
    try { obj = JSON.parse(text); } catch (e) { throw new Error('不是有效的 JSON 进度文件'); }
    var data = isObj(obj) ? (obj.format === 'xuebu-progress' ? obj.data : obj) : null;
    if (!isObj(data)) throw new Error('进度文件缺少 data 字段');
    if (data.schemaVersion != null && Number(data.schemaVersion) > SCHEMA) throw new Error('进度文件来自更新的版本（schemaVersion=' + data.schemaVersion + '）');
    return sanitizeForImport(data);
  }
  // 清洗：丢弃非法键/值，限制数量
  function sanitizeForImport(data) {
    var out = normalize(isObj(data) ? data : {});
    var keys = Object.keys(out.attempts); for (var i = keys.length - 1; i >= MAX_KEYS; i--) { delete out.attempts[keys[i]]; delete out.correct[keys[i]]; }
    var ckeys = Object.keys(out.conceptAttempts); if (ckeys.length > MAX_KEYS) { ckeys.slice(MAX_KEYS).forEach(function (k) { delete out.conceptAttempts[k]; }); }
    var mkeys = Object.keys(out.conceptMastery); if (mkeys.length > 2000) { mkeys.slice(2000).forEach(function (k) { delete out.conceptMastery[k]; }); }
    var rkeys = Object.keys(out.reviews); if (rkeys.length > 2000) { rkeys.slice(2000).forEach(function (k) { delete out.reviews[k]; }); }
    return out;
  }

  return {
    SCHEMA: SCHEMA, MASTER_INTERVAL_MS: MASTER_INTERVAL_MS, HISTORY_MAX: HISTORY_MAX,
    normalize: normalize, merge: merge, recalcMastery: recalcMastery, mergeWarm: mergeWarm,
    mergeConceptAttempt: mergeConceptAttempt, mergeMastery: mergeMastery,
    exportText: exportText, parseImported: parseImported, sanitizeForImport: sanitizeForImport, clone: clone, isObj: isObj
  };
});


/* ===== src/bridge-protocol.js ===== */
/* ============================================================
 * 学补 · 宿主桥接协议纯逻辑（v2 增量 / v1 兼容）
 * ------------------------------------------------------------
 * v2 信封（宿主 ↔ 书）：
 *   宿主 → 书：{ source:'xuebu', v:2, type, requestId, revision?, payload }
 *   书 → 宿主：{ source:'organic-book', v:2, type:'book:ack', requestId, ok, error?, revision, payload? }
 * 规则：
 *  - requestId 必填（1–64 位 [A-Za-z0-9_\-:.])；重复 requestId 幂等：直接重放首次 ack，不重复执行；
 *  - schema 校验：qid 白名单正则、数量上限、revision 为非负整数；
 *  - 过期 revision（payload.revision < 当前 revision）→ ok:false, error:'stale_revision'；
 *  - origin 白名单：显式 origin 精确匹配；来源窗口必须是 parent；详见 bridge.js；
 *  - 超时：书端 request() 一次重试后 reject，调用方可降级到 v1 广播。
 * 纯函数模块，Node 下可 require 做单元测试。
 * ============================================================ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.Xuebu = root.Xuebu || {}; root.Xuebu.BridgeProtocol = factory(); }
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  var V2 = 2;
  var QID_RE = /^[A-Za-z0-9_:\-]{1,80}$/;
  var REQID_RE = /^[A-Za-z0-9_\-:.]{1,64}$/;
  var ORIGIN_RE = /^https?:\/\/[A-Za-z0-9.\-]+(?::\d{1,5})?$/;
  var MAX_KEYS = 6000;
  var MAX_PAYLOAD_BYTES = 512 * 1024;
  var MAX_REQUEST_IDS = 200;

  function isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
  function isId(s) { return typeof s === 'string' && QID_RE.test(s); }
  function isReqId(s) { return typeof s === 'string' && REQID_RE.test(s); }
  function isRevision(v) { return typeof v === 'number' && isFinite(v) && v >= 0 && Math.floor(v) === v; }
  function isOrigin(s) { return typeof s === 'string' && ORIGIN_RE.test(s); }

  // 清洗 v1 的 correct 字典：仅保留合法键且值为真，越界截断；返回 { map, dropped }
  function sanitizeCorrectMap(input) {
    var map = {}, dropped = 0, n = 0;
    if (!isObj(input)) return { map: map, dropped: 0, invalid: true };
    for (var k in input) {
      if (!Object.prototype.hasOwnProperty.call(input, k)) continue;
      if (n >= MAX_KEYS) { dropped++; continue; }
      if (!isId(k)) { dropped++; continue; }
      var v = input[k];
      if (v === true || v === 1 || v === 'true' || v === '1') { map[k] = true; n++; }
      else if (v === false || v === 0 || v === null || v === undefined) { /* false 不写入，也不算非法 */ }
      else dropped++;
    }
    return { map: map, dropped: dropped, invalid: false };
  }

  // 校验 v2 入站消息信封。返回 { ok, v2, error?, requestId? }
  function validateEnvelope(data) {
    if (!isObj(data)) return { ok: false, error: 'bad_message' };
    if (data.source !== 'xuebu') return { ok: false, error: 'bad_source' };
    if (typeof data.type !== 'string' || !data.type) return { ok: false, error: 'bad_type' };
    var v = (data.v === V2 || data.protocol === V2 || data.requestId) ? 2 : 1;
    if (v === 2) {
      if (!isReqId(data.requestId)) return { ok: false, v2: true, error: 'bad_request_id' };
      if (data.revision != null && !isRevision(data.revision)) return { ok: false, v2: true, requestId: data.requestId, error: 'bad_revision' };
      return { ok: true, v2: true, type: data.type, requestId: data.requestId, revision: data.revision == null ? null : data.revision };
    }
    return { ok: true, v2: false, type: data.type };
  }

  // 简单 LRU 幂等缓存：requestId → 首次 ack（对象）
  function IdempotencyCache(max) {
    this.max = max || MAX_REQUEST_IDS;
    this.map = {};
    this.order = [];
  }
  IdempotencyCache.prototype.get = function (id) { return Object.prototype.hasOwnProperty.call(this.map, id) ? this.map[id] : null; };
  IdempotencyCache.prototype.put = function (id, ack) {
    if (!id) return;
    if (!Object.prototype.hasOwnProperty.call(this.map, id)) this.order.push(id);
    this.map[id] = ack;
    while (this.order.length > this.max) { var old = this.order.shift(); delete this.map[old]; }
  };
  IdempotencyCache.prototype.size = function () { return this.order.length; };

  // 校验进度写入 payload：支持 v2 的 payload.progress（完整状态对象，交给 ProgressStore）或 payload.correct（v1 字典）
  function validateProgressPayload(payload) {
    if (!isObj(payload)) return { ok: false, error: 'bad_payload' };
    var out = { ok: true };
    if (payload.correct !== undefined) {
      var sc = sanitizeCorrectMap(payload.correct);
      if (sc.invalid) return { ok: false, error: 'bad_correct' };
      if (sc.dropped > 0 && Object.keys(sc.map).length === 0 && Object.keys(payload.correct).length > 0) return { ok: false, error: 'invalid_qid' };
      out.correct = sc.map; out.dropped = sc.dropped;
    }
    if (payload.progress !== undefined) {
      if (!isObj(payload.progress)) return { ok: false, error: 'bad_progress' };
      var s;
      try { s = JSON.stringify(payload.progress); } catch (e) { return { ok: false, error: 'bad_progress' }; }
      if (s.length > MAX_PAYLOAD_BYTES) return { ok: false, error: 'payload_too_large' };
      out.progress = payload.progress;
    }
    if (out.correct === undefined && out.progress === undefined) return { ok: false, error: 'empty_payload' };
    out.merge = payload.merge !== false;
    return out;
  }

  // 校验 goto payload
  function validateGotoPayload(payload, totalPages, spreadCount) {
    if (!isObj(payload)) return { ok: false, error: 'bad_payload' };
    if (payload.page != null) {
      var pg = Number(payload.page);
      if (!isFinite(pg) || Math.floor(pg) !== pg || pg < 0 || pg >= totalPages) return { ok: false, error: 'invalid_page' };
      return { ok: true, page: pg };
    }
    var raw = payload.spread;
    var t = -1;
    if (typeof raw === 'number' && isFinite(raw)) t = Math.floor(raw);
    else if (typeof raw === 'string') { var m = /^pdf-(\d+)$/i.exec(raw) || /^(\d+)$/.exec(raw); if (m) t = parseInt(m[1], 10); }
    if (t < 0 || t >= spreadCount) return { ok: false, error: 'invalid_spread' };
    return { ok: true, spread: t };
  }

  // 校验 revision：payload.revision < current 且不是强制 → stale
  function checkRevision(incoming, current) {
    if (incoming == null) return { stale: false };
    if (!isRevision(incoming)) return { stale: false, invalid: true };
    var cur = Number(current) || 0;
    return { stale: incoming < cur };
  }

  function makeAck(requestId, ok, extra) {
    var a = { source: 'organic-book', v: V2, type: 'book:ack', requestId: requestId, ok: !!ok };
    if (extra) for (var k in extra) if (Object.prototype.hasOwnProperty.call(extra, k)) a[k] = extra[k];
    return a;
  }

  // 解析白名单（逗号分隔的 origin 列表）→ 合法 origin 数组
  function parseOrigins(csv) {
    if (!csv || typeof csv !== 'string') return [];
    var out = [];
    csv.split(',').forEach(function (s) { s = s.trim().replace(/\/$/, ''); if (isOrigin(s) && out.indexOf(s) < 0) out.push(s); });
    return out;
  }
  function originMatches(origin, list) {
    if (!isOrigin(origin)) return false;
    for (var i = 0; i < list.length; i++) if (list[i] === origin) return true;
    return false;
  }

  return {
    V2: V2, QID_RE: QID_RE, REQID_RE: REQID_RE, ORIGIN_RE: ORIGIN_RE, MAX_PAYLOAD_BYTES: MAX_PAYLOAD_BYTES,
    isObj: isObj, isId: isId, isReqId: isReqId, isRevision: isRevision, isOrigin: isOrigin,
    sanitizeCorrectMap: sanitizeCorrectMap, validateEnvelope: validateEnvelope, IdempotencyCache: IdempotencyCache,
    validateProgressPayload: validateProgressPayload, validateGotoPayload: validateGotoPayload,
    checkRevision: checkRevision, makeAck: makeAck, parseOrigins: parseOrigins, originMatches: originMatches
  };
});


/* ===== src/pdf-range.js ===== */
/* ============================================================
 * 学补 · PDF 分片 Range 传输层（P1-03 首屏渐进加载）
 * ------------------------------------------------------------
 * 在线版把 26.59 MiB 的 PDF 切成若干同源分片（每片 < 25 MiB Pages 上限）。
 * 本模块把分片拼成一个「虚拟连续文件」，按字节区间向服务器发 HTTP Range
 * 请求，供 PDF.js 的 PDFDataRangeTransport 渐进读取：首屏只拉 xref 与
 * 首页所需的几十 KB~MB 字节，不再先下完 26.59 MiB 才开始渲染。
 *
 * 兼容：
 *  - 服务器支持 Range（206）→ 按需局部拉取，片段缓存在内存避免重复请求；
 *  - 服务器忽略 Range（200 整片）→ 自动缓存整片并切片；
 *  - 离线单文件 / 旧构建没有 __PDF_PARTS_INFO__ → 不走本模块（pdfbook.js 回退全量）。
 * Node 下可 require 做纯单元测试（注入 fetchImpl）。
 * ============================================================ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.Xuebu = root.Xuebu || {}; root.Xuebu.PDFRangeLoader = factory(); }
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  var DEFAULT_CHUNK = 64 * 1024;

  function RangeLoader(opts) {
    opts = opts || {};
    var raw = opts.parts || [];
    this.parts = [];
    for (var i = 0; i < raw.length; i++) {
      var p = raw[i] || {};
      var url = p.url || p.u || p.name || '';
      var bytes = Number(p.bytes != null ? p.bytes : p.b);
      var offset = Number(p.offset != null ? p.offset : p.o);
      if (!url || !(bytes > 0) || !isFinite(offset) || offset < 0) continue;
      this.parts.push({ index: this.parts.length, url: String(url), bytes: bytes, offset: offset });
    }
    // 分片必须首尾相接才能组成一个连续虚拟文件
    this.parts.sort(function (a, b) { return a.offset - b.offset; });
    for (var k = 0; k < this.parts.length; k++) {
      if (this.parts[k].offset !== (k ? this.parts[k - 1].offset + this.parts[k - 1].bytes : 0)) {
        this.parts = [];
        break;
      }
      this.parts[k].index = k;
    }
    this.total = 0;
    for (var n = 0; n < this.parts.length; n++) this.total += this.parts[n].bytes;
    this.fetchImpl = opts.fetchImpl || (typeof fetch === 'function' ? function (u, o) { return fetch(u, o); } : null);
    this.onStat = opts.onStat || null;
    this.fetched = {};   // 整片（Uint8Array）—— 200 回退或 preloadAll 后
    this.pieces = {};    // 局部片段 [{start,end,data}]
    this.inflight = {};
    this.stats = { netBytes: 0, rangeRequests: 0, fullDownloads: 0, cacheHits: 0, requests: 0, errors: 0, preloads: 0 };
    this._report();
  }

  RangeLoader.prototype._report = function () {
    if (this.onStat) { try { this.onStat(this.stats); } catch (e) { } }
  };

  // 在已取回的局部片段里找覆盖 [from, to) 的连续数据
  function findCover(list, from, to) {
    if (!list || !list.length) return null;
    var cover = [], i;
    for (i = 0; i < list.length; i++) cover.push([list[i].start, list[i].end]);
    cover.sort(function (a, b) { return a[0] - b[0]; });
    var cur = from, ok = false;
    for (i = 0; i < cover.length; i++) {
      if (cover[i][1] <= cur) continue;
      if (cover[i][0] > cur) break;
      if (cover[i][1] >= to) { ok = true; break; }
      cur = cover[i][1];
    }
    if (!ok) return null;
    var out = new Uint8Array(to - from), pos = from;
    while (pos < to) {
      var found = null;
      for (var j = 0; j < list.length; j++) { if (list[j].start <= pos && list[j].end > pos) { found = list[j]; break; } }
      if (!found) return null;
      var take = Math.min(found.end, to) - pos;
      out.set(found.data.subarray(pos - found.start, pos - found.start + take), pos - from);
      pos += take;
    }
    return out;
  }

  // 取单个分片内的 [from, to)（局部坐标）
  RangeLoader.prototype._fetchSlice = function (part, from, to) {
    var self = this;
    if (this.fetched[part.index]) { this.stats.cacheHits++; return Promise.resolve(this.fetched[part.index].subarray(from, to)); }
    var hit = findCover(this.pieces[part.index], from, to);
    if (hit) { this.stats.cacheHits++; return Promise.resolve(hit); }
    var key = part.index + ':' + from + '-' + to;
    if (this.inflight[key]) return this.inflight[key];
    if (!this.fetchImpl) return Promise.reject(new Error('fetch 不可用'));
    var maxTries = self.maxTries || 3;
    var attempt = function (n) {
      return Promise.resolve().then(function () {
        self.stats.requests++;
        return self.fetchImpl(part.url, { headers: { Range: 'bytes=' + from + '-' + (to - 1) }, cache: 'no-store' });
      }).then(function (resp) {
        if (!resp || !resp.ok) {
          var code = resp && resp.status;
          var retriable = code == null || code >= 500 || code === 429 || code === 408;
          if (retriable && n < maxTries) { self.stats.retries = (self.stats.retries || 0) + 1; return new Promise(function (r) { setTimeout(r, 250 * Math.pow(3, n - 1)); }).then(function () { return attempt(n + 1); }); }
          throw new Error('分片请求失败 HTTP ' + code);
        }
        return resp; // 交给下面的 206/200 处理
      });
    };
    var p = new Promise(function (resolve, reject) {
      attempt(1).then(function (resp) {
        if (resp.status === 206) {
          return resp.arrayBuffer().then(function (ab) {
            var data = new Uint8Array(ab);
            self.stats.rangeRequests++; self.stats.netBytes += data.byteLength;
            var start = from;
            try {
              var cr = (resp.headers && (resp.headers.get('Content-Range') || resp.headers.get('content-range'))) || '';
              var m = /bytes\s+(\d+)-(\d+)\/(\d+|\*)/i.exec(cr);
              if (m) start = parseInt(m[1], 10);
            } catch (e) { }
            if (start !== from) {
              // 只接受严格从 from 开始的片段；起点不一致时按实际起点保存并复查
              (self.pieces[part.index] = self.pieces[part.index] || []).push({ start: start, end: start + data.byteLength, data: data });
              self._report();
              return self._fetchSlice(part, from, to);
            }
            if (data.byteLength < to - from) throw new Error('Range 响应短于请求: ' + data.byteLength + ' < ' + (to - from));
            (self.pieces[part.index] = self.pieces[part.index] || []).push({ start: start, end: start + data.byteLength, data: data });
            self._report();
            return data.subarray(0, to - from);
          });
        }
        // 200：服务器忽略 Range 或要求整片
        return resp.arrayBuffer().then(function (ab) {
          var data = new Uint8Array(ab);
          self.stats.fullDownloads++; self.stats.netBytes += data.byteLength;
          self.fetched[part.index] = data;
          self._report();
          return data.subarray(from, Math.min(to, data.byteLength));
        });
      }).then(resolve, function (err) { self.stats.errors++; self._report(); reject(err); });
    });
    this.inflight[key] = p;
    p.then(function () { delete self.inflight[key]; }, function () { delete self.inflight[key]; });
    return p;
  };

  // 公共：取虚拟文件的 [begin, end)（end 不含）
  RangeLoader.prototype.fetchRange = function (begin, end) {
    var self = this;
    begin = Math.max(0, Math.floor(begin)); end = Math.min(this.total, Math.floor(end));
    if (!(end > begin)) return Promise.resolve(new Uint8Array(0));
    var jobs = [];
    for (var i = 0; i < this.parts.length; i++) {
      var pt = this.parts[i];
      var s = Math.max(begin, pt.offset), e = Math.min(end, pt.offset + pt.bytes);
      if (e > s) jobs.push({ part: pt, from: s - pt.offset, to: e - pt.offset });
    }
    return Promise.all(jobs.map(function (j) { return self._fetchSlice(j.part, j.from, j.to); })).then(function (chunks) {
      var out = new Uint8Array(end - begin), off = 0;
      for (var k = 0; k < chunks.length; k++) { out.set(chunks[k], off); off += chunks[k].byteLength; }
      if (off !== end - begin) throw new Error('Range 拼接长度不符: ' + off + ' != ' + (end - begin));
      return out;
    });
  };

  // 顺序拉取全部整片（供「保存整本离线」/preloadAll；若已取过整片则跳过；单分片失败自动重试）
  RangeLoader.prototype.preloadAll = function (onProgress) {
    var self = this, chain = Promise.resolve(), done = 0;
    this.parts.forEach(function (part, idx) {
      chain = chain.then(function () {
        if (self.fetched[idx]) { done += part.bytes; if (onProgress) onProgress(done, self.total, idx); return null; }
        var tryGet = function (n) {
          self.stats.requests++;
          return Promise.resolve().then(function () {
            return self.fetchImpl(part.url, { cache: 'force-cache' });
          }).then(function (resp) {
            if (!resp || !resp.ok) {
              var code = resp && resp.status;
              if ((code == null || code >= 500 || code === 429 || code === 408) && n < (self.maxTries || 3)) {
                self.stats.retries = (self.stats.retries || 0) + 1;
                return new Promise(function (r) { setTimeout(r, 300 * Math.pow(3, n - 1)); }).then(function () { return tryGet(n + 1); });
              }
              throw new Error('分片预取失败 HTTP ' + code);
            }
            return resp.arrayBuffer();
          });
        };
        return tryGet(1).then(function (ab) {
          self.fetched[idx] = new Uint8Array(ab);
          self.stats.netBytes += ab.byteLength; self.stats.preloads++;
          done += part.bytes;
          self._report();
          if (onProgress) onProgress(done, self.total, idx);
        });
      });
    });
    return chain.then(function () { return true; });
  };

  // 释放 preloadAll 占用的内存（已存入 Cache Storage 后调用）
  RangeLoader.prototype.releaseMemory = function () { this.fetched = {}; this.pieces = {}; this.inflight = {}; return this; };

  // 创建 PDF.js PDFDataRangeTransport 子类实例（必须是真实子类：api.js 用 instanceof 判定）
  RangeLoader.prototype.createTransport = function (pdfjsLib) {
    var loader = this, Base = pdfjsLib && pdfjsLib.PDFDataRangeTransport;
    if (!Base) throw new Error('PDFDataRangeTransport 不可用');
    function ShardTransport() {
      var inst = Reflect.construct(Base, [loader.total, null], ShardTransport);
      inst.__loader = loader;
      return inst;
    }
    ShardTransport.prototype = Object.create(Base.prototype);
    ShardTransport.prototype.constructor = ShardTransport;
    ShardTransport.prototype.requestDataRange = function (begin, end) {
      var self = this;
      loader.fetchRange(begin, end).then(function (data) {
        self.onDataRange(begin, data);
      }).catch(function (err) {
        loader.stats.errors++;
        try { console.warn('[xuebu] PDF range 请求失败', begin, end, err && err.message || err); } catch (e) { }
        if (typeof self.onDataProgress === 'function') { try { self.onDataProgress(0, 0); } catch (e2) { } }
      });
    };
    ShardTransport.prototype.requestAllData = function () {
      var self = this;
      loader.preloadAll().then(function () {
        var pos = 0;
        (function pump() {
          if (pos >= loader.total) { try { if (self.onDataProgressiveDone) self.onDataProgressiveDone(); } catch (e) { } return; }
          var b = pos, e = Math.min(loader.total, pos + DEFAULT_CHUNK);
          loader.fetchRange(b, e).then(function (data) { self.onDataRange(b, data); pos = e; pump(); });
        })();
      });
    };
    return new ShardTransport();
  };

  RangeLoader.prototype.getStats = function () {
    return {
      total: this.total, netBytes: this.stats.netBytes, requests: this.stats.requests,
      rangeRequests: this.stats.rangeRequests, fullDownloads: this.stats.fullDownloads,
      cacheHits: this.stats.cacheHits, errors: this.stats.errors, preloads: this.stats.preloads,
      retries: this.stats.retries || 0,
      ratio: this.total ? +(this.stats.netBytes / this.total * 100).toFixed(2) : 0
    };
  };
  RangeLoader.current = null;
  return RangeLoader;
});


/* ===== src/pdf-units.js ===== */
/* ============================================================
 * 学补 · 按章预切 PDF 单元渐进加载器（P1-03，ADR-001）
 * ------------------------------------------------------------
 * 背景：Cloudflare Pages 静态托管不支持 HTTP Range（实测返回 200 整片 7.34 MB）。
 * 因此在线版改用「预切小 PDF 单元」（每块约 10–20 页、0.5–1.1 MB，文件名带内容哈希）：
 *   - 首屏只拉当前跨页所在的 1 个单元（约 1 MB，而非 26.59 MiB 全量）；
 *   - 打开后闲时后台预取下 1 个单元（合并请求，最多并发 1 个）；
 *   - 跳到远处页：只拉目标页所在的单元；跨块滚动：已缓存的单元保留最近 N 个 doc 句柄；
 *   - 弱网失败：单元请求指数退避重试 3 次（429/5xx/网络错误）；仍失败则标记 failed，
 *     书页给「点击重试 / 下载整本离线」两个明确入口；
 *   - 存整本离线：把全部单元 + index.html 写入 Cache Storage，断网可读。
 *
 * 纯逻辑可测：fetchImpl / openDocFn / getDocumentFn 均可注入（Node 单元测试无需浏览器）。
 * ============================================================ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.Xuebu = root.Xuebu || {}; root.Xuebu.PDFUnits = factory(); }
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  function PDFUnits(opts) {
    opts = opts || {};
    var raw = (opts.manifest && opts.manifest.units) || [];
    this.totalPages = (opts.manifest && opts.manifest.totalPages) || (raw.length && raw[raw.length - 1].end) || 0;
    this.version = (opts.manifest && opts.manifest.version) || 'pdf-units';
    this.units = raw.map(function (u, i) {
      return { index: i, id: u.id || ('u' + i), file: String(u.file || ''), url: String(u.url || u.file || ''), start: Number(u.start) | 0, end: Number(u.end) | 0, bytes: Number(u.bytes) || 0, sha256: u.sha256 || '' };
    });
    this.fetchImpl = opts.fetchImpl || (typeof fetch === 'function' ? function (u, o) { return fetch(u, o); } : null);
    this.openDocFn = opts.openDocFn || null; // (bytes) => Promise<doc>（必须返回 doc 句柄）
    this.cacheMax = opts.cacheMax || 4;       // 已打开的 PDFDocument 句柄最多保留 4 个
    this.prefetchAhead = opts.prefetchAhead == null ? 1 : opts.prefetchAhead; // 闲时预取下 1 个单元
    this.prefetchIdle = opts.prefetchIdle !== false; // 是否闲时预取后续单元
    this.maxTries = opts.maxTries || 3;
    this.retryBaseMs = opts.retryBaseMs || 260;
    this.docs = new Map();       // unitIndex -> { promise, lastUsed }
    this.failed = {};            // unitIndex -> { error, at, tries }
    this.stat = { requestedBytes: 0, networkFetches: 0, retries: 0, cacheHits: 0, loadedUnits: 0, errors: 0, firstUnitBytes: 0 };
    this._tick = 0;
    this._prefetchTimer = null;
    this._prefetchInFlight = false;
    this.onUnitReady = null;     // (unitIndex) => void
    this.onUnitError = null;     // (unitIndex, err) => void
  }

  PDFUnits.prototype.unitIndexForPage = function (pageIndex0) {
    pageIndex0 = Math.max(0, pageIndex0 | 0);
    for (var i = 0; i < this.units.length; i++) {
      var u = this.units[i];
      if (pageIndex0 >= u.start && pageIndex0 < u.end) return i;
    }
    return -1;
  };

  PDFUnits.prototype._fetchUnitBytes = function (u) {
    var self = this;
    var attempt = function (n) {
      self.stat.networkFetches++;
      return Promise.resolve().then(function () {
        return self.fetchImpl(u.url, { cache: 'force-cache' });
      }).then(function (res) {
        if (!res || !res.ok) {
          var code = res && res.status;
          var retriable = (code == null || code >= 500 || code === 429 || code === 408);
          if (retriable && n < self.maxTries) {
            self.stat.retries++;
            return new Promise(function (r) { setTimeout(r, self.retryBaseMs * Math.pow(3, n - 1)); }).then(function () { return attempt(n + 1); });
          }
          throw new Error('单元 ' + u.file + ' 下载失败 HTTP ' + code);
        }
        return res.arrayBuffer().then(function (ab) {
          self.stat.requestedBytes += ab.byteLength;
          return new Uint8Array(ab);
        });
      }, function (netErr) {
        if (n < self.maxTries) {
          self.stat.retries++;
          return new Promise(function (r) { setTimeout(r, self.retryBaseMs * Math.pow(3, n - 1)); }).then(function () { return attempt(n + 1); });
        }
        throw netErr;
      });
    };
    return attempt(1);
  };

  PDFUnits.prototype._trimDocs = function () {
    var self = this, arr = [];
    this.docs.forEach(function (v, k) { if (!v.failed) arr.push({ k: k, used: v.lastUsed }); });
    if (arr.length <= this.cacheMax) return;
    arr.sort(function (a, b) { return a.used - b.used; });
    while (arr.length > this.cacheMax) {
      var kill = arr.shift().k;
      var entry = self.docs.get(kill);
      self.docs.delete(kill);
      if (entry && entry.promise) {
        entry.promise.then(function (d) { try { if (d && d.cleanup) d.cleanup(); if (d && d.destroy) d.destroy(); } catch (e) { } }, function () { });
      }
    }
  };

  // 加载并打开单元（index）；失败默认不缓存 reject，下次 ensureUnit 会自动重试（或 forceRetry=true）
  PDFUnits.prototype.ensureUnit = function (index) {
    var self = this;
    var u = this.units[index];
    if (!u) return Promise.reject(new Error('单元索引越界 ' + index));
    var ex = this.docs.get(index);
    if (ex && !ex.failed) { ex.lastUsed = ++this._tick; return ex.promise; }
    delete this.failed[index];
    var entry = { lastUsed: ++this._tick, failed: false, promise: null };
    entry.promise = this._fetchUnitBytes(u).then(function (bytes) {
      if (index === entryIndexFirst(self)) self.stat.firstUnitBytes = bytes.byteLength;
      if (!self.openDocFn) throw new Error('openDocFn 未配置');
      return self.openDocFn(bytes, u).then(function (doc) {
        self.stat.loadedUnits++;
        self._trimDocs();
        if (self.onUnitReady) { try { self.onUnitReady(index); } catch (e) { } }
        return doc;
      });
    }).catch(function (err) {
      entry.failed = true;
      self.docs.delete(index);
      self.failed[index] = { error: String(err && err.message || err), at: Date.now() };
      self.stat.errors++;
      if (self.onUnitError) { try { self.onUnitError(index, err); } catch (e) { } }
      throw err;
    });
    this.docs.set(index, entry);
    return entry.promise;
  };
  function entryIndexFirst(self) { return self.units.length ? self.units[0].index : 0; }

  // 获取全书第 pdfPage1（1-based）页面对象的代理：先定位所属单元 → ensureUnit → doc.getPage(localPage1)
  PDFUnits.prototype.getPagePromise = function (pdfPage1, retryOnce) {
    var self = this;
    var zero = pdfPage1 - 1;
    var ui = this.unitIndexForPage(zero);
    if (ui < 0) return Promise.reject(new Error('页码超出 PDF 范围: ' + pdfPage1));
    return this.ensureUnit(ui).then(function (doc) {
      var localPage = zero - self.units[ui].start + 1;
      return doc.getPage(localPage);
    }, function (err) {
      if (retryOnce) return self.getPagePromise(pdfPage1, false);
      throw err;
    });
  };

  // 后台闲时预取下 prefetchAhead 个相邻单元（每次最多一个并发，绝不与首屏抢带宽）
  PDFUnits.prototype.schedulePrefetch = function (centerPage0) {
    var self = this;
    if (!this.prefetchIdle || !this.fetchImpl) return;
    var base = centerPage0 != null ? centerPage0 : (this.units[0] ? this.units[0].start : 0);
    if (this._prefetchTimer) clearTimeout(this._prefetchTimer);
    var run = function () {
      self._prefetchTimer = null;
      if (self._prefetchInFlight) { self._prefetchTimer = setTimeout(run, 1500); return; }
      var ui = self.unitIndexForPage(base);
      var candidates = [];
      for (var k = 1; k <= self.prefetchAhead; k++) {
        if (ui + k < self.units.length) candidates.push(ui + k);
        if (ui - k >= 0 && k === 1) candidates.push(ui - k);
      }
      var next = null;
      for (var i = 0; i < candidates.length; i++) {
        var c = candidates[i];
        var e = self.docs.get(c);
        if (!e) { next = c; break; }
      }
      if (next == null) return;
      self._prefetchInFlight = true;
      self.ensureUnit(next).catch(function () { }).then(function () {
        self._prefetchInFlight = false;
        // 继续按中心页找下一个未加载单元，但拉长间隔（每 2.5s 最多预取 1 块）
        self._prefetchTimer = setTimeout(run, 2500);
      });
    };
    this._prefetchTimer = setTimeout(run, 600);
  };

  PDFUnits.prototype.getStats = function () {
    var total = this.units.reduce(function (s, u) { return s + u.bytes; }, 0);
    return {
      units: this.units.length, totalPages: this.totalPages, totalBytes: total,
      requestedBytes: this.stat.requestedBytes, mbDownloaded: +(this.stat.requestedBytes / 1048576).toFixed(3),
      pctOfBook: total ? +(this.stat.requestedBytes / total * 100).toFixed(2) : 0,
      networkFetches: this.stat.networkFetches, retries: this.stat.retries,
      loadedUnits: this.stat.loadedUnits, loadedDocHandles: this.docs.size, errors: this.stat.errors,
      failedUnits: Object.keys(this.failed).map(function (k) { return Number(k); })
    };
  };

  return PDFUnits;
});


/* ===== src/app.js ===== */
/* ============================================================
 * 学补 · 3D 立体书 —— 应用控制器
 * 负责：面板、随堂检测、知识图谱、模型检视、蛋仔入口、目录与进度
 * ============================================================ */
(function (root) {
  var X = root.Xuebu, D = X.DATA;
  var STORE_KEY = 'xuebu-3dbook-progress-v2';
  var STORE_KEY_V1 = 'xuebu-3dbook-progress-v1';
  var STORE_KEY_UNDO = 'xuebu-3dbook-progress-v2-undo';
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function pad2(n) { return String(n).padStart(2, '0'); }

  var App = {
    state: {
      spread: 0, activePage: 0, activeTab: 'model', selectedId: null,
      selectedComponent: null, selectedAtom: null, graphFocus: null,
      quizFeedback: {}, correct: {}, attempts: {}, revision: 0, updatedAt: 0,
      undoSnapshot: null, storageWarned: false, jumping: false, pointer: { x: 0, y: 0 }
    },
    stage: null, egg: null, inspect: null, inspectRAF: 0, hoverInfo: null,
    init: function () {
      this.loadProgress();
      var appSelf = this;
      try {
        this.stage = new X.BookStage($('sceneCanvas'), $('stage'), {
          onModelPress: this.onModelPress.bind(this),
          onModelClick: this.onModelClick.bind(this),
          onKeywordClick: this.onKeywordClick.bind(this),
          onQuizClick: this.onQuizClick.bind(this),
          onPageClick: this.onPageClick.bind(this),
          onSpreadChange: this.onSpreadChange.bind(this),
          onSwipePage: function (dir) { if (dir === 'next') appSelf.goNext(); else appSelf.goPrev(); },
          onHover: this.onHover.bind(this)
        });
      } catch (err) {
        console.error(err);
        $('loading').classList.add('hidden');
        $('webglError').classList.remove('hidden');
        $('webglErrorMsg').textContent = String(err && err.message || err);
        window.__xuebuError = String(err && err.message || err);
        return;
      }
      this.buildNav();
      this.bindUI();
      this.applyLayout();
      this.setActivePage((D.startSpread || 0) * 2, { openTab: 'model' });
      if (this.updateNav) this.updateNav();
      this.updateMasteryUI();
      var self = this;
      requestAnimationFrame(function () { requestAnimationFrame(function () { $('loading').classList.add('done'); setTimeout(function () { $('loading').style.display = 'none'; }, 600); }); });
      // 实时刷新装置演示状态（滴定终点会自动停）——降到 500ms，避免 280ms 常驻轮询在渲染忙时叠加主线程压力
      setInterval(function () { self.refreshDemoStatus(); }, 500);
      window.__xuebu = this;
      if (root.__XUEBU_BUILD__) D.build = root.__XUEBU_BUILD__;
      if (this.state.storageWarned) this.showToast('浏览器本地存储不可用：本次学习记录仅保存在内存中。', 5000);
      if (X.Bridge && X.Bridge.mount) X.Bridge.mount(this);
    },

    // ---------- 进度存储 ----------
    loadProgress: function () {
      try {
        var raw = localStorage.getItem(STORE_KEY);
        var obj = raw ? JSON.parse(raw) : null;
        if (!obj) {
          var old = localStorage.getItem(STORE_KEY_V1);
          if (old) {
            var o = JSON.parse(old);
            if (o && o.correct) {
              obj = { schemaVersion: 2, revision: 1, updatedAt: Date.now(), correct: o.correct, attempts: {} };
              for (var mk in o.correct) if (o.correct[mk]) obj.attempts[mk] = { count: 1, lastCorrect: true, migratedV1: true };
              try { localStorage.setItem(STORE_KEY, JSON.stringify(obj)); } catch (e3) { }
            }
          }
        }
        if (obj) {
          this.state.correct = (obj.correct && typeof obj.correct === 'object') ? obj.correct : {};
          this.state.attempts = (obj.attempts && typeof obj.attempts === 'object') ? obj.attempts : {};
          this.state.revision = obj.revision || 0;
          this.state.updatedAt = obj.updatedAt || 0;
        }
        var undo = localStorage.getItem(STORE_KEY_UNDO);
        if (undo) { var u = JSON.parse(undo); if (u && u.correct) this.state.undoSnapshot = u; }
      } catch (e) { this.state.storageWarned = true; }
    },
    saveProgress: function () {
      var snap = {
        schemaVersion: 2, revision: (this.state.revision = (this.state.revision || 0) + 1), updatedAt: Date.now(),
        correct: this.state.correct, attempts: this.state.attempts
      };
      this.state.updatedAt = snap.updatedAt;
      try { localStorage.setItem(STORE_KEY, JSON.stringify(snap)); }
      catch (e) {
        if (!this.state.storageWarned) { this.state.storageWarned = true; try { this.showToast('本地存储不可用或已满：进度仅保留在本次内存中。', 5000); } catch (e2) { } }
      }
      if (X.Bridge && X.Bridge.emitProgress) X.Bridge.emitProgress();
      return snap;
    },
    totalQuestions: function () {
      var n = 0; for (var k in D.quizzes) n += D.quizzes[k].length; return n;
    },
    masteredCount: function () {
      var n = 0; for (var k in D.quizzes) D.quizzes[k].forEach(function (q) { if (App.state.correct[q.id]) n++; }); return n;
    },
    pageMastered: function (pageIndex) {
      var page = D.pages[pageIndex], n = 0;
      (D.quizzes[page.id] || []).forEach(function (q) { if (App.state.correct[q.id]) n++; });
      return n;
    },
    updateMasteryUI: function () {
      var total = this.totalQuestions(), m = this.masteredCount();
      $('masteryText').textContent = '热身答对 ' + m + ' / ' + total;
      $('masteryBarFill').style.width = (total ? Math.round(m / total * 100) : 0) + '%';
      var self = this;
      Array.prototype.forEach.call(document.querySelectorAll('[data-spread-progress]'), function (el) {
        var s = +el.getAttribute('data-spread-progress'), done = 0, all = 0;
        D.spreads[s].pages.forEach(function (p) { done += self.pageMastered(p); all += D.quizzes[D.pages[p].id].length; });
        el.textContent = done + '/' + all;
        el.classList.toggle('complete', done === all);
      });
      this.updateQuizBadge();
    },
    updateQuizBadge: function () {
      var page = D.pages[this.state.activePage];
      var m = this.pageMastered(this.state.activePage), all = (D.quizzes[page.id] || []).length;
      if ($('quizBadge')) $('quizBadge').textContent = m + '/' + all;
    },

    // ---------- 目录 / 章节导航 ----------
    buildNav: function () {
      var rail = $('railList'), html = '';
      D.spreads.forEach(function (sp, i) {
        html += '<button class="rail-item" data-spread="' + i + '"><span class="rail-no">' + pad2(i + 1) + '</span><span class="rail-text"><small>' + esc(sp.chapter) + '</small><b>' + esc(sp.title) + '</b></span><span class="rail-progress" data-spread-progress="' + i + '">0/6</span></button>';
      });
      rail.innerHTML = html;
      var toc = $('tocList'); toc.innerHTML = '';
      D.chapters.forEach(function (ch) {
        var block = document.createElement('div'); block.className = 'toc-chapter';
        var h = '<div class="toc-chapter-title">' + esc(ch.title) + '</div>';
        ch.spreads.forEach(function (si) {
          var sp = D.spreads[si];
          h += '<button class="toc-row" data-spread="' + si + '"><span class="toc-num">' + pad2(si + 1) + '</span><span class="toc-info"><b>' + esc(sp.title) + '</b><small>第 ' + D.pages[sp.pages[0]].no + '–' + D.pages[sp.pages[1]].no + ' 页 · ' + esc(sp.chapter) + '</small></span><span class="toc-progress" data-spread-progress="' + si + '">0/6</span></button>';
        });
        block.innerHTML = h; toc.appendChild(block);
      });
      var self = this;
      Array.prototype.forEach.call(document.querySelectorAll('#railList [data-spread]'), function (el) {
        el.addEventListener('click', function () { self.goToSpread(+el.getAttribute('data-spread')); });
      });
      toc.addEventListener('click', function (e) {
        var row = e.target.closest('[data-spread]'); if (!row) return;
        self.closeModal($('tocModal')); self.goToSpread(+row.getAttribute('data-spread'));
      });
    },
    updateNav: function () {
      var s = this.state.spread;
      Array.prototype.forEach.call(document.querySelectorAll('#railList [data-spread]'), function (el) {
        el.classList.toggle('active', +el.getAttribute('data-spread') === s);
      });
      var sp = D.spreads[s], pages = sp.pages.map(function (p) { return D.pages[p]; });
      $('pageCounter').textContent = pad2(pages[0].no) + '–' + pad2(pages[1].no) + ' / ' + pad2(D.pages[D.pages.length - 1].no);
      $('spreadTitle').textContent = sp.chapter + ' · ' + sp.title;
      $('topChapter').textContent = sp.chapter + ' / ' + sp.title;
      $('btnPrev').disabled = s <= 0;
      $('btnNext').disabled = s >= D.spreads.length - 1;
    },
    goToSpread: function (target) {
      if (target === this.stage.spread && !this.stage.turn) { this.setActivePage(target * 2, { openTab: 'model' }); return; }
      if (this.state.jumping) return;
      this.state.jumping = true;
      this.showToast('正在翻到「' + D.spreads[target].title + '」…');
      var self = this;
      this.stage.goToSpread(target, true, function () {
        self.state.jumping = false;
        self.state.activeTab = 'model'; self.updateTabUI();
        self.setActivePage(target * 2, { openTab: 'model' });
      });
    },
    goNext: function () {
      if (this.stage.turn) return;
      if (this.stage.spread >= this.stage.spreadCount - 1) { this.showToast('已经是最后一页了'); return; }
      this.stage.goNext(false);
    },
    goPrev: function () {
      if (this.stage.turn) return;
      if (this.stage.spread <= 0) { this.showToast('已经是第一页了'); return; }
      this.stage.goPrev(false);
    },

    // ---------- 页面 / 模型选择 ----------
    onSpreadChange: function (spread, dir) {
      this.state.spread = spread;
      this.updateNav();
      var pageIndex = dir === 'next' ? spread * 2 : spread * 2 + 1;
      if (pageIndex >= D.pages.length) pageIndex = D.pages.length - 1;
      this.setActivePage(pageIndex, { keepTab: true });
      this.hideHoverTip();
    },
    updatePageHeader: function (page) {
      $('panelPageNo').textContent = 'P.' + pad2(page.no);
      $('panelChapter').textContent = page.chapter + ' · ' + page.section;
      $('panelTitle').textContent = page.title;
    },
    setActivePage: function (pageIndex, opts) {
      opts = opts || {};
      if (pageIndex < 0 || pageIndex >= D.pages.length) return;
      this.state.activePage = pageIndex;
      var page = D.pages[pageIndex];
      this.updatePageHeader(page);
      var modelId = page.modelId || null;
      if (opts.openTab) this.state.activeTab = opts.openTab;
      this.applyModelSelection(modelId, { skipHeader: true });
    },
    applyModelSelection: function (id, opts) {
      opts = opts || {};
      this.state.selectedId = id;
      this.state.selectedComponent = null;
      this.state.selectedAtom = null;
      this.stage.setHighlight(null);
      if (id) {
        var model = D.models[id]; if (!model) return;
        this.state.activePage = model.page;
        this.stage.selectModel(id);
      } else {
        this.stage.selectModel(null);
      }
      var page = D.pages[this.state.activePage];
      if (!opts.skipHeader) { this.updatePageHeader(page); }
      if (opts.openTab) this.state.activeTab = opts.openTab;
      this.updateTabUI();
      this.updateQuizBadge();
      this.renderActiveTab();
    },
    selectModelById: function (id, opts) {
      if (!id || !D.models[id]) return;
      this.applyModelSelection(id, opts);
    },
    onModelPress: function (id) {
      if (this.state.selectedId !== id) {
        this.applyModelSelection(id, { openTab: 'model' });
        this.state.activeTab = 'model'; this.updateTabUI();
      }
    },
    onModelClick: function (id, hit) {
      if (this.state.selectedId !== id) this.applyModelSelection(id, { openTab: 'model' });
      if (hit && hit.isSwitch) {
        if (hit.componentId) this.selectComponent(id, hit.componentId);
        this.toggleModelDemo(id);
        return;
      }
      if (hit && hit.componentId) { this.selectComponent(id, hit.componentId); return; }
      if (hit && hit.atom) { this.selectAtom(id, hit.atom.index); return; }
      this.renderModelTab();
    },
    onKeywordClick: function (target, pageIndex, term) {
      this.showToast('知识串联：' + term + ' → ' + (D.models[target] ? D.models[target].cn : target));
      this.jumpToModel(target, { openTab: 'model' });
    },
    onQuizClick: function (pageIndex) {
      this.setActivePage(pageIndex, { openTab: 'quiz' });
    },
    onPageClick: function (pageIndex) {
      this.setActivePage(pageIndex, { keepTab: true });
    },
    jumpToModel: function (id, opts) {
      opts = opts || {};
      var model = D.models[id]; if (!model) return;
      var self = this;
      var targetSpread = Math.floor(model.page / 2);
      var finish = function () {
        self.state.activeTab = opts.openTab || 'model';
        self.state.activePage = model.page;
        self.applyModelSelection(id, { openTab: self.state.activeTab });
        if (self.state.activeTab === 'model') self.$panelBody().scrollTop = 0;
        if (opts.toast !== false) self.showToast('已定位到：' + model.cn + ' · ' + (model.type === 'molecule' ? '分子模型' : '实验装置'));
      };
      if (this.stage.spread === targetSpread && !this.stage.turn) { finish(); return; }
      this.showToast('正在前往「' + model.cn + '」…');
      this.stage.goToSpread(targetSpread, true, finish);
    },
    selectComponent: function (id, cid) {
      this.state.selectedComponent = cid; this.state.selectedAtom = null;
      this.stage.setHighlight(id, cid, null);
      if (this.state.activeTab === 'model') this.renderModelTab(true);
    },
    selectAtom: function (id, index) {
      var inst = this.stage.modelInstances[id];
      var mesh = inst && inst.built && inst.built.built && inst.built.built.atoms ? inst.built.built.atoms[index] : null;
      var atom = mesh ? mesh.userData.atom : null;
      if (!atom) return;
      this.state.selectedAtom = { index: index, symbol: atom.symbol, name: atom.name };
      this.state.selectedComponent = null;
      this.stage.setHighlight(id, null, index);
      if (this.state.activeTab === 'model') this.renderModelTab(true);
      this.showToast('已高亮：' + atom.symbol + '（' + atom.name + '原子）');
    },
    toggleModelDemo: function (id) {
      var inst = this.stage.modelInstances[id]; if (!inst || !inst.api) return;
      var on = inst.api.toggle();
      if (this.state.activeTab === 'model') this.renderModelTab(true);
      this.refreshDemoStatus();
      if (on) {
        if (id === 'galvanic') this.showToast('开关闭合：电子从 Zn 经导线流向 Cu，电流表指针偏转，铜片表面产生 H₂。');
        else if (id === 'distillation') this.showToast('酒精灯点燃：低沸点组分先汽化，蒸气在冷凝管中液化并流入接收瓶。');
        else if (id === 'titration') this.showToast('旋塞打开：NaOH 标准溶液逐滴加入，接近终点时溶液由无色变为浅红色。');
      } else {
        if (id === 'galvanic') this.showToast('开关断开：外电路不闭合，电子停止定向移动。');
        else if (id === 'distillation') this.showToast('酒精灯熄灭：加热停止，馏分不再增加。');
        else if (id === 'titration') this.showToast('旋塞关闭：滴定暂停，可观察锥形瓶中溶液颜色。');
      }
    },
    refreshDemoStatus: function () {
      var id = this.state.selectedId; if (!id) return;
      var inst = this.stage.modelInstances[id]; if (!inst || !inst.api) return;
      var api = inst.api, on = api.isOn();
      var label = $('modelDemoLabel'), stateEl = $('modelDemoState'), read = $('modelDemoReading');
      if (!label) return;
      if (id === 'galvanic') {
        label.textContent = on ? '断开开关 · 停止演示' : '闭合开关 · 开始演示';
        stateEl.textContent = on ? '回路闭合 · 电流表偏转 · 铜片产生 H₂↑' : '回路断开 · 电子不流动';
        read.textContent = '';
      } else if (id === 'distillation') {
        label.textContent = on ? '熄灭酒精灯 · 停止加热' : '点燃酒精灯 · 开始蒸馏';
        stateEl.textContent = on ? '加热中 · 蒸气冷凝成馏分' : '未加热 · 装置处于待机状态';
        read.textContent = '馏出液收集进度 ' + Math.round((api.getProgress ? api.getProgress() : 0) * 100) + '%';
      } else if (id === 'titration') {
        var p = api.getProgress ? api.getProgress() : 0;
        label.textContent = on ? '关闭旋塞 · 暂停滴定' : (p >= 0.999 ? '重新装液 · 再次滴定' : '打开旋塞 · 开始滴定');
        stateEl.textContent = on ? '滴定中 · 逐滴加入并振荡锥形瓶' : (p >= 0.999 ? '已达到滴定终点 · 浅红色半分钟不褪色' : '旋塞关闭 · 可开始滴加');
        read.textContent = '已滴加 ' + api.getReading() + ' / 20.00 mL';
      }
      var btn = $('modelDemoBtn'); if (btn) btn.classList.toggle('on', on);
    },

    // ---------- 标签页 ----------
    updateTabUI: function () {
      var tab = this.state.activeTab;
      var ptabs = document.querySelectorAll('.ptab');
      Array.prototype.forEach.call(ptabs, function (b) {
        var on = b.getAttribute('data-tab') === tab;
        b.classList.toggle('active', on);
        b.setAttribute('aria-selected', on ? 'true' : 'false');
        b.setAttribute('tabindex', on ? '0' : '-1');
      });
      Array.prototype.forEach.call(document.querySelectorAll('.tab-pane'), function (p) { p.classList.toggle('active', p.id === 'tab-' + tab); });
    },
    setTab: function (tab) {
      this.state.activeTab = tab; this.updateTabUI(); this.renderActiveTab();
      this.$panelBody().scrollTop = 0;
    },
    renderActiveTab: function () {
      if (this.state.activeTab === 'model') this.renderModelTab();
      else if (this.state.activeTab === 'quiz') this.renderQuizTab();
      else this.renderGraphTab();
    },
    $panelBody: function () { return document.querySelector('.panel-body'); },

    // ---------- 模型标签页 ----------
    renderModelTab: function (keepScroll) {
      var el = $('tab-model'), body = this.$panelBody(), st = body ? body.scrollTop : 0;
      var id = this.state.selectedId;
      if (!id) {
        el.innerHTML = '<div class="empty-card"><div class="empty-ic">🧭</div><h3>综合探究页</h3><p>这一页把分子构型、有机合成与实验探究串成了一张知识网络。打开「知识串联」查看 9 个模型、6 个核心概念之间的关联。</p><button class="btn-primary" data-action="open-graph">打开知识串联 →</button><div class="empty-tip">也可以点击左页或右页上的带下划线关键词，直接跳转到对应模型。</div></div>';
        if (keepScroll && body) body.scrollTop = st;
        return;
      }
      var m = D.models[id];
      var typeLabel = m.type === 'molecule' ? '3D 分子模型' : '3D 实验装置';
      var html = '';
      html += '<div class="model-hero"><span class="type-chip ' + m.type + '">' + typeLabel + '</span><span class="model-dot" style="background:' + m.color + '"></span></div>';
      html += '<div class="model-name-row"><h3>' + esc(m.name) + '</h3><span class="model-cn">' + esc(m.cn) + '</span></div>';
      if (X.Provenance) html += X.Provenance.blockHtml(m);
      html += '<p class="model-tagline">' + esc(m.tagline) + '</p>';
      html += '<p class="model-summary">' + esc(m.summary) + '</p>';
      if (m.equation) html += '<div class="equation-box">' + esc(m.equation) + '</div>';
      if (m.type === 'apparatus') {
        html += '<div class="demo-card"><div class="demo-row"><button class="demo-btn" id="modelDemoBtn" data-action="toggle-demo"><span class="demo-dot"></span><span id="modelDemoLabel">开始演示</span></button><span class="demo-state" id="modelDemoState"></span></div><div class="demo-reading" id="modelDemoReading"></div><div class="demo-hint">点击模型上的开关也可触发动态演示：' + (id === 'galvanic' ? '红色开关' : (id === 'distillation' ? '酒精灯' : '蓝色旋塞')) + '。</div></div>';
      }
      html += '<div class="section-label"><span>关键数据</span><i></i></div>';
      var tidyD = X.Provenance ? X.Provenance.tidyNote : function (s) { return s || ''; };
      var fmtL = X.Provenance ? function (v) { return X.Provenance.fmtLength(m, v); } : function (v) { return v.toFixed(3) + ' Å'; };
      var fmtA = X.Provenance ? function (v) { return X.Provenance.fmtAngle(m, v); } : function (v) { return v.toFixed(1) + '°'; };
      html += '<div class="metrics">' + m.metrics.map(function (x) { return '<div class="metric"><div class="metric-value">' + esc(x.value) + '</div><div class="metric-label">' + esc(x.label) + '</div><div class="metric-note">' + esc(tidyD(x.note || '')) + '</div></div>'; }).join('') + '</div>';
      if (m.type === 'molecule') {
        if (this.state.selectedAtom) {
          var ag = this.atomGeometryInfo(m, this.state.selectedAtom.index);
          html += '<div class="atom-picked"><span>已选原子</span><b>' + esc(this.state.selectedAtom.name) + ' ' + esc(this.state.selectedAtom.symbol) + ' <i>' + esc(this.state.selectedAtom.symbol) + (this.state.selectedAtom.index + 1) + '</i></b><small>' + esc(X.Provenance ? X.Provenance.of(m).hint : '数值由三维坐标计算') + '；点击模型上其他原子可切换</small>';
          if (ag) {
            html += '<div class="atom-measures">';
            if (ag.bonds.length) {
              html += '<div class="am-row"><em>键长</em><div>' + ag.bonds.slice(0, 6).map(function (b) {
                return '<span class="am-chip">' + esc(ag.atomLabel) + '—' + esc(b.label) + ' <strong>' + esc(fmtL(b.len)) + '</strong></span>';
              }).join('') + '</div></div>';
            }
            if (ag.angles.length) {
              html += '<div class="am-row"><em>键角</em><div>' + ag.angles.slice(0, 6).map(function (x) {
                return '<span class="am-chip">∠' + esc(x.a) + '—' + esc(ag.atomLabel) + '—' + esc(x.b) + ' <strong>' + esc(fmtA(x.deg)) + '</strong></span>';
              }).join('') + '</div></div>';
            }
            html += '</div>';
          }
          html += '</div>';
        }
        html += '<div class="model-actions"><button class="btn-primary" data-action="inspect">放大检视模型</button><button class="btn-ghost" data-action="reset-model">复位模型</button></div>';
        html += '<p class="micro-hint">在书页上：拖拽模型旋转 · 滚轮放大缩小 · 点击原子可高亮；点击「放大检视模型」进入独立观察台，查看键长与键角数据。</p>';
      } else {
        var comps = m.components || [];
        var sel = null; comps.forEach(function (c) { if (c.id === this.state.selectedComponent) sel = c; }, this);
        html += '<div class="section-label"><span>装置组件 · 点击查看原理</span><i></i></div>';
        html += '<div class="comp-chips">' + comps.map(function (c) { return '<button class="comp-chip ' + (sel && sel.id === c.id ? 'active' : '') + '" data-comp="' + c.id + '">' + esc(c.name) + '</button>'; }).join('') + '</div>';
        if (sel) html += '<div class="component-detail"><div class="comp-role">' + esc(sel.role) + '</div><h4>' + esc(sel.name) + '</h4><p>' + esc(sel.desc) + '</p></div>';
        else html += '<div class="component-empty">点选上方组件，或直接点击书页模型上的部件，查看它在实验中的作用。</div>';
        html += '<div class="model-actions"><button class="btn-primary" data-action="inspect">放大检视装置</button><button class="btn-ghost" data-action="reset-model">复位模型</button></div>';
        html += '<p class="micro-hint">在书页上：拖拽模型旋转 · 滚轮放大缩小 · 点击组件查看原理；演示时电子、气泡、馏分与颜色变化会实时发生。</p>';
      }
      html += '<div class="section-label"><span>原理要点</span><i></i></div>';
      html += '<div class="principle-card">' + esc(m.principle) + '</div>';
      var rel = this.relatedOf(id);
      if (rel.length) {
        html += '<div class="section-label"><span>知识串联</span><i></i></div><div class="related-row">';
        rel.slice(0, 6).forEach(function (r) {
          var label = D.models[r.id] ? D.models[r.id].cn : (D.graph.nodes.filter(function (n) { return n.id === r.id; })[0] || {}).label;
          html += '<button class="related-chip" data-related="' + r.id + '" title="' + esc(r.rel) + '">' + esc(label) + '<small>' + esc(r.rel) + '</small></button>';
        });
        html += '</div>';
      }
      el.innerHTML = html;
      if (keepScroll && body) body.scrollTop = st;
      this.refreshDemoStatus();
    },
    atomGeometryInfo: function (m, idx) {
      var g = m && m.graph; if (!g || !g.a || !g.a[idx] || !g.b) return null;
      var p = g.a[idx], els = (X.ChemMolecules && X.ChemMolecules.ELEMENTS) || {};
      function label(i) { var s = g.a[i][0]; return s + (i + 1) + (els[s] ? '·' + els[s].name : ''); }
      var nbs = [], bonds = [], angles = [];
      g.b.forEach(function (b) {
        if (b[0] === idx || b[1] === idx) {
          var j = b[0] === idx ? b[1] : b[0]; if (!g.a[j]) return;
          var q = g.a[j];
          var d = Math.sqrt(Math.pow(q[1] - p[1], 2) + Math.pow(q[2] - p[2], 2) + Math.pow(q[3] - p[3], 2));
          nbs.push(j); bonds.push({ j: j, label: label(j), len: d, order: b[2] || 1 });
        }
      });
      for (var i = 0; i < nbs.length; i++) for (var k = i + 1; k < nbs.length; k++) {
        var a = g.a[nbs[i]], c = g.a[nbs[k]];
        var v1 = [a[1] - p[1], a[2] - p[2], a[3] - p[3]], v2 = [c[1] - p[1], c[2] - p[2], c[3] - p[3]];
        var n1 = Math.sqrt(v1[0] * v1[0] + v1[1] * v1[1] + v1[2] * v1[2]), n2 = Math.sqrt(v2[0] * v2[0] + v2[1] * v2[1] + v2[2] * v2[2]);
        if (!n1 || !n2) continue;
        var cs = Math.max(-1, Math.min(1, (v1[0] * v2[0] + v1[1] * v2[1] + v1[2] * v2[2]) / (n1 * n2)));
        angles.push({ a: label(nbs[i]), b: label(nbs[k]), deg: Math.acos(cs) * 180 / Math.PI });
      }
      angles.sort(function (x, y) { return y.deg - x.deg; });
      return { atomLabel: label(idx), bonds: bonds, angles: angles };
    },
    relatedOf: function (id) {
      var out = [], edges = D.graph.edges, seen = {};
      edges.forEach(function (e) {
        var other = null;
        if (e[0] === id) other = e[1]; else if (e[1] === id) other = e[0];
        if (other && !seen[other]) { seen[other] = true; out.push({ id: other, rel: e[2] }); }
      });
      return out;
    },

    // ---------- 随堂检测 ----------
    normalizeFill: function (s) {
      return String(s == null ? '' : s).trim().toLowerCase()
        .replace(/[０-９]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xfee0); })
        .replace(/\s+/g, '').replace(/[。．.]+$/g, '');
    },
    answerQuestion: function (q, given) {
      var fb = this.state.quizFeedback[q.id];
      if (fb) return;
      var correct = false;
      if (q.type === 'single') { correct = Number(given) === q.answer; }
      else if (q.type === 'judge') { correct = (given === 'true') === q.answer; }
      else if (q.type === 'fill') {
        var n = this.normalizeFill(given); if (!n) { this.showToast('先写下答案再提交。'); return; }
        correct = q.answers.some(function (a) { return App.normalizeFill(a) === n; });
      }
      var at = Date.now();
      var rec = this.state.attempts[q.id];
      if (!rec) rec = this.state.attempts[q.id] = { count: 0, lastCorrect: null, lastAt: 0, firstCorrectAt: 0, lastCorrectAt: 0 };
      rec.count += 1; rec.lastGiven = given; rec.lastCorrect = !!correct; rec.lastAt = at;
      if (correct) { if (!rec.firstCorrectAt) rec.firstCorrectAt = at; rec.lastCorrectAt = at; this.state.correct[q.id] = true; }
      else { delete this.state.correct[q.id]; }
      this.state.quizFeedback[q.id] = { given: given, correct: correct, attempts: rec.count, at: at };
      this.saveProgress();
      this.updateMasteryUI();
      this.updateQuizBadge();
      this.renderQuizTab(true);
      if (correct) this.showToast('回答正确（概念热身）。');
      else this.showToast('再想一想～ 解析与关联知识点已给出。');
    },
    retryQuestion: function (qid) { delete this.state.quizFeedback[qid]; this.renderQuizTab(true); },
    resetPageQuiz: function () {
      var page = D.pages[this.state.activePage], self = this;
      (D.quizzes[page.id] || []).forEach(function (q) { delete self.state.quizFeedback[q.id]; delete self.state.correct[q.id]; delete self.state.attempts[q.id]; });
      this.saveProgress(); this.updateMasteryUI(); this.updateQuizBadge(); this.renderQuizTab(true);
      this.showToast('本页概念热身记录已重置。');
    },
    renderQuizTab: function (keepScroll) {
      var el = $('tab-quiz'), body = this.$panelBody(), st = body ? body.scrollTop : 0;
      var pageIndex = this.state.activePage, page = D.pages[pageIndex];
      var sp = Math.floor(pageIndex / 2), leftIdx = sp * 2, rightIdx = sp * 2 + 1;
      var html = '<div class="quiz-page-tabs">';
      [leftIdx, rightIdx].forEach(function (idx) {
        var p = D.pages[idx]; if (!p) return;
        html += '<button class="quiz-page-tab ' + (idx === pageIndex ? 'active' : '') + '" data-quiz-page="' + idx + '"><small>P.' + pad2(p.no) + '</small><span>' + esc(p.title) + '</span></button>';
      });
      html += '</div>';
      var qs = D.quizzes[page.id] || [], done = this.pageMastered(pageIndex);
      html += '<div class="quiz-legacy-note"><b>旧版模板题 · 概念热身</b>　仅作即时自测，<u>不计入正式能力评价</u>。选项按题号稳定轮转，判断题正误已配平；人工审核题库上线后替换。</div>';
      if (!qs.length) {
        html += '<div class="quiz-empty"><div class="empty-ic">📕</div><h3>本页不设随堂检测</h3><p>这是封面 / 目录 / 索引 / 版权等非教学页。请从目录或搜索跳转到正文页面，那里有概念热身与解析。</p></div>';
        el.innerHTML = html;
        if (keepScroll && body) body.scrollTop = st;
        return;
      }
      html += '<div class="quiz-progress-row"><span>本页概念热身</span><b>' + done + ' / ' + qs.length + ' 答对</b><div class="quiz-progress"><i style="width:' + (qs.length ? done / qs.length * 100 : 0) + '%"></i></div></div>';
      var self = this;
      qs.forEach(function (q, qi) {
        var fb = self.state.quizFeedback[q.id];
        var typeLabel = q.type === 'single' ? '单选题' : (q.type === 'judge' ? '判断题' : '填空题');
        var cls = 'q-card q-' + q.type + (fb ? (fb.correct ? ' is-correct' : ' is-wrong') : '');
        html += '<article class="' + cls + '" data-qid="' + q.id + '">';
        html += '<div class="q-head"><span class="q-type">' + typeLabel + '</span><span class="q-no">Q' + (qi + 1) + '</span>' + (self.state.correct[q.id] ? '<span class="q-mastered">✓ 已答对</span>' : '') + '</div>';
        html += '<div class="q-stem">' + esc(q.stem) + '</div>';
        if (q.type === 'single') {
          html += '<div class="q-options">';
          q.options.forEach(function (opt, oi) {
            var ocls = 'q-opt';
            if (fb) {
              ocls += ' locked';
              if (oi === q.answer) ocls += ' correct';
              if (Number(fb.given) === oi && oi !== q.answer) ocls += ' wrong';
            }
            html += '<button class="' + ocls + '" data-opt="' + oi + '"><span class="opt-letter">' + 'ABCD'[oi] + '</span><span>' + esc(opt) + '</span></button>';
          });
          html += '</div>';
        } else if (q.type === 'judge') {
          html += '<div class="q-judge">';
          [['true', '✓ 正确'], ['false', '✗ 错误']].forEach(function (pair) {
            var isAns = (pair[0] === 'true') === q.answer;
            var ocls = 'q-opt q-judge-btn';
            if (fb) { ocls += ' locked'; if (isAns) ocls += ' correct'; if (fb.given === pair[0] && !isAns) ocls += ' wrong'; }
            html += '<button class="' + ocls + '" data-opt="' + pair[0] + '">' + pair[1] + '</button>';
          });
          html += '</div>';
        } else {
          var val = fb ? (fb.given || '') : '';
          html += '<div class="q-fill"><input class="fill-input" type="text" placeholder="在这里输入答案…" value="' + esc(val) + '" ' + (fb ? 'disabled' : '') + ' aria-label="填空答案"><button class="fill-submit" data-action="submit-fill" ' + (fb ? 'disabled' : '') + '>提交答案</button></div>';
        }
        if (fb) {
          var linkId = q.link || page.modelId;
          if (q.type === 'single') { linkId = (q.wrongLinks && q.wrongLinks[Number(fb.given)]) || q.link || page.modelId; }
          var linkModel = D.models[linkId];
          html += '<div class="q-feedback ' + (fb.correct ? 'ok' : 'bad') + '">';
          html += '<div class="fb-title">' + (fb.correct ? '✓ 回答正确！' : '✗ 回答错误') + '</div>';
          if (!fb.correct) {
            var ansText = q.type === 'single' ? ('ABCD'[q.answer] + '. ' + q.options[q.answer]) : (q.type === 'judge' ? (q.answer ? '正确' : '错误') : q.answers[0]);
            html += '<div class="fb-answer">正确答案：' + esc(ansText) + '</div>';
          }
          html += '<div class="fb-explain">' + esc(q.explanation) + '</div>';
          if (!fb.correct && linkModel) {
            html += '<button class="fb-link" data-jump="' + linkId + '">关联知识点：' + esc(linkModel.cn) + ' · ' + esc(linkModel.name) + ' →</button>';
          }
          html += '<div class="fb-actions"><button class="fb-retry" data-action="retry-question">' + (fb.correct ? '再练习一次' : '再试一次') + '</button></div>';
          html += '</div>';
        }
        html += '</article>';
      });
      html += '<div class="quiz-foot"><span>旧版模板题仅作概念热身；错误选项会关联对应知识点模型，点击即可跳转。</span><button class="quiz-reset-page" data-action="reset-page-quiz">重置本页热身记录</button></div>';
      el.innerHTML = html;
      if (keepScroll && body) body.scrollTop = st;
    },

    // ---------- 知识图谱 ----------
    renderGraphTab: function () {
      var el = $('tab-graph'), g = D.graph;
      var models = g.nodes.filter(function (n) { return n.kind === 'model'; });
      var concepts = g.nodes.filter(function (n) { return n.kind === 'concept'; });
      var pos = {}, W = 360, H = 270, cx = 180, cy = 140;
      models.forEach(function (n, i) {
        var a = -Math.PI / 2 + i * 2 * Math.PI / models.length;
        pos[n.id] = { x: cx + 138 * Math.cos(a), y: cy + 112 * Math.sin(a) };
      });
      concepts.forEach(function (n, i) {
        var a = -Math.PI / 2 + i * 2 * Math.PI / concepts.length;
        pos[n.id] = { x: cx + 72 * Math.cos(a), y: cy + 57 * Math.sin(a) };
      });
      var focus = this.state.graphFocus, selected = this.state.selectedId;
      var active = focus || selected;
      function connected(e) { return active && (e[0] === active || e[1] === active); }
      var svg = '<svg class="kg-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="知识点串联导航图">';
      svg += '<rect x="1" y="1" width="' + (W - 2) + '" height="' + (H - 2) + '" rx="18" fill="#fbf8f0" stroke="#e3d9c6"/>';
      g.edges.forEach(function (e) {
        var a = pos[e[0]], b = pos[e[1]]; if (!a || !b) return;
        var on = connected(e);
        svg += '<line x1="' + a.x.toFixed(1) + '" y1="' + a.y.toFixed(1) + '" x2="' + b.x.toFixed(1) + '" y2="' + b.y.toFixed(1) + '" stroke="' + (on ? '#d58a2e' : '#9fb8ae') + '" stroke-width="' + (on ? 2.6 : 1.1) + '" stroke-opacity="' + (active ? (on ? 0.95 : 0.25) : 0.5) + '"/>';
      });
      g.nodes.forEach(function (n) {
        var p = pos[n.id]; if (!p) return;
        var isModel = n.kind === 'model', isSel = n.id === selected, isFocus = n.id === focus;
        var r = isModel ? 20 : 24;
        var fill = isModel ? (isSel ? '#0b5f56' : '#178477') : (isFocus ? '#ffcf7a' : '#f7e4c1');
        var stroke = isModel ? '#0b4d46' : '#c89545';
        var txt = isModel ? '#ffffff' : '#5b3e15';
        var font = n.label.length >= 4 ? 8.5 : (n.label.length >= 3 ? 9.5 : 11.5);
        svg += '<g class="kg-node' + (isSel ? ' selected' : '') + '" data-node="' + n.id + '" style="cursor:pointer">';
        if (isSel || isFocus) svg += '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="' + (r + 4.5) + '" fill="none" stroke="#f0a93a" stroke-width="2" opacity="0.85"/>';
        svg += '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="' + r + '" fill="' + fill + '" stroke="' + stroke + '" stroke-width="1.4"/>';
        svg += '<text x="' + p.x.toFixed(1) + '" y="' + (p.y + 0.5).toFixed(1) + '" text-anchor="middle" dominant-baseline="central" font-size="' + font + '" font-weight="700" fill="' + txt + '" font-family="Microsoft YaHei,PingFang SC,sans-serif" style="pointer-events:none">' + esc(n.label) + '</text></g>';
      });
      svg += '</svg>';
      var html = '<div class="graph-head"><span class="type-chip">知识图谱</span><span class="graph-count">9 模型 · 6 概念 · 19 关联</span></div>';
      html += '<p class="graph-intro">点击模型节点可直接翻页并定位到对应模型；点击金色概念节点可查看它连接的所有知识点。</p>';
      html += '<div class="graph-legend"><span><i class="lg model"></i>可交互模型</span><span><i class="lg concept"></i>核心概念</span><span class="lg-tip">亮线 = 当前关联</span></div>';
      html += svg;
      // 关联列表
      var listTitle = '', listItems = [];
      if (focus) {
        var fn = g.nodes.filter(function (n) { return n.id === focus; })[0];
        if (fn) {
          listTitle = '概念 · ' + fn.label;
          var rels = this.relatedOf(focus);
          listItems = rels.map(function (r) { var m = D.models[r.id] || g.nodes.filter(function (n) { return n.id === r.id; })[0]; return { id: r.id, label: m ? (m.cn || m.label) : r.id, sub: r.rel, kind: m && m.type ? 'model' : 'concept' }; });
          html += '<div class="graph-focus-card"><div class="gf-title">' + esc(fn.label) + '</div><p>' + esc(fn.desc) + '</p></div>';
        }
      } else if (selected) {
        var sm = D.models[selected]; listTitle = '与「' + sm.cn + '」相关';
        var rs = this.relatedOf(selected);
        listItems = rs.map(function (r) { var m = D.models[r.id] || g.nodes.filter(function (n) { return n.id === r.id; })[0]; return { id: r.id, label: m ? (m.cn || m.label) : r.id, sub: r.rel, kind: m && m.type ? 'model' : 'concept' }; });
      } else {
        listTitle = '从核心概念出发';
        listItems = concepts.map(function (c) { return { id: c.id, label: c.label, sub: c.desc, kind: 'concept' }; });
      }
      html += '<div class="section-label"><span>' + esc(listTitle) + '</span><i></i></div><div class="graph-list">';
      listItems.forEach(function (it) {
        html += '<button class="graph-item" data-node="' + it.id + '"><span class="gi-kind ' + it.kind + '">' + (it.kind === 'model' ? '模型' : '概念') + '</span><span class="gi-label">' + esc(it.label) + '</span><small>' + esc(it.sub) + ' →</small></button>';
      });
      html += '</div>';
      if (this.state.graphFocus) html += '<button class="graph-clear" data-graph-clear="1">返回当前模型的关联</button>';
      el.innerHTML = html;
    },
    onGraphClick: function (e) {
      var clear = e.target.closest('[data-graph-clear]');
      if (clear) { this.state.graphFocus = null; this.renderGraphTab(); return; }
      var nodeEl = e.target.closest('[data-node]'); if (!nodeEl) return;
      var id = nodeEl.getAttribute('data-node');
      var node = D.graph.nodes.filter(function (n) { return n.id === id; })[0]; if (!node) return;
      if (node.kind === 'model') { this.state.graphFocus = null; this.jumpToModel(id, { openTab: 'model' }); }
      else { this.state.graphFocus = (this.state.graphFocus === id ? null : id); this.renderGraphTab(); }
    },

    // ---------- 事件绑定 ----------
    bindUI: function () {
      var self = this, stage = this.stage;
      $('btnZoom').addEventListener('click', function () { stage.zoomIn(); });
      $('btnTop').addEventListener('click', function () { stage.topView(); });
      $('btnReset').addEventListener('click', function () { stage.resetView(); });
      $('btnPrev').addEventListener('click', function () { self.goPrev(); });
      $('btnNext').addEventListener('click', function () { self.goNext(); });
      Array.prototype.forEach.call(document.querySelectorAll('.ptab'), function (b) {
        b.addEventListener('click', function () { self.setTab(b.getAttribute('data-tab')); });
      });
      $('tab-model').addEventListener('click', function (e) {
        var a = e.target.closest('[data-action]');
        if (a) {
          var act = a.getAttribute('data-action');
          if (act === 'inspect' && self.state.selectedId) { self.openInspector(self.state.selectedId); return; }
          if (act === 'reset-model' && self.state.selectedId) { stage.resetModelTransform(self.state.selectedId); self.showToast('模型姿态与缩放已复位。'); return; }
          if (act === 'toggle-demo' && self.state.selectedId) { self.toggleModelDemo(self.state.selectedId); return; }
          if (act === 'open-graph') { self.setTab('graph'); return; }
        }
        var comp = e.target.closest('[data-comp]');
        if (comp && self.state.selectedId) { self.selectComponent(self.state.selectedId, comp.getAttribute('data-comp')); return; }
        var rel = e.target.closest('[data-related]');
        if (rel) {
          var rid = rel.getAttribute('data-related'), node = D.graph.nodes.filter(function (n) { return n.id === rid; })[0];
          if (node && node.kind === 'model') self.jumpToModel(rid, { openTab: 'model' });
          else { self.state.graphFocus = rid; self.setTab('graph'); }
        }
      });
      $('tab-quiz').addEventListener('click', function (e) {
        var pt = e.target.closest('[data-quiz-page]');
        if (pt) { self.setActivePage(+pt.getAttribute('data-quiz-page'), { openTab: 'quiz' }); return; }
        var jump = e.target.closest('[data-jump]');
        if (jump) { self.jumpToModel(jump.getAttribute('data-jump'), { openTab: 'model' }); return; }
        var actEl = e.target.closest('[data-action]');
        if (actEl) {
          var act = actEl.getAttribute('data-action');
          if (act === 'retry-question') { var card = actEl.closest('[data-qid]'); if (card) self.retryQuestion(card.getAttribute('data-qid')); return; }
          if (act === 'reset-page-quiz') { self.resetPageQuiz(); return; }
          if (act === 'submit-fill') {
            var c = actEl.closest('[data-qid]'); if (!c) return;
            var qid = c.getAttribute('data-qid'), inp = c.querySelector('.fill-input');
            var q = self.findQuestion(qid); if (q && inp) self.answerQuestion(q, inp.value);
            return;
          }
        }
        var opt = e.target.closest('[data-opt]');
        if (opt && !opt.classList.contains('locked')) {
          var card2 = opt.closest('[data-qid]'); if (!card2) return;
          var q2 = self.findQuestion(card2.getAttribute('data-qid')); if (q2) self.answerQuestion(q2, opt.getAttribute('data-opt'));
        }
      });
      $('tab-quiz').addEventListener('keydown', function (e) {
        if (e.key !== 'Enter') return;
        var inp = e.target.closest('.fill-input'); if (!inp) return;
        e.preventDefault();
        var c = inp.closest('[data-qid]'); if (!c) return;
        var q = self.findQuestion(c.getAttribute('data-qid')); if (q) self.answerQuestion(q, inp.value);
      });
      $('tab-graph').addEventListener('click', this.onGraphClick.bind(this));
      // 顶部
      $('btnEgg').addEventListener('click', function () { self.openEgg(); });
      $('btnToc').addEventListener('click', function () { self.openModal($('tocModal')); });
      $('tocClose').addEventListener('click', function () { self.closeModal($('tocModal')); });
      $('tocModal').addEventListener('click', function (e) { if (e.target === $('tocModal')) self.closeModal($('tocModal')); });
      $('btnResetProgress').addEventListener('click', function () { self.resetAllProgress(); });
      // 重置确认弹窗 + 撤销
      $('confirmOk').addEventListener('click', function () {
        var cb = self._confirmCb; var modal = $('confirmModal');
        if (modal) modal.classList.add('hidden'); self._confirmCb = null;
        if (cb) try { cb(); } catch (e) { console.error(e); }
      });
      $('confirmCancel').addEventListener('click', function () { self.closeConfirm(); });
      $('confirmModal').addEventListener('click', function (e) { if (e.target === $('confirmModal')) self.closeConfirm(); });
      $('toast').addEventListener('click', function (e) {
        if (e.target.closest('[data-action="undo-reset"]')) { self.undoReset(); }
      });
      // 标签页键盘方向键（roving tabindex）
      Array.prototype.forEach.call(document.querySelectorAll('.ptab'), function (b) {
        b.addEventListener('keydown', function (e) {
          if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft' && e.key !== 'Home' && e.key !== 'End') return;
          var tabs = Array.prototype.slice.call(document.querySelectorAll('.ptab'));
          var i = tabs.indexOf(b); if (i < 0) return;
          e.preventDefault(); e.stopPropagation();
          var ni = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
          tabs[ni].focus(); self.setTab(tabs[ni].getAttribute('data-tab'));
        });
      });
      // 舞台提示
      $('stage').addEventListener('pointermove', function (e) { self.state.pointer.x = e.clientX; self.state.pointer.y = e.clientY; if (self.state.hoverInfo) self.positionHoverTip(); });
      $('stage').addEventListener('pointerleave', function () { self.hideHoverTip(); });
      // 侧栏知识图谱按钮
      $('railGraph').addEventListener('click', function () { self.state.graphFocus = null; self.setTab('graph'); });
      // 检视弹窗
      $('inspectClose').addEventListener('click', function () { self.closeInspector(); });
      $('inspectModal').addEventListener('click', function (e) { if (e.target === $('inspectModal')) self.closeInspector(); });
      $('inspectInfo').addEventListener('click', function (e) {
        var a = e.target.closest('[data-action]'); if (!a) return;
        var act = a.getAttribute('data-action');
        if (act === 'inspect-reset') self.resetInspect();
        else if (act === 'inspect-toggle' && self.inspect && self.inspect.api) { self.inspect.api.toggle(); self.updateInspectDemo(); }
      });
      // 全局键盘
      window.addEventListener('keydown', function (e) {
        if (self.egg && self.egg.openState) return;
        var tag = (e.target && e.target.tagName || '').toLowerCase();
        if (tag === 'input' || tag === 'textarea') return;
        if (!$('confirmModal').classList.contains('hidden')) {
          if (e.key === 'Escape') self.closeConfirm();
          return;
        }
        if (!$('inspectModal').classList.contains('hidden')) {
          if (e.key === 'Escape') self.closeInspector();
          return;
        }
        if (!$('tocModal').classList.contains('hidden')) { if (e.key === 'Escape') self.closeModal($('tocModal')); return; }
        var keysModal = $('keysModal');
        if (keysModal && !keysModal.classList.contains('hidden')) { if (e.key === 'Escape' || e.key === '?') self.toggleKeysHelp(); return; }
        if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); self.goNext(); }
        else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); self.goPrev(); }
        else if (e.key === '+' || e.key === '=') { stage.zoomIn(); }
        else if (e.key === '-' || e.key === '_') { if (stage.zoomOut) stage.zoomOut(); else stage.zoomIn(); }
        else if (e.key === '0') { stage.resetView(); }
        else if (e.key === 'p' || e.key === 'P') { if (self._pdfToggleOnePage) self._pdfToggleOnePage(); }
        else if (e.key === '[') { e.preventDefault(); if (self.chapterJump) self.chapterJump(-1); }
        else if (e.key === ']') { e.preventDefault(); if (self.chapterJump) self.chapterJump(1); }
        else if (e.key === 'Home') { e.preventDefault(); if (self.jumpEdge) self.jumpEdge(0); }
        else if (e.key === 'End') { e.preventDefault(); if (self.jumpEdge) self.jumpEdge(1); }
        else if (e.key === '?' || (e.key === '/' && e.shiftKey)) { e.preventDefault(); self.toggleKeysHelp(); }
      });
      window.addEventListener('resize', function () { self.applyLayout(); requestAnimationFrame(function () { stage.resize(); }); });
    },
    findQuestion: function (qid) {
      for (var pk in D.quizzes) { var arr = D.quizzes[pk]; for (var i = 0; i < arr.length; i++) if (arr[i].id === qid) return arr[i]; }
      return null;
    },
    resetAllProgress: function () {
      var self = this;
      var nCorrect = Object.keys(this.state.correct).length, nAttempts = Object.keys(this.state.attempts).length;
      if (!nCorrect && !nAttempts) { this.showToast('当前没有可重置的学习记录。'); return; }
      this.confirmDialog('重置学习进度？', '将清除 ' + nCorrect + ' 条热身答对记录与 ' + nAttempts + ' 条作答尝试，并广播给已接入的宿主。重置前会自动保存快照，可在 12 秒内撤销。', '确认重置', function () {
        self.state.undoSnapshot = {
          at: Date.now(), correct: JSON.parse(JSON.stringify(self.state.correct)), attempts: JSON.parse(JSON.stringify(self.state.attempts))
        };
        try { localStorage.setItem(STORE_KEY_UNDO, JSON.stringify(self.state.undoSnapshot)); } catch (e) { }
        self.state.correct = {}; self.state.attempts = {}; self.state.quizFeedback = {};
        self.saveProgress(); self.updateMasteryUI(); self.renderActiveTab();
        self.showUndoToast('学习进度已重置（清除 ' + nCorrect + ' 条答对记录），可撤销', 12000);
      });
    },
    undoReset: function () {
      var snap = this.state.undoSnapshot;
      if (!snap || !snap.correct) { try { snap = JSON.parse(localStorage.getItem(STORE_KEY_UNDO) || 'null'); } catch (e) { snap = null; } }
      if (!snap || !snap.correct) { this.showToast('没有可撤销的重置。'); return; }
      this.state.correct = snap.correct || {}; this.state.attempts = snap.attempts || {}; this.state.quizFeedback = {};
      this.state.undoSnapshot = null;
      try { localStorage.removeItem(STORE_KEY_UNDO); } catch (e) { }
      this.saveProgress(); this.updateMasteryUI(); this.renderActiveTab();
      this.showToast('已撤销重置，恢复 ' + Object.keys(this.state.correct).length + ' 条热身答对记录。');
    },
    showUndoToast: function (msg, ms) {
      var t = $('toast'); if (!t) return;
      t.innerHTML = esc(msg) + ' <button class="toast-undo" data-action="undo-reset">撤销</button>';
      t.classList.remove('hidden'); t.classList.add('show');
      clearTimeout(this._toastTimer);
      this._toastTimer = setTimeout(function () { t.classList.remove('show'); setTimeout(function () { t.classList.add('hidden'); }, 260); }, ms || 8000);
    },
    confirmDialog: function (title, text, okLabel, onOk) {
      var modal = $('confirmModal');
      if (!modal) { if (root.confirm && root.confirm(text)) onOk(); return; }
      $('confirmTitle').textContent = title || '请确认';
      $('confirmText').textContent = text || '';
      $('confirmOk').textContent = okLabel || '确认';
      this._confirmCb = onOk;
      this._confirmReturn = document.activeElement;
      modal.classList.remove('hidden');
      try { $('confirmCancel').focus(); } catch (e) { }
    },
    closeConfirm: function () {
      var modal = $('confirmModal'); if (!modal) return;
      modal.classList.add('hidden'); this._confirmCb = null;
      try { if (this._confirmReturn && this._confirmReturn.focus) this._confirmReturn.focus(); } catch (e) { }
    },
    applyLayout: function () {
      var w = window.innerWidth;
      var px = 0;
      if (w <= 820) px = 0;
      else if (w >= 1220) {
        var panelW = w >= 1320 ? 364 : 342;
        px = (panelW + 18 - (18 + 208)) / 2;
      } else if (w >= 1100) px = (342 + 18) / 2;
      else px = (326 + 14) / 2;
      this.stage.setViewShiftPx(px);
    },

    // ---------- 悬停提示 ----------
    onHover: function (info) {
      this.state.hoverInfo = info || null;
      var tip = $('hoverTip');
      if (!info) { tip.classList.remove('show'); return; }
      var text = '';
      if (info.type === 'model') {
        var m = D.models[info.modelId];
        if (info.componentId) {
          var comp = (m.components || []).filter(function (c) { return c.id === info.componentId; })[0];
          text = comp ? (comp.name + ' · ' + comp.role + ' · 点击查看原理') : m.cn + ' · 点击选择';
        } else if (info.atom) text = info.atom.name + '原子 ' + info.atom.symbol + ' · 点击高亮并查看键长/键角';
        else if (info.bondLen) {
          var bm = D.models[info.modelId] || D.models[this.state.selectedId];
          text = '共价键 · 键长 ' + (X.Provenance ? X.Provenance.fmtLength(bm, Number(info.bondLen)) : (Number(info.bondLen).toFixed(3) + ' Å')) + ' · 点击原子可查看相连的键长/键角';
        }
        else text = m.cn + ' ' + (m.type === 'molecule' ? '· 拖拽旋转 / 滚轮缩放 / 点击选择' : '· 点击选择 / 拖拽旋转');
      } else if (info.type === 'keyword') {
        var km = D.models[info.target]; text = '知识串联：' + info.term + ' → ' + (km ? km.cn + ' ' + km.name : info.target);
      } else if (info.type === 'quiz') text = '打开本页概念热身 · 即时反馈解析';
      else if (info.type === 'corner') text = '按住并拖拽页角翻页';
      tip.textContent = text;
      tip.classList.add('show');
      this.positionHoverTip();
    },
    positionHoverTip: function () {
      var tip = $('hoverTip'), p = this.state.pointer;
      var x = Math.min(window.innerWidth - tip.offsetWidth - 14, p.x + 18), y = Math.min(window.innerHeight - tip.offsetHeight - 14, p.y + 20);
      tip.style.left = Math.max(8, x) + 'px'; tip.style.top = Math.max(8, y) + 'px';
    },
    hideHoverTip: function () { var tip = $('hoverTip'); if (tip) tip.classList.remove('show'); this.state.hoverInfo = null; },

    // ---------- 弹窗 / Toast ----------
    openModal: function (el) {
      this._modalReturn = document.activeElement;
      el.classList.remove('hidden');
      var f = el.querySelector('button, [href], input, select, textarea'); if (f) { try { f.focus(); } catch (e) { } }
    },
    closeModal: function (el) {
      el.classList.add('hidden');
      try { if (this._modalReturn && this._modalReturn.focus) this._modalReturn.focus(); } catch (e) { }
    },
    // 键盘快捷键帮助（? 呼出；全书模式额外显示跳章/首末页等条目）
    toggleKeysHelp: function () {
      var modal = $('keysModal');
      if (!modal) {
        modal = document.createElement('div');
        modal.id = 'keysModal'; modal.className = 'modal hidden';
        modal.setAttribute('role', 'dialog'); modal.setAttribute('aria-modal', 'true'); modal.setAttribute('aria-label', '键盘快捷键帮助');
        modal.innerHTML = '<div class="keys-card"><div class="modal-head"><div><span class="eyebrow">SHORTCUTS</span><h2>键盘快捷键</h2></div><button class="icon-close" data-keys-close aria-label="关闭快捷键帮助">✕</button></div><div class="keys-grid" id="keysGrid"></div><div class="keys-note" id="keysNote"></div></div>';
        document.body.appendChild(modal);
        modal.addEventListener('click', function (e) { if (e.target === modal || e.target.closest('[data-keys-close]')) self_closeKeys(); });
        function self_closeKeys() { App.closeModal($('keysModal')); }
      }
      if (!modal.classList.contains('hidden')) { this.closeModal(modal); return; }
      var pdf = !!(D && D.isPDFBook);
      var rows = [
        ['← / →', '上一页 / 下一页'],
        ['PageUp / PageDown', '翻页（同方向键）'],
        ['+ / −', '放大 / 缩小视角'],
        ['0', '复位视角'],
        ['拖右下页角', '手动翻页'],
        ['T', '文字阅读版（无障碍）'],
        ['?', '打开本帮助']
      ];
      if (pdf) {
        rows.push(['[ / ]', '上一章 / 下一章起始页']);
        rows.push(['Home / End', '全书第一页 / 最后一页']);
        rows.push(['P', '单页近读开关']);
      }
      $('keysGrid').innerHTML = rows.map(function (r) {
        return '<div class="keys-row"><span class="keys-keys">' + r[0].split(' / ').map(function (k) { return '<kbd>' + esc(k) + '</kbd>'; }).join('') + '</span><span class="keys-desc">' + esc(r[1]) + '</span></div>';
      }).join('');
      $('keysNote').textContent = pdf ? '提示：点击顶部阅读进度条或底部页码条可快速跳页；左栏章节列表直达任意章节。' : '提示：全书模式下还支持 [ ] 跳章、Home / End 首末页与顶部阅读进度条快速定位。';
      this.openModal(modal);
    },
    showToast: function (msg, ms) {
      var t = $('toast'); if (!t) return;
      t.textContent = msg; t.classList.remove('hidden'); t.classList.add('show');
      clearTimeout(this._toastTimer);
      this._toastTimer = setTimeout(function () { t.classList.remove('show'); setTimeout(function () { t.classList.add('hidden'); }, 260); }, ms || 3200);
    },

    // ---------- 模型检视台 ----------
    openInspector: function (id) {
      var self = this, model = D.models[id]; if (!model) return;
      $('inspectTitle').textContent = model.cn + ' · ' + model.name;
      $('inspectEyebrow').textContent = model.type === 'molecule' ? '3D 分子检视台' : '3D 实验装置检视台';
      var subD = function (s) { return String(s || '').replace(/\d+/g, function (d) { return d.replace(/./g, function (c) { return '₀₁₂₃₄₅₆₇₈₉'[+c]; }); }); };
      var tidy = X.Provenance ? X.Provenance.tidyNote : function (s) { return s || ''; };
      var metrics = model.metrics.map(function (x) { return '<div class="metric"><div class="metric-value">' + esc(x.label === '分子式' ? subD(x.value) : x.value) + '</div><div class="metric-label">' + esc(x.label) + '</div><div class="metric-note">' + esc(tidy(x.note || '')) + '</div></div>'; }).join('');
      var info = '<div class="inspect-tagline">' + esc(model.tagline) + '</div><div class="metrics inspect-metrics">' + metrics + '</div>';
      if (X.Provenance) info += X.Provenance.blockHtml(model);
      if (model.equation) info += '<div class="equation-box">' + esc(model.equation) + '</div>';
      info += '<div class="principle-card">' + esc(model.principle) + '</div>';
      var html = info;
      if (model.type === 'apparatus') {
        html += '<div class="demo-card"><div class="demo-row"><button class="demo-btn" id="inspectDemoBtn" data-action="inspect-toggle"><span class="demo-dot"></span><span id="inspectDemoLabel">开始演示</span></button><span class="demo-state" id="inspectDemoState"></span></div><div class="demo-reading" id="inspectDemoReading"></div></div>';
      }
      html += '<div class="inspect-buttons"><button class="btn-ghost" data-action="inspect-reset">复位视角与旋转</button></div>';
      $('inspectInfo').innerHTML = html;
      this.initInspector();
      this.ensureInspectHud();
      var tipEl = $('inspectTip');
      if (tipEl) tipEl.innerHTML = model.type === 'molecule'
        ? '<span>拖拽旋转</span><span>滚轮缩放</span><span>点击原子测键长 / 键角</span>'
        : '<span>拖拽旋转</span><span>滚轮缩放</span><span>点击右侧按钮触发动态演示</span>';
      this._inspectReturn = document.activeElement;
      $('inspectModal').classList.remove('hidden');
      try { $('inspectClose').focus(); } catch (e) { }
      var ins = this.inspect;
      if (ins.object) { ins.scene.remove(ins.object.root); X.Chem.disposeObject(ins.object.root); ins.object = null; ins.api = null; }
      var built = X.Chem.build(model, 'inspect');
      ins.object = built; ins.api = built.api || null; ins.model = model;
      ins.picks = [];
      ins.pivot = built.pivot; ins.orient = built.orient;
      ins.rot = { x: 0, y: model.type === 'apparatus' ? -0.28 : 0 };
      built.pivot.rotation.set(ins.rot.x, ins.rot.y, 0);
      // 自适应相机距离
      var maxDim = Math.max(built.size.x, built.size.y, built.size.z) || 2;
      var fov = 36, half = fov * Math.PI / 360;
      ins.baseDist = (maxDim * 0.5) / Math.tan(half) * 1.12 + 0.2;
      ins.zoom = 1; ins.time = 0; ins.userRotated = false; ins.dragging = false;
      built.pivot.position.set(0, 0, 0);
      ins.scene.add(built.root);
      ins.root = built.root;
      this.updateInspectHud(ins);
      $('inspectModal').classList.remove('hidden');
      this.updateInspectDemo();
      requestAnimationFrame(function () { self.resizeInspector(); ins.lastT = performance.now(); ins.open = true; self.inspectLoop(); });
    },
    initInspector: function () {
      if (this.inspect) return;
      var canvas = $('inspectCanvas');
      var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.outputEncoding = THREE.sRGBEncoding; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.setClearColor(0x000000, 0);
      var scene = new THREE.Scene();
      scene.add(new THREE.HemisphereLight(0xfff8ee, 0x5c5c50, 0.55));
      var key = new THREE.DirectionalLight(0xfff6ea, 0.80); key.position.set(-3.5, 5, 6); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); scene.add(key);
      var fill = new THREE.DirectionalLight(0xdceaff, 0.16); fill.position.set(4, 2, 3); scene.add(fill);
      var camera = new THREE.PerspectiveCamera(36, 1, 0.05, 60);
      var ins = this.inspect = { renderer: renderer, scene: scene, camera: camera, canvas: canvas, open: false, zoom: 1, baseDist: 5, rot: { x: 0, y: 0 }, dragging: false, lastX: 0, lastY: 0, time: 0, object: null, api: null };
      var self = this;
      canvas.addEventListener('pointerdown', function (e) {
        ins.dragging = true; ins.lastX = e.clientX; ins.lastY = e.clientY; ins.moved = false; ins.userRotated = true;
        ins.downX = e.clientX; ins.downY = e.clientY;
        try { canvas.setPointerCapture(e.pointerId); } catch (err) { }
      });
      canvas.addEventListener('pointermove', function (e) {
        if (!ins.dragging) return;
        var dx = e.clientX - ins.lastX, dy = e.clientY - ins.lastY; ins.lastX = e.clientX; ins.lastY = e.clientY;
        if (Math.abs(dx) + Math.abs(dy) > 1) ins.moved = true;
        ins.rot.y += dx * 0.012; ins.rot.x = Math.max(-1.25, Math.min(1.25, ins.rot.x + dy * 0.01));
      });
      canvas.addEventListener('pointerup', function (e) {
        var wasDrag = ins.moved, dragging = ins.dragging; ins.dragging = false;
        if (dragging && !wasDrag) self.pickInspectAtom(e.clientX, e.clientY);
      });
      canvas.addEventListener('pointercancel', function () { ins.dragging = false; });
      canvas.addEventListener('wheel', function (e) { e.preventDefault(); ins.zoom = Math.max(0.55, Math.min(2.2, ins.zoom * (e.deltaY > 0 ? 1.08 : 0.925))); }, { passive: false });
      window.addEventListener('resize', function () { if (ins.open) self.resizeInspector(); });
      this._inspectAnim = this.inspectLoop.bind(this);
    },
    ensureInspectHud: function () {
      var wrap = document.querySelector('.inspect-canvas-wrap'); if (!wrap) return null;
      var hud = document.getElementById('inspectMeasure');
      if (!hud) {
        hud = document.createElement('div'); hud.id = 'inspectMeasure'; hud.className = 'inspect-measure'; hud.setAttribute('aria-live', 'polite');
        wrap.appendChild(hud);
        var self = this;
        hud.addEventListener('click', function (e) {
          var b = e.target.closest('[data-action="inspect-clear"]');
          if (b && self.inspect) self.clearInspectPicks(self.inspect);
        });
      }
      return hud;
    },
    clearInspectPicks: function (ins) {
      if (!ins) return;
      (ins.picks || []).forEach(function (mesh) {
        var sh = mesh.userData.__pickShell;
        if (sh) { mesh.remove(sh); if (sh.geometry) sh.geometry.dispose(); if (sh.material) sh.material.dispose(); delete mesh.userData.__pickShell; }
      });
      ins.picks = [];
      this.updateInspectHud(ins);
    },
    addPickShell: function (mesh) {
      if (mesh.userData.__pickShell) return;
      var pr = (mesh.geometry && mesh.geometry.parameters && mesh.geometry.parameters.radius) || 0.12;
      // 背面外壳做描边光环：只露出一圈金色轮廓，不遮挡原子本身的 CPK 配色
      var sh = new THREE.Mesh(new THREE.SphereGeometry(pr * 1.24, 32, 24), new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.BackSide }));
      sh.renderOrder = 30; sh.userData.isPickMarker = true;
      mesh.add(sh); mesh.userData.__pickShell = sh;
    },
    pickInspectAtom: function (clientX, clientY) {
      var ins = this.inspect; if (!ins || !ins.object || !ins.object.built || !ins.object.built.atoms) return;
      var r = ins.canvas.getBoundingClientRect();
      var n = { x: ((clientX - r.left) / r.width) * 2 - 1, y: -((clientY - r.top) / r.height) * 2 + 1 };
      if (!ins.raycaster) ins.raycaster = new THREE.Raycaster();
      ins.raycaster.setFromCamera(n, ins.camera);
      var hits = ins.raycaster.intersectObjects(ins.object.built.atoms, false);
      if (!hits.length) return;
      this.toggleInspectPick(ins, hits[0].object);
    },
    toggleInspectPick: function (ins, mesh) {
      if (!mesh || !mesh.userData || !mesh.userData.atom || !ins) return;
      if (!ins.picks) ins.picks = [];
      var at = ins.picks.indexOf(mesh);
      if (at >= 0) {
        var sh = mesh.userData.__pickShell;
        if (sh) { mesh.remove(sh); if (sh.geometry) sh.geometry.dispose(); if (sh.material) sh.material.dispose(); delete mesh.userData.__pickShell; }
        ins.picks.splice(at, 1);
      } else {
        if (ins.picks.length >= 3) {
          // 超过 3 个时自动清空重选，保证第 2 个原子始终是键角顶点
          var old = ins.picks.slice(); ins.picks = [];
          old.forEach(function (m) { var s = m.userData.__pickShell; if (s) { m.remove(s); if (s.geometry) s.geometry.dispose(); if (s.material) s.material.dispose(); delete m.userData.__pickShell; } });
        }
        ins.picks.push(mesh); this.addPickShell(mesh);
      }
      ins.userRotated = true;
      this.updateInspectHud(ins);
    },
    updateInspectHud: function (ins) {
      var hud = document.getElementById('inspectMeasure'); if (!hud) return;
      if (!ins || !ins.model || ins.model.type !== 'molecule') { hud.style.display = 'none'; return; }
      hud.style.display = '';
      var picks = ins.picks || [];
      function nm(mesh) { var a = mesh.userData.atom; return a.symbol + (a.index + 1) + ' ' + a.name; }
      function dist(a, b) { var p = a.userData.atom.pos, q = b.userData.atom.pos; return Math.sqrt(Math.pow(p[0] - q[0], 2) + Math.pow(p[1] - q[1], 2) + Math.pow(p[2] - q[2], 2)); }
      function bondOrder(i, j) {
        var g = ins.model.graph; if (!g || !g.b) return 0;
        for (var k = 0; k < g.b.length; k++) { var b = g.b[k]; if ((b[0] === i && b[1] === j) || (b[1] === i && b[0] === j)) return Number(b[2]) || 1; }
        return 0;
      }
      function orderName(o) { return o === 1.5 || o === 1.6 ? '芳香键' : o === 2 ? '双键' : o === 3 ? '三键' : o ? '单键' : '未直接成键'; }
      var fLen0 = X.Provenance ? function (v) { return X.Provenance.fmtLength(ins.model, v); } : function (v) { return v.toFixed(3) + ' Å'; };
      var fAng0 = X.Provenance ? function (v) { return X.Provenance.fmtAngle(ins.model, v); } : function (v) { return v.toFixed(1) + '°'; };
      var html = '<div class="im-title"><span>原子测量</span><button class="im-clear" data-action="inspect-clear"' + (picks.length ? '' : ' disabled') + '>清除测量</button></div>';
      if (!picks.length) {
        html += '<p>点击模型上的原子：选 <b>2</b> 个测键长，选 <b>3</b> 个测键角（第 2 个为顶点）</p>';
      } else if (picks.length === 1) {
        html += '<p>已选 ① <b>' + esc(nm(picks[0])) + '</b>　再选 1 个原子测键长</p>';
      } else if (picks.length === 2) {
        var o = bondOrder(picks[0].userData.atom.index, picks[1].userData.atom.index);
        html += '<p>① ' + esc(nm(picks[0])) + '　② ' + esc(nm(picks[1])) + '</p>';
        html += '<p class="im-result">距离 = <strong>' + esc(fLen0(dist(picks[0], picks[1]))) + '</strong>' + (o ? ' · ' + orderName(o) : '') + '</p>';
        html += '<p class="im-prov">' + esc(X.Provenance ? X.Provenance.of(ins.model).hint : '') + '</p>';
        html += '<p class="im-hint">再选 1 个原子测键角</p>';
      } else {
        var a = picks[0].userData.atom.pos, v = picks[1].userData.atom.pos, c = picks[2].userData.atom.pos;
        var u = [a[0] - v[0], a[1] - v[1], a[2] - v[2]], w = [c[0] - v[0], c[1] - v[1], c[2] - v[2]];
        var nu = Math.sqrt(u[0] * u[0] + u[1] * u[1] + u[2] * u[2]), nw = Math.sqrt(w[0] * w[0] + w[1] * w[1] + w[2] * w[2]);
        var cs = Math.max(-1, Math.min(1, (u[0] * w[0] + u[1] * w[1] + u[2] * w[2]) / (nu * nw || 1)));
        var deg = Math.acos(cs) * 180 / Math.PI;
        html += '<p>∠ ' + esc(nm(picks[0])) + ' — <b>' + esc(nm(picks[1])) + '</b> — ' + esc(nm(picks[2])) + '</p>';
        html += '<p class="im-result">键角 = <strong>' + esc(fAng0(deg)) + '</strong></p>';
        html += '<p class="im-hint">键长 ' + esc(fLen0(dist(picks[0], picks[1]))) + ' · ' + esc(fLen0(dist(picks[1], picks[2]))) + '</p>';
        html += '<p class="im-prov">' + esc(X.Provenance ? X.Provenance.of(ins.model).hint : '') + '</p>';
      }
      hud.innerHTML = html;
    },
    resizeInspector: function () {
      var ins = this.inspect; if (!ins) return;
      var w = ins.canvas.parentElement.clientWidth, h = ins.canvas.parentElement.clientHeight;
      if (!w || !h) return;
      ins.renderer.setSize(w, h, false); ins.camera.aspect = w / h; ins.camera.updateProjectionMatrix();
    },
    resetInspect: function () {
      var ins = this.inspect; if (!ins) return;
      ins.rot = { x: 0, y: ins.model.type === 'apparatus' ? -0.28 : 0 }; ins.zoom = 1; ins.userRotated = false;
      this.clearInspectPicks(ins);
    },
    updateInspectDemo: function () {
      var ins = this.inspect; if (!ins || !ins.model) return;
      var id = ins.model.id, api = ins.api, label = $('inspectDemoLabel');
      if (!api || !label) return;
      var on = api.isOn ? api.isOn() : false;
      if (id === 'galvanic') { label.textContent = on ? '断开开关 · 停止演示' : '闭合开关 · 开始演示'; $('inspectDemoState').textContent = on ? '回路闭合 · 电流表偏转' : '回路断开'; $('inspectDemoReading').textContent = ''; }
      else if (id === 'distillation') { label.textContent = on ? '熄灭酒精灯 · 停止加热' : '点燃酒精灯 · 开始蒸馏'; $('inspectDemoState').textContent = on ? '加热中 · 蒸气冷凝' : '未加热'; $('inspectDemoReading').textContent = '馏出液收集进度 ' + Math.round((api.getProgress ? api.getProgress() : 0) * 100) + '%'; }
      else if (id === 'titration') { var p = api.getProgress ? api.getProgress() : 0; label.textContent = on ? '关闭旋塞 · 暂停滴定' : (p >= 0.999 ? '重新装液 · 再次滴定' : '打开旋塞 · 开始滴定'); $('inspectDemoState').textContent = on ? '滴定中' : (p >= 0.999 ? '已达到终点' : '旋塞关闭'); $('inspectDemoReading').textContent = '已滴加 ' + api.getReading() + ' / 20.00 mL'; }
      var btn = $('inspectDemoBtn'); if (btn) btn.classList.toggle('on', on);
    },
    inspectLoop: function () {
      var ins = this.inspect; if (!ins || !ins.open) return;
      var now = performance.now(); var dt = Math.min(0.05, Math.max(0.001, (now - (ins.lastT || now)) / 1000)); ins.lastT = now; ins.time += dt;
      var reduce = false; try { reduce = !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { }
      if (ins.object) {
        if (!ins.dragging) {
          if (ins.model.type === 'molecule' && !ins.userRotated && !reduce) ins.rot.y += dt * 0.28;
          else if (ins.model.type === 'apparatus' && !reduce) ins.rot.y += dt * 0.1;
          ins.rot.x += (0 - ins.rot.x) * Math.min(1, dt * 1.2) * (ins.dragging ? 0 : 0.25);
        }
        ins.pivot.rotation.set(ins.rot.x, ins.rot.y, 0);
        if (ins.api && ins.api.update) ins.api.update(dt, ins.time);
      }
      var dist = ins.baseDist * ins.zoom;
      ins.camera.position.set(0, 0.35, dist);
      ins.camera.lookAt(0, 0.0, 0);
      ins.renderer.render(ins.scene, ins.camera);
      if (this.inspect && Math.floor(ins.time * 4) !== ins._lastTick) { ins._lastTick = Math.floor(ins.time * 4); this.updateInspectDemo(); }
      this.inspectRAF = requestAnimationFrame(this._inspectAnim);
    },
    closeInspector: function () {
      var ins = this.inspect; if (!ins) return;
      ins.open = false; cancelAnimationFrame(this.inspectRAF);
      $('inspectModal').classList.add('hidden');
      if (ins.object) { ins.scene.remove(ins.object.root); X.Chem.disposeObject(ins.object.root); ins.object = null; ins.api = null; }
      try { if (this._inspectReturn && this._inspectReturn.focus) this._inspectReturn.focus(); } catch (e) { }
    },

    // ---------- 蛋仔模式 ----------
    openEgg: function () {
      if (!this.egg) {
        this.egg = new X.EggLab($('eggModal'));
        var self = this;
        this.egg.onClose = function () { self.stage.setPaused(false); self.stage.resize(); self.stage.lastT = performance.now(); };
      }
      this.hideHoverTip();
      this.stage.setPaused(true);
      this.egg.open();
    }
  };

  function startApp() { if (!App._started) { App._started = true; App.init(); } }
  function scheduleStart() { setTimeout(startApp, 0); }
  function bootWatch() {
    if (X.BootReady) X.BootReady.then(scheduleStart, scheduleStart);
    else setTimeout(function () { if (X.BootReady) X.BootReady.then(scheduleStart, scheduleStart); else scheduleStart(); }, 0);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootWatch); else bootWatch();
  window.Xuebu.App = App;
})(window);


/* ===== src/pdfbook.js ===== */
/* ============================================================
 * 学补 · Clayden《有机化学》全书模式（1298 页）
 * - 内嵌 PDF.js 矢量渲染原书页（1:1 保留排版/字体/公式）
 * - 页面元数据、内链、关键词热区、随堂检测（gzip+pako 离线解码）
 * - 从教材矢量键线重建的 3D 分子骨架（按需实例化 / LRU 缓存）
 * - 图谱联动、教材出处索引、章节目录检索、页码直达
 * ============================================================ */
(function (root) {
  var X = root.Xuebu = root.Xuebu || {};
  if (!X.DATA) return;
  var D = X.DATA;

  // ---------- 基础工具 ----------
  function b64ToBytes(b64) {
    var bin = atob(b64), len = bin.length, bytes = new Uint8Array(len);
    for (var i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }
  function nowPerf() { return (root.performance && root.performance.now) ? root.performance.now() : Date.now(); }
  function fetchArrayBufferShared(url, opts) {
    var B = root.__SHARED_BUFS__ || (root.__SHARED_BUFS__ = {});
    if (B[url]) return B[url];
    var p = (B[url] ? Promise.resolve() : Promise.resolve().then(function () { return fetch(url, opts || { cache: 'force-cache' }); }).then(function (r) {
      if (!r || !r.ok) { var err = new Error('HTTP ' + (r && r.status)); err.status = r && r.status; throw err; }
      return r.arrayBuffer();
    }));
    B[url] = p;
    p.catch(function () { if (B[url] === p) delete B[url]; });
    return p;
  }
  // 读取 gzip JSON：优先内联（离线单文件），否则 fetch 外置静态文件（在线版 HTML 瘦身，见 ADR-002）
  function loadGzJson(inlineB64, extUrl) {
    if (inlineB64) return Promise.resolve(ungzFromB64(inlineB64));
    if (!extUrl) return Promise.reject(new Error('缺少数据源'));
    return fetchArrayBufferShared(extUrl, { cache: 'force-cache' }).then(function (ab) {
      var bytes = ab instanceof Uint8Array ? ab : new Uint8Array(ab);
      var raw = pako.ungzip(bytes);
      return JSON.parse(new TextDecoder('utf-8').decode(raw));
    });
  }
  function ungzFromB64(b64) {
    var raw = pako.ungzip(b64ToBytes(b64));
    return JSON.parse(new TextDecoder('utf-8').decode(raw));
  }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function pad(n, w) { n = String(n); while (n.length < (w || 2)) n = '0' + n; return n; }
  function subDigits(s) { return String(s || '').replace(/([A-Z])(\d+)/g, function (_, ch, ds) { var mp = { 0: '₀', 1: '₁', 2: '₂', 3: '₃', 4: '₄', 5: '₅', 6: '₆', 7: '₇', 8: '₈', 9: '₉' }; return ch + ds.split('').map(function (d) { return mp[d] || d; }).join(''); }); }
  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  // ---------- PDF 字节加载（离线内嵌 / 在线同源分片） ----------
  function loadPdfBytes() {
    if (root.__PDF_B64__) return Promise.resolve(b64ToBytes(root.__PDF_B64__));
    var parts = root.__PDF_PARTS__;
    if (parts && parts.length) {
      return Promise.all(parts.map(function (u) {
        return fetch(u, { cache: 'force-cache' }).then(function (r) { if (!r.ok) throw new Error('PDF 分片加载失败 ' + r.status); return r.arrayBuffer(); });
      })).then(function (bufs) {
        var total = 0; bufs.forEach(function (b) { total += b.byteLength; });
        var out = new Uint8Array(total), off = 0;
        bufs.forEach(function (b) { out.set(new Uint8Array(b), off); off += b.byteLength; });
        return out;
      });
    }
    return Promise.reject(new Error('未找到内嵌 PDF 数据'));
  }

  // 配置 PDF.js worker：在线版用独立静态 worker 文件；http(s) 单文件用内联源 Blob；file:// 退回主线程
  function setupPdfWorker(pdfjsLib) {
    var useWorker = false;
    try {
      if (root.__PDF_WORKER_SRC__) {
        pdfjsLib.GlobalWorkerOptions.workerSrc = root.__PDF_WORKER_SRC__;
        useWorker = true;
      } else if (root.location && root.location.protocol !== 'file:' && root.Worker) {
        var wel = document.getElementById('pdfjs-worker-source');
        if (wel && wel.textContent) {
          var wurl = URL.createObjectURL(new Blob([wel.textContent], { type: 'application/javascript' }));
          pdfjsLib.GlobalWorkerOptions.workerSrc = wurl;
          useWorker = true;
        }
      }
    } catch (e) { useWorker = false; }
    return useWorker;
  }

  // 带重试的分片全量下载（弱网/5xx/429 自动指数退避重试，默认每片 3 次）
  function fetchShardWithRetry(url, maxTries) {
    maxTries = maxTries || 3;
    var attempt = function (n) {
      return fetch(url, { cache: 'force-cache' }).then(function (r) {
        if (!r.ok) {
          if ((r.status >= 500 || r.status === 429 || r.status === 408) && n < maxTries) {
            return new Promise(function (res) { setTimeout(res, 300 * Math.pow(3, n - 1)); }).then(function () { return attempt(n + 1); });
          }
          throw new Error('PDF 分片加载失败 HTTP ' + r.status + ' (' + url + ')');
        }
        return r.arrayBuffer();
      }, function (netErr) {
        if (n < maxTries) return new Promise(function (res) { setTimeout(res, 300 * Math.pow(3, n - 1)); }).then(function () { return attempt(n + 1); });
        throw netErr;
      });
    };
    return attempt(1);
  }

  // 加载 PDF 文档：
  //  1) 在线分片 + PDFDataRangeTransport → 渐进 Range（首屏只拉需要的字节，P1-03）；失败自动回退全量
  //  2) 离线单文件 __PDF_B64__ → data 内联
  //  3) 其它 / Range 失败 → 全量分片拼接（带重试）
  function loadPdfDocument() {
    if (!root.pdfjsLib) return Promise.reject(new Error('PDF.js 库未加载'));
    var useWorker = setupPdfWorker(root.pdfjsLib);
    D.pdfParseMode = useWorker ? 'worker' : 'main';
    var opts = { verbosity: 0 };
    if (!useWorker) opts.disableWorker = true;
    var modeOverride = '';
    try { modeOverride = String(new URLSearchParams(root.location.search).get('pdfmode') || ''); } catch (e) { }
    if (root.__PDF_B64__) {
      D.pdfLoadMode = 'inline';
      opts.data = b64ToBytes(root.__PDF_B64__);
      return root.pdfjsLib.getDocument(opts).promise;
    }
    // 主力在线渐进通道：按章对齐预切的小 PDF 单元（每块约 0.6–1.9 MB），首屏只下当前跨页所在块
    if (root.__PDF_UNITS__ && root.__PDF_UNITS__.units && root.__PDF_UNITS__.units.length && X.PDFUnits && modeOverride !== 'full' && modeOverride !== 'range') {
      D.pdfLoadMode = 'units';
      var unitsLoader = new X.PDFUnits({
        manifest: root.__PDF_UNITS__,
        cacheMax: 2,
        prefetchAhead: 1,
        fetchImpl: function (url, o) {
          return fetchArrayBufferShared(url, o).then(function (ab) {
            return { ok: true, status: 200, arrayBuffer: function () { return Promise.resolve(ab); } };
          });
        },
        openDocFn: function (bytes) {
          var uopts = { data: bytes, verbosity: 0 };
          if (!useWorker) uopts.disableWorker = true;
          return root.pdfjsLib.getDocument(uopts).promise;
        }
      });
      D.pdfUnitsLoader = unitsLoader;
      X.PDFUnits.current = unitsLoader;
      var adapterDoc = {
        numPages: D.pages.length || unitsLoader.totalPages,
        getPage: function (pdfPage1) { return unitsLoader.getPagePromise(pdfPage1, true); },
        __isUnitsAdapter: true
      };
      unitsLoader._adapterDoc = adapterDoc;
      var s0u = D.startSpread || 15, firstIdx = Math.max(0, Math.min(D.pages.length - 1, 2 * s0u));
      return unitsLoader.ensureUnit(unitsLoader.unitIndexForPage(firstIdx)).then(function () { return adapterDoc; });
    }
    var loadFull = function (reason) {
      D.pdfLoadMode = reason ? 'full-fallback' : 'full';
      if (reason) { try { D.pdfFallbackReason = String(reason && reason.message || reason); } catch (e) { } }
      var parts = root.__PDF_PARTS__ || [];
      return Promise.all(parts.map(function (u) { return fetchShardWithRetry(u, 3); })).then(function (bufs) {
        var total = 0; bufs.forEach(function (b) { total += b.byteLength; });
        var out = new Uint8Array(total), off = 0;
        bufs.forEach(function (b) { out.set(new Uint8Array(b), off); off += b.byteLength; });
        opts.data = out;
        return root.pdfjsLib.getDocument(opts).promise;
      });
    };
    if (root.__PDF_PARTS_INFO__ && root.__PDF_PARTS_INFO__.length && X.PDFRangeLoader && root.pdfjsLib.PDFDataRangeTransport && !D._forceFullPdf && modeOverride !== 'full') {
      try {
        var loader = new X.PDFRangeLoader({ parts: root.__PDF_PARTS_INFO__ });
        var transport = loader.createTransport(root.pdfjsLib);
        X.PDFRangeLoader.current = loader;
        D.pdfLoader = loader; D.pdfLoadMode = 'range';
        var ropts = { range: transport, disableAutoFetch: true, disableStream: true, rangeChunkSize: 65536, verbosity: 0 };
        if (!useWorker) ropts.disableWorker = true;
        return root.pdfjsLib.getDocument(ropts).promise.then(function (doc) {
          if (loader.stats.errors > 0) {
            // 关键首屏数据在重试后仍缺字节时，onDataRange 未满足会导致 getDocument 失败或后续页面读失败；
            // 若已经出现 Range 传输错误且已收数据过少，回退全量以保证完整性
            if (!doc || loader.stats.rangeRequests === 0 && loader.stats.fullDownloads === 0) return loadFull('Range 未收到有效数据');
          }
          return doc;
        }, function (err) {
          return loadFull('Range 通道失败：' + (err && err.message || err));
        });
      } catch (e) { return loadFull('Range 初始化异常：' + (e && e.message || e)); }
    }
    return loadFull(null);
  }

  var CW = 1100, CH = 1572;
  // 内存感知渲染档位（P1-03）：deviceMemory / hardwareConcurrency / 窄屏 / reduced-motion
  // low：极低端（≤2GB 或 ≤2 核）→ 1.25× 超采样、LRU 2；mid：手机窄屏/≤4GB → 1.6×、4；high：桌面 → 2×、6
  function detectRenderProfile() {
    var nav = root.navigator || {};
    var mem = Number(nav.deviceMemory) || 0;
    var cores = Number(nav.hardwareConcurrency) || 0;
    var narrow = !!(root.innerWidth && root.innerWidth < 860);
    var reduce = false; try { reduce = !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { }
    var level = 'high';
    if ((mem && mem <= 2) || (cores && cores <= 2)) level = 'low';
    else if (narrow || (mem && mem <= 4)) level = 'mid';
    if (reduce && level === 'high') level = 'mid';
    return {
      level: level, res: level === 'low' ? 1.25 : (level === 'mid' ? 1.6 : 2),
      rawMax: level === 'low' ? 2 : (level === 'mid' ? 4 : 6), memory: mem, cores: cores, narrow: narrow, reduce: reduce
    };
  }
  var RENDER_PROFILE = detectRenderProfile();
  var RES = RENDER_PROFILE.res;
  if (X.PageRenderer) { X.PageRenderer.CW = CW; X.PageRenderer.CH = CH; X.PageRenderer.RES = RES; }
  var RAW_MAX = RENDER_PROFILE.rawMax;
  D.renderProfile = RENDER_PROFILE;

  function isCleanStruct(s) {
    if (!s || !s.a || !s.b) return false;
    var a = s.a, b = s.b;
    if (a.length < 3 || a.length > 28 || b.length < 2) return false;
    var maxv = { C: 4, N: 4, O: 2, S: 6, P: 5, Si: 4, B: 3, F: 1, Cl: 1, Br: 1, I: 1, Li: 1, Na: 1, K: 1, Mg: 2, Cu: 2, Zn: 2, Fe: 3 };
    var sumo = [], adj = [], i;
    for (i = 0; i < a.length; i++) { sumo.push(0); adj.push([]); }
    for (i = 0; i < b.length; i++) { var x = b[i][0], y = b[i][1], o = b[i][2]; if (x >= a.length || y >= a.length) return false; sumo[x] += o; sumo[y] += o; adj[x].push(y); adj[y].push(x); }
    var cnt = {}, hal = 0, hasHet = false, heavy = 0;
    for (i = 0; i < a.length; i++) {
      var el = a[i][0]; if (!Object.prototype.hasOwnProperty.call(maxv, el)) return false;
      if (sumo[i] > maxv[el] + 0.01) return false;
      cnt[el] = (cnt[el] || 0) + 1;
      if (el === 'F' || el === 'Cl' || el === 'Br' || el === 'I') hal++;
      if (el !== 'C' && el !== 'H') hasHet = true;
      if (el !== 'H') heavy++;
    }
    if (hal > Math.max(1, a.length * 0.28) || (cnt.O || 0) > a.length * 0.55) return false;
    var minL = 1e9, maxL = -1e9;
    for (i = 0; i < b.length; i++) { var p = a[b[i][0]], q = a[b[i][1]]; var L = Math.hypot(p[1] - q[1], p[2] - q[2]); if (L < minL) minL = L; if (L > maxL) maxL = L; }
    if (minL < 0.8 || maxL > 2.5 || maxL / minL > 2.1) return false;
    var ring = b.length - a.length + 1, goodAng = false;
    for (i = 0; i < a.length; i++) {
      if (adj[i].length === 2) {
        var p1 = adj[i][0], p2 = adj[i][1];
        var v1x = a[p1][1] - a[i][1], v1y = a[p1][2] - a[i][2], v2x = a[p2][1] - a[i][1], v2y = a[p2][2] - a[i][2];
        var n1 = Math.hypot(v1x, v1y), n2 = Math.hypot(v2x, v2y);
        var c = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / (n1 * n2 || 1)));
        var ang = Math.acos(c) * 180 / Math.PI;
        if (ang < 38) return false;
        if (ang >= 95 && ang <= 150) goodAng = true;
      }
    }
    if (!hasHet && ring < 1 && !goodAng) return false;
    return heavy >= 3;
  }

  // 零分配子串计数（替代 str.split(kw).length - 1，避免 1298×59 次临时数组分配）
  function countSubstr(hay, needle) {
    if (!hay || !needle) return 0;
    var n = 0, pos = 0;
    while (true) { var i = hay.indexOf(needle, pos); if (i < 0) break; n++; pos = i + needle.length; }
    return n;
  }

  // ============================================================
  // 1. 数据装配
  // ============================================================
  function buildData(meta, st, timing) {
    timing = timing || {};
    var t0 = nowPerf();
    var n = meta.pages.length;
    D.isPDFBook = true;
    D.pdfMeta = meta;
    D.totalPages = n;
    D.startSpread = 15; // 从第 31 页（第一章《什么是有机化学?》）翻开
    D.structs = {}; st.structures.forEach(function (s) { D.structs[s.id] = s; });
    D.quizzes = {};
    D.pages = [];
    D.pageHits = []; D.pageLinks = [];
    var curatedIds = Object.keys(D.models).filter(function (k) { return !D.models[k].local; });

    meta.pages.forEach(function (mp, i) {
      var figsRaw = (st.pages[i] || []).slice();
      // 过滤噪声碎片，按面积从大到小排列
      figsRaw = figsRaw.filter(function (f) { var w = f.r[2] - f.r[0], h = f.r[3] - f.r[1]; return w >= 0.018 && h >= 0.014 && w <= 0.99 && (f.n || 0) >= 3 && isCleanStruct(D.structs[f.sid]); });
      figsRaw.sort(function (a, b) { return (b.r[2] - b.r[0]) * (b.r[3] - b.r[1]) - (a.r[2] - a.r[0]) * (a.r[3] - a.r[1]); });
      if (figsRaw.length > 18) figsRaw = figsRaw.slice(0, 18);
      var page = {
        id: 'p' + i, idx: i, no: mp.no, pdfNo: i + 1, ch: mp.ch, chapter: mp.chapter, ctitle: mp.ctitle,
        section: mp.section, title: mp.title, txt: mp.txt, q: mp.q, w: mp.w, h: mp.h,
        figs: figsRaw.map(function (f) { var s = D.structs[f.sid] || {}; return { sid: f.sid, r: f.r, a: f.a, n: f.n, f: s.f || s.formula || 'M', m: s.m || [] }; }),
        imgs: mp.imgs || [], curatedIds: [], pCurated: [], pins: [], modelId: null
      };
      // 默认固定前 3 个插图（较大的）为书页上方悬浮的 3D 模型
      var maxPin = 3;
      for (var k = 0; k < page.figs.length && page.pins.length < maxPin; k++) {
        var w = page.figs[k].r[2] - page.figs[k].r[0], h = page.figs[k].r[3] - page.figs[k].r[1];
        if (w * h >= 0.0009) page.pins.push(k);
      }
      if (!page.pins.length && page.figs.length) page.pins.push(0);
      D.pages.push(page);
      D.quizzes[page.id] = (X.QuizQuality ? X.QuizQuality.normalizePage(mp) : (mp.q || []));
      D.pageHits.push((mp.hits || []).map(function (h) { return { x: h[0] / 10000 * CW, y: h[1] / 10000 * CH, w: h[2] / 10000 * CW, h: h[3] / 10000 * CH, target: h[4], term: h[5] }; }));
      D.pageLinks.push((mp.links || []).map(function (l) { return { x: l[0] / 10000 * CW, y: l[1] / 10000 * CH, w: l[2] / 10000 * CW, h: l[3] / 10000 * CH, page: l[4] }; }));
    });
    // 选择本页文本命中的精标 RDKit 分子（≤2 个）与装置/谱图模型（≤1 个）作为页面专属 3D 模型
    D.pages.forEach(function (p, pi) {
      var scoredMol = [], scoredApp = [];
      curatedIds.forEach(function (cid) {
        var cm = D.models[cid]; if (!cm) return;
        if (cm.type === 'molecule') {
          var best = 0;
          (cm.keywords || []).forEach(function (kw) {
            if (!kw || kw.length < 1) return;
            if (kw === '氨' || kw === '水' || kw === '酸') return;
            var n = countSubstr(p.txt, kw); if (!n) return;
            var wt = kw.length >= 3 ? 3.2 : (kw.length === 2 ? 2.0 : 0.45);
            var sc = Math.min(3, n) * wt;
            if (sc > best) best = sc;
          });
          if (best >= 2) scoredMol.push({ id: cid, sc: best });
        } else {
          var bestA = 0;
          (cm.keywords || []).slice(0, 3).forEach(function (kw) {
            if (!kw || kw.length < 2) return;
            var nT = countSubstr(p.txt, kw); if (!nT) return;
            var scA = Math.min(4, nT) * (kw.length >= 3 ? 2.4 : 1.3);
            if (scA > bestA) bestA = scA;
          });
          if (bestA >= 3.5) scoredApp.push({ id: cid, sc: bestA });
        }
      });
      scoredMol.sort(function (a, b) { return b.sc - a.sc; });
      scoredApp.sort(function (a, b) { return b.sc - a.sc; });
      // 每页只保留 1 个最贴合的精标模型（同位点不叠放），跨页最多 2 个，保持书页清爽可读
      var picked = scoredMol.slice(0, 1).map(function (x) { return x.id; });
      if (scoredApp.length && picked.length < 1) picked.push(scoredApp[0].id);
      p.pCurated = picked;
      var targetAuto = Math.max(0, 3 - picked.length);
      p.pins = p.pins.slice(0, Math.min(targetAuto, p.figs.length));
      p.modelId = picked.length ? ('pc_' + pi + '_' + picked[0]) : (p.pins.length ? ('lf_' + pi + '_' + p.pins[0]) : null);
    });
    // 生成页面专属精标模型别名（复用 RDKit 构象/装置构建器，按本页自适应锚点）
    D.pages.forEach(function (p, pi) {
      (p.pCurated || []).forEach(function (cid, slot) {
        var cm = D.models[cid]; if (!cm) return;
        var pcid = 'pc_' + pi + '_' + cid;
        var isLeft = (pi % 2 === 1);
        var u = isLeft ? 0.13 : 0.875, v = 0.27 + slot * 0.2;
        if (cm.type === 'apparatus' && p.imgs && p.imgs.length) {
          var im = p.imgs[0];
          u = Math.max(0.2, Math.min(0.8, (im[0] + im[2]) / 2 / p.w));
          v = Math.max(0.18, Math.min(0.78, (im[1] + im[3]) / 2 / p.h));
        }
        var alias = {};
        for (var key in cm) if (Object.prototype.hasOwnProperty.call(cm, key)) alias[key] = cm[key];
        alias.id = pcid; alias.local = true; alias.localRef = cid; alias.page = pi;
        alias.anchor = { u: u, v: v }; alias.pageSlot = slot; alias.rect = null; alias.figIndex = null;
        alias.src = 'curated-alias';
        alias.tagline = (cm.tagline || '') + ' · 本页教材命中';
        D.models[pcid] = alias;
      });
    });
    // 为策划模型分配教材首页位置：优先落在对应章节，且避免多模型叠在同一页
    var PREF = {
      s8: ['有机结构'], so2: ['有机化学中的硫'], nh3: ['酸性', '有机化学中的硫'], c2h4: ['烯烃的亲电加成'], ethanol: ['生命中的有机化学'], 'ethyl-acetate': ['羟醛', '当今的有机化学'], galvanic: ['氧化', '有机化学与本书'], distillation: ['有机化学与本书', '当今的有机化学'], titration: ['酸性'],
      benzene: ['芳香亲电取代'], methane: ['有机结构'], ethane: ['有机结构'], acetylene: ['有机结构'], cyclohexane: ['构象分析'], phenol: ['芳香亲电取代'], methanol: ['生命中的有机化学'], 'acetic-acid': ['酸性'], acetone: ['对羰基的亲核加成'], acetaldehyde: ['对羰基的亲核加成'], formaldehyde: ['对羰基的亲核加成'], 'diethyl-ether': ['当今的有机化学'], bromoethane: ['饱和碳上的亲核取代'], chloromethane: ['饱和碳上的亲核取代'], propan2ol: ['生命中的有机化学'], 't-butanol': ['饱和碳上的亲核取代'], methylamine: ['酸性'], aniline: ['芳香亲电取代'], styrene: ['芳香亲电取代', '当今的有机化学'], naphthalene: ['芳香亲电取代'], pyridine: ['芳杂环'], pyrrole: ['芳杂环'], furan: ['芳杂环'], thiophene: ['芳杂环'], cyclohexene: ['消除反应'], butadiene: ['离域与共轭', '周环反应 1'], glycerol: ['生命中的有机化学'], 'lactic-acid': ['立体化学', '当今的有机化学'], aspirin: ['当今的有机化学'], isoprene: ['生命中的有机化学'], reflux: ['平衡、速率和机理'], separatory: ['有机化学与本书'], chromatography: ['有机结构的确定', '当今的有机化学'], filtration: ['有机结构的确定'], rotavap: ['当今的有机化学'], sublimation: ['有机结构的确定'], nmr3d: ['NMR'], ir3d: ['光谱法综述', '有机结构的确定'], ms3d: ['有机结构的确定'], orbital: ['分子结构']
    };
    curatedIds.forEach(function (id) {
      var m = D.models[id];
      var terms = (m.keywords || []).filter(function (w) { return w && w.length >= 1; });
      var prim = terms.length ? terms[0] : (m.cn || m.name);
      var found = -1;
      var tries = [prim].concat(terms.slice(1, 5));
      // 1) 对应章节内找未被占用的命中页
      var prefs = PREF[id] || [];
      for (var pi2 = 0; pi2 < prefs.length && found < 0; pi2++) {
        for (var ci = 0; ci < meta.chapters.length && found < 0; ci++) {
          var chp = meta.chapters[ci];
          if ((chp.title || '').indexOf(prefs[pi2]) < 0 && !(pi2 === 0 && (chp.short || '').indexOf(prefs[pi2]) >= 0)) continue;
          for (var ti = 0; ti < tries.length && found < 0; ti++) {
            var term = tries[ti];
            for (var i = chp.page; i < chp.end && i < n; i++) { if (D.pages[i].curatedIds.length < 1 && D.pages[i].txt.indexOf(term) >= 0) { found = i; break; } }
          }
        }
      }
      // 2) 全书范围内找空闲命中页
      for (var tj = 0; tj < tries.length && found < 0; tj++) {
        var termj = tries[tj];
        for (var j = 0; j < n; j++) { if (D.pages[j].curatedIds.length < 1 && D.pages[j].txt.indexOf(termj) >= 0) { found = j; break; } }
      }
      // 3) 实在没有则回退原页
      if (found < 0) for (var tk = 0; tk < tries.length && found < 0; tk++) { for (var k2 = 0; k2 < n; k2++) { if (D.pages[k2].txt.indexOf(tries[tk]) >= 0) { found = k2; break; } } }
      if (found < 0) found = (m.page >= 0 && m.page < n) ? m.page : 0;
      m.homePage = found; m.page = found;
      var pg = D.pages[found];
      var u = found % 2 === 0 ? 0.845 : 0.155, v = 0.34;
      if (pg.imgs && pg.imgs.length && m.type === 'apparatus') {
        var im = pg.imgs[0];
        u = Math.max(0.18, Math.min(0.82, (im[0] + im[2]) / 2 / pg.w));
        v = Math.max(0.16, Math.min(0.8, (im[1] + im[3]) / 2 / pg.h));
      }
      m.anchor = { u: u, v: v };
      pg.curatedIds.push(id);
      if (!pg.pCurated || !pg.pCurated.length) pg.modelId = id;
      // 重复命中同一页时最多保留 2 个策划模型
    });
    D.pages.forEach(function (p) { if (p.curatedIds.length && p.pins.length > 2) p.pins.length = 2; });
    // 选择第 1–2 章中两页都含丰富 3D 插图的对开跨页作为默认首屏
    var bestS = 15, bestScore = -1;
    for (var s0 = 15; s0 <= 35; s0++) {
      var l0 = 2 * s0 - 1, r0 = 2 * s0; if (l0 >= n || r0 >= n) break;
      var pl = D.pages[l0], pr = D.pages[r0];
      var sc = (pl.pins.length ? 3 : 0) + (pr.pins.length ? 3 : 0) + Math.min(3, pl.pins.length) + Math.min(3, pr.pins.length) + Math.min(3, (pl.pCurated || []).length) * 2 + Math.min(3, (pr.pCurated || []).length) * 2;
      if (sc > bestScore) { bestScore = sc; bestS = s0; }
    }
    D.startSpread = bestS;
    // 默认已选模型：优先本页精标别名，其次干净矢量骨架
    D.pages.forEach(function (p) {
      if (p.pCurated && p.pCurated.length) p.modelId = 'pc_' + p.idx + '_' + p.pCurated[0];
      else if (p.pins.length) p.modelId = 'lf_' + p.idx + '_' + p.pins[0];
    });
    // 旧接口兼容：spreads / chapters
    D.spreads = [];
    // 真实书页对开：左页为偶数 PDF 页（订口在右），右页为奇数 PDF 页（订口在左）；slot = PDF 页号 = index + 1
    var spreadTotal = Math.ceil((n + 1) / 2);
    for (var s = 0; s < spreadTotal; s++) {
      var li = 2 * s - 1, ri = 2 * s;
      var valid = [];
      if (li >= 0 && li < n) valid.push(li);
      if (ri >= 0 && ri < n) valid.push(ri);
      if (!valid.length) valid = [0];
      var pa = D.pages[valid[0]];
      D.spreads.push({ chapter: pa.chapter, title: pa.title, pages: valid, left: (li >= 0 && li < n) ? li : -1, right: (ri >= 0 && ri < n) ? ri : -1 });
    }
    D.chapters = meta.chapters.map(function (ch) {
      var sp = [];
      for (var s = 0; s < D.spreads.length; s++) { var sp0 = D.spreads[s]; var hit = (sp0.left >= ch.page && sp0.left < ch.end) || (sp0.right >= ch.page && sp0.right < ch.end); if (hit && sp0.left !== -1) sp.push(s); }
      return { title: ch.short, kind: ch.kind, page: ch.page, end: ch.end, spreads: sp };
    });
    Object.keys(D.models).forEach(function (id) { var m = D.models[id]; });
    // 全文字典索引（供相关章节 & 搜索）
    D.pdfSearchDirty = false;
    timing.buildDataMs = Math.round((nowPerf() - t0) * 10) / 10;
    D.bootTiming = timing;
  }

  // ============================================================
  // 2. PDF 矢量页渲染池（LRU 原始位图 + 异步渲染队列）
  // ============================================================
  var PDFRender = {
    doc: null, raw: new Map(), pending: {}, tick: 0, onReady: null,
    renderingCount: 0, renderQueue: [], maxConcurrentRenders: 2,
    setDoc: function (doc) { this.doc = doc; },
    clearPage: function (index) {
      var e = this.raw.get(index);
      if (e && e.ready) { try { e.canvas.width = 1; e.canvas.height = 1; } catch (err) { } this.raw.delete(index); }
      delete this.pending[index];
    },
    getRaw: function (index) { var e = this.raw.get(index); if (e && e.ready) { e.used = ++this.tick; return e; } return null; },
    ensureRaw: function (index) {
      var self = this;
      if (!this.doc || index < 0 || index >= D.pages.length) return Promise.resolve(null);
      var e = this.raw.get(index);
      if (e) { if (e.ready) { e.used = ++this.tick; return Promise.resolve(e); } return e.promise || Promise.resolve(null); }
      var entry = { canvas: document.createElement('canvas'), ready: false, used: ++this.tick };
      this.raw.set(index, entry);
      entry.promise = new Promise(function (resolve, reject) {
        self.renderQueue.push({ index: index, entry: entry, resolve: resolve, reject: reject });
        self._pump();
      });
      this.pending[index] = entry.promise;
      entry.promise.then(function () { delete self.pending[index]; });
      return entry.promise;
    },
    _pump: function () {
      var self = this;
      while (this.renderingCount < this.maxConcurrentRenders && this.renderQueue.length) {
        var job = this.renderQueue.shift();
        if (!job || !this.doc) continue;
        var index = job.index, entry = job.entry;
        var doneOnce = false;
        function finish(err) {
          if (doneOnce) return; doneOnce = true;
          self.renderingCount--;
          if (err) {
            console.warn('[PDF] 页面渲染失败', index + 1, err);
            self.raw.delete(index); delete self.pending[index];
            job.resolve(null);
          }
          self._pump();
        }
        this.renderingCount++;
        this.doc.getPage(index + 1).then(function (pg) {
          if (self.raw.get(index) !== entry) { finish(null); job.resolve(null); return; }
          var base = pg.getViewport({ scale: 1 });
          var scale = (CW * RES) / base.width;
          var vp = pg.getViewport({ scale: scale });
          entry.canvas.width = Math.round(vp.width); entry.canvas.height = Math.round(vp.height);
          var c2 = entry.canvas.getContext('2d', { alpha: false });
          c2.fillStyle = '#fffef9'; c2.fillRect(0, 0, entry.canvas.width, entry.canvas.height);
          return pg.render({ canvasContext: c2, viewport: vp }).promise.then(function () {
            if (self.raw.get(index) !== entry) { entry.canvas.width = 1; entry.canvas.height = 1; finish(null); job.resolve(null); return; }
            entry.ready = true; entry.pg = null; entry.used = ++self.tick;
            self._trim();
            if (self.onReady) self.onReady(index);
            finish(null); job.resolve(entry);
          });
        }).catch(function (err) { finish(err); });
      }
    },
    _trim: function () {
      // 只对已完成渲染的 ready 位图做 LRU（pending 项的 canvas 尚未分配像素）；
      // 保留总数严格 ≤ RAW_MAX，且当前 activePage 一张必定保留（替换掉 keep 里最旧的非当前页）。
      var arr = [];
      this.raw.forEach(function (v, k) { if (v.ready) arr.push([k, v.used]); });
      if (arr.length <= RAW_MAX) return;
      arr.sort(function (a, b) { return b[1] - a[1]; }); // used 新→旧
      var keep = arr.slice(0, RAW_MAX), rest = arr.slice(RAW_MAX);
      var active = (X.App && X.App.state) ? X.App.state.activePage : -1;
      if (active >= 0 && rest.some(function (x) { return x[0] === active; })) {
        for (var i = keep.length - 1; i >= 0; i--) {
          if (keep[i][0] !== active) { rest.push(keep[i]); keep[i] = [active, 0]; break; }
        }
      }
      for (var j = 0; j < rest.length; j++) {
        var kill = rest[j][0], e = this.raw.get(kill);
        if (e && e.ready) { try { e.canvas.width = 1; e.canvas.height = 1; } catch (er) { } this.raw.delete(kill); }
      }
    },
    prefetch: function (ids) {
      var self = this, jobs = [];
      ids.forEach(function (i) { if (i >= 0 && i < D.pages.length) { var e = self.raw.get(i); if (!e || (!e.ready && !self.pending[i])) jobs.push(self.ensureRaw(i)); } });
      if (!jobs.length) return Promise.resolve();
      return Promise.race([
        Promise.all(jobs),
        new Promise(function (res) { setTimeout(res, 8000); })
      ]);
    }
  };
  X.PDFRender = PDFRender;

  // ---------- 画布合成（原书矢量页 + 3D 台座遮罩 + 高亮 + 随堂检测入口） ----------
  function composePage(ctx, page, index, activeId) {
    ctx.save();
    ctx.setTransform(RES, 0, 0, RES, 0, 0);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    var raw = PDFRender.getRaw(index);
    var hits = [], figHits = [];
    if (raw) {
      // 性能：去掉整页 canvas 滤镜（contrast 会让 2200×3144 的合成走慢路径）；
      // raw 位图与目标画布同尺寸时用单位变换做 1:1 直拷（不走矩阵缩放路径），否则才降级插值
      var sameSize = Math.abs(raw.canvas.width - Math.round(CW * RES)) <= 1 && Math.abs(raw.canvas.height - Math.round(CH * RES)) <= 1;
      if (sameSize) {
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(raw.canvas, 0, 0);
        ctx.restore();
      } else {
        ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'low';
        ctx.drawImage(raw.canvas, 0, 0, CW, CH);
      }
    }
    else {
      // 未就绪占位页（观感升级）：纸面底色 + 正文骨架示意 + 中央状态卡（弧线/页码胶囊/章节/提示）
      ctx.fillStyle = '#fbf7ec'; ctx.fillRect(0, 0, CW, CH);
      ctx.fillStyle = 'rgba(31,84,74,0.065)';
      var pseed = (index * 7919) % 9973;
      for (var li = 0; li < 16; li++) {
        var lw = (CW - 260) * (0.42 + ((pseed + li * 137) % 100) / 100 * 0.5);
        rr(ctx, 130, 200 + li * 108, lw, 24, 12); ctx.fill();
      }
      var cardW = Math.min(CW * 0.7, 640), cardH = 236, cx = CW / 2, cy = CH / 2;
      ctx.fillStyle = 'rgba(24,58,50,0.14)'; rr(ctx, cx - cardW / 2, cy - cardH / 2 + 12, cardW, cardH, 26); ctx.fill();
      ctx.fillStyle = '#fffdf6'; rr(ctx, cx - cardW / 2, cy - cardH / 2, cardW, cardH, 26); ctx.fill();
      ctx.strokeStyle = 'rgba(22,128,111,0.28)'; ctx.lineWidth = 2; rr(ctx, cx - cardW / 2, cy - cardH / 2, cardW, cardH, 26); ctx.stroke();
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(30,98,89,0.16)'; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(cx, cy - 62, 26, 0, 6.283); ctx.stroke();
      ctx.strokeStyle = '#1e6259'; ctx.beginPath(); ctx.arc(cx, cy - 62, 26, -1.57, 2.6); ctx.stroke();
      var pgLabel = '正在铺开第 ' + (index + 1) + ' 页';
      ctx.font = '700 26px "Microsoft YaHei","PingFang SC",sans-serif';
      var pw = Math.min(cardW - 60, ctx.measureText(pgLabel).width + 44);
      ctx.fillStyle = 'rgba(14,104,95,0.92)'; rr(ctx, cx - pw / 2, cy - 16, pw, 44, 22); ctx.fill();
      ctx.fillStyle = '#fffaf0'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(pgLabel, cx, cy + 7);
      ctx.font = '500 22px "Microsoft YaHei","PingFang SC",sans-serif'; ctx.fillStyle = '#4f6f67';
      ctx.fillText(String(page.chapter || '').slice(0, 34), cx, cy + 58);
      ctx.font = '400 18px "Microsoft YaHei",sans-serif'; ctx.fillStyle = 'rgba(92,112,106,0.8)';
      ctx.fillText('原书矢量渲染中 · 全书分块按需加载', cx, cy + 94);
      PDFRender.ensureRaw(index);
    }
    var ready = !!raw;
    var figs = page.figs || [], pins = page.pins || [];
    // 原书交叉引用（透明热区；原书本身有蓝色下划线/箭头样式）
    var links = D.pageLinks[index] || [];
    links.forEach(function (l) { figHits.length; hits; });
    // 仅当本页的某个矢量骨架模型被主动选中时，才把对应原图替换为 3D 台座；
    // 其余插图保留原书矢量图并仅加「3D」徽标，保证默认阅读时原书版式完整。
    var activePinIdx = -1;
    if (typeof activeId === 'string') {
      var pm = activeId.match(/^lf_(\d+)_(\d+)$/);
      if (pm && +pm[1] === index) activePinIdx = +pm[2];
    }
    if (ready && !D.pdfShowOriginal) {
      // 被替换为 3D 的插图：纸色台座 + 细腻虚线框 + 胶囊标签
      pins.forEach(function (fi) {
        if (fi !== activePinIdx) return;
        var f = figs[fi]; if (!f) return;
        var r = f.r, x = r[0] * CW - 4, y = r[1] * CH - 4, w = (r[2] - r[0]) * CW + 8, h = (r[3] - r[1]) * CH + 8;
        ctx.fillStyle = '#fbf8ef'; rr(ctx, x, y, w, h, Math.min(18, w * 0.12, h * 0.18)); ctx.fill();
        ctx.strokeStyle = 'rgba(22,128,114,0.55)'; ctx.lineWidth = 1.6; ctx.setLineDash([7, 6]);
        rr(ctx, x, y, w, h, Math.min(18, w * 0.12, h * 0.18)); ctx.stroke(); ctx.setLineDash([]);
        // 顶部胶囊标签
        var label = '3D · ' + subDigits(f.f);
        ctx.font = '700 18px "Microsoft YaHei","PingFang SC",sans-serif';
        var tw = Math.min(w - 12, ctx.measureText(label).width + 22);
        var lx = x + 7, ly = y + 7;
        ctx.fillStyle = 'rgba(14,104,95,0.92)'; rr(ctx, lx, ly, tw, 27, 13); ctx.fill();
        ctx.fillStyle = '#fffaf0'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillText(label, lx + 11, ly + 14.5);
      });
      // 未固定插图：保留原图，加 3D 圆角小徽标和整区热区，点击即转为 3D
      figs.forEach(function (f, fi) {
        if (fi === activePinIdx) return;
        var r = f.r, x = r[0] * CW, y = r[1] * CH, w = (r[2] - r[0]) * CW, h = (r[3] - r[1]) * CH;
        var bx = Math.min(CW - 30, Math.max(24, x + w - 6)), by = Math.max(24, y + 6);
        ctx.fillStyle = 'rgba(14,104,95,0.82)'; ctx.beginPath(); ctx.arc(bx, by, 12, 0, 6.283); ctx.fill();
        ctx.strokeStyle = 'rgba(255,248,230,0.9)'; ctx.lineWidth = 1.4; ctx.stroke();
        ctx.fillStyle = '#fffaf0'; ctx.font = '700 11.5px "Microsoft YaHei",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('3D', bx, by + 1);
      });
    }
    // 注册插图交互热区（固定与未固定都可点击；热区略收缩避免误触边缘）
    figs.forEach(function (f, fi) {
      var r = f.r;
      figHits.push({ x: r[0] * CW + 2, y: r[1] * CH + 2, w: (r[2] - r[0]) * CW - 4, h: (r[3] - r[1]) * CH - 4, fig: fi });
    });
    // 当前选中模型对应文字高亮
    if (activeId) {
      var ph = D.pageHits[index] || [];
      for (var hi = 0; hi < ph.length; hi++) {
        var hh = ph[hi]; if (hh.target !== activeId) continue;
        ctx.fillStyle = 'rgba(255,178,63,0.42)'; rr(ctx, hh.x - 1.5, hh.y - 1, hh.w + 3, hh.h + 2, 4); ctx.fill();
        ctx.strokeStyle = 'rgba(190,103,20,0.75)'; ctx.lineWidth = 1.4; rr(ctx, hh.x - 1.5, hh.y - 1, hh.w + 3, hh.h + 2, 4); ctx.stroke();
      }
      // 局部模型：高亮来源图框
      var m = D.models[activeId];
      if (m && m.local && m.page === index) {
        var fr = m.rect; if (fr) { ctx.strokeStyle = 'rgba(255,170,40,0.95)'; ctx.lineWidth = 3; ctx.setLineDash([10, 6]); rr(ctx, fr[0] * CW - 7, fr[1] * CH - 7, (fr[2] - fr[0]) * CW + 14, (fr[3] - fr[1]) * CH + 14, 16); ctx.stroke(); ctx.setLineDash([]); }
      }
      // 策划模型在其首页：轻标记锚点
      else if (m && m.homePage === index && !figs.length) {
        ctx.strokeStyle = 'rgba(255,170,40,0.8)'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(m.anchor.u * CW, m.anchor.v * CH, 52, 0, 6.283); ctx.stroke();
      }
    }
    // 右下角概念热身入口（仅教学页；位于页脚留白，不遮正文）
    var qzCount = ((D.quizzes && D.quizzes['p' + index]) || []).length;
    var quizRect = { x: 0, y: 0, w: 0, h: 0 };
    if (qzCount > 0) {
      var qx = CW - 206, qy = CH - 68, qw = 178, qh = 38;
      ctx.fillStyle = 'rgba(14,104,95,0.90)'; rr(ctx, qx, qy, qw, qh, 20); ctx.fill();
      ctx.fillStyle = '#fffaf0'; ctx.font = '700 18px "Microsoft YaHei","PingFang SC",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('概念热身 · ' + qzCount + ' 题 →', qx + qw / 2, qy + qh / 2 + 1);
      quizRect = { x: qx, y: qy, w: qw, h: qh };
    }
    ctx.restore();
    // 每页可见关键词热区
    var khits = (D.pageHits[index] || []);
    if (D.pdfShowOriginal) { /* 仍可点击关键词 */ }
    return { hits: khits, figHits: figHits, linkHits: D.pageLinks[index] || [], quizRect: quizRect, anchor: { u: 0.5, v: 0.3 } };
  }

  // 覆盖 PageRenderer
  X.PageRenderer.CW = CW; X.PageRenderer.CH = CH; X.PageRenderer.render = composePage;

  // ============================================================
  // 3. 模型/插图辅助 API
  // ============================================================
  var PDFBook = {
    CW: CW, CH: CH,
    getPins: function (pi) { return (D.pages[pi] && D.pages[pi].pins) || []; },
    getMounts: function (pi, selectedId) {
      var p = D.pages[pi]; if (!p) return [];
      var out = [];
      (p.pCurated || []).forEach(function (cid) {
        var m = D.models['pc_' + pi + '_' + cid];
        if (!m) return;
        out.push({ id: m.id, model: m, opts: { local: true, fitBox: m.type === 'molecule' ? { w: 0.80, h: 0.82 } : { w: 1.0, h: 1.30 } } });
      });
      (p.pins || []).forEach(function (fi) {
        if (selectedId !== 'lf_' + pi + '_' + fi) return;
        var f = p.figs && p.figs[fi]; if (!f) return;
        var m = PDFBook.ensureLocalModel(pi, fi); if (!m) return;
        out.push({ id: m.id, model: m, opts: { local: true, rectFrac: f.r } });
      });
      return out.slice(0, 3);
    },
    peekLocalId: function (pi, fi) { return 'lf_' + pi + '_' + fi; },
    ensureLocalModel: function (pi, fi) {
      var p = D.pages[pi]; if (!p) return null;
      var f = p.figs[fi]; if (!f) return null;
      var id = 'lf_' + pi + '_' + fi;
      if (D.models[id]) return D.models[id];
      var s = D.structs[f.sid]; if (!s) return null;
      var atomCount = (s.a || []).length;
      var metrics = s.m || [];
      var m = {
        id: id, local: true, type: 'molecule', builder: 'graph', graph: { a: s.a, b: s.b }, name: subDigits(s.f), cn: '教材矢量骨架 · ' + subDigits(s.f), formula: s.f, color: '#2fa78f',
        tagline: '原书矢量结构重建 · 3D 球棍骨架',
        summary: '由教材第 ' + (pi + 1) + ' 页印刷的矢量键线自动识别并重建为三维球棍骨架：重原子/显式杂原子 ' + atomCount + ' 个、键 ' + (s.b || []).length + ' 条，保留原图中的环系、支链与键级。',
        keywords: [s.f], metrics: metrics, principle: '三维坐标依据教材二维键线几何标定并沿单键交替抬升得到，展示分子的空间连接关系；精确键长与构象以教材正文及实验数据为准。可在三维模型上拖拽旋转、滚轮缩放并点选原子。',
        page: pi, anchor: { u: f.a[0], v: f.a[1] }, rect: f.r, figIndex: fi, ringRadius: 0.5, src: 'vector-inferred'
      };
      D.models[id] = m;
      return m;
    },
    pinFigure: function (pi, fi) {
      var p = D.pages[pi]; if (!p || !p.figs[fi]) return;
      var pins = p.pins;
      if (pins.indexOf(fi) >= 0) return;
      if (pins.length >= 3) pins.shift();
      pins.push(fi);
      var id = 'lf_' + pi + '_' + fi; this.ensureLocalModel(pi, fi);
      p.modelId = id;
    },
    findRelatedPages: function (model, limit) {
      limit = limit || 6;
      var terms = (model.keywords || []).filter(function (w) { return w && w.length >= 2; }).slice(0, 5);
      if (!terms.length) terms = [model.cn, model.name].filter(Boolean);
      var out = [], seen = {};
      for (var ti = 0; ti < terms.length && out.length < limit; ti++) {
        var term = terms[ti];
        for (var i = 0; i < D.pages.length && out.length < limit; i++) {
          var p = D.pages[i];
          if (seen[p.ch]) continue;
          if (p.txt.indexOf(term) >= 0) { seen[p.ch] = 1; out.push({ page: i, ch: p.chapter, title: p.title, term: term }); }
        }
      }
      return out;
    },
    allFiguresCount: function () { var n = 0; D.pages.forEach(function (p) { n += p.figs.length; }); return n; }
  };
  X.PDFBook = PDFBook;

  // ============================================================
  // 4. 启动：解包内嵌数据与 PDF，等待完成后初始化 App
  // ============================================================
  var bootPromise = new Promise(function (resolve, reject) {
    // 让 loading 首帧先上屏，再在下一个 task 解包 ~1.6MB gzip 元数据与装配全书模型索引（P1-03 避免长任务抢占首帧）
    setTimeout(function () {
      try {
        if ((!root.__META_GZ__ && !root.__META_URL__) || (!root.__STRUCT_GZ__ && !root.__STRUCT_URL__)) { console.warn('[PDFBook] 未发现全书数据，回退示范书。'); resolve({ ok: false }); return; }
        var timing = { scriptStart: Math.round(nowPerf()) };
        // 在线版 meta/structures 外置为 gzip 静态文件（build.mjs 注入 __META_URL__/__STRUCT_URL__，并在 HTML 头部已并行发起 fetch）
        // 与 PDF 起始单元并行下载；离线单文件仍是内联 base64，file:// 双击仍可用。
        Promise.all([loadGzJson(root.__META_GZ__, root.__META_URL__), loadGzJson(root.__STRUCT_GZ__, root.__STRUCT_URL__)]).then(function (arr) {
          timing.dataReady = Math.round(nowPerf());
          var meta = arr[0], st = arr[1];
          timing.decodeAndFetchMs = timing.dataReady - timing.scriptStart;
          buildData(meta, st, timing);
          timing.buildDataDone = Math.round(nowPerf());
          D.bootInfo = { pdfPages: D.pages.length, figures: PDFBook.allFiguresCount(), toc: meta.toc.length, models: Object.keys(D.models).length };
          return loadPdfDocument();
        }).then(function (doc) {
          timing.docReady = Math.round(nowPerf());
          if (D.pdfUnitsLoader) setTimeout(function () { D.pdfUnitsLoader.schedulePrefetch(2 * (D.startSpread || 15)); }, 3200);
        PDFRender.setDoc(doc);
        PDFRender.onReady = function (idx) {
          if (X.App && X.App.stage && X.App.stage.onPdfReady) X.App.stage.onPdfReady(idx);
        };
        if (D.pdfLoadMode === 'units' && D.pdfUnitsLoader) {
          var ul = D.pdfUnitsLoader;
          ul.onUnitReady = function (ui) {
            var u = ul.units[ui]; if (!u || !X.App || !X.App.stage) return;
            for (var pi = u.start; pi < u.end; pi++) {
              if (X.App.stage.stateCache && Array.prototype.some.call(X.App.stage.stateCache, function (st) { return st && st.pageIndex === pi; })) {
                if (X.App.stage.onPdfReady) X.App.stage.onPdfReady(pi);
              }
            }
          };
          ul.onUnitError = function (ui, err) {
            console.warn('[PDFUnits] 单元加载失败（可重试） u' + ui, err && err.message || err);
            try { if (X.App) X.App.showToast('教材分块加载失败：' + (err && err.message || err) + '（已加载页面仍可阅读）', 5000); } catch (e) { }
            var le = document.getElementById('unitRetryTip');
            if (!le) {
              le = document.createElement('div'); le.id = 'unitRetryTip';
              le.style.cssText = 'position:absolute;left:50%;bottom:88px;transform:translateX(-50%);z-index:35;background:rgba(20,63,57,.94);color:#fffaf0;padding:10px 16px;border-radius:14px;font-size:12px;box-shadow:0 8px 24px rgba(0,0,0,.22);display:flex;gap:10px;align-items:center;max-width:88vw';
              le.innerHTML = '<span class="ur-msg">部分教材分块下载失败，已缓存内容不受影响。</span><button type="button" class="ur-retry" style="background:#ffb347;color:#20352e;border:0;border-radius:8px;padding:6px 12px;font-weight:700;cursor:pointer">重试当前分块</button>';
              var stageEl = document.getElementById('stage') || document.body;
              stageEl.appendChild(le);
              le.querySelector('.ur-retry').addEventListener('click', function () {
                var cur = X.App ? X.App.state.activePage : 0;
                if (PDFRender.clearPage) PDFRender.clearPage(cur);
                var ui2 = ul.unitIndexForPage(cur);
                if (ui2 >= 0) { delete ul.failed[ui2]; ul.docs.delete(ui2); PDFRender.ensureRaw(cur); }
                le.style.display = 'none';
              });
            }
            le.style.display = '';
          };
        }
        var s0 = D.startSpread || 15;
        var pre = [2 * s0 - 1, 2 * s0, 2 * s0 + 1, 2 * s0 - 2].filter(function (pi) { return pi >= 0 && pi < D.pages.length; });
        // 首屏只等当前活动页（2*s0，右页主视图）这一张位图就绪即放行 App；首屏完成前渲染并发限 1 避免抢 CPU
        var primary = pre[1] != null ? pre[1] : pre[0];
        PDFRender.maxConcurrentRenders = 1;
        return PDFRender.ensureRaw(primary).then(function () {
          return doc;
        });
      }).then(function (doc) { timing.bootReady = Math.round(nowPerf()); return { ok: true, pages: doc.numPages }; }).catch(function (err) {
        console.error('[PDFBook] 启动失败', err);
        D.bootInfo = { error: String(err && err.message || err), pdfPages: (D.pages && D.pages.length) || 0, figures: D.pages ? PDFBook.allFiguresCount() : 0, toc: (meta && meta.toc) ? meta.toc.length : 0 };
        var le = document.getElementById('loading'); if (le) { var sub = le.querySelector('.loading-sub'); if (sub) sub.textContent = 'PDF 渲染引擎启动异常：' + D.bootInfo.error; }
        return { ok: false, error: D.bootInfo.error };
        }).then(resolve, reject);
      } catch (e) {
        console.error('[PDFBook] 数据解码失败', e);
        D.bootInfo = { error: String(e && e.message || e) };
        reject(e);
      }
    }, 0);
  });
  X.BootReady = bootPromise;

  // PDF UI 钩子挂载（app.js 之后执行，App 已定义但尚未 init）
  function installPdfUI(App) {
    var UI = {};
    var state = App.state;
    function curPage() { return D.pages[state.activePage] || D.pages[0]; }

    App.goToPage = function (idx, opts) {
      opts = opts || {};
      idx = Math.max(0, Math.min(D.pages.length - 1, idx | 0));
      var keepFocus = opts.keepFocus !== undefined ? !!opts.keepFocus : !!(this.stage && this.stage.focusMode);
      if (!keepFocus && this.stage.clearPageFocus) this.stage.clearPageFocus();
      var targetSpread = Math.floor((idx + 1) / 2);
      var self = this;
      var finish = function () {
        self.state._pendingPage = null;
        self.setActivePage(idx, { openTab: opts.openTab || self.state.activeTab || 'model' });
        if (keepFocus && self.stage.focusSinglePage) {
          self.stage.focusSinglePage(idx, false);
          if (self.syncOnePageBtn) self.syncOnePageBtn();
          if (self.updateNav) self.updateNav();
        }
        if (X.Bridge && X.Bridge.emitSpread) X.Bridge.emitSpread(self.stage.spread);
        if (opts.toast) self.showToast(opts.toast);
      };
      if (this.stage.spread === targetSpread && !this.stage.turn && !this.stage._pdfJumping) { finish(); return; }
      this.state._pendingPage = idx;
      this.state.jumping = true;
      var dest = '第 ' + (idx + 1) + ' 页 · ' + D.pages[idx].chapter;
      if (!opts.quiet) this.showToast('正在翻到' + dest + '…', 1200);
      this.stage.goToSpread(targetSpread, true, function () { self.state.jumping = false; finish(); });
    };
    App.jumpToModel = function (id, opts) {
      opts = opts || {};
      var model = D.models[id]; if (!model) return;
      var keepFocus = !!this.stage.focusMode;
      if (!keepFocus && this.stage.clearPageFocus) this.stage.clearPageFocus();
      var self = this;
      var targetSpread = Math.floor((model.page + 1) / 2);
      var finish = function () {
        self.state._pendingPage = null;
        self.state.activeTab = opts.openTab || 'model';
        self.state.activePage = model.page;
        self.applyModelSelection(id, { openTab: self.state.activeTab });
        self.stage.rerenderVisible(id);
        if (keepFocus && self.stage.focusSinglePage) { self.stage.focusSinglePage(model.page, false); if (self.syncOnePageBtn) self.syncOnePageBtn(); }
        if (self.updateNav) self.updateNav();
        if (self.state.activeTab === 'model') self.$panelBody().scrollTop = 0;
        if (opts.toast !== false && !model._quietToast) self.showToast('已定位到第 ' + (model.page + 1) + ' 页：' + (model.cn || model.name) + ' · ' + (model.type === 'molecule' ? '3D 分子模型' : '3D 实验/谱图模型'));
      };
      var lp = this.stage.slotPage(2 * this.stage.spread), rp = this.stage.slotPage(2 * this.stage.spread + 1);
      if ((this.stage.spread === targetSpread || model.page === lp || model.page === rp) && !this.stage.turn) { finish(); return; }
      this.state._pendingPage = model.page;
      this.state.jumping = true;
      this.showToast('正在前往「' + (model.cn || model.name) + '」…', 1400);
      this.stage.goToSpread(targetSpread, true, finish);
    };
    App.showFigure = function (pageIndex, figIndex) {
      var p = D.pages[pageIndex]; if (!p || !p.figs[figIndex]) return;
      var id = PDFBook.peekLocalId(pageIndex, figIndex);
      if (this.state.selectedId === id && this.state.activePage === pageIndex) {
        // 再次点击：收起 3D 骨架，恢复原书插图与本页精标模型
        var fallback = p.pCurated && p.pCurated.length ? ('pc_' + pageIndex + '_' + p.pCurated[0]) : null;
        this.applyModelSelection(fallback, { openTab: 'model' });
        this.stage.rerenderVisible(fallback);
        this.showToast('已收起 3D 骨架，恢复原书插图', 2000);
        return;
      }
      var m = PDFBook.ensureLocalModel(pageIndex, figIndex); if (!m) return;
      m._quietToast = true;
      this.jumpToModel(id, { openTab: 'model' });
      this.stage.rerenderVisible(id);
      this.showToast('已展开插图 3D 骨架 · 再次点击「收起」返回原图', 2400);
    };
    App.onSpreadChange = function (spread, dir) {
      this.state.spread = spread;
      this.updateNav();
      var li = this.stage.slotPage(2 * spread), ri = this.stage.slotPage(2 * spread + 1);
      var pageIndex = (this.state._pendingPage != null) ? this.state._pendingPage : (dir === 'next' ? (li >= 0 ? li : ri) : (ri >= 0 ? ri : li));
      if (pageIndex == null || pageIndex < 0 || pageIndex >= D.pages.length || Math.floor((pageIndex + 1) / 2) !== spread) pageIndex = li >= 0 ? li : ri;
      this.setActivePage(pageIndex, { keepTab: true });
      this.hideHoverTip();
      if (X.Bridge && X.Bridge.emitSpread) X.Bridge.emitSpread(spread);
    };
    App.setActivePage = function (pageIndex, opts) {
      opts = opts || {};
      if (pageIndex < 0 || pageIndex >= D.pages.length) return;
      this.state.activePage = pageIndex;
      var page = D.pages[pageIndex];
      this.updatePageHeader(page);
      var modelId = page.modelId || null;
      if (modelId && !D.models[modelId]) { var mm = modelId.match(/^lf_(\d+)_(\d+)$/); if (mm) PDFBook.ensureLocalModel(+mm[1], +mm[2]); }
      if (opts.openTab) this.state.activeTab = opts.openTab;
      this.applyModelSelection(modelId, { skipHeader: true });
      if (this.stage && this.stage.focusMode && this.stage.focusSinglePage && this.stage.focusPageIndex !== pageIndex) {
        this.stage.focusSinglePage(pageIndex, true);
        if (this.syncOnePageBtn) this.syncOnePageBtn();
      }
      if (this.updateNav) this.updateNav();
    };
    App.updatePageHeader = function (page) {
      var el = document.getElementById('panelPageNo'); if (el) el.textContent = 'PDF ' + pad(page.idx + 1, 3);
      el = document.getElementById('panelChapter'); if (el) el.textContent = page.chapter + ' · ' + String(page.section || '').slice(0, 24);
      el = document.getElementById('panelTitle'); if (el) el.textContent = page.title || page.section || page.chapter;
    };
    App.applyModelSelection = function (id, opts) {
      opts = opts || {};
      this.state.selectedId = id;
      this.state.selectedComponent = null; this.state.selectedAtom = null;
      this.stage.setHighlight(null);
      if (id) {
        var model = D.models[id]; if (!model) { id = null; this.state.selectedId = null; }
        else this.stage.selectModel(id);
      }
      if (!id) this.stage.selectModel(null);
      var page = D.pages[this.state.activePage];
      if (!opts.skipHeader) this.updatePageHeader(page);
      if (opts.openTab) this.state.activeTab = opts.openTab;
      this.updateTabUI(); this.updateQuizBadge(); this.renderActiveTab();
    };
    App.onModelPress = function (id) {
      var mm = D.models[id];
      if (mm && mm.local && mm.page != null && mm.page >= 0 && this.state.activePage !== mm.page) this.state.activePage = mm.page;
      if (this.state.selectedId !== id) this.applyModelSelection(id, { openTab: 'model' });
    };
    App.onModelClick = function (id, hit) {
      var model = D.models[id];
      if (model && model.local && model.page != null && model.page >= 0 && this.state.activePage !== model.page) this.state.activePage = model.page;
      if (this.state.selectedId !== id) this.applyModelSelection(id, { openTab: 'model' });
      if (hit && hit.isSwitch) { if (hit.componentId) this.selectComponent(id, hit.componentId); this.toggleModelDemo(id); return; }
      if (hit && hit.componentId) { this.selectComponent(id, hit.componentId); return; }
      if (hit && hit.atom) { this.selectAtom(id, hit.atom.index); return; }
      this.renderModelTab();
    };
    App.onKeywordClick = function (target, pageIndex, term) {
      if (!D.models[target]) { this.showToast('知识点：' + term); return; }
      this.showToast('知识串联：' + term + ' → ' + (D.models[target].cn || D.models[target].name));
      this.jumpToModel(target, { openTab: 'model' });
    };
    App.onFigureClick = function (pageIndex, figIndex) { this.showFigure(pageIndex, figIndex); };
    App.onLinkClick = function (pageIndex, targetPage) {
      if (targetPage == null || targetPage < 0 || targetPage >= D.pages.length) return;
      this.goToPage(targetPage, { toast: '已沿原书交叉引用跳转到第 ' + (targetPage + 1) + ' 页', openTab: 'model' });
    };
    App.onPageClick = function (pageIndex) {
      var p = D.pages[pageIndex]; if (!p) return;
      if (this.state.activePage !== pageIndex) this.setActivePage(pageIndex, { keepTab: true });
    };
    App.onQuizClick = function (pageIndex) { this.setActivePage(pageIndex, { openTab: 'quiz' }); };

    // ---------- 导航（左侧章节列表 + 目录弹窗 + 搜索） ----------
    App.buildNav = function () {
      var rail = document.getElementById('railList'); if (!rail) return;
      var titleEl = rail.parentElement && rail.parentElement.querySelector('.rail-title small');
      if (titleEl) titleEl.textContent = '56 章 · 1298 PAGES';
      var html = '';
      D.pdfMeta.chapters.forEach(function (ch, ci) {
        var isMain = /^(\d+|1e50)\s/.test(ch.title);
        if (!isMain) return;
        var short = ch.short || ch.title;
        var pages = ch.end - ch.page;
        html += '<button class="rail-item" data-page="' + ch.page + '" title="' + esc(ch.title) + '"><span class="rail-no">' + pad(ci + 1) + '</span><span class="rail-text"><b>' + esc(short) + '</b></span><span class="rail-progress">' + pages + ' 页</span></button>';
      });
      rail.innerHTML = html;
      rail.addEventListener('click', function (e) {
        var b = e.target.closest('[data-page]'); if (!b) return;
        App.closeModal(document.getElementById('tocModal'));
        App.goToPage(+b.getAttribute('data-page'), { toast: '正在前往：' + D.pages[+b.getAttribute('data-page')].chapter });
      });
      // 目录弹窗：全文搜索 + 章节目录
      var toc = document.getElementById('tocList');
      if (toc) {
        toc.innerHTML =
          '<div class="pdf-search-row"><input id="pdfSearchInput" class="pdf-search-input" type="search" placeholder="输入页码、章节名、化合物或任意关键词，如：苯 / 回流 / 立体化学" autocomplete="off"><button id="pdfSearchGo" class="btn-primary pdf-search-btn">检索教材</button></div>' +
          '<div id="pdfSearchInfo" class="pdf-search-info">全书 1,298 页 · 550 条原书目录 · 支持全文关键词检索</div>' +
          '<div id="pdfSearchResults" class="pdf-search-results"></div>' +
          '<div id="pdfTocTree" class="pdf-toc-tree"></div>';
        var tree = '';
        D.pdfMeta.chapters.forEach(function (ch, ci) {
          tree += '<div class="toc-chapter"><button class="toc-chapter-title pdf-ch-link" data-page="' + ch.page + '"><span>' + esc(ch.short || ch.title) + '</span><small>PDF 第 ' + (ch.page + 1) + ' 页 · ' + (ch.end - ch.page) + ' 页</small></button>';
          var subs = D.pdfMeta.toc.filter(function (t) { return t[0] >= 2 && t[2] >= ch.page && t[2] < ch.end; });
          if (subs.length) {
            tree += '<div class="toc-sub-list">';
            subs.slice(0, 40).forEach(function (t) {
              tree += '<button class="toc-row pdf-toc-sub" data-page="' + t[2] + '"><span class="toc-num">' + (t[2] + 1) + '</span><span class="toc-info"><b>' + esc(t[1]) + '</b><small>目录 L' + t[0] + '</small></span></button>';
            });
            if (subs.length > 40) tree += '<div class="toc-more">……本条目还有 ' + (subs.length - 40) + ' 个下级标题，可用上方搜索定位</div>';
            tree += '</div>';
          }
          tree += '</div>';
        });
        document.getElementById('pdfTocTree').innerHTML = tree;
        var timer = null;
        function hl(raw, exp) {
          var s = String(raw == null ? '' : raw);
          var loc = X.SearchNorm ? X.SearchNorm.locate(s, exp) : null;
          if (!loc) return esc(s);
          return esc(s.slice(0, loc.start)) + '<mark>' + esc(s.slice(loc.start, loc.end)) + '</mark>' + esc(s.slice(loc.end));
        }
        function runSearch() {
          var input = document.getElementById('pdfSearchInput'), q = (input.value || '').trim();
          var info = document.getElementById('pdfSearchInfo'), res = document.getElementById('pdfSearchResults');
          if (!q) { res.innerHTML = ''; info.textContent = '全书 1,298 页 · 550 条原书目录 · 支持全文关键词检索（上下标/全半角/常见同义名已规范化）'; App._lastSearchQuery = ''; return; }
          App._lastSearchQuery = q;
          var num = parseInt(q, 10);
          var SN = X.SearchNorm;
          var exp = SN ? SN.expandTerms(q) : { compact: q.toLowerCase(), display: q, terms: [q.toLowerCase()] };
          var pool = {};
          function put(c) { if (!pool[c.page] || pool[c.page].score < c.score) pool[c.page] = c; }
          // 目录条目（含上下标/同义词匹配）
          D.pdfMeta.toc.forEach(function (t) {
            var sc = SN ? SN.scoreDoc({ title: t[1], section: '', text: '' }, exp) : (t[1].toLowerCase().indexOf(exp.compact) >= 0 ? 10 : 0);
            if (sc > 0) put({ page: t[2], title: t[1], sub: '目录 · L' + t[0] + ' · PDF ' + (t[2] + 1), label: '目录', score: sc + 6 + (t[0] <= 2 ? 3 : 0) });
          });
          // 正文页（标题 8 分 / 小节 4 分 / 正文对数饱和词频）
          for (var i = 0; i < D.pages.length; i++) {
            var p = D.pages[i];
            var sc2 = SN ? SN.scoreDoc({ title: p.title || '', section: p.section || '', text: p.txt || '' }, exp)
              : ((p.txt || '').toLowerCase().indexOf(exp.compact) >= 0 ? 3 : 0);
            if (sc2 <= 0) continue;
            var loc = SN ? SN.locate(p.txt, exp) : null;
            var at = loc ? loc.start : 0, len = loc ? (loc.end - loc.start) : q.length;
            var snip = String(p.txt || '').slice(Math.max(0, at - 30), at + len + 54).replace(/\n/g, ' ');
            put({ page: i, title: p.title || ('第 ' + (i + 1) + ' 页'), sub: snip, label: '正文', score: sc2 });
          }
          var results = Object.keys(pool).map(function (k) { return pool[k]; });
          results.sort(function (a, b) { return (b.score - a.score) || (a.page - b.page); });
          var totalHit = results.length;
          results = results.slice(0, 40);
          if (/^\d{1,4}$/.test(q) && num >= 1 && num <= D.pages.length) results.unshift({ page: num - 1, title: '直接前往 PDF 第 ' + num + ' 页', sub: D.pages[num - 1].chapter + ' · ' + D.pages[num - 1].title, label: '页码', score: 999 });
          var synNote = (exp.terms.length > 1) ? (' · 已扩展同义/规范词：' + exp.terms.slice(1, 4).join('、')) : '';
          info.textContent = '关键词「' + q + '」匹配 ' + (totalHit >= 30 ? (totalHit + '+') : Math.max(totalHit, results.length)) + ' 条（目录 + 正文）' + synNote;
          if (!results.length) { res.innerHTML = '<div class="pdf-no-result">未找到相关章节或正文，试试更短的词（如「苯」「醇」「机理」），或检查化学式的写法（CH₄ 与 CH4 均可）。</div>'; return; }
          res.innerHTML = results.map(function (r) {
            return '<button class="pdf-search-item" data-page="' + r.page + '"><span class="ps-tag">' + esc(r.label) + '</span><span class="ps-main"><b>PDF ' + (r.page + 1) + ' · ' + hl(r.title, exp) + '</b><small>' + hl(r.sub, exp) + '</small></span><span class="ps-go">跳转 →</span></button>';
          }).join('');
        }
        document.getElementById('pdfSearchInput').addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(runSearch, 180); });
        document.getElementById('pdfSearchGo').addEventListener('click', runSearch);
        document.getElementById('pdfSearchInput').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); runSearch(); } });
        toc.addEventListener('click', function (e) {
          var b = e.target.closest('[data-page]'); if (!b) return;
          var pg = +b.getAttribute('data-page');
          App.closeModal(document.getElementById('tocModal'));
          App.goToPage(pg, { toast: '已定位到 PDF 第 ' + (pg + 1) + ' 页：' + D.pages[pg].title });
        });
      }
      // 底部统计
      var curatedN = Object.keys(D.models).filter(function (k) { return !D.models[k].local; }).length;
      var warmupN = 0; for (var wk in D.quizzes) warmupN += D.quizzes[wk].length;
      var foot = document.querySelector('.toc-foot span'); if (foot) foot.textContent = '1298 页原书 · ' + curatedN + ' 个精编 3D 模型 · ' + PDFBook.allFiguresCount().toLocaleString() + ' 个干净矢量骨架 · ' + warmupN + ' 道概念热身（旧版模板题）';
    };
    App.updateNav = function () {
      if (this.syncProgress) this.syncProgress();
      var s = this.stage.spread;
      Array.prototype.forEach.call(document.querySelectorAll('#railList [data-page]'), function (el) {
        var pg = D.pages[+el.getAttribute('data-page')]; var cur = D.pages[this.state.activePage];
        var on = cur && pg && (pg.ch === cur.ch);
        el.classList.toggle('active', !!on);
      }, this);
      var counter = document.getElementById('pageCounter'), stitle = document.getElementById('spreadTitle'), topc = document.getElementById('topChapter');
      var bp = document.getElementById('btnPrev'), bn = document.getElementById('btnNext');
      var panel = document.getElementById('panel'), barText = document.querySelector('#panelSheetBar .psb-text');
      var collapsed = panel && panel.classList.contains('m-collapsed');
      if (this.stage.focusMode) {
        var ai = Math.max(0, Math.min(D.pages.length - 1, this.state.activePage)), ap = D.pages[ai];
        if (counter) counter.textContent = 'PDF ' + pad(ai + 1, 3) + ' / ' + D.pages.length;
        if (stitle && ap) stitle.textContent = ap.chapter + ' · ' + (ap.title || ap.section || '');
        if (topc && ap) topc.textContent = ap.chapter + ' / ' + (ap.section || '');
        if (bp) bp.disabled = ai <= 0; if (bn) bn.disabled = ai >= D.pages.length - 1;
        if (barText && collapsed) barText.textContent = 'P.' + (ai + 1) + ' · 点页签展开学习';
        return;
      }
      var li = this.stage.slotPage(2 * s), ri = this.stage.slotPage(2 * s + 1);
      var left = D.pages[li >= 0 ? li : ri], right = D.pages[ri >= 0 ? ri : li];
      if (counter) counter.textContent = (li < 0 ? ('PDF 第 ' + (ri + 1) + ' 页') : ('PDF ' + (left.idx + 1) + '–' + (right.idx + 1))) + ' / ' + D.pages.length;
      if (stitle) stitle.textContent = left.chapter + ' · ' + (left.title || left.section || '');
      if (topc) topc.textContent = left.chapter + ' / ' + (left.section || '');
      if (bp) bp.disabled = s <= 0; if (bn) bn.disabled = s >= D.spreads.length - 1;
      if (barText && collapsed) barText.textContent = '跨页 ' + s + ' · 点页签展开学习';
    };
    App.goToSpread = function (target, fast) {
      var self = this;
      target = Math.max(0, Math.min(D.spreads.length - 1, target));
      if (target === this.stage.spread && !this.stage.turn) { var curi = this.stage.slotPage(target * 2); this.setActivePage(curi >= 0 ? curi : this.stage.slotPage(target * 2 + 1), { openTab: this.state.activeTab || 'model' }); return; }
      this.state.jumping = true;
      this.stage.goToSpread(target, true, function () {
        self.state.jumping = false; var l = self.stage.slotPage(target * 2); self.setActivePage(l >= 0 ? l : self.stage.slotPage(target * 2 + 1), { keepTab: true });
      });
    };
    App.goNext = function () {
      if (this.stage.turn || this.state.jumping) return;
      if (this.stage.focusMode) {
        var ni = this.state.activePage + 1;
        if (ni >= D.pages.length) { this.showToast('已经是最后一页了'); return; }
        this.goToPage(ni, { keepFocus: true, quiet: true });
        return;
      }
      if (this.stage.spread >= this.stage.spreadCount - 1) { this.showToast('已经是最后一页了'); return; }
      this.stage.goNext(false);
    };
    App.goPrev = function () {
      if (this.stage.turn || this.state.jumping) return;
      if (this.stage.focusMode) {
        var pi = this.state.activePage - 1;
        if (pi < 0) { this.showToast('已经是第一页了'); return; }
        this.goToPage(pi, { keepFocus: true, quiet: true });
        return;
      }
      if (this.stage.spread <= 0) { this.showToast('已经是第一页了'); return; }
      this.stage.goPrev(false);
    };

    // ---------- 模型面板 ----------
    App.relatedOf = function (id) {
      var out = [], edges = (D.graph && D.graph.edges) || [], seen = {};
      edges.forEach(function (e) { var other = null; if (e[0] === id) other = e[1]; else if (e[1] === id) other = e[0]; if (other && other !== id && !seen[other]) { seen[other] = 1; out.push({ id: other, rel: e[2] || '相关' }); } });
      return out;
    };
    App.refreshDemoStatus = function () {
      var id = this.state.selectedId; var inst = this.stage && this.stage.modelInstances[id]; if (!inst || !inst.api || !inst.api.toggle) return;
      var api = inst.api, on = api.isOn && api.isOn();
      var label = document.getElementById('modelDemoLabel'), stateEl = document.getElementById('modelDemoState'), read = document.getElementById('modelDemoReading');
      if (!label) return;
      if (id === 'galvanic') { label.textContent = on ? '断开开关 · 停止演示' : '闭合开关 · 开始演示'; stateEl.textContent = on ? '回路闭合 · 电流表偏转 · 铜片产生 H₂↑' : '回路断开 · 电子不流动'; read.textContent = ''; }
      else if (id === 'distillation') { label.textContent = on ? '熄灭酒精灯 · 停止加热' : '点燃酒精灯 · 开始蒸馏'; stateEl.textContent = on ? '加热中 · 蒸气冷凝成馏分' : '未加热 · 装置待机'; read.textContent = '馏出液收集进度 ' + Math.round((api.getProgress ? api.getProgress() : 0) * 100) + '%'; }
      else if (id === 'titration') { var p = api.getProgress ? api.getProgress() : 0; label.textContent = on ? '关闭旋塞 · 暂停滴定' : (p >= 0.999 ? '重新装液 · 再次滴定' : '打开旋塞 · 开始滴定'); stateEl.textContent = on ? '滴定中 · 逐滴加入并振荡' : (p >= 0.999 ? '已达终点 · 浅红色半分钟不褪色' : '旋塞关闭 · 可开始滴加'); read.textContent = '已滴加 ' + api.getReading() + ' / 20.00 mL'; }
      else if (inst.model.type === 'apparatus') {
        label.textContent = on ? '停止动态演示' : '开始动态演示';
        try { stateEl.textContent = (api.getReading ? api.getReading() : '演示中') || ''; } catch (e) { stateEl.textContent = ''; }
        read.textContent = api.getProgress ? ('进程 ' + Math.round(api.getProgress() * 100) + '%') : '';
      }
      var btn = document.getElementById('modelDemoBtn'); if (btn) btn.classList.toggle('on', !!on);
    };
    App.renderModelTab = function (keepScroll) {
      var el = document.getElementById('tab-model'), body = this.$panelBody(), st = body ? body.scrollTop : 0;
      var page = D.pages[this.state.activePage]; if (!page || !el) return;
      var id = this.state.selectedId;
      var m = id ? D.models[id] : null;
      var html = '';
      // 本页 3D 模型与插图列表
      var allCur = (page.curatedIds || []).filter(function (cid) { return (page.pCurated || []).indexOf(cid) < 0; }), figs = page.figs || [], pins = page.pins || [], pcs = page.pCurated || [];
      html += '<div class="pdf-page-models"><div class="section-label"><span>本页 3D 模型与干净骨架 · ' + (pcs.length + allCur.length + figs.length) + ' 个</span><i></i></div>';
      html += '<div class="pdf-chip-row">';
      pcs.forEach(function (cid) {
        var cm = D.models[cid], pcid = 'pc_' + page.idx + '_' + cid; if (!cm) return;
        var on = id === pcid || (m && m.localRef === cid && m.page === page.idx);
        html += '<button class="pdf-model-chip ' + (on ? 'active' : '') + '" data-lcmodel="' + pcid + '" title="本页命中 · RDKit 精标 3D 模型"><span>' + esc(cm.cn || cm.name) + '</span></button>';
      });
      allCur.forEach(function (cid) { var cm = D.models[cid]; if (!cm) return; html += '<button class="pdf-model-chip ' + (cid === id ? 'active' : '') + '" data-cmodel="' + cid + '"><span>' + esc(cm.cn || cm.name) + '</span></button>'; });
      figs.forEach(function (f, fi) {
        var lfid = 'lf_' + page.idx + '_' + fi;
        var active = lfid === id;
        html += '<button class="pdf-fig-chip ' + (active ? 'active' : '') + '" data-fig="' + fi + '" title="' + (active ? '点击收起 3D 骨架，恢复原书插图' : '点击在该插图上方展开可交互 3D 球棍骨架') + '"><b>3D</b><span>' + esc(f.f) + '</span><i>' + (active ? '收起' : '展开') + '</i></button>';
      });
        if (!pcs.length && !allCur.length && !figs.length) html += '<span class="pdf-no-model">本页没有可重建的分子插图，可查看概念热身或关联知识。</span>';
      html += '</div></div>';
      if (m) {
        var typeLabel = m.type === 'molecule' ? '3D 分子模型' : (m.local ? '3D 局部模型' : '3D 实验 / 谱图模型');
        html += '<div class="model-hero"><span class="type-chip ' + m.type + '">' + typeLabel + '</span><span class="model-dot" style="background:' + (m.color || '#2fa78f') + '"></span></div>';
        html += '<div class="model-name-row"><h3>' + esc(m.name) + '</h3><span class="model-cn">' + esc(m.cn) + '</span></div>';
        if (X.Provenance) html += X.Provenance.blockHtml(m);
        if (m.tagline) html += '<p class="model-tagline">' + esc(m.tagline) + '</p>';
        if (m.summary) html += '<p class="model-summary">' + esc(m.summary) + '</p>';
        if (m.equation) html += '<div class="equation-box">' + esc(m.equation) + '</div>';
        if (m.type === 'apparatus' && m.components && m.components.length) {
          html += '<div class="demo-card"><div class="demo-row"><button class="demo-btn" id="modelDemoBtn" data-action="toggle-demo"><span class="demo-dot"></span><span id="modelDemoLabel">开始动态演示</span></button><span class="demo-state" id="modelDemoState"></span></div><div class="demo-reading" id="modelDemoReading"></div><div class="demo-hint">点击模型上的开关 / 加热源，或上方按钮触发动态演示。</div></div>';
        }
        if (m.metrics && m.metrics.length) html += '<div class="section-label"><span>关键数据</span><i></i></div><div class="metrics">' + m.metrics.map(function (x) { var note = X.Provenance ? X.Provenance.tidyNote(x.note || '') : (x.note || ''); return '<div class="metric"><div class="metric-value">' + esc(x.label === '分子式' ? subDigits(x.value) : x.value) + '</div><div class="metric-label">' + esc(x.label) + '</div><div class="metric-note">' + esc(note) + '</div></div>'; }).join('') + '</div>';
        if (m.type === 'molecule') {
          if (this.state.selectedAtom) {
            var ag = this.atomGeometryInfo(m, this.state.selectedAtom.index);
            var provHint = X.Provenance ? X.Provenance.of(m).hint : '数值由三维坐标计算';
            html += '<div class="atom-picked"><span>已选原子</span><b>' + esc(this.state.selectedAtom.name) + ' ' + esc(this.state.selectedAtom.symbol) + ' <i>' + esc(this.state.selectedAtom.symbol) + (this.state.selectedAtom.index + 1) + '</i></b><small>' + esc(provHint) + '；点击模型上其他原子可切换</small>';
            if (ag) {
              html += '<div class="atom-measures">';
              var fLen = X.Provenance ? function (v) { return X.Provenance.fmtLength(m, v); } : function (v) { return v.toFixed(3) + ' Å'; };
              var fAng = X.Provenance ? function (v) { return X.Provenance.fmtAngle(m, v); } : function (v) { return v.toFixed(1) + '°'; };
              if (ag.bonds.length) html += '<div class="am-row"><em>键长</em><div>' + ag.bonds.slice(0, 6).map(function (b) { return '<span class="am-chip">' + esc(ag.atomLabel) + '—' + esc(b.label) + ' <strong>' + esc(fLen(b.len)) + '</strong></span>'; }).join('') + '</div></div>';
              if (ag.angles.length) html += '<div class="am-row"><em>键角</em><div>' + ag.angles.slice(0, 6).map(function (x) { return '<span class="am-chip">∠' + esc(x.a) + '—' + esc(ag.atomLabel) + '—' + esc(x.b) + ' <strong>' + esc(fAng(x.deg)) + '</strong></span>'; }).join('') + '</div></div>';
              html += '</div>';
            }
            html += '</div>';
          }
          html += '<div class="model-actions"><button class="btn-primary" data-action="inspect">放大检视模型</button><button class="btn-ghost" data-action="reset-model">复位模型</button></div>';
          html += '<p class="micro-hint">在书页上：拖拽模型旋转 · 滚轮缩放 · 点击原子高亮查看模型几何；「放大检视」中可点选 2–3 个原子测量（数值精度按上方来源标注，非实验测定）。</p>';
        } else {
          var comps = m.components || []; var sel = null; comps.forEach(function (c) { if (c.id === this.state.selectedComponent) sel = c; }, this);
          html += '<div class="section-label"><span>组件 / 谱峰 · 点击查看原理</span><i></i></div>';
          html += '<div class="comp-chips">' + comps.map(function (c) { return '<button class="comp-chip ' + (sel && sel.id === c.id ? 'active' : '') + '" data-comp="' + c.id + '">' + esc(c.name) + '</button>'; }).join('') + '</div>';
          if (sel) html += '<div class="component-detail"><div class="comp-role">' + esc(sel.role || '') + '</div><h4>' + esc(sel.name) + '</h4><p>' + esc(sel.desc || '') + '</p></div>';
          else html += '<div class="component-empty">点选组件/谱峰，或直接点击三维模型上的对应部件。</div>';
          html += '<div class="model-actions"><button class="btn-primary" data-action="inspect">放大检视</button><button class="btn-ghost" data-action="reset-model">复位模型</button></div>';
        }
        html += '<div class="section-label"><span>原理要点</span><i></i></div><div class="principle-card">' + esc(m.principle || '') + '</div>';
        // 教材出处 & 相关章节
        var relPages = PDFBook.findRelatedPages(m, 7);
        html += '<div class="section-label"><span>教材出处 · 相关章节</span><i></i></div><div class="pdf-related-pages">';
        if (m.local) html += '<button class="pdf-page-chip" data-gopage="' + m.page + '"><b>本页 P' + (m.page + 1) + '</b><small>' + esc(D.pages[m.page].chapter) + '</small></button>';
        relPages.forEach(function (r) { html += '<button class="pdf-page-chip" data-gopage="' + r.page + '"><b>P' + (r.page + 1) + ' · ' + esc(r.term) + '</b><small>' + esc(r.ch) + '</small></button>'; });
        html += '</div>';
        var rel = this.relatedOf(m.localRef || id);
        if (rel.length) {
          html += '<div class="section-label"><span>知识串联</span><i></i></div><div class="related-row">';
          rel.slice(0, 8).forEach(function (r) { var rm = D.models[r.id] || D.graph.nodes.filter(function (n) { return n.id === r.id; })[0]; var label = rm ? (rm.cn || rm.name || rm.label) : r.id; html += '<button class="related-chip" data-related="' + r.id + '" title="' + esc(r.rel) + '">' + esc(label) + '<small>' + esc(r.rel) + '</small></button>'; });
          html += '</div>';
        }
      } else {
        html += '<div class="empty-card"><div class="empty-ic">📖</div><h3>' + esc(page.title || '原书阅读') + '</h3><p>当前页没有可重建的分子模型。原书排版、反应式与正文均完整保留；可点击书页上的关键词热区、原书蓝色交叉引用，或上方其他页的 3D 模型与概念热身。</p><button class="btn-primary" data-action="open-quiz">打开概念热身 →</button></div>';
      }
      el.innerHTML = html;
      if (keepScroll && body) body.scrollTop = st;
      this.refreshDemoStatus();
    };

    // ---------- 知识串联（自适应节点列表 + 图） ----------
    App.renderGraphTab = function () {
      var el = document.getElementById('tab-graph'); if (!el) return;
      var g = D.graph;
      var models = g.nodes.filter(function (n) { return n.kind === 'model' && D.models[n.id]; });
      var concepts = g.nodes.filter(function (n) { return n.kind === 'concept'; });
      var selected = this.state.selectedId, focus = this.state.graphFocus;
      var selectedRef = selected && D.models[selected] ? (D.models[selected].localRef || selected) : selected;
      var active = focus || selectedRef;
      var html = '<div class="graph-head"><span class="type-chip">知识串联</span><span class="graph-count">' + models.length + ' 模型 · ' + concepts.length + ' 概念 · ' + g.edges.length + ' 关联</span></div>';
      html += '<p class="graph-intro">点击任意节点跳转到教材对应页的 3D 模型；选中模型会高亮其全书相关章节与关键词。</p>';
      if (focus) {
        var fn = g.nodes.filter(function (n) { return n.id === focus; })[0];
        if (fn) {
          html += '<div class="graph-focus-card"><div class="gf-title">' + esc(fn.label) + '</div><p>' + esc(fn.desc || '') + '</p></div>';
          var rels = this.relatedOf(focus);
          html += '<div class="graph-list">';
          rels.forEach(function (r) { var rm = D.models[r.id]; if (!rm) return; html += '<button class="graph-item" data-node="' + r.id + '"><span class="gi-kind model">模型</span><span class="gi-label">' + esc(rm.cn || rm.name) + '</span><small>' + esc(r.rel) + ' →</small></button>'; });
          html += '</div><button class="graph-clear" data-graph-clear="1">返回全部知识点</button>';
        }
      } else if (selected && D.models[selected]) {
        var sm = D.models[selected];
        var rs = this.relatedOf(selectedRef);
        var center = sm.cn || sm.name || sm.label || selected;
        var W = 360, H = 270, cx = 180, cy = 140;
        var n = Math.min(rs.length, 10), pos = {};
        pos[selected] = { x: cx, y: cy };
        rs.slice(0, 10).forEach(function (r, i) { var a = -Math.PI / 2 + i * 2 * Math.PI / Math.max(1, n); pos[r.id] = { x: cx + 122 * Math.cos(a), y: cy + 98 * Math.sin(a) }; });
        var svg = '<svg class="kg-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="当前模型关联图">';
        svg += '<rect x="1" y="1" width="' + (W - 2) + '" height="' + (H - 2) + '" rx="18" fill="#fbf8f0" stroke="#e3d9c6"/>';
        rs.slice(0, 10).forEach(function (r) {
          var b = pos[r.id]; if (!b) return;
          svg += '<line x1="' + cx + '" y1="' + cy + '" x2="' + b.x.toFixed(1) + '" y2="' + b.y.toFixed(1) + '" stroke="#d58a2e" stroke-width="2" stroke-opacity="0.75"/>';
        });
        rs.slice(0, 10).forEach(function (r) {
          var rm = D.models[r.id] || g.nodes.filter(function (x) { return x.id === r.id; })[0]; if (!rm) return;
          var b = pos[r.id]; var isModel = !!D.models[r.id];
          var label = (rm.cn || rm.name || rm.label || r.id).slice(0, 4);
          svg += '<g class="kg-node" data-node="' + r.id + '" style="cursor:pointer"><circle cx="' + b.x.toFixed(1) + '" cy="' + b.y.toFixed(1) + '" r="' + (isModel ? 21 : 24) + '" fill="' + (isModel ? '#178477' : '#f7e4c1') + '" stroke="' + (isModel ? '#0b4d46' : '#c89545') + '" stroke-width="1.4"/><text x="' + b.x.toFixed(1) + '" y="' + (b.y + 0.5).toFixed(1) + '" text-anchor="middle" dominant-baseline="central" font-size="9" font-weight="700" fill="' + (isModel ? '#ffffff' : '#5b3e15') + '" style="pointer-events:none">' + esc(label) + '</text></g>';
        });
        svg += '<circle cx="' + cx + '" cy="' + cy + '" r="32" fill="#0b5f56" stroke="#ffcf7a" stroke-width="3"/><text x="' + cx + '" y="' + (cy + 1) + '" text-anchor="middle" dominant-baseline="central" font-size="10" font-weight="700" fill="#ffffff" style="pointer-events:none">' + esc(center.slice(0, 5)) + '</text></svg>';
        html += '<div class="graph-head" style="margin-top:4px"><span class="type-chip">当前模型关联</span></div>' + svg;
        html += '<div class="graph-list">';
        rs.forEach(function (r) { var rm = D.models[r.id] || g.nodes.filter(function (x) { return x.id === r.id; })[0]; var label = rm ? (rm.cn || rm.name || rm.label) : r.id; html += '<button class="graph-item" data-node="' + r.id + '"><span class="gi-kind model">' + (D.models[r.id] ? '模型' : '概念') + '</span><span class="gi-label">' + esc(label) + '</span><small>' + esc(r.rel) + ' →</small></button>'; });
        html += '</div>';
      } else {
        html += '<div class="graph-list">';
        concepts.forEach(function (c) { html += '<button class="graph-item" data-node="' + c.id + '"><span class="gi-kind concept">概念</span><span class="gi-label">' + esc(c.label) + '</span><small>' + esc((c.desc || '').slice(0, 22)) + '… →</small></button>'; });
        html += '</div>';
      }
      html += '<div class="section-label"><span>核心模型速查 · 点击直达教材页</span><i></i></div><div class="pdf-chip-row">';
      models.slice(0, 60).forEach(function (n) { var mm = D.models[n.id] || {}; html += '<button class="pdf-model-chip" data-node="' + n.id + '">' + esc(n.label || mm.cn || n.id) + '</button>'; });
      html += '</div>';
      el.innerHTML = html;
    };
    App.onGraphClick = function (e) {
      var clear = e.target.closest('[data-graph-clear]'); if (clear) { this.state.graphFocus = null; this.renderGraphTab(); return; }
      var nodeEl = e.target.closest('[data-node]'); if (!nodeEl) return;
      var id = nodeEl.getAttribute('data-node');
      var node = (D.graph.nodes || []).filter(function (n) { return n.id === id; })[0]; if (!node) return;
      if (D.models[id]) { this.state.graphFocus = null; this.jumpToModel(id, { openTab: 'model' }); }
      else { this.state.graphFocus = (this.state.graphFocus === id ? null : id); this.renderGraphTab(); }
    };

    // ---------- 悬停提示扩展 ----------
    App.onHover = function (info) {
      this.state.hoverInfo = info || null;
      var tip = document.getElementById('hoverTip'); if (!tip) return;
      if (!info) { tip.classList.remove('show'); return; }
      var text = '';
      if (info.type === 'model') {
        var m = D.models[info.modelId] || {};
        if (info.componentId) { var comp = (m.components || []).filter(function (c) { return c.id === info.componentId; })[0]; text = comp ? (comp.name + ' · ' + (comp.role || '') + ' · 点击查看原理') : ((m.cn || '') + ' · 点击选择'); }
        else if (info.atom) text = info.atom.name + '原子 ' + info.atom.symbol + ' · 点击高亮';
        else if (info.bondLen) text = '共价键 · 键长 ' + (X.Provenance ? X.Provenance.fmtLength(m, Number(info.bondLen)) : (Number(info.bondLen).toFixed(3) + ' Å')) + ' · 点击原子可查看相连的键长/键角';
        else text = (m.cn || m.name || '') + (m.type === 'molecule' ? ' · 拖拽旋转 / 滚轮缩放 / 点击选择' : ' · 点击选择 / 拖拽旋转');
      } else if (info.type === 'keyword') { var km = D.models[info.target]; text = '知识串联：' + info.term + ' → ' + (km ? (km.cn || km.name) : info.target) + ' · 点击前往'; }
      else if (info.type === 'quiz') text = '打开本页概念热身 · 即时反馈解析';
      else if (info.type === 'corner') text = '按住并拖拽页角翻页';
      else if (info.type === 'figure') { var pg = D.pages[info.pageIndex], f = pg && pg.figs[info.figIndex]; text = f ? ('教材插图 · ' + f.f + ' · 点击生成 3D 模型') : '点击生成 3D 模型'; }
      else if (info.type === 'link') text = '原书交叉引用 · 点击跳转到 PDF 第 ' + (info.targetPage + 1) + ' 页';
      tip.textContent = text;
      tip.classList.add('show'); this.positionHoverTip();
    };

    // ---------- 页内事件委托扩展（fig chip / curated chip / related page / open-quiz） ----------
    var tabModel = document.getElementById('tab-model');
    if (tabModel) tabModel.addEventListener('click', function (e) {
      var fig = e.target.closest('[data-fig]');
      if (fig) { App.showFigure(App.state.activePage, +fig.getAttribute('data-fig')); return; }
      var lcm = e.target.closest('[data-lcmodel]');
      if (lcm) { App.applyModelSelection(lcm.getAttribute('data-lcmodel'), { openTab: 'model' }); return; }
      var cm = e.target.closest('[data-cmodel]');
      if (cm) { App.jumpToModel(cm.getAttribute('data-cmodel'), { openTab: 'model' }); return; }
      var gp = e.target.closest('[data-gopage]');
      if (gp) { App.goToPage(+gp.getAttribute('data-gopage'), { toast: '已跳转到相关教材页' }); return; }
      var a = e.target.closest('[data-action="open-quiz"]');
      if (a) { App.setTab('quiz'); return; }
    });

    // ---------- 手机端：单页阅读 + 可折叠学习面板 ----------
    App.isMobileSheet = function () {
      return window.innerWidth <= 820 || (window.innerWidth <= 1024 && window.innerHeight <= 500 && window.innerWidth > window.innerHeight);
    };
    App.syncOnePageBtn = function () {
      var one = document.getElementById('btnOnePage'); if (!one || !this.stage) return;
      var mobile = this.isMobileSheet();
      var on = !!this.stage.focusMode;
      one.classList.toggle('on', on);
      var sp = one.querySelector('span');
      if (sp) sp.textContent = mobile ? (on ? '对开总览' : '单页阅读') : (on ? '退出近读' : '单页近读');
      one.title = mobile ? (on ? '切换为双页摊开总览' : '放大到单页阅读当前页') : (on ? '退出单页近读，返回双页立体视图' : '放大居中阅读当前页原书矢量文字，再次点击返回双页立体视图');
      one.setAttribute('aria-pressed', on ? 'true' : 'false');
    };
    App.setSheetCollapsed = function (collapsed) {
      var p = document.getElementById('panel'); if (!p) return;
      p.classList.toggle('m-collapsed', !!collapsed);
      var bar = document.getElementById('panelSheetBar');
      if (bar) {
        bar.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
        var t = bar.querySelector('.psb-text');
        if (t) t.textContent = collapsed ? ('P.' + (this.state.activePage + 1) + ' · 点页签展开学习') : '学习面板 · 点此收起看大页';
      }
      var st = this.stage;
      if (st) {
        requestAnimationFrame(function () { st.resize(); });
        setTimeout(function () { st.resize(); }, 40);
        setTimeout(function () { st.resize(); }, 260);
      }
      if (this.updateNav) this.updateNav();
    };

    var origSetTab = App.setTab;
    App.setTab = function (tab) {
      var r = origSetTab.apply(this, arguments);
      if (this.isMobileSheet && this.isMobileSheet()) this.setSheetCollapsed(false);
      return r;
    };

    var origInit = App.init;
    App.init = function () {
      var r = origInit.apply(this, arguments);
      if (!this.stage) return r;
      var self = this;
      // 学习面板抽屉条
      var bar = document.getElementById('panelSheetBar');
      if (bar) bar.addEventListener('click', function () {
        var p = document.getElementById('panel');
        self.setSheetCollapsed(!(p && p.classList.contains('m-collapsed')));
      });
      if (this.syncMobileClasses) this.syncMobileClasses();
      if (this.isMobileSheet()) {
        this.stage.focusSinglePage(this.state.activePage, false);
        this.setSheetCollapsed(true);
        // 宿主（StudyScape）已有自己的手机书页栏与全屏入口；嵌入时不再弹长提示遮住首屏书页。
        if (window.parent === window) setTimeout(function () { self.showToast('单页阅读已开启：左右滑动翻页 · 双指缩放或双击放大 · 底部按钮逐页翻', 3400); }, 600);
      } else {
        this.setSheetCollapsed(false);
      }
      this.syncOnePageBtn();
      this.updateNav();
      return r;
    };

    App.syncMobileClasses = function () {
      var ms = this.isMobileSheet();
      var land = ms && window.innerWidth > window.innerHeight && window.innerHeight <= 500;
      document.documentElement.classList.toggle('m-sheet', !!ms);
      document.documentElement.classList.toggle('m-land', !!land);
    };
    App.syncMobileClasses();
    var lastMobile = App.isMobileSheet();
    window.addEventListener('resize', function () {
      App.syncMobileClasses();
      clearTimeout(App._mResizeTimer);
      App._mResizeTimer = setTimeout(function () {
        App.syncMobileClasses();
        var nowM = App.isMobileSheet();
        if (nowM !== lastMobile && App.stage) {
          lastMobile = nowM;
          if (nowM) { App.stage.focusSinglePage(App.state.activePage, false); App.setSheetCollapsed(true); }
          else { App.stage.clearPageFocus(); App.setSheetCollapsed(false); }
          App.syncOnePageBtn(); App.updateNav();
        } else if (App.stage && App.stage.focusMode) {
          App.updateNav();
        }
      }, 180);
    });

    // ---------- 舞台工具：阅读进度条 / 跳页弹窗 / 原图对照 / 章节跳转 ----------
    function mainChapters() {
      return (D.pdfMeta.chapters || []).filter(function (ch) { return /^(\d+|1e50)\s/.test(ch.title); });
    }
    function curChapterIndex() {
      var arr = mainChapters(), pg = App.state.activePage, best = -1;
      for (var i = 0; i < arr.length; i++) { if (arr[i].page <= pg) best = i; else break; }
      return best;
    }
    function submitJump(raw) {
      var v = String(raw == null ? '' : raw).trim();
      if (!v) return;
      var num = parseInt(v, 10);
      if (/^\d{1,4}$/.test(v) && num >= 1 && num <= D.pages.length) {
        App.closeModal(document.getElementById('jumpModal'));
        App.goToPage(num - 1, { toast: '已翻到 PDF 第 ' + num + ' 页 · ' + D.pages[num - 1].chapter });
        return;
      }
      var q = v.toLowerCase();
      for (var i = 0; i < D.pages.length; i++) { if ((D.pages[i].txt || '').toLowerCase().indexOf(q) >= 0) { App.closeModal(document.getElementById('jumpModal')); App.goToPage(i, { toast: '已定位到首次出现「' + v + '」的 PDF 第 ' + (i + 1) + ' 页' }); return; } }
      for (var j = 0; j < D.pdfMeta.toc.length; j++) { if (D.pdfMeta.toc[j][1].indexOf(v) >= 0) { App.closeModal(document.getElementById('jumpModal')); App.goToPage(D.pdfMeta.toc[j][2], { toast: '已定位到章节：' + D.pdfMeta.toc[j][1] }); return; } }
      App.showToast('没有找到「' + v + '」，可点右上角「目录」使用全文搜索。');
    }
    function buildJumpModal() {
      var modal = document.createElement('div');
      modal.id = 'jumpModal'; modal.className = 'modal hidden jump-modal';
      modal.setAttribute('role', 'dialog'); modal.setAttribute('aria-modal', 'true'); modal.setAttribute('aria-label', '跳页与页码直达');
      modal.innerHTML =
        '<div class="jump-card">' +
          '<div class="modal-head"><div><span class="eyebrow">GO TO PAGE</span><h2>跳页 · 页码直达</h2></div><button id="jumpClose" class="icon-close" aria-label="关闭跳页">✕</button></div>' +
          '<div class="pdf-search-row jump-row"><input id="jumpInput" class="pdf-search-input" type="text" autocomplete="off" placeholder=""><button id="jumpGo" class="btn-primary pdf-search-btn">跳转</button></div>' +
          '<div id="jumpChips" class="jump-chips"></div>' +
          '<div class="jump-hint">输入纯数字直达该 PDF 页；输入关键词自动定位全书首次出现页。也可用「目录」进行全文检索。</div>' +
        '</div>';
      document.body.appendChild(modal);
      modal.addEventListener('click', function (e) {
        if (e.target === modal || e.target.closest('#jumpClose')) { App.closeModal(modal); return; }
        var chip = e.target.closest('[data-jump-page]');
        if (chip) { App.closeModal(modal); var pg = +chip.getAttribute('data-jump-page'); App.goToPage(pg, { toast: '已前往：' + D.pages[pg].chapter }); }
      });
      document.getElementById('jumpGo').addEventListener('click', function () { submitJump(document.getElementById('jumpInput').value); });
      var inp = document.getElementById('jumpInput');
      inp.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); submitJump(inp.value); }
        else if (e.key === 'Escape') { e.stopPropagation(); App.closeModal(modal); }
      });
    }
    function openJumpModal() {
      var modal = document.getElementById('jumpModal');
      if (!modal) { buildJumpModal(); modal = document.getElementById('jumpModal'); }
      var arr = mainChapters(), ci = curChapterIndex();
      var chips = '';
      if (ci > 0) chips += '<button class="pdf-model-chip" data-jump-page="' + arr[ci - 1].page + '" title="' + esc(arr[ci - 1].title) + '">⇤ 上一章 · P' + (arr[ci - 1].page + 1) + '</button>';
      if (ci >= 0) chips += '<button class="pdf-model-chip" data-jump-page="' + arr[ci].page + '" title="' + esc(arr[ci].title) + '">◈ 本章起始 · P' + (arr[ci].page + 1) + '</button>';
      if (ci >= 0 && ci < arr.length - 1) chips += '<button class="pdf-model-chip" data-jump-page="' + arr[ci + 1].page + '" title="' + esc(arr[ci + 1].title) + '">下一章 ⇥ · P' + (arr[ci + 1].page + 1) + '</button>';
      document.getElementById('jumpChips').innerHTML = chips;
      var inp = document.getElementById('jumpInput');
      inp.value = '';
      inp.placeholder = '页码 1–' + D.pages.length + '，或关键词（如：苯、回流、SN2）';
      App.openModal(modal);
      try { inp.focus(); } catch (e) { }
    }
    function injectProgressBar() {
      var stageEl = document.getElementById('stage');
      if (!stageEl || document.getElementById('pdfProgress')) return;
      var wrap = document.createElement('div');
      wrap.id = 'pdfProgress'; wrap.className = 'pdf-progress';
      wrap.setAttribute('role', 'slider'); wrap.setAttribute('tabindex', '0');
      wrap.setAttribute('aria-label', '全书阅读进度：点击或拖动快速定位页码，聚焦后可用方向键翻页');
      wrap.setAttribute('aria-valuemin', '1'); wrap.setAttribute('aria-valuemax', String(D.pages.length));
      wrap.innerHTML = '<div class="pp-track"><div class="pp-fill" id="ppFill"></div><div class="pp-ticks" id="ppTicks" aria-hidden="true"></div><div class="pp-knob" id="ppKnob" aria-hidden="true"></div></div><div class="pp-bubble hidden" id="ppBubble"></div>';
      stageEl.appendChild(wrap);
      var th = '';
      mainChapters().forEach(function (ch) { th += '<i style="left:' + (ch.page / Math.max(1, D.pages.length - 1) * 100).toFixed(2) + '%"></i>'; });
      wrap.querySelector('#ppTicks').innerHTML = th;
      var track = wrap.querySelector('.pp-track'), fill = wrap.querySelector('#ppFill'), knob = wrap.querySelector('#ppKnob'), bubble = wrap.querySelector('#ppBubble');
      var dragging = false;
      function fracAt(clientX) {
        var r = track.getBoundingClientRect();
        return Math.max(0, Math.min(1, (clientX - r.left) / Math.max(1, r.width)));
      }
      function pageAt(frac) { return Math.max(0, Math.min(D.pages.length - 1, Math.round(frac * (D.pages.length - 1)))); }
      function paintFrac(frac) {
        var pct = (frac * 100).toFixed(2) + '%';
        fill.style.width = pct; knob.style.left = pct;
      }
      function showBubble(frac, pg) {
        var p = D.pages[pg];
        bubble.innerHTML = '<b>PDF 第 ' + (pg + 1) + ' 页 / ' + D.pages.length + '</b><span>' + esc(p.chapter || '') + (p.title ? ' · ' + esc(p.title) : '') + '</span>';
        bubble.style.left = Math.max(80, Math.min(track.clientWidth - 80, frac * track.clientWidth)) + 'px';
        bubble.classList.remove('hidden');
        wrap.setAttribute('aria-valuenow', String(pg + 1));
        wrap.setAttribute('aria-valuetext', 'PDF 第 ' + (pg + 1) + ' 页 / 共 ' + D.pages.length + ' 页 · ' + (p.chapter || ''));
      }
      wrap.addEventListener('pointerdown', function (e) {
        if (e.button !== undefined && e.button !== 0) return;
        dragging = true; wrap.classList.add('dragging');
        try { wrap.setPointerCapture(e.pointerId); } catch (er) { }
        var frac = fracAt(e.clientX);
        paintFrac(frac); showBubble(frac, pageAt(frac));
        e.preventDefault();
      });
      wrap.addEventListener('pointermove', function (e) {
        var frac = fracAt(e.clientX), pg = pageAt(frac);
        if (dragging) { paintFrac(frac); showBubble(frac, pg); }
        else showBubble(frac, pg);
      });
      wrap.addEventListener('pointerleave', function () { if (!dragging) bubble.classList.add('hidden'); });
      wrap.addEventListener('pointerup', function (e) {
        if (!dragging) return;
        dragging = false; wrap.classList.remove('dragging');
        bubble.classList.add('hidden');
        var frac = fracAt(e.clientX), pg = pageAt(frac);
        paintFrac(frac);
        App.goToPage(pg, { toast: '已定位到 PDF 第 ' + (pg + 1) + ' 页 · ' + D.pages[pg].chapter });
      });
      wrap.addEventListener('pointercancel', function () { dragging = false; wrap.classList.remove('dragging'); bubble.classList.add('hidden'); App.syncProgress(); });
      wrap.addEventListener('keydown', function (e) {
        var cur = App.state.activePage, tgt = -1;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') tgt = cur + 1;
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') tgt = cur - 1;
        else if (e.key === 'Home') tgt = 0;
        else if (e.key === 'End') tgt = D.pages.length - 1;
        else if (e.key === 'Escape') { wrap.blur(); return; }
        if (tgt < 0 || tgt > D.pages.length - 1) return;
        e.preventDefault(); e.stopPropagation();
        App.goToPage(tgt, { quiet: true, toast: '已定位到 PDF 第 ' + (tgt + 1) + ' 页 · ' + D.pages[tgt].chapter });
      });
      // 与 updateNav 同步：进度条反映当前阅读位置
      App.syncProgress = function () {
        var n = D.pages.length;
        var pg = Math.max(0, Math.min(n - 1, this.state.activePage));
        paintFrac(pg / Math.max(1, n - 1));
        wrap.setAttribute('aria-valuenow', String(pg + 1));
        wrap.setAttribute('aria-valuetext', 'PDF 第 ' + (pg + 1) + ' 页 / 共 ' + n + ' 页 · ' + (D.pages[pg].chapter || ''));
      };
      App.syncProgress();
    }
    function injectTools() {
      var tools = document.querySelector('.view-tools');
      if (tools && !document.getElementById('btnOrig')) {
        injectProgressBar();
        var jo = document.createElement('button'); jo.id = 'btnJump'; jo.className = 'view-btn'; jo.title = '打开跳页弹窗：输入 PDF 页码或关键词直接翻到该页';
        jo.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M5 5h14v14H5z" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8.5 9h7M8.5 12h7M8.5 15h4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg><span>跳页</span>';
        tools.appendChild(jo);
        jo.addEventListener('click', function () { openJumpModal(); });
        var orig = document.createElement('button'); orig.id = 'btnOrig'; orig.className = 'view-btn'; orig.title = '切换查看原书二维插图与 3D 替换视图';
        orig.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M4 6h16v12H4z" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M4 15l4.5-4 3.5 3 3-2.5L20 15" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg><span>原图对照</span>';
        tools.appendChild(orig);
        orig.addEventListener('click', function () {
          D.pdfShowOriginal = !D.pdfShowOriginal;
          orig.classList.toggle('on', !!D.pdfShowOriginal);
          orig.querySelector('span').textContent = D.pdfShowOriginal ? '3D 替换' : '原图对照';
          App.stage.rerenderVisible(App.state.selectedId);
          App.showToast(D.pdfShowOriginal ? '已切换为原书二维插图对照（3D 模型仍悬浮可交互）' : '已切回 3D 智能替换视图', 2000);
        });
        var one = document.createElement('button'); one.id = 'btnOnePage'; one.className = 'view-btn'; one.title = '放大居中阅读当前页原书矢量文字，再次点击返回双页立体视图（快捷键 P）';
        one.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M6 4h12v16H6z" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M9 8h6M9 11h6M9 14h4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg><span>单页近读</span>';
        tools.appendChild(one);
        one.addEventListener('click', function () { App._pdfToggleOnePage(); });
        var btnReset = document.getElementById('btnReset');
        if (btnReset) btnReset.addEventListener('click', function () { setTimeout(function () { App.syncOnePageBtn(); App.updateNav(); }, 20); });
      }
      // 底部页码条点击 → 跳页弹窗（页码直达的第二个入口）
      var pmeta = document.querySelector('.page-dock .page-meta');
      if (pmeta && !pmeta._jumpWired) {
        pmeta._jumpWired = true;
        pmeta.classList.add('page-meta-clickable');
        pmeta.title = '点击打开跳页：输入页码直达，或拖动顶部阅读进度条快速定位';
        pmeta.addEventListener('click', function () { openJumpModal(); });
      }
      var rt = document.querySelector('.rail-tip');
      if (rt) rt.innerHTML = '<kbd>←</kbd><kbd>→</kbd> 翻页 · <kbd>[</kbd><kbd>]</kbd> 跳章<br><kbd>?</kbd> 全部快捷键 · 拖页角手动翻页';
      var stats = document.querySelector('.brand-sub'); if (stats) stats.textContent = 'Clayden《有机化学》第二版 · 1298 页原书 · 分子结构 3D 重建';
      var edition = document.querySelector('.brand-edition'); if (edition) edition.textContent = 'Clayden 有机化学 · 全书增强版';
      var hint = document.getElementById('stageHint'); if (hint) hint.innerHTML = '<span class="hint-dot"></span>拖拽旋转 · 滚轮缩放 · 点击 3D 模型或「3D」徽标展开 · 点击琥珀色高亮词/蓝色交叉引用跳转 · 拖右下页角翻页';
    }
    // 章节级跳转（[ / ]）：上一章 / 下一章起始页；已在本章开头不足 4 页时再按 [ 直达上一章
    App.chapterJump = function (dir) {
      var arr = mainChapters();
      if (!arr.length) { App.showToast('当前没有章节目录'); return; }
      var ci = curChapterIndex();
      if (dir < 0) {
        if (ci < 0) { App.showToast('已经在第一章了'); return; }
        var p = D.pages[App.state.activePage];
        var tgt = (ci > 0 && p && (p.idx - arr[ci].page) < 4) ? ci - 1 : ci;
        App.goToPage(arr[tgt].page, { toast: '已前往：' + arr[tgt].title });
      } else {
        if (ci >= arr.length - 1) { App.showToast('已经是最后一章了'); return; }
        var next = arr[Math.max(0, ci + 1)];
        App.goToPage(next.page, { toast: '已前往：' + next.title });
      }
    };
    // Home / End：全书首末页
    App.jumpEdge = function (which) {
      var n = D.pages.length;
      App.goToPage(which ? n - 1 : 0, { toast: which ? '已到全书最后一页（PDF 第 ' + n + ' 页）' : '已回到全书开篇（封面）' });
    };
    // 单页近读开关（按钮 / P 键共用）
    App._pdfToggleOnePage = function () {
      if (App.stage.focusMode) App.stage.clearPageFocus();
      else App.stage.focusSinglePage(App.state.activePage, false);
      App.syncOnePageBtn();
      App.updateNav();
    };
    // 安装完成后立即执行的 DOM 增强（待 App.init 前 DOM 已解析）
    injectTools();
    App._pdfInjected = true;
  }

  bootPromise.then(function () {
    if (D.isPDFBook && X.App) installPdfUI(X.App);
  });
})(window);


/* ===== src/offline.js ===== */
/* ============================================================
 * 学补 · 离线缓存管理（P1-03 Service Worker + 「保存整本离线」）
 * - register(): https 或 localhost 下注册 ./sw.js（嵌入 iframe 不注册，避免污染宿主域）
 * - saveAll(onProgress): 把 index.html/version.json/worker/4 个 PDF 分片整文件写入 Cache Storage
 * - clearSaved(): 删除当前版本缓存
 * - isSaved(): 检查当前版本缓存是否完整
 * 所有失败都静默降级（不影响在线/离线单文件阅读）。
 * ============================================================ */
(function (root) {
  var X = root.Xuebu = root.Xuebu || {};
  var Offline = {
    supported: false,
    embed: false,
    _registering: false,
    init: function () {
      try {
        var proto = root.location.protocol, host = root.location.hostname;
        this.supported = !!(root.navigator && 'serviceWorker' in root.navigator && root.caches) &&
          (proto === 'https:' || host === 'localhost' || host === '127.0.0.1');
        this.embed = /^(1|true|yes|on)$/i.test(String(new URLSearchParams(root.location.search).get('embed') || ''));
      } catch (e) { this.supported = false; }
      return this;
    },
    cacheName: function () {
      if (root.__SW_CACHE_NAME__) return String(root.__SW_CACHE_NAME__);
      var b = root.__XUEBU_BUILD__ || {};
      return 'xuebu-sw-' + (b.version || '0') + '-' + (b.builtAt || '').replace(/[^0-9]/g, '').slice(0, 10);
    },
    assetList: function () {
      var out = ['', 'index.html', 'version.json'];
      if (root.__PDF_WORKER_SRC__) out.push(root.__PDF_WORKER_SRC__);
      if (root.__META_URL__) out.push(root.__META_URL__);
      if (root.__STRUCT_URL__) out.push(root.__STRUCT_URL__);
      // 外置 defer 脚本（vendor/app）：断网重开必需
      Array.prototype.forEach.call(document.querySelectorAll('script[src]'), function (s) {
        var u = s.getAttribute('src'); if (u && out.indexOf(u) < 0) out.push(u);
      });
      if (root.__PDF_UNITS__ && root.__PDF_UNITS__.units && root.__PDF_UNITS__.units.length) {
        out.push('units.json');
        root.__PDF_UNITS__.units.forEach(function (u) { out.push(u.url || u.file); });
      } else {
        var parts = root.__PDF_PARTS_INFO__;
        if (parts && parts.length) parts.forEach(function (p) { out.push(p.url || p.u || p.name); });
        else if (root.__PDF_PARTS__) root.__PDF_PARTS__.forEach(function (u) { out.push(u); });
      }
      return out;
    },
    register: function () {
      var self = this;
      if (!self.supported || self.embed) return;
      if (!('serviceWorker' in root.navigator)) return;
      if (self._registering) return; self._registering = true;
      try {
        root.navigator.serviceWorker.register('./sw.js').then(function () { self._registering = false; }).catch(function (e) { self._registering = false; try { console.warn('[offline] Service Worker 注册失败（不影响阅读）', e && e.message || e); } catch (e2) { } });
      } catch (e) { self._registering = false; }
    },
    _url: function (u) { try { return new root.URL(u, root.location.href).href; } catch (e) { return u; } },
    isSaved: function () {
      var self = this;
      if (!root.caches) return Promise.resolve(false);
      var name = self.cacheName(), list = self.assetList();
      return root.caches.open(name).then(function (cache) {
        return Promise.all(list.map(function (u) { return cache.match(self._url(u), { ignoreSearch: true }).then(function (r) { return !!r; }); }));
      }).then(function (arr) { return arr.length === list.length && arr.every(Boolean); }).catch(function () { return false; });
    },
    savedBytes: function () {
      var self = this;
      if (!root.caches) return Promise.resolve(0);
      return root.caches.open(self.cacheName()).then(function (cache) {
        var list = self.assetList();
        return Promise.all(list.map(function (u) { return cache.match(self._url(u), { ignoreSearch: true }); })).then(function (res) {
          return res.reduce(function (n, r) { return n + (r ? 1 : 0); }, 0);
        });
      }).catch(function () { return 0; });
    },
    saveAll: function (onProgress) {
      var self = this;
      if (!root.caches) return Promise.reject(new Error('浏览器不支持 Cache Storage'));
      if (root.__PDF_B64__) return Promise.resolve({ inline: true });
      var name = self.cacheName(), list = self.assetList();
      var total = list.length, done = 0, bytes = 0;
      return root.caches.open(name).then(function (cache) {
        var chain = Promise.resolve();
        list.forEach(function (u, i) {
          chain = chain.then(function () {
            var abs = self._url(u);
            return cache.match(abs, { ignoreSearch: true }).then(function (hit) {
              if (hit) { done++; if (onProgress) onProgress(done, total, u); return null; }
              return fetch(abs, { cache: 'force-cache' }).then(function (res) {
                if (!res || (!res.ok && res.status !== 206)) throw new Error('下载失败 ' + (res && res.status) + '：' + u);
                bytes += Number(res.headers.get('Content-Length') || 0);
                return cache.put(abs, res).then(function () { done++; if (onProgress) onProgress(done, total, u); });
              });
            });
          });
        });
        return chain.then(function () { return { inline: false, done: done, total: total, bytes: bytes, cacheName: name }; });
      });
    },
    clearSaved: function () {
      var name = this.cacheName();
      if (!root.caches) return Promise.resolve(false);
      return root.caches.delete(name).catch(function () { return false; });
    }
  };
  Offline.init();
  X.Offline = Offline;
  root.addEventListener('load', function () { setTimeout(function () { Offline.register(); }, 1400); });
})(window);


/* ===== src/enhance.js ===== */
/* ============================================================
 * 学补 v1.2 集成层（enhance.js）
 * 在不破坏既有「模型 / 概念热身 / 知识串联」接口与 DOM 契约的前提下，追加：
 *   P0-01 概念驱动题库（20 概念 × 4 题，按概念去重的掌握口径、错因映射与解析）
 *   P1-03 首屏渐进（pdf-range 已在 pdfbook.js 接入）+ SW 离线缓存（保存整本入口）
 *   P1-04 进度 v3（conceptAttempts/conceptMastery/reviews/history/reading/tombstones）
 *         + 导出/导入 JSON + 阅读位置自动恢复 + 对账指标（概念/页面/章节三口径）
 *   P1-05 文字阅读版 DOM、模型文字说明与键盘旋转、弹窗 inert + 焦点圈定、跳转链接
 *   P2-06 专业学习路径（7 微单元）、错题本、间隔复习（1/3/7/14 天 Leitner）
 *   P0-02 模型问题反馈入口（本地保存 + 可导出）
 * ============================================================ */
(function (root) {
  var X = root.Xuebu;
  if (!X || !X.App) return;
  var App = X.App, D = X.DATA;
  var CB = X.ConceptBank, PS = X.ProgressStore, SP = X.StudyPlan, SN = X.SearchNorm, Off = X.Offline;
  var STORE_V3 = 'xuebu-3dbook-progress-v3';
  var STORE_REPORTS = 'xuebu-model-reports-v1';

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function readJSON(k) { try { var s = localStorage.getItem(k); return s ? JSON.parse(s) : null; } catch (e) { return null; } }
  function writeJSON(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { App.state.storageWarned = true; return false; } }

  // ---------- 全局 v3 存储（本标签页内唯一真源；App.state.attempts/correct 保持同步）----------
  var store = null;
  var cqFeedback = {};        // 核心题作答反馈（qid → {given, correct, at}），仅当前会话展示用
  var cqVariant = {};         // 概念当前展示的变式索引（换一道）
  var planTab = 'path';       // 学习弹窗当前页签
  var planRole = 'self';
  var conceptFilter = '';
  var conceptOnlyTodo = false;
  var suppressBridgeEmit = 0;

  function nowMs() { return Date.now(); }

  function initStoreFromDisk() {
    var v3raw = readJSON(STORE_V3);
    var base = PS.normalize(v3raw || {});
    if (App.state.correct && Object.keys(App.state.correct).length) {
      var cur = { correct: App.state.correct, attempts: App.state.attempts, revision: App.state.revision || 0, updatedAt: App.state.updatedAt || 0 };
      base = PS.merge(cur, base);
      base.revision = Math.max(base.revision, App.state.revision || 0);
    }
    store = base;
    syncStoreToState();
  }

  function syncStoreToState() {
    if (!store) return;
    App.state.correct = store.correct;
    App.state.attempts = store.attempts;
    App.state.conceptAttempts = store.conceptAttempts;
    App.state.conceptMastery = store.conceptMastery;
    App.state.reviews = store.reviews;
    App.state.history = store.history;
    App.state.reading = store.reading;
    App.state.tombstones = store.tombstones;
    App.state.revision = store.revision;
    App.state.updatedAt = store.updatedAt;
  }

  function persistStore(skipBridge) {
    if (!store) return null;
    store = PS.normalize(store);
    store.revision = (store.revision || 0) + 1;
    store.updatedAt = nowMs();
    var ok = writeJSON(STORE_V3, store);
    syncStoreToState();
    // 同时把 v2 格式写回旧键，保证直接读旧 key 的工具/第三方也能拿到最新 correct
    try {
      localStorage.setItem('xuebu-3dbook-progress-v2', JSON.stringify({
        schemaVersion: 2, revision: store.revision, updatedAt: store.updatedAt,
        correct: store.correct, attempts: store.attempts
      }));
    } catch (e) { }
    if (!skipBridge && X.Bridge && X.Bridge.emitProgress) {
      suppressBridgeEmit++;
      try { X.Bridge.emitProgress(); } finally { setTimeout(function () { suppressBridgeEmit = Math.max(0, suppressBridgeEmit - 1); }, 0); }
    }
    return store;
  }

  // 包装 App.saveProgress：旧代码（含测试直接写 App.state.correct/attempts 后调 saveProgress）仍能落库且合并回 v3
  var origSaveProgress = App.saveProgress.bind(App);
  App.saveProgress = function () {
    var r = origSaveProgress();
    if (!store) initStoreFromDisk();
    // 从 App.state 读回热身改动（本端最新）
    if (App.state.attempts) {
      for (var k in App.state.attempts) {
        if (!Object.prototype.hasOwnProperty.call(App.state.attempts, k)) continue;
        var a = App.state.attempts[k];
        if (!store.attempts[k] || (a.lastAt || 0) >= (store.attempts[k].lastAt || 0)) {
          store.attempts[k] = { count: a.count || 0, lastCorrect: !!a.lastCorrect, lastAt: a.lastAt || 0, firstCorrectAt: a.firstCorrectAt || 0, lastCorrectAt: a.lastCorrectAt || 0, lastGiven: a.lastGiven };
        }
      }
    }
    // 以 attempts.lastCorrect 为事实基准；同时兼容外部脚本直接给 state.correct[k]=true（verify_embed 用法）的写法
    var nextCorrect = {};
    for (var k2 in store.attempts) if (store.attempts[k2] && store.attempts[k2].lastCorrect) nextCorrect[k2] = true;
    var directCorrect = App.state.correct || {};
    for (var k3 in directCorrect) {
      if (!Object.prototype.hasOwnProperty.call(directCorrect, k3) || !directCorrect[k3] || nextCorrect[k3]) continue;
      if (store.attempts[k3] && store.attempts[k3].lastCorrect === false) continue; // 明确答错过，不被旧布尔覆盖
      nextCorrect[k3] = true;
      store.attempts[k3] = { count: 1, lastCorrect: true, lastAt: nowMs(), firstCorrectAt: nowMs(), lastCorrectAt: nowMs() };
    }
    store.correct = nextCorrect;
    persistStore(true);
    if (X.Bridge && X.Bridge.emitProgress && suppressBridgeEmit === 0) X.Bridge.emitProgress();
    return r;
  };

  // 外部（宿主）下发进度：v1 correct 覆盖/合并 或 v2/v3 progress 对象合并
  App.applyExternalProgress = function (opts) {
    opts = opts || {};
    if (!store) initStoreFromDisk();
    if (suppressBridgeEmit === 0) { /* keep flag explicit */ }
    var incoming = store;
    if (opts.progress && typeof opts.progress === 'object') {
      incoming = opts.progress;
    } else if (opts.correct && typeof opts.correct === 'object') {
      var map = {};
      for (var k in opts.correct) { if (Object.prototype.hasOwnProperty.call(opts.correct, k) && opts.correct[k]) map[k] = true; }
      if (opts.merge) {
        var merged = PS.clone(store); for (var k2 in map) merged.correct[k2] = true;
        incoming = merged;
      } else {
        var next = PS.clone(store);
        next.correct = {}; next.attempts = {}; next.quizFeedback = {};
        incoming = next;
        for (var mk in map) { incoming.correct[mk] = true; incoming.attempts[mk] = { count: 1, lastCorrect: true, lastAt: nowMs(), firstCorrectAt: nowMs(), lastCorrectAt: nowMs() }; }
      }
    } else if (opts.reset) {
      var z = PS.normalize({});
      z.tombstones.resetAt = nowMs(); z.updatedAt = nowMs();
      incoming = z;
    }
    var mergedOut = PS.merge(store, incoming);
    store = mergedOut;
    App.state.quizFeedback = {};
    cqFeedback = {};
    persistStore(true);
    if (App.updateMasteryUI) App.updateMasteryUI();
    if (App.renderActiveTab) App.renderActiveTab();
    if (X.Bridge && X.Bridge.emitProgress) X.Bridge.emitProgress();
    return store;
  };

  // ---------- 重置护栏与撤销（沿用原确认弹窗 + toast 撤销，补充概念记录与墓碑一致性）----------
  function hookResetConfirm() {
    var origConfirmDialog = App.confirmDialog;
    App.confirmDialog = function (title, text, okLabel, onOk) {
      var isReset = /重置学习进度/.test(String(title || ''));
      if (isReset) {
        var nC = store ? Object.keys(store.correct).length : 0;
        var nA = store ? Object.keys(store.attempts).length : 0;
        var nCM = store ? Object.keys(store.conceptMastery).length : 0;
        text = '将清除 ' + nC + ' 条热身答对记录与 ' + nA + ' 条作答尝试' + (nCM ? '，以及 ' + nCM + ' 条核心概念掌握记录' : '') + '，并广播给已接入的宿主。重置前会自动保存快照（可撤销），并向其它设备同步重置标记防止旧进度「复活」。';
        var self = this;
        return origConfirmDialog.call(this, title, text, okLabel, function () {
          onOk(); // 原逻辑：保存 undoSnapshot 并清空热身
          if (store) {
            var prevResetAt = (store.tombstones && store.tombstones.resetAt) || 0;
            if (self.state.undoSnapshot) self.state.undoSnapshot.prevResetAt = prevResetAt;
            var snap = self.state.undoSnapshot || {};
            snap.conceptAttempts = PS.clone(store.conceptAttempts);
            snap.conceptMastery = PS.clone(store.conceptMastery);
            snap.reviews = PS.clone(store.reviews);
            snap.history = (store.history || []).slice();
            self.state.undoSnapshot = snap;
            writeJSON('xuebu-3dbook-undo-v3', snap);
            var z = PS.normalize({});
            z.tombstones.resetAt = nowMs(); z.updatedAt = z.tombstones.resetAt;
            store = z;
            persistStore(false);
          }
        });
      }
      return origConfirmDialog.apply(this, arguments);
    };
    // 完整接管撤销（不依赖会先删掉 undo key 的原实现，也不让墓碑过滤掉刚恢复的 lastAt）：
    App.undoReset = function () {
      var snap = this.state.undoSnapshot || readJSON('xuebu-3dbook-undo-v3');
      if (!snap || !snap.correct) { try { snap = readJSON('xuebu-3dbook-progress-v2-undo'); } catch (e) { } }
      if (!snap || !snap.correct) { this.showToast('没有可撤销的重置。'); return; }
      if (!store) initStoreFromDisk();
      var restored = PS.normalize(snap); // 在清墓碑状态下归一化，避免被墓碑误杀
      restored.tombstones = { resetAt: snap.prevResetAt || 0 };
      restored.revision = (store.revision || 0) + 1;
      restored.updatedAt = nowMs();
      // 先临时把墓碑置 0 做一次清洗，再写回 prevResetAt
      var clean = PS.normalize(Object.assign({}, restored, { tombstones: { resetAt: 0 } }));
      clean.tombstones = { resetAt: snap.prevResetAt || 0 };
      store = clean;
      this.state.undoSnapshot = null;
      this.state.quizFeedback = {};
      try { localStorage.removeItem('xuebu-3dbook-undo-v3'); localStorage.removeItem('xuebu-3dbook-progress-v2-undo'); } catch (e) { }
      persistStore(false);
      this.updateMasteryUI(); this.renderActiveTab();
      this.showToast('已撤销重置，恢复 ' + Object.keys(this.state.correct).length + ' 条热身答对记录。');
    };
  }

  // ---------- 概念掌握与练习逻辑 ----------
  function conceptMasteredCount() {
    if (!store || !CB) return 0;
    var n = 0;
    CB.CONCEPTS.forEach(function (c) { var m = store.conceptMastery[c.id]; if (m && m.mastered) n++; });
    return n;
  }

  App.conceptStats = function () {
    if (!store || !CB) return { concept: { mastered: 0, total: 0 }, page: { mastered: 0, total: 0 }, chapter: { fullMastered: 0, avgPct: 0, total: 0 } };
    var conceptMastered = conceptMasteredCount(), conceptTotal = CB.CONCEPTS.length;
    // 页面口径：本页有高置信核心概念命中时，按这些概念中已掌握比例（对账：页面全覆盖 = 页面涉及概念全部已掌握）
    var pageFull = 0, pageTotal = 0;
    var pageStatsCache = D._conceptPageStats;
    if (!pageStatsCache) {
      pageStatsCache = D.pages.map(function (p) { return { page: p.idx, concepts: CB.conceptsForPage(p, 2) }; });
      D._conceptPageStats = pageStatsCache;
    }
    pageStatsCache.forEach(function (row) {
      if (!row.concepts.length) return;
      pageTotal++;
      var all = true;
      for (var i = 0; i < row.concepts.length; i++) { var m = store.conceptMastery[row.concepts[i]]; if (!(m && m.mastered)) { all = false; break; } }
      if (all) pageFull++;
    });
    // 章节口径：56 章中「章内关联概念全部已掌握」的章节数；以及平均掌握度
    var chMap = {};
    D.pages.forEach(function (p, i) {
      var row = pageStatsCache[i]; if (!row || !row.concepts.length) return;
      var key = p.chapter || ('ch' + p.ch);
      (chMap[key] = chMap[key] || {}) && row.concepts.forEach(function (c) { chMap[key][c] = true; });
    });
    var chTotal = 0, chFull = 0, sumPct = 0;
    for (var ck in chMap) {
      if (!Object.prototype.hasOwnProperty.call(chMap, ck)) continue;
      chTotal++;
      var ids = Object.keys(chMap[ck]), cm = 0;
      ids.forEach(function (cid) { var m = store.conceptMastery[cid]; if (m && m.mastered) cm++; });
      sumPct += (ids.length ? cm / ids.length : 0);
      if (ids.length && cm === ids.length) chFull++;
    }
    return {
      concept: { mastered: conceptMastered, total: conceptTotal },
      page: { mastered: pageFull, total: pageTotal },
      chapter: { fullMastered: chFull, avgPct: chTotal ? Math.round(sumPct / chTotal * 100) : 0, total: chTotal }
    };
  };

  App.conceptMasteredCount = conceptMasteredCount;

  function conceptVariantIndex(cid, pageIdx) {
    var list = CB.questionsForConcept(cid);
    var base = (pageIdx * 7 + (cqVariant[cid] || 0)) % Math.max(1, list.length);
    return base;
  }

  function pickAnswerLink(q, given) {
    // 优先错因跳转（错题关联模型）；否则回退概念锚点页
    var t = CB.wrongLinkTarget(q, given);
    if (t && t.kind === 'model') {
      if (D.models[t.id]) return { kind: 'model', id: t.id, label: '关联模型：' + (D.models[t.id].cn || D.models[t.id].name) };
      var found = null;
      for (var k in D.models) { if (D.models[k].localRef === t.id) { found = D.models[k]; break; } }
      if (found) return { kind: 'model', id: found.id, label: '关联模型：' + (found.cn || found.name) };
    }
    var pageIdx = CB.anchorOf(q.conceptId, D.pages);
    if (pageIdx >= 0) return { kind: 'page', page: pageIdx, label: '回到教材：P' + (pageIdx + 1) + ' ' + String(D.pages[pageIdx].title || '').slice(0, 22) };
    return null;
  }

  App.answerConcept = function (qid, given, opts) {
    opts = opts || {};
    var q = CB.questionById(qid); if (!q) return null;
    var correct = CB.checkAnswer(q, given);
    var at = nowMs();
    // 1) 题目维度尝试记录（细粒度、保留每一次计数）
    var ca = store.conceptAttempts[q.id] || { count: 0, lastCorrect: false, lastAt: 0, firstCorrectAt: 0, lastCorrectAt: 0 };
    ca.count += 1; ca.lastGiven = String(given); ca.lastCorrect = !!correct; ca.lastAt = at;
    if (correct) { if (!ca.firstCorrectAt) ca.firstCorrectAt = at; ca.lastCorrectAt = at; }
    store.conceptAttempts[q.id] = ca;

    // 2) 概念维度掌握（核心：按概念去重，间隔/迁移口径）
    var cid = q.conceptId;
    var prev = store.conceptMastery[cid];
    var m = prev ? PS.clone(prev) : { correct: false, attempts: 0, firstCorrectAt: 0, lastCorrectAt: 0, lastAt: 0, lastCorrect: false, transferPassed: false, mastered: false, masteredAt: 0 };
    var priorCount = m.attempts || 0;
    m.attempts = priorCount + 1;
    m.lastCorrect = !!correct; m.correct = !!correct; m.lastAt = at;
    if (correct) {
      if (!m.firstCorrectAt) m.firstCorrectAt = at;
      m.lastCorrectAt = at;
      if (q.level === 'apply' && priorCount >= 1) m.transferPassed = true;
    }
    m = PS.recalcMastery(m);
    store.conceptMastery[cid] = m;

    // 3) 间隔复习调度（答错入错题本 box 0，立即到期；答对升盒 1/3/7/14 天）
    if (SP && SP.reviewAfterAnswer) store.reviews[cid] = SP.reviewAfterAnswer(store.reviews[cid], !!correct, at);

    // 4) 作答历史（导出/同步用）
    store.history = [{ cid: cid, qid: q.id, correct: !!correct, at: at, level: q.level, mode: opts.mode || 'quiz' }].concat(store.history || []).slice(0, PS.HISTORY_MAX);

    cqFeedback[q.id] = { given: given, correct: correct, at: at };
    persistStore(true);
    updateConceptMini();
    if (App.state.activeTab === 'quiz') App.renderQuizTab(true);
    if ($('planModal') && !$('planModal').classList.contains('hidden')) renderPlanModal();
    if (opts.toast !== false) {
      if (correct) App.showToast(m.mastered ? ('✓ 回答正确 ·「' + CB.getConcept(cid).label + '」已达成掌握口径') : ('✓ 回答正确 · 再隔日答对或在「应用」层新情境答对后计为「已掌握」'), 3800);
      else App.showToast('✗ 回答错误 · 已收入错题本（解析与常见误解已展开）', 3600);
    }
    return { correct: correct, mastered: m.mastered, mastery: m };
  };

  function updateConceptMini() {
    var el = $('conceptMini'); if (!el || !CB) return;
    el.textContent = '核心概念 ' + conceptMasteredCount() + '/' + CB.CONCEPTS.length + ' 已掌握';
  }

  function levelLabel(l) { return l === 'remember' ? '回忆' : (l === 'understand' ? '理解' : '应用'); }

  function renderConceptCardHtml(q, qi) {
    var fb = cqFeedback[q.id];
    var m = store.conceptMastery[q.conceptId];
    var masteredBadge = (m && m.mastered && !(fb && !fb.correct)) ? '<span class="cq-mast">✓ 已掌握</span>' : '<span class="cq-mast cq-todo">' + (m && m.attempts ? '待掌握（间隔/迁移）' : '未作答') + '</span>';
    var cname = CB.getConcept(q.conceptId) ? CB.getConcept(q.conceptId).label : q.conceptId;
    var html = '<div class="cq-card' + (fb ? (fb.correct ? ' cq-correct' : ' cq-wrong') : '') + '" data-cqid="' + q.id + '">';
    html += '<div class="cq-meta"><span class="cq-tag">' + (q.type === 'single' ? '单选' : q.type === 'judge' ? '判断' : '填空') + '</span><span class="cq-tag cq-' + q.level + '">' + levelLabel(q.level) + ' · 难度' + q.difficulty + '</span>' + masteredBadge + '</div>';
    html += '<div class="cq-stem">' + esc(q.stem) + '</div>';
    if (q.type === 'single') {
      html += '<div class="cq-opts">';
      q.options.forEach(function (opt, oi) {
        var cls = 'cq-opt';
        if (fb) { cls += ' disabled'; if (oi === q.answer) cls += ' cq-right'; else if (Number(fb.given) === oi) cls += ' cq-bad'; }
        html += '<button type="button" class="' + cls + '" data-cq-opt="' + oi + '" ' + (fb ? 'disabled' : '') + '><span class="cq-letter">' + 'ABCD'[oi] + '</span><span>' + esc(opt) + '</span></button>';
      });
      html += '</div>';
    } else if (q.type === 'judge') {
      html += '<div class="cq-opts" style="flex-direction:row">';
      [['true', '✓ 正确'], ['false', '✗ 错误']].forEach(function (pair) {
        var val = pair[0] === 'true', cls = 'cq-opt';
        if (fb) { if (val === q.answer) cls += ' cq-right'; else if ((fb.given === 'true') === val) cls += ' cq-bad'; }
        html += '<button type="button" style="flex:1" class="' + cls + '" data-cq-opt="' + pair[0] + '" ' + (fb ? 'disabled' : '') + '>' + pair[1] + '</button>';
      });
      html += '</div>';
    } else {
      html += '<div class="cq-fill-row"><input class="cq-fill-in" type="text" placeholder="输入答案后按回车或提交" value="' + (fb ? esc(fb.given) : '') + '" ' + (fb ? 'disabled' : '') + ' aria-label="核心题填空答案"><button type="button" class="cq-fill-btn" data-cq-submit="1" ' + (fb ? 'disabled' : '') + '>提交</button></div>';
    }
    if (fb) {
      html += '<div class="cq-fb ' + (fb.correct ? 'cq-ok' : 'cq-err') + '" role="status">';
      html += '<div class="cq-fb-title">' + (fb.correct ? '✓ 回答正确' : '✗ 回答错误') + '</div>';
      if (!fb.correct) html += '<div><b>正确答案：</b>' + esc(CB.answerText(q)) + '</div>';
      html += '<div><b>解析：</b>' + esc(q.explanation) + '</div>';
      if (!fb.correct && q.misconception) html += '<div class="cq-fb-mis"><b>常见误解：</b>' + esc(q.misconception) + '</div>';
      var tgt = !fb.correct ? pickAnswerLink(q, fb.given) : pickAnswerLink(q, fb.given);
      html += '<div class="cq-fb-btns"><button type="button" class="cq-mini-btn" data-cq-retry="' + q.id + '">' + (fb.correct ? '再练一次' : '重新作答本题') + '</button>';
      if (tgt) html += '<button type="button" class="cq-mini-btn cq-jump" data-cq-jump="' + esc(tgt.kind === 'model' ? ('model:' + tgt.id) : ('page:' + tgt.page)) + '">' + esc(tgt.label) + ' →</button>';
      html += '</div></div>';
    }
    html += '</div>';
    return html;
  }

  function renderConceptSection(pageIndex, page) {
    var cidList = CB.conceptsForPage(page, 2);
    var html = '<div class="cq-box" id="conceptBox">';
    html += '<div class="cq-head"><span class="cq-title">核心概念精练 · 概念口径</span><span class="cq-badge">' + CB.REVIEW_STATUS + ' · 试点</span></div>';
    if (!cidList.length) {
      html += '<p class="cq-hint">本页为概述/过渡页，未匹配到高置信核心概念（不强行错配题面）。你可以从下方推荐概念开始，或打开「学习路径」按微单元系统练习。</p>';
      html += '<div class="cq-concepts"><button type="button" class="cq-chip" data-open-plan-concept="hybridization">杂化与几何</button><button type="button" class="cq-chip" data-open-plan-concept="resonance">共振与共轭</button><button type="button" class="cq-chip" data-open-plan-concept="sn1-sn2">SN1 / SN2</button><button type="button" class="cq-chip" data-open-plan-concept="carbonyl-addition">羰基加成</button></div>';
      html += '<div class="cq-summary"><span>概念掌握口径：20 个核心概念（同一概念变式不重复计数）</span><button type="button" class="cq-mini-btn" data-open-plan="concept">全部 20 个概念 →</button></div></div>';
      return html;
    }
    html += '<div class="cq-concepts">';
    cidList.forEach(function (cid) {
      var m = store.conceptMastery[cid];
      html += '<button type="button" class="cq-chip' + (m && m.mastered ? ' mastered' : '') + '" data-open-plan-concept="' + cid + '" title="在题库浏览器中查看该概念全部 4 道题">' + esc(CB.getConcept(cid).label) + '</button>';
    });
    html += '</div>';
    html += '<p class="cq-hint">题目绑定稳定概念 ID（不按页复制）：答对一次后，<b>间隔 ≥24h 再答对</b>或<b>在「应用」层新情境答对</b>才标记「已掌握」。当前题源为 AI 起草 + 规则一致性复核（provisional，待教师确认）。</p>';
    cidList.forEach(function (cid) {
      var qs = CB.questionsForConcept(cid);
      var idx = conceptVariantIndex(cid, pageIndex);
      var q = qs[idx];
      html += '<div class="cq-variant-bar" style="display:flex;justify-content:space-between;align-items:center;font-size:11px;color:#4d7066;margin:4px 0 5px"><span>' + esc(CB.getConcept(cid).label) + ' · 变式 ' + (idx + 1) + '/' + qs.length + '</span><button type="button" class="cq-mini-btn" data-cq-next-variant="' + cid + '">换一道变式 ↻</button></div>';
      html += renderConceptCardHtml(q, idx);
    });
    html += '<div class="cq-summary"><span>已掌握核心概念 <b>' + conceptMasteredCount() + '</b> / ' + CB.CONCEPTS.length + '</span><button type="button" class="cq-mini-btn" data-open-plan="concept">题库浏览 / 专项练习 →</button></div>';
    html += '</div>';
    return html;
  }

  // 包装 renderQuizTab：保留原有全部 DOM 与 q-card 结构（验收契约），追加核心概念精练块
  var origRenderQuizTab = App.renderQuizTab;
  App.renderQuizTab = function (keepScroll) {
    origRenderQuizTab.apply(this, arguments);
    var el = $('tab-quiz'); if (!el || !CB) return;
    var tmp = document.createElement('div'); tmp.innerHTML = renderConceptSection(this.state.activePage, D.pages[this.state.activePage]);
    el.appendChild(tmp.firstChild);
    var origUpdateQuizBadge = App.updateQuizBadge;
    // 小角标补充概念掌握数（仍保留热身 m/n，避免破坏既有断言读取方式）
  };

  // 概念模型相关页面：若本页引用了某概念，则允许从模型面板打开该概念练习
  App.jumpToConcept = function (cid, opts) {
    opts = opts || {};
    if (!CB.getConcept(cid)) return;
    openPlanModal('concept', cid);
  };

  // 包装 updateMasteryUI 同步右上角概念小标
  var origUpdateMasteryUI = App.updateMasteryUI;
  App.updateMasteryUI = function () {
    origUpdateMasteryUI.apply(this, arguments);
    updateConceptMini();
  };

  // ---------- 模型文字说明（P1-05 等价信息） ----------
  App.modelTextDescription = function (m) {
    if (!m) return '';
    var prov = X.Provenance ? X.Provenance.of(m) : { label: '教学模型', hint: '' };
    var out = [];
    out.push('<p><b>' + esc(m.cn || '') + '（' + esc(m.name || '') + '）</b> · 类型：' + (m.type === 'molecule' ? '3D 分子模型' : '3D 实验/谱图模型') + ' · 分子式/组成：' + esc(m.formula || '—') + '</p>');
    out.push('<p><b>来源与精度：</b>' + esc(prov.label) + '。' + esc(prov.hint || '') + '</p>');
    if (m.type === 'molecule' && m.graph && m.graph.a) {
      var a = m.graph.a, b = m.graph.b || [];
      var elems = {};
      a.forEach(function (at) { var el = at[0]; elems[el] = (elems[el] || 0) + 1; });
      var elStr = Object.keys(elems).map(function (k) { return k + '×' + elems[k]; }).join('、');
      var orderName = function (o) { o = Number(o); return (o === 1.5 || o === 1.6) ? '芳香键' : o === 2 ? '双键' : o === 3 ? '三键' : '单键'; };
      out.push('<p><b>空间组成：</b>显式原子 ' + a.length + ' 个（' + esc(elStr) + '），化学键 ' + b.length + ' 条。</p>');
      var bondsText = b.slice(0, 12).map(function (bd) { var i1 = bd[0], i2 = bd[1]; var e1 = a[i1] ? a[i1][0] : '?', e2 = a[i2] ? a[i2][0] : '?'; return e1 + (i1 + 1) + '—' + e2 + (i2 + 1) + '（' + orderName(bd[2] || 1) + '）'; });
      out.push('<p><b>连接关系（前 12 条）：</b>' + esc(bondsText.join('、')) + (b.length > 12 ? ' 等' : '') + '。</p>');
      out.push('<p><b>几何区间：</b>' + esc(m.metrics && m.metrics.length >= 3 ? (m.metrics[1].value + ' 键长；' + m.metrics[2].value + ' 键角') : '见上方关键数据') + '。</p>');
      out.push('<p><b>观察要点（文字分步）：</b>① 先确定中心原子与配位原子（价层电子对数决定电子几何）；② 沿最长键或对称轴转动模型观察成键方向（四面体约 109.5°、平面三角 120°、直线 180°）；③ 观察是否存在孤对电子挤压、双键/芳香环平面、手性中心四个不同基团。</p>');
    } else {
      var comps = m.components || [];
      out.push('<p><b>组件构成：</b>' + comps.length + ' 个可交互部件：' + esc(comps.map(function (c) { return c.name + '（' + (c.role || '') + '）'; }).join('、') || '见组件列表') + '。</p>');
      if (m.equation) out.push('<p><b>核心方程式：</b>' + esc(m.equation) + '</p>');
      out.push('<p><b>动态过程文字流程：</b>① 准备阶段：确认各容器/电极/旋塞就位，回路（或加热、滴定通路）初始断开；② 启动：点击「开始演示」后，驱动因素（电势差 / 酒精灯加热 / 滴定液位差）建立；③ 过程：微观粒子（电子/气泡/液滴）沿预设路径运动并伴随读数或颜色变化；④ 终点/终止：达到平衡或设定的终点判据，关闭开关（或旋塞、酒精灯）停止演示。</p>');
    }
    out.push('<p><b>键盘等价操作：</b>在模型上或检视台内按 ←/→ 左右旋转、↑/↓ 上下翻转、+/- 缩放、空格启停演示、R 复位；每个部件也可在下方「组件 / 谱峰」列表用按钮直接选中查看原理。</p>');
    return out.join('');
  };

  function wrapRenderModelTab() {
    var orig = App.renderModelTab;
    App.renderModelTab = function (keepScroll) {
      orig.apply(this, arguments);
      var el = $('tab-model'); if (!el) return;
      var id = this.state.selectedId, m = id ? D.models[id] : null;
      if (!m) return;
      var det = document.createElement('details');
      det.className = 'model-text-desc';
      det.innerHTML = '<summary>文字版模型说明（无障碍等价信息 / 结构关系 / 键盘操作）</summary><div class="mtd-body">' + App.modelTextDescription(m) + '</div>';
      // 放到原理卡片附近
      var pc = el.querySelector('.principle-card');
      if (pc && pc.parentNode) pc.parentNode.insertBefore(det, pc.nextSibling);
      else el.appendChild(det);
      // 来源问题反馈按钮
      if (!el.querySelector('.prov-report-link')) {
        var pr = document.createElement('button');
        pr.type = 'button'; pr.className = 'prov-report-link'; pr.setAttribute('data-report-model', id);
        pr.textContent = '报告此模型问题';
        var ph = el.querySelector('.prov-box, .prov-detail');
        if (ph && ph.parentNode) ph.parentNode.insertBefore(pr, ph.nextSibling);
        else el.insertBefore(pr, el.firstChild && el.firstChild.nextSibling ? el.firstChild.nextSibling : null);
      }
    };
  }

  // ---------- 弹窗 DOM 注入 + 焦点圈定 + inert ----------
  function ensureModals() {
    if ($('planModal')) return;
    var wrap = document.createElement('div');
    wrap.innerHTML =
      '<div id="planModal" class="modal hidden" role="dialog" aria-modal="true" aria-labelledby="planTitle">' +
        '<div class="plan-card">' +
          '<div class="modal-head"><div><span class="eyebrow">LEARNING PATH &amp; MASTERY</span><h2 id="planTitle">学习路径 · 概念题库 · 错题与进度</h2></div><button id="planClose" class="icon-close" type="button" aria-label="关闭学习弹窗">✕</button></div>' +
          '<div class="plan-tabs" role="tablist" aria-label="学习管理分区">' +
            '<button type="button" class="plan-tab active" role="tab" data-plan-tab="path">学习路径</button>' +
            '<button type="button" class="plan-tab" role="tab" data-plan-tab="concept">核心题库</button>' +
            '<button type="button" class="plan-tab" role="tab" data-plan-tab="wrong">错题本</button>' +
            '<button type="button" class="plan-tab" role="tab" data-plan-tab="review">间隔复习</button>' +
            '<button type="button" class="plan-tab" role="tab" data-plan-tab="data">进度与数据</button>' +
          '</div>' +
          '<div id="planBody" class="plan-body"></div>' +
        '</div>' +
      '</div>' +
      '<div id="textReadModal" class="modal hidden" role="dialog" aria-modal="true" aria-labelledby="trTitle">' +
        '<div class="tr-card">' +
          '<div class="modal-head" style="padding:14px 22px 10px;border-bottom:1px solid #eee6d6"><div><span class="eyebrow">SEMANTIC TEXT VIEW</span><h2 id="trTitle" style="margin:2px 0 0;font-size:18px">文字阅读版</h2></div>' +
            '<div style="display:flex;gap:6px;align-items:center"><button id="trPrev" class="cq-mini-btn" type="button">← 上页</button><button id="trNext" class="cq-mini-btn" type="button">下页 →</button><button id="trClose" class="icon-close" type="button" aria-label="关闭文字阅读版">✕</button></div></div>' +
          '<div id="trBody" class="tr-body"></div>' +
        '</div>' +
      '</div>' +
      '<input type="file" id="progressFileInput" accept="application/json,.json" style="position:absolute;left:-9999px;width:1px;height:1px" aria-label="选择进度 JSON 文件">';
    while (wrap.firstChild) document.body.appendChild(wrap.firstChild);

    $('planClose').addEventListener('click', function () { closeModalA11y($('planModal')); });
    $('planModal').addEventListener('click', function (e) { if (e.target === $('planModal')) closeModalA11y($('planModal')); });
    Array.prototype.forEach.call(document.querySelectorAll('[data-plan-tab]'), function (b) {
      b.addEventListener('click', function () { planTab = b.getAttribute('data-plan-tab'); renderPlanModal(); });
      b.addEventListener('keydown', function (e) {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        var all = Array.prototype.slice.call(document.querySelectorAll('[data-plan-tab]'));
        var i = all.indexOf(b); var ni = (i + (e.key === 'ArrowRight' ? 1 : -1) + all.length) % all.length;
        e.preventDefault(); e.stopPropagation(); all[ni].click(); all[ni].focus();
      });
    });
    $('planBody').addEventListener('click', onPlanClick);
    $('planBody').addEventListener('change', function (e) {
      if (e.target && e.target.id === 'conceptFilterSelect') { conceptFilter = e.target.value || ''; renderPlanModal(); }
      if (e.target && e.target.id === 'onlyTodoChk') { conceptOnlyTodo = !!e.target.checked; renderPlanModal(); }
    });
    $('planBody').addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && e.target && e.target.classList.contains('cq-fill-in')) {
        e.preventDefault(); var c = e.target.closest('[data-cqid]'); submitConceptFill(c);
      }
    });
    $('trClose').addEventListener('click', function () { closeModalA11y($('textReadModal')); });
    $('textReadModal').addEventListener('click', function (e) { if (e.target === $('textReadModal')) closeModalA11y($('textReadModal')); });
    $('trPrev').addEventListener('click', function () { App.goToPage(Math.max(0, App.state.activePage - 1), { openTab: App.state.activeTab, quiet: true }); renderTextReadModal(); });
    $('trNext').addEventListener('click', function () { App.goToPage(Math.min(D.pages.length - 1, App.state.activePage + 1), { openTab: App.state.activeTab, quiet: true }); renderTextReadModal(); });
    $('progressFileInput').addEventListener('change', function (e) {
      var f = e.target.files && e.target.files[0]; if (!f) return;
      var mode = e.target._mode || App._pendingImportMode || 'merge';
      App._pendingImportMode = null; e.target._mode = null;
      var reader = new FileReader();
      reader.onload = function () {
        try { importProgressText(String(reader.result || ''), mode); }
        catch (err) { App.showToast('导入失败：' + (err && err.message || err), 5000); }
        e.target.value = '';
      };
      reader.onerror = function () { App.showToast('读取文件失败', 4000); };
      reader.readAsText(f);
    });
    // 顶部「学习」按钮
    var bp = $('btnPlan'); if (bp) bp.addEventListener('click', function () { openPlanModal(planTab); });
    // 面板底部：文字阅读版 + 概念掌握
    var foot = document.querySelector('.panel-foot');
    if (foot && !$('btnTextRead')) {
      foot.innerHTML = '<span class="foot-dot"></span><span id="footInfo">离线可用 · v1.2</span>　<button id="btnTextRead" type="button" style="border:0;background:none;color:#126c5d;text-decoration:underline;cursor:pointer;font:inherit;font-weight:600;padding:0 2px">文字阅读版</button>';
      $('btnTextRead').addEventListener('click', function () { openTextReadModal(); });
    }
    if (X.Provenance) { /* ok */ }
  }

  function focusablesIn(rootEl) {
    if (!rootEl) return [];
    return Array.prototype.filter.call(rootEl.querySelectorAll('button:not([disabled]), [href], input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])'), function (el) {
      return !el.closest('.hidden') && el.offsetParent !== null;
    });
  }

  var activeModals = [];
  function setBackgroundInert(on) {
    var app = $('app');
    if (app) { try { app.inert = !!on; } catch (e) { } if (on) app.setAttribute('aria-hidden', 'true'); else app.removeAttribute('aria-hidden'); }
  }
  function openModalA11y(el) {
    if (!el) return;
    var already = !el.classList.contains('hidden');
    if (!already) { activeModals = activeModals.filter(function (m) { return m !== el; }); activeModals.push(el); }
    el._returnFocus = document.activeElement;
    el.classList.remove('hidden');
    setBackgroundInert(true);
    setTimeout(function () { var f = focusablesIn(el); if (f.length) { try { (el.querySelector('.icon-close') || f[0]).focus(); } catch (e) { } } }, 30);
  }
  function closeModalA11y(el) {
    if (!el) return;
    el.classList.add('hidden');
    activeModals = activeModals.filter(function (m) { return m !== el; });
    var top = activeModals[activeModals.length - 1];
    setBackgroundInert(!!top);
    if (!top) {
      try { if (el._returnFocus && el._returnFocus.focus) el._returnFocus.focus(); } catch (e) { }
      App.hideHoverTip && App.hideHoverTip();
    }
  }

  // 捕获阶段统一拦截弹窗期间的 Tab 圈定、方向键防背景翻页、Esc 关闭、检视台键盘操作
  function bindA11yKeys() {
    window.addEventListener('keydown', function (e) {
      var top = activeModals[activeModals.length - 1];
      if (!top) {
        // 非弹窗且焦点在 document.body / canvas 上时：t 键打开文字阅读版；非输入态不干扰其它快捷键
        var tag = (e.target && e.target.tagName || '').toLowerCase();
        if (tag !== 'input' && tag !== 'textarea' && (e.key === 't' || e.key === 'T') && !e.ctrlKey && !e.metaKey && !e.altKey) {
          if (App.egg && App.egg.openState) return;
          e.preventDefault(); openTextReadModal();
        }
        return;
      }
      if (e.key === 'Tab') {
        var f = focusablesIn(top); if (!f.length) { e.preventDefault(); return; }
        var cur = document.activeElement, i = f.indexOf(cur);
        var ni;
        if (e.shiftKey) ni = (i <= 0) ? f.length - 1 : i - 1;
        else ni = (i < 0 || i === f.length - 1) ? 0 : i + 1;
        e.preventDefault(); e.stopPropagation(); f[ni].focus();
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault(); e.stopPropagation();
        if (top === $('inspectModal')) App.closeInspector();
        else if (top === $('tocModal')) App.closeModal($('tocModal'));
        else if (top === $('confirmModal')) App.closeConfirm();
        else closeModalA11y(top);
        return;
      }
      // 检视台：方向键旋转、+/- 缩放、空格演示、r 复位
      if (top === $('inspectModal')) {
        var ins = App.inspect;
        if (!ins) return;
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'ArrowDown') {
          e.preventDefault(); e.stopPropagation();
          ins.userRotated = true;
          if (e.key === 'ArrowLeft') ins.rot.y -= 0.16;
          if (e.key === 'ArrowRight') ins.rot.y += 0.16;
          if (e.key === 'ArrowUp') ins.rot.x = Math.max(-1.25, ins.rot.x - 0.14);
          if (e.key === 'ArrowDown') ins.rot.x = Math.min(1.25, ins.rot.x + 0.14);
          announceInspectState(ins);
          return;
        }
        if (e.key === '+' || e.key === '=') { e.preventDefault(); e.stopPropagation(); ins.zoom = Math.max(0.55, Math.min(2.2, ins.zoom * 0.92)); announceInspectState(ins); return; }
        if (e.key === '-' || e.key === '_') { e.preventDefault(); e.stopPropagation(); ins.zoom = Math.max(0.55, Math.min(2.2, ins.zoom * 1.08)); announceInspectState(ins); return; }
        if (e.key === 'r' || e.key === 'R') { e.preventDefault(); e.stopPropagation(); App.resetInspect(); return; }
        if (e.key === ' ' && ins.api && ins.api.toggle) { e.preventDefault(); e.stopPropagation(); ins.api.toggle(); App.updateInspectDemo(); return; }
        return;
      }
      // 其它弹窗：方向键/空格/PageDown 不翻动背后的书
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'PageUp' || e.key === 'PageDown' || e.key === '0') {
        if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) { if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') e.stopPropagation(); return; }
        e.stopPropagation();
      }
    }, true);
  }

  function announceInspectState(ins) {
    var deg = function (r) { return Math.round(((r * 180 / Math.PI) % 360 + 360) % 360); };
    var tip = $('inspectTip');
    if (tip && ins) {
      var desc = '<span>当前朝向：绕纵轴 ' + deg(ins.rot.y) + '° · 俯仰 ' + Math.round(ins.rot.x * 180 / Math.PI) + '°</span><span>缩放 ' + Math.round(100 / ins.zoom) + '%</span><span>键盘：方向键旋转 · +/− 缩放 · R 复位</span>';
      tip.innerHTML = desc;
    }
  }

  // 让原生 openModal/closeModal/openInspector/closeInspector 也走 inert + 焦点圈定
  function hookNativeModals() {
    var oOpenModal = App.openModal, oCloseModal = App.closeModal;
    App.openModal = function (el) {
      var r = oOpenModal.apply(this, arguments);
      if (el && !el.classList.contains('hidden')) {
        activeModals = activeModals.filter(function (m) { return m !== el; }); activeModals.push(el);
        el._returnFocus = this._modalReturn || el._returnFocus;
        setBackgroundInert(true);
      }
      return r;
    };
    App.closeModal = function (el) {
      var r = oCloseModal.apply(this, arguments);
      activeModals = activeModals.filter(function (m) { return m !== el; });
      setBackgroundInert(activeModals.length > 0);
      return r;
    };
    var oOpenInspector = App.openInspector, oCloseInspector = App.closeInspector;
    App.openInspector = function (id) {
      var r = oOpenInspector.apply(this, arguments);
      var m = $('inspectModal');
      if (m && !m.classList.contains('hidden')) {
        activeModals = activeModals.filter(function (x) { return x !== m; }); activeModals.push(m);
        m._returnFocus = this._inspectReturn || m._returnFocus;
        setBackgroundInert(true);
        // 检视台添加「当前模型文字说明」与键盘提示
        if ($('inspectInfo') && !$('inspectInfo').querySelector('.model-text-desc')) {
          var model = D.models[id];
          if (model) {
            var det = document.createElement('details'); det.className = 'model-text-desc'; det.open = true;
            det.innerHTML = '<summary>当前模型文字说明（含空间组成 / 连接关系 / 键盘操作）</summary><div class="mtd-body">' + App.modelTextDescription(model) + '</div>';
            $('inspectInfo').insertBefore(det, $('inspectInfo').firstChild);
          }
        }
      }
      return r;
    };
    App.closeInspector = function () {
      var r = oCloseInspector.apply(this, arguments);
      activeModals = activeModals.filter(function (m) { return m !== $('inspectModal'); });
      setBackgroundInert(activeModals.length > 0);
      return r;
    };
    var oCloseConfirm = App.closeConfirm;
    App.closeConfirm = function () {
      var r = oCloseConfirm.apply(this, arguments);
      activeModals = activeModals.filter(function (m) { return m !== $('confirmModal'); });
      setBackgroundInert(activeModals.length > 0);
      return r;
    };
    // confirmDialog 由 app.js 调用并直接 modal.classList.remove('hidden')，所以在 confirmDialog 外再包一层同步 inert
    var origCD2 = App.confirmDialog;
    App.confirmDialog = function (title, text, okLabel, onOk) {
      var r = origCD2.call(this, title, text, okLabel, function () {
        activeModals = activeModals.filter(function (m) { return m !== $('confirmModal'); });
        setBackgroundInert(activeModals.length > 0);
        return onOk && onOk();
      });
      var cm = $('confirmModal');
      if (cm && !cm.classList.contains('hidden')) {
        activeModals = activeModals.filter(function (m) { return m !== cm; }); activeModals.push(cm);
        cm._returnFocus = document.activeElement;
        setBackgroundInert(true);
      }
      return r;
    };
  }

  // ---------- 文字阅读版（语义 DOM） ----------
  function openTextReadModal() {
    ensureModals();
    renderTextReadModal();
    openModalA11y($('textReadModal'));
  }
  function renderTextReadModal() {
    var idx = App.state.activePage || 0, page = D.pages[idx]; if (!page) return;
    $('trTitle').textContent = '文字阅读版 · PDF 第 ' + (idx + 1) + ' 页';
    var raw = String(page.txt || '').replace(/&#(\d+);/g, function (_, n) { try { return String.fromCharCode(+n); } catch (e) { return ''; } });
    var lines = raw.split(/\n+/).map(function (s) { return s.trim(); }).filter(Boolean);
    var html = '<div class="tr-meta">章节：<b>' + esc(page.chapter || '') + '</b> · 小节：' + esc(page.section || '') + ' · PDF 第 ' + (idx + 1) + ' / ' + D.pages.length + ' 页　<button type="button" class="cq-mini-btn" data-tr-quiz="1">前往本页习题</button></div>';
    html += '<h3 style="margin:4px 0 12px;font-size:19px;color:#0e5f57">' + esc(page.title || page.section || '第 ' + (idx + 1) + ' 页') + '</h3>';
    if (!lines.length) html += '<p>（本页文字层为空，请以原书图版或原图对照查看。）</p>';
    lines.forEach(function (l) {
      var isHead = l.length <= 38 && !/[。，；：,]$/.test(l);
      html += '<p class="tr-line' + (isHead ? ' tr-head' : '') + '">' + esc(l) + '</p>';
    });
    // 本页插图文字替代说明
    var figs = page.figs || [];
    if (figs.length) {
      html += '<h4 style="margin:14px 0 6px;color:#0e5f57">本页插图（图表替代文本）</h4><ul>';
      figs.slice(0, 10).forEach(function (f, fi) {
        html += '<li style="margin-bottom:4px">插图 ' + (fi + 1) + '：结构式 ' + esc(f.f || 'M') + '，约含 ' + (f.n || (f.a && f.a.length ? '' : '')) + ' 处矢量键线 <button type="button" class="cq-mini-btn" data-tr-model="' + esc('lf_' + idx + '_' + fi) + '">在 3D 模型中打开</button></li>';
      });
      html += '</ul>';
    }
    $('trBody').innerHTML = html;
    $('trBody').scrollTop = 0;
    $('trBody').onclick = function (e) {
      var m = e.target.closest('[data-tr-model]');
      if (m) { var mid = m.getAttribute('data-tr-model'); closeModalA11y($('textReadModal')); App.showFigure(idx, parseInt(mid.split('_').pop(), 10)); return; }
      if (e.target.closest('[data-tr-quiz]')) { closeModalA11y($('textReadModal')); App.setActivePage(idx, { openTab: 'quiz' }); App.setTab('quiz'); }
    };
  }

  // ---------- 学习路径 / 题库浏览 / 错题本 / 复习 / 进度数据 弹窗 ----------
  function openPlanModal(tab, focusConcept) {
    ensureModals();
    planTab = tab || 'path';
    if (focusConcept) { conceptFilter = focusConcept; }
    openModalA11y($('planModal'));
    renderPlanModal();
  }
  App.openPlanModal = openPlanModal;
  App.openTextReadModal = openTextReadModal;

  function renderPlanModal() {
    var modal = $('planModal'); if (!modal || modal.classList.contains('hidden')) return;
    Array.prototype.forEach.call(document.querySelectorAll('[data-plan-tab]'), function (b) {
      var on = b.getAttribute('data-plan-tab') === planTab;
      b.classList.toggle('active', on); b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    var body = $('planBody');
    if (planTab === 'path') body.innerHTML = renderPathHtml();
    else if (planTab === 'concept') body.innerHTML = renderConceptLibHtml();
    else if (planTab === 'wrong') body.innerHTML = renderWrongHtml();
    else if (planTab === 'review') body.innerHTML = renderReviewHtml();
    else body.innerHTML = renderDataHtml();
  }

  function renderPathHtml() {
    var P = (SP && SP.PATHS && SP.PATHS[0]) || null; if (!P) return '<div class="plan-empty">学习路径模块未加载</div>';
    var prog = SP.pathProgress(store, P);
    var role = (P.roles || []).filter(function (r) { return r.id === planRole; })[0] || P.roles[0];
    var html = '<div class="plan-intro"><b>' + esc(P.title) + '</b><br>' + esc(P.summary) + '<div class="plan-bar"><i style="width:' + prog.pct + '%"></i></div><div style="font-size:12px;color:#23685a">核心概念掌握进度：<b>' + prog.mastered + ' / ' + prog.total + '</b>（' + prog.pct + '%）· 角色：' + esc(role.label) + '</div></div>';
    html += '<div class="role-row"><span>使用场景：</span>' + (P.roles || []).map(function (r) { return '<button type="button" class="role-btn' + (r.id === role.id ? ' active' : '') + '" data-plan-role="' + r.id + '">' + esc(r.label) + '</button>'; }).join('') + '<span style="font-size:11.5px;color:#6a7f76">' + esc(role.tip) + '</span></div>';
    var unitObjs = P.units.map(function (u) { var pr = SP.pathProgress(store, { units: [u] }); return { u: u, pr: pr }; });
    unitObjs.forEach(function (row, i) {
      var u = row.u, pr = row.pr;
      html += '<div class="unit-card' + (pr.pct === 100 ? ' plan-done' : '') + '" id="unit_' + u.id + '">';
      html += '<div class="unit-top"><span class="unit-title">单元 ' + (i + 1) + ' · ' + esc(u.title) + '</span><span class="unit-time">约 ' + u.minutes + ' 分钟 · 已掌握 ' + pr.mastered + '/' + pr.total + (pr.pct === 100 ? ' ✓' : '') + '</span></div>';
      html += '<div class="unit-goal"><b>学习目标：</b>' + esc(u.goal) + '</div>';
      html += '<div class="unit-task"><b>3D 探究任务：</b>' + esc(u.task) + (u.prereq && u.prereq.length ? '<br><b>先修：</b>' + u.prereq.map(function (pid) { var pu = P.units.filter(function (x) { return x.id === pid; })[0]; return pu ? pu.title : pid; }).join('、') : '<br><b>先修：</b>无（起点单元）') + '</div>';
      html += '<div class="unit-actions">';
      var anchorPg = CB.anchorOf(u.concepts[0], D.pages);
      if (anchorPg >= 0) html += '<button type="button" class="cq-mini-btn" data-goto-page="' + anchorPg + '">阅读教材 P' + (anchorPg + 1) + ' →</button>';
      if (u.anchorModel && D.models[u.anchorModel]) html += '<button type="button" class="cq-mini-btn" data-goto-model="' + u.anchorModel + '">打开 3D 模型 →</button>';
      u.concepts.forEach(function (cid) {
        var c = CB.getConcept(cid); if (!c) return;
        var m = store.conceptMastery[cid];
        html += '<button type="button" class="cq-chip' + (m && m.mastered ? ' mastered' : '') + '" data-cq-practice="' + cid + '">' + (m && m.mastered ? '✓ ' : '') + esc(c.label) + '</button>';
      });
      html += '<button type="button" class="cq-mini-btn cq-jump" data-unit-quiz="' + u.id + '">开始本单元精练 →</button></div></div>';
    });
    return html;
  }

  function renderConceptLibHtml() {
    var list = CB.CONCEPTS.filter(function (c) {
      if (conceptFilter) {
        var kw = SN ? SN.compact(conceptFilter) : conceptFilter.toLowerCase();
        var cc = SN ? SN.compact(c.id + c.label) : (c.id + c.label).toLowerCase();
        if (cc.indexOf(kw) < 0 && c.id !== conceptFilter) return false;
      }
      if (conceptOnlyTodo) { var m = store.conceptMastery[c.id]; if (m && m.mastered) return false; }
      return true;
    });
    var html = '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:10px">';
    html += '<select id="conceptFilterSelect" aria-label="按概念筛选" style="height:34px;border-radius:8px;border:1px solid #cfe3da;padding:0 8px;font-size:12px;max-width:100%">';
    html += '<option value="">全部 20 个核心概念（' + conceptMasteredCount() + '/20 已掌握）</option>';
    CB.CONCEPTS.forEach(function (c) { html += '<option value="' + c.id + '"' + (conceptFilter === c.id ? ' selected' : '') + '>' + esc(c.label) + '（' + (store.conceptMastery[c.id] && store.conceptMastery[c.id].mastered ? '已掌握' : '未掌握') + '）</option>'; });
    html += '</select>';
    html += '<label style="font-size:12px;color:#3f5b52"><input type="checkbox" id="onlyTodoChk" ' + (conceptOnlyTodo ? 'checked' : '') + '> 只看未掌握</label>';
    html += '<button type="button" class="cq-mini-btn" data-clear-concept-filter="1">清除筛选</button></div>';
    html += '<p class="cq-hint" style="margin-bottom:10px">掌握口径（区别于概念热身）：同一概念有 4 道变式，重复答对同一题面不会虚增分母。判定「已掌握」需：<b>最近一次作答正确</b> 且（在「应用」层新情境答对 <b>或</b> 距首次答对间隔 ≥24 小时再次答对）。</p>';
    if (!list.length) return html + '<div class="plan-empty">没有符合条件的概念。</div>';
    list.forEach(function (c) {
      html += '<div style="margin-bottom:12px"><div style="font-weight:700;font-size:13px;color:#0f5f57;margin-bottom:6px">' + esc(c.label) + '　<span style="font-size:11px;font-weight:400;color:#6d847b">' + (store.conceptMastery[c.id] && store.conceptMastery[c.id].mastered ? '✓ 已掌握' : '未掌握') + '</span></div>';
      CB.questionsForConcept(c.id).forEach(function (q, i) { html += '<div style="font-size:10px;color:#6b8178;margin:-4px 0 4px">#' + (i + 1) + ' · ' + levelLabel(q.level) + ' · 难度 ' + q.difficulty + '</div>' + renderConceptCardHtml(q, i); });
      html += '</div>';
    });
    return html;
  }

  function renderWrongHtml() {
    var list = SP.wrongBook(store);
    var html = '<div class="plan-intro">答错的核心概念会自动进入「错题本」（Leitner 盒 0），答对后按 <b>1 → 3 → 7 → 14 天</b>间隔安排复习；再次答错则退回盒 0 并累计错误次数。当前错题概念 <b>' + list.length + '</b> 个。</div>';
    if (!list.length) return html + '<div class="plan-empty">🎉 错题本是空的！去「学习路径」或「核心题库」做几道核心概念题，答错的会自动汇总到这里。<br><br><button type="button" class="cq-mini-btn" data-open-plan="concept">去练核心概念题 →</button></div>';
    list.forEach(function (w) {
      var c = CB.getConcept(w.cid); if (!c) return;
      html += '<div class="wb-row"><div class="wb-main"><b>' + esc(c.label) + '</b><span>累计答错 ' + (w.lapses || 0) + ' 次 · 可立即重练</span></div><div class="imp-actions"><button type="button" class="cq-mini-btn cq-jump" data-cq-practice="' + c.id + '">立即重练 →</button></div></div>';
    });
    return html;
  }

  function renderReviewHtml() {
    var now = nowMs();
    var due = SP.dueAll(store, now), up = SP.upcoming(store, now, 14);
    var html = '<div class="plan-intro">间隔复习排程（简化 Leitner）：答对一次升一级盒子，到期时间为 <b>1 / 3 / 7 / 14 天</b>。到期复习可在列表里直接作答，也可一次做全部到期概念（间隔巩固模式）。</div>';
    html += '<div class="section-label" style="font-weight:700;margin:8px 0;color:#0e5f57">今日到期复习（' + due.length + '）</div>';
    if (!due.length) html += '<div class="plan-empty">今天没有到期的间隔复习项目。刚答错的概念在「错题本」中，刚答对的概念会在 1–14 天后到期。</div>';
    due.forEach(function (cid) {
      var c = CB.getConcept(cid), r = store.reviews[cid]; if (!c || !r) return;
      html += '<div class="rv-row"><div class="wb-main"><b>' + esc(c.label) + '</b><span>当前盒子 L' + r.box + ' · 应复习时间 ' + new Date(r.dueAt).toLocaleString() + '</span></div><button type="button" class="cq-mini-btn" data-cq-practice="' + cid + '">去复习 →</button></div>';
    });
    html += '<div class="section-label" style="font-weight:700;margin:14px 0 8px;color:#0e5f57">未来 14 天复习预告（' + up.length + '）</div>';
    up.forEach(function (u) {
      var c = CB.getConcept(u.cid); if (!c) return;
      html += '<div class="rv-row"><div class="wb-main"><b>' + esc(c.label) + '</b><span>盒子 L' + u.box + ' · ' + new Date(u.dueAt).toLocaleDateString() + ' 到期</span></div><button type="button" class="cq-mini-btn" data-cq-practice="' + u.cid + '">提前练习</button></div>';
    });
    return html;
  }

  function renderDataHtml() {
    var stats = App.conceptStats();
    var snap = store;
    var reps = readJSON(STORE_REPORTS) || [];
    var html = '<div class="imp-stats">' +
      '<div class="imp-stat"><b>' + stats.concept.mastered + ' / ' + stats.concept.total + '</b><span>概念口径：已掌握不同概念</span></div>' +
      '<div class="imp-stat"><b>' + stats.page.mastered + ' / ' + stats.page.total + '</b><span>页面口径：页内概念全掌握的页数</span></div>' +
      '<div class="imp-stat"><b>' + stats.chapter.fullMastered + ' / ' + stats.chapter.total + '</b><span>章节口径：章内概念全掌握的章数（均分 ' + stats.chapter.avgPct + '%）</span></div>' +
      '<div class="imp-stat"><b>' + Object.keys(snap.correct).length + ' / 3681</b><span>热身答对（旧模板题，仅参考）</span></div>' +
      '</div>';
    html += '<div class="imp-card"><h4>v3 进度详情（schemaVersion 3 · revision ' + snap.revision + '）</h4><p>题目尝试记录（热身）：' + Object.keys(snap.attempts).length + ' 题　·　核心题作答：' + Object.keys(snap.conceptAttempts).length + ' 题　·　概念记录：' + Object.keys(snap.conceptMastery).length + ' 条　·　历史事件：' + (snap.history || []).length + ' 条　·　重置墓碑：' + (snap.tombstones.resetAt ? new Date(snap.tombstones.resetAt).toLocaleString() : '无') + '<br>合并规则：按 itemId / conceptId 合并、同项取最新尝试时间（lastAt）而不丢较新记录；重置写入时间墓碑，旧设备晚同步也不会让已重置数据复活。可在独立标签页之间导入导出测试合并。</p>' +
      '<div class="imp-actions"><button type="button" class="cq-mini-btn" data-exp="download">下载进度 JSON 备份</button><button type="button" class="cq-mini-btn" data-exp="merge">合并导入 JSON</button><button type="button" class="cq-mini-btn" data-exp="overwrite">覆盖式导入 JSON</button><button type="button" class="cq-mini-btn" data-exp="copy">复制进度文本到剪贴板</button></div>' +
      '<textarea id="impText" placeholder="也可以直接粘贴进度 JSON（来自 exportText），点击右侧按钮执行合并或覆盖：" style="width:100%;height:78px;margin-top:8px;border-radius:8px;border:1px solid #d8e6df;padding:8px;font-size:11px;font-family:monospace"></textarea>' +
      '<div class="imp-actions" style="margin-top:6px"><button type="button" class="cq-mini-btn" data-exp="paste-merge">合并输入框内容</button><button type="button" class="cq-mini-btn" data-exp="paste-overwrite">覆盖输入框内容（已确认前会先备份）</button></div></div>';
    // 在线缓存 / 离线保存
    var unitStats = D.pdfUnitsLoader ? D.pdfUnitsLoader.getStats() : null;
    html += '<div class="imp-card"><h4>在线版渐进加载与离线缓存（P1-03）</h4><p id="offlineStatus">加载模式：<b>' + esc(D.pdfLoadMode || 'inline') + '</b> · 解析线程：<b>' + esc(D.pdfParseMode || 'main') + '</b> · 渲染档位：<b>' + esc((D.renderProfile && D.renderProfile.level) || 'high') + '</b>（超采样 ' + (X.PageRenderer ? X.PageRenderer.RES : 2) + '×，页图缓存上限 ' + (D.renderProfile ? D.renderProfile.rawMax : 6) + ' 张）。<br>' +
      (unitStats ? ('按章预切单元：共 ' + unitStats.units + ' 块（合计 ' + (unitStats.totalBytes / 1048576).toFixed(2) + ' MB）；已按需拉取 <b>' + unitStats.loadedUnits + ' 块 / ' + unitStats.mbDownloaded + ' MB</b>（占全书 ' + unitStats.pctOfBook + '%，重试 ' + unitStats.retries + ' 次）。未读取的章节不会占用网络与内存。') : (D.pdfLoader ? ('当前已向服务器请求字节：约 ' + (D.pdfLoader.getStats().netBytes / 1048576).toFixed(2) + ' MB（全书 ' + (D.pdfLoader.total / 1048576).toFixed(2) + ' MB）') : '离线单文件已内嵌全部 PDF，无需联网下载分片。')) + '</p>' +
      '<div class="imp-actions">' + ((root.__PDF_PARTS__ || root.__PDF_UNITS__) ? '<button type="button" class="cq-mini-btn cq-jump" data-offline="save">保存整本到本机缓存（在线可用）</button><button type="button" class="cq-mini-btn" data-offline="clear">清除本机离线缓存</button>' : '') + '</div></div>';
    // 模型问题报告
    html += '<div class="imp-card"><h4>模型问题反馈记录（' + reps.length + ' 条）</h4><p>在任意模型面板点击「报告此模型问题」即可记录模型 ID、页码、问题类型与说明。低置信骨架只在你主动点「展开」后才悬浮到书页上，默认保持原书插图。</p><div class="imp-actions"><button type="button" class="cq-mini-btn" data-rep="export">导出模型问题 JSON</button><button type="button" class="cq-mini-btn" data-rep="clear">清空反馈记录</button></div></div>';
    return html;
  }

  // ---------- 弹窗交互 ----------
  function submitConceptFill(card) {
    if (!card) return;
    var qid = card.getAttribute('data-cqid'), inp = card.querySelector('.cq-fill-in');
    if (qid && inp) App.answerConcept(qid, inp.value);
  }

  function startConceptPractice(cid) {
    if (!cid || !CB.getConcept(cid)) return;
    planTab = 'concept'; conceptFilter = cid; conceptOnlyTodo = false;
    openPlanModal('concept');
  }

  function startUnitPractice(uid) {
    var P = SP.PATHS[0];
    var u = P.units.filter(function (x) { return x.id === uid; })[0]; if (!u) return;
    // 跳转到单元内第一道题
    planTab = 'concept'; conceptFilter = u.concepts[0]; conceptOnlyTodo = false;
    renderPlanModal();
    setTimeout(function () { var first = $('planBody') && $('planBody').querySelector('[data-cqid]'); if (first) { try { first.scrollIntoView({ block: 'start' }); } catch (e) { } } }, 50);
  }

  function onPlanClick(e) {
    var role = e.target.closest('[data-plan-role]');
    if (role) { planRole = role.getAttribute('data-plan-role'); renderPlanModal(); return; }
    var gp = e.target.closest('[data-goto-page]');
    if (gp) { var p = +gp.getAttribute('data-goto-page'); closeModalA11y($('planModal')); App.goToPage(p, { toast: '已定位到学习单元教材页' }); return; }
    var gm = e.target.closest('[data-goto-model]');
    if (gm) { var mid = gm.getAttribute('data-goto-model'); closeModalA11y($('planModal')); App.jumpToModel(mid, { openTab: 'model' }); return; }
    var uq = e.target.closest('[data-unit-quiz]');
    if (uq) { startUnitPractice(uq.getAttribute('data-unit-quiz')); return; }
    var cp = e.target.closest('[data-cq-practice]');
    if (cp) { startConceptPractice(cp.getAttribute('data-cq-practice')); return; }
    if (e.target.closest('[data-clear-concept-filter]')) { conceptFilter = ''; conceptOnlyTodo = false; renderPlanModal(); return; }

    var retry = e.target.closest('[data-cq-retry]');
    if (retry) { delete cqFeedback[retry.getAttribute('data-cq-retry')]; renderActiveContexts(); return; }
    var nextV = e.target.closest('[data-cq-next-variant]');
    if (nextV) { var cid = nextV.getAttribute('data-cq-next-variant'); cqVariant[cid] = (cqVariant[cid] || 0) + 1; renderActiveContexts(); return; }
    var jmp = e.target.closest('[data-cq-jump]');
    if (jmp) {
      var jv = jmp.getAttribute('data-cq-jump');
      if ($('planModal') && !$('planModal').classList.contains('hidden')) closeModalA11y($('planModal'));
      if (jv.indexOf('model:') === 0) App.jumpToModel(jv.slice(6), { openTab: 'model' });
      else if (jv.indexOf('page:') === 0) App.goToPage(+jv.slice(5), { toast: '已回到教材对应小节', openTab: 'model' });
      return;
    }
    var sub = e.target.closest('[data-cq-submit]');
    if (sub) { submitConceptFill(sub.closest('[data-cqid]')); return; }
    var opt = e.target.closest('[data-cq-opt]');
    if (opt && !opt.disabled && !opt.classList.contains('disabled')) {
      var card = opt.closest('[data-cqid]'); if (!card) return;
      App.answerConcept(card.getAttribute('data-cqid'), opt.getAttribute('data-cq-opt'));
      return;
    }
    var op = e.target.closest('[data-open-plan]');
    if (op) { openPlanModal(op.getAttribute('data-open-plan') || 'concept'); return; }
    var opc = e.target.closest('[data-open-plan-concept]');
    if (opc) { conceptFilter = opc.getAttribute('data-open-plan-concept'); openPlanModal('concept'); return; }

    // 数据页按钮
    var exp = e.target.closest('[data-exp]');
    if (exp) { handleDataAction(exp.getAttribute('data-exp')); return; }
    var off = e.target.closest('[data-offline]');
    if (off) { handleOfflineAction(off.getAttribute('data-offline')); return; }
    var rp = e.target.closest('[data-rep]');
    if (rp) { handleReportAction(rp.getAttribute('data-rep')); return; }
  }

  function renderActiveContexts() {
    if (App.state.activeTab === 'quiz') App.renderQuizTab(true);
    if ($('planModal') && !$('planModal').classList.contains('hidden')) renderPlanModal();
  }

  function downloadText(name, text) {
    try {
      var blob = new Blob([text], { type: 'application/json;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a'); a.href = url; a.download = name;
      document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(url); if (a.parentNode) a.parentNode.removeChild(a); }, 2000);
      return true;
    } catch (e) { return false; }
  }

  App.exportProgress = function () { if (!store) initStoreFromDisk(); return PS.exportText(store); };
  App.importProgressText = function (text, mode) { return importProgressText(text, mode); };

  function importProgressText(text, mode) {
    if (!store) initStoreFromDisk();
    var incoming = PS.parseImported(text);
    var prevBackup = PS.clone(store);
    store = mode === 'overwrite' ? incoming : PS.merge(store, incoming);
    App.state.quizFeedback = {}; cqFeedback = {};
    persistStore(true);
    App.updateMasteryUI(); renderActiveContexts();
    App.showToast('进度导入成功（' + (mode === 'overwrite' ? '覆盖式' : '按条目合并') + '）：当前已掌握概念 ' + conceptMasteredCount() + '/20', 4500);
    return { ok: true, backup: prevBackup };
  }

  function handleDataAction(act) {
    var text = PS.exportText(store);
    if (act === 'download') { downloadText('xuebu-progress-' + new Date().toISOString().slice(0, 10) + '.json', text); App.showToast('已生成进度 JSON 下载文件。'); }
    else if (act === 'copy') {
      if (root.navigator && root.navigator.clipboard && root.navigator.clipboard.writeText) root.navigator.clipboard.writeText(text).then(function () { App.showToast('进度 JSON 已复制到剪贴板。'); }, function () { App.showToast('剪贴板不可用，请使用「下载备份」。'); });
      else App.showToast('当前环境不支持自动复制，请下载 JSON。');
    } else if (act === 'merge' || act === 'overwrite') {
      if ($('progressFileInput')) { $('progressFileInput')._mode = act; $('progressFileInput').click(); App._pendingImportMode = act; }
      return;
    } else if (act === 'paste-merge' || act === 'paste-overwrite') {
      var val = $('impText') ? $('impText').value : '';
      try { importProgressText(val, act === 'paste-overwrite' ? 'overwrite' : 'merge'); }
      catch (e) { App.showToast('导入失败：' + (e && e.message || e), 5000); }
    }
  }

  function handleOfflineAction(act) {
    if (!Off || !root.caches) { App.showToast('当前环境不支持 Cache Storage 离线缓存'); return; }
    if (act === 'clear') {
      Off.clearSaved().then(function () { App.showToast('已清除本机离线缓存（不影响浏览器 HTTP 缓存）。'); });
      return;
    }
    App.showToast('正在后台下载并缓存整本（约 26.6 MB），请保持页面打开…', 5000);
    var lastMsg = 0;
    Off.saveAll(function (done, total) {
      var now = Date.now();
      if (now - lastMsg > 1800 && done < total) { lastMsg = now; try { App.showToast('正在缓存整本离线… ' + done + ' / ' + total + ' 项资源', 2000); } catch (e) { } }
    }).then(function (res) {
      App.showToast('✓ 已把整本 PDF 与页面缓存到本机（' + (res.done || res.total || 0) + ' 项资源），再次打开将命中本地缓存。', 6000);
      renderPlanModal();
    }, function (err) { App.showToast('离线缓存失败：' + (err && err.message || err), 5000); });
  }

  function handleReportAction(act) {
    if (act === 'export') { downloadText('xuebu-model-reports.json', JSON.stringify(readJSON(STORE_REPORTS) || [], null, 2)); App.showToast('模型反馈 JSON 已导出。'); }
    else if (act === 'clear') { writeJSON(STORE_REPORTS, []); App.showToast('已清空模型反馈记录。'); renderPlanModal(); }
  }

  function reportModelProblem(id) {
    var m = D.models[id]; if (!m) return;
    var kind = window.prompt('问题类型（拓扑错误 / 键级错误 / 元素或氢数不对 / 空间构象不合理 / 其他），直接回车默认「其他」：', '其他');
    if (kind === null) return;
    var note = window.prompt('补充说明（可选）：', '');
    if (note === null) note = '';
    var arr = readJSON(STORE_REPORTS) || [];
    arr.push({ modelId: id, page: m.page != null ? m.page : App.state.activePage, rect: m.rect || null, local: !!m.local, kind: kind || '其他', note: String(note).slice(0, 500), at: new Date().toISOString(), build: (D.build && D.build.version) || '' });
    if (arr.length > 200) arr = arr.slice(-200);
    writeJSON(STORE_REPORTS, arr);
    App.showToast('已记录模型反馈（本机保存 ' + arr.length + ' 条，可在「学习 → 进度与数据」中导出）。', 4200);
  }

  // ---------- 阅读位置自动保存与恢复 ----------
  var lastPageSaved = -1, lastPageSaveAt = 0;
  function trackReading() {
    setInterval(function () {
      if (!App.stage || App.stage.turn || App.state.jumping) return;
      var idx = App.state.activePage;
      if (idx == null || idx < 0) return;
      if (idx !== lastPageSaved && nowMs() - lastPageSaveAt > 2500) {
        lastPageSaved = idx; lastPageSaveAt = nowMs();
        if (!store) initStoreFromDisk();
        store.reading = { page: idx, updatedAt: nowMs() };
        writeJSON(STORE_V3, store);
      }
    }, 1000);
  }

  function restoreReadingOnce() {
    if (!store || !store.reading || store.reading.page < 0 || store.reading.page >= D.pages.length) return;
    // URL 显式指定 page 时不覆盖
    try { if (new URLSearchParams(location.search).get('page')) return; } catch (e) { }
    var pg = store.reading.page;
    if (pg !== App.state.activePage) {
      setTimeout(function () { App.goToPage(pg, { openTab: 'model', quiet: true }); App.showToast('已恢复上次阅读位置：PDF 第 ' + (pg + 1) + ' 页', 3200); }, 350);
    }
  }

  // ---------- 题库质量自检（暴露给质量门禁） ----------
  App.conceptBankReport = function () {
    return {
      concepts: CB.CONCEPTS.length, questions: CB.QUESTIONS.length, version: CB.VERSION, reviewStatus: CB.REVIEW_STATUS,
      errors: CB.validate(),
      levelDist: CB.QUESTIONS.reduce(function (o, q) { o[q.level] = (o[q.level] || 0) + 1; return o; }, { remember: 0, understand: 0, apply: 0 })
    };
  };

  // ---------- 挂接到 init 前后 ----------
  var origInit = App.init;
  App.init = function () {
    if (!CB) return origInit.apply(this, arguments);
    var r = origInit.apply(this, arguments);
    if (!this.stage) return r;
    try {
      if (D.bootTiming) { D.bootTiming.appInitAt = Math.round(performance.now()); D.bootTiming.totalBootMs = D.bootTiming.appInitAt; }
      if (X.PDFRender) {
        X.PDFRender.maxConcurrentRenders = 2;
        var s0 = D.startSpread || 15, others = [2 * s0 - 1, 2 * s0 + 1].filter(function (pi) { return pi >= 0 && pi < D.pages.length; });
        setTimeout(function () { X.PDFRender.prefetch(others); }, 60);
      }
    } catch (e) { }
    initStoreFromDisk();
    App.updateMasteryUI();
    App.renderActiveTab();
    ensureModals();
    hookResetConfirm();
    wrapRenderModelTab();
    hookNativeModals();
    bindA11yKeys();
    trackReading();
    // 目录弹窗按钮补「核心题库/错题本」与「文字阅读版」直达入口
    var tocFoot = document.querySelector('.toc-foot');
    if (tocFoot && !$('btnTocConcept')) {
      var b = document.createElement('button'); b.id = 'btnTocConcept'; b.type = 'button'; b.className = 'text-btn'; b.style.marginRight = '8px';
      b.textContent = '核心题库 / 错题本';
      b.addEventListener('click', function () { closeModalA11y($('tocModal')); openPlanModal('concept'); });
      tocFoot.insertBefore(b, tocFoot.firstChild);
    }
    updateConceptMini();
    // 阅读恢复放在初始化后短暂延时（避开首屏自动模型选中动画）
    restoreReadingOnce();
    // 暴露 v3 存储（测试/诊断用）
    App.getProgressStore = function () { return store; };
    App._replaceProgressStore = function (obj) { store = PS.normalize(obj); persistStore(true); App.updateMasteryUI(); renderActiveContexts(); return store; };
    return r;
  };

  // 让 `renderQuizTab` 中核心题卡片上的按钮响应事件（事件委托直接挂到 #tab-quiz）
  document.addEventListener('click', function (e) {
    if (!CB) return;
    var rm = e.target.closest('[data-report-model]');
    if (rm) { reportModelProblem(rm.getAttribute('data-report-model')); return; }
    var host = e.target.closest('#tab-quiz .cq-box');
    if (!host) return;
    onPlanClick(e);
  });
  document.addEventListener('keydown', function (e) {
    if (!CB || e.key !== 'Enter') return;
    if (e.target && e.target.classList && e.target.classList.contains('cq-fill-in') && e.target.closest('#tab-quiz')) {
      e.preventDefault(); e.stopPropagation();
      submitConceptFill(e.target.closest('[data-cqid]'));
    }
  });

  // planBody 之外的弹窗内按键（planModal 已有 input keydown 处理）
})(window);


/* ===== src/bridge.js ===== */
/* ============================================================
 * 学境/学补宿主桥接层（iframe / postMessage）—— v1 兼容 + v2 增量
 * ------------------------------------------------------------
 * v1（保持原契约，StudyScape organic-chemistry.vue 与 verify_embed 依赖）：
 *   子 → 父：book:ready / book:spread / book:progress
 *   父 → 子：book:goto / book:progress:set / book:progress:get / book:progress:reset / book:ping
 *
 * v2（增量握手：宿主消息带 v:2 或 requestId 即启用，旧 v1 宿主完全不受影响）：
 *   信封：{ source:'xuebu', v:2, type, requestId, revision?, payload }
 *   回执：{ source:'organic-book', v:2, type:'book:ack', requestId, ok, error?, revision, ... }
 *   语义：
 *    - origin 白名单：父窗口 origin 默认来自 document.referrer 与同源；可用 window.__XUEBU_HOST_ORIGINS__ 或 ?host_origins=a,b 指定白名单；
 *      父 origin 未知（'*'）时不向通配地址发送 correct 进度内容；未知来源写入一律拒绝；
 *    - requestId 幂等缓存（最多 200 条）：重复 requestId 重放首次 ack，不重复执行；
 *    - schema 校验：type / qid / page 范围 / progress 大小上限；
 *    - revision 乐观并发：payload.revision < 当前 revision 且未显式 force → ok:false, error:'stale_revision'；
 *    - reset 走墓碑（tombstones.resetAt），多端按 ProgressStore.merge 收敛；
 *    - Bridge.request(type, payload, {timeoutMs, retries}) 支持超时重试（默认重试 1 次）与失败降级 v1 广播。
 * ============================================================ */
(function (root) {
  var X = (root.Xuebu = root.Xuebu || {});
  var BP = X.BridgeProtocol;
  var BRIDGE_SOURCE = 'organic-book';
  var HOST_SOURCE = 'xuebu';
  var BRIDGE_VERSION = 1;
  var V2 = 2;

  function hasParent() { try { return !!(root.parent && root.parent !== root); } catch (e) { return false; } }
  var embedMode = false;
  try { embedMode = /^(1|true|yes|on)$/i.test(String(new URLSearchParams(root.location.search).get('embed') || '')); } catch (e) { }

  // ---------- origin 白名单 ----------
  function validOrigin(s) { return BP ? BP.isOrigin(s) : /^https?:\/\//.test(s); }
  var allowedOrigins = [];
  function pushOrigin(s) {
    if (!s) return;
    try { var o = new URL(s).origin; if (validOrigin(o) && allowedOrigins.indexOf(o) < 0) allowedOrigins.push(o); } catch (e) { }
  }
  var referrerOrigin = '*';
  try { if (document.referrer) { referrerOrigin = new URL(document.referrer).origin; pushOrigin(document.referrer); } } catch (e) { }
  try {
    // 同源自嵌（例如本地调试宿主）
    if (root.location && root.location.origin && validOrigin(root.location.origin)) pushOrigin(root.location.origin);
  } catch (e) { }
  try {
    var extra = root.__XUEBU_HOST_ORIGINS__;
    if (Array.isArray(extra)) extra.forEach(pushOrigin);
    else if (typeof extra === 'string' && BP) BP.parseOrigins(extra).forEach(pushOrigin);
    var param = new URLSearchParams(root.location.search).get('host_origins');
    if (param && BP) BP.parseOrigins(param).forEach(pushOrigin);
  } catch (e) { }

  var parentOrigin = referrerOrigin !== '*' ? referrerOrigin : (allowedOrigins[0] || '*');
  function isOriginAllowed(origin) {
    if (!origin || origin === 'null') return false; // 拒绝 opaque origin（sandbox 无 allow-same-origin）
    if (allowedOrigins.length === 0) return false;
    return allowedOrigins.indexOf(origin) >= 0;
  }
  function sendTargetOrigin() {
    if (parentOrigin && parentOrigin !== '*') return parentOrigin;
    return allowedOrigins[0] || '*';
  }

  var AppRef = null;
  var mounted = false;
  var idem = BP ? new BP.IdempotencyCache(200) : null;
  var pending = {}; // requestId -> {resolve, reject, timer, tries, payload, type, startedAt}
  var stats = { rejectedOrigin: 0, idempotentHits: 0, staleRejected: 0, invalidRejected: 0, acked: 0, retries: 0, timeouts: 0, v1Handled: 0, v2Handled: 0 };
  var v2HostSeen = false;

  function pages() { return (X.DATA && X.DATA.pages) || []; }
  function currentSpread() { return (AppRef && AppRef.stage) ? (AppRef.stage.spread | 0) : 0; }
  function currentPage() {
    if (!AppRef || !AppRef.state) return {};
    return pages()[AppRef.state.activePage] || {};
  }
  function spreadId(s) { return 'pdf-' + (s | 0); }
  function spreadTitle() {
    var p = currentPage();
    var tail = p.section || p.title || '';
    return String(p.chapter || '') + (tail ? ' · ' + String(tail).slice(0, 48) : '');
  }
  function progressInfo() {
    var correct = (AppRef && AppRef.state && AppRef.state.correct) || {};
    var done = (AppRef && AppRef.masteredCount) ? AppRef.masteredCount() : 0;
    var total = (AppRef && AppRef.totalQuestions) ? AppRef.totalQuestions() : 0;
    var extra = {};
    if (AppRef && AppRef.state) {
      if (typeof AppRef.state.revision === 'number') extra.revision = AppRef.state.revision;
      if (AppRef.conceptMasteredCount) { extra.conceptMastered = AppRef.conceptMasteredCount(); extra.conceptTotal = (X.ConceptBank && X.ConceptBank.CONCEPTS) ? X.ConceptBank.CONCEPTS.length : 20; }
    }
    return { correct: correct, done: done, total: total, extra: extra };
  }

  function postToParent(msg, target) {
    if (!hasParent()) return false;
    try { root.parent.postMessage(msg, target || sendTargetOrigin()); return true; } catch (e) { return false; }
  }
  function sendAck(ack, originOverride) {
    postToParent(ack, originOverride || sendTargetOrigin());
  }

  // v1 处理（保留既有行为，额外支持 v1 消息带 requestId 时给 ack）
  function handleV1(type, payload, reqId, origin) {
    stats.v1Handled++;
    var ack = function (ok, extra) {
      if (!reqId) return;
      var a = { source: BRIDGE_SOURCE, v: reqId ? V2 : undefined, type: 'book:ack', requestId: reqId, ok: !!ok, revision: (AppRef && AppRef.state && AppRef.state.revision) || 0 };
      if (extra) for (var k in extra) a[k] = extra[k];
      if (a.v === undefined) delete a.v;
      sendAck(a, origin);
    };
    if (type === 'book:goto') { Bridge.goto(payload); ack(true); }
    else if (type === 'book:progress:set') {
      var valid = payload.correct === undefined || BP && BP.isObj(payload.correct);
      if (!valid) { ack(false, { error: 'bad_correct' }); return; }
      Bridge.setProgress(payload.correct, !!payload.merge); ack(true);
    }
    else if (type === 'book:progress:get') { Bridge.emitProgress(); ack(true, { correct: progressInfo().correct }); }
    else if (type === 'book:progress:reset') { Bridge.setProgress({}, false); ack(true); }
    else if (type === 'book:ping') { Bridge.emitReady(); ack(true); }
    else ack(false, { error: 'unknown_type' });
  }

  function handleV2(data, origin) {
    stats.v2Handled++;
    v2HostSeen = true;
    var env = BP ? BP.validateEnvelope(data) : { ok: false, error: 'protocol_unavailable' };
    var reqId = data.requestId || (data.payload && data.payload.requestId) || '';
    if (!env.ok) {
      stats.invalidRejected++;
      sendAck({ source: BRIDGE_SOURCE, v: V2, type: 'book:ack', requestId: reqId || null, ok: false, error: env.error || 'invalid_envelope', revision: (AppRef && AppRef.state && AppRef.state.revision) || 0 }, origin);
      return;
    }
    if (idem) {
      var cached = idem.get(data.requestId);
      if (cached) { stats.idempotentHits++; sendAck(cached, origin); return; }
    }
    var payload = (data.payload && typeof data.payload === 'object' && !Array.isArray(data.payload)) ? data.payload : {};
    var type = data.type;
    var curRev = (AppRef && AppRef.state && (AppRef.state.revision || 0)) || 0;
    var ack;
    function finish(a) {
      a.revision = (AppRef && AppRef.state && (AppRef.state.revision || 0)) || curRev;
      if (idem && data.requestId) idem.put(data.requestId, a);
      sendAck(a, origin);
      return a;
    }
    // revision 检查（goto 除外，goto 不修改学习记录）
    if (type !== 'book:goto' && type !== 'book:ping' && type !== 'book:progress:get' && type !== 'book:capabilities' && !payload.force) {
      var inRev = payload.revision != null ? payload.revision : data.revision;
      if (inRev != null) {
        var cr = BP.checkRevision(inRev, curRev);
        if (cr.stale) { stats.staleRejected++; return finish({ source: BRIDGE_SOURCE, v: V2, type: 'book:ack', requestId: data.requestId, ok: false, error: 'stale_revision', currentRevision: curRev }); }
      }
    }

    if (type === 'book:goto') {
      var vg = BP.validateGotoPayload(payload, pages().length, (AppRef && AppRef.stage && AppRef.stage.spreadCount) || 650);
      if (!vg.ok) { stats.invalidRejected++; return finish({ source: BRIDGE_SOURCE, v: V2, type: 'book:ack', requestId: data.requestId, ok: false, error: vg.error }); }
      Bridge.goto(payload);
      return finish({ source: BRIDGE_SOURCE, v: V2, type: 'book:ack', requestId: data.requestId, ok: true });
    }
    if (type === 'book:progress:set') {
      var vp = BP.validateProgressPayload(payload);
      if (!vp.ok) { stats.invalidRejected++; return finish({ source: BRIDGE_SOURCE, v: V2, type: 'book:ack', requestId: data.requestId, ok: false, error: vp.error }); }
      if (AppRef && AppRef.applyExternalProgress) {
        AppRef.applyExternalProgress(vp.progress ? { progress: vp.progress, merge: vp.merge } : { correct: vp.correct, merge: vp.merge });
      } else Bridge.setProgress(vp.correct || {}, vp.merge);
      var info = progressInfo();
      return finish({ source: BRIDGE_SOURCE, v: V2, type: 'book:ack', requestId: data.requestId, ok: true, dropped: vp.dropped || 0, correct: info.correct, done: info.done });
    }
    if (type === 'book:progress:get') {
      var info2 = progressInfo();
      var prog = AppRef && AppRef.getProgressStore ? AppRef.getProgressStore() : null;
      return finish({ source: BRIDGE_SOURCE, v: V2, type: 'book:ack', requestId: data.requestId, ok: true, correct: info2.correct, done: info2.done, total: info2.total, progress: prog });
    }
    if (type === 'book:progress:reset') {
      if (AppRef && AppRef.applyExternalProgress) AppRef.applyExternalProgress({ reset: true });
      else Bridge.setProgress({}, false);
      return finish({ source: BRIDGE_SOURCE, v: V2, type: 'book:ack', requestId: data.requestId, ok: true, resetAt: (AppRef && AppRef.state && AppRef.state.tombstones && AppRef.state.tombstones.resetAt) || 0 });
    }
    if (type === 'book:ping') { Bridge.emitReady(); return finish({ source: BRIDGE_SOURCE, v: V2, type: 'book:ack', requestId: data.requestId, ok: true, ready: true }); }
    if (type === 'book:capabilities') return finish({ source: BRIDGE_SOURCE, v: V2, type: 'book:ack', requestId: data.requestId, ok: true, protocols: [1, 2], schemaVersion: 3 });
    stats.invalidRejected++;
    return finish({ source: BRIDGE_SOURCE, v: V2, type: 'book:ack', requestId: data.requestId, ok: false, error: 'unknown_type' });
  }

  var Bridge = {
    EMBED: embedMode,
    SOURCE: BRIDGE_SOURCE,
    VERSION: BRIDGE_VERSION,
    PROTOCOL_V2: V2,
    stats: stats,
    allowedOrigins: allowedOrigins,
    getParentOrigin: function () { return parentOrigin; },
    emit: function (type, payload) {
      if (!hasParent()) return;
      var to = sendTargetOrigin();
      if (to === '*' && payload && typeof payload === 'object' && payload.correct) {
        var safe = {}; for (var k in payload) if (k !== 'correct') safe[k] = payload[k];
        payload = safe; // 不向未知通配目标泄露答题明细
      }
      postToParent({ source: BRIDGE_SOURCE, type: type, payload: payload || {}, version: BRIDGE_VERSION }, to);
    },
    emitReady: function () {
      var pr = progressInfo(), p = currentPage(), s = currentSpread();
      var pl = {
        id: 'organic-3d-book',
        title: 'Clayden 有机化学 3D 立体书',
        pages: pages().length,
        total: pages().length,
        totalQuestions: pr.total,
        done: pr.done,
        spread: spreadId(s),
        spreadIndex: s,
        page: p.idx != null ? p.idx : 0,
        chapterTitle: spreadTitle(),
        version: BRIDGE_VERSION
      };
      if (sendTargetOrigin() !== '*') pl.correct = pr.correct;
      if (pr.extra.revision != null) pl.revision = pr.extra.revision;
      pl.protocols = [1, 2]; pl.schemaVersion = 3;
      this.emit('book:ready', pl);
    },
    emitSpread: function (spread) {
      if (typeof spread !== 'number' || !isFinite(spread)) spread = currentSpread();
      var p = currentPage();
      this.emit('book:spread', {
        id: spreadId(spread), spread: spread | 0,
        page: p.idx != null ? p.idx : 0,
        pageNo: p.pdfNo || (p.idx != null ? p.idx + 1 : 1),
        chapterTitle: spreadTitle(),
        total: pages().length
      });
    },
    emitProgress: function () {
      var pr = progressInfo();
      var pl = { correct: pr.correct, done: pr.done, total: pr.total };
      for (var k in pr.extra) pl[k] = pr.extra[k];
      this.emit('book:progress', pl);
    },
    setProgress: function (correct, merge) {
      if (!AppRef) return;
      if (AppRef.applyExternalProgress) { AppRef.applyExternalProgress({ correct: correct, merge: !!merge }); return; }
      var src = (correct && typeof correct === 'object' && !Array.isArray(correct)) ? correct : {};
      var out = {};
      if (merge) {
        var cur = AppRef.state.correct || {};
        for (var k0 in cur) { if (Object.prototype.hasOwnProperty.call(cur, k0) && cur[k0]) out[k0] = true; }
      }
      for (var k in src) { if (Object.prototype.hasOwnProperty.call(src, k) && src[k]) out[k] = true; }
      AppRef.state.correct = out;
      if (AppRef.saveProgress) AppRef.saveProgress();
      if (AppRef.updateMasteryUI) AppRef.updateMasteryUI();
      if (AppRef.renderActiveTab) AppRef.renderActiveTab();
    },
    goto: function (payload) {
      if (!AppRef || !payload) return;
      if (payload.page != null) {
        var pg = parseInt(payload.page, 10);
        if (isFinite(pg) && pg >= 0 && pg < pages().length && AppRef.goToPage) {
          AppRef.goToPage(pg, { openTab: (AppRef.state && AppRef.state.activeTab) || 'model' });
          return;
        }
      }
      var target = -1, raw = payload.spread;
      if (typeof raw === 'number' && isFinite(raw)) target = raw | 0;
      else if (typeof raw === 'string') { var m = raw.match(/^pdf-(\d+)$/i) || raw.match(/^(\d+)$/); if (m) target = parseInt(m[1], 10); }
      var total = (AppRef.stage && AppRef.stage.spreadCount) || 1;
      if (target < 0 || target >= total) return;
      if (AppRef.stage && AppRef.stage.spread === target && !AppRef.stage.turn) return;
      if (AppRef.goToSpread) AppRef.goToSpread(target, true);
      else if (AppRef.stage && AppRef.stage.goToSpread) AppRef.stage.goToSpread(target, true, function () { });
    },

    // 书端主动请求（带 requestId + 超时重试 + 可选降级 v1 广播）
    request: function (type, payload, opts) {
      opts = opts || {};
      var self = this;
      var reqId = opts.requestId || ('req_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8));
      var timeoutMs = opts.timeoutMs || 1200, retries = opts.retries == null ? 1 : opts.retries;
      var to = sendTargetOrigin();
      return new Promise(function (resolve, reject) {
        var rec = { type: type, payload: payload || {}, resolve: resolve, reject: reject, tries: 0, opts: opts, timer: null, to: to };
        pending[reqId] = rec;
        function send() {
          rec.tries++;
          var msg = { source: HOST_SOURCE, v: V2, type: type, requestId: reqId, payload: rec.payload };
          if (!postToParent(msg, rec.to)) { finish(null, new Error('no_parent')); return; }
          clearTimeout(rec.timer);
          rec.timer = setTimeout(function () {
            if (!pending[reqId]) return;
            stats.timeouts++;
            if (rec.tries <= retries) { stats.retries++; send(); return; }
            finish(null, new Error('bridge_timeout'));
          }, timeoutMs);
        }
        function finish(val, err) {
          clearTimeout(rec.timer);
          delete pending[reqId];
          if (err) reject(err); else resolve(val);
        }
        rec.finish = finish;
        send();
      });
    },

    // 测试辅助：直接以给定 origin 派发一条消息，检验 origin 白名单 / 协议校验（不改变真实监听行为）
    _handleMessage: function (data, origin, sourceWindow) {
      if (sourceWindow !== undefined && sourceWindow !== null) {
        if (!hasParent() || sourceWindow !== root.parent) return false;
      } else if (!hasParent()) return false;
      if (!isOriginAllowed(origin)) { stats.rejectedOrigin++; return false; }
      if (origin) parentOrigin = origin;
      if (!data || typeof data !== 'object') return false;
      var ackMsg = (data.v === V2 || data.protocol === V2) || (typeof data.requestId === 'string' && data.requestId) ? true : false;
      if (data.source !== HOST_SOURCE) return false;
      if (ackMsg) handleV2(data, origin); else handleV1(data.type, data.payload || {}, null, origin);
      return true;
    },

    _resetForTest: function () { pending = {}; if (idem) idem = new BP.IdempotencyCache(200); },

    mount: function (App) {
      AppRef = App;
      if (!embedMode || mounted) return;
      mounted = true;
      try { document.documentElement.classList.add('embed'); } catch (e) { }
      root.addEventListener('message', function (event) {
        if (!hasParent() || event.source !== root.parent) return;
        Bridge._handleMessage(event.data, event.origin, root.parent);
      });
      // 处理 book:ack（书端主动请求的响应）
      root.addEventListener('message', function (event) {
        if (!hasParent() || event.source !== root.parent) return;
        var d = event.data;
        if (!d || d.source !== BRIDGE_SOURCE || d.type !== 'book:ack' || !d.requestId) return;
        if (!isOriginAllowed(event.origin)) return;
        var rec = pending[d.requestId];
        if (!rec) return;
        stats.acked++;
        if (rec.finish) rec.finish(d, null);
      });
      setTimeout(function () { Bridge.emitReady(); }, 0);
    }
  };
  X.Bridge = Bridge;
})(window);

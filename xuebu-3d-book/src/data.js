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

  var egg = {
    title: '蛋仔实验室', experiment: 'Zn–Cu 原电池',
    intro: '控制蛋仔走近实验台，按正确顺序完成原电池组装。顺序错误会得到提示，并引导你回到正确步骤。',
    steps: [
      { id: 'acid', title: '加入稀硫酸', station: 0, desc: '走近「稀硫酸」试剂瓶，向烧杯中加入适量稀硫酸。', wrong: '烧杯还是空的。先加入稀硫酸，为溶液提供自由移动的 H⁺ 和 SO₄²⁻。' },
      { id: 'zinc', title: '插入锌片', station: 1, desc: '取锌片插入稀硫酸中。锌比铜活泼，将作为负极。', wrong: '还要先放入较活泼的金属锌片，它才能作负极失去电子。' },
      { id: 'copper', title: '插入铜片', station: 2, desc: '取铜片插入稀硫酸中，与锌片相对，铜作正极。', wrong: '现在还不能接通电路。按顺序，应在锌片之后放入铜片作正极。' },
      { id: 'wire', title: '连接导线并闭合开关', station: 3, desc: '用导线和开关把锌片、铜片经电流表连成闭合回路，观察现象。', wrong: '外电路还没连好。先放入两种电极，再连接导线并闭合开关。' }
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

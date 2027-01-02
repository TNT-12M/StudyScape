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

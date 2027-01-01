# -*- coding: utf-8 -*-
"""用 RDKit ETKDGv3 + MMFF94 生成核心有机分子精确三维坐标与键长/键角指标。"""
import sys, os, json, math
sys.path.append(r'D:\hongdui\xuebu-3d-book\.pydeps')
from rdkit import Chem
from rdkit.Chem import AllChem, rdMolDescriptors

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

SPECS = [
    ('benzene', 'Benzene', '苯', 'c1ccccc1', '芳香环 · π 电子离域', ['苯', '芳香性', '苯环', '芳烃', 'C6H6'], '苯环是平面正六边形，6 个碳均为 sp² 杂化，6 个 p 轨道侧向重叠形成闭合大 π 键（π₆⁶）。键长完全等同，介于单键和双键之间。', '苯不易发生加成而容易发生亲电取代；闭环离域能（约 150 kJ/mol）赋予它显著的芳香稳定性。'),
    ('methane', 'CH₄', '甲烷', 'C', '正四面体 · sp³ 杂化', ['甲烷', 'CH4', '正四面体'], '甲烷是最简单的烷烃，碳原子以 4 个等同的 sp³ 杂化轨道与 4 个氢成键，构型为正四面体。', '四个 C—H σ 键等价，键角严格 109.5°；甲烷是天然气主要成分，室温下化学性质相对稳定。'),
    ('ethane', 'Ethane', '乙烷', 'CC', 'sp³—sp³ · 可绕 C—C 单键旋转', ['乙烷', '构象', '交叉式', '重叠式'], '乙烷由两个四面体碳通过 C—C σ 键相连，绕单键旋转产生交叉式与重叠式构象。', '交叉式构象比重叠式能量低约 12 kJ/mol，能垒小所以室温下构象快速互变。'),
    ('acetylene', 'Acetylene', '乙炔', 'C#C', '直线形 · 三键 · sp 杂化', ['乙炔', '炔烃', '三键', '直线形'], '乙炔含碳碳三键（一个 σ 键和两个 π 键），两个碳均为 sp 杂化，H—C≡C—H 呈直线形。', 'sp 杂化轨道 s 成分高使乙炔 C—H 键短且酸性强于乙烯和乙烷（pKa≈25），可与强碱反应生成炔负离子。'),
    ('cyclohexane', 'Cyclohexane', '环己烷', 'C1CCCCC1', '椅式构象 · 无角张力', ['环己烷', '椅式', '构象', '椅式构象'], '椅式构象中 6 个碳偏离平面、交错排布，键角接近 109.5°，几乎不存在环张力。', '椅式构象中 6 根 C—H 为直立键（a 键）、6 根为平伏键（e 键）；取代基倾向于占据平伏键以减少 1,3-二直立相互作用。'),
    ('phenol', 'Phenol', '苯酚', 'Oc1ccccc1', '羟基直接连苯环', ['苯酚', '酚羟基', '苯酚的酸性'], '苯酚羟基氧上的孤对电子与苯环 π 体系共轭，使 O—H 键极性增强、邻对位电子云密度升高。', '苯酚 pKa≈10，酸性强于醇；能与 FeCl₃ 显紫色，易发生邻对位亲电取代（如溴水直接生成三溴苯酚沉淀）。'),
    ('methanol', 'Methanol', '甲醇', 'CO', '最简单的醇', ['甲醇', 'CH3OH'], '甲醇分子含一个羟基，氧原子近似 sp³ 杂化并有两对孤对电子，C—O—H 键角约 108.5°。', '甲醇与水互溶并形成氢键；可发生酯化、氧化（生成甲醛/甲酸）以及与卤化氢的亲核取代。'),
    ('acetic-acid', 'Acetic acid', '乙酸', 'CC(=O)O', '羧基 · 酸性与酯化', ['乙酸', '醋酸', '羧酸', '羧基'], '乙酸含羧基 —COOH，由羰基和羟基直接相连组成，羧酸根因 p-π 共轭而稳定。', '乙酸 pKa≈4.76，是典型的弱酸；与醇在酸催化下发生酯化反应，脱去水生成酯。'),
    ('acetone', 'Acetone', '丙酮', 'CC(=O)C', '酮羰基 · 亲核加成中心', ['丙酮', '酮', '酮羰基'], '丙酮分子含酮羰基 C=O，羰基碳为 sp² 杂化、平面三角形，C=O 双键具有较强极性（O δ⁻、C δ⁺）。', '羰基碳带部分正电荷，易受亲核试剂进攻发生加成反应，如与 HCN、格氏试剂加成，也可形成烯醇负离子。'),
    ('acetaldehyde', 'Acetaldehyde', '乙醛', 'CC=O', '醛基 · 易氧化易加成', ['乙醛', '醛', '醛基'], '乙醛含醛基 —CHO，羰基碳上连有一个氢，比酮多一个容易被氧化的 C—H 键。', '乙醛能被银氨溶液氧化为乙酸铵（银镜反应），也能与氢氰酸、亚硫酸氢钠、醇等发生加成。'),
    ('formaldehyde', 'Formaldehyde', '甲醛', 'C=O', '最简单的醛', ['甲醛', '福尔马林'], '甲醛 HCHO 中羰基碳连接两个氢，H—C—H 键角约 116°，整个分子为平面形。', '甲醛常温下为刺激性气体，40% 水溶液称福尔马林；极易发生聚合与亲核加成反应。'),
    ('diethyl-ether', 'Diethyl ether', '乙醚', 'CCOCC', '醚键 C—O—C · 极性弱', ['乙醚', '醚', '醚键'], '乙醚由两个乙基通过氧原子相连，C—O—C 键角约 112°，氧原子上有两对孤对电子。', '乙醚是常用有机溶剂，沸点低（34.5 ℃）易挥发且高度易燃；氧原子上孤对电子使其可接受质子形成盐。'),
    ('bromoethane', 'Bromoethane', '溴乙烷', 'CCBr', 'C—Br 键 · SN2/SN1 典型底物', ['溴乙烷', '卤代烃', '亲核取代'], '溴乙烷中 C—Br 键极化（C δ+、Br δ−），C—Br 键长约 1.95 Å、键能较 C—Cl 更低。', '溴离子是良好的离去基团，溴乙烷可发生 SN2（如与 CN⁻ 增碳）与消除反应（醇钠加热生成乙烯）。'),
    ('chloromethane', 'Chloromethane', '氯甲烷', 'CCl', 'C—Cl 极性键', ['氯甲烷', '氯代'], '氯甲烷是最简单的氯代烃，四面体构型，C—Cl 键使分子具有较强偶极矩。', '氯甲烷可经甲醇与 HCl 取代制备，也是甲基化试剂；卤代烷中 C—X 键极性影响反应活性。'),
    ('propan2ol', 'Propan-2-ol', '异丙醇', 'CC(C)O', '仲醇', ['异丙醇', '仲醇'], '异丙醇羟基连在仲碳上，是常用溶剂与消毒剂。', '异丙醇氧化生成丙酮，脱水生成丙烯；仲醇在酸性条件下较易发生 E1 消除。'),
    ('t-butanol', 'tert-Butyl alcohol', '叔丁醇', 'CC(C)(C)O', '叔醇 · 碳正离子稳定', ['叔丁醇', '叔醇', '叔丁基'], '叔丁醇中心碳连接三个甲基和一个羟基，空间位阻较大。', '叔醇与氢卤酸（Lucas 试剂）立即反应经 SN1 机理生成卤代烃，因叔碳正离子较稳定。'),
    ('methylamine', 'Methylamine', '甲胺', 'CN', '脂肪胺 · 孤对电子', ['甲胺', '胺', '氨基'], '甲胺氮原子采取 sp³ 杂化，一对孤对电子赋予其路易斯碱性（N—H—C 角约 108°）。', '甲胺碱性强于氨（给电子甲基效应），可与酸生成盐；与酰氯反应生成酰胺。'),
    ('aniline', 'Aniline', '苯胺', 'Nc1ccccc1', '芳胺 · 孤对电子离域', ['苯胺', '芳胺'], '苯胺中氨基直接连在苯环上，氮原子孤对电子部分离域到苯环，使碱性减弱而邻对位活性增强。', '苯胺易被氧化；碱性弱于脂肪胺，能与溴水立即生成 2,4,6-三溴苯胺白色沉淀。'),
    ('styrene', 'Styrene', '苯乙烯', 'C=Cc1ccccc1', '芳烯 · 共轭体系', ['苯乙烯', '聚苯乙烯'], '苯乙烯由苯环与乙烯基相连，侧链碳碳双键与苯环大 π 体系形成共轭。', '侧链双键可发生自由基或离子型加聚生成聚苯乙烯；因共轭稳定，聚合活性高于普通烯烃。'),
    ('naphthalene', 'Naphthalene', '萘', 'c1ccc2ccccc2c1', '稠环芳烃 · 双苯环', ['萘', '稠环'], '萘由两个共用一条边的苯环稠合而成，10 个碳共平面，10 个 π 电子满足 4n+2（n=2）。', '萘的芳香性弱于苯且环上电子密度不完全等同：α 位电子云密度高、亲电取代优先发生在 α 位。'),
    ('pyridine', 'Pyridine', '吡啶', 'c1ccncc1', '六元芳杂环 · 碱性氮', ['吡啶', '芳杂环'], '吡啶环上一个 CH 被 N 取代，氮孤对电子位于环平面内 sp² 轨道中，不参与芳香 π₆ 体系。', '吡啶有弱碱性，孤对电子在环平面内可与质子结合；环上电子云密度偏低，亲电取代困难且主要在 β 位。'),
    ('pyrrole', 'Pyrrole', '吡咯', 'c1cc[nH]c1', '五元芳杂环 · N 供电子', ['吡咯'], '吡咯氮原子的一对孤对电子参与构成芳香性 6π 电子体系，所以氮上氢酸性增强、碱性极弱。', '吡咯亲电取代活性很高，主要发生在 α 位；芳香性稳定了分子。'),
    ('furan', 'Furan', '呋喃', 'c1ccoc1', '五元含氧芳杂环', ['呋喃'], '呋喃氧原子的一对 p 孤对电子参与芳香 6π 体系，另一对孤对电子位于环平面内。', '呋喃芳香性弱于吡咯、稳定性较低，较易发生加成与 Diels–Alder 反应（作为双烯体）。'),
    ('thiophene', 'Thiophene', '噻吩', 'c1ccsc1', '五元含硫芳杂环', ['噻吩'], '噻吩环内含硫原子，硫的一对 p 电子参与芳环 π₆ 体系，环较为稳定。', '噻吩常存在于煤焦油中，亲电取代优先在 α 位；脱硫可加氢生成丁烷。'),
    ('cyclohexene', 'Cyclohexene', '环己烯', 'C1=CCCCC1', '环烯 · 半椅式', ['环己烯'], '环己烯含一个双键，双键碳及相邻原子趋于平面，环采取半椅式构象。', '环己烯可发生亲电加成（加溴使溴水褪色）、加氢还原为环己烷。'),
    ('butadiene', '1,3-Butadiene', '1,3-丁二烯', 'C=CC=C', '共轭二烯 · s-cis / s-trans', ['丁二烯', '共轭二烯', '1,3-丁二烯'], '1,3-丁二烯中两个双键隔单键相连，4 个 p 轨道形成离域 π₄⁴ 体系，C2—C3 单键具部分双键性。', '1,3-丁二烯可发生 1,2-加成与 1,4-加成，与亲双烯体发生 Diels–Alder [4+2] 环加成生成环己烯衍生物。'),
    ('glycerol', 'Glycerol', '甘油（丙三醇）', 'OCC(O)CO', '三元醇 · 多羟基氢键', ['甘油', '丙三醇'], '甘油分子含三个羟基，分子内与分子间形成大量氢键，故黏度大、吸湿性强。', '甘油是油脂水解产物，可与脂肪酸酯化生成甘油三酯，也可与硝酸酯化制硝化甘油。'),
    ('lactic-acid', 'Lactic acid', '乳酸', 'CC(O)C(=O)O', 'α-羟基酸 · 手性中心', ['乳酸', '羟基酸'], '乳酸（2-羟基丙酸）的 α 碳连有 OH、H、CH₃ 和 COOH 四个不同基团，是手性碳原子。', '乳酸存在一对对映异构体；肌肉剧烈运动的糖酵解过程会产生乳酸，聚合可得生物降解塑料 PLA。'),
    ('aspirin', 'Aspirin', '阿司匹林', 'CC(=O)Oc1ccccc1C(=O)O', '乙酰氧基 + 羧基', ['阿司匹林', '乙酰水杨酸'], '阿司匹林化学名为乙酰水杨酸，同时含有酯基（乙酰氧基）和羧基。', '在人体内水解生成水杨酸发挥解热镇痛作用；制备上由水杨酸与乙酸酐酯化制得。'),
    ('isoprene', 'Isoprene', '异戊二烯', 'C=CC(=C)C', '萜类结构单元', ['异戊二烯', '萜'], '异戊二烯即 2-甲基-1,3-丁二烯，是共轭二烯，也是天然萜类与橡胶的基本五碳构筑单元。', '异戊二烯聚合得到聚异戊二烯（天然橡胶），天然产物合成中常遵循异戊二烯规则。'),
    ('retinal', 'Retinal', '视黄醛', 'CC1=C(/C=C/C(C)=C/C=C/C(C)=C/C=O)C(C)(C)CCC1', '维生素 A 衍生物 · 共轭多烯醛', ['视黄醛', '维生素 A', '视觉色素'], '视黄醛是由环己烯端环与共轭多烯链及末端醛基组成的天然共轭分子。', '11-顺式视黄醛与视蛋白结合形成视觉色素（视紫红质）；吸收可见光后异构化为全反式构象，引发神经信号传导。'),
    ('serotonin', 'Serotonin', '5-羟色胺', 'NCCc1c[nH]c2ccc(O)cc12', '吲哚类单胺神经递质', ['血清素', '5-羟色胺', '神经递质胺'], '5-羟色胺（血清素）由吲哚环、酚羟基和侧链乙胺组成，含有 N—H、O—H 两类氢键位点。', '它是重要的神经递质，由色氨酸代谢生成，调节情绪、睡眠和肠道运动；其吲哚环具芳香性。'),
    ('paracetamol', 'Paracetamol', '对乙酰氨基酚', 'CC(=O)Nc1ccc(O)cc1', '酰胺 + 酚羟基 · 解热镇痛药', ['扑热息痛', '对乙酰氨基酚'], '对乙酰氨基酚（扑热息痛）同时含有酰胺键和酚羟基，分子式 C₈H₉NO₂。', '它是常用解热镇痛药，通过酰胺化的酚羟基与乙酰基相连；水解可生成对氨基苯酚与乙酸。'),
    ('caffeine', 'Caffeine', '咖啡因', 'Cn1cnc2c1c(=O)n(C)c(=O)n2C', '黄嘌呤生物碱 · 稠合含氮杂环', ['咖啡因'], '咖啡因（1,3,7-三甲基黄嘌呤）是含两个稠合杂环、三个甲基和三个羰基的生物碱分子。', '咖啡因广泛存在于咖啡、茶和可可中，可刺激中枢神经系统；难溶于冷水但易溶于热水，可用升华提纯。'),
    ('ibuprofen', 'Ibuprofen', '布洛芬', 'CC(C)Cc1ccc(C(C)C(=O)O)cc1', '芳基丙酸类非甾体抗炎药', ['布洛芬'], '布洛芬分子含取代苯环、羧基和烷基侧链，α 碳为手性中心（药用常为外消旋体或单一 S 对映体）。', '是非甾体抗炎药（NSAIDs）代表，通过抑制环氧合酶发挥解热镇痛抗炎作用；含羧基具弱酸性。'),
    ('glucose', 'Glucose', '葡萄糖', 'OCC1OC(O)C(O)C(O)C1O', '六元吡喃环单糖 · 多羟基', ['葡萄糖', '单糖'], '葡萄糖是六碳单糖，在水溶液中主要以六元吡喃环半缩醛形式存在，环上带多个羟基和伯醇侧链。', '具有多个手性碳、能发生银镜反应与费林反应（变旋平衡中的开链醛基）；是人体重要的能量来源。'),
    ('glycine', 'Glycine', '甘氨酸', 'NCC(=O)O', '最简单的氨基酸 · 非手性', ['甘氨酸'], '甘氨酸是侧链为氢的 α-氨基酸，分子式 C₂H₅NO₂，α 碳连有两个氢所以不是手性碳。', '可形成两性离子，是蛋白质中允许链段灵活构象的非手性氨基酸。'),
    ('alanine', 'Alanine', '丙氨酸', 'CC(N)C(=O)O', 'α-氨基酸 · 甲基侧链', ['丙氨酸'], '丙氨酸含氨基、羧基与甲基侧链，α 碳连接四个不同基团（CH₃、NH₂、COOH、H），是手性中心。', '参与蛋白质的构建；可经转氨作用生成丙酮酸，是糖异生和糖酵解联系的中间体。'),
    ('dopamine', 'Dopamine', '多巴胺', 'NCCc1ccc(O)c(O)c1', '儿茶酚 + 乙胺侧链', ['多巴胺', '儿茶酚胺'], '多巴胺是邻苯二酚（儿茶酚）环上带有乙胺侧链的神经递质分子。', '既是神经递质又是合成肾上腺素、去甲肾上腺素的前体；邻二酚结构易被氧化。'),
    ('adrenaline', 'Adrenaline', '肾上腺素', 'CNCC(O)c1ccc(O)c(O)c1', '儿茶酚胺类激素', ['肾上腺素', '肾上腺激素'], '肾上腺素分子含儿茶酚环、侧链羟基与 N-甲基仲胺基，具有一个手性碳。', '是重要的激素与神经递质，参与应激反应；酚羟基与醇羟基使其兼具酸碱和氧化特性。'),
    ('s8', 'S8', '环八硫', 'S1SSSSSSS1', '皇冠形 · D4d 构象 · 非极性分子晶体', ['S₈', '皇冠形', '八元环', 'S—S 单键', '非极性'], '8 个硫原子首尾相连形成褶皱的八元环，每个硫与相邻两个硫成键，D4d 构象像一顶立体的皇冠；S—S 约 2.05 Å，S—S—S 约 108°。', 'S₈ 是分子晶体：分子间靠较弱的范德华力结合，熔点不高（约 115 ℃）、质脆，难溶于水而易溶于 CS₂；加热时环状分子破坏并重组为更长链状分子，黏度先增后减。'),
    ('so2', 'SO2', '二氧化硫', 'O=S=O', '折线形（V 形）· 极性分子 · 孤对电子', ['SO₂', '折线形', 'V 形', '极性', 'S—O 键', '孤对电子'], '硫原子位于中心，两个氧原子位于两侧，O—S—O 约 119.5°，S=O 约 1.43 Å；硫上的一对孤对电子使分子呈折线形，正负电荷中心不重合。', 'SO₂ 易溶于水生成亚硫酸；S 为 +4 价，既有氧化性又有还原性，能漂白品红溶液，工业烟气中的 SO₂ 常用碱性浆液吸收。'),
    ('nh3', 'NH3', '氨', 'N', '三角锥形 · sp³ 杂化 · 一对孤对电子', ['NH₃', '三角锥形', '孤对电子', 'sp³ 杂化', '107°', '氢键'], '氮原子采取 sp³ 杂化，三个 N—H 键指向三角锥的三个顶点，键长约 1.01 Å，H—N—H 约 107°；一对孤对电子占据第四个杂化轨道，使分子具有较大偶极矩。', '孤对电子使 NH₃ 成为路易斯碱，能接受 H⁺ 生成 NH₄⁺；N—H 键的极性与孤对电子使氨分子之间形成氢键，所以氨极易溶于水，水溶液显弱碱性。'),
    ('c2h4', 'Ethene', '乙烯', 'C=C', '平面结构 · C=C 双键 · sp² 杂化', ['C₂H₄', '同一平面', '双键', 'sp² 杂化', 'π 键', '加成反应', '聚乙烯'], '两个碳原子以双键相连（C=C 约 1.34 Å），C—H 约 1.08 Å，H—C—H 约 117.4°；六个原子共平面，两个碳均为 sp² 杂化，未参与杂化的 p 轨道肩并肩重叠形成 π 键。', 'π 键的电子云分布在双键平面的上下两侧，较易断裂，因此乙烯容易发生加成反应和加聚反应；乙烯水化可制乙醇，聚合则得到聚乙烯。'),
    ('ethanol', 'Ethanol', '乙醇', 'CCO', '含羟基 —OH · 氢键供体', ['乙醇', '羟基', '氢键', '互溶', '酯化反应', '乙酸乙酯'], '乙烷分子中的一个氢被羟基取代即得乙醇：C—C 约 1.53 Å、C—O 约 1.43 Å、O—H 约 0.96 Å；氧原子 sp³ 杂化，C—O—H 约 108°，整个分子呈锯齿式构象。', '羟基是乙醇的官能团：O—H 键可断裂表现弱酸性，C—O 键可在酯化反应中断裂；羟基使乙醇分子间及与水分子间都能形成氢键，故与水互溶。浓硫酸催化下与乙酸发生可逆酯化生成乙酸乙酯。'),
    ('ethyl-acetate', 'Ethyl acetate', '乙酸乙酯', 'CCOC(C)=O', '酯基 —COO— · 低级酯 · 平面酯基', ['乙酸乙酯', '酯基', 'C=O 键长', '酯化反应', '饱和碳酸钠溶液', '分层'], '乙酸乙酯由乙酰基与乙氧基通过酯基 —COO— 相连：羰基 C=O 约 1.21 Å，酯基 C—O 约 1.36 Å（具部分双键性，比普通 C—O 短），C—O—C 约 117°，酯基片段近平面。', '低级酯通常是无色、有芳香气味的液体，难溶于水、密度比水小，易溶于有机溶剂。酯化反应可逆，浓硫酸起催化与吸水作用；饱和 Na₂CO₃ 溶液用于吸收乙酸、溶解乙醇并降低乙酸乙酯的溶解度。'),
]

DISPLAY_NAME = {
    's8': 'S₈', 'so2': 'SO₂', 'nh3': 'NH₃', 'c2h4': 'C₂H₄',
    'ethanol': 'C₂H₅OH', 'ethyl-acetate': 'CH₃COOCH₂CH₃',
}
SUB = str.maketrans('0123456789', '₀₁₂₃₄₅₆₇₈₉')
def subscript_formula(f):
    import re
    return re.sub(r'\d+', lambda m: m.group(0).translate(SUB), f)

def metrics_from_mol(mol):
    conf = mol.GetConformer()
    pts = [conf.GetAtomPosition(i) for i in range(mol.GetNumAtoms())]
    bonds = []
    for b in mol.GetBonds():
        bonds.append((b.GetBeginAtomIdx(), b.GetEndAtomIdx(), b.GetBondType()))
    bl = []
    for a, b, _ in bonds:
        p, q = pts[a], pts[b]
        d = math.sqrt((p.x-q.x)**2 + (p.y-q.y)**2 + (p.z-q.z)**2)
        bl.append(d)
    angs = []
    nbrs = {}
    for a, b, _ in bonds:
        nbrs.setdefault(a, []).append(b); nbrs.setdefault(b, []).append(a)
    for i, ns in nbrs.items():
        for ii in range(len(ns)):
            for jj in range(ii+1, len(ns)):
                a, b = ns[ii], ns[jj]
                v1 = (pts[a].x-pts[i].x, pts[a].y-pts[i].y, pts[a].z-pts[i].z)
                v2 = (pts[b].x-pts[i].x, pts[b].y-pts[i].y, pts[b].z-pts[i].z)
                n1 = math.sqrt(sum(x*x for x in v1)); n2 = math.sqrt(sum(x*x for x in v2))
                c = max(-1, min(1, sum(v1[k]*v2[k] for k in range(3))/(n1*n2)))
                angs.append(math.degrees(math.acos(c)))
    return bl, angs

def gen_one(smi):
    m0 = Chem.MolFromSmiles(smi)
    mh = Chem.AddHs(m0)
    params = AllChem.ETKDGv3(); params.randomSeed = 42
    AllChem.EmbedMolecule(mh, params)
    optimized = False
    try:
        optimized = AllChem.MMFFOptimizeMolecule(mh, maxIters=800) == 0
    except Exception:
        optimized = False
    if not optimized:
        try:
            AllChem.UFFOptimizeMolecule(mh, maxIters=800)
        except Exception:
            pass
    formula = rdMolDescriptors.CalcMolFormula(m0)
    # 显式保留全部氢：球棍模型按真实分子组成与构象显示（不再省略 C—H）。
    keep = list(range(mh.GetNumAtoms()))
    idx = {v: k for k, v in enumerate(keep)}
    atoms = []
    for i in keep:
        p = mh.GetConformer().GetAtomPosition(i)
        atoms.append([mh.GetAtomWithIdx(i).GetSymbol(), round(p.x, 3), round(p.y, 3), round(p.z, 3)])
    bonds = []
    for b in mh.GetBonds():
        a, c = b.GetBeginAtomIdx(), b.GetEndAtomIdx()
        if a in idx and c in idx:
            order = 1
            bt = b.GetBondType()
            if bt == Chem.BondType.DOUBLE: order = 2
            elif bt == Chem.BondType.TRIPLE: order = 3
            elif bt == Chem.BondType.AROMATIC: order = 1.5
            # 芳香键渲染成单+虚线难以表达，用1.5由前端按芳香单棍/色棍处理（暂用1或2）
            bonds.append([idx[a], idx[c], order])
    # 计算重原子真实键长/键角指标
    bl, angs = metrics_from_mol(mh)
    return atoms, bonds, formula, (min(bl), max(bl)), (min(angs), max(angs)) if angs else None

def main():
    out = []
    for mid, en, cn, smi, tagline, kws, summary, principle in SPECS:
        atoms, bonds, formula, blr, agr = gen_one(smi)
        # SO2：MMFF 对超价 S=O 的键长/键角偏差较大（1.66 Å / 113°），改用实验几何
        # S=O 1.432 Å、O=S=O 119.5°（与教材和 NIST 一致）。
        if mid == 'so2':
            atoms = [['S', 0.0, 0.0, 0.0], ['O', -1.237, 0.722, 0.0], ['O', 1.237, 0.722, 0.0]]
            bonds = [[0, 1, 2], [0, 2, 2]]
            blr = (math.hypot(1.237, 0.722),) * 2
            agr = (math.degrees(math.acos((0.722 * 0.722 - 1.237 * 1.237) / (1.237 ** 2 + 0.722 ** 2))),) * 2
        metrics = [
            {'label': '分子式', 'value': formula, 'note': 'RDKit 三维构象 · 显式全氢'},
            {'label': '键长范围', 'value': '%.2f–%.2f Å' % blr, 'note': '三维构象实测距离'},
            {'label': '键角范围', 'value': (('%.1f°' % agr[0]) if (agr[1] - agr[0] < 0.8) else ('%d°–%d°' % (round(agr[0]), round(agr[1])))) if agr else '—', 'note': '全部成键角（含 H）'},
        ]
        disp_name = DISPLAY_NAME.get(mid, subscript_formula(formula))
        out.append({'id': mid, 'type': 'molecule', 'builder': 'graph', 'graph': {'a': atoms, 'b': bonds}, 'name': disp_name, 'cn': cn, 'formula': formula, 'tagline': tagline, 'color': '#2fa78f', 'keywords': kws + [formula, cn], 'metrics': metrics, 'summary': summary, 'principle': principle, 'src': 'rdkit'})
    path = os.path.join(ROOT, 'build', 'extra_molecules.json')
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, separators=(',', ':'))
    print('wrote', path, len(out), 'models', os.path.getsize(path), 'bytes')

if __name__ == '__main__':
    main()

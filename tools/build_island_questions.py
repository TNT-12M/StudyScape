#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
化学小岛题库扩充与校验（第 17 轮）

用途：
  1. 幂等把 NEW_QUESTIONS 增补进 vue-naive-admin/src/views/user/games/chemistry-island.vue
     的 NODE_QUESTIONS 本地题池（18 关 × 每关 +8 题）。
  2. 从 NODE_QUESTIONS 全量生成 data/seed/island-questions/chem-island.json，
     格式与 tools/bulk_import.py 兼容，可在生产机直接：
         python3 tools/bulk_import.py --src data/seed/island-questions --apply
     导入到线上 questions.db，真正扩充服务端取题池。
     解析末尾附「【站点名】」考点标签，便于 gameIslandPickQuestions 的站点关键词命中。
  3. 校验：18 关齐全、题干全局唯一、选项 2–6 项、answer 下标合法、解析非空、
     种子与本地题池逐题一致、correct_answer 与 answer 下标一致。

用法：
  python3 tools/build_island_questions.py            # 增补 + 生成种子 + 校验
  python3 tools/build_island_questions.py --check    # 只校验（不写文件）
"""
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VUE = os.path.join(ROOT, 'vue-naive-admin', 'src', 'views', 'user', 'games', 'chemistry-island.vue')
SEED_DIR = os.path.join(ROOT, 'data', 'seed', 'island-questions')
SEED_FILE = os.path.join(SEED_DIR, 'chem-island.json')
GENERATED_FILE = os.path.join(SEED_DIR, 'chem-island-generated.json')

NODES = {
    'element_forest': '元素森林',
    'periodic_lighthouse': '周期表灯塔',
    'reaction_canyon': '反应峡谷',
    'lab_dock': '实验码头',
    'mole_beach': '摩尔海滩',
    'atom_peak': '原子山峰',
}

# 每题：{ content, options, answer, explanation }
NEW_QUESTIONS = {
    'element_forest:1': [
        {'content': '下列元素符号表示铝的是？', 'options': ['Al', 'Ar', 'Ag', 'Au'], 'answer': 0, 'explanation': 'Al 是铝，Ar 是氩，Ag 是银，Au 是金。'},
        {'content': '化学式 CO₂ 读作？', 'options': ['二氧化碳', '一氧化碳', '氧气', '碳酸钙'], 'answer': 0, 'explanation': 'CO₂ 由一个碳原子和两个氧原子构成，读作二氧化碳；CO 才是一氧化碳。'},
        {'content': '下列物质中属于混合物的是？', 'options': ['蒸馏水', '食醋', '氧气', '氯化钠'], 'answer': 1, 'explanation': '食醋含醋酸、水等多种物质，属于混合物；其余均由一种物质组成。'},
        {'content': '硫的元素符号是？', 'options': ['S', 'Si', 'Sn', 'Sb'], 'answer': 0, 'explanation': 'S 是硫；Si 是硅，Sn 是锡，Sb 是锑。'},
        {'content': '人体中含量最多的元素是？', 'options': ['氧', '碳', '氢', '氮'], 'answer': 0, 'explanation': '人体质量约 65% 为氧元素，主要来自水与有机物。'},
        {'content': '下列符号表示氯元素的是？', 'options': ['Cl', 'CL', 'Cl₂', 'cL'], 'answer': 0, 'explanation': '元素符号首个字母大写、第二个小写，氯元素写作 Cl；Cl₂ 表示一个氯分子。'},
        {'content': '液态氧属于？', 'options': ['单质', '氧化物', '混合物', '化合物'], 'answer': 0, 'explanation': '液态氧只是氧气降温液化，仍由氧元素一种元素组成，属于单质。'},
        {'content': '下列物质中属于化合物的是？', 'options': ['氧气', '二氧化碳', '空气', '铁粉'], 'answer': 1, 'explanation': '二氧化碳由碳、氧两种元素组成，是化合物；氧气与铁粉是单质，空气是混合物。'},
    ],
    'element_forest:2': [
        {'content': '水（H₂O）中氧元素的化合价是？', 'options': ['-2', '-1', '+1', '+2'], 'answer': 0, 'explanation': '氢显 +1 价，化合物化合价代数和为 0，故氧显 -2 价。'},
        {'content': '下列化学式书写正确的是？', 'options': ['NaCl', 'Na₂Cl', 'NaCl₂', 'Na₃Cl'], 'answer': 0, 'explanation': '钠 +1 价、氯 -1 价，按 1:1 结合写作 NaCl。'},
        {'content': '已知铁显 +3 价、氧显 -2 价，氧化铁的化学式为？', 'options': ['Fe₂O₃', 'FeO', 'Fe₃O₂', 'FeO₂'], 'answer': 0, 'explanation': 'Fe³⁺ 与 O²⁻ 按 2:3 结合使化合价代数和为 0，得 Fe₂O₃。'},
        {'content': '下列物质既是纯净物又是化合物的是？', 'options': ['液态氧', '蒸馏水', '食盐水', '空气'], 'answer': 1, 'explanation': '蒸馏水是纯净的 H₂O，由两种元素组成；液态氧是单质，食盐水与空气是混合物。'},
        {'content': '过氧化氢（H₂O₂）中氧元素的化合价是？', 'options': ['-1', '-2', '+1', '0'], 'answer': 0, 'explanation': '过氧化物中氢为 +1 价，故氧为 -1 价，不同于普通氧化物的 -2 价。'},
        {'content': '下列元素中属于非金属元素的是？', 'options': ['汞', '溴', '钙', '铝'], 'answer': 1, 'explanation': '溴（Br）是非金属，也是常温下唯一呈液态的非金属单质；汞、钙、铝均为金属。'},
        {'content': '符号「3Fe」表示的含义是？', 'options': ['3 个铁原子', '3 个铁元素', '3 个铁分子', '铁的相对原子质量为 3'], 'answer': 0, 'explanation': '元素符号前的数字表示原子个数，元素只论种类不论个数。'},
        {'content': '高锰酸钾（KMnO₄）中锰元素的化合价是？', 'options': ['+7', '+6', '+4', '+2'], 'answer': 0, 'explanation': 'K 为 +1、O 为 -2，设 Mn 为 x：+1 + x + 4×(-2) = 0，得 x = +7。'},
    ],
    'element_forest:3': [
        {'content': '下列物质中，属于氧化物且不含金属元素的是？', 'options': ['CO₂', 'CaO', 'NaCl', 'H₂SO₄'], 'answer': 0, 'explanation': 'CO₂ 由碳、氧两种元素组成，是非金属氧化物；CaO 含金属，NaCl 不含氧，H₂SO₄ 含三种元素。'},
        {'content': '某元素 R 的氯化物化学式为 RCl₃，则 R 的化合价为？', 'options': ['+3', '-3', '+1', '+2'], 'answer': 0, 'explanation': '氯在氯化物中显 -1 价，3 个 Cl 共 -3，故 R 显 +3 价。'},
        {'content': '下列各组物质中，前者为单质、后者为氧化物的是？', 'options': ['O₂ 与 H₂O', 'CO 与 CO₂', 'H₂O 与 O₂', 'NaCl 与 CaO'], 'answer': 0, 'explanation': 'O₂ 是单质、H₂O 是氧化物；CO 也是氧化物，NaCl 是盐。'},
        {'content': '已知 X 显 +2 价、Y 显 -1 价，X 与 Y 形成化合物的化学式是？', 'options': ['XY₂', 'X₂Y', 'XY', 'XY₃'], 'answer': 0, 'explanation': '(+2) + 2×(-1) = 0，故化学式为 XY₂。'},
        {'content': '下列含硫物质中，硫元素化合价最高的是？', 'options': ['H₂SO₄', 'SO₂', 'H₂S', 'S'], 'answer': 0, 'explanation': 'H₂SO₄ 中 S 为 +6，SO₂ 中为 +4，H₂S 中为 -2，单质 S 中为 0，最高是 +6。'},
        {'content': 'Fe₂O₃ 与 Fe₃O₄ 中，氧元素质量分数更高的是？', 'options': ['Fe₂O₃', 'Fe₃O₄', '两者相等', '无法判断'], 'answer': 0, 'explanation': 'Fe₂O₃ 中氧占 48/160 = 30%，Fe₃O₄ 中占 64/232 ≈ 27.6%，故 Fe₂O₃ 更高。'},
        {'content': '下列物质中，由同一种分子构成的是？', 'options': ['纯净的水', '空气', '食盐水', '石灰石'], 'answer': 0, 'explanation': '纯净的水只含 H₂O 分子；其余均由多种物质混合而成。'},
        {'content': '某金属氧化物化学式为 MO，氧元素质量分数为 20%，则 M 的相对原子质量为？', 'options': ['64', '40', '56', '24'], 'answer': 0, 'explanation': '16/(M+16) = 20% → M = 64（对应铜，CuO）。'},
    ],
    'periodic_lighthouse:1': [
        {'content': '碳元素的元素符号是？', 'options': ['C', 'Ca', 'Cl', 'Cu'], 'answer': 0, 'explanation': 'C 是碳；Ca 钙、Cl 氯、Cu 铜。'},
        {'content': '元素周期表中原子序数为 8 的元素是？', 'options': ['氧', '氮', '氟', '碳'], 'answer': 0, 'explanation': '氧的原子序数为 8；氮为 7、氟为 9、碳为 6。'},
        {'content': '钠的元素符号是？', 'options': ['Na', 'Ne', 'N', 'Ni'], 'answer': 0, 'explanation': 'Na 来自拉丁文 Natrium，是钠；Ne 氖、N 氮、Ni 镍。'},
        {'content': '原子序数为 1 的元素是？', 'options': ['氢', '氦', '锂', '氧'], 'answer': 0, 'explanation': '氢原子核内只有 1 个质子，原子序数为 1，排在周期表第一位。'},
        {'content': '元素周期表第一列（除氢外）的元素大多是？', 'options': ['金属元素', '非金属元素', '稀有气体', '人工合成元素'], 'answer': 0, 'explanation': '第一主族除氢外为碱金属，都是活泼金属元素。'},
        {'content': '核外电子带什么电荷？', 'options': ['负电', '正电', '不带电', '随元素种类改变'], 'answer': 0, 'explanation': '电子带负电，质子带正电，中子不带电。'},
        {'content': '元素周期表中同一族元素从上到下，电子层数怎样变化？', 'options': ['逐渐增多', '逐渐减少', '保持不变', '先增多后减少'], 'answer': 0, 'explanation': '同族元素最外层电子数相同，每往下一周期就多一个电子层。'},
        {'content': '氯元素的原子序数是？', 'options': ['17', '16', '18', '35'], 'answer': 0, 'explanation': '氯原子核内有 17 个质子，原子序数为 17；35 近似其相对原子质量。'},
    ],
    'periodic_lighthouse:2': [
        {'content': '某原子质子数为 11、中子数为 12，则其质量数为？', 'options': ['23', '11', '12', '22'], 'answer': 0, 'explanation': '质量数 = 质子数 + 中子数 = 11 + 12 = 23。'},
        {'content': '镁原子的核外电子排布为 2、8、2，其最外层电子数是？', 'options': ['2', '8', '10', '12'], 'answer': 0, 'explanation': '排布中最外侧一层的数字为 2，故最外层有 2 个电子。'},
        {'content': '主族元素的最外层电子数一般等于？', 'options': ['主族序数', '周期数', '中子数', '质量数'], 'answer': 0, 'explanation': '主族元素中，主族序数 = 最外层电子数，周期数 = 电子层数。'},
        {'content': '氯原子（原子序数 17）的核外电子排布是？', 'options': ['2、8、7', '2、8、8', '2、7、8', '2、8、6'], 'answer': 0, 'explanation': '17 个电子按 2、8、7 分层排布，最外层 7 个电子。'},
        {'content': '同周期元素从左到右，原子半径一般怎样变化？', 'options': ['逐渐减小', '逐渐增大', '保持不变', '先增大后减小'], 'answer': 0, 'explanation': '电子层数相同而核电荷数增大，原子核对电子吸引增强，半径逐渐减小（稀有气体除外）。'},
        {'content': '下列元素中位于元素周期表第三周期的是？', 'options': ['铝', '碳', '氢', '氦'], 'answer': 0, 'explanation': '铝原子核外有 3 个电子层（2、8、3），位于第三周期。'},
        {'content': '原子核外第一电子层最多可容纳的电子数是？', 'options': ['2', '8', '18', '32'], 'answer': 0, 'explanation': '各电子层最多容纳 2n² 个电子，第一层（n=1）最多 2 个。'},
        {'content': '元素的化学性质主要取决于原子的？', 'options': ['最外层电子数', '中子数', '原子核体积', '相对原子质量'], 'answer': 0, 'explanation': '化学反应主要涉及最外层电子的得失或共用，故最外层电子数决定化学性质。'},
    ],
    'periodic_lighthouse:3': [
        {'content': '同主族元素从上到下，金属性一般怎样变化？', 'options': ['逐渐增强', '逐渐减弱', '保持不变', '先增强后减弱'], 'answer': 0, 'explanation': '电子层数增加、原子半径增大，最外层电子更易失去，金属性逐渐增强。'},
        {'content': '氧（原子序数 8）和硫（原子序数 16）位于同一主族，依据是？', 'options': ['最外层电子数相同', '电子层数相同', '质子数相同', '中子数相同'], 'answer': 0, 'explanation': '氧为 2、6，硫为 2、8、6，最外层均为 6 个电子，同属第 ⅥA 族。'},
        {'content': '某元素原子最外层有 7 个电子，它在化学反应中容易？', 'options': ['得到 1 个电子', '失去 1 个电子', '失去 7 个电子', '不参与任何反应'], 'answer': 0, 'explanation': '最外层 7 电子只需得 1 个电子即可达到 8 电子稳定结构，表现出较强非金属性。'},
        {'content': '镁（原子序数 12）与钙（原子序数 20）同主族，镁的原子半径？', 'options': ['小于钙', '大于钙', '等于钙', '无法比较'], 'answer': 0, 'explanation': '同主族自上而下电子层数增加，半径增大，故镁的原子半径小于钙。'},
        {'content': '下列关于元素周期律的说法正确的是？', 'options': ['元素性质随原子序数递增呈周期性变化', '相对原子质量越大金属性越强', '同周期从左到右金属性增强', '同主族从上到下非金属性增强'], 'answer': 0, 'explanation': '元素周期律指元素性质随原子序数递增呈现周期性变化；同周期金属性减弱、同主族非金属性减弱。'},
        {'content': '某阳离子 X²⁺ 核外有 10 个电子，则 X 的原子序数为？', 'options': ['12', '10', '8', '14'], 'answer': 0, 'explanation': 'X²⁺ 失去 2 个电子后剩 10 个，故中性原子有 12 个电子、12 个质子，原子序数 12（镁）。'},
        {'content': '最外层电子数相同的两种主族元素，其化学性质通常？', 'options': ['相似', '完全相同', '一定相反', '毫无关系'], 'answer': 0, 'explanation': '最外层电子数相同使成键方式相似，故化学性质相似，但因电子层数不同不会完全相同。'},
        {'content': '下列微粒中，质子数与核外电子数一定相等的是？', 'options': ['中性原子', '阳离子', '阴离子', '所有离子'], 'answer': 0, 'explanation': '中性原子不显电性，质子数等于电子数；阳离子电子少于质子，阴离子相反。'},
    ],
    'reaction_canyon:1': [
        {'content': '镁条在空气中燃烧的主要现象是？', 'options': ['发出耀眼白光，生成白色固体', '发出明亮蓝紫色火焰', '生成黑色固体并放热', '只冒白烟不发亮'], 'answer': 0, 'explanation': '镁燃烧发出耀眼白光，生成白色氧化镁固体，常用于照明弹。'},
        {'content': '铁丝在氧气中剧烈燃烧的产物是？', 'options': ['Fe₃O₄', 'Fe₂O₃', 'FeO', 'Fe(OH)₃'], 'answer': 0, 'explanation': '铁在氧气中剧烈燃烧、火星四射，生成黑色四氧化三铁 Fe₃O₄。'},
        {'content': '下列变化属于化学变化的是？', 'options': ['冰雪融化', '纸张燃烧', '酒精挥发', '玻璃破碎'], 'answer': 1, 'explanation': '纸张燃烧生成二氧化碳和水等新物质，属于化学变化；其余只是状态或形状改变。'},
        {'content': '化学方程式 2H₂ + O₂ → 2H₂O 中的反应物是？', 'options': ['氢气和氧气', '水', '氢气', '氧气和水'], 'answer': 0, 'explanation': '箭头左侧为反应物（H₂、O₂），右侧为生成物（H₂O）。'},
        {'content': '燃烧必备的三个条件不包括？', 'options': ['可燃物', '氧气（助燃物）', '温度达到着火点', '必须加入催化剂'], 'answer': 3, 'explanation': '燃烧三要素为可燃物、与氧气接触、温度达到着火点，并非都需要催化剂。'},
        {'content': '蜡烛燃烧后质量变小，主要原因是？', 'options': ['生成的气体逸散到空气中', '违反了质量守恒定律', '蜡烛分子凭空消失', '氧气全部被消耗'], 'answer': 0, 'explanation': '蜡烛与空气中氧气反应生成的 CO₂ 和水蒸气散入空气，把参与反应的气体一并计入仍守恒。'},
        {'content': '硫在氧气中燃烧发出什么颜色的火焰？', 'options': ['明亮的蓝紫色火焰', '耀眼的白光', '暗红色火焰', '绿色火焰'], 'answer': 0, 'explanation': '硫在空气中是淡蓝色火焰，在氧气中更剧烈，发出明亮的蓝紫色火焰并生成 SO₂。'},
        {'content': '下列反应中，生成物只有一种的是？', 'options': ['2H₂ + O₂ → 2H₂O', '2KClO₃ → 2KCl + 3O₂', 'Zn + H₂SO₄ → ZnSO₄ + H₂', 'CaCO₃ + 2HCl → CaCl₂ + H₂O + CO₂'], 'answer': 0, 'explanation': '化合反应「多变一」，只有氢气燃烧生成水一种产物；其余均生成两种及以上产物。'},
    ],
    'reaction_canyon:2': [
        {'content': '配平化学方程式：__Fe + __O₂ → __Fe₃O₄，系数依次是？', 'options': ['3、2、1', '2、3、1', '1、2、3', '3、1、2'], 'answer': 0, 'explanation': '按氧原子守恒取 2O₂ 与 1Fe₃O₄，再配铁得 3Fe：3Fe + 2O₂ → Fe₃O₄。'},
        {'content': '根据质量守恒定律，化学反应前后一定不变的是？', 'options': ['原子种类与原子数目', '分子种类', '物质种类', '分子数目'], 'answer': 0, 'explanation': '化学反应的本质是原子重新组合，原子种类、数目、质量均不变；分子种类一定改变。'},
        {'content': '实验室加热高锰酸钾制取氧气，该反应属于？', 'options': ['分解反应', '化合反应', '置换反应', '复分解反应'], 'answer': 0, 'explanation': '2KMnO₄ → K₂MnO₄ + MnO₂ + O₂，一种反应物生成多种产物，是分解反应。'},
        {'content': '下列化学方程式书写完全正确的是？', 'options': ['2Mg + O₂ →点燃 2MgO', 'Mg + O₂ → MgO', '2H₂O → 2H₂ + O₂', 'C + O₂ → CO'], 'answer': 0, 'explanation': '只有 2Mg + O₂ →点燃 2MgO 同时配平且注明条件；其余未配平、缺条件或产物不合理。'},
        {'content': 'Fe + CuSO₄ → FeSO₄ + Cu 属于哪种基本反应类型？', 'options': ['置换反应', '化合反应', '分解反应', '复分解反应'], 'answer': 0, 'explanation': '单质铁与化合物硫酸铜反应生成另一种单质铜和另一种化合物，是置换反应。'},
        {'content': '10 g A 与 8 g B 恰好完全反应生成 6 g C，则同时生成 D 的质量为？', 'options': ['12 g', '14 g', '8 g', '18 g'], 'answer': 0, 'explanation': '由质量守恒：m(D) = 10 + 8 − 6 = 12 g。'},
        {'content': '下列反应中属于氧化反应但不属于化合反应的是？', 'options': ['CH₄ + 2O₂ → CO₂ + 2H₂O', 'C + O₂ → CO₂', '2Mg + O₂ → 2MgO', '2H₂ + O₂ → 2H₂O'], 'answer': 0, 'explanation': '甲烷燃烧是与氧发生的氧化反应，但生成两种产物，故不是化合反应；其余三例均为化合反应。'},
        {'content': '催化剂在化学反应前后的变化是？', 'options': ['质量和化学性质均不变', '质量增加', '化学性质改变', '一定加快反应速率'], 'answer': 0, 'explanation': '催化剂只改变反应速率（可加快也可减慢），自身质量和化学性质反应前后不变。'},
    ],
    'reaction_canyon:3': [
        {'content': '配平：__Al + __HCl → __AlCl₃ + __H₂，系数依次是？', 'options': ['2、6、2、3', '1、3、1、3', '2、3、2、3', '1、6、1、3'], 'answer': 0, 'explanation': '2Al + 6HCl → 2AlCl₃ + 3H₂，氢、氯、铝各原子均守恒。'},
        {'content': '12 g 碳完全燃烧生成 CO₂，需要氧气的质量为？', 'options': ['32 g', '16 g', '44 g', '24 g'], 'answer': 0, 'explanation': 'C + O₂ → CO₂，12 g 碳为 1 mol，需 1 mol O₂ 即 32 g。'},
        {'content': '某物质 X 在氧气中完全燃烧只生成 CO₂ 和 H₂O，则 X 中一定含有的元素是？', 'options': ['碳和氢', '碳、氢、氧', '只有碳', '只有氢'], 'answer': 0, 'explanation': '根据元素守恒，碳、氢必来自 X；生成物中的氧可能全部来自氧气，故 X 不一定含氧。'},
        {'content': '氧化还原反应的本质是？', 'options': ['电子的转移（得失或偏移）', '一定有氧气参加', '一定有单质生成', '一定生成氧化物'], 'answer': 0, 'explanation': '电子转移导致元素化合价升降，是氧化还原反应的本质，与是否有氧参加无关。'},
        {'content': '反应 2KClO₃ → 2KCl + 3O₂ 中，被还原的元素是？', 'options': ['氯', '氧', '钾', '没有元素被还原'], 'answer': 0, 'explanation': '氯由 +5 降到 -1（得电子被还原），氧由 -2 升到 0（被氧化），钾始终为 +1。'},
        {'content': '5.6 g 铁粉与足量稀盐酸反应，生成氢气的质量为？', 'options': ['0.2 g', '0.1 g', '0.4 g', '5.6 g'], 'answer': 0, 'explanation': 'Fe + 2HCl → FeCl₂ + H₂，56 g 铁生成 2 g 氢气，5.6 g 铁生成 0.2 g。'},
        {'content': '复分解反应能够发生的条件之一是生成物中有？', 'options': ['沉淀、气体或水', '单质', '电子转移', '催化剂'], 'answer': 0, 'explanation': '离子结合生成难溶物、气体或难电离的水，使溶液中离子浓度降低，反应才能进行。'},
        {'content': '四种基本反应类型中，一定属于氧化还原反应的是？', 'options': ['置换反应', '复分解反应', '分解反应', '化合反应'], 'answer': 0, 'explanation': '置换反应必有单质参加与生成，元素化合价必然改变；复分解反应一定不是氧化还原反应。'},
    ],
    'lab_dock:1': [
        {'content': '取用少量液体常用的仪器是？', 'options': ['胶头滴管', '量筒', '托盘天平', '坩埚'], 'answer': 0, 'explanation': '胶头滴管用于逐滴滴加少量液体；量筒量取一定体积，托盘天平称质量，坩埚灼烧固体。'},
        {'content': '点燃酒精灯的正确操作是？', 'options': ['用火柴点燃', '用燃着的酒精灯对点', '向燃着的灯内添加酒精', '用嘴吹灭'], 'answer': 0, 'explanation': '严禁用燃着的酒精灯引燃另一盏或向燃着的灯内添酒精，熄灭须用灯帽盖灭。'},
        {'content': '量取约 10 mL 液体，应选用的量筒规格是？', 'options': ['10 mL', '50 mL', '100 mL', '500 mL'], 'answer': 0, 'explanation': '选与所量体积最接近的量筒可减小误差，量 10 mL 应用 10 mL 量筒。'},
        {'content': '过滤操作中不需要用到的仪器是？', 'options': ['酒精灯', '漏斗', '玻璃棒', '烧杯'], 'answer': 0, 'explanation': '过滤需要铁架台、漏斗、烧杯、玻璃棒与滤纸，无需加热，故不用酒精灯。'},
        {'content': '给试管中的固体加热时，试管口应略向下倾斜，原因是？', 'options': ['防止冷凝水倒流使试管炸裂', '便于观察颜色变化', '使药品受热更均匀', '防止药品挥发'], 'answer': 0, 'explanation': '固体中残留水分或反应生成的水蒸气会在管口冷凝，管口略低可避免冷凝水回流到灼热处引起炸裂。'},
        {'content': '固体药品通常保存在哪种试剂瓶中？', 'options': ['广口瓶', '细口瓶', '滴瓶', '集气瓶'], 'answer': 0, 'explanation': '广口瓶瓶口大便于用药匙取固体；液体药品多存于细口瓶。'},
        {'content': '给试管中的液体加热时，液体体积一般不超过试管容积的？', 'options': ['1/3', '1/2', '2/3', '3/4'], 'answer': 0, 'explanation': '不超过 1/3 可防止沸腾时液体冲出伤人，管口也不得朝向自己或他人。'},
        {'content': '除去 CO₂ 中混有的少量 HCl 气体，宜将混合气通过？', 'options': ['饱和 NaHCO₃ 溶液', 'NaOH 溶液', '浓硫酸', '澄清石灰水'], 'answer': 0, 'explanation': '饱和 NaHCO₃ 能吸收 HCl 且几乎不吸收 CO₂；NaOH 与石灰水会连 CO₂ 一起吸收，浓硫酸只干燥。'},
    ],
    'lab_dock:2': [
        {'content': '过滤操作「二低」指的是？', 'options': ['滤纸边缘低于漏斗边缘、液面低于滤纸边缘', '液面低于漏斗边缘、滤纸低于烧杯口', '烧杯口低于漏斗、玻璃棒低于滤纸', '滤纸低于液面、漏斗低于烧杯'], 'answer': 0, 'explanation': '「二低」防止液体从滤纸与漏斗之间或滤纸上方直接流下，保证过滤效果。'},
        {'content': '蒸发结晶时用玻璃棒不断搅拌的主要目的是？', 'options': ['防止局部过热造成液滴飞溅', '增大溶质的溶解度', '使溶液变浑浊', '降低液体沸点'], 'answer': 0, 'explanation': '搅拌使受热均匀，避免局部过热导致液滴飞溅；接近蒸干时应利用余热蒸干。'},
        {'content': '配制一定溶质质量分数溶液时，称量固体溶质使用？', 'options': ['托盘天平', '量筒', '胶头滴管', '温度计'], 'answer': 0, 'explanation': '固体质量用天平称量，液体体积用量筒量取，胶头滴管用于定容或滴加。'},
        {'content': '从海水中获取淡水最常用的方法是？', 'options': ['蒸馏', '过滤', '蒸发结晶', '沉淀'], 'answer': 0, 'explanation': '蒸馏通过汽化再冷凝把水与溶解的盐分离，是海水淡化的经典方法；过滤无法除去溶解盐。'},
        {'content': '涉及气体的实验，检查装置气密性应在什么时机进行？', 'options': ['装入药品之前', '装入药品之后', '开始加热之后', '收集满气体之后'], 'answer': 0, 'explanation': '先查气密性再装药品，可避免漏气造成药品浪费或实验失败。'},
        {'content': '用排水法收集气体，要求该气体具有的性质是？', 'options': ['不易溶于水且不与水反应', '密度一定比空气大', '易溶于水', '一定没有颜色'], 'answer': 0, 'explanation': '排水法适用于难溶或不易溶于水、且不与水反应的气体，如 O₂、H₂、CH₄。'},
        {'content': '除去 NaCl 溶液中混有的少量 Na₂CO₃，可加入适量的？', 'options': ['稀盐酸', '浓硫酸', '澄清石灰水', '氯化钡溶液'], 'answer': 0, 'explanation': 'Na₂CO₃ + 2HCl → 2NaCl + H₂O + CO₂↑，只生成原溶质与气体、水，不引入新杂质。'},
        {'content': '用量筒量取液体时，若俯视读数，所得读数与真实体积相比？', 'options': ['读数偏大', '读数偏小', '完全相等', '无法确定'], 'answer': 0, 'explanation': '量筒刻度自下而上增大，俯视时视线偏高，读数比实际体积偏大（仰视则偏小）。'},
    ],
    'lab_dock:3': [
        {'content': '配制 100 g 溶质质量分数为 10% 的 NaCl 溶液，需称取 NaCl 固体？', 'options': ['10 g', '90 g', '100 g', '11.1 g'], 'answer': 0, 'explanation': 'm(溶质) = m(溶液) × 质量分数 = 100 g × 10% = 10 g，水为 90 g。'},
        {'content': '粗盐提纯的正确操作顺序是？', 'options': ['溶解→过滤→蒸发→计算产率', '过滤→溶解→蒸发→计算产率', '溶解→蒸发→过滤→计算产率', '蒸发→溶解→过滤→计算产率'], 'answer': 0, 'explanation': '先溶解使可溶盐进入溶液，再过滤除不溶杂质，最后蒸发结晶得到精盐并计算产率。'},
        {'content': '用 pH 试纸测定溶液酸碱度的正确操作是？', 'options': ['用玻璃棒蘸取待测液滴在干燥试纸上', '把试纸直接浸入待测液中', '先用水润湿试纸再蘸取', '把试纸放在酒精灯上烘干后再测'], 'answer': 0, 'explanation': '直接浸入会污染试剂，预先润湿会稀释溶液导致 pH 偏差，应蘸取滴在干燥试纸上比色。'},
        {'content': '检验某气体是否为 CO₂，应选用？', 'options': ['澄清石灰水', '带火星的木条', '燃着的木条', '干燥的蓝色石蕊试纸'], 'answer': 0, 'explanation': 'CO₂ 能使澄清石灰水变浑浊（生成 CaCO₃ 沉淀）；燃着木条熄灭不够专一，可能是 N₂ 等。'},
        {'content': '从 KCl 溶液中获得 KCl 晶体，最适宜的方法是？', 'options': ['蒸发结晶', '冷却热饱和溶液', '蒸馏后弃去残液', '加入沉淀剂'], 'answer': 0, 'explanation': 'KCl 溶解度受温度影响较小，适合蒸发结晶；溶解度随温度变化大的物质才常用降温结晶。'},
        {'content': '除去 CO 中混有的少量 CO₂，应将气体通过？', 'options': ['足量 NaOH 溶液', '灼热的 CuO', '浓硫酸', '灼热的炭粉后直接收集'], 'answer': 0, 'explanation': 'CO₂ + 2NaOH → Na₂CO₃ + H₂O 被吸收而 CO 不反应；灼热 CuO 反而会消耗 CO。'},
        {'content': '分液漏斗主要用于分离？', 'options': ['互不相溶的两种液体', '固体与液体的混合物', '彼此互溶的两种液体', '气体与液体的混合物'], 'answer': 0, 'explanation': '分液适用于静置后分层的互不相溶液体（如油和水）；互溶液体需用蒸馏分离。'},
        {'content': '酸碱中和滴定中，洗净的滴定管在装标准液前还必须？', 'options': ['用待装标准液润洗 2～3 次', '再用蒸馏水冲洗一次即可', '放入烘箱烘干', '用待测液润洗'], 'answer': 0, 'explanation': '管内残留蒸馏水会稀释标准液，须用待装液润洗；锥形瓶则不可用待测液润洗。'},
    ],
    'mole_beach:1': [
        {'content': '物质的量的基本单位（中文名称）是？', 'options': ['摩尔', '千克', '升', '个'], 'answer': 0, 'explanation': '物质的量是七个基本物理量之一，单位为摩尔（mol）。'},
        {'content': '1 mol 任何粒子所含的粒子数约为？', 'options': ['6.02×10²³', '3.14×10²³', '6.02×10²⁴', '1×10²³'], 'answer': 0, 'explanation': '1 mol 粒子数即阿伏伽德罗常数，约为 6.02×10²³。'},
        {'content': '水的摩尔质量是？', 'options': ['18 g/mol', '18 g', '2 g/mol', '36 g/mol'], 'answer': 0, 'explanation': 'H₂O 相对分子质量为 2×1 + 16 = 18，摩尔质量数值相同、单位为 g/mol。'},
        {'content': '1 mol O₂ 的质量是？', 'options': ['32 g', '16 g', '32 g/mol', '22.4 g'], 'answer': 0, 'explanation': 'O₂ 摩尔质量为 32 g/mol，故 1 mol O₂ 质量为 32 g；g/mol 是摩尔质量单位而非质量。'},
        {'content': '氧气（O₂）的摩尔质量是？', 'options': ['32 g/mol', '16 g/mol', '32 g', '22.4 L/mol'], 'answer': 0, 'explanation': 'O₂ 由两个氧原子组成，摩尔质量 = 2×16 = 32 g/mol；22.4 L/mol 是标况气体摩尔体积。'},
        {'content': '0.5 mol H₂O 中含水分子的物质的量为？', 'options': ['0.5 mol', '1 mol', '2 mol', '18 mol'], 'answer': 0, 'explanation': '物质的量直接以 mol 计，0.5 mol 水就含 0.5 mol 水分子。'},
        {'content': '阿伏伽德罗常数通常用哪个符号表示？', 'options': ['N_A', 'M', 'V_m', 'c'], 'answer': 0, 'explanation': 'N_A 表示阿伏伽德罗常数，M 为摩尔质量，V_m 为气体摩尔体积，c 为物质的量浓度。'},
        {'content': '物质的量浓度常用的单位是？', 'options': ['mol/L', 'g/mL', 'L/mol', 'g/mol'], 'answer': 0, 'explanation': 'c = n/V，常用单位 mol/L；g/mL 是密度，L/mol 是气体摩尔体积，g/mol 是摩尔质量。'},
    ],
    'mole_beach:2': [
        {'content': '22.4 L/mol 表示的含义是？', 'options': ['标准状况下 1 mol 气体的体积', '任意状况下 1 mol 气体的体积', '1 mol 液体的体积', '1 g 气体的体积'], 'answer': 0, 'explanation': '22.4 L/mol 是标准状况（0 ℃、101 kPa）下的气体摩尔体积，只适用于气体。'},
        {'content': '标准状况下，2 mol CO₂ 的体积约为？', 'options': ['44.8 L', '22.4 L', '11.2 L', '67.2 L'], 'answer': 0, 'explanation': 'V = n × V_m = 2 mol × 22.4 L/mol = 44.8 L。'},
        {'content': '18 g 水的物质的量是？', 'options': ['1 mol', '2 mol', '0.5 mol', '18 mol'], 'answer': 0, 'explanation': '水的摩尔质量为 18 g/mol，n = m/M = 18/18 = 1 mol。'},
        {'content': '200 mL 0.5 mol/L 的 NaCl 溶液中含 NaCl 的物质的量为？', 'options': ['0.1 mol', '0.5 mol', '0.2 mol', '1 mol'], 'answer': 0, 'explanation': '200 mL = 0.2 L，n = cV = 0.5 × 0.2 = 0.1 mol。'},
        {'content': '同温同压下，相同物质的量的不同气体具有相同的？', 'options': ['体积', '质量', '密度', '分子大小'], 'answer': 0, 'explanation': '阿伏伽德罗定律：同温同压下，相同物质的量的任何气体占有相同体积。'},
        {'content': '64 g SO₂ 的物质的量是？', 'options': ['1 mol', '0.5 mol', '2 mol', '64 mol'], 'answer': 0, 'explanation': 'M(SO₂) = 32 + 2×16 = 64 g/mol，n = 64/64 = 1 mol。'},
        {'content': '配制 100 mL 0.1 mol/L NaOH 溶液，需 NaOH 固体？', 'options': ['0.4 g', '4 g', '0.1 g', '40 g'], 'answer': 0, 'explanation': 'n = 0.1 L × 0.1 mol/L = 0.01 mol，m = 0.01 × 40 = 0.4 g。'},
        {'content': '标准状况下 11.2 L H₂ 的物质的量是？', 'options': ['0.5 mol', '1 mol', '2 mol', '0.25 mol'], 'answer': 0, 'explanation': 'n = V/V_m = 11.2 / 22.4 = 0.5 mol。'},
    ],
    'mole_beach:3': [
        {'content': '标准状况下，16 g CH₄ 所占的体积约为？', 'options': ['22.4 L', '11.2 L', '44.8 L', '5.6 L'], 'answer': 0, 'explanation': 'M(CH₄) = 16 g/mol，16 g 即 1 mol，标况下约 22.4 L。'},
        {'content': '等质量的 O₂ 和 O₃ 中，所含氧原子个数之比为？', 'options': ['1:1', '3:2', '2:3', '1:2'], 'answer': 0, 'explanation': '两者都只由氧元素组成，等质量即含等质量氧原子，氧原子个数必然 1:1。'},
        {'content': '将 100 mL 1 mol/L 的盐酸加水稀释到 200 mL，稀释后浓度为？', 'options': ['0.5 mol/L', '2 mol/L', '1 mol/L', '0.25 mol/L'], 'answer': 0, 'explanation': '稀释前后溶质物质的量不变：c₂ = c₁V₁/V₂ = 1×100/200 = 0.5 mol/L。'},
        {'content': '标准状况下某气体的密度为 1.25 g/L，其摩尔质量约为？', 'options': ['28 g/mol', '32 g/mol', '44 g/mol', '16 g/mol'], 'answer': 0, 'explanation': 'M = ρ × V_m = 1.25 g/L × 22.4 L/mol = 28 g/mol（如 N₂ 或 CO）。'},
        {'content': '0.1 mol H₂SO₄ 中含氧原子的物质的量为？', 'options': ['0.4 mol', '0.2 mol', '0.1 mol', '0.8 mol'], 'answer': 0, 'explanation': '每个 H₂SO₄ 分子含 4 个氧原子，0.1 × 4 = 0.4 mol 氧原子。'},
        {'content': '同温同压下，等体积的 H₂ 和 O₂ 的质量之比为？', 'options': ['1:16', '1:8', '2:1', '1:2'], 'answer': 0, 'explanation': '同温同压等体积即等物质的量，质量比等于摩尔质量比 2:32 = 1:16。'},
        {'content': '某溶液中 c(Na⁺) = 0.2 mol/L，则 500 mL 该溶液含 Na⁺？', 'options': ['0.1 mol', '0.2 mol', '0.5 mol', '1 mol'], 'answer': 0, 'explanation': 'n = cV = 0.2 mol/L × 0.5 L = 0.1 mol。'},
        {'content': '「标况下 1 mol 气体体积约 22.4 L」成立的前提是？', 'options': ['对象为气体（可为混合气）、且处于标准状况', '仅限纯净的单质气体', '在任何温度和压强下都成立', '仅限液体和固体'], 'answer': 0, 'explanation': '气体摩尔体积只与温度、压强有关，与气体种类无关，混合气体同样适用（标准状况 0 ℃、101 kPa）。'},
    ],
    'atom_peak:1': [
        {'content': '构成原子核的粒子通常是？', 'options': ['质子和中子', '质子和电子', '中子和电子', '只有质子'], 'answer': 0, 'explanation': '原子核由质子和中子构成（普通氢原子核只有质子），电子在核外运动。'},
        {'content': '原子中不带电的粒子是？', 'options': ['中子', '质子', '电子', '原子核'], 'answer': 0, 'explanation': '中子不带电，质子带正电，电子带负电，原子核整体带正电。'},
        {'content': '普通氢原子（¹H）的原子核内不含？', 'options': ['中子', '质子', '电子云', '正电荷'], 'answer': 0, 'explanation': '氕（¹H）核内只有 1 个质子、没有中子；其同位素氘、氚才含中子。'},
        {'content': '原子的质量主要集中在？', 'options': ['原子核', '核外电子', '最外层电子', '均匀分布在原子各处'], 'answer': 0, 'explanation': '质子和中子质量约为电子的 1836 倍，原子核体积极小却几乎集中全部质量。'},
        {'content': '碳原子的质子数是？', 'options': ['6', '8', '12', '14'], 'answer': 0, 'explanation': '碳的原子序数为 6，质子数 = 原子序数 = 6；12、14 是常见质量数。'},
        {'content': '核电荷数等于？', 'options': ['质子数', '中子数', '电子层数', '质量数'], 'answer': 0, 'explanation': '每个质子带一个单位正电荷，故核电荷数 = 质子数 = 原子序数。'},
        {'content': '氧原子的核外电子数是？', 'options': ['8', '16', '6', '10'], 'answer': 0, 'explanation': '中性氧原子质子数为 8，核外电子数也为 8；16 近似其相对原子质量。'},
        {'content': '原子整体不显电性的原因是？', 'options': ['质子数等于核外电子数', '质子数等于中子数', '中子数等于电子数', '原子核不带电'], 'answer': 0, 'explanation': '核内正电荷总数与核外电子负电荷总数相等，正负抵消，原子呈电中性。'},
    ],
    'atom_peak:2': [
        {'content': '碳-12 与碳-14 互称为？', 'options': ['同位素', '同素异形体', '同分异构体', '同一种核素'], 'answer': 0, 'explanation': '二者质子数同为 6、中子数分别为 6 和 8，是碳元素的不同原子，互称同位素。'},
        {'content': '同位素原子之间的差异在于？', 'options': ['质子数相同、中子数不同', '质子数不同、中子数相同', '核外电子数不同', '化学性质完全不同'], 'answer': 0, 'explanation': '同位素属于同一元素，质子数相同而中子数不同，电子排布相同故化学性质几乎一样。'},
        {'content': '质量数 A、质子数 Z 与中子数 N 的关系是？', 'options': ['A = Z + N', 'A = Z − N', 'A = N − Z', 'A = Z × N'], 'answer': 0, 'explanation': '质量数 = 质子数 + 中子数，记作 A = Z + N。'},
        {'content': '钠原子失去 1 个电子形成 Na⁺ 后，一定不变的是？', 'options': ['质子数', '核外电子数', '所带电荷', '化学性质'], 'answer': 0, 'explanation': '得失电子只改变核外电子数与电荷，质子数（元素种类）不变，但化学性质变化很大。'},
        {'content': '氯原子（质子数 17）得到 1 个电子形成 Cl⁻，其核外电子数为？', 'options': ['18', '16', '17', '19'], 'answer': 0, 'explanation': '中性氯原子有 17 个电子，得 1 个电子后为 18 个，达到氩的稳定结构。'},
        {'content': '决定元素种类的是原子的？', 'options': ['质子数（核电荷数）', '中子数', '最外层电子数', '质量数'], 'answer': 0, 'explanation': '元素是具有相同核电荷数（质子数）的一类原子的总称。'},
        {'content': '金刚石与石墨互称为？', 'options': ['同素异形体', '同位素', '同分异构体', '同系物'], 'answer': 0, 'explanation': '二者都是碳元素形成的不同单质，属于同素异形体。'},
        {'content': '某原子质子数为 6、中子数为 8，其质量数为？', 'options': ['14', '6', '8', '2'], 'answer': 0, 'explanation': '质量数 = 6 + 8 = 14，即碳-14（¹⁴C）。'},
    ],
    'atom_peak:3': [
        {'content': '¹²C 与 ¹⁴C 化学性质几乎相同，根本原因是？', 'options': ['质子数相同、核外电子排布相同', '中子数相同', '质量数相同', '相对原子质量相同'], 'answer': 0, 'explanation': '化学性质由最外层电子排布决定，同位素质子数与电子排布相同，故化学性质几乎一致。'},
        {'content': '下列关于同位素的说法正确的是？', 'options': ['同位素是同一元素的不同原子', '同位素是不同元素的原子', '同位素的中子数一定相同', '同位素的质子数一定不同'], 'answer': 0, 'explanation': '同位素定义为质子数相同而中子数不同的同一元素的不同原子。'},
        {'content': '某阳离子 R³⁺ 核外有 10 个电子、质量数为 27，其中子数为？', 'options': ['14', '13', '10', '17'], 'answer': 0, 'explanation': 'R³⁺ 说明质子数 = 10 + 3 = 13，中子数 = 质量数 − 质子数 = 27 − 13 = 14。'},
        {'content': 'O₂ 与 O₃ 互称为？', 'options': ['同素异形体', '同位素', '同分异构体', '同一种物质'], 'answer': 0, 'explanation': '二者是氧元素形成的不同单质，性质不同，互称同素异形体。'},
        {'content': '原子得失电子形成离子时，一定不发生改变的是？', 'options': ['质子数（元素种类）', '核外电子数', '所带电荷', '化学性质'], 'answer': 0, 'explanation': '离子化只涉及核外电子，原子核内质子数不变，元素种类不变。'},
        {'content': '某元素两种同位素质量数 35、37，丰度分别为 75%、25%，其相对原子质量约为？', 'options': ['35.5', '36.0', '36.5', '35.0'], 'answer': 0, 'explanation': '35×75% + 37×25% = 26.25 + 9.25 = 35.5（即氯元素的近似相对原子质量）。'},
        {'content': '下列关于核外电子排布的说法正确的是？', 'options': ['电子在分层排布的电子层中运动', '电子像行星沿固定圆形轨道运动', '原子核占据原子绝大部分体积', '中子带正电荷'], 'answer': 0, 'explanation': '电子在核外空间分层运动（电子层模型），并非经典固定轨道；原子核体积只占原子极小部分。'},
        {'content': '质量数相同而质子数不同的两种原子互称为？', 'options': ['同量异位素（不同元素的核素）', '同位素', '同素异形体', '同一种核素'], 'answer': 0, 'explanation': '如 ¹⁴C 与 ¹⁴N 质量数同为 14 但质子数不同，属不同元素，称同量异位素，不是同位素。'},
    ],
}

LEVEL_DIFFICULTY = {1: 1, 2: 2, 3: 3}


def parse_node_questions():
    """用 Node 直接求值 NODE_QUESTIONS 对象字面量，避免手写 JS 解析器遗漏转义。"""
    import subprocess
    script = (
        "const fs=require('fs');"
        "const s=fs.readFileSync(process.argv[1],'utf8');"
        "const a=s.indexOf('const NODE_QUESTIONS = {');"
        "const b=s.indexOf('\\n}\\n',a);"
        "if(a<0||b<0) process.exit(2);"
        "const obj=eval('('+s.slice(a+'const NODE_QUESTIONS = '.length,b+2)+')');"
        "process.stdout.write(JSON.stringify(obj));"
    )
    out = subprocess.check_output(['node', '-e', script, VUE], text=True)
    return json.loads(out)


def js_literal(s):
    return "'" + s.replace('\\', '\\\\').replace("'", "\\'") + "'"


def load_generated():
    """加载 tools/gen_chem_island_bank.py 生成的主题化题库（不存在时返回空）。"""
    if not os.path.exists(GENERATED_FILE):
        return {}
    with open(GENERATED_FILE, encoding='utf-8') as f:
        data = json.load(f)
    return data.get('questions', data)


def insert_new_questions():
    """把 NEW_QUESTIONS 与生成题库中尚未存在的题干追加到对应关卡数组末尾（幂等）。"""
    with open(VUE, encoding='utf-8') as f:
        text = f.read()
    existing = parse_node_questions()
    global_have = {q['content'] for arr in existing.values() for q in arr}
    sources = [NEW_QUESTIONS, load_generated()]
    added = 0
    for source in sources:
        for key, qs in source.items():
            new = []
            for q in qs:
                if q['content'] in global_have:
                    continue
                global_have.add(q['content'])
                new.append(q)
            if not new:
                continue
            # 定位 'key': [ ... ] 块的结束行 "  ],"
            anchor = f"  '{key}': ["
            start = text.index(anchor)
            end = text.index('\n  ],', start)
            lines = []
            for q in new:
                opts = ', '.join(js_literal(o) for o in q['options'])
                lines.append(
                    f"    {{ content: {js_literal(q['content'])}, options: [{opts}], "
                    f"answer: {q['answer']}, explanation: {js_literal(q['explanation'])} }},"
                )
            text = text[:end] + '\n' + '\n'.join(lines) + text[end:]
            added += len(new)
    if added:
        with open(VUE, 'w', encoding='utf-8', newline='\n') as f:
            f.write(text)
    print(f'NODE_QUESTIONS 增补 {added} 题（含生成题库 {sum(len(v) for v in load_generated().values())} 题候选）')
    return added


def validate(bank):
    errors = []
    expected_keys = [f'{n}:{lv}' for n in NODES for lv in (1, 2, 3)]
    for k in expected_keys:
        if k not in bank or not bank[k]:
            errors.append(f'缺少关卡 {k}')
    for k in sorted(set(bank) - set(expected_keys)):
        errors.append(f'未知关卡 {k}')
    seen = {}
    total = 0
    for k in expected_keys:
        for q in bank.get(k, []):
            total += 1
            c = (q.get('content') or '').strip()
            opts = q.get('options') or []
            exp = (q.get('explanation') or '').strip()
            ans = q.get('answer')
            if not c:
                errors.append(f'{k}: 空题干')
            if c in seen:
                errors.append(f'{k}: 题干重复（首次出现在 {seen[c]}）: {c}')
            seen[c] = k
            if not (2 <= len(opts) <= 6):
                errors.append(f'{k}: 选项数非法 {len(opts)}: {c}')
            if not isinstance(ans, int) or not (0 <= ans < len(opts)):
                errors.append(f'{k}: answer 下标非法 {ans}: {c}')
            if not exp:
                errors.append(f'{k}: 解析为空: {c}')
    return errors, total


def build_seed(bank):
    rows = []
    for node, node_name in NODES.items():
        for lv in (1, 2, 3):
            for q in bank.get(f'{node}:{lv}', []):
                ans = chr(65 + q['answer'])
                # 解析末尾附考点标签，帮助 gameIslandPickQuestions 按站点关键词命中
                explanation = q['explanation'] + f'【{node_name}】'
                rows.append({
                    'subject': '化学',
                    'education_level': 'junior' if lv < 3 else 'senior',
                    'question_type': 'single',
                    'category': 'single',
                    'content': q['content'],
                    'options': q['options'],
                    'correct_answer': ans,
                    'explanation': explanation,
                    'difficulty': LEVEL_DIFFICULTY[lv],
                    'points': 1,
                    'island_node': node,
                    'island_level': lv,
                })
    os.makedirs(SEED_DIR, exist_ok=True)
    payload = {
        'subject': '化学',
        'education_level': 'junior',
        'category': 'single',
        'note': '化学小岛 18 关本地题池镜像，用 tools/bulk_import.py --src data/seed/island-questions --apply 导入线上 questions.db',
        'questions': rows,
    }
    with open(SEED_FILE, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(payload, f, ensure_ascii=False, indent=1)
        f.write('\n')
    return rows


def main():
    check_only = '--check' in sys.argv
    if not check_only:
        insert_new_questions()
    bank = parse_node_questions()
    errors, total = validate(bank)
    rows = build_seed(bank) if not check_only else None
    per = {k: len(v) for k, v in sorted(bank.items())}
    print(f'18 关合计 {total} 题（每关 {min(per.values())}～{max(per.values())} 题）')
    if rows is not None:
        print(f'种子已生成: {os.path.relpath(SEED_FILE, ROOT)}（{len(rows)} 题）')
    if errors:
        print('校验失败：')
        for e in errors[:40]:
            print('  -', e)
        sys.exit(1)
    print('校验通过：题干全局唯一、选项与答案下标合法、解析完整、18 关齐全')


if __name__ == '__main__':
    main()

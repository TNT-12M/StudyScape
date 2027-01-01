<?php
/**
 * 化学小岛 3.0「元素觉醒」· 纯数据目录与数值规则
 *
 * 本文件只包含常量表与纯函数，不做任何数据库访问与顶层副作用：
 * - 36 种元素卡牌（前四周期）：稀有度 / 档案 / 出战属性 / 星级成长
 * - 8 条元素羁绊（真实化学反应）：出战队伍满足组合条件即激活
 * - 5 位每日轮换元素领主（Boss）：血量 / 弱点元素 / 技能 / 背景
 * - 35 种炼金物质 + 32 条真实配平化学方程式（含多路线合成与副产物）
 */

// ===================== 元素卡牌（原子序数 1..36） =====================

/** 元素基础信息：[原子序数, 符号, 中文名, 大类, 族, 周期, 主题色, 化学档案] */
function islandPlusElementBase(): array {
    return [
        [1, 'H', '氢', '非金属', '氢', 1, '#7dd3fc', '宇宙中最丰富的元素，最轻的气体；燃烧产物只有水，被称为未来的清洁能源。'],
        [2, 'He', '氦', '稀有气体', '稀有气体', 1, '#fbbf24', '最轻的稀有气体，化学性质极不活泼；用于填充飞艇与超导磁体制冷。'],
        [3, 'Li', '锂', '碱金属', '碱金属', 2, '#fb7185', '密度最小的金属，能浮在水面上；锂电池让我们随身带着电能。'],
        [4, 'Be', '铍', '碱土金属', '碱土金属', 2, '#34d399', '轻而坚硬的金属，透 X 射线；用于航天合金与 X 射线窗口。'],
        [5, 'B', '硼', '非金属', '硼族', 2, '#f97316', '硼砂与硼酸的老家，高硼硅玻璃耐热靠它撑腰。'],
        [6, 'C', '碳', '非金属', '碳族', 2, '#94a3b8', '同素异形体之王：金刚石、石墨、C₆₀ 都是它；一切有机物的骨架。'],
        [7, 'N', '氮', '非金属', '氮族', 2, '#818cf8', '占空气体积约 78%，常温下很稳定；氮肥与蛋白质都离不开它。'],
        [8, 'O', '氧', '非金属', '氧族', 2, '#38bdf8', '约占空气体积 21%，支持燃烧与呼吸；地壳中含量最多的元素。'],
        [9, 'F', '氟', '卤素', '卤素', 2, '#facc15', '非金属性最强的元素，几乎能夺走一切电子；含氟牙膏防蛀靠它。'],
        [10, 'Ne', '氖', '稀有气体', '稀有气体', 2, '#f472b6', '通电发出橙红色光，霓虹灯的名字就来自它。'],
        [11, 'Na', '钠', '碱金属', '碱金属', 3, '#fb923c', '最外层只有 1 个电子，遇水“浮、熔、游、响”；焰色试验呈黄色。'],
        [12, 'Mg', '镁', '碱土金属', '碱土金属', 3, '#a3e635', '燃烧发出耀眼的白光；叶绿素分子正中心也住着一颗镁原子。'],
        [13, 'Al', '铝', '金属', '铝族', 3, '#cbd5e1', '地壳中含量最多的金属；表面致密氧化膜让它耐腐蚀，轻质又坚固。'],
        [14, 'Si', '硅', '非金属', '碳族', 3, '#a8a29e', '地壳含量第二的元素，沙子与芯片的主角；同族于碳，性质相似。'],
        [15, 'P', '磷', '非金属', '氮族', 3, '#f43f5e', '白磷着火点仅约 40℃，燃烧冒大量白烟；DNA 与骨骼都有它。'],
        [16, 'S', '硫', '非金属', '氧族', 3, '#facc15', '淡黄色固体，燃烧发出蓝紫色火焰生成 SO₂；硫酸工业的起点。'],
        [17, 'Cl', '氯', '卤素', '卤素', 3, '#a3e635', '黄绿色有刺激性气味的气体；自来水消毒、制盐酸与消毒液都靠它。'],
        [18, 'Ar', '氩', '稀有气体', '稀有气体', 3, '#c084fc', '空气中含量最多的稀有气体（约 0.93%）；氩弧焊的保护气。'],
        [19, 'K', '钾', '碱金属', '碱金属', 4, '#f59e0b', '比钠更活泼的碱金属，焰色呈紫色（需透过蓝色钴玻璃观察）；植物三大营养元素之一。'],
        [20, 'Ca', '钙', '碱土金属', '碱土金属', 4, '#e2e8f0', '骨骼与牙齿的主要金属元素；石灰石、生石灰、熟石灰都含钙。'],
        [21, 'Sc', '钪', '金属', '过渡金属', 4, '#38bdf8', '轻质稀土金属，铝钪合金用于航空与高端自行车架。'],
        [22, 'Ti', '钛', '金属', '过渡金属', 4, '#94a3b8', '强度高、密度小、耐腐蚀且与人体相容，被称为“太空金属”。'],
        [23, 'V', '钒', '金属', '过渡金属', 4, '#f87171', '钢铁中掺入少量钒，强度与韧性都会显著提升。'],
        [24, 'Cr', '铬', '金属', '过渡金属', 4, '#60a5fa', '电镀铬层光亮又耐磨；不锈钢之所以“不锈”，铬功不可没。'],
        [25, 'Mn', '锰', '金属', '过渡金属', 4, '#c084fc', '炼钢的重要脱氧剂；二氧化锰是实验室制氧气的常用催化剂。'],
        [26, 'Fe', '铁', '金属', '过渡金属', 4, '#f97316', '用量最大的金属，血红蛋白靠它运输氧气；在氧气中燃烧火星四射。'],
        [27, 'Co', '钴', '金属', '过渡金属', 4, '#60a5fa', '锂电池正极材料的关键金属，钴蓝玻璃与陶瓷也离不开它。'],
        [28, 'Ni', '镍', '金属', '过渡金属', 4, '#a3a3a3', '耐腐蚀、耐高温，不锈钢与充电电池中都有它的身影。'],
        [29, 'Cu', '铜', '金属', '过渡金属', 4, '#ea580c', '紫红色金属，导电导热性能优异；铜绿的主要成分是碱式碳酸铜。'],
        [30, 'Zn', '锌', '金属', '过渡金属', 4, '#7dd3fc', '镀锌钢板让铁与空气隔绝而防锈；干电池负极也常用锌。'],
        [31, 'Ga', '镓', '金属', '铝族', 4, '#f472b6', '熔点不到 30℃，放在手心就能融化；氮化镓是快充与 5G 芯片的核心。'],
        [32, 'Ge', '锗', '非金属', '碳族', 4, '#a3a3a3', '重要的半导体材料，早期晶体管与红外光学镜头的关键元素。'],
        [33, 'As', '砷', '非金属', '氮族', 4, '#f97316', '有毒的类金属，三氧化二砷即砒霜；砷化镓可做高频芯片。'],
        [34, 'Se', '硒', '非金属', '氧族', 4, '#fb7185', '人体必需的微量元素，缺乏会影响健康；也用于光电材料。'],
        [35, 'Br', '溴', '卤素', '卤素', 4, '#b45309', '常温下唯一呈液态的非金属单质，红棕色易挥发，有刺激性气味。'],
        [36, 'Kr', '氪', '稀有气体', '稀有气体', 4, '#818cf8', '通电发光的稀有气体，曾用于高亮度闪光灯与激光器。'],
    ];
}

/** 各元素卡的出战主属性：[元素序号 => [stat, 基础值]] —— 与初始稀有度设计对应 */
function islandPlusElementStats(): array {
    $stats = [
        1 => ['shield', 2], 6 => ['heart', 1], 8 => ['eliminate', 2], 26 => ['boss_pct', 25],
        7 => ['shield', 1], 11 => ['dust_pct', 12], 12 => ['eliminate', 1], 13 => ['shield', 1],
        14 => ['swap', 2], 16 => ['boss_pct', 14], 17 => ['eliminate', 1], 20 => ['heart', 1],
        29 => ['dust_pct', 10], 30 => ['shield', 1],
        2 => ['shield', 1], 3 => ['boss_pct', 5], 4 => ['shield', 1], 5 => ['eliminate', 1],
        9 => ['eliminate', 1], 10 => ['swap', 1], 15 => ['boss_pct', 5], 18 => ['swap', 1],
        19 => ['boss_pct', 5], 21 => ['boss_pct', 5], 22 => ['shield', 1], 23 => ['boss_pct', 6],
        24 => ['shield', 1], 25 => ['swap', 1], 27 => ['boss_pct', 6], 28 => ['shield', 1],
        31 => ['swap', 1], 32 => ['swap', 1], 33 => ['boss_pct', 6], 34 => ['boss_pct', 5],
        35 => ['eliminate', 1], 36 => ['swap', 1],
    ];
    return $stats;
}

/** 稀有度：SSR 4 张（H / C / O / Fe），SR 10 张，余下 22 张为 R */
function islandPlusElementRarity(int $no): string {
    if (in_array($no, [1, 6, 8, 26], true)) return 'SSR';
    if (in_array($no, [7, 11, 12, 13, 14, 16, 17, 20, 29, 30], true)) return 'SR';
    return 'R';
}

function islandPlusStatDefs(): array {
    return [
        'heart' => ['label' => '额外爱心', 'unit' => '颗'],
        'shield' => ['label' => '护心盾次数', 'unit' => '次'],
        'eliminate' => ['label' => '排除两项次数', 'unit' => '次'],
        'swap' => ['label' => '换一题次数', 'unit' => '次'],
        'boss_pct' => ['label' => '领主伤害加成', 'unit' => '%'],
        'dust_pct' => ['label' => '星尘收益加成', 'unit' => '%'],
    ];
}

/** 卡牌在某等级下的属性数值：次数类每 5 级 +1，百分比类每级 +2% */
function islandPlusCardValue(string $stat, int $base, int $level): int {
    $level = max(1, $level);
    if (in_array($stat, ['heart', 'shield', 'eliminate', 'swap'], true)) {
        return $base + intdiv($level, 5);
    }
    return $base + 2 * ($level - 1);
}

function islandPlusSkillText(string $stat, int $value): string {
    $defs = islandPlusStatDefs();
    $label = (string)($defs[$stat]['label'] ?? $stat);
    $unit = (string)($defs[$stat]['unit'] ?? '');
    return $label . ' +' . $value . $unit;
}

/** 36 张元素卡牌完整目录（合并用户持有状态前的基础数据） */
function islandPlusElementCatalog(): array {
    $stats = islandPlusElementStats();
    $out = [];
    foreach (islandPlusElementBase() as [$no, $symbol, $name, $cat, $group, $period, $color, $fact]) {
        [$stat, $base] = $stats[$no];
        $cur = islandPlusCardValue($stat, $base, 1);
        $next = islandPlusCardValue($stat, $base, 2);
        $out[] = [
            'no' => $no, 'symbol' => $symbol, 'name' => $name, 'cat' => $cat, 'group' => $group,
            'period' => $period, 'color' => $color, 'rarity' => islandPlusElementRarity($no),
            'fact' => $fact, 'stat' => $stat, 'base_val' => $base,
            'cur_val' => $cur, 'next_val' => $next,
            'skill' => islandPlusSkillText($stat, $cur),
            'skill_next' => islandPlusSkillText($stat, $next),
        ];
    }
    return $out;
}

// ===================== 元素羁绊（战队 3 张卡内触发） =====================

function islandPlusResonances(): array {
    return [
        [
            'key' => 'hydro_oxygen', 'name' => '氢氧爆鸣', 'icon' => '💧',
            'equation' => '2H₂ + O₂ —点燃→ 2H₂O',
            'need_text' => '需出战：氢 H(1) + 氧 O(8)',
            'bonus_text' => '排除两项 +1 · 领主伤害 +10%',
            'desc' => '氢气在氧气中燃烧生成水，爆鸣声震彻全岛！',
            'logic' => 'all', 'need' => [1, 8], 'count' => 2,
            'bonus' => ['eliminate' => 1, 'boss_pct' => 10],
        ],
        [
            'key' => 'salt', 'name' => '食盐结晶', 'icon' => '🧂',
            'equation' => '2Na + Cl₂ —点燃→ 2NaCl',
            'need_text' => '需出战：钠 Na(11) + 氯 Cl(17)',
            'bonus_text' => '星尘收益 +20%',
            'desc' => '活泼金属遇上卤素单质剧烈化合，结晶出餐桌上的食盐。',
            'logic' => 'all', 'need' => [11, 17], 'count' => 2,
            'bonus' => ['dust_pct' => 20],
        ],
        [
            'key' => 'steel', 'name' => '钢铁冶炼', 'icon' => '⚔️',
            'equation' => 'Fe₂O₃ + 3CO —高温→ 2Fe + 3CO₂',
            'need_text' => '需出战：铁 Fe(26) + 碳 C(6)',
            'bonus_text' => '领主伤害 +20% · 护心盾 +1',
            'desc' => '焦炭提供热量与还原剂，百炼成钢！',
            'logic' => 'all', 'need' => [26, 6], 'count' => 2,
            'bonus' => ['boss_pct' => 20, 'shield' => 1],
        ],
        [
            'key' => 'lime', 'name' => '电石奇遇', 'icon' => '🏛️',
            'equation' => 'Ca + 2C —高温→ CaC₂',
            'need_text' => '需出战：钙 Ca(20) + 碳 C(6)',
            'bonus_text' => '换题 +1 · 领主伤害 +10%',
            'desc' => '高温下钙与碳化合生成电石，遇水便能点燃乙炔焰！',
            'logic' => 'all', 'need' => [20, 6], 'count' => 2,
            'bonus' => ['swap' => 1, 'boss_pct' => 10],
        ],
        [
            'key' => 'air', 'name' => '空气三杰', 'icon' => '🌬️',
            'equation' => 'N₂ 78% · O₂ 21% · Ar 0.93%',
            'need_text' => '需出战：氮 N(7) + 氧 O(8) + 氩 Ar(18)',
            'bonus_text' => '额外爱心 +1 · 星尘收益 +10%',
            'desc' => '氮气、氧气与氩气共同构成地球大气的主要成分。',
            'logic' => 'all', 'need' => [7, 8, 18], 'count' => 3,
            'bonus' => ['heart' => 1, 'dust_pct' => 10],
        ],
        [
            'key' => 'halogen', 'name' => '卤素家族', 'icon' => '🧪',
            'equation' => 'F₂ > Cl₂ > Br₂ · 氧化性递减',
            'need_text' => '需出战：卤素（氟 F / 氯 Cl / 溴 Br）任意 2 张',
            'bonus_text' => '排除两项 +1 · 领主伤害 +8%',
            'desc' => '同族元素最外层都是 7 个电子，天生抢电子高手！',
            'logic' => 'any', 'need' => [9, 17, 35], 'count' => 2,
            'bonus' => ['eliminate' => 1, 'boss_pct' => 8],
        ],
        [
            'key' => 'noble', 'name' => '稀有气体守护', 'icon' => '✨',
            'equation' => 'He · Ne · Ar · Kr 最外层稳定结构',
            'need_text' => '需出战：稀有气体（氦 He / 氖 Ne / 氩 Ar / 氪 Kr）任意 2 张',
            'bonus_text' => '护心盾 +1 · 换题 +1',
            'desc' => '八电子稳定结构，化学性质极不活泼的守护者。',
            'logic' => 'any', 'need' => [2, 10, 18, 36], 'count' => 2,
            'bonus' => ['shield' => 1, 'swap' => 1],
        ],
        [
            'key' => 'alkali', 'name' => '碱金属风暴', 'icon' => '⚡',
            'equation' => '2Na + 2H₂O = 2NaOH + H₂↑',
            'need_text' => '需出战：碱金属（锂 Li / 钠 Na / 钾 K）任意 2 张',
            'bonus_text' => '领主伤害 +18% · 星尘收益 +8%',
            'desc' => '最外层只有 1 个电子，遇水就爆发的活泼风暴。',
            'logic' => 'any', 'need' => [3, 11, 19], 'count' => 2,
            'bonus' => ['boss_pct' => 18, 'dust_pct' => 8],
        ],
    ];
}

// ===================== 每日元素领主 Boss =====================

function islandPlusBosses(): array {
    return [
        [
            'id' => 'acid', 'name' => '盐酸巨兽', 'title' => '酸雾利维坦', 'element' => '酸', 'color' => '#22d3ee', 'icon' => '🧪',
            'max_hp' => 1500, 'weak_elements' => [11, 19, 12, 20],
            'weak_label' => '弱碱金属：钠 Na、钾 K、镁 Mg、钙 Ca',
            'skill_name' => '强酸腐蚀', 'desc' => '盘踞在反应峡谷酸雾深渊的巨兽，不断喷吐腐蚀性酸雾。',
            'lore' => '传说它是由一整瓶打翻的浓盐酸与深海章鱼融合而成，碱性的活泼金属卡牌能中和它的酸雾。',
        ],
        [
            'id' => 'rust', 'name' => '锈蚀魔像', 'title' => '铁锈泰坦', 'element' => '氧化物', 'color' => '#f97316', 'icon' => '⚙️',
            'max_hp' => 1700, 'weak_elements' => [6, 17, 16],
            'weak_label' => '还原与酸洗：碳 C、氯 Cl、硫 S',
            'skill_name' => '氧化锈蚀', 'desc' => '由千万吨铁锈板甲拼合而成的泰坦，每走一步都抖落漫天锈屑。',
            'lore' => '焦炭可以还原它的氧化铁外壳，而氯与硫的化合物能溶解铁锈——化学就是它的克星。',
        ],
        [
            'id' => 'flame', 'name' => '烈焰魔龙', 'title' => '爆燃龙息', 'element' => '燃烧', 'color' => '#ef4444', 'icon' => '🔥',
            'max_hp' => 1600, 'weak_elements' => [2, 10, 18],
            'weak_label' => '惰性气体灭火：氦 He、氖 Ne、氩 Ar',
            'skill_name' => '爆燃龙息', 'desc' => '呼吸间喷出上千度的龙息，把整片海面烤得沸腾。',
            'lore' => '火焰离不开氧气，而最外层已达稳定结构的稀有气体不怕火、也不助燃——带上它们去灭火！',
        ],
        [
            'id' => 'thunder', 'name' => '电离子风暴', 'title' => '钠钾雷霆', 'element' => '等离子', 'color' => '#a855f7', 'icon' => '⚡',
            'max_hp' => 1500, 'weak_elements' => [9, 17, 8],
            'weak_label' => '夺电子高手：氟 F、氯 Cl、氧 O',
            'skill_name' => '高压电弧', 'desc' => '由灼热等离子体聚成的雷暴核心，身边环绕着噼啪作响的闪电环。',
            'lore' => '它靠失去电子产生正电风暴，而最强的非金属吸电子元素恰好能中和它的电荷。',
        ],
        [
            'id' => 'mole', 'name' => '摩尔巨鲲', 'title' => '阿伏伽德罗深渊', 'element' => '物质的量', 'color' => '#6366f1', 'icon' => '🐋',
            'max_hp' => 1800, 'weak_elements' => [1, 6, 7],
            'weak_label' => '质量守恒锚点：氢 H、碳 C、氮 N',
            'skill_name' => '阿伏伽德罗洪流', 'desc' => '背负元素周期表方块的星云巨鲲，摆尾间闪现 6.02×10²³ 的星光。',
            'lore' => '它由最基础的氢、碳、氮有机生命元素凝聚而成，只有掌握物质的量才能算清它的弱点。',
        ],
    ];
}

/** 按北京时间日期取当天轮换 Boss 定义（确定性地覆全 5 位，不依赖随机数） */
function islandPlusTodayBoss(?string $date = null): array {
    $date = $date ?: platformChinaDate();
    $ts = strtotime($date . ' 12:00:00 UTC');
    $dom = (int)gmdate('z', $ts);
    $bosses = islandPlusBosses();
    return $bosses[$dom % count($bosses)];
}

// ===================== 炼金工坊：物质与真实反应配方 =====================

/** 初始 9 种单质 */
function islandPlusAlchemyBaseIds(): array {
    return ['h2', 'o2', 'c', 'n2', 's', 'cl2', 'na', 'fe', 'ca'];
}

/** 全部 35 种物质：[id => [name, unicode formula, ascii formula, cat, color, fact, buff, buff_text]] */
function islandPlusSubstances(): array {
    return [
        'h2' => ['氢气', 'H₂', 'H2', '单质', '#7dd3fc', '最轻的气体，燃烧产物只有水；点燃前一定要先检验纯度！', [], ''],
        'o2' => ['氧气', 'O₂', 'O2', '单质', '#38bdf8', '支持燃烧和呼吸，约占空气体积的 21%。', [], ''],
        'c' => ['碳', 'C', 'C', '单质', '#94a3b8', '常温下稳定，高温下能还原金属氧化物；金刚石与石墨都是它。', [], ''],
        'n2' => ['氮气', 'N₂', 'N2', '单质', '#818cf8', '约占空气体积的 78%，化学性质不活泼，可作食品保护气。', [], ''],
        's' => ['硫', 'S', 'S', '单质', '#facc15', '淡黄色固体，在氧气中燃烧发出明亮的蓝紫色火焰。', [], ''],
        'cl2' => ['氯气', 'Cl₂', 'Cl2', '单质', '#a3e635', '黄绿色有毒气体，可用于自来水消毒，实验室闻气味要用扇闻法。', [], ''],
        'na' => ['钠', 'Na', 'Na', '单质', '#fb923c', '银白色柔软金属，保存在煤油中，投入水中会“浮、熔、游、响”。', [], ''],
        'fe' => ['铁', 'Fe', 'Fe', '单质', '#f97316', '用量最大的金属，在氧气中剧烈燃烧、火星四射。', [], ''],
        'ca' => ['钙', 'Ca', 'Ca', '单质', '#e2e8f0', '银白色活泼金属，是石灰石、生石灰、熟石灰的“祖先”。', [], ''],

        'h2o' => ['水', 'H₂O', 'H2O', '氧化物', '#38bdf8', '淡蓝色火焰，瓶壁出现水雾；生命之源与最常用的溶剂。', ['dust_pct' => 3], '星尘收益 +3%'],
        'nacl' => ['氯化钠', 'NaCl', 'NaCl', '盐', '#fde68a', '钠在氯气中剧烈燃烧，黄色火焰、生成白烟；食盐的主要成分。', ['dust_pct' => 3], '星尘收益 +3%'],
        'hcl' => ['氯化氢', 'HCl', 'HCl', '酸', '#93c5fd', '氢气在氯气中燃烧发出苍白色火焰，瓶口出现白雾；溶于水即得盐酸。', ['boss_pct' => 4], '领主伤害 +4%'],
        'co2' => ['二氧化碳', 'CO₂', 'CO2', '氧化物', '#94a3b8', '碳在氧气中燃烧发出白光，生成使澄清石灰水变浑浊的气体；也是灭火能手。', ['boss_pct' => 4], '领主伤害 +4%'],
        'so2' => ['二氧化硫', 'SO₂', 'SO2', '氧化物', '#fbbf24', '硫燃烧发出蓝紫色火焰，生成有刺激性气味的气体；酸雨的主要成因之一。', ['boss_pct' => 4], '领主伤害 +4%'],
        'nh3' => ['氨气', 'NH₃', 'NH3', '其他', '#86efac', '有刺激性气味、极易溶于水，水溶液显碱性；合成氮肥的基石。', ['dust_pct' => 4], '星尘收益 +4%'],
        'cao' => ['氧化钙', 'CaO', 'CaO', '氧化物', '#f97316', '生石灰：白色固体，遇水放出大量热，常用作食品干燥剂。', ['boss_pct' => 4], '领主伤害 +4%'],
        'fe3o4' => ['四氧化三铁', 'Fe₃O₄', 'Fe3O4', '氧化物', '#64748b', '铁丝在氧气中燃烧火星四射，生成有磁性的黑色固体。', ['boss_pct' => 5], '领主伤害 +5%'],
        'na2o2' => ['过氧化钠', 'Na₂O₂', 'Na2O2', '氧化物', '#fde047', '淡黄色固体，与 CO₂ 反应放出 O₂，是潜水艇与呼吸面具的供氧剂。', ['boss_pct' => 5], '领主伤害 +5%'],
        'cac2' => ['碳化钙', 'CaC₂', 'CaC2', '其他', '#c084fc', '电石：遇水剧烈反应放出乙炔，工业制乙炔的重要原料。', ['dust_pct' => 4], '星尘收益 +4%'],
        'no' => ['一氧化氮', 'NO', 'NO', '氧化物', '#a5b4fc', '无色气体，遇氧气立即变成红棕色的 NO₂；雷雨天闪电使氮氧直接化合。', ['boss_pct' => 5], '领主伤害 +5%'],
        'caoh2' => ['氢氧化钙', 'Ca(OH)₂', 'Ca(OH)2', '碱', '#f9a8d4', '熟石灰：生石灰与水反应剧烈放热制得，水溶液即澄清石灰水。', ['dust_pct' => 5], '星尘收益 +5%'],
        'h2co3' => ['碳酸', 'H₂CO₃', 'H2CO3', '酸', '#7dd3fc', '汽水里气泡的来源，使紫色石蕊变红，不稳定易分解成水和二氧化碳。', ['boss_pct' => 5], '领主伤害 +5%'],
        'so3' => ['三氧化硫', 'SO₃', 'SO3', '氧化物', '#fcd34d', '接触法制硫酸的关键中间体，极易与水化合。', ['boss_pct' => 6], '领主伤害 +6%'],
        'fecl3' => ['氯化铁', 'FeCl₃', 'FeCl3', '盐', '#f59e0b', '铁丝在氯气中燃烧产生棕褐色烟；FeCl₃ 溶液可用于腐蚀铜制电路板。', ['boss_pct' => 7], '领主伤害 +7%'],
        'nh4cl' => ['氯化铵', 'NH₄Cl', 'NH4Cl', '盐', '#86efac', '氨气与氯化氢相遇产生大量白烟；常见氮肥，受热易分解。', ['dust_pct' => 5], '星尘收益 +5%'],
        'naoh' => ['氢氧化钠', 'NaOH', 'NaOH', '碱', '#fca5a5', '烧碱：钠投入水中“浮、熔、游、响”，溶液使酚酞变红，有强腐蚀性。', ['boss_pct' => 7], '领主伤害 +7%'],
        'na2co3' => ['碳酸钠', 'Na₂CO₃', 'Na2CO3', '盐', '#fcd34d', '纯碱/苏打：水溶液显碱性，广泛用于玻璃、肥皂、造纸工业。', ['dust_pct' => 8], '星尘收益 +8%'],
        'caco3' => ['碳酸钙', 'CaCO₃', 'CaCO3', '盐', '#cbd5e1', '澄清石灰水遇 CO₂ 变浑浊的沉淀；大理石、石灰石、贝壳的主要成分。', ['dust_pct' => 5], '星尘收益 +5%'],
        'c2h2' => ['乙炔', 'C₂H₂', 'C2H2', '有机物', '#f472b6', '电石遇水生成，燃烧时火焰明亮、温度极高，氧炔焰可焊接切割金属。', ['boss_pct' => 6], '领主伤害 +6%'],
        'co' => ['一氧化碳', 'CO', 'CO', '氧化物', '#94a3b8', '水煤气的主要成分之一，有剧毒也是冶金工业的重要还原剂。', ['boss_pct' => 6], '领主伤害 +6%'],
        'h2so4' => ['硫酸', 'H₂SO₄', 'H2SO4', '酸', '#f87171', '浓硫酸有强吸水性和脱水性；稀释口诀：酸入水、沿器壁、不断搅！', ['boss_pct' => 8, 'dust_pct' => 5], '领主伤害 +8% · 星尘收益 +5%'],
        'c2h3cl' => ['氯乙烯', 'C₂H₃Cl', 'C2H3Cl', '有机物', '#fdba74', '乙炔与氯化氢加成的产物，聚合后就是常见的 PVC 塑料。', ['boss_pct' => 6], '领主伤害 +6%'],
        'naclo' => ['次氯酸钠', 'NaClO', 'NaClO', '盐', '#bef264', '84 消毒液的有效成分，强氧化性可杀菌漂白；切勿与洁厕灵（盐酸）混用！', ['boss_pct' => 6], '领主伤害 +6%'],
        'no2' => ['二氧化氮', 'NO₂', 'NO2', '氧化物', '#f97316', '红棕色有刺激性气味的气体；无色的一氧化氮遇氧气立即变成它。', ['boss_pct' => 6], '领主伤害 +6%'],
        'hno3' => ['硝酸', 'HNO₃', 'HNO3', '酸', '#fb7185', '雷雨发庄稼的最后一环：NO₂ 溶于雨水生成硝酸，随雨水进入土壤成为氮肥。', ['boss_pct' => 8, 'dust_pct' => 4], '领主伤害 +8% · 星尘收益 +4%'],
    ];
}

/**
 * 32 条真实配平配方。
 * 每条：a/b 为原料物质 id，ca/cb/cp 为系数（ca 对应 a，cb 对应 b，cp 对应主产物），
 * extra 为副产物列表 [['coef'=>n, 'formula'=>'Ca(OH)2']]，cond 为反应条件，arrow 为 '=' 或 '⇌'。
 */
function islandPlusRecipes(): array {
    return [
        // —— 单质 + 单质（11 条）——
        ['a' => 'h2', 'b' => 'o2', 'ca' => 2, 'cb' => 1, 'cp' => 2, 'product' => 'h2o', 'cond' => '点燃', 'extra' => []],
        ['a' => 'cl2', 'b' => 'na', 'ca' => 1, 'cb' => 2, 'cp' => 2, 'product' => 'nacl', 'cond' => '点燃', 'extra' => []],
        ['a' => 'cl2', 'b' => 'h2', 'ca' => 1, 'cb' => 1, 'cp' => 2, 'product' => 'hcl', 'cond' => '点燃', 'extra' => []],
        ['a' => 'c', 'b' => 'o2', 'ca' => 1, 'cb' => 1, 'cp' => 1, 'product' => 'co2', 'cond' => '点燃', 'extra' => []],
        ['a' => 'o2', 'b' => 's', 'ca' => 1, 'cb' => 1, 'cp' => 1, 'product' => 'so2', 'cond' => '点燃', 'extra' => []],
        ['a' => 'h2', 'b' => 'n2', 'ca' => 3, 'cb' => 1, 'cp' => 2, 'product' => 'nh3', 'cond' => '高温、高压、催化剂', 'arrow' => '⇌', 'extra' => []],
        ['a' => 'ca', 'b' => 'o2', 'ca' => 2, 'cb' => 1, 'cp' => 2, 'product' => 'cao', 'cond' => '点燃', 'extra' => []],
        ['a' => 'fe', 'b' => 'o2', 'ca' => 3, 'cb' => 2, 'cp' => 1, 'product' => 'fe3o4', 'cond' => '点燃', 'extra' => []],
        ['a' => 'na', 'b' => 'o2', 'ca' => 2, 'cb' => 1, 'cp' => 1, 'product' => 'na2o2', 'cond' => '点燃', 'extra' => []],
        ['a' => 'c', 'b' => 'ca', 'ca' => 2, 'cb' => 1, 'cp' => 1, 'product' => 'cac2', 'cond' => '高温', 'extra' => []],
        ['a' => 'n2', 'b' => 'o2', 'ca' => 1, 'cb' => 1, 'cp' => 2, 'product' => 'no', 'cond' => '放电', 'extra' => []],

        // —— 单质 + 化合物 / 氧化物水化（13 条）——
        ['a' => 'cao', 'b' => 'h2o', 'ca' => 1, 'cb' => 1, 'cp' => 1, 'product' => 'caoh2', 'cond' => '', 'extra' => []],
        ['a' => 'co2', 'b' => 'h2o', 'ca' => 1, 'cb' => 1, 'cp' => 1, 'product' => 'h2co3', 'cond' => '', 'arrow' => '⇌', 'extra' => []],
        ['a' => 'o2', 'b' => 'so2', 'ca' => 1, 'cb' => 2, 'cp' => 2, 'product' => 'so3', 'cond' => '催化剂、加热', 'arrow' => '⇌', 'extra' => []],
        ['a' => 'cl2', 'b' => 'fe', 'ca' => 3, 'cb' => 2, 'cp' => 2, 'product' => 'fecl3', 'cond' => '点燃', 'extra' => []],
        ['a' => 'hcl', 'b' => 'nh3', 'ca' => 1, 'cb' => 1, 'cp' => 1, 'product' => 'nh4cl', 'cond' => '', 'extra' => []],
        ['a' => 'h2o', 'b' => 'na', 'ca' => 2, 'cb' => 2, 'cp' => 2, 'product' => 'naoh', 'cond' => '', 'extra' => [['coef' => 1, 'formula' => 'H2']]],
        ['a' => 'co2', 'b' => 'na2o2', 'ca' => 2, 'cb' => 2, 'cp' => 2, 'product' => 'na2co3', 'cond' => '', 'extra' => [['coef' => 1, 'formula' => 'O2']]],
        ['a' => 'caoh2', 'b' => 'co2', 'ca' => 1, 'cb' => 1, 'cp' => 1, 'product' => 'caco3', 'cond' => '', 'extra' => [['coef' => 1, 'formula' => 'H2O']]],
        ['a' => 'cac2', 'b' => 'h2o', 'ca' => 1, 'cb' => 2, 'cp' => 1, 'product' => 'c2h2', 'cond' => '', 'extra' => [['coef' => 1, 'formula' => 'Ca(OH)2']]],
        ['a' => 'c', 'b' => 'h2o', 'ca' => 1, 'cb' => 1, 'cp' => 1, 'product' => 'co', 'cond' => '高温', 'extra' => [['coef' => 1, 'formula' => 'H2']]],
        ['a' => 'c', 'b' => 'co2', 'ca' => 1, 'cb' => 1, 'cp' => 2, 'product' => 'co', 'cond' => '高温', 'extra' => []],
        ['a' => 'h2o', 'b' => 'so3', 'ca' => 1, 'cb' => 1, 'cp' => 1, 'product' => 'h2so4', 'cond' => '', 'extra' => []],
        ['a' => 'no', 'b' => 'o2', 'ca' => 2, 'cb' => 1, 'cp' => 2, 'product' => 'no2', 'cond' => '', 'extra' => []],

        // —— 中和 / 复分解 / 工业与实验室制备（8 条，含多路线）——
        ['a' => 'hcl', 'b' => 'naoh', 'ca' => 1, 'cb' => 1, 'cp' => 1, 'product' => 'nacl', 'cond' => '', 'extra' => [['coef' => 1, 'formula' => 'H2O']]],
        ['a' => 'caco3', 'b' => 'hcl', 'ca' => 1, 'cb' => 2, 'cp' => 1, 'product' => 'co2', 'cond' => '', 'extra' => [['coef' => 1, 'formula' => 'CaCl2'], ['coef' => 1, 'formula' => 'H2O']]],
        ['a' => 'c2h2', 'b' => 'hcl', 'ca' => 1, 'cb' => 1, 'cp' => 1, 'product' => 'c2h3cl', 'cond' => '催化剂', 'extra' => []],
        ['a' => 'nh4cl', 'b' => 'naoh', 'ca' => 1, 'cb' => 1, 'cp' => 1, 'product' => 'nh3', 'cond' => '加热', 'extra' => [['coef' => 1, 'formula' => 'NaCl'], ['coef' => 1, 'formula' => 'H2O']]],
        ['a' => 'cl2', 'b' => 'naoh', 'ca' => 1, 'cb' => 2, 'cp' => 1, 'product' => 'naclo', 'cond' => '', 'extra' => [['coef' => 1, 'formula' => 'NaCl'], ['coef' => 1, 'formula' => 'H2O']]],
        ['a' => 'h2so4', 'b' => 'nacl', 'ca' => 1, 'cb' => 1, 'cp' => 1, 'product' => 'hcl', 'cond' => '微热', 'extra' => [['coef' => 1, 'formula' => 'NaHSO4']]],
        ['a' => 'hcl', 'b' => 'na2co3', 'ca' => 2, 'cb' => 1, 'cp' => 1, 'product' => 'co2', 'cond' => '', 'extra' => [['coef' => 2, 'formula' => 'NaCl'], ['coef' => 1, 'formula' => 'H2O']]],
        ['a' => 'h2o', 'b' => 'no2', 'ca' => 1, 'cb' => 3, 'cp' => 2, 'product' => 'hno3', 'cond' => '', 'extra' => [['coef' => 1, 'formula' => 'NO']]],
    ];
}

/** 把 ASCII 化学式转成 Unicode 下标（化学式里的数字全部是下标） */
function islandPlusPrettyFormula(string $plain): string {
    $map = ['0' => '₀', '1' => '₁', '2' => '₂', '3' => '₃', '4' => '₄', '5' => '₅', '6' => '₆', '7' => '₇', '8' => '₈', '9' => '₉'];
    return strtr($plain, $map);
}

function islandPlusPairKey(string $a, string $b): string {
    return $a < $b ? ($a . '|' . $b) : ($b . '|' . $a);
}

/** 配平后的方程式文本（由系数与化学式自动生成，杜绝手写不一致） */
function islandPlusEquation(array $recipe): string {
    $subs = islandPlusSubstances();
    $fa = (string)$subs[$recipe['a']][1];
    $fb = (string)$subs[$recipe['b']][1];
    $fp = (string)$subs[$recipe['product']][1];
    $left = ($recipe['ca'] > 1 ? $recipe['ca'] : '') . $fa . ' + ' . ($recipe['cb'] > 1 ? $recipe['cb'] : '') . $fb;
    $right = ($recipe['cp'] > 1 ? $recipe['cp'] : '') . $fp;
    foreach (($recipe['extra'] ?? []) as $ex) {
        $right .= ' + ' . ($ex['coef'] > 1 ? $ex['coef'] : '') . islandPlusPrettyFormula((string)$ex['formula']);
    }
    $cond = (string)($recipe['cond'] ?? '');
    $arrow = (string)($recipe['arrow'] ?? '');
    if ($arrow === '⇌') {
        $mid = $cond !== '' ? ' ⇌（' . $cond . '） ' : ' ⇌ ';
    }
    elseif ($cond !== '') {
        $mid = ' —' . $cond . '→ ';
    }
    else {
        $mid = ' = ';
    }
    return $left . $mid . $right;
}

/** 可由最外层推断的产物类别与颜色（供线索、日志显示） */
function islandPlusRecipeSummary(array $recipe): array {
    $subs = islandPlusSubstances();
    $a = $subs[$recipe['a']];
    $b = $subs[$recipe['b']];
    $p = $subs[$recipe['product']];
    return [
        'pair_key' => islandPlusPairKey((string)$recipe['a'], (string)$recipe['b']),
        'a' => $recipe['a'], 'b' => $recipe['b'], 'product' => $recipe['product'],
        'ca' => (int)$recipe['ca'], 'cb' => (int)$recipe['cb'], 'cp' => (int)$recipe['cp'],
        'equation' => islandPlusEquation($recipe),
        'a_name' => $a[0], 'b_name' => $b[0], 'product_name' => $p[0],
        'a_formula' => $a[1], 'b_formula' => $b[1], 'product_formula' => $p[1],
    ];
}

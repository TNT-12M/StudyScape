#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""化学小岛题库生成器（第 18 轮）

把化学小岛六大站点（元素森林 / 周期表灯塔 / 反应峡谷 / 实验码头 / 摩尔海滩 / 原子山峰）
的考点系统性展开成 3000+ 道单选题，全部贴合站点主题：
  · 答案一律由程序按化学数据表计算 / 校验（摩尔质量、化合价、配平、守恒、活动性顺序等）；
  · 干扰项取自「真实易错值」（漏下标、系数比颠倒、俯仰视误差等），不凑无关选项；
  · 解析自动带计算过程或考点说明；
  · 输出 data/seed/island-questions/chem-island-generated.json，
    由 tools/build_island_questions.py 增补进 NODE_QUESTIONS 并生成服务端导入种子。

用法：python3 tools/gen_chem_island_bank.py
"""
import json
import math
import os
import random
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)

from chem_island_data import (
    ABUNDANCE_ITEMS, ALLOTROPE_ITEMS, AM, ANIONS, CATIONS, COMMON_IONS,
    COMPOUNDS, CONC_SETS, CONDITION_ITEMS, CVM_SETS, DILUTE_SETS, ELEMENTS,
    ELEM_BY_SYM, ERROR_ITEMS, FACTS_ATOM, FACTS_ELEMENT, FACTS_MOLE,
    FACTS_PERIODIC, FIRE_ITEMS, GAS_PREP, GASES, INSTRUMENTS, ION_INFER_ITEMS,
    ISOTOPES, LAB_OPERATIONS, LAB_REASONS, MASS_FRACTION_ITEMS,
    METATHESIS_ITEMS, MIXTURES, NAME_FIRST, NA_TRAPS, NO_OXY, OXIDES,
    OXY_NONOX, PHENOMENON_ITEMS, PREP_MASS, PRODUCT_ITEMS, PURE_ITEMS,
    PURIFY_ITEMS, RAM_ITEMS, REACTIONS, REDOX_ELEM_ITEMS, REDOX_ITEMS,
    SEPARATION_ITEMS, SKIP_PAIRS, SOLN_PAIRS, SYM_FIRST, VALENCE_ITEMS,
    counts, electron_shells, fmt, gcd, M, pct, sci, sub_f, sup,
)

OUT_FILE = os.path.join(ROOT, 'data', 'seed', 'island-questions', 'chem-island-generated.json')

rng = random.Random(20270102)
BANK = {f'{n}:{lv}': [] for n in ('element_forest', 'periodic_lighthouse',
                                  'reaction_canyon', 'lab_dock', 'mole_beach',
                                  'atom_peak') for lv in (1, 2, 3)}
SEEN = set()
PROBLEMS = []
ROTATE = {}


def all_tpl(templates):
    """同一题面按多种合法措辞分别成题（各题题干独立，全部计入题池）。"""
    return list(templates)


def add(node, lv, content, options, answer, explanation):
    if isinstance(content, (list, tuple)):
        for c in content:
            add(node, lv, c, options, answer, explanation)
        return
    content = content.strip()
    options = [str(o).strip() for o in options]
    explanation = explanation.strip()
    if content in SEEN:
        return False
    if len(options) < 2 or len(options) > 6 or len(set(options)) != len(options):
        PROBLEMS.append('选项异常: ' + content)
        return False
    if not (0 <= answer < len(options)) or not explanation:
        PROBLEMS.append('答案/解析异常: ' + content)
        return False
    SEEN.add(content)
    BANK[f'{node}:{lv}'].append({
        'content': content, 'options': options,
        'answer': answer, 'explanation': explanation,
    })
    return True


def shuffled(correct, wrongs):
    opts = [correct] + list(wrongs)
    rng.shuffle(opts)
    return opts, opts.index(correct)


def with_unit(correct, wrongs, unit):
    """数值题所有选项统一带单位，避免「2.5 g」与「5」混排。"""
    return shuffled(correct, [w if str(w).endswith(unit) else str(w) + unit for w in wrongs])


def pick_strs(pool, k=3, avoid=()):
    pool = [p for p in pool if p not in avoid]
    rng.shuffle(pool)
    out = []
    for p in pool:
        if len(out) == k:
            break
        if p not in out:
            out.append(p)
    return out


def pick_nums(correct, cands, k=3, lo=0.15, hi=8.0, min_val=None):
    out = []
    pool = []
    for c in cands:
        if c is None or abs(c - correct) < 1e-9:
            continue
        if min_val is not None and c < min_val:
            continue
        if not (lo * abs(correct) <= abs(c) <= hi * abs(correct)):
            continue
        pool.append(c)
    rng.shuffle(pool)
    for c in pool:
        if len(out) == k:
            break
        if all(abs(c - o) > 1e-9 for o in out):
            out.append(c)
    base = abs(correct) if correct else 1
    for s in (base * 2, base / 2, base * 1.5, base * 3, base / 4, base + 1):
        if len(out) == k:
            break
        if (abs(s - correct) > 1e-9 and all(abs(s - o) > 1e-9 for o in out)
                and (min_val is None or s >= min_val) and lo * abs(correct) <= abs(s) <= hi * abs(correct)):
            out.append(s)
    return [fmt(o) for o in out[:k]]


def tpl(key, templates):
    i = ROTATE.get(key, 0)
    ROTATE[key] = i + 1
    return templates[i % len(templates)]


def norm_wrongs(wrongs):
    if isinstance(wrongs, str):
        return [wrongs]
    return list(wrongs)


def norm_fact(entry):
    """兼容 (题干, 正确, 干扰列表, 解析, 难度) 与 (题干, 正确, 干扰1, 干扰列表, 解析, 难度)"""
    if len(entry) == 5:
        q, correct, wrongs, expl, lv = entry
        return q, correct, norm_wrongs(wrongs), expl, lv
    q, correct, w1, w2, expl, lv = entry
    return q, correct, norm_wrongs(w1) + norm_wrongs(w2), expl, lv


def norm_allotrope(entry):
    """兼容 (题干, 含正确答案的选项列表, 解析) 与 (题干, 正确, 干扰列表, 解析)"""
    if len(entry) == 3:
        return entry[0], entry[1][0], entry[1][1:], entry[2]
    return entry[0], entry[1], norm_wrongs(entry[2]), entry[3]


# ===========================================================================
# 元素森林
# ===========================================================================
def gen_element_symbols():
    lv = 1
    t_front = tpl  # noqa
    for z, sym, name, mm, cat in ELEMENTS:
        near = [n for n in NAME_FIRST.get(sym[0], []) if n != name]
        if len(near) < 3:
            near = [n for n in NAME_FIRST[near and near[0][0] or '氧'] if n != name]
        wrongs = pick_strs(near or [n for _, _, n, _, _ in ELEMENTS if n != name])
        opts, ans = shuffled(name, wrongs)
        add('element_forest', lv, all_tpl([
            f'元素符号 {sym} 表示的元素是？',
            f'符号 {sym} 对应的元素名称是？',
            f'化学上常用符号 {sym} 表示的元素是？',
        ]), opts, ans,
            f'元素符号「{sym}」表示{name}元素（原子序数 {z}）。')

        snear = [s for s in SYM_FIRST.get(name[0], []) if s != sym]
        wrongs = pick_strs(snear or [s for _, s, _, _, _ in ELEMENTS if s != sym])
        opts, ans = shuffled(sym, wrongs)
        add('element_forest', lv, all_tpl([
            f'{name}元素的元素符号是？',
            f'元素{name}的符号是？',
            f'{name}对应的元素符号为？',
        ]), opts, ans,
            f'{name}的元素符号是 {sym}（原子序数 {z}），注意第一个字母大写、第二个字母小写。')

    # 大小写规范
    for z, sym, name, mm, cat in ELEMENTS:
        if len(sym) < 2:
            continue
        wrong_forms = [sym.upper(), sym[0].lower() + sym[1].upper(), sym.lower()]
        opts, ans = shuffled(sym, wrong_forms)
        add('element_forest', lv, '下列元素符号书写正确的是？', opts, ans,
            f'{name}的元素符号写作 {sym}：第一个字母大写、第二个字母小写；'
            + '、'.join(wrong_forms) + ' 均不规范。')
        opts, ans = shuffled(sym, wrong_forms)
        add('element_forest', lv, f'下列表示{name}元素的符号中，正确的是？', opts, ans,
            f'{name}的元素符号是 {sym}。')

    # 相对原子质量
    for sym in RAM_ITEMS:
        z, name, mm, cat = ELEM_BY_SYM[sym]
        others = [ELEM_BY_SYM[s2][2] for s2 in RAM_ITEMS if s2 != sym]
        wrongs = pick_nums(mm, others + [mm + 1, mm - 1, mm + 2], lo=0.5, hi=2.2)
        opts, ans = shuffled(fmt(mm), wrongs)
        add('element_forest', lv, all_tpl([
            f'{name}元素的相对原子质量约为？',
            f'查表可知，{name}的相对原子质量约是？',
        ]), opts, ans,
            f'{name}的相对原子质量约为 {fmt(mm)}（{sym}，原子序数 {z}），该值是比值、单位为 1。')


def gen_meaning():
    lv = 2
    molecular = [('氢', 'H'), ('氧', 'O'), ('氮', 'N'), ('氯', 'Cl')]
    for name, sym in molecular:
        m_atom = f'{2} 个{name}原子'.replace('2', '2')
        wrong_pool = {
            '2H': ['2 个氢分子', f'1 个{name}分子', '2 个氢元素', f'1 个{name}原子'],
            'X2': ['2 个氢原子', '2 个氢分子', f'1 个{name}原子', '2 个氢元素'],
            '2X2': ['2 个氢原子', '4 个氢原子', f'1 个{name}分子', '2 个氢元素'],
        }
        wrong_pool = {k: [w.replace('氢', name) for w in v] for k, v in wrong_pool.items()}
        cases = [
            (f'2{sym}', f'2 个{name}原子', '符号前数字表示原子个数，元素只论种类不论个数。'),
            (f'{sym}2', f'1 个{name}分子（由 2 个{name}原子构成）', f'{sym}₂ 表示一个{name}分子；右下角数字表示分子中的原子个数。'),
            (f'2{sym}2', f'2 个{name}分子', '符号前的 2 表示 2 个分子，每个分子含 2 个原子。'),
        ]
        for form, correct, expl in cases:
            key = {'2H': '2H', 'H2': 'X2', '2H2': '2X2'}[form.replace(name, 'H').replace(sym, 'H')] \
                if form.replace(name, 'H').replace(sym, 'H') in wrong_pool else None
            wrongs = wrong_pool[{'2H': '2H', 'H2': 'X2', '2H2': '2X2'}[
                form.replace(name, 'H').replace(sym, 'H')]]
            opts, ans = shuffled(correct, wrongs[:3])
            add('element_forest', lv, f'符号 {sub_f(form)} 的含义是？', opts, ans, expl)
    for name, sym in [('钠', 'Na'), ('钾', 'K'), ('铁', 'Fe'), ('钙', 'Ca'),
                      ('镁', 'Mg'), ('铝', 'Al'), ('铜', 'Cu'), ('锌', 'Zn')]:
        for n in (2, 3, 4):
            opts, ans = shuffled(f'{n} 个{name}原子',
                                 [f'{n} 个{name}元素', f'{n} 个{name}分子', f'1 个{name}原子',
                                  f'{name}的相对原子质量为 {n}'])
            add('element_forest', lv, f'符号 {n}{sym} 的含义是？', opts, ans,
                f'元素符号前面的数字表示原子个数，{n}{sym} 表示 {n} 个{name}原子；元素只论种类不论个数。')
    # 反向
    for name, sym in [('氢', 'H'), ('氧', 'O'), ('氮', 'N'), ('氯', 'Cl')]:
        opts, ans = shuffled(sub_f(f'2{sym}2'), [sub_f(f'{sym}2'), sub_f(f'2{sym}'), sub_f(f'{sym}2'.replace(sym, sym))][:1] +
                             [sub_f(f'2{sym}'), sub_f(f'{sym}')][:2])
        add('element_forest', lv, f'「2 个{name}分子」用化学符号表示为？', opts, ans,
            f'2 个{name}分子即 {sub_f("2" + sym + "2")}；{sub_f(sym + "2")} 是 1 个分子，{sub_f("2" + sym)} 是 2 个原子。')


def gen_classify():
    kind_of = {n: k for n, k in PURE_ITEMS}
    pure_names = [n for n, _ in PURE_ITEMS]
    singles = [n for n, k in PURE_ITEMS if k == '单质']
    comps = [n for n, k in PURE_ITEMS if k == '化合物']
    oxides_pure = [n for n, k in PURE_ITEMS if k == '氧化物']

    for m in MIXTURES:
        if m in ('冰水混合物',):
            continue
        wrongs = pick_strs(pure_names, 3)
        opts, ans = shuffled(m, wrongs)
        add('element_forest', 1, '下列物质中属于混合物的是？', opts, ans,
            f'{m}由多种物质组成，属于混合物；其余三项都是纯净物。')
        if rng.random() < 0.5:
            pure = rng.choice(pure_names)
            wrongs = pick_strs([x for x in MIXTURES if x != '冰水混合物'], 3)
            opts, ans = shuffled(pure, wrongs)
            add('element_forest', 1, '下列物质中属于纯净物的是？', opts, ans,
                f'{pure}只由一种物质组成，属于纯净物；其余都是混合物。')

    for s in singles:
        wrongs = pick_strs(comps + oxides_pure + [x for x in MIXTURES if x != '冰水混合物'], 3)
        opts, ans = shuffled(s, wrongs)
        add('element_forest', 2, '下列物质中属于单质的是？', opts, ans,
            f'{s}由同种元素组成的纯净物，是单质；其余不是单质。')
        opts, ans = shuffled(kind_of[s], [x for x in ['混合物', '单质', '化合物', '氧化物'] if x != kind_of[s]])
        add('element_forest', 2, f'{s}属于？', opts, ans,
            f'{s}是单质。单质与化合物是纯净物下的两类，混合物不属于其中。')

    for c in comps:
        wrongs = pick_strs(singles + [x for x in MIXTURES if x != '冰水混合物'], 3)
        opts, ans = shuffled(c, wrongs)
        add('element_forest', 2, '下列属于化合物的是？', opts, ans,
            f'{c}由不同种元素组成的纯净物，是化合物；其余不是化合物。')
        opts, ans = shuffled(kind_of[c], [x for x in ['混合物', '单质', '化合物', '氧化物'] if x != kind_of[c]])
        add('element_forest', 2, f'{c}属于？', opts, ans,
            f'{c}由不同种元素组成，是化合物（不是氧化物）。')

    seen_ox = set()
    for ox in OXIDES:
        if ox in seen_ox:
            continue
        seen_ox.add(ox)
        wrongs = pick_strs(OXY_NONOX + NO_OXY + ['液氧', '红磷', '铜'], 3)
        opts, ans = shuffled(ox, wrongs)
        add('element_forest', 2, '下列属于氧化物的是？', opts, ans,
            f'{ox}由两种元素组成且其中一种是氧元素，是氧化物；氯酸盐、高锰酸钾等虽含氧但由三种元素组成，不是氧化物。')
    for item in OXY_NONOX[:4]:
        wrongs = pick_strs([x for x in OXIDES if x not in SEEN or True], 3)
        opts, ans = shuffled(item, wrongs)
        add('element_forest', 2, '下列不属于氧化物的是？', opts, ans,
            f'{item}虽含氧元素，但由三种元素组成，不属于氧化物（氧化物必须由两种元素组成，其一为氧）。')

    # 陷阱与微观视角
    opts, ans = shuffled('纯净物', ['混合物', '单质', '氧化物'])
    add('element_forest', 2, '「冰水混合物」属于？', opts, ans,
        '冰和水都是 H₂O，冰水混合物其实只含一种物质，属于纯净物。')
    opts, ans = shuffled('一种物质（都是 H₂O）', ['两种物质', '三种物质', '无法确定'])
    add('element_forest', 2, '「冰水混合物」由几种物质组成？', opts, ans,
        '冰是固态的水，与液态水是同一种物质 H₂O，故只由一种物质组成。')
    opts, ans = shuffled('混合物', ['纯净物', '单质', '氧化物'])
    add('element_forest', 2, '「洁净的空气」属于？', opts, ans,
        '无论多么洁净，空气都由氮气、氧气等多种物质组成，是混合物。')
    opts, ans = shuffled('由同种分子构成', ['由不同种分子构成', '由原子直接构成', '由离子构成'])
    add('element_forest', 2, '从微观角度看，纯净物（由分子构成）的特点是？', opts, ans,
        '由分子构成的纯净物只含同种分子；混合物含多种分子。')


def gen_valence():
    lv = 2
    known = {'H': 1, 'O': -2, 'K': 1, 'Na': 1, 'Ag': 1, 'Ca': 2, 'Mg': 2,
             'Ba': 2, 'Zn': 2, 'Cu': 2, 'Al': 3}
    for name, f, elem, wrongs in VALENCE_ITEMS:
        if name == '氧气':
            opts, ans = shuffled('0', wrongs)
            add('element_forest', lv, f'在{name}（{sub_f(f)}）中，氧元素的化合价是？', opts, ans,
                '单质中元素的化合价为 0，故 O₂ 中氧为 0 价。')
            continue
        cnts = counts(f)
        if elem not in cnts:
            continue
        total = sum(known.get(e, 0) * c for e, c in cnts.items() if e != elem)
        n = cnts[elem]
        if (total % n) != 0:
            continue
        x = -total // n
        correct = ('+' if x > 0 else '') + str(x) if x != 0 else '0'
        detail = ' + '.join(
            (f'({v:+d})×{c}' if e == elem and False else f'({known[e]:+d})×{c}') if e != elem
            else f'x×{c}' for e, c in cnts.items())
        wrongs3 = pick_strs(wrongs, 3, avoid={correct})
        if len(wrongs3) < 3:
            continue
        opts, ans = shuffled(correct, wrongs3)
        add('element_forest', lv, all_tpl([
            f'在{name}（{sub_f(f)}）中，{elem}元素的化合价是？',
            f'{name}（{sub_f(f)}）中{elem}元素的化合价为？',
        ]), opts, ans,
            f'已知 H 为 +1 价、O 为 -2 价，金属按常见价态：{detail} = 0，解得 x = {correct}。')

    # 由化合价写化学式
    same_anion, same_cation = {}, {}
    def _part(sym, n, poly):
        s = f'({sym})' if poly and n > 1 else sym
        return s + (str(n) if n > 1 else '')

    combos = []
    for cname, csym, cv, cpoly in CATIONS:
        for aname, asym, av, apoly, prefix in ANIONS:
            if (cname, aname) in SKIP_PAIRS:
                continue
            g = gcd(cv, av)
            nc, na = av // g, cv // g
            formula = _part(csym, nc, cpoly) + _part(asym, na, apoly)
            combos.append((cname, csym, cv, cpoly, aname, asym, av, apoly, prefix,
                           formula, nc, na))
    for c in combos:
        cname, csym, cv, cpoly, aname, asym, av, apoly, prefix, formula, nc, na = c
        same_cation.setdefault(cname, set()).add(formula)
        same_anion.setdefault(aname, set()).add(formula)
    for cname, csym, cv, cpoly, aname, asym, av, apoly, prefix, formula, nc, na in combos:
        name = prefix + cname

        def part(sym, n, poly):
            s = f'({sym})' if poly and n > 1 else sym
            return s + (str(n) if n > 1 else '')
        correct = part(csym, nc, cpoly) + part(asym, na, apoly)
        assert correct == formula, (correct, formula)
        cands = []
        if (cv, av) != (nc, na) and av != cv:
            cands.append(part(csym, av, cpoly) + part(asym, cv, apoly))
        if apoly and na > 1:
            cands.append(csym + str(nc if nc > 1 else '') + asym + str(na))
        for pool in (same_anion[aname], same_cation[cname]):
            alts = [f2 for f2 in pool if f2 != correct]
            rng.shuffle(alts)
            cands.extend(alts[:2])
        wrongs = []
        for c2 in cands:
            if c2 != correct and c2 not in wrongs:
                wrongs.append(c2)
            if len(wrongs) == 3:
                break
        if len(wrongs) < 3:
            continue
        opts, ans = shuffled(sub_f(correct), [sub_f(w) for w in wrongs])
        add('element_forest', lv, all_tpl([
            f'已知{cname}显+{cv}价、{aname}显-{av}价，{name}的化学式是？',
            f'{cname}显+{cv}价，{aname}显-{av}价，二者形成的化合物{name}的化学式为？',
            f'{name}由{cname}和{aname}组成，已知{cname}显+{cv}价、{aname}显-{av}价，其化学式是？',
        ]), opts, ans,
            f'{cname}显+{cv}价、{aname}显-{av}价，按化合价十字交叉并化简，使各元素化合价代数和为零，'
            f'化学式为 {sub_f(correct)}。')


def gen_molar_mass():
    lv = 2
    for name, f in COMPOUNDS:
        m = M(f)
        cnts = counts(f)
        cands = []
        for e in cnts:
            c2 = dict(cnts)
            c2[e] = c2[e] - 1
            if c2[e] > 0:
                v = sum(AM[k] * n for k, n in c2.items())
                if abs(v - m) > 1e-9:
                    cands.append(v)
        for e in cnts:
            if cnts[e] >= 2:
                c2 = dict(cnts)
                c2[e] = c2[e] + 1
                cands.append(sum(AM[k] * n for k, n in c2.items()))
        wrongs = pick_nums(m, cands, lo=0.4, hi=2.0)
        detail = ' + '.join(f'{n}×{fmt(AM[e])}' for e, n in cnts.items())
        opts, ans = shuffled(fmt(m), wrongs)
        add('element_forest', lv, all_tpl([
            f'{name}的相对分子质量是？',
            f'计算：{name}（{sub_f(f)}）的相对分子质量为？',
            f'{name}的式量是？',
        ]), opts, ans,
            f'相对分子质量 = 各原子相对原子质量之和：{detail} = {fmt(m)}。')


def gen_mass_fraction():
    lv = 3
    for name, f, elem in MASS_FRACTION_ITEMS:
        cnts = counts(f)
        if elem not in cnts:
            continue
        m = M(f)
        w = cnts[elem] * AM[elem] / m
        correct = pct(w)
        cands = []
        for e2, c2n in cnts.items():
            if e2 != elem:
                v = c2n * AM[e2] / m * 100
                if 1 <= v <= 100:
                    cands.append(v)
        w100 = w * 100
        wrongs = pick_nums(w100, cands + [w100 * 0.6, w100 * 1.4, w100 / 2], lo=0.45, hi=1.9)
        wrongs = [fmt(round(float(x), 1)) + '%' for x in wrongs
                  if 0 < float(x) <= 100 and fmt(round(float(x), 1)) + '%' != correct][:3]
        if len(wrongs) < 3:
            continue
        opts, ans = shuffled(correct, wrongs)
        add('element_forest', lv, all_tpl([
            f'{name}（{sub_f(f)}）中{elem}元素的质量分数约为？',
            f'计算{name}（{sub_f(f)}）中{elem}元素的质量分数：',
        ]), opts, ans,
            f'质量分数 = （{elem}原子个数×相对原子质量）÷相对分子质量 × 100% = '
            f'({cnts[elem]}×{fmt(AM[elem])}) ÷ {fmt(m)} × 100% ≈ {correct}。')


def gen_facts_element():
    for entry in FACTS_ELEMENT:
        q, correct, wrongs, expl, lv = norm_fact(entry)
        wrongs3 = pick_strs(wrongs, 3, avoid={correct})
        opts, ans = shuffled(correct, wrongs3)
        add('element_forest', lv, q, opts, ans, expl)


# ===========================================================================
# 周期表灯塔
# ===========================================================================
EXTRA_PERIOD = {'Mn': 4, 'Fe': 4, 'Cu': 4, 'Zn': 4, 'Br': 4, 'Ag': 5, 'Sn': 5,
                'I': 5, 'Ba': 6, 'Pt': 6, 'Au': 6, 'Hg': 6, 'Pb': 6}
ROMAN = {1: 'ⅠA', 2: 'ⅡA', 3: 'ⅢA', 4: 'ⅣA', 5: 'ⅤA', 6: 'ⅥA', 7: 'ⅦA'}


def gen_z_name():
    lv = 1
    zlist = [(z, s, n) for z, s, n, _, _ in ELEMENTS]
    for z, sym, name in zlist:
        others = [n2 for z2, s2, n2 in zlist if n2 != name
                  and abs(z2 - z) <= 2]
        if len(others) < 3:
            others = [n2 for z2, s2, n2 in zlist if n2 != name]
        wrongs = pick_strs(others, 3, avoid={name})
        opts, ans = shuffled(name, wrongs)
        add('periodic_lighthouse', lv, all_tpl([
            f'原子序数为 {z} 的元素是？',
            f'周期表中原子序数是 {z} 的元素名称是？',
            f'质子数为 {z} 的元素是？',
        ]), opts, ans, f'{name}的原子序数（质子数）为 {z}。')
        wrongs = pick_strs([str(z2) for z2, _, _ in zlist if abs(z2 - z) <= 2 and z2 != z]
                           + [str(z + 1), str(z - 1), str(z + 2), str(z - 2)], 3,
                           avoid={str(z)})
        opts, ans = shuffled(str(z), wrongs)
        add('periodic_lighthouse', lv, all_tpl([
            f'{name}元素的原子序数是？',
            f'{name}原子的质子数（原子序数）为？',
            f'元素{name}在周期表中按原子序数排列所处的序号是？',
        ]), opts, ans, f'{name}的原子序数 = 质子数 = {z}。')


def gen_shells():
    lv = 2
    for z in range(1, 21):
        sh = electron_shells(z)
        correct = '、'.join(str(x) for x in sh)
        wrong_pool = []
        if len(sh) >= 2:
            s2 = sh.copy()
            s2[0], s2[1] = s2[1], s2[0]
            wrong_pool.append('、'.join(map(str, s2)))
        s3 = sh.copy()
        s3[-1] = max(1, s3[-1] - 1)
        if s3 != sh:
            wrong_pool.append('、'.join(map(str, s3)))
        s4 = sh.copy()
        s4[-1] = min(8, s4[-1] + 1)
        if s4 != sh:
            wrong_pool.append('、'.join(map(str, s4)))
        wrongs = pick_strs(wrong_pool, 3, avoid={correct})
        if len(wrongs) < 3:
            continue
        opts, ans = shuffled(correct, wrongs)
        name = [n for zz, _, n, _, _ in ELEMENTS if zz == z][0]
        add('periodic_lighthouse', lv, f'原子序数为 {z} 的{name}原子，核外电子排布是？',
            opts, ans, f'{z} 个电子按每层最多 2、8、8…分层排布：{correct}（最外层 {sh[-1]} 个）。')
        wrongs = pick_strs([str(sh[-1] + 1), str(max(1, sh[-1] - 1)), str(z), '8'], 3,
                           avoid={str(sh[-1])})
        opts, ans = shuffled(str(sh[-1]), [x for x in wrongs if x != str(sh[-1])])
        if len(opts) >= 2:
            add('periodic_lighthouse', lv, f'{name}原子（原子序数 {z}）最外层电子数是？',
                opts, ans, f'核外电子排布为 {correct}，最外层 {sh[-1]} 个电子。')

    # 周期位置
    for z in range(1, 21):
        sh = electron_shells(z)
        period = len(sh)
        name = [n for zz, _, n, _, _ in ELEMENTS if zz == z][0]
        wrongs = pick_strs([str(period + 1), str(period - 1), '1', '7'], 3,
                           avoid={str(period)})
        opts, ans = shuffled(f'第 {period} 周期', wrongs)
        add('periodic_lighthouse', lv, f'{name}（原子序数 {z}）位于元素周期表？', opts, ans,
            f'{name}原子核外有 {period} 个电子层（{correct}），周期数 = 电子层数，位于第 {period} 周期。')
    for sym, period in EXTRA_PERIOD.items():
        name = ELEM_BY_SYM[sym][1]
        wrongs = pick_strs([str(period + 1), str(period - 1), '1', '7'], 3,
                           avoid={str(period)})
        opts, ans = shuffled(f'第 {period} 周期', wrongs)
        add('periodic_lighthouse', 2, f'{name}（{sym}）位于元素周期表？', opts, ans,
            f'{name}原子核外有 {period} 个电子层，位于第 {period} 周期。')

    # 反向：同周期集合
    by_period = {}
    for z, sym, name, _, _ in ELEMENTS:
        p = len(electron_shells(z)) if z <= 20 else EXTRA_PERIOD.get(sym)
        if p:
            by_period.setdefault(p, []).append(name)
    for p in (2, 3, 4):
        pool = by_period.get(p, [])
        if len(pool) < 3:
            continue
        correct = '、'.join(pool[:3])
        others = [n for pp, ns in by_period.items() if pp != p for n in ns]
        wrongs = ['、'.join(sorted(rng.sample(others, 3), key=others.index)) for _ in range(6)]
        wrongs = [w for w in wrongs if w != correct][:3]
        if len(wrongs) < 3:
            continue
        opts, ans = shuffled(correct, wrongs)
        add('periodic_lighthouse', 2, f'下列元素都位于第 {p} 周期的是？', opts, ans,
            f'{correct} 的原子核外电子层数都是 {p}，同属第 {p} 周期。')

    # 主族序数
    for outer in range(1, 8):
        wrongs = pick_strs([ROMAN[o] for o in range(1, 8) if o != outer], 3)
        opts, ans = shuffled(ROMAN[outer], wrongs)
        add('periodic_lighthouse', 2,
            f'某主族元素原子最外层电子数为 {outer}，它位于？', opts, ans,
            f'主族序数 = 最外层电子数，最外层 {outer} 个电子位于第 {ROMAN[outer]} 族。')

    # 同主族判定
    group_pairs = [('锂和钠', '最外层都是 1 个电子，同属 ⅠA 族'),
                   ('钠和钾', '最外层都是 1 个电子，同属 ⅠA 族'),
                   ('氧和硫', '最外层都是 6 个电子，同属 ⅥA 族'),
                   ('氟和氯', '最外层都是 7 个电子，同属 ⅦA 族'),
                   ('碳和硅', '最外层都是 4 个电子，同属 ⅣA 族'),
                   ('镁和钙', '最外层都是 2 个电子，同属 ⅡA 族'),
                   ('硼和铝', '最外层都是 3 个电子，同属 ⅢA 族'),
                   ('氮和磷', '最外层都是 5 个电子，同属 ⅤA 族')]
    mixed = [('钠和镁', '最外层分别为 1 和 2 个电子'),
             ('氧和氮', '最外层分别为 6 和 5 个电子'),
             ('钙和铝', '最外层分别为 2 和 3 个电子'),
             ('氯和硫', '最外层分别为 7 和 6 个电子')]
    for pair, why in group_pairs:
        wrongs = pick_strs([p for p, _ in mixed], 3)
        opts, ans = shuffled(pair, wrongs)
        add('periodic_lighthouse', 2, '下列两组元素中，位于同一主族的是？', opts, ans,
            f'{pair}：{why}。')


def gen_periodic_class():
    lv = 1
    metals = [n for z, s, n, _, c in ELEMENTS if c == 'm']
    nonmetals = [n for z, s, n, _, c in ELEMENTS if c == 'n']
    nobles = [n for z, s, n, _, c in ELEMENTS if c == 'g']
    for _ in range(12):
        correct = rng.choice(metals)
        wrongs = pick_strs(nonmetals + nobles, 3, avoid={correct})
        opts, ans = shuffled(correct, wrongs)
        add('periodic_lighthouse', lv, '下列元素中属于金属元素的是？', opts, ans,
            f'{correct}是金属元素；其余为非金属或稀有气体元素。')
    for _ in range(8):
        correct = rng.choice(nonmetals)
        wrongs = pick_strs(metals + nobles, 3, avoid={correct})
        opts, ans = shuffled(correct, wrongs)
        add('periodic_lighthouse', lv, '下列元素中属于非金属元素的是？', opts, ans,
            f'{correct}是非金属元素；其余为金属或稀有气体元素。')
    for _ in range(5):
        correct = rng.choice(nobles)
        wrongs = pick_strs(metals + nonmetals, 3, avoid={correct})
        opts, ans = shuffled(correct, wrongs)
        add('periodic_lighthouse', lv, '下列元素中属于稀有气体元素的是？', opts, ans,
            f'{correct}是稀有气体元素（0 族），最外层已达稳定结构。')


def gen_gain_lose():
    lv = 2
    lose = [(3, '锂'), (4, '铍'), (11, '钠'), (12, '镁'), (13, '铝'),
            (19, '钾'), (20, '钙')]
    gain = [(7, '氮'), (8, '氧'), (9, '氟'), (15, '磷'), (16, '硫'), (17, '氯')]
    for z, name in lose:
        outer = electron_shells(z)[-1]
        correct = f'失去 {outer} 个电子，形成阳离子'
        wrongs = [f'得到 {outer} 个电子，形成阴离子', f'失去 {8 - outer} 个电子',
                  '既不容易失去也不容易得到电子', '得到 8 个电子形成稳定离子']
        wrongs3 = pick_strs(wrongs, 3, avoid={correct})
        opts, ans = shuffled(correct, wrongs3)
        add('periodic_lighthouse', lv,
            f'{name}原子最外层有 {outer} 个电子，在化学反应中容易？', opts, ans,
            f'{name}最外层电子少于 4 个，容易失去 {outer} 个电子，使次外层变为稳定的最外层，形成带正电的阳离子。')
    for z, name in gain:
        outer = electron_shells(z)[-1]
        need = 8 - outer
        correct = f'得到 {need} 个电子，形成阴离子'
        wrongs = [f'失去 {outer} 个电子，形成阳离子', f'得到 {outer} 个电子',
                  '既不容易失去也不容易得到电子', '失去 8 个电子']
        wrongs3 = pick_strs(wrongs, 3, avoid={correct})
        opts, ans = shuffled(correct, wrongs3)
        add('periodic_lighthouse', lv,
            f'{name}原子最外层有 {outer} 个电子，在化学反应中容易？', opts, ans,
            f'{name}最外层电子多于 4 个，容易得到 {need} 个电子达到 8 电子稳定结构，形成带负电的阴离子。')

    # 离子形成
    for sym, ion_sym, charge, gain_flag in [('Na', 'Na⁺', 1, False), ('Mg', 'Mg²⁺', 2, False),
                                            ('Al', 'Al³⁺', 3, False), ('K', 'K⁺', 1, False),
                                            ('Ca', 'Ca²⁺', 2, False), ('O', 'O²⁻', 2, True),
                                            ('F', 'F⁻', 1, True), ('S', 'S²⁻', 2, True),
                                            ('Cl', 'Cl⁻', 1, True), ('N', 'N³⁻', 3, True)]:
        name = ELEM_BY_SYM[sym][1]
        z = ELEM_BY_SYM[sym][0]
        if gain_flag:
            correct = f'{name}原子得到 {charge} 个电子形成 {ion_sym}'
            wrongs = [f'{name}原子失去 {charge} 个电子形成 {ion_sym}',
                      f'{name}原子失去 {charge} 个质子形成 {ion_sym}',
                      f'{name}分子得到 {charge} 个电子形成 {ion_sym}']
        else:
            correct = f'{name}原子失去 {charge} 个电子形成 {ion_sym}'
            wrongs = [f'{name}原子得到 {charge} 个电子形成 {ion_sym}',
                      f'{name}原子失去 {charge} 个质子形成 {ion_sym}',
                      f'{name}原子得到 {charge} 个质子形成 {ion_sym}']
        opts, ans = shuffled(correct, wrongs[:3])
        add('periodic_lighthouse', lv,
            f'关于离子 {ion_sym} 的形成，说法正确的是？', opts, ans,
            f'原子核不变，只有核外电子得失：{correct}，质子数（元素种类）不变。')

    # 离子推元素
    for ion_sym, e, a, elem in ION_INFER_ITEMS:
        is_cation = '⁺' in ion_sym
        cleaned = ion_sym.translate(str.maketrans('⁰¹²³⁴⁵⁶⁷⁸⁹', '0123456789'))
        digits = [ch for ch in cleaned if ch in '0123456789']
        n_charge = int(digits[0]) if digits else 1
        if is_cation:
            z = e + n_charge
        else:
            z = e - n_charge
        name = ELEM_BY_SYM[elem][1]
        assert z == ELEM_BY_SYM[elem][0]
        wrongs = pick_nums(z, [e, a - e, z + 1, z - 1, z + 2, e + 2], lo=0.6, hi=1.6)
        opts, ans = shuffled(str(z), wrongs)
        add('periodic_lighthouse', 3, all_tpl([
            f'某{("阳" if is_cation else "阴")}离子 {ion_sym} 核外有 {e} 个电子，则 X 的原子序数为？',
            f'离子 {ion_sym} 核外有 {e} 个电子，X 原子的质子数是？',
        ]), opts, ans,
            (f'阳离子核外电子数 = 质子数 − 电荷数：{e} = Z − {n_charge}，Z = {z}（{name}）。'
             if is_cation else
             f'阴离子核外电子数 = 质子数 + 电荷数：{e} = Z + {n_charge}，Z = {z}（{name}）。'))
        opts, ans = shuffled(name, pick_strs([ELEM_BY_SYM[s][1] for s in ('Na', 'Mg', 'Al', 'K', 'Ca', 'Cl', 'S', 'F', 'O', 'Ne') if s != elem], 3))
        add('periodic_lighthouse', 3,
            f'某{("阳" if is_cation else "阴")}离子 {ion_sym} 核外有 {e} 个电子，则 X 是什么元素？',
            opts, ans,
            f'核外电子数与电荷数结合可得质子数 Z = {z}，即{name}元素。')


def gen_facts_periodic():
    for entry in FACTS_PERIODIC:
        q, correct, wrongs, expl, lv = norm_fact(entry)
        wrongs3 = pick_strs(wrongs, 3, avoid={correct})
        opts, ans = shuffled(correct, wrongs3)
        add('periodic_lighthouse', lv, q, opts, ans, expl)


# ===========================================================================
# 反应峡谷
# ===========================================================================
def eq_counts_side(side):
    from chem_island_data import counts as _counts
    d = {}
    for coef, f in side:
        for e, c in _counts(f).items():
            d[e] = d.get(e, 0) + coef * c
    return d


def eq_balanced(left, right):
    return eq_counts_side(left) == eq_counts_side(right)


def eq_display(left, right, cond=''):
    def fmt_side(side):
        parts = []
        for coef, f in side:
            parts.append((str(coef) if coef != 1 else '') + sub_f(f))
        return ' + '.join(parts)
    arrow = '→' + (cond if cond else '')
    return f'{fmt_side(left)} {arrow} {fmt_side(right)}'


BALANCE_EQS = [
    (((4, 'P'), (5, 'O2')), ((2, 'P2O5'),), ''),
    (((4, 'Al'), (3, 'O2')), ((2, 'Al2O3'),), ''),
    (((2, 'H2'), (1, 'O2')), ((2, 'H2O'),), ''),
    (((2, 'Mg'), (1, 'O2')), ((2, 'MgO'),), ''),
    (((3, 'Fe'), (2, 'O2')), ((1, 'Fe3O4'),), ''),
    (((1, 'CH4'), (2, 'O2')), ((1, 'CO2'), (2, 'H2O')), ''),
    (((1, 'C2H5OH'), (3, 'O2')), ((2, 'CO2'), (3, 'H2O')), ''),
    (((2, 'Al'), (6, 'HCl')), ((2, 'AlCl3'), (3, 'H2')), ''),
    (((1, 'Zn'), (2, 'HCl')), ((1, 'ZnCl2'), (1, 'H2')), ''),
    (((1, 'Fe'), (1, 'H2SO4')), ((1, 'FeSO4'), (1, 'H2')), ''),
    (((1, 'Fe2O3'), (3, 'CO')), ((2, 'Fe'), (3, 'CO2')), '高温'),
    (((1, 'Fe3O4'), (4, 'CO')), ((3, 'Fe'), (4, 'CO2')), '高温'),
    (((2, 'H2O2'),), ((2, 'H2O'), (1, 'O2')), ''),
    (((2, 'KMnO4'),), ((1, 'K2MnO4'), (1, 'MnO2'), (1, 'O2')), ''),
    (((2, 'KClO3'),), ((2, 'KCl'), (3, 'O2')), ''),
    (((1, 'CaCO3'), (2, 'HCl')), ((1, 'CaCl2'), (1, 'H2O'), (1, 'CO2')), ''),
    (((2, 'NaOH'), (1, 'H2SO4')), ((1, 'Na2SO4'), (2, 'H2O')), ''),
    (((1, 'C'), (2, 'CuO')), ((2, 'Cu'), (1, 'CO2')), ''),
    (((2, 'H2O'),), ((2, 'H2'), (1, 'O2')), ''),
    (((1, 'Na2CO3'), (2, 'HCl')), ((2, 'NaCl'), (1, 'H2O'), (1, 'CO2')), ''),
]


def gen_balance():
    lv = 3
    import itertools
    for left, right, cond in BALANCE_EQS:
        coefs = [c for c, _ in left] + [c for c, _ in right]
        assert eq_balanced(left, right), coefs
        blank = eq_display([(0, 'P')], []) if False else None
        # 空格版显示
        def side_blank(side):
            return ' + '.join(f'__{sub_f(f)}' for _, f in side)
        text = f'{side_blank(left)} →{cond} {side_blank(right)}'.replace('→ ', '→ ')
        correct = '、'.join(str(c) for c in coefs)
        cands = []
        for perm in itertools.permutations(coefs):
            if list(perm) != coefs and all(p > 0 for p in perm):
                lt = [(p, f) for p, (_, f) in zip(perm[:len(left)], left)]
                rt = [(p, f) for p, (_, f) in zip(perm[len(left):], right)]
                if not eq_balanced(lt, rt):
                    cands.append('、'.join(map(str, perm)))
        for i in range(len(coefs)):
            for d in (-1, 1):
                v = coefs[i] + d
                if v > 0:
                    alt = coefs.copy()
                    alt[i] = v
                    lt = [(p, f) for p, (_, f) in zip(alt[:len(left)], left)]
                    rt = [(p, f) for p, (_, f) in zip(alt[len(left):], right)]
                    if not eq_balanced(lt, rt):
                        cands.append('、'.join(map(str, alt)))
        wrongs = pick_strs(cands, 3, avoid={correct})
        if len(wrongs) < 3:
            continue
        opts, ans = shuffled(correct, wrongs)
        add('reaction_canyon', lv, all_tpl([
            f'化学方程式 {text} 中，横线上应依次填入的系数是？',
            f'把方程式 {text} 配平，横线上的系数依次为？',
            f'配平：{text}，系数依次是？',
        ]), opts, ans,
            f'按原子守恒逐个元素配平：正确系数为 {correct}，方程式为 {eq_display(left, right, cond)}。')


# 方程式计算：(给名, 给式, 给系数, 问名, 问式, 问系数, 展示方程式, 质量列表)
EQ_CALC = [
    ('碳', 'C', 1, '氧气', 'O2', 1, 'C + O₂ →点燃 CO₂', [12, 24, 6], '需要'),
    ('氢气', 'H2', 2, '氧气', 'O2', 1, '2H₂ + O₂ →点燃 2H₂O', [4, 8], '需要'),
    ('氧气', 'O2', 1, '氢气', 'H2', 2, '2H₂ + O₂ →点燃 2H₂O', [32], '需要'),
    ('甲烷', 'CH4', 1, '氧气', 'O2', 2, 'CH₄ + 2O₂ →点燃 CO₂ + 2H₂O', [16, 8], '需要'),
    ('甲烷', 'CH4', 1, '二氧化碳', 'CO2', 1, 'CH₄ + 2O₂ →点燃 CO₂ + 2H₂O', [16], '生成'),
    ('过氧化氢', 'H2O2', 2, '氧气', 'O2', 1, '2H₂O₂ →MnO₂ 2H₂O + O₂↑', [68, 34, 17], '生成'),
    ('氯酸钾', 'KClO3', 2, '氧气', 'O2', 3, '2KClO₃ →MnO₂、Δ 2KCl + 3O₂↑', [245, 122.5], '生成'),
    ('高锰酸钾', 'KMnO4', 2, '氧气', 'O2', 1, '2KMnO₄ →Δ K₂MnO₄ + MnO₂ + O₂↑', [316, 158], '生成'),
    ('碳酸钙', 'CaCO3', 1, '二氧化碳', 'CO2', 1, 'CaCO₃ →高温 CaO + CO₂↑', [100, 50, 25, 200], '生成'),
    ('锌', 'Zn', 1, '氢气', 'H2', 1, 'Zn + H₂SO₄ → ZnSO₄ + H₂↑', [65, 6.5, 13], '生成'),
    ('铁', 'Fe', 1, '氢气', 'H2', 1, 'Fe + H₂SO₄ → FeSO₄ + H₂↑', [56, 5.6, 28], '生成'),
    ('铁', 'Fe', 1, '铜', 'Cu', 1, 'Fe + CuSO₄ → FeSO₄ + Cu', [56, 5.6, 2.8], '生成'),
    ('氧化铁', 'Fe2O3', 1, '铁', 'Fe', 2, 'Fe₂O₃ + 3CO →高温 2Fe + 3CO₂', [160, 80, 16], '生成'),
    ('氧化铜', 'CuO', 1, '铜', 'Cu', 1, 'H₂ + CuO →Δ Cu + H₂O', [80, 8], '生成'),
    ('二氧化碳', 'CO2', 1, '碳酸钙', 'CaCO3', 1, 'CO₂ + Ca(OH)₂ → CaCO₃↓ + H₂O', [44, 4.4, 2.2], '生成'),
    ('氢氧化钠', 'NaOH', 2, '硫酸钠', 'Na2SO4', 1, '2NaOH + H₂SO₄ → Na₂SO₄ + 2H₂O', [80, 8, 4], '生成'),
    ('一氧化碳', 'CO', 3, '铁', 'Fe', 2, 'Fe₂O₃ + 3CO →高温 2Fe + 3CO₂', [84, 28], '生成'),
    ('碳', 'C', 1, '铜', 'Cu', 2, 'C + 2CuO →高温 2Cu + CO₂↑', [12], '生成'),
    ('水', 'H2O', 2, '氢气', 'H2', 2, '2H₂O →通电 2H₂↑ + O₂↑', [36, 18], '生成'),
    ('镁', 'Mg', 1, '氧化镁', 'MgO', 1, '2Mg + O₂ →点燃 2MgO', [24, 48], '生成'),
    ('铝', 'Al', 2, '氢气', 'H2', 3, '2Al + 3H₂SO₄ → Al₂(SO₄)₃ + 3H₂↑', [54, 27], '生成'),
    ('碳酸钙', 'CaCO3', 1, '氧化钙', 'CaO', 1, 'CaCO₃ →高温 CaO + CO₂↑', [100, 50], '生成'),
]


def gen_eq_calc():
    lv = 3
    for gname, gf, gc, aname, af, ac, disp, masses, verb in EQ_CALC:
        mg, ma = M(gf), M(af)
        factor = ac * ma / (gc * mg)
        for mgiven in masses:
            ask = mgiven * factor
            if ask <= 0:
                continue
            wrong_cands = [
                mgiven / mg * ma,
                mgiven * mg / ma,
                mgiven * (gc * mg) / (ac * ma),
                ask * 2, ask / 2,
            ]
            wrongs = pick_nums(ask, wrong_cands, lo=0.2, hi=5.0, min_val=0.05)
            if len(wrongs) < 3:
                continue
            opts, ans = with_unit(f'{fmt(ask)} g', wrongs, ' g')
            add('reaction_canyon', lv,
                f'已知反应 {disp}。现有 {fmt(mgiven)} g {gname} 完全反应，{verb} {aname} 的质量是？',
                opts, ans,
                f'{fmt(mgiven)} g {gname} 的物质的量 = {fmt(mgiven)} ÷ {fmt(mg)} = '
                f'{fmt(mgiven / mg)} mol；由系数比 {gc}∶{ac}，{aname} 为 '
                f'{fmt(mgiven / mg * gc / ac * ac / gc * (ac / gc)) if False else fmt(mgiven / mg * ac / gc)} mol；'
                f'质量 = ×{fmt(ma)} = {fmt(ask)} g。')


MASS_CONS_SETS = [(5, 20, 12), (8, 4, 10), (15, 5, 9), (6, 2, 4), (24, 16, 30),
                  (3, 9, 6), (12, 10, 7), (20, 8, 25), (7, 13, 15), (9, 6, 10),
                  (14, 4, 16), (18, 2, 11), (25, 5, 20), (11, 7, 3), (4, 4, 1),
                  (16, 9, 21), (13, 6, 17), (2, 21, 15), (30, 12, 33), (21, 5, 18)]


def gen_mass_conservation():
    lv = 2
    for a, b, c in MASS_CONS_SETS:
        d = a + b - c
        wrong_cands = [a + b, a - c, b - c, a, d + 2, d - 2, a + c]
        wrongs = pick_nums(d, wrong_cands, lo=0.25, hi=6.0, min_val=0.5)
        if len(wrongs) < 3:
            continue
        opts, ans = with_unit(f'{d} g', wrongs, ' g')
        add('reaction_canyon', lv, all_tpl([
            f'{a} g A 与 {b} g B 恰好完全反应，生成 {c} g C 和 D，则 D 的质量为？',
            f'根据质量守恒定律：{a} g A 与 {b} g B 恰好完全反应生成 {c} g C，同时生成 D 的质量是？',
        ]), opts, ans,
            f'参加反应的各物质质量总和等于生成物质量总和：m(D) = {a} + {b} − {c} = {d} g。')
    facts = [
        ('化学反应前后一定不变的是？', '原子种类与原子数目', ['分子种类', '物质种类', '分子个数'],
         '化学变化是原子的重新组合，原子种类、数目、质量都不变；分子和物质种类一定改变。'),
        ('化学反应前后一定发生改变的是？', '分子种类与物质种类', ['原子种类', '原子数目', '元素种类'],
         '有新物质生成意味着分子（物质）种类改变；原子层面不变。'),
        ('化学反应前后可能改变的是？', '分子的数目', ['原子的数目', '元素的种类', '物质的总质量'],
         '如 H₂ + Cl₂ → 2HCl 分子数不变，而 2H₂ + O₂ → 2H₂O 分子数减少。'),
        ('质量守恒定律的适用范围是？', '一切化学变化', ['只有化合反应', '只有物理变化', '只有气体参与的反应'],
         '任何化学反应都遵守质量守恒定律，与反应类型无关。'),
        ('蜡烛在空气中燃烧后固体蜡烛变少，是否违反质量守恒定律？', '不违反，生成的 CO₂ 和水蒸气逸散到空气中', ['违反，质量减少了', '违反，蜡烛消失了', '不违反，因为蜡烛不算物质'],
         '把参加反应的氧气、生成的 CO₂ 和水蒸气都计算在内，总质量仍然守恒。'),
        ('镁条在空气中完全燃烧后，剩余固体质量比原镁条大，原因是？', '氧气参加了反应，生成氧化镁', ['镁变成了更重的物质', '质量守恒定律不成立', '空气中的氮气被吸收'],
         '2Mg + O₂ → 2MgO，参加反应的氧气质量加到了固体上。'),
        ('化学反应前后，各物质的质量总和？', '相等', ['变大', '变小', '无法确定'],
         '这就是质量守恒定律：参加反应的各物质质量总和等于反应后生成的各物质质量总和。'),
        ('用质量守恒定律解释：水电解生成氢气和氧气，反应前后不变的微粒是？', '氢原子和氧原子', ['水分子', '氢分子', '氧分子'],
         '化学变化中分子分裂为原子，原子种类和数目不变：氢、氧原子不变。'),
    ]
    for q, correct, wrongs, expl in facts:
        wrongs3 = pick_strs(wrongs, 3, avoid={correct})
        opts, ans = shuffled(correct, wrongs3)
        add('reaction_canyon', lv, q, opts, ans, expl)


def gen_reaction_types():
    lv = 2
    desc_by_type = {}
    for desc, typ, cond, eq in REACTIONS:
        desc_by_type.setdefault(typ, []).append(desc)
    basic = ['化合', '分解', '置换', '复分解']
    for desc, typ, cond, eq in REACTIONS:
        wrongs_pool = [t + '反应' for t in basic if t != typ]
        if typ == 'none':
            correct = '不属于四种基本反应类型'
            wrongs_pool = [t + '反应' for t in basic]
        else:
            correct = typ + '反应'
        wrongs = pick_strs(wrongs_pool, 3, avoid={correct})
        opts, ans = shuffled(correct, wrongs)
        add('reaction_canyon', lv, all_tpl([
            f'反应「{desc}」属于哪种基本反应类型？',
            f'从基本反应类型看，「{desc}」属于？',
            f'「{desc}」的基本反应类型是？',
        ]), opts, ans,
            f'{desc}：{eq}。' + ('该反应不属于化合、分解、置换、复分解四种基本类型。' if typ == 'none'
                              else f'符合{typ}反应的特征：' +
                                   {'化合': '多变一', '分解': '一变多',
                                    '置换': '单质+化合物→新单质+新化合物',
                                    '复分解': '两种化合物互相交换成分'}[typ] + '。'))
    for t in basic:
        pool = desc_by_type.get(t, [])
        others = [d for tt, ds in desc_by_type.items() if tt != t for d in ds]
        if not pool or len(others) < 3:
            continue
        correct = rng.choice(pool)
        wrongs = pick_strs(others, 3)
        opts, ans = shuffled(correct, wrongs)
        add('reaction_canyon', lv, f'下列反应属于{t}反应的是？', opts, ans,
            f'「{correct}」是{t}反应。')
        not_t = rng.choice(others)
        wrongs2 = pick_strs(pool, 3, avoid={not_t})
        opts, ans = shuffled(not_t, wrongs2)
        add('reaction_canyon', lv, f'下列反应中不属于{t}反应的是？', opts, ans,
            f'「{not_t}」不属于{t}反应。')


def gen_products():
    for q, correct, wrongs, expl in PRODUCT_ITEMS:
        wrongs3 = pick_strs(wrongs, 3, avoid={correct})
        opts, ans = shuffled(correct, wrongs3)
        add('reaction_canyon', 1 if '充分燃烧的产物' in q or '燃烧的产物是' in q else 2,
            q, opts, ans, expl)


def gen_phenomena():
    lv = 2
    for subject, phen, wrongs, expl in PHENOMENON_ITEMS:
        wrongs3 = pick_strs(wrongs, 3, avoid={phen})
        opts, ans = shuffled(phen, wrongs3)
        add('reaction_canyon', lv, f'{subject}的现象是？', opts, ans, expl)
    rev = [
        ('在氧气中剧烈燃烧、火星四射，生成黑色固体的物质是？', '铁丝', ['镁条', '硫粉', '红磷'],
         '铁丝在氧气中剧烈燃烧、火星四射，生成黑色 Fe₃O₄。'),
        ('在氧气中发出耀眼白光、生成白色固体的物质是？', '镁条', ['铁丝', '硫粉', '红磷'],
         '镁条燃烧发出耀眼白光并生成白色氧化镁；铁丝火星四射、硫是蓝紫色火焰、红磷产生白烟。'),
        ('燃烧时产生大量白烟的物质是？', '红磷', ['硫粉', '铁丝', '氢气'],
         '红磷燃烧生成五氧化二磷固体小颗粒，即白烟。'),
        ('燃烧只生成水、被认为是最清洁燃料的气体是？', '氢气', ['一氧化碳', '甲烷', '乙炔'],
         '氢气燃烧产物只有水，无污染。'),
        ('在氧气中燃烧发出明亮蓝紫色火焰的物质是？', '硫', ['镁条', '铁丝', '红磷'],
         '硫在氧气中燃烧发出明亮的蓝紫色火焰，在空气中为淡蓝色。'),
    ]
    for q, correct, wrongs, expl in rev:
        wrongs3 = pick_strs(wrongs, 3, avoid={correct})
        opts, ans = shuffled(correct, wrongs3)
        add('reaction_canyon', lv, q, opts, ans, expl)


def gen_conditions():
    for q, wrongs, correct, expl in CONDITION_ITEMS:
        wrongs3 = pick_strs(wrongs, 3, avoid={correct})
        opts, ans = shuffled(correct, wrongs3)
        add('reaction_canyon', 2, q, opts, ans, expl)


def gen_fire():
    lv = 2
    pool = ['清除（隔离）可燃物', '隔绝氧气（助燃物）', '降低温度到可燃物着火点以下']
    for scene, principle, expl in FIRE_ITEMS:
        wrongs = pick_strs([p for p in pool if p != principle] +
                           ['降低可燃物的着火点', '用水把火冲散'], 3, avoid={principle})
        opts, ans = shuffled(principle, wrongs)
        add('reaction_canyon', lv, f'「{scene}」采用的灭火原理是？', opts, ans, expl)
    extras = [
        ('燃烧需要的三个条件是？', '可燃物、与氧气接触、温度达到着火点',
         ['可燃物、催化剂、灯光', '光照、可燃物、风', '氧气、氮气、可燃物'],
         '三个条件缺一不可：可燃物、助燃剂（氧气）、温度达到着火点。'),
        ('下列关于燃烧的说法正确的是？', '燃烧是发光、放热的剧烈氧化反应',
         ['燃烧一定需要点燃才能发生', '燃烧一定有火焰', '燃烧一定有氧气参加，无例外'],
         '燃烧是发光放热的剧烈氧化反应；有的燃烧可自燃发生（如白磷自燃）。'),
        ('白磷着火点只有 40 ℃，往盛有 80 ℃ 热水的白磷表面通入氧气，白磷会？', '燃烧起来',
         ['不燃烧，因为水没有着火点', '先熔化后消失，不燃烧', '爆炸，无法控制'],
         '温度已达着火点，再与氧气接触，满足燃烧条件，白磷会在水下燃烧。'),
        ('铜片上的白磷燃烧而红磷不燃烧，说明？', '白磷的着火点比红磷低', ['红磷不能燃烧', '白磷比红磷轻', '红磷与氧气不接触'],
         '同温度下白磷达到着火点而红磷没有，说明白磷着火点（约 40 ℃）远低于红磷（约 240 ℃）。'),
        ('下列属于缓慢氧化的是？', '动植物的呼吸作用', ['木炭燃烧', '铁丝在氧气中燃烧', '瓦斯爆炸'],
         '缓慢氧化进行得很缓慢、不发光：呼吸作用、食物腐烂、酿酒、生锈等都属于缓慢氧化。'),
        ('下列属于缓慢氧化的是？', '食物腐烂变质', ['蜡烛燃烧', '天然气燃烧', '火药爆炸'],
         '食物腐烂是缓慢进行的氧化反应。'),
        ('自燃（如堆积的油布自燃）的原因是？', '缓慢氧化积累的热量使温度达到着火点', ['空气湿度太小', '太阳照射', '物质本身温度很高'],
         '缓慢氧化放热且散热不畅，热量积累到着火点即自燃。'),
        ('缓慢氧化与燃烧的共同点是？', '都是氧化反应，都放出热量', ['都发光', '都剧烈', '都不放热'],
         '二者本质都是氧化反应并放热，区别在于反应剧烈程度与是否发光。'),
        ('关于催化剂的说法正确的是？', '催化剂能改变化学反应速率，自身质量和化学性质在反应前后不变',
         ['催化剂一定加快反应速率', '催化剂的质量和化学性质都会改变', '加了催化剂反应一定更彻底'],
         '催化剂「一变两不变」：改变速率（可加快或减慢），质量和化学性质不变。'),
        ('在过氧化氢分解制氧气中，二氧化锰是？', '催化剂', ['反应物', '生成物', '干燥剂'],
         'MnO₂ 起催化作用，反应前后质量和化学性质不变。'),
        ('加入催化剂后，生成物的质量会？', '不变', ['增加', '减少', '先增后减'],
         '催化剂只改速率不改产量，生成物质量由反应物质量决定。'),
        ('下列关于爆炸的说法正确的是？', '可燃性气体与空气混合达到爆炸极限，遇明火可能爆炸',
         ['爆炸都是化学变化', '只要点燃就一定爆炸', '爆炸只发生在密闭容器中'],
         '加油站、面粉厂严禁烟火，就是为了防止可燃物达到爆炸极限遇火爆炸。'),
        ('加油站必须张贴「严禁烟火」标志，是因为？', '防止汽油蒸气与空气混合遇明火发生爆炸', ['防止汽油被点燃浪费', '防止污染环境', '防止静电使机器损坏'],
         '汽油蒸气与空气混合达到爆炸极限，遇明火会剧烈爆炸。'),
        ('下列措施中，能使燃烧停止的是？', '移走可燃物', ['降低氧气的浓度到燃烧仍可进行的水平', '提高环境温度', '增加氧气供应'],
         '破坏燃烧三条件之一即可灭火；移走可燃物、隔绝氧气、降温到着火点以下都能灭火。'),
    ]
    for q, correct, wrongs, expl in extras:
        wrongs3 = pick_strs(wrongs, 3, avoid={correct})
        opts, ans = shuffled(correct, wrongs3)
        add('reaction_canyon', lv, q, opts, ans, expl)


def gen_redox():
    lv = 3
    for rxn, oxidizer, reducer, expl in REDOX_ITEMS:
        wrongs = pick_strs([reducer, 'MnO₂（催化剂）', '水', '反应条件'], 3, avoid={oxidizer})
        opts, ans = shuffled(oxidizer, wrongs)
        add('reaction_canyon', lv, f'在反应{rxn}中，作氧化剂的是？', opts, ans,
            expl + '氧化剂被还原，还原剂被氧化。')
        wrongs = pick_strs([oxidizer, 'MnO₂（催化剂）', '水', '生成物'], 3, avoid={reducer})
        opts, ans = shuffled(reducer, wrongs)
        add('reaction_canyon', lv, f'在反应{rxn}中，作还原剂的是？', opts, ans,
            expl + '还原剂失氧/失电子被氧化。')
    elem_wrongs = {
        '氯': ['氧', '钾', '氢'], '氧': ['氯', '钾', '钠'], '氢': ['氧', '水', '碳'],
        '碳': ['氧', '铜', '氢'], '铜': ['碳', '氧', '铁'],
        '盐酸中的氢': ['铁', '氯', '氧'],
    }
    for q, elem, state, expl in REDOX_ELEM_ITEMS:
        wrongs3 = pick_strs(elem_wrongs.get(elem, ['氧', '氢', '碳']), 3, avoid={elem})
        opts, ans = shuffled(elem, wrongs3)
        add('reaction_canyon', lv, q, opts, ans, expl)
    concepts = [
        ('在氧化还原反应中，失去氧（或电子）的物质发生的变化是？', '被还原', ['被氧化', '不变化', '既被氧化又被还原'],
         '氧化剂失去氧、得到电子，被还原；还原剂得到氧、失去电子，被氧化。'),
        ('氧化还原反应的特征（判断依据）是？', '元素化合价发生升降', ['一定有氧气参加', '一定是化合反应', '一定生成沉淀'],
         '有元素化合价升降（电子转移）的反应是氧化还原反应，与是否有氧参加无关。'),
        ('下列反应一定属于氧化还原反应的是？', '置换反应', ['复分解反应', '中和反应', '分解反应'],
         '置换反应有单质参加和生成，化合价一定改变；复分解反应一定不是氧化还原反应。'),
        ('有单质参加的化合反应？', '一定是氧化还原反应', ['一定不是氧化还原反应', '一定是复分解反应', '无法判断'],
         '单质化合价由 0 变为化合物中的价态，必有化合价升降。'),
        ('下列说法正确的是？', '氧化反应不一定属于化合反应', ['氧化反应一定是化合反应', '化合反应一定是氧化反应', '分解反应一定是氧化还原反应'],
         '甲烷燃烧是氧化反应但生成两种物质，不是化合反应；C + O₂ 是化合且氧化。'),
        ('CO₂ 与水反应生成碳酸，该反应？', '不是氧化还原反应', ['是氧化还原反应', '是置换反应', '是分解反应'],
         '各元素化合价均无变化，不是氧化还原反应。'),
    ]
    for q, correct, wrongs, expl in concepts:
        wrongs3 = pick_strs(wrongs, 3, avoid={correct})
        opts, ans = shuffled(correct, wrongs3)
        add('reaction_canyon', lv, q, opts, ans, expl)


EQ_WRONG_SETS = [
    ('镁条在空气中燃烧', '2Mg + O₂ →点燃 2MgO',
     ['Mg + O₂ →点燃 MgO', '2Mg + O₂ →点燃 2MgO₂', 'Mg + O₂ →点燃 MgO₂'],
     '正确方程式需配平且产物为 MgO：2Mg + O₂ →点燃 2MgO。'),
    ('铁丝在氧气中燃烧', '3Fe + 2O₂ →点燃 Fe₃O₄',
     ['Fe + O₂ →点燃 Fe₃O₄', '3Fe + 2O₂ →点燃 Fe₂O₃', '4Fe + 3O₂ →点燃 2Fe₂O₃'],
     '铁在氧气中燃烧生成 Fe₃O₄：3Fe + 2O₂ →点燃 Fe₃O₄。'),
    ('铁与稀盐酸反应', 'Fe + 2HCl → FeCl₂ + H₂↑',
     ['Fe + 2HCl → FeCl₃ + H₂↑', 'Fe + HCl → FeCl₂ + H₂↑', '2Fe + 6HCl → 2FeCl₃ + 3H₂↑'],
     '铁与稀酸反应生成 +2 价亚铁盐：Fe + 2HCl → FeCl₂ + H₂↑。'),
    ('加热高锰酸钾制氧气', '2KMnO₄ →Δ K₂MnO₄ + MnO₂ + O₂↑',
     ['KMnO₄ →Δ K₂MnO₄ + MnO₂ + O₂↑', '2KMnO₄ →Δ K₂MnO₄ + MnO₂ + 2O↑', '2KMnO₄ →Δ 2K₂MnO₄ + MnO₂ + O₂↑'],
     '2KMnO₄ →Δ K₂MnO₄ + MnO₂ + O₂↑，注意配平与气体符号。'),
    ('加热氯酸钾（二氧化锰催化）制氧气', '2KClO₃ →MnO₂、Δ 2KCl + 3O₂↑',
     ['KClO₃ →KCl + O₂↑', '2KClO₃ →MnO₂、Δ 2KCl + 2O₂↑', '2KClO₃ →MnO₂、Δ 2KClO + 3O₂↑'],
     '2KClO₃ →MnO₂、Δ 2KCl + 3O₂↑。'),
    ('过氧化氢分解', '2H₂O₂ →MnO₂ 2H₂O + O₂↑',
     ['H₂O₂ →MnO₂ H₂↑ + O₂↑', '2H₂O₂ → 2H₂O + O₂↑（未注明催化剂）', 'H₂O₂ →MnO₂ H₂O + O↑'],
     '2H₂O₂ →MnO₂ 2H₂O + O₂↑，催化剂 MnO₂ 应注明。'),
    ('碳酸钙与稀盐酸反应', 'CaCO₃ + 2HCl → CaCl₂ + H₂O + CO₂↑',
     ['CaCO₃ + HCl → CaCl + H₂O + CO₂↑', 'CaCO₃ + 2HCl → CaCl₂ + H₂O₂ + CO₂↑', 'CaCO₃ + HCl → CaCl₂ + H₂O + CO₂↑'],
     'CaCO₃ + 2HCl → CaCl₂ + H₂O + CO₂↑，注意配平。'),
    ('电解水', '2H₂O →通电 2H₂↑ + O₂↑',
     ['H₂O →通电 H₂↑ + O₂↑', '2H₂O →通电 2H₂ + O₂（缺气体符号）', 'H₂O →通电 H₂↑ + O₂↑'],
     '2H₂O →通电 2H₂↑ + O₂↑，注意配平与「↑」。'),
    ('木炭还原氧化铜', 'C + 2CuO →高温 2Cu + CO₂↑',
     ['C + CuO →高温 Cu + CO₂↑', 'C + CuO →高温 Cu + CO↑', '2C + CuO →高温 2Cu + CO₂↑'],
     'C + 2CuO →高温 2Cu + CO₂↑。'),
    ('氢气还原氧化铜', 'H₂ + CuO →Δ Cu + H₂O',
     ['2H₂ + CuO →Δ 2Cu + H₂O', 'H₂ + CuO →Δ Cu + H₂O₂', 'H₂ + 2CuO →Δ 2Cu + H₂O'],
     'H₂ + CuO →Δ Cu + H₂O。'),
    ('一氧化碳还原氧化铁', 'Fe₂O₃ + 3CO →高温 2Fe + 3CO₂',
     ['Fe₂O₃ + CO →高温 Fe + CO₂', 'Fe₂O₃ + 3CO →高温 Fe + 3CO₂', 'Fe₂O₃ + 3CO →高温 2Fe + 3CO'],
     'Fe₂O₃ + 3CO →高温 2Fe + 3CO₂。'),
    ('锌与稀硫酸反应', 'Zn + H₂SO₄ → ZnSO₄ + H₂↑',
     ['Zn + H₂SO₄ → ZnSO₄ + O₂↑', 'Zn + 2H₂SO₄ → 2ZnSO₄ + 2H₂↑', 'Zn + H₂SO₄ → ZnSO₃ + H₂O'],
     'Zn + H₂SO₄ → ZnSO₄ + H₂↑，稀硫酸与锌生成氢气。'),
]


def gen_eq_wrong():
    lv = 3
    for desc, correct, wrongs, expl in EQ_WRONG_SETS:
        wrongs3 = pick_strs(wrongs, 3, avoid={correct})
        opts, ans = shuffled(correct, wrongs3)
        add('reaction_canyon', lv, f'「{desc}」的化学方程式书写正确的是？', opts, ans, expl)


ACT_STRONG = [(['钾', '钙', '钠', '镁'], '钾'), (['钠', '镁', '铝', '锌'], '钠'),
              (['镁', '铝', '锌', '铁'], '镁'), (['铝', '锌', '铁', '铜'], '铝'),
              (['锌', '铁', '锡', '铅'], '锌'), (['铁', '铜', '银', '金'], '铁'),
              (['镁', '铁', '铜', '银'], '镁'), (['钙', '钠', '镁', '铝'], '钙')]
ACT_ACID = [('锌', ['铜', '银', '金']), ('铁', ['铜', '银', '汞']),
            ('镁', ['银', '铂', '金']), ('铝', ['铜', '汞', '银']),
            ('铅', ['铜', '银', '金']), ('钙', ['汞', '银', '金']),
            ('钠', ['铜', '银', '铂']), ('钾', ['铜', '汞', '银'])]
ACT_NO = [('铜', ['锌', '铁', '镁']), ('银', ['铝', '锌', '铁']),
          ('金', ['镁', '锌', '铁']), ('汞', ['锌', '铁', '钙']),
          ('铂', ['镁', '铝', '锌']), ('铜', ['钠', '钾', '钙'])]
ACT_DISPLACE = [('铁', '硫酸铜溶液', True), ('铜', '硫酸亚铁溶液', False),
                ('铜', '硝酸银溶液', True), ('银', '硫酸铜溶液', False),
                ('锌', '硫酸铜溶液', True), ('铜', '硫酸锌溶液', False),
                ('镁', '硫酸锌溶液', True), ('铁', '硫酸锌溶液', False),
                ('铝', '硫酸铜溶液', True), ('铜', '硫酸铝溶液', False),
                ('锌', '硫酸亚铁溶液', True), ('铁', '硫酸镁溶液', False),
                ('铝', '硫酸锌溶液', True), ('锌', '硝酸银溶液', True),
                ('铜', '稀盐酸', False), ('铁', '稀盐酸', True)]
ACT_ORDER = [
    ('把铁钉放入硫酸铜溶液中，铁钉表面析出红色固体；把铜丝放入硝酸银溶液中，铜丝表面析出银白色固体。三种金属活动性由强到弱的顺序是？',
     '铁 > 铜 > 银', ['铜 > 铁 > 银', '银 > 铁 > 铜', '铜 > 银 > 铁'],
     '铁能置换铜说明 Fe > Cu；铜能置换银说明 Cu > Ag。'),
    ('锌粒放入硫酸镁溶液中无现象；镁条放入硫酸锌溶液中，镁条表面析出金属；锌粒放入硫酸铜溶液中析出红色固体。三种金属活动性由强到弱是？',
     '镁 > 锌 > 铜', ['锌 > 镁 > 铜', '铜 > 锌 > 镁', '镁 > 铜 > 锌'],
     '镁置换锌说明 Mg > Zn；锌置换铜说明 Zn > Cu。'),
    ('把铜丝放入稀盐酸中无气泡；把铁钉放入稀盐酸中有气泡。判断金属活动性顺序？',
     '铁 > 氢 > 铜', ['铜 > 氢 > 铁', '铁 > 铜 > 氢', '氢 > 铁 > 铜'],
     '铁能置换酸中氢（Fe > H），铜不能（H > Cu）。'),
    ('钠块放入冷水中剧烈反应，镁条放入热水中缓慢反应，铜丝与热水不反应。三种金属活动性由强到弱是？',
     '钠 > 镁 > 铜', ['镁 > 钠 > 铜', '铜 > 镁 > 钠', '钠 > 铜 > 镁'],
     '反应越剧烈金属越活泼：钠 > 镁 > 铜。'),
]


def gen_activity():
    lv = 2
    for q, correct, wrongs, expl in ACT_ORDER:
        wrongs3 = pick_strs(wrongs, 3, avoid={correct})
        opts, ans = shuffled(correct, wrongs3)
        add('reaction_canyon', 3, q, opts, ans, expl)
    for group, strongest in ACT_STRONG:
        wrongs3 = pick_strs([m for m in group if m != strongest], 3)
        opts, ans = shuffled(strongest, wrongs3)
        add('reaction_canyon', lv, f'下列金属中活动性最强的是？', opts, ans,
            f'金属活动性顺序：钾钙钠镁铝、锌铁锡铅（氢）、铜汞银铂金，{strongest}排在最前。')
    for m, wrongs in ACT_ACID:
        wrongs3 = pick_strs(wrongs, 3, avoid={m})
        opts, ans = shuffled(m, wrongs3)
        add('reaction_canyon', lv, '下列金属能与稀盐酸反应放出氢气的是？', opts, ans,
            f'{m}排在氢之前，能置换酸中的氢；氢后金属不能。')
    for m, wrongs in ACT_NO:
        wrongs3 = pick_strs(wrongs, 3, avoid={m})
        opts, ans = shuffled(m, wrongs3)
        add('reaction_canyon', lv, '下列金属不能与稀硫酸反应放出氢气的是？', opts, ans,
            f'{m}排在氢之后，不能置换酸中的氢。')
    for m, sol, can in ACT_DISPLACE:
        correct = '能发生置换反应' if can else '不能发生反应'
        wrongs = pick_strs(['不能发生反应', '能发生化合反应', '能发生复分解反应', '能发生分解反应'],
                           3, avoid={correct})
        opts, ans = shuffled(correct, wrongs)
        verb = '能否' if can else '能否'
        add('reaction_canyon', lv, f'把{m}放入{sol}中，能否发生置换反应？', opts, ans,
            f'{m}与{sol}：' + (f'{m}比盐中金属活泼，能置换（{correct}）。' if can
                            else f'{m}不如盐中金属活泼，不能置换。'))
    for m in ('铜', '银', '金', '汞'):
        wrongs3 = pick_strs(['锌', '铁', '镁', '铝', '钠', '钙', '钾'], 3, avoid={m})
        opts, ans = shuffled(m, wrongs3)
        add('reaction_canyon', lv, '金属活动性顺序中，位于氢之后的金属是？', opts, ans,
            f'{m}排在氢（H）之后，不能置换稀酸中的氢。')


def gen_metathesis():
    lv = 3
    for desc, can, expl in METATHESIS_ITEMS:
        correct = '能发生' if can else '不能发生'
        wrongs = pick_strs(['不能发生', '只有加热才能发生', '只有通电才能发生', '必须加催化剂才能发生'],
                           2, avoid={correct})
        opts, ans = shuffled(correct, wrongs)
        add('reaction_canyon', lv, f'将{desc}，能发生复分解反应吗？', opts, ans,
            expl + '复分解反应发生条件：生成物中有沉淀、气体或水。')
    extras = [
        ('复分解反应发生的条件是？', '生成物中有沉淀、气体或水', ['有单质生成', '有电子转移', '反应物必须都是气体'],
         '两种化合物交换成分，生成沉淀、气体或水（降低离子浓度）反应才能发生。'),
        ('下列反应属于复分解反应的是？', '盐酸与氢氧化钠溶液反应', ['碳与氧化铜反应', '铁与氧气反应', '水通电分解'],
         'NaOH + HCl → NaCl + H₂O 交换成分生成水，是复分解反应；其余分别属于置换、化合、分解。'),
        ('下列关于中和反应的说法正确的是？', '中和反应是酸与碱作用生成盐和水的反应', ['中和反应一定放热以外还生成气体', '中和反应都属于复分解反应以外的类型', '中和反应不需要酸和碱'],
         '中和反应是复分解反应的一种：酸 + 碱 → 盐 + 水，通常放热。'),
        ('向氢氧化钠溶液中滴加酚酞，溶液变红；再逐滴加入稀盐酸至过量，现象是？', '红色逐渐褪去',
         ['红色加深', '产生白色沉淀', '冒出大量气泡'],
         'NaOH 被盐酸中和，碱性消失，酚酞在酸性和中性溶液中为无色。'),
        ('酸碱中和反应的实质是？', '酸中的氢离子与碱中的氢氧根离子结合生成水', ['氢原子与氧原子结合', '电子转移', '分子重新排列'],
         'H⁺ + OH⁻ → H₂O 是中和反应的离子本质。'),
        ('被蚊虫叮咬（蚁酸）后涂抹含碱性物质（如肥皂水）可以止痒，原理是？', '中和反应', ['置换反应', '化合反应', '分解反应'],
         '碱性物质中和蚁酸，减轻刺激，属于中和反应的应用。'),
        ('用熟石灰改良酸性土壤，利用的性质是？', '熟石灰能与土壤中的酸性物质发生中和反应', ['熟石灰能溶于水放出大量热', '熟石灰是蓝色固体', '熟石灰能与水反应生成氧气'],
         'Ca(OH)₂ 呈碱性，中和土壤酸性，成本低。'),
        ('测定溶液酸碱度（pH）最简便的方法是？', '使用 pH 试纸', ['用酚酞指示剂', '用石蕊试液', '品尝味道'],
         'pH 试纸可读出 pH 值（酸碱度）；指示剂只能判断酸碱性。'),
        ('某溶液 pH = 3，滴入紫色石蕊试液后颜色是？', '变红', ['变蓝', '变紫', '褪色'],
         'pH < 7 呈酸性，石蕊遇酸变红。'),
        ('向 pH = 5 的盐酸中不断加水稀释，pH 的变化是？', '逐渐增大并接近 7，但不会等于 7',
         ['逐渐减小', '一直增大到 14', '保持不变'],
         '稀释酸性减弱 pH 增大，无限稀释也只能无限接近 7。'),
    ]
    for q, correct, wrongs, expl in extras:
        wrongs3 = pick_strs(norm_wrongs(wrongs), 3, avoid={correct})
        opts, ans = shuffled(correct, wrongs3)
        add('reaction_canyon', lv, q, opts, ans, expl)


def gen_electrolysis():
    lv = 2
    items = [
        ('电解水时，与电源正极相连的试管内产生的气体是？', '氧气', ['氢气', '氮气', '二氧化碳'],
         '「正氧负氢」：正极产生氧气，负极产生氢气，体积比约 1∶2。'),
        ('电解水时，氢气与氧气的体积比约为？', '2∶1', ['1∶2', '1∶8', '2∶8'],
         '负极氢气多、正极氧气少，体积比 V(H₂)∶V(O₂) ≈ 2∶1。'),
        ('电解水时，氢气与氧气的质量比约为？', '1∶8', ['8∶1', '2∶1', '1∶2'],
         '由方程式计算：4 份质量的氢气与 32 份质量的氧气，即 1∶8。'),
        ('电解水实验证明了？', '水由氢元素和氧元素组成',
         ['水由氢气和氧气组成', '水分子中含有氢气和氧气', '水中溶解着氢气和氧气'],
         '化学变化中元素不变：生成氢气和氧气，说明水由氢、氧两种元素组成。'),
    ]
    for q, correct, wrongs, expl in items:
        wrongs3 = pick_strs(norm_wrongs(wrongs), 3, avoid={correct})
        opts, ans = shuffled(correct, wrongs3)
        add('reaction_canyon', lv, q, opts, ans, expl)


# ===========================================================================
# 实验码头
# ===========================================================================
def gen_instruments():
    lv = 1
    uses = [u for _, u, _ in INSTRUMENTS]
    names = [n for n, _, _ in INSTRUMENTS]
    for name, use, expl in INSTRUMENTS:
        wrongs = pick_strs([u for u in uses if u != use], 3)
        opts, ans = shuffled(use, wrongs)
        add('lab_dock', lv, f'实验室中，{name}的主要用途是？', opts, ans, expl)
        wrongs = pick_strs([n2 for n2 in names if n2 != name], 3)
        opts, ans = shuffled(name, wrongs)
        add('lab_dock', lv, f'要完成「{use}」，应选用的仪器是？', opts, ans,
            f'应选用{name}。{expl}')


def gen_lab_operations():
    for q, correct, wrongs, expl, lv in LAB_OPERATIONS:
        wrongs3 = pick_strs(wrongs, 3, avoid={correct})
        opts, ans = shuffled(correct, wrongs3)
        add('lab_dock', lv, q, opts, ans, expl)


def gen_lab_reasons():
    lv = 2
    for q, correct, wrongs, expl in LAB_REASONS:
        wrongs3 = pick_strs(wrongs, 3, avoid={correct})
        opts, ans = shuffled(correct, wrongs3)
        add('lab_dock', lv, q, opts, ans, expl)


def gen_gas_prep():
    for entry in GAS_PREP:
        q, correct, wrongs, expl, lv = norm_fact(entry)
        wrongs3 = pick_strs(wrongs, 3, avoid={correct})
        opts, ans = shuffled(correct, wrongs3)
        add('lab_dock', lv, q, opts, ans, expl)


def gen_purify():
    lv = 3
    for main, imp, reagent, wrongs, expl in PURIFY_ITEMS:
        wrongs3 = pick_strs(wrongs, 3, avoid={reagent})
        opts, ans = shuffled(reagent, wrongs3)
        add('lab_dock', lv,
            f'除去{main}中混有的{imp}，最适宜的方法是？', opts, ans,
            f'除杂原则：不增（不引入新杂质）、不减（不减少主物质）、易分离。{expl}')
        opts, ans = shuffled(reagent, wrongs3)
        add('lab_dock', lv,
            f'要把{main}中混有的{imp}除去，下列做法正确的是？', opts, ans,
            expl)


def gen_separation():
    for q, correct, wrongs, expl, lv in SEPARATION_ITEMS:
        wrongs3 = pick_strs(wrongs, 3, avoid={correct})
        opts, ans = shuffled(correct, wrongs3)
        add('lab_dock', lv, q, opts, ans, expl)


def gen_errors():
    lv = 3
    for scene, result, expl in ERROR_ITEMS:
        if result.startswith('读数'):
            opts_pool = ['读数偏大', '读数偏小', '读数与实际相等', '无法判断']
        elif result.startswith('比读数'):
            opts_pool = ['比读数偏大', '比读数偏小', '与读数相同', '无法判断']
        else:
            opts_pool = ['偏大', '偏小', '无影响', '无法判断']
        opts, ans = shuffled(result, [p for p in opts_pool if p != result])
        add('lab_dock', lv, scene, opts, ans, expl)


def gen_solution_prep():
    lv = 2
    for msol, w in PREP_MASS:
        solute = msol * w / 100
        water = msol - solute
        wrongs = pick_nums(solute, [solute * 2, solute / 2, solute + 5, solute - 5, water],
                           lo=0.3, hi=3.0, min_val=0.5)
        if len(wrongs) >= 3:
            opts, ans = with_unit(fmt(solute) + ' g', wrongs, ' g')
            add('lab_dock', lv,
                f'配制 {msol} g 溶质质量分数为 {w}% 的氯化钠溶液，需称取氯化钠固体的质量是？',
                opts, ans,
                f'溶质质量 = 溶液质量 × 质量分数 = {msol} g × {w}% = {fmt(solute)} g。')
        wrongs = pick_nums(water, [water * 2, water / 2, water + 10, water - 10, solute],
                           lo=0.3, hi=3.0, min_val=0.5)
        if len(wrongs) >= 3:
            opts, ans = with_unit(fmt(water) + ' g', wrongs, ' g')
            add('lab_dock', lv,
                f'配制 {msol} g 溶质质量分数为 {w}% 的氯化钠溶液，需要水的质量是？',
                opts, ans,
                f'水 = {msol} g − {fmt(solute)} g = {fmt(water)} g（溶剂质量 = 溶液质量 − 溶质质量）。')
    for a, b in SOLN_PAIRS:
        w = a / (a + b)
        correct = pct(w)
        w100 = w * 100
        cands = [a / b * 100] if a / b < 1 else []
        cands += [w100 * 0.6, w100 * 1.5, w100 / 2, w100 * 1.2]
        wrongs = pick_nums(w100, cands, lo=0.4, hi=2.2)
        wrongs = [fmt(round(float(x), 1)) + '%' for x in wrongs
                  if 0 < float(x) <= 100 and fmt(round(float(x), 1)) + '%' != correct][:3]
        if len(wrongs) < 3:
            continue
        opts, ans = shuffled(correct, wrongs)
        add('lab_dock', lv,
            f'把 {a} g 氯化钠完全溶解在 {b} g 水中，所得溶液中溶质的质量分数是？',
            opts, ans,
            f'质量分数 = 溶质 ÷ 溶液 × 100% = {a} ÷ ({a} + {b}) × 100% = {correct}'
            f'（注意分母是溶液质量，不是溶剂质量）。')
    for c, v, name, f in CVM_SETS:
        m = c * (v / 1000) * M(f)
        wrongs = pick_nums(m, [m * 2, m / 2, m / 10, m * 10, m + 1], lo=0.15, hi=10.0,
                           min_val=0.05)
        if len(wrongs) < 3:
            continue
        opts, ans = with_unit(fmt(m) + ' g', wrongs, ' g')
        add('lab_dock', 3,
            f'配制 {v} mL {fmt(c)} mol/L 的{name}溶液（需容量瓶定容），需称取{name}固体的质量是？',
            opts, ans,
            f'n = cV = {fmt(c)} mol/L × {fmt(v / 1000)} L = {fmt(c * v / 1000)} mol；'
            f'm = nM = {fmt(c * v / 1000)} mol × {fmt(M(f))} g/mol = {fmt(m)} g。')
    steps = [
        ('配制一定溶质质量分数溶液的正确步骤是？', '计算、称量（量取）、溶解（稀释）、装瓶贴标签',
         ['称量、计算、溶解、装瓶', '溶解、称量、计算、装瓶', '装瓶、溶解、称量、计算'],
         '先算后称再溶解，最后装瓶贴标签。'),
        ('配制 50 g 5% 的氯化钠溶液，不需要用到的仪器是？', '酒精灯',
         ['托盘天平', '量筒', '烧杯'], '配制溶液无需加热，不用酒精灯。'),
        ('配制溶液时，量取水应使用的仪器是？', '量筒（接近所需体积的规格）和胶头滴管', ['托盘天平', '蒸发皿', '坩埚'],
         '量筒量取体积，接近刻度时改用胶头滴管滴加。'),
        ('量取 8 mL 水，应选择的量筒规格是？', '10 mL 量筒', ['50 mL 量筒', '100 mL 量筒', '500 mL 量筒'],
         '选择与所量体积最接近的量筒，误差最小。'),
        ('配制溶液过程中，玻璃棒的作用是？', '搅拌，加速氯化钠溶解', ['增大溶解度', '引流', '防止飞溅'],
         '溶解时搅拌加速溶质扩散；溶解度不因搅拌而改变。'),
        ('用容量瓶配制一定物质的量浓度溶液时，定容的正确操作是？', '加水至接近刻度线 1～2 cm 处，改用胶头滴管滴加至凹液面最低处与刻度线相切',
         ['直接加水至刻度线以上', '用滴管加水至凹液面最高处', '晃动容量瓶后再加水到刻度线上方'],
         '视线与刻度线、凹液面最低处相平；过早定容或超过刻度都会造成误差。'),
    ]
    for q, correct, wrongs, expl in steps:
        wrongs3 = pick_strs(norm_wrongs(wrongs), 3, avoid={correct})
        opts, ans = shuffled(correct, wrongs3)
        add('lab_dock', lv, q, opts, ans, expl)


def gen_safety():
    lv = 1
    items = [
        ('酸液溅入眼睛的正确处理方法是？', '立即用大量水冲洗，边洗边眨眼', ['用手揉眼睛', '滴入氢氧化钠溶液中和', '不处理，等自己恢复'],
         '大量水冲洗稀释酸液；绝不能用强碱中和，会造成二次伤害。'),
        ('浓硫酸沾到皮肤上，正确的处理是？', '先用干布拭去，再用大量水冲洗，最后涂 3%～5% 碳酸氢钠溶液',
         ['直接用大量水冲洗', '用氢氧化钠中和', '涂硼酸溶液'],
         '浓硫酸遇水放热，先拭去再冲洗；碳酸氢钠中和残酸（碱沾皮肤则涂硼酸）。'),
        ('下列实验室行为正确的是？', '实验完成后洗手离开', ['在实验室吃东西', '把废液直接倒入下水道', '闻气体时凑近深吸'],
         '实验后必须洗手；废液倒入指定容器；闻气体要扇闻。'),
        ('点燃氢气等可燃性气体前，必须先？', '检验气体的纯度', ['检验气体的颜色', '测量气体体积', '加热试管'],
         '不纯的可燃气体点燃可能爆炸。'),
        ('实验桌上酒精灯被打翻起火，最快捷的灭火方法是？', '用湿抹布盖灭', ['用水冲', '用嘴吹', '用书本扇'],
         '湿抹布隔绝空气并降温；酒精随水流动反而扩大火面。'),
        ('下列加热操作安全的是？', '试管口不对着自己和他人', ['试管口对着同学观察现象', '把试管口对准酒精灯焰心', '加热时用手扶试管口'],
         '液体沸腾喷出会伤人。'),
        ('不能用来作为反应容器的仪器是？', '量筒', ['烧杯', '试管', '锥形瓶'], '量筒只能量取液体体积。'),
        ('实验室里的药品，正确的做法是？', '按实验要求取用，不取多余', ['多取一些带回家做实验', '凭感觉随意取用', '用手直接抓取'],
         '药品按需取用，不得私自带出实验室。'),
        ('用试管加热液体完毕后，正确的做法是？', '放在试管架上自然冷却', ['立即用冷水冲洗', '立即用手拿去称量', '直接放到书本上'],
         '骤冷会炸裂试管，烫伤也会发生。'),
        ('向燃着的酒精灯里添加酒精的危险性在于？', '酒精洒出被引燃，引起火灾', ['只是浪费酒精', '酒精挥发太快', '火焰温度降低'],
         '酒精易燃，火焰可能沿洒出的酒精蔓延，造成火灾。'),
    ]
    for q, correct, wrongs, expl in items:
        wrongs3 = pick_strs(wrongs, 3, avoid={correct})
        opts, ans = shuffled(correct, wrongs3)
        add('lab_dock', lv, q, opts, ans, expl)


# ===========================================================================
# 摩尔海滩
# ===========================================================================
def gen_molar_mass_mole():
    lv = 1
    for name, f in COMPOUNDS:
        m = M(f)
        cnts = counts(f)
        cands = []
        for e in cnts:
            c2 = dict(cnts)
            c2[e] = c2[e] - 1
            if c2[e] > 0:
                v = sum(AM[k] * n for k, n in c2.items())
                if abs(v - m) > 1e-9:
                    cands.append(v)
        wrongs = pick_nums(m, cands + [m * 0.5, m * 1.5], lo=0.4, hi=2.0)
        detail = ' + '.join(f'{n}×{fmt(AM[e])}' for e, n in cnts.items())
        opts, ans = with_unit(f'{fmt(m)} g/mol', wrongs, ' g/mol')
        add('mole_beach', lv, all_tpl([
            f'{name}的摩尔质量是？',
            f'{name}（{sub_f(f)}）的摩尔质量为？',
        ]), opts, ans,
            f'摩尔质量 = 相对分子质量对应值：{detail} = {fmt(m)}，单位是 g/mol。')


def gen_n_from_m():
    lv = 2
    n_pool = []
    for name, f in COMPOUNDS[:44]:
        m_mass = M(f)
        for k in (0.5, 1, 2, 0.25, 4):
            g = m_mass * k
            if g < 0.5 or round(g, 2) != g:
                continue
            n_pool.append((name, f, g, k))
    for name, f, g_val, n in n_pool[:170]:
        m = M(f)
        g = fmt(g_val)
        wrong_cands = [n * 2, n / 2, g_val / 44, g_val / 18, g_val / 32, m / g_val]
        wrongs = pick_nums(n, wrong_cands, lo=0.25, hi=4.0, min_val=0.05)
        if len(wrongs) < 3:
            continue
        opts, ans = with_unit(f'{fmt(n)} mol', wrongs, ' mol')
        add('mole_beach', lv, all_tpl([
            f'{g} g {name}的物质的量是？',
            f'计算：{g} g {name}（{sub_f(f)}）的物质的量为？',
            f'{g} g {name}中含有的物质的量约是？',
        ]), opts, ans,
            f'n = m ÷ M = {g} g ÷ {fmt(m)} g/mol = {fmt(n)} mol。')


def gen_m_from_n():
    lv = 2
    pool = []
    for name, f in COMPOUNDS[:44]:
        m = M(f)
        for n in (0.5, 1, 2, 0.25):
            g = m * n
            if g < 0.5 or round(g, 2) != g:
                continue
            pool.append((name, f, n, g))
    for name, f, n, g in pool[:150]:
        m = M(f)
        wrong_cands = [g * 2, g / 2, n * 44, n * 18, n * 32, g + m]
        wrongs = pick_nums(g, wrong_cands, lo=0.25, hi=4.0, min_val=0.05)
        if len(wrongs) < 3:
            continue
        opts, ans = with_unit(f'{fmt(g)} g', wrongs, ' g')
        add('mole_beach', lv, all_tpl([
            f'{fmt(n)} mol {name}的质量是？',
            f'计算：{fmt(n)} mol {name}（{sub_f(f)}）的质量为？',
        ]), opts, ans,
            f'm = n × M = {fmt(n)} mol × {fmt(m)} g/mol = {fmt(g)} g。')


def gen_particles():
    lv = 3
    na = 6.02e23
    for name, f in COMPOUNDS[:44]:
        cnts = counts(f)
        elem = max(cnts, key=lambda e: cnts[e])
        n_atom = cnts[elem]
        if n_atom < 2:
            continue
        for n in (0.5, 1):
            correct = sci(n * n_atom * na)
            wrong_cands = [
                sci(n * na),
                sci(n * (n_atom - 1) * na),
                sci(n * (n_atom + 1) * na),
                sci(n * n_atom * na / 2),
            ]
            wrongs = pick_strs(wrong_cands, 3, avoid={correct})
            if len(wrongs) < 3:
                continue
            opts, ans = shuffled(correct, wrongs)
            add('mole_beach', lv,
                f'{fmt(n)} mol {name}（{sub_f(f)}）中约含多少个{elem}原子？', opts, ans,
                f'每个{sub_f(f)}分子含 {n_atom} 个{elem}原子：{fmt(n)} × {n_atom} × '
                f'6.02×10²³ = {correct} 个。')
            correct2 = f'{fmt(n * n_atom)} mol'
            wrongs2 = pick_nums(n * n_atom, [n, n * 2, n / 2, n * n_atom / 2],
                                lo=0.3, hi=3.0, min_val=0.05)
            opts, ans = with_unit(correct2, wrongs2, "' mol'")
            add('mole_beach', lv,
                f'{fmt(n)} mol {name}（{sub_f(f)}）中{elem}原子的物质的量是？', opts, ans,
                f'每个{sub_f(f)}分子含 {n_atom} 个{elem}原子：{fmt(n)} × {n_atom} = {correct2}。')
    for name, f in GASES:
        for n in (0.5, 1):
            correct = sci(n * na)
            wrong_cands = [sci(n * na * 2), sci(n * na / 2), sci(n * 2 * na / 4)]
            wrongs = pick_strs(wrong_cands, 3, avoid={correct})
            if len(wrongs) < 3:
                continue
            opts, ans = shuffled(correct, wrongs)
            add('mole_beach', lv, f'{fmt(n)} mol {name}中约含多少个{name.split("气")[0] if name.endswith("气") else name}分子？',
                opts, ans,
                f'分子数 = n × N_A = {fmt(n)} × 6.02×10²³ = {correct} 个。')


def gen_gas_volume():
    lv = 2
    for name, f in GASES:
        mm = M(f)
        for n in (1, 0.5, 2, 0.25):
            v = n * 22.4
            wrong_cands = [v * 2, v / 2, (n + 0.5) * 22.4, (n - 0.25) * 22.4, 22.4 / n]
            wrongs = pick_nums(v, wrong_cands, lo=0.2, hi=5.0, min_val=1.0)
            if len(wrongs) < 3:
                continue
            opts, ans = with_unit(f'{fmt(v)} L', wrongs, ' L')
            add('mole_beach', lv, all_tpl([
                f'标准状况下，{fmt(n)} mol {name}的体积约为？',
                f'标况下 {fmt(n)} mol {name}（{sub_f(f)}）占有的体积约是？',
            ]), opts, ans,
                f'V = n × 22.4 L/mol = {fmt(n)} × 22.4 = {fmt(v)} L（标准状况）。')
        for v in (22.4, 11.2, 44.8, 5.6, 2.24, 33.6):
            n = v / 22.4
            wrong_cands = [n * 2, n / 2, (v + 11.2) / 22.4, (v - 11.2) / 22.4]
            wrongs = pick_nums(n, wrong_cands, lo=0.2, hi=5.0, min_val=0.05)
            if len(wrongs) < 3:
                continue
            opts, ans = with_unit(f'{fmt(n)} mol', wrongs, ' mol')
            add('mole_beach', lv, all_tpl([
                f'标准状况下，{fmt(v)} L {name}的物质的量约为？',
                f'标况下 {fmt(v)} L {name}（{sub_f(f)}）的物质的量是？',
            ]), opts, ans,
                f'n = V ÷ V_m = {fmt(v)} L ÷ 22.4 L/mol = {fmt(n)} mol。')
        for v in (22.4, 11.2, 44.8):
            n = v / 22.4
            g = n * mm
            wrong_cands = [g * 2, g / 2, v * mm / 2, g + mm]
            wrongs = pick_nums(g, wrong_cands, lo=0.25, hi=4.0, min_val=0.05)
            if len(wrongs) < 3:
                continue
            opts, ans = with_unit(f'{fmt(g)} g', wrongs, ' g')
            add('mole_beach', 3,
                f'标准状况下，{fmt(v)} L {name}（{sub_f(f)}）的质量约为？', opts, ans,
                f'n = {fmt(v)} ÷ 22.4 = {fmt(n)} mol；m = nM = {fmt(n)} × {fmt(mm)} = {fmt(g)} g。')


def gen_na_traps():
    lv = 3
    for statement, ok, expl in NA_TRAPS:
        correct = '正确' if ok else '错误'
        opts, ans = shuffled(correct, ['错误'] if ok else ['正确'])
        add('mole_beach', lv, f'判断：{statement}。这一说法正确吗？', opts, ans, expl)


def gen_concentration():
    lv = 2
    for n, v, c in CONC_SETS:
        vl = v / 1000
        wrong_cands = [c * 2, c / 2, c * 1.5, c / 4, n * vl * 100, c + 0.1]
        wrongs = pick_nums(c, wrong_cands, lo=0.15, hi=8.0, min_val=0.01)
        if len(wrongs) < 3:
            continue
        opts, ans = with_unit(f'{fmt(c)} mol/L', wrongs, ' mol/L')
        add('mole_beach', lv, all_tpl([
            f'把 {fmt(n)} mol 氯化钠溶解于水，配成 {v} mL 溶液，其物质的量浓度是？',
            f'{fmt(n)} mol NaCl 溶于水配成 {v} mL 溶液，所得溶液的物质的量浓度为？',
        ]), opts, ans,
            f'c = n ÷ V = {fmt(n)} mol ÷ {fmt(vl)} L = {fmt(c)} mol/L（注意 mL 换算成 L）。')
    for c1, v1, v2 in DILUTE_SETS:
        c2 = c1 * v1 / v2
        wrong_cands = [c2 * 2, c2 / 2, c1, c2 * 1.5, c1 * v2 / v1]
        wrongs = pick_nums(c2, wrong_cands, lo=0.15, hi=8.0, min_val=0.01)
        if len(wrongs) < 3:
            continue
        opts, ans = with_unit(f'{fmt(c2)} mol/L', wrongs, ' mol/L')
        add('mole_beach', 3,
            f'把 {fmt(v1)} mL {fmt(c1)} mol/L 的盐酸加水稀释到 {v2} mL，稀释后溶液的浓度是？',
            opts, ans,
            f'稀释前后溶质的物质的量不变：c₁V₁ = c₂V₂，c₂ = {fmt(c1)}×{fmt(v1)}÷{v2} = {fmt(c2)} mol/L。')


def gen_solution_percent():
    lv = 2
    pairs = [
        ('等质量的 H₂ 和 O₂，分子数之比为', '16∶1', ['1∶16', '1∶1', '2∶1'],
         '同温同压下 n ∝ 1/M：(m/2)/(m/32) = 16∶1。'),
        ('等质量的 CH₄ 和 O₂，分子数之比为', '2∶1', ['1∶2', '1∶1', '16∶1'],
         '(m/16)/(m/32) = 2∶1。'),
        ('等质量的 H₂ 和 CH₄，分子数之比为', '8∶1', ['1∶8', '1∶1', '2∶1'],
         '(m/2)/(m/16) = 8∶1。'),
        ('等质量的 O₂ 和 O₃，所含氧原子数之比为', '1∶1', ['2∶3', '3∶2', '1∶2'],
         '质量相同即氧元素质量相同，氧原子数相同。'),
        ('等质量的 CO 和 N₂，分子数之比为', '1∶1', ['2∶1', '1∶2', '14∶7'],
         '两者摩尔质量都是 28 g/mol，等质量即等物质的量。'),
        ('等物质的量的 H₂ 和 O₂，质量之比为', '1∶16', ['16∶1', '1∶1', '1∶8'],
         'n 相同时质量比等于摩尔质量比 2∶32。'),
        ('同温同压下，等体积的 O₂ 和 H₂，质量之比为', '16∶1', ['1∶16', '1∶1', '8∶1'],
         '同温同压等体积即等物质的量（阿伏伽德罗定律），质量比 = 摩尔质量比。'),
        ('1 mol H₂O 和 1 mol H₂O₂ 中氧原子数之比为', '1∶2', ['2∶1', '1∶1', '1∶3'],
         'H₂O 含 1 个氧原子，H₂O₂ 含 2 个。'),
    ]
    for stem, correct, wrongs, expl in pairs:
        wrongs3 = pick_strs(wrongs, 3, avoid={correct})
        opts, ans = shuffled(correct, wrongs3)
        add('mole_beach', 3, stem, opts, ans, expl)
    density = [
        ('同温同压下，O₂ 与 H₂ 的密度之比约为', '16∶1', ['1∶16', '1∶1', '32∶1'],
         '同温同压下 ρ ∝ M：32∶2 = 16∶1。'),
        ('同温同压下，N₂ 与 H₂ 的密度之比约为', '14∶1', ['1∶14', '1∶1', '28∶1'],
         '28∶2 = 14∶1。'),
        ('同温同压下，CH₄ 与 O₂ 的密度之比约为', '1∶2', ['2∶1', '1∶1', '1∶4'],
         '16∶32 = 1∶2。'),
        ('同温同压下，CO 与 N₂ 的密度之比约为', '1∶1', ['2∶1', '1∶2', '14∶7'],
         'CO 与 N₂ 摩尔质量相同（28 g/mol），密度相同。'),
    ]
    for stem, correct, wrongs, expl in density:
        wrongs3 = pick_strs(wrongs, 3, avoid={correct})
        opts, ans = shuffled(correct, wrongs3)
        add('mole_beach', 3, stem, opts, ans, expl)


def gen_facts_mole():
    for entry in FACTS_MOLE:
        q, correct, wrongs, expl, lv = norm_fact(entry)
        wrongs3 = pick_strs(norm_wrongs(wrongs), 3, avoid={correct})
        opts, ans = shuffled(correct, wrongs3)
        add('mole_beach', lv, q, opts, ans, expl)


# ===========================================================================
# 原子山峰
# ===========================================================================
def gen_isotopes():
    lv1, lv2 = 1, 2
    for sym, a in ISOTOPES:
        z, name, mm, cat = ELEM_BY_SYM[sym]
        n = a - z
        # 中子数
        wrongs = pick_nums(n, [z, a, n + 1, n - 1, z + n, z * 2], lo=0.3, hi=3.0, min_val=0)
        if len(wrongs) >= 3:
            opts, ans = shuffled(str(n), wrongs)
            add('atom_peak', lv2, all_tpl([
                f'某{sym}原子的质子数为 {z}、质量数为 {a}，其中子数为？',
                f'已知{sym}原子核内有 {z} 个质子，质量数为 {a}，该原子中子数是？',
                f'{name}原子（{sup(a)}{sym}）核内的中子数是？',
            ]), opts, ans,
                f'中子数 = 质量数 − 质子数 = {a} − {z} = {n}。')
        # 质量数
        wrongs = pick_nums(a, [z, n, a + 1, a - 1, z * n], lo=0.5, hi=2.5)
        if len(wrongs) >= 3:
            opts, ans = shuffled(str(a), wrongs)
            add('atom_peak', lv1, all_tpl([
                f'某{sym}原子质子数为 {z}、中子数为 {n}，其质量数为？',
                f'{name}原子核内有 {z} 个质子和 {n} 个中子，质量数是？',
            ]), opts, ans,
                f'质量数 = 质子数 + 中子数 = {z} + {n} = {a}。')
        # 电子数 / 质子数关系
        wrongs = pick_nums(z, [a, n, z + 1, z - 1], lo=0.5, hi=2.5)
        if len(wrongs) >= 3:
            opts, ans = shuffled(str(z), wrongs)
            add('atom_peak', lv1, f'中性{name}原子（{sup(a)}{sym}）的核外电子数是？', opts, ans,
                f'中性原子中：核外电子数 = 质子数 = 原子序数 = {z}。')
    opts, ans = shuffled('碳原子的质量数', ['碳原子的中子数', '碳原子的质子数', '碳的相对原子质量'])
    add('atom_peak', lv2, '核素符号 ¹⁴C 中左上角的「14」表示？', opts, ans,
        '¹⁴C 左上角 14 是质量数（质子数 6 + 中子数 8）。')


def gen_ions():
    lv2, lv3 = 2, 3
    for sym, name, ion_sym, charge, desc in COMMON_IONS:
        z = ELEM_BY_SYM[sym][0]
        is_cation = '⁺' in ion_sym
        e = z - charge if is_cation else z + charge
        wrongs = pick_nums(e, [z, z - charge, z + charge, e + 1, e - 1, z + 2],
                           lo=0.5, hi=2.2, min_val=0)
        if len(wrongs) >= 3:
            opts, ans = shuffled(str(e), wrongs)
            add('atom_peak', lv2, all_tpl([
                f'{name}原子的质子数为 {z}，形成 {ion_sym} 后核外电子数是？',
                f'{name}原子{desc}形成 {ion_sym}，该离子的核外电子数为？',
            ]), opts, ans,
                (f'阳离子 {ion_sym}：{z} − {charge} = {e} 个电子。'
                 if is_cation else f'阴离子 {ion_sym}：{z} + {charge} = {e} 个电子。'))
        correct_cmp = f'{"少" if is_cation else "多"} {charge} 个'
        wrong_cmp = ['不变']
        for c in (charge + 1, 1, 2, 3):
            v = f'{"多" if is_cation else "少"} {c} 个'
            if v != correct_cmp and v not in wrong_cmp:
                wrong_cmp.append(v)
        opts, ans = shuffled(correct_cmp, wrong_cmp[:3])
        add('atom_peak', lv2, f'与{name}原子相比，{ion_sym}的核外电子数？', opts, ans,
            f'{name}原子{desc}：电子数比中性原子{"少" if is_cation else "多"} {charge} 个。')
    for sym, name, ion_sym, charge, desc in COMMON_IONS[:9]:
        z = ELEM_BY_SYM[sym][0]
        opts, ans = shuffled(f'{charge}', pick_nums(charge, [charge + 1, charge - 1, z, 8],
                                                    lo=0.3, hi=3.0, min_val=1))
        add('atom_peak', lv3, f'{name}原子形成 {ion_sym} 时，{"失去" if "⁺" in ion_sym else "得到"}了几个电子？',
            opts, ans, f'{ion_sym} 带 {charge} 个单位{"正" if "⁺" in ion_sym else "负"}电荷：{desc}。')


def gen_ion_infer():
    lv = 3
    for ion_sym, e, a, elem in ION_INFER_ITEMS:
        z = ELEM_BY_SYM[elem][0]
        n = a - z
        name = ELEM_BY_SYM[elem][1]
        wrongs = pick_nums(n, [z, e, a - e, n + 1, n - 1], lo=0.5, hi=2.2)
        if len(wrongs) >= 3:
            opts, ans = shuffled(str(n), wrongs)
            add('atom_peak', lv,
                f'某{("阳" if "⁺" in ion_sym else "阴")}离子 {ion_sym} 核外有 {e} 个电子、质量数为 {a}，其中子数为？',
                opts, ans,
                f'质子数 = 电子数 {"+" if "⁺" in ion_sym else "−"} 电荷数 = {z}；中子数 = {a} − {z} = {n}。')
        wrongs = pick_strs([ELEM_BY_SYM[s][1] for s in
                            ('Na', 'Mg', 'Al', 'K', 'Ca', 'Cl', 'S', 'F', 'O', 'Ne')
                            if s != elem], 3)
        opts, ans = shuffled(name, wrongs)
        add('atom_peak', lv,
            f'某{("阳" if "⁺" in ion_sym else "阴")}离子 {ion_sym} 核外有 {e} 个电子、质量数为 {a}，则 X 是什么元素？',
            opts, ans,
            f'由电子数与电荷数求出质子数 = {z}，即{name}元素。')


def gen_facts_atom():
    for entry in FACTS_ATOM:
        q, correct, wrongs, expl, lv = norm_fact(entry)
        wrongs3 = pick_strs(norm_wrongs(wrongs), 3, avoid={correct})
        opts, ans = shuffled(correct, wrongs3)
        add('atom_peak', lv, q, opts, ans, expl)


def gen_allotrope():
    lv = 2
    for entry in ALLOTROPE_ITEMS:
        q, correct, wrongs, expl = norm_allotrope(entry)
        opts, ans = shuffled(correct, wrongs)
        add('atom_peak', lv, q, opts, ans, expl)


def gen_abundance():
    lv = 3
    for sym, items, rounded in ABUNDANCE_ITEMS:
        name = ELEM_BY_SYM[sym][1]
        avg = sum(a * p for a, p in items)
        assert abs(avg - float(rounded)) < 0.15, (sym, avg, rounded)
        desc = '、'.join(f'质量数 {a} 的占 {fmt(p * 100)}%' for a, p in items)
        wrongs = pick_nums(float(rounded), [a for a, _ in items] + [avg + 0.8, avg - 0.8],
                           lo=0.9, hi=1.12)
        opts, ans = shuffled(fmt(rounded), wrongs)
        add('atom_peak', lv,
            f'{name}元素在自然界有{desc}的同位素，其相对原子质量约为？', opts, ans,
            '相对原子质量 = 各同位素质量数 × 丰度之和 = ' +
            ' + '.join(f'{a}×{p:.2f}' for a, p in items) + f' ≈ {rounded}。')
        wrongs = pick_nums(avg, [a for a, _ in items] + [avg + 1], lo=0.9, hi=1.1)
        opts, ans = shuffled(fmt(avg), wrongs)
        add('atom_peak', lv,
            f'某元素由质量数 {items[0][0]} 和 {items[1][0]} 的两种同位素组成，丰度分别为 '
            f'{fmt(items[0][1] * 100)}% 和 {fmt(items[1][1] * 100)}%，其平均相对原子质量约为？',
            opts, ans,
            f'{items[0][0]}×{items[0][1]:.2f} + {items[1][0]}×{items[1][1]:.2f} ≈ {fmt(avg)}。')
    extras = [
        ('元素周期表中某元素的相对原子质量为什么常不是整数？', '它是按同位素丰度计算的平均值', ['测量误差太大', '电子质量不可忽略', '原子会不断变化'],
         '元素的相对原子质量是各天然同位素按丰度加权的平均值，如氯为 35.5。'),
        ('同位素原子的质量数不同，是因为？', '中子数不同', ['质子数不同', '电子数不同', '最外层电子不同'],
         '同位素质子数相同、中子数不同，故质量数不同。'),
    ]
    for q, correct, wrongs, expl in extras:
        wrongs3 = pick_strs(wrongs, 3, avoid={correct})
        opts, ans = shuffled(correct, wrongs3)
        add('atom_peak', lv, q, opts, ans, expl)


# ===========================================================================
# 主流程
# ===========================================================================
def main():
    # 元素森林
    gen_element_symbols()
    gen_meaning()
    gen_classify()
    gen_valence()
    gen_molar_mass()
    gen_mass_fraction()
    gen_facts_element()
    # 周期表灯塔
    gen_z_name()
    gen_shells()
    gen_periodic_class()
    gen_gain_lose()
    gen_facts_periodic()
    # 反应峡谷
    gen_balance()
    gen_eq_calc()
    gen_mass_conservation()
    gen_reaction_types()
    gen_products()
    gen_phenomena()
    gen_conditions()
    gen_fire()
    gen_redox()
    gen_eq_wrong()
    gen_activity()
    gen_metathesis()
    gen_electrolysis()
    # 实验码头
    gen_instruments()
    gen_lab_operations()
    gen_lab_reasons()
    gen_gas_prep()
    gen_purify()
    gen_separation()
    gen_errors()
    gen_solution_prep()
    gen_safety()
    # 摩尔海滩
    gen_molar_mass_mole()
    gen_n_from_m()
    gen_m_from_n()
    gen_particles()
    gen_gas_volume()
    gen_na_traps()
    gen_concentration()
    gen_solution_percent()
    gen_facts_mole()
    # 原子山峰
    gen_isotopes()
    gen_ions()
    gen_ion_infer()
    gen_facts_atom()
    gen_allotrope()
    gen_abundance()

    per = {k: len(v) for k, v in sorted(BANK.items())}
    total = sum(per.values())
    payload = {
        'subject': '化学',
        'note': '化学小岛第 18 轮主题化生成题库，答案由 tools/gen_chem_island_bank.py 按数据表计算；'
                '经 build_island_questions.py 增补进 NODE_QUESTIONS 并镜像到服务端种子。',
        'questions': {k: BANK[k] for k in sorted(BANK)},
    }
    os.makedirs(os.path.dirname(OUT_FILE), exist_ok=True)
    with open(OUT_FILE, 'w', encoding='utf-8', newline='\n') as fp:
        json.dump(payload, fp, ensure_ascii=False, indent=1)
        fp.write('\n')
    print(f'生成题库：共 {total} 题 → {os.path.relpath(OUT_FILE, ROOT)}')
    for k, v in per.items():
        print(f'  {k}: {v}')
    empty = [k for k, v in per.items() if v == 0]
    if empty:
        print('警告：以下关卡为空：', empty)
    if PROBLEMS:
        print(f'异常题 {len(PROBLEMS)} 条：')
        for p in PROBLEMS[:20]:
            print('  -', p)
        sys.exit(1)
    print('自检通过：选项 2–6、答案下标合法、题干全局唯一、解析非空。')


if __name__ == '__main__':
    main()

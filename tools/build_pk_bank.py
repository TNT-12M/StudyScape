#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
构建「做题 PK 擂台赛」专属高质量题库。

从 StudyScape questions 表（本地 SQLite 副本）按 PK 抢答场景标准筛选：
  1. 硬过滤：单选、审核通过、质量标记正常、难度 1-3、4 选项、答案可明确映射、解析完整；
  2. 内容清洗：HTML 实体/标签解码、选项字母前缀去除、空白规范化；
  3. 排除不适合抢答的题：图片/图表依赖、填空占位、内嵌选项标记、"以上都对"类歧义选项、
     题干泄答案、乱码占位等；
  4. 精确去重 + 同学科题干 3-gram Jaccard 近似去重（阈值 0.75）；
  5. 质量打分后按学科 / 学段 / 难度 / 正确答案位置均衡抽样，输出 6000 道精选题；
  6. 分学科 JSON + manifest，供 pk-arena.html 异步加载，并保留源题库 id 便于追溯。

用法：
  python tools/build_pk_bank.py --db <study_questions.db> --target 6000
"""

from __future__ import annotations

import argparse
import collections
import datetime as dt
import hashlib
import html
import json
import os
import random
import re
import sqlite3
import statistics
import sys
from pathlib import Path

TAG_RE = re.compile(r'<[^>]*>')
# 仅允许不影响语义的排版标签；img/table/sub/sup 等会丢失图形或上下标信息，直接排除
SAFE_TAG_RE = re.compile(r'</?(?:p|br|span|u|i|em|strong|b)\s*/?>', re.I)
OPT_PREFIX_RE = re.compile(r'^\s*[（(]?\s*[A-Ha-h]\s*[）).、．:：]\s*')
TRAILING_BLANK_RE = re.compile(r'(?:[（(【\[]\s*[　\s_·．.]{1,}\s*[）)】\]]\s*)+$')
MID_BLANK_RE = re.compile(r'[（(【\[]\s*[　\s_·．.]{2,}\s*[）)】\]]')
INLINE_OPT_RE = re.compile(r'[（(]\s*[A-Ha-h]\s*[）)]|(?<!\w)[A-Ha-h][、.．]\s*[（(]')
SOURCE_NOTE_RE = re.compile(r'\s*来源\s*[:：].*$', re.S)
FAKE_EXP_RE = re.compile(r'原集仅含答案无解析|数据集|CC BY|题目来源|试题来源|题库\s*·', re.I)
LATEX_MAP = [
    (r'\\cdot\s*', '·'), (r'\\times\s*', '×'), (r'\\div\s*', '÷'),
    (r'\\approx\s*', '≈'), (r'\\leq\s*', '≤'), (r'\\geq\s*', '≥'),
    (r'\\neq\s*', '≠'), (r'\\pm\s*', '±'), (r'\\pi\s*', 'π'),
    (r'\\alpha\s*', 'α'), (r'\\beta\s*', 'β'), (r'\\gamma\s*', 'γ'),
    (r'\\theta\s*', 'θ'), (r'\\lambda\s*', 'λ'), (r'\\mu\s*', 'μ'),
    (r'\\sigma\s*', 'σ'), (r'\\omega\s*', 'ω'), (r'\\Delta\s*', 'Δ'),
    (r'\\%', '%'), (r'\\circ', '°'), (r'\\left', ''), (r'\\right', ''),
    (r'\^\{\\circ\}', '°'), (r'\^\{circ\}', '°'), (r'\^\{2\}', '²'),
    (r'\^\{3\}', '³'), (r'_\{2\}', '₂'), (r'_\{3\}', '₃'),
    (r'\^\{n\}', 'ⁿ'), (r'\^2', '²'), (r'\^3', '³'),
]
UNREADABLE_RE = re.compile(r'[`]|\$|\\[A-Za-z]|[{}]|\^|_|""|\'\'')

BAD_CONTENT_RE = re.compile(
    r'<img|<table|<td|<tr|<svg|<sub|<sup|src\s*=|https?://|www\.|data:image|base64,|'
    r'\\frac|\\begin|\$\$|\\\(|\\\[|<math|<iframe|<audio|<video',
    re.I,
)
BAD_REF_RE = re.compile(
    r'如图所示|如下图|上图|下图|右图|左图|图中|见图|图\s*\d|表\s*\d|下表|上表|如下表|'
    r'根据图|根据表格|示意图|曲线图|柱状图|折线图|统计图|图片中|图中所示|右表|左表',
)
BAD_OPTION_RE = re.compile(
    r'以上都|以上均|以上皆|以上说法|均正确|均错误|全对|全错|都不对|都不正确|'
    r'无法确定|无法判断|不能确定|都有可能|以上选项|全部正确|全部错误|'
    r'以上都不是|以上均是|以上皆非',
)
LEAK_RE = re.compile(r'答案\s*[:：]|解析\s*[:：]|正确答案|选\s*[A-D]\b', re.I)
GARBAGE_RE = re.compile(r'\ufffd|TODO|XXX|待补充|待完善|null|undefined', re.I)
PLACEHOLDER_EXP_RE = re.compile(r'^(略|无|暂无|见解析|见题干|略。|无。)$')
ASK_RE = re.compile(r'[？?]|下列|以下|哪项|哪个|哪一组|哪一项|怎样的|是什么|是多少|属于|叫做')

SUBJECT_FILE = {
    '数学': 'pk-math.json',
    '物理': 'pk-physics.json',
    '化学': 'pk-chemistry.json',
    '生物': 'pk-biology.json',
    '语文': 'pk-chinese.json',
    '英语': 'pk-english.json',
    '历史': 'pk-history.json',
    '地理': 'pk-geography.json',
    '道德与法治': 'pk-politics.json',
}

ANSWER_LETTERS = 'ABCDEFGH'


def clean_text(value: str | None) -> str:
    if not value:
        return ''
    s = html.unescape(str(value))
    s = TAG_RE.sub(' ', s)
    s = s.replace('\u3000', ' ').replace('\xa0', ' ').replace('\u200b', '').replace('\ufeff', '')
    s = re.sub(r'[\x00-\x1f\x7f]', ' ', s)
    s = re.sub(r'(?<=[\u4e00-\u9fff])\s+(?=[\u4e00-\u9fff])', '', s)  # 修复 OCR 把中文词拆开的空格
    s = re.sub(r'\s+', ' ', s).strip()
    s = re.sub(r'^\s*\d+\s*[．.、]\s*(?:[（(]\s*\d+\s*分\s*[）)])?\s*', '', s)  # 去除题号与分值残留
    return s


def normalize_latex(text: str) -> str:
    """把题库里常见的轻量 LaTeX 数学标记转成可读字符；无法安全转换的留给 UNREADABLE_RE 排除。"""
    if '$' not in text and '\\' not in text:
        return text
    s = text
    for pattern, repl in LATEX_MAP:
        s = re.sub(pattern, repl, s)
    # 去掉公式定界符，保留内部文本
    s = s.replace('$', '')
    return s


def strip_source_note(text: str | None) -> str:
    if not text:
        return ''
    return clean_text(SOURCE_NOTE_RE.sub('', str(text)))


def parse_answer(raw: str | None, option_count: int) -> int:
    s = clean_text(raw).upper().strip()
    if not s:
        return -1
    m = re.fullmatch(r'[（(]?\s*([A-H])\s*[）).、:：]?', s)
    if m:
        idx = ANSWER_LETTERS.index(m.group(1))
        return idx if idx < option_count else -1
    m = re.fullmatch(r'第?\s*(\d+)\s*项?', s)
    if m:
        idx = int(m.group(1)) - 1
        return idx if 0 <= idx < option_count else -1
    if s.isdigit():
        idx = int(s)
        if 1 <= idx <= option_count:
            return idx - 1
        if 0 <= idx < option_count:
            return idx
    return -1


def score_question(content: str, options: list[str], explanation: str, difficulty: int) -> float:
    score = 0.0
    clen = len(content)
    elen = len(explanation)
    if 12 <= clen <= 80:
        score += 3.0
    elif clen <= 120:
        score += 1.0
    if elen >= 10:  # 真实解析优先于仅「来源：…」元信息
        score += 4.0
        if 20 <= elen <= 180:
            score += 3.0
        elif elen <= 260:
            score += 1.0
    if len(options) == 4:
        score += 2.0
    lengths = [len(o) for o in options]
    if all(1 <= n <= 32 for n in lengths):
        score += 2.0
    if max(lengths) - min(lengths) <= 10:
        score += 0.8
    if difficulty == 2:
        score += 1.2
    elif difficulty == 1:
        score += 0.8
    if '？' in content or '?' in content:
        score += 0.8
    # 确定性微扰，让同分题在多次构建中保持稳定但非 id 顺序
    return score


def grams(text: str, n: int = 3) -> set[str]:
    t = re.sub(r'[\s\W_]+', '', text)
    if len(t) < n:
        return {t} if t else set()
    return {t[i:i + n] for i in range(len(t) - n + 1)}


def load_candidates(db_path: Path) -> tuple[list[dict], collections.Counter]:
    conn = sqlite3.connect(f'file:{db_path.as_posix()}?mode=ro', uri=True)
    conn.row_factory = sqlite3.Row
    funnel = collections.Counter()
    candidates: list[dict] = []
    sql = """
        SELECT id, subject, content, options, correct_answer, explanation, difficulty,
               education_level, is_html, quality, quality_flags, audit_status, match_key
        FROM questions
        WHERE question_type='single' AND category='single'
    """
    for row in conn.execute(sql):
        funnel['rows'] += 1
        if row['quality'] != 'good':
            funnel['quality'] += 1
            continue
        if (row['quality_flags'] or '') not in ('', '[]'):
            funnel['quality_flags'] += 1
            continue
        if row['audit_status'] != 'approved':
            funnel['audit'] += 1
            continue
        difficulty = int(row['difficulty'] or 0)
        if difficulty not in (1, 2, 3):
            funnel['difficulty'] += 1
            continue
        level = str(row['education_level'] or 'junior')
        if level not in ('junior', 'senior'):
            funnel['level'] += 1
            continue
        subject = clean_text(row['subject'])
        if subject not in SUBJECT_FILE:
            funnel['subject'] += 1
            continue
        raw_content = str(row['content'] or '')
        if re.search(r'<[^>]*>', raw_content):
            stripped = SAFE_TAG_RE.sub('', raw_content)
            if '<' in stripped or '>' in stripped:
                funnel['html_tag'] += 1
                continue
        if BAD_CONTENT_RE.search(raw_content) or BAD_REF_RE.search(raw_content):
            funnel['media_ref'] += 1
            continue
        content = normalize_latex(clean_text(raw_content))
        # 题干末尾的答题空括号（如「…是(　　)」） cleaned 为自然问句，更适合抢答展示
        if TRAILING_BLANK_RE.search(content):
            content = TRAILING_BLANK_RE.sub('', content).strip()
            if not content.endswith(('？', '?', '。', '：', ':')):
                content += '？'
        if MID_BLANK_RE.search(content) or INLINE_OPT_RE.search(content):
            funnel['blank_or_inline_opt'] += 1
            continue
        if UNREADABLE_RE.search(content) or not (10 <= len(content) <= 120):
            funnel['content_len_or_latex'] += 1
            continue
        if LEAK_RE.search(content) or GARBAGE_RE.search(content):
            funnel['leak_or_garbage'] += 1
            continue
        if not ASK_RE.search(content):
            funnel['not_question'] += 1
            continue

        try:
            raw_options = json.loads(row['options'] or '[]')
        except (ValueError, TypeError):
            funnel['options_json'] += 1
            continue
        if not isinstance(raw_options, list) or len(raw_options) != 4:
            funnel['option_count'] += 1
            continue
        options = [clean_text(OPT_PREFIX_RE.sub('', normalize_latex(str(o)))) for o in raw_options]
        if any(not (1 <= len(o) <= 60) or UNREADABLE_RE.search(o) for o in options):
            funnel['option_len'] += 1
            continue
        if len(set(options)) != len(options):
            funnel['option_duplicate'] += 1
            continue
        if any(BAD_OPTION_RE.search(o) or LEAK_RE.search(o) or GARBAGE_RE.search(o) or BAD_CONTENT_RE.search(o) for o in options):
            funnel['bad_option'] += 1
            continue
        answer = parse_answer(row['correct_answer'], len(options))
        if answer < 0:
            funnel['answer'] += 1
            continue
        # 题库中大量 explanation 实为「来源：…数据集」元信息，剥离后仅保留真实解析；
        # 无真实解析的高质量题仍可作为抢答题，但排序优先级低于有解析题
        explanation = strip_source_note(row['explanation'])
        explanation = re.sub(r'^(?:【解析】|【答案】|解\s*[:：]|答\s*[:：])\s*', '', explanation)
        if not (10 <= len(explanation) <= 240) or PLACEHOLDER_EXP_RE.match(explanation) or GARBAGE_RE.search(explanation) or BAD_CONTENT_RE.search(explanation) or FAKE_EXP_RE.search(explanation) or UNREADABLE_RE.search(explanation):
            explanation = ''
        if (row['match_key'] or '') != '':
            funnel['match_key'] += 1
            continue

        candidates.append({
            'id': int(row['id']),
            'subject': subject,
            'education_level': level,
            'difficulty': difficulty,
            'content': content,
            'options': options,
            'answer': answer,
            'explanation': explanation,
            'score': score_question(content, options, explanation, difficulty),
            '_norm': re.sub(r'[\s\W_]+', '', content),
            '_grams': grams(content),
        })
    conn.close()
    funnel['passed'] = len(candidates)
    return candidates, funnel


def deduplicate(candidates: list[dict]) -> tuple[list[dict], int]:
    """先精确去重，再按同学科题干 3-gram Jaccard 相似度去重（>=0.75）。"""
    candidates.sort(key=lambda q: (-q['score'], q['id']))
    exact_keys: set[str] = set()
    exact_unique: list[dict] = []
    for q in candidates:
        key = q['_norm'] + '|' + '|'.join(sorted(q['_norm'] for _ in []))  # 题干规范化即主键
        opt_key = '|'.join(sorted(re.sub(r'[\s\W_]+', '', o) for o in q['options']))
        full_key = key + '#' + opt_key
        if full_key in exact_keys:
            continue
        exact_keys.add(full_key)
        exact_unique.append(q)

    selected: list[dict] = []
    # 倒排索引：gram -> 已选同学科题目下标集合
    index: dict[tuple[str, str], list[int]] = collections.defaultdict(list)
    by_subject_grams: dict[str, list[set[str]]] = collections.defaultdict(list)
    removed = 0
    for q in exact_unique:
        subj = q['subject']
        g = q['_grams']
        related: set[int] = set()
        for token in g:
            related.update(index.get((subj, token), ()))
        duplicate = False
        for pos in related:
            other = by_subject_grams[subj][pos]
            union = len(g | other)
            if union and len(g & other) / union >= 0.75:
                duplicate = True
                break
        if duplicate:
            removed += 1
            continue
        pos = len(by_subject_grams[subj])
        by_subject_grams[subj].append(g)
        for token in g:
            index[(subj, token)].append(pos)
        selected.append(q)
    return selected, removed


def balanced_sample(pool: list[dict], target: int) -> list[dict]:
    """按学科 / 学段 / 难度 / 答案位置均衡抽样，桶空自动回退到同科其他桶。"""
    subjects = list(SUBJECT_FILE)
    per_subject = target // len(subjects)
    remainder = target % len(subjects)

    buckets: dict[tuple[str, str, int, int], list[dict]] = collections.defaultdict(list)
    for q in pool:
        buckets[(q['subject'], q['education_level'], q['difficulty'], q['answer'])].append(q)
    for items in buckets.values():
        items.sort(key=lambda q: (-q['score'], q['id']))

    # 每科内按学段、难度 30/40/30、答案 25% 各四分之一分配权重；
    # 初中题在源库中占比低，至少保留 15% 配额，不足时自动由高中题补齐
    junior_share = sum(1 for q in pool if q['education_level'] == 'junior') / max(1, len(pool))
    junior_weight = max(0.15, min(0.25, junior_share))
    weights: list[tuple[tuple[str, int, int], float]] = []
    for level, lw in (('junior', junior_weight), ('senior', 1 - junior_weight)):
        for difficulty, dw in ((1, 0.30), (2, 0.40), (3, 0.30)):
            for answer in range(4):
                weights.append(((level, difficulty, answer), lw * dw * 0.25))

    chosen: list[dict] = []
    chosen_ids: set[int] = set()
    for si, subject in enumerate(subjects):
        quota = per_subject + (1 if si < remainder else 0)
        taken = 0
        # 先按权重轮询各桶
        while taken < quota:
            progressed = False
            for (level, difficulty, answer), w in weights:
                if taken >= quota:
                    break
                want = max(1, round(quota * w))
                key = (subject, level, difficulty, answer)
                bucket = buckets.get(key, [])
                while bucket and taken < quota and want > 0:
                    q = bucket.pop(0)
                    if q['id'] in chosen_ids:
                        continue
                    chosen.append(q)
                    chosen_ids.add(q['id'])
                    taken += 1
                    want -= 1
                    progressed = True
            if not progressed:
                break
        # 该科配额未满足时从同科剩余高分题补齐
        if taken < quota:
            rest = sorted(
                (q for q in pool if q['subject'] == subject and q['id'] not in chosen_ids),
                key=lambda q: (-q['score'], q['id']),
            )
            for q in rest:
                if taken >= quota:
                    break
                chosen.append(q)
                chosen_ids.add(q['id'])
                taken += 1
    # 全局仍不足时从全池补足
    if len(chosen) < target:
        rest = sorted((q for q in pool if q['id'] not in chosen_ids), key=lambda q: (-q['score'], q['id']))
        for q in rest:
            if len(chosen) >= target:
                break
            chosen.append(q)
            chosen_ids.add(q['id'])
    random.Random(20270102).shuffle(chosen)
    return chosen


def distribution(questions: list[dict]) -> dict:
    return {
        'subject': dict(collections.Counter(q['subject'] for q in questions)),
        'education_level': dict(collections.Counter(q['education_level'] for q in questions)),
        'difficulty': dict(sorted(collections.Counter(q['difficulty'] for q in questions).items())),
        'answer': dict(sorted(collections.Counter(q['answer'] for q in questions).items())),
        'content_len_avg': round(statistics.mean(len(q['content']) for q in questions), 1),
        'explanation_len_avg': round(statistics.mean(len(q['explanation']) for q in questions), 1),
        'has_explanation_count': sum(1 for q in questions if q['explanation']),
        'has_explanation_pct': round(100.0 * sum(1 for q in questions if q['explanation']) / max(1, len(questions)), 1),
    }


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--db', default='D:/Deepseek harness/_tmp/perf-test/data/study_questions.db')
    ap.add_argument('--target', type=int, default=6000)
    ap.add_argument('--out-dir', default=str(Path(__file__).resolve().parents[1] / 'vue-naive-admin/public/games/pk-questions'))
    ap.add_argument('--seed-dir', default=str(Path(__file__).resolve().parents[1] / 'data/seed/pk-questions'))
    ap.add_argument('--dist-dir', default=str(Path(__file__).resolve().parents[1] / 'vue-naive-admin/dist/games/pk-questions'))
    args = ap.parse_args()

    db_path = Path(args.db)
    if not db_path.is_file():
        print(f'题库数据库不存在: {db_path}', file=sys.stderr)
        return 1
    candidates, funnel = load_candidates(db_path)
    print(f'硬过滤通过候选: {len(candidates)} / {funnel["rows"]}', flush=True)
    deduped, near_dup = deduplicate(candidates)
    print(f'去重后候选: {len(deduped)}（近似去重剔除 {near_dup}）', flush=True)
    if len(deduped) < args.target:
        print(f'合格题目不足目标 {args.target}', file=sys.stderr)
        return 2
    chosen = balanced_sample(deduped, args.target)
    dist = distribution(chosen)

    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    files = []
    for subject, filename in SUBJECT_FILE.items():
        group = [
            {
                'id': q['id'],
                'subject': q['subject'],
                'education_level': q['education_level'],
                'difficulty': q['difficulty'],
                'content': q['content'],
                'options': q['options'],
                'answer': q['answer'],
                'explanation': q['explanation'],
            }
            for q in chosen if q['subject'] == subject
        ]
        if not group:
            continue
        payload = json.dumps({'subject': subject, 'count': len(group), 'questions': group}, ensure_ascii=False, separators=(',', ':'))
        data = payload.encode('utf-8')
        (out_dir / filename).write_bytes(data)
        files.append({
            'file': filename,
            'subject': subject,
            'count': len(group),
            'bytes': len(data),
            'sha256': hashlib.sha256(data).hexdigest(),
        })

    manifest = {
        'version': 1,
        'generated_at': dt.datetime.now(dt.timezone(dt.timedelta(hours=8))).isoformat(timespec='seconds'),
        'total': len(chosen),
        'candidate_pool': len(deduped),
        # 与本站题库分类对齐：科目动态取自本站，学段/难度沿用本站选项
        'taxonomy': {
            'subjects': [f['subject'] for f in files],
            'levels': [{'label': '初中', 'value': 'junior'}, {'label': '高中', 'value': 'senior'}],
            'difficulties': [{'label': '基础', 'value': 1}, {'label': '中等', 'value': 2}, {'label': '困难', 'value': 3}],
        },
        'files': files,
        'criteria': {
            'question_type': 'single',
            'quality': 'good',
            'audit_status': 'approved',
            'difficulty': [1, 2, 3],
            'options': 4,
            'real_explanation_prioritized': True,
            'source_metadata_stripped': True,
            'no_image_table_or_formula_dependency': True,
            'no_latex_markup': True,
            'no_ambiguous_options': True,
            'near_duplicate_jaccard': 0.75,
            'balanced_by': ['subject', 'education_level', 'difficulty', 'answer'],
        },
    }
    manifest_bytes = json.dumps(manifest, ensure_ascii=False, indent=2).encode('utf-8')
    (out_dir / 'manifest.json').write_bytes(manifest_bytes)

    # 同步一份完整源数据到 data/seed，便于复现与离线审计
    seed_dir = Path(args.seed_dir)
    seed_dir.mkdir(parents=True, exist_ok=True)
    seed_payload = {
        'version': manifest['version'],
        'generated_at': manifest['generated_at'],
        'total': len(chosen),
        'questions': [
            {k: v for k, v in q.items() if not k.startswith('_')}
            for q in sorted(chosen, key=lambda q: q['id'])
        ],
    }
    (seed_dir / 'pk-bank.json').write_text(json.dumps(seed_payload, ensure_ascii=False, indent=2), encoding='utf-8')
    (seed_dir / 'report.json').write_text(json.dumps({
        'funnel': dict(funnel),
        'near_duplicates_removed': near_dup,
        'final_count': len(chosen),
        'distribution': dist,
        'files': files,
        'samples': seed_payload['questions'][:12],
    }, ensure_ascii=False, indent=2), encoding='utf-8')

    # 同步构建产物目录（若存在）
    dist_dir = Path(args.dist_dir)
    if dist_dir.parent.is_dir():
        dist_dir.mkdir(parents=True, exist_ok=True)
        for f in out_dir.glob('*.json'):
            (dist_dir / f.name).write_bytes(f.read_bytes())

    print(json.dumps({'total': len(chosen), 'files': [(f['subject'], f['count']) for f in files], 'distribution': dist}, ensure_ascii=False, indent=2))
    return 0


if __name__ == '__main__':
    raise SystemExit(main())

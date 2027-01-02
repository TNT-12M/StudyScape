#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""校验 PK 精选题库分片、manifest 与题目质量约束。"""

from __future__ import annotations

import hashlib
import json
import re
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DIRS = [
    ROOT / 'vue-naive-admin/public/games/pk-questions',
    ROOT / 'vue-naive-admin/dist/games/pk-questions',
]
BAD_RE = re.compile(r'<img|<table|src\s*=|https?://|如图所示|如下图|下图|图中|\$[^\$]+\$|以上都|无法确定|答案\s*[:：]')
UNREADABLE_RE = re.compile(r'[`]|\$|\\[A-Za-z]|[{}]|\^|_|""')


def verify_one(directory: Path) -> int:
    manifest = json.loads((directory / 'manifest.json').read_text(encoding='utf-8'))
    assert manifest['total'] >= 5000, f'total too small: {manifest["total"]}'
    assert len(manifest['files']) == 9, 'expected 9 subject chunks'
    seen_ids: set[int] = set()
    seen_content: set[str] = set()
    counts: Counter = Counter()
    levels: Counter = Counter()
    diff: Counter = Counter()
    answers: Counter = Counter()
    total = 0
    real_exp = 0
    for entry in manifest['files']:
        path = directory / entry['file']
        raw = path.read_bytes()
        assert hashlib.sha256(raw).hexdigest() == entry['sha256'], f'hash mismatch: {entry["file"]}'
        body = json.loads(raw.decode('utf-8'))
        assert body['subject'] == entry['subject'] and body['count'] == entry['count'], f'count mismatch: {entry["file"]}'
        for q in body['questions']:
            total += 1
            assert isinstance(q['id'], int) and q['id'] not in seen_ids, f'duplicate id: {q["id"]}'
            seen_ids.add(q['id'])
            assert q['subject'] in entry['subject'], 'subject mismatch'
            assert q['education_level'] in ('junior', 'senior'), 'bad level'
            assert q['difficulty'] in (1, 2, 3), 'bad difficulty'
            assert isinstance(q['content'], str) and 10 <= len(q['content']) <= 120, f'bad content: {q["id"]}'
            assert isinstance(q['options'], list) and len(q['options']) == 4, f'bad options: {q["id"]}'
            assert len(set(q['options'])) == 4, f'duplicate option: {q["id"]}'
            assert isinstance(q['answer'], int) and 0 <= q['answer'] < 4, f'bad answer: {q["id"]}'
            assert not BAD_RE.search(q['content']), f'bad content pattern: {q["id"]}'
            assert not UNREADABLE_RE.search(q['content']), f'unreadable content: {q["id"]}'
            norm = lambda s: re.sub(r'[\s\W_]+', '', s)
            key = norm(q['content']) + '|' + '|'.join(sorted(norm(o) for o in q['options']))
            assert key not in seen_content, f'duplicate question: {q["id"]}'
            seen_content.add(key)
            for opt in q['options']:
                assert isinstance(opt, str) and 1 <= len(opt) <= 60 and not BAD_RE.search(opt), f'bad option text: {q["id"]}'
            prefixes = [re.match(r'^\s*[（(]?\s*([A-H])\s*[）).、．:：]', o) for o in q['options']]
            assert not (all(prefixes) and len({m.group(1) for m in prefixes}) == 4), f'option prefix remains: {q["id"]}'
            exp = q['explanation']
            assert isinstance(exp, str) and len(exp) <= 240, f'bad explanation: {q["id"]}'
            assert '来源：' not in exp and '数据集' not in exp, f'source metadata in explanation: {q["id"]}'
            if exp:
                real_exp += 1
            counts[q['subject']] += 1
            levels[q['education_level']] += 1
            diff[q['difficulty']] += 1
            answers[q['answer']] += 1
    assert total == manifest['total'], f'total mismatch: {total} vs {manifest["total"]}'
    assert min(counts.values()) >= 500, 'subject distribution unbalanced'
    assert min(diff.values()) >= 500, 'difficulty distribution unbalanced'
    assert min(answers.values()) >= 1000, 'answer position distribution unbalanced'
    print(f'OK {directory}: {total} 题 / 9 学科 / 真实解析 {real_exp} 题 ({real_exp*100/total:.1f}%)')
    print(f'   学段 {dict(levels)} | 难度 {dict(sorted(diff.items()))} | 答案 {dict(sorted(answers.items()))}')
    return total


def main() -> int:
    totals = [verify_one(d) for d in DIRS]
    assert len(set(totals)) == 1, 'public and dist banks differ'
    return 0


if __name__ == '__main__':
    raise SystemExit(main())

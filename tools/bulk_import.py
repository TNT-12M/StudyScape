#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
StudyScape 服务器端批量导入（绕开 HTTP，且把「每插一题扫一次全表」改成「一次建哈希集合」）

用法（在站点机器上）：
    python3 bulk_import.py --src /path/to/out-f3                     # 干跑，只统计
    python3 bulk_import.py --src /path/to/out-f3 --apply             # 写入（自动备份 questions.db）
    python3 bulk_import.py --src out-f3 --apply --qdb /data/StudyScape/questions.db --commit 3000

为什么快：线上 import_questions_json 每插一题都执行
    SELECT ... FROM questions WHERE content=? AND subject=? AND education_level=?
而 questions 只有 subject / question_type / education_level / (education_level,subject) 索引，
content 无索引 → 同科目同学段那 1~1.5 万行逐条比对全文，实测降到 ~1 题/秒且随库增大继续变慢。
本脚本只做一次全表扫描建 md5 集合，再在大事务里批量插入，列口径与线上完全一致。
"""
import argparse, hashlib, json, os, re, shutil, sqlite3, sys, time

# 与 public/php/core/10_json_and_sanitize.php: normalizeQuestionContent 等价
PATTERNS = [
    re.compile(r'^\s*第\s*\d+\s*[题问]\s*', re.U),
    re.compile(r'^\s*[\(\[（【]\s*\d+\s*[\)\]）】]\s*', re.U),
    re.compile(r'^\s*\d+\s*[\.．、\):：）]\s*', re.U),
    re.compile(r'^\s*[一二三四五六七八九十百]+[\.．、\):：）]\s*', re.U),
]


def normalize_content(s):
    if not s:
        return s
    cur, prev, rounds = s, None, 0
    while prev != cur and rounds < 3:
        prev = cur
        for p in PATTERNS:
            cur = p.sub('', cur, count=1)
        rounds += 1
    return cur.strip()


def find_db(explicit):
    cands = [explicit, os.environ.get('QUESTIONS_DB_PATH'),
             '/data/StudyScape/questions.db', 'data/questions.db',
             os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'questions.db')]
    for c in cands:
        if c and os.path.isfile(c):
            return c
    sys.exit('找不到 questions.db，试过：\n  ' + '\n  '.join(str(c) for c in cands) + '\n请用 --qdb 指定')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--src', required=True, help='分片目录（内含 shardNN.json / pNNN.json）')
    ap.add_argument('--qdb', default=None, help='questions.db 路径')
    ap.add_argument('--apply', action='store_true', help='真正写入；不加则干跑')
    ap.add_argument('--commit', type=int, default=2000, help='每多少行提交一次')
    ap.add_argument('--limit', type=int, default=0, help='只处理前 N 题（试跑）')
    ap.add_argument('--no-backup', action='store_true')
    a = ap.parse_args()

    if not os.path.isdir(a.src):
        sys.exit(f'分片目录不存在: {a.src}')
    dbfile = find_db(a.qdb)
    print(f'DB: {dbfile}')

    subj_map = {'政治': '道德与法治', '道法': '道德与法治'}

    con = sqlite3.connect(dbfile, timeout=30)
    con.close()  # 先关掉，备份完再开，避免复制到写入中途的页
    if a.apply and not a.no_backup:
        stamp = time.strftime('%Y%m%d-%H%M%S')
        dst = f'{dbfile}.bak-{stamp}'
        shutil.copy2(dbfile, dst)
        # WAL 未合并的页也在 -wal 里，一起复制，回滚时两个文件放回去即可
        for ext in ('-wal', '-shm'):
            if os.path.exists(dbfile + ext):
                shutil.copy2(dbfile + ext, dst + ext)
        print(f'已备份 → {dst}')
    con = sqlite3.connect(dbfile, timeout=30)
    cur = con.cursor()
    print('journal_mode =', cur.execute('PRAGMA journal_mode').fetchone()[0])
    cur.execute('PRAGMA synchronous=NORMAL')

    t0 = time.time()
    have = set()
    for sb, lv, ct in cur.execute('SELECT subject, education_level, content FROM questions'):
        have.add(hashlib.md5(f'{sb}\0{lv}\0{ct}'.encode('utf-8', 'replace')).hexdigest())
    print(f'已存在题目 {len(have)} 条，建哈希集合耗时 {time.time()-t0:.1f}s')

    files = sorted(f for f in os.listdir(a.src) if f.endswith('.json') and f not in ('manifest.json', 'index.json'))
    st = dict(files=0, rows=0, ins=0, dup_exist=0, dup_batch=0, bad=0)
    batch = set()
    ins_sql = ("INSERT INTO questions (subject, question_type, category, education_level, content,"
               " options, correct_answer, explanation, difficulty, points, is_html, match_key, source_qid)"
               " VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)")
    pend = []

    def flush():
        if not a.apply or not pend:
            return
        cur.executemany(ins_sql, pend)
        pend.clear()
        con.commit()

    t1 = time.time()
    for fn in files:
        try:
            b = json.load(open(os.path.join(a.src, fn), encoding='utf-8'))
        except Exception:
            continue
        if not isinstance(b, dict) or not isinstance(b.get('questions'), list) or not b['questions']:
            continue
        st['files'] += 1
        fsubj = (b.get('subject') or '').strip()
        flevel = (b.get('education_level') or 'senior').strip()
        for q in b['questions']:
            sb = subj_map.get((q.get('subject') or fsubj or '').strip(), (q.get('subject') or fsubj or '').strip())
            lv = (q.get('education_level') or flevel or 'senior').strip()
            if lv not in ('junior', 'senior'):
                lv = 'senior'
            ct = normalize_content(str(q.get('content') or ''))
            ans = str(q.get('correct_answer') or '').strip()
            if not ct or not sb or not ans:
                st['bad'] += 1
                continue
            if a.limit and st['rows'] >= a.limit:
                break
            st['rows'] += 1
            k = hashlib.md5(f'{sb}\0{lv}\0{ct}'.encode('utf-8', 'replace')).hexdigest()
            if k in have:
                st['dup_exist'] += 1
                continue
            if k in batch:
                st['dup_batch'] += 1
                continue
            batch.add(k)
            have.add(k)
            st['ins'] += 1
            opts = q.get('options') or []
            pend.append((sb, str(q.get('question_type') or 'single'),
                         str(q.get('category') or q.get('question_type') or 'single'), lv, ct,
                         json.dumps(opts, ensure_ascii=False) if opts else None, ans,
                         str(q.get('explanation') or ''), int(q.get('difficulty') or 3),
                         float(q.get('points') or 1), 0, '', ''))
            if len(pend) >= a.commit:
                flush()
        if st['files'] % 20 == 0:
            print(f"  ...{st['files']} 片 / 读 {st['rows']} 题 / 待写 {len(pend)} / {time.time()-t1:.0f}s")
    flush()

    print(f"\n{'【已写入】' if a.apply else '【干跑，未写入】加 --apply 落库'}")
    print(f"片 {st['files']} ｜ 读到 {st['rows']} 题 ｜ 新写入 {st['ins']} ｜ 已存在跳过 {st['dup_exist']}"
          f" ｜ 批内重复 {st['dup_batch']} ｜ 字段不合格 {st['bad']} ｜ 耗时 {time.time()-t1:.1f}s")
    if a.apply and not a.no_backup:
        pass
    elif not a.apply:
        print('→ 数字合理后加 --apply（会先备份 questions.db）')
    con.close()


if __name__ == '__main__':
    main()

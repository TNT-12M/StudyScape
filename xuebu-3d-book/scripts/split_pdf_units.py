#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""按章边界预切 PDF 为小型 PDF 单元（供在线版首屏渐进加载，P1-03 / ADR-001）

动机（实测证据）：
  Cloudflare Pages 静态托管对 `Range: bytes=0-63` 返回 HTTP 200（整片 7.34 MB），
  不支持 HTTP 206 范围请求；单纯 7MB 分片下 Range-over-shards 首屏仍需整片下载。
  本脚本把 1,298 页原书按「章起点对齐、单块不超过 MAX_PAGES 页」切成小 PDF，
  每块独立可被 PDF.js 以 `data: Uint8Array` 打开；首屏只下载当前跨页所在的那 1 块
  （约 0.6–1.2 MB），后台闲时预取下一块。

输出：
  build/pdf-units/u000.<hash8>.pdf ... + build/pdf-units/index.json
  index.json = { pdfSha256, maxPages, totalPages, bytesTotal, units: [{id, file, start, end, bytes, sha256}] }
  幂等：若 index.json 的 pdfSha256 / maxPages / version 与当前一致且所有文件存在，直接复用。
"""
import hashlib
import json
import os
import sys

try:
    import pymupdf as fitz
except ImportError:
    import fitz  # noqa

VERSION = 'pdf-units-v4-max12'
MAX_PAGES = 12


def resolve_pdf(root):
    env = os.environ.get('XUEBU_PDF')
    if env and os.path.isfile(env):
        return os.path.abspath(env)
    cfg = os.path.join(root, 'build.local.json')
    if os.path.isfile(cfg):
        with open(cfg, 'r', encoding='utf-8-sig') as f:
            p = json.load(f).get('pdfPath')
        if p:
            ap = p if os.path.isabs(p) else os.path.join(root, p)
            if os.path.isfile(ap):
                return os.path.abspath(ap)
    cli = [a for a in sys.argv[1:] if a.startswith('--pdf=')]
    if cli:
        p = cli[0][6:]
        if os.path.isfile(p):
            return os.path.abspath(p)
    raise SystemExit('未找到原书 PDF（可用 --pdf= / XUEBU_PDF / build.local.json 指定）')


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        while True:
            b = f.read(1 << 20)
            if not b:
                break
            h.update(b)
    return h.hexdigest()


def build_units(root, force=False):
    pdf_path = resolve_pdf(root)
    pdf_sha = sha256_file(pdf_path)
    out_dir = os.path.join(root, 'build', 'pdf-units')
    idx_path = os.path.join(out_dir, 'index.json')
    if os.path.isfile(idx_path) and not force:
        try:
            with open(idx_path, 'r', encoding='utf-8') as f:
                idx = json.load(f)
            if idx.get('pdfSha256') == pdf_sha and idx.get('version') == VERSION and all(os.path.isfile(os.path.join(out_dir, u['file'])) for u in idx['units']):
                print('[pdf-units] 复用已有切块：%d 块' % len(idx['units']))
                return idx
        except Exception:
            pass

    import gzip
    with gzip.open(os.path.join(root, 'build', 'meta.json.gz'), 'rb') as f:
        meta = json.loads(f.read().decode('utf-8'))
    src = fitz.open(pdf_path)
    n = src.page_count
    chapters = meta.get('chapters') or []
    # 1-based chapter page -> 0-based start (ch.page-1)
    cut_points = set([0, n])
    for c in chapters:
        p = int(c.get('page') or 0)
        if 1 <= p <= n:
            cut_points.add(p - 1)
    cuts = sorted(cut_points)
    intervals = []
    for a, b in zip(cuts, cuts[1:]):
        if b <= a:
            continue
        cur = a
        while cur < b:
            end = min(b, cur + MAX_PAGES)
            # 如果尾段太短（<6 页）且并入前一块不超过 MAX_PAGES+6，并入避免小碎块
            intervals.append((cur, end))
            cur = end
    # 合并尾碎块
    merged = []
    for a, b in intervals:
        if merged and (b - a) < 6 and (b - merged[-1][0]) <= (MAX_PAGES + 6):
            pa, _ = merged[-1]
            merged[-1] = (pa, b)
        else:
            merged.append((a, b))

    os.makedirs(out_dir, exist_ok=True)
    # 清掉旧命名文件（避免残留的孤儿文件）
    for fn in os.listdir(out_dir):
        if fn.endswith('.pdf') or fn == 'index.json':
            os.remove(os.path.join(out_dir, fn))

    units = []
    total_bytes = 0
    for i, (a, b) in enumerate(merged):
        out = fitz.open()
        out.insert_pdf(src, from_page=a, to_page=b - 1)
        try:
            out.subset_fonts(verbose=False)
        except Exception as e:
            print('[pdf-units] subset_fonts warning:', e)
        tmp = os.path.join(out_dir, 'tmp_%03d.pdf' % i)
        out.save(tmp, garbage=4, deflate=True)
        out.close()
        h = hashlib.sha256()
        with open(tmp, 'rb') as f:
            data = f.read()
        h.update(data)
        digest = h.hexdigest()
        fname = 'u%03d.%s.pdf' % (i, digest[:8])
        final_path = os.path.join(out_dir, fname)
        os.replace(tmp, final_path)
        size = len(data)
        total_bytes += size
        units.append({
            'id': 'u%03d' % i, 'file': fname,
            'start': a, 'end': b, 'bytes': size, 'sha256': digest
        })
        print('[pdf-units] %s  P%d–P%d  %.2f MB' % (fname, a + 1, b, size / 1048576.0))

    idx = {
        'version': VERSION, 'pdfSha256': pdf_sha, 'maxPages': MAX_PAGES,
        'totalPages': n, 'bytesTotal': total_bytes, 'count': len(units), 'units': units
    }
    with open(idx_path, 'w', encoding='utf-8') as f:
        json.dump(idx, f, ensure_ascii=False, indent=2)
    sizes = [u['bytes'] for u in units]
    print('[pdf-units] 完成：%d 块，合计 %.2f MB，单块 %.2f–%.2f MB' % (len(units), total_bytes / 1048576.0, min(sizes) / 1048576.0, max(sizes) / 1048576.0))
    return idx


if __name__ == '__main__':
    root = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
    build_units(root, force=('--force' in sys.argv[1:]))

# -*- coding: utf-8 -*-
"""从 Clayden 有机化学 PDF 的矢量绘图重建三维分子骨架（用于网页 3D 立体书）。
输出：build/structures.json.gz，结构库 + 每页插图列表。
仅做几何重建与连接关系近似；不替代教材原图。"""
import sys, os, math, json, gzip, re, argparse, collections, hashlib
sys.path.append(r'D:\hongdui\xuebu-3d-book\.pydeps')
import pymupdf

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PDF = r'C:\Users\lenovo\Desktop\01_书籍与讲义\《有机化学》（原书第二版）Jonathan Clayden 等著 delay 译 牛津大学出版社非官方中文版 20251231.pdf'

BOND_COLORS = [
    (0.93, 0.11, 0.14), (0.14, 0.12, 0.13), (0.00, 0.65, 0.31), (0.00, 0.61, 0.27),
    (0.97, 0.58, 0.11), (0.60, 0.42, 0.22), (0.93, 0.13, 0.15), (0.51, 0.38, 0.67),
    (0.0, 0.0, 0.0), (0.18, 0.18, 0.18),
]

def color_match(c, tol=0.09):
    if not c or len(c) < 3:
        return False
    for t in BOND_COLORS:
        if abs(c[0]-t[0]) <= tol and abs(c[1]-t[1]) <= tol and abs(c[2]-t[2]) <= tol:
            return True
    return False

def shoelace(pts):
    s = 0.0
    n = len(pts)
    for i in range(n):
        x1, y1 = pts[i]; x2, y2 = pts[(i+1) % n]
        s += x1*y2 - x2*y1
    return abs(s) * 0.5

def _pts(items):
    pts = []
    for it in items:
        if it[0] == 'l':
            p1, p2 = it[1], it[2]
            if not pts:
                pts.append((p1.x, p1.y))
            pts.append((p2.x, p2.y))
        elif it[0] == 'c':
            for v in it[1:]:
                if hasattr(v, 'x'):
                    pts.append((v.x, v.y))
    out = []
    for p in pts:
        if not out or math.hypot(p[0]-out[-1][0], p[1]-out[-1][1]) > 0.25:
            out.append(p)
    if len(out) > 1 and math.hypot(out[0][0]-out[-1][0], out[0][1]-out[-1][1]) < 0.25:
        out.pop()
    return out

def classify_drawing(d, page_w, page_h):
    r = d['rect']
    if r.width < 0.25 or r.height < 0.25:
        return None
    # 页脚紫色横条、整页背景排除
    if r.y0 > page_h * 0.885 and r.width > page_w * 0.65:
        return None
    pts = _pts(d['items'])
    if len(pts) < 3 or len(pts) > 12:
        return None
    n = len(pts)
    maxd = 0.0; p1 = pts[0]; p2 = pts[0]
    for i in range(n):
        for j in range(i+1, n):
            dd = math.hypot(pts[i][0]-pts[j][0], pts[i][1]-pts[j][1])
            if dd > maxd:
                maxd = dd; p1 = pts[i]; p2 = pts[j]
    if maxd < 3.4 or maxd > 20.8:
        return None
    area = shoelace(pts)
    t = area / maxd
    aspect = maxd / max(t, 0.05)
    ux = (p2[0]-p1[0]) / maxd; uy = (p2[1]-p1[1]) / maxd
    cx = sum(q[0] for q in pts) / n; cy = sum(q[1] for q in pts) / n
    projs = [(q[0]-cx)*ux + (q[1]-cy)*uy for q in pts]
    perps = [-(q[0]-cx)*uy + (q[1]-cy)*ux for q in pts]
    span_p = max(perps) - min(perps)
    e1 = (cx + min(projs)*ux, cy + min(projs)*uy)
    e2 = (cx + max(projs)*ux, cy + max(projs)*uy)
    if 3.3 <= maxd <= 20.8 and 0.2 <= t <= 1.15 and aspect >= 4.2:
        return ('bond', e1, e2, t)
    if len(pts) <= 6 and 3.4 <= maxd <= 20.5 and 0.8 < t <= 2.6 and aspect >= 2.6 and span_p <= 4.2:
        return ('wedge', e1, e2, span_p)
    return None

def extract_bonds(page):
    W = page.rect.width; H = page.rect.height
    segs = []
    for d in page.get_drawings():
        f = d.get('fill'); c = d.get('color')
        fc = color_match(f) if f else False
        cc = color_match(c) if c else False
        if not (fc or cc):
            continue
        # 细矩形 're' 线条
        its = d['items']
        if len(its) >= 1 and all(it[0] == 're' for it in its):
            r = d['rect']; mn = min(r.width, r.height); mx = max(r.width, r.height)
            if 3.4 <= mx <= 20.8 and mn <= 2.2:
                if r.width >= r.height:
                    e1 = (r.x0, (r.y0+r.y1)/2); e2 = (r.x1, (r.y0+r.y1)/2)
                else:
                    e1 = ((r.x0+r.x1)/2, r.y0); e2 = ((r.x0+r.x1)/2, r.y1)
                segs.append([e1, e2, t if False else mn])
            continue
        cl = classify_drawing(d, W, H)
        if cl and cl[0] == 'bond':
            _, e1, e2, t = cl
            # 排除页眉页脚、巨型标题区域的装饰线
            if e1[1] > H*0.9 and e2[1] > H*0.9:
                pass
            segs.append([e1, e2, t])
    # 单条描边线作为键
    for d in page.get_drawings():
        c = d.get('color'); f = d.get('fill')
        if not c or (f is not None):
            continue
        if not color_match(c):
            continue
        if d.get('type') not in ('s', 'fs'):
            continue
        width = d.get('width') or 0
        if width > 1.3:
            continue
        for it in d['items']:
            if it[0] == 'l':
                p1, p2 = it[1], it[2]
                L = math.hypot(p2.x-p1.x, p2.y-p1.y)
                if 3.4 <= L <= 20.8:
                    segs.append([(p1.x, p1.y), (p2.x, p2.y), max(width, 0.4)])
    return segs

# -------- 原子标签 --------
ATOM_TOKEN = re.compile(r'^[A-Z][A-Za-z0-9+\-−]*$')
STOP_LABELS = set('Chapter The And Not But For With From This That They Their When What Which Only Also Thus Into Then More Less Most Some Such Both Each Very Than Have Has Been Were Was Are Can May Will Not Yes All'.split())
ALLOW_LABELS = set('''H C N O S P F Cl Br I B Si Li Mg Na K Al Zn Cu Fe R Ph Ar Me Et Ac Bn Ts H3C CH3 H2C CH2 HC OH HO NH NH2 NH3 N H2O CO2H CO2Et CO2Me CHO OCH3 OC2H5 OEt OMe CN N3 NO2 NO3 SO3H SO2 SO3 PO3H2 MgBr MgCl MgI LiCl CuLi ZnCl B(OH)2 SnBu3'''.split())

def extract_labels(page):
    out = []
    dct = page.get_text('dict')
    for b in dct['blocks']:
        for l in b.get('lines', []):
            for s in l.get('spans', []):
                t = s['text'].strip()
                if not t or len(t) > 8:
                    continue
                if s['size'] > 11.5 or s['size'] < 4.2:
                    continue
                if t in STOP_LABELS or t in ('Chapter', 'NMR'):
                    continue
                if t in ALLOW_LABELS or (ATOM_TOKEN.match(t) and len(t) <= 6 and s['size'] <= 10.2):
                    # 仅化学绘制常用的文字颜色（红/绿/棕/黑），排除蓝色正文/标题
                    col = s['color']
                    r = (col >> 16) & 255; g = (col >> 8) & 255; b = col & 255
                    if b > 120 and b > r + 40 and b > g + 20:
                        continue
                    bbox = s['bbox']
                    out.append({'t': t, 'b': [bbox[0], bbox[1], bbox[2], bbox[3]], 'c': s['color'], 's': s['size']})
    return out

def label_element(tok):
    GENERIC = {'R', 'Me', 'Ph', 'Et', 'X', 'E', 'Nu', 'L', 'Z', 'En', 'Bu', 'Ac', 'A', 'M', 'Y', 'Bn', 'D', 'T', 'Ar', 'Ts', 'Boc', 'Fmoc', 'All', 'Cbz', 'P'}
    if tok in GENERIC:
        return 'C'
    if tok.startswith('O') and len(tok) > 1:
        return 'O'
    if tok.startswith('N') and len(tok) > 2:
        return 'N'
    # 取主要元素
    m = re.findall(r'[A-Z][a-z]?', tok)
    for x in m:
        if x not in ('H', 'D', 'T'):
            return x
        if x in ('H', 'D', 'T'):
            return 'H'
    return 'C'

def cluster_segments(segs, labels, W, H):
    if len(segs) < 2:
        return []
    # 端点聚类
    pts = []
    for s in segs:
        pts.append(s[0]); pts.append(s[1])
    npts = len(pts)
    parent = list(range(npts))
    def find(a):
        while parent[a] != a:
            parent[a] = parent[parent[a]]; a = parent[a]
        return a
    def union(a, b):
        ra, rb = find(a), find(b)
        if ra != rb: parent[rb] = ra
    TOL = 3.3
    for i in range(npts):
        xi, yi = pts[i]
        for j in range(i+1, npts):
            if abs(xi-pts[j][0]) <= TOL and abs(yi-pts[j][1]) <= TOL and math.hypot(xi-pts[j][0], yi-pts[j][1]) <= TOL:
                union(i, j)
    # 每个簇中心
    clusters = collections.defaultdict(list)
    for i in range(npts): clusters[find(i)].append(i)
    verts = []
    node_of = {}
    for root, ids in clusters.items():
        cx = sum(pts[i][0] for i in ids)/len(ids); cy = sum(pts[i][1] for i in ids)/len(ids)
        vid = len(verts)
        verts.append({'x': cx, 'y': cy, 'ids': ids, 'label': None, 'el': 'C'})
        for i in ids: node_of[i] = vid
    # 每个顶点是否已被标签匹配
    for vi, v in enumerate(verts):
        best = None; bestd = 8.5
        vx = sum(pts[i][0] for i in v['ids'])/len(v['ids']); vy = sum(pts[i][1] for i in v['ids'])/len(v['ids'])
        for li, lb in enumerate(labels):
            b = lb['b']; lx = (b[0]+b[2])/2; ly = (b[1]+b[3])/2
            dx = max(b[0]-vx, 0, vx-b[2]); dy = max(b[1]-vy, 0, vy-b[3])
            dd = math.hypot(dx, dy)
            if dd < bestd:
                bestd = dd; best = li
        if best is not None:
            v['label'] = best
            # 顶点移到标签中心（若标签是杂原子/基团端点）
            b = labels[best]['b']
            v['x'] = (b[0]+b[2])/2; v['y'] = (b[1]+b[3])/2
            v['el'] = label_element(labels[best]['t'])
    # 共享同一标签的顶点合并
    lbl_groups = collections.defaultdict(list)
    for vi, v in enumerate(verts):
        if v['label'] is not None:
            lbl_groups[v['label']].append(vi)
    remap = list(range(len(verts)))
    for li, ids in lbl_groups.items():
        if len(ids) > 1:
            base = ids[0]
            for o in ids[1:]:
                remap[o] = base
    def R(v): return remap[v]
    # 线段转化为边（顶点对）
    edge_map = collections.OrderedDict()
    for si, s in enumerate(segs):
        v1 = R(node_of[si*2]); v2 = R(node_of[si*2+1])
        if v1 == v2: continue
        key = (min(v1, v2), max(v1, v2))
        edge_map.setdefault(key, []).append(s)
    # 邻接连接组件
    adj = collections.defaultdict(set)
    for (a, b) in edge_map:
        adj[a].add(b); adj[b].add(a)
    # 合并孤立顶点（无剩余边）
    nodes = set(adj.keys())
    seen = set(); comps = []
    for nd in nodes:
        if nd in seen: continue
        stack = [nd]; seen.add(nd); comp = []
        while stack:
            u = stack.pop(); comp.append(u)
            for v in adj[u]:
                if v not in seen:
                    seen.add(v); stack.append(v)
        comps.append(comp)
    out = []
    for comp in comps:
        cs = set(comp)
        if len(comp) < 2: continue
        edges = []
        for (a, b), ss in edge_map.items():
            if a in cs and b in cs:
                # 键级：平行线数量（最多 3）；排除完全重叠的重复线
                mult = 0; centers = []
                for s in ss:
                    mx = (s[0][0]+s[1][0])/2; my = (s[0][1]+s[1][1])/2
                    if any(math.hypot(mx-c[0], my-c[1]) < 1.0 for c in centers): continue
                    centers.append((mx, my)); mult += 1
                if mult == 0: mult = 1
                edges.append([a, b, min(3, mult)])
        if len(edges) < 1: continue
        # 顶点坐标
        coords = {}
        for vi in comp:
            base = vi
            v = verts[base]
            coords[vi] = [v['x'], v['y']]
        # 标签归属
        els = {vi: verts[vi]['el'] if verts[vi]['label'] is not None else 'C' for vi in comp}
        labset = {vi: verts[vi]['label'] for vi in comp}
        # 只保留本组件相关标签文本
        bbox = [min(coords[v][0] for v in comp), min(coords[v][1] for v in comp), max(coords[v][0] for v in comp), max(coords[v][1] for v in comp)]
        bw = bbox[2]-bbox[0]; bh = bbox[3]-bbox[1]
        if bw > W*0.92 and bh > H*0.85: continue
        out.append({'verts': coords, 'edges': edges, 'els': els, 'labset': labset, 'bbox': bbox, 'comp': comp})
    return out

def build_structure(comp, page_w, page_h, labels, pad=4.0):
    coords = comp['verts']; edges = comp['edges']; els = comp['els']
    # 键长中位数（用于标定 1.50 Å）
    bls = []
    for a, b, o in edges:
        x1, y1 = coords[a]; x2, y2 = coords[b]
        bls.append(math.hypot(x2-x1, y2-y1))
    bls = [x for x in bls if x > 2.0]
    if not bls: return None
    bls_sorted = sorted(bls); med = bls_sorted[len(bls_sorted)//2] or 14.6
    scale = 1.50 / med  # pt -> Å
    # 重排顶点索引（可选剥离 H）
    ids = sorted(coords.keys())
    # 简单保留全部；原子数太大则剥离氢（若仍太大则截断保留主骨架）
    heavy = [i for i in ids if els[i] != 'H']
    keep = set(ids)
    if len(ids) > 30 or len(heavy) == 0 or len(ids) - len(heavy) > 26:
        keep = set(heavy)
    if len(keep) < 2: return None
    # 重新索引
    idx = {v: k for k, v in enumerate(sorted(keep))}
    atoms = []
    cx = sum(coords[v][0] for v in keep)/len(keep); cy = sum(coords[v][1] for v in keep)/len(keep)
    # z 抬升：BFS 二色，sp3 顶点交错，平面共轭（含双键）压平
    adj = collections.defaultdict(list)
    has_double = False
    for a, b, o in edges:
        if a in keep and b in keep:
            adj[a].append((b, o)); adj[b].append((a, o))
            if o >= 2: has_double = True
    zmap = {}
    order = []
    for v in sorted(keep):
        if v in zmap: continue
        zmap[v] = 0.0; q = collections.deque([v])
        while q:
            u = q.popleft(); order.append(u)
            for w, o in adj[u]:
                if w not in zmap:
                    zmap[w] = -zmap[u] if abs(zmap[u]) > 1e-6 else 0.26 * (1 if els[w] == 'C' else 1.25)
                    q.append(w)
    # 含双键/三键体系很多是平面（sp2），但环己烷等单键环才抬升；对含双键分子压低 z
    if has_double:
        zmap = {k: v*0.15 for k, v in zmap.items()}
    for v in sorted(keep):
        x = (coords[v][0]-cx)*scale; y = -(coords[v][1]-cy)*scale
        z = zmap.get(v, 0.0) * 0.75
        atoms.append([els[v], round(x, 3), round(y, 3), round(z, 3)])
    bonds = []
    for a, b, o in edges:
        if a in keep and b in keep:
            bonds.append([idx[a], idx[b], int(o)])
    # 去掉重复边
    uniq = {}
    for a, b, o in bonds:
        key = (min(a, b), max(a, b)); uniq[key] = max(uniq.get(key, 0), o)
    bonds = [[a, b, o] for (a, b), o in uniq.items()]
    if len(bonds) < 1: return None
    # 分子式近似（重原子 + 隐式氢）
    cnt = collections.Counter(a[0] for a in atoms)
    # 显式 H 已计入；未标 H 的按价态补隐式 H（不计入式量仅估算展示）
    # 计算键长/键角指标
    blens = [math.hypot(atoms[a][1]-atoms[b][1], atoms[a][2]-atoms[b][2]) for a, b, o in bonds]
    angs = []
    for i in range(len(atoms)):
        nb = [b if a == i else a for a, b, o in bonds if a == i or b == i]
        if len(nb) == 2:
            v1 = (atoms[nb[0]][1]-atoms[i][1], atoms[nb[0]][2]-atoms[i][2]); v2 = (atoms[nb[1]][1]-atoms[i][1], atoms[nb[1]][2]-atoms[i][2])
            n1 = math.hypot(*v1); n2 = math.hypot(*v2)
            if n1 > 0.2 and n2 > 0.2:
                c = max(-1, min(1, (v1[0]*v2[0]+v1[1]*v2[1])/(n1*n2)))
                angs.append(math.degrees(math.acos(c)))
    # 式：用重原子符号计数（暂不补氢），显示为 Hill 顺序
    def hill(c):
        ks = sorted(k for k in c if c[k] > 0)
        s = ''
        if 'C' in c:
            s += 'C' + (str(c['C']) if c['C'] > 1 else '')
            if 'H' in c: s += 'H' + (str(c['H']) if c['H'] > 1 else '')
            for k in ks:
                if k not in ('C', 'H'): s += k + (str(c[k]) if c[k] > 1 else '')
        else:
            for k in ks: s += k + (str(c[k]) if c[k] > 1 else '')
        return s or 'M'
    formula_heavy = hill({k: v for k, v in cnt.items() if k != 'H'})
    # 图形签名：元素 + 带键级的度序列无序哈希
    degs = []
    for i, a in enumerate(atoms):
        bt = 0
        for x, y, o in bonds:
            if x == i: bt += o
            elif y == i: bt += o
        degs.append((a[0], bt, len([1 for x, y, o in bonds if x == i or y == i])))
    # WL 两轮
    labels_wl = [f'{a[0]}:{deg[0]}:{deg[1]}:{deg[2]}' for a, deg in zip(atoms, degs)]
    for _ in range(2):
        newlab = []
        for i in range(len(atoms)):
            nb = sorted(labels_wl[b if a == i else a] + f'-{o}' for a, b, o in bonds if a == i or b == i)
            newlab.append(hashlib.md5((labels_wl[i] + '|' + ','.join(nb)).encode()).hexdigest()[:8])
        labels_wl = newlab
    sig = f'{formula_heavy}|{len(atoms)}|{len(bonds)}|' + hashlib.md5(''.join(sorted(labels_wl)).encode()).hexdigest()
    metrics = [
        {'label': '原子数', 'value': str(len(atoms)), 'note': '含显式杂原子' if any(a[0] != 'C' for a in atoms) else '碳骨架（省略氢）'},
        {'label': '键长范围', 'value': '%.2f–%.2f Å' % (min(blens), max(blens)), 'note': '按教材键长标定'},
        {'label': '键角范围', 'value': ('%d°–%d°' % (min(angs), max(angs))) if angs else '—', 'note': '二配位顶点实测'},
    ]
    return {'sig': sig, 'formula': formula_heavy, 'atoms': atoms, 'bonds': bonds, 'metrics': metrics, 'bbox': comp['bbox']}

def build_all(limit=None, out_path=None, probepages=None):
    d = pymupdf.open(PDF)
    n = min(d.page_count, limit or d.page_count)
    structures = []
    by_sig = {}
    page_figs = [None] * n
    total_components = 0; ok = 0
    for pi in range(n):
        pg = d[pi]
        W = pg.rect.width; H = pg.rect.height
        segs = extract_bonds(pg)
        labels = extract_labels(pg)
        comps = cluster_segments(segs, labels, W, H)
        figs = []
        total_components += len(comps)
        for comp in comps:
            st = build_structure(comp, W, H, labels)
            if not st:
                continue
            ok += 1
            sig = st['sig']
            if sig not in by_sig:
                sid_new = 'm' + hashlib.md5(sig.encode()).hexdigest()[:8]
                by_sig[sig] = {'id': sid_new, 'f': st['formula'], 'a': st['atoms'], 'b': st['bonds'], 'm': st['metrics']}
                structures.append(by_sig[sig])
            sid = by_sig[sig]['id']
            b = st['bbox']
            # 归一化锚点/外接框
            rect = [max(0, b[0]-4), max(0, b[1]-4), min(W, b[2]+4), min(H, b[3]+4)]
            u = ((b[0]+b[2])/2)/W; v = ((b[1]+b[3])/2)/H
            figs.append({'sid': sid, 'r': [round(rect[0]/W,4), round(rect[1]/H,4), round(rect[2]/W,4), round(rect[3]/H,4)], 'a': [round(u,4), round(v,4)], 'n': len(st['atoms']), 'k': 'molecule'})
        # 合并重叠很大且相似的碎片? 简单按面积排序保留前 14 个
        figs.sort(key=lambda f: (f['r'][2]-f['r'][0])*(f['r'][3]-f['r'][1]))
        page_figs[pi] = figs
        if (pi+1) % 100 == 0:
            print('page', pi+1, 'comps', total_components, 'ok', ok, 'uniq', len(structures), flush=True)
    print('DONE pages', n, 'components', total_components, 'structures_ok', ok, 'unique', len(structures))
    if out_path:
        os.makedirs(os.path.dirname(out_path), exist_ok=True)
        with gzip.open(out_path, 'wt', encoding='utf-8') as f:
            json.dump({'pdfPages': d.page_count, 'structures': structures, 'pages': page_figs}, f, ensure_ascii=False, separators=(',', ':'))
        print('written', out_path, os.path.getsize(out_path))
    return structures, page_figs

if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--limit', type=int, default=None)
    ap.add_argument('--out', default=os.path.join(ROOT, 'build', 'structures-test.json.gz'))
    args = ap.parse_args()
    build_all(args.limit, args.out)

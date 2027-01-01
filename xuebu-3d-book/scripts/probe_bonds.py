import sys, math, json, os
sys.path.append(r'D:\hongdui\xuebu-3d-book\.pydeps')
import pymupdf

PDF = r'C:\Users\lenovo\Desktop\01_书籍与讲义\《有机化学》（原书第二版）Jonathan Clayden 等著 delay 译 牛津大学出版社非官方中文版 20251231.pdf'
OUT = r'D:\hongdui\xuebu-3d-book\shots\pdf-sample'

BOND_COLORS = [
    (0.93, 0.11, 0.14),   # 主红 C-C 骨架
    (0.14, 0.12, 0.13),   # 深灰/黑 杂原子键
    (0.00, 0.65, 0.31),   # 绿
    (0.00, 0.61, 0.27),   # 绿2
    (0.97, 0.58, 0.11),   # 橙
    (0.60, 0.42, 0.22),   # 棕
    (0.93, 0.13, 0.15),   # 红变体
    (0.51, 0.38, 0.67),   # 紫（有机金属）
]

def color_match(c, tol=0.08):
    if not c or len(c) < 3:
        return False
    for t in BOND_COLORS:
        if abs(c[0]-t[0]) <= tol and abs(c[1]-t[1]) <= tol and abs(c[2]-t[2]) <= tol:
            return True
    return False

def poly_pts(items):
    pts = []
    for it in items:
        if it[0] == 'l':
            p1, p2 = it[1], it[2]
            if not pts:
                pts.append((p1.x, p1.y))
            pts.append((p2.x, p2.y))
        elif it[0] == 're':
            return None
        elif it[0] == 'c':
            # cubic bezier — include endpoints and control bounding rough points
            for v in it[1:]:
                pts.append((v.x, v.y))
    # dedup close points
    out = []
    for p in pts:
        if not out or math.hypot(p[0]-out[-1][0], p[1]-out[-1][1]) > 0.25:
            out.append(p)
    if len(out) > 1 and math.hypot(out[0][0]-out[-1][0], out[0][1]-out[-1][1]) < 0.25:
        out.pop()
    return out

def shoelace(pts):
    s = 0.0
    n = len(pts)
    for i in range(n):
        x1, y1 = pts[i]
        x2, y2 = pts[(i+1) % n]
        s += x1*y2 - x2*y1
    return abs(s) * 0.5

def centroid(pts):
    x = sum(p[0] for p in pts)/len(pts)
    y = sum(p[1] for p in pts)/len(pts)
    return x, y

def classify_path(d):
    r = d['rect']
    if r.width < 0.3 or r.height < 0.3:
        return None
    if r.y0 > 708 and (d.get('fill') and d['fill'][0] > 0.85 and d['fill'][1] > 0.85):
        return None
    pts = poly_pts(d['items'])
    if not pts or len(pts) < 3 or len(pts) > 12:
        return None
    # bounding polygon corners
    n = len(pts)
    maxd = 0; p1 = pts[0]; p2 = pts[0]
    for i in range(n):
        for j in range(i+1, n):
            dd = math.hypot(pts[i][0]-pts[j][0], pts[i][1]-pts[j][1])
            if dd > maxd:
                maxd = dd; p1 = pts[i]; p2 = pts[j]
    if maxd < 1.5 or maxd > 25:
        return None
    area = shoelace(pts)
    t = area / maxd
    aspect = maxd / max(t, 0.05)
    # straightness check: principal endpoints vs farthest pair centroid alignment
    ux = (p2[0]-p1[0]) / maxd; uy = (p2[1]-p1[1]) / maxd
    px, py = -uy, ux
    cx, cy = centroid(pts)
    projs = [(q[0]-cx)*ux + (q[1]-cy)*uy for q in pts]
    perps = [(q[0]-cx)*px + (q[1]-cy)*py for q in pts]
    tmin, tmax = min(projs), max(projs)
    e1 = (cx + tmin*ux + 0*px, cy + tmin*uy)
    e2 = (cx + tmax*ux, cy + tmax*uy)
    # thickness consistency: perpendicular spread near ends vs middle
    span_p = max(perps) - min(perps)
    # single thin quad
    if 3.5 <= maxd <= 20.5 and 0.22 <= t <= 1.15 and aspect >= 4.5:
        return ('bond', e1, e2, t, (d.get('fill') or d.get('color')))
    # wedge triangle: apex narrow, base up to 3.8pt
    if len(pts) <= 6 and 3.5 <= maxd <= 20 and 0.8 < t <= 2.4 and aspect >= 2.8 and span_p <= 4.2:
        return ('wedge', e1, e2, span_p, (d.get('fill') or d.get('color')))
    # hash dash small segment
    if 1.6 <= maxd < 6.0 and 0.35 <= t <= 1.15 and aspect >= 2.2:
        return ('dash', e1, e2, t, (d.get('fill') or d.get('color')))
    return None

def extract_page(page):
    bonds = []
    dashes = []
    wedges = []
    for d in page.get_drawings():
        f = d.get('fill'); c = d.get('color')
        fc = color_match(f) if f else False
        cc = color_match(c) if c else False
        if not (fc or cc):
            continue
        res = classify_path(d)
        if not res:
            continue
        kind, e1, e2, t, col = res
        rec = {'k': kind, 'p': [round(e1[0],2), round(e1[1],2), round(e2[0],2), round(e2[1],2)], 'c': [round(col[0],2), round(col[1],2), round(col[2],2)] if col else [0,0,0]}
        if kind == 'bond': bonds.append(rec)
        elif kind == 'wedge': wedges.append(rec)
        else: dashes.append(rec)
    # group parallel dashes along a common line into hashed wedges
    used = [False]*len(dashes)
    groups = []
    for i, d in enumerate(dashes):
        if used[i]: continue
        p = d['p']
        x1,y1,x2,y2 = p
        L = math.hypot(x2-x1, y2-y1) or 1
        ux, uy = (x2-x1)/L, (y2-y1)/L
        if ux < 0 or (abs(ux) < 1e-6 and uy < 0): ux, uy = -ux, -uy
        seg = [d]; used[i] = True
        for j in range(i+1, len(dashes)):
            if used[j]: continue
            q = dashes[j]['p']
            qx1,qy1,qx2,qy2 = q
            qL = math.hypot(qx2-qx1, qy2-qy1) or 1
            qux, quy = (qx2-qx1)/qL, (qy2-qy1)/qL
            if qux < 0 or (abs(qux) < 1e-6 and quy < 0): qux, quy = -qux, -quy
            dot = abs(ux*qux + uy*quy)
            if dot < 0.96: continue
            mx, my = (qx1+qx2)/2, (qy1+qy2)/2
            mx0, my0 = (x1+x2)/2, (y1+y2)/2
            dx, dy = mx-mx0, my-my0
            dist_perp = abs(dx*uy - dy*ux)
            proj = dx*ux + dy*uy
            if dist_perp < 0.9 and abs(proj) < 20:
                seg.append(dashes[j]); used[j] = True
        if len(seg) >= 3:
            # sort along perp direction (widest dash is outer end)
            us = []
            for s in seg:
                sp = s['p']
                us.append(((sp[0]+sp[2])/2, (sp[1]+sp[3])/2, math.hypot(sp[2]-sp[0], sp[3]-sp[1])))
            us.sort(key=lambda v: v[2])
            # direction perpendicular to dash, from shortest to longest dash
            mxs = sum(v[0] for v in us)/len(us); mys = sum(v[1] for v in us)/len(us)
            ax, ay = -(us[0][1]-us[-1][1]), us[0][0]-us[-1][0]
            nrm = math.hypot(us[0][0]-us[-1][0], us[0][1]-us[-1][1]) or 1
            # project endpoints along line direction (ux, uy)
            ts = [ (v[0])*ux + (v[1])*uy for v in us ]
            # simple: use min/max projection of points
            P = [(v[0], v[1]) for v in us]
            tmin = min(pt[0]*ux+pt[1]*uy for pt in P); tmax = max(pt[0]*ux+pt[1]*uy for pt in P)
            # choose orientation from shortest to longest
            s0 = us[0]; s1 = us[-1]
            # e1 = narrow end (nearest shortest dash)
            p1x, p1y = s0[0] - ((tmin+tmax)/2 - tmin)*ux*0.5, s0[1] - ((tmin+tmax)/2 - tmin)*uy*0.5
            # simpler: endpoints along dash axis
            # vector perpendicular to dash pointing toward longer dashes
            dxm = us[-1][0]-us[0][0]; dym = us[-1][1]-us[0][1]
            dn = math.hypot(dxm, dym) or 1
            dxm/=dn; dym/=dn
            e1 = ((us[0][0] + ( (min(v[0]*ux+v[1]*uy for v in us)) - us[0][0]*ux-us[0][1]*uy )*ux), (us[0][1] + ((min(v[0]*ux+v[1]*uy for v in us)) - us[0][0]*ux-us[0][1]*uy)*uy))
            e2 = ((us[-1][0] + ((max(v[0]*ux+v[1]*uy for v in us)) - us[-1][0]*ux-us[-1][1]*uy)*ux), (us[-1][1] + ((max(v[0]*ux+v[1]*uy for v in us)) - us[-1][0]*ux-us[-1][1]*uy)*uy))
            wedges.append({'k': 'hash', 'p': [round(e1[0],2), round(e1[1],2), round(e2[0],2), round(e2[1],2)], 'c': seg[0]['c']})
        elif len(seg) <= 2:
            for s in seg:
                # ignore stray short dashes that are likely minus signs / ticks unless near molecule
                pass
    return bonds, wedges

if __name__ == '__main__':
    d = pymupdf.open(PDF)
    for pno in [31, 45, 47, 52, 150, 301]:
        pg = d[pno-1]
        bonds, wedges = extract_page(pg)
        pix = pg.get_pixmap(dpi=110)
        # draw overlay on top of pixmap via shape
        shape = pg.new_shape()
        for b in bonds:
            p = b['p']
            shape.draw_line(pymupdf.Point(p[0], p[1]), pymupdf.Point(p[2], p[3]))
        shape.finish(color=(0, 0.5, 1), width=1.3)
        for w in wedges:
            p = w['p']
            shape.draw_line(pymupdf.Point(p[0], p[1]), pymupdf.Point(p[2], p[3]))
        shape.finish(color=(0.0, 0.75, 0.2), width=1.6, dashes='[2 2] 0')
        shape.commit()
        pix = pg.get_pixmap(dpi=110)
        fn = os.path.join(OUT, 'bonds_p%04d.png' % pno)
        pix.save(fn)
        print('p%d bonds=%d wedges/hash=%d -> %s' % (pno, len(bonds), len(wedges), fn))

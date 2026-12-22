"""Хозяйство вокруг каждой избы: участок, сараи, грядки, стога, плетни, тропинки.
Здесь только расстановка на плоскости, метры те же, что в plan98. Тела предметов ставит village.py.

Участок выпуклый: берём кривой четырёхугольник вокруг избы и подрезаем его там, где начинается сосед, улица, овраг, вода
или место, которое должно остаться пустым. Поэтому соседние дворы почти смыкаются, а одинаковых нет."""
import math, zlib
import numpy as np
import plan98 as P

#           от избы вбок (от, до), от избы вглубь (от, до)
SIZE = dict(rich=((14, 18), (32, 40)), mid=((11, 15), (29, 39)), old=((10, 13), (26, 35)), poor=((8.5, 12), (22, 30)), mavr=((7, 9), (13, 16)), empty=((8, 10), (13, 17)), frame=((8, 10), (12, 15)), srub=((9, 12), (19, 26)))
HUT = dict(rich=(6.9, 3.3), mid=(5.9, 2.9), old=(4.1, 2.4), poor=(4.0, 2.4), mavr=(3.8, 2.4), empty=(4.0, 2.4), frame=(4.4, 2.6), srub=(5.9, 2.9))
LANE, ROAD, GULLY, SHORE = 3.4, 11.5, 10.5, 1.6      # сколько оставить до колеи, большой дороги, оврага и воды


def rnd(id_, k=0): return np.random.default_rng(zlib.crc32(f"{id_}/{k}".encode()))


def cut(poly, n, c):
    """оставить часть многоугольника, где n·p <= c"""
    out = []
    for i, a in enumerate(poly):
        b = poly[(i + 1) % len(poly)]; da, db = n[0] * a[0] + n[1] * a[1] - c, n[0] * b[0] + n[1] * b[1] - c
        if da <= 0: out.append(a)
        if (da < 0 < db) or (db < 0 < da): t = da / (da - db); out.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
    return out


def area(p): return abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(p, p[1:] + p[:1]))) / 2 if len(p) > 2 else 0.


def inside(poly, x, y):
    """расстояние до края выпуклого участка: плюс внутри, минус снаружи; x и y могут быть массивами"""
    x, y = np.asarray(x, float), np.asarray(y, float); d = np.full(x.shape, 1e9); s = 1 if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(poly, poly[1:] + poly[:1])) > 0 else -1
    for a, b in zip(poly, poly[1:] + poly[:1]):
        l = math.hypot(b[0] - a[0], b[1] - a[1])
        if l > 1e-6: d = np.minimum(d, s * ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])) / l)
    return d


def push(poly, c, pts, gap, least=lambda n: -1e9):
    """подрезать участок, чтобы ни одна из точек не была ближе gap; первой идёт та, что ближе к избе"""
    pts = np.asarray(pts, float).reshape(-1, 2); gap = np.broadcast_to(np.asarray(gap, float), len(pts)); d = np.hypot(pts[:, 0] - c[0], pts[:, 1] - c[1]) - gap
    for i in np.argsort(d):
        if len(poly) < 3: return poly
        if inside(poly, *pts[i]) > -gap[i]:
            v = pts[i] - c; l = np.hypot(*v); n = v / l; poly = cut(poly, n, max(float(n @ pts[i] - gap[i]), least(n)))
    return poly


def axis(h):
    """угол участка: вглубь значит от улицы; сама изба может стоять к ней боком. Ещё полуразмеры избы вдоль этих осей"""
    a = h["rz"]; g = h.get("gate")
    if g and math.hypot(h["x"] - g[0], h["y"] - g[1]) > 2: a = math.atan2(-(h["x"] - g[0]), h["y"] - g[1]) + rnd(h["id"], 3).uniform(-.16, .16)
    hu, hv = h.get("hut") or HUT[h["kind"]]; t = h["rz"] - a; return a, abs(hu * math.cos(t)) + abs(hv * math.sin(t)), abs(hu * math.sin(t)) + abs(hv * math.cos(t))


def crosses(p, a, b, step=.5):
    """заходит ли отрезок на участок"""
    n = max(int(math.dist(a, b) / step), 2); t = np.linspace(0, 1, n); return bool((inside(p, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) > .3).any())


def plots(yards, lines, spots):
    """yards: [dict(id, x, y, rz, kind)]; lines: [(точки, отступ)]; spots: [(x, y, радиус)]. Возвращает участки по имени двора."""
    out = {}; samples = [(np.asarray(p, float), g) for p, g in lines]
    for h in yards:
        if h["kind"] not in SIZE: continue
        r = rnd(h["id"]); (s0, s1), (d0, d1) = SIZE[h["kind"]]; pz, eu, ev = axis(h); c, s = math.cos(pz), math.sin(pz); me = np.array([h["x"], h["y"]], float); f = ev + r.uniform(2.4, 4.)
        a, b, d = max(r.uniform(s0, s1), eu + 2), max(r.uniform(s0, s1), eu + 2), r.uniform(d0, d1); q = [(-a, -f - r.uniform(0, 1.2)), (b, -f - r.uniform(0, 1.2)), (b + r.uniform(-3, 2.5), d + r.uniform(-3, 1.5)), (-a + r.uniform(-2.5, 3), d + r.uniform(-3, 1.5))]
        poly = [(h["x"] + u * c - v * s, h["y"] + u * s + v * c) for u, v in q]
        hu, hv = h.get("hut") or HUT[h["kind"]]; ch, sh = math.cos(h["rz"]), math.sin(h["rz"]); least = lambda n: float(n @ me) + abs(n[0] * ch + n[1] * sh) * hu + abs(-n[0] * sh + n[1] * ch) * hv + .5      # плетень никогда не режет избу
        for o in yards:
            if o is h: continue
            v = np.array([o["x"], o["y"]]) - me; l = np.hypot(*v)
            if l < 75:
                w = {"rich": 1.15, "mid": 1.05}; k = w.get(h["kind"], .95) / (w.get(h["kind"], .95) + w.get(o["kind"], .95)); g = .45 + .5 * rnd("".join(sorted((h["id"], o["id"])))).random(); n = v / l; poly = cut(poly, n, max(float(n @ (me + v * k)) - g, least(n)))
        for p, g in samples:
            m = np.hypot(p[:, 0] - me[0], p[:, 1] - me[1]) < 48
            if m.any(): poly = push(poly, me, p[m], g, least)
        near = [q_ for q_ in spots if math.hypot(q_[0] - me[0], q_[1] - me[1]) < 60]
        if near: poly = push(poly, me, [q_[:2] for q_ in near], [q_[2] for q_ in near], least)
        out[h["id"]] = poly
    return out


def homestead(h, poly, year):
    """что стоит на участке. Возвращает службы, стога, грядки, плетни, жерди, тропинки, деревья и вытоптанную часть"""
    r = rnd(h["id"], 7); pz, eu, ev = axis(h); c, s = math.cos(pz), math.sin(pz); L = lambda u, v: (h["x"] + u * c - v * s, h["y"] + u * s + v * c); U = lambda x, y: ((x - h["x"]) * c + (y - h["y"]) * s, -(x - h["x"]) * s + (y - h["y"]) * c)
    kd, dead = h["kind"], h.get("shut") or h["kind"] == "empty"; hu, hv = h.get("hut") or HUT[kd]; Q = [U(*p) for p in poly]; vmax, vmin = max(v for _, v in Q), min(v for _, v in Q); umin, umax = min(u for u, _ in Q), max(u for u, _ in Q)
    box = [(0., 0., h["rz"] - pz, hu, hv)] + [(*U(x, y), a - pz, a_, b_) for x, y, a, a_, b_ in h.get("fixed", [])]; res = dict(poly=poly, serv=[], stacks=[], beds=[], fence=[], poles=[], paths=[], trees=[], logs=None)

    def fits(u, v, a, hu_, hv_, gap, edge=.55):
        """помещается ли прямоугольник на участке и не задевает ли стоящее"""
        ca, sa = math.cos(a), math.sin(a); K = [(u + i * hu_ * ca - j * hv_ * sa, v + i * hu_ * sa + j * hv_ * ca) for i in (-1, 0, 1) for j in (-1, 0, 1)]
        if min(float(inside(Q, *k)) for k in K) < edge: return False
        return all(not hit((u, v, a, hu_ + gap, hv_ + gap), b) for b in box)

    def dry(u, v, a, w, l): return all(not hit((u, v, a, w + .4, l + .4), (*U(b[0], b[1]), b[2] - pz, b[3], b[4])) for b in res["beds"])      # не на грядке

    def put(kind, l, w, spots, gap=.7, turn=.16, **kw):
        for u, v, a in spots:
            for du, dv in ((0, 0), (0, 1.8), (1.2, .6), (-1.2, .6), (0, -1.5), (2.4, 2.4), (-2.4, 2.4)):
                a_ = a + r.normal(0, turn)
                if fits(u + du, v + dv, a_, l / 2 + .45, w / 2 + .45, gap): box.append((u + du, v + dv, a_, l / 2 + .3, w / 2 + .3)); res["serv"].append(dict(kind=kind, at=L(u + du, v + dv), rz=pz + a_, L=l, W=w, **kw)); return u + du, v + dv
        return None

    # ---- двор: с одного бока от избы, за ней службы. Каждый раз по-своему
    side = r.choice([-1, 1]); q = math.pi / 2; L_ = r.uniform(6, 8); back = ev + r.uniform(4.6, 6.4)
    yard_v = ev + {"rich": 12.5, "mid": 9., "old": 7.5, "poor": 5.8, "mavr": 5, "empty": 4, "frame": 4, "srub": 5}[kd] + r.uniform(-.8, 1.2); yard_v = min(yard_v, vmax * .55)
    if kd == "rich": put("barn", 9, 4.8, [(side * (eu + .5), back + 1, q), (-side * (eu + .5), back + 1, q)]); put("barn", 10, 5, [(-side * 1.5, yard_v + 1.5, 0), (0, yard_v + 4, 0)], rows=10); put("shed", 6, 3.4, [(-side * (eu + .5), back, q), (-side * (eu + 4), 1, q)]); put("crib", 4.4, 3.8, [(side * (eu + 5), 1, 0), (-side * (eu + 5), 1, 0)]); put("cellar", 2.6, 2.2, [(side * 3, back - 1, .3), (-side * 5, back, .2)])
    if kd == "mid":
        put("barn", L_, 4.2, [(side * (eu - .3), back, q), (-side * (eu - .3), back, q), (0, back + 1.5, 0), (side * (eu + 4.6), .8, 0)]); put("shed", r.uniform(3.8, 5), 3, [(-side * (eu - 1), back - .5, q), (-side * 1.5, yard_v, 0), (side * 2, yard_v, .2)])
        put("crib", 4, 3.4, [(-side * (eu + 4), .5, 0), (side * (eu + 4), .5, 0), (-side * 5, yard_v + 1, .2)]) if r.random() < .6 else None; put("cellar", 2.6, 2.2, [(side * .5, back - 1.8, .3), (-side * 3, back + 2, -.4)]) if r.random() < .7 else None
    if kd == "old": put("barn", r.uniform(4.8, 6.2), 3.8, [(side * (eu + .2), back - .5, q), (-side * (eu + .2), back - .5, q), (0, back, 0), (side * (eu + 4), 1, 0)]); put("shed", r.uniform(3, 4), 2.7, [(-side * (eu - .5), back - 1, q), (-side * 1, yard_v - .5, 0), (side * (eu + 3), 0, .2)]) if r.random() < .75 else None; put("cellar", 2.6, 2.2, [(-side * 2, back - 1, .3), (side * 2, back + 2, -.4)]) if r.random() < .5 else None
    if kd in ("poor", "mavr"): put("shed", r.uniform(3.2, 4.4), 2.8, [(side * (eu - .4), back - 1.2, q), (-side * (eu - .4), back - 1.2, q), (side * (eu + 2.6), .5, .2), (0, back - 1, 0)]); put("cellar", 2.6, 2.2, [(-side * 2.5, back - 1, .3), (-side * (eu + 2.6), 1, .1)]) if r.random() < .55 and kd == "poor" else None
    if kd == "srub" and r.random() < .5: put("shed", 3.4, 2.6, [(side * (eu - .4), back, q), (-side * (eu + 2.6), .5, .2)])
    if h.get("barnyard") and kd in ("rich", "mid"): put("barn", r.uniform(8.5, 10.5), 5.4, [(side * 2, vmax - 4.5, .1), (-side * 4, vmax - 5, -.1), (0, vmax - 7, 0)], rows=10, big=True)      # гумно на задах

    # ---- поленница у стены
    if not dead:
        for sg in (-side, side):
            if fits(sg * (eu + 1.5), .2, q, 1.8, .55, .1, .3): res["logs"] = (*L(sg * (eu + 1.5), .2), pz + q, 3.4); box.append((sg * (eu + 1.5), .2, q, 1.9, .7)); break
    # ---- стог или два: на задах либо у сарая
    n = 0 if dead or kd in ("mavr", "frame") else {"rich": 2, "mid": 1 + (r.random() < .5), "old": 1, "poor": int(r.random() < .6), "srub": 0}[kd]; n = min(n, 1) if year >= 1931 else n
    for i in range(n):
        for _ in range(40):
            R = r.uniform(1.5, 2.2); u, v = r.choice([umin + R + .7, umax - R - .7]) + r.uniform(-1.5, 1.5), r.uniform(yard_v - 3, vmax - 2)
            if fits(u, v, 0, R + .2, R + .2, .8, .5): box.append((u, v, 0, R + .2, R + .2)); res["stacks"].append((*L(u, v), R, R * r.uniform(1.6, 2.0))); break
    # ---- огород: полосы разной ширины, идут от двора вглубь, часть повёрнута
    greens = ["cabbage", "hemp", "cabbage", "cabbage", "hemp"] if year < 1840 else ["cabbage", "potato", "hemp", "sun", "potato"]
    if not dead and kd != "frame":
        u = umin + .9; a = r.normal(0, .10); i = int(r.integers(5))
        while u < umax - 2.2:
            w = r.uniform(2.6, 5.4) * (.85 if kd in ("poor", "mavr") else 1.)
            for v0 in (yard_v + .8, yard_v + 2.4, yard_v + 4, yard_v + 6, yard_v + 8.5):
                v1 = v0; good = 0
                while fits(u + w / 2, (v0 + v1 + 1.) / 2, a, w / 2 - .2, (v1 + 1. - v0) / 2, .5, .75) and v1 < vmax: v1 += .5; good += 1
                if v1 - v0 > 2.6:
                    if r.random() < .05 + .10 * (kd == "poor"): break      # полоса под травой
                    l = v1 - v0
                    if l > 11 and r.random() < .6: k = r.uniform(.4, .6); parts = [(v0, v0 + l * k - .5), (v0 + l * k + .5, v1)]
                    else: parts = [(v0, v1)]
                    for p0, p1 in parts: res["beds"].append((*L(u + w / 2, (p0 + p1) / 2), pz + a, w / 2 - .25, (p1 - p0) / 2, greens[i % 5])); i += 1
                    break
            u += w + r.uniform(.3, .8)
        # грядка сбоку от избы, если там осталось место
        for sg in (-1, 1):
            w = r.uniform(2.4, 3.6)
            if fits(sg * (eu + 2.4 + w / 2), 1.5, 0, w / 2, 2.4, .5, .7) and dry(sg * (eu + 2.4 + w / 2), 1.5, 0, w / 2, 2.4): res["beds"].append((*L(sg * (eu + 2.4 + w / 2), 1.5), pz, w / 2, 2.4, greens[i % 5])); i += 1
        # тесный двор: грядки там, где осталось место
        for _ in range(60):
            if sum(4 * b[3] * b[4] for b in res["beds"]) > (.20 if kd != "mavr" else .1) * area(poly): break
            w, l = r.uniform(1.3, 2.4), r.uniform(1.6, 3.4); u, v, a = r.uniform(umin, umax), r.uniform(-ev, vmax), r.choice([0, q]) + r.normal(0, .08)
            if fits(u, v, a, w, l, .8, .7) and dry(u, v, a, w, l): res["beds"].append((*L(u, v), pz + a, w, l, greens[i % 5])); i += 1
    # ---- плетень по краю: у ворот разрыв, у бедных часть сторон из жердей или совсем упала
    gate = U(*h["gate"]) if h.get("gate") else (0, vmin); g = min((seg(Q[i], Q[(i + 1) % len(Q)], gate)[0], i) for i in range(len(Q)))[1]
    keep = dict(rich=(1., 0.), mid=(.93, .07), old=(.84, .12), poor=(.72, .2), mavr=(.8, .2), empty=(0., .4), frame=(0., .5), srub=(.2, .5))[kd]
    if dead: keep = (.0, .5)
    gp = None
    for i, a in enumerate(Q):
        b = Q[(i + 1) % len(Q)]; l = math.dist(a, b)
        if l < .8: continue
        if i == g:
            _, t = seg(a, b, gate); t = min(max(t, 1.6 / l), 1 - 1.6 / l) if l > 3.4 else .5; w = min(1.25 / l, .45); gp = (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t); parts = [(0, t - w), (t + w, 1)]
        else: parts = [(0, 1)]
        x = r.random(); where = "fence" if x < keep[0] else "poles" if x < sum(keep) else None
        if i == g and where is None and not dead: where = "poles"
        for t0, t1 in parts:
            if where and (t1 - t0) * l > .7: res[where].append([L(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) for t in (t0, t1)])
    # перегородка между двором и огородом
    if not dead and kd not in ("frame", "mavr") and r.random() < .85:
        v_ = yard_v + .15; lo, hi = [u for u in np.arange(umin, umax, .25) if float(inside(Q, u, v_)) > .2][:1], [u for u in np.arange(umax, umin, -.25) if float(inside(Q, u, v_)) > .2][:1]
        if lo and hi and hi[0] - lo[0] > 6:
            run = []; door = r.uniform(lo[0] + 2, hi[0] - 2)
            for u in np.arange(lo[0], hi[0], .5):
                ok = abs(u - door) > .9 and all(not hit((u, v_, 0, .35, .25), b) for b in box)
                if ok: run.append(u)
                if (not ok or u + .5 >= hi[0]) and run:
                    if run[-1] - run[0] > 1.4: res["fence" if keep[0] > .5 else "poles"].append([L(run[0], v_), L(run[-1], v_)])
                    run = []
    # ---- тропинки: от двери к воротам и дальше к улице, от двери к сараю и в огород
    ch, sh = math.cos(h["rz"]), math.sin(h["rz"]); D = lambda u, v: (h["x"] + u * ch - v * sh, h["y"] + u * sh + v * ch)      # от самой избы
    e = hu - 1.7; door = D(e, -hv - .4); gp = gp or (0, vmin); out_ = h.get("gate"); g_ = L(*gp)
    res["paths"].append([door, D(e, -hv - 1.6), g_] + ([tuple(out_)] if out_ and math.dist(g_, out_) < 26 and not any(crosses(q_, g_, out_) for q_ in h.get("others", [])) else [])); round_ = [door, D(hu + 1.1, -hv - .8), D(hu + 1.1, hv + 1.2)]
    for q_ in res["serv"][:2]: res["paths"].append(round_ + [q_["at"]])
    if not dead: res["paths"].append([round_[-1], L(r.uniform(-2, 2), yard_v), L(r.uniform(umin * .4, umax * .4), min(vmax - 2, yard_v + 9))])
    # ---- дерево-другое у плетня
    for k in range(int(r.random() < .55) + int(kd in ("rich", "mid") and r.random() < .6)):
        for _ in range(30):
            u, v = r.uniform(umin, umax), r.uniform(vmin + 1, vmax)
            if fits(u, v, 0, 1.3, 1.3, .9, .9) and dry(u, v, 0, .9, .9): res["trees"].append((*L(u, v), "apple" if kd in ("rich", "mid") or r.random() < .5 else "willow")); box.append((u, v, 0, 1, 1)); break
    # двор вытоптан до перегородки
    n = (-s, c); res["worn"] = dict(rich=1.2, mid=1.15, old=1.05, poor=1., mavr=.95, empty=.35, frame=.7, srub=.9)[kd] * (.5 if h.get("shut") else 1); res["yard"] = cut(poly, n, n[0] * h["x"] + n[1] * h["y"] + yard_v); res["box"] = [(*L(u, v), a + pz, a_, b_) for u, v, a, a_, b_ in box]
    return res


def seg(a, b, p):
    v = (b[0] - a[0], b[1] - a[1]); l = v[0] ** 2 + v[1] ** 2 or 1e-9; t = min(max(((p[0] - a[0]) * v[0] + (p[1] - a[1]) * v[1]) / l, 0), 1); return math.hypot(a[0] + v[0] * t - p[0], a[1] + v[1] * t - p[1]), t


def hit(a, b):
    """пересекаются ли два повёрнутых прямоугольника (u, v, угол, полдлины, полширины)"""
    d = (b[0] - a[0], b[1] - a[1])
    for t in (a[2], a[2] + math.pi / 2, b[2], b[2] + math.pi / 2):
        x, y = math.cos(t), math.sin(t); r = sum(q[3] * abs(x * math.cos(q[2]) + y * math.sin(q[2])) + q[4] * abs(-x * math.sin(q[2]) + y * math.cos(q[2])) for q in (a, b))
        if abs(d[0] * x + d[1] * y) > r: return False
    return True

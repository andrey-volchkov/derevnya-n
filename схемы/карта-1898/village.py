"""Большая деревня 1898 года: сцена картинки плюс всё вокруг. Набросок для выбора расстановки, не финальная сцена."""
import sys, json, time
import scene as S0
from scene import *
from lib import _h
import assets as A0
import plan98 as P
import usadby as US

INF = 1e6
RAV = P.RAVINE
import os
YR = int(os.environ.get("YEAR", 0))          # 0: деревня 1898 года, как её принял Андрей; иначе любой год из списка построек
if YR:
    import postroiki as LST
    def _cut(path, k):
        A = np.array(path, float); l = np.r_[0, np.cumsum(np.hypot(*np.diff(A, axis=0).T))]; full = l[len(P.RAVINE) - 1]; t = min(full * k, l[-1]); n = np.searchsorted(l, t); f = (t - l[n - 1]) / (l[n] - l[n - 1]); return [tuple(a) for a in A[:n]] + [tuple(A[n - 1] + (A[n] - A[n - 1]) * f)]
    RAV = _cut(P.RAVINE + P.RAV1950[1:], LST.RAVLEN[YR])
    PH = {i: LST.phase(rows, YR) for i, rows in LST.Y.items()}; CO = {c[0]: LST.phase(c[4], YR) for c in LST.C}; PIC = {i for i, p in PH.items() if p and p[2] == "pic"}; OV = LST.stoves(YR); BASE = {h["id"]: h for h in P.yards()}; OLDXY = {(x, y): f"к{i + 1}" for i, (x, y, _) in enumerate(P.OLD)}
    LIFE = {1800: .6, 1812: .6, 1837: .7, 1861: .8, 1873: .9, 1933: .12, 1938: .6, 1942: .3, 1943: .2, 1944: 0., 1950: .4}.get(YR, 1.)
    WAR_ = YR == 1944; FRONT = YR in (1943, 1944)      # 1943: начало остановки, полдеревни стоит; 1944: её конец, одни печи
    TRENCH = [[(-13, 9), (-9, 13.5), (-11, 18), (-6, 22), (-8, 27), (-2, 31), (-4, 37)], [(20, -20), (26, -17), (31, -21), (38, -18), (45, -23), (52, -20)], [(-20, 74), (-14, 78), (-9, 73), (-2, 77), (4, 72)], [(98, 20), (94, 27), (99, 33), (94, 40), (98, 47)]] if FRONT else []
    if YR == 1943: TRENCH = [TRENCH[0][:3], TRENCH[1], TRENCH[3]]      # пока избы у дуба стоят, окоп только у самого ствола
    _c = np.random.default_rng(43); CRAT = [(float(_c.uniform(-110, 130)), float(_c.uniform(-45, 150)), float(_c.uniform(1.4, 3.4))) for _ in range(75)] + [(q["x"], q["y"], 4.5) for q in LST.rows() if q["место"] == "воронка" and q["обычно"]] if WAR_ else []
else: PH = {}; CO = {}; PIC = {f"к{i}" for i in range(1, 10)}; OV = []; LIFE = 1.; WAR_ = FRONT = False; TRENCH = []; CRAT = []
has = lambda k: not YR or CO.get(k) is not None
mid_ = lambda: P.MIDDLE73 if YR >= 1873 else P.MIDDLE


def era_yards():
    """дворы выбранного года: на местах с картинки вид «pic», остальные собираются из списка"""
    if not YR: return P.yards()
    out = []
    for i, h in BASE.items():
        p = PH[i]
        if not p: continue
        if i in PIC: out.append(dict(h)); continue
        kind = {"srub": "mid", "office": "mid", "frame": "frame"}.get(p[2], p[2]); g = dict(h, kind=kind, old=False, roof=p[3], shut=LST.shut(p, YR), st=p[2])
        if h["old"]: _, q = P.near(h["x"], h["y"], P.T0); g.update(gate=tuple(q), lane="T0", turn=0, plan="none" if kind in ("poor", "old") else "apart", ex="potato" if kind != "poor" else "weeds")
        if p[2] in ("srub", "frame"): g.update(plan="none", ex="potato")
        if YR >= 1931 and p[2] not in ("srub", "frame"): g.update(ex=" ".join(w for w in g["ex"].split() if not w.startswith(("bees", "stack", "hemp"))))
        if g["shut"]: g.update(ex="weeds", plan="none" if kind == "poor" else g["plan"])
        out.append(g)
    return out


def pd(x, y, path, reach):
    """расстояние до линии; дальше reach не считаем"""
    x = np.asarray(x, float); y = np.asarray(y, float); C = P.dense(path, 8); d = np.full(x.shape, INF); sd = np.full(x.shape, INF)
    lo, hi = C.min(0) - reach, C.max(0) + reach; m = (x > lo[0]) & (x < hi[0]) & (y > lo[1]) & (y < hi[1])
    if not m.any(): return d, sd
    X, Y = x[m], y[m]; D = np.full(X.shape, INF); SD = np.full(X.shape, INF)
    for a, b in zip(C[:-1], C[1:]):
        k = (X > min(a[0], b[0]) - reach) & (X < max(a[0], b[0]) + reach) & (Y > min(a[1], b[1]) - reach) & (Y < max(a[1], b[1]) + reach)
        if not k.any(): continue
        v = b - a; l = v @ v; xx, yy = X[k], Y[k]; t = np.clip(((xx - a[0]) * v[0] + (yy - a[1]) * v[1]) / l, 0, 1); dx = xx - a[0] - t * v[0]; dy = yy - a[1] - t * v[1]; e = np.hypot(dx, dy); old = D[k]; n = e < old
        D[k] = np.where(n, e, old); SD[k] = np.where(n, np.sign(v[0] * dy - v[1] * dx) * e, SD[k])
    d[m] = D; sd[m] = SD; return d, sd


class Big(World):
    def __init__(s):
        super().__init__("natura", "live"); s.L = dict(s.L, houses=[h for h in s.L["houses"] if (h[0], h[1]) in P.OLDROOF and (not YR or OLDXY[(h[0], h[1])] in PIC)]); s.Y = era_yards(); s.new = [h for h in s.Y if not h["old"]]; s.beds_ = []; s.trod = []; s.foot = []; s.terr = []
        pts = [(h["x"], h["y"], 6.5, 11.5) for h in s.new] + [(*P.INN, 10, 17), (*P.SMITHY, 5, 9)]
        s.farm = {}; s.mid = []
        s.terr = [(x, y, a, b, float(s.raw(np.array([float(x)]), np.array([float(y)]))[0])) for x, y, a, b in pts]

        if YR: s.settle()

    def settle(s):
        """участки и хозяйство всех дворов этого года"""
        home = [h for h in s.new if h["kind"] != "frame"]; fresh = {h["id"] for h in home if h.get("st") in ("srub", "office")}      # новые срубы 1950 года ещё без служб
        if YR < 1868:   # дворы с картинки стоят так рано по одному: им тоже нужен свой участок
            for h in s.Y:
                if h["old"] and h["id"] in PIC and h["id"] != "к1":
                    _, q = P.near(h["x"], h["y"], P.T0); b = P.OLDROOF[(h["x"], h["y"])][1]; c, n = math.cos(h["rz"]), math.sin(h["rz"]); k = [x for x, y, *_ in P.OLD].index(h["x"]) - 1
                    h.update(kind="mid", gate=tuple(q), hut=(6., 3.3), keep=True, fixed=[(h["x"] - n * 7.6 - c * 3, h["y"] + c * 7.6 - n * 3, h["rz"] + .1 + (k % 3 - 1) * .22, b[1] / 2 + .3, (1.8 + b[1] * .06) + .3)] if b else []); home.append(h)
        d = P.dense; circle = lambda x, y, r: [(x, y, r)]; lines = [(d(p), US.LANE) for p in P.LANES.values()] + [(d(P.ALLEY), 5.), (d(P.BIG), US.ROAD), (d(RAV), US.GULLY)]
        X, Y = np.meshgrid(np.arange(-180., 100, 2), np.arange(-86., -36, 2)); m = s.raw(X, Y) < P.WATER + .75; lines.append((np.c_[X[m], Y[m]], US.SHORE))
        s.mid = [m_ for m_ in P.MIDDLE0 if m_[-1] >= YR]; lines.append((d(P.SHORE), .8))
        spots = circle(*P.OAK, 6.5) + circle(-20, -1, 9) + circle(*P.CHURCH, 15) + circle(*P.CEM[:2], 17) + circle(*P.INN, 18) + circle(66, -4, 2.2) + circle(6, -30, 2.2) + circle(56, 47, 2.2)
        spots += circle(30, 53, 4)      # лужайка посередине, на ней колодец
        if YR >= 1873: spots += circle(*P.MIDWELL, 3.5) + circle(101, 8, 4) + circle(133, -2, 4) + circle(140, 128, 4)      # место у колодца и пустыри у большой дороги: с ними участки как в готовой сцене 1898 года
        spots += [(q["x"], q["y"], 9. if q["вид"] != "общая" else 4.) for q in LST.V if (q["с"] or 0) <= YR <= (q["по"] or 1950) and (q["вид"] != "общая" and q["место"] != "к8" or q["место"] in ("печи",))]      # здесь встанут постройки других решений
        if has("кузница"): spots += circle(*P.SMITHY, 9)
        if has("баня"): spots += circle(16, -52, 4)
        if has("школа"): spots += circle(*P.SCHOOL, 12)
        if has("коровник"): spots += circle(75, 66, 22)
        if has("сад"): spots += circle(*P.GARDEN[:2], 14)
        if 1861 <= YR <= 1942 or YR == 1950: spots += [(x, y, max(hu, hv) + 1.5) for kd, x, y, _, hu, hv, _ in mid_() if YR != 1950 or kd != "orchard"]
        kin = lambda h: dict(h, kind="srub") if h["id"] in fresh else h
        s.plot = US.plots([kin(h) for h in s.Y], lines, spots) if home else {}; big = {"к2", "к5", "к9", "в3", "в6", "н5", "ц3", "з7", "о4", "о5", "п1"}
        for h in home:
            if US.area(s.plot[h["id"]]) > 60: s.farm[h["id"]] = US.homestead(dict(kin(h), barnyard=h["id"] in big and YR < 1931, others=[q for i, q in s.plot.items() if i != h["id"] and len(q) > 2]), s.plot[h["id"]], YR)

        free = []
        for kd, x, y, a, hu, hv, t in s.mid:      # дальний огород ставим только там, где он никому не мешает
            for k in (1, .85, .7):
                C = [(x + (u * math.cos(a) - v * math.sin(a)), y + (u * math.sin(a) + v * math.cos(a))) for u in np.linspace(-1, 1, 5) * (hu * k + .9) for v in np.linspace(-1, 1, 5) * (hv * k + .9)]
                if all(float(US.inside(F["poly"], *c)) < -.3 for F in s.farm.values() for c in C): free.append((kd, x, y, a, hu * k, hv * k, t)); break
        s.mid = free

    def lot(s, x, y):
        """сколько метров до ближайшего участка, внутри меньше нуля"""
        d = np.full(np.shape(x), 1e9)
        for _, cx, cy, _, hu, hv, _ in s.mid: d = np.minimum(d, np.hypot(np.asarray(x) - cx, np.asarray(y) - cy) - max(hu, hv) - 1)
        for F in s.farm.values(): d = np.minimum(d, -US.inside(F["poly"], x, y))
        return d

    def busy(s, x, y, gap=1.):
        """занято ли место сараем, стогом или избой"""
        return any(US.hit((x, y, 0, gap, gap), b) for F in s.farm.values() for b in F["box"])

    def raw(s, x, y):
        z = (fbm(x * .045, y * .045, 4, 3) - .5) * 1.5 * sm(9, 30, np.hypot(x, y)) + (fbm(x * .35, y * .35, 3, 8) - .5) * .16
        for hx, hy, r, h in s.L["hill"] + [P.EHILL]: z = z + h * np.exp(-(((x - hx) ** 2 + (y - hy) ** 2) / (2 * r * r)) ** 1.15)
        d = np.hypot(x - 16, y + 30); z = z + sm(120, 900, d) * (fbm(x * .0028 + 4, y * .0028, 4, 21) - .30) * 62 + sm(60, 260, d) * (fbm(x * .011, y * .011, 3, 5) - .5) * 9
        dv, _ = pd(x, y, P.VALLEY, 80); dv = dv + (fbm(x * .028, y * .028, 3, 14) - .5) * 30 + 9 * sm(-20, -75, x)
        floor = -7.6 + 2.2 * sm(-70, -150, x) - 1.0 * sm(90, 200, x); k = 1 - sm(13, 53, dv); z = z * (1 - k * sm(-420, -260, x) * sm(420, 260, x)) + floor * k * sm(-420, -260, x) * sm(420, 260, x)
        return z

    def height(s, x, y):
        x = np.asarray(x, float); y = np.asarray(y, float); z = s.raw(x, y)
        for hx, hy, a, b, zc in s.terr:
            q = np.hypot(x - hx, y - hy); m = q < b
            if m.any(): t = 1 - sm(a, b, q[m]); z[m] = z[m] * (1 - t) + zc * t
        bd, bs = pd(x, y, P.BIG, 30); dam = np.exp(-((y + 78) / 24.) ** 2 * .5) * (np.abs(y + 78) < 60); t = (1 - sm(6.5, 15., bd)) * sm(.02, .3, dam); z = z * (1 - t) + np.maximum(z, -3.9) * t   # плотина
        dr, _ = pd(x, y, RAV, 14); dr = dr + (fbm(x * .35, y * .35, 3, 31) - .5) * 3.2; s_ = 1 - sm(.12 * 7, 7., dr); z = z - 6. * s_ ** .8 * sm(-7.2, -2.5, z)
        rd, sd = s.lane(x, y); z = z - .10 * (1 - sm(1.2, 2.6, rd)) - .055 * np.exp(-((np.abs(sd) - .74) / .16) ** 2)
        for tr in TRENCH: d, _ = pd(x, y, tr, 4); d = d + (fbm(x * 1.1, y * 1.1, 2, 13) - .5) * .25; z = z - 1.35 * (1 - sm(.5, 1., d)) + .34 * np.exp(-((np.minimum(d, 9) - 1.5) / .5) ** 2)
        for cx, cy, r in CRAT:
            q_ = np.hypot(x - cx, y - cy) / r; m = q_ < 3
            if m.any(): z[m] += -r * .42 * np.exp(-(q_[m] * 1.25) ** 3) + r * .16 * np.exp(-((q_[m] - 1.15) / .28) ** 2)
        z = z - .22 * (1 - sm(6., 10., bd)); w = np.abs(bs)
        for q in (1.0, 2.5, 4.4, 5.9): z = z - .07 * np.exp(-((w - q) / .2) ** 2)
        return z

    def lane(s, x, y):
        d = np.full(x.shape, INF); sd = np.full(x.shape, INF)
        for p in list(P.LANES.values()) + [P.ALLEY]: a, b = pd(x, y, p, 60 if p is P.T0 else 45); m = a < d; d = np.where(m, a, d); sd = np.where(m, b, sd)
        return d, sd

    def crop(s, x, y):
        if not YR or YR < 1931: return super().crop(x, y)
        q = 420.; wx = x + 40 * (fbm(x * .006, y * .006, 2, 9) - .5); wy = y + 40 * (fbm(x * .006 + 7, y * .006, 2, 9) - .5); ci = np.floor(wx / q).astype(np.int64); cj = np.floor(wy / q).astype(np.int64); a = -.35 + 1.1 * _h(ci, cj, 5); w = 75 + 50 * _h(ci, cj, 6); u = x * np.cos(a) + y * np.sin(a); k = np.floor(u / w).astype(np.int64); f = u / w - k; h = _h(k, ci * 73 + cj * 131, 77)
        names = ["clover", "fallow", "clover", "clover", "hemp"] if FRONT else ["rye", "stub", "rye", "oat", "fallow", "potato", "clover", "buck"]; return np.array(names)[np.minimum((h * len(names)).astype(int), len(names) - 1)], f, a

    def ground(s, x, y):
        z = s.height(x, y); n1 = fbm(x * .22, y * .22, 5, 41); n2 = fbm(x * 1.7, y * 1.7, 4, 42); n3 = fbm(x * 9, y * 9, 3, 43)
        G = lin("#5d7431") * (1 - n1[..., None]) + lin("#8d8a44") * n1[..., None]; G = G * (.72 + .5 * n2[..., None])
        # низина сочнее и темнее, выгон у воды выбит гусями и скотиной
        dv, _ = pd(x, y, P.VALLEY, 70); wet = (1 - sm(20, 60, dv))[..., None]; G = G * (1 - wet * .45) + lin("#56732f") * (.7 + .5 * n2[..., None]) * wet * .45
        dirt = lin("#8d7354") * (.75 + .5 * n2[..., None])
        rd, sd = s.lane(x, y); mr = 1 - sm(1.35, 2.35, rd + (n2 - .5) * 1.5); mid = np.exp(-(sd / .30) ** 2) * sm(.45, .6, n1 + .1)
        mp = np.zeros(x.shape)
        for p in s.paths + s.trod: d, _ = pd(x, y, p, 3); mp = np.maximum(mp, 1 - sm(.3, 1.0, d + (n2 - .5) * .9))
        for p in ([P.SHORE] + (P.GREEN if YR < 1838 else P.GREEN[:1]) if s.farm else []): d, _ = pd(x, y, p, 3); mp = np.maximum(mp, .85 * (1 - sm(.5, 1.3, d + (n2 - .5) * 1.1)))
        for F in s.farm.values():
            for p in F["paths"]: d, _ = pd(x, y, p, 3); mp = np.maximum(mp, 1 - sm(.5, 1.25, d + (n2 - .5) * .9))
        yard = sm(0, 1.2, np.minimum(np.minimum(x + 12.4, 9.6 - x), np.minimum(y + 4.4, 13.5 - y)) + (n1 - .5) * 3); mp = np.maximum(mp, yard * .72 * sm(.36, .56, n2 * .6 + n1 * .4 + .06)) if "к1" in PIC else mp
        nb = np.zeros(x.shape)
        for hx, hy, _, _ in s.L["houses"]: nb = np.maximum(nb, 1 - sm(4.5, 8.5, np.hypot(x - hx, y - hy) + (n1 - .5) * 5))
        for h in s.new:   # у богатых двор выметен, у бедных протоптано пятно, пустой зарос
            if h["id"] in s.farm: continue
            a, b, k = dict(rich=(8.5, 13, .95), mid=(4.5, 9.5, .85), poor=(3, 6.5, .7), old=(2.5, 6, .55), empty=(.5, 3, .3), mavr=(3, 6, .7), frame=(5, 8, .8))[h["kind"]]; c, q = math.cos(h["rz"]), math.sin(h["rz"]); cx, cy = h["x"] - q * 4, h["y"] + c * 4; m = np.hypot(x - cx, y - cy) < 22
            if m.any(): nb[m] = np.maximum(nb[m], k * (1 - sm(a, b, np.hypot(x[m] - cx, y[m] - cy) + (n1[m] - .5) * 8)))
        for F in s.farm.values():
            c = np.mean(F["yard"], 0) if len(F["yard"]) > 2 else (900., 900.); m = np.hypot(x - c[0], y - c[1]) < 32
            if m.any(): d = US.inside(F["yard"], x[m], y[m]); nb[m] = np.maximum(nb[m], F["worn"] * sm(-.4, 2.2, d + (n1[m] - .5) * 4.5 + (n2[m] - .5) * 1.6))
        for cx, cy, rr in ((*P.INN, 19),) + (((*P.SMITHY, 9),) if has("кузница") else ()): nb = np.maximum(nb, .9 * (1 - sm(rr * .6, rr, np.hypot(x - cx, y - cy) + (n1 - .5) * 9)))
        mp = np.maximum(mp, nb * .75); bd, bs = pd(x, y, P.BIG, 40); mb1 = 1 - sm(5.6, 9.6, bd + (n1 - .5) * 6 + (n2 - .5) * 2)
        mdirt = np.clip(np.maximum(np.maximum(mr * (1 - .5 * mid), mp), mb1 * np.clip(1.04 - .7 * sm(.56, .68, fbm(x * .16, y * .16, 3, 57)) * sm(.35, .6, n2), 0, 1)), 0, 1)
        C = G * (1 - mdirt[..., None]) + dirt * mdirt[..., None]; C = C * (1 - .28 * (np.exp(-((np.abs(sd) - .74) / .17) ** 2) * mr)[..., None])
        for q in (1.0, 2.5, 4.4, 5.9): C = C * (1 - .24 * (np.exp(-((np.abs(bs) - q + (n1 - .5) * .8) / .2) ** 2) * mb1)[..., None])
        soil = lin("#33271d") * (.7 + .6 * n3[..., None]); mbd = np.zeros(x.shape)
        x0, x1, y0, y1 = s.beds; mb_ = (1. if "к1" in PIC else 0.) * sm(0, .25, np.minimum(np.minimum(x - x0, x1 - x), np.minimum(y - y0, y1 - y))); fur = .5 + .5 * np.sin((x + .08 * n2) * TAU / .95)
        z = z + mb_ * .11 * fur; C = C * (1 - mb_[..., None]) + soil * (.7 + .5 * fur[..., None]) * mb_[..., None]; mbd = np.maximum(mbd, mb_)
        for cx, cy, rz, hu, hv, kind in s.beds_:
            m = np.hypot(x - cx, y - cy) < math.hypot(hu, hv) + 1
            if not m.any(): continue
            c, q = math.cos(rz), math.sin(rz); u = (x[m] - cx) * c + (y[m] - cy) * q; v = -(x[m] - cx) * q + (y[m] - cy) * c; w = sm(0, .5, np.minimum(hu - np.abs(u), hv - np.abs(v)) + (n2[m] - .5) * .8); f = .5 + .5 * np.sin(u * TAU / .95)
            z[m] += w * .11 * f; col = soil[m] * (.75 + .5 * f[:, None]); C[m] = C[m] * (1 - w[:, None]) + col * w[:, None]; mbd[m] = np.maximum(mbd[m], w)
        # поля: на картинке как было, вокруг новых дворов подходят прямо к огородам
        r0, _ = pd(x, y, P.T0, 60); vill = np.minimum(np.minimum(r0, 60), np.hypot(x - 2, y - 2) * .8); mf = sm(34, 38, vill + (n1 - .5) * 6) if not s.farm or YR >= 1868 else np.ones(x.shape)
        D = np.minimum(np.minimum(rd - 7, bd - 13), dv - 47 - (n1 - .5) * 12); dr, _ = pd(x, y, RAV, 14); dr = dr + (fbm(x * .35, y * .35, 3, 31) - .5) * 3.2; D = np.minimum(D, dr - 9)
        if s.farm: D = np.minimum(D, s.lot(x, y) - 2.6 - (n1 - .5) * 3)
        for h in s.new if not s.farm else (): c, q = math.cos(h["rz"]), math.sin(h["rz"]); D = np.minimum(D, np.hypot(x - h["x"] + q * 9, y - h["y"] - c * 9) - (21 if h["kind"] in ("rich", "mid") else 16) - (n1 - .5) * 10)
        for cx, cy, rr in ((*P.INN, 26), (*P.CEM[:2], 22), (*P.MANOR, 52), (*P.SCHOOL, 13), (*P.GARDEN[:2], 15)): D = np.minimum(D, np.hypot(x - cx, y - cy) - rr)
        ex = [((-2, -22), 34), ((60, 6), 24), ((56, 70), 20)] if not s.farm or YR >= 1868 else [((-2, -26), 34), ((-24, 8), 21), ((38, -26), 22), ((72, -30), 14)]
        for (cx, cy), rr in ex: D = np.minimum(D, np.hypot(x - cx, y - cy) - rr - (n1 - .5) * 14)
        mf = mf * sm(0, 2.5, D)
        for hx, hy, r, _ in s.L["hill"][:1]: mf = mf * sm(.62 * r, .74 * r, np.hypot((x - hx) * .8, y - hy) + (n1 - .5) * 2)
        kind, f, ang = s.crop(x, y); edge = np.minimum(f, 1 - f); w = 14.; bnd = sm(.0, .30 / w * 1.3, edge - .012); K = np.zeros(x.shape + (3,))
        for k_, c in CROPS.items(): K[kind == k_] = lin(c)
        row = .5 + .5 * np.sin((x * np.cos(ang) + y * np.sin(ang)) * TAU / 1.1); K = K * (.80 + .22 * row[..., None]) * (.75 + .5 * n2[..., None])
        K = K * bnd[..., None] + G * .9 * (1 - bnd[..., None]); mf_ = mf[..., None]; C = C * (1 - mf_) + K * mf_
        # овраг и берег
        wR = 7.; mv = (1 - sm(.55 * wR, .98 * wR, dr)); st = sm(.10 * wR, .42 * wR, dr) * (1 - sm(.80 * wR, 1.02 * wR, dr)); loam = lin("#b98a54") * (.7 + .6 * n2[..., None]); dark = lin("#2c2119"); t = sm(.70 * wR, .92 * wR, dr)[..., None]; R_ = loam * (1 - t) + dark * t; e = (mv * np.clip(st * 1.5, 0, 1))[..., None]; C = C * (1 - e) + R_ * e
        pond = (dv < 48) & (x < 96); mud = np.where(pond, 1 - sm(.0, .55, np.abs(z - P.WATER) + (n1 - .5) * .5), 0); mud = np.where(pond & (z < P.WATER), 1., mud); C = C * (1 - mud[..., None]) + lin("#4a3b28") * (.6 + .7 * n2[..., None]) * mud[..., None]
        for i in OV:
            hx, hy = BASE[i]["x"], BASE[i]["y"]; m = np.hypot(x - hx, y - hy) < 16
            if m.any(): k_ = (.9 if FRONT else .35) * (1 - sm(4.5, 9.5, np.hypot(x[m] - hx, y[m] - hy) + (n1[m] - .5) * 7)); C[m] = C[m] * (1 - k_[:, None]) + lin("#302b28") * (.45 + .9 * n2[m][:, None]) * k_[:, None]; mdirt[m] = np.maximum(mdirt[m], k_)
        for tr in TRENCH: d, _ = pd(x, y, tr, 5); k_ = 1 - sm(1.5, 2.8, d + (n2 - .5) * .9); C = C * (1 - k_[..., None]) + lin("#4a3827") * (.6 + .8 * n3[..., None]) * k_[..., None]; mdirt = np.maximum(mdirt, k_)
        for cx, cy, r in CRAT:
            q_ = np.hypot(x - cx, y - cy) / r; m = q_ < 2.4
            if m.any(): k_ = 1 - sm(.9, 2., q_[m] + (n2[m] - .5) * .7); C[m] = C[m] * (1 - k_[:, None]) + lin("#2c2219") * (.6 + .8 * n3[m][:, None]) * k_[:, None]; mdirt[m] = np.maximum(mdirt[m], k_)
        s.m = dict(dirt=np.maximum(mdirt, mud), field=mf, beds=mbd, kind=kind, f=f, bnd=bnd, ravine=mv, road=np.minimum(rd, bd - 6), ang=ang, wet=np.where(pond & (z < P.WATER + .05), 1., 0.), dv=dv)
        return z, np.clip(C, 0, 1)


# ------------------------------------------------------------------ новые предметы
ROOF = [None]; _thatch = A0.thatch


TINT = ["std"]; TN = []; _straw = A0.add_straw
for n_ in ("new", "old", "moss"): A0.NAMES.append("thatch_" + n_); mi["thatch_" + n_] = len(A0.NAMES) - 1


def straw_(P_, X, N, scale): _straw(P_, X, N, scale); TN.append(np.full(len(P_), ["std", "new", "old", "moss"].index(TINT[0])))


A0.add_straw = straw_


def tint_mats():
    for n_, st, base in (("new", ["#e4c883", "#d8b66c", "#cba75e", "#ecd8a0"], ["#64491f", "#ad8a48", "#d3b369"]), ("old", ["#a39a88", "#8c8373", "#6f675a", "#b3a88f"], ["#2f2a24", "#6b6355", "#958b78"]), ("moss", ["#9d9569", "#827f54", "#6f7449", "#a89b70"], ["#34321e", "#696842", "#8f885d"])):
        t = NT("straw_" + n_); v = t.sep(t.tc(), 1); c = t.ramp(t.rnd(), list(zip((0, .35, .7, 1), st))); c = t.mix(t.ramp(v, [(0., .58), (.5, 0.)]), c, "#1c1a10"); MAT["straw_" + n_] = t.out(t.leafy(c, .28))
        t = NT("thatch_" + n_); g = t.noise(t.mp(t.tc(), (3, 50, 1)), 2, 5, .65); MAT["thatch_" + n_] = t.out(t.pb(t.ramp(g, list(zip((.25, .5, .8), base))), .95, t.bump(g, .8, .03), spec=.1))


def shingle(mb, M, L, W, z0, h, over, seed):
    """вальмовая крыша из дранки: ряды мелких дощечек"""
    a = L / 2 + over; b = W / 2 + over; rx = max(L / 2 - W * .3, .4); r = np.random.default_rng(seed); zt = z0 + h; A = [np.array(p, float) for p in ((-a, -b, z0), (a, -b, z0), (a, b, z0), (-a, b, z0))]; q0, q1 = np.array([-rx, 0, zt]), np.array([rx, 0, zt]); pal = np.array([lin(c) for c in ("#6d4a33", "#83593c", "#573b2b", "#94704e", "#7a6350")])
    for p0, p1, r0, r1 in ((A[0], A[1], q0, q1), (A[1], A[2], q1, q1), (A[2], A[3], q1, q0), (A[3], A[0], q0, q0)):
        mb.add([p0, p1, r1, r0], [[0, 1, 2, 3]], mi["dark"], M=M); nn = nrm(np.cross(p1 - p0, r0 - p0)); sl = np.linalg.norm((r0 + r1) / 2 - (p0 + p1) / 2); rows = int(sl / .30); V = []; C = []
        for j in range(rows):
            t0, t1 = max(j / rows - .012, 0), (j + 1.25) / rows; t1 = min(t1, 1.); s0, e0 = p0 + (r0 - p0) * t0, p1 + (r1 - p1) * t0; s1, e1 = p0 + (r0 - p0) * t1, p1 + (r1 - p1) * t1; ln = np.linalg.norm(e0 - s0); n = max(int(ln / .21), 1); u = np.clip((np.arange(n + 1) + (r.random(n + 1) - .5) * .3) / n, 0, 1); lift = nn * .055; dz = r.normal(0, .02, n)
            for i in range(n): V += [s0 + (e0 - s0) * (u[i] + .01 / ln) + lift - (r0 - p0) * dz[i] / sl, s0 + (e0 - s0) * (u[i + 1] - .01 / ln) + lift - (r0 - p0) * dz[i] / sl, s1 + (e1 - s1) * u[i + 1] + nn * .02, s1 + (e1 - s1) * u[i] + nn * .02]; C += [pal[r.integers(5)] * r.uniform(.75, 1.2)] * 4
        mb.add(V, np.arange(len(V)).reshape(-1, 4), mi["painted"], col=np.array(C), M=M)
    mb.box((0, 0, zt + .05), (2 * rx + .5, .34, .1), mi["wood"], M=M)


def roof(mb, M, L, W, z0, h, over=.65, dens=60, seed=0, **kw):
    k = ROOF[0]
    if k == "shingle": return shingle(mb, np.asarray(M), L, W, z0, h * .92, over, seed)
    if isinstance(k, dict):
        tn = k.get("tint", "std"); keep = mi["thatch"]; TINT[0] = tn; mi["thatch"] = mi.get("thatch_" + tn, keep)
        _thatch(mb, M, L, W, z0, h * k.get("hh", 1), over=over, dens=dens, seed=seed, sag=k.get("sag", .12), hip=k.get("hip", .95)); mi["thatch"] = keep; TINT[0] = "std"; return
    if k is None: return _thatch(mb, M, L, W, z0, h, over=over, dens=dens, seed=seed, **kw)
    if k == "sag": return _thatch(mb, M, L, W, z0, h * 1.02, over=over * .85, dens=dens * .8, seed=seed, sag=.5, hip=.7, tl=1.1)
    M = np.asarray(M); a = L / 2 + over; b = W / 2 + over
    if k == "plank":   # тёсовая двускатная
        sl = math.hypot(b, h); an = math.atan2(h, b)
        for sg in (-1, 1):
            n = int(2 * a / .24)
            for i in range(n): xx = -a + 2 * a * (i + .5) / n; T = M @ np.array(Matrix.Translation((xx, sg * b / 2, z0 + h / 2)) @ Matrix.Rotation(-sg * an, 4, "X")); mb.box((0, 0, .06 + .03 * (i % 2)), (2 * a / n * .97, sl + .15 + R.normal(0, .05), .05), mi["grey"], M=T)
            mb.poly([(-W / 2, z0 - .1), (W / 2, z0 - .1), (0, z0 + h * W / 2 / b)], .1, mi["wood"], M=M @ place(sg * (L / 2 - .05), 0, 0, math.pi / 2))
        mb.box((0, 0, z0 + h + .08), (2 * a + .1, .3, .12), mi["wood"], M=M)
    else:              # железная вальмовая
        rx = L / 2 - W / 2 * .8; V = [(-a, -b, z0), (a, -b, z0), (a, b, z0), (-a, b, z0), (-rx, 0, z0 + h * .8), (rx, 0, z0 + h * .8)]
        mb.add(V, [[0, 1, 5, 4]], mi["painted"], col=k, M=M); mb.add(V, [[2, 3, 4, 5]], mi["painted"], col=k, M=M); mb.add(V, [[1, 2, 5]], mi["painted"], col=k, M=M); mb.add(V, [[3, 0, 4]], mi["painted"], col=k, M=M); mb.box((0, 0, z0 - .06), (2 * a, 2 * b, .1), mi["cream"], M=M)
        for i in range(int(2 * a / .9)):   # фальцы
            xx = -a + .45 + i * .9; t = min(1, (a - abs(xx)) / (a - rx))
            for sg in (-1, 1): mb.cyl((xx, sg * b, z0 + .02), (xx, sg * b * (1 - t), z0 + .02 + h * .8 * t), .022, .022, 4, mi["painted"], col=k, M=M)


A0.thatch = roof


def shed(mb, M, L=4.2, W=3.2, seed=0):
    """навес на столбах"""
    M = np.asarray(M)
    for x in (-L / 2, 0, L / 2):
        for y in (-W / 2, W / 2): mb.cyl((x, y, -.3), (x, y, 2.05), .09, .08, 7, mi["grey"], M=M)
    for i in range(6): mb.box((0, W / 2 + .06, .25 + i * .3), (L, .06, .24), mi["grey"], M=M)
    roof(mb, M, L, W, 2.05, 1.5, over=.35, dens=30, seed=seed)


def cellar(mb, M, seed=0):
    """погреб: земляной горб под соломой"""
    roof(mb, np.asarray(M), 2.6, 2.2, .1, 1.7, over=.3, dens=34, seed=seed); mb.box((0, -1.35, .6), (.9, .1, 1.2), mi["grey"], M=np.asarray(M))


def poles(mb, path, H, r, gap=.1, rails=3):
    """изгородь из жердей"""
    for (ax, ay), (bx, by) in zip(path[:-1], path[1:]):
        l = math.hypot(bx - ax, by - ay); n = max(int(l / 2.6), 1); Q = [(ax + (bx - ax) * i / n, ay + (by - ay) * i / n) for i in range(n + 1)]
        for i, (x, y) in enumerate(Q):
            z = H(x, y); mb.cyl((x, y, z - .3), (x + r.normal(0, .06), y + r.normal(0, .06), z + 1.15), .05, .045, 5, mi["grey"])
            if i < n and r.random() > gap:
                x2, y2 = Q[i + 1]; z2 = H(x2, y2)
                for k in range(rails):
                    if r.random() > .08: mb.cyl((x, y, z + .3 + k * .33 + r.normal(0, .04)), (x2, y2, z2 + .3 + k * .33 + r.normal(0, .04)), .035, .028, 5, mi["grey"])


def cow(c="#7a4a30", graze=True, w="#e8e0d0"):
    hd = ((.80, 0, 1.12), (1.12, 0, .55)) if graze else ((.80, 0, 1.18), (1.18, 0, 1.38)); h2 = (hd[1], (hd[1][0] + (.10 if graze else .30), 0, hd[1][2] - (.32 if graze else .10)))
    p = [("c", (-.62, 0, .98), (.55, 0, .98), .34, .32, c), ("e", (-.1, 0, .82), (.42, .30, .28), w), ("c", *hd, .17, .12, c), ("c", *h2, .11, .075, w), ("c", (-.92, 0, 1.12), (-1.0, 0, .45), .03, .035, c), ("e", (-.45, 0, .66), (.12, .1, .1), "#d9a590")]
    q = np.array(hd[1]); p += [("c", q + [0, sg * .06, .08], q + [.02, sg * .22, .22], .025, .012, "#d9cfb8") for sg in (-1, 1)]
    for sg in (-1, 1): p += [("c", (.48, sg * .17, .8), (.48, sg * .17, .05), .085, .05, c), ("c", (-.62, sg * .17, .8), (-.64, sg * .17, .05), .10, .05, c)]
    return sdf(p, .032, .06, .1)


def sheep(c="#d9cfbb"): return sdf([("e", (0, 0, .48), (.40, .22, .24), c), ("c", (.36, 0, .56), (.52, 0, .42), .09, .06, "#4b4038")] + [("c", (x, y, .35), (x, y, .03), .045, .035, "#4b4038") for x in (-.22, .22) for y in (-.1, .1)], .028, .05, .08)


def verst(mb, M):
    for i in range(10): mb.box((0, 0, .15 + i * .3), (.24, .24, .3), mi["painted"], col="#1c1a19" if i % 2 else "#f2ecdf", M=M)
    mb.box((0, -.02, 3.15), (.5, .3, .35), mi["painted"], col="#f2ecdf", M=M)


# ------------------------------------------------------------------ сборка
def build(cam, az, fov, dq=1., grid=None, far=190., near=20.):
    T00 = time.time(); make_mats("live", False); tint_mats(); W = Big(); GM = ground_mat(); r = np.random.default_rng(1898)
    HX, HY = np.arange(-260, 260, .5), np.arange(-260, 300, .5); HG = W.height(*np.meshgrid(HX, HY, indexing="ij"))
    def H(x, y):
        u, v = (x + 260) * 2, (y + 260) * 2
        if not (0 <= u < len(HX) - 1 and 0 <= v < len(HY) - 1): return float(W.height(np.array([float(x)]), np.array([float(y)]))[0])
        i, j = int(u), int(v); a, b = u - i, v - j; return float((HG[i, j] * (1 - b) + HG[i, j + 1] * b) * (1 - a) + (HG[i + 1, j] * (1 - b) + HG[i + 1, j + 1] * b) * a)
    at = lambda x, y, rz=0, sc=1., dz=0.: place(x, y, H(x, y) + dz, rz, sc); cd = lambda x, y: math.hypot(x - cam[0], y - cam[1], cam[2] * .7)
    dn = lambda x, y, base: base * (1.7 if cd(x, y) < 40 else 1.15 if cd(x, y) < 80 else .8 if cd(x, y) < 170 else .55)
    lanes = [P.dense(p) for p in P.LANES.values()] + [P.dense(P.BIG), P.dense(P.ALLEY)]; lane_d = lambda x, y: min([P.near(x, y, p)[0] for p in lanes[:-2]] + [P.near(x, y, lanes[-2])[0] - 6, P.near(x, y, lanes[-1])[0]])
    for F in W.farm.values(): W.beds_ += F["beds"]
    rav = P.dense(RAV); solid = [(BASE[i]["x"], BASE[i]["y"], 4) for i in OV] + [(h["x"], h["y"], 6.5) for h in W.Y] + [(*P.INN, 11), (*P.SMITHY, 5), (*P.CHURCH, 16)]
    for hx, hy, rz, k in W.L["houses"]: solid.append((hx - math.sin(rz) * 7.6 - math.cos(rz) * 3, hy + math.cos(rz) * 7.6 - math.sin(rz) * 3, 4.5))
    def clear(x, y, q, own=None, lane=2.8): return lane_d(x, y) > lane + q * .8 and P.near(x, y, rav)[0] > 8 + q and all(math.hypot(x - a, y - b) > c * .8 + q for a, b, c in solid if (a, b) != own) and H(x, y) > P.WATER + .7
    solid += [(q["at"][0], q["at"][1], q["L"] / 2) for F in W.farm.values() for q in F["serv"]]; inlot = lambda x, y, g=1.: bool(W.farm) and float(W.lot(np.array([float(x)]), np.array([float(y)]))[0]) < g
    ROOFMIX = [dict(tint="old", hip=.5, sag=.3), dict(tint="moss", hip=.9, sag=.3), dict(tint="std", hip=.3), "plank", dict(tint="new", hip=.7), dict(tint="old", hip=1.2), dict(tint="std", hip=1.1, sag=.25)]
    def farm(F, hut, D, i):
        """всё, что стоит на участке: службы под разными крышами, стога, поленница, плетни, жерди, деревья"""
        q = US.rnd(F["id"], 11); own = json.dumps(hut); mix = [k for k in ROOFMIX if json.dumps(k) != own and not (isinstance(k, dict) and isinstance(hut, dict) and k["tint"] == hut.get("tint"))]; j0 = int(q.integers(len(mix)))
        for j, o in enumerate(F["serv"]):
            K = at(*o["at"], o["rz"]); ROOF[0] = mix[(j0 + j * 2 + j // 3) % len(mix)]; kw = dict(seed=300 + i * 9 + j, dens=D * .8)
            if o["kind"] == "barn": barn(B, K, L=o["L"], W=o["W"], rows=o.get("rows", 8), roofh=q.uniform(2.3, 3.1) + (.7 if o.get("big") else 0), **kw)
            elif o["kind"] == "crib": ROOF[0] = "plank"; barn(B, K, L=o["L"], W=o["W"], rows=9, roofh=2., **kw)
            elif o["kind"] == "shed": ROOF[0] = ROOF[0] if ROOF[0] != "plank" else mix[0]; shed(B, K, L=o["L"], W=o["W"], seed=kw["seed"])
            else: ROOF[0] = dict(tint="moss", hip=.8); cellar(B, K, seed=kw["seed"])
        ROOF[0] = None
        for x, y, R_, h_ in F["stacks"]: stack(B, at(x, y), R_, h_, D, seed=int(q.integers(999)))
        if F["logs"]:
            x, y, a, l = F["logs"]; K = at(x, y, a)
            for j in range(9): B.cyl((-l / 2 + q.normal(0, .1), -.45 + .28 * (j % 4) + .14 * (j // 4 % 2), .14 + .24 * (j // 4)), (l / 2 + q.normal(0, .1), -.45 + .28 * (j % 4) + .14 * (j // 4 % 2), .14 + .24 * (j // 4)), .13, .12, 6, mi["wood"], mi["end"], M=K)
        FEN.extend(F["fence"]); POL.extend((p, .12) for p in F["poles"]); BEDS.extend(F["beds"])
        for x, y, k in F["trees"]: T("apple" if k == "apple" else "willow", 1 + int(q.integers(3)) if k == "apple" else 3 + int(q.integers(2)), x, y, q.uniform(1., 1.45) if k == "apple" else q.uniform(.6, .85))
    for i, F in W.farm.items(): F["id"] = i
    B = MB(); TR = {}; SMOKE = [(-1.83, .61, 7.9), (-1.5, 29, 9.2), (22.4, 27, 9.0), (24.6, 9.4, 8.4), (-9, 47, 10.4), (5, 84, 13.), (9.5, 63, 10.)]; FEN = []; POL = []; BEDS = []; STUFF = []
    def T(kind, seed, x, y, sc=1., rz=None): TR.setdefault((kind, seed), []).append((x, y, H(x, y) - .05, sc, r.random() * TAU if rz is None else rz))

    # ---- картинка: первая изба и девять соседних, как были
    if "к1" in PIC: izba(B, at(0, 0, .03), seed=2, dens=105 if cd(0, 0) < 70 else 60); barn(B, at(-7.5, 14.5, .06), seed=5, dens=60); stack(B, at(7.2, 14.8), 2.1, 3.7, 80 if cd(7, 15) < 70 else 40); well(B, at(-9.6, -5.6, .25))
    var = [dict(L=10.5, W=5.2, white=True, paint="ochre", shut="blue"), dict(L=9.6, W=5.0, white=False, paint="cream", shut="ochre", wall2="grey"), dict(L=11, W=5.2, white=True, paint="green", shut=None, wall2="grey"), dict(L=9, W=4.9, white=False, paint="blue", shut="cream")]
    if YR:
        keep_ = {"к1": (-1.83, .61), "к4": (-1.5, 29), "к3": (22.4, 27), "к2": (24.6, 9.4), "к6": (-9, 47), "к9": (5, 84), "к7": (9.5, 63)}
        SMOKE[:] = [q for q in SMOKE if any((q[0], q[1]) == keep_[i] for i in keep_ if i in PIC and not LST.shut(PH[i], YR))] if YR != 1933 else []
    for i, (hx, hy, rz, k) in enumerate(W.L["houses"]):
        rf, bn = P.OLDROOF[(hx, hy)]; ROOF[0] = rf
        izba(B, at(hx, hy, rz), **var[k], roofh=3.2 if rf not in ("plank",) else 2.7, seed=20 + i, dens=dn(hx, hy, 48), detail=1, win=(-3.6, -1.9, -.2) if k in (1, 3) else (-4, -2.2, -.4), porch=i < 4, side_win=True)
        ROOF[0] = None
        if bn:
            ROOF[0] = bn[2]; q = at(hx - math.sin(rz) * 7.6 - math.cos(rz) * 3, hy + math.cos(rz) * 7.6 - math.sin(rz) * 3, rz + .1 + (i % 3 - 1) * .22)
            if bn[0] == "shed": shed(B, q, L=bn[1], W=3.2, seed=40 + i)
            else: barn(B, q, L=bn[1], W=3.6 + bn[1] * .12, roofh=2.4 + (i % 3) * .4, seed=40 + i, dens=dn(hx, hy, 36))
            ROOF[0] = None
        if YR and OLDXY[(hx, hy)] in W.farm: farm(W.farm[OLDXY[(hx, hy)]], rf, dn(hx, hy, 44), i); continue
        for j in range(3): a = rz + math.pi / 2 + r.uniform(-.9, .9); q = r.uniform(9, 13); T("apple", 1 + (i + j) % 3, hx + q * math.cos(a), hy + q * math.sin(a), r.uniform(1.1, 1.5))

    print("картинка", round(time.time() - T00, 1), flush=True)
    # ---- новые дворы, все разные
    paints = ["blue", "ochre", "cream", "green"]
    order = [n[0] for n in P.NEW] + [f"к{j}" for j in range(1, 10)]; r_main = r
    for i, h in enumerate(W.new):
        if YR: i = order.index(h["id"]); r = np.random.default_rng(1000 + i * 7 + (PH[h["id"]][0] % 97))
        x, y, rz, kd = h["x"], h["y"], h["rz"], h["kind"]; c, s = math.cos(rz), math.sin(rz); own = (x, y); loc = lambda u, v: (x + u * c - v * s, y + u * s + v * c); M = at(x, y, rz); D = dn(x, y, 44); near_ = cd(x, y) < 75; RF = P.ROOFS.get(h["id"], (None, dict(tint="old"))) if not YR else (h["roof"], P.ROOFS.get(h["id"], (0, dict(tint="old")))[1])
        tilt = np.array(Matrix.Rotation(r.uniform(.03, .065) * r.choice([-1, 1]), 4, "Y") @ Matrix.Rotation(r.uniform(-.03, .03), 4, "X")); smoke = True
        if kd == "frame":   # сруб без крыши
            L = 8.5
            for a_ in range(9):
                for sg in (-1, 1): B.cyl((-L / 2 - .2, sg * 2.4, .3 + a_ * .23), (L / 2 + .2, sg * 2.4, .3 + a_ * .23), .12, .115, 7, mi["wood"], mi["end"], M=M); B.cyl((sg * L / 2, -2.6, .42 + a_ * .23), (sg * L / 2, 2.6, .42 + a_ * .23), .12, .115, 7, mi["wood"], mi["end"], M=M)
            for a_ in range(5): u_ = -L / 2 + .5 + a_ * 1.9; B.cyl((u_, -2.6, 2.4), (u_, 0, 4.6), .07, .06, 6, mi["wood"], M=M); B.cyl((u_, 2.6, 2.4), (u_, 0, 4.6), .07, .06, 6, mi["wood"], M=M)
            for a_ in range(8): B.cyl((-3 + r.normal(0, .3), -6 - a_ * .3, .15), (4 + r.normal(0, .3), -6 - a_ * .3, .15), .13, .12, 7, mi["wood"], mi["end"], M=M)
            smoke = False
        elif kd == "rich":
            ROOF[0] = RF[0]; L = r.uniform(12, 13.5); izba(B, M, L=L, W=6.2, rows=14, white=i % 2 == 0, win=(-L / 2 + 1.3, -L / 2 + 3.1, -L / 2 + 4.9, -L / 2 + 6.7), door=L / 2 - 2.2, roofh=3.3, paint=paints[i % 4], shut=paints[(i + 3) % 4], dens=D * 1.2, seed=60 + i, detail=2 if near_ else 1, wall2="wood")
        elif kd == "mid":
            ROOF[0] = RF[0]; L = r.uniform(7.8, 11.6); wh = r.random() < .55; izba(B, M, L=L, W=r.uniform(4.7, 5.5), rows=int(r.integers(11, 14)), white=wh, win=(-L / 2 + 1.4, -L / 2 + 3.2) + ((-L / 2 + 5.0,) if L > 9.8 else ()), door=L / 2 - 2.0, roofh=r.uniform(2.9, 3.8), paint=paints[int(r.integers(4))], shut=paints[int(r.integers(4))] if r.random() < .6 else None, dens=D, seed=60 + i, detail=2 if near_ else 1, wall2=["wood", "grey", "white"][int(r.integers(3))], porch=r.random() < .6)
        elif kd == "mavr":   # белая хата с белой трубой, на отшибе
            ROOF[0] = RF[0]; L = 7.4; izba(B, M, L=L, W=4.6, rows=10, white=True, win=(-2.3, -.6), door=1.9, roofh=3.2, side_win=True, paint="green", shut=None, dens=D * 1.2, seed=60 + i, detail=2 if near_ else 1, wall2="white", porch=False)
        else:
            ROOF[0] = RF[0]; L = r.uniform(6.0, 7.8); izba(B, M @ tilt, L=L, W=r.uniform(4.0, 4.6), rows=int(r.integers(8, 11)), white=False, win=(-L / 2 + 1.5,) + ((-L / 2 + 3.1,) if kd == "old" else ()), door=L / 2 - 1.5, roofh=r.uniform(3.0, 3.6), side_win=kd == "old", paint="cream", shut=None, dens=D, seed=60 + i, detail=1, wall2="grey", porch=False, chim=kd == "old"); smoke = kd == "old"
            if kd != "poor":   # подпорки у старой стены
                for q in (-1.8, 0, 1.6): a, b = loc(q, 3.6), loc(q, 2.2); B.cyl((*a, H(*a)), (*b, H(*a) + 1.7), .07, .06, 6, mi["grey"])
        ROOF[0] = None
        if YR and (h["shut"] or YR == 1933 or (YR < 1826 and i % 3)): smoke = False
        if smoke: SMOKE.append((*loc(-1.9, .55), H(x, y) + 7.2))
        F = W.farm.get(h["id"])
        if F: farm(F, RF[0], D, i); h = dict(h, plan="", ex=" ".join(w for w in h["ex"].split() if w.rstrip("0123456789") not in ("cabbage", "potato", "hemp", "sun", "orchard", "stack", "log")))
        # службы: крыша не как у избы
        ROOF[0] = RF[1]
        def put(fn, u, v, q, *a, **k):
            for uu, vv in ((u, v), (-u, v), (u * .6, v + 4), (-u * .6, v + 5)):
                p = loc(uu, vv)
                if clear(*p, q, own): solid.append((*p, q)); a_ = a[0] if a else 0; fn(B, at(*p, rz + a_), **k); return p
        if h["plan"] == "L": put(barn, -L / 2 - 1.5, 7.5, 3.4, math.pi / 2 + r.normal(0, .12), L=r.uniform(6, 8), W=4.2, seed=100 + i, dens=D * .8); put(cellar, 6.5, 7, 1.6, r.normal(0, .5), seed=i)
        if h["plan"] == "U":
            put(barn, -L / 2 - .5, 9.5, 3.6, math.pi / 2, L=9, W=4.8, seed=100 + i, dens=D * .8); put(barn, 1.5, 16, 4, 0, L=10, W=5, rows=10, seed=130 + i, dens=D * .8); put(shed, L / 2 + .5, 9, 2.6, math.pi / 2, L=6, W=3.4, seed=i)
            ROOF[0] = "plank"; put(barn, L / 2 + 6, 2, 2.6, 0, L=4.4, W=3.8, seed=i); ROOF[0] = RF[1]
        if h["plan"] == "line": put(barn, L / 2 + 4.6, .6, 3.2, r.normal(0, .06), L=7, W=4.6, seed=100 + i, dens=D * .8); put(shed, -4, 8.5, 2.6, .3, seed=i)
        if h["plan"] == "apart": put(barn, r.choice([-1, 1]) * r.uniform(5, 8), r.uniform(10, 13), 3.6, r.uniform(-.7, .7), L=r.uniform(6, 8.5), W=4.4, seed=100 + i, dens=D * .8)
        if h["plan"] == "shed": put(shed, r.choice([-1, 1]) * r.uniform(4, 6), r.uniform(5, 7.5), 2.4, r.uniform(-.5, .5), L=r.uniform(3, 4.6), W=2.8, seed=i)
        ROOF[0] = None
        # тропка от крыльца к улице
        a, g = loc(L / 2 - 2, -3.2), h["gate"]; F or W.trod.append([a, ((a[0] + g[0]) / 2 + r.normal(0, 1.5), (a[1] + g[1]) / 2 + r.normal(0, 1.5)), g])
        # земля между дворами
        side = r.choice([-1, 1]); slots_ = [(side * r.uniform(5, 9), 15.5), (-side * r.uniform(5, 9), 14), (side * r.uniform(12, 15), 4), (-side * r.uniform(12, 15), 5), (0, 24), (side * 10, 26)]; made = []
        def lot(hu, hv, tries=6):
            for sc in (1., .75, .55):
                for u, v in slots_:
                    p = loc(u, v); q = min(hu, hv) * sc
                    if clear(*p, q * .9 + .8, own) and all(clear(*loc(u + a * hu * sc, v + b * hv * sc), .4, own) for a in (-1, 1) for b in (-1, 1)): slots_.remove((u, v)); solid.append((*p, max(hu, hv) * sc)); return (*p, rz + r.normal(0, .16), hu * sc, hv * sc)
        for w in h["ex"].split():
            n = int(w[-1]) if w[-1].isdigit() else 0; w = w.rstrip("0123456789")
            if w in ("cabbage", "potato", "hemp", "sun"):
                q = lot(r.uniform(4.5, 6.5), r.uniform(4, 7.5))
                if q: W.beds_.append((*q, w)); BEDS.append((*q, w)); made.append(q)
            if w == "orchard":
                q = lot(6.5, 6.5) or (*loc(0, 13), rz, 5, 5)
                for j in range(n + 1): a, b = r.uniform(-1, 1) * q[3], r.uniform(-1, 1) * q[4]; cq, sq = math.cos(q[2]), math.sin(q[2]); T("apple", 1 + j % 3, q[0] + a * cq - b * sq, q[1] + a * sq + b * cq, r.uniform(1.05, 1.7))
                made.append(q)
            if w == "stack":
                q = lot(2.4, 2.4)
                if q: stack(B, at(q[0], q[1]), r.uniform(1.6, 2.3), r.uniform(2.8, 4.2), D, seed=i + len(solid))
            if w == "bees":
                for j in range(4):
                    p = next((p for p in (loc(r.uniform(-9, 9), r.uniform(6, 22)) for _ in range(60)) if not F or (US.inside(F["poly"], *p) > 1 and not W.busy(*p, .6))), None) if F else loc(side * 4 + r.normal(0, 2), 19 + r.normal(0, 2))
                    if p is None: break
                    z = H(*p); B.cyl((*p, z), (*p, z + .95), .27, .25, 10, mi["wood"], mi["end"]); B.lathe([(.44, .92), (.02, 1.42)], 10, mi["thatch"], M=at(*p))
            if w == "log":
                p = loc(-side * (L / 2 + 2.2), 1.5); z = H(*p)
                for j in range(12): B.cyl((*(np.array(loc(-side * (L / 2 + 1.6 + .28 * (j % 5)), .2))), z + .13 + .24 * (j // 5)), (*(np.array(loc(-side * (L / 2 + 1.6 + .28 * (j % 5)), 3.2 + r.normal(0, .3)))), z + .13 + .24 * (j // 5)), .13, .11, 7, mi["wood"], mi["end"])
            if w in ("laundry", "net"):
                a, b = loc(side * (L / 2 + 2), 3), loc(side * (L / 2 + 2.6), 9)
                if F:
                    ok = lambda a, b: all(US.inside(F["poly"], a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) > .5 and not W.busy(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, .4) for t in (0, .25, .5, .75, 1)); ab = next((q for q in ((loc(u, v), loc(u + 6 * math.cos(t), v + 6 * math.sin(t))) for u, v, t in zip(r.uniform(-10, 10, 200), r.uniform(-5, 14, 200), r.uniform(0, 6.3, 200))) if ok(*q)), None)
                    if ab is None: continue
                    a, b = ab
                za, zb = H(*a) + 2, H(*b) + 2
                for p in (a, b): B.cyl((*p, H(*p)), (*p, H(*p) + 2.1), .05, .04, 7, mi["grey"])
                for k, (t0, w_, col, hh) in enumerate(((.05, .20, "#f2ede2", 1.15), (.28, .13, "#b7372c", .8), (.44, .22, "#efe8da", 1.25), (.70, .11, "#35507f", .85), (.84, .12, "#f0eadc", .7)) if w == "laundry" else ((.05, .9, "#8a8069", 1.2),)):
                    u, v = np.meshgrid(np.linspace(t0, t0 + w_, 12), np.linspace(0, 1, 8), indexing="ij"); B.grid(np.stack([a[0] + (b[0] - a[0]) * u + .06 * np.sin(u * 40) * v, a[1] + (b[1] - a[1]) * u, za + (zb - za) * u - .15 * np.sin(math.pi * u) - v * hh], -1), mi["painted"], col=col)
            if w == "weeds": STUFF.append(("weeds", x, y, 11))
            if w == "flowers": STUFF.append(("flowers", *loc(0, -4), 3))
        # изгородь: плетень, жерди или ничего
        f = {"rich": 1, "mid": 1 if r.random() < .6 else 2, "poor": 2 if r.random() < .5 else 0, "old": 2 if r.random() < .7 else 0, "empty": 0, "mavr": 1, "frame": 0}[kd]
        for q in made:
            cq, sq = math.cos(q[2]), math.sin(q[2]); a, b = q[3] + .7, q[4] + .7; C4 = [(q[0] + u * cq - v * sq, q[1] + u * sq + v * cq) for u, v in ((-a, -b), (a, -b), (a, b), (-a, b), (-a, -b))]
            if f == 1: FEN.append(C4)
            elif f == 2: POL.append((C4, .12 if kd == "mid" else .35))
        if f == 1 and not F:   # палисад к улице
            for s0, s1 in ((-L / 2 - 1, -L / 2 - 5), (L / 2 + 1, L / 2 + 4.5)):
                a, b = loc(s0, -2.6), loc(s1, -2.6)
                if clear(*b, .3, own, 2.2): FEN.append([a, b, loc(s1, 5)] if clear(*loc(s1, 5), .3, own, 2.2) else [a, b])
        if r.random() < .6 and kd != "empty" and not F:
            p = loc(r.choice([-1, 1]) * (L / 2 + r.uniform(2, 5)), r.uniform(-5, -2))
            if clear(*p, 1, own, 2.5): T("willow" if r.random() < .6 else "birch", 3 if i % 2 else 4 if r.random() < .5 else 5, *p, r.uniform(.8, 1.25)) if False else TR.setdefault(("willow", 3 + i % 2) if i % 3 else ("birch", 5), []).append((*p, H(*p) - .05, r.uniform(.8, 1.2) if i % 3 else r.uniform(.6, .8), r.random() * TAU))
    r = r_main if not YR else np.random.default_rng(1899)
    # сад у оврага; забор к дубу был только на картинке 1898 года
    gx_, gy_, ga, gb = P.GARDEN
    for i in range(6):
        for j in range(6):
            x, y = gx_ - ga + 1.6 + i * 3.9 + r.normal(0, .5), gy_ - gb + 1.6 + j * 4.2 + r.normal(0, .5); sc = r.uniform(1.15, 1.6)
            if YR: g_ = CO["сад"][0] if CO["сад"] else None; sc = 0 if g_ is None else (.8 if (i, j) in ((1, 1), (2, 3), (3, 1), (1, 4), (4, 4)) else 0) if g_ == 1837 else (.55 if YR == 1861 else sc) if g_ == 1861 else (1. if (i, j) == (2, 2) else 0) if g_ == 1943 else (1.3 if (i, j) == (2, 2) else .5 if (i + j) % 2 else 0)
            if sc and P.near(x, y, rav)[0] > 9: T("apple", 1 + (i + j) % 3, x, y, sc)
    if not YR or 1861 <= YR <= 1941 or YR == 1950: FEN.append([(gx_ + ga, gy_ - gb - 1.5), (gx_ - ga, gy_ - gb - 1.5), (gx_ - ga, gy_ + gb + 1), (gx_ + ga, gy_ + gb + 1)])
    for (ax, ay), (bx, by) in (zip(P.FENCE[:-1], P.FENCE[1:]) if not YR else ()):
        l = math.hypot(bx - ax, by - ay); a = math.atan2(by - ay, bx - ax); n = int(l / .21)
        for i in range(n):
            t = (i + .5) / n; x, y = ax + (bx - ax) * t, ay + (by - ay) * t; h_ = 1.75 + r.normal(0, .05)
            if not (-10.6 < x < -10.1): B.box((x, y, H(x, y) + h_ / 2), (.19, .035, h_), mi["grey"], rot=(0, r.normal(0, .015), a))
        for q in (.45, 1.4): B.box(((ax + bx) / 2, (ay + by) / 2 + .05, (H(ax, ay) + H(bx, by)) / 2 + q), (l, .06, .10), mi["grey"], rot=(0, -math.atan2(H(bx, by) - H(ax, ay), l), a))
    for y in (P.OAK[1] - 2.2, P.OAK[1] + 2.2): x = P.OAK[0] + 1.; B.box((x, y, H(x, y) + .46), (2., .36, .07), mi["wood"]); [B.box((x + q, y, H(x, y) + .2), (.1, .3, .45), mi["wood"]) for q in (-.7, .7)]
    for kd, x, y, a, hu, hv, n in (mid_() if not YR or 1861 <= YR <= 1942 else [m_ for m_ in mid_() if m_[0] != "orchard"] if YR == 1950 else []):
        cq, sq = math.cos(a), math.sin(a)
        if kd == "orchard":
            for j in range(n): u, v = r.uniform(-hu, hu), r.uniform(-hv, hv); T("apple", 1 + j % 3, x + u * cq - v * sq, y + u * sq + v * cq, r.uniform(1.2, 1.9))
        else: W.beds_.append((x, y, a, hu, hv, kd)); BEDS.append((x, y, a, hu, hv, kd))
        C4 = [(x + u * cq - v * sq, y + u * sq + v * cq) for u, v in ((-hu - 1, -hv - 1), (hu + 1, -hv - 1), (hu + 1, hv + 1), (-hu - 1, hv + 1), (-hu - 1, -hv - 1))]; (POL.append((C4, .1)) if kd == "orchard" else FEN.append(C4))
    for kd, x, y, a, hu, hv, _ in W.mid: W.beds_.append((x, y, a, hu, hv, kd)); BEDS.append((x, y, a, hu, hv, kd)); cq, sq = math.cos(a), math.sin(a); FEN.append([(x + u * cq - v * sq, y + u * sq + v * cq) for u, v in ((-hu - .9, -hv - .9), (hu + .9, -hv - .9), (hu + .9, hv + .9), (-hu - .9, hv + .9), (-hu - .9, -hv - .9))])
    for x, y, a in ((*P.MIDWELL, 2.2), (66, -4, .4), (56, 47, 1.), (-93, -17, .2), (6, -30, 2.)): well(B, at(x, y, a))

    print("дворы", round(time.time() - T00, 1), flush=True)
    # ---- постоялый двор, кузница, баня, мостки, мост через овраг
    d, q = P.near(*P.INN, lanes[-2]); rz = math.atan2(q[0] - P.INN[0], -(q[1] - P.INN[1])); I = at(*P.INN, rz);
    if not YR or 1843 <= YR <= 1942 or YR >= 1948: ROOF[0] = "#7a4433" if YR < 1943 else "plank"; izba(B, I, L=17, W=7.2, rows=15, white=True, win=(-7.2, -5.5, -3.8, -2.1, -.4, 1.3), door=4.2, roofh=3.6, paint="blue", shut="blue", dens=30, seed=200, detail=2 if cd(*P.INN) < 80 else 1, wall2="white"); ROOF[0] = None; SMOKE.append((P.INN[0], P.INN[1], H(*P.INN) + 8))
    elif YR < 1843: ROOF[0] = dict(tint="old", hip=.8); izba(B, I, L=14, W=6.4, rows=13, white=False, win=(-5.6, -3.8, -2, -.2), door=4.2, roofh=3.8, paint="cream", shut=None, dens=30, seed=200, detail=1, wall2="grey"); ROOF[0] = None; SMOKE.append((P.INN[0], P.INN[1], H(*P.INN) + 8))
    else:   # стены без крыши
        for sg in (-1, 1): B.box((0, sg * 3.5, 1.5 + .3 * sg), (17, .5, 3.4), mi["plaster"], M=I); B.box((sg * 8.3, 0, 1.7 - .4 * sg), (.5, 7, 3.4), mi["plaster"], M=I)
        for u_ in (-6, -3, 1, 4): B.box((u_, -3.6, 1.7), (1.1, .5, 1.6), mi["soot"], M=I)
        stove(B, I @ place(-3, 0)); B.box((0, 0, .15), (16, 6.6, .3), mi["soot"], M=I)
    c, s = math.cos(rz), math.sin(rz); il = lambda u, v: (P.INN[0] + u * c - v * s, P.INN[1] + u * s + v * c);
    if not FRONT: barn(B, at(*il(-9, 11), rz + math.pi / 2), L=14, W=5.4, rows=10, seed=201, dens=26); shed(B, at(*il(4, 17), rz), 13, 4, 202); FEN.append([il(9.5, -2), il(13, -2), il(13, 18)])
    d, q = P.near(*P.SMITHY, lanes[-2]); rz = math.atan2(q[0] - P.SMITHY[0], -(q[1] - P.SMITHY[1]));
    if has("кузница"): ROOF[0] = "plank"; barn(B, at(*P.SMITHY, rz), L=6, W=4.6, rows=9, seed=203); ROOF[0] = None; B.box((1.6, .6, 4.6), (.8, .8, 2.6), mi["brick"], M=at(*P.SMITHY, rz)); SMOKE.append((*P.SMITHY, H(*P.SMITHY) + 6))
    if has("баня"): barn(B, at(16, -52, .5), L=4.2, W=3.4, rows=8, roofh=2.2, seed=204, dens=36); B.box((1., .4, 3.9), (.45, .45, 1.6), mi["brick"], M=at(16, -52, .5))   # баня
    zw = P.WATER
    for (x, y, a, l) in ((5, -57, -1.5, 7), (-33, -63, -1.2, 5)):
        K = place(x, y, zw + .28, a)
        for k in range(3): B.box((l / 2, -.36 + .36 * k, 0), (l, .32, .06), mi["grey"], M=K)
        for u in (.5, l * .5, l - .3):
            for v in (-.6, .6): B.cyl((u, v, -2), (u, v, .15), .06, .06, 6, mi["grey"], M=K)
    for x, y, a in ((9.5, -62, .4), (-30, -69, 2.)) if not FRONT else ():   # лодки
        K = place(x, y, zw - .08, a); u, v = np.meshgrid(np.linspace(-1, 1, 13), np.linspace(-1, 1, 9), indexing="ij"); w = (1 - np.abs(u) ** 2.4) * .55; B.grid(np.stack([u * 1.9, v * w, .42 * np.abs(v) ** 2.2 + .12 * u * u], -1), mi["wood"], M=K); B.box((0, 0, .3), (.25, .95, .04), mi["grey"], M=K)
    bx, by = P.BRIDGE; T0d = lanes[0]; i0 = np.hypot(T0d[:, 0] - bx, T0d[:, 1] - by).argmin(); v = T0d[min(i0 + 1, len(T0d) - 1)] - T0d[max(i0 - 1, 0)]; a = math.atan2(v[1], v[0]); zb = max(H(bx - 9 * math.cos(a), by - 9 * math.sin(a)), H(bx + 9 * math.cos(a), by + 9 * math.sin(a))) + .12; K = place(bx, by, zb, a)
    big_ = not YR or (YR >= 1826 and not WAR_); hw = 1.7 if big_ else .8
    for k in range(76):
        if WAR_ and 14 < k < 60: continue
        B.cyl((-9.3 + k * .245, -hw, 0), (-9.3 + k * .245, hw + r.normal(0, .06), 0), .11, .11, 6, mi["grey"], mi["end"], M=K)
    for sg in ((-1, 1) if big_ else ()):
        B.cyl((-9.4, sg * 1.2, -.25), (9.4, sg * 1.2, -.25), .18, .18, 8, mi["wood"], M=K); B.cyl((-9, sg * 1.75, .95), (9, sg * 1.75, .95), .05, .05, 6, mi["grey"], M=K)
        for u in np.linspace(-9, 9, 8): B.cyl((u, sg * 1.75, -.1), (u, sg * 1.75, 1.0), .055, .05, 6, mi["grey"], M=K)
        for u in (-3, 3): B.cyl((u, sg * 1.2, -6.5), (u, sg * 1.2, -.2), .15, .13, 8, mi["wood"], M=K)

    # ---- церковь, мельницы, усадьба, кладбище
    cx, cy, cs, cr = W.L["church"]; Kc = at(cx, cy, cr, cs, -.15)
    if YR and YR < 1819:   # деревянная
        for w_, l_, h_, u_ in ((6.5, 7., 5.5, 0), (4.2, 5., 3.6, -5.6), (3.6, 3.6, 7.5, -10)): B.box((u_, 0, h_ / 2), (l_, w_, h_), mi["wood"], M=Kc); B.add([(u_ - l_ / 2 - .4, -w_ / 2 - .4, h_), (u_ + l_ / 2 + .4, -w_ / 2 - .4, h_), (u_ + l_ / 2 + .4, w_ / 2 + .4, h_), (u_ - l_ / 2 - .4, w_ / 2 + .4, h_), (u_, 0, h_ + 3.2)], [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4]], mi["grey"], M=Kc)
        for u_, z_ in ((0, 8.4), (-10, 10.4)): B.lathe([(.5, z_), (.5, z_ + .9), (.75, z_ + 1.3), (.6, z_ + 1.8), (.1, z_ + 2.5)], 12, mi["grey"], M=Kc @ place(u_, 0)); A0.cross(B, Kc @ place(u_, 0), z_ + 2.4, 1.3)
    else:
        xc = A0.cross
        if YR >= 1930: A0.cross = lambda *a, **k: None
        church(B, Kc, ruined=YR >= 1944); A0.cross = xc
    for mx, my, ms, mf, ma_ in [m_ for m_ in W.L["mills"] if has("мельница1" if m_[0] == -66 else "мельница2")]: mill(B, at(mx, my, 0, ms), ma_, mf)
    x, y, s_, rz = W.L["manor"]; mg_ = CO["барский сад"][0] if YR and CO["барский сад"] else None
    if not YR or YR <= 1905: manor(B, at(x, y, rz, s_))
    elif has("усадьба"):
        Km = at(x, y, rz, s_)
        for u_, w_, h_ in ((-12, 11.4, 2.2), (0, 13, 3.6), (12, 11.4, 1.6)):
            for sg in (-1, 1): B.box((u_, sg * 3.9, h_ / 2), (w_ * .85, .5, h_), mi["plaster"], M=Km); B.box((u_ + sg * w_ * .45, 0, h_ * .4), (.5, 7.4, h_ * .8), mi["brick"], M=Km)
            B.box((u_, 0, .1), (w_, 7, .2), mi["soot"], M=Km)
        for u_ in np.linspace(-4.6, 4.6, 6): B.cyl((u_, -6.6, .1), (u_, -6.6, 2.2 + 1.8 * math.sin(u_ * 3)), .42, .4, 12, mi["plaster"], M=Km)
    if not YR or YR <= 1905: ROOF[0] = "#4b7a63"; barn(B, at(x + 30, y + 14, 1.2), L=13, W=6, rows=11, seed=210); barn(B, at(x - 30, y + 10, -1.), L=15, W=6, rows=11, seed=211); ROOF[0] = None
    for i in range(6):
        for j in range(4 if not YR or mg_ is not None else 0): u, w = -14 + i * 6.5, 14 + j * 6; (YR and mg_ == 1873 and i > 2) or T("apple", 1 + (i + j) % 3, x + u * math.cos(rz) - w * math.sin(rz), y + u * math.sin(rz) + w * math.cos(rz), r.uniform(1.3, 1.7) * (.35 if YR == 1800 else .8 if YR == 1812 else 1))
    kx, ky, ka, kb = P.CEM; FEN.append([(kx - ka, ky - kb), (kx + ka, ky - kb), (kx + ka, ky + kb), (kx - ka, ky + kb), (kx - ka, ky - kb)])
    for i in range({1800: 14, 1812: 18, 1837: 30, 1861: 50, 1873: 54, 1886: 58, 1898: 64, 1905: 68, 1914: 72, 1919: 80, 1926: 84, 1930: 86, 1933: 118, 1938: 122, 1942: 124, 1943: 142, 1944: 150, 1950: 156}.get(YR, 64)):
        x, y = kx + r.uniform(-ka + 1.5, ka - 1.5), ky + r.uniform(-kb + 1.5, kb - 1.5); K = at(x, y, r.normal(0, .15)); h_ = r.uniform(1.0, 1.7); K = K @ np.array(Matrix.Rotation(r.normal(0, .07), 4, "Y")); B.box((0, 0, h_ / 2), (.10, .08, h_), mi["grey"], M=K); B.box((0, 0, h_ * .72), (.6, .07, .09), mi["grey"], M=K)
        if i % 2: B.box((-.2, 0, h_ + .08), (.5, .22, .03), mi["grey"], rot=(0, -.6, 0), M=K); B.box((.2, 0, h_ + .08), (.5, .22, .03), mi["grey"], rot=(0, .6, 0), M=K)
    for a in (.3, 1.6, 2.9, 4.4): T("birch", 5, kx + 11 * math.cos(a), ky + 7 * math.sin(a), .8)

    if YR:   # чего нет в 1898 году
        for i in OV: h = BASE[i]; Ks = at(h["x"], h["y"], h["rz"]); stove(B, Ks); [B.cyl((r.uniform(-5, 5), r.uniform(-3, 3), .2), (r.uniform(-5, 5), r.uniform(-3, 3), .3), .13, .1, 7, mi["char"], M=Ks) for _ in range(12 if FRONT else 0)]
        if has("школа") and YR < 1887: ROOF[0] = dict(tint="std", hip=.6); Kq = at(*P.SCHOOL, .2); izba(B, Kq, L=8.4, W=4.8, rows=11, white=False, win=(-2.7, -1.1), door=2.3, roofh=3.4, paint="cream", shut=None, dens=30, seed=220, detail=1); ROOF[0] = None; SMOKE.append((*P.SCHOOL, H(*P.SCHOOL) + 7))
        elif has("школа"): ROOF[0] = "#5c615f"; Kq = at(*P.SCHOOL, .2); izba(B, Kq, L=15, W=7.4, rows=14, white=True, win=(-6.2, -4.4, -2.6, -.8), door=3.4, roofh=3.2, paint="cream", shut=None, dens=30, seed=220, detail=1, wall2="white"); ROOF[0] = None; SMOKE.append((*P.SCHOOL, H(*P.SCHOOL) + 8)) if YR not in (1933,) else None
        elif YR == 1944: stove(B, at(*P.SCHOOL, .2)); B.box((0, 3.4, .8), (14, .5, 1.6), mi["brick"], M=at(*P.SCHOOL, .2))
        if has("коровник"):
            Kq = at(75, 66, .35)
            for n_, L_, rf in (((0, 34, dict(tint="std", hip=.4)), (13, 26, "plank")) if YR < 1943 else ((0, 38, "shingle"),)): ROOF[0] = rf; barn(B, Kq @ place(0, n_), L=L_, W=7.5, rows=9, roofh=3.4, dens=26, seed=230 + n_); ROOF[0] = None
        for x, y, a in (((-38, 14, 1.4), (-34.5, 25, 1.7), (-43, 2, 1.1)) if YR in (1942, 1943, 1944) else ()): K = at(x, y, a); B.lathe([(2.4, 0), (2.0, .7), (1.1, 1.15), (.05, 1.3)], 14, mi["clay"], M=K); B.box((0, -2.1, .7), (1.0, .3, 1.4), mi["grey"], M=K); B.cyl((.6, .4, 1), (.6, .4, 2.1), .1, .1, 7, mi["soot"], M=K); SMOKE.append((x, y, H(x, y) + 2.2)) if x == -38 else None
        if has("могила"): K = at(-2, 118); B.box((0, 0, .15), (3, 5, .3), mi["clay"], M=K); B.box((0, 1.6, 1.2), (.7, .7, 2.2), mi["painted"], col="#8f2b22", M=K, taper=.6)
        if has("столбы"):
            for p_, a_, b_ in ((lanes[2], 0, 1.), (lanes[0], 0, .40), (lanes[1], 0, .28)):
                l_ = np.r_[0, np.cumsum(np.hypot(*np.diff(p_, axis=0).T))]
                for sv in np.arange(l_[-1] * a_ + 4, l_[-1] * b_, 24): j = min(np.searchsorted(l_, sv), len(p_) - 2); w_ = nrm(p_[j + 1] - p_[j]); x, y = p_[j][0] - w_[1] * 4, p_[j][1] + w_[0] * 4; K = at(x, y, math.atan2(w_[1], w_[0])); B.cyl((0, 0, -.3), (0, 0, 7.6), .15, .11, 7, mi["wood"], M=K); B.box((0, 0, 7.0), (.12, 1.7, .12), mi["wood"], M=K)
        if has("лесополоса"):
            for i in range(60):
                for j in (0, 4): T("birch", 5, 92 + i * 2.6, 176 - i * 2.9 + j, .26)
        if WAR_: tank(B, at(92, -8, .7)); tank(B, at(-86, 40, 2.4))
        if YR == 1943: tank(B, at(9.5, 32, 1.9)); tank(B, at(14.5, 9, 1.6))      # улица с машинами: на неё ложится свет выбора
    # ---- дорога живая: обоз, прохожие, верстовой столб
    full = not YR or 1886 <= YR <= 1926
    cart(B, at(14.3, 1.6, 1.78)) if full else None; hv = horse(); add_sdf(B, hv, at(14.0, 4.75, 1.72)) if full else None; bays = [hv, horse("#8a5a34"), horse("#3b2a20"), horse("#b9a58a")]; LOADS = [(14.3, 1.6, 1.78)] if full else []; big = lanes[-2]; ln_ = np.r_[0, np.cumsum(np.hypot(*np.diff(big, axis=0).T))]
    def road(sv, off):
        i = min(np.searchsorted(ln_, sv), len(big) - 2); v = big[i + 1] - big[i]; a = math.atan2(v[1], v[0]); return big[i][0] - math.sin(a) * off, big[i][1] + math.cos(a) * off, a
    s0 = ln_[np.hypot(big[:, 0] - 86, big[:, 1] + 78).argmin()]; men = [person("man", c2=c) for c in ("#a8392b", "#d9d0ba", "#3f5a78", "#6d6458")]; wom = [person("woman", c1=a, c3=b) for a, b in (("#7d2a2a", "#e2b33c"), ("#3b5a45", "#e9e2d2"), ("#2f3a5e", "#c9402f"), ("#5a2f4a", "#f0e8da"))]; kid = person("woman", c1="#8a5a3a", c3="#d9803a", c2="#e6dcc6", res=.02)
    for i, sv in enumerate((s0 - 40, s0 - 29, s0 - 17, s0 - 5, s0 + 8, s0 + 66, s0 - 118, s0 + 150)[:int(round(8 * LIFE)) if YR not in (1933, 1942, 1943) else 0]):
        x, y, a = road(sv, 1.8 if i != 5 else -2.2); a += 0 if i != 5 else math.pi; cart(B, at(x, y, a)); add_sdf(B, bays[i % 4], at(x + 3.2 * math.cos(a), y + 3.2 * math.sin(a), a)); LOADS.append((x, y, a)) if i % 2 == 0 else None; add_sdf(B, men[i % 4], at(x + 1.5 * math.cos(a) - 1.4 * math.sin(a), y + 1.5 * math.sin(a) + 1.4 * math.cos(a), a - math.pi / 2 + math.pi))
    for i, (sv, off) in enumerate(((s0 + 24, -3), (s0 + 25, -4), (s0 + 45, 3), (s0 + 12, -3), (s0 + 13, -4.2), (s0 + 14, -3.2))[:6 if LIFE > .5 else 0]): x, y, a = road(sv, off); add_sdf(B, (men + wom)[i % 8], at(x, y, a + (math.pi / 2 if i < 3 else -math.pi / 2)))
    x, y, a = road(s0 - 52, 9); verst(B, at(x, y, a)); add_sdf(B, horse("#8a5a34", graze=True), at(18.6, -9.6, 2.7)); add_sdf(B, horse("#b9a58a", graze=True), at(24, -8, .5))
    # люди с картинки
    for ps, kd, x, y, rz, kw in () if not full else (("yoke", "woman", -5.9, -6.0, .5, dict(c1="#2f3a5e", c3="#b8342a")), ("scythe", "man", 7.6, -5.4, -.5, dict(c2="#a8392b", c3="#2f3a5e")), ("stand", "man", 15.7, 1.0, 1.2, dict(c2="#d9d0ba")), ("stand", "woman", 5.9, -4.4, .9, dict(c1="#7d2a2a", c3="#e2b33c")), ("hug", "woman", 19.2, 11.4, -1.0, dict(c1="#3b5a45", c3="#e9e2d2"))): add_sdf(B, person(kd, pose=ps, **kw), at(x, y, rz))
    if full:
        Y = at(-5.9, -6.0, .5); q = np.linspace(-1, 1, 11); B.tube(np.stack([q * .78, np.full(11, .04), 1.50 - .10 * q * q], 1), .024, 6, mi["wood"], M=Y)
        for sg in (-1, 1): bucket(B, Y @ place(sg * .76, .04, .38), .95)
    for x, y, rz in ((.3, -6.3, .4), (1.3, -6.9, -.6), (-2.0, -6.2, 1.2), (52, -15, 2), (53, -14.3, 0), (50.5, -16, 1), (4, -50, 3), (2.6, -49, 1)) if full else (): add_sdf(B, kid, at(x, y, rz), sc=.62)
    for i, h in enumerate(W.new):   # у каждого двора кто-то занят своим
        if h["kind"] == "empty" or r.random() > LIFE or h.get("shut"): continue
        c, s = math.cos(h["rz"]), math.sin(h["rz"])
        for k in range(1 + i % 2):
            u, v = r.uniform(-6, 7), r.choice([-4.6, -6, 6.5, 12]); p = (h["x"] + u * c - v * s, h["y"] + u * s + v * c)
            if lane_d(*p) > .5 and not W.busy(*p, .5): add_sdf(B, (men if (i + k) % 3 == 0 else wom)[(i + k) % 4], at(*p, r.random() * 6))
    # скотина и птица
    cows = [cow(), cow("#3a2a24"), cow("#a8683c", False), cow("#c9b79c")]; sh = [sheep(), sheep("#8f8474"), sheep("#efe7d6")]
    for i in range(int(13 * LIFE)): p = (r.uniform(-52, -6) if i < 8 else r.uniform(102, 128), r.uniform(-62, -50) if i < 8 else r.uniform(-100, -84)); add_sdf(B, cows[i % 4], at(*p, r.random() * 6)) if H(*p) > zw + .1 and lane_d(*p) > 3 else None
    fold = (-33, 8) if inlot(33, -26, 5) or inlot(33, -42, 3) else (33, -26)
    for i in range(int(18 * LIFE)): p = (r.normal(fold[0], 5), r.normal(fold[1], 3)) if i < 9 else (r.normal(-118, 6), r.normal(-62, 3)); add_sdf(B, sh[i % 3], at(*p, r.random() * 6)) if H(*p) > zw + .1 else None
    if W.farm and YR < 1868:      # стадо на лужайке между дубом и рощей, при нём пастух
        g_ = US.rnd("стадо"); add_sdf(B, men[1], at(-30, 20, 2.4)); add_sdf(B, kid, at(-41, 27, .4), sc=.62)
        for i in range(17): p = (g_.normal(-37, 6.5), g_.normal(27, 7)); W.busy(*p, 1.5) or P.near(*p, rav)[0] < 11 or inlot(*p, 1.5) or add_sdf(B, cows[i % 4] if i % 3 else sh[i % 2], at(*p, g_.random() * 6))
    gs = [goose(), goose(.2), goose(.08)]
    for i in range(9 if full else 0): add_sdf(B, gs[i % 3], at(3.6 + r.normal(0, 1.5), -7.9 + r.normal(0, .8), r.normal(2.6, .5)), sc=r.uniform(.9, 1.1))
    for i in range(int(16 * LIFE)): x, y = r.normal(-4, 5), r.normal(-66, 3); add_sdf(B, gs[i % 3], place(x, y, max(H(x, y), zw - .16), r.random() * 6))
    for i in range(int(12 * LIFE)): x, y = r.normal(45, 4), r.normal(-13.5, 1.3); add_sdf(B, gs[i % 3], at(x, y, r.random() * 6))
    hs = [hen(), hen("#e3dac6"), hen("#3a2c26")]
    for i in range(9 if full else 0): add_sdf(B, hs[i % 3], at(-1.2 + r.normal(0, 1.6), -4.7 + r.normal(0, .45), r.random() * 6))
    for h in W.new[::2] if LIFE > .5 else ():
        for k in range(5):
            p = (h["x"] + r.normal(0, 5), h["y"] + r.normal(0, 5)); W.busy(*p, .3) or add_sdf(B, hs[k % 3], at(*p, r.random() * 6))

    print("люди", round(time.time() - T00, 1), flush=True)
    # ---- плетни
    fp = [[(-6.1, -3.5), (-12.6, -4.2), (-21.2, -4.6), (-21.6, 3.4), (-20.6, 12.5), (-12.2, 14.2)], [(-12.6, -4.2), (-12.4, 3.0)], [(6.2, -3.1), (9.3, -2.9)], [(10.9, 1.0), (11.2, 9.0), (9.6, 18.4), (9.8, 18.0)]]
    if "к1" not in PIC: fp = []
    pic6 = {(hx, hy) for hx, hy, *_ in W.L["houses"][:6]} - {(h["x"], h["y"]) for h in W.Y if h["id"] in W.farm}
    for hx, hy, rz, k in W.L["houses"][:6]:
        if (hx, hy) not in pic6: continue
        c, s_ = math.cos(rz), math.sin(rz); L_ = lambda a, b: (hx + a * c - b * s_, hy + a * s_ + b * c); fp.append([L_(-5.6, -2.9), L_(-9.6, -3.0), L_(-9.8, 9.5)]); fp.append([L_(5.6, -2.6), L_(8.2, -2.6), L_(8.4, 9.0)])
    Pw = []; Rr = []; Sc = []; tops = []
    for path in fp + FEN:
        for (ax, ay), (bx, by) in zip(path[:-1], path[1:]):
            l = math.hypot(bx - ax, by - ay); n = max(int(round(l / 1.96)), 1); a = math.atan2(by - ay, bx - ax)
            for i in range(n): x, y = ax + (bx - ax) * i / n, ay + (by - ay) * i / n; z = H(x, y); ze = H(ax + (bx - ax) * (i + 1) / n, ay + (by - ay) * (i + 1) / n); Pw.append((x, y, z)); Rr.append((r.normal(0, .03), -math.atan2(ze - z, l / n), a)); Sc.append((l / n / 1.98, 1, r.uniform(.94, 1.06))); tops.append((x + .24 * math.cos(a), y + .24 * math.sin(a), z))
    scatter("wattle", Pw, Rr, Sc, [wattle(i).build("w", slots()) for i in range(5)], r.integers(0, 5, len(Pw)))
    for k, i in enumerate((0, 2, 3, 6, 8, 23, 25) if full else ()): x, y, z = tops[i]; pot(B, np.array(place(x, y, z + 1.42)) @ np.diag([1, 1, -1, 1]) @ place(0, 0, -.24), 1.15, k)
    for C4, gap in POL: poles(B, C4, H, r, gap)
    B.build("buildings", slots()); print("постройки", round(time.time() - T00, 1), flush=True)
    if STRAW["p"]:
        Q = np.concatenate(STRAW["p"]); print("straw", len(Q), flush=True); RR, SS, TT = np.concatenate(STRAW["r"]), np.concatenate(STRAW["s"]), np.concatenate(TN)
        for j, nm in enumerate(("straw", "straw_new", "straw_old", "straw_moss")): k = TT == j; c = int(k.sum()); scatter(nm, Q[k], RR[k], SS[k], [straw_mesh(seed=i).build("s", [MAT[nm]]) for i in range(6)], R.integers(0, 6, c)) if c else None

    # ---- земля и вода
    if grid: x0, x1, y0, y1, st = grid; X, Yg = np.meshgrid(np.arange(x0, x1, st), np.arange(y0, y1, st), indexing="ij")
    else: ww = fov / 2 + (22 if cam[2] > 60 else 5); a = np.linspace(math.radians(az - ww), math.radians(az + ww), 1100); rr = np.geomspace(max(near * .5, 2), 3200, 1000); A_, Q = np.meshgrid(a, rr, indexing="ij"); X = cam[0] + Q * np.sin(A_); Yg = cam[1] + Q * np.cos(A_)
    Z, C = W.ground(X, Yg); mb = MB(); mb.grid(np.stack([X, Yg, Z], -1), 0, col=C.reshape(-1, 3), flip=not grid); mb.build("ground", [GM]); print("земля", round(time.time() - T00, 1), flush=True)
    gx, gy = np.arange(-170, 100, 1.), np.arange(-150, -30, 1.); X2, Y2 = np.meshgrid(gx, gy, indexing="ij"); bs = pd(X2, Y2, P.BIG, 300)[1]; dv = pd(X2, Y2, P.VALLEY, 80)[0]; sgn = np.sign(pd(np.array([0.]), np.array([-86.]), P.BIG, 300)[1][0]); ok = (np.sign(bs) == sgn) & (dv < 50)
    I = np.arange(X2.size).reshape(X2.shape); F = np.stack([I[:-1, :-1], I[1:, :-1], I[1:, 1:], I[:-1, 1:]], -1)[ok[:-1, :-1]]; w = MB(); w.add(np.stack([X2.ravel(), Y2.ravel(), np.full(X2.size, zw)], 1), F, 0)
    t = NT("water"); p = t.pos(); g = t.noise(t.mp(p, (1, 1.6, 1)), 1.1, 4, .55); w.build("water", [t.out(t.pb("#16211c", .045, t.bump(g, .10, .03), spec=.5))])

    # ---- деревья
    T("oak", 2, *P.OAK, 1.15, .4)
    for i, (x, y) in enumerate(() if YR and (YR < 1837 or YR >= 1944) else ((-15.5, 5.6), (-18.6, 7.4), (-10.6, 8.2), (-14.8, 12.4), (-18.9, 11.8), (-9.8, 11.2))): T("apple", 1 + i % 3, x, y, r.uniform(1.15, 1.45))
    for x, y, sc in ((28.5, 1.0, 1.1), (19.8, 18.8, 1.2), (3.5, 39, 1.2), (-14, 57, 1.4), (-37, 40, 1.6), (-42, 46, 1.4), (-33, 46, 1.5), (-4, 74, 1.5), (14, 78, 1.4), (30, 42, 1.4)): W.busy(x, y, 2.2) or any(US.hit((x, y, 0, 1, 1), b[:5]) for b in W.beds_) or T("willow", 3 if x > 0 else 4, x, y, sc)
    for a in (.3, 1.4, 2.5, 3.6, 4.4, 5.4): T("birch", 5, cx + 15 * math.cos(a) - 4, cy + 12 * math.sin(a), .8)
    for i in range(46):   # ракиты вокруг пруда и по ручью
        x = r.uniform(-150, 210); q = P.near(x, -84, P.dense(P.VALLEY))[1]; y = q[1] + r.choice([-1, 1]) * r.uniform(29, 40)
        if x > 94: y = q[1] + r.normal(0, 7)
        if H(x, y) > (zw + .15 if x < 94 else -20) and lane_d(x, y) > 4 and all(math.hypot(x - a, y - b) > c + 4 for a, b, c in solid) and not inlot(x, y, 2.5): T("willow", 3 + i % 2, x, y, r.uniform(1.0, 1.7))
    for i in range(int(ln_[-1] / 13)):   # большая дорога обсажена, но с прорехами
        for sg in (-1, 1):
            x, y, a = road(i * 13 + r.uniform(-2, 2), sg * r.uniform(11.5, 13.5))
            if r.random() < .62 and abs(y + 78) > 34 and all(math.hypot(x - a_, y - b_) > c_ + 5 for a_, b_, c_ in solid) and P.near(x, y, lanes[2])[0] > 7: T("willow" if r.random() < .7 else "birch", 3 + i % 2, x, y, r.uniform(1.0, 1.5)) if r.random() < .75 else T("birch", 5, x, y, r.uniform(.7, 1.0))
    al = lanes[-1]; la = np.r_[0, np.cumsum(np.hypot(*np.diff(al, axis=0).T))]
    for i in range(int(la[-1] / 9)) if not YR or YR <= 1942 else ():
        j = min(np.searchsorted(la, i * 9.), len(al) - 2); v = nrm(al[j + 1] - al[j])
        for sg in (-1, 1): T("oak", 6, al[j][0] - v[1] * sg * 6, al[j][1] + v[0] * sg * 6, r.uniform(.75, .95))
    for i in range(34 if YR < 1943 else 14): a = r.random() * TAU; T("oak", 6 if i % 3 else 2, -62 + 36 * math.cos(a) * r.uniform(.8, 1.3), 206 + 24 * math.sin(a) + 8, r.uniform(1.2, 1.9))
    n = 0; rf = np.random.default_rng(9)
    while n < 2300:   # дальние рощи
        d = rf.uniform(190, 1500); a = rf.random() * TAU; x, y = 16 + d * math.sin(a), -30 + d * math.cos(a); n += 1
        if float(fbm(np.array([x * .006]), np.array([y * .006]), 3, 61)[0]) > .60 - .06 * float(sm(500, 1400, d)) and lane_d(x, y) > 25: T("oak", 6 if rf.random() < .6 else 2, x, y, rf.uniform(1.2, 2.1))
    lm = dict(apple="leaf", oak="leafoak", willow="leafwil", birch="leaf")
    for (kind, seed), L in TR.items():
        if (kind, seed) in (("birch", 3), ("birch", 4)): seed = 5
        w, l, tips = tree(kind, seed); A = np.array(L); rot = np.c_[np.zeros((len(A), 2)), A[:, 4]]
        scatter(f"tw_{kind}{seed}", A[:, :3], rot, A[:, 3], [w.build("tw", [MAT["bark"]])], np.zeros(len(A), int)); scatter(f"tl_{kind}{seed}", A[:, :3], rot, A[:, 3], [l.build("tl", [MAT[lm[kind]]])], np.zeros(len(A), int))
        if kind == "apple": scatter(f"ta_{seed}", A[:, :3], rot, A[:, 3], [apples(tips, seed, 130).build("ta", [MAT["painted"]])], np.zeros(len(A), int))
    print("деревья", sum(map(len, TR.values())), flush=True)

    # ---- травы, огороды, хлеба
    r = np.random.default_rng(77); foot = ([(0, 0, .03, 6.6, 3.6)] if "к1" in PIC else []) + [(BASE[i]["x"], BASE[i]["y"], BASE[i]["rz"], 2.2, 2.2) for i in OV] + [(hx, hy, rz, 6.2, 3.5) for hx, hy, rz, _ in W.L["houses"]] + [(-7.5, 14.5, .06, 4.6, 3.1)] + [(h["x"], h["y"], h["rz"], 6.4 if h["kind"] in ("rich", "mid") else 4.4, 3.3) for h in W.new] + [(*P.INN, 0, 8, 8)] + [(*q["at"], q["rz"], q["L"] / 2, q["W"] / 2) for F in W.farm.values() for q in F["serv"]]
    def free(x, y):
        ok = np.ones(len(x), bool)
        for hx, hy, rz, a, b in foot: dx, dy = x - hx, y - hy; u = dx * math.cos(rz) + dy * math.sin(rz); v = -dx * math.sin(rz) + dy * math.cos(rz); ok &= ~((np.abs(u) < a) & (np.abs(v) < b))
        return ok & (np.hypot(x - 7.2, y - 14.8) > 2.0)
    if grid: n = int(1500000 * dq); x, y = r.uniform(x0, x1, n), r.uniform(y0, y1, n); far_ = np.full(n, 90.)
    else: n = int(2600000 * dq); d = near * (far / near) ** r.random(n); ww = fov / 2 + (12 if cam[2] > 60 else 2); a = np.radians(az + r.uniform(-ww, ww, n)); x, y = cam[0] + d * np.sin(a), cam[1] + d * np.cos(a); far_ = np.hypot(d, cam[2])
    z, C = W.ground(x, y); m = W.m; gf = (1 - np.clip(m["dirt"] * 1.25, 0, 1)) * (1 - m["beds"]) * (1 - m["ravine"] * .8) * (1 - m["wet"]) * free(x, y); gf = gf * np.where(m["field"] > .5, np.where(m["bnd"] < .6, .9, 0), 1.); patch = fbm(x * .5, y * .5, 3, 88)
    lush = np.zeros(n)
    for k_, sx, sy, q in STUFF:
        if k_ == "weeds": lush = np.maximum(lush, 1 - sm(q * .5, q, np.hypot(x - sx, y - sy)))
    k = r.random(n) < gf * (.45 + .75 * patch); worn = (1 - sm(5, 26, m['road'][k])) * (np.hypot(x[k] - 4, y[k] - 20) > 45); sc = (.65 + .9 * patch[k] + 1.1 * lush[k]) * (1 - .42 * worn * (1 - lush[k])) * r.uniform(.75, 1.3, k.sum()) * (1 + .010 * far_[k])
    vs = [tuft(26, .24, .10, .0058, .55, i) for i in range(4)] + [tuft(16, .42, .09, .0055, .45, 9)]; dr = [tuft(20, .27, .09, .0055, .6, 20 + i) for i in range(2)]; ob = [v.build("g", [MAT["grass"]]) for v in vs] + [v.build("g", [MAT["dry"]]) for v in dr]; idx = np.where(r.random(k.sum()) < .78 - .4 * (patch[k] < .42), r.integers(0, 5, k.sum()), r.integers(5, 7, k.sum()))
    print("grass", k.sum(), flush=True); scatter("grass", np.c_[x[k], y[k], z[k]], np.c_[r.normal(0, .12, (k.sum(), 2)), r.random(k.sum()) * TAU], sc, ob, idx)
    reed = (np.abs(z - zw - .05) < .22) & (m["dv"] < 48) & (x < 84) & (r.random(n) < .75 * sm(.50, .68, fbm(x * .09, y * .09, 3, 71))); c = int(reed.sum()); scatter("reed", np.c_[x[reed], y[reed], z[reed]], np.c_[r.normal(0, .06, (c, 2)), r.random(c) * TAU], r.uniform(.55, 1.35, c) * (1 + .003 * far_[reed]), [tuft(12, 1.05 + .12 * i, .20, .016, .35, 70 + i).build("rd", [MAT["grass" if i % 2 else "hemp" if i == 0 else "oat"]]) for i in range(4)], r.choice([0, 1, 1, 2, 3], c)) if c else None
    bd_ = (lush > .3) & (r.random(n) < .02) & (gf > .3); f = (r.random(n) < gf * .0065 * (fbm(x * .3, y * .3, 3, 99) > .5)); c = int(f.sum())
    if c: scatter("flw", np.c_[x[f], y[f], z[f]], np.c_[np.zeros((c, 2)), r.random(c) * TAU], r.uniform(.8, 1.35, c), [flower(kk, i).build("f", [MAT["vleaf"]]) for i, kk in enumerate(("daisy", "daisy", "corn", "poppy", "tansy"))], r.integers(0, 5, c))
    c = int(bd_.sum())
    if c: scatter("bur", np.c_[x[bd_], y[bd_], z[bd_]], np.c_[r.normal(0, .1, (c, 2)), r.random(c) * TAU], r.uniform(.7, 1.3, c), [tuft(16, 1.1, .2, .035, .5, 80 + i).build("bu", [MAT["hemp"]]) for i in range(3)], r.integers(0, 3, c))
    first_ = "к1" in PIC; sun = [] if not first_ else [(-7.2 - i * .62 + r.normal(0, .12), -4.75 - .012 * i + r.normal(0, .16)) for i in range(21)] + [(11.8 + r.normal(0, .2), 2.2 + i * .8) for i in range(7)]; cab = [] if not first_ else [(W.beds[0] + .5 + i * .95, W.beds[2] + .45 + j * .55) for i in range(8) for j in range(11)]; pot_ = []; hem = []
    for cx, cy, rz, hu, hv, kd in BEDS:
        cq, sq = math.cos(rz), math.sin(rz); du, dv = dict(cabbage=(.95, .6), potato=(.95, .45), hemp=(.45, .35), sun=(.95, .8))[kd]; U, V = np.meshgrid(np.arange(-hu + .5, hu - .2, du), np.arange(-hv + .5, hv - .2, dv)); U = U.ravel() + r.normal(0, .06, U.size); V = V.ravel() + r.normal(0, .08, V.size); q = r.random(U.size) < .92; {"cabbage": cab, "potato": pot_, "hemp": hem, "sun": sun}[kd].extend(zip(cx + U[q] * cq - V[q] * sq, cy + U[q] * sq + V[q] * cq))
        if kd in ("cabbage", "potato"): sun.extend([(cx + (hu + .3) * cq - v * sq, cy + (hu + .3) * sq + v * cq) for v in np.arange(-hv, hv, 1.1) if r.random() < .5])
    sun, cab, pot_, hem = [L_ or [(900., 900.), (904., 900.)] for L_ in (sun, cab, pot_, hem)]   # пустых грядок не бывает: прячем за горизонт
    sun = np.array(sun); scatter("sun", np.c_[sun, W.height(sun[:, 0], sun[:, 1])], np.c_[np.zeros((len(sun), 2)), r.normal(.35, .3, len(sun))], r.uniform(.85, 1.2, len(sun)), [flower("sun", i).build("f", [MAT["vleaf"]]) for i in range(5)], r.integers(0, 5, len(sun)))
    cab = np.array(cab); g = r.random(len(cab)) < .88; zc = W.ground(cab[:, 0], cab[:, 1])[0]
    for nm, q, kk in (("cab", g, "cabbage"), ("pum", ~g, "pumpkin")): c = int(q.sum()); scatter(nm, np.c_[cab, zc][q], np.c_[np.zeros((c, 2)), r.random(c) * TAU], r.uniform(.85, 1.4, c), [flower(kk, i).build("f", [MAT["vleaf"]]) for i in range(3)], r.integers(0, 3, c))
    for nm, q, tf in (("pot", pot_, [tuft(14, .42, .16, .03, .7, 50 + i) for i in range(3)]), ("hem", hem, [tuft(16, 1.55, .16, .022, .25, 40 + i) for i in range(3)])):
        q = np.array(q); c = len(q); scatter(nm, np.c_[q, W.height(q[:, 0], q[:, 1])], np.c_[r.normal(0, .06, (c, 2)), r.random(c) * TAU], r.uniform(.8, 1.25, c), [v.build("c", [MAT["hemp"]]) for v in tf], r.integers(0, 3, c))
    if not grid:
        n2 = int(1500000 * dq); d = near * 1.6 * (420 / near / 1.6) ** r.random(n2); a = np.radians(az + r.uniform(-fov / 2, fov / 2, n2)); xs, ys = cam[0] + d * np.sin(a), cam[1] + d * np.cos(a); big_ = 1 + d / 130; zs, _ = W.ground(xs, ys); m = W.m; fld = (m["field"] > .6) & (m["bnd"] > .85) & (m["ravine"] < .2) & free(xs, ys) & (m["road"] > 2.6); kd = m["kind"]
        for nm, mt, vv, pr in (("rye", "rye", [cereal(13, 1.35, i) for i in range(4)], 1.), ("oat", "oat", [cereal(12, .8, 10 + i, .14) for i in range(3)], .9), ("hemp", "hemp", [tuft(16, 1.35, .16, .022, .25, 40 + i) for i in range(3)], .55), ("potato", "hemp", [tuft(14, .42, .16, .03, .7, 50 + i) for i in range(3)], .5), ("clover", "grass", [tuft(20, .3, .14, .014, .6, 60 + i) for i in range(2)], .8)):
            k = fld & (kd == nm) & (r.random(n2) < pr); c = int(k.sum())
            if c: scatter("c_" + nm, np.c_[xs[k], ys[k], zs[k]], np.c_[r.normal(0, .07, (c, 2)) + [.05, .03], r.random(c) * TAU], r.uniform(.85, 1.15, c)[:, None] * np.c_[big_[k], big_[k], np.ones(c)], [v.build("c", [MAT[mt]]) for v in vv], r.integers(0, len(vv), c))
    # суслоны на жнивье и снопы на возах
    gx, gy = np.meshgrid(np.arange(-260, 260, 5.2), np.arange(-230, 330, 6.4), indexing="ij"); gx = gx.ravel() + r.normal(0, .25, gx.size); gy = gy.ravel() + r.normal(0, .25, gy.size); gz, _ = W.ground(gx, gy); m = W.m; k = (m["field"] > .8) & (m["kind"] == "stub") & (np.abs(m["f"] - .5) < .3) & free(gx, gy); c = int(k.sum())
    if c: scatter("sus", np.c_[gx[k], gy[k], gz[k]], np.c_[np.zeros((c, 2)), r.random(c) * TAU], r.uniform(1., 1.2, c), [suslon(i).build("s", [MAT["rye"]]) for i in range(3)], r.integers(0, 3, c))
    sp = []; ro = []
    for x, y, a in LOADS: A = at(x, y, a); sp += [(A @ np.array([-1.1 + .42 * i, -.32 + .32 * j, .85 + .30 * l, 1]))[:3] for l in range(3) for i in range(6) for j in range(3)]; ro += [a] * 54
    c = len(sp); scatter("load", sp, np.c_[r.normal(0, .1, c), np.full(c, math.pi / 2) + r.normal(0, .15, c), np.array(ro) + r.normal(0, .25, c)], r.uniform(.8, 1., c), [sheaf(i).build("s", [MAT["rye"]]) for i in range(3)], r.integers(0, 3, c))
    return W, SMOKE, H


VIEWS = {   # откуда смотрим: место, высота над землёй, азимут, наклон, объектив
    "kartinka": dict(xy=(18.5, -32), z=13.2, az=-25, pitch=-9.3, lens=30.5),
    "prud": dict(xy=(12, -158), h=12, az=9, pitch=-5.0, lens=29),
    "ulica": dict(xy=(33, -19.5), h=2.6, az=62, pitch=-1.0, lens=28),
    "holm": dict(xy=(-15, 88), h=13, az=157, pitch=-12, lens=28),
    "doroga": dict(xy=(74, -112), h=3.4, az=1, pitch=-2.5, lens=25),
    "dub": dict(xy=(-29.5, 8), h=4.5, az=50, pitch=2, lens=24),
    "seredina": dict(xy=(98, -62), z=44, az=-40, pitch=-20, lens=34),
    "god": dict(xy=(220, -240), z=120, az=-38, pitch=-21.7, lens=42),
    "ptica": dict(xy=(150, -190), z=95, az=-34, pitch=-21, lens=32),
}
if __name__ == "__main__":
    name, W_, H_, spp, dq = sys.argv[1], *map(int, sys.argv[2:5]), float(sys.argv[5]); opt = json.loads(sys.argv[6]) if len(sys.argv) > 6 else {}
    t0 = time.time(); bpy.ops.wm.read_factory_settings(use_empty=True)
    if name == "plan":
        x0, x1, y0, y1 = -215, 195, -195, 250; W, SM, H = build((0, 0, 260), 0, 90, dq, grid=(x0 - 5, x1 + 5, y0 - 5, y1 + 5, .4)); cam = dict(top=[(x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0])
    else:
        v = dict(VIEWS[name], **opt); g = Big(); z = v["z"] if "z" in v else float(g.height(np.array([float(v["xy"][0])]), np.array([float(v["xy"][1])]))[0]) + v["h"]; fov = 2 * math.degrees(math.atan(18 / v["lens"])); high = v.get("h", v.get("z")); cam = dict(loc=(*v["xy"], z), az=v["az"], pitch=v["pitch"], lens=v["lens"]); print("камера", cam, flush=True)
        W, SM, H = build(cam["loc"], v["az"], fov, dq, near=max(3., min(high * 1.4, 60)), far=v.get("far", 190 if high < 40 else 420))
    s = bpy.context.scene; json.dump(dict(cam=cam, smoke=[[float(q) for q in p] for p in SM]), open(name + (str(YR) if YR else "") + ".json", "w")); bpy.ops.wm.save_as_mainfile(filepath=name + (str(YR) if YR else "") + ".blend", compress=False); print("собрано", round(time.time() - t0, 1), flush=True)

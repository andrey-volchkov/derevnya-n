"""Сцена: рельеф, двор, улица, поля. style: maket | natura ; state: live | burnt"""
from assets import *
from lib import _h

LAY = {
 "maket": dict(road=[(-34,-13.5),(-15,-12.2),(0,-9.6),(10,-5),(14.5,4),(14,15),(9.5,26),(5,36),(3,52)], church=(-3,42,.66,-.18), hill=[(-3,42,15,4.0),(-32,38,13,5.2)], mills=[(-31,36,.95,.95,.35),(-37.5,46,.8,.9,.8)], manor=None,
      houses=[(22.6,9.5,-1.75,0),(20.4,26,-2.0,1),(-1.5,24,1.25,2),(13.5,40.5,-2.3,3)], ravine=[(-45,10),(-34,13.5),(-25,18.5),(-20,26),(-18.5,33)], slab=(-43,34,-16.5,53)),
 "natura": dict(road=[(-60,-17),(-15,-12.2),(0,-9.6),(10,-5),(14.5,4),(14,15),(9.5,28),(2,44),(-6,62),(-10,82),(-6,110),(10,160)], church=(-24,101,1.,-.12), hill=[(-24,101,34,7.5),(-70,92,38,12),(-75,205,60,17)], mills=[(-66,84,1.05,.95,.3),(-88,108,1.05,.8,.75)], manor=(-62,196,1.,.35),
      houses=[(24,9.5,-1.75,0),(22.4,27,-1.95,1),(-1.5,29,1.2,2),(17,45,-2.2,3),(-9,47,1.1,0),(9.5,63,-2.0,1),(-19,66,1.2,2),(5,84,-1.7,3),(24,70,-2.1,2)], ravine=[(-34,18),(-30,34),(-37,52),(-46,70)], slab=None)}


def pdist(x, y, path):
    P = np.asarray(path, float); d = np.full(x.shape, 1e9); sd = np.zeros(x.shape)
    # сглаживание Кэтмулл-Ром
    q = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); C = []
    for i in range(1, len(q) - 2):
        for t in np.linspace(0, 1, 9)[:-1]: C.append(.5 * ((2 * q[i]) + (-q[i - 1] + q[i + 1]) * t + (2 * q[i - 1] - 5 * q[i] + 4 * q[i + 1] - q[i + 2]) * t * t + (-q[i - 1] + 3 * q[i] - 3 * q[i + 1] + q[i + 2]) * t ** 3))
    C.append(P[-1]); C = np.array(C)
    for a, b in zip(C[:-1], C[1:]):
        v = b - a; l = v @ v; t = np.clip(((x - a[0]) * v[0] + (y - a[1]) * v[1]) / l, 0, 1); dx = x - a[0] - t * v[0]; dy = y - a[1] - t * v[1]; e = np.hypot(dx, dy); m = e < d
        d = np.where(m, e, d); sd = np.where(m, np.sign(v[0] * dy - v[1] * dx) * e, sd)
    return d, sd


CROPS = dict(rye="#d2a548", stub="#c9b078", hemp="#4c7436", buck="#dcbcae", fallow="#34281f", oat="#b9b26c", potato="#57763a", clover="#7f8f52")


class World:
    def __init__(s, style, state="live"):
        s.style = style; s.state = state; s.L = LAY[style]; s.paths = [[(2.55, -3.6), (2.6, -9.0)], [(-8.3, -5.6), (-3, -5.0), (2.2, -5.2)], [(4.5, -4.5), (8.5, 2), (6, 10.5), (-4, 11)]]
        s.beds = (-20.5, -13.2, -3.6, 2.6)

    def height(s, x, y):
        z = (fbm(x * .045, y * .045, 4, 3) - .5) * 1.5 * sm(9, 30, np.hypot(x, y)) + (fbm(x * .35, y * .35, 3, 8) - .5) * .16
        for hx, hy, r, h in s.L["hill"]: z = z + h * np.exp(-(((x - hx) ** 2 + (y - hy) ** 2) / (2 * r * r)) ** 1.15)
        if s.style == "natura":
            d = np.hypot(x - 16, y + 30); z = z + sm(120, 900, d) * (fbm(x * .0028 + 4, y * .0028, 4, 21) - .30) * 62 + sm(60, 260, d) * (fbm(x * .011, y * .011, 3, 5) - .5) * 9
        dr, _ = pdist(x, y, s.L["ravine"]); w = 3.6 if s.style == "maket" else 7.; dep = 2.9 if s.style == "maket" else 6.
        dr = dr + (fbm(x * .35, y * .35, 3, 31) - .5) * 3.2; s_ = 1 - sm(.12 * w, w, dr); z = z - dep * s_ ** .8
        rd, sd = pdist(x, y, s.L["road"]); z = z - .10 * (1 - sm(1.2, 2.6, rd)) - .055 * np.exp(-((np.abs(sd) - .74) / .16) ** 2)
        if s.state == "burnt":
            for tr in s.trenches():
                d, _ = pdist(x, y, tr); d = d + (fbm(x * 1.1, y * 1.1, 2, 13) - .5) * .25; z = z - 1.35 * (1 - sm(.32, .72, d)) + .34 * np.exp(-((d - 1.15) / .40) ** 2)
            for cx, cy, r in s.craters(): q = np.hypot(x - cx, y - cy) / r; z = z - r * .42 * np.exp(-(q * 1.25) ** 3) + r * .16 * np.exp(-((q - 1.15) / .28) ** 2)
        return z

    def craters(s): return [(12.2, -10.6, 1.7), (-14, 5.5, 2.5), (10.2, 8.5, 1.6), (-9.5, -9.6, 1.3), (3.5, 14.5, 2.2), (18.5, 2.5, 1.8), (-20, -8, 1.6), (-31, 3, 2.6), (-36, -7, 1.7), (24, -11.5, 1.6), (-28, 27, 2.2), (-3, -13.6, 1.4)]

    def trenches(s):
        z = lambda P: [p for a, b in zip(P[:-1], P[1:]) for p in (a, ((a[0] + b[0]) / 2 + (b[1] - a[1]) * .22, (a[1] + b[1]) / 2 - (b[0] - a[0]) * .22))] + [P[-1]]
        return [z([(-44, -3.5), (-39, -1.0), (-34.5, -3.6), (-29.5, -1.2), (-25.5, -4.2), (-23.0, -8.2), (-23.6, -12.8), (-24.4, -18)]), z([(9.5, -14.2), (14.5, -13.0), (18.5, -14.6), (23.5, -12.6), (30, -14.4)])] if s.style == "maket" else [z([(8, -14), (14, -12.5), (24, -14), (34, -12)])]

    def crop(s, x, y):
        """полосы: индекс культуры и позиция поперёк полосы"""
        if s.style == "maket": a = np.where(x < -23, .10, .42); w = np.full(x.shape, 4.3); cell = np.zeros(x.shape, np.int64)
        else:
            q = 150.; wx = x + 30 * (fbm(x * .008, y * .008, 2, 9) - .5); wy = y + 30 * (fbm(x * .008 + 7, y * .008, 2, 9) - .5); ci = np.floor(wx / q).astype(np.int64); cj = np.floor(wy / q).astype(np.int64); cell = ci * 73 + cj * 131
            a = -.55 + 1.5 * _h(ci, cj, 5); w = 9 + 13 * _h(ci, cj, 6)
        u = x * np.cos(a) + y * np.sin(a); k = np.floor(u / w).astype(np.int64); f = u / w - k; h = _h(k, cell, 77)
        names = ["rye", "stub", "hemp", "rye", "buck", "fallow", "oat", "stub", "potato", "clover", "rye"]; I = np.minimum((h * len(names)).astype(int), len(names) - 1)
        if s.style == "maket": seq = ["rye", "hemp", "stub", "buck", "fallow", "rye", "oat", "stub", "potato"]; I = np.array([names.index(q) for q in seq])[k % len(seq)]
        return np.array(names)[I], f, a

    def ground(s, x, y):
        z = s.height(x, y); n1 = fbm(x * .22, y * .22, 5, 41); n2 = fbm(x * 1.7, y * 1.7, 4, 42); n3 = fbm(x * 9, y * 9, 3, 43)
        G = lin("#5d7431") * (1 - n1[..., None]) + lin("#8d8a44") * n1[..., None]; G = G * (.72 + .5 * n2[..., None])
        burnt = s.state == "burnt"
        if burnt: G = lin("#4a4232") * (1 - n1[..., None]) + lin("#2a241d") * n1[..., None]; G = G * (.6 + .7 * n2[..., None])
        dirt = (lin("#8d7354") * (.75 + .5 * n2[..., None])) if not burnt else lin("#3b3027") * (.6 + .8 * n2[..., None])
        rd, sd = pdist(x, y, s.L["road"]); mr = 1 - sm(1.35, 2.35, rd + (n2 - .5) * 1.5); mid = np.exp(-(sd / .30) ** 2) * sm(.45, .6, n1 + .1)
        mp = np.zeros(x.shape)
        for p in s.paths: d, _ = pdist(x, y, p); mp = np.maximum(mp, 1 - sm(.3, 1.0, d + (n2 - .5) * .9))
        yard = sm(0, 1.2, np.minimum(np.minimum(x + 12.4, 9.6 - x), np.minimum(y + 4.4, 13.5 - y)) + (n1 - .5) * 3); mp = np.maximum(mp, yard * .72 * sm(.36, .56, n2 * .6 + n1 * .4 + .06))
        nb = np.zeros(x.shape)
        for hx, hy, _, _ in s.L["houses"]: nb = np.maximum(nb, 1 - sm(4.5, 8.5, np.hypot(x - hx, y - hy) + (n1 - .5) * 5))
        mp = np.maximum(mp, nb * .75); mdirt = np.clip(np.maximum(mr * (1 - .5 * mid), mp), 0, 1)
        C = G * (1 - mdirt[..., None]) + dirt * mdirt[..., None]; C = C * (1 - .28 * (np.exp(-((np.abs(sd) - .74) / .17) ** 2) * mr)[..., None])
        x0, x1, y0, y1 = s.beds; mb_ = sm(0, .25, np.minimum(np.minimum(x - x0, x1 - x), np.minimum(y - y0, y1 - y))); fur = .5 + .5 * np.sin((x + .08 * n2) * TAU / .95); z = z + mb_ * .11 * fur
        soil = lin("#33271d") * (.7 + .6 * n3[..., None]); C = C * (1 - mb_[..., None]) + soil * (.7 + .5 * fur[..., None]) * mb_[..., None]
        # поля
        if s.style == "maket": mf = np.maximum(sm(30.5, 32., y - .10 * x + (n1 - .5) * 1.2), sm(23.6, 24.4, -x + (n1 - .5) * .5) * sm(-9.6, -8.8, y + .03 * x)) * sm(2.4, 3.4, rd)
        else:
            vill = np.minimum(rd, np.hypot(x - 2, y - 2) * .8); mf = sm(34, 38, vill + (n1 - .5) * 6)
        for hx, hy, r, _ in s.L["hill"][:1]: mf = mf * sm(.62 * r, .74 * r, np.hypot((x - hx) * .8, y - hy) + (n1 - .5) * 2)
        kind, f, ang = s.crop(x, y); edge = np.minimum(f, 1 - f); w = 4.3 if s.style == "maket" else 14.; bnd = sm(.0, .30 / w * 1.3, edge - .012)
        K = np.zeros(x.shape + (3,))
        for k_, c in CROPS.items(): K[kind == k_] = lin(c if not burnt else dict(fallow="#2b231c", rye="#6d6248", stub="#5d533f").get(k_, "#4a4331"))
        row = .5 + .5 * np.sin((x * np.cos(ang) + y * np.sin(ang)) * TAU / (.42 if s.style == "maket" else 1.1)); K = K * (.80 + .22 * row[..., None]) * (.75 + .5 * n2[..., None])
        K = K * bnd[..., None] + G * .9 * (1 - bnd[..., None]); mf_ = mf[..., None]; C = C * (1 - mf_) + K * mf_
        # овраг: обнажённый суглинок
        gx = np.gradient(z, axis=0) if z.ndim == 2 else None
        dr, _ = pdist(x, y, s.L["ravine"]); wR = 3.6 if s.style == "maket" else 7.; dr = dr + (fbm(x * .35, y * .35, 3, 31) - .5) * 3.2; mv = (1 - sm(.55 * wR, .98 * wR, dr)); st = sm(.10 * wR, .42 * wR, dr) * (1 - sm(.80 * wR, 1.02 * wR, dr))
        loam = lin("#b98a54") * (.7 + .6 * n2[..., None]); dark = lin("#2c2119"); t = sm(.70 * wR, .92 * wR, dr)[..., None]; R_ = loam * (1 - t) + dark * t
        C = C * (1 - (mv * np.clip(st * 1.5, 0, 1))[..., None]) + R_ * (mv * np.clip(st * 1.5, 0, 1))[..., None]
        if burnt:
            ash = 1 - sm(4.5, 8.5, np.hypot(x * .72, y) + (n1 - .5) * 5); C = C * (1 - ash[..., None] * .85) + (lin("#4d4844") * (.35 + 1.0 * n2[..., None])) * ash[..., None] * .85
            for hx, hy, _, _ in s.L["houses"]: ash = 1 - sm(3, 7, np.hypot(x - hx, y - hy) + (n1 - .5) * 5); C = C * (1 - ash[..., None] * .85) + (lin("#403b37") * (.4 + .9 * n2[..., None])) * ash[..., None] * .85
            for tr in s.trenches(): d, _ = pdist(x, y, tr); q = 1 - sm(1.1, 2.1, d + (n2 - .5) * .8); C = C * (1 - q[..., None]) + lin("#2c2119") * (.6 + .8 * n3[..., None]) * q[..., None]
            for cx, cy, r in s.craters(): q = 1 - sm(.9, 1.9, np.hypot(x - cx, y - cy) / r + (n2 - .5) * .6); C = C * (1 - q[..., None]) + lin("#1d1712") * (.6 + .8 * n3[..., None]) * q[..., None]
        s.m = dict(dirt=mdirt, field=mf, beds=mb_, kind=kind, f=f, bnd=bnd, ravine=mv, road=rd, ang=ang)
        return z, np.clip(C, 0, 1)


def ground_mat():
    t = NT("ground"); p = t.pos(); c = t.at("Col", "Color"); g = t.noise(p, 7, 8, .68); g2 = t.noise(p, 42, 4, .6)
    c = t.mix(t.ma("MULTIPLY", g, .75), c, t.mix(1., c, "#6b6257", "MULTIPLY")); c = t.hsv(c, .5, 1.05, t.ma("MULTIPLY_ADD", g2, .7, .72))
    return t.out(t.pb(c, .96, t.bump(t.ma("ADD", g, t.ma("MULTIPLY", g2, .35)), .7, .06), spec=.12))


def build(style, state="live", cam=None, dq=1.0, wooden=False):
    """q — множитель плотности растительности"""
    make_mats(state, wooden); W = World(style, state); GM = ground_mat(); burnt = state == "burnt"; H = lambda x, y: float(W.height(np.array([float(x)]), np.array([float(y)]))[0])
    # ---------------------------------------------------------------- земля
    if style == "maket":
        x0, x1, y0, y1 = W.L["slab"]; X, Y = np.meshgrid(np.arange(x0, x1 + .01, .15), np.arange(y0, y1 + .01, .15), indexing="ij")
    else:
        cx, cy = cam[0], cam[1]; ang = np.linspace(math.radians(-25 - 34), math.radians(-25 + 34), 820); rr = np.geomspace(17, 3200, 900); A, Q = np.meshgrid(ang, rr, indexing="ij"); X = cx + Q * np.sin(A); Y = cy + Q * np.cos(A)
    Z, C = W.ground(X, Y); mb = MB(); mb.grid(np.stack([X, Y, Z], -1), 0, col=C.reshape(-1, 3), flip=style == "natura" or True); g = mb.build("ground", [GM])
    # ---------------------------------------------------------------- постройки
    B = MB(); at = lambda x, y, rz=0, sc=1., dz=0.: place(x, y, H(x, y) + dz, rz, sc)
    if not burnt:
        izba(B, at(0, 0, .03), seed=2, dens=105); barn(B, at(-7.5, 14.5, .06), seed=5, dens=70); stack(B, at(7.2, 14.8), 2.1, 3.7, 95); well(B, at(-9.6, -5.6, .25))
    else:
        stove(B, at(-1.9, .4, .1)); r = np.random.default_rng(3)
        for i in range(30):   # обгорелые брёвна
            a = r.choice([0, math.pi / 2]) + r.normal(0, .35); l = r.uniform(1.0, 4.4); cx, cy = r.uniform(-5.4, 5.4), r.uniform(-2.7, 2.7); z = H(cx, cy) + .12 + r.random() * .22; d = np.array([math.cos(a), math.sin(a), r.normal(0, .07)]) * l / 2; B.cyl(np.array([cx, cy, z]) - d, np.array([cx, cy, z]) + d, .12, r.uniform(.05, .11), 9, mi["char"], M=None, seg=4, wob=.02)
        for i in range(4):
            for sx, sy, ex, ey in ((-5.9, -2.7, 5.2 - i * 1.6, -2.7), (-5.75, -2.7, -5.75, 2.6 - i * .9), (5.75, -2.7, 5.75, 1.4 - i * 1.0)): B.cyl((sx, sy, H(sx, sy) + .34 + i * .222), (ex, ey, H(ex, ey) + .34 + i * .222 + r.normal(0, .02)), .12, .07, 9, mi["char"], M=None, seg=5, wob=.012)
        for x, y in ((-5.75, -2.7), (5.75, -2.7), (5.75, 2.7)): B.cyl((x, y, 0), (x + .1, y, 1.5 + r.random()), .11, .05, 8, mi["char"])
        well(B, at(-9.6, -5.6, .25), broken=True)
        for x, y in ((-7.5, 14.5),):
            for i in range(14): a = r.random() * 3.1; l = r.uniform(1, 3.5); cx, cy = x + r.uniform(-3.5, 3.5), y + r.uniform(-2, 2); z = H(cx, cy) + .12; d = np.array([math.cos(a), math.sin(a), r.normal(0, .1)]) * l / 2; B.cyl(np.array([cx, cy, z]) - d, np.array([cx, cy, z]) + d, .11, .06, 8, mi["char"])
    var = [dict(L=10.5, W=5.2, white=True, paint="ochre", shut="blue"), dict(L=9.6, W=5.0, white=False, paint="cream", shut="ochre", wall2="grey"), dict(L=11, W=5.2, white=True, paint="green", shut=None, wall2="grey"), dict(L=9, W=4.9, white=False, paint="blue", shut="cream")]
    for i, (hx, hy, rz, k) in enumerate(W.L["houses"]):
        near = i < 4; hh = at(hx, hy, rz)
        if burnt: stove(B, at(hx, hy, rz)) if i != 1 else None; continue
        izba(B, hh, **var[k], seed=20 + i, dens=(58 if near else 34) if style == "natura" else 80, detail=2 if style == "maket" else 1, win=(-3.6, -1.9, -.2) if k in (1, 3) else (-4, -2.2, -.4), porch=near, side_win=True)
        bx, by = hx + 7.5 * math.sin(rz + math.pi) * -1 - 5 * math.cos(rz), hy + 7.5 * math.cos(rz)
        bx, by = hx - math.sin(rz) * 7.6 - math.cos(rz) * 3, hy + math.cos(rz) * 7.6 - math.sin(rz) * 3
        if style == "natura" or i != 3: barn(B, at(bx, by, rz + .1), L=6.5, W=4.4, seed=40 + i, dens=(42 if near else 26) if style == "natura" else 60)
    cx, cy, cs, cr = W.L["church"]; church(B, at(cx, cy, cr, cs, -.15), ruined=burnt)
    if not burnt:
        for mx, my, ms, mf, ma_ in W.L["mills"]: mill(B, at(mx, my, 0, ms), ma_, mf)
        if W.L["manor"]: x, y, s_, rz = W.L["manor"]; manor(B, at(x, y, rz, s_))
        cart(B, at(14.3, 1.6, 1.78)); hv = horse(); add_sdf(B, hv, at(14.0, 4.75, 1.72)); r = np.random.default_rng(8)
        # лошадь с жеребёнком на выгоне, придорожный крест
        gz = horse("#8a5a34", graze=True); add_sdf(B, gz, at(18.6, -9.6, 2.7)); add_sdf(B, horse("#7a4c2c", graze=True), at(20.9, -11.3, 1.9), sc=.62); add_sdf(B, horse("#b9a58a", graze=True), at(9.2, -14.0, .5) if style == "maket" else at(24, -8, .5))
        K = at(-19.5, -9.6 if style == "maket" else -9.2, .2); B.box((0, 0, 1.25), (.15, .13, 2.5), mi["grey"], M=K); B.box((0, 0, 1.75), (1.0, .1, .13), mi["grey"], M=K); B.box((0, 0, 1.1), (.6, .1, .1), mi["grey"], rot=(0, .3, 0), M=K)
        for sg in (-1, 1): B.box((sg * .30, 0, 2.42), (.78, .5, .05), mi["grey"], rot=(0, sg * .62, 0), M=K)
        # дуга
        A = at(14.05, 4.25, 1.72); q = np.linspace(0, math.pi, 13); B.tube(np.stack([np.full(13, .72), .36 * np.cos(q), 1.05 + 1.05 * np.sin(q)], 1), .035, 6, mi["ochre"], M=A)
        P = [("yoke", "woman", -5.9, -6.0, .5, dict(c1="#2f3a5e", c3="#b8342a")), ("scythe", "man", 7.6, -5.4, -.5, dict(c2="#a8392b", c3="#2f3a5e")), ("stand", "man", 15.7, 1.0, 1.2, dict(c2="#d9d0ba")), ("stand", "woman", 5.9, -4.4, .9, dict(c1="#7d2a2a", c3="#e2b33c")), ("hug", "woman", 19.2, 11.4, -1.0, dict(c1="#3b5a45", c3="#e9e2d2"))]
        for ps, kd, x, y, rz, kw in P: add_sdf(B, person(kd, pose=ps, **kw), at(x, y, rz))
        for ps, kd, x, y, rz, kw in (("stand", "woman", 13.4, 19.6, .3, dict(c1="#5a2f4a", c3="#f0e8da")), ("stand", "woman", 12.4, 21.0, .5, dict(c1="#2f3a5e", c3="#c9402f")), ("scythe", "man", 5.0, 12.0, 1.0, dict(c2="#e6dcc6", c3="#a83228")), ("stand", "man", 10.9, 26.6, 2.6, dict(c2="#3f5a78", c3="#d9c9a0")), ("hug", "woman", 18.0, 26.0, -1.2, dict(c1="#7d2a2a", c3="#e9e2d2"))): add_sdf(B, person(kd, pose=ps, **kw), at(x, y, rz))
        for x, y, rz, kd in ((.3, -6.3, .4, "woman"), (1.3, -6.9, -.6, "man"), (-2.0, -6.2, 1.2, "woman")): add_sdf(B, person(kd, pose="stand", c1="#8a5a3a" if kd == "woman" else "#4b4a55", c3="#d9803a", c2="#e6dcc6", res=.02), at(x, y, rz), sc=.62)
        Y = at(-5.9, -6.0, .5); q = np.linspace(-1, 1, 11); B.tube(np.stack([q * .78, np.full(11, .04), 1.50 - .10 * q * q], 1), .024, 6, mi["wood"], M=Y)
        for sg in (-1, 1): B.cyl((sg * .76, .04, 1.40), (sg * .76, .04, .84), .008, .008, 4, mi["iron"], M=Y); bucket(B, Y @ place(sg * .76, .04, .38), .95)
        S = at(7.6, -5.4, -.5); B.tube([(-.05, .28, 2.35), (-.19, -.1, 1.5), (-.28, -.42, .55)], .02, 6, mi["wood"], M=S); q = np.linspace(0, 1, 8); B.tube(np.stack([-.05 + .85 * q, .28 + .10 * q, 2.35 - .30 * q * q], 1), .03 * (1 - q * .8), 4, mi["iron"], M=S)
        gs = [goose(), goose(.2), goose(.08)]
        for i in range(9): x, y = 3.6 + r.normal(0, 1.5), -7.9 + r.normal(0, .8); add_sdf(B, gs[i % 3], at(x, y, r.normal(2.6, .5)), sc=r.uniform(.9, 1.1))
        hs = [hen(), hen("#e3dac6"), hen("#3a2c26")]
        for i in range(9): x, y = -1.2 + r.normal(0, 1.6), -4.7 + r.normal(0, .45); add_sdf(B, hs[i % 3], at(x, y, r.random() * 6))
        # бельё, колоды-ульи, горшки
        for (ax, ay), (bx, by) in (((-12.8, 4.3), (-7.6, 5.4)),):
            za, zb = H(ax, ay) + 2.0, H(bx, by) + 2.0
            for px, py in ((ax, ay), (bx, by)): B.cyl((px, py, H(px, py)), (px, py, H(px, py) + 2.1), .05, .04, 7, mi["grey"])
            t = np.linspace(0, 1, 12); B.tube(np.stack([ax + (bx - ax) * t, ay + (by - ay) * t, za + (zb - za) * t - .18 * np.sin(math.pi * t)], 1), .01, 4, mi["grey"])
            for k, (t0, w_, col, hh) in enumerate(((.05, .20, "#f2ede2", 1.15), (.28, .13, "#b7372c", .8), (.44, .22, "#efe8da", 1.25), (.70, .11, "#35507f", .85), (.84, .12, "#f0eadc", .7))):
                u, v = np.meshgrid(np.linspace(t0, t0 + w_, 12), np.linspace(0, 1, 10), indexing="ij"); wv = .10 * np.sin(u * 40 + k) * v
                B.grid(np.stack([ax + (bx - ax) * u - .2 * wv, ay + (by - ay) * u + wv, za + (zb - za) * u - .18 * np.sin(math.pi * u) - v * hh], -1), mi["painted"], col=col)
        for i, (x, y) in enumerate(((-16.5, 8.2), (-14.6, 9.4), (-17.6, 10.6), (-13.6, 7.4))): B.cyl((x, y, H(x, y)), (x, y, H(x, y) + .95), .27, .25, 12, mi["wood"], mi["end"]); B.lathe([(.44, .92), (.02, 1.42)], 12, mi["thatch"], M=at(x, y)); B.box((x + .02, y - .27, H(x, y) + .55), (.12, .03, .05), mi["dark"])
    else:
        r = np.random.default_rng(8)
        # свежие могилы у дороги
        for i in range(11):
            x, y = 4.2 + (i % 6) * 1.35 + r.normal(0, .06) + (i // 6) * .4, -5.0 - (i // 6) * 2.25 + r.normal(0, .08); sc = .55 if i in (1, 4, 5, 8) else 1.; z = H(x, y); u, v = np.meshgrid(np.linspace(-1, 1, 13), np.linspace(-1, 1, 17), indexing="ij"); hh = np.clip(1 - np.maximum(np.abs(u), np.abs(v)) ** 2.4, 0, 1) ** .7
            B.grid(np.stack([x + u * .42 * sc, y + v * .95 * sc, z - .03 + hh * .36 * sc + (fbm(u * 3 + i, v * 5, 3, i) - .5) * .09 * (hh > .1)], -1), mi["painted"], col="#33271d", flip=True)
            h = 1.25 * (sc ** .5); B.box((x, y + 1.0 * sc, z + h / 2), (.08, .06, h), mi["wood"], rot=(0, r.normal(0, .05), 0)); B.box((x, y + 1.0 * sc, z + h * .72), (.52 * sc ** .5, .05, .08), mi["wood"], rot=(0, r.normal(0, .06), 0))
        add_sdf(B, person("woman", pose="hug", c1="#2a2a30", c2="#5b5650", c3="#1f1f23"), at(2.4, -4.4, 1.15)); add_sdf(B, person("woman", pose="stand", c1="#3a332c", c2="#6d6458", c3="#8a8276", res=.02), at(1.75, -4.9, 1.0), sc=.64); add_sdf(B, person("woman", pose="hug", c1="#33313a", c2="#4d4a48", c3="#cfc7b8"), at(9.4, -3.4, -.6))
        tank(B, at(18.2, -8.4, 2.75, 1.22, -.10))
        for i in range(24): x, y = r.normal(17, 3), r.normal(-9, 2.); B.cyl((x, y, H(x, y) + .03), (x + .14, y + r.normal(0, .1), H(x, y) + .04), .028, .025, 7, mi["copper"]) if y > -16 and x < 28.5 else None
        # люлька и чугунок на пепелище
        Q = at(.9, -.9, .5, 1., .1); B.box((0, 0, .22), (.95, .5, .05), mi["char"], M=Q)
        for sg in (-1, 1): B.box((0, sg * .26, .38), (.95, .04, .3), mi["char"], M=Q, rot=(sg * -.2, 0, 0)); q = np.linspace(-.8, .8, 9); B.tube(np.stack([np.full(9, sg * .4), .42 * np.sin(q), .36 - .36 * np.cos(q)], 1), .03, 6, mi["char"], M=Q); B.box((sg * .47, 0, .42), (.04, .5, .42), mi["char"], M=Q)
    # ---------------------------------------------------------------- плетни
    fp = [[(-6.1, -3.5), (-12.6, -4.2), (-21.2, -4.6), (-21.6, 3.4), (-20.6, 12.5), (-12.2, 14.2)], [(-12.6, -4.2), (-12.4, 3.0)], [(6.2, -3.1), (9.3, -2.9)], [(10.9, 1.0), (11.2, 9.0), (9.6, 18.4), (3.0, 19.8), (-3.0, 18.6)]]
    for i, (hx, hy, rz, k) in enumerate(W.L["houses"][: (4 if style == "maket" else 6)]):
        c, s_ = math.cos(rz), math.sin(rz); T = lambda a, b: (hx + a * c - b * s_, hy + a * s_ + b * c); fp.append([T(-5.6, -2.9), T(-9.6, -3.0), T(-9.8, 9.5)]); fp.append([T(5.6, -2.6), T(8.2, -2.6), T(8.4, 9.0)])
    P = []; Rr = []; S = []; tops = []; r = np.random.default_rng(12)
    for path in fp:
        for (ax, ay), (bx, by) in zip(path[:-1], path[1:]):
            l = math.hypot(bx - ax, by - ay); n = max(int(round(l / 1.96)), 1); a = math.atan2(by - ay, bx - ax)
            for i in range(n):
                if burnt and r.random() < .45: continue
                x, y = ax + (bx - ax) * i / n, ay + (by - ay) * i / n; xe, ye = ax + (bx - ax) * (i + 1) / n, ay + (by - ay) * (i + 1) / n; z = H(x, y); ze = H(xe, ye); P.append((x, y, z)); Rr.append((r.normal(0, .03 if not burnt else .22), -math.atan2(ze - z, l / n), a)); S.append((l / n / 1.98, 1, r.uniform(.94, 1.06) if not burnt else r.uniform(.4, .95))); tops.append((x + .24 * math.cos(a), y + .24 * math.sin(a), z))
    scatter("wattle", P, Rr, S, [wattle(i).build("w", slots()) for i in range(5)], r.integers(0, 5, len(P)))
    if not burnt:
        for k, i in enumerate((0, 2, 3, 6, 8, 23, 25)):
            if i < len(tops): x, y, z = tops[i]; pot(B, np.array(place(x, y, z + 1.42)) @ np.diag([1, 1, -1, 1]) @ place(0, 0, -.24), 1.15, k)
    B.build("buildings", slots())
    # ---------------------------------------------------------------- солома
    if STRAW["p"]:
        P = np.concatenate(STRAW["p"]); print("straw", len(P), flush=True); scatter("straw", P, np.concatenate(STRAW["r"]), np.concatenate(STRAW["s"]), [straw_mesh(seed=i).build("s", [MAT["straw"]]) for i in range(6)], R.integers(0, 6, len(P)))
    # ---------------------------------------------------------------- деревья
    r = np.random.default_rng(31); TR = {}

    def T(kind, seed, x, y, sc=1., rz=None): TR.setdefault((kind, seed), []).append((x, y, H(x, y) - .05, sc, r.random() * TAU if rz is None else rz))
    T("oak", 2, -11.5 if style == "maket" else -15.5, 25.5 if style == "maket" else 19.5, 1.15, .4)
    for i, (x, y) in enumerate(((-15.5, 5.6), (-18.6, 7.4), (-10.6, 8.2), (-14.8, 12.4), (-18.9, 3.2 + 8.6), (-9.8, 10.8 + .4))): T("apple", 1 + i % 3, x, y, r.uniform(1.15, 1.45))
    for i, (hx, hy, rz, k) in enumerate(W.L["houses"]):
        for j in range(3): a = rz + math.pi / 2 + r.uniform(-.9, .9); q = r.uniform(9, 13); T("apple", 1 + (i + j) % 3, hx + q * math.cos(a), hy + q * math.sin(a), r.uniform(1.1, 1.5)) if style == "natura" or (W.L["slab"][0] + 2 < hx + q * math.cos(a) < W.L["slab"][1] - 2 and hy + q * math.sin(a) < 47) else None
    for x, y, sc in (((25.6, -5.5, .95), (25.8, 19.0, 1.0), (8.4, 33, 1.0), (-26.2, 24, 1.0), (24.5, 35, 1.1), (-22.4, -6.6, .9)) if style == "maket" else ((28.5, 1.0, 1.1), (19.8, 18.8, 1.2), (3.5, 39, 1.2), (-14, 57, 1.4), (-37, 40, 1.6), (-42, 46, 1.4), (-33, 46, 1.5), (-4, 74, 1.5), (14, 78, 1.4), (30, 42, 1.4))): T("willow", 3 if x > 0 else 4, x, y, sc)
    cx, cy = W.L["church"][:2]; cs = W.L["church"][2]
    for a in ((.4, 2.6, 4.9) if style == "maket" else (.3, 1.4, 2.5, 3.6, 4.4, 5.4)): T("birch", 5, cx + 15 * cs * math.cos(a) - 4 * cs, cy + 12 * cs * math.sin(a), .8 * cs ** .5)
    if style == "natura":
        for i in range(26): a = r.random() * TAU; T("oak", 6, -62 + 34 * math.cos(a) * r.uniform(.8, 1.3), 204 + 22 * math.sin(a) + 8, r.uniform(1.3, 2.0))
        n = 0
        while n < 900:   # дальние рощи и лес на гребнях
            d = r.uniform(150, 1500); a = math.radians(-25 + r.uniform(-32, 32)); x, y = 16 + d * math.sin(a), -30 + d * math.cos(a)
            if float(fbm(np.array([x * .006]), np.array([y * .006]), 3, 61)[0]) > .60 - .06 * sm(500, 1400, d): T("oak", 6 if r.random() < .6 else 2, x, y, r.uniform(1.2, 2.1)); n += 1
    lm = dict(apple="leaf", oak="leafoak", willow="leafwil", birch="leaf")
    for (kind, seed), L in TR.items():
        if burnt and kind == "apple": L = L[:7]
        w, l, tips = tree(kind, seed, bare=burnt); A = np.array(L); rot = np.c_[np.zeros((len(A), 2)), A[:, 4]]
        scatter(f"tw_{kind}{seed}", A[:, :3], rot, A[:, 3], [w.build("tw", [MAT["char" if burnt else "bark"]])], np.zeros(len(A), int))
        if l is not None: scatter(f"tl_{kind}{seed}", A[:, :3], rot, A[:, 3], [l.build("tl", [MAT[lm[kind]]])], np.zeros(len(A), int))
        if kind == "apple" and not burnt: scatter(f"ta_{seed}", A[:, :3], rot, A[:, 3], [apples(tips, seed, 130).build("ta", [MAT["painted"]])], np.zeros(len(A), int))
    # ---------------------------------------------------------------- травы
    r = np.random.default_rng(77)

    def pts(n, x0, x1, y0, y1): return r.uniform(x0, x1, n), r.uniform(y0, y1, n)
    foot = [(0, 0, .03, 6.6, 3.6)] + [(hx, hy, rz, 6.2, 3.5) for hx, hy, rz, _ in W.L["houses"]] + [(-7.5, 14.5, .06, 4.6, 3.1)]

    def free(x, y):
        ok = np.ones(len(x), bool)
        for hx, hy, rz, a, b in foot: dx, dy = x - hx, y - hy; u = dx * math.cos(rz) + dy * math.sin(rz); v = -dx * math.sin(rz) + dy * math.cos(rz); ok &= ~((np.abs(u) < a) & (np.abs(v) < b))
        return ok & (np.hypot(x - 7.2, y - 14.8) > 2.0)
    if style == "maket": x0, x1, y0, y1 = W.L["slab"]; n = int((x1 - x0) * (y1 - y0) * 560 * dq); x, y = pts(n, x0 + .08, x1 - .08, y0 + .08, y1 - .08); dn = np.ones(n)
    else:
        n = int(2600000 * dq); u = r.random(n); d = 20 * (190 / 20) ** u; a = np.radians(-25 + r.uniform(-31, 31, n)); x, y = cam[0] + d * np.sin(a), cam[1] + d * np.cos(a); dn = np.ones(n)
    z, C = W.ground(x, y); m = W.m; dn = dn * (1 - np.clip(m["dirt"] * 1.25, 0, 1)) * (1 - m["beds"]) * (1 - m["ravine"] * .8) * free(x, y); gf = dn * np.where(m["field"] > .5, np.where(m["bnd"] < .6, .9, 0), 1.); patch = fbm(x * .5, y * .5, 3, 88)
    if burnt: gf = gf * .42 * sm(.30, .85, patch) * (z - W.height(x, y) < 1); gf = gf * np.prod([sm(.8, 1.7, np.hypot(x - a, y - b) / c) for a, b, c in W.craters()], axis=0) * np.prod([sm(.9, 1.8, pdist(x, y, t)[0]) for t in W.trenches()], axis=0)
    k = r.random(n) < gf * (.45 + .75 * patch); sc = (.65 + .9 * patch[k]) * r.uniform(.75, 1.3, k.sum())
    if style == "natura": sc = sc * (1 + .010 * np.hypot(x[k] - cam[0], y[k] - cam[1]))
    nearf = np.zeros(k.sum())
    vs = [tuft(26, .24, .10, .0058, .55, i) for i in range(4)] + [tuft(16, .42, .09, .0055, .45, 9)]; dr = [tuft(20, .27, .09, .0055, .6, 20 + i) for i in range(2)]
    ob = [v.build("g", [MAT["dry" if burnt else "grass"]]) for v in vs] + [v.build("g", [MAT["dry"]]) for v in dr]; idx = np.where(r.random(k.sum()) < .78 - .4 * (patch[k] < .42), r.integers(0, 5, k.sum()), r.integers(5, 7, k.sum()))
    print("grass", k.sum(), flush=True); scatter("grass", np.c_[x[k], y[k], z[k]], np.c_[r.normal(0, .12, (k.sum(), 2)), r.random(k.sum()) * TAU], sc, ob, idx)
    if not burnt:   # полевые цветы
        f = r.random(n) < gf * .0065 * (fbm(x * .3, y * .3, 3, 99) > .5); kinds = [flower(kk, i) for i, kk in enumerate(("daisy", "daisy", "corn", "poppy", "tansy"))]
        scatter("flw", np.c_[x[f], y[f], z[f]], np.c_[np.zeros((f.sum(), 2)), r.random(f.sum()) * TAU], r.uniform(.8, 1.35, f.sum()), [v.build("f", [MAT["vleaf"]]) for v in kinds], r.integers(0, 5, f.sum()))
        # подсолнухи, мальвы, капуста, тыквы
        sx = []; [sx.append((-7.2 - i * .62 + r.normal(0, .12), -4.75 - .012 * i + r.normal(0, .16))) for i in range(21)]; [sx.append((11.8 + r.normal(0, .2), 2.2 + i * .8)) for i in range(7)]; sx = np.array(sx)
        scatter("sun", np.c_[sx, W.height(sx[:, 0], sx[:, 1])], np.c_[np.zeros((len(sx), 2)), r.normal(.35, .3, len(sx))], r.uniform(.85, 1.2, len(sx)), [flower("sun", i).build("f", [MAT["vleaf"]]) for i in range(5)], r.integers(0, 5, len(sx)))
        sx = np.array([(-5.7 + i * .21 + r.normal(0, .06), -3.35 + r.normal(0, .13)) for i in range(5)] + [(-3.55 + r.normal(0, .12), -3.35) for i in range(3)] + [(-1.65 + r.normal(0, .12), -3.35) for i in range(3)] + [(.45 + i * .16, -3.4 + r.normal(0, .1)) for i in range(6)] + [(4.2 + i * .25, -3.3 + r.normal(0, .1)) for i in range(7)])
        scatter("mal", np.c_[sx, W.height(sx[:, 0], sx[:, 1])], np.c_[np.zeros((len(sx), 2)), r.normal(.1, .3, len(sx))], r.uniform(.65, 1.0, len(sx)), [flower("mallow", i).build("f", [MAT["vleaf"]]) for i in range(8)], r.integers(0, 8, len(sx)))
        x0, x1, y0, y1 = W.beds; cb = [(x0 + .5 + i * .95, y0 + .45 + j * .55) for i in range(8) for j in range(11)]; cb = np.array(cb) + r.normal(0, .05, (len(cb), 2)); pk = (cb[:, 0] > x1 - 2.1) & (r.random(len(cb)) < .75); ck = ~pk & (r.random(len(cb)) < .93)
        zc = W.ground(cb[:, 0], cb[:, 1])[0]; scatter("cab", np.c_[cb, zc][ck], np.c_[np.zeros((ck.sum(), 2)), r.random(ck.sum()) * TAU], r.uniform(.85, 1.3, ck.sum()), [flower("cabbage", i).build("f", [MAT["vleaf"]]) for i in range(3)], r.integers(0, 3, ck.sum())); scatter("pum", np.c_[cb, zc][pk], np.c_[np.zeros((pk.sum(), 2)), r.random(pk.sum()) * TAU], r.uniform(.8, 1.4, pk.sum()), [flower("pumpkin", i).build("f", [MAT["vleaf"]]) for i in range(3)], r.integers(0, 3, pk.sum()))
    # ---------------------------------------------------------------- хлеба на полосах
    if style == "maket": n2 = int(3000 * 250 * dq); xs, ys = pts(n2, W.L["slab"][0] + .1, W.L["slab"][1] - .1, W.L["slab"][2] + .1, W.L["slab"][3] - .1); big = np.ones(n2)
    else: n2 = int(1500000 * dq); u = r.random(n2); d = 48 * (420 / 48) ** u; a = np.radians(-25 + r.uniform(-30, 30, n2)); xs, ys = cam[0] + d * np.sin(a), cam[1] + d * np.cos(a); big = 1 + d / 130
    zs, _ = W.ground(xs, ys); m = W.m; fld = (m["field"] > .6) & (m["bnd"] > .85) & (m["ravine"] < .2) & free(xs, ys) & (m["road"] > 2.6); kd = m["kind"]
    if not burnt:
        for nm, mt, vv, pr in (("rye", "rye", [cereal(13, 1.05 if style == "maket" else 1.35, i) for i in range(4)], 1.), ("oat", "oat", [cereal(12, .8, 10 + i, .14) for i in range(3)], .9), ("hemp", "hemp", [tuft(16, 1.35, .16, .022, .25, 40 + i) for i in range(3)], .55), ("potato", "hemp", [tuft(14, .42, .16, .03, .7, 50 + i) for i in range(3)], .5), ("clover", "grass", [tuft(20, .3, .14, .014, .6, 60 + i) for i in range(2)], .8)):
            k = fld & (kd == nm) & (r.random(n2) < pr); c = int(k.sum())
            if c: scatter("c_" + nm, np.c_[xs[k], ys[k], zs[k]], np.c_[r.normal(0, .07, (c, 2)) + [.05, .03], r.random(c) * TAU], r.uniform(.85, 1.15, c)[:, None] * np.c_[big[k], big[k], np.ones(c)], [v.build("c", [MAT[mt]]) for v in vv], r.integers(0, len(vv), c))
            print(nm, c, flush=True)
        k = fld & (kd == "buck") & (r.random(n2) < .8); c = int(k.sum()); bw = MB(); q_ = np.random.default_rng(4)
        for i in range(26): p = q_.normal(0, .13, 3) * [1, 1, .25] + [0, 0, .42 + q_.random() * .12]; bw.add([p - [.02, 0, 0], p - [0, .02, 0], p + [.02, 0, .004], p + [0, .02, 0]], [[0, 1, 2, 3]], 0, col=["#f3dcd2", "#fbf1ea", "#d99a8c", "#8a5a3c"][q_.integers(4)])
        for i in range(12): p = q_.normal(0, .10, 3) * [1, 1, 0]; bw.add([p, p + [.05, .01, .25], p + [.0, .03, .45], p + [-.05, .01, .25]], [[0, 1, 2, 3]], 0, col="#7f9448")
        if c: scatter("c_buck", np.c_[xs[k], ys[k], zs[k]], np.c_[np.zeros((c, 2)), r.random(c) * TAU], r.uniform(.8, 1.2, c) * big[k], [bw.build("c", [MAT["vleaf"]])], np.zeros(c, int))
        # суслоны на жнивье: рядами вдоль полосы
        if style == "maket": gx, gy = np.meshgrid(np.arange(-42, 28.5, 2.05), np.arange(-14, 51, 2.5), indexing="ij")
        else: gx, gy = np.meshgrid(np.arange(-190, 120, 5.2), np.arange(40, 330, 6.4), indexing="ij")
        gx = gx.ravel() + r.normal(0, .25, gx.size); gy = gy.ravel() + r.normal(0, .25, gy.size); gz, _ = W.ground(gx, gy); m = W.m; k = (m["field"] > .8) & (m["kind"] == "stub") & (np.abs(m["f"] - .5) < .3) & (m["road"] > 3) & free(gx, gy); c = int(k.sum()); print("suslon", c, flush=True)
        if c: scatter("sus", np.c_[gx[k], gy[k], gz[k]], np.c_[np.zeros((c, 2)), r.random(c) * TAU], r.uniform(.9, 1.1, c) * (.95 if style == "maket" else 1.1), [suslon(i).build("s", [MAT["rye"]]) for i in range(3)], r.integers(0, 3, c))
        A = np.array(place(14.3, 1.6, H(14.3, 1.6), 1.78)); sp = [(A @ np.array([-1.1 + .42 * i, -.32 + .32 * j, .85 + .30 * l, 1]))[:3] for l in range(3) for i in range(6) for j in range(3)]; c = len(sp); scatter("load", sp, np.c_[r.normal(0, .1, c), np.full(c, math.pi / 2) + r.normal(0, .15, c), r.normal(1.78 + math.pi / 2 * 0, .25, c)], r.uniform(.8, 1., c), [sheaf(i).build("s", [MAT["rye"]]) for i in range(3)], r.integers(0, 3, c))
    if style == "maket": slab(W, GM, burnt)
    return W


# ================================================================== СРЕЗ ЗЕМЛИ
def slab(W, GM, burnt=False, bottom=-7.0):
    x0, x1, y0, y1 = W.L["slab"]; mb = MB(); r = np.random.default_rng(5); deep = 5.6

    def strata(u, d, k):
        n = fbm(u * .55 + 30 * k, d * .9, 4, 3); n2 = fbm(u * 2.6 + 9 * k, d * 3.2, 4, 6); fine = fbm(u * 9, d * 14 + k, 3, 8)
        b1 = 1.75 + (n - .5) * .7 + (n2 - .5) * .18; b2 = b1 + .75 + (n2 - .5) * .5; b3 = 4.75 + (fbm(u * .3 + 5 * k, d * 0, 3, 12) - .5) * .9
        cz = lin("#2a201a"); tr = lin("#573c26"); lo = lin("#b9844a"); lo2 = lin("#cf9f63"); ch = lin("#ece7da")
        C = np.broadcast_to(cz, u.shape + (3,)) * (.75 + .7 * fine[..., None]); t = sm(-.08, .10, d - b1)[..., None]; C = C * (1 - t) + tr * (.8 + .5 * fine[..., None]) * t; t = sm(-.12, .12, d - b2)[..., None]
        lam = .5 + .5 * np.sin(d * 34 + n * 9); C = C * (1 - t) + (lo * (1 - lam[..., None] * .5) + lo2 * lam[..., None] * .5) * (.82 + .36 * fine[..., None]) * t
        t = sm(-.05, .05, d - b3)[..., None]; crk = sm(.46, .50, np.abs(fbm(u * 1.4 + k, d * 2.4, 3, 71) - .5) * 9 + .35); C = C * (1 - t) + ch * (.80 + .22 * fine[..., None]) * (.70 + .30 * crk[..., None]) * t
        # кротовины
        rr = np.random.default_rng(40 + k)
        for _ in range(26): a, q, w = rr.uniform(u.min(), u.max()), rr.uniform(1.8, 4.0), rr.uniform(.10, .24); e = 1 - sm(.7, 1.05, np.hypot((u - a) / (w * 1.9), (d - q) / w)); C = C * (1 - e[..., None]) + (cz * 1.2) * e[..., None]
        ash = np.exp(-((d - .52 - (n - .5) * .3) / .035) ** 2) * sm(.42, .55, fbm(u * .25, u * 0, 3, 90 + k)); C = C * (1 - ash[..., None] * .9) + lin("#8f8a84") * ash[..., None] * .9
        if burnt: a2 = np.exp(-((d - .10) / .07) ** 2); C = C * (1 - a2[..., None] * .85) + lin("#0b0a09") * a2[..., None] * .85; a3 = np.exp(-((d - .21) / .03) ** 2); C = C * (1 - a3[..., None] * .7) + lin("#7d3a22") * a3[..., None] * .7
        t = (1 - sm(.03, .10, d + (n2 - .5) * .08))[..., None]; C = C * (1 - t) + lin("#4a4a26" if not burnt else "#2a241d") * t
        return C
    for k, (ax, a0, a1, c, nx, ny) in enumerate((("x", x0, x1, y0, 0, -1), ("y", y0, y1, x1, 1, 0), ("x", x0, x1, y1, 0, 1), ("y", y0, y1, x0, -1, 0))):
        nu = int((a1 - a0) / (.055 if k < 2 else .4)); u = np.linspace(a0, a1, nu); xe = u if ax == "x" else np.full(nu, c); ye = np.full(nu, c) if ax == "x" else u; zt = W.ground(xe, ye)[0]; nd = 140 if k < 2 else 8; t = np.linspace(0, 1, nd)
        Zz = zt[:, None] + (bottom - zt[:, None]) * t[None]; D = zt[:, None] - Zz; U = np.broadcast_to(u[:, None], Zz.shape); C = strata(U.copy(), D, k); off = ((fbm(U * 1.6 + k * 7, D * 2.2, 4, 55) - .5) * .20 + (fbm(U * 7, D * 9, 3, 56) - .5) * .05) * sm(0, .15, D) + .03 * sm(0, .3, D)
        P = np.stack([np.broadcast_to(xe[:, None], Zz.shape) + nx * off, np.broadcast_to(ye[:, None], Zz.shape) + ny * off, Zz], -1); mb.grid(P, 0, col=C.reshape(-1, 3), flip=(k in (1, 2)) is False)
    mb.build("slab", [GM]); I = MB()

    def on(k, u, d):  # точка на срезе
        x, y = (u, y0) if k == 0 else (x1, u); return np.array([x, y, W.ground(np.array([float(x)]), np.array([float(y)]))[0][0] - d]), (0 if k == 0 else math.pi / 2)
    for _ in range(70):   # черепки, угольки, кости, камешки
        k = int(r.random() < .5); u = r.uniform(*((x0 + 1, x1 - 1) if k == 0 else (y0 + 1, y1 - 1))); p, a = on(k, u, r.uniform(.25, 1.6)); q = r.random(); col = "#b4562f" if q < .45 else ("#e0d6bd" if q < .7 else "#8c8478"); I.box(p, (r.uniform(.08, .24), .10, r.uniform(.03, .10)), mi["painted"], rot=(0, r.normal(0, .5), a), col=col)
    for _ in range(46):   # кремни в мелу
        k = int(r.random() < .5); u = r.uniform(*((x0 + 1, x1 - 1) if k == 0 else (y0 + 1, y1 - 1))); p, a = on(k, u, r.uniform(5.3, 6.6)); I.lathe([(0, -.05), (.10, -.03), (.12, .02), (.06, .06), (0, .06)], 9, mi["painted"], "#4c4a4a", M=np.array(place(*p, a, r.uniform(.6, 1.5))))
    for k, u, d, s_ in ((1, -9.5, .75, 1.7), (0, 14.5, .85, 1.5)):   # закопанные горшки
        p, a = on(k, u, d + .2); pot(I, np.array(place(*p, a, s_)), 1., 0)
    p, a = on(1, -4.0, .62); q = np.linspace(-.6, math.pi + .6, 15); I.tube(np.stack([.16 * np.cos(q), np.full(15, -.06), .17 * np.sin(q)], 1), .035, 6, mi["iron"], M=np.array(place(*p, a)))    # подкова
    for u in (-12.8, -12.5, -12.6, 2.5, 2.7): p, a = on(1, u, .58 + r.normal(0, .04)); I.cyl(p - np.array([.04, 0, 0]), p + np.array([.10, 0, 0]), .055, .055, 12, mi["copper"])
    p, a = on(1, 5.5, 1.0)   # лошадиный череп и кости
    I.lathe([(.0, -.30), (.06, -.28), (.10, -.1), (.15, .12), (.12, .25), (0, .28)], 12, mi["painted"], "#e2d8bf", M=np.array(place(*p, a)) @ np.array(Matrix.Rotation(1.3, 4, "Y")))
    for i in range(5): I.cyl(p + [0.05, .5 + i * .14, -.1 + .02 * i], p + [0.05, .62 + i * .14, .22], .022, .018, 6, mi["painted"], col="#e2d8bf")
    if burnt:
        for i in range(26): k = int(r.random() < .5); u = r.uniform(*((x0 + 1, x1 - 1) if k == 0 else (y0 + 1, y1 - 1))); p, a = on(k, u, r.uniform(.12, .32)); I.cyl(p, p + np.array([math.cos(a + .3) * .22, math.sin(a + .3) * .22, .05]), .035, .03, 8, mi["gold" if i % 2 else "iron"])
        p, a = on(1, -7.0, .28); q = np.linspace(0, math.pi / 2, 9); I.lathe([(.22 * math.cos(t), .20 * math.sin(t)) for t in q] , 18, mi["iron"], M=np.array(place(*p, a, 1.4)))
    I.build("finds", slots())
    # цоколь
    PL = MB(); m = 1.6; zc = bottom - 2.6; PL.box(((x0 + x1) / 2, (y0 + y1) / 2, zc + 1.35), (x1 - x0 + 2 * m, y1 - y0 + 2 * m, 2.7), 0); PL.box(((x0 + x1) / 2, (y0 + y1) / 2, zc - .45), (x1 - x0 + 2 * m + 1.8, y1 - y0 + 2 * m + 1.8, .95), 0); t = NT("walnut"); uv = t.tc(); g = t.noise(t.mp(uv, (.25, 3.2, 1)), 2.5, 7, .6, .6); t.out(t.pb(t.ramp(g, [(.3, "#1c100a"), (.55, "#3b2114"), (.8, "#5a3521")]), .28, t.bump(g, .1, .02), spec=.5)); po = PL.build("plinth", [t.m]); bv = po.modifiers.new("b", "BEVEL"); bv.width = .14; bv.segments = 3
    W.zfloor = zc - .92
    BR = MB(); px, py, pz = x1 - 11.5, y0 - m - .04, zc + 1.42; BR.box((px, py, pz), (15.5, .12, 1.75), 0); b = BR.build("plate", [MAT["gold"]]); bv = b.modifiers.new("b", "BEVEL"); bv.width = .05; bv.segments = 2
    f = bpy.data.fonts.load("/usr/share/fonts/truetype/liberation/LiberationSerif-Regular.ttf"); tx = bpy.data.curves.new("t", "FONT"); tx.body = "ДЕРЕВНЯ  N   ·   " + ("1943" if burnt else "1898"); tx.font = f; tx.size = 1.45; tx.align_x = "CENTER"; tx.align_y = "CENTER"; tx.extrude = .015; o = bpy.data.objects.new("t", tx); bpy.context.scene.collection.objects.link(o); o.location = (px, py - .07, pz - .03); o.rotation_euler = (math.pi / 2, 0, 0); tx.materials.append(MAT["dark"])
    return W

"""Материалы и предметы деревни."""
from lib import *

NAMES = ["wood", "grey", "end", "white", "dark", "clay", "brick", "soot", "blue", "cream", "ochre", "green", "glass",
         "painted", "thatch", "skirt", "iron", "plaster", "roofgreen", "gold", "bark", "char", "copper"]
mi = {n: i for i, n in enumerate(NAMES)}
MAT = {}


def _wood(name, c1, c2, c3, bump=.55, dark="#1c130c", grain=1.0):
    t = NT(name); uv = t.tc(); v = t.at("var")
    g = t.noise(t.mp(uv, (1.1 * grain, 13 * grain, 1)), 3, 6, .62, .5)
    col = t.ramp(g, [(.28, c1), (.52, c2), (.78, c3)])
    col = t.hsv(col, .5, t.ma("MULTIPLY_ADD", v, -.35, 1.12), t.ma("MULTIPLY_ADD", v, .55, .72))
    cr = t.ramp(t.noise(t.mp(uv, (.55, 34, 1)), 2.2, 3, .5), [(.33, 0.), (.42, 1.)])
    col = t.mix(cr, dark, col)
    h = t.ma("ADD", t.ma("MULTIPLY", g, .5), cr)
    return t.out(t.pb(col, .82, t.bump(h, bump, .012), spec=.25))


def _paint(name, c, under="#8a7a62", worn=.40):
    t = NT(name); uv = t.tc(); p = t.pos()
    k = t.ramp(t.noise(p, 9, 6, .7), [(worn - .05, 0.), (worn + .04, 1.)])
    g = t.noise(t.mp(uv, (1.5, 18, 1)), 3, 5, .6)
    base = t.mix(t.ma("MULTIPLY", g, .5), c, tuple(lin(c) * .55))
    col = t.mix(k, under, base)
    return t.out(t.pb(col, .55, t.bump(t.ma("ADD", t.ma("MULTIPLY", g, .5), k), .35, .006), spec=.35))


def _solid(name, c, rough=.7, noise=.25, scale=14, bump=.3, **kw):
    t = NT(name); p = t.pos(); g = t.noise(p, scale, 5, .6)
    col = t.mix(t.ma("MULTIPLY", g, noise * 2), c, tuple(lin(c) * .45))
    return t.out(t.pb(col, rough, t.bump(g, bump, .02), **kw))


def make_mats(state="live", wooden=False):
    M = MAT
    if state == "burnt":
        M["wood"] = _wood("wood", "#17120e", "#2a211b", "#4a3f36"); M["grey"] = _wood("grey", "#1d1916", "#332c27", "#5b524a")
    else:
        M["wood"] = _wood("wood", "#5a3b22", "#8f6238", "#b88a55"); M["grey"] = _wood("grey", "#574c3f", "#85786a", "#a99e8d")
    # торец бревна: кольца
    t = NT("end"); uv = t.tc(); r = t.n("ShaderNodeVectorMath", operation="LENGTH"); t.st(r.inputs[0], uv); ln = r.outputs["Value"]
    w = t.ma("SINE", t.ma("MULTIPLY", ln, 420)); w = t.ma("MULTIPLY_ADD", w, .25, .6)
    col = t.mix(w, "#5d4026", "#b98f5c") if state != "burnt" else t.mix(w, "#0d0b0a", "#2a2320")
    M["end"] = t.out(t.pb(col, .9))
    # побелка по брёвнам
    t = NT("white"); uv = t.tc(); p = t.pos(); g = t.noise(t.mp(uv, (1.1, 13, 1)), 3, 6, .62, .5)
    wd = t.ramp(g, [(.28, "#4b3726"), (.6, "#86694a"), (.8, "#a88860")])
    z = t.sep(p, 2); wear = t.ma("ADD", t.noise(p, 3.2, 7, .72), t.ma("MULTIPLY", t.ma("SUBTRACT", 1.1, z), .10))
    k = t.ramp(wear, [(.53, 1.), (.60, 0.)])
    wh = t.mix(t.noise(p, 1.3, 5, .6), "#efe8d8", "#cfc4ad")
    M["white"] = t.out(t.pb(t.mix(k, wd, wh), .9, t.bump(t.ma("ADD", t.ma("MULTIPLY", g, .35), k), .45, .01), spec=.15))
    M["dark"] = _solid("dark", "#120d09", .95, .1)
    M["clay"] = _solid("clay", "#a98c66", .95, .35, 6, .6); M["brick"] = _solid("brick", "#ddd3c0", .9, .3, 7, .5)
    M["soot"] = _solid("soot", "#1a1614", .95, .4)
    M["blue"] = _paint("blue", "#2f6f9e", worn=.38); M["cream"] = _paint("cream", "#f0e6cf", worn=.36)
    M["ochre"] = _paint("ochre", "#b0632c", worn=.40); M["green"] = _paint("green", "#3f7359", worn=.40)
    t = NT("glass"); M["glass"] = t.out(t.pb("#0b1318", .06, spec=.7))
    # раскраска по вершинам
    t = NT("painted"); c = t.at("Col", "Color"); p = t.pos(); g = t.noise(p, 26 if not wooden else 9, 4, .6)
    if wooden:
        gr = t.noise(t.mp(t.tc("Object"), (5, 5, 1.2)), 16, 5, .65, .8)
        c = t.mix(t.ma("MULTIPLY", gr, .55), c, t.mix(.75, c, "#5a3d24", "MULTIPLY")); g = gr
    else: c = t.mix(t.ma("MULTIPLY", g, .35), c, t.mix(.7, c, "#3a2f28", "MULTIPLY"))
    M["painted"] = t.out(t.pb(c, .62 if wooden else .85, t.bump(g, .35, .01), spec=.3))
    # солома
    t = NT("thatch"); uv = t.tc(); g = t.noise(t.mp(uv, (3, 50, 1)), 2, 5, .65); p = t.pos()
    col = t.ramp(g, [(.25, "#3b2d18"), (.5, "#8a6f3e"), (.8, "#c0a05c")]); moss = t.ramp(t.noise(p, .9, 5, .6), [(.56, 0.), (.72, 1.)])
    M["thatch"] = t.out(t.pb(t.mix(t.ma("MULTIPLY", moss, .6), col, "#59643a"), .95, t.bump(g, .8, .03), spec=.1))
    t = NT("skirt"); uv = t.tc(); g = t.noise(t.mp(uv, (60, 60, 1)), 2, 3, .6)
    M["skirt"] = t.out(t.pb(t.ramp(g, [(.3, "#2b2012"), (.55, "#8f7440"), (.8, "#d3b46c")]), .95, t.bump(g, .9, .03), spec=.1))
    M["iron"] = _solid("iron", "#4b4540", .5, .4, 20, .3, Metallic=.6); M["copper"] = _solid("copper", "#b5652f", .3, .2, 10, .1, Metallic=.9)
    t = NT("plaster"); p = t.pos(); g = t.noise(p, .55, 7, .65)
    M["plaster"] = t.out(t.pb(t.mix(t.ramp(g, [(.42, 0.), (.75, 1.)]), "#f2ece0", "#cbbfa9"), .9, t.bump(t.noise(p, 6, 5), .25, .03), spec=.15))
    M["roofgreen"] = _solid("roofgreen", "#4b7a63", .45, .3, 2.5, .15, spec=.5); M["gold"] = _solid("gold", "#d9a441", .28, .12, 5, .05, Metallic=1.)
    M["bark"] = _wood("bark", "#2b2119", "#57483a", "#83725f", 1., grain=.6); M["char"] = _wood("char", "#060505", "#121010", "#2e2a27", .9)

    # растения (инстансы)
    def plant(name, stops, tr=.45, tip=None, root=.35, patch=None):
        t = NT(name); r = t.rnd(); v = t.sep(t.tc(), 1); c = t.ramp(r, stops)
        if patch:   # крупные пятна по местности
            f, a, b, col, am = patch; c = t.mix(t.ma("MULTIPLY", t.ramp(t.noise(t.pos(), f, 3, .6), [(a, 0.), (b, 1.)]), am), c, col)
        if tip: c = t.mix(t.ramp(v, [(.55, 0.), (1., 1.)]), c, tip)
        c = t.mix(t.ramp(v, [(0., 1. - root), (.5, 0.)]), c, "#1c2110")
        return t.out(t.leafy(c, tr))
    M["straw"] = plant("straw", [(0, "#e6c67c"), (.35, "#d6b264"), (.6, "#bfa266"), (.85, "#9d9170"), (1, "#f0d593")], .30, root=.42, patch=(.16, .50, .66, "#8f8a78", .75) if state != "burnt" else None)
    M["grass"] = plant("grass", [(0, "#5d7f2a"), (.4, "#749436"), (.7, "#8ea143"), (1, "#4c7030")], .5, "#a7b356", patch=(.11, .46, .64, "#a99b52", .62))
    M["dry"] = plant("dry", [(0, "#8b8455"), (.5, "#a3935a"), (1, "#6f7043")], .4, "#c2ad6e") if state != "burnt" else plant("dry", [(0, "#6b5f43"), (.35, "#857550"), (.7, "#4a4232"), (1, "#2a251e")], .3, "#8f7d55")
    M["rye"] = plant("rye", [(0, "#d9a83f"), (.4, "#e3b752"), (.75, "#c9963a"), (1, "#efca6a")], .4, "#f0cd74", .55)
    M["oat"] = plant("oat", [(0, "#b9b56a"), (.5, "#cfc67c"), (1, "#a3a75c")], .45, "#e2d89a")
    M["hemp"] = plant("hemp", [(0, "#3f6b33"), (.5, "#4f7f3b"), (1, "#345c2e")], .4)

    def leafm(name, stops, tr=.42):
        t = NT(name); v = t.at("var"); return t.out(t.leafy(t.ramp(v, stops), tr))
    M["leaf"] = leafm("leaf", [(0, "#3a5f22"), (.4, "#4f7a2c"), (.75, "#6f9438"), (1, "#8ca645")])
    M["leafoak"] = leafm("leafoak", [(0, "#2f5020"), (.45, "#446b28"), (.8, "#5f8433"), (1, "#7d9440")])
    M["leafwil"] = leafm("leafwil", [(0, "#46602f"), (.5, "#64803f"), (1, "#94a868")])
    M["vcol"] = None
    t = NT("vleaf"); M["vleaf"] = t.out(t.leafy(t.at("Col", "Color"), .38))
    return M


def slots(): return [MAT[n] for n in NAMES]


# ================================================================== СОЛОМА
STRAW = {"p": [], "r": [], "s": []}


def straw_mesh(n=26, L=.72, seed=0, w=.0062):
    r = np.random.default_rng(seed); mb = MB()
    for i in range(n):
        y = r.normal(0, .085); z = r.normal(0, .016); l = L * r.uniform(.7, 1.1); a = r.normal(0, .06); b = r.normal(.03, .05); ww = w * r.uniform(.7, 1.3)
        x = np.array([0, .5, 1.]) * l
        P = np.stack([x, y + a * x, z + b * x - .05 * x * x], 1)
        V = np.concatenate([P + [0, ww, 0], P - [0, ww, 0]]); uv = np.c_[np.zeros(6), np.tile([0, .5, 1], 2)]
        mb.add(V, [[0, 1, 4, 3], [1, 2, 5, 4]], 0, uv, .5)
    return mb


def add_straw(P, X, N, scale):
    X = nrm(X); Y = nrm(np.cross(N, X)); Z = np.cross(X, Y)
    STRAW["p"].append(P); STRAW["r"].append(euler_from_axes(X, Y, Z)); STRAW["s"].append(np.asarray(scale))


def thatch(mb, M, L, W, z0, h, over=.65, hip=.95, thick=.34, dens=60, sag=.12, seed=0, tl=1.0):
    M = np.asarray(M); a = L / 2 + over; b = W / 2 + over; rx = max(L / 2 - W / 2 * hip, .3); rr = np.random.default_rng(seed); zt = z0 + h
    A = [np.array(p, float) for p in ((-a, -b, z0), (a, -b, z0), (a, b, z0), (-a, b, z0))]; q0 = np.array([-rx, 0, zt]); q1 = np.array([rx, 0, zt])
    S = [(A[0], A[1], q0, q1), (A[1], A[2], q1, q1), (A[2], A[3], q1, q0), (A[3], A[0], q0, q0)]

    def surf(k, u, t):
        p0, p1, r0, r1 = S[k]; u = u[..., None]; t_ = t[..., None]
        P = (p0 + (p1 - p0) * u) * (1 - t_) + (r0 + (r1 - r0) * u) * t_
        e = np.linalg.norm(p1 - p0); s = P @ nrm(p1 - p0)
        bul = np.sin(np.pi * np.clip(t, 0, 1)) * .16 - sag * t * np.sin(np.pi * np.clip(u[..., 0], 0, 1)) * (k % 2 == 0)
        nn = nrm(np.cross(p1 - p0, r0 - p0)); P = P + nn * (bul + (fbm(s * .9 + 9 * k + seed, t * 4, 3, seed) - .5) * .16)[..., None]
        return P
    for k in range(4):
        e = np.linalg.norm(S[k][1] - S[k][0]); nu = max(int(e / .25), 6); nt = 16
        u, t = np.meshgrid(np.linspace(0, 1, nu), np.linspace(0, 1, nt), indexing="ij"); P = surf(k, u, t)
        mb.grid(P, mi["thatch"], np.stack([t * 4, u * e * .25], -1), var=.5, M=M, flip=False)
        # толщина края
        ed = P[:, 0]; inn = ed * [1 - .12 / a, 1 - .12 / b, 1] - [0, 0, thick]
        K = np.stack([ed, (ed + inn) / 2 + nrm(ed * [1, 1, 0]) * .03, inn, inn * [.86, .8, 1] + [0, 0, .12]], 1)
        mb.grid(K, mi["skirt"], np.stack(np.broadcast_arrays(np.arange(nu)[:, None] * .25 * .2, np.arange(4)[None] * .1), -1), var=.5, M=M, flip=True)
        # пучки
        sl = np.linalg.norm((S[k][2] + S[k][3]) / 2 - (S[k][0] + S[k][1]) / 2); top = np.linalg.norm(S[k][3] - S[k][2]); area = sl * (e + top) / 2
        n = int(area * dens); t = rr.random(n * 3); keep = rr.random(n * 3) < (e + (top - e) * t) / e; t = t[keep][:n]; rows = max(int(sl / .26), 3)
        t = np.clip((np.floor(t * rows) + rr.random(len(t)) * .7 + .25) / rows, 0, 1.0); u = rr.random(len(t))
        P = surf(k, u, t); Pd = surf(k, u, np.maximum(t - .03, 0) - 0) - surf(k, u, t + .03); nn = nrm(np.cross(S[k][1] - S[k][0], S[k][2] - S[k][0]))
        X = nrm(Pd) + nn * rr.uniform(.02, .16, len(t))[:, None] + rr.normal(0, .09, (len(t), 3))
        add_straw((P + nn * .02) @ M[:3, :3].T + M[:3, 3], X @ M[:3, :3].T, np.broadcast_to(nn, X.shape) @ M[:3, :3].T, rr.uniform(.75, 1.2, len(t)) * tl)
        # бахрома по краю
        n = int(e * dens * .75); u = rr.random(n); P = surf(k, u, rr.uniform(0, .05, n)); X = nrm(surf(k, u, np.zeros(n)) - surf(k, u, np.full(n, .08))) + rr.normal(0, .12, (n, 3)) - [0, 0, .18]
        add_straw((P - [0, 0, 1] * rr.uniform(0, thick * .8, n)[:, None]) @ M[:3, :3].T + M[:3, 3], X @ M[:3, :3].T, np.broadcast_to(nn, X.shape) @ M[:3, :3].T, rr.uniform(.45, .8, n) * tl)
    # конёк
    n = int(2 * rx * dens * 1.2) + 40; x = rr.uniform(-rx, rx, n); sg = rr.choice([-1, 1], n)
    P = np.stack([x, sg * .05, zt - sag * np.cos(x / max(rx, .1) * np.pi / 2) + .05 + rr.uniform(0, .05, n)], 1); X = np.stack([rr.normal(0, .15, n), sg * 1., np.full(n, -h / (W / 2 + over) * .8)], 1); N = np.stack([np.zeros(n), sg * .7, np.ones(n)], 1)
    add_straw(P @ M[:3, :3].T + M[:3, 3], X @ M[:3, :3].T, N @ M[:3, :3].T, rr.uniform(.8, 1.2, n) * tl)
    # жерди-гнёт крест-накрест
    sl = h / (W / 2 + over)
    for xx in np.arange(-rx + .3, rx, .85):
        zz = zt - sag * math.cos(xx / rx * math.pi / 2)
        for sg in (-1, 1):
            mb.cyl((xx + sg * .06, -sg * .28, zz + .28), (xx + sg * .1 + rr.normal(0, .06), sg * 1.35, zz - 1.35 * sl + .20), .035, .028, 6, mi["grey"], M=M)


# ================================================================== ИЗБА
def rosette(mb, M, x, y, z, r=.13, n=12, mat="cream", th=.03):
    for i in range(n):
        g = i / n * TAU; c, s = math.cos(g), math.sin(g); pts = []
        for q in np.linspace(0, TAU, 9)[:-1]:
            a = .5 + .42 * math.cos(q); b = .11 * math.sin(q); pts.append((x + r * (a * c - b * s), z + r * (a * s + b * c)))
        MM = np.asarray(M) @ place(0, y); mb.poly(pts, th, mi[mat], M=MM, var=.5)
    mb.cyl((x, y - th, z), (x, y + .01, z), r * .16, r * .16, 10, mi[mat], M=M)


def window(mb, M, x, z, w=.74, h=.98, paint="blue", shut="green", detail=2):
    y = -.16
    mb.box((x, y, z), (w, .03, h), mi["glass"], M=M)
    for dx in (-w / 2, 0, w / 2): mb.box((x + dx, y - .025, z), (.05, .05, h), mi["cream"], M=M)
    for dz in (-h / 2, h * .22, h / 2): mb.box((x, y - .025, z + dz), (w, .05, .05), mi["cream"], M=M)
    for s in (-1, 1): mb.box((x + s * (w / 2 + .10), y - .035, z), (.15, .06, h + .22), mi[paint], M=M)
    mb.box((x, y - .07, z - h / 2 - .13), (w + .52, .14, .08), mi["cream"], M=M)
    ww = (w + .56) / 2; bt = z - h / 2 - .17
    sc = [(-ww + .05, 0)] + [(-ww + .05 + (2 * ww - .1) * i / 24, -.12 - .055 * abs(math.sin(i / 24 * math.pi * 4))) for i in range(25)] + [(ww - .05, 0)]
    mb.poly([(x + a, bt + b) for a, b in sc], .04, mi[paint], M=np.asarray(M) @ place(0, y - .03))
    tp = z + h / 2 + .11; mb.box((x, y - .06, tp + .03), (w + .58, .13, .07), mi["cream"], M=M)
    ko = [(-ww, .06), (ww, .06), (ww, .14), (ww * .82, .16)]
    ko += [(ww * .82 * math.cos(q), .16 + .32 * math.sin(q)) for q in np.linspace(.15, math.pi - .15, 15)] + [(-ww * .82, .16), (-ww, .14)]
    mb.poly([(x + a, tp + b) for a, b in ko], .05, mi[paint], M=np.asarray(M) @ place(0, y - .035))
    if detail > 1:
        rosette(mb, M, x, y - .07, tp + .27, .16)
        for s in (-1, 1): rosette(mb, M, x + s * ww * .56, y - .07, tp + .21, .075, 8)
    if shut:
        for s in (-1, 1):
            xx = x + s * (w / 2 + .20 + .22); A = np.asarray(M) @ place(xx, y - .06, 0, s * R.uniform(.05, .22))
            mb.box((0, 0, z), (.42, .035, h + .04), mi[shut], M=A)
            for dz in (-.36, .36): mb.box((0, -.03, z + dz), (.40, .03, .07), mi["cream"], M=A)
            mb.poly([(0, z + .10), (.07, z), (0, z - .10), (-.07, z)], .02, mi["dark"], M=A @ place(0, -.02))


def izba(mb, M, L=11.5, W=5.4, rows=13, white=True, win=(-4.4, -2.55, -.7), door=2.55, roofh=3.2, side_win=True, paint="blue", shut="green", dens=60, seed=1, detail=2, chim=True, wall2="wood", porch=True):
    M = np.asarray(M); d = .222; z0 = .34; top = z0 + rows * d; n = 10 if detail > 1 else 7
    for sx, sy, lx, ly in ((0, -W / 2 - .1, L + .5, .5), (0, W / 2 + .1, L + .5, .5), (-L / 2 - .1, 0, .5, W + .5), (L / 2 + .1, 0, .5, W + .5)):
        mb.box((sx, sy, .10), (lx, ly, .52), mi["clay"], M=M, taper=.93)
    part = [door - .95, door + .95]
    for i in range(rows):
        z = z0 + i * d
        for s in (-1, 1):
            r_ = .122 + R.normal(0, .005)
            if s == -1 and white:   # фасад: побелённая жилая часть, дальше голое бревно
                xw = door - .95
                mb.cyl((-L / 2 - .26, -W / 2, z), (xw, -W / 2, z), r_, r_, n, mi["white"], mi["end"], M=M, seg=5, wob=.006)
                mb.cyl((xw, -W / 2, z), (L / 2 + .26, -W / 2, z), r_, r_ * .97, n, mi[wall2], mi["end"], M=M, seg=4, wob=.008)
            else: mb.cyl((-L / 2 - .26, s * W / 2, z), (L / 2 + .26, s * W / 2, z), r_, r_ * .97, n, mi[wall2], mi["end"], M=M, seg=5, wob=.008)
            r_ = .122 + R.normal(0, .005)
            mb.cyl((s * L / 2, -W / 2 - .26, z + d / 2), (s * L / 2, W / 2 + .26, z + d / 2), r_, r_, n, mi["white" if (white and s == -1) else wall2], mi["end"], M=M, seg=3, wob=.007)
        if detail > 1:
            for xs in part: mb.cyl((xs, -W / 2 - .25, z + d / 2), (xs, -W / 2 + .1, z + d / 2), .118, .118, n, mi[wall2], mi["end"], M=M)
    mb.box((0, 0, top / 2 + .1), (L - .12, W - .12, top - .15), mi["dark"], M=M)
    F = M @ place(0, -W / 2)
    for x in win: window(mb, F, x, z0 + 1.30, paint=paint, shut=shut, detail=detail)
    if side_win:
        for sgn, xx in ((-1, -W / 2 + 1.5), (-1, W / 2 - 1.5)): window(mb, M @ place(-L / 2, 0, 0, -math.pi / 2), sgn * 0 + xx, z0 + 1.30, paint=paint, shut=None, detail=detail)
    # дверь и крыльцо
    for k in range(5): mb.box((door - .40 + k * .2, -.17, z0 + .92), (.19, .05, 1.84), mi["ochre"], M=F)
    for dz in (.35, 1.45): mb.box((door, -.205, z0 + dz), (.95, .03, .11), mi["ochre"], M=F)
    for s in (-1, 1): mb.box((door + s * .56, -.18, z0 + .95), (.13, .12, 2.0), mi["cream"], M=F)
    mb.box((door, -.18, z0 + 1.98), (1.3, .13, .14), mi["cream"], M=F); mb.cyl((door + .36, -.24, z0 + .95), (door + .36, -.24, z0 + 1.15), .015, .015, 6, mi["iron"], M=F)
    if porch:
        for k, (dy, zz) in enumerate(((-.72, .30), (-1.25, .16))): mb.box((door, dy, zz / 2 + .02), (1.7 - .1 * k, .62, zz), mi["grey"], M=F)
        for s in (-1, 1): mb.cyl((door + s * .85, -1.12, 0), (door + s * .85, -1.12, 2.35), .055, .05, 8, mi["grey"], M=F)
        A = F @ np.array(Matrix.Translation((door, -.68, 2.52)) @ Matrix.Rotation(.30, 4, "X"))
        for k in range(9): mb.box((-.88 + k * .22, 0, 0), (.21, 1.5, .035), mi["grey"], M=A)
    for k in (-1, 1): mb.box((-3.4 + k * .75, -.62, .24), (.08, .3, .46), mi["grey"], M=F)
    mb.box((-3.4, -.62, .49), (2.1, .34, .055), mi["grey"], M=F)
    thatch(mb, M, L, W, top + .12, roofh, dens=dens, seed=seed, over=.52)
    if chim:
        zt = top + roofh; mb.box((-1.9, .55, zt - .25), (.62, .62, 2.1), mi["brick"], M=M); mb.box((-1.9, .55, zt + .86), (.78, .78, .14), mi["brick"], M=M); mb.box((-1.9, .55, zt + .94), (.46, .46, .06), mi["soot"], M=M)
    return top, roofh


def barn(mb, M, L=8, W=5, rows=9, roofh=3.0, dens=45, seed=3):
    M = np.asarray(M); d = .25
    for i in range(rows):
        z = .2 + i * d
        for s in (-1, 1):
            mb.cyl((-L / 2 - .15, s * W / 2, z), (L / 2 + .15, s * W / 2, z), .125, .115, 7, mi["grey"], mi["end"], M=M, seg=3, wob=.012)
            mb.cyl((s * L / 2, -W / 2 - .15, z + d / 2), (s * L / 2, W / 2 + .15, z + d / 2), .125, .115, 7, mi["grey"], mi["end"], M=M, seg=3, wob=.012)
    top = .2 + rows * d; mb.box((0, 0, top / 2), (L - .1, W - .1, top), mi["dark"], M=M)
    F = M @ place(0, -W / 2)
    for k in range(10): mb.box((-1.13 + k * .25, -.18, 1.12), (.235, .05, 2.05 + R.normal(0, .02)), mi["grey"], M=F)
    for dz in (.4, 1.8):
        for s in (-1, 1): mb.box((s * .62, -.22, dz), (1.15, .035, .13), mi["wood"], M=F)
    thatch(mb, M, L, W, top + .1, roofh, dens=dens, seed=seed, over=.55)


# ================================================================== ДВОР
def wattle(seed=0, L=2.0, H=1.25):
    r = np.random.default_rng(seed); mb = MB(); px = np.linspace(.12, L - .12, 5)
    for x in px: mb.tube([(x, 0, -.25), (x + r.normal(0, .01), 0, H * .5), (x + r.normal(0, .03), r.normal(0, .02), H + r.uniform(.12, .42))], [.036, .032, .024], 7, mi["grey"], cap=True, capmat=mi["end"])
    n = 25
    for i in range(n):
        z = .05 + i * (H - .05) / n; ph = i % 2; xs = np.linspace(-.10, L + .10, 21); y = np.zeros(21)
        for k, x in enumerate(px): y += (1 if (k + ph) % 2 else -1) * .052 * np.exp(-((xs - x) / .13) ** 2)
        P = np.stack([xs, y, z + .012 * np.sin(xs * 3 + i) + r.normal(0, .006, 21)], 1); mb.tube(P, np.linspace(.022, .013, 21)[::r.choice([-1, 1])], 5, mi["grey"], var=r.random())
    return mb


def pot(mb, M, s=1., col=0):
    pr = [(0, 0), (.06, 0), (.105, .06), (.115, .12), (.09, .19), (.065, .23), (.075, .27), (.068, .27), (.055, .22)]
    mb.lathe([(a * s, b * s) for a, b in pr], 14, mi["painted"], ["#a4532c", "#6d3a22", "#c07a45", "#3c2a20"][col % 4], M=M)


def bucket(mb, M, s=1.):
    mb.lathe([(0, .02), (.12, 0), (.155, .3), (.14, .3), (.11, .05), (0, .05)], 14, mi["wood"], M=np.asarray(M) @ np.diag([s, s, s, 1]))
    for z in (.07, .22): mb.lathe([(.128 + z * .12, z), (.134 + z * .12, z + .015), (.128 + z * .12, z + .03)], 14, mi["iron"], M=np.asarray(M) @ np.diag([s, s, s, 1]))
    a = np.linspace(0, math.pi, 9); mb.tube(np.stack([.15 * np.cos(a), 0 * a, .3 + .17 * np.sin(a)], 1), .008, 5, mi["iron"], M=np.asarray(M) @ np.diag([s, s, s, 1]))


def well(mb, M, broken=False):
    M = np.asarray(M); a = .62
    for i in range(5):
        z = .1 + i * .19
        for s in (-1, 1):
            mb.cyl((-a - .2, s * a, z), (a + .2, s * a, z), .095, .09, 8, mi["grey"], mi["end"], M=M); mb.cyl((s * a, -a - .2, z + .095), (s * a, a + .2, z + .095), .095, .09, 8, mi["grey"], mi["end"], M=M)
    mb.box((0, 0, .45), (1.1, 1.1, .7), mi["dark"], M=M)
    P0 = np.array([3.1, .5, 0]); mb.tube([P0, P0 + [.02, 0, 1.8], P0 + [.05, .02, 3.4]], [.15, .13, .11], 9, mi["bark"], M=M)
    if broken: mb.tube([P0 + [.05, 0, 3.3], P0 + [-1.2, .5, 1.6], P0 + [-2.2, .9, .1]], [.07, .06, .04], 7, mi["grey"], M=M); return
    for s in (-1, 1): mb.tube([P0 + [.05, .02, 3.3], P0 + [.06, s * .16, 3.75], P0 + [.08, s * .2, 4.05]], [.09, .065, .05], 7, mi["bark"], M=M)
    e0 = np.array([0, 0, 5.6]); piv = P0 + [.06, 0, 3.72]; d = nrm(piv - e0); e1 = piv + d * 3.1
    mb.tube([e0, (e0 + piv) / 2 + [0, 0, .06], piv, e1], [.035, .055, .075, .09], 8, mi["grey"], M=M)
    for k in range(3): mb.cyl(e1 - d * (.2 + .3 * k) + [0, .13, -.12], e1 - d * (.75 + .3 * k) + [0, .13, -.12], .1, .1, 8, mi["bark"], mi["end"], M=M)
    mb.cyl(e0, (0, 0, 1.45), .018, .018, 5, mi["grey"], M=M); bucket(mb, M @ place(0, 0, .98))
    mb.box((-1.9, -.4, .26), (1.7, .5, .42), mi["grey"], M=M); mb.box((-1.9, -.4, .44), (1.5, .34, .09), mi["glass"], M=M)


def wheel(mb, M, r=.42):
    a = np.linspace(0, TAU, 25)
    mb.tube(np.stack([r * np.cos(a), 0 * a, r * np.sin(a)], 1), .035, 6, mi["grey"], M=M); mb.tube(np.stack([(r + .028) * np.cos(a), 0 * a, (r + .028) * np.sin(a)], 1), .016, 5, mi["iron"], M=M)
    mb.cyl((0, -.1, 0), (0, .1, 0), .075, .075, 10, mi["wood"], mi["end"], M=M)
    for g in np.linspace(0, TAU, 11)[:-1]: mb.cyl((0, 0, 0), (r * math.cos(g), 0, r * math.sin(g)), .022, .018, 5, mi["wood"], M=M)


def cart(mb, M, shafts=True):
    M = np.asarray(M)
    for x in (-.85, .95):
        for s in (-1, 1): wheel(mb, M @ place(x, s * .68, .44))
        mb.cyl((x, -.75, .44), (x, .75, .44), .04, .04, 6, mi["grey"], M=M)
    for y in np.linspace(-.42, .42, 5): mb.box((0, y, .66), (2.6, .19, .045), mi["grey"], M=M)
    for s in (-1, 1):
        for dz in (.0, .22, .44): mb.cyl((-1.35, s * (.5 + dz * .35), .72 + dz), (1.35, s * (.5 + dz * .35), .72 + dz), .026, .026, 6, mi["grey"], M=M)
        for x in np.linspace(-1.25, 1.25, 7): mb.cyl((x, s * .48, .66), (x, s * .68, 1.2), .02, .02, 5, mi["grey"], M=M)
        if shafts: mb.tube([(1.0, s * .42, .5), (2.2, s * .40, .78), (3.5, s * .34, .98)], [.035, .032, .028], 6, mi["wood"], M=M)


def sheaf(seed=0, H=1.15, n=46):
    """сноп: стебли, перевязь, колосья. материал 0 — rye"""
    r = np.random.default_rng(seed); mb = MB()
    for i in range(n):
        g = r.random() * TAU; q = math.sqrt(r.random()); c, s = math.cos(g), math.sin(g)
        P = np.array([[.17 * q * c, .17 * q * s, 0], [.085 * q * c, .085 * q * s, .5 * H], [.20 * q * c, .20 * q * s, .86 * H], [.26 * q * c, .26 * q * s, H * r.uniform(.95, 1.08)]]); w = np.array([-s, c, 0]) * .010
        V = np.concatenate([P[:3] - w, P[:3] + w]); mb.add(V, [[0, 1, 4, 3], [1, 2, 5, 4]], 0, np.c_[np.zeros(6), np.tile([.25, .5, .7], 2)], .5)
        a, b = P[2], P[3]; m = (a + b) / 2; ww = w * 2.4
        mb.add([a, m - ww, b, m + ww], [[0, 1, 2, 3]], 0, [[0, .8], [0, .95], [0, 1], [0, .95]], .5)
    a = np.linspace(0, TAU, 9); mb.tube(np.stack([.10 * np.cos(a), .10 * np.sin(a), 0 * a + .5 * H], 1), .02, 5, 0)
    return mb


def suslon(seed=0):
    r = np.random.default_rng(seed); mb = MB(); s = [sheaf(seed * 7 + i) for i in range(3)]
    for i in range(7):
        g = i / 7 * TAU; A = Matrix.Translation((.40 * math.cos(g), .40 * math.sin(g), 0)) @ Matrix.Rotation(g, 4, "Z") @ Matrix.Rotation(-.24, 4, "Y"); mb.merge(s[i % 3], np.array(A))
    mb.merge(s[0], np.array(Matrix.Translation((0, 0, 1.75)) @ Matrix.Rotation(math.pi, 4, "X") @ Matrix.Diagonal((1.9, 1.9, .95, 1))))
    return mb


def stack(mb, M, r=2.0, h=3.6, dens=70, seed=5):
    """стог"""
    M = np.asarray(M); rr = np.random.default_rng(seed)
    pr = lambda t: r * (1.0 - .10 * (1 - t) ** 3) * np.cos(np.clip(t, 0, 1) ** 1.6 * math.pi / 2) ** .75
    t, g = np.meshgrid(np.linspace(0, .995, 18), np.linspace(0, TAU, 33), indexing="ij"); q = pr(t) * (1 + .06 * (fbm(np.cos(g) * 2 + 5, np.sin(g) * 2 + t * 3, 3, seed) - .5))
    P = np.stack([q * np.cos(g), q * np.sin(g), t * h], -1); mb.grid(P, mi["thatch"], np.stack([t * 4, g], -1), var=.5, M=M, flip=True)
    n = int(dens * 2 * math.pi * r * h * .8); t = rr.random(n) ** 1.15; g = rr.random(n) * TAU; q = pr(t); P = np.stack([q * np.cos(g), q * np.sin(g), t * h], 1); dt = .02
    q2 = pr(np.maximum(t - dt, 0)); D = np.stack([(q2 - q) * np.cos(g), (q2 - q) * np.sin(g), np.full(n, -dt * h)], 1); N = np.stack([np.cos(g), np.sin(g), t * 1.2], 1)
    X = nrm(D) + rr.normal(0, .28, (n, 3)) + nrm(N) * .10; add_straw(P @ M[:3, :3].T + M[:3, 3], X @ M[:3, :3].T, N @ M[:3, :3].T, rr.uniform(.6, 1.1, n))
    mb.cyl((0, 0, h - .4), (.05, 0, h + .7), .04, .03, 6, mi["grey"], M=M)
    for k in range(4):
        g = k * TAU / 4 + .4; mb.tube([(0, 0, h + .12), (.55 * r * math.cos(g), .55 * r * math.sin(g), h * .82), (.95 * r * math.cos(g), .95 * r * math.sin(g), h * .52)], .03, 5, mi["grey"], M=M)


# ================================================================== ЦЕРКОВЬ, МЕЛЬНИЦА, УСАДЬБА
def arch(mb, M, x, y, z, w, h, mat="dark", th=.06):
    p = [(x - w / 2, z), (x + w / 2, z)] + [(x + w / 2 * math.cos(g), z + h - w / 2 + w / 2 * math.sin(g)) for g in np.linspace(0, math.pi, 11)]
    mb.poly(p, th, mi[mat], M=np.asarray(M) @ place(0, y))


def cross(mb, M, z, h=1.6, mat="gold"):
    t = .07 * h; mb.box((0, 0, z + h / 2), (t, t, h), mi[mat], M=M); mb.box((0, 0, z + h * .66), (h * .5, t, t), mi[mat], M=M); mb.box((0, 0, z + h * .84), (h * .26, t, t), mi[mat], M=M); mb.box((0, 0, z + h * .30), (h * .34, t, t), mi[mat], rot=(0, .4, 0), M=M)


def church(mb, M, ruined=False):
    M = np.asarray(M); pl = mi["plaster"]; rg = mi["roofgreen"]
    mb.box((0, 0, 4), (9.6, 9.6, 8), pl, M=M)
    for a in range(4):
        A = M @ place(0, 0, 0, a * math.pi / 2)
        for x in (-4.6, 4.6): mb.box((x, -4.85, 4), (.7, .25, 8), pl, M=A)
        for x in (-2.4, 0, 2.4): arch(mb, A, x, -4.82, 1.6, 1.15, 3.2); arch(mb, A, x, -4.80, 1.4, 1.5, 3.6, "plaster", .1)
        for x in (-2.4, 0, 2.4): arch(mb, A, x, -4.86, 1.6, 1.05, 3.1)
        mb.poly([(-3.4, 8.3), (3.4, 8.3), (0, 10.2)], .4, pl, M=A @ place(0, -4.75)); mb.poly([(-3.8, 8.28), (0, 10.55), (3.8, 8.28), (3.3, 8.28), (0, 10.2), (-3.3, 8.28)], .7, rg, M=A @ place(0, -4.75))
    mb.box((0, 0, 8.15), (10.3, 10.3, .35), pl, M=M)
    mb.add([(-5.1, -5.1, 8.3), (5.1, -5.1, 8.3), (5.1, 5.1, 8.3), (-5.1, 5.1, 8.3), (0, 0, 11.2)], [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4]], rg, M=M)
    mb.lathe([(3.1, 9.2), (3.1, 12.4), (3.35, 12.4), (3.35, 12.75), (3.2, 12.75)], 28, pl, M=M)
    for k in range(8): arch(mb, M @ place(0, 0, 0, k * TAU / 8), 0, -3.10, 10.2, .8, 1.9)
    if not ruined:
        q = np.linspace(0, math.pi / 2, 12); mb.lathe([(3.35 * math.cos(a), 12.75 + 3.0 * math.sin(a)) for a in q[:-1]] + [(.7, 15.75)], 28, rg, M=M)
        mb.lathe([(.7, 15.6), (.7, 17.0), (.85, 17.0), (.85, 17.15)], 14, pl, M=M); mb.lathe([(.8, 17.15), (1.05, 17.6), (.95, 18.1), (.45, 18.7), (.12, 19.2), (.05, 19.6)], 16, mi["gold"], M=M); cross(mb, M, 19.5, 1.9)
    else:
        for k in range(9):
            g = k * TAU / 9 + .2; q = np.linspace(0, math.pi / 2 * (.5 if k % 3 else .85), 7); mb.tube([(3.2 * math.cos(a) * math.cos(g), 3.2 * math.cos(a) * math.sin(g), 12.75 + 3 * math.sin(a)) for a in q], .07, 5, mi["char"], M=M)
    q = np.linspace(-math.pi / 2, math.pi / 2, 11); mb.add([(4.8 + 2.6 * math.cos(a), 3.2 * math.sin(a), z) for z in (0, 6.2) for a in q], [[i, i + 1, 12 + i, 11 + i] for i in range(10)], pl, M=M)
    mb.add([(4.8 + 2.9 * math.cos(a), 3.5 * math.sin(a), 6.2) for a in q] + [(4.8, 0, 8.0)], [[i, i + 1, 11] for i in range(10)], rg, M=M)
    mb.box((-8, 0, 2.7), (6.6, 7.4, 5.4), pl, M=M); mb.poly([(-4.1, 5.4), (4.1, 5.4), (0, 7.4)], 6.8, rg, M=M @ place(-8, 0, 0, math.pi / 2))
    for s in (-1, 1):
        for x in (-9.8, -8, -6.2): arch(mb, M @ place(0, 0, 0, 0 if s < 0 else math.pi), x if s < 0 else -x, -3.72, 1.5, .95, 2.5)
    B = M @ place(-13.6, 0)
    mb.box((0, 0, 3.6), (5.6, 5.6, 7.2), pl, M=B); mb.box((0, 0, 7.35), (6.2, 6.2, .3), pl, M=B); mb.box((0, 0, 9.9), (4.7, 4.7, 4.9), pl, M=B); mb.box((0, 0, 12.45), (5.3, 5.3, .3), pl, M=B)
    for a in range(4):
        A = B @ place(0, 0, 0, a * math.pi / 2); arch(mb, A, 0, -2.36, 8.0, 1.9, 3.7); arch(mb, A, 0, -2.82, 0.2, 1.7, 3.6)
        for x in (-2.55, 2.55): mb.box((x, -2.85, 3.6), (.6, .2, 7.2), pl, M=A)
        for x in (-2.1, 2.1): mb.box((x, -2.4, 9.9), (.5, .2, 4.9), pl, M=A)
    if not ruined:
        mb.lathe([(.2, 9.9), (.55, 9.0), (.7, 8.7)], 12, mi["copper"], M=B)
        mb.lathe([(1.95, 12.6), (1.95, 15.9), (2.2, 15.9), (2.2, 16.2)], 8, pl, M=B, smooth=False)
        for k in range(4): arch(mb, B @ place(0, 0, 0, k * TAU / 4 + math.pi / 8 * 0), 0, -1.86, 13.1, 1.0, 2.3)
        mb.lathe([(2.15, 16.2), (1.7, 17.2), (.75, 17.9), (.45, 18.4), (.28, 21.5), (.08, 24.2)], 12, rg, M=B); mb.lathe([(.05, 24.0), (.22, 24.3), (.05, 24.6)], 10, mi["gold"], M=B); cross(mb, B, 24.5, 1.7)
    else:
        for k, (x, y, hh) in enumerate(((-1.6, -1.6, 2.2), (1.7, -1.5, 1.0), (1.5, 1.6, 2.8), (-1.6, 1.5, .8))): mb.box((x, y, 12.6 + hh / 2), (1.2, 1.2, hh), pl, rot=(0, 0, .1 * k), M=B)


def mill(mb, M, ang=.35, face=0.):
    M = np.asarray(M) @ place(0, 0, 0, face)
    for i in range(7):
        a = 2.4 - i * .24; z = .15 + i * .26
        for s in (-1, 1): mb.cyl((-a, s * a * .8, z), (a, s * a * .8, z), .13, .13, 7, mi["grey"], mi["end"], M=M); mb.cyl((s * a * .8, -a, z + .13), (s * a * .8, a, z + .13), .13, .13, 7, mi["grey"], mi["end"], M=M)
    z0 = 2.1; W, D, H = 3.6, 4.4, 5.6
    for k in range(15):
        x = -W / 2 + W * (k + .5) / 15
        for s in (-1, 1): mb.box((x, s * D / 2, z0 + H / 2), (W / 15 * .96, .07, H + (R.normal(0, .02))), mi["grey"], M=M)
    for k in range(18):
        y = -D / 2 + D * (k + .5) / 18
        for s in (-1, 1): mb.box((s * W / 2, y, z0 + H / 2), (.07, D / 18 * .96, H), mi["grey"], M=M)
    mb.box((0, 0, z0 + H / 2), (W - .1, D - .1, H - .05), mi["dark"], M=M)
    for s in (-1, 1): mb.poly([(-W / 2, z0 + H), (W / 2, z0 + H), (0, z0 + H + 1.9)], .08, mi["grey"], M=M @ place(0, s * D / 2))
    for s in (-1, 1):
        A = M @ np.array(Matrix.Translation((s * W / 4 * 1.08, 0, z0 + H + .93)) @ Matrix.Rotation(s * .81, 4, "Y"))
        for k in range(16): mb.box((0, -D / 2 - .3 + (D + .6) * (k + .5) / 16, 0), (2.85, (D + .6) / 16 * .95, .05), mi["grey"], M=A)
    zc = z0 + H - .35; mb.cyl((0, -D / 2 - .95, zc), (0, 0, zc), .17, .17, 9, mi["wood"], M=M)
    for k in range(4):
        A = M @ np.array(Matrix.Translation((0, -D / 2 - .75, zc)) @ Matrix.Rotation(ang + k * math.pi / 2, 4, "Y")); LL = 5.6
        mb.box((0, 0, LL / 2), (.13, .10, LL), mi["wood"], M=A)
        for x in (.45, .9): mb.box((x, .02, LL / 2 + .7), (.05, .04, LL - 1.4), mi["wood"], M=A)
        for j in range(12): mb.box((.42, 0, 1.45 + j * .36), (1.0, .04, .05), mi["wood"], M=A)
        for j in range(3): mb.box((.24 + .3 * j, .05, LL / 2 + .7), (.26, .02, LL - 1.5), mi["grey"], M=A)
    mb.tube([(0, D / 2, z0 + .3), (0, D / 2 + 2.6, 1.6), (0, D / 2 + 5.2, .7)], [.1, .09, .07], 7, mi["grey"], M=M)


def manor(mb, M):
    M = np.asarray(M); y = "#e2c27a"; pm = mi["painted"]; pl = mi["plaster"]
    mb.box((0, 0, 3.2), (13, 9, 6.4), pm, col=y, M=M); mb.box((-12, 0, 2.2), (11.4, 7.4, 4.4), pm, col=y, M=M); mb.box((12, 0, 2.2), (11.4, 7.4, 4.4), pm, col=y, M=M)
    for x in (-12, 12): mb.box((x, 0, 4.5), (12, 8, .25), pl, M=M); mb.poly([(-4.4, 4.6), (4.4, 4.6), (0, 6.2)], 11.8, mi["roofgreen"], M=M @ place(x, 0, 0, math.pi / 2))
    mb.box((0, 0, 6.5), (13.6, 9.6, .3), pl, M=M); mb.poly([(-5.2, 6.6), (5.2, 6.6), (0, 8.8)], 13.4, mi["roofgreen"], M=M @ place(0, 0, 0, math.pi / 2))
    for x in np.linspace(-4.6, 4.6, 6): mb.cyl((x, -6.6, .5), (x, -6.6, 6.2), .42, .34, 14, pl, M=M)
    mb.box((0, -5.8, 6.45), (11.4, 3, .6), pl, M=M); mb.poly([(-5.8, 6.75), (5.8, 6.75), (0, 9.2)], 3, pl, M=M @ place(0, -5.8)); mb.box((0, -5.9, .25), (12, 3.6, .5), pl, M=M)
    for x in np.linspace(-16.5, -7.6, 5): mb.box((x, -3.72, 2.3), (1., .06, 1.9), mi["dark"], M=M); mb.box((-x, -3.72, 2.3), (1., .06, 1.9), mi["dark"], M=M)
    for x in np.linspace(-4, 4, 5): mb.box((x, -4.52, 2.0), (1.1, .06, 2.2), mi["dark"], M=M); mb.box((x, -4.52, 4.9), (1., .06, 1.3), mi["dark"], M=M)


# ================================================================== ДЕРЕВЬЯ
def tree(kind="apple", seed=0, bare=False):
    """возвращает (ствол MB, листья MB|None). листья: материал 0"""
    r = np.random.default_rng(seed); wd = MB(); tips = []
    P = dict(apple=(1.25, .15, 3, 6, .80, .62, 0.10, 62, .36, .085), oak=(3.0, .55, 4, 7, .76, .78, .06, 74, .75, .125), willow=(2.1, .34, 3, 8, .80, .74, .10, 110, .62, .10), birch=(4.4, .17, 3, 7, .55, .55, .10, 60, .5, .09))[kind]
    H0, r0, dep, kids, ratio, spread, trop, nl, cl, ls = P

    def grow(p, d, L, rad, k):
        n = 5; pts = [p]; rs = [rad]
        for i in range(n):
            d = nrm(d + r.normal(0, .13 if k < dep else .05, 3) + np.array([0, 0, trop])); p = p + d * L / n; pts.append(p); rs.append(rad * (1 - .45 * (i + 1) / n))
        wd.tube(pts, rs, 10 if k == dep else (6 if k > 1 else 4), 0)
        if k <= 1: tips.extend(pts[2:])
        if k == 0: return
        m = kids if k == dep else max(3, kids - 2)
        for j in range(m):
            t = 1.0 if j == 0 else r.uniform(.55 if k == dep else .3, 1.); q = min(int(t * n), n - 1); s = pts[q] + (pts[q + 1] - pts[q]) * (t * n - q); az = j * 2.399 + r.uniform(-.4, .4); a = nrm(np.cross(d, [math.cos(az), math.sin(az), .3])); sp = spread * r.uniform(.75, 1.35) * (1.0 if k < dep else 1.15)
            nd = d * math.cos(sp) + np.cross(a, d) * math.sin(sp); grow(s, nrm(nd), L * ratio * r.uniform(.8, 1.15), rs[q] * .62, k - 1)
    L0 = dict(apple=1.25, oak=3.2, willow=2.2, birch=5.0)[kind]; grow(np.zeros(3) - [0, 0, .2], np.array([r.normal(0, .06), r.normal(0, .06), 1.]), L0, r0, dep)
    if bare: return wd, None, np.array(tips)
    T = np.array(tips); n = len(T) * nl // 3; I = r.integers(0, len(T), n); c = T[I] + r.normal(0, cl * .5, (n, 3)); ctr = T.mean(0)
    # листья-ромбики со сгибом
    nn = nrm(r.normal(0, 1, (n, 3)) + nrm(c - ctr) * .8 + [0, 0, .5]); u = nrm(np.cross(nn, r.normal(0, 1, (n, 3)))); v = np.cross(nn, u); s = ls * r.uniform(.6, 1.25, n)[:, None]; k = .42 if kind != "willow" else .2
    V = np.stack([c - u * s, c - v * s * k + nn * s * .12, c + u * s, c + v * s * k + nn * s * .12], 1).reshape(-1, 3); F = np.arange(n * 4).reshape(-1, 4)
    depth = np.linalg.norm(c - ctr, axis=1); depth = depth / np.percentile(depth, 95); var = np.clip(.15 + .55 * depth + r.normal(0, .16, n) + .12 * nn[:, 2], 0, 1)
    lf = MB(); lf.add(V, F, 0, np.tile([[0, 0], [.5, .5], [1, 1], [.5, .5]], (n, 1)), np.repeat(var, 4))
    return wd, lf, T


def apples(T, seed=0, n=90, col=("#b3261c", "#cf4a2a", "#d8a53a")):
    r = np.random.default_rng(seed); mb = MB()
    for i in r.integers(0, len(T), n):
        p = T[i] + r.normal(0, .16, 3) - [0, 0, .06]; mb.lathe([(0, -.045), (.034, -.03), (.047, .0), (.038, .034), (.0, .038)], 8, 0, col[r.integers(len(col))], M=np.array(Matrix.Translation(p)))
    return mb


# ================================================================== ТРАВЫ, ЦВЕТЫ
def tuft(n=22, h=.26, sp=.10, w=.006, bend=.5, seed=0, seg=3):
    r = np.random.default_rng(seed); mb = MB(); t = np.linspace(0, 1, seg + 1)
    for i in range(n):
        g = r.random() * TAU; q = sp * math.sqrt(r.random()); d = np.array([math.cos(g), math.sin(g), 0]); hh = h * r.uniform(.55, 1.15); b = bend * r.uniform(.3, 1.2) * hh
        P = np.outer(np.ones(seg + 1), [q * math.cos(g * 3), q * math.sin(g * 3), 0]) + np.outer(t ** 1.8 * b, d) + np.outer(t * hh, [0, 0, 1.]); s = np.array([-d[1], d[0], 0]); ww = w * (1 - t ** 1.6 * .92)
        V = np.concatenate([P - s * ww[:, None], P + s * ww[:, None]]); m = seg + 1
        mb.add(V, [[j, j + 1, m + j + 1, m + j] for j in range(seg)], 0, np.c_[np.zeros(2 * m), np.tile(t, 2)], .5)
    return mb


def cereal(n=13, H=1.25, seed=0, ear=.11, sp=.17):
    r = np.random.default_rng(seed); mb = MB()
    for i in range(n):
        g = r.random() * TAU; q = sp * math.sqrt(r.random()); d = np.array([math.cos(g), math.sin(g), 0]); hh = H * r.uniform(.85, 1.1); b = r.uniform(.03, .16) * hh; o = np.array([q * math.cos(g * 5), q * math.sin(g * 5), 0]); s = np.array([-d[1], d[0], 0])
        A, B, C = o, o + d * b * .3 + [0, 0, hh * .55], o + d * b + [0, 0, hh]; w = .0055
        mb.add([A - s * w, A + s * w, B + s * w, B - s * w, C + s * w * .6, C - s * w * .6], [[0, 1, 2, 3], [3, 2, 4, 5]], 0, [[0, 0], [0, 0], [0, .5], [0, .5], [0, .8], [0, .8]], .5)
        E = C + d * ear * .55 + [0, 0, ear * .75]; m = (C + E) / 2
        mb.add([C, m + s * .013, E, m - s * .013, m + d * .012 + [0, 0, .008], m - d * .012], [[0, 1, 2, 3], [0, 4, 2, 5]], 0, [[0, .85], [0, 1], [0, 1], [0, 1], [0, 1], [0, 1]], .5)
        if r.random() < .5: L = o + [0, 0, hh * .4]; e = L + nrm(d + r.normal(0, .5, 3)) * .22 + [0, 0, -.03]; mb.add([L, L + s * .006, e, L - s * .006], [[0, 1, 2, 3]], 0, [[0, .4]] * 4, .5)
    return mb


def flower(kind, seed=0):
    """вершинные цвета, материал 0 = vleaf"""
    r = np.random.default_rng(seed); mb = MB()

    def petals(c, nrml, rad, n, col, w=.42, cup=.15):
        nrml = nrm(nrml); u = nrm(np.cross(nrml, [.3, .2, 1.])); v = np.cross(nrml, u)
        for i in range(n):
            g = i / n * TAU; d = math.cos(g) * u + math.sin(g) * v; s = np.cross(nrml, d)
            mb.add([c, c + d * rad * .6 + s * rad * w * .5 + nrml * rad * cup, c + d * rad + nrml * rad * cup * 1.4, c + d * rad * .6 - s * rad * w * .5 + nrml * rad * cup], [[0, 1, 2, 3]], 0, col=lin(col) * r.uniform(.85, 1.1))

    def leaf(p, d, L, w, col="#4d7a2f"):
        d = nrm(d); s = nrm(np.cross(d, [0, 0, 1.])); m = p + d * L * .5 + [0, 0, L * .12]; e = p + d * L - [0, 0, L * .18]
        mb.add([p, m + s * w, e, m - s * w, m + [0, 0, .01]], [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4]], 0, col=lin(col) * r.uniform(.75, 1.2))
    if kind == "sun":
        H = r.uniform(1.5, 2.1); top = np.array([r.normal(0, .05), -.10, H]); mb.tube([(0, 0, 0), (0, .0, H * .6), top - [0, -.05, .04], top], [.02, .017, .014, .012], 6, 0, "#5f8437")
        for i in range(9): g = i * 2.4; leaf(np.array([0, 0, .25 + i * H * .085]), [math.cos(g), math.sin(g), -.05], .34 - .015 * i, .13 - .006 * i)
        n = nrm(np.array([r.normal(.15, .25), -1, .28])); c = top + n * .03
        petals(c, n, .20, 19, "#f2b71c", .34, .10); petals(c + n * .01, n, .165, 17, "#f7c93a", .34, .16)
        u = nrm(np.cross(n, [0, 0, 1.])); v = np.cross(n, u); A = np.eye(4); A[:3, 0] = u; A[:3, 1] = v; A[:3, 2] = n; A[:3, 3] = c; mb.lathe([(0, .03), (.05, .032), (.085, .022), (.095, 0)], 14, 0, "#4a2c14", M=A)
    if kind == "mallow":
        H = r.uniform(1.3, 1.9); mb.tube([(0, 0, 0), (r.normal(0, .03), 0, H * .5), (r.normal(0, .06), 0, H)], [.014, .011, .005], 5, 0, "#6a8a45"); col = ["#c2255c", "#e36a9a", "#f3d9e2", "#8e1d3f"][seed % 4]
        for i in range(13):
            z = H * (.34 + .62 * i / 13); g = i * 2.4; d = np.array([math.cos(g), math.sin(g) - .4, .15]); s = .075 * (1 - .55 * i / 13); petals(np.array([0, 0, z]) + nrm(d) * .035, d, s, 5, col, .95, .22)
        for i in range(8): g = i * 2.4; leaf(np.array([0, 0, .1 + i * .07]), [math.cos(g), math.sin(g), .1], .24, .11, "#5b8238")
    if kind in ("daisy", "corn", "poppy", "tansy"):
        for k in range(r.integers(3, 6)):
            p = np.array([r.normal(0, .08), r.normal(0, .08), 0]); H = r.uniform(.24, .45); t = p + [r.normal(0, .04), r.normal(0, .04), H]; mb.tube([p, (p + t) / 2, t], .003, 3, 0, "#6c8a42"); n = np.array([r.normal(0, .3), r.normal(-.2, .3), 1])
            petals(t, n, dict(daisy=.030, corn=.026, poppy=.04, tansy=.02)[kind], dict(daisy=11, corn=8, poppy=5, tansy=7)[kind], dict(daisy="#fbf7ea", corn="#3b57c9", poppy="#d8331f", tansy="#f0c22b")[kind], .5 if kind != "poppy" else 1., .1)
            if kind == "daisy": petals(t + [0, 0, .004], n, .011, 6, "#eab52a", 1.)
    if kind == "cabbage":
        for k in range(11):
            g = k * 2.4; q = .05 + .018 * k; el = 1.25 - .09 * k; d = np.array([math.cos(g) * math.cos(el), math.sin(g) * math.cos(el), math.sin(el)]); s = np.array([-math.sin(g), math.cos(g), 0]); L = .13 + .016 * k; b = np.array([0, 0, .05]); P = []
            for tt in np.linspace(0, 1, 5):
                for ss in np.linspace(-1, 1, 5): P.append(b + d * L * tt * 1.3 + s * ss * L * .75 * math.sin(math.pi * min(tt + .12, 1) * .62) + np.array([0, 0, .02 * math.sin(ss * 9 + k) * tt]) + np.cross(d, s) * (-.10 * ss * ss * tt))
            mb.grid(np.array(P).reshape(5, 5, 3), 0, col=lin("#7fa08a") * (.65 + .05 * k) if k > 3 else lin("#b9cfa0"))
    if kind == "pumpkin":
        g = np.linspace(0, TAU, 33); z = np.linspace(-1, 1, 11); Rr = .2; P = np.array([[(np.sqrt(max(1 - a * a, 0)) * Rr * (1 + .07 * abs(math.sin(5 * b))) * math.cos(b), np.sqrt(max(1 - a * a, 0)) * Rr * (1 + .07 * abs(math.sin(5 * b))) * math.sin(b), a * .13 + .13) for b in g] for a in z]); mb.grid(P, 0, col="#d9761f"); mb.tube([(0, 0, .25), (.02, 0, .30), (.06, .01, .33)], .014, 5, 0, "#6b7a3a")
        for i in range(6): g = i * 1.1; leaf(np.array([.25 * math.cos(g), .25 * math.sin(g), .03]), [math.cos(g), math.sin(g), .5], .3, .16, "#4f7a34")
    return mb


# ================================================================== ЛЮДИ И ЖИВОТНЫЕ
SK = "#c98f69"


def person(kind="woman", c1="#2f3a5e", c2="#ece4d4", c3="#b8342a", pose="stand", seed=0, res=.017):
    p = []
    if kind == "woman":
        p += [("c", (0, 0, .13), (0, 0, .95), .285, .15, c1), ("c", (0, 0, .10), (0, 0, .17), .29, .285, c3), ("e", (0, -.13, .66), (.17, .15, .40), "#e9dfca"), ("c", (0, 0, 1.0), (0, 0, 1.30), .15, .155, c2), ("c", (-.15, 0, 1.36), (.15, 0, 1.36), .075, .075, c2),
              ("c", (0, 0, 1.4), (0, 0, 1.5), .05, .045, SK), ("e", (0, -.012, 1.585), (.088, .102, .118), SK), ("e", (0, .022, 1.62), (.112, .12, .115), c3), ("c", (0, .05, 1.52), (0, .08, 1.40), .06, .03, c3), ("c", (-.09, -.12, .035), (-.09, .06, .035), .045, .05, "#8a6c45"), ("c", (.09, -.12, .035), (.09, .06, .035), .045, .05, "#8a6c45")]
        if pose == "yoke": A = [((-.19, 0, 1.36), (-.34, -.10, 1.30), (-.46, .0, 1.44)), ((.19, 0, 1.36), (.34, -.10, 1.30), (.46, .0, 1.44))]
        elif pose == "hug": A = [((-.19, 0, 1.36), (-.24, -.12, 1.13), (-.02, -.23, 1.08)), ((.19, 0, 1.36), (.24, -.12, 1.13), (.02, -.24, 1.15))]
        else: A = [((-.19, 0, 1.36), (-.28, -.03, 1.12), (-.24, -.12, .90)), ((.19, 0, 1.36), (.28, -.03, 1.12), (.24, -.12, .90))]
        slv = c2
    elif kind == "man":
        p += [("c", (-.09, 0, .86), (-.11, 0, .46), .09, .07, "#4b4a55"), ("c", (.09, 0, .86), (.13, -.02, .46), .09, .07, "#4b4a55"), ("c", (-.11, 0, .44), (-.11, 0, .10), .062, .05, "#d5ccb8"), ("c", (.13, -.02, .44), (.13, -.02, .10), .062, .05, "#d5ccb8"), ("c", (-.11, -.12, .04), (-.11, .05, .04), .045, .05, "#8a6c45"), ("c", (.13, -.14, .04), (.13, .03, .04), .045, .05, "#8a6c45"),
              ("c", (0, 0, .76), (0, 0, 1.02), .185, .155, c2), ("c", (0, 0, 1.03), (0, 0, 1.06), .163, .163, c3), ("c", (0, 0, 1.08), (0, 0, 1.36), .155, .175, c2), ("c", (-.17, 0, 1.40), (.17, 0, 1.40), .08, .08, c2), ("c", (0, 0, 1.45), (0, 0, 1.55), .055, .05, SK), ("e", (0, -.01, 1.64), (.09, .105, .12), SK), ("e", (0, -.065, 1.565), (.07, .06, .095), "#5f4128"), ("c", (0, .0, 1.72), (0, .0, 1.86), .098, .07, "#7d6849"), ("e", (0, 0, 1.705), (.155, .16, .022), "#7d6849")]
        if pose == "scythe": A = [((-.22, 0, 1.40), (-.33, -.10, 1.18), (-.20, -.24, 1.30)), ((.22, 0, 1.40), (.32, .0, 1.14), (.28, -.16, .98))]
        else: A = [((-.22, 0, 1.40), (-.31, -.02, 1.14), (-.27, -.12, .92)), ((.22, 0, 1.40), (.31, -.02, 1.14), (.27, -.12, .92))]
        slv = c2
    for a, b, c in A: p += [("c", a, b, .062, .05, slv), ("c", b, c, .05, .036, slv), ("e", c, (.042, .042, .05), SK)]
    return sdf(p, res, .035)


def add_sdf(mb, vfc, M, mat="painted", sc=1.):
    V, F, C = vfc; mb.add(V * sc, F, mi[mat], col=C, smooth=True, M=M)


def goose(neck=0.):
    w = "#f1ece0"; o = "#dd8a2a"
    return sdf([("e", (0, 0, .30), (.25, .145, .155), w), ("c", (-.18, 0, .35), (-.33, 0, .42), .075, .03, w), ("c", (.17, 0, .36), (.24 + neck, 0, .62 - neck), .055, .034, w), ("e", (.27 + neck * 1.2, 0, .665 - neck * 1.15), (.055, .04, .04), w), ("c", (.31 + neck * 1.3, 0, .655 - neck * 1.2), (.38 + neck * 1.4, 0, .64 - neck * 1.3), .02, .01, o), ("c", (.02, .06, .18), (.02, .06, .02), .014, .012, o), ("c", (.02, -.06, .18), (.02, -.06, .02), .014, .012, o)], .013, .03, .04)


def hen(c="#9c4a22"):
    return sdf([("e", (0, 0, .20), (.15, .095, .10), c), ("c", (-.10, 0, .25), (-.20, 0, .36), .05, .02, "#2c2320"), ("c", (.09, 0, .25), (.13, 0, .36), .045, .03, c), ("e", (.14, 0, .385), (.035, .028, .03), c), ("e", (.14, 0, .42), (.03, .008, .02), "#c4261c"), ("c", (.17, 0, .38), (.20, 0, .375), .01, .004, "#dba23a"), ("c", (0, .035, .12), (0, .035, .01), .008, .007, "#dba23a"), ("c", (0, -.035, .12), (0, -.035, .01), .008, .007, "#dba23a")], .010, .02, .03)


def horse(c="#6e4328", graze=False):
    d = "#2a1b12"; nk = ((.70, 0, 1.28), (1.10, 0, 1.78)) if not graze else ((.70, 0, 1.22), (1.22, 0, .80)); hd = ((1.13, 0, 1.84), (1.46, 0, 1.52)) if not graze else ((1.24, 0, .74), (1.40, 0, .30))
    p = [("c", (-.52, 0, 1.14), (.45, 0, 1.12), .285, .27, c), ("e", (.56, 0, 1.12), (.30, .23, .33), c), ("e", (-.62, 0, 1.18), (.33, .27, .32), c), ("c", *nk, .20, .115, c), ("c", *hd, .115, .07, c)]
    if not graze: p += [("c", (1.10, .05, 1.93), (1.09, .06, 2.05), .03, .012, c), ("c", (1.10, -.05, 1.93), (1.09, -.06, 2.05), .03, .012, c)]
    m0, m1 = np.array(nk[0]), np.array(nk[1])
    for t in np.linspace(.05, 1, 7): q = m0 + (m1 - m0) * t; up = nrm(np.cross(m1 - m0, [0, 1, 0])); up = up if up[2] > 0 else -up; p.append(("c", q + up * .10, q + up * (.20 - .04 * t), .05, .03, d))
    for s in (-1, 1):
        p += [("c", (.58, s * .13, 1.0), (.58, s * .14, .56), .11, .062, c), ("c", (.58, s * .14, .56), (.56, s * .14, .14), .058, .042, c), ("c", (.57, s * .14, .10), (.59, s * .14, .04), .055, .06, d),
              ("c", (-.68, s * .14, 1.05), (-.60, s * .15, .62), .15, .075, c), ("c", (-.60, s * .15, .62), (-.74, s * .15, .40), .07, .05, c), ("c", (-.74, s * .15, .40), (-.70, s * .15, .12), .05, .042, c), ("c", (-.70, s * .15, .10), (-.68, s * .15, .04), .055, .06, d)]
    p += [("c", (-.92, 0, 1.28), (-1.08, 0, .95), .05, .07, d), ("c", (-1.08, 0, .95), (-1.10, 0, .55), .07, .03, d)]
    return sdf(p, .026, .07, .1)


# ================================================================== 1943
def stove(mb, M):
    """русская печь, оставшаяся от избы"""
    M = np.asarray(M); b = mi["brick"]
    mb.box((0, 0, .65), (1.7, 2.0, 1.3), b, M=M); mb.box((0, .15, 1.62), (1.6, 1.65, .7), b, M=M); mb.box((0, -.78, 1.75), (1.3, .5, .9), b, M=M, taper=.7)
    arch(mb, M, 0, -1.03, 1.02, .62, .52, "soot", .1); arch(mb, M, -.3, -1.02, .12, .55, .5, "soot", .08)
    mb.box((.25, -.55, 3.4), (.74, .74, 3.4), b, M=M, taper=.86); mb.box((.25, -.55, 5.12), (.80, .80, .16), b, M=M); mb.box((.25, -.55, 5.22), (.42, .42, .06), mi["soot"], M=M)
    r = np.random.default_rng(4)
    for i in range(46): g = r.random() * TAU; q = 1.1 + r.random() * 1.6; mb.box((q * math.cos(g), q * math.sin(g), .05), (.26, .13, .08), b if r.random() < .6 else mi["soot"], rot=(r.normal(0, .3), r.normal(0, .3), r.random() * 3), M=M)


def tank(mb, M):
    """подбитая тридцатьчетвёрка, обгоревшая"""
    M = np.asarray(M); a = "#4a3b2e"; b = "#2b2522"; p = mi["painted"]
    mb.box((0, 0, .72), (5.7, 1.75, .62), p, col=b, M=M)
    mb.poly([(-2.95, 1.0), (-2.45, 1.62), (1.35, 1.62), (2.95, .98), (2.55, .62), (-2.7, .62)], 1.78, p, M=M, col=a)
    for s in (-1, 1):
        mb.add([(-2.6, s * .9, 1.62), (1.5, s * .9, 1.62), (2.6, s * 1.48, 1.06), (-2.9, s * 1.48, 1.06)], [[0, 1, 2, 3][::s]], p, col=a, M=M)
        mb.box((-.1, s * 1.2, 1.04), (5.9, .58, .05), p, col=a, M=M)
        for i in range(5): x = -1.95 + i * .96; mb.cyl((x, s * .98, .44), (x, s * 1.42, .44), .41, .41, 18, p, col=b, M=M); mb.cyl((x, s * 1.40, .44), (x, s * 1.46, .44), .14, .14, 10, p, col=a, M=M)
        for x, z, r in ((-2.72, .66, .30), (2.72, .72, .27)): mb.cyl((x, s * .98, z), (x, s * 1.42, z), r, r, 14, p, col=b, M=M)
        pt = [(-2.9, .36), (-2.3, .02), (2.2, .02), (2.95, .50), (2.75, .98), (-2.75, .96), (-3.02, .66), (-2.9, .36)] if s < 0 else [(-2.3, .02), (2.2, .02), (2.95, .50), (2.75, .98), (.4, .93)]
        P = []
        for (x0, z0), (x1, z1) in zip(pt[:-1], pt[1:]):
            n = max(int(math.hypot(x1 - x0, z1 - z0) / .17), 1)
            for k in range(n): t = (k + .5) / n; mb.box((x0 + (x1 - x0) * t, s * 1.2, z0 + (z1 - z0) * t), (.15, .50, .05), mi["iron"], rot=(0, -math.atan2(z1 - z0, x1 - x0), 0), M=M)
    if True:   # сорванный трак на земле
        for k in range(15): mb.box((2.6 + k * .165, 1.25 + .05 * math.sin(k), .05), (.15, .50, .05), mi["iron"], rot=(0, .06 * math.sin(k * 2), .05 * k), M=M)
    T = M @ np.array(Matrix.Translation((.35, 0, 1.62)) @ Matrix.Rotation(.62, 4, "Z") @ Matrix.Rotation(.05, 4, "Y"))
    q = np.linspace(0, TAU, 9)[:-1] + TAU / 16
    lo = [(1.12 * math.cos(g) * (1.12 if math.cos(g) > 0 else 1.0), .92 * math.sin(g), 0) for g in q]; hi = [(.74 * math.cos(g), .62 * math.sin(g), .62) for g in q]
    mb.add(lo + hi, [[i, (i + 1) % 8, 8 + (i + 1) % 8, 8 + i] for i in range(8)], p, col=a, M=T); mb.add(hi + [(0, 0, .63)], [[i, (i + 1) % 8, 8] for i in range(8)], p, col=b, M=T)
    mb.cyl((1.0, 0, .32), (3.75, 0, .10), .085, .065, 12, p, col=b, M=T); mb.cyl((.85, 0, .33), (1.3, 0, .30), .2, .15, 12, p, col=a, M=T); mb.cyl((-.2, .22, .6), (-.2, .22, .72), .30, .30, 14, p, col=b, M=T); mb.box((-.55, .22, .98), (.06, .56, .56), p, rot=(0, -.35, 0), col=a, M=T)

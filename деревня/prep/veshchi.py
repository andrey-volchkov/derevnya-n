"""Крупные неподвижные вещи дворов, улицы, пруда и поля. Одни на все годы: python veshchi.py ПАПКА_ВЫХОДА [вещь,вещь] -> veshchi.bin
Оси: x вперёд, y влево, z вверх, метры, ноль на земле под серединой вещи. Где что стоит и в каком году, решает src/veshchi.js.
Рисует их та же краска, что и постройки (SOLID в src/village.js): вид поверхности 0 гладкая, 1 дерево с волокнами, 3 солома, 4 стекло и вода."""
import gzip, json, math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, '..', '..', 'сцена', 'prep')]; sys.dont_write_bytecode = True
import numpy as np
import common as K
from common import A, lib, Pack, u8, s8, srgb8, to_three, arrays, occlusion
from legche import lighter
import obozy, ruka
K.OUT = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else os.path.join(HERE, '..', 'public', 'data')
lin, nrm, place, TAU = lib.lin, lib.nrm, lib.place, math.tau; FLAT, WOOD, STRAW, GLASS, FRESH = 0, 1, 3, 4, 8; KINDS = ['f', 'w', '_', 's', 'g', '_', '_', '_', 'n']      # FRESH: лежит недавно, снег на неё не ложится
OLD = ('#8d7a62', '#7c6a55', '#9a8870', '#86735c', '#75634f'); NEW = ('#ad8c63', '#a07f58', '#b89970', '#a5855e'); BARK = ('#5d4a3a', '#6b5644', '#54443a'); IRON = '#4a4541'; IRONS = ('#4a4541', '#56504a', '#3f3a36'); RYE = ('#ab9262', '#9c8354', '#b89f70', '#8f774b'); HAY = ('#a59a55', '#8f8b48', '#b7a766'); ROPE = '#9c8458'; CUT = ('#a08a68', '#957e5c', '#aa946f'); WHITE = '#e6dfd0'; RED = '#b7372c'
MODELS = {}
rot = lambda x=0, y=0, z=0: np.block([[_e(z, 2) @ _e(y, 1) @ _e(x, 0), np.zeros((3, 1))], [np.zeros((1, 3)), np.ones((1, 1))]])


def _e(a, i): c, s = math.cos(a), math.sin(a); m = np.eye(3); u, v = [(1, 2), (2, 0), (0, 1)][i]; m[u, u] = m[v, v] = c; m[u, v] = -s; m[v, u] = s; return m
def at(x, y, z=0, rx=0, ry=0, rz=0): m = rot(rx, ry, rz); m[:3, 3] = (x, y, z); return m


def thing(f): MODELS[f.__name__] = f; return f


class Kit(lib.MB, ruka.Hand):
    """сетка вещи; g свой случай для каждой вещи, чтобы правка одной не меняла соседних. Приёмы рисовки мазками: ruka.py"""
    lin = staticmethod(lib.lin)
    def __init__(s, seed=1): super().__init__(); s.g = np.random.default_rng(seed); s.top = None
    def one(s, cols): return cols if isinstance(cols, str) or getattr(cols, "ndim", 2) == 1 else cols[s.g.integers(len(cols))]
    def log(s, a, b, r, r1=None, col=OLD, end=None, n=8, bend=0., M=None):
        """бревно, жердь: торцы светлее, с кольцом и тёмной серединой"""
        a, b = np.asarray(a, float), np.asarray(b, float); r1 = r if r1 is None else r1; m = 1 if not bend else 4; t = np.linspace(0, 1, m + 1)[:, None]; P = a + (b - a) * t
        if bend: d = nrm(b - a); q = s.g.normal(0, bend, (m + 1, 3)); q -= (q @ d)[:, None] * d; q[0] = q[-1] = 0; P = P + q
        s.tube(P, r + (r1 - r) * t[:, 0], n, WOOD, col=s.one(col), M=M)
        if r > .03:
            for p, q, rr in ((P[0], P[1], r), (P[-1], P[-2], r1)): s.disc(p, nrm(p - q), rr, end or '#b3966c', M=M)
        else:
            for p, q, rr in ((P[0], P[1], r), (P[-1], P[-2], r1)): s.disc(p, nrm(p - q), rr, s.one(col), M=M, rings=False)
    def disc(s, c, d, r, col, M=None, rings=True, n=10):
        u = nrm(np.cross(d, [0, 0, 1.] if abs(d[2]) < .9 else [1., 0, 0])); w = np.cross(d, u); a = np.linspace(0, TAU, n + 1)[:-1]; k = lin(col) if isinstance(col, str) else np.array(col); V = [c]; C = [k * (.45 if rings else 1)]; F = []
        for j, (q, f) in enumerate(((.55, .95), (1., .74)) if rings else ((1., 1.),)):
            V += [c + (u * math.cos(t) + w * math.sin(t)) * r * q for t in a]; C += [k * f] * n
        F = [[0, 1 + i, 1 + (i + 1) % n] for i in range(n)]; s.add(V, F, FLAT, col=np.array(C), smooth=False, M=M)
        if rings: s.add(V, [[1 + i, 1 + n + i, 1 + n + (i + 1) % n, 1 + (i + 1) % n] for i in range(n)], FLAT, col=np.array(C), smooth=False, M=M)
    def board(s, c, size, col=OLD, rot=None, M=None, taper=None): s.box(c, size, WOOD, rot, s.one(col), M=M, taper=taper)
    def plain(s, c, size, col, rot=None, M=None, taper=None): s.box(c, size, FLAT, rot, col, var=.5, M=M, taper=taper)
    def rope(s, pts, r=.012, col=ROPE, n=5, M=None): s.tube(pts, r, n, FLAT, col=col, M=M)
    def turn(s, prof, n=16, col='#ffffff', M=None, kind=FLAT, **k): s.lathe(prof, n, kind, col=col, M=M, **k)
    def blob(s, c, r, col, n=(9, 13), M=None, wob=0., kind=FLAT):
        """округлое: яблоко, арбуз, камень"""
        r = np.broadcast_to(np.asarray(r, float), 3); f = s.g.uniform(0, 6, 3); P = [[np.array([math.cos(t) * math.cos(p), math.sin(t) * math.cos(p), math.sin(p)]) * (1 + wob * (math.sin(3 * t + f[0]) * math.cos(2 * p + f[1]) + .6 * math.sin(5 * p + 2 * t + f[2]))) * r + c for t in np.linspace(0, TAU, n[1])] for p in np.linspace(-math.pi / 2, math.pi / 2, n[0])]
        s.grid(np.array(P), kind, col=lin(col) if isinstance(col, str) else col, smooth=True, M=M)
    def stems(s, p, x, nn, L, w, cols, M=None, kind=STRAW):
        """торчащие стебли, листья, щепа: узкие листки в две грани"""
        for q, a, m in zip(p, x, nn): a = nrm(np.asarray(a, float)); e = np.cross(a, m); e = nrm(e if np.linalg.norm(e) > 1e-6 else np.cross(a, [.3, .5, .8])) * w; l = L * s.g.uniform(.7, 1.25); c = np.array(lin(s.one(cols))) * s.g.uniform(.82, 1.18); q = np.asarray(q, float); s.add([q - e, q + e, q + a * l + e * .5, q + a * l - e * .5], [[0, 1, 2, 3]], kind, col=c, smooth=False, M=M)
    def litter(s, cx, cy, r, n, cols, L=.12, w=.018, z=.02):
        """щепа и солома на земле"""
        a = s.g.uniform(0, TAU, n); q = r * np.sqrt(s.g.uniform(0, 1, n)); b = s.g.uniform(0, TAU, n); s.stems(np.c_[cx + q * np.cos(a), cy + q * np.sin(a), np.full(n, z) + s.g.uniform(0, .02, n)], np.c_[np.cos(b), np.sin(b), s.g.uniform(-.02, .15, n)], np.tile([0, 0, 1.], (n, 1)), L, w, cols, kind=FLAT)
    def leaf(s, c, d, up, L, W, col, fold=.18):
        """лист с перегибом по жилке: c основание, d куда смотрит"""
        d, up = nrm(np.asarray(d, float)), nrm(np.asarray(up, float)); e = nrm(np.cross(d, up)); up = np.cross(e, d); c = np.asarray(c, float); q = np.array(lin(col)) * s.g.uniform(.85, 1.15); mid = [c, c + d * L * .35 + up * L * .05, c + d * L * .75 + up * L * .02, c + d * L - up * L * .12]; V = mid + [c + d * L * .30 + e * W * .5 + up * fold * W, c + d * L * .72 + e * W * .34 + up * fold * W * .4, c + d * L * .30 - e * W * .5 + up * fold * W, c + d * L * .72 - e * W * .34 + up * fold * W * .4]
        s.add(V, [[0, 1, 4], [1, 2, 5], [1, 5, 4], [2, 3, 5], [0, 6, 1], [1, 7, 2], [1, 6, 7], [2, 7, 3]], FLAT, col=q, smooth=True)
    def cloth(s, P, col, M=None): s.grid(np.asarray(P, float), FLAT, col=col, smooth=True, M=M)
    def merge_obozy(s, k, M=None, kind=WOOD):
        """телега и колёса из prep/obozy.py: там дерево без волокон, здесь с волокнами"""
        k.mats = [np.full(len(q), kind) for q in k.mats]; s.merge(k, M)


class Live(Kit):
    """та же Kit, но бревно, доска, труба, посуда и ком сразу рисуются по новым правилам: чуть кривые и мазками (ruka.py). Для всего, что камера видит вблизи; новую вещь начинать с неё.
    Мазок задаёт size: L длина, W ширина, cover сколько слоёв. С двух метров W около .011, с десяти .03 и один слой: дальше глаз не разберёт, а видеокарта платит за каждый мазок"""
    def __init__(s, seed=1, L=.12, W=.022, cover=1.3): super().__init__(seed); s.hands(); s.size(L, W, cover)
    def size(s, L, W, cover=1.3): s.how = dict(L=L, W=W, cover=cover); return s
    def near(s, col):
        """три близких тона вокруг одного: внутри вещи цвет почти один, а соседние вещи разные"""
        c = s.one(col); c = np.array(lin(c)) if isinstance(c, str) else np.asarray(c, float); c = c * s.g.uniform(.94, 1.06); return np.array([c * .86, c, c * 1.14])
    def log(s, a, b, r, r1=None, col=OLD, end=None, n=9, bend=0., M=None, shine=0.):
        a, b = np.asarray(a, float), np.asarray(b, float); r1 = r if r1 is None else r1; l = np.linalg.norm(b - a); m = int(np.clip(l / .45 + 2, 3, 9)); t = np.linspace(0, 1, m)[:, None]; P = a + (b - a) * t; d = (b - a) / l
        q = s.g.normal(0, max(bend * .8, min(.12 * r, .008)), (m, 3)); q -= (q @ d)[:, None] * d; q[0] = q[-1] = 0; P = P + q; R = r + (r1 - r) * t[:, 0]; s.pipe(P, R, s.near(col), M, max(n, 9), WOOD, shine=shine, **s.how)
        for p, q, rr in ((P[0], P[1], r), (P[-1], P[-2], r1)):
            if rr > .045: s.slab(p, nrm(p - q), rr * .97, s.near(end or CUT), M, .03, 10, 2, L=rr * .7, W=min(s.how['W'], rr * .34), cover=1.5, paint=lambda u, v, c: c * (.80 + .24 * u)[:, None])
            else: s.disc(p, nrm(p - q), rr * .98, s.near(end or col)[0], M, False, 9)
    def board(s, c, size, col=OLD, rot=None, M=None, taper=None): s.bar((0, 0, 0), size, s.near(col), s.where(c, rot, M), min(.005, .10 * min(size)), n=14, kind=WOOD, **s.how)
    def plain(s, c, size, col, rot=None, M=None, taper=None): s.bar((0, 0, 0), size, s.near(col), s.where(c, rot, M), min(.004, .08 * min(size)), 9., 16, **s.how)
    def where(s, c, rot_, M): m = at(*c, *(rot_ or ())); return m if M is None else np.asarray(M) @ m
    def rope(s, pts, r=.012, col=ROPE, n=6, M=None): s.pipe(pts, r, s.near(col), M, max(n, 6), **s.how)
    def tube(s, pts, rad, n=8, mat=FLAT, col=OLD, M=None, **k): s.pipe(pts, rad, s.near(col), M, max(n, 7), mat, **s.how)
    def turn(s, prof, n=16, col=OLD, M=None, kind=FLAT, **k): s.pot(prof, s.near(col), M, n, kind=kind, **s.how)
    def blob(s, c, r, col, n=(9, 13), M=None, wob=.04, kind=FLAT): s.lump(c, r, s.near(col), M, max(wob, .03), n, **s.how) if np.max(r) > s.how['W'] * 1.2 else Kit.blob(s, c, r, col, n, M, wob, kind)
    def cloth(s, P, col, M=None, along=0): P = ruka.put(P, M); c = s.near(col); s.grid(P, FLAT, col=s.under(c, .9), smooth=True); [s.brush(P, c, along=along, out=o, **s.how) for o in (1, -1)]
    def seen(s, *eye):
        """вещь видно только с одного места (страница): мазки на обратной стороне выбросить. eye в осях вещи"""
        for i, D in enumerate(s.dabs): e = nrm(np.asarray(eye, float) - D[:, :3]); s.dabs[i] = D[((e * D[:, 8:11]).sum(1) > -.25) | (D[:, 17] > .45)]
        s.dabs = [D for D in s.dabs if len(D)]
        return s
    def merge(s, o, M=None):
        """вещь внутри вещи: вместе с мазками и пятнами"""
        super().merge(o, M); m = np.eye(4) if M is None else np.asarray(M); R = m[:3, :3].T
        for D in getattr(o, 'dabs', ()): D = D.copy(); D[:, :3] = D[:, :3] @ R + m[:3, 3]; D[:, 4:7] = D[:, 4:7] @ R; D[:, 8:11] = D[:, 8:11] @ R; s.dabs.append(D)
        for q in getattr(o, 'spots', ()): q = q.copy(); q[:3] = q[:3] @ R + m[:3, 3]; q[4:7] = q[4:7] @ R; q[8:11] = q[8:11] @ R; s.spots.append(q)


class Over:
    """постройка из исходников поверх самой себя: её же функция собирает те же брусья и доски, но рисует их Live, на сантиметр толще. Старая сетка остаётся внутри и даёт тень. Так берём вблизи то, что собрано вместе с домами: крыльцо, колодец соседнего двора"""
    def __init__(s, k, grow=.011, fine=True): s.k = k; s.g = grow; s.fine = fine      # fine: брус мятый, иначе под мазками простая коробка: у крыльца триста досок
    def col(s, mat): n = A.NAMES[mat]; return BARK if n == 'bark' else IRONS if n == 'iron' else ('#2b231d', '#30271f') if n == 'dark' else NEW if n == 'end' else OLD
    def cyl(s, a, b, r0, r1=None, n=10, mat=0, capmat=None, M=None, **k): s.k.log(ruka.put(a, M), ruka.put(b, M), r0 + s.g, (r0 if r1 is None else r1) + s.g, s.col(mat))
    def tube(s, pts, rad, n=6, mat=0, M=None, **k):
        P = ruka.put(pts, M); m = len(P); R = np.broadcast_to(np.asarray(rad, float), (m,)) + s.g * min(1, np.max(rad) / .04); t = np.linspace(0, m - 1, max(m, 7)); P, R = np.stack([np.interp(t, range(m), P[:, i]) for i in range(3)], 1), np.interp(t, range(m), R); s.k.pipe(P, R, s.k.near(s.col(mat)), n=10, kind=WOOD, **s.k.how)
        if R[-1] > .05: s.k.slab(P[-1], nrm(P[-1] - P[-2]), R[-1] * .97, s.k.near(CUT), None, .03, 10, 2, L=R[-1] * .7, W=min(s.k.how['W'], R[-1] * .34), cover=1.5)
    def box(s, c, size, mat=0, rot=None, M=None, **k):
        n = A.NAMES[mat]; size = np.asarray(size, float) + 2 * s.g; m = s.k.where(c, rot, M)
        if n == 'glass': s.k.add([ruka.put((x * size[0] / 2, y * size[1] / 2, size[2] / 2), m) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [[0, 1, 2, 3]], GLASS, col='#33454a')
        elif n == 'dark': Kit.plain(s.k, (0, 0, 0), size - 2 * s.g - .03, '#2b231d', M=m)
        elif s.fine: s.k.bar((0, 0, 0), size, s.k.near(s.col(mat)), m, .005, 5., 14, kind=WOOD, **s.k.how)
        else: c = s.k.near(s.col(mat)); Kit.box(s.k, (0, 0, 0), size - s.g, WOOD, None, c[0], var=.5, M=m); s.k.grid = lambda *a, **k: None; s.k.bar((0, 0, 0), size, c, m, .005, 5., 14, **s.k.how); del s.k.grid
    def lathe(s, prof, n=16, mat=0, M=None, **k): s.k.pot([(r + s.g * .6 if r > .02 else r, z) for r, z in prof], s.k.near(s.col(mat)), M, max(n, 14), along=0, L=.07, W=.018, cover=1.4)


# ---------------------------------------------------------------- двор
@thing
def polennitsa():
    """поленница: колотые дрова торцами наружу, колья по краям, сверху доски от дождя"""
    k = Kit(3); L, D = 2.7, .52; z = .10
    for s in (-1, 1): k.log((-L / 2 - .1, s * .17, .05), (L / 2 + .1, s * .17, .05), .05, col=OLD)
    row = 0
    while z < 1.24:
        x = -L / 2 + (.02 if row % 2 else .09) + .02 * k.g.random(); top = 0
        while x < L / 2 - .06:
            r = k.g.uniform(.058, .092); kind = k.g.integers(0, 4); birch = k.g.random() < .45; a0 = k.g.uniform(0, TAU); side = '#d9d0c0' if birch else k.one(BARK); cut = k.one(('#c09c6c', '#b18b5e', '#c9a87a', '#a98258')); n = 9
            arc = TAU if kind == 0 else math.pi if kind < 3 else math.pi * .62; a = np.linspace(0, arc, n + (kind == 0)) + a0 + (0 if kind == 0 else -.2); pts = [(math.cos(t) * r, math.sin(t) * r) for t in (a[:-1] if kind == 0 else a)]
            if kind: q = np.array(pts); q -= (q.min(0) + q.max(0)) / 2; q *= 1.18; pts = [*map(tuple, q)]
            y0, y1 = -D / 2 + k.g.normal(0, .018), D / 2 + k.g.normal(0, .018); m = len(pts); F = np.array([(x + r + u, y0, z + r * .8 + v) for u, v in pts]); B = F + [0, y1 - y0, 0]; col = np.array(lin(cut)) * k.g.uniform(.85, 1.1)
            for i in range(m):
                j = (i + 1) % m; raw = kind and i == m - 1; k.add([F[i], F[j], B[j], B[i]], [[0, 1, 2, 3]], WOOD, uv=[[0, i * .05], [0, i * .05 + .05], [D, i * .05 + .05], [D, i * .05]], col=col * .85 if raw else side)
            for V in (F, B): c = V.mean(0); k.add([c, *V], [[0, 1 + i, 1 + (i + 1) % m] for i in range(m)], FLAT, col=np.array([col * .72] + [col * (1. if i % 3 else .86) for i in range(m)]))
            x += 2 * r * (.98 if kind == 0 else .86) + .012
        z += .122; row += 1
    for x in (-L / 2 - .07, L / 2 + .09):
        for s in (-1, 1): k.log((x, s * .16, 0), (x + .02 * s, s * .17, 1.55 + .1 * k.g.random()), .035, .028, bend=.01)
    for i, y in enumerate((-.21, .02, .25)): k.board((.05 * i, y, z + .10 + .012 * i), (L + .35 - .1 * i, .25, .028), rot=(.10, .012 * (i - 1), .01 * i))
    k.blob((-.7, 0, z + .17), (.11, .09, .06), '#8d8a84', (6, 9), wob=.06); k.blob((.8, .05, z + .17), (.10, .12, .055), '#7d7a75', (6, 9), wob=.07); k.litter(0, -.7, 1.0, 40, ('#b39670', '#a08258', '#6b5644')); return k


@thing
def koloda():
    """колода с топором, вокруг расколотые поленья и щепа"""
    k = Kit(5); k.log((0, 0, 0), (.02, 0, .52), .30, .285, BARK, '#d2a871', 14); 
    for a in (.5, 2.4, 4.1): k.log((.27 * math.cos(a), .27 * math.sin(a), .10), (.44 * math.cos(a), .44 * math.sin(a), .0), .08, .03, BARK)
    M = at(.05, .02, .50, 0, -.62, .5); k.tube([(0, 0, .03), (.24, 0, .05), (.50, 0, .02), (.62, 0, .045)], [.020, .017, .018, .024], 7, WOOD, col='#c39a62', M=M); k.poly([(-.05, .06), (.05, .07), (.045, -.02), (.085, -.12), (-.085, -.12), (-.05, -.02)], .026, FLAT, M=M @ at(0, 0, .02), col='#6e6a66')
    def split(x, y, rz, tilt, z=.085):
        r, L = k.g.uniform(.09, .12), .46; cut = np.array(lin(k.one(NEW))); a = np.linspace(-.15, math.pi * .75, 7); pts = [(0, 0)] + [(math.cos(t) * r, math.sin(t) * r) for t in a]; q = np.array(pts) - np.mean(pts, 0); M = at(x, y, z, tilt, 0, rz); F = np.array([(-L / 2, u, v) for u, v in q]); B = F + [L, 0, 0]; m = len(q)
        for i in range(m): j = (i + 1) % m; k.add([F[i], F[j], B[j], B[i]], [[0, 1, 2, 3]], WOOD, uv=[[0, i * .06], [0, i * .06 + .06], [L, i * .06 + .06], [L, i * .06]], col='#ded5c5' if 0 < i < m - 1 else cut, M=M)
        for V in (F, B): k.add([V.mean(0), *V], [[0, 1 + i, 1 + (i + 1) % m] for i in range(m)], FLAT, col=cut * .85, M=M)
    for q in ((.62, .20, .4, .5), (.55, -.35, 1.7, 2.1), (-.50, .48, 2.6, .2), (-.72, -.10, .2, 1.5), (.15, -.66, .9, 3.0), (.86, -.10, 2.2, 1.0), (.10, .72, 1.3, .3), (-.42, -.58, 2.9, 2.4)): split(*q)
    split(.70, .02, 1.2, .6, .23); k.litter(0, 0, 1.15, 110, (*NEW, '#c4a884'), .10, .020); return k


@thing
def telega():
    """телега с поднятыми оглоблями, на них висит расписная дуга"""
    k = Kit(2); k.merge_obozy(obozy.telega())
    top = np.array([2.35, 0, 3.05]); tips = []
    for s in (-1, 1): a = np.array([1.02, s * .46, .56]); b = top + [.16, s * .22, .1]; tips.append(b); k.tube([a, a * .5 + b * .5 + [.10, s * .05, 0], b], [.036, .034, .026], 7, WOOD, col=OLD[1])
    k.rope([tips[0] - [.10, 0, .22], tips[1] - [.10, 0, .22]], .016); k.rope([tips[0] - [.12, 0, .26], (2.05, 0, 2.2), tips[1] - [.12, 0, .26]], .012)
    a = np.linspace(0, math.pi, 17); M = at(2.06, 0, 2.62, 0, .55, 0) @ at(0, 0, 0, math.pi); P = np.stack([0 * a, .40 * np.cos(a), .92 * np.sin(a) ** .82], 1); R = [.042 + .020 * math.sin(q) for q in a]; k.tube(P, R, 9, FLAT, col='#96402f', M=M)
    for i in (3, 6, 8, 10, 13): u = P[i + 1] - P[i - 1]; k.tube([P[i] - u * .10, P[i] + u * .10], R[i] + .006, 9, FLAT, col='#c9a95e' if i != 8 else '#e6dfd0', M=M)
    g = k.g; n = 130; k.stems(np.c_[g.uniform(-1.3, 1.1, n), g.uniform(-.38, .38, n), np.full(n, .77)], np.c_[g.normal(0, 1, n), g.normal(0, 1, n), g.uniform(.05, .4, n)], np.tile([0, 0, 1.], (n, 1)), .30, .016, RYE); return k


@thing
def telega_bez_kolesa():
    """телега без колеса: угол лёг на чурбак, колесо стоит рядом"""
    k = Kit(2); M = at(0, 0, .02, .085, .05, 0); k.merge_obozy(obozy.telega((3,)), M); k.log((-.78, .76, 0), (-.78, .74, .36), .17, .16, BARK, n=11)
    for s, L in ((-1, 3.1), (1, 2.7)): k.tube([(1.0, s * .46, .54), (2.2, s * .50, .22), (1.0 + L, s * .54, .04)], [.036, .034, .026], 7, WOOD, col=OLD[2])
    w = obozy.Kit(); obozy.wheel(w, 0, 0, .46); k.merge_obozy(w, at(-1.62, .42, .0, .30, 0, 1.15)); k.board((.1, -.05, .80), (.9, .22, .03), NEW, (0, .02, .2)); k.board((.0, .2, .82), (1.1, .16, .03), NEW, (0, .02, -.1)); return k


@thing
def rozvalni():
    """расписные сани до зимы: полозья на брёвнышках, борта красные с травяным узором"""
    k = Kit(4); red, line, gr = '#8c4032', '#c4a65e', '#3b5f55'
    for x in (-.75, .75): k.log((x, -.62, .10), (x + .04, .64, .10), .10, col=BARK, n=9)
    for s in (-1, 1):
        k.tube([(-1.25, s * .42, .245), (-.4, s * .42, .235), (.8, s * .42, .235), (1.25, s * .42, .30), (1.55, s * .41, .52), (1.62, s * .40, .78), (1.50, s * .39, .93)], [.035, .038, .038, .036, .034, .030, .026], 7, WOOD, col=OLD[1])
        for x in (-1.0, -.35, .3, .9): k.log((x, s * .42, .25), (x, s * .40, .58), .028, col=OLD)
        k.tube([(-1.15, s * .42, .58), (1.45, s * .40, .60)], .030, 6, WOOD, col=OLD[0])
        side = [(-1.22, .60), (-1.42, 1.22), (-1.20, 1.30), (-.82, 1.10), (-.30, .96), (.50, .92), (1.05, 1.02), (1.32, 1.24), (1.42, 1.20), (1.36, .60)]; Y = at(0, s * .47, 0, -s * .10); k.poly(side, .035, WOOD, M=Y, col=red); k.tube([(x, 0, z) for x, z in side[1:9]], .022, 6, FLAT, col=line, M=Y); o = s * .022
        for x0 in (-.95, -.30, .35, .95):      # по борту кони и травы: завиток и цветок
            z0 = .80 if abs(x0) < .5 else .84; a = np.linspace(0, 4.4, 9); k.tube([(x0 - .12 + (.03 + .022 * t) * math.cos(t), o, z0 + (.03 + .022 * t) * math.sin(t)) for t in a], .010, 4, FLAT, col=line, M=Y)
            for q in range(5): t = q * TAU / 5; k.blob((x0 + .13 + .042 * math.cos(t), o, z0 + .042 * math.sin(t)), (.026, .010, .026), WHITE, (4, 6), M=Y)
            k.blob((x0 + .13, o * 1.2, z0), (.022, .012, .022), line, (4, 6), M=Y)
    for y in np.linspace(-.36, .36, 5): k.board((.08, y, .635), (2.55, .165, .03), OLD)
    k.box((-1.30, 0, .96), (.05, .92, .66), WOOD, (0, -.30, 0), gr); k.tube([(-1.41, -.50, 1.24), (-1.44, 0, 1.36), (-1.41, .50, 1.24)], .028, 6, FLAT, col=line); k.box((1.38, 0, .86), (.04, .84, .50), WOOD, (0, .18, 0), gr)
    k.box((-.86, 0, .84), (.42, .84, .10), FLAT, None, '#6b4a34'); g = k.g; n = 170; k.stems(np.c_[g.uniform(-.6, 1.2, n), g.uniform(-.36, .36, n), np.full(n, .66)], np.c_[g.normal(0, 1, n), g.normal(0, 1, n), g.uniform(.05, .5, n)], np.tile([0, 0, 1.], (n, 1)), .28, .016, HAY); return k


def tub(k, x, y, r0, r1, h, col, water=None, hoops=(.14, .5, .86), n=18, z=0, M=None, belly=0.):
    """клёпка разного тона, обручи, вода внутри"""
    M = at(x, y, z) if M is None else M
    if isinstance(k, Live):
        R = lambda t: r0 + (r1 - r0) * t + belly * math.sin(math.pi * t); f = k.g.uniform(.84, 1.14, n); s = k.how; T = np.linspace(0, 1, 6)
        k.pot([(R(t), h * t) for t in T], k.near(col), M, max(n, 16), .010, .004, s['L'], min(s['W'], R(.5) * TAU / n * .42), s['cover'], along=0, kind=WOOD, paint=lambda u, v, c: c * f[(v * n).astype(int) % n][:, None])
        k.pot([(R(1) - .004, h), (R(1) - .026, h - .004), (R(.6) - .03, h * .6), (R(.12) - .03, h * .1), (0, h * .1)], k.near(OLD[4]) * .55, M, 14, .008, 0, s['L'], s['W'], 1.)
        for j in range(n): t = j * TAU / n + .02; k.trail(ruka.put([(R(u) * math.cos(t), R(u) * math.sin(t), h * u) for u in (.02, .5, .98)], M), np.tile(M[:3, :3] @ [math.cos(t), math.sin(t), 0], (3, 1)), '#3a3029', s['L'], .16 * s['W'], 0, lay=.004)
        k.hoop(M, R(1) - .012, h, k.near(col)[2], .05, .013, 0, face=.1)
        for t in hoops: w = min(.024, h * .045); k.pot([(R(t) + .003, h * t - w), (R(t) + .017, h * t - w * .8), (R(t) + .017, h * t + w * .8), (R(t) + .003, h * t + w)], IRONS, M, max(n, 16), .006, 0, .07, w * .60, 2.4, shine=.15)      # обруч выше мазков клёпки, иначе они его перекроют
        if water: k.disc(np.array([0, 0, h * water]), np.array([0, 0, 1.]), R(water) - .02, '#2c3a3c', M, False, 16); k.mats[-1][:] = GLASS
        return
    a = np.linspace(0, TAU, n + 1); T = np.linspace(0, 1, 6); R = lambda t: r0 + (r1 - r0) * t + belly * math.sin(math.pi * t)
    for i in range(n):
        c = np.array(lin(k.one(col))) * k.g.uniform(.86, 1.12); P = np.array([[(R(t) * math.cos(b), R(t) * math.sin(b), h * t) for b in (a[i] + .012, a[i + 1] - .012)] for t in T]); k.grid(P, WOOD, uv=np.stack([np.repeat(T[:, None] * h, 2, 1) + i, np.tile([0, .1], (6, 1)) + i], -1), col=c, smooth=True, M=M)
    k.turn([(R(1), h), (R(1) - .028, h), (R(.6) - .03, h * .6), (R(.12) - .03, h * .1)], n, OLD[4], M)
    for t in hoops: k.turn([(R(t) + .002, h * t - .022), (R(t) + .012, h * t - .018), (R(t) + .012, h * t + .018), (R(t) + .002, h * t + .022)], n, IRON, M)
    if water: k.disc(np.array([0, 0, h * water]), np.array([0, 0, 1.]), R(water) - .02, '#2c3a3c', M, False, 16); k.mats[-1][:] = GLASS


@thing
def bochka():
    """бочка с водой под скатом крыши, рядом ведро и ковш на краю"""
    k = Kit(7); 
    for s in (-1, 1): k.board((0, s * .2, .05), (.75, .14, .10), OLD)
    tub(k, 0, 0, .30, .30, .92, OLD, .90, (.08, .30, .70, .92), 18, .10, belly=.075); M = at(.24, .12, 1.03, 0, .25, .5); k.turn([(.012, -.055), (.055, -.045), (.075, 0), (.070, .02), (.060, 0), (.02, -.03)], 10, '#b8854a', M); k.tube([(.06, 0, .01), (.20, 0, .05), (.36, 0, .04)], [.014, .012, .015], 6, WOOD, col='#b8854a', M=M)
    tub(k, .62, -.28, .125, .165, .27, NEW, .8, (.2, .82), 12); a = np.linspace(0, math.pi, 9); k.rope(np.stack([.62 + .165 * np.cos(a), -.28 + .10 * np.sin(a), .27 + .15 * np.sin(a)], 1), .009, IRON); return k


@thing
def kadki():
    """две кадки и ушат сушатся на солнце вверх дном, рядом корыто для стирки"""
    k = Kit(17); tub(k, 0, 0, .34, .29, .52, NEW, None, (.16, .80)); k.turn([(.004, .50), (.27, .50), (.28, .52)], 16, OLD[0]); tub(k, .70, .22, .27, .22, .42, OLD, None, (.18, .78), 16); k.turn([(.004, .40), (.20, .40), (.215, .42)], 16, OLD[2], at(.70, .22))
    tub(k, 0, 0, .19, .25, .38, OLD, None, (.2, .8), 14, M=at(.42, -.50, .24, 1.35, 0, .4)); return k


@thing
def stan():
    """ткацкий стан под навесом: белая основа, полотно с красным узором, валик, скамья"""
    k = Kit(9)
    for x, z in ((-1.35, 2.02), (1.35, 2.48)):
        for s in (-1, 1): k.log((x, s * 1.35, 0), (x, s * 1.33, z), .065, .055, BARK, bend=.012)
        k.log((x, -1.62, z + .05), (x, 1.62, z + .05), .06, col=OLD)
    for y in (-1.3, 0, 1.3): k.log((-1.75, y, 2.02), (1.72, y, 2.62), .045, col=OLD)
    for i, y in enumerate(np.linspace(-1.62, 1.62, 14)): k.board((0, y, 2.40 + .018 * (i % 2)), (3.72 + .1 * k.g.normal(), .245, .026), OLD, (0, -.170, .006 * k.g.normal()))
    w = OLD[0], OLD[2]
    for s in (-1, 1):
        y = s * .62; k.board((-.62, y, .50), (.09, .08, 1.0), w); k.board((.62, y, .86), (.10, .08, 1.72), w); k.board((0, y, .34), (1.42, .07, .10), w); k.board((.02, y, .94), (1.30, .07, .09), w); k.board((.20, y, 1.66), (.98, .07, .08), w)
    for x, z, r in ((-.66, .90, .055), (.70, .98, .07)): k.log((x, -.78, z), (x, .78, z), r, col=NEW, n=10)
    k.log((-.58, -.60, .44), (-.58, .60, .44), .085, col=NEW, n=12); y = np.linspace(-.46, .46, 5); warp = lambda x0, z0, x1, z1, c: k.cloth([[(x0, b, z0) for b in y], [(x1, b, z1) for b in y]], lin(c))
    warp(-.10, .985, .70, 1.05, '#e9e4d6'); stripes = [(0, WHITE), (.10, RED), (.15, WHITE), (.20, RED), (.34, WHITE), (.40, RED), (.45, WHITE), (.56, '#a52f27'), (.70, WHITE), (.76, RED), (.80, WHITE), (.90, RED), (1, RED)]
    for (a, c), (b, _) in zip(stripes[:-1], stripes[1:]): f = lambda t: (-.10 - .56 * t, .985 - .03 * t); warp(*f(a), *f(b), c)
    for t0, t1, c in ((0, .35, WHITE), (.35, .55, RED), (.55, 1, WHITE)): f = lambda t: (-.715, .90 - .42 * t); warp(*f(t0), *f(t1), c)
    a = np.linspace(0, TAU, 13)
    for y0, y1, c in ((-.46, -.30, WHITE), (-.30, -.24, RED), (-.24, .24, WHITE), (.24, .30, RED), (.30, .46, WHITE)): k.grid(np.stack([np.stack([-.58 + .125 * np.cos(a), 0 * a + q, .44 + .125 * np.sin(a)], 1) for q in (y0, y1)]), FLAT, col=c, smooth=True)
    for x in (.18, .30):      # ремизки и бёрдо на верёвках
        for z in (.86, 1.20): k.log((x, -.52, z), (x, .52, z), .016, col=NEW, n=6)
        for b in np.linspace(-.44, .44, 19): k.rope([(x, b, .87), (x, b, 1.19)], .005, '#d9cfb8', 3)
        for s in (-1, 1): k.rope([(x, s * .4, 1.20), (.24, s * .4, 1.66)], .008)
    for s in (-1, 1): k.board((-.02, s * .54, 1.30), (.04, .05, .80), NEW)
    k.board((-.02, 0, .93), (.05, 1.16, .07), NEW); k.board((-.02, 0, 1.12), (.05, 1.16, .05), NEW)
    k.board((-1.08, 0, .50), (.28, 1.2, .045), OLD)
    for s in (-1, 1): k.board((-1.08, s * .48, .24), (.22, .05, .48), OLD)
    for y_, c in ((-.95, RED), (-.95, WHITE), (.95, '#2d4a6e')): k.turn([(.012, 0), (.07, .05), (.085, .13), (.06, .22), (.012, .26)], 10, c, at(.9 + (.2 if c == WHITE else 0), y_, 0))
    return k


@thing
def lestnitsa():
    """приставная лестница: прислонена в сторону минус x, верх на высоте 4.1"""
    k = Live(6, .15, .024, 1.1); [k.touch(0, s * .27, .015, .10, dark=.85) for s in (-1, 1)]; a, b = np.array([0, 0, 0.]), np.array([-1.35, 0, 4.1])
    for s in (-1, 1): k.log(a + [0, s * .27, 0], b + [0, s * .20, 0], .040, .030, OLD, bend=.012, n=7)
    for i in range(11): t = (i + .7) / 11.4; p = a + (b - a) * t; w = .27 - .07 * t + .05; k.log(p + [0, -w, 0], p + [0, w, .008 * k.g.normal()], .019, col=NEW if i in (3, 7) else OLD, n=6)
    return k


@thing
def soha():
    """соха: рассоха с двумя железными сошниками, рукояти, оглобли легли на землю"""
    k = Kit(8); w = '#8a745a'
    k.tube([(-.62, 0, .98), (-.42, 0, .86), (-.18, 0, .52), (.02, 0, .24), (.16, 0, .14)], [.045, .05, .065, .075, .06], 8, WOOD, col=w)
    for s in (-1, 1):
        k.tube([(.02, s * .02, .26), (.14, s * .10, .16), (.24, s * .13, .08)], [.05, .045, .035], 7, WOOD, col=w); k.poly([(-.05, .06), (.20, -.085), (-.05, -.045)], .016, FLAT, M=at(.27, s * .135, .075, 0, .22, s * .10) @ at(0, 0, 0, s * .7), col='#6a6763')
        k.tube([(-.52, 0, .92), (-.66, s * .20, .98), (-.80, s * .34, 1.02)], [.032, .028, .026], 6, WOOD, col=w); k.tube([(-.05, s * .06, .52), (.7, s * .36, .56), (1.6, s * .40, .34), (2.55, s * .36, .05)], [.036, .034, .030, .024], 7, WOOD, col=OLD[0])
    k.log((-.02, -.30, .56), (-.02, .30, .56), .030, col=OLD); k.log((1.0, -.40, .50), (1.0, .40, .50), .024, col=OLD); k.rope([(-.30, 0, .74), (-.02, .1, .56), (.10, .02, .20)], .016); k.rope([(-.30, 0, .74), (-.02, -.1, .56), (.10, -.02, .20)], .016); k.board((-.02, .05, .20), (.26, .14, .02), OLD, (.6, .4, 0)); k.litter(.1, 0, .5, 16, ('#5a4634', '#6c5640'), .12, .05); return k


@thing
def borona():
    """деревянная борона стоит у стены (стена позади, y = 0), зубья наружу"""
    k = Kit(10); M = at(0, -.42, 0, -.30)
    for i in range(5): x = -.62 + .31 * i; k.log((x, 0, .04 + .02 * (i % 2)), (x + .02, 0, 1.42), .030, col=OLD, M=M); k.log((-.74, -.052, .16 + .28 * i), (.74, -.052, .17 + .28 * i), .027, col=OLD, M=M)
    for i in range(5):
        for j in range(5): p = np.array([-.62 + .31 * i, -.026, .165 + .28 * j]); k.log(p + [0, .03, 0], p + [.0, -.25, -.02], .019, .008, NEW[1], n=5, M=M); k.rope([p + [-.04, -.05, -.04], p + [.04, -.06, .04]], .016, ROPE, 4, M)
    k.tube([(-.62, 0, 1.42), (-.3, -.02, 1.62), (.3, -.02, 1.62), (.62, 0, 1.42)], .026, 6, WOOD, col=OLD[1], M=M); return k


@thing
def grabli():
    """грабли, вилы, коса и цеп прислонены к стене (стена позади, y = 0)"""
    k = Kit(12); W = '#b39367'
    def lean(x, L, dx, r=.017): a = np.array([x, -.52, 0]); b = np.array([x + dx, -.04, L]); k.log(a, b, r, r * .85, W, n=6); return a, b
    a, b = lean(-.62, 1.85, .10); d = nrm(b - a); k.board(b + d * .02, (.66, .05, .045), NEW, (-.26, .05, 0))
    for i in range(9): p = b + [(-.29 + .0725 * i) * .998, 0, .015 * (i - 4) * .1]; k.log(p, p + [0, -.13, .03], .010, .006, NEW, n=5)
    for s in (-1, 1): k.tube([b - d * .34, b + [s * .20, -.01, .0]], .010, 5, WOOD, col=W)
    a, b = lean(-.10, 1.45, -.03, .02); d = nrm(b - a)      # деревянные вилы-тройчатки
    for q in (-1, 0, 1): k.tube([b - d * .02, b + d * .16 + [q * .10, -.02, 0], b + d * .36 + [q * .135, -.06, 0], b + d * .56 + [q * .14, -.13, 0]], [.020, .016, .013, .007], 6, WOOD, col=W)
    a, b = lean(.42, 1.72, .10, .02); k.tube([a * .45 + b * .55, a * .45 + b * .55 + [.05, -.14, .02], a * .45 + b * .55 + [.16, -.16, .03]], .014, 6, WOOD, col=W)      # коса: лезвие дугой вбок
    t = np.linspace(0, 1, 10); mid = np.stack([b[0] - .02 - .82 * t, b[1] - .03 - .05 * np.sin(t * 2), b[2] + .02 - .28 * t ** 1.8], 1); wd = .062 * (1 - t ** 3) + .004; k.grid(np.stack([mid, mid - np.c_[0 * t, 0 * t, wd]], 1), FLAT, col='#8b8a88', smooth=True); k.tube(mid, .009, 5, FLAT, col='#5b5957')
    a, b = lean(.78, 1.60, -.04, .018); k.rope([b, b + [.03, -.03, .05], b + [.07, -.05, -.02]], .012, '#5b4030'); k.log(b + [.07, -.05, -.02], b + [.12, -.10, -.62], .026, .030, W, n=7); return k


@thing
def koryto():
    """долблёная колода с водой: из неё пьют лошади"""
    k = Live(13, .16, .026, 1.2); L, r = 2.9, .30; k.touch(0, 0, .015, 1.35, .30, dark=.55); [k.touch(x, 0, .015, .19, .50, dark=.8) for x in (-.95, .95)]
    for x in (-.95, .95): k.log((x, -.38, .11), (x + .03, .40, .11), .115, col=BARK, n=9)
    X = np.linspace(-L / 2, L / 2, 9); a = np.linspace(math.pi, TAU, 9); wob = lambda x: 1 + .03 * math.sin(3 * x + 1); O = np.array([[(x, r * wob(x) * math.cos(t), .50 + r * .92 * wob(x) * math.sin(t)) for t in a] for x in X]); I = np.array([[(x * .90, r * .76 * math.cos(t), .50 + r * .62 * math.sin(t)) for t in a] for x in X]); uv = lambda f: np.stack([np.repeat(X[:, None], 9, 1), np.tile(a * f, (9, 1))], -1)
    k.grid(O, WOOD, uv(r), OLD[1]); k.grid(I, WOOD, uv(.2), OLD[4], flip=True); k.brush(O, k.near(OLD[1]), out=1, **k.how); k.brush(I, k.near(OLD[4]), out=-1, **k.how); [k.trail((O[:, s] + I[:, s]) / 2, [(0, 0, 1.)] * 9, k.near(OLD[2]), .16, .028, 0) for s in (0, 8)]
    for s in (0, 8): k.grid(np.stack([O[:, s], I[:, s]], 1), WOOD, col=OLD[2], smooth=False)
    for e in (0, 8): c = np.array([X[e] * .95, 0, .5]); k.grid(np.stack([O[e], I[e]], 0), WOOD, col=NEW[1], smooth=False); k.add([(X[e] * .9, 0, .5), *I[e]], [[0, 1 + i, 2 + i] for i in range(8)], WOOD, col=OLD[4]); k.add([(X[e], 0, .5), *O[e]], [[0, 1 + i, 2 + i] for i in range(8)], WOOD, col=OLD[0])
    k.add([(-1.28, -.215, .45), (1.28, -.215, .45), (1.28, .215, .45), (-1.28, .215, .45)], [[0, 1, 2, 3]], GLASS, col='#2f3f42'); k.litter(0, -.7, .8, 18, HAY, .2, .012); return k


@thing
def koleso():
    """старое колесо прислонено к плетню или стене (стена позади, y = 0)"""
    k = Kit(14); w = obozy.Kit(); obozy.wheel(w, 0, 0, .52); k.merge_obozy(w, at(0, -.30, .05, -.27, 0, 0)); return k


@thing
def uli():
    """ульи-колоды: долблёные брёвна под крышками из соломы, дранки и доски с камнем"""
    k = Live(15, .16, .028, 1.1)
    for i, (x, y, h, r, tilt, cap) in enumerate(((-.95, .10, 1.10, .25, .03, 0), (0, -.05, 1.28, .28, -.04, 1), (.98, .12, .98, .24, .05, 2))):
        for s in (-1, 1): k.log((x - .34, y + s * .17, .07), (x + .34, y + s * .17, .07), .07, col=BARK, n=8)
        k.board((x, y, .165), (.66, .60, .05), OLD); k.touch(x, y, .01, .50, .46, dark=.85); k.touch(x, y, .195, r * 1.25, dark=.8)
        M = at(x, y, .19, tilt, tilt * .6, .22 * (i - 1)); k.log((0, 0, 0), (0, 0, h), r * 1.04, r, ('#8b7458', '#7a644c', '#96805f')[i], n=14, M=M)
        k.plain((0, -r * 1.00, h * .52), (.20, .09, h * .60), '#33251a', M=M); k.board((0, -r * 1.04 - .02, h * .52), (.165, .07, h * .55), '#b09468', M=M); k.plain((0, -r * 1.04 - .058, h * .40), (.10, .008, .035), '#130c08', M=M); k.board((0, -r * 1.04 - .09, h * .36), (.20, .10, .022), OLD[2], M=M)
        for z in (.30, .74): k.board((0, -r * 1.04 - .055, h * z), (.21, .03, .045), OLD[4], M=M)
        for z in (.12, h - .12): k.turn([(r * 1.045, z - .014), (r * 1.075, z), (r * 1.045, z + .014)], 14, ROPE, M)
        if cap == 0:
            n = 150; q = k.g.uniform(0, TAU, n); t = k.g.uniform(0, 1, n) ** .7; k.turn([(r * 1.35, h - .10), (r * .9, h + .16), (.05, h + .42)], 14, RYE[1], M, STRAW); p = np.c_[r * 1.36 * t * np.cos(q), r * 1.36 * t * np.sin(q), h + .43 - .53 * t]; o = np.c_[np.cos(q), np.sin(q), 0 * q + .6]; k.stems(p, np.c_[np.cos(q) * .55, np.sin(q) * .55, 0 * q - .8], o, .26, .022, RYE, M); k.turn([(.055, h + .36), (.065, h + .40), (.055, h + .44)], 8, ROPE, M)
        elif cap == 1:
            for s in (-1, 1):
                for j in range(4): k.board((-.33 + .22 * j, s * .19, h + .11 - .004 * j), (.21, .46, .022), OLD, (s * -.52, 0, 0), M=M)
        else: k.board((0, 0, h + .03), (.62, .58, .05), OLD, (.05, .04, .1), M=M); k.blob((.03, .02, h + .12), (.15, .12, .085), '#8b8880', (7, 10), M, .07)
    return k


@thing
def pugalo(hat='шляпа'):
    """пугало: рваная рубаха на кресте, солома из рукавов, барская шляпа с лентой"""
    k = Kit(16); k.log((0, 0, 0), (.02, 0, 2.15), .040, .032, OLD, bend=.012); k.log((0, -.92, 1.50), (.02, .92, 1.56), .028, col=OLD); shirt, coat = '#cfc3a8', '#6a5140'
    a = np.linspace(0, TAU, 15); prof = [(.66, .27, .34), (.80, .25, .31), (1.05, .20, .25), (1.30, .19, .27), (1.50, .15, .26), (1.62, .08, .13)]      # тулово: высота, полуглубина, полуширина
    k.grid(np.array([[(d * math.cos(t) * (1 + .12 * math.sin(5 * t + z * 4)), w * math.sin(t) * (1 + .08 * math.sin(4 * t)), z - (.12 * abs(math.sin(3.5 * t)) if z < .7 else 0)) for t in a] for z, d, w in prof]), FLAT, col=lin(shirt), smooth=True)
    for s in (-1, 1):
        S = [(s * .16, 1.55, .115), (s * .40, 1.56, .12), (s * .62, 1.55, .115), (s * .80, 1.54, .13)]; k.grid(np.array([[(r * math.cos(t) * .8, y, z + r * math.sin(t) - .06 * abs(math.sin(2 * t)) * (abs(y) > .7) - r * .35) for t in a] for y, z, r in S]), FLAT, col=lin(shirt), smooth=True, flip=s < 0)
        n = 26; k.stems(np.c_[k.g.normal(0, .05, n), np.full(n, s * .76), 1.51 + k.g.normal(0, .04, n)], np.c_[k.g.normal(0, .25, n), np.full(n, float(s)), k.g.normal(-.25, .25, n)], np.tile([1., 0, .3], (n, 1)), .30, .013, RYE)
        G = [[(.17 + .02 * j, s * (.05 + .06 * j), 1.56 - .02 * j), (.25, s * (.10 + .10 * j), 1.12), (.33 + .02 * j, s * (.14 + .12 * j), .72 - .05 * (j % 2))] for j in range(3)]; k.cloth(G, lin(coat)); k.cloth([[(-.17, s * .03 * j * 5, 1.57), (-.24, s * .05 * j * 4, 1.1), (-.31, s * .05 * j * 5, .66 - .06 * (j % 2))] for j in range(3)], lin(coat))      # старая жилетка нараспашку
        k.grid(np.array([[((.21 + .01 * i) * math.cos(t), s * .28 + s * .012 * i + .02 * math.sin(t), 1.18 + .20 * math.sin(t) + .0 * i) for t in np.linspace(0, TAU, 11)] for i in range(2)]), FLAT, col=lin(coat))
    n = 40; q = k.g.uniform(0, TAU, n); k.stems(np.c_[.20 * np.cos(q), .26 * np.sin(q), np.full(n, .72)], np.c_[np.cos(q) * .3, np.sin(q) * .3, 0 * q - 1], np.c_[np.cos(q), np.sin(q), 0 * q], .26, .013, RYE); k.rope([(.21 * math.cos(t), .27 * math.sin(t), 1.02 + .01 * math.sin(3 * t)) for t in a], .018); k.rope([(.21, .05, 1.02), (.27, .08, .86), (.26, .06, .74)], .014)
    H = at(.03, 0, 1.80, 0, .08, .1); k.blob((0, 0, 0), (.145, .135, .175), '#c8ad7c', (9, 13), H, .03)
    for s in (-1, 1): k.blob((.135, s * .055, .035), (.016, .024, .026), '#2a1d14', (4, 6), H)
    k.plain((.142, 0, -.045), (.012, .09, .014), '#7d2a24', M=H); k.rope([(.09 * math.cos(t), .085 * math.sin(t), -.16) for t in a], .016, M=H)
    n = 34; q = k.g.uniform(0, TAU, n); k.stems(np.c_[.12 * np.cos(q), .11 * np.sin(q), np.full(n, .08)], np.c_[np.cos(q) * .6, np.sin(q) * .6, 0 * q - .7], np.c_[np.cos(q), np.sin(q), 0 * q + .3], .19, .012, RYE, H)
    if hat == 'шляпа':      # соломенное канотье барина: светлое, с красной лентой
        T = H @ at(-.01, .01, .115, .10, -.12); k.turn([(.145, 0), (.30, .012), (.305, .028), (.155, .030), (.150, .16), (.135, .172), (.004, .176)], 20, '#e4d2a0', T); k.turn([(.158, .034), (.160, .095), (.152, .098)], 20, RED, T); k.cloth([[(-.158, .02, .09), (-.19, .05, .05)], [(-.158, -.03, .045), (-.20, .02, .01)], [(-.24, -.02, .02), (-.30, .06, -.06)], [(-.30, -.05, -.06), (-.36, .05, -.15)]], lin(RED), T)
    else: T = H @ at(0, 0, .30, math.pi, .10); k.turn([(.004, 0), (.10, .005), (.16, .07), (.185, .15), (.15, .24), (.135, .27), (.155, .30), (.145, .30), (.125, .26)], 18, '#b5653a', T); k.turn([(.186, .13), (.190, .15), (.186, .17)], 18, '#e6d6b4', T)
    return k


@thing
def pugalo_gorshok(): return pugalo('горшок')


# ---------------------------------------------------------------- зелень у изб
@thing
def podsolnuhi():
    """подсолнухи кучкой, головы повёрнуты в одну сторону (плюс x)"""
    k = Kit(18); green = ('#5d7a34', '#6b8a3c', '#4d6b30')
    for i, (x, y, h, R) in enumerate(((0, 0, 2.35, .21), (-.32, .42, 2.05, .18), (.28, -.40, 1.85, .20), (-.38, -.34, 2.55, .17), (.34, .36, 1.62, .16), (-.10, .88, 1.75, .19), (.02, -.88, 2.0, .17))):
        lean = k.g.normal(0, .06, 2); top = np.array([x + lean[0] + .10, y + lean[1], h]); k.tube([(x, y, 0), (x + lean[0] * .4, y + lean[1] * .4, h * .55), (x + lean[0], y + lean[1], h * .96), top], [.024, .021, .017, .014], 6, FLAT, col='#6f8a42')
        for j in range(7): t = .16 + .115 * j; a = j * 2.4 + i; c = (x + lean[0] * t, y + lean[1] * t, h * t); L = .34 - .16 * abs(t - .45); d = (math.cos(a), math.sin(a), .25); q = np.array(c) + np.array(d) * .10; k.tube([c, q], .008, 4, FLAT, col='#6f8a42'); k.leaf(q, (math.cos(a), math.sin(a), -.22), (0, 0, 1), L, L * .86, k.one(green))
        d = nrm(np.array([1, k.g.normal(0, .22), k.g.uniform(-.28, .18)])); u = nrm(np.cross(d, [0, 0, 1])); w = np.cross(u, d); c = top + d * .03
        for ring, (n, r0, r1, wd, col, z) in enumerate(((17, .62, 1.62, .30, '#cf9a2c', .00), (15, .60, 1.42, .28, '#dfb443', .018))):
            for j in range(n): a = TAU * (j + .5 * ring) / n + k.g.normal(0, .05); e = u * math.cos(a) + w * math.sin(a); s = -u * math.sin(a) + w * math.cos(a); l = r1 * k.g.uniform(.92, 1.08); k.add([c + (e * r0 - s * wd * .22) * R + d * z, c + (e * r0 + s * wd * .22) * R + d * z, c + (e * (r0 + l) * .56 + s * wd * .38) * R + d * (z + .02), c + e * l * R + d * (z - .012), c + (e * (r0 + l) * .56 - s * wd * .38) * R + d * (z + .02)], [[0, 1, 2], [0, 2, 4], [4, 2, 3]], FLAT, col=np.array(lin(col)) * k.g.uniform(.9, 1.08))
        a = np.linspace(0, TAU, 13); prof = [(.70, .012, '#7a4a1e'), (.62, .040, '#6a3c18'), (.40, .048, '#4a2a14'), (.18, .036, '#6f4a20'), (.01, .032, '#7d5a28')]; k.grid(np.array([[c + (u * math.cos(t) + w * math.sin(t)) * R * q + d * z for t in a] for q, z, _ in prof]), FLAT, col=np.repeat([lin(q[2]) for q in prof], 13, 0), smooth=True)
        k.grid(np.array([[c + (u * math.cos(t) + w * math.sin(t)) * R * q + d * z for t in a] for q, z in ((.74, .008), (.5, -.035), (.08, -.05))]), FLAT, col=lin('#64803a'), smooth=True)
    return k


@thing
def malvy():
    """мальвы под окном: высокие стебли в розовых, белых и тёмно-красных цветах"""
    k = Kit(19); tones = ('#d9738c', '#efe3dc', '#8f2438', '#e79bab', '#c23a4e')
    for i, (x, y, h) in enumerate(((-.95, .0, 1.75), (-.55, -.10, 2.15), (-.15, .04, 1.9), (.25, -.08, 2.3), (.62, .05, 1.65), (.98, -.05, 2.0))):
        top = (x + k.g.normal(0, .07), y - .06 + k.g.normal(0, .05), h); k.tube([(x, y, 0), ((x + top[0]) / 2, (y + top[1]) / 2 + .02, h * .5), top], [.018, .015, .007], 6, FLAT, col='#66823f'); c0 = tones[i % 5]
        for j in range(7): a = j * 2.4 + i * 1.3; k.leaf((x + .03 * math.cos(a), y + .03 * math.sin(a), .10 + .09 * j), (math.cos(a), math.sin(a), .25), (0, 0, 1), .27 - .012 * j, .27 - .012 * j, k.one(('#58783a', '#6b8c44', '#4c6a34')))
        n = int((h - .7) / .085)
        for j in range(n):
            t = .38 + .60 * j / n; a = j * 2.4 + i; r = .092 * (1.05 - .62 * (j / n) ** 1.6); p = np.array([x + (top[0] - x) * t, y + (top[1] - y) * t, h * t]); d = nrm(np.array([math.cos(a), math.sin(a) - .35, .18])); c = p + d * .055
            if j > n * .80: k.blob(p + d * .03, .022, '#7d9a4c', (4, 6)); continue
            u = nrm(np.cross(d, [0, 0, 1])); w = np.cross(u, d); b = np.linspace(0, TAU, 11); f = 1 + .10 * np.cos(5 * b); col = np.array(lin(c0)) * k.g.uniform(.88, 1.1); k.grid(np.array([[c + (u * math.cos(q) + w * math.sin(q)) * r * s * g + d * z for q, g in zip(b, f)] for s, z in ((.10, -.02), (.55, .006), (1., .034))]), FLAT, col=np.repeat([np.array(lin('#e9d56a')) if c0 != '#efe3dc' else np.array(lin('#d9c24e')), col * .72, col], 11, 0), smooth=True)
    return k


@thing
def tykvy():
    """тыквы на грядке: рыжие, рубчатые, среди больших листьев"""
    k = Kit(20); g = k.g; vines = []
    for (x, y, R, sq, col) in ((0, 0, .34, .78, '#d9731f'), (.85, .42, .27, .82, '#e08a2a'), (-.78, .38, .30, .72, '#cf6a1c'), (.62, -.62, .23, .85, '#e39a35'), (-.55, -.58, .26, .76, '#b9a040')):
        a = np.linspace(0, TAU, 33); P = np.array([[(math.cos(t) * math.cos(p) ** .8 * R * (1 - .085 * (1 - abs(math.cos(t * 5)))), math.sin(t) * math.cos(p) ** .8 * R * (1 - .085 * (1 - abs(math.cos(t * 5)))), R * sq * (.97 + math.sin(p) - .16 * math.exp(-((math.pi / 2 - abs(p)) / .35) ** 2))) for t in a] for p in np.linspace(-math.pi / 2 + .02, math.pi / 2 - .02, 11)]); tone = np.array([[.72 + .28 * abs(math.cos(t * 5)) for t in a]] * 11).ravel()[:, None] * lin(col); k.grid(P, FLAT, col=tone, smooth=True, M=at(x, y, 0, g.normal(0, .12), g.normal(0, .12)))
        k.tube([(x, y, R * sq * 1.72), (x + .03, y + .02, R * sq * 1.95), (x + .09, y + .03, R * sq * 2.02)], [.035, .022, .020], 6, FLAT, col='#7d8a45'); vines.append((x, y))
    for x, y in vines: a = g.uniform(0, TAU); k.rope([(x, y, .10), (x + .4 * math.cos(a), y + .4 * math.sin(a), .06), (x + .9 * math.cos(a + .4), y + .9 * math.sin(a + .4), .05)], .013, '#6f8a42')
    for i in range(46):
        a = g.uniform(0, TAU); q = 1.35 * math.sqrt(g.uniform(.04, 1)); x, y = q * math.cos(a), q * math.sin(a) * .85
        if min(math.hypot(x - u, y - v) for u, v in vines) < .30: continue
        h = g.uniform(.12, .36); b = g.uniform(0, TAU); k.tube([(x, y, 0), (x, y, h)], .008, 4, FLAT, col='#7d9a4c'); r = g.uniform(.13, .21); t = np.linspace(0, TAU, 11); tilt = g.normal(0, .25, 2); f = 1 + .13 * np.cos(5 * t + 1); C = np.array(lin(k.one(('#4f7434', '#5f8a3e', '#6d9444')))) * g.uniform(.88, 1.12); k.grid(np.array([[(x + s * r * f_ * math.cos(b + q_), y + s * r * f_ * math.sin(b + q_), h + s * r * (tilt[0] * math.cos(q_) + tilt[1] * math.sin(q_)) + z) for q_, f_ in zip(t, f)] for s, z in ((.03, -.02), (.6, .025), (1, -.01))]), FLAT, col=np.repeat([C * 1.25, C * 1.05, C * .85], 11, 0), smooth=True)
    for x, y in ((.35, .75), (-.25, -.95), (1.15, -.2)):      # жёлтые цветы
        t = np.linspace(0, TAU, 11); k.grid(np.array([[(x + s * .10 * (1 + .25 * math.cos(5 * q)) * math.cos(q), y + s * .10 * (1 + .25 * math.cos(5 * q)) * math.sin(q), .30 + z) for q in t] for s, z in ((.1, 0), (.6, .04), (1, .10))]), FLAT, col=lin('#f0b323'), smooth=True)
    return k


# ---------------------------------------------------------------- улица и стройка
@thing
def brevna():
    """брёвна горкой, кора местами содрана"""
    k = Kit(21); L = 5.2
    for x in (-1.6, 1.6): k.log((x, -1.0, .07), (x + .1, 1.0, .07), .07, col=OLD)
    for z, ys in ((.31, (-.62, -.20, .23, .64)), (.66, (-.41, .02, .44)), (1.0, (-.18, .22))):
        for y in ys: r = k.g.uniform(.17, .205); s = k.g.normal(0, .16); k.log((-L / 2 + s, y, z), (L / 2 + s + k.g.normal(0, .1), y + k.g.normal(0, .02), z), r, r * .88, k.one((*BARK, '#9a7d58', '#8c7050')), n=12, bend=.012)
    for s in (-1, 1):
        for x in (-1.5, 1.5): k.log((x, s * .92, 0), (x, s * .90, .52), .035, col=OLD)
    k.litter(0, 1.3, .9, 40, (*BARK, '#a98c64'), .16, .03); return k


@thing
def srub():
    """недостроенный сруб: свежие венцы, проём двери, одно бревно ещё не легло, внутри щепа"""
    k = Kit(22); X, Y, r = 2.5, 2.0, .125; col = ('#ad8d64', '#9c7c54', '#b89a72', '#a4845c'); h = 7
    for sx in (-1, 1):
        for sy in (-1, 1): k.blob((sx * X, sy * Y, .06), (.30, .26, .13), '#8d8a84', (6, 9), wob=.07)
    for i in range(h):
        z = .24 + i * .222; o = .30 + k.g.normal(0, .03, 8)
        for j, s in enumerate((-1, 1)):
            if i == h - 1 and s > 0: continue
            if s < 0 and i < h - 1: k.log((-X - o[j], s * Y, z), (-.55 - .05 * k.g.random(), s * Y, z), r, col=col, n=10); k.log((.52 + .05 * k.g.random(), s * Y, z), (X + o[j + 2], s * Y, z), r, col=col, n=10)
            else: k.log((-X - o[j], s * Y, z), (X + o[j + 2], s * Y, z), r, r * .94, col, n=10)
            if not (i == h - 1 and s < 0): k.log((s * X, -Y - o[j + 4], z + .111), (s * X, Y + o[j + 6], z + .111), r, r * .94, col, n=10)
            for a in np.linspace(-X + .3, X - .3, 26):
                if s > 0 or abs(a) > .75: k.stems([(a + k.g.normal(0, .05), s * (Y + .085), z - .11)], [(k.g.normal(0, .3), s, -.3)], [(0, 0, 1.)], .06, .014, ('#8f9a5a', '#a59a55'))      # мох в пазах
    for s in (-1, 1): k.board((s * .50, -Y, 1.0), (.08, .30, 1.62), NEW)
    k.log((-X - .9, Y + 1.5, .10), (X - .4, Y + .16, 1.62), .12, .11, col, n=10); k.log((-X + .7, Y + 1.65, .06), (-X + .62, Y + .2, 1.62), .06, col=OLD); k.log((X - .5, Y + 1.65, .06), (X - .55, Y + .2, 1.62), .06, col=OLD)      # бревно закатывают по слегам
    k.log((-X + .1, .2, 1.80), (X - .1, .35, 1.80), .10, col=col, n=10); k.litter(0, 0, 1.7, 150, (*NEW, '#c4a884', '#d3bf9c'), .14, .026, .04); k.litter(0, -Y - .9, 1.5, 130, (*NEW, '#c4a884', '#d3bf9c'), .13, .024)
    M = at(X - .35, -Y, 1.70, .0, -.5, .2); k.log((-.30, 0, .16), (.24, 0, .04), .018, col='#c39a62', M=M); k.poly([(-.05, .06), (.05, .07), (.045, -.02), (.085, -.12), (-.085, -.12), (-.05, -.02)], .026, FLAT, M=M @ at(.22, 0, .02), col='#6e6a66'); return k


@thing
def kozly():
    """козлы: берёзу допилили до середины, пила осталась в распиле"""
    k = Kit(23)
    for x in (-.55, .55):
        for s in (-1, 1): k.log((x + .04 * s, -s * .42, 0), (x + .04 * s, s * .24, 1.02), .040, .034, OLD)
    k.log((-.6, 0, .62), (.6, 0, .62), .030, col=OLD); k.log((-.62, -.24, .36), (.62, -.24, .36), .024, col=OLD)
    birch = lambda a, b, r: k.log(a, b, r, r * .93, '#ddd5c7', '#d9b27a', 14); birch((-1.25, 0, .92), (1.15, .02, .93), .13)
    for i in range(26): a = k.g.uniform(0, TAU); x = k.g.uniform(-1.2, 1.1); t = np.linspace(-.35, .35, 4) * k.g.uniform(.5, 1.2) + a; k.grid(np.array([[(x + u, .1335 * math.cos(q), .925 + .1335 * math.sin(q)) for q in t] for u in (0, k.g.uniform(.010, .028))]), FLAT, col='#2f2a26', smooth=True)
    k.poly([(-.62, .02), (-.3, -.05), (.3, -.05), (.62, .02), (.62, .10), (-.62, .10)], .008, FLAT, M=at(.22, .02, .98, 0, 0, math.pi / 2), col='#9a9996')
    for s in (-1, 1): k.log((.22, .02 + s * .60, 1.02), (.22, .02 + s * .60, 1.26), .018, col='#b8854a')
    for x, y, a in ((1.35, -.45, .3), (1.6, -.1, 1.2), (1.25, .5, 2.2)): d = np.array([math.cos(a), math.sin(a), 0]) * .2; c = np.array([x, y, .125]); birch(c - d, c + d, .125)
    birch(np.array([1.45, .12, .27]), np.array([1.45, .12, .66]), .125); k.litter(.25, 0, .6, 90, ('#e9cf9a', '#dcbb7e'), .06, .02); return k


@thing
def kacheli():
    """качели на толстом суке: сук начинается у ствола (ноль), верёвки уходят под ним"""
    k = Kit(24); k.tube([(0, 0, 4.7), (1.2, .05, 5.0), (2.6, 0, 5.05), (3.9, -.1, 5.25), (4.8, -.2, 5.6)], [.26, .21, .17, .12, .05], 10, WOOD, col='#5f4c3a'); k.tube([(2.9, 0, 5.08), (3.4, .5, 5.5), (3.7, 1.0, 6.0)], [.09, .06, .03], 7, WOOD, col='#5f4c3a'); xs = (2.15, 2.95)
    for x in xs:
        k.tube([(x, 0, 5.02), (x + .015, .05, 3.0), (x, .02, .66)], .020, 6, FLAT, col='#b59a66'); a = np.linspace(0, TAU, 11)
        for d in (-.04, 0, .04): k.tube([(x + d, .20 * math.cos(q), 5.05 + .20 * math.sin(q)) for q in a], .018, 5, FLAT, col='#b59a66')
        k.tube([(x, -.13, .62), (x, .16, .62), (x, .08, .80), (x, .02, .86), (x, -.04, .80), (x, -.13, .62)], .014, 5, FLAT, col='#b59a66')
    k.board((2.55, .015, .60), (1.10, .27, .045), NEW, (0, .01, 0)); return k


@thing
def gorshki():
    """горшки и кринки сушатся на сучковатой жерди"""
    k = Kit(25); k.log((0, 0, 0), (.03, .02, 2.05), .060, .040, BARK, bend=.015, n=8); clay = ('#b5653a', '#c47a45', '#9a4f2c', '#d9a06a', '#6b4030', '#d8c9a8')
    P = [(-.05, 1.98, 0, 0), (.42, 1.62, .3, 1), (.40, 1.40, 2.5, 2), (.44, 1.18, 4.4, 0), (.40, .98, 1.5, 3), (.44, .78, 3.4, 1), (.40, .60, 5.4, 2), (.42, 1.55, 5.0, 3)]
    for i, (R, z, a, sh) in enumerate(P):
        if i: d = np.array([math.cos(a), math.sin(a), 0]); tip = d * R + [0, 0, z + .10]; k.log((.02, .01, z - .12), tip, .020, .013, BARK, n=5); M = at(*(tip + [0, 0, -.02]), .35 * math.sin(a) * -1, .35 * math.cos(a), a) @ at(0, 0, .17, math.pi)
        else: M = at(.03, .02, 2.24, math.pi, .1)
        c = lin(clay[(i * 5 + 1) % 6]); prof = [[(.004, .30), (.10, .295), (.165, .22), (.175, .15), (.13, .06), (.125, .03), (.15, 0), (.14, 0), (.115, .03), (.115, .06), (.15, .15)], [(.004, .36), (.085, .355), (.13, .27), (.14, .20), (.085, .10), (.078, .04), (.10, 0), (.09, 0), (.068, .04), (.075, .10)], [(.004, .16), (.10, .155), (.17, .09), (.19, .02), (.20, 0), (.185, 0), (.16, .08)], [(.004, .28), (.11, .27), (.15, .19), (.14, .09), (.11, .04), (.135, 0), (.125, 0), (.10, .05)]][sh]
        prof = [(r * 1.12, .30 - z_ * 1.12 if False else z_ * 1.12) for r, z_ in prof]; k.turn(prof, 16, c, M)
        if i % 2 == 0: r0 = prof[2][0]; k.turn([(r0 + .003, prof[2][1] - .02), (r0 + .006, prof[2][1]), (r0 + .003, prof[2][1] + .02)], 16, '#e6d6b4' if sh != 3 else '#3d5a4a', M)
        if sh in (0, 1): zz = prof[3][1]; r0 = prof[3][0]; k.tube([(prof[6][0] * .9, 0, .02), (r0 + .07, 0, .07), (r0 + .06, 0, zz * .7), (r0 - .01, 0, zz)], .013, 5, FLAT, col=c, M=M)
    return k


@thing
def golubyatnya():
    """голубятня на столбах: крашеный домик с летками, лесенка, белые голуби на крыше"""
    k = Kit(26); H = 2.55; blue, cream = '#3a6f96', '#e9dfc6'
    for x in (-.62, .62):
        for y in (-.55, .55): k.log((x * 1.12, y * 1.12, 0), (x, y, H), .075, .065, BARK, n=9)
    for s in (-1, 1): k.log((-.68, s * .60, .7), (.66, s * .56, 2.2), .035, col=OLD)
    k.board((0, 0, H + .03), (1.85, 1.55, .06), OLD)
    for i in range(6): z = H + .06 + .19 * i + .09; [k.board((0, s * .60, z), (1.40, .035, .186), cream) for s in (-1, 1)]; [k.board((s * .70, 0, z), (.035, 1.20, .186), cream) for s in (-1, 1)]
    for x in (-.70, .70):
        for y in (-.60, .60): k.board((x, y, H + .63), (.08, .08, 1.16), blue)
    for s in (-1, 1):
        k.poly([(-.62, 0), (.62, 0), (0, .62)], .035, WOOD, M=at(s * .70, 0, H + 1.18, 0, 0, math.pi / 2), col=cream)
        for j in range(4): k.board((0, s * (.70 - .185 * j), H + 1.15 + .175 * j), (1.80, .23, .03), ('#7d4a36', '#8a5540', '#74432f'), (-s * .80, 0, 0))
    k.board((0, 0, H + 1.86), (1.86, .10, .06), blue)
    for y in (-.30, .02, .34):      # летки: арка, полочка
        for s, w in ((1, 1),): a = np.linspace(0, math.pi, 8); k.poly([(-.085, 0), (.085, 0)] + [(.085 * math.cos(t), .11 + .085 * math.sin(t)) for t in a], .012, FLAT, M=at(.722, y, H + .52, 0, 0, math.pi / 2), col='#1a1310'); k.board((.80, y, H + .50), (.18, .22, .025), blue)
    k.poly([(-.10, 0), (.10, 0), (.10, .16), (0, .26), (-.10, .16)], .012, FLAT, M=at(.722, 0, H + 1.24, 0, 0, math.pi / 2), col='#1a1310')
    for s in (-1, 1): k.log((1.75, s * .17, 0), (.86, s * .15, H + .05), .028, col=OLD)
    for i in range(9): t = (i + .6) / 9.2; k.log((1.75 - .89 * t, -.21, (H + .05) * t), (1.75 - .89 * t, .21, (H + .05) * t), .016, col=OLD, n=5)
    for x, y, z, a, c in ((-.5, 0, H + 1.89, .4, WHITE), (-.16, 0, H + 1.89, 2.8, WHITE), (.42, 0, H + 1.89, 1.2, '#8d95a3'), (.84, -.30, H + .51, .2, WHITE), (.2, .42, H + 1.44, 1.6, WHITE), (-.6, -.72, H + .06, 4., '#b7a894')):
        M = at(x, y, z, 0, 0, a); k.blob((0, 0, .10), (.145, .078, .082), c, (7, 10), M); k.blob((.12, 0, .205), (.050, .043, .048), c, (6, 8), M); k.blob((.08, 0, .15), (.05, .045, .07), c, (6, 8), M); k.stems([(-.10, 0, .10)] * 3, [(-1, d, -.12) for d in (-.12, 0, .12)], [(0, 0, 1.)] * 3, .17, .034, c, M, FLAT); k.stems([(.16, 0, .205)], [(1, 0, -.2)], [(0, 0, 1.)], .035, .010, '#c98a5a', M, FLAT)
        for s in (-1, 1): k.log((0, s * .03, 0), (.0, s * .03, .06), .007, col='#c0563f', n=4, M=M)
    return k


@thing
def konovyaz():
    """коновязь у постоялого двора: перекладина, охапка сена, ведро, хомут на столбе"""
    k = Live(27, .14, .026, 1.1); [k.touch(x, 0, .015, .19, dark=.85) for x in (-1.6, 0, 1.6)]
    for x in (-1.6, 0, 1.6): k.log((x, 0, 0), (x + .02, 0, 1.22), .085, .075, BARK, n=10)
    k.log((-1.95, -.02, 1.10), (1.95, .02, 1.12), .065, .055, OLD, bend=.01, n=9); a = np.linspace(0, TAU, 9)
    for x in (-1.1, .75): [k.tube([(x + d, .075 * math.cos(q), 1.11 + .075 * math.sin(q)) for q in a], .012, 5, FLAT, col='#4a3426') for d in (0, .03)]; k.rope([(x, -.07, 1.06), (x + .05, -.12, .7), (x + .16, -.10, .42), (x + .20, -.08, .75)], .011, '#4a3426')
    q = np.linspace(0, TAU, 17); M = at(1.62, 0, 1.02, .22); k.tube(np.stack([.215 * np.cos(q), .10 + 0 * q, -.12 + .34 * np.sin(q)], 1), .060, 8, FLAT, col='#6b4c33', M=M); k.tube(np.stack([.235 * np.cos(q), .16 + 0 * q, -.12 + .36 * np.sin(q)], 1), .024, 6, WOOD, col='#c1a070', M=M)
    n = 240; g = k.g; p = np.c_[g.normal(-.6, .34, n), g.normal(-.55, .16, n), np.abs(g.normal(0, .10, n)) + .02]; k.blob((-.6, -.55, .05), (.55, .30, .16), HAY[1], (6, 12), wob=.08, kind=STRAW); k.stems(p, np.c_[g.normal(0, 1, n), g.normal(0, 1, n), g.uniform(0, .6, n)], np.tile([0, 0, 1.], (n, 1)), .26, .014, HAY); tub(k, .72, -.42, .135, .175, .29, NEW, .8, (.2, .82), 12); return k


@thing
def stanok_kuznechny():
    """станок, в котором куют лошадей, и наковальня на чурбаке с молотом"""
    k = Kit(28)
    for x in (-.95, .95):
        for y in (-.48, .48): k.log((x, y, 0), (x, y, 2.15), .095, .085, OLD, n=10)
        k.log((x, -.66, 2.16), (x, .66, 2.16), .075, col=OLD, n=9)
    for y in (-.48, .48): k.log((-1.35, y, 2.30), (1.35, y, 2.30), .07, col=OLD, n=9); k.log((-1.25, y, 1.12), (1.25, y, 1.12), .05, col=OLD)
    for x in (-.45, .40): k.cloth([[(x + d, .48 * math.cos(t), 1.12 - .62 * math.sin(t)) for t in np.linspace(0, math.pi, 11)] for d in (-.07, .07)], '#54382a')
    k.log((1.75, -.75, 0), (1.75, -.75, .50), .24, .23, BARK, n=13); M = at(1.75, -.75, .50, 0, 0, .5); k.poly([(-.10, 0), (.10, 0), (.055, .08), (.06, .13), (.17, .16), (.17, .24), (-.13, .24), (-.34, .22), (-.15, .15), (-.055, .13), (-.055, .08)], .115, FLAT, M=M, col='#57534f'); H = M @ at(.02, .02, .255, 0, 0, 1.2); k.plain((0, 0, .03), (.13, .06, .06), '#63605c', M=H); k.log((0, .02, .03), (.0, .40, .035), .014, col='#b8854a', n=6, M=H)
    a = np.linspace(-.6, math.pi + .6, 10)
    for x, y, z, r in ((-.95, -.585, 1.62, 0), (-.95, -.585, 1.42, 0), (.95, -.585, 1.55, 0)): k.tube([(x + .055 * math.cos(t), y, z + .065 * math.sin(t)) for t in a], .012, 5, FLAT, col='#57534f')
    return k


# ---------------------------------------------------------------- вода
def hull(k, M, L=3.9, W=.60, D=.46, inside=True):
    """дощатая лодка: наружу три доски внахлёст, внутри шпангоуты и лавки. Киль внизу, ноль по днищу"""
    t = np.linspace(-1, 1, 21); wide = W * (1 - np.abs(t) ** 2.6) ** .62; wide[t > 0] = W * (1 - np.abs(t[t > 0]) ** 2.2) ** .75; sheer = D + .16 * t ** 2 + .10 * np.maximum(t, 0) ** 3; keel = .10 * np.abs(t) ** 4 + .16 * np.maximum(t, 0) ** 6; X = t * L / 2; tar = ('#4a3d33', '#57483b', '#413529'); prof = [(0, 0), (.62, .05), (.88, .40), (.97, .72), (1.0, 1.0)]
    P = lambda s, u, v, g=0: np.stack([X, s * (wide * u + g), keel + (sheer - keel) * v], 1)
    for s in (-1, 1):
        for i in range(4): (u0, v0), (u1, v1) = prof[i], prof[i + 1]; k.grid(np.stack([P(s, u0, v0, .012 if i else 0), P(s, u1, v1 + .02, 0)], 1), WOOD, uv=np.stack([np.stack([X, 0 * X + i], 1), np.stack([X, 0 * X + i + .25], 1)], 1), col=tar[i % 3], smooth=True, M=M)
        k.tube(P(s, 1, 1.0), .024, 6, WOOD, col='#8a7355', M=M)
        if inside:
            for i in range(4): (u0, v0), (u1, v1) = prof[i], prof[i + 1]; k.grid(np.stack([P(s, u0, v0 + .02, -.02), P(s, u1, v1, -.022)], 1), WOOD, uv=np.stack([np.stack([X, 0 * X + i], 1), np.stack([X, 0 * X + i + .25], 1)], 1), col='#7d6a54', smooth=True, M=M)
    k.tube(np.stack([X, 0 * X, keel - .02], 1), .028, 6, WOOD, col='#6b5640', M=M); return X, wide, sheer


@thing
def lodka_dnom():
    """лодка вверх дном на берегу, на брёвнышках, со светлой заплатой"""
    k = Kit(29)
    for x in (-.95, 1.0): k.log((x, -.85, .05), (x + .08, .85, .05), .055, col=BARK, n=9)
    hull(k, at(0, 0, .60, math.pi, .03), inside=False); k.board((.55, .30, .54), (.62, .26, .02), NEW, (-.42, .02, .05)); k.board((-.5, -.33, .50), (.40, .22, .02), NEW, (.5, 0, -.06))
    M = at(-.2, 1.05, .04, 0, 0, .06); k.log((-1.2, 0, 0), (.75, 0, .02), .020, col=OLD[2], M=M); k.poly([(.7, -.05), (1.4, -.085), (1.46, 0), (1.4, .085), (.7, .05)], .022, WOOD, M=M @ at(0, 0, .02, math.pi / 2), col=OLD[2]); tub(k, 1.75, .75, .13, .16, .20, '#3a2f28', None, (.8,), 10); return k


@thing
def lodka():
    """лодка на воде: ноль на уровне воды. Лавки, весло, моток верёвки"""
    k = Kit(30); M = at(0, 0, -.13); X, w, sh = hull(k, M)
    for x in (-1.15, -.1, .95): i = np.argmin(abs(X - x)); k.board((x, 0, .24), (.24, 2 * w[i] * .93, .035), NEW)
    k.log((-1.5, .18, .30), (1.45, -.30, .42), .020, col=OLD[2]); k.poly([(-.35, -.05), (.3, -.08), (.36, 0), (.3, .08), (-.35, .05)], .022, WOOD, M=at(-1.72, .21, .285, math.pi / 2, .04, -.16), col=OLD[2])
    for j in range(4): a = np.linspace(0, TAU, 13); r = .15 - .014 * j; k.tube([(1.42 + r * math.cos(t), .02 + r * math.sin(t), .10 + .03 * j) for t in a], .018, 5, FLAT, col='#b59a66')
    k.disc(np.array([-.55, 0, -.045]), np.array([0, 0, 1.]), .30, '#33444a', M, False, 12); k.mats[-1][:] = GLASS; return k


@thing
def mostki():
    """мостки для полоскания: ноль на уровне воды, берег в сторону минус x. На них корзина с бельём, валёк и холст, свесившийся к воде"""
    k = Kit(31)
    for x in (-1.6, 0, 1.7):
        for s in (-1, 1): k.log((x, s * .62, -1.1), (x + .02, s * .60, .62 if x > 1 else .40), .065, .055, BARK, n=8)
        k.log((x, -.78, .24), (x, .78, .24), .05, col=OLD)
    for i, y in enumerate(np.linspace(-.52, .52, 5)): k.board((-.15 + .06 * k.g.normal(), y, .32), (4.9 + .12 * k.g.normal(), .245, .05), OLD, (0, .004 * k.g.normal(), .004 * k.g.normal()))
    a = np.linspace(0, TAU, 15); M = at(.55, -.28, .345)
    for j in range(7): r = .22 + .014 * j; k.tube([(r * 1.2 * math.cos(t), r * math.sin(t), .02 + .042 * j + .008 * math.sin(6 * t + 3 * j)) for t in a], .024, 5, FLAT, col=('#9a835c', '#87704c')[j % 2], M=M)
    for c, x, y, z in ((WHITE, -.06, .02, .30), (RED, .12, -.06, .31), ('#d8cbb0', .02, .10, .28)): k.blob((x, y, z), (.17, .13, .09), c, (7, 11), M, .16)
    k.board((1.2, .20, .365), (.46, .11, .035), NEW, (0, 0, .5)); k.cloth([[(1.75 + .30 * u, .1 + .42 * v + .02 * math.sin(6 * v), z) for v in np.linspace(0, 1, 5)] for u, z in ((0, .355), (1.6, .36), (2.08, .33), (2.16, .12), (2.12, -.06))], WHITE); k.cloth([[(1.75 + .30 * u, .1 + .42 * v, z) for v in np.linspace(0, 1, 5)] for u, z in ((2.165, .10), (2.15, .02))], RED); return k


@thing
def seti():
    """сети сушатся на кольях, поплавки из бересты"""
    k = Kit(32); xs = (-2.7, -.9, .95, 2.75)
    for i, x in enumerate(xs): k.log((x, 0, 0), (x + .06 * k.g.normal(), .05 * k.g.normal(), 1.95), .036, .028, OLD, bend=.012, n=7)
    top = lambda x: 1.78 - .20 * abs(math.sin((x + 2.7) / 5.45 * 3 * math.pi)); low = lambda x: .24 + .10 * math.sin(x * 2.2); net = '#a09372'; X = np.linspace(-2.7, 2.75, 37); bulge = lambda x, v: .16 * math.sin(math.pi * v) * (.6 + .4 * math.sin(3 * x))
    P = lambda x, v: np.array([x + .05 * math.sin(4 * v + x), bulge(x, v), low(x) + (top(x) - low(x)) * v]); V = np.linspace(0, 1, 10)
    strip = lambda pts, w: k.grid(np.stack([np.array(pts) - w, np.array(pts) + w], 1), FLAT, col=net, smooth=True)
    for i in range(-9, 37):      # косые нити крест-накрест, ромбами
        for d in (1, -1):
            pts = [P(X[j], v) for m, v in enumerate(V) for j in [(i + m) if d > 0 else (36 - i - m)] if 0 <= j <= 36]
            if len(pts) > 1: strip(pts, np.array([.015, 0, .0]))
    k.rope([P(x, 1) for x in X], .018, '#8a744c'); k.rope([P(x, 0) for x in X], .014, '#7b6a4c')
    for x in X[1::3]: k.blob(P(x, 1) + [0, 0, .02], (.075, .045, .045), '#d8c9a8', (5, 7))
    return k


@thing
def vershi():
    """верши из прута: одна стоит, вторая лежит, третья прислонена к ним"""
    k = Kit(33); a = np.linspace(0, TAU, 15); tw = ('#8c7650', '#7a6644', '#9a855e')
    def trap(M, L, R):
        r = lambda t: R * (1 - .80 * t ** 1.5)
        for i in range(16): q = i * TAU / 16; k.tube([(r(t) * math.cos(q), r(t) * math.sin(q), t * L) for t in np.linspace(0, 1, 6)], .0085, 4, FLAT, col=k.one(tw), M=M)
        for j in range(9): t = (j / 8) ** .9; k.tube([(r(t) * math.cos(q) * 1.02, r(t) * math.sin(q) * 1.02, t * L) for q in a], .015 if j in (0, 8) else .011, 5, FLAT, col=k.one(tw), M=M)
        for i in range(12): q = i * TAU / 12; k.tube([(R * math.cos(q), R * math.sin(q), .0), (R * .28 * math.cos(q), R * .28 * math.sin(q), L * .36)], .007, 4, FLAT, col=tw[1], M=M)
    trap(at(0, 0, .01), 1.35, .34); trap(at(.35, -.62, .32, math.pi / 2 - .16, 0, 1.9), 1.45, .33); trap(at(.80, .42, .30, .75, 0, 2.2), 1.2, .28); return k


# ---------------------------------------------------------------- поле, дорога, холм
def sheaf_(k, M, H=1.15, R=.17, n=9, col=None):
    """сноп стоймя: комель внизу, перевязь, колосья"""
    col = col or k.one(RYE); a = np.linspace(0, TAU, 11); f = k.g.uniform(0, 6); prof = [(0, R * .92), (.25, R * .84), (.50, R * .72), (.72, R * 1.02), (.90, R * 1.30), (1.0, R * 1.0)]; tone = k.g.uniform(.62, 1.12, 11); tone[-1] = tone[0]; k.grid(np.array([[(r * math.cos(t) * (1 + .09 * math.sin(4 * t + f)), r * math.sin(t) * (1 + .09 * math.sin(4 * t + f)), z * H) for t in a] for z, r in prof]), STRAW, uv=np.array([[(z * H, t) for t in a] for z, r in prof]), col=(np.tile(tone, 6) * np.repeat([.62, .85, 1, 1, 1.05, 1.05], 11))[:, None] * lin(col), smooth=True, M=M)
    m = 34; q = k.g.uniform(0, TAU, m); z0 = k.g.uniform(-.02, .55, m); rad = np.interp(z0, [z for z, _ in prof], [r for _, r in prof]) + .006; k.stems(np.c_[rad * np.cos(q), rad * np.sin(q), z0 * H], np.c_[np.cos(q) * .04, np.sin(q) * .04, 0 * q + 1], np.c_[np.cos(q), np.sin(q), 0 * q], .46, .013, ('#8a7348', '#c4ac7c', '#9c8354', '#74603c'), M)
    k.tube([(R * .70 * math.cos(t), R * .70 * math.sin(t), H * .50) for t in a], .022, 5, FLAT, col='#8f6d35', M=M); q = k.g.uniform(0, TAU, n * 2); z = np.r_[k.g.uniform(.82, 1.0, n), k.g.uniform(.0, .1, n)]; rr = np.r_[np.full(n, R * 1.15), np.full(n, R)]; up = np.r_[np.full(n, .95), np.full(n, .15)]; k.stems(np.c_[rr * np.cos(q), rr * np.sin(q), z * H], np.c_[np.cos(q) * .5, np.sin(q) * .5, up], np.c_[np.cos(q), np.sin(q), 0 * q], .24, .020, RYE, M)


@thing
def suslon():
    """снопы шалашиком, верхний раскрыт как шапка"""
    k = Kit(34)
    for i in range(8): a = i * TAU / 8 + k.g.normal(0, .06); sheaf_(k, at(.42 * math.cos(a), .42 * math.sin(a), 0) @ rot(0, 0, a) @ rot(0, -.26))
    sheaf_(k, at(0, 0, 0))
    a = np.linspace(0, TAU, 17); k.grid(np.array([[(r * math.cos(t) * (1 + .07 * math.sin(5 * t)), r * math.sin(t) * (1 + .07 * math.sin(5 * t)), z) for t in a] for z, r in ((1.66, .05), (1.62, .16), (1.42, .33), (1.10, .56), (.94, .66))]), STRAW, uv=np.array([[(z * 2, t) for t in a] for z in (1.66, 1.62, 1.42, 1.1, .94)]), col=np.tile(np.resize([.72, 1.1, .9, 1.15, .66, 1.], 17), 5)[:, None] * lin(RYE[2]), smooth=True); n = 170; q = k.g.uniform(0, TAU, n); t = k.g.uniform(0, 1, n); k.stems(np.c_[(.12 + .52 * t) * np.cos(q), (.12 + .52 * t) * np.sin(q), 1.62 - .66 * t], np.c_[np.cos(q) * .7, np.sin(q) * .7, 0 * q - .85], np.c_[np.cos(q), np.sin(q), 0 * q + .6], .34, .018, (*RYE, '#7d6840', '#c9b384')); return k


@thing
def shalash():
    """шалаш сторожа: жерди, солома, вход, рядом тренога с котелком и старый тулуп"""
    k = Kit(35); L, W, H = 2.7, 1.25, 2.05; g = k.g
    for x in (-L / 2, 0, L / 2):
        for s in (-1, 1): k.log((x, s * (W + .08), 0), (x + .02, -s * .17, H + .26), .040, .030, OLD, bend=.01)
    k.log((-L / 2 - .25, 0, H), (L / 2 + .25, 0, H + .03), .045, col=OLD)
    for s in (-1, 1): X = np.linspace(-L / 2 - .05, L / 2 + .05, 9); T = np.linspace(0, 1, 7); k.grid(np.array([[(x, s * (W * (1 - t) + .02) * (1 + .03 * math.sin(4 * x + 5 * t)), H * t + .03) for x in X] for t in T]), STRAW, uv=np.array([[(t * 2, x) for x in X] for t in T]), col=lin(RYE[1]) * .9, smooth=True); n = 460; t = g.uniform(0, 1.02, n); x = g.uniform(-L / 2 - .08, L / 2 + .08, n); k.stems(np.c_[x, s * (W * (1 - t) + .05), H * t + .06], np.c_[g.normal(0, .16, n), np.full(n, s * W / H), np.full(n, -1.)], np.tile([0, s * .85, .5], (n, 1)), .36, .024, (*RYE, *HAY))
    X = np.linspace(-L / 2 - .08, L / 2 + .08, 60); k.stems(np.c_[X, 0 * X, 0 * X + H + .08], np.c_[g.normal(0, .3, 60), np.where(np.arange(60) % 2, 1., -1.), 0 * X - .55], np.tile([0, 0, 1.], (60, 1)), .40, .026, RYE)
    for x in (-L / 2, L / 2 - .5): k.add([(x + .25, -W * .93, .02), (x + .25, W * .93, .02), (x + .25, 0, H * .97)], [[0, 1, 2]], FLAT, col='#241a12')
    n = 150; k.stems(np.c_[g.uniform(.6, 1.6, n), g.uniform(-.75, .75, n), g.uniform(.02, .12, n)], np.c_[g.normal(0, 1, n), g.normal(0, 1, n), g.uniform(0, .5, n)], np.tile([0, 0, 1.], (n, 1)), .30, .018, HAY); k.blob((1.15, .25, .16), (.42, .30, .15), '#6d543f', (7, 12), wob=.12); k.blob((1.28, .42, .24), (.26, .20, .10), '#d6c9ae', (6, 10), wob=.12)
    c = np.array([3.0, -.35, 0])      # костёр
    for a in (.3, 2.4, 4.5): k.log(c + [.55 * math.cos(a), .55 * math.sin(a), 0], c + [-.04 * math.cos(a), -.04 * math.sin(a), 1.35], .022, col=OLD)
    k.rope([c + [0, 0, 1.30], c + [0, 0, .74]], .010, IRON); k.turn([(.004, .40), (.10, .41), (.155, .49), (.16, .58), (.135, .68), (.15, .70), (.14, .70), (.12, .66)], 14, '#2b2724', at(*c)); q = np.linspace(0, math.pi, 7); k.rope([c + [.14 * math.cos(t), 0, .68 + .10 * math.sin(t)] for t in q], .008, IRON)
    for i in range(7): a = i * TAU / 7; k.blob(c + [.34 * math.cos(a), .34 * math.sin(a), .04], (.10, .085, .07), ('#85817a', '#6f6b66', '#97938a')[i % 3], (5, 8), wob=.08)
    k.blob(c + [0, 0, .0], (.27, .27, .05), '#5b5652', (5, 10), wob=.1)
    for a in (.8, 2.0, 3.6): k.log(c + [.28 * math.cos(a), .28 * math.sin(a), .05], c + [-.05, 0, .10], .035, col='#2a2320', end='#c0562a')
    for x, y, r, col in ((2.1, -1.05, .17, '#4f7a3a'), (2.42, -1.18, .15, '#5f8a42'), (2.2, -1.38, .14, '#476f36')):      # арбузы
        a = np.linspace(0, TAU, 25); P = np.array([[(x + r * math.cos(t) * math.cos(p), y + r * math.sin(t) * math.cos(p), r + r * .95 * math.sin(p)) for t in a] for p in np.linspace(-math.pi / 2, math.pi / 2, 8)]); k.grid(P, FLAT, col=np.array([[1. if int(i) % 4 < 2 else .42 for i in range(25)]] * 8).ravel()[:, None] * lin(col), smooth=True)
    return k


@thing
def versta():
    """верстовой столб: косые полосы, чёрные и белые, сверху дощечка и шарик"""
    k = Kit(36); W, H = .24, 2.9; k.plain((0, 0, .20), (.36, .36, .40), '#8d8a84'); k.plain((0, 0, .43), (.30, .30, .06), '#a19d95'); n = 30; slope = .45
    for f in range(4):      # полосы идут винтом: на каждой грани сдвиг на её ширину
        M = at(0, 0, 0, 0, 0, f * math.pi / 2) @ at(0, -W / 2, 0)
        z = -.6; i = 0
        while z < H:
            h = (.26, .05, .20, .05)[i % 4]; col = ('#26221f', '#b23a2c', '#e8e3d6', '#b23a2c')[i % 4]; d = W * slope; q = lambda x, zz: (x, 0, min(max(zz + (x + W / 2) * slope + f * d, .46), H)); a = [q(-W / 2, z), q(W / 2, z), q(W / 2, z + h), q(-W / 2, z + h)]
            if a[2][2] > a[1][2] + 1e-4 or a[3][2] > a[0][2] + 1e-4: k.add(a, [[0, 1, 2, 3]], FLAT, col=col, M=M)
            z += h; i += 1
    k.plain((0, 0, H + .03), (.32, .32, .06), '#26221f'); k.plain((0, 0, H + .15), (.30, .30, .18), '#e8e3d6', taper=.12); k.blob((0, 0, H + .28), .065, '#d9a441', (7, 10))
    for s in (-1, 1): k.plain((0, s * .150, 2.32), (.62, .035, .30), '#e8e3d6'); k.plain((0, s * .170, 2.32), (.56, .012, .245), '#2a2622'); k.plain((0, s * .178, 2.32), (.52, .012, .205), '#e8e3d6'); [k.plain((-.15 + .1 * i, s * .186, 2.32), (.022 if i != 2 else .05, .010, .13), '#2a2622') for i in range(4)]
    return k


@thing
def krest():
    """придорожный крест под крышкой, на перекладине два рушника, внизу камни и цветы"""
    k = Live(37, .15, .026, 1.3); w = OLD[1]; k.board((0, 0, 1.75), (.20, .17, 3.5), w); k.board((0, -.01, 2.45), (1.50, .15, .19), w); k.board((0, -.01, 2.92), (.72, .13, .15), w); k.board((0, -.01, 1.30), (.86, .13, .15), w, (0, .38, 0))
    for s in (-1, 1): k.board((s * .43, 0, 3.42), (1.02, .52, .035), OLD, (0, s * .62, 0)); k.log((s * .05, 0, 3.0), (s * .62, 0, 3.24), .022, col=OLD)
    k.board((0, 0, 3.72), (.14, .56, .05), OLD); k.touch(0, 0, .015, .30, .27, dark=.9)
    def towel(x0, x1, z1, seed):
        """рушник перекинут через перекладину: по верху собран, книзу складки расходятся, край неровный. Узор идёт по самой ткани"""
        L_ = 2.56 - z1; mid = (x0 + x1) / 2; half = (x1 - x0) / 2; f = np.random.default_rng(seed).uniform(0, TAU, 4); u, v = np.meshgrid(np.linspace(-1, 1, 19), np.linspace(0, 1, 15), indexing='ij'); e = v ** .6
        for side in (-1, 1):      # перед длиннее, зад короче
            long = L_ if side < 0 else L_ * .62; fold = e * (.030 * np.sin(5.2 * u + f[0] + 1.1 * v) + .014 * np.sin(9.5 * u + f[1] - v)); z = 2.565 - v * long - .035 * v * (u * u + .5 * np.sin(2.1 * u + f[2])); x = mid + half * u * (1 - .13 * np.sin(math.pi * np.minimum(v * 1.25, 1)) ** .8) + .035 * v * math.sin(f[3])
            P = np.stack([x, side * (.088 + .028 * np.minimum(v * 5, 1)) + fold, z], -1); k.grid(P, FLAT, col=k.under(LINEN, .9), smooth=True); N = ruka.field(P) * (1 if side > 0 else -1); N = N * np.sign((N[..., 1] * side).mean()); deep = np.cos(5.2 * u + f[0] + 1.1 * v) * e
            shade = lambda a, b, c: c * (1 - .16 * ruka.mix(deep[..., None], a * 18, b * 14))
            RED_ = ((.585, .625), (.65, .73), (.81, .89), (.925, .955)); free = lambda a, b: np.logical_and.reduce([(b < p) | (b > q) for p, q in RED_]) if side < 0 else b < 2; free_ = lambda a, b: ~free(a, b)
            for o in (1, -1): k.brush(P, LINEN, .085, .022, 2.0, 1, .06, 0, .05, shade, free, N=N * o); side < 0 and k.brush(P, MADDER, .045, .011, 5., 0, .03, 0, .05, shade, free_, N=N * o)
            if side > 0: continue
            for a in np.linspace(1.8, 16.2, 5): p = ruka.mix(P, np.array([a]), np.array([.77 * 14]))[0]; n = ruka.mix(N, np.array([a]), np.array([.77 * 14]))[0]; [k.stroke(p + n * .010, (q, 0, 1.), n, MADDER[0], .024, .008) for q in (-.9, .9)]      # ряд косых крестов
        k.brush(np.stack([np.stack([np.linspace(x0, x1, 7) * 1., np.full(7, y), np.full(7, 2.572 - .3 * abs(y) ** 2)], -1) for y in (-.095, 0, .095)], 1), LINEN, .06, .022, 1.6, 1)
    towel(-.62, -.28, 1.42, 3); towel(.26, .60, 1.56, 8)
    k.size(.09, .024, 1.6)
    for i in range(12): a = i * TAU / 12; r = k.g.uniform(.38, .56); k.blob((r * math.cos(a), r * math.sin(a), .07), (k.g.uniform(.12, .19), k.g.uniform(.11, .16), k.g.uniform(.09, .15)), ('#827d74', '#716c65', '#938d83')[i % 3], (6, 9), wob=.08); k.touch(r * math.cos(a), r * math.sin(a), .012, .17, dark=.6)
    n = 60; q = k.g.uniform(0, TAU, n); r = k.g.uniform(.12, .45, n); k.stems(np.c_[r * np.cos(q), r * np.sin(q), np.full(n, .05)], np.c_[np.cos(q) * .4, np.sin(q) * .4, 0 * q + 1], np.c_[np.sin(q), np.cos(q), 0 * q], .36, .012, ('#58783a', '#6b8c44'), kind=FLAT)
    for i in range(22): a = k.g.uniform(0, TAU); r = k.g.uniform(.14, .5); k.stroke((r * math.cos(a), r * math.sin(a), k.g.uniform(.26, .44)), (math.sin(a), math.cos(a), .4), (math.cos(a) * .6, math.sin(a) * .6, .7), ('#56658c', '#b5ad9b', '#96544a')[i % 3], .032, .022, 0, .8)
    return k


# ---------------------------------------------------------------- вещи на столе, нарисованные мазками (ruka.py). Каждая ставит под себя пятно касания; M куда поставить, ноль на столешнице
LINEN = ('#b3a894', '#aba08c', '#bab09c'); MADDER = ('#83493f', '#905648'); BRASS = ('#6a5433', '#735c39', '#614c2f'); CROCK = ('#b3a893', '#aba08b', '#bab09c'); SMOKY = ('#5f6c72', '#6c787d'); CRUST = ('#7a5130', '#835833', '#71492a'); RIND = ('#4a5839', '#586644', '#3d4931'); PULP = ('#934c3f', '#9a5445', '#8b473a'); APPLE = ('#8d7a45', '#7f6f3e', '#92704a')


def samovar(k, M):
    """самовар с чайником: пузатый, мятый, блик один"""
    k.pot([(.085, 0), (.095, .018), (.060, .045), (.058, .075), (.112, .125), (.150, .20), (.162, .29), (.152, .37), (.118, .425), (.070, .455), (.052, .50), (.074, .53), (.020, .54)], BRASS, M, 22, .016, .014, .070, .017, 2.6, shine=.45, along=0, paint=k.gleam(3, .24))
    for r, z, w in ((.164, .335, .008), (.119, .428, .006), (.096, .014, .008), (.075, .531, .006)): k.hoop(M, r, z, BRASS[1], .030, w, 0, .25)
    for s in (-1, 1): q = ruka.curve([(s * .146, 0, .355), (s * .200, 0, .385), (s * .222, 0, .335), (s * .160, 0, .270)]); k.tube(q, .012, 7, FLAT, col='#54432a', M=M); k.trail(ruka.put(q, M), np.tile(M[:3, :3] @ [0, -1., .2], (13, 1)), BRASS[1], .022, .009, 0, .3, .8, .010)
    k.tube(ruka.curve([(0, -.130, .155), (0, -.195, .155), (0, -.222, .110)], 7), .012, 7, FLAT, col='#54432a', M=M); k.stroke(ruka.put((0, -.175, .165), M), M[:3, :3] @ [0, 1., 0], M[:3, :3] @ [0, 0, 1.], BRASS[1], .034, .010, .4, .6); k.stroke(ruka.put((0, -.198, .185), M), M[:3, :3] @ [1., 0, .1], M[:3, :3] @ [0, -.6, .8], BRASS[1], .026, .009, .3, .6)
    k.touch(0, 0, .002, .150, dark=.85, M=M); T = M @ at(.004, .004, .535); k.pot([(.004, 0), (.050, .004), (.074, .045), (.068, .078), (.050, .094), (.047, .099), (.026, .110), (.010, .114), (.015, .124), (.011, .134), (.001, .137)], CROCK, T, 16, .015, .01, .036, .013, 2.6, shine=.12); k.hoop(T, .050, .096, SMOKY[0], .024, .0050, 0, .1)
    k.tube(ruka.curve([(.060, 0, .035), (.100, 0, .058), (.122, 0, .100)], 7), np.linspace(.013, .008, 7), 7, FLAT, col='#9d9280', M=T); k.stroke(ruka.put((.100, -.006, .068), T), T[:3, :3] @ [.6, 0, .8], T[:3, :3] @ [0, -1., 0], CROCK[0], .034, .010, 0, .7); k.hoop(T, .075, .050, SMOKY, .028, .008, 0)


def chashka(k, M, tea=True):
    """чашка на блюдце. Цветная только полоска, край обведён"""
    k.pot([(.020, .003), (.072, .012), (.082, .022), (.040, .013), (0, .012)], CROCK, M, 14, .015, 0, .034, .013, 1.8); k.hoop(M, .081, .021, CROCK[2], .028, .0055, 0); C = M @ at(.004, -.003, .012); k.pot([(.021, 0), (.036, .014), (.047, .040), (.050, .062), (.045, .062), (.036, .030), (.0, .026)], CROCK, C, 16, .015, .01, .030, .013, 2.2, shine=.12)
    if tea: k.slab((0, 0, .053), (0, 0, 1.), .044, ('#6e4326', '#613a21'), C, .01, L=.026, W=.014, shine=.3)
    k.hoop(C, .0485, .062, CROCK[2], .024, .0050, 0, .1); k.hoop(C, .0475, .040, SMOKY[0], .024, .0060, 0, .1); k.touch(.004, 0, .002, .085, dark=.62, M=M); k.touch(0, 0, .016, .044, dark=.55, M=M)


def karavay(k, M):
    """каравай на доске с тремя надрезами, рядом отрезанный ломоть"""
    k.bar((0, 0, .011), (.44, .25, .022), OLD, M, .003, 5., 14, L=.10, W=.022, cover=1.6, kind=WOOD); k.touch(0, 0, .002, .235, .140, dark=.70, M=M); B = M @ at(-.03, .01, .022)
    k.lump((0, 0, .050), (.150, .118, .066), CRUST, B, .035, (10, 18), .060, .021, 2.4, paint=lambda u, v, c: c * (.80 + .42 * u)[:, None], flat=.25); k.touch(0, 0, .004, .150, .105, dark=.80, M=B); h = lambda x, y: .050 + .068 * math.sqrt(max(0, 1 - (x / .150) ** 2 - (y / .118) ** 2))
    for x in (-.070, 0, .070): q = [(x + .16 * y, y, h(x + .16 * y, y)) for y in np.linspace(-.066, .066, 7)]; k.trail(ruka.put(q, B), [B[:3, :3] @ [0, 0, 1.]] * 7, ('#b58c5b', '#c09a68'), .026, .011, 0, lay=.008)
    S = B @ at(.215, -.050, .006, 0, 0, .5); k.lump((0, 0, .012), (.082, .060, .016), ('#c8ad7c', '#bfa371'), S, .03, (6, 14), .038, .017, 2.2); k.hoop(S, 1, .012, CRUST[1], .028, .008, 0, face=.4, k=(.083, .061)); k.touch(0, 0, .001, .090, .068, dark=.75, M=S)


def arbuz(k, M):
    """половина арбуза и ломоть перед ней. Единственное яркое пятно на столе это срез"""
    R = .150; T = M @ at(0, 0, 0, .34, -.10, .3); p = np.linspace(-math.pi / 2, .02, 9); prof = np.c_[R * np.cos(p), R * .97 + R * .97 * np.sin(p)]; prof[:, 0] = np.maximum(prof[:, 0], .002)
    stripe = lambda u, v, c: np.where((np.sin(v * TAU * 8 + .5 * np.sin(u * 9)) > .30)[:, None], np.array(lin(RIND[2])), np.where((np.sin(v * TAU * 8) < -.75)[:, None], np.array(lin('#6b774c')), np.array(lin(RIND[0])))); k.pot(prof, RIND, T @ at(0, 0, -.004), 22, .015, 0, .055, .017, 2.8, along=0, paint=stripe, shine=.06)
    z = R * .97 - .002; k.slab((0, 0, z), (0, 0, 1.), R * .99, ('#a5a27c', '#9c9a72'), T, .012, 24, L=.034, W=.013, keep=lambda u, v: u > .78); k.slab((0, 0, z + .003), (0, 0, 1.), R * .89, PULP, T, .012, 24, L=.056, W=.020, cover=2.6); k.trail(k.ring(T, R * .925, z + .003), [T[:3, 2]] * 25, ('#a9a67f', '#b0ad88'), .030, .010, 0, lay=.008); k.hoop(T, R * .995, z - .001, RIND[0], .034, .0065, 0, .06, .3)
    for i in range(9): t = i * 2.4 + .3; r = R * (.34 + .045 * i) * (1 if i % 3 else .6); k.stroke(ruka.put((r * math.cos(t), r * math.sin(t), z + .009), T), T[:3, :3] @ [math.cos(t), math.sin(t), 0], T[:3, :3] @ [0, 0, 1.], '#2c1c18', .010, .006, face=.1)
    k.touch(.0, .0, .002, .125, dark=.92, M=M)


def lomot(k, M, R=.145, w=.62):
    """ломоть арбуза лежит на корке: две стороны среза и корка снизу. Белая и зелёная дуги проведены отдельно, поэтому не смешиваются с мякотью"""
    p = np.linspace(0, math.pi, 17); q = np.linspace(-w / 2, w / 2, 5); P = lambda r, t, a: np.stack([r * np.cos(t), r * np.sin(t) * np.sin(a), R * .93 - r * np.sin(t) * np.cos(a)], -1); t, a = np.meshgrid(p, q, indexing='ij'); X = P(R * (1 + .008 * np.sin(5 * t)), t, a); k.grid(ruka.put(X, M), FLAT, col=k.under(RIND, .9), smooth=True); k.brush(ruka.put(X, M), RIND, .045, .015, 2.4, 0, out=1 if np.linalg.det(M[:3, :3]) > 0 else -1)
    for s in (-1, 1):
        face = lambda r0, r1, n: P(*np.broadcast_arrays(np.linspace(r0, r1, n)[:, None] * R, p[None], s * w / 2)); F = ruka.put(face(0, 1, 6), M); N = M[:3, :3] @ [0, s * math.cos(w / 2), math.sin(w / 2)]; k.grid(F, FLAT, col=k.under(PULP, .9), smooth=True); k.brush(ruka.put(face(0, .88, 6), M), PULP, .044, .016, 2.6, 1, .10, out=s)
        for r, c, h in ((.925, '#b3b087', .010), (.985, RIND[0], .0065)): k.trail(ruka.put(face(r, r, 1)[0], M), [N] * 17, c, .030, h, 0, lay=.005)
        for x, h in ((-.055, .062), (.012, .050), (.066, .070)): y = -(R * .93 - h) * math.tan(-s * w / 2); k.stroke(ruka.put((x, y + s * .006, h), M), M[:3, :3] @ [.3, 0, 1.], M[:3, :3] @ [0, s, .2], '#2c1c18', .010, .006)
    k.touch(0, 0, .002, .115, .050, dark=.9, M=M)


def yabloko(k, M, r=.040, cols=APPLE, blush='#7c4537'):
    """яблоко: осевшее, один бок румяный"""
    side = k.g.uniform(0, 1); k.lump((0, 0, r * .90), (r, r * 1.04, r * .94), cols, M, .04, (8, 14), .028, .013, 2.8, .12, lambda u, v, c: (lambda t: c * (1 - t) + np.array(lin(blush)) * t)(np.clip(1.35 - 3.4 * np.abs((v - side + .5) % 1 - .5), 0, 1)[:, None]), 0, .08); k.log(ruka.put((0, 0, r * 1.70), M), ruka.put((r * .25, 0, r * 2.2), M), .0035, col='#4d3d2e', n=5); k.touch(0, 0, .002, r * 1.0, dark=.92, M=M)


def miska(k, M, fill):
    """глиняная миска, в ней горкой яблоки или яйца"""
    k.pot([(.050, 0), (.058, .010), (.100, .036), (.140, .078), (.146, .088), (.134, .086), (.095, .042), (.0, .030)], ('#865236', '#905a3b', '#7a4830'), M, 20, .012, .006, .058, .018, 2.4, shine=.10); k.hoop(M, .141, .089, '#9a6444', .034, .0075, 0, .08, .15); k.touch(0, 0, .002, .105, dark=.88, M=M); k.touch(0, 0, .058, .100, dark=.75, M=M); g = k.g
    for i in range(6): t = i * TAU / 5 + .3; r = .068 if i < 5 else .010; fill(M @ at(r * math.cos(t), r * math.sin(t), .046 + .044 * (i == 5) + g.uniform(-.004, .006), g.uniform(-.5, .5), g.uniform(-.5, .5), t))


def krynka(k, M):
    """крынка с молоком, горло обвязано тряпицей"""
    k.pot([(.056, 0), (.062, .012), (.092, .075), (.096, .115), (.070, .175), (.052, .200), (.058, .232), (.064, .240)], ('#6f5240', '#7f6049', '#5e4434'), M, 18, .025, .015, .048, .016, 2.5, shine=.14); k.lump((0, 0, .236), (.072, .072, .020), LINEN, M, .10, (6, 14), .034, .014, 2.4); k.hoop(M, .064, .212, ('#8e4e43',), .024, .007, .1); k.touch(0, 0, .002, .092, dark=.88, M=M)


def skatert(k, L, W, H, seed=7):
    """скатерть: сетку даёт падение настоящей ткани, полоса у края идёт по самой ткани и потому ломается вместе со складками"""
    P, S = ruka.drape(L + .66, W + .66, [(-L / 2, L / 2, -W / 2, W / 2, H, .05)], at=(.03, -.02), turn=.035, seed=seed, full=2.); a, b = P.shape[:2]; assert max(P[0, :, 2].max(), P[-1, :, 2].max(), P[:, 0, 2].max(), P[:, -1, 2].max()) < H - .1, 'угол скатерти завернулся на стол, нужен другой seed'; k.grid(P, FLAT, col=k.under(LINEN, .90), smooth=True); u0, v0 = S[..., 0].max(), S[..., 1].max(); low = P[..., 2] < H - .02
    near = lambda A, r: sum(np.roll(np.roll(np.pad(A, ((4, 4), (4, 4), (0, 0)), 'edge'), i, 0), j, 1)[4:-4, 4:-4] for i in range(-r, r + 1) for j in range(-r, r + 1)) / (2 * r + 1) ** 2
    N = ruka.field(P); deep = (((near(P, 2) - P) * N).sum(-1) / .010).clip(-1, 1)[..., None]; N = nrm(N + 1.5 * (N - near(N, 3))); deep = near(deep, 1)      # складки: в глубине темнее, на гребне светлее, свет лепит их сильнее, чем на самом деле
    wear = lambda u, v, c: c * (1 - .06 * np.clip(ruka.noise(np.c_[u * 7, v * 4], 3), 0, 1) - .42 * np.clip(ruka.mix(deep, u * (a - 1), v * (b - 1))[:, 0], -.35, 1))[:, None]; hang = lambda u, v: low[(u * (a - 1)).astype(int), (v * (b - 1)).astype(int)]; side = lambda u, v: v0 - np.abs(v * 2 - 1) * v0 < u0 - np.abs(u * 2 - 1) * u0
    # на столе мазки вдоль, на свесе по складкам, сверху вниз
    k.brush(P, LINEN, .10, .024, 2.0, 0, .10, 0, .03, wear, lambda u, v: P[(u * (a - 1)).astype(int), (v * (b - 1)).astype(int), 2] > H - .06, N=N)
    for along, m in ((1, lambda u, v: hang(u, v) & side(u, v)), (0, lambda u, v: hang(u, v) & ~side(u, v))): k.brush(P, LINEN, .075, .019, 2.8, along, .07, 0, .03, wear, m, N=N)
    def line(e, cols, long, wide, gap):      # полоса на расстоянии e от края по всем четырём сторонам
        U, V, t = u0 - e, v0 - e, np.linspace(-1, 1, 60); g_ = lambda A, x, y: ruka.mix(A, (x + u0) / (2 * u0) * (a - 1), (y + v0) / (2 * v0) * (b - 1))
        for x, y in ((t * U, 0 * t - V), (t * U, 0 * t + V), (0 * t - U, t * V), (0 * t + U, t * V)): k.trail(g_(P, x, y), g_(N, x, y), cols, long, wide, gap, lay=.013)
    line(.010, LINEN[1:], .045, .010, 0); [line(e, MADDER, .046, w, 0) for e, w in ((.056, .0105), (.071, .0105), (.104, .0060))]; return P


def nakryt(seed, summer):
    """стол и две лавки, на столе две кучки вещей вразнобой. summer: август, арбуз и яблоки; иначе май, крынка, яйца"""
    k = Kit(seed); L, W, H = 1.9, .82, .76; leg = dict(kind=WOOD, L=.10, W=.016, cover=1.0)
    for x in (-.75, .75):
        for s in (-1, 1): k.log((x + .08 * np.sign(x), s * .34, -.06), (x, s * .28, H - .04), .042, .036, col=OLD, bend=.006); k.touch(x + .08 * np.sign(x), s * .34, .012, .10, dark=.75)
    for i in range(3): k.bar((0, (i - 1) * .270, H - .040), (L - .05, .262, .040), OLD[:3], None, .003, kind=WOOD, cover=.5)
    for s in (-1, 1):
        k.bar((.02 * s, s * .86, .45), (1.9, .28, .052), OLD[:3], None, .007, kind=WOOD, L=.15, W=.017, cover=1.0, bend=-.012)
        for x in (-.70, .73): k.bar((x, s * .86, .19), (.062, .23, .50), OLD, None, .006, **leg); k.touch(x, s * .86, .012, .075, .17, dark=.80)
    k.touch(0, 0, .010, 1.05, .62, dark=.34); skatert(k, L, W, H); T = H + .012; g = k.g
    samovar(k, at(-.36, .08, T, 0, 0, .25)); chashka(k, at(-.12, -.10, T, 0, 0, .6)); chashka(k, at(-.60, -.16, T, 0, 0, 2.)); chashka(k, at(-.17, .24, T), False)
    if summer:
        miska(k, at(-.70, .14, T), lambda M: yabloko(k, M @ at(0, 0, -.012), g.uniform(.036, .043))); arbuz(k, at(.50, .11, T)); lomot(k, at(.33, -.16, T, .10, 0, .35)); yabloko(k, at(.70, -.18, T, .3, .2, 1.)); karavay(k, at(.17, .19, T, 0, 0, .30))
    else:
        miska(k, at(-.70, .14, T), lambda M: k.lump((0, 0, .022), (.022, .030, .022), ('#c9b594', '#bfa582', '#d3c3a6'), M, .02, (7, 10), .022, .012, 2.4)); krynka(k, at(.52, .16, T)); karavay(k, at(.34, -.06, T, 0, 0, -.30))
    B, _ = ruka.drape(.62, .74, [(-.93, .97, -1.0, -.72, .478, .05)], at=(-.55, -.84), turn=.3, seed=9, full=1.6); k.grid(B, FLAT, col=k.under(SMOKY, .8), smooth=True); k.brush(B, ('#66706f', '#737c78', '#5a6464'), .070, .022, 2.6, 1, .14, 0, .04); return k      # платок забыли на лавке


@thing
def stol():
    """стол в августе: скатерть, самовар, чашки, арбуз, хлеб, яблоки; две лавки"""
    return nakryt(38, True)


@thing
def stol_v_mae():
    """тот же стол весной: вместо арбуза и яблок крынка молока и яйца"""
    return nakryt(38, False)


@thing
def yabloki():
    """корзины с яблоками, одна опрокинулась"""
    k = Kit(39); a = np.linspace(0, TAU, 17); tones = ('#a83c30', '#b34a38', '#c49a4a', '#a3a856', '#93332a')
    def basket(M, R, full):
        for j in range(8): r = R * (.80 + .20 * j / 7); k.tube([(r * math.cos(t), r * math.sin(t), .02 + .045 * j + .009 * math.sin(8 * t + math.pi * j)) for t in a], .026, 5, FLAT, col=('#9a835c', '#87704c', '#917a52')[j % 3], M=M)
        k.disc(np.array([0, 0, .02]), np.array([0, 0, 1.]), R * .8, '#7d6238', M, False); q = np.linspace(0, math.pi, 11); k.tube([(R * math.cos(t), 0, .34 + .30 * math.sin(t)) for t in q], .018, 6, FLAT, col='#8f6e38', M=M)
        if full:
            for i in range(34): t = i * 2.4; r = R * .86 * math.sqrt((i + .4) / 34); k.blob((r * math.cos(t), r * math.sin(t), .35 + .10 * (1 - (r / R) ** 2) + k.g.uniform(-.01, .02)), k.g.uniform(.043, .053), k.one(tones), (6, 8), M)
    basket(at(0, 0, 0, .02, .03), .31, True); basket(at(.80, .12, 0, -.02, 0, .8), .28, True); basket(at(.32, -.72, .27, 0, math.pi / 2 - .15, -.9), .27, False)
    for i in range(24): t = k.g.uniform(-1.6, .2); r = k.g.uniform(.28, 1.05); k.blob((.32 + r * math.cos(t - .1) * .9, -.72 + r * math.sin(t) * .75, .045), k.g.uniform(.042, .052), k.one(tones), (6, 8))
    return k


@thing
def zhernova():
    """старые жернова: один прислонён, второй лежит, в траве между ними третий расколот"""
    k = Kit(40); grey = ('#9a958b', '#a8a398', '#8b867d')
    def stone(M, R, h, c, half=False):
        a = np.linspace(0, math.pi if half else TAU, 14 if half else 25); prof = [(.13, 0), (R * .97, 0), (R, .02), (R, h - .02), (R * .97, h), (.13, h), (.13, 0)]; k.grid(np.array([[(r * math.cos(t) * (1 + .012 * math.sin(7 * t)), r * math.sin(t) * (1 + .012 * math.sin(5 * t)), z) for t in a] for r, z in prof]), FLAT, col=lin(c), smooth=False, M=M)
        for i in range(8 if half else 14): t = (i + .3) * (math.pi if half else TAU) / (8 if half else 14); d = np.array([math.cos(t), math.sin(t)]); n_ = np.array([-d[1], d[0]]) * .014; p0, p1 = d * .18, d * R * .93 + n_ * 8; k.add([(*(p0 - n_), h + .003), (*(p0 + n_), h + .003), (*(p1 + n_), h + .003), (*(p1 - n_), h + .003)], [[0, 1, 2, 3]], FLAT, col='#5f5b54', M=M)
        k.turn([(R + .001, h * .30), (R + .012, h * .33), (R + .012, h * .55), (R + .001, h * .58)], 24, IRON, M) if not half else None
    stone(at(0, 0, 0, .03, .02), .62, .22, grey[0]); stone(at(.12, .92, .50, -1.22, 0, .1) @ at(0, 0, -.1), .58, .20, grey[1]); stone(at(1.05, .15, .02, .16, -.10, .8), .60, .20, grey[2], True); k.log((-.55, 1.0, .0), (-.50, 1.02, .95), .05, col=OLD); return k


@thing
def luk():
    """косы лука и пучок красного перца на стене (стена позади, y = 0), верх на 2 метрах"""
    k = Kit(41); k.log((-.62, -.05, 2.02), (.62, -.05, 2.04), .022, col=OLD)
    for i, x in enumerate((-.46, -.15, .17, .47)):
        n = (7, 8, 6, 8)[i]; k.tube([(x, -.07, 2.02), (x + .01, -.08, 1.5), (x, -.07, 2.0 - .11 * n - .05)], .020, 5, STRAW, col='#c8b27a')
        for j in range(n):
            for s in (-1, 0, 1): c = np.array([x + s * .062, -.11 - .03 * (s == 0), 1.92 - .108 * j - .03 * (s == 0)]); k.blob(c, (.055, .050, .050), k.one(('#a87a48', '#b88c58', '#94683c') if i != 2 else ('#86404a', '#944a54', '#6f343e')), (6, 8)); k.rope([c + [0, 0, .045], c + [-s * .03, .03, .11]], .008, '#c8b27a', 4)
    return k


def barrow(seed):
    k = Kit(seed); w = obozy.Kit(); obozy.wheel(w, 0, 0, .24, spokes=6); k.merge_obozy(w, at(1.0, 0, 0))
    for s in (-1, 1): k.tube([(1.05, s * .10, .24), (.4, s * .25, .36), (-.5, s * .30, .46), (-1.15, s * .30, .56)], [.026, .030, .030, .022], 7, WOOD, col=OLD[0]); k.log((-.42, s * .30, .46), (-.52, s * .34, 0), .028, col=OLD); k.board((.12, s * .335, .56), (1.05, .03, .30), OLD, (-s * .22, .11, 0))
    for y in (-.2, 0, .2): k.board((.10, y, .41), (1.08, .19, .03), OLD, (0, .11, 0))
    k.board((.64, 0, .54), (.03, .60, .36), OLD, (0, .25, 0)); k.board((-.42, 0, .60), (.03, .64, .26), OLD, (0, -.2, 0)); return k


@thing
def tachka():
    """тачка с кабачками и тыквой"""
    k = barrow(42)
    for x, y, z, r, c, rz in ((.32, -.10, .52, .17, '#8fa648', .5), (.02, .13, .54, .16, '#d8cf9a', 1.4), (-.18, -.13, .56, .15, '#6f8f3f', .2), (.12, -.02, .70, .15, '#dfd7ae', .9)): k.blob((0, 0, 0), (r * 1.75, r * .62, r * .60), c, (8, 11), at(x, y, z, 0, 0, rz), .03)
    a = np.linspace(0, TAU, 25); R = .19; k.grid(np.array([[(-.16 + R * (1 - .08 * (1 - abs(math.cos(4 * t)))) * math.cos(t) * math.cos(p) ** .8, .12 + R * (1 - .08 * (1 - abs(math.cos(4 * t)))) * math.sin(t) * math.cos(p) ** .8, .76 + R * .75 * math.sin(p)) for t in a] for p in np.linspace(-math.pi / 2 + .02, math.pi / 2 - .02, 8)]), FLAT, col=lin('#d9731f'), smooth=True); return k


@thing
def tachka_trava():
    """тачка со скошенной травой: для весны, когда овощей ещё нет"""
    k = barrow(70); g = k.g; k.blob((.10, 0, .60), (.56, .31, .26), '#6f8a3c', (8, 14), wob=.10); n = 170; t = g.uniform(0, TAU, n); q = g.uniform(.1, 1.45, n); N = np.stack([np.cos(t) * np.cos(q), np.sin(t) * np.cos(q), np.sin(q)], -1); p = N * (.56, .31, .26) + (.10, 0, .60); d = N * .55 + np.stack([np.cos(t + 1.2), np.sin(t + 1.2), g.uniform(-.7, .2, n)], -1)
    k.stems(p, d, N, .24, .030, ('#7d9a42', '#93ab50', '#5f7c36', '#b3b568')); return k


@thing
def stupa():
    """ступа с пестом и решето: толкут зерно"""
    k = Kit(43); k.turn([(.21, 0), (.20, .05), (.13, .16), (.12, .24), (.20, .42), (.225, .72), (.19, .72), (.15, .45), (.02, .36)], 16, OLD[2], None, WOOD); k.log((.05, .02, .42), (.17, .06, 1.42), .045, .045, NEW, n=9); k.log((.092, .035, .80), (.13, .047, 1.08), .028, col=NEW, n=8); a = np.linspace(0, TAU, 17); M = at(-.62, .15, .30, 1.15, 0, .3)
    k.grid(np.array([[(.28 * math.cos(t), .28 * math.sin(t), z) for t in a] for z in (0, .12)]), WOOD, col=lin('#c39a62'), smooth=True, M=M); k.disc(np.array([0, 0, .02]), np.array([0, 0, 1.]), .275, '#b7a27a', M, False, 16); k.litter(0, 0, .5, 40, ('#d9b56c', '#c9a055'), .06, .012); return k


# ---------------------------------------------------------------- отсылки, которые выбрал Андрей (ДЕТАЛИ.md)
@thing
def gnezdo():
    """гнездо аистов на коньке крыши: один стоит на одной ноге, другой запрокинул голову и щёлкает. Ноль на коньке"""
    k = Kit(44); g = k.g; n = 420; a = g.uniform(0, TAU, n); z = g.uniform(-.10, .42, n); r = (.62 + .55 * z) * g.uniform(.80, 1.06, n); t = a + math.pi / 2 + g.normal(0, .35, n); k.turn([(.45, -.12), (.72, .10), (.86, .36), (.70, .40), (.30, .30), (.01, .28)], 18, '#5f4f3e')
    k.stems(np.c_[r * np.cos(a), r * np.sin(a), z] - np.c_[np.cos(t), np.sin(t), 0 * t] * .3, np.c_[np.cos(t), np.sin(t), g.normal(0, .16, n)], np.c_[np.cos(a), np.sin(a), 0 * a + .4], .62, .017, (*OLD, *BARK, '#8f8468')); n = 90; a = g.uniform(0, TAU, n); r = .6 * np.sqrt(g.uniform(0, 1, n)); b = g.uniform(0, TAU, n); k.stems(np.c_[r * np.cos(a), r * np.sin(a), np.full(n, .36)], np.c_[np.cos(b), np.sin(b), g.uniform(0, .3, n)], np.tile([0, 0, 1.], (n, 1)), .34, .018, RYE)
    def stork(M, back):
        leg, ink = '#b5472f', '#2b2826'; k.log((0, .03, 0), (.02, .03, .50), .016, col=leg, n=6, M=M)
        if back: k.log((0, -.05, 0), (.02, -.05, .50), .016, col=leg, n=6, M=M)
        else: k.tube([(.02, -.05, .52), (.10, -.05, .36), (-.06, -.05, .33)], .015, 6, FLAT, col=leg, M=M)
        B = M @ at(0, 0, .66, 0, -.30, 0); k.blob((0, 0, 0), (.30, .150, .160), WHITE, (9, 13), B)
        for s in (-1, 1): k.blob((-.13, s * .105, .02), (.27, .055, .115), ink, (7, 10), B)
        k.stems([(-.22, y, -.02) for y in (-.05, 0, .05)], [(-1, y, -.22) for y in (-.12, 0, .12)], [(0, 0, 1.)] * 3, .24, .045, ink, B, FLAT)
        neck = [(.20, 0, .76), (.31, 0, .92), (.24, 0, 1.06), (.12, 0, 1.12)] if back else [(.20, 0, .76), (.34, 0, .90), (.33, 0, 1.06), (.36, 0, 1.20)]; k.tube(neck, [.085, .058, .046, .042], 9, FLAT, col=WHITE, M=M); h = np.array(neck[-1]); d = np.array([-.62, 0, .55]) if back else np.array([.97, 0, -.22]); k.blob(h, (.075, .055, .058), WHITE, (7, 9), M)
        for e in ((-.05, .05) if back else (0,)): k.log(h + d * .05, h + d * .36 + [0, 0, e], .022, .006, leg, n=6, M=M)
        for s in (-1, 1): k.blob(h + [.02, s * .047, .015], .013, ink, (4, 6), M)
    stork(at(.22, .12, .36, 0, 0, .5), False); stork(at(-.28, -.20, .36, 0, 0, 2.5), True); return k


@thing
def molbert():
    """мольберт художника: холст смотрит на минус y, на нём тот же вид, что на экране (holst.png снят с этого места), рядом ящик с красками"""
    from PIL import Image
    k = Kit(45); W, H = 1.24, .86; T = at(0, 0, 1.02, -.16)
    for s in (-1, 1): k.log((s * .46, -.12, 0), (s * .12, .16, 1.98), .022, .018, NEW, n=6)
    k.log((0, .85, 0), (0, .17, 1.75), .022, .018, NEW, n=6); k.board((0, -.03, -.02), (1.02, .10, .035), NEW, M=T); im = np.asarray(Image.open(os.path.join(HERE, 'holst.png')).convert('RGB'), float) / 255; h, w = im.shape[:2]
    k.plain((0, .015, H / 2), (W + .03, .025, H + .03), '#d9d0bd', M=T); X, Z = np.linspace(-W / 2, W / 2, w + 1), np.linspace(H, 0, h + 1)
    for j in range(h):      # каждый мазок отдельный, края неровные
        for i in range(w): q = k.g.normal(0, .004, 4); c = np.array(lin('#%02x%02x%02x' % tuple(int(v * 255) for v in im[j, i]))) * k.g.uniform(.9, 1.1); k.add([(X[i] + q[0], -.002, Z[j + 1] + q[1]), (X[i + 1] + q[2], -.002, Z[j + 1] + q[1]), (X[i + 1] + q[2], -.002, Z[j] + q[3]), (X[i] + q[0], -.002, Z[j] + q[3])], [[0, 1, 2, 3]], FLAT, col=c, smooth=False, M=T)
    B = at(-.95, -.35, 0, 0, 0, .4)
    for x in (-.2, .2):
        for s in (-1, 1): k.log((x, -s * .18, 0), (x, s * .16, .46), .014, col=NEW, n=5, M=B)
    k.plain((0, 0, .50), (.56, .38, .07), '#7a5a3c', M=B); k.plain((0, .20, .66), (.56, .03, .30), '#8a6846', M=B); [k.blob((-.21 + .07 * i, -.06 + .05 * (i % 2), .545), (.030, .026, .014), c, (4, 7), B) for i, c in enumerate(('#e8e2d2', '#c79a3c', '#a83c30', '#4f7434', '#3a6f96', '#6b5644', '#2b2826'))]
    return k


@thing
def zontik():
    """красный зонтик: ноль под ногами у того, кто его держит, рукоять у плеча"""
    k = Kit(46); M = at(.02, -.24, 1.12, .10, -.16); k.log((0, 0, -.18), (0, 0, .98), .012, col='#4a3426', n=6, M=M); n = 9; R = .66; T = np.linspace(0, 1, 6); dome = lambda t: (R * math.sin(t * 1.22) / math.sin(1.22), .92 - .34 * t ** 2)
    for i in range(n): a0, a1 = TAU * i / n, TAU * (i + 1) / n; k.grid(np.array([[(dome(t)[0] * math.cos(a) * (1 - .10 * t * math.sin(math.pi * f)), dome(t)[0] * math.sin(a) * (1 - .10 * t * math.sin(math.pi * f)), dome(t)[1] + .035 * t * math.sin(math.pi * f)) for f, a in zip((0, .33, .67, 1), np.linspace(a0, a1, 4))] for t in T]), FLAT, col=np.array(lin('#b32a24')) * (1.0 if i % 2 else .86), smooth=True, M=M)
    a = np.linspace(0, TAU, 37); k.tube([((R - .01) * math.cos(t) * (1 - .10 * abs(math.sin(n * t / 2))), (R - .01) * math.sin(t) * (1 - .10 * abs(math.sin(n * t / 2))), .575 + .035 * abs(math.sin(n * t / 2))) for t in a], .014, 5, FLAT, col='#e6d9c4', M=M); k.log((0, 0, .92), (0, 0, 1.02), .010, .004, '#e6d9c4', n=5, M=M); return k


# ---------------------------------------------------------------- 1800 год
def wheel(k, x, y, r, n=12, col='#8a2f26', M=None):
    """каретное колесо в плоскости xz: обод, спицы, ступица"""
    a = np.linspace(0, TAU, 25); k.tube([(x + r * math.cos(t), y, r + r * math.sin(t)) for t in a], .042, 6, FLAT, col='#4a4038', M=M); k.tube([(x + (r - .05) * math.cos(t), y, r + (r - .05) * math.sin(t)) for t in a], .036, 6, FLAT, col=col, M=M)
    for i in range(n): t = TAU * (i + .5) / n; k.log((x + .06 * math.cos(t), y, r + .06 * math.sin(t)), (x + (r - .05) * math.cos(t), y, r + (r - .05) * math.sin(t)), .022, .016, col, n=5, M=M)
    k.log((x, y - .13, r), (x, y + .13, r), .085, .085, '#c69a45', '#c69a45', n=9, M=M)


@thing
def kareta():
    """барская карета: кузов на ремнях, козлы под сукном, большие колёса, дышло и хомуты на четвёрку. Лошади отдельно (LIFE), их места: x 3.75 и 6.45, y ±.56"""
    k = Kit(51); G, D, C = '#c9a04a', '#2f4a3c', '#6e2a2a'
    for x, r in ((-1.45, .78), (1.55, .54)):
        for s in (-1, 1): wheel(k, x, s * .84, r, 12 if r > .6 else 10)
        k.log((x, -.84, r), (x, .84, r), .055, col='#4a3a2e')
    for s in (-1, 1): k.tube([(-1.75, s * .36, 1.30), (-1.55, s * .36, .88), (-.6, s * .34, .60), (.8, s * .34, .62), (1.55, s * .30, .72), (1.75, s * .28, 1.02)], .045, 7, FLAT, col=C); k.tube([(-1.75, s * .36, 1.30), (-1.2, s * .40, 1.02), (-.75, s * .42, .98)], .022, 5, FLAT, col='#3a2b22'); k.tube([(1.70, s * .28, 1.04), (1.1, s * .40, .98), (.75, s * .42, .98)], .022, 5, FLAT, col='#3a2b22')
    # кузов: бока выгнуты лодочкой, пояс золотой, крыша тёмная с шишечками
    Z = np.array([.86, 1.00, 1.30, 1.62, 1.66, 2.36, 2.42]); X0 = np.array([-.52, -.78, -.98, -1.02, -1.02, -.98, -.98]); X1 = np.array([.52, .74, .90, .94, .94, .90, .90]); Y = np.array([.42, .56, .66, .70, .70, .67, .67]); O = np.array([[(x0, -y, z), (x1, -y, z), (x1, y, z), (x0, y, z), (x0, -y, z)] for z, x0, x1, y in zip(Z, X0, X1, Y)]); low, top = O[:5], O[4:]
    k.grid(low, FLAT, col=D, smooth=False); k.grid(top, FLAT, col='#274036', smooth=False); k.add(O[0][:4], [[3, 2, 1, 0]], FLAT, col=C)
    k.grid(np.array([[(x * .99 if i < 3 else x * (.99 - .35 * (i - 2)), y * (1.05 if i < 3 else 1.05 - .4 * (i - 2)), z) for x, y in ((-1.06, -.72), (.98, -.72), (.98, .72), (-1.06, .72), (-1.06, -.72))] for i, z in enumerate((2.40, 2.46, 2.50, 2.60, 2.64))]), FLAT, col='#33292a', smooth=False); k.add([(-.31, -.18, 2.635), (.29, -.18, 2.635), (.29, .18, 2.635), (-.31, .18, 2.635)], [[0, 1, 2, 3]], FLAT, col='#33292a')
    for s in (-1, 1):
        for x in (-1.0, .92): k.blob((x, s * .68, 2.56), (.055, .055, .085), G, (6, 8)); k.log((x, s * .69, 1.64), (x * .97, s * .67, 2.42), .030, col=G, n=6)
        k.tube([(-1.03, s * .715, 1.64), (.95, s * .715, 1.64)], .030, 6, FLAT, col=G); k.tube([(-1.03, s * .70, 2.42), (.95, s * .70, 2.42)], .030, 6, FLAT, col=G); k.tube([(-.80, s * .60, 1.02), (.76, s * .60, 1.02)], .022, 6, FLAT, col=G)
        for x0, x1, m in ((-.92, -.42, FLAT), (-.32, .30, GLASS), (.40, .84, FLAT)):      # окна: в двери стекло, по бокам шторки
            q = s * .708; k.add([(x0, q, 1.74), (x1, q, 1.74), (x1, q * .985, 2.32), (x0, q * .985, 2.32)], [[0, 1, 2, 3]], m, col='#33444a' if m == GLASS else '#8c3a32'); k.tube([(x0, q, 1.74), (x1, q, 1.74), (x1, q * .985, 2.32), (x0, q * .985, 2.32), (x0, q, 1.74)], .018, 5, FLAT, col=G)
        k.tube([(-.36, s * .60, .98), (-.36, s * .715, 1.62)], .016, 5, FLAT, col=G); k.tube([(.34, s * .60, .98), (.34, s * .715, 1.62)], .016, 5, FLAT, col=G); k.blob((-.01, s * .69, 1.34), (.17, .02, .20), G, (7, 11)); k.blob((-.01, s * .705, 1.34), (.12, .02, .145), '#a83c30', (7, 11)); k.log((.98, s * .74, 1.95), (.98, s * .74, 2.22), .05, .065, '#d8c07a', '#d8c07a', n=8)
    # козлы и запятки
    k.plain((1.42, 0, 1.44), (.62, 1.02, .16), C, (0, -.08, 0)); k.cloth([[(1.42 + .36 * math.cos(t) * 1.1, .56 * math.sin(t) * 1.1, z + .04 * math.sin(6 * t)) for t in np.linspace(0, TAU, 25)] for z in (1.50, 1.12)], '#7d2e2a'); k.tube([(1.42 + .40 * math.cos(t), .62 * math.sin(t), 1.14 + .04 * math.sin(6 * t)) for t in np.linspace(0, TAU, 25)], .020, 5, FLAT, col=G)
    k.plain((1.92, 0, .92), (.42, .90, .05), '#4a3a2e', (0, -.5, 0)); k.plain((-1.62, 0, 1.12), (.46, .84, .07), '#4a3a2e'); k.plain((-1.45, 0, 1.55), (.30, .78, .42), '#5b4030'); [k.tube([(-1.62, y, 1.33), (-1.62, y, 1.77), (-1.28, y, 1.78)], .018, 5, FLAT, col='#2f2622') for y in (-.24, .24)]
    # дышло, вальки, постромки и хомуты
    k.log((1.6, 0, .66), (7.0, 0, .98), .05, .035, '#6b4a34'); [k.log((x, -.62, .80), (x, .62, .80), .035, col='#6b4a34') for x in (2.35, 5.05)]
    for x in (3.75, 6.45):
        for s in (-1, 1):
            y0 = s * .56; a = np.linspace(0, TAU, 21); k.tube([(x + .52 + .10 * math.sin(t), y0 + .33 * math.cos(t), 1.20 + .44 * math.sin(t)) for t in a], .042, 7, FLAT, col='#8c2f28'); k.tube([(x + .47 + .10 * math.sin(t), y0 + .35 * math.cos(t), 1.20 + .46 * math.sin(t)) for t in a], .018, 5, FLAT, col=G); k.tube([(x - .02, y0 + .335 * math.cos(t), 1.17 + .37 * math.sin(t)) for t in a], .022, 5, FLAT, col='#3a2b22')
            for q in (-1, 1): k.tube([(x + .5, y0 + q * .34, 1.10), (x - .5, y0 + q * .34, 1.02), (x - 1.35, y0 + q * .20, .82)], .016, 5, FLAT, col='#3a2b22')
    for s in (-1, 1): k.tube([(1.75, s * .10, 1.74), (2.9, s * .40, 1.52), (3.8, s * .55, 1.60), (4.35, s * .56, 1.66)], .012, 5, FLAT, col='#3a2b22')
    return k


@thing
def svinya():
    """свинья спит в луже: лежит на боку, рыло на краю. Ноль на воде"""
    k = Kit(52); g = k.g; F0 = .10; a = np.linspace(0, TAU, 33)[:-1]; wob = 1 + .10 * np.sin(3 * a + 1) + .07 * np.sin(5 * a + 2); ring = lambda q, z: [(2.05 * q * w * math.cos(t), 1.35 * q * w * math.sin(t), z) for t, w in zip(a, wob)]; n = len(a)
    V = [(0, 0, .13)] + ring(1, .13); k.add(V, [[0, 1 + i, 1 + (i + 1) % n] for i in range(n)], GLASS, col='#5b4c3e'); rows = [ring(1.0, .12), ring(1.04, .19), ring(1.13, .16), ring(1.26, -.05)]; k.grid(np.array([r + [r[0]] for r in rows]), FLAT, col='#4d3a2c', smooth=True)
    skin, mud, dark = '#bd8c79', '#54402f', '#9a6658'; k.blob((0, 0, .27 + F0), (.84, .40, .36), skin, (13, 19), wob=.02); k.blob((-.02, .02, .13 + F0), (.90, .46, .24), mud, (9, 17), wob=.05); k.blob((-.46, .04, .33 + F0), (.42, .37, .34), skin, (9, 13)); k.blob((.34, .02, .52 + F0), (.26, .20, .14), mud, (7, 11), wob=.12)
    H = at(.82, -.04, .26 + F0, 0, .22, -.25); k.blob((0, 0, 0), (.32, .235, .235), skin, (10, 14), H); k.log((.18, 0, -.04), (.47, 0, -.07), .135, .105, skin, dark, n=12, M=H); [k.blob((.475, s * .040, -.06), (.012, .020, .028), '#6b3f38', (5, 7), H) for s in (-1, 1)]
    for s in (-1, 1): k.leaf((-.02, s * .13, .17), (.62, s * .35, .30), (-.3, s * .5, .9), .30, .30, '#cf8f7c', .22); k.blob((.17, s * .175, .085), (.022, .016, .010), '#2b2320', (5, 7), H)
    for x, s in ((.42, 1), (.24, 1), (-.52, 1), (-.72, 1)): k.log((x, s * .30, .17 + F0), (x + .10, s * .74, .10 + F0), .075, .050, skin, '#5a4038', n=8)
    t = np.linspace(0, 1, 16); k.tube([(-.86 - .10 * u, .05 * math.sin(u * 11), F0 + .42 + .05 * math.cos(u * 11) + .05 * u) for u in t], .017, 5, FLAT, col=dark); return k


@thing
def pavlin():
    """павлин распустил хвост: веер позади, сам смотрит в плюс x"""
    k = Kit(53); g = k.g; blue, teal = '#1f4f9c', '#1c7f86'; rows = ((1.30, 27, .30), (1.08, 23, .27), (.86, 19, .24), (.64, 15, .21)); O = np.array([-.20, 0, .34]); up = nrm(np.array([-.26, 0, 1.])); side = np.array([0, 1., 0]); face = np.cross(side, up); face = face if face[0] > 0 else -face
    for j, (R, n, w) in enumerate(rows):
        for i, t in enumerate(np.linspace(-1.62, 1.62, n)):
            q = t + g.normal(0, .012); d = up * math.cos(q) + side * math.sin(q); e = np.cross(face, d); c = O + face * (.012 * j + .05 * (1 - R / 1.3)); tip = c + d * R; root = c + d * .18; W = w * .5
            k.add([root - e * .02, root + e * .02, c + d * R * .72 + e * W * .55, c + d * R * .72 - e * W * .55], [[0, 1, 2, 3]], FLAT, col=np.array(lin(('#3f8f4a', '#2f7d4f', '#4a9a4a', '#2c7a5a')[j])) * g.uniform(.85, 1.15)); a = np.linspace(0, TAU, 11)[:-1]
            for r, f, cc in ((W * .98, 0, ('#4aa052', '#3a8a55')[i % 2]), (W * .66, .004, '#b98a34'), (W * .46, .008, '#1fa0a6'), (W * .25, .012, '#1b2f7c')): v = tip - d * W * .7 + face * f; k.add([v, *[v + (e * math.cos(u) + d * math.sin(u) * 1.15) * r for u in a]], [[0, 1 + m, 1 + (m + 1) % 10] for m in range(10)], FLAT, col=cc)
    k.stems([O + up * .1 + side * y - face * .05 for y in np.linspace(-.25, .25, 13)], [up + side * y for y in np.linspace(-1.4, 1.4, 13)], [-face] * 13, .55, .05, ('#8a7358', '#7a6450'), kind=FLAT)
    for s in (-1, 1): k.log((.02, s * .06, 0), (0, s * .05, .30), .016, col='#8a7a68', n=6); [k.log((.02, s * .06, .01), (.02 + .11 * math.cos(b), s * .06 + .11 * math.sin(b), .01), .010, col='#8a7a68', n=5) for b in (-.5, 0, .5)]; k.blob((-.08, s * .10, .44), (.21, .05, .11), '#9a7f5c', (7, 9))
    k.blob((-.02, 0, .42), (.25, .135, .155), blue, (9, 13)); k.tube([(.12, 0, .46), (.24, 0, .62), (.20, 0, .82), (.23, 0, .98)], [.105, .070, .050, .044], 9, FLAT, col=blue); h = np.array([.25, 0, 1.02]); k.blob(h, (.068, .050, .052), blue, (7, 9)); k.log(h + [.05, 0, 0], h + [.14, 0, -.03], .020, .005, '#8d8272', n=6)
    for s in (-1, 1): k.blob(h + [.02, s * .040, .018], (.030, .012, .014), WHITE, (5, 7)); k.blob(h + [.028, s * .050, .010], .009, '#201c1a', (4, 6))
    for b in (-.5, -.25, 0, .25, .5): p = h + [-.02 + .10 * math.sin(b), 0, .04 + .15 * math.cos(b)]; k.log(h + [0, 0, .04], p, .004, col=teal, n=4); k.blob(p, (.020, .012, .022), teal, (5, 7))
    return k


@thing
def tsaplya():
    """серая цапля стоит в воде на одной ноге и ждёт. Ноль на дне"""
    k = Kit(54); G, ink = '#9aa3aa', '#2b2d33'; k.log((0, .03, 0), (.02, .03, .72), .017, col='#8a7a50', n=6); k.tube([(.02, -.05, .72), (.13, -.06, .56), (-.05, -.06, .50)], .015, 6, FLAT, col='#8a7a50'); B = at(-.02, 0, .84, 0, -.42, 0); k.blob((0, 0, 0), (.33, .145, .155), '#c3c8ca', (9, 13), B)
    for s in (-1, 1): k.blob((-.07, s * .095, .03), (.31, .055, .115), G, (7, 11), B); k.blob((-.26, s * .075, -.01), (.15, .045, .065), ink, (6, 9), B)
    k.tube([(.22, 0, 1.00), (.34, 0, 1.10), (.27, 0, 1.24), (.17, 0, 1.34), (.22, 0, 1.47), (.30, 0, 1.52)], [.075, .055, .044, .040, .040, .046], 9, FLAT, col='#e4e2da'); h = np.array([.33, 0, 1.53]); k.blob(h, (.085, .048, .046), '#e8e5dc', (7, 9)); k.log(h + [.06, 0, 0], h + [.36, 0, -.05], .024, .005, '#c98f3c', n=6)
    k.stems([h + [-.03, s * .03, .03] for s in (-1, 1)] * 2, [(-1, s * .10, -.12) for s in (-1, 1)] * 2, [(0, 0, 1.)] * 4, .30, .018, ink, kind=FLAT); [k.blob(h + [.03, s * .043, .008], .010, '#d9b23c', (4, 6)) for s in (-1, 1)]; k.stems([(.24, y, .98) for y in (-.05, 0, .05)], [(.35, y, -1.) for y in (-.2, 0, .2)], [(1., 0, .2)] * 3, .24, .020, '#d9d8d0', kind=FLAT); return k


@thing
def holsty():
    """холсты белятся на лугу: четыре длинные полосы, прижаты камнями и колышками, рядом ведро с ковшом"""
    k = Kit(55); g = k.g
    for i, (y, L, x0) in enumerate(((-1.55, 8.6, -4.3), (-.55, 7.4, -3.4), (.50, 8.9, -4.5), (1.50, 6.8, -3.2))):
        X = np.linspace(x0, x0 + L, 40); w = .29; f = g.uniform(0, 6, 3); top = lambda x: .20 + .022 * math.sin(2.1 * x + f[0]) + .014 * math.sin(5.3 * x + f[1]); mid = lambda x: y + .07 * math.sin(.5 * x + f[2]); c = np.array(lin(('#e9e2d1', '#ddd2b8', '#efe9db', '#d5c8aa')[i]))
        k.grid(np.array([[(x, mid(x) + v * w, top(x) + .012 * math.sin(7 * x + 9 * v) - (.12 if abs(v) == 1 else 0)) for v in (-1, -.94, -.3, .3, .94, 1)] for x in X]), FLAT, col=c, smooth=True)
        for x in (x0 + .12, x0 + L * .5, x0 + L - .12):
            for s in (-1, 1): k.blob((x + g.normal(0, .06), mid(x) + s * w * .92, .21), g.uniform(.06, .10, 3) * [1.2, 1, .8], ('#8b867c', '#77726a', '#99938a')[g.integers(3)], (6, 9), wob=.10)
    tub(k, 4.9, .9, .15, .19, .30, OLD[2], .6, (.2, .8), 14); return k


@thing
def beryozka():
    """троицкая берёзка: деревце с лентами, вокруг примятая трава и венок у корня"""
    k = Kit(56); g = k.g; H = 4.3; P = np.array([(0, 0, -.1), (.04, .02, 1.2), (-.03, .05, 2.4), (.05, 0, 3.5), (.02, .02, H)]); k.tube(P, [.075, .064, .050, .032, .012], 9, FLAT, col='#e9e4d8')
    for i in range(26): z = g.uniform(.05, 3.4); a = g.uniform(0, TAU); r = .072 - .013 * z; k.plain((r * math.cos(a) + .02, r * math.sin(a) + .02, z), (.035, .07, .022), '#3a322c', (0, 0, a))
    L = []; RIB = ('#c23a2e', '#e0b23c', '#2f6fae', '#e8e0d0', '#c23a2e', '#7a3f8c')
    for i in range(34):
        z = g.uniform(1.35, 4.0); a = i * 2.4 + g.normal(0, .3); r = (1.10 - .55 * abs(z - 2.3) / 1.7) * g.uniform(.75, 1.1); p0 = np.array([.02, .02, z]); p1 = p0 + [r * math.cos(a) * .7, r * math.sin(a) * .7, .42]; p2 = p0 + [r * math.cos(a), r * math.sin(a), .18]; k.tube([p0, p1, p2], [.016, .010, .005], 5, FLAT, col='#8a7a66')
        for t in g.uniform(.2, 1.08, 24): q = (p0 * (1 - t) ** 2 + 2 * t * (1 - t) * p1 + p2 * t * t) + g.normal(0, .10, 3); L.append(q)
        if i % 3 == 0:      # лента свисает с конца ветки
            c = RIB[(i // 3) % 6]; W = np.array([-math.sin(a), math.cos(a), 0]) * .045; T = np.linspace(0, 1, 9); l = g.uniform(.8, 1.35); k.grid(np.array([[p2 + s * W + np.array([math.cos(a), math.sin(a), 0]) * .10 * math.sin(5 * t + i) + W * 1.6 * math.sin(4 * t + i) + [0, 0, -l * t] for s in (-1, 1)] for t in T]), FLAT, col=c, smooth=True)
    for q in L: d = g.normal(0, 1, 3) * [1, 1, .5] + [0, 0, -.35]; k.leaf(q, d, g.normal(0, .5, 3) + [0, 0, 1], .25, .19, ('#6d9a42', '#82ad4e', '#5a8838', '#9bbd5c')[g.integers(4)], .12)
    for z, c in ((.95, '#c23a2e'), (1.05, '#e8e0d0'), (1.15, '#2f6fae')): a = np.linspace(0, TAU, 13); k.tube([(.082 * math.cos(t) + .035, .082 * math.sin(t) + .015, z + .02 * math.sin(t)) for t in a], .030, 6, FLAT, col=c)
    for i in range(60): a = TAU * i / 60; q = np.array([.72 * math.cos(a), .72 * math.sin(a), .07]); k.leaf(q, (-math.sin(a), math.cos(a), .2), (math.cos(a), math.sin(a), 1), .16, .09, ('#5a8838', '#6d9a42')[i % 2]); i % 4 or k.blob(q + [0, 0, .05], (.045, .045, .03), ('#e8e0d0', '#e0b23c', '#c86a8a')[i // 4 % 3], (5, 7))
    return k


@thing
def lyulka():
    """люлька на трёх жердях у края поля: полог от солнца, рядом кувшин и узелок"""
    k = Kit(57); T = np.array([0, 0, 2.15])
    for a in (.4, 2.5, 4.6): d = np.array([math.cos(a), math.sin(a), 0]); k.log(d * 1.05, T - d * .14 + [0, 0, .16], .038, .026, OLD, n=7)
    k.tube([(.10 * math.cos(t), .10 * math.sin(t), 2.02 + .01 * t) for t in np.linspace(0, 3 * TAU, 30)], .014, 5, FLAT, col=ROPE); C = np.array([0, 0, .82])
    for x in (-.40, .40):
        for y in (-.20, .20): k.rope([T - [0, 0, .1], C + [x, y, .16]], .010)
    X = np.linspace(-.45, .45, 9); a = np.linspace(math.pi, TAU, 9); k.grid(np.array([[(x, .24 * math.cos(t) * (1 - .25 * (x / .45) ** 4), .82 + .13 + .24 * math.sin(t)) for t in a] for x in X]), WOOD, col='#a58258'); k.grid(np.array([[(x * .94, .215 * math.cos(t) * (1 - .25 * (x / .45) ** 4), .82 + .13 + .20 * math.sin(t)) for t in a] for x in X]), WOOD, col='#7d6345', flip=True)
    k.blob((0, 0, .90), (.36, .17, .10), '#e8e0d0', (7, 11), wob=.05); k.blob((.24, 0, 1.0), (.085, .08, .08), '#e0ac8c', (7, 9)); k.blob((-.04, 0, .975), (.24, .16, .05), '#b7372c', (7, 11), wob=.06)      # младенец под красным одеялом
    k.cloth([[(u * .62, v * (.34 + .30 * (1 - t)), 1.92 - .72 * (1 - t) + .03 * math.sin(9 * u)) for v, t in ((-1, 0), (-1, .5), (-.2, 1), (.2, 1), (1, .5), (1, 0))] for u in np.linspace(-1, 1, 7)], '#ddd2b8'); k.turn([(.001, 0), (.10, .01), (.15, .12), (.13, .22), (.06, .29), (.075, .36)], 14, '#8c4a32', at(1.15, .55)); k.blob((1.45, .1, .12), (.19, .17, .13), '#c9b48a', (7, 11), wob=.10); return k


@thing
def portret():
    """портрет барина в золотой раме, стоит на двух жердях, которые лежат на плечах у четверых: ноль на плечах. Лицом на минус y, едет вдоль x"""
    from PIL import Image
    k = Kit(58); im = np.asarray(Image.open(os.path.join(HERE, 'portret.png')).convert('RGB'), float) / 255; h, w = im.shape[:2]; W, H = 1.62, 2.05; G = ('#a8833c', '#8c6a2c', '#c09c55')
    for s in (-1, 1): k.log((-1.75, s * .27, 0), (1.75, s * .27, .01), .042, col=NEW, n=8)
    for x in (-.70, 0, .70): k.board((x, 0, .055), (.10, .70, .05), NEW)
    for s in (-1, 1): k.log((s * .55, .33, .06), (s * .55, .05, 1.60), .026, col=NEW, n=6)
    k.plain((0, .035, H / 2 + .30), (W + .30, .05, H + .30), '#6b5238')
    for r, y, t, c in ((.11, -.03, .115, 0), (.03, -.075, .045, 2), (.20, -.035, .05, 1)): a, b = W / 2 + r, H / 2 + r; z = H / 2 + .30; [k.log(p, q, t * .55, t * .55, G[c], G[c], n=7) for p, q in (((-a, y, z - b), (a, y, z - b)), ((a, y, z - b), (a, y, z + b)), ((a, y, z + b), (-a, y, z + b)), ((-a, y, z + b), (-a, y, z - b)))]
    for x, z in [(sx * (W / 2 + .11), H / 2 + .30 + sz * (H / 2 + .11)) for sx in (-1, 0, 1) for sz in (-1, 0, 1) if sx or sz]: k.blob((x, -.07, z), (.12, .06, .12), G[2], (7, 10), wob=.18)
    k.blob((0, -.07, H + .62), (.20, .07, .15), G[2], (7, 11), wob=.12); k.blob((0, -.12, H + .60), (.09, .04, .09), '#a83c30', (6, 9))
    # холст: сетка сдвинутых точек, цвет перетекает от одной к другой, поэтому мазки неровные, а не клетками
    X, Z = np.meshgrid(np.linspace(-W / 2, W / 2, w), np.linspace(H + .30, .30, h)); q = k.g.uniform(-.38, .38, (2, h, w)); q[0][:, (0, -1)] = 0; q[1][(0, -1), :] = 0; V = np.stack([X + q[0] * W / w, np.full_like(X, -.004), Z + q[1] * H / h], -1).reshape(-1, 3)
    C = np.array([lin('#%02x%02x%02x' % tuple(int(v * 255) for v in c)) for c in im.reshape(-1, 3)]) * k.g.uniform(.92, 1.08, (h * w, 1)); a = (np.arange(h - 1)[:, None] * w + np.arange(w - 1)).ravel(); k.add(V, np.stack([a + w, a + w + 1, a + 1, a], -1), FLAT, col=C, smooth=False)
    return k


# колодец 1800 года: яма, куча, сруб по венцам, вёдра и лопаты. Что когда видно, решает src/kolodec.js
@thing
def yama():
    """вырытая яма: тёмный круг с рыхлым краем. Земля под ней не вырезана"""
    k = Kit(61); g = k.g; a = np.linspace(0, TAU, 29); w = 1 + .05 * np.sin(3 * a + 1) + .04 * np.sin(7 * a); R = lambda q, z, j=0: [(q * u * math.cos(t), q * u * math.sin(t), z) for t, u in zip(a, w)]; k.add([(0, 0, .19), *R(.92, .20)[:-1]], [[0, 1 + i, 1 + (i + 1) % 28] for i in range(28)], FLAT, col='#1f1813')
    k.grid(np.array([R(.90, .19), R(.97, .30), R(1.08, .28), R(1.30, .10), R(1.40, -.10)]), FLAT, col='#4a392c', smooth=True); n = 60; b = g.uniform(0, TAU, n); r = g.uniform(.98, 1.35, n); [k.blob((x * math.cos(t), x * math.sin(t), .20), g.uniform(.04, .09, 3), ('#5a4636', '#42332a')[g.integers(2)], (5, 7), wob=.15) for t, x in zip(b, r)]; return k


def heap(seed, cols):
    k = Kit(seed); g = k.g; a = np.linspace(0, TAU, 27); Q = np.linspace(0, 1, 8); f = g.uniform(0, 6, 4); P = np.array([[((1.35 * q + .02) * (1 + .08 * math.sin(3 * t + f[0]) + .05 * math.sin(5 * t + f[1])) * math.cos(t), (1.15 * q + .02) * (1 + .08 * math.sin(2 * t + f[2]) + .05 * math.sin(5 * t + f[3])) * math.sin(t), .98 * (1 - q) ** 1.15 * (1 + .10 * math.sin(4 * t + 7 * q)) - .06 * q) for t in a] for q in Q]); C = np.array([[np.array(lin(cols[int(g.integers(len(cols)))])) for _ in a] for _ in Q]); C[:, -1] = C[:, 0]; P[:, -1] = P[:, 0]; k.grid(P, FLAT, col=C.reshape(-1, 3), smooth=True)
    for _ in range(90): q = g.uniform(.05, 1.08); t = g.uniform(0, TAU); k.blob((1.35 * q * math.cos(t), 1.15 * q * math.sin(t), max(.02, .98 * (1 - min(q, 1)) ** 1.15)), g.uniform(.035, .095, 3), cols[int(g.integers(len(cols)))], (5, 7), wob=.15)
    return k


@thing
def kucha(): return heap(62, ('#4a3a2e', '#3f3127', '#574536', '#5f4a38'))
@thing
def kucha_glina(): return heap(63, ('#6b4738', '#744f3f', '#5f3e31', '#7f5a49'))


@thing
def venec():
    """один венец сруба: четыре бревна в замок, внутри проём 1 на 1, высота .22"""
    k = Kit(64)
    for s in (-1, 1): k.log((-.86, s * .60, .10), (.86, s * .60 + .01, .10), .115, .108, NEW, n=10); k.log((s * .60, -.86, .21), (s * .60 + .01, .86, .21), .115, .108, NEW, n=10)
    return k


def bucket(seed, water):
    k = Live(seed, .07, .017, 1.3); k.touch(0, 0, .012, .15, dark=.8); tub(k, 0, 0, .125, .165, .29, OLD[2], water, (.18, .82), 14); a = np.linspace(0, math.pi, 11); k.tube([(.165 * math.cos(t), .02 + .03 * math.sin(t), .29 + .16 * math.sin(t)) for t in a] if water else [(.165 * math.cos(t), .05 + .15 * math.sin(t), .29 - .03 * math.sin(t)) for t in a], .010, 5, FLAT, col=IRON); return k


@thing
def vedro(): return bucket(65, None)
@thing
def vedro_polnoe(): return bucket(66, .84)
@thing
def koromyslo():
    """коромысло лежит на траве"""
    k = Live(67, .09, .018, 1.4); t = np.linspace(-1, 1, 11); k.tube([(x * .72, .10 * (1 - x * x), .09 + .05 * (1 - x * x)) for x in t], .024, 7, WOOD, col=NEW[1])
    for s in (-1, 1): k.tube([(s * .72, 0, .09), (s * .76, -.12, .07), (s * .70, -.20, .06)], .010, 5, FLAT, col=IRON)
    return k


@thing
def lopata():
    """деревянная лопата с железной оковкой, воткнута в землю"""
    k = Kit(68); M = at(0, 0, 0, .10, .12); k.log((0, 0, .22), (0, 0, 1.32), .019, .017, NEW, n=7, M=M); k.log((0, -.10, 1.32), (0, .10, 1.32), .018, col=NEW, n=6, M=M); k.board((0, 0, .16), (.022, .21, .34), NEW, M=M); k.plain((0, 0, .02), (.028, .22, .10), '#6a6560', M=M); return k


@thing
def igrushki():
    """глиняные свистульки сохнут на дощечке: конёк, птица, козёл, все красные"""
    k = Kit(69); k.board((0, 0, .06), (.80, .28, .04), OLD); [k.log((x, -.13, .02), (x, .13, .02), .025, col=BARK, n=6) for x in (-.28, .28)]; c = ('#96523a', '#8a4830', '#a35f42')
    for i, x in enumerate((-.28, -.04, .22)):
        M = at(x, 0, .08, 0, 0, (.2, -.3, .4)[i]); k.blob((0, 0, .075), (.085, .040, .045), c[i], (7, 10), M); k.blob((.075, 0, .15), (.032, .024, .036), c[i], (6, 8), M); k.log((.045, 0, .09), (.075, 0, .15), .026, .020, c[i], n=7, M=M)
        if i != 1: [k.log((u, v * .024, .06), (u, v * .028, 0), .013, col=c[i], n=6, M=M) for u in (-.05, .05) for v in (-1, 1)]
    return k


# ---------------------------------------------------------------- колодцы 1800 года: чем кончается первый выбор
CLAY = ('#8a4a33', '#7c4230', '#96553c', '#71392a')


def crib(k, h, w=.62, r=.105, over=.27, cols=NEW, z0=.04):
    """сруб колодца: венцы в обло, концы торчат, внутри темно и вода"""
    for i in range(h):
        z = z0 + r + i * r * 1.86
        for s in (-1, 1): o = k.g.normal(over, .035, 4); k.log((-w - o[0], s * w, z), (w + o[1], s * w, z), r, r * .95, cols, n=10); k.log((s * w, -w - o[2], z + r * .93), (s * w, w + o[3], z + r * .93), r, r * .95, cols, n=10)
    top = z0 + r + (h - 1) * r * 1.86 + r * 1.93; q = w - r * .6
    k.add([(-q, -q, top * .55), (q, -q, top * .55), (q, q, top * .55), (-q, q, top * .55)], [[0, 1, 2, 3]], GLASS, col='#26343a')
    for s in (-1, 1): k.add([(s * q, -q, top * .5), (s * q, q, top * .5), (s * q, q, top - .02), (s * q, -q, top - .02)], [[0, 1, 2, 3]], WOOD, col='#3a2f26'); k.add([(-q, s * q, top * .5), (q, s * q, top * .5), (q, s * q, top - .02), (-q, s * q, top - .02)], [[0, 1, 2, 3]], WOOD, col='#3a2f26')
    return top


@thing
def kolodec():
    """колодец-журавль: свежий сруб, рогатый столб, длинная жердь с грузом на хвосте, на шесте бадья. Вперёд (x) смотрит сруб"""
    k = Live(71, .16, .030, 1.05); g = k.g; top = crib(k, 5); [k.touch(0, s * .66, .03, 1.0, .26, dark=.85) for s in (-1, 1)]; [k.touch(s * .66, 0, .03, .26, 1.0, dark=.85) for s in (-1, 1)]; k.touch(-3.1, 0, .03, .42, dark=.85); X, Z = -3.1, 4.15
    for y in (-.62, .62): k.log((1.10, y, 0), (1.10, y, .52), .07, col=BARK, n=8)
    for i in (-1, 1): k.board((1.10 + i * .125, 0, .555), (.235, 1.75, .06), NEW, (0, 0, .012 * i))      # лавка для вёдер
    k.log((X, 0, -.1), (X + .05, 0, 3.55), .185, .150, OLD, n=11, bend=.02)
    for s in (-1, 1): k.tube([(X + .05, s * .02, 3.35), (X + .05, s * .17, 3.75), (X + .06, s * .24, 4.15), (X + .05, s * .29, 4.62)], [.125, .105, .085, .062], 9, WOOD, col=OLD[2])
    k.log((X + .06, -.36, Z), (X + .06, .36, Z), .035, col=NEW, n=7)
    a, b = np.array([X - 3.35, 0, 1.85]), np.array([.02, 0, 6.35]); t = np.linspace(0, 1, 9)[:, None]; P = a + (b - a) * t; P[:, 2] += -.16 * np.sin(math.pi * t[:, 0]) + (Z - .02 - (a + (b - a) * ((X - a[0]) / (b[0] - a[0])))[2]) + .15; P[:, 1] += .03 * np.sin(5 * t[:, 0])
    k.tube(P, .125 + (.045 - .125) * t[:, 0], 10, WOOD, col=OLD[0]); k.disc(P[0], nrm(P[0] - P[1]), .125, '#b3966c'); tail, tip = P[0], P[-1]; d = nrm(P[1] - P[0])
    for i, (u, r, L) in enumerate(((.28, .15, .42), (.62, .17, .46))): q = tail + d * u; k.log((q[0], -L, q[2] - .26), (q[0], L, q[2] - .28), r, r * .93, BARK, n=10); [k.rope([(q[0] + .15 * math.cos(v), y, q[2] - .13 + .30 * math.sin(v)) for v in np.linspace(0, TAU, 9)], .017) for y in (-.12, .12)]      # груз
    k.rope([tip, (tip[0], 0, tip[2] - .30)], .016); k.log((tip[0], 0, tip[2] - .25), (.0, 0, 1.78), .024, .021, NEW, n=7)
    M = at(0, 0, 1.24, .05, .04); tub(k, 0, 0, .15, .19, .34, OLD[2], .8, (.18, .82), 16, M=M); v = np.linspace(0, math.pi, 9); k.tube([(.19 * math.cos(q), 0, .34 + .19 * math.sin(q)) for q in v], .012, 5, FLAT, col=IRON, M=M)
    for q in np.linspace(0, TAU, 8)[:-1]: k.blob((X + .34 * math.cos(q), .34 * math.sin(q), .05), g.uniform(.10, .17, 3), ('#8d8a84', '#7d7a75', '#99958c')[g.integers(3)], (6, 9), wob=.1)
    k.litter(.2, .1, 2.1, 70, (*NEW, '#c4a884'), .13, .022, z=.10); return k


@thing
def kolodec_ovrag():
    """колодец на дне оврага: низкий сруб, настил из досок, ворот на двух рогатинах, бадья на краю. Вперёд (x) смотрит настил"""
    k = Live(72, .16, .030, 1.05); g = k.g; top = crib(k, 4); [k.touch(0, s * .66, .03, 1.0, .26, dark=.85) for s in (-1, 1)]; k.touch(1.6, 0, .02, .80, 1.05, dark=.6)
    for i in range(6): k.board((1.02 + i * .235, .03 * (i % 2) - .02, .09), (.215, 1.9 + g.normal(0, .07), .06), NEW, (0, g.normal(0, .012), g.normal(0, .012)))
    for y in (-.65, .65): k.log((.80, y, .02), (2.32, y, .02), .06, col=BARK, n=7)
    for s in (-1, 1):
        k.log((0, s * 1.02, -.05), (0, s * 1.0, 1.42), .085, .072, OLD, n=9)
        for q in (-1, 1): k.tube([(0, s * 1.0, 1.32), (q * .08, s * 1.0, 1.50), (q * .13, s * 1.0, 1.72)], [.062, .052, .036], 7, WOOD, col=OLD[2])
    k.log((0, -1.18, 1.50), (0, 1.30, 1.50), .085, .082, NEW, n=10); k.log((0, 1.34, 1.50), (.30, 1.36, 1.26), .026, col=NEW, n=6); k.log((.30, 1.32, 1.26), (.30, 1.62, 1.26), .024, col=NEW, n=6)
    for i in range(7): y = -.20 + i * .055; k.rope([(.098 * math.cos(q), y, 1.50 + .098 * math.sin(q)) for q in np.linspace(0, TAU, 10)], .018)
    k.rope([(.10, .02, 1.50), (.10, .02, 1.05)], .016); M = at(.10, .02, .64, .04, -.05); tub(k, 0, 0, .14, .18, .32, OLD[2], .8, (.18, .82), 16, M=M); v = np.linspace(0, math.pi, 9); k.tube([(0, .18 * math.cos(q), .32 + .12 * math.sin(q)) for q in v], .012, 5, FLAT, col=IRON, M=M)
    for _ in range(16): q = g.uniform(0, TAU); r = g.uniform(1.0, 1.5); k.blob((r * math.cos(q), r * math.sin(q), .03), g.uniform(.05, .13, 3), CLAY[g.integers(4)], (5, 7), wob=.15)
    return k


@thing
def kolodec_dvor():
    """колодец крайнего двора: стоит в сборке домов, а в фильме 1837 года камера проходит от его столба в двух метрах. Ставить туда же: (66, -4), поворот .4"""
    k = Live(73, .14, .024, 1.1); A.well(Over(k), np.eye(4)); k.touch(3.1, .5, .02, .30, dark=.85); [k.touch(0, s * .62, .03, .95, .24, dark=.8) for s in (-1, 1)]; [k.touch(s * .62, 0, .03, .24, .95, dark=.8) for s in (-1, 1)]; k.touch(-1.9, -.4, .02, .95, .32, dark=.7); return k


@thing
def kryltso():
    """крыльцо школы поверх собранного (kamen.porch). Ноль в середине школы на её полу, ставит tserkov.js. Земля под крыльцом: замер по рельефу у (-25, 134)"""
    import kamen
    LAND = np.array([(-1.34, -1.75, -2.24), (-1.29, -1.74, -2.16), (-1.24, -1.68, -2.09), (-1.22, -1.59, -1.96), (-1.16, -1.46, -1.79)]); ground = lambda x, y: float(ruka.mix(LAND[..., None], np.array([(-3 - y) / 2]), np.array([(x - 2.4) / 1.5]))[0, 0]); k = Live(74, .20, .034, 1.0); kamen.porch(Over(k, fine=False), np.eye(4), 3.9, -3.0, .36, ground)
    return k


@thing
def stupen():
    """ступенька в глиняном склоне: бревно на двух кольях, за ним утоптанная глина. Вперёд (x) вверх по склону"""
    k = Kit(73); k.log((0, -.62, .06), (0, .62, .06), .085, .078, NEW, n=9)
    for y in (-.48, .47): k.log((-.10, y, -.25), (-.11, y, .20), .03, .024, OLD, n=6)
    k.board((.24, 0, .055), (.42, 1.16, .10), CLAY[0]); return k


@thing
def syrec():
    """сырая посуда и первые кирпичи из красной глины сохнут на доске"""
    k = Kit(74); g = k.g
    for x in (-.75, .75): k.log((x, -.28, .13), (x, .28, .13), .13, col=BARK, n=9)
    for y in (-.14, .14): k.board((0, y, .285), (2.1, .265, .05), OLD, (0, 0, .01))
    for i, (x, s) in enumerate(((-.82, 1.), (-.48, .82), (-.16, 1.12))): k.turn([(.0, 0), (.085 * s, 0), (.135 * s, .09 * s), (.140 * s, .15 * s), (.095 * s, .22 * s), (.105 * s, .25 * s), (.088 * s, .25 * s), (.080 * s, .21 * s)], 16, CLAY[i], M=at(x, (.05, -.06, .04)[i], .31))
    for i in range(9): x, y, z = .25 + (i % 3) * .29, (-.10, .09)[i // 3 % 2] if i < 6 else 0, .355 if i < 6 else .455; k.plain((x, y, z), (.245, .125, .085), CLAY[i % 4], (g.normal(0, .02), 0, g.normal(0, .08)))
    return k


# ---------------------------------------------------------------- упаковка
ERR = (0., .014, .045); FACE = 2      # насколько может сдвинуться контур вблизи, подальше, издали, метры


# ---------------------------------------------------------------- зима 1812 года
SNOW = '#e3e9f2'; ICE = '#a9c4d6'


def mound(k, L, W, H, seed=1, col=SNOW, cx=0, cy=0, n=(9, 25), lean=0., p=(2, 1.5)):
    """снежный бугор: мягкий, с наветренной стороны круче"""
    f = np.random.default_rng(seed).uniform(0, 6, 4); a = np.linspace(0, TAU, n[1]); Q = np.linspace(0, 1, n[0]); w = lambda t, q: 1 + .09 * math.sin(2 * t + f[0]) + .06 * math.sin(3 * t + f[1])
    k.grid(np.array([[(cx + L * q * w(t, q) * math.cos(t) + lean * L * (1 - q) ** 2, cy + W * q * w(t + 1, q) * math.sin(t), H * (1 - q ** p[0]) ** p[1] * (1 + .08 * math.sin(3 * t + 5 * q + f[2])) - .05 * q) for t in a] for q in Q]), FLAT, col=col, smooth=True)


@thing
def sugrob():
    """сугроб, намело вдоль плетня"""
    k = Kit(80); mound(k, 2.3, .85, .58, 80, lean=.18); mound(k, 1.3, .62, .42, 81, cx=1.7, cy=.25); mound(k, 1.0, .5, .34, 82, cx=-1.8, cy=-.2); return k


@thing
def drovni():
    """сани с дровами, лошадь уже выпрягли"""
    k = Kit(83); k.merge_obozy(obozy.sani()); k.merge_obozy(obozy.lower(obozy.drova()))
    for s in (-1, 1): k.log((1.30, s * .46, .36), (3.6, s * .52, .07), .032, .024, OLD)
    return k


@thing
def sani_pustye():
    """пустые сани с охапкой сена"""
    k = Kit(84); k.merge_obozy(obozy.sani()); g = k.g; n = 260; k.stems(np.c_[g.uniform(-1.3, .9, n), g.uniform(-.40, .40, n), .42 + g.uniform(0, .16, n)], np.c_[g.normal(0, 1, n), g.normal(0, 1, n), g.uniform(.05, .5, n)], np.tile([0, 0, 1.], (n, 1)), .30, .017, HAY)
    for s in (-1, 1): k.log((1.30, s * .46, .36), (3.6, s * .50, .07), .032, .024, OLD)
    return k


@thing
def salazki():
    """детские салазки с верёвкой"""
    k = Kit(85)
    for s in (-1, 1): k.tube([(-.42, s * .17, .03), (.30, s * .17, .03), (.46, s * .165, .10), (.52, s * .16, .22)], .018, 6, WOOD, col=OLD[1]); [k.log((x, s * .17, .04), (x, s * .16, .20), .013, col=OLD) for x in (-.32, 0, .30)]
    for y in np.linspace(-.13, .13, 3): k.board((-.02, y, .21), (.86, .082, .022), NEW)
    k.rope([(.52, -.16, .22), (.74, -.10, .10), (.98, .02, .03), (1.12, .10, .03), (.95, .12, .04), (.72, .14, .12), (.52, .16, .22)]); return k


@thing
def kiver():
    """французский кивер: чёрный, кверху шире, медная бляха, красный помпон"""
    k = Kit(86); k.turn([(.108, 0), (.112, .02), (.118, .12), (.132, .215), (.136, .222), (.128, .226), (.0, .215)], 18, '#1b1a1d'); k.turn([(.113, .004), (.1135, .03)], 18, '#3a3032'); k.turn([(.1335, .19), (.1375, .216)], 18, '#8d2b26')
    a = np.linspace(-.95, .95, 9); k.grid(np.array([[(.112 * math.cos(t) * 1.0, .112 * math.sin(t), .012) for t in a], [(.112 * math.cos(t) + .075 * math.cos(t), .125 * math.sin(t), -.012) for t in a]]), FLAT, col='#141316', smooth=True)
    k.blob((.128, 0, .115), (.012, .045, .055), '#d9a441', (6, 9)); k.blob((.142, 0, .245), (.026, .026, .034), '#c93a2c', (6, 9)); k.tube([(.10 * math.cos(t), .125 * math.sin(t), .165 - .055 * math.cos(t) ** 2) for t in np.linspace(-1.5, 1.5, 9)], .008, 5, FLAT, col='#e6ddc6'); return k


@thing
def snezhnaya_baba():
    """снежная баба без шапки: три кома, руки из веток, угли, морковь. Макушка на высоте 1,83 м"""
    k = Kit(87); k.blob((0, 0, .46), (.56, .55, .50), SNOW, (11, 17), wob=.04); k.blob((.01, 0, 1.12), (.40, .39, .36), SNOW, (10, 15), wob=.04); k.blob((.02, 0, 1.60), (.27, .265, .25), SNOW, (10, 15), wob=.03)
    for y in (-.085, .085): k.blob((.262, y, 1.66), (.022, .026, .028), '#1c1a1c', (5, 7))
    for y, z in ((-.10, 1.52), (-.05, 1.49), (0, 1.48), (.05, 1.49), (.10, 1.52)): k.blob((.268, y, z), .015, '#1c1a1c', (4, 6))
    for z in (1.30, 1.14, .98): k.blob((.395, 0, z), .028, '#1c1a1c', (5, 7))
    k.tube([(.26, 0, 1.59), (.36, .005, 1.585), (.49, .012, 1.565)], [.034, .024, .006], 8, FLAT, col='#d9702c')
    for s, z in ((-1, 1.42), (1, 1.30)):
        k.tube([(0, s * .34, 1.20), (.06, s * .66, 1.26), (.10, s * .92, z)], [.020, .016, .010], 5, WOOD, col='#5a4636')
        for q in (-.10, .02, .12): k.tube([(.10, s * .90, z - .02), (.12 + q * .4, s * 1.06, z + .02 + q)], [.009, .004], 4, WOOD, col='#5a4636')
    mound(k, .95, .85, .16, 87); return k


@thing
def prorub():
    """прорубь: чёрная вода, наколотый лёд по краю, соломенная дорожка"""
    k = Kit(88); g = k.g; Z = .17; c = [(-.80, -.48), (.80, -.52), (.86, .46), (-.76, .52)]; k.add([(x, y, Z) for x, y in c], [[0, 1, 2, 3]], FRESH, col='#16242f'); k.add([(x * .72 + .1, y * .3 + .12, Z + .004) for x, y in c], [[0, 1, 2, 3]], FRESH, col='#33495a')
    for (x0, y0), (x1, y1) in zip(c, c[1:] + c[:1]):
        for t in np.linspace(0, 1, 7)[:-1]: x, y = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t; k.box((x * 1.10, y * 1.14, .17), (g.uniform(.20, .34), g.uniform(.16, .28), g.uniform(.10, .22)), FRESH, tuple(g.uniform(-.35, .35, 3)), (ICE, '#c3d7e4', SNOW)[g.integers(3)])
    for i in range(7): k.box((g.uniform(-1.6, -1.1), g.uniform(-.9, .9), .16), (g.uniform(.3, .5), g.uniform(.2, .4), .14), FLAT, tuple(g.uniform(-.6, .6, 3)), (ICE, '#c3d7e4')[g.integers(2)])
    n = 170; k.stems(np.c_[g.uniform(1.0, 2.9, n), g.uniform(-.38, .38, n), np.full(n, .10)], np.c_[g.normal(0, 1, n), g.normal(0, 1, n), g.uniform(0, .12, n)], np.tile([0, 0, 1.], (n, 1)), .26, .016, HAY, kind=FRESH); return k


@thing
def furgon():
    """французский фургон, брошен в сугробе: серо-синий ящик набок, рваный верх, колесо отдельно"""
    k = Kit(89); g = k.g; M = at(0, 0, .30, .34, .10); blue = ('#5b6b80', '#526176', '#66768a')
    for s in (-1, 1):
        for j in range(3): k.board((0, s * (.56 + j * .05), .62 + j * .22), (2.7 + .06 * j, .035, .20), blue, (s * -.22, 0, 0), M=M)
    for x in (-1.36, 1.38): [k.board((x, 0, .62 + j * .22), (.035, 1.1 + .1 * j, .20), blue, M=M) for j in range(3 if x < 0 else 2)]
    for y in np.linspace(-.44, .44, 5): k.board((0, y, .50), (2.7, .20, .03), OLD, M=M)
    a = np.linspace(0, math.pi, 13)
    for x in (-1.1, -.35, .40, 1.15): k.tube([(x, .70 * math.cos(t), 1.18 + .78 * math.sin(t)) for t in a], .020, 5, WOOD, col=OLD[2], M=M)
    P = np.array([[(x + .04 * math.sin(5 * t), .715 * math.cos(t), 1.18 + .80 * math.sin(t) - (.05 if x in (-.72, .02) else 0)) for t in np.linspace(.0, math.pi * .93, 15)] for x in (-1.16, -.72, -.35, .02, .30)]); k.cloth(P, '#b9b3a2', M=M); k.cloth([[(.30 + .1 * j, .715 * math.cos(t), 1.18 + .80 * math.sin(t) - .10 * j) for j in range(5)] for t in np.linspace(.1, .8, 6)], '#a8a291', M=M)
    w = obozy.Kit(); obozy.wheel(w, 0, 0, .58, '#4e4a48', '#3a3634', 12); k.merge_obozy(w, at(-1.0, .86, -.06, .30, 0)); w = obozy.Kit(); obozy.wheel(w, 0, 0, .50, '#4e4a48', '#3a3634', 12); k.merge_obozy(w, at(1.9, -1.25, .10, 1.36, 0, .7)); k.log((1.35, 0, .72), (3.3, .5, .12), .045, .032, OLD, M=None)
    mound(k, 2.1, .95, .62, 90, cy=-1.05, lean=-.12); mound(k, 1.0, .8, .40, 91, cx=-1.9, cy=.2); mound(k, .9, .6, .3, 92, cx=2.2, cy=-1.3); return k


@thing
def gorka():
    """ледяная горка: снежный накат с голубой дорожкой, сзади ступеньки"""
    k = Kit(93); prof = [(-1.5, 0), (-1.25, 1.55), (-.75, 1.72), (-.25, 1.60), (.6, 1.02), (1.6, .46), (2.8, .16), (4.4, .03)]; ys = (-1.02, -.80, -.44, -.36, .36, .44, .80, 1.02); hh = (0, .92, 1.10, .985, .985, 1.10, .92, 0)
    k.grid(np.array([[(x, y * (1 + .10 * math.sin(x * 2 + y)), max(-.04, z * h + (.05 if 0 < h < 1 and z < .2 else 0) - .02)) for y, h in zip(ys, hh)] for x, z in prof]), FLAT, col=SNOW, smooth=True); k.grid(np.array([[(x, y, z * .985 + .012) for y in (-.35, 0, .35)] for x, z in prof[2:]] + [[(6.2, y * 1.2, .02) for y in (-.35, 0, .35)]]), FLAT, col=ICE, smooth=True)
    for i in range(5): k.board((-1.75 + i * .16, 0, .18 + i * .31), (.20, .74, .05), OLD)
    for s in (-1, 1): k.log((-1.86, s * .40, .05), (-1.06, s * .40, 1.62), .035, col=OLD); k.log((-1.0, s * .72, 1.3), (-1.0, s * .74, 2.35), .030, col=OLD); k.log((-1.0, s * .74, 2.28), (.15, s * .72, 1.98), .024, col=OLD)
    return k


def gate(opened):
    """жердяные ворота на въезде: два столба, две створки. На страницу «дать хлеба» столб попадает с метра, поэтому на нём мазок мельче и видны трещины"""
    k = Live(94, .16, .024, 1.1); W = 2.6; g = k.g
    for s in (-1, 1):
        k.size(.11, .016, 1.7).log((0, s * W, -.1), (0, s * W, 2.35), .13, .115, OLD, n=13, bend=.012); k.touch(0, s * W, .02, .24, dark=.85)
        for a in np.linspace(0, TAU, 8)[:-1] + g.uniform(-.3, .3, 7):      # трещины вдоль столба
            z = np.linspace(0, 1, 7) * g.uniform(.5, 1.1) + g.uniform(.3, 1.2); r = .131 - .0062 * z; b = a + .05 * np.sin(z * 5 + a); k.trail(np.stack([r * np.cos(b), s * W + r * np.sin(b), z], -1), np.stack([np.cos(b), np.sin(b), 0 * b], -1), '#3d3128', .09, .0035, 0, lay=.005)
        k.size(.15, .022, 1.2); a = (1.28 if s > 0 else 1.46) if opened else .0; M = at(0, s * (W - .14), 0, 0, 0, s * a); q = -s
        for z in (.38, .78, 1.18, 1.60): k.log((.03, 0, z), (.03, q * (W - .20), z + .02), .036, .030, OLD, bend=.012, M=M)
        for y in (.10, W - .34): k.log((0, q * y, .24), (0, q * y, 1.78), .034, col=OLD, M=M)
        k.log((-.03, q * .14, .34), (-.03, q * (W - .40), 1.60), .026, col=OLD, M=M)
        for y0, y1 in ((W + .1, W + 1.9), (W + 1.9, W + 3.7)): [k.log((0, s * y0, z), (0, s * y1, z - .03), .034, col=OLD, bend=.015) for z in (.45, .85, 1.25)]; k.log((0, s * y1, -.1), (0, s * y1, 1.45), .060, col=OLD); k.touch(0, s * y1, .02, .14, dark=.8)
    if not opened: k.log((.10, -.75, 1.06), (.10, .75, 1.08), .050, col=NEW)
    return k


@thing
def zherdi():
    """околица: пять метров жердяной изгороди, начинается в нуле и идёт влево"""
    k = Kit(100)
    for y in (0., 1.7, 3.4, 5.1): k.log((.02, y, -.1), (.02 + k.g.normal(0, .02), y, 1.42 + k.g.uniform(-.06, .08)), .060, .050, OLD)
    for i in range(3): y = i * 1.7; [k.log((0, y - .12, z + k.g.normal(0, .02)), (0, y + 1.85, z + k.g.normal(0, .03)), .036, .030, OLD, bend=.012) for z in (.45, .85, 1.25)]
    return k


@thing
def vorota_otkryty(): return gate(True)
@thing
def vorota_zakryty(): return gate(False)


@thing
def bugorok():
    """занесённый снегом: ни лица, ни рук, только край рогожи"""
    k = Kit(95); mound(k, .62, .50, .52, 95, lean=.06, p=(3, .9), n=(12, 27)); mound(k, .62, .40, .24, 96, cx=.55, cy=.06, p=(2.6, 1.)); mound(k, 1.25, .95, .14, 97); a = np.linspace(0, 1, 6); k.cloth([[(-.50 + .42 * u, -.42 - .05 * math.sin(9 * u) - .10 * v, .15 - .12 * v) for u in a] for v in (0, .5, 1)], '#6a5c4a'); return k


@thing
def kryshka():
    """новая гробовая крышка, прислонена к стене. Низом стоит на земле, спиной к стене"""
    k = Kit(97); M = at(0, 0, 0, 0, -.20); z = (0., .62, 1.92); w = (.20, .34, .22)
    for s in (-1, 1): k.grid(np.array([[(.0, s * b, h), (.10, s * b * .62, h), (.20, 0, h)] for h, b in zip(z, w)]), WOOD, col=NEW[0], smooth=False, M=M); k.grid(np.array([[(-.05, s * b, h), (.0, s * b, h)] for h, b in zip(z, w)]), WOOD, col=NEW[1], smooth=False, M=M)
    for h, b in ((0., .20), (1.92, .22)): k.add([(0, -b, h), (.10, -b * .62, h), (.20, 0, h), (.10, b * .62, h), (0, b, h)], [[0, 1, 2, 3, 4]] if False else [[0, 1, 2], [0, 2, 4], [2, 3, 4]], FLAT, col='#cfae7a', M=M)
    k.board((.215, 0, 1.02), (.020, .055, 1.30), '#8a6a44', M=M); k.board((.200, 0, 1.36), (.020, .34, .050), '#8a6a44', M=M); return k


@thing
def lapnik():
    """еловые ветки, набросаны дорожкой от крыльца"""
    k = Kit(98); g = k.g
    for i in range(20):
        x, y, a = -1.9 + i * .2, g.uniform(-.30, .30), g.uniform(-.7, .7) + (math.pi if g.random() < .5 else 0); d = np.array([math.cos(a), math.sin(a), 0]); e = np.array([-d[1], d[0], 0]); L = g.uniform(.45, .70); p = np.array([x, y, .05]); k.tube([p, p + d * L * .5 + (0, 0, .03), p + d * L], [.012, .009, .004], 4, WOOD, col='#4a3a2c'); t = np.repeat(np.linspace(.08, .98, 13), 2); s = np.tile([-1, 1], 13); k.stems(p + d * (t * L)[:, None], d * .55 + e * s[:, None] + np.array([0, 0, .12]), np.tile([0, 0, 1.], (26, 1)), .19, .020, ('#2f4a36', '#3a5a40', '#28402f'), kind=FRESH)
    return k


@thing
def hleb():
    """початый каравай на тряпице"""
    k = Kit(99); a = np.linspace(-.24, .24, 6); k.cloth([[(x, y, .02 + .012 * math.sin(20 * x + 9 * y)) for x in a] for y in a], '#d8cdb6'); k.blob((0, 0, .09), (.16, .15, .085), '#8a5630', (8, 13), wob=.03, kind=FRESH); k.blob((0, 0, .125), (.115, .11, .056), '#a86f3e', (6, 11), kind=FRESH); return k


# ---------------------------------------------------------------- 1837 год: деревню прихорошили к проезду наследника. Лицо у всего новое, изнанка сырая и подпёртая
TES = ('#c4ad8a', '#b9a07c', '#ccb896', '#ae9879'); RAW = ('#8f7a5e', '#7d6a53', '#9c8768'); LIME = '#ece8dc'; DAMP = ('#4b443a', '#574e41', '#3f3a33', '#5d5a42')


@thing
def zabor():
    """звено нового забора: лицом к минус y ровный тёс, сзади жерди и кривая подпорка"""
    k = Kit(110); L = 1.913; n = 11; w = L / n
    for i in range(n): x = -L / 2 + w * (i + .5); k.board((x, -.02, .74), (w - .012, .026, 1.36), TES); k.board((x, -.02, 1.45), (w * .56, .026, .07), TES)
    for z in (.38, 1.12): k.log((-L / 2 - .05, .035, z), (L / 2 + .05, .04, z + .02), .034, .028, RAW, n=6)
    k.log((-L / 2 + .1, .09, -.1), (-L / 2 + .12, .08, 1.24), .055, .045, BARK, n=7); k.log((.25, .06, 1.10), (.42, 1.15, -.02), .038, .030, BARK, bend=.02, n=6); return k


def front(seed, W, windows, door, shut, trim, socle, pipe):
    """изба, у которой есть только лицо: белёная стена с окнами и полоска крыши. Лицом к минус y, сзади горбыль, распорки и небо.
    windows: середины нарисованных окон, door: где дверь и какая, shut и trim: ставни и наличники, socle: низ, pipe: где труба"""
    k = Kit(seed); g = k.g; half = W / 2
    for j in range(12): z = .12 + j * .228; k.board((0, 0, z), (W, .05, .218), LIME); k.board((0, .034, z), (W - .1, .022, .20), RAW)
    k.board((0, -.012, .13), (W + .04, .05, .26), socle)
    for x in windows:      # окна нарисованы по доскам: за ними ничего нет
        k.plain((x, -.034, 1.52), (.74, .012, .92), '#2e3a46'); k.plain((x, -.044, 1.52), (.05, .012, .92), LIME); k.plain((x, -.044, 1.68), (.74, .012, .05), LIME)
        for s in (-1, 1): k.board((x + s * .62, -.05, 1.52), (.40, .03, 1.0), shut)
        k.board((x, -.055, 2.08), (1.0, .05, .14), trim); k.board((x, -.055, 1.02), (.92, .05, .09), trim)
    if door: k.board((door[0], -.035, 1.08), (.98, .03, 1.95), door[1]); k.plain((door[0] + .35, -.056, 1.05), (.05, .02, .14), IRON); k.board((door[0], -.05, 2.10), (1.22, .05, .12), LIME)
    # скат: полоса соломы от застрехи до конька, дальше крыши нет
    a, b = np.array([0, -.62, 2.62]), np.array([0, .72, 4.25]); u = nrm(b - a); N = np.array([0, u[2] * -1, u[1]]); hw = lambda t: half + .45 - 1.5 * t
    k.grid(np.array([[a + (b - a) * t + [s * hw(t), 0, 0] for s in np.linspace(-1, 1, 9)] for t in np.linspace(0, 1, 5)]), STRAW, col='#c9a860', smooth=False); k.grid(np.array([[a + (b - a) * t + [s * hw(t), .06, -.07] for s in np.linspace(-1, 1, 5)] for t in (0, 1)]), WOOD, col='#a98a5e', smooth=False)
    for t in np.linspace(-.02, .97, 13):
        n = int((46 - 14 * t) * W / 7.2); x = np.linspace(-hw(t), hw(t), n) + g.normal(0, .05, n); p = a + (b - a) * t + N * .05 + np.c_[x, np.zeros(n), np.zeros(n)]; k.stems(p, np.tile(-u * 1. + N * .10, (n, 1)) + g.normal(0, .06, (n, 3)), np.tile(N, (n, 1)), .30, .075, ('#dcbb6e', '#cfab5c', '#e6ca84', '#c39d50'))
    for s in (-1, 1): k.log((s * (hw(1) - .1), .72, 4.27), (0, .74, 4.30), .06, col=RAW, n=6)
    k.plain((pipe, .62, 4.55), (.52, .10, .80), LIME); k.plain((pipe, .62, 4.98), (.62, .12, .10), '#b0583c')      # труба тоже плоская
    for x in np.linspace(-half + .3, half - .4, 4):
        k.log((x, .10, -.1), (x + g.normal(0, .04), .14, 3.3), .07, .055, BARK, n=7); k.log((x, .16, 2.55), (x + g.normal(0, .25), 2.55, -.02), .062, .048, BARK, bend=.03, n=7)
    for x in (-half + .9, 0., half - 1.1): k.log((x, .10, 2.6), (x, .70, 4.15), .045, .04, RAW, n=6); k.log((x, .70, 4.15), (x + .3, 2.1, .02), .05, .04, BARK, bend=.03, n=6)
    k.log((-half + .1, .20, 1.0), (half - .2, .22, 1.35), .045, .038, RAW, n=6); k.litter(0, 1.6, 2.2, 70, (*TES, *RAW), .22, .03); return k


@thing
def fasad(): return front(111, 7.2, (-2.35, -.75, .85), (2.55, '#d98a3c'), '#4a86a8', '#d98a3c', '#a86a42', 1.3)
@thing
def fasad_b(): return front(114, 6.4, (-.35, 1.75), (-2.30, '#8f3f30'), '#6f8f5a', '#c9b48a', '#8a6a4c', -1.2)
@thing
def fasad_c(): return front(115, 8.6, (-3.05, -1.35, .35, 2.05), (3.55, '#c79446'), '#b2553c', '#e0c890', '#a86a42', .4)


@thing
def korova_doska():
    """корова, выпиленная из досок и раскрашенная с одной стороны: стоит у дороги для полноты картины. Лицом к минус y, сзади голые доски и подпорка"""
    k = Kit(116); P = [(-1.02, .02), (-.86, .02), (-.80, .62), (-.62, .74), (.36, .70), (.44, .02), (.60, .02), (.62, .72), (.74, .86), (.92, .84), (1.02, .72), (1.24, .66), (1.32, .74), (1.28, .90), (1.18, 1.10), (1.16, 1.22), (1.22, 1.36), (1.10, 1.30), (1.02, 1.26), (.92, 1.34), (.86, 1.24), (.70, 1.30), (.30, 1.34), (-.30, 1.30), (-.84, 1.36), (-.98, 1.28), (-1.08, .96), (-1.12, .56), (-1.18, .46), (-1.08, .44), (-1.02, .70), (-1.04, .40)]
    side = place(0, 0, 0); k.poly(P, .035, FLAT, col='#9c4f32', M=side)
    spot = lambda c, r, col, f: k.poly([(c[0] + r[0] * math.cos(t) * (1 + .16 * math.sin(3 * t + f)), c[1] + r[1] * math.sin(t) * (1 + .13 * math.sin(2 * t + f))) for t in np.linspace(0, TAU, 15)[:-1]], .012, FLAT, col=col, M=place(0, -.026, 0))
    spot((-.52, 1.06), (.26, .17), '#e9e2d2', 0); spot((.20, 1.00), (.20, .22), '#e9e2d2', 2); spot((-.12, .84), (.14, .09), '#e9e2d2', 4); spot((1.12, .92), (.055, .13), '#e9e2d2', 1); spot((-.42, .72), (.13, .06), '#d9a08c', 3); spot((1.06, 1.12), (.024, .024), '#241d1a', 0); spot((1.26, .74), (.05, .05), '#3a2c26', 0)
    for x in (-.70, -.15, .40): k.board((x, .032, .98), (.40, .025, .56), RAW)      # доски, из которых её сбили
    k.log((-.1, .05, 1.05), (-.02, .95, -.02), .038, .032, BARK, bend=.02, n=6); k.log((-.72, .05, .55), (.52, .06, .50), .03, .026, RAW, n=6); return k


def kura(k, M, peck):
    """рыжая курица, ноль под лапами, клювом к плюс x. peck: клюёт"""
    c = ('#a4552c', '#b5642f', '#8d4524'); k.lump((0, 0, .200), (.135, .085, .092), c, M, .05, (9, 14), .045, .015, 2.6); T = M @ at(-.105, 0, .235, 0, -.75, 0)
    for i, a in enumerate((-.34, -.12, .10, .32)): k.bar((-.075, 0, .02), (.17, .030, .012), ('#4a2c22', '#5c3422', '#3c2620'), T @ at(0, 0, 0, a, 0, 0) @ at(0, 0, 0, 0, a * .9, 0), .003, 3., 8, L=.05, W=.012, cover=1.4)
    neck = ruka.curve([(.075, 0, .235), (.150, 0, .205), (.205, 0, .105), (.215, 0, .060)] if peck else [(.070, 0, .235), (.115, 0, .295), (.130, 0, .350), (.150, 0, .390)], 7); k.pipe(neck, np.linspace(.050, .020 if peck else .028, 7), c, M, 10, L=.035, W=.012, cover=2.2); h = neck[-1]; d = nrm(neck[-1] - neck[-3]) if peck else np.array([1., 0, 0])
    k.lump(h + d * .010, (.032, .027, .030), c, M, .03, (7, 10), .022, .010, 2.2); k.stroke(ruka.put(h + d * .050, M), M[:3, :3] @ d, M[:3, :3] @ [0, 0, 1.], '#c79a45', .020, .008, 0, .9); u = np.array([-d[2], 0, d[0]]); k.lump(h + u * .034 + d * .004, (.024, .007, .018), ('#b7372c', '#a52e26'), M, .1, (6, 9), .016, .008, 2.); k.lump(h - u * .034 + d * .016, (.008, .007, .015), ('#b7372c',), M, .1, (5, 8), .012, .007, 2.)
    for s in (-1, 1): k.lump((-.015, s * .076, .205), (.095, .018, .058), ('#93492a', '#7d3d24', '#a4552c'), M, .05, (7, 11), .040, .013, 2.4); k.pipe([(.012, s * .036, .130), (.020, s * .038, .055), (.014, s * .040, .006)], .0075, ('#b98a3c',), M, 6, L=.03, W=.008); [k.pipe([(.014, s * .040, .008), (.014 + .045 * math.cos(q), s * .040 + .045 * math.sin(q), .004)], .005, ('#b98a3c',), M, 6, L=.02, W=.006) for q in (-.5, 0, .5)]


def ugoshchenie(peck):
    """стол у дороги: скатерть, на ней рушник, хлеб с солонкой. Ждёт гостя. peck: сколько выклевали"""
    k = Kit(117); L, W, H = 1.16, .74, .78; leg = dict(kind=WOOD, L=.10, W=.016, cover=1.0)
    for x in (-.44, .44):
        for s in (-1, 1): k.bar((x, s * .27, H / 2 - .02), (.060, .060, H - .02), OLD, None, .005, **leg); k.touch(x, s * .27, .012, .085, dark=.8)
    k.touch(0, 0, .010, .66, .44, dark=.30); k.bar((0, 0, H - .022), (L - .03, W - .03, .040), OLD[:3], None, .003, kind=WOOD, cover=.6); skatert(k, L, W, H, 10)
    T = H + .012; P, S = ruka.drape(1.72, .40, [(-L / 2 - .012, L / 2 + .012, -W / 2 - .012, W / 2 + .012, T, .05)], at=(.02, -.03), turn=.05, seed=5, full=1.3); WHITE_ = ('#cfc7b6', '#c6bdaa', '#d8d1c2'); k.grid(P, FLAT, col=k.under(WHITE_, .9), smooth=True); N = ruka.field(P); a = P.shape[0]; k.brush(P, WHITE_, .060, .016, 2.6, 0, .07, 0, .03, N=N)
    for e, w in ((.045, .014), (.085, .008), (.110, .008), (.150, .020), (.190, .008)):      # вышитые концы: красные полосы
        for end in (e, 1.72 - e): i = np.full(24, end / 1.72 * (a - 1)); j = np.linspace(.3, P.shape[1] - 1.3, 24); k.trail(ruka.mix(P, i, j), ruka.mix(N, i, j), ('#a8352b', '#96302a'), .030, w * .8, 0, lay=.009)
    B = at(.02, -.02, T + .012, 0, 0, .4); CR = ('#8f5a30', '#a06a3a', '#7e4d28'); k.lump((0, 0, .072), (.185, .180, .092), CR, B, .03, (12, 22), .060, .020, 2.6, flat=.28, paint=lambda u, v, c: c * (.74 + .50 * u)[:, None]); k.touch(0, 0, .004, .19, .185, dark=.85, M=B); h = lambda x, y: .072 + .094 * math.sqrt(max(0, 1 - (x / .185) ** 2 - (y / .180) ** 2))
    for t0 in (0, math.pi / 2): q = [(math.cos(t0) * r, math.sin(t0) * r, h(math.cos(t0) * r, math.sin(t0) * r)) for r in np.linspace(-.12, .12, 9)]; k.trail(ruka.put(q, B), [B[:3, :3] @ [0, 0, 1.]] * 9, ('#c39a62', '#cda56c'), .026, .010, 0, lay=.008)
    k.pot([(.001, 0), (.034, .002), (.040, .022), (.036, .040), (.030, .042), (.028, .030), (.001, .028)], ('#8a6b48', '#7a5c3c', '#997a55'), B @ at(.005, 0, .160), 14, .02, .01, .03, .010, 2.4); k.lump((0, 0, .034), (.027, .027, .008), ('#e6e2d8', '#dcd7cb'), B @ at(.005, 0, .160), .04, (5, 10), .02, .009, 2.)
    if peck:      # бок выклеван, вокруг крошки
        g = k.g; Q = B @ at(-.115, -.105, .082, 0, 0, 0); k.lump((0, 0, 0), (.078, .075, .060), ('#d2b283', '#c6a472', '#dcc096'), Q, .12, (8, 13), .026, .012, 3.)
        for _ in range(26): a_, r = g.uniform(2.6, 5.2), g.uniform(.19, .34); x, y = r * math.cos(a_), r * math.sin(a_) * .8; k.lump((x, y, .006), (.008, .007, .005), ('#c6a472', '#8f5a30'), B, .1, (4, 6), .010, .006, 1.4)
    return k


@thing
def stol_hleb(): return ugoshchenie(False)
@thing
def stol_kleval(): return ugoshchenie(True)
@thing
def kura_stoit(): k = Kit(118); kura(k, at(0, 0, 0), False); k.touch(0, 0, .004, .12, .09, dark=.7); return k
@thing
def kura_klyuet(): k = Kit(118); kura(k, at(0, 0, 0), True); k.touch(0, 0, .004, .12, .09, dark=.7); return k


@thing
def podpora():
    """подпорки: три жерди упёрты в стену. Стена в сторону минус x, ноль под ней"""
    k = Kit(112)
    for y, z, x, r in ((-1.25, 2.25, 1.65, .075), (.10, 1.95, 1.35, .066), (1.35, 2.35, 1.85, .080)): k.log((.02, y, z), (x, y + k.g.normal(0, .18), -.06), r, r * 1.12, ('#6d6253', '#5b5245', '#7a6e5c'), bend=.03, n=8); k.board((.05, y, z - .02), (.05, .34, .16), RAW)
    k.board((1.62, .1, .05), (.16, 2.9, .10), DAMP); return k


@thing
def gnil():
    """что убрали с глаз: гнилые брёвна, доски, прелая солома, сквозь них трава"""
    k = Kit(113); g = k.g
    for y, z, L, a in ((-.55, .13, 2.5, .05), (-.15, .12, 2.2, -.08), (.35, .13, 2.7, .10), (-.32, .35, 2.1, -.03), (.10, .34, 1.9, .16)): d = np.array([math.cos(a), math.sin(a), 0]) * L / 2; r = g.uniform(.11, .15); k.log(np.array([0, y, z]) - d, np.array([.1, y, z + .02]) + d, r, r * .9, DAMP, end='#6a5f4c', bend=.03, n=9)
    for i in range(7): k.board((g.uniform(-.9, .9), g.uniform(-.7, .7), .50 + .05 * i), (g.uniform(1.1, 1.8), .16, .03), DAMP, (g.normal(0, .16), g.normal(0, .14), g.uniform(-.7, .7)))
    n = 260; a = g.uniform(0, TAU, n); q = np.sqrt(g.uniform(0, 1, n)); k.stems(np.c_[1.5 * q * np.cos(a) + .2, .9 * q * np.sin(a), .12 + .5 * (1 - q)], np.c_[np.cos(a), np.sin(a), g.normal(.1, .3, n)], np.tile([0, 0, 1.], (n, 1)), .42, .030, ('#5a4c36', '#6d5c3e', '#463c2e', '#7a6946'))
    for i in range(34): a = g.uniform(0, TAU); p = np.array([1.35 * math.cos(a), .95 * math.sin(a), 0]); k.leaf(p, (g.normal(0, .3), g.normal(0, .3), 1), (math.cos(a), math.sin(a), .2), g.uniform(.45, .85), .09, ('#4f6b33', '#5f7b3a', '#42592e')[g.integers(3)], .1)
    return k


@thing
def berezki():
    """срубленные берёзки лежат кучей: белые комли в одну сторону, листва ещё живая"""
    k = Kit(114); g = k.g
    for i, (y, z, a) in enumerate(((-.42, .07, .10), (-.05, .07, -.04), (.36, .07, .07), (-.22, .21, -.08), (.18, .21, .03))):
        L = g.uniform(3.1, 3.7); d = np.array([math.cos(a), math.sin(a), .03]); p = np.array([-1.7, y, z]); k.tube(np.array([p, p + d * L * .5, p + d * L]), [.052, .036, .010], 8, FLAT, col='#e9e4d8'); k.disc(p, -d, .056, '#e8c98e')
        for t in g.uniform(.03, .6, 9): b = g.uniform(0, TAU); k.plain(p + d * L * t + [0, .045 * math.cos(b) * (1 - t * .6), .045 * math.sin(b) * (1 - t * .6)], (.07, .03, .02), '#3a322c', (b, 0, a))
        for j in range(62): t = g.uniform(.38, 1.02); r = .50 * (1 - .55 * abs(t - .65) / .35); q = p + d * L * t + [g.normal(0, .1), g.uniform(-1, 1) * r, abs(g.normal(0, .5)) * r * .9]; k.leaf(q, g.normal(0, 1, 3) * [1, 1, .4], g.normal(0, .5, 3) + [0, 0, 1], .30, .22, ('#6d9a42', '#82ad4e', '#5a8838', '#93b257')[g.integers(4)], .12)
    k.litter(-1.7, 0, .7, 30, ('#e8d3a4', '#d9bd86'), .10, .03); return k


def berezka(seed, H, wide):
    """срубленная берёзка воткнута в землю: тонкая, белая, листва висит прядями. Лист это один мелкий мазок: крупный у самой дороги выглядит вырезанным из бумаги"""
    k = Kit(seed); g = k.g; b = g.uniform(0, TAU); top = np.array([.16 * math.cos(b), .16 * math.sin(b), H]); P = np.array([(0, 0, -.12), top * [.1, .1, .28], top * [.45, .45, .62], top]); k.tube(P, [.050, .042, .027, .007], 7, FLAT, col='#ece7db')
    ax = lambda t: np.array([np.interp(t * 3, range(4), P[:, i]) for i in range(3)])
    for i in range(13): t = g.uniform(.04, .72); a = g.uniform(0, TAU); r = .047 - .028 * t; k.plain(ax(t) + [r * math.cos(a), r * math.sin(a), 0], (.028, .055, .02), '#352d28', (0, 0, a))
    k.blob((0, 0, .0), (.17, .15, .07), '#7a5a40', (5, 9), wob=.1); L, X, N = [], [], []
    for i in range(26):
        t = .30 + .66 * (i + g.uniform(0, .8)) / 26; a = i * 2.4 + g.normal(0, .35); r = wide * (1.12 - t) ** .75 * min(1, (t - .18) * 4.2) * g.uniform(.75, 1.2); p0 = ax(t); d = np.array([math.cos(a), math.sin(a), 0]); p1 = p0 + d * r * .6 + [0, 0, .30]; p2 = p0 + d * r + [0, 0, .05]; i % 2 or k.tube([p0, p1, p2], [.010, .007, .004], 4, FLAT, col='#8a7a66')
        for u in g.uniform(.22, 1.14, 46): q = p0 * (1 - u) ** 2 + 2 * u * (1 - u) * p1 + p2 * u * u + g.normal(0, .055, 3); L.append(q); X.append(d * .35 + g.normal(0, .35, 3) + [0, 0, -.85]); N.append(d + g.normal(0, .5, 3) + [0, 0, .5])
    k.stems(L, X, N, .078, .019, ('#6d9a42', '#82ad4e', '#5a8838', '#9bbd5c', '#4f7d38'), kind=FLAT); return k
@thing
def berezka_a(): return berezka(117, 3.3, .72)
@thing
def berezka_b(): return berezka(118, 2.8, .60)


@thing
def holmik():
    """могила через двадцать пять лет: осела, трава взяла только края. Верх глиняный, иначе в траве её не видно"""
    k = Kit(115); g = k.g; mound(k, 1.02, .52, .44, 115, '#8b7355', n=(8, 21)); n = 120; a = g.uniform(0, TAU, n); q = np.sqrt(g.uniform(.55, 1, n)); x, y = .98 * q * np.cos(a), .50 * q * np.sin(a); z = .42 * (1 - q ** 2) - .02
    k.stems(np.c_[x, y, z], np.c_[np.cos(a) * .3 + g.normal(0, .15, n), np.sin(a) * .3 + g.normal(0, .15, n), np.ones(n)], np.c_[g.normal(0, 1, (n, 2)), np.zeros(n)], .20, .020, ('#54783a', '#6d9048', '#86a050', '#a59a55'), kind=FLAT)
    for i in range(9): a = g.uniform(0, TAU); q = g.uniform(.2, .8); k.blob((.9 * q * math.cos(a), .45 * q * math.sin(a), .40), (.035, .035, .02), ('#efe9da', '#e0bf3e')[i % 2], (4, 6))
    return k


@thing
def truba_belaya():
    """белёная печная труба, с кирпичной шапкой: такие здесь первым сложил пришлый печник"""
    k = Kit(116); g = k.g; LIME = ('#e2dccb', '#d8d1be', '#e9e4d6', '#cfc8b6'); CLAY = ('#8c5b47', '#7b4d3c', '#98694f', '#6f4a3c', '#a07a62')
    for i in range(7): z = .09 + i * .178; w = .735 - .004 * i + g.normal(0, .006); k.plain((g.normal(0, .004), g.normal(0, .004), z + .089), (w, w, .180), LIME[i % 4], (0, 0, g.normal(0, .010)))
    k.plain((0, 0, 1.27), (.70, .70, .30), '#8f8373'); k.plain((0, 0, .05), (.74, .74, .12), '#8f8373')
    def ring(z, side, h, skip=0):      # ряд кирпича по кругу: каждый чуть по-своему, кое-где побелка затекла
        n = 3; L = side / n
        for q in range(4):
            c, s_ = math.cos(q * math.pi / 2), math.sin(q * math.pi / 2)
            for i in range(n): u = -side / 2 + (i + .5) * L; v = side / 2 - .06; g.random() < skip or k.plain((u * c - v * s_ + g.normal(0, .004), u * s_ + v * c + g.normal(0, .004), z), (L * .95, .125, h * .90), LIME[1] if g.random() < .16 else CLAY[int(g.integers(5))], (0, 0, q * math.pi / 2 + g.normal(0, .02)))
    ring(.045, .86, .075); ring(1.245, .82, .075); ring(1.325, .90, .075); ring(1.405, .84, .075, .06); k.plain((0, 0, 1.40), (.50, .50, .06), '#2a2422'); return k


# ---------------------------------------------------------------- вещи живых страниц (src/listy.js): стоят только в своём кадре
SOOT = ('#6b5038', '#5e4632', '#775a40', '#544030')


@thing
def komnata():
    """изба изнутри, как её видно с улицы через окно: стены, печь с горящим устьем, лавка, на печи лежат ребята. Ноль на полу под серединой окна, вперёд (x) вглубь"""
    k = Live(130, .20, .042, 1.1); D, L, R, H = 4.2, 2.3, 2.3, 2.3; B = ('#a1937e', '#ab9c87')
    for i in range(10): z = .10 + i * .235; k.log((D, -R, z), (D, L, z), .122, col=SOOT, n=8); [k.log((.25, s, z + .11), (D, s, z + .11), .122, col=SOOT, n=8) for s in (L, -R)]
    k.plain((D / 2, 0, -.03), (D, L + R, .05), '#6a5240'); k.plain((D / 2, 0, H + .06), (D, L + R, .05), '#3a2c22')
    for x in (1.5, 3.0): k.log((x, -R, H - .06), (x, L, H - .06), .10, col=SOOT, n=8)
    # печь: устье смотрит на окно
    x0, x1, y0, y1 = 2.75, 4.1, -1.75, .15; m0, m1, h0, h1 = -1.02, -.42, .74, 1.20
    for c, q in (((x0 + .12, (y0 + m0) / 2, .80), (.24, m0 - y0, 1.60)), ((x0 + .12, (m1 + y1) / 2, .80), (.24, y1 - m1, 1.60)), ((x0 + .12, (m0 + m1) / 2, h0 / 2), (.24, m1 - m0, h0)), ((x0 + .12, (m0 + m1) / 2, (h1 + 1.60) / 2), (.24, m1 - m0, 1.60 - h1))): k.plain(c, q, B[0])
    k.plain(((x0 + x1) / 2 + .12, y0 + .04, .80), (x1 - x0 - .24, .08, 1.6), B[1]); k.plain(((x0 + x1) / 2 + .12, y1 - .04, .80), (x1 - x0 - .24, .08, 1.6), B[1]); k.plain(((x0 + x1) / 2, (y0 + y1) / 2, 1.63), (x1 - x0, y1 - y0, .07), B[1])
    k.plain(((x0 + x1) / 2 + .1, (m0 + m1) / 2, h0 - .02), (.9, m1 - m0 + .2, .04), '#6e5a48'); k.plain((x0 + .85, (m0 + m1) / 2, .97), (.05, .8, .6), '#4a372a')
    k.plain((x0 - .14, (m0 + m1) / 2, h0 - .05), (.30, 1.0, .10), B[1]); k.plain((x0 + .30, -1.42, 1.98), (.50, .46, .70), B[0])
    for i in range(4): k.log((x0 + .34 + .1 * i, m0 + .10, h0 + .05 + .03 * (i % 2)), (x0 + .30 + .12 * i, m1 - .12, h0 + .06 + .03 * (i % 2)), .035, col=('#3a2a20', '#4a3426'), n=6)
    k.tube([(x0 - .16, -.22, h0 + .02), (x0 - .16, -.22, h0 + .20)], .10, 9, FLAT, col='#5a4030')      # горшок на шестке
    k.board((3.75, 1.35, .46), (.42, 1.9, .06), SOOT); [k.board((3.75, y, .22), (.34, .07, .44), SOOT) for y in (.55, 2.1)]
    # на печи трое ребят, лежат на животах и смотрят вниз
    for y, r, c, q in ((-.86, .110, '#7a5a38', '#b8a88c'), (-.46, .100, '#4a3426', '#9c5a44'), (-.08, .105, '#94703f', '#8f8a78')): k.blob((x0 + .10, y, 1.86), (r, r * .94, r * 1.08), c, (8, 11)); k.blob((x0 + .035, y, 1.83), (r * .74, r * .74, r * .82), '#d0a184', (7, 10)); k.blob((x0 + .48, y, 1.77), (.34, .16, .10), q, (7, 10)); k.log((x0 + .05, y - .16, 1.70), (x0 + .05, y + .16, 1.70), .036, col=q, n=6)
    return k.seen(-.8, 0, 1.0)


@thing
def fonar():
    """жестяной фонарь со свечой: мятая крышка, четыре стойки, кольцо. Стекло видно только по двум бликам"""
    k = Kit(131); TIN = ('#574f45', '#605749', '#4f473c'); k.pot([(0, .034), (.066, .036), (.093, .026), (.097, .012), (.092, 0), (0, 0)], TIN, None, 16, .02, 0, .040, .009, 2.6, shine=.12); k.pot([(.084, .222), (.096, .236), (.074, .262), (.040, .300), (.030, .328), (.026, .338), (0, .342)], TIN, None, 16, .035, .02, .034, .011, 3.0, shine=.12, along=0)
    for i, a in enumerate((.4, 1.97, 3.54, 5.11)): c, s = math.cos(a), math.sin(a); k.log((.080 * c, .080 * s, .03), (.079 * c, .081 * s, .230), .0065, .0055, col=TIN[2], n=6, bend=.0015); k.trail([(.084 * c, .084 * s, z) for z in (.035, .13, .225)], [(c, s, 0)] * 3, TIN, .030, .006, .1, .3, .7)
    k.pot([(.021, .034), (.019, .060), (.018, .112), (.010, .118), (0, .116)], ('#cbb993', '#c3b18a', '#d2c199'), None, 10, .06, .02, .030, .008, 2.2, along=0); k.stroke((.018, .004, .085), (0, .1, -1.), (1., .2, 0), '#e2d3ae', .022, .004)
    for a, z, l in ((1.05, .165, .040), (1.22, .110, .022), (4.25, .150, .034)): c, s = math.cos(a), math.sin(a); k.stroke((.079 * c, .079 * s, z), (-s * .30, c * .30, 1.), (c, s, 0), '#d9c69a', l, .0045, .9, .3)
    q = np.array([(0, .044 * math.cos(t), .382 + .046 * math.sin(t)) for t in np.linspace(0, TAU, 13)]) + [0, .006, 0]; k.tube(q, .0055, 6, FLAT, col=TIN[2]); k.trail(q, [(1., 0, 0)] * 13, TIN, .020, .006, .1, .3, .9); k.trail(q, [(-1., 0, 0)] * 13, TIN, .020, .006, .1, .3, .9); k.touch(0, 0, .002, .105, dark=.92); return k


@thing
def gvozd():
    """кованый гвоздь в столбе и снег на нём. Торчит вперёд"""
    k = Live(133, .03, .006, 2.); k.log((-.03, 0, 0), (.085, 0, .012), .0085, .006, IRONS, n=7); k.log((.080, 0, .006), (.092, .002, .040), .0065, .005, IRONS, n=7); k.touch(.004, 0, 0, .024, dark=.95, up=(1., 0, 0)); return k


@thing
def golovni():
    """головни костра: обугленные поленья шатром и кругом зола"""
    k = Kit(132); k.blob((0, 0, .01), (.55, .55, .04), '#57504a', (5, 15), wob=.08)
    for i in range(8): a = i * .82 + k.g.uniform(-.1, .1); k.log((.50 * math.cos(a), .50 * math.sin(a), .04), (.06 * math.cos(a), .06 * math.sin(a), .44 + .05 * (i % 3)), .048, .040, ('#2c2420', '#3a2c24', '#4a3527'), end='#3a2c24', n=7)
    return k


# ---------------------------------------------------------------- 1886 → 1898: заколоченная изба (src/izba.js)
GREY = ('#7d7466', '#8a8071', '#71685b', '#938977', '#675f54'); FLOOR = ('#5d5043', '#67594b', '#54483c', '#6f6152')
ROOM = dict(D=5.4, side=2.3, H=2.42, mid=1.35, w=.32, h=.50)      # глубина, полширины, потолок, середина окон над полом, их полширины и полвысоты; те же числа в src/izba.js


def ostalos(k, D, S, H, m, w, h):
    """что осталось в избе после хозяев и что с ней сделали годы: мох в пазах, осыпавшаяся печь, стол, прялка, рассохшаяся кадка, лошадка на полу"""
    g = k.g; LIME_ = ('#cdc4b2', '#c2b8a5'); MOSS = ('#5c5340', '#675d48', '#4e4636'); X, Y, Z = np.eye(3)
    # стены: мох торчит из пазов, по брёвнам трещины
    for i in range(10):
        z = .10 + i * .235 + .118; end = D - .085
        for a, b in (((-S + .1, S - .1),) if abs(z - m) > h + .06 else ((-S + .1, -w - .16), (w + .16, S - .1))): k.trail([(end, a, z), (end, (a + b) / 2, z + .006), (end, b, z)], [-X] * 3, MOSS, .085, .012, .50, face=.1)
        for s in (S, -S): k.trail([(.3, s * .963, z + .11), (D / 2, s * .963, z + .114), (D - .1, s * .963, z + .11)], [-Y * np.sign(s)] * 3, MOSS, .095, .013, .52, face=.1)
    for i in range(46):
        r = int(g.integers(1, 9)); L = g.uniform(.16, .55)
        if i % 3: y = g.uniform(w + .3, S - .5) * g.choice((-1, 1)); z = .10 + r * .235 + g.uniform(-.03, .05); k.trail([(D - .122, y - L / 2, z), (D - .124, y, z + g.normal(0, .006)), (D - .122, y + L / 2, z)], [-X] * 3, ('#2e241b', '#3a2d22'), .07, .005, .06, lay=.008)
        else: x = g.uniform(1.6, D - .6); q = g.choice((-1, 1)); z = .21 + r * .235; k.trail([(x - L / 2, q * (S - .122), z), (x, q * (S - .124), z + g.normal(0, .006)), (x + L / 2, q * (S - .122), z)], [-Y * q] * 3, ('#2e241b', '#3a2d22'), .07, .006, .06, lay=.008)
    # печь: побелка отстала, под ней кирпич; трещины, копоть; у печи осыпь
    BR = ('#7a5747', '#6e4e40', '#866453', '#654a3e'); y0 = .92; k.size(.055, .016, 1.8)
    for r in range(7):
        for x in np.arange(2.02 + (.13 if r % 2 else 0), 2.75, .262):
            z = .80 + r * .078; d = abs((x - 2.52) / .34) ** 2 + abs((z - 1.02) / .27) ** 2
            if d < 1 + g.uniform(-.25, .2) and not (abs(x - 2.47) < .16 and abs(z - 1.16) < .10): k.bar((min(x, 2.75 - .125), y0 + .012, z), (.245 if x < 2.62 else .20, .05, .066), k.near(BR), None, .005, 7., 12, **k.how)
    for pts in ([(1.30, 1.40), (1.36, 1.29), (1.33, 1.20)], [(2.00, 1.40), (2.06, 1.24), (2.02, 1.10), (2.10, 1.00)], [(2.66, .74), (2.60, .58), (2.65, .40), (2.58, .22)], [(1.06, .70), (1.10, .52), (1.05, .36)]): k.trail([(x, y0 - .004, z) for x, z in pts], [-Y] * len(pts), ('#3d342b', '#4d4238'), .034, .0055, .04, lay=.007)
    n = 420; x, u = 1.90 + g.normal(0, .15, n), g.uniform(0, 1, n) ** 1.7; b = .96 + .24 * np.sqrt(np.clip(1 - ((x - 1.90) / .31) ** 2, 0, 1)); lime, soot = np.array(lin(LIME_[0])), np.array(lin('#4a4036'))      # копоть над устьем: внизу густая, кверху сходит на нет
    for i in range(n):
        q = (1 - u[i]) ** 1.6 * math.exp(-((x[i] - 1.90) / .24) ** 2) * .85; z = b[i] + .02 + u[i] * .34
        if z < 1.40 and q > .05: k.stroke((x[i], y0 - .005, z), (g.normal(0, .25), 0, 1.), (0, -1., 0), (lime * (1 - q) + soot * q)[None] * g.uniform(.95, 1.05), .030, .014)
    for x, y, a in ((2.42, .66, .4), (2.66, .74, 1.3), (2.20, .60, 2.2), (2.98, .92, .2)): k.bar((0, 0, .035), (.23, .115, .066), k.near(BR), at(x, y, 0, g.normal(0, .06), 0, a), .006, 6., 12, **k.how); k.touch(x, y, .006, .15, .09, a, dark=.80)
    for _ in range(46): x, y = 2.35 + g.normal(0, .30), .72 + g.normal(0, .10); r = g.uniform(.008, .028); Kit.blob(k, (x, min(y, .86), r * .5), (r * 1.3, r, r * .7), k.one(('#c9c0ad', '#b8ae9a', '#a39a88', '#8a5442')), (5, 7), wob=.15)
    # заслонка прислонена к печи, чугунок на шестке, ухват и кочерга в углу
    k.size(.07, .018, 1.8); M = at(1.22, .60, .30, -.20, 0, .05); k.bar((0, 0, 0), (.50, .012, .44), ('#4b4540', '#5a5049', '#6b4d3c'), M, .004, 4., 14, **k.how); k.pipe(ruka.put([(-.07, -.012, .02), (-.05, -.05, .02), (.05, -.05, .02), (.07, -.012, .02)], M), .008, ('#5f554c', '#6d6158'), n=7, **k.how); k.touch(1.22, .56, .006, .28, .06, dark=.80)
    k.size(.045, .016, 2.2); k.pot([(.045, 0), (.085, .03), (.118, .09), (.112, .145), (.088, .165), (.102, .180), (.092, .180), (.078, .160), (.074, .10), (.001, .09)], ('#3b3632', '#4a433d', '#58493c'), at(2.18, .72, .735, .02, .03), 18, .02, .01, .05, .016, 2.2, shine=.12); k.hoop(at(2.18, .72, .735, .02, .03), .101, .181, ('#7a6f63', '#8b7f72'), .03, .006, .1, face=.4); k.touch(2.18, .72, .737, .13, dark=.72)
    k.size(.14, .020, 1.6); [k.log((x, y, .02), (x2, S - .16, z), .017, .015, OLD, n=8) for x, y, x2, z in ((3.06, 1.72, 2.98, 1.52), (3.22, 1.66, 3.20, 1.38))]; k.pipe(ruka.curve([(2.86, S - .20, 1.72), (2.90, S - .17, 1.56), (2.98, S - .16, 1.50), (3.07, S - .17, 1.56), (3.10, S - .20, 1.72)], 11), .010, IRONS, n=7, **k.how); k.pipe([(3.20, S - .16, 1.36), (3.205, S - .15, 1.50), (3.29, S - .15, 1.53)], .010, IRONS, n=7, **k.how)
    # кадка рассохлась: обручи съехали, клёпка разошлась
    R0, HH = .25, .52; cx, cy = 3.72, 1.62; k.size(.12, .024, 1.6)
    for i in range(15):
        t = i * TAU / 15; out = .10 + g.uniform(0, .10) + (.42 if i in (10, 11) else 0); a = at(cx + R0 * math.cos(t), cy + R0 * math.sin(t), 0, 0, 0, t) @ at(0, 0, 0, 0, out, 0)
        if i == 12: k.bar((0, 0, .013), (HH, .092, .018), k.near(OLD), at(cx - .12, cy - .58, 0, 0, 0, .5), .004, 5., 12, kind=WOOD, **k.how); continue
        k.bar((0, 0, HH / 2), (.018, .092, HH * g.uniform(.94, 1.03)), k.near(OLD), a, .004, 5., 12, kind=WOOD, **k.how)
    for z, r, tx in ((.045, .262, .02), (.12, .285, -.09)): k.pipe([(cx + r * math.cos(q), cy + r * math.sin(q), z + tx * math.cos(q + .6)) for q in np.linspace(0, TAU, 25)], .011, IRONS, n=7, **k.how)
    k.touch(cx, cy, .006, .36, dark=.78)
    # прялка на лавке под стеной, на лопаске остаток кудели
    k.size(.09, .018, 1.8); PR = ('#80604a', '#8c6b54', '#725442'); M = at(D - .34, 1.42, .488, 0, 0, 1.36); k.board((.10, 0, .015), (.52, .17, .030), PR, M=M); k.bar((-.13, 0, .27), (.032, .045, .50), k.near(PR), M @ at(0, 0, 0, 0, -.06), .006, 4., 12, kind=WOOD, **k.how)
    B = M @ at(-.165, 0, .63, 0, -.06); k.bar((0, 0, 0), (.020, .20, .30), k.near(PR), B, .005, 4., 14, kind=WOOD, **k.how)
    for q in (1, -1): k.stroke(ruka.put([(0, .06 * q, .16)], B)[0], B[:3, 2], B[:3, 0] * -1, PR[1], .03, .022); [k.stroke(ruka.put([(e * .0125, .055 * math.cos(u), .045 * q + .055 * math.sin(u))], B)[0], B[:3, 1] * -math.sin(u) + B[:3, 2] * math.cos(u), B[:3, 0] * e, c, .022, .008) for e in (1, -1) for u, c in zip(np.linspace(0, TAU, 9)[:-1], ('#c9a35a', '#3f5a4c') * 4)]
    k.lump((.030, .01, .05), (.030, .075, .105), ('#b5a88e', '#c4b79c', '#a2957c'), B, .16, (8, 12), .06, .016, 2.); k.touch(D - .34, 1.42, .490, .14, .28, dark=.84)
    # лубочная картинка на стене, один угол отстал
    a, b = np.meshgrid(np.linspace(-.5, .5, 9), np.linspace(-.5, .5, 9), indexing='ij'); LX, LY = .34, .44; curl = np.clip(a + b - .55, 0, 1) ** 1.3; M = np.eye(4); M[:3, :3] = np.stack([-Y, Z, -X], 1); M[:3, 3] = (D - .136, 1.06, 1.60); P = np.stack([a * LX, b * LY, .010 + .015 * np.sin(b * 9) + curl * .30], -1); k.size(.05, .018, 2.); k.cloth(P, ('#b9a985', '#c6b792', '#a89873'), M)
    f = lambda pts: [(x * LX, y * LY) for x, y in pts]; q = dict(M=M, z=.034, L=.035, W=.010, cover=2.2)
    k.patch(f([(-.30, -.18), (-.10, -.26), (.14, -.20), (.24, -.02), (.16, .12), (-.02, .10), (-.20, .00)]), ('#9a5040', '#8a4437', '#a95e4b'), **q); k.patch(f([(.10, .08), (.24, .04), (.30, .20), (.22, .32), (.10, .28)]), ('#b98f7a', '#a97f6b'), **q); k.patch(f([(-.44, -.02), (-.24, -.12), (-.10, .04), (-.26, .26), (-.42, .20)]), ('#5b7060', '#4d6153', '#6a806d'), **q); k.patch(f([(.12, .30), (.20, .42), (.28, .30)]), ('#b0893e', '#c09a4c'), **q)
    k.trail(ruka.put([(x * LX, y * LY, .030) for x, y in ((-.46, -.46), (.46, -.46), (.46, .20))], M), [-X] * 3, ('#6a5a44',), .04, .005, .1); k.trail(ruka.put([(x * LX, y * LY, .030) for x, y in ((-.46, -.46), (-.46, .46), (.10, .46))], M), [-X] * 3, ('#6a5a44',), .04, .005, .1); k.trail(ruka.put([(x * LX, -.36 * LY, .032) for x in (-.36, 0, .36)], M), [-X] * 3, ('#6f5f48',), .012, .006, .3)
    # стол в красном углу, на нём миска и ложка, крынка
    k.size(.17, .034, 1.5); tx, ty = 4.28, -1.18; M = at(tx, ty, 0, 0, 0, .10); TB = ('#81705a', '#8f7d65', '#746450')
    for q in (-.24, 0, .24): k.board((0, q, .735), (1.02, .232, .040), TB, (g.normal(0, .008), 0, 0), M=M)
    for x in (-.40, .40):
        for y in (-.26, .26): k.bar((x, y, .36), (.062, .062, .72), k.near(TB), M @ at(0, 0, 0, 0, 0, 0), .006, 4., 12, kind=WOOD, **k.how)
        k.board((x, 0, .13), (.045, .50, .06), TB, M=M)
    k.board((0, 0, .15), (.80, .05, .05), TB, M=M); [k.board((0, y, .675), (.84, .025, .085), TB, M=M) for y in (-.26, .26)]; k.touch(tx, ty, .006, .62, .42, .10, dark=.80)
    k.size(.045, .013, 2.2); k.pot([(.045, 0), (.050, .012), (.090, .035), (.112, .072), (.104, .074), (.080, .040), (.001, .022)], ('#8d6a45', '#9b7750', '#7c5b3a'), at(4.02, -1.06, .757), 18, .02, .01, .045, .013, 2.2, kind=WOOD); k.touch(4.02, -1.06, .759, .11, dark=.82)
    M = at(4.12, -.88, .762, 0, 0, 2.5); k.log((0, 0, .010), (.15, 0, .014), .0075, .006, ('#a07748', '#8e673c'), n=8, M=M); k.lump((-.025, 0, .012), (.034, .024, .011), ('#a07748', '#b08655', '#8e673c'), M, .05, (6, 10), .025, .010, 2.); k.touch(4.10, -.86, .759, .09, .022, 2.5, dark=.86)
    krynka(k, at(4.52, -1.36, .757, 0, 0, .8))
    # на матице сухие травы пучками
    for y, L in ((-.86, .34), (-1.12, .42), (1.36, .36)):
        c = np.array([3.75, y, H - .17]); n = 34; d = np.c_[g.normal(0, .20, n), g.normal(0, .20, n), np.full(n, -1.)]; k.size(.05, .010, 1.6); k.rope([c + (0, 0, .02), c - (0, 0, .10)], .008); k.stems([c - (0, 0, .07)] * n, d, g.normal(0, 1, (n, 3)), L, .0055, ('#7f7a52', '#8f8658', '#6d6846', '#94805a'), kind=FLAT); t = c + d * L * g.uniform(.6, 1., (n, 1)); k.stems(t, d + g.normal(0, .5, (n, 3)), g.normal(0, 1, (n, 3)), .06, .013, ('#8a6f58', '#7f7a52', '#9a7f66'), kind=FLAT)
    # деревянная лошадка на колёсиках: краска сошла, одного колеса нет
    c = 1.5; hx, hy, ha = 3.72, -.16, 1.95; k.size(.040, .013, 2.4); M = at(hx, hy, 0, 0, 0, ha) @ at(0, 0, 0, .07, 0, 0); LO = ('#9a6550', '#a8735c', '#875644'); TS = ('#a48c69', '#b39a75', '#8f7857'); o = lambda *p: tuple(q * c for q in p); w3 = lambda p: ruka.put([o(*q) for q in p], M)
    k.bar((0, 0, .052 * c), o(.25, .085, .018), k.near(TS), M, .004, 4., 12, kind=WOOD, **k.how); [k.pot([(.001, -.010), (.045, -.010), (.045, .010), (.001, .010)], TS, M @ at(*o(x, y, .030), math.pi / 2), 16, .02, 0, .03, .010, 1.8) for x, y in ((-.085, .054), (.085, .054), (-.085, -.054))]
    for x in (-.070, .070): [k.log(o(x, y, .058), o(x * .82, y * .8, .130), .0105 * c, .013 * c, LO, n=8, M=M) for y in (-.020, .020)]
    k.lump(o(0, 0, .150), o(.092, .034, .036), LO, M, .04, (9, 13), .045, .014, 2.4); k.pipe(w3([(.052, 0, .160), (.082, 0, .205), (.092, 0, .248)]), o(.029, .023, .019), LO, n=10, **k.how); k.pipe(w3([(.086, 0, .252), (.112, 0, .243), (.146, 0, .226)]), o(.021, .019, .013), LO, n=9, **k.how); [k.log(o(.090, y, .264), o(.086, y * 1.3, .292), .007 * c, .002, LO, n=7, M=M) for y in (-.010, .010)]
    R = M[:3, :3]; k.trail(w3([(.078, 0, .272), (.062, 0, .225), (.030, 0, .186)]), np.array([(-.8, 0, .6)] * 3) @ R.T, ('#40342a', '#4e3e32'), .028, .013, 0, lay=.018); k.stems(w3([(-.090, 0, .165)] * 12), np.c_[np.full(12, -.5), g.normal(0, .2, 12), g.uniform(-1., -.4, 12)] @ R.T, g.normal(0, 1, (12, 3)), .10, .006, ('#40342a', '#5a483a'), kind=FLAT)
    for e in (-1, 1): [k.stroke(w3([(x, e * .035, .155)])[0], R[:, 2] + R[:, 0] * .2, R[:, 1] * e, '#cbbd9c', .014, .008) for x in (-.03, .03)]; k.stroke(w3([(.106, e * .0205, .250)])[0], R[:, 0], R[:, 1] * e, '#241c17', .005, .004)
    k.touch(hx, hy, .006, .22, .10, ha, dark=.66); k.slab((hx - .34, hy + .20, .014), (0, 0, 1.), .045, k.near(TS), None, .04, 16, 3, L=.03, W=.010); k.touch(hx - .34, hy + .20, .006, .055, dark=.78)
    # листья, что надуло в щели, и бледная трава из-под пола
    for _ in range(46):
        near = g.random() < .6; x, y = (g.uniform(4.3, D - .15), g.normal(.1, .7)) if near else (g.uniform(.8, D - .4), g.uniform(-1.5, .75)); a = g.uniform(0, TAU); k.leaf((x, y, .010 + g.uniform(0, .012)), (math.cos(a), math.sin(a), g.uniform(0, .25)), Z, g.uniform(.05, .085), g.uniform(.03, .05), k.one(('#8a6236', '#99713f', '#74512f', '#a5803f', '#6b4a30')))
    for x, y in ((4.98, .52), (4.62, .06), (4.9, -.32), (3.05, .50)): n = 7; k.stems(np.c_[np.full(n, x), y + g.normal(0, .02, n), np.zeros(n)], np.c_[g.normal(0, .28, n), g.normal(0, .28, n), np.ones(n)], g.normal(0, 1, (n, 3)), .20, .0045, ('#9aa06a', '#868d59', '#a9ab78'), kind=FLAT)
    # паутина в верхнем углу окна и под потолком
    for c, u, v, R in (((D - .16, w + .015, m + h - .02), Y, -Z, .30), ((D - .30, -S + .16, H - .02), Y, -Z, .52), ((D - .20, S - .16, H - .02), -Y, -Z, .46)):
        c = np.array(c); A = np.linspace(.04, math.pi / 2 - .04, 6); L = R * g.uniform(.72, 1.08, 6); E = [c + (u * math.cos(t) + v * math.sin(t)) * l for t, l in zip(A, L)]
        thread = lambda a, b, r=.0026: k.stems([a], [b - a], [X], np.linalg.norm(b - a) / 1., r, ('#77736a', '#858075'), kind=FLAT)
        for e in E: thread(c, e)
        for q in np.linspace(.34, .92, 4): pts = [c + (e - c) * q * g.uniform(.96, 1.04) for e in E]; [thread(a, b, .0021) for a, b in zip(pts, pts[1:])]


@thing
def izba_pustaya():
    """изба, из которой уехали: входят в одно окно, выходят в другое. Ноль на полу под первым окном, вперёд (x) ко второму. Печь слева, лавки, пустая божница, на матице кольцо от зыбки, опрокинутая скамейка"""
    k = Live(141, .24, .046, 1.15); g = k.g; D, S, H, m, w, h = (ROOM[q] for q in ('D', 'side', 'H', 'mid', 'w', 'h')); WALL = ('#6b5744', '#614e3d', '#75604b', '#584738'); LIME = ('#cdc4b2', '#c2b8a5')
    for i in range(11):
        z = .10 + i * .235; [k.log((-.1, s, z + .11), (D + .1, s, z + .11), .124, col=WALL, n=8, bend=.004) for s in (S, -S)]
        for a, b in (((-S, S),) if abs(z - m) > h + .10 else ((-S, -w - .04), (w + .04, S))): k.log((D, a, z), (D, b, z), .124, col=WALL, n=8, bend=.003)
    y = -S
    while y < S: e = g.uniform(.24, .33); k.board((D / 2, min(y + e / 2, S), -.03 + g.normal(0, .004)), (D + .2, e - .014, .06), FLOOR, (g.normal(0, .006), 0, 0)); y += e
    for i in range(9): k.board((D / 2, -S + .26 + i * .51, H + .09), (D + .2, .50, .05), ('#4a3d31', '#443729', '#514336'))
    for x in (1.55, 3.75): k.plain((x, 0, H - .05), (.21, 2 * S, .23), '#54432f')      # матицы
    for x in (0, D):      # колода у каждого окна
        for s in (-1, 1): k.plain((x, s * (w + .025), m), (.30, .055, 2 * h + .10), '#7a6a56')
        for s in (-1, 1): k.plain((x, 0, m + s * (h + .025)), (.31, 2 * w + .10, .055), '#7a6a56')
    # печь: белёная, облупилась, устье холодное
    x0, x1, y0, y1, t = .95, 2.75, .92, S - .10, 1.42; k.plain(((x0 + x1) / 2, (y0 + y1) / 2 + .02, t / 2), (x1 - x0, y1 - y0, t), LIME[0]); k.plain(((x0 + x1) / 2, (y0 + y1) / 2, t + .03), (x1 - x0 + .07, y1 - y0 + .06, .08), LIME[1]); k.plain((x0 + .45, y1 - .42, (H + t) / 2), (.78, .74, H - t + .1), LIME[0]); k.plain(((x0 + x1) / 2 + .05, y0 - .10, .70), (.98, .26, .07), LIME[1]); k.plain(((x0 + x1) / 2 + .05, y0 - .06, .33), (.86, .18, .68), LIME[0])
    c = (x0 + x1) / 2 + .05; k.size(.10, .026, 1.8); a = np.linspace(0, math.pi, 13); hole = [(c - .27, y0 - .012, .74), *[(c - .27 * math.cos(q), y0 - .012, .96 + .22 * math.sin(q)) for q in a], (c + .27, y0 - .012, .74)]; k.grid(np.array([[p, (p[0], y0 - .014, .74)] for p in hole]), FLAT, col='#17120f', smooth=False); k.brush(np.array([[p, (p[0], y0 - .016, .74)] for p in hole]), ('#1a1411', '#211915', '#15100d'), L=.07, W=.03, cover=1.6, out=-1)
    k.trail(np.array(hole), np.tile([0, -1., 0], (len(hole), 1)), ('#55483d', '#463a30'), .10, .030, .05)      # копоть вокруг устья
    for x, z in ((x0 + .30, 1.12), (x1 - .28, 1.16)): k.plain((x, y0 - .004, z), (.17, .03, .13), '#2b231d')      # печурки
    k.size(.20, .036, 1.2); k.board(((1.0 + D) / 2, -S + .36, .46), (D - 1.05, .40, .055), GREY); k.board((D - .36, .15, .46), (.40, 3.4, .055), GREY)      # лавки
    for x in (1.25, 3.1, D - .5): k.board((x, -S + .36, .22), (.07, .34, .44), GREY)
    for y in (1.55, -.35): k.board((D - .36, y, .22), (.34, .07, .44), GREY)
    # божница в углу: пустая, на стене светлый след
    k.size(.12, .024, 1.5); Q = lambda *p: np.array(p); a, b, e = Q(D - .13, -S + .95, 1.80), Q(D - .13, -S + .13, 1.80), Q(D - .92, -S + .13, 1.80); k.grid(np.array([[a, b], [e, b]]), WOOD, col='#6b5a47'); k.brush(np.array([[a, b], [e, b]]), GREY, L=.12, W=.03, cover=1.8); k.brush(np.array([[a, b], [e, b]]), GREY, L=.12, W=.03, cover=1.8, out=-1); k.board(tuple((a + e) / 2 + Q(0, 0, .02)), (1.14, .025, .075), GREY, (0, 0, math.atan2(a[1] - e[1], a[0] - e[0])))
    # кольцо от зыбки и обрывок верёвки
    k.size(.05, .011, 1.6); k.tube([(3.75, .62 + .055 * math.sin(q), H - .235 + .055 * math.cos(q)) for q in np.linspace(0, TAU, 13)], .009, 7, FLAT, col=IRONS); k.rope([(3.75, .62, H - .29), (3.76, .63, H - .42), (3.74, .615, H - .60), (3.77, .64, H - .74)], .012); k.stems([(3.77, .64, H - .74)] * 7, g.normal(0, .35, (7, 3)) + [0, 0, -1.], g.normal(0, 1, (7, 3)), .06, .004, ROPE, kind=FLAT)
    # опрокинутая скамейка
    k.size(.14, .026, 1.5); M = at(3.35, -.98, .17, math.pi / 2 - .06, 0, .52); k.board((0, 0, 0), (.92, .27, .042), GREY, M=M); [k.board((x, 0, -.17), (.05, .24, .32), GREY, (0, .14 * (1 if x < 0 else -1), 0), M=M) for x in (-.33, .33)]; k.touch(3.35, -.90, .006, .50, .20, .52, dark=.86)
    ostalos(k, D, S, H, m, w, h)
    n = 90; a = g.uniform(0, TAU, n); k.stems(np.c_[g.uniform(.4, D - .3, n), g.normal(-.2, .75, n), g.uniform(.004, .02, n)], np.c_[np.cos(a), np.sin(a), g.uniform(-.02, .08, n)], np.tile([0, 0, 1.], (n, 1)), .17, .006, ('#8f7f5c', '#7d6e50', '#a08f68'), kind=FLAT)      # солома на полу
    for x, y, rx, ry in ((1.85, .80, 1.05, .16), (3.1, -S + .36, 2.1, .30), (D - .36, .15, .30, 1.7)): k.touch(x, y, .006, rx, ry, dark=.86)
    return k.seen(-.2, 0, 1.3)


def doska(seed, L=1.02, W=.165):
    """старая доска, которой забили окно: длинная сторона влево, лицом вперёд, ноль в середине"""
    k = Live(seed, .17, .020, 2.0); g = k.g; k.bar((0, 0, 0), (.028, L, W), k.near(GREY), None, .006, 5., 16, kind=WOOD, bend=.006, **k.how)
    for y in (-L / 2 + .07, L / 2 - .08): q = g.uniform(-.03, .03); k.size(.02, .008, 1.4).log((.012, y, q), (.024, y, q), .010, .008, IRONS, n=7); k.stroke((.0165, y, q - .035), (0, .1, -1.), (1., 0, 0), '#5a3f31', .040, .007)
    return k
@thing
def doska_a(): return doska(142)
@thing
def doska_b(): return doska(143, 1.06, .175)


@thing
def okno_zabito():
    """заколоченное окно снаружи: доски поверх наличника, одна висит на последнем гвозде, и под ней щель. Ноль в середине окна, вперёд (x) на улицу"""
    k = Live(144)
    for i, (z, a, L) in enumerate(((-.41, .015, 1.04), (.0, -.035, 1.08), (.195, .02, 1.02), (.385, -.012, 1.06))): k.merge(doska(150 + i, L, .165), at(.05 + .004 * i, (-.02, .03, 0, -.03)[i], z, a, 0, 0))
    k.merge(doska(155, 1.0, .165), at(.082, .47, -.64, math.pi / 2 - .16, 0, 0)); return k
@thing
def dver_zabita():
    """две доски поперёк двери. Ноль в середине двери, вперёд (x) на улицу"""
    k = Live(145)
    for i, (z, a) in enumerate(((.42, .10), (-.36, -.07))): k.merge(doska(160 + i, 1.62, .17), at(.045 + .03 * i, .02, z, a, 0, 0))
    return k


# ---------------------------------------------------------------- 1861 год: церковь



CLAYPOT = ('#7d543d', '#8a5f45', '#6d4835'); TINT = dict(blue=('#41597d', '#4b658a', '#384e70'), red=('#93483c', '#a05346', '#843f35'), ochre=('#a5813f', '#b18d4b', '#967437'), white=('#b8ae9b', '#c2b9a7', '#aca28f'), green=('#4b6a50', '#567659', '#415e47'), brown=('#6b4733', '#77513b', '#5e3d2c'), rust=('#a5673a', '#b17346', '#955b32'))
def pot(k, x, y, z, r, h, tint, face=math.pi):
    """горшочек с краской: видно саму краску и подтёк через край. face: с какой стороны подтёк"""
    M = at(x, y, z); c = TINT[tint]; k.pot([(0, .001), (r * .70, 0), (r * .80, h * .06), (r * .99, h * .42), (r * .93, h * .72), (r * .81, h * .87), (r * .90, h * .985), (r * .84, h), (r * .75, h * .86), (0, h * .83)], k.near(CLAYPOT), M, 20, .022, .015, along=0, **k.how); k.hoop(M, r * .87, h, '#9c7257', .035, r * .075, 0, .1)
    k.slab((0, 0, h * .88), (0, 0, 1.), r * .77, c, M, .02, 14, 3, L=r * .5, W=r * .17, cover=2.2, shine=.15); a = face + k.g.uniform(-.25, .25); q = [(R * math.cos(a), R * math.sin(a), u * h) for R, u in ((r * .80, 1.0), (r * .93, .98), (r * .87, .87), (r * .97, .72), (r * 1.0, .50))]
    k.trail(ruka.put(ruka.curve(q, 11), M), np.tile([math.cos(a), math.sin(a), .3], (11, 1)), c, h * .16, r * .135, 0, .15, .1, .012); k.stroke(ruka.put(np.array(q[-1]) * [1.10, 1.10, .98], M), (0, 0, 1.), (math.cos(a), math.sin(a), 0), c[1], h * .10, r * .17, .2, .1); k.touch(x, y, z + .002, r * 1.02, dark=.9)


def brush(k, a, b, r, tint):
    """кисть: черенок, обмотка, волос сходится остриём, кончик в краске"""
    a, b = np.asarray(a, float), np.asarray(b, float); d = nrm(b - a); how = k.how; k.size(.05, r * .8, 1.6); k.log(a, b, r * .7, r, NEW, n=8); k.pipe([b - d * r * 1.5, b, b + d * r * 2.2, b + d * r * 4.4], [r * 1.15, r * 1.45, r * 1.5, r * 1.35], ('#54402f', '#604a37', '#483627'), n=9, L=.02, W=r * .6, cover=1.8)
    q = b + d * r * 4; u = nrm(np.cross(d, [.2, .1, 1.])); w = np.cross(d, u); hair = ('#3f2f25', '#4a382c', '#352720'); k.pipe([q, q + d * r * 3, q + d * r * 6.5], [r * 1.5, r * 1.95, r * 1.7], hair, n=10, L=r * 3, W=r * .6, cover=2.); c = TINT[tint]; k.pipe([q + d * r * 5.6, q + d * r * 8, q + d * r * 11, q + d * r * 14.5], [r * 1.86, r * 1.75, r * 1.05, r * .12], c, n=10, L=r * 3.4, W=r * .6, cover=2.4, shine=.12); k.size(**how)


@thing
def lesa():
    """леса у южной двери церкви. Ноль на полу церкви у самой стены, стена за спиной (плюс y): стойки, настил под росписью, раскосы, лестница"""
    k = Live(140, .17, .030, 1.); H = 4.32; g = k.g; X = (-2.25, 2.25); Y = (-.42, -1.95)
    for x in X:
        for y in Y: k.log((x, y, -2.4), (x + g.uniform(-.05, .05), y + g.uniform(-.04, .04), 7.5 + g.uniform(-.4, .5)), .085, .060, BARK, bend=.03, n=9)
        k.log((x, -.15, H - .10), (x, -2.25, H - .10), .065, col=OLD, n=8); k.log((x, -.15, 7.0), (x, -2.2, 6.95), .050, col=OLD, n=8); k.log((x, -.45, -1.6), (x, -1.92, 3.7), .045, col=OLD, n=7)
        for y in Y:      # стойку к перекладине привязали верёвкой
            for z in (H - .15, 7.0): k.pipe([(x + .10 * math.cos(q), y + .10 * math.sin(q), z + .09 * math.sin(q + x)) for q in np.linspace(0, TAU, 9)], .022, k.near(ROPE), n=6, L=.07, W=.018, cover=1.2)
    for y in Y: k.log((-2.7, y, H - .20), (2.75, y, H - .22), .062, col=OLD, n=8, bend=.01); k.log((-2.6, y - .08, 5.35 if y < -1 else 7.05), (2.65, y - .08, 5.30 if y < -1 else 7.0), .042, .036, BARK, n=7, bend=.01)
    for i in range(6): L = 5.3 + g.uniform(-.3, .3); k.board((g.uniform(-.12, .12), -.52 - i * .275, H + g.uniform(-.008, .008)), (L, .262, .045), (*OLD, NEW[0]))
    k.log((-2.2, -2.02, 3.9), (2.2, -2.02, .2), .045, col=OLD, n=7, bend=.01)
    for s in (-.21, .21): k.log((3.35 + s, -3.1, -1.75), (2.55 + s, -1.72, 5.35), .038, .034, OLD, n=7, bend=.012)      # лестница на настил
    for i in range(17): t = (i + .7) / 17.6; k.log((3.35 - .80 * t - .24, -3.1 + 1.38 * t, -1.75 + 7.1 * t), (3.35 - .80 * t + .24, -3.1 + 1.38 * t, -1.75 + 7.1 * t), .020, col=OLD, n=6)
    k.size(.07, .020, 1.6)
    for x, y, c in ((-1.9, -.75, 'blue'), (-1.55, -1.02, 'red'), (1.75, -.80, 'ochre'), (1.42, -1.1, 'green')): pot(k, x, y, H + .02, .10, .19, c, -math.pi / 2)
    u, v = np.meshgrid(np.linspace(0, 1, 11), np.linspace(0, 1, 9), indexing='ij'); k.size(.10, .026, 1.6).cloth(np.stack([.7 + .8 * u + .05 * v * np.sin(5 * u), -2.03 - .055 * np.sin(11 * u + v) * v ** .5 - .03 * v, 5.33 - v * (.66 + .10 * np.sin(4 * u))], -1), '#a89d88', along=1); return k      # тряпка на перилах


@thing
def kraski():
    """стол богомаза на козлах: горшочки с красками двумя кучками, кисти, скорлупа, доска с пробой. Вперёд (x) от зрителя, зритель в полутора метрах"""
    k = Live(141, .075, .014, 1.6); H = .80; g = k.g; k.size(.12, .018, 1.3)
    for y in (-.62, .62):
        for s in (-1, 1): k.log((s * .34, y * 1.05, 0), (s * .10, y, H - .05), .036, col=OLD, bend=.006); k.touch(s * .34, y * 1.05, .012, .09, dark=.8)
        k.log((-.36, y, H - .06), (.36, y, H - .06), .040, col=OLD)
    for i in range(3): k.bar(((i - 1) * .272, .012 * (i % 2), H - .022), (.264, 1.95, .044), k.near(OLD[i]), None, .004, 5., 16, 14, L=.16, W=.020, cover=1.7, kind=WOOD, bend=-.004)
    k.size(.050, .0125, 2.)
    for x, y, r, h, c in ((.12, .64, .085, .15, 'blue'), (-.05, .52, .070, .115, 'red'), (.21, .43, .078, .135, 'ochre'), (.05, .27, .060, .10, 'white'), (.24, .06, .074, .13, 'green'), (.10, -.62, .080, .14, 'brown'), (-.06, -.50, .058, .095, 'rust')): pot(k, x, y, H, r, h, c, math.pi - y * .5)
    J = at(.24, -.30, H); k.pot([(0, .001), (.070, 0), (.080, .012), (.097, .060), (.090, .125), (.078, .165), (.088, .190), (.080, .192), (.070, .165), (0, .15)], ('#4d463e', '#585047', '#413b34'), J, 22, .018, .012, .055, .013, 2.4, shine=.08, along=0); k.hoop(J, .084, .191, '#6f665a', .035, .007, 0, .1); k.touch(.24, -.30, H + .002, .100, dark=.92)      # кринка с кистями
    for i, (a, b, t) in enumerate(((.7, .10, 'blue'), (2.2, .15, 'red'), (3.4, .10, 'ochre'), (4.7, .17, 'white'))): brush(k, (.24 - .03 * math.cos(a), -.30 - .03 * math.sin(a), H + .05), (.24 + b * .55 * math.cos(a), -.30 + b * .75 * math.sin(a), H + .28 + .035 * (i % 3)), .0080 + .0014 * (i % 2), t)
    brush(k, (-.30, .02, H + .012), (-.17, .24, H + .014), .0095, 'red'); k.touch(-.22, .17, H + .002, .020, .21, -.52, .7)
    for x, y, r in ((-.20, .66, .9), (-.15, .75, 2.6), (-.26, -.30, 1.2)):      # скорлупа: краску растирали на желтке
        M = at(x, y, H + .004, .5 * math.cos(r), .5 * math.sin(r), r); k.pot([(0, .002), (.017, .005), (.028, .018), (.030, .034), (.027, .033), (.016, .010), (0, .007)], ('#b0a18a', '#a59680', '#bbad97'), M, 12, .06, .02, .022, .008, 2.6); k.hoop(M, .0285, .034, '#cbbfa9', .016, .0028, 0); k.touch(x, y, H + .002, .033, dark=.85)
    M = at(.10, -.84, H + .004, 0, -.10, .25); k.bar((0, 0, .012), (.34, .26, .022), NEW[:2], M, .003, 5., 14, L=.08, W=.016, cover=1.8, kind=WOOD); k.touch(0, 0, .0, .20, .16, dark=.8, M=M); w = np.array([(.148, -.108), (.150, .106), (-.146, .110), (-.150, -.104)]); k.patch(w, ('#ada28d', '#a39883', '#b7ac97'), M, .0245, .06, .015, 2.4, .3, .06, True)      # проба: яблоко и лист на дощечке
    t = np.linspace(0, TAU, 15)[:-1]; k.patch(np.c_[.052 * np.cos(t) * (1 + .06 * np.sin(2 * t)), .012 + .055 * np.sin(t)], TINT['red'], M, .0275, .030, .010, 2.6, 1.2, .15, True); k.patch([(.012, -.052), (.040, -.062), (.085, -.050), (.100, -.030), (.070, -.024), (.035, -.032)], TINT['green'], M, .0275, .030, .008, 2.4, .25, .08, True)
    for i in range(20): x, y = g.uniform(-.38, .30), g.uniform(-.9, .9); r = g.uniform(.006, .014); k.stroke((x, y, H + .003), (math.cos(i), math.sin(i), 0), (0, 0, 1.), k.one(TINT[k.one(('blue', 'red', 'ochre', 'white', 'green'))]), r * 1.6, r, 0, .05)
    B, _ = ruka.drape(.30, .36, [(-.41, .41, -.98, .98, H + .004, .05)], at=(-.36, -.10), turn=.25, seed=4, full=1.3, step=.022); k.grid(B, FLAT, col=k.under(LINEN, .8), smooth=True); c = ('#94897a', '#a09584', '#887e70'); [k.brush(B, c, .050, .014, 2.2, 1, .12, 0, .04, N=ruka.field(B) * o) for o in (1, -1)]; k.stroke(B[4, 9] + [0, 0, .006], (.4, 1., 0), (0, 0, 1.), TINT['blue'][0], .035, .013); k.stroke(B[7, 6] + [0, 0, .006], (1., .3, 0), (0, 0, 1.), TINT['red'][0], .028, .012); return k.seen(-1.6, 0, 1.3)      # тряпка съехала с края


PAGES = ('#b9a988', '#aa9a79', '#c7b896')


def book(k, M, wide=.0, col=('#54382c', '#5c3f31', '#4c3227'), th=.044):
    """книга, читаная: две крышки, корешок, между ними светлый обрез, углы сбиты. wide > 0: раскрыта посередине, вместо букв серые строчки"""
    R = np.asarray(M)[:3, :3]; flat = lambda X, Y, Z: ruka.put(np.stack(np.broadcast_arrays(X, Y, Z), -1), M)
    if not wide:
        b = .0070; h = th - 2 * b
        for z in (b / 2, th - b / 2): k.bar((0, 0, z), (.214, .160, b), col, M, .0015, 9., 18, 5, .060, .017, 2.0, face=.03)
        k.bar((0, .0765, th / 2), (.212, .012, th * .97), col, M, .0015, 4., 18, 5, .060, .014, 2.2, face=.03); k.plain((0, -.004, th / 2), (.198, .148, h + .002), PAGES[1], M=M); y, z = np.linspace(-.076, .068, 6), np.linspace(b, th - b, 4)
        for s in (-1, 1):      # обрез: светлые мазки только вдоль листов, на крышки они не заходят
            E = flat(s * .1000, y[:, None], z[None]); k.brush(E, PAGES, .040, h * .24, 2.6, 0, .015, 0, .02, N=np.broadcast_to(R @ [s, 0, 0], E.shape)); k.trail(flat(s * .1000, y, b + h * .42), [R @ [s, 0, 0]] * 6, '#94866a', .030, .0014, .2, lay=.004)
        x = np.linspace(-.098, .098, 7); E = flat(x[:, None], -.0790, z[None]); k.brush(E, PAGES, .050, h * .24, 2.6, 0, .015, 0, .02, N=np.broadcast_to(R @ [0, -1., 0], E.shape))
        k.touch(0, 0, .001, .125, .096, dark=.80, M=M); return
    k.bar((0, 0, .005), (.336, .232, .010), col, M @ at(0, 0, 0, 0, 0, math.pi / 2), .002, 9., 18, 5, .070, .016, 1.8); u = np.linspace(0, 1, 11); k.touch(0, 0, .001, .140, .195, dark=.80, M=M)
    f = lambda s, q: np.array([s * .157 * q, .012 + .026 * math.sin(math.pi * min(1, q * 1.12)) * (1 - q * .45) + .005 * q])
    for s in (-1, 1):
        x = np.linspace(-.105, .105, 6); P = ruka.put(np.array([[(a, *f(s, q)) for q in u] for a in x]), M); k.grid(P, FLAT, col=k.under(PAGES, .94), smooth=True); up = 1 if ruka.field(P)[2, 3] @ R[:, 2] > 0 else -1; k.brush(P, PAGES, .050, .015, 2.4, 1, .04, 0, .03, None, None, up)
        for e in (-1, 1):      # толщина листов сбоку: без неё страницы висели над крышкой
            W_ = ruka.put(np.array([[(e * .105, f(s, q)[0], .009 + (f(s, q)[1] - .009) * t) for t in (0, .5, 1)] for q in u]), M); k.grid(W_, FLAT, col=k.under(PAGES, .80), smooth=True); k.brush(W_, PAGES[:2], .040, .006, 2.2, 0, .02, 0, .02, lambda u_, v_, c: c * .88, N=np.broadcast_to(R @ [e, 0, 0], W_.shape)); k.trail(ruka.put([(e * .1045, *f(s, q)) for q in u], M), [R[:, 2]] * 11, PAGES[2], .030, .0040, 0, lay=.004)
        k.trail(ruka.put([(a, *f(s, 1)) for a in x], M), [R[:, 2]] * 6, PAGES[2], .034, .0045, 0, lay=.004)
        for i in range(7): t = .078 - i * .026; w = .90 if i % 4 != 3 else .58; q = np.linspace(.62 if i == 0 else .15, w, 7) if s > 0 else np.linspace(w if i else .5, .15, 7); k.trail(ruka.put([(t, *f(s, c)) for c in q], M), [R[:, 2]] * 7, ('#85735a', '#8b795e'), .018, .0032, .10, lay=.007)


@thing
def bukvari():
    """лавка у новой школы: стопка букварей вкривь, рядом раскрытый, поодаль забытое яблоко. Между стопкой и раскрытым место под фонарь (y = .41). Вперёд (x) от зрителя"""
    k = Kit(142); H = .50; BLUE_ = ('#3d4853', '#434e5a', '#37424c'); RUST = ('#5e3a2e', '#653f32', '#563429'); MOSS = ('#474a36', '#4d513b', '#414431')
    for i in range(2): k.bar(((i - .5) * .186, .012 * (i - .5), H - .026), (.180, 1.75, .050), NEW[:3], None, .003, 6., 18, 9, .17, .021, 1.5, WOOD, bend=-.006, turn=.03)
    for y in (-.66, .66): k.bar((0, y, .23), (.30, .058, .44), NEW[:3], None, .004, kind=WOOD, L=.10, W=.018, cover=1.2)
    z = H
    for dx, y, r, c, th in ((.012, .690, -.06, RUST, .052), (-.010, .704, -.26, BLUE_, .042), (.004, .674, -.10, MOSS, .048), (-.012, .694, -.36, ('#5a4034', '#614538', '#52392e'), .040)): book(k, at(dx, y, z, 0, 0, 1.57 + r), col=c, th=th); z += th
    book(k, at(-.020, .125, H, 0, 0, -.24), 1); yabloko(k, at(.022, -.475, H, .15, 0, 2.2), .038, ('#93503b', '#8c4a38', '#9c6242'), '#7a332a'); return k


CHALK = ('#d3cec2', '#c6c0b3', '#ded9cd')
@thing
def mel():
    """ушат с мелом на чурбаке, мочальная кисть на длинной ручке, рядом ведро и белые брызги на траве. Вперёд (x) от зрителя"""
    k = Live(145, .10, .018, 1.5); g = k.g; Z = .46; T_ = at(0, 0, Z); k.log((0, 0, 0), (0, 0, Z), .33, .31, BARK, n=16); k.touch(0, 0, .012, .40, dark=.9); k.touch(0, 0, Z + .002, .32, dark=.8); k.size(.10, .016, 1.6); tub(k, 0, 0, .30, .26, .46, ('#6a5846', '#756250'), None, (.18, .62), 16, M=T_)
    k.slab((0, 0, .385), (0, 0, 1.), .245, CHALK, T_, .02, 20, 4, L=.07, W=.020, cover=2.)
    # мел перетёк через край и застыл потёками: где ниже, где едва
    a = np.linspace(0, TAU, 45); run = .075 + .025 * np.sin(3 * a + 1) + .13 * np.clip(np.sin(7 * a + .6 * np.sin(2 * a)), 0, 1) ** 2 * (.6 + .4 * np.sin(2 * a + 2)); run[-1] = run[0]; v = np.r_[-.16, 0, np.linspace(.12, 1, 6)]; rim = lambda w, j: .236 if w < 0 else .278 + .010 * math.sin(math.pi * min(w * 1.6 + .1, 1)) + .04 * run[j] * w; P = np.array([[(rim(w, j) * math.cos(t), rim(w, j) * math.sin(t), .392 if w < 0 else .468 - w * run[j]) for j, t in enumerate(a)] for w in v]); P = ruka.put(P, T_); k.grid(P, FLAT, col=k.under(CHALK, .9), smooth=True); k.brush(P[1:], CHALK, .055, .015, 3., 0, .04, 0, .06, out=-1, seat=.008); k.trail(P[-1], np.stack([np.cos(a), np.sin(a), 0 * a], -1), CHALK[1], .016, .006, 0, lay=.010); k.hoop(T_, .262, .470, CHALK[2], .05, .016, 0)
    a, b = np.array([-.06, .10, .40 + Z]), np.array([-.26, .58, 1.36 + Z]); k.size(.12, .013, 1.8).log(a, b, .018, .016, OLD, n=8, bend=.006)      # черенок стоит в ушате
    a, b = np.array([.30, .70, .60 + Z]), np.array([.06, -.50, .50 + Z]); d = nrm(b - a); k.log(a, b, .017, .015, OLD, n=8, bend=.005); q = b + d * .02; k.pipe([q - d * .10, q - d * .04, q + d * .02, q + d * .06], [.034, .043, .047, .040], ('#86704c', '#927b56', '#786442'), n=11, L=.05, W=.012, cover=2.)      # вторая лежит поперёк ушата, мочало свисает
    for z in (-.075, -.02, .035): t = np.linspace(0, TAU, 15); e = nrm(np.cross(d, [0, 0, 1.])); u = np.cross(e, d); r = .046; w = np.cos(t)[:, None] * e + np.sin(t)[:, None] * u; k.trail(q + d * z + w * r, w, '#5e4e35', .03, .0045, 0, lay=.004)
    for i in range(38): t = g.uniform(0, TAU); e = nrm(np.cross(d, [0, 0, 1.])); u = np.cross(e, d); o = e * math.cos(t) + u * math.sin(t); p = q + d * .04 + o * .035 * g.uniform(.3, 1); w = nrm(d + e * math.cos(t) * .30 + u * math.sin(t) * .26 + np.array([0, 0, -.35])); l = g.uniform(.85, 1.15); S = ruka.curve([p, p + w * .10 * l, p + w * .19 * l + [0, 0, -.05]], 6); k.pipe(S, np.linspace(.010, .005, 6), k.one((CHALK, CHALK, LINEN)), n=6, L=.05, W=.02)
    B = at(.10, -1.02); k.merge(bucket(66, None), B); k.slab((0, 0, .15), (0, 0, 1.), .118, CHALK, B, .02, 14, 3, L=.05, W=.016, cover=2.); k.trail(ruka.put([(-.160, .02, .285), (-.158, .022, .22), (-.150, .02, .15)], B), [(-1., 0, 0)] * 3, CHALK, .05, .016, 0); k.size(.05, .018, 1.8)
    for i in range(26): x, y = g.uniform(-.6, .7), g.uniform(-1.4, .8); r = g.uniform(.03, .075); k.lump((x, y, .010), (r, r * g.uniform(.7, 1.3), .010), CHALK, None, .10, (4, 10), **k.how)
    return k.seen(-1.8, 0, 1.0)


FRESCO = ('#3b567f', '#45628c', '#334b70'); GILT = ('#a8823e', '#b9934c', '#967233'); CHIP = ('#b5ab98', '#a99f8c', '#c1b7a5')
def shard(k, pts, th, M, top, W=.016, ang=0.):
    """кусок штукатурки: лицо расписано мазками в одну сторону, излом светлый и неровный"""
    P = np.asarray(pts, float); n = len(P); c = P.mean(0); up = np.c_[P, np.full(n, th)]; dn = np.c_[P * .93 + c * .07 + k.g.normal(0, th * .12, (n, 2)), np.zeros(n)]; k.patch(P, top, M, th, W * 3.6, W, 2.2, ang, .12); k.add([(*c, 0), *dn], [[0, 1 + (i + 1) % n, 1 + i] for i in range(n)], FLAT, col=k.under(CHIP, .8), smooth=False, M=M)
    for i in range(n):
        j = (i + 1) % n; k.add([up[i], dn[i], dn[j], up[j]], [[0, 1, 2, 3]], FLAT, col=k.under(CHIP, k.g.uniform(.80, .95)), smooth=False, M=M); a, b = (up[i] + dn[i]) / 2, (up[j] + dn[j]) / 2; o = np.array([*nrm((P[i] + P[j]) / 2 - c), -.1]); l = np.linalg.norm(b - a)
        if l > .02: k.trail(ruka.put([a, (a + b) / 2, b], M), np.tile(M[:3, :3] @ o, (3, 1)), CHIP, min(.06, l * .5), th * .42, 0, lay=.003)


def star(k, M, r, z, col=GILT, a0=0.):
    """золотая звезда о восьми лучах: у луча светлая и тёмная половина, граница ровная"""
    for i in range(8):
        a = a0 + i * TAU / 8; R = r if i % 2 == 0 else r * .66; w = TAU / 16; q = r * .32; T = (R * math.cos(a), R * math.sin(a))
        for s in (-1, 1): k.patch([(0, 0), T, (q * math.cos(a + s * w), q * math.sin(a + s * w))], (col[0], col[2]) if s < 0 else (col[1], col[0]), M, z, R * .42, r * .050, 2.6, a, .04, None, .95, .2)


@thing
def nebo_upalo():
    """пол церкви, на нём упавший кусок росписи: синее небо с золотой звездой; позади подсвечники и иконостас. Ноль на полу у куска, вперёд (x) к алтарю"""
    k = Live(143, .15, .030, 1.2); g = k.g; x = -2.2; row = 0; FLAGS = ('#7f756a', '#736a60', '#8a7f72', '#786e65', '#6b625a')
    while x < 5.0:      # плиты: мазки только сверху, низ никто не увидит
        d = .62; y = -3.6 + (row % 2) * -.45
        while y < 3.6: w = g.uniform(.78, 1.0); k.bar((x + d / 2, y + w / 2, -.05 + g.uniform(-.004, .004)), (d - .012, w - .012, .10), k.near(FLAGS), None, .004, 9., 12, 5, L=.14, W=.028, cover=1.3 if x < 1.6 else .9, turn=.25, keep=lambda u, v: np.sin(v * TAU) > .2); y += w
        x += d; row += 1
    k.plain((1.4, 0, -.12), (7.4, 7.6, .06), '#38322d')
    a = np.linspace(0, TAU, 14)[:-1]; big = [(r * math.cos(t) * 1.18, r * math.sin(t)) for t, r in zip(a, (.36, .33, .37, .30, .35, .38, .31, .34, .29, .36, .33, .30, .35))]; M = at(0, 0, .055, .05, -.17, .35); shard(k, big, .042, M, FRESCO, .020, .5); k.touch(0, 0, .004, .44, .38, .35, dark=.95)
    star(k, M, .215, .060, a0=.2); star(k, M @ at(.27, .20, 0), .070, .060, a0=.5); q = [(-.34, -.10), (-.15, -.17), (.02, -.16), (.16, -.24), (.24, -.23)]; k.trail(ruka.put([(*p, .058) for p in q], M), np.tile(M[:3, 2], (5, 1)), CHIP, .05, .0045, 0, lay=.003)      # трещина
    k.plain((.24, .05, .025), (.13, .16, .05), CHIP[1], (0, 0, .6))      # на нём лежит край
    for i in range(24):      # осколки помельче: часть небом вверх, часть белым
        t = g.uniform(0, TAU); r = .42 + .80 * g.uniform(0, 1) ** 1.6; s = g.uniform(.035, .11) * (1.25 - r * .45); n = int(g.integers(4, 7)); b = np.sort(np.arange(n) * TAU / n + g.uniform(-.4, .4, n)); X, Y = r * math.cos(t) * .9, r * math.sin(t) * 1.25; k.touch(X, Y, .004, s * .85, dark=.62); shard(k, [(s * math.cos(q), s * math.sin(q) * .8) for q in b], .018 + s * .12, at(X, Y, .004, g.uniform(-.2, .2), g.uniform(-.2, .2), g.uniform(0, TAU)), FRESCO if i % 3 == 0 else CHIP, .012)
    for i in range(34): t = g.uniform(0, TAU); r = 1.25 * g.uniform(0, 1) ** .7; q = g.uniform(.010, .022); k.lump((r * math.cos(t), r * math.sin(t) * 1.2, q * .5), (q, q, q * .7), CHIP, None, .1, (5, 8), .02, .010, 1.6)
    for i in range(16): t = g.uniform(0, TAU); r = .75 * g.uniform(0, 1) ** .6; b = g.uniform(0, TAU); k.stroke((r * math.cos(t), r * math.sin(t) * 1.15, .006), (math.cos(b), math.sin(b), 0), (0, 0, 1.), k.one(('#93897a', '#887e70')), g.uniform(.08, .18), g.uniform(.03, .06), 0, .02)      # известковая пыль
    k.size(.22, .040, 1.1); k.plain((4.25, 0, .07), (.55, 7.2, .16), '#645b52'); k.plain((4.95, 0, .15), (1.1, 7.2, .32), '#6d645a')
    for y in (-1.25, 1.35):      # подсвечники
        M = at(3.55, y); k.pot([(.001, 0), (.19, 0), (.17, .05), (.05, .10), (.035, .18), (.055, .30), (.030, .36), (.028, .80), (.055, .86), (.030, .92), (.05, .98), (.22, 1.02), (.23, 1.05), (.20, 1.06), (.001, 1.05)], GILT, M, 18, .012, .008, .09, .022, 2.2, shine=.35, along=0, paint=k.gleam(5, .22)); k.hoop(M, .226, 1.05, GILT[1], .07, .012, 0, .3); k.touch(3.55, y, .004, .24, dark=.9)
        for i in range(7): t = i * TAU / 6 + .3; r = .155 if i < 6 else 0; h = g.uniform(.06, .17); X, Y = 3.55 + r * math.cos(t), y + r * math.sin(t); k.pipe([(X, Y, 1.05), (X + .003, Y, 1.05 + h * .5), (X, Y, 1.05 + h)], .011, ('#b9aa86', '#c6b792'), n=7, L=.05, W=.012, cover=1.5)
    # иконостас: издали видны только золото рам и пятна одежд. Рама, доска, фигура, венец лежат отдельными слоями, краски не смешиваются
    k.size(.26, .050, .9).plain((5.6, 0, 2.2), (.16, 7.4, 4.4), '#3a2b23'); ROBES = (('#6e3a31', '#7a4338', '#61322a'), ('#3b4f6b', '#455a78', '#32445d'), ('#56613c', '#626e46', '#4a5433'), ('#7c5a33', '#89663c', '#6e4e2b')); D = ('#46382c', '#4f4032', '#3e3127'); t = np.linspace(0, TAU, 19)[:-1]
    for r_, (z, h) in enumerate(((1.45, 1.75), (3.20, 1.10))):
        for i in range(7):
            y = (i - 3) * .98; door = r_ == 0 and i == 3; w = .74; F = np.eye(4); F[:3, :3] = np.array([(0, -1., 0), (0, 0, 1.), (-1., 0, 0)]).T; F[:3, 3] = (5.47, y, z); box = lambda a, b: [(-a, -b), (a, -b), (a, b), (-a, b)]; k.patch(box(w / 2, h / 2), TINT['red'] if door else D, F, 0, .16, .040, 1.7, math.pi / 2, .08)
            for s in (-1, 1): k.bar((0, s * (h + .07) / 2, .02), (w + .13, .062, .05), GILT, F, .004, 5., 12, L=.10, W=.020, cover=1.7, shine=.22); k.bar((s * (w + .07) / 2, 0, .02), (.062, h + .06, .05), GILT, F, .004, 5., 12, L=.10, W=.020, cover=1.7, shine=.22)
            if door: k.patch(box(w * .37, h * .43), ('#8f6e36', '#9b783e', '#80612e'), F, .012, .16, .036, 1.9, math.pi / 2, .10, GILT[1], shine=.15); k.trail(ruka.put([(0, -h * .42, .03), (0, 0, .03), (0, h * .42, .03)], F), [(-1., 0, 0)] * 3, '#5d4522', .14, .010, 0); continue
            c = ROBES[(i * 3 + r_) % 4]; q = w * .5; H_ = h * .5; lean = g.uniform(-.03, .03); robe = [(-.36 * q, -.86 * H_), (.38 * q, -.86 * H_), (.44 * q, -.30 * H_), (.52 * q, .18 * H_), (.40 * q, .34 * H_), (.12 * q + lean, .42 * H_), (-.14 * q + lean, .42 * H_), (-.42 * q, .33 * H_), (-.50 * q, .14 * H_), (-.42 * q, -.34 * H_)]
            k.patch(robe, c, F, .008, .11, .026, 2.2, math.pi / 2, .10, c[2]); k.patch([(-.10 * q, -.80 * H_), (.16 * q, -.80 * H_), (.20 * q, .10 * H_), (.02 * q, .34 * H_), (-.06 * q, .10 * H_)], ROBES[(i * 3 + r_ + 1) % 4], F, .014, .11, .020, 2., math.pi / 2, .08)
            R = .115; C = np.array([lean, .42 * H_ + R * .72]); k.patch(C + R * np.c_[np.cos(t), np.sin(t)], GILT, F, .016, .045, .017, 2.4, .7, .3, GILT[1], shine=.25); k.patch(C + np.c_[.050 * np.cos(t), .064 * np.sin(t) - .012], ('#6a4833', '#75513a'), F, .022, .035, .014, 2.4, math.pi / 2, .1)
    return k.seen(-2.6, 0, 1.3)


@thing
def homut():
    """хомут с дугой на жерди, ремни, колокольчик: сбрую завели раньше, чем лошадь. Вперёд (x) от зрителя, зритель в полутора метрах. Яркая тут одна дуга"""
    k = Live(144, .10, .017, 1.5); L = 2.6; HIDE = ('#4f3527', '#5b3f2e', '#432c20')
    for y in (-1.15, 1.2): k.log((0, y, 0), (0, y, 1.38), .070, .055, BARK, bend=.012, n=12); k.touch(0, y, .012, .13, dark=.85)
    for z, b in ((1.18, .012), (.62, .015)): k.log((.06, -L / 2, z), (.06, L / 2, z + .03), .040, .034, OLD, bend=b, n=10)
    k.size(.050, .0125, 2.1); a = np.linspace(0, TAU, 33); C = np.array([-.10, .18, .86]); P = np.stack([-.03 * np.cos(2 * a), .205 * np.sin(a) * (1 - .22 * np.cos(a)), .36 * np.cos(a)], 1) + C; P[-1] = P[0]; k.touch(.015, .18, 1.19, .13, .07, dark=.85, up=(-1., 0, 0))
    k.pipe(P, [.062 + .012 * math.cos(t) for t in a], HIDE, n=16, L=.055, W=.0140, cover=2.2, shine=.12); lining = P + [-.050, 0, 0]; lining[:, 1:] = C[1:] + (lining[:, 1:] - C[1:]) * .90; k.pipe(lining, .024, ('#7a6a52', '#86755b', '#6d5e48'), n=10, L=.045, W=.011, cover=2.)      # внутри войлок
    for i in range(1, 32): o = P[i] - C; o = nrm(np.array([0, o[1], o[2]])); q = P[i] + o * .030 + [-.060, 0, 0]; k.stroke(q, o + .35 * np.array([0, -o[2], o[1]]), (-1., *(o[1:] * .35)), '#a39476', .014, .0035, 0, .1)      # по коже крупный стежок
    for s in (-1, 1):      # клещи
        q = [C + [-.075, s * (.235 - .05 * abs(t) ** 2 * 1.2) * (1 if t < .8 else .8), .46 * t] for t in np.linspace(-.92, 1.0, 9)]; k.pipe(ruka.curve(q, 17), np.interp(np.linspace(0, 8, 17), range(9), [.020, .026, .030, .032, .032, .030, .028, .024, .018]), ('#7c5c3d', '#896847', '#6e5034'), n=12, kind=WOOD, L=.075, W=.012, cover=2.1)
    for z in (-.10, .16):
        for s in (-1, 1): k.pipe([C + [-.110, s * .245, z], C + [-.128, s * .230, z], C + [-.110, s * .210, z]], .012, BRASS, n=8, L=.03, W=.012, shine=.4)
    k.rope([C + [-.06, -.02, -.40], C + [-.07, -.05, -.62], C + [-.05, .02, -.74]], .012, '#43301f')
    # дуга висит на жерди: гнутая, крашеная, пояски проведены поверх краски
    t = np.linspace(0, math.pi, 109); D = np.stack([-.06 + .008 * np.sin(3 * t), -.66 + .36 * np.cos(t), .52 + .80 * np.sin(t) ** .85], 1); R = .026 + .012 * np.sin(t); T = nrm(np.gradient(D, axis=0)); U = np.cross(T, [1., 0, 0]); w = np.linspace(0, TAU, 17); ring = np.cos(w)[None, :, None] * U[:, None] + np.sin(w)[None, :, None] * np.array([1., 0, 0]); k.touch(.018, -.66, 1.215, .10, .05, dark=.8, up=(-1., 0, 0)); e = 0
    for i, h in ((16, 2), (32, 2), (49, 1), (59, 1), (76, 2), (92, 2), (108, 0)):      # дуга кусками от пояска до пояска: красное и охра не заходят друг на друга
        q = np.unique(np.linspace(e, i - h, 7).astype(int)); k.pipe(D[q], R[q], ('#8e4438', '#9a4d40', '#803c32'), n=14, wob=.02, L=.055, W=.0125, cover=2.4, shine=.10); e = i + h
        if h: Q = D[i - h:i + h + 1:h][:, None] + ring[i - h:i + h + 1:h] * (R[i] + .003); k.grid(Q, FLAT, col=k.under(('#a58348', '#b08e53'), .9), smooth=True); k.brush(Q, ('#a58348', '#b08e53'), .020, .010, 3., 1, .03, .05, .08, out=1 if (ruka.field(Q)[1, 0] * ring[i][0]).sum() > 0 else -1, loop=True)
    k.rope([(-.06, -.66, 1.29), (-.06, -.66, 1.18)], .007, '#43301f'); B = at(-.06, -.66, 1.07); k.pot([(.001, .115), (.018, .110), (.026, .07), (.034, .03), (.050, 0), (.044, .002), (.001, .03)], BRASS, B, 18, .012, .01, .040, .010, 2.4, shine=.5, along=0, paint=k.gleam(3, .3)); k.hoop(B, .048, .002, '#8a7045', .022, .0045, 0, .4); k.lump((0, 0, .002), .012, ('#453823', '#4e4029'), B, .05, (6, 9), .015, .007, 2.)
    for i, y in enumerate((.72, .80, .90)): k.pipe(ruka.curve([(.02, y, 1.24), (-.03, y, 1.23), (-.05, y + .015 * i, .95 - .10 * i), (-.03, y + .06, .66 - .06 * i), (-.02, y + .10, .95 - .05 * i), (.0, y + .09, 1.22)], 25), .0085, HIDE, n=7, L=.034, W=.022, shine=.1)
    k.pipe([(-.05, .93 + .03 * math.cos(q), .70 + .03 * math.sin(q)) for q in np.linspace(0, TAU, 13)], .006, ('#7a756d', '#6b665f'), n=6, L=.025, W=.012, shine=.3); return k.seen(-1.8, 0, 1.2)


# ---------------------------------------------------------------- 1873 год: чем жить
TILTH = ('#3a302a', '#443831', '#322923'); RAW = ('#8f755c', '#8a7058', '#957b61', '#856b54'); FIRED = ('#7a4a3b', '#865545', '#6e4236', '#8f624f', '#5f3a31'); RAG = ('#a04438', '#ac5142', '#933c32')


def clods(k, n, x, y, r=(.03, .08), z=0., cols=TILTH):
    """комья пашни вразброс: x, y от и до"""
    for _ in range(n): q = k.g.uniform(*r); k.lump((k.g.uniform(*x), k.g.uniform(*y), z + q * .25), (q * k.g.uniform(1., 1.5), q, q * .72), k.near(cols), at(0, 0, 0), .16, (6, 9), L=q * .8, W=min(.016, q * .42), cover=1.7)


@thing
def soha_v_borozde():
    """соху оставили в борозде: рукояти вверх, сошники в земле, на рукояти узелок с обедом"""
    k = Live(150, .085, .0145, 1.7); g = k.g; w = ('#7d684f', '#8b745a', '#6f5b45'); D = -.07
    k.pipe(ruka.curve([(-.62, 0, .98 + D), (-.42, 0, .86 + D), (-.18, 0, .52 + D), (.02, 0, .24 + D), (.18, 0, .10 + D)], 17), np.interp(np.linspace(0, 4, 17), range(5), [.043, .050, .066, .076, .058]), w, n=12, kind=WOOD, **k.how)
    for s in (-1, 1):
        k.pipe(ruka.curve([(-.02, s * .02, .28 + D), (.14, s * .10, .15 + D), (.27, s * .13, .02 + D)], 9), [.050, .049, .047, .045, .043, .041, .038, .036, .034], w, n=10, kind=WOOD, **k.how)
        M = at(.27, s * .135, .045 + D, 0, .30, s * .10) @ at(0, 0, 0, s * .7); k.patch([(-.06, .058), (.10, .036), (.24, -.075), (.08, -.066), (-.06, -.045)], ('#56524e', '#625d58', '#4a4643'), M, .016, .05, .012, 2.4, -.35, edge=('#8a857c',), shine=.35)
        k.pipe(ruka.curve([(-.52, 0, .92 + D), (-.68, s * .20, 1.0 + D), (-.84, s * .33, 1.03 + D)], 9), [.032, .031, .030, .029, .028, .028, .027, .027, .026], w, n=10, kind=WOOD, **k.how)
        k.pipe(ruka.curve([(-.05, s * .06, .52 + D), (.7, s * .36, .56 + D), (1.6, s * .41, .33 + D), (2.6, s * .37, .035)], 21), np.linspace(.036, .023, 21), ('#75614b', '#826c54', '#685542'), n=10, kind=WOOD, **k.how)
    k.log((-.02, -.32, .56 + D), (-.02, .32, .56 + D), .030, col=OLD[1]); k.log((1.0, -.41, .50 + D), (1.0, .41, .49 + D), .023, col=OLD[1]); k.log((-.60, -.13, .96 + D), (-.60, .13, .965 + D), .021, col=OLD[0])
    for s in (-1, 1): k.rope(ruka.curve([(-.30, 0, .74 + D), (-.02, s * .1, .57 + D), (.10, s * .02, .20 + D)], 9), .014)
    for z in (.50, .535, .57): k.trail([(-.09 + .07 * math.cos(t), .075 * math.sin(t), z + D + .02 * math.cos(t)) for t in np.linspace(0, TAU, 13)], [(math.cos(t), math.sin(t), .1) for t in np.linspace(0, TAU, 13)], ('#8d7c5e', '#9a8968'), .035, .008, 0)
    # борозда: пласт отвалился на сторону, за сохой тянется тёмный след
    x = np.linspace(-3.2, .42, 40); q = ruka.noise(np.c_[x * 3, 0 * x, 0 * x], 4); z = np.stack([np.full(40, .0), .10 + .035 * q, .17 + .05 * q, .13 + .05 * ruka.noise(np.c_[x * 4, 0 * x, 0 * x], 9), np.full(40, -.02)], 1) * np.minimum(1, (x - x[0] + .1) * 2.4)[:, None]
    P = np.stack([np.repeat(x[:, None], 5, 1), np.array([.16, .22, .34, .47, .62])[None] + .03 * q[:, None], z], -1); k.grid(P, FLAT, col=k.under(TILTH, .8), smooth=True); k.brush(P, TILTH, .10, .024, 2.0, 0, .3, .06, out=-1)
    P = np.stack([np.repeat(x[:, None], 4, 1), np.array([-.22, -.10, .06, .20])[None] + .03 * q[:, None], np.array([.045, .012, .010, .03])[None] * np.ones((40, 1))], -1); k.grid(P, FLAT, col=k.under(('#231c18', '#2b231e'), .9), smooth=True); k.brush(P, ('#251e1a', '#2e2520', '#1f1916'), .12, .026, 1.8, 0, .15, out=-1)
    clods(k, 26, (-3.0, .7), (.30, .85)); clods(k, 12, (-1.6, .9), (-.62, -.24), (.02, .05)); k.touch(.12, 0, .02, .42, .26, dark=.9); k.touch(2.5, .37, .02, .16, .07, dark=.8); k.touch(2.5, -.37, .02, .16, .07, dark=.8)
    # узелок: холст с хлебом висит на рукояти, два угла завязаны, два торчат. Вторая вещь в кадре, на которую смотрят
    C = np.array([-.80, .315, .755 + D]); CL = ('#cfc3ab', '#c4b79e', '#d9cfba'); t = np.linspace(0, TAU, 25); fold = lambda q: 1 + .07 * np.sin(5 * q + 1) + .05 * np.sin(8 * q)
    P = np.array([[C + [r * math.cos(q) * 1.10 * (1 + (fold(q) - 1) * w), r * math.sin(q) * .95 * (1 + (fold(q) - 1) * w), z] for q in t] for r, z, w in ((.004, -.128, .1), (.062, -.118, .1), (.108, -.082, .2), (.128, -.025, .4), (.122, .030, .8), (.094, .078, 1.3), (.058, .118, 2.), (.030, .150, 2.6), (.024, .172, 1.5))]); P[:, -1] = P[:, 0]; k.grid(P, FLAT, col=k.under(CL, .82), smooth=True); k.brush(P, CL, .060, .0125, 2.6, 0, .05, out=-1, loop=True)
    for z, r in ((-.040, .1275), (-.062, .1200)): k.trail([C + [r * 1.10 * math.cos(q) * (1 + (fold(q) - 1) * .3), r * .95 * math.sin(q) * (1 + (fold(q) - 1) * .3), z] for q in t], [(math.cos(q), math.sin(q), -.2) for q in t], RAG, .026, .0050, 0, lay=.009)
    k.lump(C + [0, 0, .188], (.036, .030, .028), CL, None, .10, (7, 10), .022, .009, 2.2)
    for a, L, lift in ((.45, .17, .55), (3.35, .16, .75), (1.9, .10, .1), (5.0, .11, -.1)):
        d = np.array([math.cos(a), math.sin(a), 0]); u = np.array([-d[1], d[0], 0]); k.cloth([[C + [0, 0, .190] + d * q * L + u * v * L * .36 * math.sin(math.pi * min(.97, .10 + q * .80)) + [0, 0, lift * L * q - .55 * L * q * q + .012 * v * v] for v in (-1, 0, 1)] for q in np.linspace(0, 1, 7)], CL); q = 1.; k.stroke(C + [0, 0, .192] + d * L * .55 + [0, 0, lift * L * .55 - .55 * L * .30 + .004], d + [0, 0, lift - .6], (-d[0] * .3, -d[1] * .3, 1.), RAG[0], L * .30, .0040, 0, .05)
    return k


def scion(k, x, y, H, r, seed, bend=.05, shoots=4, leaves=True, M=None, buds=True):
    """молодая яблонька: хлыст, несколько побегов, почки. Возвращает линию хлыста и концы побегов"""
    g = np.random.default_rng(seed); a = g.uniform(0, TAU); P = ruka.curve([(x, y, -.04), (x + bend * .3 * math.cos(a), y + bend * .3 * math.sin(a), H * .33), (x + bend * math.cos(a), y + bend * math.sin(a), H * .68), (x + bend * .5 * math.cos(a + .8), y + bend * .5 * math.sin(a + .8), H)], 17); BK = ('#6a4e40', '#5d4437', '#775a4a'); how = k.how
    k.size(.05, max(r * .8, .004), 1.7); k.pipe(P, np.linspace(r, r * .36, 17), BK, M, 9, shine=.1, **k.how); tips = []
    for i in range(shoots):
        t = .36 + .56 * (i + g.uniform(0, .6)) / shoots; j = int(t * 16); b = a + i * 2.4 + g.uniform(-.3, .3); L = H * g.uniform(.16, .26) * (1.15 - t * .5); p = P[j]; q = np.array([p, p + [L * .5 * math.cos(b), L * .5 * math.sin(b), L * .40], p + [L * .72 * math.cos(b), L * .72 * math.sin(b), L * .95]]); Q = ruka.curve(q, 9); k.pipe(Q, np.linspace(r * .52, r * .22, 9), BK, M, 7, L=.035, W=max(r * .45, .0025), cover=1.6); tips.append(Q)
    k.size(**how)
    for Q in [P[6:], *tips]:
        n = max(2, int(len(Q) / 2.6)) if buds else 0
        for i in range(n): u = (i + .6) / n * (len(Q) - 1); j = int(u); p = Q[j] + (Q[min(j + 1, len(Q) - 1)] - Q[j]) * (u - j); b = g.uniform(0, TAU); d = np.array([math.cos(b), math.sin(b), .9]); k.lump(p + d * r * .5, (r * .55, r * .5, r * .95), ('#7d6a4c', '#8b7a55'), M, .05, (5, 7), r, r * .35, 1.5)
        if leaves:
            for m in range(3): b = g.uniform(0, TAU); d = np.array([math.cos(b) * .8, math.sin(b) * .8, .8]); p = Q[-1] - (Q[-1] - Q[-3]) * .22 * m; leaflet(k, p, d, r * g.uniform(4.2, 6.), M)
    return P, tips


def leaflet(k, p, d, L, M=None, cols=('#7f9a48', '#8ca653', '#728d40')):
    """листок в два-три мазка: снизу темнее"""
    d = nrm(np.asarray(d, float)); n = nrm(np.cross(np.cross(d, (0, 0, 1.)), d) + [0, 0, .2]); p = np.asarray(p, float)
    if M is not None: R = np.asarray(M)[:3, :3]; p = ruka.put(p, M); d = R @ d; n = R @ n
    u = np.cross(d, n); c = k.near(cols); k.stroke(p + d * L * .5 + u * L * .10, d, n, c[0], L * .50, L * .17, .05, .35); k.stroke(p + d * L * .52 - u * L * .08 + n * .001, d, n, c[2], L * .46, L * .13, .05, .35)


def tied(k, x0, y0, x1, y1, z, r, cols, stripe=None, tail=.12, seed=0):
    """подвязано тряпкой: два витка вокруг ветки и кола, узел, два хвоста висят"""
    g = np.random.default_rng(seed); c = np.array([(x0 + x1) / 2, (y0 + y1) / 2]); a = math.atan2(y1 - y0, x1 - x0); R = math.hypot(x1 - x0, y1 - y0) / 2 + r; f = np.array([math.cos(a), math.sin(a)]); s = np.array([-f[1], f[0]]); t = np.linspace(0, TAU, 21); wide = .017
    for i, dz in enumerate((-.012, .014)):
        q = np.stack([np.r_[c + f * R * math.cos(b) + s * (r * 1.6) * math.sin(b), z + dz + .010 * math.sin(b + i * 2)] for b in t]); n = np.stack([np.r_[f * math.cos(b) / R + s * math.sin(b) / (r * 1.6), 0] for b in t]); n = nrm(n); P = np.stack([q + [0, 0, -wide], q + n * .004, q + [0, 0, wide]], 1); k.grid(P, FLAT, col=k.under(cols, .85), smooth=True); k.brush(P, cols, .024, .0062, 2.2, 0, .08, out=-1, loop=True)
        if stripe: k.trail(q + n * .004, n, stripe, .02, .0028, 0, lay=.006)
    o = np.r_[c + s * r * 2.3, z]; k.lump(o, (.017, .014, .019), cols, None, .1, (7, 9), .014, .006, 2.2)
    for i, b in enumerate((-.5, .45)):
        d = np.r_[f * math.sin(b) * .5 + s * .30, 0]; L = tail * g.uniform(.8, 1.2); C = ruka.curve([o, o + d * L * .5 + [0, 0, -.03], o + d * L * .7 + [0, 0, -L * .6], o + d * L * (.8 + .3 * i) + [0, 0, -L]], 9); u = np.r_[f, 0]; P = np.stack([C + u * v * np.linspace(.008, .019, 9)[:, None] + np.r_[s, 0] * .004 * np.sin(np.linspace(0, 5, 9) + v)[:, None] for v in (-1, 0, 1)], 1); k.cloth(P, cols)
        if stripe: k.trail(P[:, 1], np.tile(np.r_[s, 0], (9, 1)), stripe, .018, .0026, 0, lay=.007)


@thing
def grach():
    """грач в борозде: клюв светлый у основания, крылья сложены, голова набок"""
    k = Live(161, .05, .012, 1.6); B = ('#23252d', '#2b2e38', '#1c1d24'); M = at(0, 0, .235, 0, -.30, 0); k.lump((0, 0, 0), (.165, .078, .085), B, M, .03, (9, 13), .06, .015, 2.2); k.lump((.150, .012, .355), (.056, .045, .047), B, None, .04, (8, 11), .03, .011, 2.2); k.pipe([(.075, .004, .285), (.115, .008, .325), (.150, .012, .355)], [.062, .050, .044], B, n=10, L=.04, W=.012)
    k.pipe([(.190, .016, .355), (.235, .022, .343), (.272, .027, .322)], [.0165, .0105, .0030], ('#8f887c', '#7d766b'), n=8, L=.02, W=.006); k.blob((.176, .050, .368), .006, '#0d0d10', (5, 6)); k.stroke((.172, .0565, .371), (1, 0, 0), (0, 1, .2), '#8a93a8', .0035, .0018, 0, 0)
    for s in (-1, 1):
        P = np.array([[(x, s * (.070 - .055 * abs(t) ** 2 * (x < -.12) + .010 * math.sin(3 * t)) * (1 if x > -.18 else .55), .235 - .30 * x * -1 * .32 + .062 * t - .02 * abs(x) * 2) for t in (-1, -.3, .4, 1)] for x in np.linspace(.09, -.27, 9)]); k.grid(P, FLAT, col=k.under(B, .9), smooth=True); k.brush(P, ('#262a36', '#31374a', '#1d1f28'), .07, .013, 2.2, 0, .10, out=s); k.brush(P, B, .07, .013, 1., 0, .1, out=-s)
        k.rope([(-.005, s * .035, .17), (.004, s * .038, .09), (-.004, s * .038, .012)], .0085, '#2a2622', 6)
        for a in (-.45, 0, .45, math.pi): k.rope([(-.004, s * .038, .012), (-.004 + .050 * math.cos(a), s * .038 + .050 * math.sin(a), .006)], .0052, '#2a2622', 4)
    P = np.array([[(-.12 - .19 * t, y * (.045 + .025 * t), .195 - .085 * t) for y in (-1, 0, 1)] for t in np.linspace(0, 1, 5)]); k.cloth(P, B); k.touch(0, 0, .010, .17, .10, dark=.85); return k


@thing
def prutik():
    """прутик из барского сада: воткнут у избы, подвязан к колышку тряпкой от старой рубахи"""
    k = Live(151, .05, .0085, 1.9); g = k.g; scion(k, 0, 0, 1.28, .0092, 5, .045); k.log((.052, .012, -.05), (.040, .006, .93), .0165, .0140, OLD[1], end=CUT[0] if isinstance(CUT, tuple) else CUT, n=9, bend=.006); tied(k, .012, .0, .046, .01, .63, .015, RAG, ('#c2b49c',), .13, 2)
    # лунка: землю примяли ладонями и полили
    a = np.linspace(0, TAU, 25); P = np.array([[(q * (1 + .06 * math.sin(3 * t + 1)) * math.cos(t), q * (1 + .06 * math.sin(2 * t)) * math.sin(t), z) for t in a] for q, z in ((.0, .035), (.09, .03), (.16, .045), (.215, .075), (.27, .055), (.34, -.03))]); P[:, -1] = P[:, 0]; k.grid(P, FLAT, col=k.under(TILTH, .85), smooth=True); k.brush(P, TILTH, .040, .0125, 2.2, 1, .25, .08, out=1, loop=True); clods(k, 9, (-.33, .33), (-.33, .33), (.010, .024), .02); k.touch(0, 0, .04, .055, dark=.9); k.touch(.05, .01, .045, .05, dark=.85)
    return k


@thing
def prutik_tsvet():
    """шестая весна: деревце по плечо, кора потемнела, на одном побеге первый цветок"""
    k = Live(152, .05, .0085, 1.9); P, tips = scion(k, 0, 0, 1.86, .0185, 8, .05, 5); k.log((.075, .012, -.05), (.058, .006, .98), .0175, .0150, OLD[0], end=OLD[3], n=9, bend=.008); tied(k, .012, .0, .066, .01, .70, .017, ('#8d857a', '#9a9287', '#80786d'), None, .09, 4)
    # цветок: пять вогнутых лепестков, снаружи розовее, тычинки, рядом три бутона и листья розеткой. Смотрит от ствола
    Q = tips[2]; ax = nrm(np.array([.75, .42, .45])); c = Q[-1] + ax * .030 + [0, 0, .016]; u = nrm(np.cross(ax, (0, 0, 1.))); w = np.cross(u, ax); r = np.random.default_rng(7); WH, PK, RS = (np.array(lin(q)) for q in ('#fbf1e6', '#efb3ac', '#cf6673')); k.rope([Q[-1], Q[-1] + ax * .014 + [0, 0, .010], c], .0022, '#7f9a48')
    def bloom(o, ax, size, open_, pink):
        u = nrm(np.cross(ax, (0, 0, 1.))); w = np.cross(u, ax); turn = r.uniform(0, 1.2)
        for i in range(5):
            a = turn + i * TAU / 5 + r.normal(0, .06); d = u * math.cos(a) + w * math.sin(a); e = np.cross(ax, d); lift = open_ + r.normal(0, .06); curl = r.uniform(.5, 1.2); wide = r.uniform(.88, 1.10); U, V = np.linspace(0, 1, 9), np.linspace(-1, 1, 9); P = np.empty((9, 9, 3)); K = np.empty((9, 9, 3))
            for m, x in enumerate(U):
                half = .40 * wide * math.sin(math.pi * min(.999, .05 + .80 * x)) ** 1.15
                for n, y in enumerate(V): out = (.08 + .94 * x) * (1 - .10 * x * x * y * y); g_ = lift * (.35 + .65 * x); P[m, n] = o + d * size * out * math.cos(g_) + e * size * half * y + ax * size * (out * math.sin(g_) + .30 * y * y * x - .16 * curl * x ** 3 + .020 * i); q = min(1, pink * (.10 + .85 * x * x * (.30 + .70 * y * y) + .20 * y * y)); K[m, n] = WH + (PK - WH) * q; K[m, n] += (RS - K[m, n]) * .28 * pink * y * y * x
            k.grid(P, FLAT, col=K.reshape(-1, 3), smooth=True)
            for y in (-.45, .05, .5): p0, p1 = P[3, int((y + 1) * 4)], P[7, int((y + 1) * 4)]; k.stroke((p0 + p1) / 2 + ax * .0009, p1 - p0, ax, K[5, int((y + 1) * 4)] * 1.02, size * .22, size * .050, 0, .15)
        for i in range(13): a = r.uniform(0, TAU); d = nrm(ax * .9 + (u * math.cos(a) + w * math.sin(a)) * r.uniform(.25, .6)); L = size * r.uniform(.28, .44); k.rope([o + ax * size * .03, o + d * L], size * .013, '#d8d3b4', 4); k.lump(o + d * L, (size * .036,) * 3, ('#c99a35', '#b98a2c'), None, .05, (5, 6), size * .04, size * .025, 1.6)
    bloom(c, ax, .040, .50, .80)
    for d, z in (((-.55, .75, .55), .046), ((.45, -.80, .40), .050), ((-.15, .0, 1.), .044)): d = nrm(np.array(d)); p = Q[-1] + d * z; k.rope([Q[-1], Q[-1] + d * z * .5 + [0, 0, -.003], p], .0018, '#7f9a48'); k.lump(p, (.0090, .0090, .0115), ('#b9606f', '#c87682', '#d9a0a4'), None, .05, (8, 10), .009, .0045, 2.4); k.lump(p - d * .008, (.0058,) * 3, ('#7f9a48',), None, .05, (5, 7), .006, .004, 1.6)
    for i in range(6): a = i * 1.05 + .3; k.leaf(Q[-1], u * math.cos(a) + w * math.sin(a) - ax * .10 + [0, 0, .12], ax, .046 + .010 * (i % 3), .0135, ('#8fa95a', '#9db866', '#7f9a48')[i % 3], .10)
    a = np.linspace(0, TAU, 21); R = np.array([[(q * math.cos(t), q * math.sin(t), z) for t in a] for q, z in ((.0, .03), (.14, .025), (.26, -.02))]); R[:, -1] = R[:, 0]; k.grid(R, FLAT, col=k.under(TILTH, .85), smooth=True); k.brush(R, ('#4c4035', '#574a3d', '#43382f'), .04, .013, 2., 1, .25, out=1, loop=True); k.touch(0, 0, .035, .07, dark=.9); return k


@thing
def prutiki():
    """четыре прутика издалека: колышек, хлыст и тряпка, больше отсюда не видно"""
    k = Live(153, .16, .030, 1.0); g = k.g; T = (('#a89b86',), ('#9a5a4c',), ('#8f97a4',), ('#b3a794',))
    for i, (x, y) in enumerate(((-1.7, -1.6), (1.6, -1.8), (-1.5, 1.7), (1.8, 1.5))):
        x, y = x + g.normal(0, .18), y + g.normal(0, .18); H = g.uniform(1.35, 1.7); b = g.uniform(0, TAU); top = np.array([x + .10 * math.cos(b), y + .10 * math.sin(b), H]); k.log((x + .06, y, -.5), (x + .05, y, .95), .021, .018, OLD[i], n=6); Kit.rope(k, [(x, y, -.4), (x, y, H * .5), top], .013, '#5f473a', 5)
        for j in range(4): t = .5 + .13 * j; a = b + j * 2.4; p = np.array([x, y, H * t]); Kit.rope(k, [p, p + [.16 * math.cos(a), .16 * math.sin(a), .20]], .007, '#6b5142', 4)
        for j in range(6): a = g.uniform(0, TAU); k.stroke(top + [g.normal(0, .12), g.normal(0, .12), g.uniform(-.6, .04)], (math.cos(a), math.sin(a), .6), (math.cos(a + 1.5), math.sin(a + 1.5), .5), '#87a04c', .035, .018, 0, .5)
        Kit.blob(k, (x + .02, y, .64), (.050, .034, .040), T[i][0], (6, 8), wob=.1); Kit.plain(k, (x + .03, y - .035, .56), (.030, .008, .17), T[i][0], (.15, .1, 0)); k.touch(x, y, .02, .17, dark=.75); Kit.blob(k, (x, y, -.02), (.25, .24, .075), TILTH[i % 3], (5, 11), wob=.12)
    return k


@thing
def cherenki():
    """охапка черенков из барского сада: связаны мочалом, концы срезаны наискось"""
    k = Live(154, .07, .0085, 1.6); g = k.g
    for i in range(34): a = g.uniform(0, TAU); r = .085 * math.sqrt(g.uniform(0, 1)); L = g.uniform(.95, 1.25); s = 1 + g.uniform(.3, 1.5); y, z = r * math.cos(a), .085 + r * math.sin(a); P = ruka.curve([(-.55, y * 1.1, z), (0, y * .7, z), (L * .6, y * s * 1.2, z + .05 + g.uniform(-.03, .06)), (L, y * s * 2.2 + g.normal(0, .03), max(.012, z + .06 + g.normal(0, .07)))], 9); k.pipe(P, np.linspace(.0085, .0032, 9), ('#6a4e40', '#5d4437', '#775a4a'), n=7, L=.06, W=.006, cover=1.3); k.disc(P[0], (-1., g.normal(0, .3), .5), .0088, '#c2ab82', rings=False, n=7)
    for x in (-.16, -.13, -.10): k.trail([(x, .078 * math.cos(t), .085 + .078 * math.sin(t)) for t in np.linspace(0, TAU, 17)], [(0, math.cos(t), math.sin(t)) for t in np.linspace(0, TAU, 17)], ('#a3916c', '#b09e78'), .026, .008, 0, lay=.010)
    k.touch(.1, 0, .012, .75, .19, dark=.85); return k


@thing
def pen():
    """свежий пень старой яблони: светлый срез, щепа, рядом чурбак и сучья"""
    k = Live(155, .10, .019, 1.4); g = k.g; k.pipe([(0, 0, -.12), (0, 0, .02), (.01, 0, .17), (.02, .01, .36)], [.34, .27, .215, .20], BARK, n=16, **k.how); k.slab((.02, .01, .362), (.10, -.06, 1.), .196, ('#b89666', '#c4a272', '#aa8859'), None, .05, 16, 4, L=.055, W=.016, cover=2.2, paint=lambda u, v, c: c * (.84 + .22 * u)[:, None]); k.touch(0, 0, .015, .40, dark=.9)
    k.litter(.1, -.1, .85, 60, ('#c4a272', '#b08d5e', '#d0b184'), .075, .028); k.log((.62, -.42, .11), (1.15, -.10, .11), .105, .10, BARK, n=12); k.touch(.88, -.26, .012, .36, .14, .54, dark=.85)
    for i in range(7): a = .5 + g.uniform(-.35, .35); x, y = g.uniform(-1.1, -.3), g.uniform(-.1, .75); L = g.uniform(.9, 1.7); d = np.array([math.cos(a), math.sin(a), 0]); p = np.array([x, y, .03 + .035 * i]); k.pipe(ruka.curve([p - d * L / 2, p + [0, 0, .03], p + d * L / 2 + [0, 0, g.uniform(.0, .10)]], 7), np.linspace(.030, .009, 7), BARK, n=7, **k.how); [Kit.rope(k, [p + d * L * t, p + d * L * (t + .16) + [.16 * s * -d[1], .16 * s * d[0], g.uniform(.0, .14)]], .006, '#4f3d32', 4) for t in (.05, .2, .33) for s in (-1, 1)]
    k.touch(-.6, .35, .012, .85, .45, .5, dark=.7); return k


def bricks(k, rows, cols, size=(.268, .132, .070), gap=.055, L=.05, W=.0125, tones=RAW, skip=(), wild=.045, M=None):
    """кирпичи рядами плашмя, вразнобой. Возвращает место каждого"""
    out = {}
    for i in range(rows):
        for j in range(cols):
            if (i, j) in skip: continue
            x = (j - (cols - 1) / 2) * (size[0] + gap) + (i % 2) * .09 + k.g.normal(0, wild * .35); y = (i - (rows - 1) / 2) * (size[1] + gap * .8) + k.g.normal(0, wild * .2); m = at(x, y, size[2] / 2 + .006, 0, 0, k.g.normal(0, wild)); m = m if M is None else M @ m; k.bar((0, 0, 0), np.array(size) * k.g.uniform(.975, 1.02, 3), k.near(tones), m, .005, 9., 20, L=L, W=W, cover=1.9, dark=.84); k.touch(0, 0, -size[2] / 2 - .002, size[0] * .58, size[1] * .66, dark=.75, M=m); out[i, j] = m
    return out


@thing
def syrec_lapa():
    """сырец сохнет рядами на песке, по одному кирпичу прошлась гусыня"""
    k = Live(156, .05, .0125, 1.9); g = k.g; x = np.linspace(-1.35, 1.35, 15); y = np.linspace(-.72, .74, 9); X, Y = np.meshgrid(x, y, indexing='ij'); e = np.minimum(1.35 - np.abs(X), .73 - np.abs(Y)); Z = np.where(e < .02, -.24, np.where(e < .14, -.03, .004)) + .004 * ruka.noise(np.stack([X * 4, Y * 4, 0 * X], -1).reshape(-1, 3), 3).reshape(X.shape); P = np.stack([X + .05 * np.sin(Y * 5), Y + .05 * np.sin(X * 4), Z], -1); SAND = ('#7f6a50', '#8a755a', '#745f47'); k.grid(P, FLAT, col=k.under(SAND, .85), smooth=True); k.brush(P, SAND, .11, .026, 1.8, 0, .35, out=1)
    B = bricks(k, 6, 7, L=.034, W=.0145, skip={(5, 6), (0, 6), (5, 0)}); M = B[1, 3]; top = .035
    # след: три пальца, перепонка между ними вдавлена мельче, сзади точка
    H = M @ at(-.045, -.004, top + .0015, 0, 0, .16); toes = [(.0, .098), (.50, .084), (-.50, .084)]; web = [(-.014, 0), (.068 * math.cos(-.50), .068 * math.sin(-.50)), (.058, -.014), (.080, 0), (.058, .014), (.068 * math.cos(.50), .068 * math.sin(.50))]; k.patch(web, ('#5f4a39', '#69533f'), H, .0035, .02, .0062, 2.4, 0, fill=False)
    for a, L in toes: q = np.array([(L * t * math.cos(a), L * t * math.sin(a), .006) for t in np.linspace(-.12, 1, 7)]); k.trail(ruka.put(q, H), np.tile(H[:3, 2], (7, 1)), ('#3a2c22',), .020, .0082, 0, 0, .05, .004); k.stroke(ruka.put(q[-1], H), H[:3, :3] @ (math.cos(a), math.sin(a), 0), H[:3, 2], '#2e231b', .012, .0046, 0, .05)
    for a, L in toes: q = np.array([(L * t * math.cos(a) + .0090 * math.sin(a) * -1, L * t * math.sin(a) + .0092, .006) for t in np.linspace(.1, .95, 6)]); k.trail(ruka.put(q, H), np.tile(H[:3, 2], (6, 1)), ('#ac9274',), .018, .0018, 0, 0, .05, .006)      # край, поднятый лапой, ловит свет
    # рогожа, которой их укрывают от дождя, откинута
    t = np.linspace(0, 1, 13); v = np.linspace(-.62, .62, 9); C = np.array([[(-1.02 - .55 * a + .02 * math.sin(b * 9), b * (1 + .05 * math.sin(a * 5)) + .05, .018 + .12 * math.sin(min(a * 2.3, 1) * math.pi) * (1 + .3 * math.sin(b * 7)) + .01 * math.sin(a * 22)) for b in v] for a in t]); MAT_ = ('#8f7d58', '#9c8a63', '#81704e'); k.grid(C, FLAT, col=k.under(MAT_, .8), smooth=True); k.brush(C, MAT_, .06, .016, 2.2, 1, .06, out=1); k.brush(C, MAT_, .06, .016, 1.2, 1, .06, out=-1); k.touch(-1.25, .05, .01, .42, .75, dark=.7)
    k.litter(0, 0, 1.5, 60, ('#a08c60', '#8f7c54', '#b09c70'), .10, .009); return k


@thing
def pech_kirpich():
    """напольная печь: толстые стены из битого кирпича и глины, два устья, над ними навес на столбах. Внутри темно, жар рисует страница. Устья в сторону минус y"""
    k = Live(157, .20, .042, 1.15); g = k.g; HX, HY, H = 3.1, 2.3, 2.55; OLDB = ('#7a4a3a', '#875544', '#6c4133', '#8f6350', '#5d392d'); CLAYW = ('#7b5b47', '#866652', '#6e503e')
    def wall(ax, s, keep=None):      # стена из кирпича: каждый кирпич одним мазком, книзу шире
        L = HX if ax == 'y' else HY; n = 27; u = np.linspace(-L, L, n); z = np.linspace(-.35, H, 9); b = lambda zz: .34 * (1 - np.clip(zz, 0, H) / H) ** 1.2
        P = np.array([[((a * (1 + b(q) / L)), s * ((HY if ax == 'y' else HX) + b(q)), q) if ax == 'y' else (s * (HX + b(q)), a * (1 + b(q) / L), q) for q in z] for a in u]); P += ruka.noise(P, 5, 1.2)[..., None] * .03
        if keep is None: k.grid(P, FLAT, col=k.under(('#5a4539', '#64503f'), .85), smooth=True)
        else:
            for i in range(n - 1):
                for j in range(8):
                    if keep((u[i] + u[i + 1]) / 2, (z[j] + z[j + 1]) / 2): k.add([P[i, j], P[i + 1, j], P[i + 1, j + 1], P[i, j + 1]], [[0, 1, 2, 3]], FLAT, col=k.under(('#5a4539', '#64503f'), .85))
        N = np.array((0, s, .13) if ax == 'y' else (s, 0, .13), float); r = 0
        for zz in np.arange(.06, H - .02, .118):
            r += 1
            for a in np.arange(-L + (r % 2) * .16, L, .315):
                if keep and not keep(a, zz): continue
                if g.random() < .06: continue
                q = [a * (1 + b(zz) / L) + g.normal(0, .012), s * ((HY if ax == 'y' else HX) + b(zz)), zz + g.normal(0, .008)]; q = q if ax == 'y' else [q[1], q[0], q[2]]; q = np.array(q) + ruka.noise(np.array([q]), 5, 1.2)[0] * .03; sm = .55 if (keep and zz > .8 and min(abs(a - m) for m in (-1.25, 1.25)) < .42 and zz < 1.9) else 1.; k.stroke(q + N * .020, (1, 0, 0) if ax == 'y' else (0, 1, 0), N, np.array(lin(OLDB[g.integers(5)])) * g.uniform(.88, 1.1) * sm, .142, .049, 0, .08)
    arch = lambda a, zz: all(not (abs(a - m) < .40 and (zz < .62 or (zz - .62) ** 2 + (a - m) ** 2 < .16)) for m in (-1.25, 1.25)); wall('y', -1, arch); wall('y', 1); wall('x', -1); wall('x', 1)
    for m in (-1.25, 1.25):      # устье: свод, внутри копоть и под
        t = np.linspace(0, math.pi, 13); prof = [(m - .40, -.05), *[(m - .40 * math.cos(q), .62 + .40 * math.sin(q)) for q in t], (m + .40, -.05)]; IN = np.array([[(x, yy, z) for x, z in prof] for yy in (-HY - .30, -HY + .5, -HY + 1.5)]); k.grid(IN, FLAT, col='#2a1d18', smooth=True); k.add([(m - .42, -HY + 1.5, -.05), (m + .42, -HY + 1.5, -.05), (m + .42, -HY + 1.5, 1.1), (m - .42, -HY + 1.5, 1.1)], [[0, 1, 2, 3]], FLAT, col='#3d2119'); k.add([(m - .40, -HY - .35, .03), (m + .40, -HY - .35, .03), (m + .40, -HY + 1.5, .03), (m - .40, -HY + 1.5, .03)], [[0, 1, 2, 3]], FLAT, col='#33241d')
        for q in np.linspace(.08, math.pi - .08, 11): d = np.array([-math.cos(q), 0, math.sin(q)]); yy = -HY - .34 * (1 - (.62 + .47 * math.sin(q)) / H) ** 1.2 - .045; k.stroke(np.array([m, yy, .62]) + d * .485, d, (0, -1., .13), OLDB[g.integers(4)], .085, .050, 0, .08)
        k.touch(m, -HY - .55, .02, .60, .34, dark=.75); clods(k, 7, (m - .55, m + .55), (-HY - .95, -HY - .45), (.03, .07), 0, ('#4a4440', '#575049', '#3a3532'))
    top = np.array([[(x, y, H + .10 * (1 - max(abs(x) / HX, abs(y) / HY) ** 4) + .03 * math.sin(x * 3 + y * 2)) for y in np.linspace(-HY, HY, 9)] for x in np.linspace(-HX, HX, 11)]); k.grid(top, FLAT, col=k.under(CLAYW, .8), smooth=True); k.brush(top, CLAYW, .20, .05, 1.2, 0, .5, out=1)
    # навес: столбы, прогоны, тёс внахлёст. Опирается на землю, а не на печь
    zt = lambda y: 4.35 - .16 * (y + 3.9)
    for x in (-3.9, 0, 3.9):
        for y in (-3.9, 3.0): k.log((x, y, -.5), (x + g.normal(0, .03), y, zt(y)), .105, .09, ('#4e4238', '#5a4c40', '#443930'), n=9, bend=.03); k.touch(x, y, .02, .20, dark=.85)
    for y in (-3.9, 3.0): k.log((-4.4, y, zt(y) + .06), (4.4, y, zt(y) + .06), .085, .08, OLD, n=9, bend=.03)
    for x in np.arange(-4.4, 4.5, .27): k.board((x, -.45, zt(-.45) + .20 + .03 * (int(round(x / .27)) % 2)), (.29, 8.0 + g.uniform(-.25, .25), .035), ('#6a5d4e', '#776856', '#5d5144', '#83735f')[g.integers(4)], (-.159, 0, g.normal(0, .008)))
    # дрова у стены и сырец в клетках по другую сторону
    for i in range(3):
        for j in range(9 - i): y = -1.9 + j * .34 + i * .17; k.log((3.75, y, .16 + i * .27), (4.75, y + g.normal(0, .02), .16 + i * .27), .145, .135, BARK, n=8)
    k.touch(4.25, -.5, .02, .7, 1.7, dark=.8); k.touch(0, -HY - .3, .02, 3.4, .40, dark=.8); k.touch(0, HY + .3, .02, 3.4, .40, dark=.8); [k.touch(s * (HX + .32), 0, .02, .4, 2.4, dark=.8) for s in (-1, 1)]; return k


@thing
def kletka():
    """сырец сложен клеткой, чтобы продувало: через щели видно насквозь"""
    k = Live(158, .11, .026, 1.1); g = k.g; n = 0
    for i in range(9):
        for j in range(7):
            if i > 6 and j > 4 - (i - 7): continue
            x = (j - 3) * .30; m = at(x, 0, .075 + i * .135, 0, 0, math.pi / 2 + (.32 if i % 2 else -.32) + g.normal(0, .03)); Kit.plain(k, (0, 0, 0), (.27, .13, .125), k.near(RAW)[1], M=m); k.stroke(ruka.put(np.array([0, -.067, 0.]), m), m[:3, 0], -m[:3, 1], k.near(RAW)[2], .125, .055, 0, .08); k.stroke(ruka.put(np.array([-.137, 0, 0.]), m), (0, 0, 1.), -m[:3, 0], k.near(RAW)[1], .058, .055, 0, .08)
    k.touch(0, 0, .015, 1.15, .28, dark=.85); return k


@thing
def kirpichi():
    """обожжённый кирпич: стопка, сверху битый"""
    k = Live(159, .08, .019, 1.5); g = k.g
    for i in range(5):
        for j in range(4):
            for q in range(2):
                if i == 4 and (j > 1 or q): continue
                x, y = ((j - 1.5) * .272, (q - .5) * .138 * 2) if i % 2 else ((j - 1.5) * .272, (q - .5) * .138 * 2); k.bar((x + g.normal(0, .010), y + g.normal(0, .010), .036 + i * .073), (.262, .262 if False else .130 * 2, .068), k.near(FIRED), at(0, 0, 0), .006, 10., 16, L=.07, W=.018, cover=1.5, dark=.8)
    for x, y, a in ((.72, .10, .4), (.66, -.24, 1.5), (-.70, -.20, 2.2)): k.bar((0, 0, 0), (.17, .13, .068), k.near(FIRED), at(x, y, .036, 0, 0, a), .010, 7., 16, L=.05, W=.017, cover=1.7, dark=.8); k.touch(x, y, .01, .13, .10, dark=.8)
    k.touch(0, 0, .012, .66, .36, dark=.9); k.litter(.1, 0, 1.0, 30, ('#8c4334', '#74372d'), .035, .018); return k


@thing
def stena_krasnaya():
    """первая красная стена: угол будущего дома, окно с перемычкой, верх ступенями ещё не выложен, рядом козлы с доской. Лицом в сторону минус y"""
    k = Live(160, .12, .030, 1.2); g = k.g; L, D, H = 5.6, 2.6, 2.75; MORT = ('#6f4d40', '#775548', '#684638'); hole = lambda x, z: abs(x - .75) < .55 and .85 < z < 2.15
    top = lambda x: H - (0 if x < .3 else .15 * math.ceil((x - .3) / .55)); step = .082
    def face(o, u, n, wide, high, gap=lambda a, z: False):
        o, u, n = (np.asarray(q, float) for q in (o, u, n)); W_ = np.linspace(0, wide, int(wide / .14) + 1)
        for a, b in zip(W_[:-1], W_[1:]):
            m = (a + b) / 2; seg = [(0, high(m))]
            if any(gap(m, z) for z in (1.2, 1.5)): seg = [(0, .85), (2.15, high(m))]
            for z0, z1 in seg:
                if z1 > z0: k.add([o + u * a + [0, 0, z0 - (.3 if z0 == 0 else 0)], o + u * b + [0, 0, z0 - (.3 if z0 == 0 else 0)], o + u * b + [0, 0, z1], o + u * a + [0, 0, z1]], [[0, 1, 2, 3]], FLAT, col=k.under(MORT, .72))
        r = 0
        for z in np.arange(step / 2, H, step):
            r += 1; a = (r % 2) * .07
            while a < wide - .02:
                w = .265 if r % 6 else .128; w = min(w, wide - a); m = a + w / 2
                if z < high(m) - .01 and not gap(m, z): pt = o + u * m + [0, 0, z]; q = float(ruka.noise(pt[None] * 1.1, 3)[0]); k.stroke(pt + [0, 0, g.normal(0, .003)] + n * .012, u + [0, 0, g.normal(0, .012)], n, np.array(lin(FIRED[int(g.choice(5, p=(.30, .28, .20, .12, .10)))])) * (.93 + .13 * q) * g.uniform(.95, 1.05), w / 2 - .002, step / 2 - .003, 0, .10)
                a += w
    face((-L / 2, -D / 2, 0), (1, 0, 0), (0, -1, 0), L, lambda a: top(a - L / 2), lambda a, z: hole(a - L / 2, z)); face((-L / 2, D / 2, 0), (0, -1, 0), (-1, 0, 0), D, lambda a: H - .15 * math.floor(max(0, (1.2 - a)) / .30)); T_ = .40
    face((L / 2, -D / 2 + T_, 0), (-1, 0, 0), (0, 1, 0), L - T_, lambda a: top(L / 2 - a), lambda a, z: hole(L / 2 - a, z)); face((L / 2, -D / 2, 0), (0, 1, 0), (1, 0, 0), T_, lambda a: top(L / 2)); face((-L / 2 + T_, -D / 2 + T_, 0), (0, 1, 0), (1, 0, 0), D - T_, lambda a: H - .15 * math.floor(max(0, (1.2 - (D - T_ - a))) / .30))
    for x in np.arange(-L / 2, L / 2, .14): z = top(x + .07); k.board((x + .07, -D / 2 + T_ / 2, z - .02), (.135, T_, .04), FIRED[int(g.integers(5))])      # верх кладки
    for i in range(int(D / .14)): y = D / 2 - .07 - i * .14; z = H - .15 * math.floor(max(0, (1.2 - (D / 2 - y))) / .30); k.board((-L / 2 + T_ / 2, y, z - .02), (T_, .135, .04), FIRED[int(g.integers(5))])
    for s in (-1, 1): k.add([(.75 + s * .55, -D / 2, .85), (.75 + s * .55, -D / 2 + T_, .85), (.75 + s * .55, -D / 2 + T_, 2.15), (.75 + s * .55, -D / 2, 2.15)], [[0, 1, 2, 3]], FLAT, col=k.under(FIRED, .55))
    for i, a in enumerate(np.linspace(-.52, .52, 11)): k.stroke((.75 + a * 1.12, -D / 2 - .020, 2.235 + .035 * math.cos(a * 2.4)), (a * .35, 0, 1.), (0, -1., 0), FIRED[(i * 2 + 1) % 5], .125, .048, 0, .06)      # перемычка кирпичом на ребро
    k.board((.75, -D / 2 + .15, .83), (1.2, .44, .06), NEW[1]); [k.log((x, -D / 2 - .85, -.3), (x, -D / 2 - .85, 1.55), .05, .045, OLD, n=9) for x in (-2.4, .1)]; [k.log((x, -D / 2 - .95, 1.30), (x, -D / 2 - .02, 1.30), .042, .04, OLD, n=8) for x in (-2.4, .1)]; [k.board((-1.15, -D / 2 - .72 + .24 * i, 1.365), (3.3, .22, .045), NEW, (0, 0, g.normal(0, .01))) for i in range(3)]
    k.lump((-2.1, -D / 2 - .5, 1.43), (.16, .13, .05), MORT, None, .12, (6, 11), .06, .02, 1.8); [k.bar((x, -D / 2 - .45, 1.425), (.262, .13, .068), k.near(FIRED), at(0, 0, 0, 0, 0, 0), .006, 9., 14, L=.07, W=.019, cover=1.5) for x in (-.55, -.24)]; k.touch(0, -D / 2 - .1, .02, L / 2 + .1, .30, dark=.85); k.touch(-L / 2 - .08, 0, .02, .26, D / 2, dark=.8); [k.touch(x, -D / 2 - .85, .02, .13, dark=.85) for x in (-2.4, .1)]; k.litter(-.6, -1.9, 1.5, 46, ('#8c4334', '#74372d', '#8e7f6e'), .05, .024); return k


@thing
def gnezda():
    """грачиное гнездо: тёмный ком прутьев в развилке"""
    k = Live(161, .20, .016, 1.); g = k.g; k.lump((0, 0, .02), (.27, .25, .17), ('#3f342d', '#4a3d34', '#352b25'), None, .16, (8, 13), .10, .022, 1.5); n = 70; a = g.uniform(0, TAU, n)
    for i in range(n): r = g.uniform(.15, .27); p = np.array([r * math.cos(a[i]), r * math.sin(a[i]), g.uniform(-.13, .17)]); k.stroke(p * 1.05, (-math.sin(a[i]) + g.normal(0, .5), math.cos(a[i]) + g.normal(0, .5), g.normal(0, .5)), (math.cos(a[i]), math.sin(a[i]), .3), ('#54453a', '#6a584a', '#3a302a')[g.integers(3)], .16, .008, 0, .5)
    return k


@thing
def treshchina():
    """трещина по стене церкви: побелка вдоль неё осыпалась до кирпича. Стена в сторону минус x, ноль у земли"""
    k = Live(162, .07, .015, 1.8); g = k.g; M = np.array([[0, 0, 1., .0], [1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 0, 1]]); q = np.array([(-.10, 0), (.12, .55), (-.05, 1.0), (.22, 1.55), (.10, 2.05), (.42, 2.7), (.35, 3.2), (.70, 3.9), (.66, 4.5)]); r = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]; t = np.linspace(0, r[-1], 70); C = np.stack([np.interp(t, r, q[:, 0]), np.interp(t, r, q[:, 1])], 1) + g.normal(0, .012, (70, 2))
    for a, b, w, h in ((.02, 1.25, .30, .34), (.24, 2.85, .24, .30), (.60, 4.05, .16, .22)): e = np.linspace(0, TAU, 15)[:-1]; R = 1 + .28 * np.sin(3 * e + a * 9) + .16 * np.sin(5 * e + b); k.patch(np.c_[a + w * R * np.cos(e), b + h * R * np.sin(e)], ('#7f5344', '#8a5d4c', '#734a3d'), M, .010, .10, .026, 1.9, 0., edge=('#8f8778',))
    k.trail(np.c_[np.full(70, .016), C], np.tile([1., 0, 0], (70, 1)), ('#231d1a',), .05, .017, 0, lay=.012)
    for i in (12, 27, 41, 55): s = 1 if i % 2 else -1; e = np.array([C[i], C[i] + [s * .16, .13], C[i] + [s * .24, .34]]); k.trail(np.c_[np.full(3, .016), e], np.tile([1., 0, 0], (3, 1)), ('#2d2622',), .04, .008, 0, lay=.010)
    k.litter(.45, 0, .55, 34, ('#b5ab9b', '#a59a89', '#8a5d4c'), .07, .035); return k


# ---------------------------------------------------------------- 1886 год: жребий и возы тех, кому земли не досталось
@thing
def shapka_zhrebiy():
    """жребий: баранья шапка вверх дном на колоде, в ней лучинки с зарубками, на одной красная метка; три пустых лежат рядом"""
    k = Live(181, .06, .013, 1.9); g = k.g; H = .50; FUR = ('#b9a78b', '#a8957a', '#c9b99d', '#93816a'); CL = ('#4b4038', '#57493f', '#3f362f'); LU = ('#cdb187', '#bfa277', '#d9c096')
    k.pipe([(0, 0, -.10), (0, 0, .06), (.01, 0, .28), (.012, .006, H)], [.31, .275, .262, .258], BARK, n=18, kind=WOOD, L=.11, W=.022, cover=1.5); k.slab((.012, .006, H + .002), (.02, -.03, 1.), .254, ('#a5845b', '#b39367', '#96774f'), None, .03, 18, 5, L=.05, W=.014, cover=2.4, paint=lambda u, v, c: c * (.82 + .22 * u)[:, None]); k.touch(0, 0, .015, .44, dark=.9)
    k.litter(.05, 0, .75, 46, ('#c4a272', '#b08d5e', '#8f7a56'), .07, .020)
    # шапка: тулья суконная, отворот овчинный. Мех короткими мазками во все стороны, поэтому край у неё не круглый
    c = np.array([-.015, .02, H]); M = at(*c, .05, -.06, .4); k.pot([(.001, .004), (.070, .004), (.098, .022), (.112, .060), (.118, .110), (.116, .140)], CL, M, 22, .05, .02, .05, .012, 2.3); k.pot([(.001, .050), (.070, .052), (.094, .080), (.104, .140)], ('#2a2320', '#332a25'), M, 20, .03, .0, .05, .013, 1.8)
    t = np.linspace(0, TAU, 29); R = np.array([[((.126 + .034 * math.cos(a)) * (1 + .035 * math.sin(3 * q + 1) + .02 * math.sin(7 * q)) * math.cos(q), (.126 + .034 * math.cos(a)) * (1 + .035 * math.sin(3 * q + 1) + .02 * math.sin(7 * q)) * math.sin(q), .128 + .040 * math.sin(a) + .008 * math.sin(4 * q)) for q in t] for a in np.linspace(-2.6, 2.6, 9)]); R[:, -1] = R[:, 0]; W = ruka.put(R, M); k.grid(W, FLAT, col=k.under(FUR, .72), smooth=True)
    for _ in range(620):
        a, q = g.uniform(-2.5, 2.5), g.uniform(0, TAU); r = .126 + .037 * math.cos(a); f = 1 + .035 * math.sin(3 * q + 1) + .02 * math.sin(7 * q); n = np.array([math.cos(a) * math.cos(q), math.cos(a) * math.sin(q), math.sin(a)]); p = np.array([r * f * math.cos(q), r * f * math.sin(q), .128 + .043 * math.sin(a) + .008 * math.sin(4 * q)]); d = nrm(np.cross(n, g.normal(0, 1, 3)) + n * .55); k.stroke(ruka.put(p, M), M[:3, :3] @ d, M[:3, :3] @ n, FUR[g.integers(4)], g.uniform(.010, .019), .0048, 0, .35)
    k.touch(-.015, .02, H + .008, .150, dark=.85)
    # лучинки: плоские, с зарубками ножом; торчат кто как
    def lot(p, d, L, notch, red=False):
        d = nrm(np.asarray(d, float)); u = nrm(np.cross(d, (.2, .9, .3))); n = np.cross(d, u); m = np.eye(4); m[:3, 0], m[:3, 1], m[:3, 2], m[:3, 3] = d, u, n, np.asarray(p, float) + d * L / 2; k.bar((0, 0, 0), (L, .017, .0055), LU, m, .0012, 6., 10, kind=WOOD, L=.03, W=.006, cover=2.2)
        for i in range(notch):
            for o in (-1, 1): k.stroke(ruka.put((L * (.36 - .11 * i), 0, o * .0034), m), u, n * o, '#4a3524', .0085, .0022, 0, .05)
        if red:
            for o in (-1, 1): k.stroke(ruka.put((L * .33, 0, o * .0036), m), d, n * o, '#a23a2c', .016, .0070, 0, .05)
    for i, (a, r, tilt, L, m) in enumerate(((.2, .050, .50, .135, 3), (1.1, .062, .62, .120, 1), (1.9, .040, .30, .150, 2), (2.7, .066, .70, .125, 4), (3.5, .046, .42, .140, 1), (4.2, .064, .66, .118, 2), (5.0, .030, .22, .155, 3), (5.7, .060, .58, .130, 2), (.7, .018, .12, .160, 1))): d = np.array([math.cos(a) * math.sin(tilt), math.sin(a) * math.sin(tilt), math.cos(tilt)]); lot(ruka.put((r * math.cos(a), r * math.sin(a), .066), M), d, L, m, i == 6)
    for x, y, a in ((.165, -.085, .5), (.200, -.030, 1.1), (.120, -.165, -.3)): lot((x, y, H + .012), (math.cos(a), math.sin(a), .0), .115, 0); k.touch(x + .055 * math.cos(a), y + .055 * math.sin(a), H + .007, .066, .016, a, dark=.6)
    return k


def bundle(k, c, r, cols, seed=0):
    """узел: холст со скарбом, завязан сверху на два угла"""
    g = np.random.default_rng(seed); c = np.asarray(c, float); r = np.broadcast_to(np.asarray(r, float), 3); k.lump(c, r, cols, None, .10, (9, 14), **k.how); top = c + [0, 0, r[2] * .96]; k.lump(top + [0, 0, .035], (.055, .05, .045), cols, None, .1, (6, 9), .05, .02, 1.8); a0 = g.uniform(0, TAU)
    for a in (a0, a0 + 2.6): d = np.array([math.cos(a), math.sin(a), 0]); u = np.array([-d[1], d[0], 0]); L = g.uniform(.20, .30); k.cloth([[top + [0, 0, .05] + d * q * L + u * v * .085 * math.sin(math.pi * min(.96, .15 + q * .75)) + [0, 0, .12 * q - .34 * q * q] for v in (-1, 0, 1)] for q in np.linspace(0, 1, 5)], cols)


def voz(seed, load):
    """воз переселенца: телега оглоблями в землю, на ней всё, что было в избе. Видно с десяти метров, поэтому мазок широкий и один слой"""
    k = Live(seed, .16, .030, 1.15); g = k.g; t = Kit(2); t.merge_obozy(obozy.telega()); k.merge(t); Z = .78
    for s in (-1, 1): k.pipe(ruka.curve([(1.0, s * .46, .56), (2.1, s * .50, .30), (3.7, s * .54, .045)], 7), np.linspace(.038, .026, 7), OLD, n=8, kind=WOOD, **k.how)
    n = 90; k.stems(np.c_[g.uniform(-1.3, 1.1, n), g.uniform(-.40, .40, n), np.full(n, Z - .01)], np.c_[g.normal(0, 1, n), g.normal(0, 1, n), g.uniform(.0, .3, n)], np.tile([0, 0, 1.], (n, 1)), .30, .018, HAY); load(k, g, Z); k.touch(0, 0, .015, 1.25, .62, dark=.85)
    for x in (-.86, .86): [k.touch(x, s * .72, .015, .24, .09, dark=.9) for s in (-1, 1)]
    return k


@thing
def voz_skarb():
    """воз с сундуком: сундук, узлы, люлька вверх ногами, скамья"""
    def load(k, g, Z):
        BL = ('#56666b', '#62737a', '#4b595e'); M = at(-.62, 0, Z + .02, 0, 0, .04); k.board((0, 0, .25), (.92, .56, .50), BL, M=M)
        P = [[(x, .30 * math.cos(a), .50 + .13 * math.sin(a)) for x in np.linspace(-.48, .48, 5)] for a in np.linspace(math.pi, 0, 9)]; k.cloth(P, BL, M, along=1)
        for x in (-.30, .30): k.trail(ruka.put([(x, .30 * math.cos(a) * 1.03, .505 + .14 * math.sin(a)) for a in np.linspace(math.pi, 0, 9)], M), [(0, math.cos(a), math.sin(a)) for a in np.linspace(math.pi, 0, 9)], ('#39322d',), .06, .020, 0, lay=.012); [k.board((x, s * .288, .25), (.045, .012, .50), ('#39322d', '#433b35'), M=M) for s in (-1, 1)]
        bundle(k, (.36, -.16, Z + .30), (.32, .27, .28), ('#a49a88', '#b0a693', '#968c7b'), 3); bundle(k, (.62, .22, Z + .22), (.24, .21, .20), ('#86604c', '#92695a', '#785543'), 5); bundle(k, (-.02, .20, Z + .20), (.22, .20, .20), ('#7b8490', '#89929d', '#6d7682'), 9)
        k.board((.05, .02, Z + .72), (1.45, .24, .045), OLD, (.06, -.10, .10)); [k.log((.05 + x, .02 + y, Z + .74), (.05 + x * 1.06, .02 + y * 1.3, Z + 1.10), .024, .020, OLD, n=7) for x in (-.55, .55) for y in (-.08, .08)]
        k.rope(ruka.curve([(-1.05, -.46, Z - .10), (-.6, -.34, Z + .56), (-.55, .0, Z + .68), (-.6, .34, Z + .56), (-1.02, .46, Z - .10)], 15), .016)
        for a, b in (((.98, -.30), (.98, .30)),): k.pipe(ruka.curve([(a[0], a[1], Z + .02), (a[0] + .02, a[1] * 1.1, Z + .30), (a[0], 0, Z + .44), (b[0] + .02, b[1] * 1.1, Z + .30), (b[0], b[1], Z + .02)], 13), .020, OLD, n=8, kind=WOOD, **k.how)
    return voz(182, load)


@thing
def voz_brevna():
    """воз с брёвнами на новую избу: сверху две оконные рамы и узел"""
    def load(k, g, Z):
        for y, z in ((-.30, .13), (-.05, .13), (.20, .13), (-.18, .345), (.09, .345), (-.05, .55)): L = g.uniform(1.75, 2.05); k.log((-L + .35, y + g.normal(0, .02), Z + z), (L - .25, y + g.normal(0, .02), Z + z + g.normal(0, .02)), .120, .108, ('#9a8265', '#8b7459', '#a88f70'), end='#c4a778', n=11)
        for x in (-.8, .75): k.rope(ruka.curve([(x, -.50, Z - .08), (x, -.44, Z + .28), (x, -.05, Z + .70), (x, .36, Z + .34), (x, .48, Z - .08)], 13), .018)
        M = at(-.1, -.05, Z + .70, .05, .03, .1)
        for i in (0, 1):
            N = M @ at(.04 * i, .03 * i, .05 * i, 0, 0, .06 * i); [k.board((0, y, 0), (.86, .07, .045), ('#7f8f92', '#8c9c9f', '#717f82'), M=N) for y in (-.28, .28)]; [k.board((x, 0, 0), (.07, .60, .045), ('#7f8f92', '#8c9c9f', '#717f82'), M=N) for x in (-.40, .40)]; k.board((0, 0, 0), (.035, .56, .030), OLD, M=N); k.board((0, 0, 0), (.80, .035, .030), OLD, M=N)
        bundle(k, (-.92, -.06, Z + .86), (.26, .24, .22), ('#9c8a6c', '#a99779', '#8c7b5f'), 4)
    return voz(183, load)


@thing
def voz_kadki():
    """третий воз: кадки одна в другой, прялка, мешки, ухват и лопата торчат назад"""
    def load(k, g, Z):
        for x, y, r, h in ((-.72, -.12, .27, .50), (-.20, .16, .22, .42)): k.pot([(.001, 0), (r * .86, 0), (r * .94, h * .5), (r, h), (r * .92, h), (r * .82, h * .15), (.001, h * .14)], ('#8a745a', '#967f64', '#7a664e'), at(x, y, Z), 18, .015, .01, .16, .030, 1.2, kind=WOOD); [k.hoop(at(x, y, Z), r * (.87 + .13 * q) + .008, h * q, ('#4b4038', '#574a40'), .07, .018) for q in (.18, .78)]
        for x, y, c in ((.34, -.18, ('#a39780', '#b0a48c', '#93876f')), (.62, .16, ('#978a72', '#a3967e', '#877b65')), (.86, -.20, ('#a39780', '#b0a48c', '#93876f'))): k.lump((x, y, Z + .23), (.20, .19, .27), c, at(0, 0, 0), .07, (9, 13), **k.how); k.lump((x + .02, y, Z + .52), (.07, .06, .06), c, None, .1, (6, 9), .06, .02, 1.6)
        k.log((-.35, -.30, Z + .56), (.75, -.26, Z + .60), .020, .018, OLD, n=7); k.board((.10, .02, Z + .56), (.62, .20, .035), ('#8c5a44', '#99644d', '#7c4e3b'), (0, -.06, .3)); k.board((.36, .10, Z + .86), (.030, .22, .56), ('#8c5a44', '#99644d', '#7c4e3b'), (0, .12, .3)); k.lump((.34, .12, Z + 1.10), (.09, .11, .15), ('#c9bfa8', '#d6ccb6', '#b8ae98'), None, .12, (8, 12), .07, .024, 1.8)
        for y, L in ((-.34, 2.5), (.32, 2.3)): k.log((.5, y, Z + .16), (.5 - L, y * 1.1, Z + .42), .020, .017, OLD, n=7)
        k.rope(ruka.curve([(.30, -.48, Z - .08), (.34, -.40, Z + .40), (.36, 0, Z + .58), (.34, .38, Z + .42), (.30, .48, Z - .08)], 13), .016)
    return voz(184, load)


# ---------------------------------------------------------------- мельница. Её видно крупно с церковного холма, поэтому она собрана как настоящая столбовка, а не коробкой: ряж из брёвен, амбар из тёса на балках, крыша в два слоя, водило с лесенкой
GREY = ('#6f6a62', '#7d776e', '#615c55', '#88817a', '#767064', '#67625a', '#918a7e')      # тёс, двадцать лет под дождём
WARM = ('#8f7a5e', '#9c8566', '#7f6b52')
ROOF_ = ('#6c655b', '#787064', '#5f594f', '#837a6b', '#6a6a55')


@thing
def melnitsa():
    """столбовая мельница без крыльев: крылья отдельной вещью, они крутятся. x вперёд, к крыльям"""
    k = Live(201, .30, .050, 1.0); g = k.g; X, Y, Z0, Z1, ZR = 2.10, 1.90, 2.72, 7.70, 10.35
    old = lambda warm=.16: WARM if g.random() < warm else GREY
    plank = lambda c, size, rot=None, col=None, n=8, m=5, wob=.012, **q: k.bar((0, 0, 0), size, k.near(col or old()), k.where(c, rot, None), wob, 5., n, m, kind=WOOD, **{**k.how, **q})
    # ряж: дюжина венцов срубом, к верху уже; брёвна разной толщины, торчат по-разному. Внутри темно
    for i in range(12):
        t = i / 11; h = 2.45 - 1.05 * t; z = -.75 + i * .295; r = .195 - .025 * t
        for s in (-1, 1):
            o = g.uniform(.22, .52, 2); a = ((-h - o[0], s * h, z), (h + o[1], s * h, z)) if i % 2 == 0 else ((s * h, -h - o[0], z), (s * h, h + o[1], z)); k.log(*a, r * g.uniform(.9, 1.1), r * g.uniform(.82, 1.), ('#6f6455', '#7c7061', '#61574b', '#867967'), end='#8c7a61', n=10)
    Kit.plain(k, (0, 0, .95), (3.0, 3.0, 2.7), '#17130f'); k.log((0, 0, 1.5), (0, 0, 3.4), .34, .32, ('#5d5347', '#675c4f'), n=12)      # столб, на котором она поворачивается
    for x, y, r in ((2.9, -2.5, .34), (-2.8, 2.7, .38), (-2.6, -2.8, .30), (2.8, 2.6, .28), (3.2, .4, .24)): k.lump((x, y, .02), (r, r * .85, r * .62), ('#7b786f', '#8a867c', '#6b6961'), None, .10, (8, 12), .16, .05, 1.4)
    k.touch(0, 0, .03, 3.2, 3.2, dark=.62)
    # балки под полом: концы торчат из-под стен
    for y in (-1.25, 0, 1.25): k.log((-X - .42 - g.uniform(0, .2), y, Z0 - .20), (X + .38 + g.uniform(0, .2), y, Z0 - .20), .17, .16, ('#6b6051', '#776b5b'), end='#93805f', n=10)
    for x in (-1.5, 1.5): k.log((x, -Y - .34 - g.uniform(0, .15), Z0 + .06), (x, Y + .34 + g.uniform(0, .15), Z0 + .06), .15, .14, ('#6b6051', '#776b5b'), end='#93805f', n=10)
    Kit.plain(k, (0, 0, (Z0 + Z1) / 2 + .1), (2 * X - .22, 2 * Y - .22, Z1 - Z0 - .1), '#1a1511')
    # стены: тёсины разной ширины, снизу неровно, одна-две короче, между ними щели
    def wall(length, place, turn, gap=None, high=None):
        a = -length / 2 - .03
        while a < length / 2 - .06:
            w = min(g.uniform(.20, .34), length / 2 + .03 - a); c = a + w / 2; lo = Z0 - .10 - g.uniform(0, .20); hi = (Z1 + .06) if high is None else high(c) - .05; cuts = [(lo, hi)]
            if gap and gap[0] < c < gap[1]: cuts = [(lo, gap[2]), (gap[3], hi)]
            elif g.random() < .10: cuts = [(lo + g.uniform(.5, 1.4), hi)]
            elif g.random() < .16: m = g.uniform(lo + 1.4, hi - 1.2); cuts = [(lo, m - .012), (m + .012, hi)]      # тёсина составная
            for z0, z1 in cuts:
                if z1 - z0 > .12: plank((*place(c, g.uniform(-.012, .02)), (z0 + z1) / 2), (.045, w - g.uniform(.012, .034), z1 - z0), (g.normal(0, .004), g.normal(0, .003), turn))
            a += w
    top = lambda c: ZR - .10 - abs(c) / (Y + .30) * (ZR - Z1 + .05)
    wall(2 * Y, lambda c, o: (X + o, c), 0, None, top); wall(2 * Y, lambda c, o: (-X - o, c), 0, (-.42, .42, Z0 - .02, Z0 + 1.86), top)
    wall(2 * X, lambda c, o: (c, Y + o), math.pi / 2, (.45, 1.0, 5.55, 6.15)); wall(2 * X, lambda c, o: (c, -Y - o), math.pi / 2, (-.95, -.35, 4.7, 5.3))
    for sx in (-1, 1):
        for sy in (-1, 1): plank((sx * (X + .03), sy * (Y + .03), (Z0 + Z1) / 2 - .06), (.17, .17, Z1 - Z0 + .24), None, WARM, 10, 6)      # угловые стойки
    # пояса и раскосы поверх тёса: видно, на чём всё держится
    for z in (Z0 + .02, 5.35, Z1 - .05):
        for s in (-1, 1): plank((s * (X + .07), 0, z + g.normal(0, .02)), (.09, 2 * Y + .30, .17), None, ('#6d6254', '#7a6e5f')); plank((0, s * (Y + .07), z + g.normal(0, .02)), (2 * X + .30, .09, .17), None, ('#6d6254', '#7a6e5f'))
    for s in (-1, 1): plank((-1.05, s * (Y + .075), 4.05), (.10, .07, 3.0), (0, .62 * 1, 0), ('#6d6254', '#7a6e5f')); plank((1.05, s * (Y + .075), 4.05), (.10, .07, 3.0), (0, -.62, 0), ('#6d6254', '#7a6e5f'))
    # заплаты из свежего тёса
    for c, sz, r in (((X + .055, -.95, 4.35), (.04, .74, .24), (.05, 0, 0)), ((X + .055, -.90, 4.62), (.04, .70, .22), (-.03, 0, 0)), ((.2, Y + .06, 3.55), (.86, .04, .23), (0, .04, 0)), ((-1.35, -Y - .06, 6.5), (.70, .04, .25), (0, -.05, 0))): plank(c, sz, r, ('#a68d69', '#b39a75'))
    # окошки: рама и отставшая ставенка
    for x, y, z, s in ((.725, Y + .05, 5.85, 1), (-.65, -Y - .05, 5.0, -1)):
        for dz in (-.33, .33): plank((x, y + s * .03, z + dz), (.74, .07, .09), None, ('#847866', '#918472'))
        for dx in (-.31, .31): plank((x + dx, y + s * .03, z), (.08, .07, .62), None, ('#847866', '#918472'))
        plank((x + .52, y + s * .20, z), (.42, .04, .56), (0, 0, -s * .75), WARM)
    # крыша: два слоя тёса, нижний торчит из-под верхнего, конёк чуть провис
    L = X + .46; run = math.hypot(Y + .52, ZR - Z1 + .52); an = math.atan2(ZR - Z1 + .52, Y + .52)
    for s in (-1, 1):
        for layer in (0, 1):
            a = -L + (.0 if layer == 0 else .10)
            while a < L - .05:
                w = min(g.uniform(.22, .33), L - a); c = a + w / 2; sag = -.13 * (1 - (c / L) ** 2) - .05 * math.sin(c * 2.1 + s); ln = run + .16 + g.uniform(-.10, .12) - .34 * layer; up = .02 + .055 * layer + g.uniform(0, .018)
                if layer and g.random() < .07: ln *= .62
                m = run - ln / 2 if False else ln / 2; y, z = s * (m * math.cos(an)), ZR - m * math.sin(an) + sag; plank((c, y + s * up * math.sin(an), z + up * math.cos(an)), (w - g.uniform(.006, .022), ln, .040), (-s * an + g.normal(0, .006), 0, 0), ROOF_, 8, 5, .014); a += w * (1. if layer == 0 else 1.22)
    for s in (-1, 1): plank((0, s * .13, ZR - .02), (2 * L + .16, .30, .05), (-s * an, 0, 0), ('#847b6d', '#928878'), 8, 8, .02)
    for x in (-L - .02, L + .02):
        for s in (-1, 1): plank((x, s * (Y + .52) / 2, ZR - .05 - (ZR - Z1 + .52) / 2), (.06, run + .12, .20), (-s * an, 0, 0), ('#8b8171', '#978d7c'), 8, 6)      # причелины
    g2 = np.random.default_rng(5); n = 260; q = g2.uniform(0, 1, (n, 3)); sd = np.where(q[:, 2] < .5, -1, 1); m = .25 + q[:, 1] ** .7 * (run - .35); keep = np.sin(q[:, 0] * 23) + np.sin(q[:, 1] * 9 + 2) > .15
    k.dabs.append(np.c_[np.c_[(q[:, 0] * 2 - 1) * (L - .1), sd * (m * math.cos(an) + .10 * math.sin(an)), ZR - m * math.sin(an) + .10 * math.cos(an)], q[:, 2] * 37 % 1, np.zeros(n), sd * math.cos(an), np.full(n, -math.sin(an)), g2.uniform(.06, .15, n), np.zeros(n), sd * math.sin(an), np.full(n, math.cos(an)), g2.uniform(.035, .075, n), k.tone(('#5f6a3a', '#6f7844', '#4f5a36'))[g2.integers(0, 3, n)], np.full((n, 3), (1., 0., .05))][keep])      # мох
    # вал: толстое бревно в железных обручах, над ним навес
    k.log((X - .5, 0, 7.42), (X + 1.02, 0, 7.55), .27, .24, ('#5c5246', '#685d50'), end='#8c7a61', n=14); k.bar((0, 0, 0), (.50, .62, .62), k.near(('#5c5246', '#685d50')), k.where((X + .84, 0, 7.53), (0, -.085, 0), None), .015, 7., 12, kind=WOOD, **k.how)
    for x in (.22, .46): k.pipe([(X + x + .02 * 0, .285 * math.cos(t), 7.42 + (x + .5) * .0855 + .285 * math.sin(t)) for t in np.linspace(0, TAU, 17)], .028, IRONS, **k.how)
    for s in (-1, 1): plank((X + .34, s * .44, 8.12), (.86, .60, .045), (-s * .55, 0, 0), ROOF_)
    # сзади: крылечко, лесенка до земли, водило, за которое мельницу поворачивают
    plank((-X - .55, 0, Z0 - .04), (1.05, 1.9, .07), None, ('#857a6a', '#918575')); plank((-X + .02, 0, Z0 + .90), (.05, .82, 1.86), None, ('#54493d', '#5e5245'))
    for y in (-.50, .50): plank((-X - .03, y, Z0 + .92), (.09, .13, 2.0), None, WARM)
    plank((-X - .03, 0, Z0 + 1.93), (.09, 1.2, .15), None, WARM)
    A_, B_ = np.array([-X - 1.05, 0, Z0 - .02]), np.array([-X - 3.25, 0, -.45]); d = B_ - A_
    for y in (-.46, .46): k.log(A_ + (0, y, 0), B_ + (0, y, 0), .070, .065, OLD, n=8); k.log(A_ + (.05, y, 0), A_ + (.05, y, 1.02), .042, col=OLD, n=8); k.log(A_ + d * .92 + (0, y, 0), A_ + d * .92 + (0, y, .95), .042, col=OLD, n=8); k.log(A_ + (.05, y, .98), A_ + d * .94 + (0, y, .92), .036, col=OLD, n=8)
    for t in np.linspace(.08, .94, 9): p = A_ + d * t; plank((p[0], 0, p[2] + .03), (.26, .98 + g.uniform(-.04, .06), .05), (0, g.normal(0, .03), g.normal(0, .02)), ('#8f8372', '#9b8f7d'))
    for y in (-.86, .86): plank((-X - 1.02, y, Z0 + .46), (.08, .08, 1.0), None, OLD); plank((-X - .52, y, Z0 + .93), (1.1, .07, .08), None, OLD)
    k.log((-X + .3, 1.35, Z0 - .30), (-X - 5.4, 1.02, -.12), .135, .085, ('#695e50', '#766a5b'), n=11, end='#8c7a61'); k.log((-X - .05, 1.42, Z1 - .8), (-X - 2.9, 1.18, 1.16), .055, .05, OLD, n=8); k.log((-X - 5.0, .30, -.35), (-X - 5.0, .34, .62), .10, .09, OLD, n=9); k.rope(ruka.curve([(-X - 5.0, .36, .42), (-X - 5.05, .72, .10), (-X - 5.1, 1.03, .02)], 7), .022)
    return k


@thing
def krylya():
    """крылья: маха, гребёнка из реек, на двух холсты, один свёрнут. Середина вала в нуле, плоскость поперёк x"""
    k = Live(202, .26, .040, 1.0); g = k.g; R = 5.75
    for i in range(4):
        M = at(.10 if i % 2 else -.08, 0, 0, i * math.pi / 2 + (.0 if i % 2 else .015)); tw = .16      # лопасть чуть повёрнута к ветру
        k.log((0, 0, -.35), (0, 0, R), .105, .055, ('#6a5f51', '#776b5c'), n=10, M=M); lo, hi, w = 1.45, R - .10, 1.28; out = lambda z, y: (y * math.sin(tw), y * math.cos(tw), z)
        N = 11
        for j in range(N): z = lo + (hi - lo) * j / (N - 1) + g.normal(0, .02); e = w + g.uniform(-.04, .07) - (.5 if (i, j) == (2, 7) else 0); k.log(out(z, -.20), out(z + g.normal(0, .02), e), .026, .021, ('#8b7f6e', '#978b79', '#7c7162'), n=7, M=M)      # рейки, одна обломана
        for y, r in ((.42, .020), (.84, .020), (w - .04, .026)): k.log(out(lo - .08, y), out(hi + .08, y + g.normal(0, .02)), r, r * .9, ('#8b7f6e', '#978b79'), n=7, M=M)
        k.bar((0, 0, 0), (.028, .30, hi - lo + .1), k.near(('#7f7566', '#8d8272')), M @ at(-.02, -.20, (lo + hi) / 2, 0, 0, -tw), .010, 5., 8, 7, kind=WOOD, **k.how)      # ветровая доска
        if i in (0, 1):      # холст: выгорел, заплаты, провисает между рейками
            a, b = np.linspace(0, 1, 17), np.linspace(0, 1, 6); top = hi - .02 if i == 0 else hi - 1.7; P = np.array([[np.array(out(lo + .05 + (top - lo) * u, .06 + (w - .10) * v)) + (.045 + .085 * math.sin(math.pi * v) * (.6 + .4 * abs(math.sin(u * N * math.pi * (top - lo) / (hi - lo)))), 0, 0) for v in b] for u in a]); k.size(.24, .055, 1.4); k.cloth(P, ('#93886f', '#a0947a', '#857a64'), M); k.size(.26, .040, 1.0)
        if i == 2: k.pipe(ruka.put([out(z, w - .02 + .03 * math.sin(z * 5)) for z in np.linspace(lo, hi - .2, 15)], M) + (.07, 0, 0), .070 , ('#93886f', '#a0947a', '#857a64'), n=9, wob=.16, **k.how)      # свёрнутый
    return k

# ---------------------------------------------------------------- постоялый двор с 1843 года: побелённый кирпич, над ним деревянная светёлка с балконом. Ставит village.js вместо коробки «двор-2» (INN в src/veshchi.js)
WHITE_ = ('#cfc7b7', '#c4bbaa', '#d8d1c2', '#bbb1a0'); BRICK = ('#9a5b45', '#8a4f3d', '#a8694f', '#7d4838', '#95614c'); RUBBLE = ('#7f7a70', '#8d877b', '#716b61', '#96907f', '#7a6f61'); TIN = ('#7b4b3d', '#84523f', '#70443a', '#8b5a44', '#6b4740')
OCHRE = ('#a88a58', '#b0935f', '#9b7e50', '#a2865c'); SHUT = ('#5b7a78', '#64857f', '#527070'); TRIM = ('#ddd6c6', '#d2cab9', '#e4deD0'); DOORS = ('#5f4a38', '#6b5440', '#54412f')
GLYPHS = {      # буквы вывески ломаными в клетке 1 на 1
    'П': [[(0, 0), (0, 1), (.8, 1), (.8, 0)]], 'О': [[(.4, 0), (.08, .18), (0, .5), (.08, .82), (.4, 1), (.72, .82), (.8, .5), (.72, .18), (.4, 0)]], 'С': [[(.76, .84), (.42, 1), (.1, .82), (0, .5), (.1, .18), (.42, 0), (.76, .16)]], 'Т': [[(0, 1), (.8, 1)], [(.4, 1), (.4, 0)]],
    'Я': [[(.72, 0), (.72, 1), (.28, 1), (.04, .86), (.04, .64), (.28, .5), (.72, .5)], [(.36, .5), (0, 0)]], 'Л': [[(0, 0), (.16, .12), (.32, 1), (.76, 1), (.76, 0)]], 'Ы': [[(0, 1), (0, 0), (.32, 0), (.48, .14), (.48, .40), (.32, .54), (0, .54)], [(.76, 1), (.76, 0)]], 'Й': [[(0, 1), (0, 0), (.74, 1), (.74, 0)], [(.2, 1.24), (.38, 1.14), (.56, 1.24)]],
    'Д': [[(-.04, -.18), (-.04, 0), (.84, 0), (.84, -.18)], [(.12, 0), (.30, 1), (.70, 1), (.70, 0)]], 'В': [[(0, 0), (0, 1), (.46, 1), (.62, .86), (.62, .66), (.46, .54), (0, .54)], [(.46, .54), (.70, .40), (.70, .14), (.50, 0), (0, 0)]], 'Р': [[(0, 0), (0, 1), (.48, 1), (.68, .84), (.68, .60), (.48, .46), (0, .46)]], 'Ъ': [[(-.06, 1), (.18, 1), (.18, 0), (.52, 0), (.70, .14), (.70, .40), (.52, .54), (.18, .54)]],
    'Ф': [[(.4, 1.04), (.4, -.04)], [(.4, .84), (.12, .78), (0, .54), (.12, .30), (.4, .24), (.68, .30), (.8, .54), (.68, .78), (.4, .84)]], 'А': [[(0, 0), (.38, 1), (.76, 0)], [(.14, .34), (.62, .34)]], 'Е': [[(.66, 1), (0, 1), (0, 0), (.68, 0)], [(0, .53), (.54, .53)]], 'Ж': [[(.42, 1), (.42, 0)], [(0, 1), (.42, .5), (.84, 1)], [(0, 0), (.42, .5), (.84, 0)]]}


@thing
def dvor_belyi():
    """каменный постоялый двор: x вперёд, к дороге, y вдоль дома. Ноль на земле под серединой"""
    k = Live(311, .20, .036, 1.15); g = k.g; X, Y, H, C = 3.3, 8.5, 3.42, -.40; B2 = np.array([lin(c) for c in BRICK]); R2 = np.array([lin(c) for c in RUBBLE])
    noise = ruka.noise

    # ---- стены: побелка, под ней кирпич. Стена описана в своих осях: a вдоль, z вверх, наружу плюс x. holes: [от, до, низ, верх, подъём арки]
    def wall(M, a0, a1, z0, z1, holes=(), seed=0, peel=.60, x=0.):
        cuts = sorted({a0, a1, *[q for h in holes for q in h[:2]]}); bare = lambda a, z: noise(np.c_[a * .55, z * .9, 0 * a], seed, 1.) + .55 * np.exp(-z / .55) - .15 * (z > 2.6)
        def paint(at_):
            def f(u, v, c):
                a, z = at_(u, v); d = bare(a, z); c = c * (1 - .26 * np.exp(-z / .5) + .07 * noise(np.c_[a * 1.4, z * .35, 0 * a], seed + 5))[:, None]; damp = np.exp(-z / .35)[:, None]; c = c * (1 - .5 * damp) + np.array(lin('#6d6a50')) * .5 * damp; edge = (d > peel - .13)[:, None]; return np.where(edge, c * .80, c)
            return f
        def piece(b0, b1, lo, hi):
            n = max(3, int((b1 - b0) / .5) + 2); m = max(3, int((z1 - z0) / .5) + 1); A_ = np.linspace(b0, b1, n); P = np.array([[(x, a, lo(a) + (hi - lo(a)) * t) for t in np.linspace(0, 1, m)] for a in A_]); W = ruka.put(P, M); k.grid(W, FLAT, col=k.under(WHITE_, .90), smooth=False)
            where = lambda u, v: (b0 + (b1 - b0) * u, np.array([lo(a) for a in b0 + (b1 - b0) * u]) + (hi - np.array([lo(a) for a in b0 + (b1 - b0) * u])) * v); k.brush(W, WHITE_, .19, .040, 1.25, 0, .10, paint=paint(where), out=1, clump=1.6)
            for r in range(int(z0 / .088), int(hi / .088) + 1):      # кирпич там, где побелка отстала
                z = (r + .5) * .088; a = b0 + (.135 if r % 2 else 0) - (b0 % .27)
                while a < b1:
                    if a > b0 + .08 and a < b1 - .08 and lo(a) + .06 < z < hi - .05 and bare(np.array([a]), np.array([z]))[0] > peel: k.stroke(ruka.put((x + .008, a, z), M), M[:3, :3] @ [g.normal(0, .02), 1, g.normal(0, .05)], M[:3, 0], np.clip(B2[g.integers(5)] * g.uniform(.82, 1.15), 0, 1)[None], .122, .034, 0, .04)
                    a += .27
        for b0, b1 in zip(cuts, cuts[1:]):
            mid = (b0 + b1) / 2; h = next((h for h in holes if h[0] <= mid <= h[1]), None)
            if h is None: piece(b0, b1, lambda a: z0, z1); continue
            if h[2] > z0 + .02: piece(b0, b1, lambda a: z0, h[2])
            w = (h[1] - h[0]) / 2; piece(b0, b1, lambda a, h=h, w=w: h[3] + h[4] * math.sqrt(max(0, 1 - ((a - (h[0] + h[1]) / 2) / w) ** 2)), z1)

    def window(M, a, z, w, h, shut=(1, 1), x=0., arch=True, trim=False):
        """окно в толще стены: стекло в глубине, крашеная рама, над ним кирпичная бровка, по бокам ставни"""
        q = lambda *p: ruka.put(p, M); y0, y1 = a - w / 2, a + w / 2; k.add([q(x - .15, y0, z), q(x - .15, y1, z), q(x - .15, y1, z + h), q(x - .15, y0, z + h)], [[0, 1, 2, 3]], GLASS, col='#33454a'); side = '#8f8676'
        for s, y in ((1, y0), (-1, y1)): k.add([q(x, y, z), q(x - .16, y, z), q(x - .16, y, z + h), q(x, y, z + h)], [[0, 1, 2, 3]], FLAT, col=side)
        k.add([q(x, y0, z + h), q(x - .16, y0, z + h), q(x - .16, y1, z + h), q(x, y1, z + h)], [[0, 1, 2, 3]], FLAT, col='#6f685c'); bar = lambda c, s: Kit.plain(k, c, s, TRIM[int(g.integers(3))], M=M)
        for y in (y0 + .035, y1 - .035, a): bar((x - .12, y, z + h / 2), (.05, .06, h))
        for t in (.035 / h, .36, .69, 1 - .035 / h): bar((x - .12, a, z + h * t), (.045, w, .045))
        k.bar((x + .05, a, z - .05), (.16, w + .26, .09), k.near(TRIM), M, .006, 6., 10, 4, L=.16, W=.03)
        if arch:
            n = 9
            for i in range(n): t = (i - (n - 1) / 2) / (n - 1) * 2; k.bar((x + .035, a + t * (w / 2 + .10), z + h + .13 - .085 * t * t), (.09, (w + .2) / n * .88, .21), k.near(BRICK if g.random() < .8 else WHITE_), M @ at(0, 0, 0), .006, 6., 8, 3, L=.10, W=.034)
        if trim:
            for y in (y0 - .06, y1 + .06): k.bar((x + .03, y, z + h / 2), (.05, .12, h + .10), k.near(TRIM), M, .005, 6., 10, 4, L=.22, W=.03)
            k.bar((x + .05, a, z + h + .10), (.09, w + .36, .15), k.near(TRIM), M, .005, 6., 10, 4, L=.20, W=.03); k.bar((x + .07, a, z + h + .20), (.14, w + .46, .05), k.near(TRIM), M, .005, 6., 10, 4, L=.20, W=.025)
        for s, on in zip((-1, 1), shut):
            if not on: continue
            u = w / 2; lean = g.normal(0, .012) if on == 1 else .085; m = M @ at(x + .060, a + s * (w / 2 + .05), z + h + .02) @ at(0, 0, 0, s * lean, 0, -s * g.uniform(.03, .16)); n = 3; u *= .90
            for i in range(n): k.bar((0, s * (u / n) * (i + .5), -h / 2 - .02), (.034, u / n * .94, h + g.uniform(-.02, .03)), k.near(SHUT), m, .005, 6., 10, 5, L=.24, W=.034, kind=WOOD)
            for zz in (-.24, -h + .20): k.bar((.032, s * u / 2, zz), (.028, u * .92, .085), k.near(SHUT), m, .004, 6., 8, 4, L=.16, W=.030)

    F = np.eye(4); F[:3, 3] = (X, 0, 0); BACK = at(-X, 0, 0, 0, 0, math.pi); SOUTH = at(0, Y, 0, 0, 0, math.pi / 2); NORTH = at(0, -Y, 0, 0, 0, -math.pi / 2)
    WIN = (-7.35, -5.45, -3.55, 2.65); w, h, z = .92, 1.38, 1.22; GATE = (3.72, 6.92, 0, 2.05, .92); hole = lambda a: (a - w / 2, a + w / 2, z, z + h, 0.)
    wall(F, -Y, Y, .0, H, [*map(hole, WIN), (C - .72, C + .72, .42, 2.62, 0.), GATE], 3)
    for i, a in enumerate(WIN): window(F, a, z, w, h, (1, 2) if i == 1 else (1, 1))
    wall(SOUTH, -X, X, 0, H, [hole(-1.45), hole(1.35)], 8, .55); window(SOUTH, -1.45, z, w, h); window(SOUTH, 1.35, z, w, h, (1, 0)); wall(NORTH, -X, X, 0, H, [hole(.2)], 11, .62); window(NORTH, .2, z, w, h); wall(BACK, -Y, Y, 0, H, [hole(-5), hole(0), hole(5)], 14, .55)
    for a in (-5, 0, 5): window(BACK, a, z, w, h, (0, 0), arch=False)
    # цоколь из дикого камня, угловые лопатки, карниз с зубчиками
    def socle(M, a0, a1):
        P = np.array([[(.085 - .03 * t, a, -.45 + 1.0 * t) for t in np.linspace(0, 1, 4)] for a in np.linspace(a0, a1, max(3, int((a1 - a0) / .5)))])
        def paint(u, v, c): a, zz = a0 + (a1 - a0) * u, v * 4.; r = zz.astype(int); q = a / .44 + r * .43 + .25 * np.sin(r * 5 + a); i = np.floor(q).astype(int); f = q - i; e = np.minimum(np.minimum(f, 1 - f) * 2.2, np.minimum(zz - r, 1 - zz + r) * 1.3); return R2[(i * 7 + r * 13) % 5] * (.80 + .35 * ((i * 37 + r * 11) % 7) / 7)[:, None] * np.where(e < .16, .52, 1.)[:, None]
        W = ruka.put(P, M); k.grid(W, FLAT, col=k.under(RUBBLE, .7), smooth=False); k.brush(W, RUBBLE, .10, .040, 1.7, 0, .16, paint=paint, out=1); T = ruka.put(np.array([[(.085 - .03, a, .55), (0, a, .60)] for a in np.linspace(a0, a1, 6)]), M); k.grid(T, FLAT, col='#8d877b', smooth=False)
    socle(F, -Y - .06, C - .95); socle(F, C + .95, GATE[0]); socle(F, GATE[1], Y + .06); socle(SOUTH, -X - .06, X + .06); socle(NORTH, -X - .06, X + .06); socle(BACK, -Y, Y)
    for M, a in ((F, -Y + .26), (F, Y - .26), (F, GATE[0] - .30), (F, GATE[1] + .30), (SOUTH, -X + .26), (SOUTH, X - .26), (NORTH, X - .26), (NORTH, -X + .26)): wall(M, a - .26, a + .26, .55, H, (), 60 + int(a * 3), .50, .075); [k.add(ruka.put([(0, a + s * .26, .55), (.075, a + s * .26, .55), (.075, a + s * .26, H), (0, a + s * .26, H)], M), [[0, 1, 2, 3]], FLAT, col='#a89f8f') for s in (-1, 1)]
    for M, l in ((F, Y), (SOUTH, X), (NORTH, X), (BACK, Y)):
        for zz, o, hh in ((H + .03, .10, .09), (H + .27, .19, .10)): k.bar((o / 2, 0, zz), (o, 2 * l + 2 * o, hh), k.near(WHITE_), M, .006, 7., 10, 14, L=.26, W=.035)
        Kit.plain(k, (.02, 0, H + .15), (.06, 2 * l, .16), '#a59c8c', M=M)
        for a in np.arange(-l + .10, l, .30): Kit.plain(k, (.085, a, H + .150), (.13, .145, .135), WHITE_[int(g.integers(4))], M=M)

    # ---- ворота во двор: арка, внутри темно, одна створка настежь, другая прикрыта. В глубине сено и колесо
    a, b, _, zc, r = GATE; mid, half = (a + b) / 2, (b - a) / 2; top = lambda y: zc + r * math.sqrt(max(0, 1 - ((y - mid) / half) ** 2)); S = np.linspace(a, b, 13)
    Kit.plain(k, (X - 2.3, mid, 1.4), (.06, b - a + .1, 3.3), '#1d1814'); k.grid(np.array([[(X - t, y, top(y)) for y in S] for t in (0, 1.1, 2.3)]), FLAT, col='#3b332b', smooth=False)
    for y in (a, b): k.add([(X, y, -.1), (X - 2.3, y, -.1), (X - 2.3, y, zc), (X, y, zc)], [[0, 1, 2, 3]], FLAT, col=np.array([lin('#a49a89'), lin('#3a322a'), lin('#2f2822'), lin('#8f8676')]))
    k.add([(X + .1, a, .02), (X + .1, b, .02), (X - 2.3, b, .02), (X - 2.3, a, .02)], [[0, 1, 2, 3]], FLAT, col=np.array([lin('#6f5c45'), lin('#6f5c45'), lin('#2b231c'), lin('#2b231c')]))
    q = np.linspace(0, math.pi, 400); L_ = np.r_[0, np.cumsum(np.hypot(np.diff(half * np.cos(q)), np.diff(r * np.sin(q))))]; m = 19      # арка выложена клином, кирпич к кирпичу
    for an in np.interp((np.arange(m) + .5) / m * L_[-1], L_, q): d = nrm(np.array([math.cos(an) / half, math.sin(an) / r])); k.bar((0, 0, .13), (.13, L_[-1] / m * .93, .27), k.near(BRICK), at(X + .02, mid + half * math.cos(an), zc + r * math.sin(an), -math.atan2(d[0], d[1]), 0, 0), .007, 6., 8, 3, L=.10, W=.036)
    def leaf(M, w_, s):
        n = 6
        for i in range(n): y = w_ * (i + .5) / n; hh = 2.10 + .72 * math.sqrt((i + .5) / n); k.bar((0, y, hh / 2 + .06), (.05, w_ / n * .95, hh), k.near(DOORS), M, .006, 6., 10, 6, L=.34, W=.045, kind=WOOD)
        for zz in (.42, 1.75): k.bar((s * .05, w_ / 2, zz), (.05, w_ * .96, .15), k.near(DOORS), M, .006, 6., 10, 5, L=.30, W=.04, kind=WOOD); k.trail(ruka.put([(s * .080, .05, zz), (s * .080, w_ * .62, zz)], M), np.tile(M[:3, 0] * s, (2, 1)), IRONS, .10, .022, 0)
        k.log(ruka.put((s * .05, .08, .42), M), ruka.put((s * .05, w_ - .12, 1.72), M), .045, col=DOORS, n=7)
    leaf(at(X + .02, a + .03, 0, 0, 0, -1.36), 1.52, 1); leaf(at(X + .02, b - .03, 0, 0, 0, math.pi + .34), 1.52, -1)
    n = 260; k.stems(np.c_[X - g.uniform(.6, 2.1, n), mid + g.uniform(-.2, 1.35, n), g.uniform(.03, 1.0, n) * g.uniform(.3, 1, n)], np.c_[g.normal(0, 1, n), g.normal(0, 1, n), g.uniform(-.1, .5, n)], np.tile([1., 0, .4], (n, 1)), .34, .022, HAY); k.litter(X + .7, mid, 1.7, 150, (*RYE, *HAY), .20, .018)

    # ---- кровля: полосы железа с фальцами, краска выгорела, кое-где ржа и новый лист
    E, ZR, ZE, O = X + .62, 6.55, H + .24, Y + .55; ns = 26; step = 2 * O / ns
    for s in (-1, 1):
        d = np.array([s * E, 0, ZE - ZR]); N = nrm(np.array([s * (ZR - ZE), 0, E]))
        for i in range(ns):
            y0, y1 = -O + i * step, -O + (i + 1) * step; d = np.array([s * E, 0, ZE - ZR]) * ((X - .10) / E if s > 0 and abs((y0 + y1) / 2 - C) < 2.0 else 1); P = np.array([[np.array([0, y, ZR]) + d * t + N * .006 * math.sin(i * 3 + t * 9) for y in (y0, y1)] for t in np.linspace(0, 1, 5)]); base = np.array(lin(TIN[int(g.integers(5))])) * g.uniform(.88, 1.12); fresh_ = (s, i) in ((1, 21), (1, 6), (-1, 9)); base = np.array(lin('#7d6158')) if fresh_ else base; k.grid(P, FLAT, col=base * .82, smooth=False)
            joints = np.sort(g.uniform(.2, .85, 2)); rust = np.array(lin('#9a6238')); f = g.uniform(0, 6)
            def paint(u, v, c, joints=joints, f=f, fr=fresh_): sh = (u[:, None] > joints).sum(1); c = c * np.array([1., .91, 1.08])[sh][:, None]; q = np.clip(noise(np.c_[u * 3 + f, v * .6, 0 * u], 31 + i, 1.) - .35 + .35 * u, 0, 1)[:, None] * (0 if fr else .75); c = c * (1 - q) + rust * q; return c * np.where(np.abs(u[:, None] - joints).min(1) < .012, .6, 1.)[:, None]
            k.brush(P, np.array([base * .90, base, base * 1.12]), .34, .052, 1.1, 0, .03, paint=paint, out=s, clump=1.4)
            q = np.array([[0, y1, ZR], [0, y1, ZR]]) + np.array([d * .0, d]) + N * .03; i < ns - 1 and (k.trail(q, np.tile(N, (2, 1)), (TIN[2], '#5b392f'), .40, .022, 0, .1, .35))
        k.bar((s * (E + .01), 0, ZE - .05), (.05, 2 * O, .15), k.near(('#7a6c5b', '#867764')), None, .008, 6., 10, 14, L=.30, W=.035, kind=WOOD); k.add([(s * E, -O, ZE - .03), (s * E, O, ZE - .03), (s * (X - .02), O, H + .30), (s * (X - .02), -O, H + .30)], [[0, 1, 2, 3]], FLAT, col='#4c4237')
    k.log((0, -O, ZR + .03), (0, O, ZR + .03), .075, .075, TIN, n=8)
    for s, M in ((1, SOUTH), (-1, NORTH)):      # фронтоны зашиты тёсом, посередине слуховое окошко
        aa = -X - .10; zt = lambda y: ZR - .06 - abs(y) / E * (ZR - ZE)
        while aa < X + .08:
            w_ = min(g.uniform(.20, .30), X + .10 - aa); c = aa + w_ / 2; cut = [(H + .30, zt(c))] if abs(c) > .42 else [(H + .30, 4.45), (5.15, zt(c))]
            for z0, z1 in cut:
                if z1 - z0 > .1: k.bar((.06 + g.uniform(-.01, .01), c, (z0 + z1) / 2), (.04, w_ - .014, z1 - z0), k.near(WARM if g.random() < .15 else GREY), M, .006, 6., 9, None, L=.30, W=.042, kind=WOOD)
            aa += w_
        k.add(ruka.put([(.0, -E + .5, ZE + .12), (.0, E - .5, ZE + .12), (.0, 0, ZR - .25)], M), [[0, 1, 2]], FLAT, col='#1e1814'); k.add(ruka.put([(.02, -.40, 4.45), (.02, .40, 4.45), (.02, .40, 5.15), (.02, -.40, 5.15)], M), [[0, 1, 2, 3]], GLASS, col='#2b3a3f')
        for y in (-.44, 0, .44): Kit.plain(k, (.085, y, 4.80), (.05, .07, .80), TRIM[0], M=M)
        for zz in (4.42, 5.18): Kit.plain(k, (.09, 0, zz), (.06, 1.0, .09), TRIM[1], M=M)
        for sy in (-1, 1): p, q = np.array([.52, 0, ZR + .02]), np.array([.52, sy * E, ZE + .0]); m = (p + q) / 2; k.bar((0, 0, 0), (.045, np.linalg.norm(q - p) + .1, .20), k.near(('#8d7e69', '#9a8b75')), M @ at(*(m - [0, 0, .06]), math.atan2(q[2] - p[2], q[1] - p[1]) if sy > 0 else math.atan2(p[2] - q[2], p[1] - q[1]), 0, 0), .006, 6., 10, 10, L=.30, W=.04, kind=WOOD)

    # ---- светёлка над крыльцом: обшита тёсом, охра выцвела. Перед ней балкон на столбах, под ним крыльцо
    S2, Z0, Z1, ZT, XF = 2.02, H + .30, 6.10, 7.55, X - .12
    for i in range(int((Z1 - Z0) / .19) + 1):
        zz = Z0 + .19 * (i + .5); parts = [(C - S2, C + S2)]
        for lo, hi in ((C - 1.66, C - .82), (C + .82, C + 1.66)):
            if 4.55 < zz < 5.62: parts = [q for p in parts for q in ((p[0], min(p[1], lo)), (max(p[0], hi), p[1])) if q[1] - q[0] > .06]
        if zz < 5.75: parts = [q for p in parts for q in ((p[0], min(p[1], C - .43)), (max(p[0], C + .43), p[1])) if q[1] - q[0] > .06]
        for y0, y1 in parts: k.bar((XF + g.uniform(-.008, .008), (y0 + y1) / 2, zz), (.045, y1 - y0, .182), k.near(OCHRE), None, .005, 6., 9, None, L=.30, W=.040, kind=WOOD)
        for s in (-1, 1): k.bar((XF - 1.55, C + s * S2, zz), (3.1, .045, .182), k.near(OCHRE), None, .006, 6., 9, None, L=.30, W=.042, kind=WOOD)
    Kit.plain(k, (XF - .10, C, (Z0 + Z1) / 2), (.05, 2 * S2 - .1, Z1 - Z0), '#231c17'); M2 = np.eye(4); M2[:3, 3] = (XF, 0, 0)
    for s in (-1, 1): window(M2, C + s * 1.24, 4.62, .72, .96, (0, 0), .06, False, True); k.bar((XF + .03, C + s * S2, (Z0 + Z1) / 2), (.13, .15, Z1 - Z0 + .1), k.near(TRIM), None, .006, 6., 10, 8, L=.28, W=.036, kind=WOOD)
    for s in (-1, 1): k.bar((XF + .02, C + s * .205, 4.78), (.05, .39, 1.92), k.near(DOORS), None, .006, 6., 10, 6, L=.30, W=.036, kind=WOOD); k.bar((XF + .06, C + s * .47, 4.80), (.05, .11, 2.05), k.near(TRIM), None, .005, 6., 10, 6, L=.24, W=.030)
    k.bar((XF + .07, C, 5.86), (.08, 1.16, .14), k.near(TRIM), None, .005, 6., 10, 5, L=.22, W=.030)
    yy = -S2      # треугольник над балконом
    while yy < S2 - .02: w_ = min(g.uniform(.18, .24), S2 - yy); c = yy + w_ / 2; t1 = ZT - .08 - abs(c) / (S2 + .5) * (ZT - Z1 + .15); t1 - Z1 > .08 and k.bar((XF + g.uniform(-.006, .006), C + c, (Z1 + t1) / 2), (.045, w_ - .012, t1 - Z1), k.near(OCHRE), None, .005, 6., 9, None, L=.26, W=.038, kind=WOOD); yy += w_
    k.slab((XF + .035, C, 6.62), (1, 0, 0), .27, '#2d3b40', None, .01, 16, 3, L=.10, W=.03); a_ = np.linspace(0, TAU, 21); k.pipe([(XF + .055, C + .29 * math.cos(t), 6.62 + .29 * math.sin(t)) for t in a_], .040, TRIM, L=.09, W=.022); k.bar((XF + .06, C, 6.62), (.03, .05, .52), k.near(TRIM), None, .003, 6., 8, 3); k.bar((XF + .06, C, 6.62), (.03, .52, .05), k.near(TRIM), None, .003, 6., 8, 3)
    XT, XB, SR = XF + .72, -1.2, S2 + .50; ze = Z1 - .15
    for s in (-1, 1):
        d = np.array([0, s * SR, ze - ZT]); N = np.array([0, s * abs(d[2]), SR]); N = N / np.linalg.norm(N); m = 7
        for i in range(m): x0, x1 = XB + (XT - XB) * i / m, XB + (XT - XB) * (i + 1) / m; base = np.array(lin(TIN[int(g.integers(5))])) * g.uniform(.9, 1.12); P = np.array([[np.array([xx, C, ZT]) + d * t for xx in (x0, x1)] for t in np.linspace(0, 1, 4)]); k.grid(P, FLAT, col=base * .82, smooth=False); k.brush(P, np.array([base * .9, base, base * 1.12]), .30, .050, 1.15, 0, .03, out=-s, clump=1.4); k.trail(np.array([[x1, C, ZT], [x1, C + d[1], ZT + d[2]]]) + N * .02, np.tile(N, (2, 1)), (TIN[2], '#5b392f'), .34, .020, 0, .1, .3)
        k.add([(XT, C, ZT - .05), (XT, C + d[1], ze - .05), (XB, C + d[1], ze - .05), (XB, C, ZT - .05)], [[0, 1, 2, 3]], FLAT, col='#4c4237'); mdl = (XT + .02, C + d[1] / 2, (ZT + ze) / 2 - .10); an = math.atan2(d[2], d[1]) if s > 0 else math.atan2(-d[2], -d[1])
        k.bar((0, 0, 0), (.05, np.linalg.norm(d) + .10, .22), k.near(TRIM), at(*mdl, an, 0, 0), .006, 6., 10, 9, L=.26, W=.036)      # причелина, под ней резные зубцы
        for j in range(13): t = (j + .5) / 13; p = np.array([XT + .02, C + d[1] * t, ZT + d[2] * t - .27]); k.poly([(-.075, .07), (.075, .07), (.02, -.09), (-.02, -.09)], .028, FLAT, M=at(*p, math.pi / 2, 0, math.pi / 2) @ at(0, 0, 0), col=TRIM[j % 3])
    k.log((XB, C, ZT + .02), (XT + .06, C, ZT + .02), .055, .055, TIN, n=7); k.log((XT + .05, C, ZT - .5), (XT + .05, C, ZT + .62), .030, .014, TRIM, n=7)      # конёк и шпилёк
    # балкон: пол, перила с точёными балясинами, вывеска по краю
    XB2, D = X + 1.62, 1.95; ZB = 3.72
    for y in np.arange(C - D + .10, C + D, .20): k.bar(((X + XB2) / 2 + .02, y, ZB), (XB2 - X + .10, .19, .05), k.near(GREY), None, .005, 6., 8, 4, L=.28, W=.040, kind=WOOD)
    for zz, r_ in ((ZB + .95, .10), (ZB + .16, .07)):
        k.bar((XB2 - .04, C, zz), (.09, 2 * D, r_), k.near(TRIM), None, .005, 6., 10, 9, L=.26, W=.034)
        for s in (-1, 1): k.bar(((X + XB2) / 2, C + s * (D - .04), zz), (XB2 - X, .09, r_), k.near(TRIM), None, .005, 6., 10, 6, L=.24, W=.034)
    prof = [(.026, 0), (.030, .10), (.048, .24), (.030, .38), (.024, .52), (.036, .62), (.028, .74)]
    for y in np.linspace(C - D + .20, C + D - .20, 17): Kit.turn(k, prof, 7, TRIM[int(g.integers(3))], at(XB2 - .04, y, ZB + .19))
    for s in (-1, 1):
        for xx in np.linspace(X + .18, XB2 - .22, 6): Kit.turn(k, prof, 7, TRIM[int(g.integers(3))], at(xx, C + s * (D - .04), ZB + .19))
    for y in (C - D + .06, C - .72, C + .72, C + D - .06):
        k.pipe([(XB2 - .06, y, t) for t in (.36, .9, 1.5, 2.2, 3.0, ZB - .30)], [.095, .105, .098, .092, .088, .100], ('#8d7d66', '#9a8a72', '#83745f'), None, 10, WOOD, .03, .26, .034); k.bar((XB2 - .06, y, ZB - .22), (.24, .24, .16), k.near(TRIM), None, .006, 6., 10, 3); k.bar((XB2 - .06, y, .40), (.25, .25, .12), k.near(GREY), None, .006, 6., 10, 3)
        for s in (-1, 1): abs(y + s * .5 - C) < D and k.log((XB2 - .06, y + s * .06, 2.95), (XB2 - .06, y + s * .46, ZB - .10), .040, col=('#8d7d66', '#9a8a72'), n=6)      # подкосы
    k.bar((XB2 + .02, C, ZB - .10), (.10, 2 * D + .06, .16), k.near(('#7d6e5a', '#8a7a64')), None, .006, 6., 10, 9, L=.26, W=.034, kind=WOOD)
    k.bar((XB2 + .08, C, ZB + .50), (.045, 3.36, .52), k.near(('#33463f', '#3a4f46', '#2d3f39')), at(0, 0, 0), .006, 7., 12, 9, L=.30, W=.040); word = 'ПОСТОЯЛЫЙ ДВОРЪ'; sz = .265; adv = sz * .80; q = C - (len(word) - 1) * adv / 2 - sz * .26
    for zz in (ZB + .775, ZB + .225): k.trail([(XB2 + .110, C - 1.62, zz), (XB2 + .110, C + 1.62, zz)], [(1, 0, 0)] * 2, ('#c9ab62', '#b89a55'), .20, .012, .05)
    for ch in word:
        for L_ in GLYPHS.get(ch, ()): k.trail([(XB2 + .106, q + u * sz * .72, ZB + .365 + v * sz) for u, v in L_], [(1, 0, 0)] * len(L_), ('#e6ddc4', '#ded3b6'), .055, .0185, 0, .1, .02)
        q += adv
    # крыльцо: настил, ступени, двери, фонарь
    for y in np.arange(C - 1.62, C + 1.62, .21): k.bar(((X + XB2) / 2 + .06, y + .1, .36), (XB2 - X + .06, .20, .055), k.near(GREY), None, .006, 6., 8, 4, L=.28, W=.040, kind=WOOD)
    Kit.plain(k, ((X + XB2) / 2, C, .16), (XB2 - X - .1, 3.2, .34), '#2c251f')
    for i, (o, zz) in enumerate(((.22, .22), (.52, .07))): k.bar((XB2 + o, C, zz), (.34, 1.9, .08), k.near(GREY), at(0, 0, 0, g.normal(0, .008)), .008, 6., 9, 7, L=.28, W=.045, kind=WOOD); Kit.plain(k, (XB2 + o - .02, C, zz - .10), (.22, 1.75, .16), '#3a3129')
    for s in (-1, 1): k.bar((X - .06, C + s * .345, 1.40), (.06, .66, 2.05), k.near(DOORS), None, .006, 6., 10, 8, L=.32, W=.040, kind=WOOD); [k.bar((X - .02, C + s * .345, zz), (.035, .42, hh), k.near(('#745c46', '#7f6650')), None, .004, 6., 10, 4, L=.20, W=.034, kind=WOOD) for zz, hh in ((.82, .52), (1.62, .72))]; k.bar((X + .05, C + s * .80, 1.50), (.10, .17, 2.24), k.near(TRIM), None, .006, 6., 10, 7, L=.26, W=.034)
    Kit.plain(k, (X - .14, C, 1.5), (.04, 1.5, 2.3), '#231c17'); k.bar((X + .07, C, 2.70), (.16, 1.96, .18), k.near(TRIM), None, .006, 6., 10, 6, L=.24, W=.034); k.lump((X - .01, C + .06, 1.30), (.035, .035, .035), IRONS, None, .03, (6, 8), .03, .012)
    k.log((XB2 - .1, C + .72, 3.30), (XB2 + .42, C + .72, 3.34), .020, col=IRONS, n=6); Kit.plain(k, (XB2 + .38, C + .72, 3.02), (.17, .17, .26), '#caa95e'); Kit.plain(k, (XB2 + .38, C + .72, 3.17), (.23, .23, .05), IRON); Kit.plain(k, (XB2 + .38, C + .72, 2.88), (.21, .21, .04), IRON); [Kit.plain(k, (XB2 + .38 + u * .085, C + .72 + v * .085, 3.02), (.018, .018, .28), IRON) for u in (-1, 1) for v in (-1, 1)]
    # лавка под окнами: на ней сидят
    k.bar((X + .36, -3.45, .45), (.36, 2.5, .06), k.near(GREY), None, .008, 6., 10, 8, L=.30, W=.040, kind=WOOD); [k.log((X + .36, y, 0), (X + .36, y, .43), .085, col=BARK, n=8) for y in (-4.4, -2.5)]

    # ---- трубы, шест с клоком сена: по нему постоялый двор узнавали издалека
    for (cx, cy, hi) in ((-1.06, -1.80, 8.30), (-.95, 5.6, 7.75)):
        for i in range(int((hi - 5.6) / .19)): k.bar((cx + g.normal(0, .004), cy + g.normal(0, .004), 5.6 + .19 * (i + .5)), (.62, .74, .186), k.near(WHITE_ if g.random() < .72 else BRICK), None, .006, 7., 12, 3, L=.14, W=.034)
        k.bar((cx, cy, hi - .06), (.78, .90, .15), k.near(BRICK), None, .008, 7., 12, 3, L=.13, W=.034); Kit.plain(k, (cx, cy, hi + .005), (.38, .50, .03), '#1d1917')
    P0, P1 = np.array([9.5, -6., -.6]), np.array([9.75, -5.95, 5.6]); k.log(P0, P1, .070, .040, ('#8d7d66', '#9a8a72'), n=9, bend=.03); n = 420; t = g.uniform(0, 1, n); a_ = g.uniform(0, TAU, n); rr = .07 + .20 * np.sin(np.pi * np.clip(t * 1.05, 0, 1)) ** .8; c = P1 + np.array([0, 0, -.05]); k.stems(np.c_[c[0] + rr * np.cos(a_), c[1] + rr * np.sin(a_), c[2] - .62 + 1.0 * t], np.c_[np.cos(a_) * .5, np.sin(a_) * .5, g.uniform(-1.2, -.2, n)], np.c_[np.cos(a_), np.sin(a_), np.zeros(n)], .30, .020, (*HAY, *RYE)); k.lump(c + [0, 0, -.12], (.17, .17, .40), ('#8d8148', '#7b703d'), None, .1, (8, 12), .16, .03); k.pipe([c + [.20 * math.cos(q_), .20 * math.sin(q_), -.10] for q_ in np.linspace(0, TAU, 13)], .022, ROPE, L=.08, W=.016)
    for s in (-1, 1): k.touch(0, s * 4.4, .02, 3.9, 4.6, dark=.5)
    return k


@thing
def lesenka():
    """лесенка из оврага: плахи врублены в два бревна, с одного боку жердь на столбиках. x вперёд, в гору; ноль у нижнего конца. Длина и подъём те же, что LADDER в src/kolodec.js"""
    k = Live(401, .16, .026, 1.2); g = k.g; RUN, UP = 5.6, 5.1; n = 17; CL = np.array(lin('#96523a')); T = np.array([RUN, 0, UP]); l = np.linalg.norm(T); d = T / l; N = np.array([-d[2], 0, d[0]]); LOGS = ('#8d7a60', '#9a8569', '#806d55'); PLAHA = ('#a88f6a', '#b59b75', '#9c835f', '#ad9068')
    for s in (-1, 1): k.log(np.array([-.28, s * .50, -.30]) - N * .10, T + d * .35 + [0, s * .50, 0] - N * .10, .095, .080, LOGS, n=11, bend=.02)
    for i in range(n):
        x, z = (i + .5) * RUN / n, (i + .5) * UP / n; m = at(x, g.normal(0, .012), z, g.normal(0, .012), g.normal(0, .015), g.normal(0, .012)); w_ = 1.24 + g.uniform(-.05, .06); c = k.near(PLAHA); dirt = max(0, .75 - i / n * .9)
        k.bar((0, 0, 0), (.30, w_, .075), c * (1 - dirt * .5) + CL * dirt * .5, m, .010, 6., 10, 7, L=.22, W=.032, kind=WOOD)
        for _ in range(int(9 * dirt)): k.stroke(ruka.put((g.uniform(-.12, .12), g.normal(0, .22), .041), m), (g.normal(0, 1), g.normal(0, 1), 0), (0, 0, 1), (CL * g.uniform(.7, 1.15))[None], .13, .034, 0, 0.)      # глина с лаптей
    for t, h in ((.16, .55), (.42, 1.1), (.68, 1.2), (.90, .8)):      # подпорки
        for s in (-1, 1): p = T * t + [0, s * .50, 0] - N * .14; k.log(p - [0, 0, h], p, .062, .056, LOGS, n=8)
    posts = [T * t + [0, .60, 0] for t in (.02, .27, .52, .77, 1.0)]
    for p in posts: k.log(p - [0, 0, .25], p + [g.normal(0, .02), g.normal(0, .02), .98], .040, .034, LOGS, n=8)
    top = [p + [0, .03, .90] for p in posts]; k.pipe([top[0] - d * .35, *[q + [0, 0, g.normal(0, .015)] for q in top], top[-1] + d * .30], [.036, .036, .035, .034, .032, .030, .028], k.near(LOGS), None, 9, WOOD, .02, .22, .026)
    for q in top: k.pipe([q + [.05 * math.cos(a), .02 + .05 * math.sin(a), .01 * a] for a in np.linspace(0, 9, 14)], .009, ROPE, L=.06, W=.012)
    for i in range(3): k.bar((RUN + .16 + i * .24, 0, UP + .02), (.22, 1.3, .06), k.near(PLAHA), None, .008, 6., 10, 7, L=.22, W=.032, kind=WOOD)
    for i, (x, y) in enumerate(((-.30, .05), (-.62, -.22), (-.60, .30))): k.blob((x, y, .0), (.20, .16, .06), '#7d7a74', (5, 9), wob=.10)
    k.touch(-.1, 0, .02, .5, .7, dark=.5); return k


@thing
def brevno():
    """бревно у костра: на нём сидят. Лежит на двух чурках, верх на полуметре"""
    k = Live(402, .16, .026, 1.3); g = k.g; k.log((-.02, -1.0, .27), (.02, 1.02, .28), .185, .170, ('#7a6650', '#6b5846', '#86705a'), end='#7c5f42', n=13, bend=.015)
    for y in (-.62, .64): k.log((-.24, y, .06), (.24, y + .02, .06), .07, col=BARK, n=8)
    k.log((.02, .55, .40), (.10, .62, .56), .035, .02, BARK, n=7); k.touch(0, 0, .02, .30, 1.1, dark=.55); return k


# ---------------------------------------------------------------- 1886 год: вещи, на которых проходит зима (src/zima.js). Снег на каждой отдельной вещью: он растёт и тает
FIRN = ('#dfe7f1', '#ccd8e8', '#edf2f8', '#d6e0ed'); OAK = ('#4f4238', '#5e4e41', '#42372f', '#6a594a'); BLADE = ('#7d8488', '#969da1', '#666d72')


def firn(k, P, L=.075, W=.019, cover=2.0, out=1):
    """снежная шапка по сетке P: гладкая, в ямках синее"""
    k.grid(np.asarray(P), FLAT, col=k.under(FIRN, .97), smooth=True); k.brush(P, FIRN, L, W, cover, 1, .25, face=.04, out=out, clump=5., loop=np.allclose(np.asarray(P)[:, 0], np.asarray(P)[:, -1], atol=1e-6))


def cap(k, a, b, h, seed=0, cx=0., cy=0., p=2.6, dent=None, n=(9, 29)):
    """округлая шапка: полуоси a и b, высота h, низ на нуле"""
    f = np.random.default_rng(seed).uniform(0, 6, 4); t = np.linspace(0, TAU, n[1]); q = np.linspace(0, 1, n[0]); w = 1 + .05 * np.sin(2 * t + f[0]) + .035 * np.sin(3 * t + f[1]); Q = q[:, None]; X, Y = a * Q * w * np.cos(t), b * Q * w * np.sin(t); Z = h * (1 - Q ** p) ** .62 * (1 + .07 * np.sin(2 * t + 3 * Q + f[2]))
    if dent is not None: Z = Z * dent(X, Y)
    firn(k, np.stack([X + cx, Y + cy, Z], -1))


@thing
def pen_duba():
    """широкий пень дуба у края рощи: тёмная кора, лапы корней, светлый срез с кольцами, подруб и отщеп"""
    k = Live(501, .075, .0135, 1.5); g = k.g; H = .46; D = nrm(np.array([.05, -.03, 1.])); top = np.array([.01, 0, H]); prof = ([-.25, .02, .14, .30, H - .10, H + .012], [.60, .47, .385, .347, .338, .336])
    # верх ствола срезан той же плоскостью, что и спил: иначе кора и спил расходятся и между ними видно насквозь
    k.pipe([(0, 0, -.25), (0, 0, .02), (.0, .005, .14), (.003, .004, .30), top - D * .10, top + D * .012], prof[1], OAK, n=30, wob=.014, **k.how)
    for i, a in enumerate((.2, 1.35, 2.5, 3.6, 4.6, 5.5)):
        d = np.array([math.cos(a), math.sin(a), 0]); r = .115 + .03 * g.uniform(-1, 1); k.pipe(ruka.curve([d * .24 + [0, 0, .25], d * .44 + [0, 0, .09], d * (.68 + .1 * (i % 2)) + [0, 0, -.02], d * (.98 + .1 * (i % 3)) + [0, 0, -.14]], 8), np.linspace(r, .035, 8), OAK, n=11, **k.how)
    # кора: рёбра с разрывами, между ними тёмные борозды
    R = lambda z: np.interp(z, *prof); wall = lambda a, z, o=0.: np.stack([np.interp(z, [0, H], [0, .01]) + (R(z) + o) * np.cos(a), (R(z) + o) * np.sin(a), z + (z > .3) * (z - .3) / .16 * -(R(z) * (np.cos(a) * D[0] + np.sin(a) * D[1]))], -1); n = 46
    for i in range(n):
        a = (i + .5) * TAU / n + g.uniform(-.04, .04); z = np.linspace(.0, H - .004, 9); b = a + .035 * np.sin(z * 9 + i * .7) + .012 * np.sin(z * 27 + 2 * i); k.trail(wall(b, z, .001), np.stack([np.cos(b), np.sin(b), 0 * b], -1), ('#241d18', '#2c231c'), .06, .0075, .2, lay=.004)
        z0 = g.uniform(-.02, .05); a = i * TAU / n + g.uniform(-.03, .03)
        while z0 < H - .03:
            z1 = min(H - .002, z0 + g.uniform(.18, .40)); z1 = H - .002 if z1 > H - .07 else z1; z = np.linspace(z0, z1, 6); b = a + .035 * np.sin(z * 9 + i * .7) + g.normal(0, .010); q = np.linspace(0, 1, 6); k.pipe(wall(b, z, -.003), np.maximum(.0035, (.0125 + .004 * g.random()) * np.where(z1 > H - .01, np.minimum(1, q * 3.5 + .1), np.sin(np.pi * np.clip(q * .94 + .03, 0, 1)) ** .8)), [OAK, OAK, ('#6a5a48', '#5c4d3e', '#776652')][g.integers(3)], n=7, L=.055, W=.0125, cover=1.7); z0 = z1 - g.uniform(-.004, .03)
    # спил: светлая заболонь, тёмная середина, вокруг кромка коры
    ring = lambda u, v, c: c * (.86 + .13 * np.sin(u * 46 + 1.5 * np.sin(v * TAU * 2)) + .16 * u - .20 * (u < .12))[:, None]
    k.slab(top, D, .330, ('#c49c66', '#b88f5b', '#d0ab76', '#ad8453'), None, .010, 32, 7, L=.050, W=.0105, cover=2.8, paint=ring)
    t = np.linspace(0, TAU, 41); e1 = nrm(np.cross(np.cross(D, [1., 0, 0]), D)); e2 = np.cross(D, e1); rim = lambda r, up: top + D * up + r[:, None] * (np.cos(t)[:, None] * e1 + np.sin(t)[:, None] * e2); w = .337 + .004 * np.sin(5 * t + 1) + .003 * np.sin(9 * t); k.pipe(rim(w, .002), .0135, ('#4a3c30', '#574738', '#3d3128'), n=7, wob=.16, L=.05, W=.011, cover=1.9); k.pipe(rim(w - .018, .001), .0055, ('#8a6a45', '#7d5f3d'), n=6, wob=.10, L=.05, W=.008, cover=1.6)
    for a, l in ((.75, .27), (2.15, .20), (3.7, .30), (4.6, .13), (5.45, .22)):      # трещины от середины: кривые, к краю сходят на нет
        q = np.linspace(.03, l, 9); b = a + np.cumsum(g.normal(0, .035, 9)); P = top + D * .004 + (q * np.cos(b))[:, None] * e1 + (q * np.sin(b))[:, None] * e2
        for m, c in ((9, .0030), (6, .0052), (4, .0070)): k.trail(P[:m], np.tile(D, (m, 1)), ('#4d3622', '#59402a'), .05, c, .1, lay=.004)
    a = np.linspace(2.35, 3.25, 22); k.stems(np.c_[.01 + .305 * np.cos(a), .305 * np.sin(a), np.full(22, H - .02)], np.c_[g.normal(0, .10, 22), g.normal(0, .10, 22), np.ones(22)], np.c_[np.cos(a), np.sin(a), np.zeros(22)], .13, .013, ('#c79f69', '#b88f5b', '#d4b07c'), kind=FLAT)      # отщеп: тут дерево сломалось само
    for _ in range(150): a, z = g.normal(4.1, .55), abs(g.normal(0, .11)); q = z + np.linspace(0, .03, 3); k.trail(wall(np.full(3, a) + g.normal(0, .02), q, .014), np.tile([math.cos(a), math.sin(a), .2], (3, 1)), ('#5d6b34', '#4d5a2c', '#6f7a3e'), .03, .011, .3, lay=.004)      # мох у корней
    k.touch(0, 0, .02, .62, .60, dark=.9); return k


def axe(k, M):
    """топор в своих осях: x вдоль топорища от головы к концу, z от лезвия к обуху, y толщина"""
    prof = np.array([(-.075, .115, .0015), (-.066, .098, .007), (-.050, .070, .012), (-.040, .052, .017), (-.036, .046, .021), (-.036, .044, .022)]); Z = np.array([0, .028, .075, .115, .150, .185])
    for s in (-1, 1):
        P = np.array([[(x0 + (x1 - x0) * u, s * h, z - (.012 * (2 * u - 1) ** 2 if i == 0 else 0)) for u in np.linspace(0, 1, 7)] for i, ((x0, x1, h), z) in enumerate(zip(prof, Z))]); P = ruka.put(P, M); k.grid(P, FLAT, col=k.under(BLADE, .9), smooth=True); k.brush(P, BLADE, .040, .0095, 2.6, 1, .10, shine=.55, face=.05, out=s, paint=lambda u, v, c: c * np.where(u < .16, 1.55, np.where(u > .8, .72, 1.))[:, None])
    k.bar((.004, 0, .187), (.080, .046, .012), ('#5f666a', '#72797d'), M, .002, 5., 12, 4, L=.03, W=.009, cover=2., shine=.4)
    for x in (-.0375, .045): k.bar((x, 0, .150), (.008, .043, .075), ('#565d61', '#697074'), M, .002, 5., 10, 4, L=.03, W=.008, cover=2., shine=.3)
    pts = ruka.curve([(-.050, 0, .150), (.06, 0, .150), (.24, 0, .138), (.42, 0, .150), (.56, 0, .140), (.63, 0, .120)], 13); r = np.interp(np.linspace(0, 1, 13), [0, .15, .5, .85, .95, 1], [.0195, .0185, .0165, .0175, .0215, .017]); k.pipe(pts, r, ('#a98a62', '#9a7b55', '#b89a70', '#8f7350'), M, 11, WOOD, L=.075, W=.0095, cover=2.6, shine=.12)
    k.disc(ruka.put(pts[-1], M), nrm(M[:3, :3] @ np.array([1., 0, -.3])), .0165, '#b99a6c', None, False, 10)


AXE = at(.05, -.03, .435, 0, -.62, 2.75)      # как топор сидит в пне: топорище кверху


@thing
def topor_v_pne(): k = Live(502, .06, .010, 2.2); axe(k, AXE); return k


@thing
def sneg_pen():
    """шапка на срезе, у топора ямка"""
    k = Live(503, .075, .019, 2.); d = (AXE[:3, :3] @ np.array([1., 0, 0]))[:2]; d = d / np.linalg.norm(d); cap(k, .350, .345, .235, 3, .01, 0, 3.2, lambda X, Y: 1 - .30 * np.exp(-((X - .05) ** 2 + (Y + .03) ** 2) / .012)); return k


@thing
def sneg_topor():
    """полоска снега на топорище и на обухе"""
    k = Live(504, .05, .012, 2.2); q = ruka.put(ruka.curve([(.07, 0, .150), (.24, 0, .138), (.42, 0, .150), (.56, 0, .140), (.62, 0, .124)], 15), AXE); t = np.linspace(0, 1, 15); k.pipe(q + np.array([0, 0, .028]), .0165 * np.sin(math.pi * np.clip(t * .92 + .05, 0, 1)) ** .5, FIRN, None, 9, L=.05, W=.013, cover=2.4)
    e = ruka.put([(0, 0, .19)], AXE)[0]; k.lump(e + [0, 0, .008], (.048, .040, .030), FIRN, L=.04, W=.013); return k


@thing
def listya_duba():
    """палый дубовый лист и щепа вокруг пня"""
    k = Live(505, .05, .010, 1.6); g = k.g; n = 210; a = g.uniform(0, TAU, n); r = .42 + 1.65 * g.uniform(0, 1, n) ** .8; cols = ('#8a5a2c', '#a06a30', '#754a28', '#b57f3a', '#6a452a', '#9c7038')
    for t, q in zip(a, r): b = g.uniform(0, TAU); k.leaf((q * math.cos(t), q * math.sin(t), .055 + .03 * g.random()), (math.cos(b), math.sin(b), g.uniform(-.12, .18)), (g.normal(0, .25), g.normal(0, .25), 1.), g.uniform(.085, .135), g.uniform(.050, .075), k.one(cols), fold=g.uniform(.05, .25))
    k.litter(.35, -.35, .75, 85, ('#c4a06a', '#b08d5e', '#d6b681'), .070, .024, .055); k.litter(-.2, .5, .5, 30, ('#c4a06a', '#b08d5e'), .055, .020, .055); return k


# столб у большой дороги
VW, VH = .23, 2.12
@thing
def stolb():
    """верстовой столб вблизи: косые полосы краской по тёсу, где-то облезло; наверху кровелька, доска с верстами. Доской смотрит в минус y"""
    k = Live(511, .080, .0135, 2.0); g = k.g; slope = .62; W = VW
    k.bar((0, 0, .62), (W - .012, W - .012, 1.7), ('#6d6153', '#7a6d5d', '#61564a'), None, .004, 9., 20, 9, L=.12, W=.016, cover=1.0, kind=WOOD); k.bar((0, 0, 1.45), (W - .012, W - .012, 1.34), ('#6d6153', '#7a6d5d'), None, .003, 9., 20, 7, L=.12, W=.016, cover=1.0, kind=WOOD)
    INK, LIME, OCHRE = ('#2a2623', '#33302c', '#231f1d'), ('#d9d3c4', '#e4dfd2', '#cdc6b5'), ('#a5432f', '#93392a')
    wear = lambda u, v, c: np.where((ruka.noise(np.c_[u * 5, v * 5, u * 0 + s_], s_, 1.6) > .78)[:, None], c * .55 + np.array(lin('#6f6354')) * .45, c)
    for f in range(4):
        M = at(0, 0, 0, 0, 0, f * math.pi / 2) @ at(0, -W / 2 - .001, 0); z = -1.2; i = 0
        while z < VH:
            h = (.215, .030, .175, .030)[i % 4]; col = (INK, OCHRE, LIME, OCHRE)[i % 4]; s_ = f * 40 + i; d = f * W * slope; X = np.linspace(-W / 2, W / 2, 7); lo = np.clip(z + (X + W / 2) * slope + d, .30, VH); hi = np.clip(z + h + (X + W / 2) * slope + d, .30, VH); i += 1; z += h
            if (hi - lo).max() < .012: continue
            V = np.linspace(0, 1, 4)[:, None]; P = ruka.put(np.stack([np.tile(X, (4, 1)), np.zeros((4, 7)), lo + (hi - lo) * V], -1), M); k.grid(P, FLAT, col=k.under(col, .95), smooth=True); keep = (lambda u, v, a=lo, b=hi: np.interp(v, np.linspace(0, 1, 7), b - a) > .010)
            k.brush(P, col, .050 if h > .1 else .035, .0125 if h > .1 else .008, 2.4, 1, .05, face=.04, out=-1, paint=wear, keep=keep)
    for zz, w, h, c in ((VH + .018, W + .075, .036, INK), (VH + .052, W + .035, .034, LIME)): k.bar((0, 0, zz), (w, w, h), c, None, .003, 8., 20, 5, L=.06, W=.012, cover=2.)
    e = (W + .13) / 2; top = VH + .245; zb = VH + .070
    for f in range(4):      # кровелька на четыре ската
        M = at(0, 0, 0, 0, 0, f * math.pi / 2); a = np.linspace(0, 1, 6)[:, None]; b = np.linspace(-1, 1, 6); P = ruka.put(np.stack([e * (1 - .97 * a) * b, -e * (1 - .97 * a) * np.ones(6), zb + (top - zb) * (a ** .86) * np.ones(6)], -1), M); k.grid(P, FLAT, col=k.under(INK), smooth=True); k.brush(P, ('#38332f', '#443e38', '#2b2724'), .055, .0135, 2.2, 0, .08, out=-1)
    k.lump((0, 0, top + .035), (.042, .042, .046), ('#b58a3c', '#c99c4a', '#9c7532'), L=.03, W=.010, shine=.35)
    # доска: ФАТЕЖЪ 17
    y0 = -W / 2 - .034; k.bar((0, y0, 1.52), (.62, .034, .40), k.near('#ded8c9'), None, .004, 9., 14, 6, L=.09, W=.0145, cover=2.2)
    for a, b in (((-.295, 1.335), (.295, 1.335)), ((-.295, 1.705), (.295, 1.705)), ((-.295, 1.335), (-.295, 1.705)), ((.295, 1.335), (.295, 1.705))): k.trail([(a[0], y0 - .020, a[1]), (b[0], y0 - .020, b[1])], [(0, -1., 0)] * 2, INK, .05, .0085, 0)
    def letter(q, w):      # одна черта буквы одним мазком: из коротких мазков вблизи буквы рвутся
        for (x0, z0), (x1, z1) in zip(q, q[1:]):
            l = math.hypot(x1 - x0, z1 - z0) / 2 + w * .6; q0 = ((x0 + x1) / 2, y0 - .031, (z0 + z1) / 2); [k.stroke(q0, (x1 - x0, 0, z1 - z0), (0, -1., 0), INK[i], l, w, 0, .02) for i in (0, 2, 0)]
    def word(t, x, z, sz, w):
        for ch in t:
            for L_ in GLYPHS.get(ch, ()): letter([(x + u * sz * .78, z + v * sz) for u, v in L_], w)
            x += sz * .90
    word('ФАТЕЖЪ', -.248, 1.580, .092, .0066)
    for L_ in ([(-.105, 1.505), (-.055, 1.545), (-.055, 1.375)], [(.005, 1.542), (.115, 1.542), (.045, 1.375)]): letter(L_, .0115)
    for x in (-.26, .26): k.lump((x, y0 - .018, 1.52), (.010, .006, .010), IRONS, L=.01, W=.006)
    # камни у подножия
    for i in range(13): a = i * TAU / 13 + g.uniform(-.15, .15); r = .20 + .06 * g.random(); s = g.uniform(.055, .10); k.lump((r * math.cos(a), r * math.sin(a), .035), (s, s * .8, s * .62), ('#8d877c', '#9b958a', '#7b766d'), L=.05, W=.014, wob=.09)
    k.dabs = [q for q in k.dabs if len(q)]; k.touch(0, 0, .02, .34, dark=.9); return k


@thing
def sneg_stolb():
    """шапка на кровельке и полоски на доске и на карнизе"""
    k = Live(512, .06, .016, 2.); e = (VW + .13) / 2; t = np.linspace(0, TAU, 29); q = np.linspace(0, 1, 9)[:, None]; sq = np.maximum(np.abs(np.cos(t)), np.abs(np.sin(t))) ** -.72; R = e * 1.06 * q * sq; Z = VH + .075 + (1 - q) ** 1.0 * .20 + .105 * (1 - q ** 3.4) ** .6; P = np.stack([R * np.cos(t), R * np.sin(t), Z * np.ones(29)], -1); firn(k, P, .06, .016)
    y0 = -VW / 2 - .034; w = np.linspace(-1, 1, 15); h = .058 * (1 - np.abs(w) ** 3.4) ** .6 * (1 + .12 * np.sin(w * 7)); a = np.linspace(0, math.pi, 8)[:, None]; P = np.stack([np.tile(.315 * w, (8, 1)), y0 - .036 * np.cos(a) * np.ones(15), 1.712 + h * np.sin(a)], -1); firn(k, P, .06, .014, out=-1); return k


@thing
def nalip():
    """снег, прибитый ветром к одной стороне столба. Наветренная сторона плюс x"""
    k = Live(513, .06, .016, 2.); g = k.g
    for i, (z, y, a, b) in enumerate(((.34, 0, .13, .34), (.78, .015, .11, .22), (1.10, -.02, .12, .17), (1.42, .02, .10, .20), (1.74, -.01, .115, .16), (1.98, .01, .10, .10))): k.lump((VW / 2 + .002, y, z), (.024 + .02 * (z < .5), a * .92, b), FIRN, L=.055, W=.016, wob=.14, cover=2.)
    return k


# скамейка с ведром на склоне
LH = .46
@thing
def lavka():
    """скамейка у нового двора: тёсаная доска на двух столбиках, врытых в склон. Склон падает в плюс y"""
    k = Live(521, .11, .0135, 1.9); g = k.g
    k.bar((0, 0, LH - .028), (1.36, .32, .056), ('#b0906a', '#a3835c', '#bd9e76', '#97784f'), at(0, 0, 0), .006, 8., 18, 12, L=.15, W=.0135, cover=2.4, kind=WOOD)
    for x in (-.46, .47): k.pipe([(x, 0, -.55), (x, .004, .1), (x, 0, LH - .05)], [.082, .076, .074], ('#7d6950', '#8c775c', '#6e5b45'), None, 13, WOOD, .05, .10, .014, 1.8)
    for x, y in ((-.46, .07), (-.45, -.06), (.47, .06), (.48, -.07)): k.lump((x, y, LH + .001), (.009, .009, .004), IRONS, L=.01, W=.006)
    for x, y, L_ in ((-.33, .05, .13), (.20, -.09, .10)): k.trail([(x - L_, y, LH + .003), (x + L_, y + .012, LH + .003)], [(0, 0, 1.)] * 2, ('#6b5238',), .05, .0042, .1)
    for x in (-.46, .47): k.touch(x, 0, .02, .15, dark=.85)
    k.touch(0, .02, .015, .72, .24, dark=.45); return k


@thing
def vedro_na_lavke():
    """полное ведро: клёпка, два обруча, железная дужка лежит набок. Вода отдельно (zima.js)"""
    k = Live(522, .060, .0105, 2.0); tub(k, 0, 0, .128, .168, .29, '#a98c68', None, (.17, .80), 15)
    for s in (-1, 1): k.bar((s * .176, 0, .272), (.016, .050, .075), IRONS, None, .002, 5., 10, 4, L=.03, W=.009, cover=2., shine=.2)
    k.pipe([(.180 * math.cos(t), -.062 - .125 * math.sin(t), .285 - .045 * math.sin(t)) for t in np.linspace(0, math.pi, 13)], .0075, IRONS, None, 8, L=.05, W=.009, shine=.3); k.touch(0, 0, .006, .165, dark=.85); return k


@thing
def sneg_lavka():
    """снег на доске, у ведра обтаяло"""
    k = Live(523, .08, .018, 2.); u = np.linspace(0, 1, 9)[:, None]; t = np.linspace(0, TAU, 41); c, s = np.sign(np.cos(t)) * np.abs(np.cos(t)) ** .34, np.sign(np.sin(t)) * np.abs(np.sin(t)) ** .5; X, Y = .70 * u * c, .178 * u * s; Z = .125 * (1 - u ** 4.5) ** .6 * (1 + .10 * np.sin(X * 6 + 1) + .05 * np.sin(X * 15)); Z = Z * (1 - .55 * np.exp(-((X - .16) ** 2 + Y ** 2) / .030)); firn(k, np.stack([X, Y, Z], -1), .085, .018); return k


@thing
def sneg_vedro():
    """снег в ведре поверх льда, чуть выше края"""
    k = Live(524, .05, .014, 2.); cap(k, .150, .150, .125, 5, p=3.0); return k


@thing
def sneg_obod():
    """снег на ободе ведра"""
    k = Live(525, .035, .010, 2.2); t = np.linspace(0, TAU, 33); a = np.linspace(0, math.pi, 7)[:, None]; h = .026 * (1 + .25 * np.sin(3 * t + 1) + .15 * np.sin(5 * t)); r = .158 - .020 * np.cos(a); firn(k, np.stack([r * np.cos(t), r * np.sin(t), .002 + h * np.sin(a)], -1), .035, .010, out=-1); return k


@thing
def sosulki():
    """сосульки под доской. Ноль у верхнего конца, растут вниз"""
    k = Live(526, .035, .0075, 2.4); g = k.g
    for x in (-.61, -.55, -.42, -.30, -.25, -.11, .02, .07, .27, .33, .44, .58, .63): L_ = g.uniform(.05, .155); y = -.158 + g.uniform(-.004, .004); k.pipe([(x, y, 0), (x + .002, y, -L_ * .5), (x, y, -L_)], [.0115, .0075, .0015], ('#a9bfd2', '#c5d6e4', '#e4eef5'), None, 8, L=.03, W=.0065, cover=2.2, shine=.6)
    return k


@thing
def list_v_vode():
    """один жёлтый лист: плавает в ведре"""
    k = Live(527, .02, .007, 2.); k.leaf((-.035, 0, .004), (1., 0, .02), (0, .1, 1.), .078, .052, '#c98f33', fold=.10); k.leaf((-.034, 0, .0055), (1., 0, .02), (0, .1, 1.), .070, .040, '#dba94a', fold=.10); k.trail([(-.058, 0, .006), (.03, 0, .008)], [(0, 0, 1.)] * 2, ('#8a5a24',), .02, .0022, 0); return k


@thing
def shchel():
    """трещина в земле поперёк склона: тёмная щель, край осел. Вдоль x, склон падает в плюс y"""
    k = Live(528, .10, .020, 1.8); g = k.g; x = np.linspace(-2.3, 2.3, 60); c = .10 * np.sin(x * 1.7) + .06 * np.sin(x * 4.1 + 1) + np.cumsum(g.normal(0, .010, 60)); c -= c.mean(); w = .062 * np.clip(1 - np.abs(x / 2.3) ** 2.2, 0, 1) * (1 + .35 * np.sin(x * 5.3))
    P = np.stack([np.stack([x, c - w, np.full(60, .075)], -1), np.stack([x, c, np.full(60, .060)], -1), np.stack([x, c + w, np.full(60, .066)], -1)], 1); k.grid(P, FLAT, col=lin('#1a1310'), smooth=True); k.brush(P, ('#1b1411', '#241a15', '#140f0d'), .10, .028, 2.4, 0, .06, out=1); k.brush(P, ('#1b1411', '#241a15', '#140f0d'), .10, .028, 1.2, 0, .06, out=-1)
    for s, cols in ((-1, ('#7a5a45', '#8a6a52', '#6a4c3a')), (1, ('#54392c', '#614536', '#493127'))):
        k.trail(np.c_[x[4:-4], (c + s * (w + .012))[4:-4], np.full(52, .080)], np.tile([0, -s * .3, 1.], (52, 1)), cols, .075, .017, .12)
        for i in range(46): j = g.integers(5, 55); r = g.uniform(.012, .034); k.lump((x[j] + g.normal(0, .03), c[j] + s * (w[j] + .03 + abs(g.normal(0, .05))), .070 + r * .4), (r, r * .85, r * .7), cols, L=.03, W=.011, wob=.12)
    for j, s, L_ in ((14, 1, .55), (30, -1, .42), (43, 1, .48)): q = np.array([[x[j], c[j], .078], [x[j] + .09, c[j] + s * L_ * .5, .078], [x[j] + .05, c[j] + s * L_, .078]]); k.trail(q, np.tile([0, 0, 1.], (3, 1)), ('#231914', '#2b1f19'), .07, .012, .1)
    return k


def finish(k):
    """нормали наружу: где с изнанки неба видно больше, там грань вывернута; мягкая тень по обе стороны"""
    m = arrays(k, KINDS); p, n, tri = m['p'], m['n'], m['i']; ao, f1 = occlusion(p, n, p, tri, 48); back, f2 = occlusion(p, -n, p, tri, 48); bad = f2 > f1 + .10; n = np.where(bad[:, None], -n, n); ao = np.where(bad, back, ao); wood = m['mat'] == WOOD
    col = np.clip(m['col'] * np.where(wood, .74 + .52 * m['var'], 1.)[:, None], 0, 1); return p, n, col, np.clip(ao, 0, 1), m['uv'], m['mat'], tri


def main():
    pk = Pack(); kinds = {}; only = sys.argv[2].split(',') if len(sys.argv) > 2 else None; total = 0; had = {}
    # python prep/veshchi.py ВЫХОД имя,имя: переделать только эти вещи, остальные взять из прошлого veshchi.bin там же. Быстро, пока вещь подбирают; напоследок собрать всё без имён
    if only: raw = gzip.decompress(open(os.path.join(K.OUT, 'veshchi.bin'), 'rb').read()); n = int.from_bytes(raw[:4], 'little'); had = json.loads(raw[8:8 + n]); body = raw[8 + n:]
    for name, f in MODELS.items():
        if only and name not in only and name in had['veshchi']:
            for key, h in had.items():
                if key.rsplit('.', 1)[0] == name and isinstance(h, dict) and 'o' in h: pk.add(key, np.frombuffer(body, '<' + h['t'], h['n'] * h['c'], h['o']), h['c'], h['norm'])
            kinds[name] = had['veshchi'][name]; continue
        lib.R = A.R = np.random.default_rng(len(name) * 7 + 1); obozy.lib.R = lib.R; k = f(); p, n, c, ao, uv, kind, tri = finish(k); steps = [tri] + [lighter(p, n, np.sqrt(c), tri, e) for e in ERR[1:]]; steps = [t if len(t) else tri[:1] for t in steps]; lo, hi = p.min(0), p.max(0); half = float(np.abs(p).max()); hand = getattr(k, 'dabs', None)
        if hand: half = max(half, float(max(np.abs(q[:, :3]).max() for q in hand)))
        hand = ruka.finish(k, lambda q: u8(srgb8(q)), lambda q, m: occlusion(q, m, p, tri, 48)[0], half)
        uv = uv - np.floor(uv.min(0)); uv = np.where(np.abs(uv) > 60, uv % 60, uv)
        pk.add(name + '.p', np.c_[np.round(to_three(p / half) * 32767), kind * 1000].astype('<i2'), 4, True); pk.add(name + '.u', np.round(uv * 500).astype('<i2'), 2); pk.add(name + '.n', np.c_[s8(to_three(n)), np.zeros(len(p), np.int8)], 4, True); pk.add(name + '.c', np.c_[u8(srgb8(c)), u8(ao)], 4, True); pk.add(name + '.i', np.concatenate(steps).astype('<u2').ravel(), 1); assert len(p) < 65536, name
        if hand: pk.add(name + '.d', hand[0], 4, True); pk.add(name + '.k', hand[1], 4, False); pk.add(name + '.t', hand[2], 1)
        kinds[name] = dict(half=round(half, 5), n=[len(t) for t in steps], box=[[round(float(v), 2) for v in lo], [round(float(v), 2) for v in hi]]); total += len(tri); print(f'  {name:18s} точек {len(p):6d}, треугольников {[len(t) for t in steps]}, размер {np.round(hi - lo, 2)}' + (f', мазков {len(hand[1]) // 2}, пятен {len(hand[2])}' if hand else ''), flush=True)
    print('всего треугольников', total); pk.meta('veshchi', kinds); pk.save('veshchi.bin')


if __name__ == '__main__': main()

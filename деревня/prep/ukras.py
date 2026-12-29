"""Украшения каменных построек: башенка над барским домом, вазы, лепнина, круглый подъезд с цветником; у церкви вазы, окошки в куполе, главка над алтарём.
Меняются с годами: виноград на стенах растёт весь век, цветник к 1898-му зарастает, стриженые кусты дичают, у церкви прибавляются могилы священников.
Оси те же, что в kamen.py: x вдоль, y вглубь, z вверх, лицом в сторону минус y."""
import math
import numpy as np
from lib import lin, nrm, place
from assets import mi
import kamen as K
from kamen import P, TAU, TRIM, STONE, GREEN, WALL, box, side, strip, outline, window, column

DIRT = '#5a4636'


# ---------------------------------------------------------------- мелкие части
def urn(mb, M, x, y, z, h, col, tip=None):
    """каменная ваза с крышкой. tip: на сколько покосилась"""
    A = M @ place(x, y, z); A = A @ lean(tip) if tip else A
    mb.lathe([(r * h, q * h) for r, q in ((.0, 0), (.24, 0), (.24, .07), (.09, .13), (.08, .2), (.2, .29), (.35, .45), (.39, .62), (.33, .69), (.37, .73), (.2, .8), (.07, .88), (.09, .94), (.0, 1))], 12, P, col=col, M=A)


def lean(a, axis=1):
    c, s = math.cos(a), math.sin(a); R = np.eye(4); i, j = (0, 2) if axis else (1, 2); R[i, i], R[i, j], R[j, i], R[j, j] = c, s, -s, c; return R


def rust(mb, A, x0, x1, z0, z1, holes, col, out=.045, step=.46, gap=.055):
    """руст: стена рядами, как из больших камней. holes: окна и двери [x0, x1, z0, z1], их обходим"""
    n = max(1, round((z1 - z0) / step)); s = (z1 - z0) / n
    for i in range(n):
        a, b = z0 + i * s, z0 + (i + 1) * s - gap; cuts = sorted((p, q) for p, q, u, v in holes if u < b and v > a); x = x0
        for p, q in cuts + [(x1, x1)]:
            if p - x > .12: box(mb, A, x, p, -out, .03, a, b, col, var=.5)
            x = max(x, q)


def swag(mb, A, x0, x1, z, sag, out, col, r=.06):
    """лепная гирлянда: провисает между двумя розетками"""
    t = np.linspace(0, 1, 9); Q = np.c_[x0 + (x1 - x0) * t, np.full(9, -out), z - sag * 4 * t * (1 - t)]; mb.tube(Q, r * (.6 + 1.6 * t * (1 - t) * 2), 6, P, col=col, M=A)
    for x in (x0, x1): mb.lathe([(.0, 0), (r * 1.7, .01), (r * 1.5, .06), (.0, .09)], 8, P, col=col, M=A @ place(x, -out + .05, z) @ lean(math.pi / 2, 0))


def leaves(mb, M, C, N, size, cols, g, tilt=.55, long=1., shade=.16):
    """листья или лепестки: C середины, N куда смотрят, size размеры, cols краски"""
    C = np.asarray(C, float); k = len(C)
    if not k: return
    N = np.broadcast_to(np.asarray(N, float), (k, 3)); n = nrm(N + g.normal(0, tilt, (k, 3))); a = nrm(np.cross(n, g.normal(size=(k, 3)))); b = np.cross(n, a); size = np.broadcast_to(size, (k,)) * g.uniform(.7, 1.3, k)
    U = np.array([(0, -1), (.6, -.3), (.48, .5), (0, 1), (-.48, .5), (-.6, -.3)]) * [1, long]; V = C[:, None] + size[:, None, None] * (U[None, :, :1] * a[:, None] + U[None, :, 1:] * b[:, None])
    c = np.array([lin(q) for q in cols])[g.integers(0, len(cols), k)] * g.uniform(1 - shade, 1 + shade, (k, 1)); i = np.arange(k)[:, None] * 6
    mb.add(V.reshape(-1, 3), np.concatenate([i + [0, 1, 2], i + [0, 2, 3], i + [0, 3, 4], i + [0, 4, 5]]), P, col=np.repeat(np.clip(c, 0, 1), 6, 0), M=M)


def bush(mb, M, c, r, n, size, cols, g, core='#2c3d26', top=None, tn=0, ts=.1):
    """куст: тёмная середина и листья по поверхности. top: краски цветов, tn сколько их"""
    c, r = np.asarray(c, float), np.asarray(r, float); t = np.linspace(0, math.pi, 7); mb.lathe([(math.sin(q) * .82, -math.cos(q) * .82) for q in t], 9, P, col=core, M=M @ place(*c) @ np.diag([*r, 1.]))
    for k, s, q, o in ((n, size, cols, 1.), (tn, ts, top, 1.06)):
        if k: d = nrm(g.normal(size=(k, 3)) + [0, 0, .25]); leaves(mb, M, c + d * r * o * g.uniform(.88, 1.1, (k, 1)), d, s, q, g)


def cone(mb, M, x, y, h, r, g, how):
    """стриженый куст пирамидой. how: 'стрижен', 'зарос', 'укрыт' на зиму соломой"""
    A = M @ place(x, y)
    if how == 'укрыт':
        mb.lathe([(r * .95, -.2), (r, .12), (r * .92, h * .35), (r * .55, h * .72), (r * .16, h * .97), (r * .3, h * 1.12), (.02, h * 1.1)], 11, P, col='#a88d58', M=A); k = 170; t = g.random(k) ** 1.4; q = g.uniform(0, TAU, k); d = np.c_[np.cos(q), np.sin(q), np.full(k, .3)]
        leaves(mb, A, np.c_[np.cos(q) * r * (1.02 - .84 * t), np.sin(q) * r * (1.02 - .84 * t), t * h], d, .14, ['#c4a868', '#a3874f', '#b89a5c'], g, .3, 1.7); [mb.lathe([(r * (1.05 - .84 * u), h * u - .03), (r * (1.09 - .84 * u), h * u), (r * (1.05 - .84 * u), h * u + .03)], 11, P, col='#6b5536', M=A) for u in (.3, .66)]; return
    wild = how == 'зарос'; mb.lathe([(r * .7, .0), (r * .88, .25), (r * .5, h * .55), (.03, h * .95)], 9, P, col='#26391f', M=A); k = 330; t = g.random(k) ** 1.35; q = g.uniform(0, TAU, k); w = r * (1 - .93 * t) * (1 + (g.normal(0, .22, k) + .25 * np.sin(q * 2 + t * 7) if wild else g.normal(0, .03, k)))
    leaves(mb, A, np.c_[np.cos(q) * w, np.sin(q) * w, .1 + t * h * (1.08 if wild else 1.)], np.c_[np.cos(q), np.sin(q), np.full(k, .45)], .13 if wild else .1, ['#47662f', '#38552a', '#5a7a38', '#2f4a27'], g)


def vine(mb, A, stems, holes, look, g):
    """виноград на стене. stems: [x у земли, докуда вырос, на сколько разошёлся в стороны, сдвиг верха]; look: май, август, октябрь; в других месяцах листьев нет, и винограда не видно"""
    green = {'май': ['#6f9440', '#5c8238', '#83a650', '#4c7032'], 'август': ['#47682f', '#38562a', '#5b7c38', '#2f4926'], 'октябрь': ['#8e2f2a', '#a8432f', '#6f2428', '#b8602f', '#7a3a2a']}.get(look)
    if not green: return      # голые плети тонут в пилястрах, и на стене остаются обрывки, похожие на трещины
    free = lambda q: np.array([not any(a - .04 < u < b + .04 and c < w < d for a, b, c, d in holes) for u, _, w in q], bool)
    for x, h, wide, dx in stems:
        n = max(5, int(h / .5)); t = np.linspace(0, 1, n); path = np.c_[x + dx * t + np.cumsum(g.normal(0, .07, n)), np.full(n, -.07), .05 + h * t]; mb.tube(path, .05 * (1 - .75 * t), 5, P, col='#5b4636', M=A); shoots = [path]
        for _ in range(int(h * 1.5 + wide * 2)):      # боковые плети
            i = g.integers(1, n); s = g.choice((-1, 1)); m = 5; u = np.linspace(0, 1, m); l = g.uniform(.35, 1.) * wide * (.45 + .55 * math.sin(math.pi * min(1, t[i] * .9 + .1))); q = np.c_[path[i, 0] + s * l * u, np.full(m, -.06), np.minimum(path[i, 2] + g.uniform(-.1, .5) * l * u - .25 * l * u ** 2, h + .1)]; shoots.append(q); mb.tube(q, .022 * (1 - .6 * u), 4, P, col='#5b4636', M=A)
        for q in shoots:
            l = np.linalg.norm(np.diff(q, axis=0), axis=1).sum(); k = int(l * 64); u = g.uniform(0, len(q) - 1.001, k); i = u.astype(int); f = (u - i)[:, None]; p = q[i] * (1 - f) + q[i + 1] * f + np.c_[g.normal(0, .19, k), -g.uniform(.0, .2, k), g.normal(0, .17, k)]; p = p[p[:, 2] < h + .25]; p = p[free(p)]
            leaves(mb, A, p, (0, -1, .35), .135, green, g, .45, 1.05)


# ---------------------------------------------------------------- усадьба
def manor(mb, part, M, vid, year, look):
    """всё, что наросло на доме: башенка, лепнина, вазы, виноград. look: месяц года"""
    M = np.asarray(M, float); worn = vid == 'ветхая'; g = np.random.default_rng(1800); white, OCHRE, ROOF = ('#efe9db', '#d9b873', '#54806b') if worn else (TRIM, '#e3bd6b', '#3f7d62'); X, Y, d = 6.9, 4.9, 3.0
    # ---- бельведер: квадратное основание за фронтоном, круглая беседка с окнами и колоннами, купол, флюгер
    B = M @ place(0, .5); part('бельведер', B); h = 2.3; box(mb, B, -h, h, -h, h, 8.4, 10.5, OCHRE); K.belt(mb, B, h, h, 10.4, ((.06, .14), (.18, .12), (.28, .08)), white); r = 1.8
    mb.lathe([(r + .36, 10.7), (r + .36, 11.0), (r + .1, 11.05)], 28, P, col=white, M=B); mb.lathe([(r, 11.0), (r, 13.3)], 28, P, col=OCHRE, M=B); mb.lathe([(r + .02, 13.2), (r + .26, 13.22), (r + .26, 13.45), (r + .4, 13.55), (r + .5, 13.68), (r + .5, 13.78), (r - .1, 13.8)], 28, P, col=white, M=B)
    for k in range(8):
        window(mb, B @ place(0, 0, 0, k * TAU / 8) @ place(0, -r - .035), 0, 11.35, .74, 1.6, True, .1, .07, (2, 2), kind='boards' if worn and k in (3, 6) else 'dark' if worn and k == 1 and year > 1890 else 'glass', trim=white); column(mb, B @ place(0, 0, 0, (k + .5) * TAU / 8), 0, -r - .16, 11.05, 13.24, .115, white, 9)
    p, z = K.dome(mb, B, r + .28, 13.78, 1.75, ROOF, 12, 24); V = B @ place(0, 0, z - .05) @ lean(.16 if worn else 0); mb.lathe([(p + .16, -.05), (p + .1, .1), (.2, .16), (.16, .4), (.25, .55), (.16, .72), (.03, .8)], 10, P, col=white, M=V); mb.cyl((0, 0, .7), (0, 0, 2.5), .035, .02, 5, mi['iron'], M=V)
    W = V @ place(0, 0, 0, .5); mb.poly([(.05, 1.75), (.95, 1.88), (.72, 2.03), (.95, 2.2), (.05, 2.3)], .03, P, col='#6a5a3a' if worn else '#b58b3c', M=W); mb.lathe([(.01, 2.42), (.08, 2.5), (.01, 2.58)], 7, mi['gold'], M=V)
    # ---- портик: лепнина во фронтоне, сухарики по скатам, триглифы, вазы на углах
    O = M @ place(0, -Y); part('manor', O @ place(0, -1.5)); F = O @ place(0, -d - .32); q = 2.17 / 5.0
    for s in (-1, 1):
        swag(mb, F, s * 1.25, s * 2.35, 8.98, .2, .04, white, .055); swag(mb, F, s * 2.35, s * 3.5, 8.74, .13, .04, white, .045)
        for i in range(13): x = .35 + i * .37; mb.box((s * x, -.08, 10.31 - q * x - .13), (.19, .16, .15), P, rot=(0, s * math.atan(q), 0), col=white, M=F)
        box(mb, O, min(s * 4.72, s * 5.32), max(s * 4.72, s * 5.32), -d - .28, -d + .32, 8.2, 8.98, white); box(mb, O, min(s * 4.66, s * 5.38), max(s * 4.66, s * 5.38), -d - .34, -d + .38, 8.98, 9.06, white)
        if not (worn and s > 0): urn(mb, O, s * 5.02, -d + .02, 9.06, 1.05, white, .13 if worn else None)      # правую вазу сняли, когда она треснула
    for x in np.linspace(-4.55, 4.55, 11): [box(mb, O, x + e - .05, x + e + .05, -d - .35, -d - .28, 7.38, 7.74, white) for e in (-.13, 0, .13)]
    # ---- середина: низ под руст, под окнами второго этажа лепные доски
    part('manor', M); low = '#d4b06a' if worn else '#e8c67c'
    for k in range(4):
        A = side(M, k, X, Y); L = X if k % 2 == 0 else Y; xs = (-5.65, -3.0, 3.0, 5.65) if k % 2 == 0 else (2.6,); holes = [(x - .82, x + .82, 1.5, 4.4) for x in xs] + ([(-1.12, 1.12, 0, 4.5)] if k % 2 == 0 else []); rust(mb, A, -L + .05, L - .05, 1.1, 4.32, holes, low, .04); box(mb, A, -L, L, -.10, .03, 4.36, 4.5, white)
        for x in xs: box(mb, A, x - .56, x + .56, -.05, .03, 4.68, 5.08, white); swag(mb, A, x - .42, x + .42, 4.98, .15, .09, white, .04)
    # ---- крылья: посередине фронтончик с круглым окном, над средними окнами треугольные козырьки
    for s in (-1, 1):
        Q = M @ place(s * (X + 5.75), .5); part('manor', Q); A = side(Q, 0, 5.9, 3.95); k = .95 / 2.7; mb.poly([(-2.7, 5.6), (2.7, 5.6), (0, 6.55)], .3, P, col=OCHRE, M=A @ place(0, -.12)); window(mb, A @ place(0, -.27), 0, 5.72, .74, .37, True, .09, .06, (2, 1), trim=white)
        for e in (-1, 1): L = np.array([(e * 3.05, 5.58), (0, 5.58 + 3.05 * k)]); strip(mb, A, L, L + [0, .17], -.52, 2.3, white); strip(mb, A, L + [0, .17], L + [0, .25], -.6, 2.6, ROOF); K.pilaster(mb, A, e * 3.03, 1.06, 4.85, .42, .11, white)
        for x in (-1.517, 1.517):
            for e in (-1, 1): L = np.array([(x + e * .78, 4.22), (x, 4.56)]); strip(mb, A, L, L + [0, .1], -.24, .05, white)
            mb.poly([(x - .74, 4.2), (x + .74, 4.2), (x, 4.54)], .16, P, col=white, M=A @ place(0, -.03))
    # ---- виноград посадили в 1820-х: от пары плетей до целой стены
    age = {1837: 0, 1861: 1, 1873: 2, 1886: 3, 1898: 4}.get(year)
    if age is None: return
    wing = [(x - .75, x + .75, 1.5, 4.3) for x in (-4.55, -1.517, 1.517, 4.55)]; g = np.random.default_rng(77)
    for s in (-1, 1):
        Q = M @ place(s * (X + 5.75), .5); part('manor', Q); A = side(Q, 0, 5.9, 3.95); near = -s * 5.45      # угол у середины дома
        grown = [[(near, 2.4, .5, .1)], [(near, 4.6, 1.2, .1), (s * 3.03, 2.6, .6, 0)], [(near, 5.0, 1.5, .1), (s * 3.03, 4.4, 1.2, .1)], [(near, 5.3, 2.0, .2), (s * 3.03, 5.2, 1.9, .1), (-s * 3.03, 4.6, 1.3, 0)], [(near, 5.7, 2.3, .3), (s * 3.03, 5.6, 2.3, .1), (-s * 3.03, 5.5, 2.0, 0), (0, 4.8, 1.5, .2)]][age]
        shut = [] if worn and s < 0 else wing; vine(mb, A, grown, shut if age < 4 else [(a + .28, b - .28, c + .3, e - .5) for a, b, c, e in shut], look, g)
    part('manor', M); A = side(M, 0, X, Y); tall = (0, 3.2, 5.0, 6.6, 7.4)[age]
    if tall: vine(mb, A, [(-6.45, tall, .5 + age * .2, .05), (6.45, tall * .8, .4 + age * .2, -.05)], [(x - .75, x + .75, a, b) for x in (-5.65, 5.65) for a, b in ((1.5, 4.4), (5.2, 6.9))], look, g)
    if age > 2:      # обвил крайние колонны портика; в апреле 1873-го голых плетей нет
        for x, top in ((-4.55, 2.2 + age * 1.1), (4.55, 1. + age * .7)):
            t = np.linspace(0, 1, 26); a = t * top * 1.7 + 1; q = np.c_[np.cos(a) * .47, np.sin(a) * .47, 1.1 + t * top]; C = O @ place(x, -d + .1); mb.tube(q, .03, 4, P, col='#5b4636', M=C)
            n = int(top * 105); u = g.uniform(0, 1, n); b = u * top * 1.7 + 1 + g.normal(0, .3, n); leaves(mb, C, np.c_[np.cos(b) * .5, np.sin(b) * .5, 1.1 + u * top + g.normal(0, .12, n)], np.c_[np.cos(b), np.sin(b), b * 0 + .3], .12, dict(август=['#47682f', '#38562a', '#5b7c38'], октябрь=['#8e2f2a', '#a8432f', '#6f2428'])[look], g, .4)


# что растёт на клумбе: [радиус круга, сколько, высота, размер, краски]; зелень leaf [сколько, высота, краски]
BEDS = {
    1800: dict(leaf=(330, .2, ['#5f8a3c', '#4d7434']), rows=[(1.95, 90, .3, .075, ['#efe9dc', '#e4d9c4']), (1.4, 70, .42, .085, ['#b4545c', '#c4706a']), (.9, 40, .5, .08, ['#d9b45a', '#e0c67c'])], pot=['#c4706a', '#efe9dc']),
    1837: dict(leaf=(420, .26, ['#4f7434', '#3f6230', '#64883e']), rows=[(2.0, 120, .34, .08, ['#f1ece0', '#e6dcc8']), (1.55, 100, .46, .09, ['#b8485c', '#c96474', '#a33a50']), (1.05, 70, .6, .09, ['#7f74a8', '#9488b8'])], pot=['#c96474', '#f1ece0', '#b8485c']),
    1861: dict(leaf=(330, .2, ['#6a9440', '#557c36']), rows=[(1.95, 70, .28, .07, ['#7f98b8', '#93a8c0']), (1.4, 46, .44, .085, ['#c07a68', '#e0d2b0'])], pot=['#e0d2b0', '#c07a68']),
    1873: dict(leaf=(90, .1, ['#6d8a40', '#5a763a']), rows=[(1.8, 16, .16, .05, ['#d8d8d0'])], pot=None),
    1886: dict(leaf=(210, .34, ['#7a6240', '#8a7048', '#655036']), rows=[(1.5, 20, .4, .07, ['#7a6684', '#8a7690'])], pot=None),
    1898: dict(leaf=(560, .42, ['#5a7438', '#6f8244', '#4a6230', '#84894c']), rows=[(1.6, 26, .62, .08, ['#c08a94', '#d2a4a8'])], pot=None)
}
RING = (0., -20.6)      # середина круглого подъезда в осях дома; дальше от крыльца, чем гурьба со снопом 1898 года


def court(mb, part, M, vid, year, look):
    """двор перед крыльцом: клумба с каменной вазой посреди круглого подъезда, стриженые кусты, скамейки, фонари"""
    M = np.asarray(M, float); worn = vid == 'ветхая'; g = np.random.default_rng(1819); white = '#e9e2d2' if worn else '#f4f0e6'; C = M @ place(*RING); part('цветник', C)
    mb.lathe([(2.22, -.4), (2.22, .2), (2.3, .27), (2.5, .27), (2.58, .2), (2.58, -.4)], 36, P, col=STONE, M=C); mb.lathe([(2.26, .12), (1.7, .22), (.8, .3), (.01, .32)], 24, P, col=DIRT, M=C)
    box(mb, C, -.46, .46, -.46, .46, 0, .5, white); box(mb, C, -.34, .34, -.34, .34, .5, 1.2, white); box(mb, C, -.42, .42, -.42, .42, 1.2, 1.3, white); bowl = [(.0, 0), (.24, 0), (.24, .06), (.1, .13), (.1, .24), (.34, .36), (.58, .56), (.68, .8), (.74, .84), (.72, .9), (.62, .88), (.0, .78)]
    down = year > 1890; mb.lathe(bowl, 14, P, col=white, M=C @ place(.95, .75, .52) @ lean(1.9) if down else C @ place(0, 0, 1.3))      # к 1898-му чаша лежит в траве
    bed = BEDS.get(year)
    if bed:
        n, h, cols = bed['leaf']; q, r = g.uniform(0, TAU, n), 2.2 * np.sqrt(g.uniform(.06, 1, n)); z = .3 - .1 * r / 2.2 + g.uniform(.2, 1, n) * h; leaves(mb, C, np.c_[np.cos(q) * r, np.sin(q) * r, z], (0, 0, 1), .15, cols, g, .8, 1.25)
        for r, n, h, s, cols in bed['rows']: q = np.linspace(0, TAU, n, endpoint=False) + g.normal(0, .03, n); w = r + g.normal(0, .12, n); leaves(mb, C, np.c_[np.cos(q) * w, np.sin(q) * w, .26 + h + g.normal(0, .05, n)], np.c_[np.cos(q) * .5, np.sin(q) * .5, q * 0 + 1], s, cols, g, .35)
        if bed['pot']: bush(mb, C, (0, 0, 2.2), (.66, .66, .36), 300, .095, ['#5c8238', '#47682f', '#4f7434'], g, top=bed['pot'], tn=150, ts=.07); q = g.uniform(0, TAU, 90); leaves(mb, C, np.c_[np.cos(q) * .74, np.sin(q) * .74, 2.14 - .5 * g.uniform(0, 1, 90) ** 1.6], np.c_[np.cos(q), np.sin(q), q * 0], .085, ['#5c8238', '#6f9440'], g)
    how = 'укрыт' if look == 'декабрь' else 'зарос' if worn else 'стрижен'; spots = [(-6., -17.1), (6., -17.1), (-6., -24.1), (6., -24.1)]
    for i, (x, y) in enumerate(spots[:1] + spots[2:3] if year > 1890 else spots[:3] if worn else spots): part('куст', M @ place(x, y)); cone(mb, M, x, y, 1.75 * (1.25 if worn else 1), .6 * (1.2 if worn else 1), g, how)
    for s in (-1, 1):
        A = M @ place(s * 6.15, -11.2); part('кадка', A)      # лавры в кадках у ступеней, на зиму их уносят
        if look not in ('декабрь', 'апрель') and not worn: mb.lathe([(.36, 0), (.42, .3), (.46, .62), (.4, .63), (.01, .55)], 12, P, col='#6f8f7c', M=A); mb.cyl((0, 0, .5), (0, 0, 1.25), .05, .04, 6, P, col='#5b4636', M=A); bush(mb, A, (0, 0, 1.65), (.52, .52, .5), 190, .1, ['#3f5e2e', '#4d6f36', '#35502a'], g)
        A = M @ place(s * 6.3, -14.0) @ lean(.09 if worn and s > 0 else 0); part('фонарь', A)      # фонарь на столбе
        mb.cyl((0, 0, -.4), (0, 0, 2.35), .075, .055, 7, P, col='#3b423b', M=A); mb.lathe([(.16, 0), (.16, .16), (.09, .3)], 8, P, col='#3b423b', M=A); box(mb, A, -.14, .14, -.14, .14, 2.42, 2.8, None, mi['glass'])
        for a in (-1, 1): [box(mb, A, a * .15 - .02, a * .15 + .02, b * .15 - .02, b * .15 + .02, 2.38, 2.84, '#3b423b') for b in (-1, 1)]
        box(mb, A, -.2, .2, -.2, .2, 2.35, 2.42, '#3b423b'); mb.lathe([(.3, 2.82), (.2, 2.95), (.06, 3.05), (.05, 3.15), (.0, 3.17)], 8, P, col='#3b423b', M=A)
        if worn and s > 0: continue
        A = M @ place(s * 7.5, -20.6, 0, -s * math.pi / 2); part('скамья', A)      # садовая скамья лицом к клумбе
        for z, y in ((.46, -.16), (.46, 0), (.46, .16)): box(mb, A, -.95, .95, y - .07, y + .07, z, z + .05, white)
        for z in (.66, .84): box(mb, A, -.95, .95, .24, .28, z, z + .11, white)
        for x in (-.8, .8): box(mb, A, x - .04, x + .04, -.2, -.12, -.2, .46, white); box(mb, A, x - .04, x + .04, .2, .28, -.2, .98, white); box(mb, A, x - .04, x + .04, -.2, .28, .4, .46, white)


# ---------------------------------------------------------------- церковь
def church(mb, part, M, vid):
    """вызывается из kamen.church, пока краски этого вида подменены: стены, наличники и кровля сами перекрасятся"""
    M = np.asarray(M, float); old = vid == 'ветхая'; W2 = 4.9; part('church', M)
    # вазы на углах четверика. У ветхой одной нет, другая покосилась
    for i, (x, y) in enumerate(((-1, -1), (1, -1), (1, 1), (-1, 1))):
        x, y = x * (W2 - .02), y * (W2 - .02); box(mb, M, x - .36, x + .36, y - .36, y + .36, 8.7, 9.42, WALL); box(mb, M, x - .43, x + .43, y - .43, y + .43, 9.42, 9.52, TRIM)
        if not (old and i == 1): urn(mb, M, x, y, 9.52, 1.15, TRIM, .12 if old and i == 0 else None)
    # слуховые окошки в куполе, под куполом сухарики
    r = 3.47; e = .36
    for k in range(4):
        A = M @ place(0, 0, 0, (k + .5) * TAU / 4) @ place(0, -r * math.cos(e) - .1); z = 13.3 + 3.25 * math.sin(e) - .42; mb.poly([tuple(q) for q in outline(.86, 1.05, True)], .3, P, col=WALL, M=A @ place(0, .15, z)); strip(mb, A @ place(0, 0, z), outline(.86, 1.05, True), outline(1.06, 1.15, True), -.1, 1.7, GREEN); window(mb, A, 0, z + .2, .46, .66, True, .06, .05, (2, 1), kind='dark' if old and k == 1 else 'glass')
    for k in range(44): A = M @ place(0, 0, 0, k * TAU / 44) @ place(0, -3.25 - .2); box(mb, A, -.1, .1, -.06, .12, 12.96, 13.1, TRIM)
    # цепи от креста к главке
    g = 13.3 + 3.25 * math.sin(math.pi / 2 * .93) + 1.24
    if not old:
        for s in (-1, 1):
            for y in (-1, 1): a, b = np.array([s * .44, 0, g + 3.55]), np.array([s * .62, y * .66, g + .92]); t = np.linspace(0, 1, 7)[:, None]; mb.tube(a + (b - a) * t - [0, 0, .28] * (4 * t * (1 - t)), .022, 4, mi['gold'], M=M)
    # главка над алтарём
    A = M @ place(W2 + 1.2 + 4.75 - 4.75 + .35, 0); part('church', A); z = 7.2; mb.lathe([(.62, z), (.62, z + .5), (.46, z + .6), (.46, z + 1.45), (.6, z + 1.52), (.64, z + 1.66), (.3, z + 1.7)], 12, P, col=WALL, M=A); mb.lathe([(.4, z + 1.68), (.62, z + 1.92), (.66, z + 2.12), (.54, z + 2.4), (.27, z + 2.7), (.1, z + 2.98), (.04, z + 3.25)], 16, mi['gold'], M=A); K.cross(mb, A, z + 3.25, 1.05)
    for k in range(4): window(mb, A @ place(0, 0, 0, k * TAU / 4) @ place(0, -.45), 0, z + .72, .2, .5, True, .04, .03, (1, 0), kind='dark')
    # звонница: низ под руст, над входом фонарь
    B = M @ place(-14.6, 0); part('church', B); b = 2.95
    for k in (0, 2, 3): rust(mb, side(B, k, b, b), -2.24, 2.24, 1.2, 5.0, [(-.84, .84, 2.3, 5.5)] if k != 3 else [(-2.05, 2.05, 0, 5.9)], WALL, .05)
    A = side(B, 3, b, b) @ place(0, -1.0); mb.cyl((0, 0, 3.75), (0, 0, 4.36), .015, .015, 4, mi['iron'], M=A); mb.lathe([(.02, 3.32), (.14, 3.38), (.18, 3.7), (.1, 3.78), (.02, 3.8)], 8, P, col='#c9a24a', M=A)
    # водосточные трубы на углах четверика и трапезной
    for x, y, top in ((-W2 - .16, -W2 - .1, 7.6), (W2 + .14, -W2 - .1, 7.6), (-W2 - .16, W2 + .1, 7.6), (-11.6, -4.06, 4.9), (-11.6, 4.06, 4.9)):
        if old and x > 0: continue
        s = math.copysign(1, y); mb.tube([(x, y - s * .02, top), (x, y, top - .2), (x, y, .75), (x, y + s * .22, .5)], .08, 7, P, col='#b9beb2', M=M); mb.lathe([(.09, top - .1), (.2, top + .16), (.2, top + .22), (.05, top + .2)], 8, P, col='#b9beb2', M=M @ place(x, y - s * .02))


def yard(mb, part, at, year, look):
    """внутри ограды: могилы священников у алтаря (их всё больше), скамья, сирень у стены. at(x, y): место в осях церкви на земле"""
    g = np.random.default_rng(1861); n = {1837: 1, 1861: 2}.get(year, 3)
    for i, (x, y, a) in enumerate(((8.2, -5.4, .06), (6.5, -6.9, -.05), (9.3, -7.4, .1))[:n]):
        A = at(x, y) @ place(0, 0, 0, a + math.pi / 2) @ lean(0 if i == n - 1 else .05 * (n - i)); part('могила', A); c = ['#a7a196', '#8f8a80', '#b3ada0'][i]; box(mb, A, -.42, .42, -1.9, -.1, -.4, .16, c); box(mb, A, -.36, .36, -.12, .28, -.4, .5, c); box(mb, A, -.1, .1, -.02, .18, .5, 1.75, c); box(mb, A, -.42, .42, -.02, .18, 1.2, 1.4, c); box(mb, A, -.2, .2, -.02, .18, 1.55, 1.63, c)
        for u in (-1, 1): [mb.tube([(u * .75, w, -.3), (u * .75, w, .62)], .03, 4, P, col='#3b423b', M=A) for w in (-2.2, -.9, .5)]; mb.tube([(u * .75, -2.2, .55), (u * .75, .5, .55)], .02, 4, P, col='#3b423b', M=A)
    A = at(-6.6, -8.2) @ place(0, 0, 0, math.pi); part('скамья', A)
    for w in (-.13, .04, .21): box(mb, A, -1., 1., w - .07, w + .07, .44, .49, None, mi['grey'])
    for u in (-.75, .75): box(mb, A, u - .07, u + .07, -.18, .26, -.3, .44, None, mi['wood'])
    if look == 'декабрь': return
    tint, top = {'май': (['#6f9440', '#5c8238', '#7f9f4c'], ['#9a86b4', '#b09cc4', '#86709f']), 'октябрь': (['#8a7a3c', '#7a6a38', '#97803e'], None), 'апрель': (['#7d6a4c', '#6d7a40'], None)}.get(look, (['#47682f', '#38562a', '#567636'], None)); big = {1837: .75, 1861: 1.}.get(year, 1.15)
    for x, y, s in ((-11.0, -5.7, 1.), (-9.6, -5.3, .72), (-3.9, 6.6, .9)):
        A = at(x, y); part('сирень', A); k = big * s
        for _ in range(5): q = g.normal(0, .35, 2) * k; mb.tube([(q[0] * .3, q[1] * .3, -.2), (*q, 1.1 * k)], .035, 4, P, col='#5b4a3a', M=A)
        few = look == 'апрель'; bush(mb, A, (0, 0, 1.55 * k), np.array([1.05, .95, 1.1]) * k, 60 if few else 300, .1 if few else .16, tint, g, core='#4a3f33' if few else '#2c3d26', top=top, tn=90 if top else 0, ts=.13)

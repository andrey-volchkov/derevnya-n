"""Что стоит в кадре картины: февральская ночь, ворота усадьбы, липы, дом на холме, толпа с факелами. Размеры в метрах, оси карты: x восток, y север, z вверх.
Место настоящее: ворота и склон те же, что в живой деревне 1898 года. Дом развёрнут к воротам лицом, как развернул бы его художник: в деревне он стоит к ним боком."""
import math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '..', '..'); MAP = os.environ.get('KARTA', '/tmp/wt-map/схемы/карта-1898'); os.environ['YEAR'] = '1898'; sys.dont_write_bytecode = True
sys.path[:0] = [os.path.join(ROOT, 'сцена', 'prep'), os.path.join(ROOT, 'деревня', 'prep'), MAP]
import numpy as np
import common as K
from common import A, lib, arrays
import village as V, barskoe, kamen
from luchi import Set, nrm

A.NAMES[:] = V.A0.NAMES; K.MATS.update({k: K.MATS['thatch'] for k in A.NAMES if k not in K.MATS}); STONE = barskoe.Stone(V, 1898); WORLD = V.Big()
AVG = np.array([(.239, .110, .037), (.198, .158, .121), (.848, .816, .750), (.902,) * 3, (.914, .891, .849), (.683, .650, .623), (.383, .274, .104), (.922,) * 3])      # средние цвета фактур, как в деревне
LIN = lambda h: np.array([lib.lin(h)]).reshape(-1)[:3]
SNOW = np.array([.80, .84, .90]); GATE = np.array([-14., 200.2]); OUT = nrm(np.array([.988, .154])); LEFT = np.array([-OUT[1], OUT[0]])      # от ворот наружу, к дороге, и вбок: на север
HOUSE = (-49.5, 196.0, 1.20)
rng = np.random.default_rng(1905)
wave = lambda x, y, k, s=0.: np.sin(x * k + 1.7 * np.sin(y * k * .63 + s) + s) * np.cos(y * k * .81 + 1.3 * np.sin(x * k * .57 + 2 * s))
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))


def way(x, y):
    """расстояние до середины подъезда"""
    P = np.array([(16, 204.9), (4, 203.0), (-14, 200.2), (-24, 197.2), (-33, 194.8), (-41.5, 193.2)]); d = np.full(np.shape(x), 1e9)
    for a, b in zip(P, P[1:]): t = np.clip(((x - a[0]) * (b - a)[0] + (y - a[1]) * (b - a)[1]) / ((b - a) ** 2).sum(), 0, 1); d = np.minimum(d, np.hypot(x - a[0] - (b - a)[0] * t, y - a[1] - (b - a)[1] * t))
    return d


def ground(x, y):
    """снег поверх настоящего склона: сугробы по сторонам, дорога утоптана и просела, на ней две колеи от саней"""
    x, y = np.asarray(x, float), np.asarray(y, float); s = x.shape; z = WORLD.height(x.ravel(), y.ravel()).reshape(s); r = np.hypot(x - HOUSE[0], y - HOUSE[1]); z = z + (18.25 - z) * (1 - sm(23., 33., r)); d = way(x, y); trod = 1 - sm(2.2, 4.2, d)
    return z + .34 + .13 * wave(x, y, .55) + .05 * wave(x, y, 1.9, 1.) - trod * (.24 + .10 * wave(x, y, .55)) - .07 * np.exp(-((d - .72) / .13) ** 2) + .20 * np.exp(-((d - 4.4) / .9) ** 2)


def paint(m):
    """средняя краска каждой точки постройки"""
    T = [K.MATS[x] for x in m['names']]; k = m['mat']; l0 = np.array([t[0] for t in T])[k]; c0 = np.array([lib.lin(t[1]) if t[1] else (1, 1, 1) for t in T])[k] * np.where(np.array([t[1] is None for t in T])[k][:, None], m['col'], 1); wood = np.isin(l0, (K.WOOD, K.GREY)); return np.clip(AVG[l0] * c0 * np.where(wood, .66 + .68 * m['var'], 1.)[:, None], 0, 1)


def stone(S, name, f, cap=.42):
    """каменная постройка; на всё, что смотрит в небо, лёг снег"""
    lib.R = A.R = np.random.default_rng(3); mb = lib.MB(); f(mb); m = arrays(mb); c = paint(m); n = m['n']; p = m['p']; lie = sm(cap, cap + .16, n[:, 2] + .10 * wave(p[:, 0] + p[:, 2], p[:, 1], 1.3))[:, None]; S.add(name, p + n * lie * .05, m['i'], c * (1 - lie) + SNOW * lie, n)


def tube(P, R, k=6):
    P = np.asarray(P, float); R = np.asarray(R, float); T = nrm(np.gradient(P, axis=0)); a = nrm(np.cross(T, [.31, .2, .93])); b = np.cross(T, a); t = np.arange(k) / k * math.tau; ring = P[:, None] + (a[:, None] * np.cos(t)[None, :, None] + b[:, None] * np.sin(t)[None, :, None]) * R[:, None, None]
    i = np.arange((len(P) - 1) * k).reshape(-1, k); j = np.roll(i, -1, 1); q = np.stack([i, j, j + k, i, j + k, i + k], -1).reshape(-1, 3); return ring.reshape(-1, 3), q


def linden(at, h, g):
    """голая липа: ствол и толстые сучья сеткой, тонкие ветки отдельными линиями, их потом кладёт кисть"""
    wood, twigs = [], []
    def grow(p, d, L, r, lev):
        n = 5 if lev < 2 else 4; pts = [p]; q = np.array(p, float); d = np.array(d, float)
        for i in range(n): d = nrm(d + g.normal(size=3) * (.10, .20, .26, .30)[lev] + [0, 0, (.05, .05, -.02, -.05)[lev]]); q = q + d * L / n; pts.append(q.copy())
        pts = np.array(pts); R = r * np.linspace(1, .55 if lev == 0 else .35, n + 1)
        if lev < 2: wood.append(tube(pts, R, 8 if lev == 0 else 5))
        else: twigs.append((pts, R))
        if lev == 3: return
        for k in range((9, 6, 5)[lev]):
            t = g.uniform(.38 if lev == 0 else .25, 1.); a = pts[min(int(t * n), n - 1)] * (1 - t * n % 1) + pts[min(int(t * n) + 1, n)] * (t * n % 1); az = g.uniform(0, math.tau); side = np.array([math.cos(az), math.sin(az), 0]); up = (.75, .45, .15)[lev]
            grow(a, nrm(d * .55 + side * (.75 + .2 * g.random()) + [0, 0, up * .6]), L * g.uniform(.38, .58) * (1.15 - .45 * t), r * (.42, .5, .55)[lev] * (1.1 - .4 * t), lev + 1)
    grow(np.asarray(at, float) - [0, 0, .3], (g.normal() * .04, g.normal() * .04, 1), h * .78, h * .021, 0); return wood, twigs


def lamp(S):
    """одно окно в верхнем этаже светится: в доме не спят. Возвращает место огня для света на колоннах"""
    M = np.asarray(lib.place(HOUSE[0], HOUSE[1], 18.25, HOUSE[2]), float); at = lambda x, y, z: M[:3, :3] @ [x, y, z] + M[:3, 3]; x, z = 3.0, 5.35; S.add('окно', [at(x + a, -4.96, z + b) for a, b in ((-.46, .05), (.46, .05), (.46, 1.30), (-.46, 1.30))], [[0, 1, 2], [0, 2, 3]], (1., .62, .24)); return at(x, -5.7, z + .5)


def place(u, v): return GATE + OUT * u + LEFT * v      # u метров от ворот наружу, v вбок к северу


def build(folk=()):
    """folk: список (имя, точки, грани, краска, нормали). Возвращает набор для лучей и ветки"""
    S = Set(); near = np.arange(-9, 22, .11); wide = np.r_[np.arange(-95, -9, .9), near, np.arange(22, 60, 1.5)]; vv = np.r_[np.arange(-90, -11, 1.2), np.arange(-11, 11, .12), np.arange(11, 90, 1.2)]; U, W = np.meshgrid(wide, vv, indexing='ij'); X = GATE[0] + OUT[0] * U + LEFT[0] * W; Y = GATE[1] + OUT[1] * U + LEFT[1] * W; Z = ground(X, Y); a, b = X.shape; i = np.arange(a * b).reshape(a, b)
    d = way(X, Y); dirt = ((1 - sm(1.6, 3.4, d)) * (.45 + .35 * wave(X, Y, 2.3)) + np.exp(-((d - .72) / .16) ** 2) * .30).clip(0, .75) * sm(-70, -40, U) ; col = SNOW * (1 - dirt[..., None]) + np.array([.34, .29, .25]) * dirt[..., None]
    q = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 3); S.add('земля', np.stack([X, Y, Z], -1).reshape(-1, 3), q, col.reshape(-1, 3))
    part = lambda k, M: None; stone(S, 'дом', lambda mb: kamen.manor(mb, part, lib.place(HOUSE[0], HOUSE[1], 18.25, HOUSE[2]), 'ветхая'))
    g = GATE; stone(S, 'ворота', lambda mb: kamen.pylons(mb, part, lib.place(g[0], g[1], float(ground(*g)) - .30, math.atan2(LEFT[1], LEFT[0])), 'ветхая'))
    H = lambda x, y: float(ground(x, y)) - .25
    for s in (-1, 1): stone(S, 'ограда', lambda mb, s=s: kamen.railing(mb, part, [tuple(place(0, s * 3.3)), tuple(place(.4, s * 9)), tuple(place(-.6, s * 17)), tuple(place(-3, s * 27))], H, tall=1.75))
    light = lamp(S); twigs = []; gg = np.random.default_rng(77)
    rows = [(-6 - 7.4 * k, s * (6.4 + .5 * gg.normal()), 13 + 2.5 * gg.random()) for k in range(5) for s in (-1, 1)] + [(8.5, 7.6, 15.5), (5.5, -8.4, 14.5)]
    park = [(-52 - 16 * gg.random(), s * (24 + 5 * k) + gg.normal() * 2, 15 + 5 * gg.random()) for k in range(4) for s in (-1, 1)]
    for u, v, h in rows + park:
        x, y = place(u, v); wood, tw = linden((x, y, float(ground(x, y))), h, gg); [S.add('липа', p, t, (.060, .048, .042)) for p, t in wood]; twigs += tw
    for name, p, t, c, n in folk: S.add(name, p, t, c, n)
    return S.build(), twigs, light

"""Предметы, без которых занятие не понять: коса, коромысло с вёдрами, лавка. Привязаны к костям предметов (dvizh.PROPS), руки и плечи к ним подогнаны там же.
Размеры для роста 1,72: матрица предмета сама уменьшает его под человека. Лавка у всех одна и та же."""
import numpy as np
from dvizh import ALL, AT, BENCH, GRAB, SNATH, YOKE
from lepka import F4, V, grid, hexc, mix, slope, smin, step, unit
WOOD, OLD, IRON, BLADE, WATER = hexc('#9c7a50'), hexc('#8b7a66'), hexc('#4a4540'), hexc('#96a0a4'), hexc('#6d8790')


def tube(P, rx, ry, up, sides=10):
    """труба по точкам с овальным сечением, концы закрыты"""
    P = np.asarray(P, F4); m = len(P); T = unit(np.gradient(P, axis=0)); g = lambda r: np.broadcast_to(np.asarray(r, F4), (m,)); rx, ry = g(rx), g(ry); Y = unit(np.cross(T, np.broadcast_to(V(*up), T.shape))); X = np.cross(Y, T); u = np.arange(sides) / sides * 2 * np.pi; c, q = np.cos(u), np.sin(u); v = P[:, None] + X[:, None] * (rx[:, None] * c)[..., None] + Y[:, None] * (ry[:, None] * q)[..., None]; n = unit(X[:, None] * (c / rx[:, None])[..., None] + Y[:, None] * (q / ry[:, None])[..., None])
    i, j = np.meshgrid(np.arange(m - 1), np.arange(sides), indexing='ij'); a = i * sides + j; b = i * sides + (j + 1) % sides; t = np.concatenate([np.stack([a, b, b + sides], -1).reshape(-1, 3), np.stack([a, b + sides, a + sides], -1).reshape(-1, 3)]); v, n = v.reshape(-1, 3), n.reshape(-1, 3); k = np.arange(sides); e = (m - 1) * sides; o = len(v); v = np.concatenate([v, P[:1], P[-1:]]); n = np.concatenate([n, -T[:1], T[-1:]]); t = np.concatenate([t, np.stack([(k + 1) % sides, k, k * 0 + o], -1), np.stack([e + k, e + (k + 1) % sides, k * 0 + o + 1], -1)]); f = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]); return (v, n, t.astype(np.uint32)) if (f * n[t].sum(1)).sum(1).mean() > 0 else (v, n, t[:, ::-1].astype(np.uint32))
def join(*m): at = np.cumsum([0] + [len(q[0]) for q in m]); return np.concatenate([q[0] for q in m]), np.concatenate([q[1] for q in m]), np.concatenate([q[2] + a for q, a in zip(m, at)]).astype(np.uint32)


class Thing:
    def __init__(s, name): s.who = name; s.parts = []; s.lines = []; s.rng = np.random.default_rng(9); getattr(s, name)()
    def put(s, name, mesh, tone, bone, share=1.): v, n, t = mesh; w = np.zeros((len(v), len(ALL))); w[:, AT[bone]] = 1; s.parts.append(dict(name=name, v=v.astype(F4), n=n.astype(F4), t=t, w=w, tone=tone, dye=0, share=share))

    def kosa(s):
        """ось z вдоль косовища вниз, x влево от косца. Лезвие лежит плашмя у земли"""
        L = SNATH; sf = .645; cf = np.sqrt(1 - sf * sf); up = np.array([0, cf, -sf]); out = np.array([0, sf, cf]); grain = lambda p, n: mix(WOOD, WOOD * .58, .7 * step(.1, .95, np.sin(p[:, 2] * 34 + np.arctan2(p[:, 1], p[:, 0]) * 2)))
        z = np.linspace(-.07, L, 14); g = np.array(GRAB); s.put('дерево', join(tube(np.stack([0 * z, 0 * z, z], -1), .0165, .0165, (0, 1, 0)), tube([[0, .0, g[2]], [0, .06, g[2]], [0, g[1], g[2]]], .010, .010, (1, 0, 0), 8), tube([g - [.065, 0, 0], g, g + [.065, 0, 0]], [.013, .015, .013], [.013, .015, .013], (0, 1, 0), 8)), grain, 'prop_a')
        u = np.linspace(0, 1, 13); P = V(0, 0, L) + np.outer(.64 * u - .02, [1, 0, 0]) + np.outer(.015 + .085 * np.sin(u * 1.9) - .13 * u ** 2, out) + np.outer(.004 + .012 * u, up); s.put('железо', tube(P, np.interp(u, [0, .12, .75, 1], [.016, .036, .026, .003]), np.interp(u, [0, 1], [.0055, .003]), out, 8), lambda p, n: mix(BLADE, IRON, .55 * step(.0, .9, np.sin(p[:, 0] * 60 + p[:, 2] * 90))), 'prop_a', 1.4)
        s.put('обвязка', tube([[0, 0, L - .05], [0, 0, L - .01], [0, 0, L + .012]], .023, .023, (0, 1, 0), 9), lambda p, n: np.tile(IRON * 1.1, (len(p), 1)), 'prop_a')

    def voda(s):
        """коромысло: ноль на плечах за шеей. Вёдра: ноль у крюка, висят вниз"""
        u = np.linspace(-1.05, 1.05, 23); a = np.abs(u); y = .020 - .070 * a ** 2.2; z = -.026 * (1 - u * u) + .028 * u * u; s.put('дерево', tube(np.stack([u * YOKE, y, z], -1), np.interp(a, [0, .3, 1, 1.05], [.026, .021, .014, .010]), np.interp(a, [0, .3, 1, 1.05], [.016, .017, .014, .010]), (0, 0, 1)), lambda p, n: mix(WOOD * 1.05, WOOD * .60, .7 * step(.1, .95, np.sin(p[:, 0] * 30 + p[:, 1] * 200))), 'prop_a')
        for b in ('prop_b', 'prop_c'):
            y0, r0, r1, h = -.70, .110, .142, .27; m = 20; t = np.arange(m) / m * 2 * np.pi; ring = lambda y, r, nn: (np.stack([np.sin(t) * r, 0 * t + y, np.cos(t) * r], -1), np.stack([np.sin(t), 0 * t - .1, np.cos(t)], -1) if nn is None else np.tile(nn, (m, 1))); rows = [ring(y0, .001, (0, -1, 0)), ring(y0, r0, None), ring(y0 + h * .5, (r0 + r1) / 2, None), ring(y0 + h, r1, None), ring(y0 + h, r1 - .014, (0, 1, 0)), ring(y0 + h - .045, r1 - .020, (0, 1, 0)), ring(y0 + h - .045, .001, (0, 1, 0))]; i = np.arange(m); j = (i + 1) % m; T = np.concatenate([np.concatenate([np.stack([i + k * m, j + k * m, j + (k + 1) * m], -1), np.stack([i + k * m, j + (k + 1) * m, i + (k + 1) * m], -1)]) for k in range(len(rows) - 1)])
            def tone(p, n): a = np.arctan2(p[:, 0], p[:, 2]); q = p[:, 1] - y0; r = np.hypot(p[:, 0], p[:, 2]); hoop = (np.abs(q - .055) < .013) | (np.abs(q - .205) < .013); c = mix(OLD, OLD * .55, .8 * step(.75, 1., np.sin(a * 9)) + .3 * step(.2, 1., np.sin(a * 5 + 1))); c = np.where(hoop[:, None], IRON, c); return np.where(((q > h - .06) & (r < r1 - .019))[:, None], WATER, c)
            s.put('ведро', (np.concatenate([q[0] for q in rows]), unit(np.concatenate([q[1] for q in rows])), T.astype(np.uint32)), tone, b, 1.3); a = np.linspace(0, np.pi, 9); s.put('дужка', join(tube(np.stack([np.cos(a) * r1, y0 + h - .01 + np.sin(a) * .15, 0 * a], -1), .0055, .0055, (0, 0, 1), 6), tube([[0, y0 + h + .13, 0], [0, -.14, 0], [0, .0, 0]], .0075, .0075, (0, 0, 1), 6)), lambda p, n: np.tile(IRON * 1.15, (len(p), 1)), b, 1.6)

    def lavka(s):
        """лавка: ноль на земле под серединой сиденья"""
        box = lambda p, c, r, e=.008: np.linalg.norm(np.maximum(np.abs(p - V(*c)) - V(*r) + e, 0), axis=1) + np.minimum((np.abs(p - V(*c)) - V(*r) + e).max(1), 0) - e
        def f(p): d = box(p, (0, BENCH - .032, 0), (.80, .032, .175)) + .002 * np.sin(p[:, 0] * 9 + p[:, 2] * 60); [d := np.minimum(d, box(p, (x, .19, 0), (.028, .21, .145))) for x in (-.58, .58)]; return np.minimum(d, box(p, (0, .16, 0), (.60, .030, .016)))
        def tone(p, n): v = np.where(p[:, 1] > BENCH - .07, np.sin(p[:, 2] * 85 + np.sin(p[:, 0] * 5) * 1.5), np.sin(p[:, 2] * 70 + np.sin(p[:, 1] * 11))); return mix(OLD * 1.08, OLD * .55, .75 * step(.2, .95, v) + .3 * (np.abs(p[:, 0]) > .79))
        v, t = grid(f, (-.84, -.05, -.21), (.84, BENCH + .03, .21), .0095); s.put('лавка', (v, slope(f, v, .008), t), tone, 'prop_a')

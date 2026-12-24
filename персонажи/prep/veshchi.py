"""Предметы, без которых занятие не понять: коса, коромысло с вёдрами, лавка, факел, мешок, лопата с комом земли, бадья на верёвке, удочка, соха, комок глины. Привязаны к костям предметов (dvizh.PROPS), руки и плечи к ним подогнаны там же.
Размеры для роста 1,72: матрица предмета сама уменьшает его под человека. Лавка у всех одна и та же."""
import numpy as np
from scipy.interpolate import PchipInterpolator
from dvizh import ALL, AT, BENCH, FIRE, GRAB, ROD, SNATH, SPADE, WELL, YOKE
from lepka import F4, V, grid, hexc, mix, slope, smin, step, unit
WOOD, OLD, IRON, BLADE, WATER, TOW, SACK = hexc('#9c7a50'), hexc('#8b7a66'), hexc('#4a4540'), hexc('#96a0a4'), hexc('#6d8790'), hexc('#a08a62'), hexc('#bfa67a'); CANE = hexc('#b98a44')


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

    def fakel(s):
        """факел: ноль в кулаке, y вдоль палки вверх. Сам огонь рисует сцена (lyudi.js), он над паклей"""
        y = np.linspace(-.17, .44, 8); s.put('палка', tube(np.stack([.004 * np.sin(y * 9), y, 0 * y], -1), .0165, .0165, (0, 0, 1)), lambda p, n: mix(WOOD * .95, WOOD * .5, .7 * step(.2, .95, np.sin(np.arctan2(p[:, 0], p[:, 2]) * 3 + p[:, 1] * 9)) + .6 * step(.32, .44, p[:, 1])), 'prop_a')
        s.put('пакля', tube([[0, FIRE - .19, 0], [0, FIRE - .165, 0], [0, FIRE - .10, 0], [0, FIRE - .03, 0], [0, FIRE, 0]], [.018, .036, .043, .038, .016], [.018, .036, .043, .038, .016], (0, 0, 1), 10), lambda p, n: mix(TOW, IRON * .55, step(FIRE - .17, FIRE - .04, p[:, 1]) + .3 * step(.3, .9, np.sin(p[:, 1] * 160 + np.arctan2(p[:, 0], p[:, 2])))), 'prop_a')

    def hleb(s):
        """круглый ржаной каравай, ноль в середине"""
        def f(p): r = np.hypot(p[:, 0], p[:, 2]); return smin((np.sqrt((r / .152) ** 2 + ((p[:, 1] + .010) / .066) ** 2) - 1) * .066, np.maximum(np.abs(p[:, 1] + .022) - .016, r - .140), .02) + .0025 * np.sin(p[:, 0] * 70 + 1) * np.sin(p[:, 2] * 64) + .006 * np.exp(-(np.minimum(np.abs(p[:, 0] - .02), np.abs(p[:, 2] + .01)) / .006) ** 2) * (p[:, 1] > 0)
        v, t = grid(f, (-.18, -.09, -.18), (.18, .09, .18), .0065); crust = lambda p, n: mix(mix(hexc('#b8763e'), hexc('#80492a'), .7 * step(.0, .9, np.sin(p[:, 0] * 60) * np.sin(p[:, 2] * 55 + 1)) + .5 * step(.2, -.6, n[:, 1])), hexc('#d8b98c'), .75 * step(.010, .003, np.minimum(np.abs(p[:, 0] - .02), np.abs(p[:, 2] + .01))) * (p[:, 1] > 0) + .25 * step(.7, 1., n[:, 1])); s.put('хлеб', (v, slope(f, v, .004), t), crust, 'prop_a')
    def ruzhyo(s):
        """пехотное ружьё со штыком: ноль на затылке приклада, z вдоль ствола, y к замку сверху"""
        z = np.linspace(0, 1.36, 15); at = lambda t, *v: np.interp(z, t, v); s.put('дерево', tube(np.stack([0 * z, at([0, .30, .45, 1.36], -.050, -.006, 0, 0), z], -1), at([0, .02, .22, .34, .46, 1.36], .016, .023, .020, .017, .020, .015), at([0, .02, .22, .34, .46, 1.36], .040, .060, .036, .019, .024, .016), (0, 1, 0)), lambda p, n: mix(hexc('#7a4e30'), hexc('#4a2e1e'), .7 * step(.1, .95, np.sin(p[:, 2] * 26 + np.arctan2(p[:, 1], p[:, 0]) * 2))), 'prop_a')
        steel = lambda p, n: mix(BLADE * 1.05, IRON, .45 * step(.0, .9, np.sin(p[:, 2] * 40))); s.put('железо', join(tube([[0, .018, z_] for z_ in np.linspace(.44, 1.49, 8)], .0105, .0105, (0, 1, 0), 8), tube([[.016, .012, .36], [.020, .016, .42], [.016, .012, .49]], .008, .017, (0, 1, 0), 6), tube([[.004, .016, 1.44], [.016, .010, 1.49], [.016, .012, 1.56], [.016, .014, 1.88]], [.013, .010, .0095, .002], [.013, .008, .006, .002], (0, 1, 0), 6)), steel, 'prop_a', 1.5)
        s.put('обвязка', join(*[tube([[0, .008, a - .012], [0, .008, a + .012]], .0215, .0265, (0, 1, 0), 9) for a in (.70, 1.02, 1.33)]), lambda p, n: np.tile(CANE * 1.05, (len(p), 1)), 'prop_a'); u = np.linspace(0, 1, 9); s.put('дужка', tube(np.stack([0 * u, -.020 - .055 * np.sin(u * np.pi) ** .7, .42 + .60 * u], -1), .017, .003, (0, 1, 0), 6), lambda p, n: np.tile(hexc('#c9bda4'), (len(p), 1)), 'prop_a')
    def meshok(s):
        """мешок на спине: ноль в кулаке у правого плеча, оттуда горловина через плечо, сам мешок за лопатками"""
        k = lambda *a: V(*a); c = k(.100, -.275, -.352)
        def f(p):
            q = p - c; q = q @ np.array([[.985, -.17, 0], [.17, .985, 0], [0, 0, 1.]]).T; q = q @ np.array([[1, 0, 0], [0, .992, -.125], [0, .125, .992]]).T; q[:, 2] += .10 * (q[:, 1] / .325) ** 2 * (q[:, 1] < 0) * .5; low = step(.16, -.26, q[:, 1]); r = np.sqrt((q[:, 0] / (.165 + .045 * low)) ** 2 + (np.abs(q[:, 1]) / .315) ** 2.7 + (q[:, 2] / (.112 + .040 * low)) ** 2); d = (r - 1) * .135; a = np.arctan2(q[:, 0], q[:, 2])
            d = d - .006 * np.sin(q[:, 1] * 21 + 2 * np.sin(q[:, 0] * 11)) - .005 * np.sin(a * 5 + q[:, 1] * 13)
            neck = [k(0, .0, -.03), k(.012, .030, -.10), k(.040, .022, -.18), k(.070, -.04, -.27)]; R = [.024, .030, .056, .095]
            for A, B, ra, rb in zip(neck, neck[1:], R, R[1:]): h = np.clip((p - A) @ (B - A) / ((B - A) @ (B - A)), 0, 1); d = smin(d, np.linalg.norm(p - A - h[:, None] * (B - A), axis=1) - ra - (rb - ra) * h - .004 * np.sin(np.arctan2(p[:, 0] - A[0], p[:, 1] - A[1]) * 7), .035)
            t = np.clip((p[:, 2] + .03) / .075, 0, 1); return smin(d, np.linalg.norm(p * [1, 1, 0], axis=1) - (.020 + .024 * t + .004 * np.sin(np.arctan2(p[:, 0], p[:, 1]) * 6)) + .4 * np.maximum(np.maximum(p[:, 2] - .045, -.035 - p[:, 2]), 0) * 3, .012)
        def tone(p, n): w = np.sin(p[:, 1] * 24 + 2.2 * np.sin(p[:, 0] * 11)) * .5 + .5; return mix(mix(SACK, SACK * .62, .65 * step(.55, 1., w)), SACK * .45, .5 * step(.3, -.9, n[:, 1]))
        v, t = grid(f, (-.20, -.66, -.68), (.40, .12, .08), .0095); s.put('мешок', (v, slope(f, v, .008), t), tone, 'prop_a')

    def lopata(s, clod=True):
        """заступ: деревянный, лезвие оковано железом. Ноль на верхнем конце черенка, z вдоль него вниз, y вверх, если лопата лежит. Ком земли отдельно на prop_b, его цвет задаёт сцена"""
        L = SPADE; z = np.linspace(0, L - .24, 9); s.put('дерево', tube(np.stack([0 * z, .006 * np.sin(z * 4), z], -1), .0175, .0175, (0, 1, 0)), lambda p, n: mix(WOOD, WOOD * .58, .7 * step(.1, .95, np.sin(p[:, 2] * 34 + np.arctan2(p[:, 1], p[:, 0]) * 2))), 'prop_a')
        u = np.linspace(0, 1, 9); P = np.stack([0 * u, .012 - .030 * np.sin(u * np.pi) * .6, L - .31 + .31 * u], -1); s.put('лезвие', tube(P, np.interp(u, [0, .06, .16, .75, .93, 1], [.024, .070, .098, .092, .066, .012]), np.interp(u, [0, .2, 1], [.018, .012, .004]), (0, 1, 0), 12), lambda p, n: mix(mix(OLD, OLD * .6, .6 * step(.2, .9, np.sin(p[:, 0] * 90))), mix(BLADE, IRON, .45 * step(.0, .9, np.sin(p[:, 0] * 60 + p[:, 2] * 90))), step(L - .17, L - .15, p[:, 2])), 'prop_a', 1.3)
        if not clod: return
        def f(p): return (np.sqrt((p[:, 0] / .100) ** 2 + ((p[:, 1] - .030) / .062) ** 2 + (p[:, 2] / .115) ** 2) - 1) * .07 + .010 * np.sin(p[:, 0] * 60 + 1) * np.sin(p[:, 2] * 52) + .006 * np.sin(p[:, 1] * 90 + p[:, 0] * 70)
        v, t = grid(f, (-.14, -.06, -.16), (.14, .13, .16), .011); s.put('земля', (v, slope(f, v, .008), t), lambda p, n: mix(V(.86, .86, .86), V(.50, .50, .50), .7 * step(.0, .9, np.sin(p[:, 0] * 70) * np.sin(p[:, 2] * 60 + p[:, 1] * 50))), 'prop_b'); s.parts[-1]['dye'] = 1

    def badya(s):
        """бадья на верёвке: верёвка длиной 2 м вверх по y, её растягивает движение; у бадьи ноль на дужке; хвост верёвки перекинут через край сруба к человеку и лежит кольцами у ног"""
        rope = lambda p, n: mix(TOW * 1.15, TOW * .55, .7 * step(.1, .9, np.sin(p[:, 1] * 220 + np.arctan2(p[:, 0], p[:, 2]))))
        y = np.linspace(0, 2, 5); s.put('верёвка', tube(np.stack([0 * y, y, 0 * y], -1), .0125, .0125, (0, 0, 1), 7), lambda p, n: np.tile(TOW, (len(p), 1)), 'prop_a')
        r0, r1, h, y0 = .125, .145, .30, -.41; m = 20; t = np.arange(m) / m * 2 * np.pi; ring = lambda y, r, nn: (np.stack([np.sin(t) * r, 0 * t + y, np.cos(t) * r], -1), np.stack([np.sin(t), 0 * t - .1, np.cos(t)], -1) if nn is None else np.tile(nn, (m, 1))); rows = [ring(y0, .001, (0, -1, 0)), ring(y0, r1, None), ring(y0 + h * .5, (r0 + r1) / 2, None), ring(y0 + h, r0, None), ring(y0 + h, r0 - .016, (0, 1, 0)), ring(y0 + h - .05, r0 - .018, (0, 1, 0)), ring(y0 + h - .05, .001, (0, 1, 0))]; i = np.arange(m); j = (i + 1) % m
        def tone(p, n): a = np.arctan2(p[:, 0], p[:, 2]); q = p[:, 1] - y0; r = np.hypot(p[:, 0], p[:, 2]); hoop = (np.abs(q - .05) < .014) | (np.abs(q - .23) < .014); c = mix(OLD, OLD * .55, .8 * step(.75, 1., np.sin(a * 9)) + .3 * step(.2, 1., np.sin(a * 5 + 1))); c = np.where(hoop[:, None], IRON, c); return np.where(((q > h - .06) & (r < r0 - .017))[:, None], WATER, c)
        s.put('ведро', (np.concatenate([q[0] for q in rows]), unit(np.concatenate([q[1] for q in rows])), np.concatenate([np.concatenate([np.stack([i + k * m, j + k * m, j + (k + 1) * m], -1), np.stack([i + k * m, j + (k + 1) * m, i + (k + 1) * m], -1)]) for k in range(len(rows) - 1)]).astype(np.uint32)), tone, 'prop_b', 1.3); a = np.linspace(0, np.pi, 9); s.put('дужка', tube(np.stack([np.cos(a) * r0, y0 + h - .01 + np.sin(a) * .12, 0 * a], -1), .0065, .0065, (0, 0, 1), 6), lambda p, n: np.tile(IRON * 1.15, (len(p), 1)), 'prop_b', 1.6)
        far, high = WELL; q = np.linspace(0, 1, 9); w = np.linspace(0, 4 * np.pi, 34); edge = PchipInterpolator([0, .25, .5, .62, .8, 1], [[0, high + .10, far], [.01, high + .05, far - .13], [.03, high + .03, far - .29], [.05, high - .08, far - .335], [.17, .35, .20], [.37, .02, .19]])(q); coil = np.stack([.37 + .10 * np.sin(w) * (1 + .1 * np.sin(w * .5)), .018 + .010 * np.sin(w * 1.5) ** 2, .09 + .10 * np.cos(w)], -1); s.put('верёвка', tube(np.concatenate([edge, coil[1:]]), .0125, .0125, (0, .1, 1), 7), rope, 'prop_c')

    def udochka(s):
        """удилище: ноль посередине, толстый конец сзади. Леска с поплавком отдельно на prop_b: ноль у поплавка, 2 м вверх по y, движение натягивает её до кончика"""
        z = np.linspace(-ROD / 2, ROD / 2, 14); q = np.linspace(0, 1, 14); s.put('дерево', tube(np.stack([.008 * np.sin(q * 9), -.10 * q ** 2.2, z], -1), .0150 - .0105 * q, .0150 - .0105 * q, (0, 1, 0), 7), lambda p, n: mix(CANE * 1.05, CANE * .62, .7 * step(.3, .95, np.sin(p[:, 2] * 24))), 'prop_a')
        s.put('пакля', tube(np.array([(0, -.06, 0), (0, .7, 0), (0, 1.4, 0), (0, 2., 0)]), .0042, .0042, (0, 0, 1), 4), lambda p, n: np.tile(TOW * 1.1, (len(p), 1)), 'prop_b'); s.put('пакля', tube(np.array([(0, -.05, 0), (0, -.02, 0), (0, .02, 0), (0, .055, 0), (0, .07, 0)]), np.array([.004, .022, .026, .014, .003]), np.array([.004, .022, .026, .014, .003]), (0, 0, 1), 8), lambda p, n: np.where((p[:, 1] > .015)[:, None], V(.80, .16, .10), V(.95, .92, .84)), 'prop_b', 2.)

    def soha(s):
        """соха: ноль на земле в 1,6 м перед пахарем, z вперёд. Рогач в руках, рассоха с двумя железными ральниками уходит в землю, две оглобли к лошади"""
        old = lambda p, n: mix(OLD, OLD * .55, .7 * step(.1, .95, np.sin(p[:, 2] * 16 + p[:, 1] * 22 + np.arctan2(p[:, 0], .05) * 2))); new = lambda p, n: mix(WOOD, WOOD * .60, .6 * step(.1, .95, np.sin(p[:, 2] * 18 + p[:, 0] * 30))); C = lambda pts, m=9: PchipInterpolator(np.linspace(0, 1, len(pts)), np.array(pts, float))(np.linspace(0, 1, m))
        s.put('дерево', tube(np.stack([np.linspace(-.36, .36, 9), .90 + .02 * np.linspace(-1, 1, 9) ** 2, -1.18 + 0 * np.linspace(0, 1, 9)], -1), .021, .021, (0, 1, 0)), new, 'prop_a'); s.put('дерево', tube(C([(0, .90, -1.18), (0, .66, -1.06), (0, .36, -.90), (0, .14, -.66), (0, .03, -.42)]), np.linspace(.040, .085, 9), np.linspace(.030, .026, 9), (1, 0, 0)), old, 'prop_a')
        for sg in (1, -1):
            s.put('лезвие', tube(np.array([(sg * .055, .08, -.52), (sg * .062, .02, -.40), (sg * .066, -.05, -.28), (sg * .068, -.12, -.18)]), np.array([.040, .044, .030, .006]), np.array([.016, .013, .010, .004]), (1, 0, 0), 8), lambda p, n: mix(IRON, BLADE, .8 * step(.06, -.04, p[:, 1])), 'prop_a', 1.3); s.put('дерево', tube(C([(sg * .10, .40, -.92), (sg * .24, .48, -.50), (sg * .34, .66, .30), (sg * .35, .82, 1.10), (sg * .33, .90, 1.75)], 12), np.linspace(.026, .019, 12), np.linspace(.026, .019, 12), (0, 1, 0)), new, 'prop_a')
        s.put('дерево', tube(np.array([(-.26, .47, -.52), (0, .45, -.54), (.26, .47, -.52)]), .020, .020, (0, 1, 0)), old, 'prop_a'); s.put('верёвка', tube(np.array([(0, .16, -.62), (0, .30, -.58), (0, .45, -.54)]), .012, .012, (1, 0, 0), 6), lambda p, n: np.tile(TOW, (len(p), 1)), 'prop_a')

    def glina(s):
        """комок глины в руках и три слепленных рядом на земле. Цвет задаёт сцена"""
        def ball(c, R, seed): c = np.array(c); f = lambda p: (np.linalg.norm((p - c) / V(1., .86, 1.), axis=1) - R) * .8 + R * .10 * np.sin(p[:, 0] * 70 + seed) * np.sin(p[:, 2] * 64 + seed * 2) + R * .08 * np.sin(p[:, 1] * 80 + p[:, 0] * 50); v, t = grid(f, tuple(c - R * 1.4), tuple(c + R * 1.4), R / 6); return v, slope(f, v, R * .12), t
        tone = lambda p, n: mix(V(.92, .92, .92), V(.58, .58, .58), .7 * step(-.2, .9, np.sin(p[:, 0] * 80) * np.sin(p[:, 2] * 70 + p[:, 1] * 60)))
        for c, R, b in (((0, 0, 0), .046, 'prop_a'), ((.27, .035, .30), .044, 'prop_b'), ((.35, .028, .22), .034, 'prop_b'), ((.24, .026, .19), .030, 'prop_b')): s.put('земля', ball(c, R, c[0] * 40), tone, b); s.parts[-1]['dye'] = 1

    def lavka(s):
        """лавка: ноль на земле под серединой сиденья"""
        box = lambda p, c, r, e=.008: np.linalg.norm(np.maximum(np.abs(p - V(*c)) - V(*r) + e, 0), axis=1) + np.minimum((np.abs(p - V(*c)) - V(*r) + e).max(1), 0) - e
        def f(p): d = box(p, (0, BENCH - .032, 0), (.80, .032, .175)) + .002 * np.sin(p[:, 0] * 9 + p[:, 2] * 60); [d := np.minimum(d, box(p, (x, .19, 0), (.028, .21, .145))) for x in (-.58, .58)]; return np.minimum(d, box(p, (0, .16, 0), (.60, .030, .016)))
        def tone(p, n): v = np.where(p[:, 1] > BENCH - .07, np.sin(p[:, 2] * 85 + np.sin(p[:, 0] * 5) * 1.5), np.sin(p[:, 2] * 70 + np.sin(p[:, 1] * 11))); return mix(OLD * 1.08, OLD * .55, .75 * step(.2, .95, v) + .3 * (np.abs(p[:, 0]) > .79))
        v, t = grid(f, (-.84, -.05, -.21), (.84, BENCH + .03, .21), .0095); s.put('лавка', (v, slope(f, v, .008), t), tone, 'prop_a')

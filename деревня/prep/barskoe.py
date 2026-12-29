"""Место для каменных построек: ровная земля под ними, ограда, дорожки, въезд, деревья вокруг. Сами постройки в kamen.py."""
import math
import numpy as np
from lib import place
import kamen, ukras

TURN = lambda x, y, a: (x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a))


class Stone:
    def __init__(s, V, year, look='август'):
        s.V, s.P, s.year, s.look = V, V.P, year, look; s.church = 1819 <= year < 1930; s.manor = year <= 1905; s.looks = [('церковь/' + q, q) for q in ('ветхая', 'роспись', 'побелка')] if year in (1861, 1873, 1886) else [('церковь-2', 'белёная')]; s.ids = [i for i, on in (*((i, s.church) for i, _ in s.looks), ('усадьба-1', s.manor)) if on]; s.weeds = []; s.vid = 'ветхая' if year >= 1886 else 'новая'
        s.C = (-24., 101., -.12); s.M = (-62., 196., .35); s.S = (-33., 211.5, -.5); s.G = (-14., 200.2, 1.74); s.FLOOR = 15.9; first = V.Big.__init__
        # церковь стоит на склоне. Землю под ней ровняем тремя уступами: у звонницы вровень с порогом, у алтаря на два метра ниже
        flat = ([(-42., 103., 9., 17., 15.9), (-31., 102., 8., 15., 15.3), (-21., 100.5, 5.5, 13., 14.0)] if s.church else []) + ([(-62., 194., 25., 37., 18.25), (-33., 211.5, 10.5, 17., 17.3)] if s.manor else [])
        def init(w):
            first(w); w.terr = w.terr + flat; P = s.P
            if s.manor and 'LM' in P.LANES and len(P.LANES['LM']) == 4: P.LANES['LM'] = P.LANES['LM'][:-1] + [(-14, 200.2), (-30, 195), (-41, 186), (-49, 180.2), s.at(s.M, 3.4, -18.2)]      # подъезд доходит до круга у крыльца
            if s.church: w.trod += [s.path[:], [(x + .7, y + .6) for x, y in s.path], [s.path[2], (-25.5, 92.3)], [(-46.5, 102), (-48.2, 108.5), (-49.5, 111.5)]]
            if s.manor:      # круг вокруг клумбы: у жилого дома широкий и гладкий, к концу века половина заросла
                x0, y0 = ukras.RING; w.trod += [[s.at(s.M, x0 + r * math.cos(a), y0 + r * math.sin(a)) for a in np.linspace(0, math.tau, 25)] for r in ((.8, 1.8, 3.6) if s.vid == 'ветхая' else (.8, 1.8, 3.2, 4.2, 5.2))]; w.trod += [[s.at(s.M, 0, y0 + 3.6), s.at(s.M, 0, -10.4)], [(-50, 181), (-42, 195), (-37, 206)], [s.at(s.M, 0, 14), s.at(s.M, 2, 24), s.at(s.M, -4, 36)]]
        s.path = [(-9.2, 88.5), (-13.2, 91.9), (-24., 91.2), (-37., 93.2), (-46.5, 98), (-47.2, 102.5), (-45.4, 103.6)]; V.Big.__init__ = init
        # ограда идёт кругом от ворот; ворота на юго-восточном углу, где колея подходит ближе всего
        s.ring = [(-13.6, 89.9), (-12.7, 93.8), (-12.6, 104), (-15.2, 112.4), (-33, 114.4), (-50, 112.2), (-54, 102), (-51, 90.2), (-36, 88.0), (-22, 87.8), (-13.6, 89.9)]

    def at(s, o, x, y): a, b = TURN(x, y, o[2]); return o[0] + a, o[1] + b

    def inside(s, x, y, grow=0.):
        """стоит ли точка на полу одной из построек"""
        out = np.zeros(np.shape(x), bool); R = [(s.C, -4.7, 0, 13.6, 5.2), (s.C, -14.6, 0, 5.4, 3.3)] * s.church + [(s.M, 0, .5, 18.9, 4.9), (s.M, 0, -5.8, 5.4, 4.6), (s.M, 0, 7.3, 7.4, 2.7), (s.S, 0, 0, 9.7, 3.9)] * s.manor
        for o, cx, cy, a, b in R: dx, dy = x - o[0], y - o[1]; u = dx * math.cos(o[2]) + dy * math.sin(o[2]) - cx; v = -dx * math.sin(o[2]) + dy * math.cos(o[2]) - cy; out |= (np.abs(u) < a + grow) & (np.abs(v) < b + grow)
        return out

    def free(s, old): return lambda x, y: old(x, y) & ~s.inside(x, y)

    def build(s, B, part, W):
        H = lambda x, y: float(W.height(np.array([float(x)]), np.array([float(y)]))[0]); on = lambda o, dz=0., z=None: place(o[0], o[1], (H(o[0], o[1]) if z is None else z) + dz, o[2])
        if s.church:
            low = [H(*s.at(s.C, 0, k * 8.5)) - s.FLOOR for k in (1, -1)]; [kamen.church(B, part(id_), on(s.C, 0, s.FLOOR), vid, low, ukras.church) for id_, vid in s.looks]; ukras.yard(B, part('церковь-2'), lambda x, y: on((*s.at(s.C, x, y), s.C[2])), s.year, s.look); kamen.railing(B, part('церковь-2'), s.ring, H, gates=(0,))
        if s.manor:
            kamen.manor(B, part('усадьба-1'), on(s.M, 0, 18.25), s.vid); ukras.manor(B, part('усадьба-1'), on(s.M, 0, 18.25), s.vid, s.year, s.look); ukras.court(B, part('усадьба-1'), on(s.M, 0, 18.25), s.vid, s.year, s.look); kamen.stable(B, part('усадьба-1'), on(s.S, 0, 17.35), s.vid); kamen.pylons(B, part('усадьба-1'), on(s.G), s.vid)
            if s.vid == 'ветхая': s.weeds += [('weeds', *s.at(s.M, x, y), q) for x, y, q in ((-13, -5.5, 4), (-17.5, -4.5, 3.5), (12, -5.5, 3), (-6.5, -9.5, 3), (7.5, -10, 2.6), (-20.5, 2, 4), (0, -24, 4.5), (-9, 11, 3.5), (16, 6.5, 4))]

    def trees(s, TR, H):
        """вокруг церкви берёзы ставим за ступени, а дубы барского парка отодвигаем от окон, крыльца и подъезда"""
        g = np.random.default_rng(1886)
        if s.church:
            for k in [k for k in TR if k[0] == 'birch']: TR[k] = [t for t in TR[k] if math.hypot(t[0] + 28, t[1] - 101) > 21 or t[1] > 116.2]
            for x, y, q in ((-17, 109.3, .8), (-27, 111.6, .9), (-46.6, 109.6, .85), (-50.5, 96, .8), (-41.5, 91, .7), (-18.2, 90.3, .75)): TR.setdefault(('birch', 5), []).append((x, y, H(x, y) - .05, q, g.random() * math.tau))
        if not s.manor: return
        yard = lambda x, y: s.at((0, 0, -s.M[2]), x - s.M[0], y - s.M[1]); road = [(4, 203), (-14, 200.2), (-30, 195), (-41, 186), (-50, 179.5), (-60, 176.5)]
        def bad(x, y, r):
            u, v = yard(x, y); d = min(math.hypot(x - a, y - b) for p, q in zip(road, road[1:]) for a, b in [(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t) for t in np.linspace(0, 1, 9)])
            return bool(s.inside(np.array([x]), np.array([y]), r * .8 + .8)[0]) or (abs(u) < 25 + r * .5 and -62 < v < 0) or d < r * .55 + 2
        big = s.P.dense(s.P.BIG); near = lambda x, y: s.P.near(x, y, big)[0]
        for k in [k for k in TR if k[0] == 'oak']:
            keep = []; TR[k] = [t for t in TR[k] if near(t[0], t[1]) > 7]      # два дуба аллеи стояли прямо на большой дороге
            for t in TR[k]:
                if math.hypot(t[0] - s.M[0], t[1] - s.M[1]) > 75 or t[0] > 2 or not bad(t[0], t[1], 4.5 * t[3]): keep.append(t); continue
                for _ in range(400):
                    u, v = g.uniform(-52, 46), g.uniform(-26, 46); x, y = s.at(s.M, u, v); q = t[3] * .92
                    if not bad(x, y, 4.5 * q) and not (-20 < u < 24 and 8 < v < 38) and all(math.hypot(x - a[0], y - a[1]) > 2.6 * (q + a[3]) for a in keep) and not (-70 < x < -34 and y < 145): keep.append((x, y, H(x, y) - .1, q, t[4])); break
            TR[k] = keep

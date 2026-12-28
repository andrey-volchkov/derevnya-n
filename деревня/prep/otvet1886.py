"""1886 год, теснота: дворы, которых ещё нет, но которые появятся после ответа зрителя. Расстановка из списка (схемы/постройки.json, строки с1–с3 и д2–д6), сборка та же, что у остальных дворов.
Место под эти дворы и ровная земля под избами оставлены в обычной сборке года, поэтому при любом ответе остальная деревня одна и та же до последней жерди."""
import math
import numpy as np

FILE = {'роща': 'roshcha', 'склон': 'sklon', 'дорога': 'doroga'}
S = lambda t, **k: dict(tint=t, **k)
# имя, x, y, на какую улицу смотрит, как повёрнут, достаток, двор, что вокруг, крыша избы, крыша сарая
HUTS = {
    'склон': [('с1', -36, 80, 'T0', 0, 'mid', 'apart', 'potato', S('new', hip=.6), S('old')), ('с2', -48, 32, 'T0', 0, 'poor', 'none', 'potato', S('old', hip=.6, sag=.5), None), ('с3', -36, -25, 'T0', 0, 'mid', 'shed', 'potato', 'plank', S('new'))],
    'дорога': [('д2', 140, 22, 'BIG', 0, 'mid', 'L', 'potato stack', S('new', hip=.5), S('std')), ('д3', 152, 84, 'BIG', 0, 'mid', 'apart', 'orchard4 potato', 'shingle', S('new')), ('д4', 164, 60, 'BIG', 0, 'poor', 'none', 'potato', S('old', hip=.6, sag=.5), None), ('д5', 160, 34, 'BIG', 0, 'mid', 'line', 'potato stack', 'plank', S('new')), ('д6', 166, 108, 'BIG', 0, 'mid', 'L', 'potato', S('std', hip=.9), S('old'))],
}
ALL = [h for L in HUTS.values() for h in L]


def ready(V, answer):
    P, US, now = V.P, V.US, HUTS.get(answer, [])
    P.NEW.extend(h[:8] for h in now); P.ROOFS.update({h[0]: h[8:] for h in now})
    for h in P.yards()[-len(now):] if now else []: q = next(q for q in now if q[0] == h['id']); V.BASE[h['id']] = h; V.PH[h['id']] = (1886, None, q[5], q[8])
    # ровная земля под всеми будущими избами есть сразу
    init = V.Big.__init__
    def flat(s): init(s); have = {h['id'] for h in s.new}; s.terr += [(x, y, 6.5, 11.5, float(s.raw(np.array([float(x)]), np.array([float(y)]))[0])) for n, x, y, *_ in ALL if n not in have]
    V.Big.__init__ = flat
    # сначала участки обычной деревни, с пустыми местами под будущие дворы, потом участки новых дворов между ними
    plots = US.plots; new = {h[0] for h in now}
    def cut(yards, lines, spots):
        old = plots([h for h in yards if h['id'] not in new], lines, list(spots) + [(h[1], h[2], 9. if h[0] != 'с2' else 7.) for h in ALL])
        if not new: return old
        mine = {k: v for k, v in plots(yards, lines, []).items() if k in new}
        for h in yards:
            if h['id'] not in new: continue
            me = np.array([h['x'], h['y']], float); p = mine[h['id']]
            for q in old.values():
                E = np.array([[a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t] for a, b in zip(q, q[1:] + q[:1]) for t in np.linspace(0, 1, 24)]) if len(q) > 2 else np.zeros((0, 2)); E = E[np.hypot(*(E - me).T) < 60] if len(E) else E
                if len(E): p = US.push(p, me, E, .5)
            mine[h['id']] = p
        return {**old, **mine}
    US.plots = cut


def felled(X, Y, patch):
    """вырубка под снегом: натоптано между пнями, и волоком к мосту тащили брёвна"""
    q = np.hypot((X + 88) / 32, (Y - 54) / 17); w = (1 - np.clip((q - .8) / .4, 0, 1)) * np.clip((patch - .42) / .16, 0, 1) * .6; A = np.array([(-88, 54), (-80, 38), (-74, 20), (-72, 0), (-70, -18)], float); d = np.full(X.shape, 1e9)
    for a, b in zip(A[:-1], A[1:]): v = b - a; t = np.clip(((X - a[0]) * v[0] + (Y - a[1]) * v[1]) / (v @ v), 0, 1); d = np.minimum(d, np.hypot(X - a[0] - v[0] * t, Y - a[1] - v[1] * t))
    return np.maximum(w, .75 * (1 - np.clip((d - .8) / 1.4, 0, 1)))

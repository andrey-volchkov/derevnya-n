"""Парадная сторона, 1837 год: деревню прихорошили к проезду наследника, но только там, где видно с дороги.
Дорога приезжего: большая дорога, въезд, улица вверх к церкви и её отворот к мосту. Стена, которую он увидит, побелена, скат над ней перекрыт свежей соломой.
Всё, что смотрит в другую сторону, как было: серые гнилые брёвна, зелёная сырость у земли, чёрная сползшая солома. Белят в одну сторону: улицей едут снизу вверх, поэтому кто оглянется, увидит изнанку.
Какие стены парадные, страница узнаёт из записи parad в ГОД.bin: по ней src/parad.js ставит заборы, берёзки и подпорки."""
import math
import numpy as np
from common import lib, fbm, sm

WALLS = {'wood', 'grey', 'end', 'white', 'clay'}; KINDS = ('izba', 'barn', 'shed'); SIDES = ((0, -1), (1, 0), (0, 1), (-1, 0))      # лицо, правый торец, зады, левый торец в осях постройки
lin = lambda c: np.array(lib.lin(c))


def dense(path, step=2.):
    P = np.asarray(path, float); out = []
    for a, b in zip(P[:-1], P[1:]): n = max(1, int(np.linalg.norm(b - a) / step)); out += [np.r_[a + (b - a) * i / n, (b - a) / np.linalg.norm(b - a)] for i in range(n)]
    return np.array(out)


class Parad:
    def __init__(s, P, B, calls, own):
        big = [p for p in P.BIG if -160 < p[1] < 130]; T0 = P.LANES['T0']
        # куски пути: точки и направление, докуда видно, в одну ли сторону едут
        s.path = [(dense(big), 52., False), (dense(P.LANES['LE'][::-1]), 36., True), (dense([(3, -9)] + [p for p in T0 if p[0] >= 9 or p[1] > 5]), 36., True), (dense([(-54, -16.6)] + [p for p in T0 if -20 < p[0] < 4 and p[1] < -5]), 34., False)]
        s.homes = {}; tags = {}
        for i, t in enumerate(B.tag): tags.setdefault(t, []).append(i)
        for t, (kind, M) in enumerate(calls):
            if kind not in KINDS or own[t] == 'нет' or t not in tags: continue
            Q = np.concatenate([B.V[i] for i in tags[t]]); k = np.linalg.norm(M[:3, 0]); R = M[:3, :3] / k; q = (Q - M[:3, 3]) @ R; low = q[(q[:, 2] > .3) & (q[:, 2] < 1.6)]
            if len(low) < 8: continue
            lo, hi = np.percentile(low[:, :2], [4, 96], 0); s.homes[t] = dict(kind=kind, own=own[t], M=M, R=R, mid=(lo + hi) / 2, half=(hi - lo) / 2, tall=float(q[:, 2].max()))
        s.rects = [(h['M'][:2, 3] + h['R'][:2, :2] @ h['mid'], h['R'][:2, 0], h['half']) for h in s.homes.values()]
        for n, h in enumerate(s.homes.values()):
            # белят лучшую стену и, если её видно почти так же, одну соседнюю. Противоположная серая всегда: кто зайдёт сзади, увидит правду. Двор и сарай белят, только если они у самой дороги
            k = [s.shown(h, n, d, i) for i, d in enumerate(SIDES)]; best = int(np.argmax(k)); most = k[best]; h['white'] = [False] * 4
            if most < 2: continue
            h['white'][best] = True; side = max((best + 1) % 4, (best + 3) % 4, key=lambda i: k[i])
            if h['kind'] == 'izba' and k[side] >= .45 * most: h['white'][side] = True

    def blocked(s, a, b, me):
        """заслоняет ли стену другая постройка"""
        T = np.linspace(.03, .97, 26)[:, None]; L = a + (b - a) * T
        for n, (c, x, half) in enumerate(s.rects):
            if n == me or np.linalg.norm(c - a) > 60: continue
            d = L - c; u, v = np.abs(d @ x), np.abs(d @ np.array([-x[1], x[0]]))
            if ((u < half[0]) & (v < half[1])).any(): return True
        return False

    def shown(s, h, me, d, i):
        """со скольких мест дороги видно стену; у избы лицо с окнами дороже"""
        n = h['R'][:2, :2] @ np.array(d, float); w = h['M'][:2, 3] + h['R'][:2, :2] @ (h['mid'] + np.array(d) * (h['half'] + .3)); seen = 0
        for q, far, oneway in s.path:
            if h['kind'] != 'izba': far = 15.
            v = q[:, :2] - w; l = np.linalg.norm(v, axis=1); ok = (l < far) & (v @ n > .34 * l) & (~np.array(oneway) | (q[:, 2:] @ n < .40))
            seen += sum(not s.blocked(w, p, me) for p in q[ok][::3, :2])
        return seen * (1.6 if i == 0 and h['kind'] == 'izba' else 1.)

    def side(s, h, p, n=None):
        """к какой стене относится точка: по месту, а для соломы по наклону ската"""
        q = (p - h['M'][:3, 3]) @ h['R']
        if n is not None: u = n @ h['R']; return q, np.where(np.abs(u[:, 1]) * 1.15 > np.abs(u[:, 0]), np.where(u[:, 1] < 0, 0, 2), np.where(u[:, 0] > 0, 1, 3))
        a, b = (q[:, 0] - h['mid'][0]), (q[:, 1] - h['mid'][1]); u, v = np.abs(a) - h['half'][0], np.abs(b) - h['half'][1]
        return q, np.where(v > u, np.where(b < 0, 0, 2), np.where(a > 0, 1, 3))

    def mine(s, id_): return [h for h in s.homes.values() if h['own'] == id_]

    def dress(s, id_, m, C):
        """краски стен и сплошной соломы под пучками"""
        p = m['p'] if 'at' not in m else m['p'] + m['at']; names = np.array(m['names'])[m['mat']]; wall = np.isin(names, list(WALLS)); straw = np.char.startswith(names.astype(str), 'thatch'); C = C.copy()
        for h in s.mine(id_):
            q, k = s.side(h, p); on = (np.abs(q[:, 0] - h['mid'][0]) < h['half'][0] + .75) & (np.abs(q[:, 1] - h['mid'][1]) < h['half'][1] + .75) & (q[:, 2] > -.6) & (q[:, 2] < h['tall']); w = np.array(h['white'])[k]
            f = fbm(p[:, 0] * 1.7 + p[:, 1] * .9, p[:, 2] * 1.9 + p[:, 1] * .7, 3, 21); g = fbm(p[:, 0] * .5 + p[:, 2] * .3, p[:, 1] * .5, 3, 23)
            # побелка заходит за угол рваным краем: дальше кисть не пошла
            a, b = q[:, 0] - h['mid'][0], q[:, 1] - h['mid'][1]; near = np.full(len(p), 9.)
            for i, (dx, dy) in enumerate(SIDES):
                if h['white'][i]: near = np.minimum(near, np.where(dx != 0, h['half'][0] - a * dx, h['half'][1] - b * dy))
            limed = on & wall & (w | (near < .10 + .85 * f)); rot = on & wall & ~limed
            low = 1 - sm(.15, .55, q[:, 2]); lime = np.array([.86, .845, .79]) * (.90 + .16 * f)[:, None]; C[limed] = (lime * (1 - low[:, None] * .45) + lin('#a3603a') * low[:, None] * .45)[limed]      # понизу свежая полоса глины
            damp = (1 - sm(.3, 1.7, q[:, 2] + (g - .5) * 1.2))[:, None]; old = lin('#6f665b') * (.62 + .75 * f)[:, None]; old = old * (1 - damp * .75) + lin('#4d5436') * (.7 + .6 * g)[:, None] * damp * .75; C[rot] = (C * .22 + old * .78)[rot]
            _, ks = s.side(h, p, m['n']); ws = np.array(h['white'])[ks]; new = on & straw & ws; dead = on & straw & ~ws; C[new] = (lin('#c9a860') * (.85 + .3 * f)[:, None])[new]; C[dead] = (lin('#87796a') * (.70 + .45 * f)[:, None])[dead]      # старая солома серая, а не чёрная: чёрные пятна Андрей принял за поломку (24 декабря 2026)
        return C

    def straw(s, id_, p, N, tn):
        """пучки: на парадном скате свежие, сзади серые и мшистые, кое-где поредели. Возвращает оттенки и кто остался"""
        tn = tn.copy(); keep = np.ones(len(p), bool)
        for h in s.mine(id_):
            q, k = s.side(h, p, N); on = (np.abs(q[:, 0] - h['mid'][0]) < h['half'][0] + 1.4) & (np.abs(q[:, 1] - h['mid'][1]) < h['half'][1] + 1.4); w = np.array(h['white'])[k]; f = fbm(p[:, 0] * .55, p[:, 1] * .55 + p[:, 2] * .4, 3, 25)
            tn[on & w] = 1; tn[on & ~w] = np.where(f > .5, 3, 2)[on & ~w]; hole = fbm(p[:, 0] * .8 + 40, p[:, 1] * .8 + p[:, 2] * .6, 2, 27) > .70; keep &= ~(on & ~w & hole)
        return tn, keep

    def meta(s):
        """для страницы: где стоят постройки и какие у них стены парадные"""
        out = []
        for h in s.homes.values(): c = h['M'][:2, 3] + h['R'][:2, :2] @ h['mid']; out.append([h['kind'], h['own'], *[round(float(v), 2) for v in (*c, h['M'][2, 3], *h['half'], math.atan2(h['R'][1, 0], h['R'][0, 0]))], ''.join('1' if w else '0' for w in h['white'])])
        return dict(homes=out, path=[[[round(float(v), 2) for v in q[:2]] for q in p[::2]] for p, *_ in s.path])

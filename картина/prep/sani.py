"""Лошадь, запряжённая в розвальни: стоит у ограды, ждёт. Лошадь, дуга и сбруя те же, что у возов живой деревни, сани свои."""
import math
import numpy as np
import scena as Q
import obozy as W
from common import lib, arrays
from luchi import nrm

DYE = {'coat': (.085, .040, .020), 'mane': (.012, .010, .010), 'arc': (.20, .060, .035)}; HAY = ('#a59a55', '#8f8b48', '#b7a766')


def horse():
    v, f, c = W.horse(); v = v.astype(float); n = np.zeros_like(v); q = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); [np.add.at(n, f[:, i], q) for i in range(3)]; n = nrm(n); n = -n if (n * (v - [-.05, 0, 1.0])).sum(1).mean() < 0 else n
    dark, coat = c.max(1) < .001, c.min(1) > .9; c = np.where(coat[:, None], DYE['coat'], np.where(dark[:, None], DYE['mane'], c)); c = c * (1 - .5 * (1 - Q.sm(.2, .8, v[:, 2])) * coat)[:, None]
    k = Q.sm(.55, 1.05, v[:, 0] + (v[:, 2] - 1.3) * .4) * .20; o = np.array([.58, 0, 1.28]); turn = lambda a, o: np.c_[(a - o)[:, 0] * np.cos(k) + (a - o)[:, 2] * np.sin(k), a[:, 1] - o[1], -(a - o)[:, 0] * np.sin(k) + (a - o)[:, 2] * np.cos(k)] + o      # голову опустила, устала ждать
    return turn(v, o), f, c, turn(n, np.zeros(3))


def sledge():
    k = W.Kit(); w = W.WOODS; P = W.P
    for s in (-1, 1):
        k.tube([(-1.75, s * .40, .045), (.95, s * .40, .045), (1.32, s * .39, .10), (1.52, s * .37, .30), (1.50, s * .35, .52)], .038, 6, P, col=w[1]); k.tube([(-2.05, s * .92, .42), (-.4, s * .72, .46), (1.48, s * .36, .52)], .030, 6, P, col=w[0])
        for x in (-1.35, -.45, .45): k.cyl((x, s * .40, .05), (x, s * .42, .34), .028, .028, 6, P, col=w[2])
    for x in (-1.5, -1.0, -.5, 0, .5, 1.0): W.plank(k, x - .10, x + .10, -.66 + .10 * (x > .3), .66 - .10 * (x > .3), .32, .35, w[3])
    g = np.random.default_rng(8); th = np.linspace(0, math.tau, 22); ph = np.linspace(0, math.pi / 2, 7); at = lambda t, p: np.array([-.55 + 1.15 * math.cos(t) * math.cos(p) ** .5, .72 * math.sin(t) * math.cos(p) ** .5, .33 + .50 * math.sin(p) * (1 + .10 * math.sin(3 * t))]); k.grid(np.stack([[at(t, p) for t in th] for p in ph]), P, col=lib.lin(HAY[1]), smooth=True)
    T, F = g.uniform(0, math.tau, 260), np.arcsin(g.uniform(0, .98, 260)); p = [at(t, q) for t, q in zip(T, F)]; out = [lib.nrm(q - np.array([-.5, 0, .2])) for q in p]; W.tufts(k, p, [lib.nrm(np.cross(o, g.normal(0, 1, 3)) + o * .2 - [0, 0, .4]) for o in out], out, .26, .034, HAY, g); return k


def team(x, y, az):
    """упряжка целиком на карте: az, куда смотрит лошадь, градусы от севера по часовой. Отдаёт одну сетку"""
    a = math.radians(90 - az); c, s = math.cos(a), math.sin(a); R = np.array([[c, -s, 0], [s, c, 0], [0, 0, 1.]]); at = lambda q: np.array([x, y]) + R[:2, 0] * q; h = W.HORSE; lib.R = W.A.R = np.random.default_rng(1); out = []; za, zb = (float(Q.ground(*at(q))) for q in (h, -.3))
    def put(name, p, i, col, n, ox=0., z=za): p = p + [ox, 0, 0]; out.append((name, p @ R.T + [x, y, z], i, col, n @ R.T))
    v, f, col, n = horse(); put('лошадь', v, f, col, n, h, za - .06)
    for name, k in (('сбруя', W.harness((.6, .80), (1.45, .50))), ('сани', sledge())):
        D = np.concatenate(k.D); k.A = [np.arange(q, q + len(b), dtype=float) for q, b in zip(np.r_[0, np.cumsum([len(b) for b in k.V])], k.V)]; m = W.arrays_kept(k); j = m['var'].astype(int); col = np.where(D[j][:, None] > .5, DYE['arc'], np.clip(m['col'], 0, 1)); slope = np.clip((m['p'][:, 0] + .3) / (h + .3), 0, 1)[:, None] * [0, 0, za - zb]; put(name, m['p'] + slope, m['i'], col, m['n'], 0, zb - .05)
    k = np.r_[0, np.cumsum([len(q[1]) for q in out])]; return [('упряжка', np.concatenate([q[1] for q in out]), np.concatenate([q[2] + a for q, a in zip(out, k)]), np.concatenate([q[3] for q in out]), np.concatenate([q[4] for q in out]))]      # один предмет: мазок лошади не обрывается у каждого ремня

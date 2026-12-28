"""Собрать картину: python sobrat.py ПАПКА_ВЫХОДА -> kartina.bin и кисть. Около минуты."""
import json, math, os, sys, time
sys.dont_write_bytecode = True
import numpy as np
import scena as Q, mazki as B
from luchi import Eye, nrm

T0 = time.time(); say = lambda *a: print(f'{time.time() - T0:5.1f} с', *a, flush=True)
W, H = 1980, 900; FOV = 33.; rng = np.random.default_rng(5)


def camera():
    """откуда смотрим и куда плывём: из-за спин толпы, чуть вбок и вперёд"""
    at = lambda u, v, up: np.array([*Q.place(u, v), float(Q.ground(*Q.place(16.2, -1.2))) + up]); mid = at(16.2, -1.2, 2.75); to = np.array([*Q.place(-9, .6), 14.6]); return mid, to


def main(out):
    from tolpa import crowd
    folk, fire, breath = crowd(); S, twigs, light = Q.build(folk); glow_at = [f for f, _ in fire]; fire = fire + [(light, .55)]; say('в кадре', len(S.i), 'граней,', len(folk), 'сеток людей,', len(fire), 'факелов'); mid, to = camera(); E = Eye(mid, to, FOV, W, H); side, ahead = E.r, nrm(E.f * [1, 1, 0]); glow = nrm(np.mean(glow_at, 0) + [0, 0, 5.] - mid)
    path = [(-1.5, -.7), (1.5, .9), (-.8, -.3), (.8, .5)]; names = np.array(S.names); kind_of = np.array([1 if n == 'земля' else 2 if n in ('дом', 'окно', 'ворота', 'ограда', 'липа') else 3 for n in names]); fig = kind_of == 3; hard = np.array([k == 3 or n in ('ограда', 'ворота') for k, n in zip(kind_of, names)]); behind = np.where(fig, .010, .05); all_ = heaven(mid, to, glow)
    for i, off in enumerate([None] + path):
        e = E if off is None else Eye(mid + side * off[0] + ahead * off[1], to, FOV, W, H); V = B.look(S, e, fire, np.random.default_rng(100 + i), glow, ao=12 if off is None else 7, soft=2 if off is None else 1); kind = np.where(V['k'] < 0, 0, kind_of[np.maximum(V['k'], 0)]); ang, edge = B.flow(V, kind); say('взгляд', i)
        if off is None:
            new = np.ones((H, W), bool)
        else:      # что с середины не видно: заслонено или за краем полотна
            p = V['p'].reshape(-1, 3); ok = V['k'].ravel() >= 0; x, y, z = E.see(p); inn = (x > 2) & (x < W - 3) & (y > 2) & (y < H - 3); seen = np.zeros(len(p), bool); q = ok & inn; seen[q] = S.free(p[q] + V['n'].reshape(-1, 3)[q] * .02, b=np.broadcast_to(mid, p[q].shape)); seen[~ok] = inn[~ok]; new = ~seen.reshape(H, W); new = B.blur(new.astype(float), 1.5) > .35
        f = np.where(V['k'] >= 0, fig[np.maximum(V['k'], 0)], False); d = edge / (edge + np.percentile(edge, 80)); near = V['z'] < 30
        def put(step, L, Wd, layer, mask=None):
            x, y = B.scatter(W, H, step, rng); X, Y = x.astype(int), y.astype(int); ok = new[Y, X] & (V['k'][Y, X] >= 0)
            if mask is not None: ok &= rng.random(len(x)) < mask[Y, X]
            if ok.any(): all_.append(B.lay(V, x[ok], y[ok], ang, L, Wd, layer, rng, np.r_[hard, False] if off is None else np.ones(len(hard) + 1, bool), 0. if off is None else np.r_[behind, 0.]))      # что видно только сбоку, рисуем раньше соседей
        put(22, 78, 27, 0); put(9.5, 40, 13.5, 1, np.where(f, 1., .55 + .45 * d)); put(5.2, 21, 6.6, 2, np.where(f, .95, np.where(kind == 2, .75 * d + .1, .5 * d ** 1.5))); put(3.1, 11, 3.7, 3, np.where(f, .30 + .70 * d, .30 * d ** 3))
    m = B.join(all_); say('мазков', len(m['z'])); tw = branches(S, twigs, E, fire); m = B.join([m, tw]); say('с ветками', len(m['z']))
    from pisat import write; steam = [dict(at=(a - E.at).tolist(), dir=d.tolist()) for a, d in breath if d @ E.f < .8]; write(out, m, E, fire, dict(breath=steam, torches=len(glow_at)), dict(side=side.tolist(), ahead=ahead.tolist(), to=to.tolist()), S, rng); say('готово')


def heaven(mid, to, glow):
    """небо пишем отдельно и с запасом по краям: оно за всем"""
    e = Eye(mid, to, FOV * 1.25, W, H); V = B.heaven(e, glow); ang, _ = B.flow(V, np.zeros((H, W), int)); return [B.lay(V, *B.scatter(W, H, step, rng), ang, L, Wd, layer, rng) for step, L, Wd, layer in ((22, 86, 28, 0), (12, 46, 13, 1), (7.5, 25, 6.5, 2))]


def branches(S, twigs, E, fire):
    """тонкие ветки: каждый кусок ветки один мазок"""
    P = np.concatenate([p[:-1] for p, _ in twigs]); N = np.concatenate([p[1:] for p, _ in twigs]); R = np.concatenate([r[:-1] for _, r in twigs]); c = (P + N) / 2; x0, y0, z = E.see(P); x1, y1, _ = E.see(N); px = z * E.k * 2 / E.h; L = np.hypot(x1 - x0, y1 - y0); ok = (z > 2) & ((x0 + x1) / 2 > -250) & ((x0 + x1) / 2 < E.w + 250) & (y0 > -60) & (y0 < E.h) & (L > 1.5); ok &= rng.random(len(z)) < np.clip(L / 9, .25, 1)
    P, N, R, c, x0, y0, x1, y1, z, px, L = (a[ok] for a in (P, N, R, c, x0, y0, x1, y1, z, px, L)); ok = S.free(np.broadcast_to(E.at, c.shape).copy(), b=c); n = nrm(E.at - c); base, warm, who = B.shade(S, c, n, np.full(c.shape, (.075, .060, .052)), fire, rng, ao=2, soft=1); wd = np.maximum(R * 2.3, px * 1.25)
    m = dict(p=c, a=np.arctan2(-(y1 - y0), x1 - x0), L=L * px * 1.25, W=wd, base=base * .8, warm=warm, who=who, k=np.full(len(c), 9999), z=z, layer=np.full(len(c), 2), w=wd / px, l=L, back=np.zeros(len(c))); return B.take(m, ok)


if __name__ == '__main__': main(os.path.abspath(sys.argv[1]))

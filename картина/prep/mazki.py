"""Как художник кладёт мазки. Сначала лучами считаем, что видно и как оно освещено, потом раскладываем мазки: крупные понизу, мельче там, где лица, руки и края.
Мазок висит в мире на своём месте, поэтому при ходе камеры ближнее сдвигается относительно дальнего. То, что открывается сбоку, дописывается с соседних точек."""
import math
import numpy as np
from scipy.ndimage import gaussian_filter as blur, sobel
from luchi import Eye, nrm

LUM = np.array([.30, .59, .11]); MOON = nrm(np.array([.50, -.66, .56]))


def shade(S, p, n, c, fire, rng, ao=14, soft=2, wrap=.18):
    """свет в точке двумя частями: ночь (небо, луна) и факелы, и какой факел тут главный"""
    q = p + n * .015; amb = np.zeros((len(p), 3)); SKY = np.array([.0165, .0310, .0720]); LOW = np.array([.022, .028, .050])
    for _ in range(ao): d = nrm(n + nrm(rng.normal(size=n.shape)) * .98); open_ = S.free(q, d=d); up = d[:, 2:3].clip(0, 1); amb += np.where(open_[:, None], SKY * (.5 + .5 * up), LOW * .22) / ao
    ml = np.zeros(len(p))
    for _ in range(soft): d = nrm(MOON + rng.normal(size=p.shape) * .03); ml += (n @ MOON).clip(0) * S.free(q, d=d) / soft
    base = c * (amb + ml[:, None] * np.array([.030, .047, .084])); K = np.zeros((len(p), len(fire)))
    for j, (F, power) in enumerate(fire):
        for _ in range(soft):
            G = np.asarray(F) + rng.normal(size=p.shape) * [.06, .06, .12]; L = G - p; r = np.linalg.norm(L, axis=1); k = (((n * L).sum(1) / r + wrap) / (1 + wrap)).clip(0) / (r * r + .30) * power; go = k > 3e-4; hit = np.zeros(len(p), bool); hit[go] = S.free(q[go], b=G[go]); K[:, j] += k * hit / soft
    return base, c * K.sum(1)[:, None] * np.array([1., .43, .105]), K.argmax(1)


def sky(D, G, E):
    """ночное небо: низкие облака, у горизонта чуть светлее, над факелами тёплый отсвет"""
    e = D[:, 2]; a = np.arctan2(D @ nrm(E.r), D @ nrm(E.f * [1, 1, 0])); n = sum(np.sin(a * k * 2.1 + e * k * 5.3 + s) * np.cos(e * k * 9.1 - a * k * 1.4 + s * 2) / k for k, s in ((3, 1.), (5, 2.2), (8, .4), (13, 5.))); t = np.clip(n * 1.1 + .35, 0, 1)[:, None]
    c = np.array([.0050, .0090, .0250]) * (1 - t) + np.array([.0165, .0265, .0540]) * t; low = np.exp(-(e.clip(0) / .16) ** 2)[:, None]; c = c * (1 + .5 * low) + np.array([.018, .021, .032]) * low * .55; g = np.exp(-((D @ G).clip(-1, 1) - 1) ** 2 / .0035)[:, None]; return c + np.array([.050, .020, .008]) * g * .55


def look(S, E, fire, rng, glow, **k):
    O, D = E.rays(); K, p, n, c, far = S.hit(O, D); ok = K >= 0; base = np.zeros_like(p); warm = np.zeros_like(p); who = np.zeros(len(p), int); base[~ok] = sky(D[~ok], glow, E); base[ok], warm[ok], who[ok] = shade(S, p[ok], n[ok], c[ok], fire, rng, **k); p[~ok] = E.at + D[~ok] * 420.
    pane = K == S.names.index('окно'); warm[pane] = np.array([.95, .50, .16]); base[pane] = 0; who[pane] = len(fire) - 1      # окно светит само
    f = lambda a: a.reshape(E.h, E.w, *a.shape[1:]); z = (p - E.at) @ E.f; return dict(E=E, k=f(K), p=f(p), n=f(n), z=f(z), base=f(base), warm=f(warm), who=f(who))


def heaven(E, glow):
    """одно небо без деревьев и дома: оно лежит под всем, поэтому за ветками не открываются дыры"""
    _, D = E.rays(); f = lambda a: a.reshape(E.h, E.w, *a.shape[1:]); c = sky(D, glow, E); p = E.at + D * 420.; o = np.zeros_like(c); return dict(E=E, k=np.full((E.h, E.w), -1), p=f(p), n=f(-D), z=f((p - E.at) @ E.f), base=f(c), warm=f(o), who=f(np.zeros(len(p), int)))


def flow(V, kind):
    """куда ведёт кисть: вдоль складок, краёв и границ света; где ровно, там по форме предмета. Угол в плоскости полотна"""
    L = np.sqrt((V['base'] * 5 + V['warm']) @ LUM + 1e-4); L = L / (L + .35); xx = yy = xy = 0
    for s, w in ((1.6, 1.), (4., .8)): l = blur(L, s); gx, gy = sobel(l, 1), sobel(l, 0); xx, yy, xy = xx + w * gx * gx, yy + w * gy * gy, xy + w * gx * gy
    lz = np.log(V['z']); gx, gy = np.clip(sobel(lz, 1), -.3, .3), np.clip(sobel(lz, 0), -.3, .3); xx, yy, xy = xx + .05 * gx * gx, yy + .05 * gy * gy, xy + .05 * gx * gy
    h, w = L.shape; Y, X = np.mgrid[:h, :w]; E = V['E']; a = np.where(kind == 0, .35 * np.sin(X / 210 + 1.3 * np.sin(Y / 130)) + .25 * np.sin(Y / 90 + X / 330), 0.)      # небо: длинные волны
    t = V['n'] - (V['n'] @ E.f)[..., None] * E.f; form = np.arctan2(-(t @ E.u), t @ E.r) + math.pi / 2; a = np.where(kind == 1, form * 1., a); a = np.where(kind == 2, math.pi / 2, a); a = np.where(kind == 3, math.pi / 2 + .25 * np.sin(X / 9.), a)      # снег по склону, стены отвесно, одежда сверху вниз
    c = 2.5e-4 + .03 * np.percentile(xx + yy, 60); vx, vy = -np.sin(a), np.cos(a); xx, yy, xy = xx + c * vx * vx, yy + c * vy * vy, xy + c * vx * vy; q = [blur(m, 3.2) for m in (xx, yy, xy)]; return .5 * np.arctan2(2 * q[2], q[0] - q[1]) + math.pi / 2, np.sqrt(blur(xx + yy, 1.5))


def scatter(w, h, step, rng):
    """ровная россыпь: сетка со сдвигом"""
    x, y = np.meshgrid(np.arange(step / 2, w, step), np.arange(step / 2, h, step * .87)); x = x + (np.arange(len(x)) % 2)[:, None] * step / 2; return ((x + rng.uniform(-.42, .42, x.shape) * step).clip(0, w - 1).ravel(), (y + rng.uniform(-.42, .42, y.shape) * step).clip(0, h - 1).ravel())


def lay(V, x, y, ang, L, W, layer, rng, hard=None, back=0.):
    """мазки в точках полотна: длину режем там, где предмет кончается и за ним даль, цвет берём средний по всей длине.
    hard: у каких предметов мазок не заходит и под соседа спереди (люди, решётка): камера сдвинется, и хвост вылезет. back: на сколько отодвинуть в порядке рисования"""
    h, w = V['z'].shape; at = lambda m, X, Y: m[np.clip(Y, 0, h - 1).astype(int), np.clip(X, 0, w - 1).astype(int)]; k0, z0 = at(V['k'], x, y), at(V['z'], x, y); a = at(ang, x, y) + rng.normal(size=len(x)) * .13; tight = np.zeros(len(x), bool) if hard is None else hard[k0]; ca, sa = np.cos(a), np.sin(a)
    def reach(dx, dy, far):
        r = np.full(len(x), far, float); go = np.ones(len(x), bool)
        for t in np.linspace(0, 1, 9)[1:]: X, Y = x + dx * far * t, y + dy * far * t; k, z = at(V['k'], X, Y), at(V['z'], X, Y); stop = go & (k != k0) & (tight | (z > z0 * 1.004)) | go & (z > z0 * 1.12 + .02); r[stop] = (far * (t - .125))[stop] if np.ndim(far) else far * (t - .125); go &= ~stop
        return r
    L = np.broadcast_to(L, x.shape) * rng.uniform(.75, 1.3, len(x)); W = np.broadcast_to(W, x.shape) * rng.uniform(.8, 1.2, len(x)); f, b = reach(ca, sa, L / 2), reach(-ca, -sa, L / 2); s, t = reach(-sa, ca, W / 2), reach(sa, -ca, W / 2); lo = np.maximum(W * .22, .9); s, t = np.maximum(s, lo / 2), np.maximum(t, lo / 2)
    cx, cy = x + ca * (f - b) / 2 - sa * (s - t) / 2, y + sa * (f - b) / 2 + ca * (s - t) / 2; L, W = np.maximum(f + b, 2.), s + t; B = np.zeros((len(x), 3)); F = np.zeros((len(x), 3)); N = np.zeros(len(x))
    for i in np.linspace(-.42, .42, 7):
        for j in (-.3, 0, .3): X, Y = cx + ca * L * i - sa * W * j, cy + sa * L * i + ca * W * j; o = (at(V['k'], X, Y) == k0).astype(float) + 1e-3 * (i == 0 and j == 0); B += at(V['base'], X, Y) * o[:, None]; F += at(V['warm'], X, Y) * o[:, None]; N += o
    B /= np.maximum(N, 1e-3)[:, None]; F /= np.maximum(N, 1e-3)[:, None]; z = z0; E = V['E']; px = z * E.k * 2 / h; p = E.at + z[:, None] * E.f + ((cx - w / 2) * px)[:, None] * E.r - ((cy - h / 2) * px)[:, None] * E.u
    return dict(p=p, a=-a, L=L * px, W=W * px, base=B, warm=F, who=at(V['who'], x, y), k=k0, z=z, layer=np.full(len(x), layer), w=W, l=L, back=np.full(len(x), back) if np.ndim(back) == 0 else back[k0])


def take(m, q): return {k: v[q] for k, v in m.items()}
def join(L): return {k: np.concatenate([m[k] for m in L]) for k in L[0]}

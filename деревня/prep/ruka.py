"""Рисовка предметов: вещь сделана руками, покрыта мазками и стоит, а не висит. Общие приёмы для любой мелкой вещи вблизи, правила в README, «Рисовка предметов».
ФОРМА: bar (доска, книга, ножка), pipe (жердь, ремень, дуга), pot (всё, что точили и лепили на круге), lump (хлеб, яблоко), slab (плоский срез), patch (плоское пятно любой формы), drape (ткань, которая правда упала на стол). Ни одного ровного ребра.
МАЗОК: brush кладёт мазки по поверхности вдоль формы, 2-3 близких тона. Рисует их src/ruka.js той же кистью, что траву и плетень. Сама сетка под мазками темнее, она видна только в просветах.
КАСАНИЕ: touch, мягкое тёмное пятно там, где вещь стоит.
Мазок описан строкой из 16 чисел: место 3, случай 1, вдоль 3, полдлины 1, наружу 3, полширины 1, цвет 3, упаковка 1 (тень, блеск, насколько повёрнут к зрителю)."""
import math
import numpy as np

TAU = math.tau
nrm = lambda a: a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-9)


def noise(p, seed=0, f=1.):
    """мягкий случай в точках p от -1 до 1: сумма нескольких волн в разные стороны"""
    g = np.random.default_rng(seed); p = np.asarray(p, float) * f; s = np.zeros(p.shape[:-1])
    for i in range(6): d = nrm(g.normal(0, 1, p.shape[-1])); s += np.sin(p @ d * g.uniform(2.2, 5.5) + g.uniform(0, TAU)) * (.9 if i < 3 else .5)
    return s / 2.6


def mix(A, u, v):
    """значение сетки A[a, b, k] в дробных клетках u, v"""
    i, j = np.clip(u.astype(int), 0, A.shape[0] - 2), np.clip(v.astype(int), 0, A.shape[1] - 2); u, v = (u - i)[:, None], (v - j)[:, None]; return (A[i, j] * (1 - u) + A[i + 1, j] * u) * (1 - v) + (A[i, j + 1] * (1 - u) + A[i + 1, j + 1] * u) * v


def curve(pts, n=13):
    """плавная линия через точки: ручка, дужка, носик"""
    Q = np.asarray(pts, float); Q = np.r_[2 * Q[:1] - Q[1:2], Q, 2 * Q[-1:] - Q[-2:-1]]; t = np.linspace(0, len(pts) - 1, n); i = np.minimum(t.astype(int), len(pts) - 2); f = (t - i)[:, None]; a, b, c, d = Q[i], Q[i + 1], Q[i + 2], Q[i + 3]; return .5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f ** 2 + (3 * b - a - 3 * c + d) * f ** 3)


def field(P):
    """нормали сетки"""
    return nrm(np.cross(np.gradient(P, axis=0), np.gradient(P, axis=1)))


def put(P, M): P = np.asarray(P, float); return P if M is None else P @ np.asarray(M)[:3, :3].T + np.asarray(M)[:3, 3]


class Hand:
    """примесь к Kit: k.dabs мазки, k.spots пятна касания"""
    def hands(s):
        if not hasattr(s, 'dabs'): s.dabs = []; s.spots = []
        return s
    def tone(s, cols): return np.atleast_2d(cols) if isinstance(cols, np.ndarray) else np.array([s.lin(c) for c in ((cols,) if isinstance(cols, str) else cols)])

    # ---------------------------------------------------------------- мазок
    def brush(s, P, cols, L=.07, W=.017, cover=2.2, along=0, turn=.12, shine=0., face=.10, paint=None, keep=None, out=1, clump=9., seat=.003, loop=False, N=None):
        """мазки по сетке P[a, b, 3], вдоль первой (along=0) или второй стороны. cover: сколько слоёв; turn: насколько гуляет рука; loop: сторона, вдоль которой ведём, замкнута.
        paint(u, v, цвет) меняет цвет по месту на сетке, keep(u, v) оставляет не везде; u и v от 0 до 1. N: свои нормали, чтобы свет лепил складки сильнее"""
        s.hands(); g = s.g; P = np.asarray(P, float)
        if along: P = P.transpose(1, 0, 2); N = None if N is None else N.transpose(1, 0, 2); out = -out if N is None else out
        a, b = P.shape[:2]; e0 = P[1:, :-1] - P[:-1, :-1]; e1 = P[:-1, 1:] - P[:-1, :-1]; e2 = P[1:, 1:] - P[1:, :-1]; e3 = P[1:, 1:] - P[:-1, 1:]; A = (np.linalg.norm(np.cross(e0, e1), axis=-1) + np.linalg.norm(np.cross(e2, e3), axis=-1)).ravel() / 2
        closed = np.allclose(P[:, 0], P[:, -1], atol=1e-6); n = max(3, int(round(A.sum() * cover / (4 * L * W * .62)))); c = np.cumsum(A) / A.sum(); q = np.searchsorted(c, (np.arange(n) + g.uniform(0, 1, n)) / n).clip(0, len(A) - 1); i, j = np.divmod(q, b - 1); u, v = i + g.uniform(0, 1, n), j + g.uniform(0, 1, n); wide = W * g.uniform(.88, 1.14, n)
        # и вбок тоже: у края вещи мазок отступает на свою ширину, а на ребре становится тоньше. Поэтому цвет не заходит на соседнюю вещь и край у вещи чистый
        side = np.c_[np.zeros(a), np.cumsum(np.linalg.norm(np.diff(P, axis=1), axis=-1), 1)][np.round(u).astype(int)]; span = side[:, -1]; to = lambda x: np.array([np.interp(x[k], side[k], np.arange(b)) for k in range(n)]); s_ = np.array([np.interp(v[k], np.arange(b), side[k]) for k in range(n)])
        if not closed: wide = np.minimum(wide, span * .5); s_ = np.clip(s_, np.minimum(wide * .92, span / 2), np.maximum(span - wide * .92, span / 2)); v = np.minimum(to(s_), b - 1.001)
        for _ in range(4): l_, r_ = s_ - wide, s_ + wide; l_, r_ = (l_ % np.maximum(span, 1e-9), r_ % np.maximum(span, 1e-9)) if closed else (np.maximum(l_, 0), np.minimum(r_, span)); sag = np.linalg.norm((mix(P, u, to(l_)) + mix(P, u, to(r_))) / 2 - mix(P, u, v), axis=-1); wide = np.where(sag > .22 * wide, wide * .68, wide)
        rows = np.r_[np.zeros((1, b)), np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=-1), 0)]; m = v.astype(int); f = v - m; far = lambda t: mix(rows[..., None], t, v)[:, 0]; whole = far(np.full(n, a - 1.)); half = np.minimum(L * g.uniform(.84, 1.14, n), whole * .48)
        # мазок не вылезает за край и не торчит на сгибе: концы ищем на самой поверхности, а где она круто гнётся, мазок короче
        d = far(u); d = d if loop else np.clip(d, half, np.maximum(whole - half, half)); tab = np.linspace(0, a - 1, 65); R = np.stack([mix(rows[..., None], np.full(n, t), v)[:, 0] for t in tab]); find = lambda x: np.array([np.interp(x[k], R[:, k], tab) for k in range(n)])
        def ends(h):
            lo, hi = d - h, d + h
            if loop: lo, hi = lo % whole, hi % whole
            return mix(P, find(lo), v), mix(P, find(hi), v)
        u = find(d); p = mix(P, u, v)
        for _ in range(3):
            A_, B_ = ends(half); sag = np.linalg.norm((A_ + B_) / 2 - p, axis=-1); half = np.where(sag > .16 * half, half * .66, half)
        A_, B_ = ends(half); x = B_ - A_; half = np.maximum(np.linalg.norm(x, axis=-1) / 2, W * .8); x = nrm(x); m = field(P) if N is None else np.asarray(N, float); m = nrm(mix(m, u, v)) * out; flat = nrm(mix(field(P), u, v)); y = np.cross(flat, x); t = g.normal(0, turn, n)[:, None]; x = nrm(x * np.cos(t) + y * np.sin(t)); m = nrm(m - x * (m * x).sum(-1, keepdims=True)); U, V = u / (a - 1), v / (b - 1); U, V = (V, U) if along else (U, V)
        T = s.tone(cols); w = np.clip((noise(p, int(g.integers(1 << 30)), clump) * .80 + g.uniform(-.22, .22, n)) * .5 + .5, 0, .999); C = T[(w * len(T)).astype(int)] * g.uniform(.975, 1.025, n)[:, None]      # тон меняется пятнами, а не от мазка к мазку, иначе вещь рябит
        if paint is not None: C = paint(U, V, C)
        ok = np.ones(n, bool) if keep is None else keep(U, V); k = int(ok.sum()); s.dabs.append(np.c_[p[ok] + m[ok] * seat, g.uniform(0, 1, k), x[ok], half[ok], m[ok], np.minimum(wide, half * .8)[ok], C[ok], np.full((k, 3), (1., shine, face))])
    def stroke(s, p, d, n, col, L=.05, W=.012, shine=0., face=.2):
        """один мазок своей рукой: блик, корешок, полоска"""
        s.hands(); s.dabs.append(np.r_[p, s.g.uniform(0, 1), nrm(np.asarray(d, float)), L, nrm(np.asarray(n, float)), W, s.tone(col)[0], 1., shine, face][None])
    def trail(s, P, N, cols, L=.05, W=.010, gap=.15, shine=0., face=.05, lay=.006):
        """мазки друг за другом вдоль линии: полоса на ткани, ободок. gap: сколько мазков кисть пропустила. При gap=0 линия сплошная и ровная: так обводят край, чтобы вещь читалась"""
        P = np.asarray(P, float); N = nrm(np.asarray(N, float)); r = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; q = 0.
        while q < r[-1]:
            if s.g.random() > gap: at = lambda t: np.array([np.interp(t, r, P[:, k]) for k in range(3)]); l = next((l for l in (L, L * .7, L * .5, L * .36) if np.linalg.norm((at(max(q - l * .7, 0)) + at(min(q + l * .7, r[-1]))) / 2 - at(q)) < .12 * l), L * .36); a, b = at(max(q - l * .7, 0)), at(min(q + l * .7, r[-1])); n = np.array([np.interp(q, r, N[:, k]) for k in range(3)]); s.stroke(at(q) + nrm(n) * lay, b - a, n, s.one(cols), l * s.g.uniform(.9, 1.1), W * (s.g.uniform(.92, 1.08) if gap == 0 else s.g.uniform(.82, 1.18)), shine, face)
            else: l = L
            q += l * (s.g.uniform(.9, 1.1) if gap == 0 else s.g.uniform(1.0, 1.4))
    def ring(s, M, r, z, k=(1, 1), n=25): t = np.linspace(0, TAU, n); q = np.stack([r * k[0] * np.cos(t), r * k[1] * np.sin(t), np.full(n, float(z))], -1); return put(q, M)
    def hoop(s, M, r, z, cols, L=.03, W=.009, gap=.1, shine=0., face=.2, k=(1, 1)):
        """ободок вокруг посуды"""
        s.trail(s.ring(M, r, z, k), s.ring(None, 1, 0) @ np.asarray(M)[:3, :3].T, cols, L, W, gap, shine, face)
    # ---------------------------------------------------------------- касание
    def touch(s, x, y, z, rx, ry=None, rz=0., dark=.8, up=(0, 0, 1.), M=None):
        """вещь стоит здесь: пятно чуть шире самой вещи"""
        s.hands(); q = np.array([[math.cos(rz), math.sin(rz), 0]]); p = np.array([[x, y, z]], float); u = np.array([up], float)
        if M is not None: R = np.asarray(M)[:3, :3]; p = put(p, M); q = q @ R.T; u = u @ R.T
        s.spots.append(np.r_[p[0], s.g.uniform(0, 1), q[0], rx, u[0], ry or rx, dark])

    # ---------------------------------------------------------------- форма
    def under(s, cols, k=.74): return s.tone(cols).mean(0) * k
    def gleam(s, seed=0, k=.34):
        """металл: по кругу идут светлые и тёмные столбы, как отражения"""
        f = np.random.default_rng(seed).uniform(0, TAU, 2); return lambda u, v, c: c * (1 + k * np.clip(np.sin(v * TAU * 3 + f[0] + .5 * np.sin(u * 7)) + .7 * np.sin(v * TAU * 5 + f[1]), -1.2, 1.5))[:, None]
    def pot(s, prof, cols, M=None, n=20, wob=.022, lean=.012, L=.05, W=.016, cover=2.4, shine=0., along=1, paint=None, kind=0, dark=.90, face=.10, bare=False):
        """посуда: контур чуть дышит, ось чуть гуляет"""
        g = s.g; prof = np.asarray(prof, float); f = g.uniform(0, TAU, 5); t = np.linspace(0, TAU, n + 1); z = prof[:, 1]; h = np.ptp(z) + 1e-6; w = (z - z.min()) / h; r = prof[:, :1] * (1 + wob * (np.sin(2 * t + f[0] + 2 * w[:, None]) + .6 * np.sin(3 * t + f[1] - 3 * w[:, None]) + .5 * np.sin(5 * w[:, None] + f[2])))
        P = put(np.stack([r * np.cos(t) + (lean * h * np.sin(2.2 * w + f[3]))[:, None], r * np.sin(t) + (lean * h * np.sin(2.6 * w + f[4]))[:, None], np.repeat(z[:, None], n + 1, 1) + wob * .25 * prof[:, :1] * np.sin(t + f[1])], -1), M); s.grid(P, kind, col=s.under(cols, dark), smooth=True)
        if not bare: s.brush(P, cols, min(L, max(prof[:, 0].max() * .75, .012)), W, cover, along, shine=shine, face=face, paint=paint, out=-1, loop=along == 1)
        return P
    def lump(s, c, r, cols, M=None, wob=.05, n=(9, 14), L=.05, W=.018, cover=2.4, shine=0., paint=None, along=1, flat=0., dark=.90, face=.10):
        """хлеб, яблоко, камень. flat: насколько осела снизу"""
        r = np.broadcast_to(np.asarray(r, float), 3); p, t = np.meshgrid(np.linspace(-math.pi / 2, math.pi / 2, n[0]), np.linspace(0, TAU, n[1]), indexing='ij'); Q = np.stack([np.cos(t) * np.cos(p), np.sin(t) * np.cos(p), np.sin(p)], -1); Q *= (1 + wob * noise(Q, int(s.g.integers(1 << 30)), .8))[..., None]; Q[..., 2] = np.where(Q[..., 2] < 0, Q[..., 2] * (1 - flat), Q[..., 2])
        P = put(Q * r + c, M); s.grid(P, 0, col=s.under(cols, dark), smooth=True); s.brush(P, cols, min(L, r.max() * .7), W, cover, along, shine=shine, face=face, paint=paint, out=-1, loop=along == 1); return P
    def bar(s, c, size, cols, M=None, wob=.006, p=5., n=16, m=None, L=.09, W=.018, cover=1.6, kind=0, dark=.90, shine=0., taper=1., face=.06, turn=.06, paint=None, bend=0., keep=None):
        """брусок с мятыми скруглёнными рёбрами: доска, ножка, книга. Длинная сторона любая, мазки вдоль неё"""
        g = s.g; size = np.asarray(size, float); ax = int(np.argmax(size)); o = [i for i in range(3) if i != ax]; len_ = size[ax]; m = m or max(3, min(14, int(len_ / .16) + 2)); t = np.linspace(0, TAU, n + 1); e = 2 / p; cr = np.stack([np.sign(np.cos(t)) * np.abs(np.cos(t)) ** e, np.sign(np.sin(t)) * np.abs(np.sin(t)) ** e], -1); w = np.linspace(-.5, .5, m); w = np.r_[-.5, w, .5]; k = np.r_[0, np.full(m, 1.), 0]; k[1] = k[-2] = .93; q = noise(np.c_[w * len_ * 3, 0 * w], int(g.integers(1 << 30))) ; b = np.sin(math.pi * (w + .5)) * bend
        P = np.zeros((m + 2, n + 1, 3)); P[..., ax] = (w * len_)[:, None]
        for i, a in enumerate(o): P[..., a] = cr[:, i] * size[a] / 2 * (k * np.linspace(1, taper, m + 2))[:, None] + (q * wob)[:, None] * (1 if i else -.7) + (b[:, None] if a == 2 else 0)
        P += noise(P, int(g.integers(1 << 30)), 6.)[..., None] * wob * .5 * np.where(np.arange(3) == ax, 1.5, 1.); P = put(P + c, M); a0 = np.linspace(0, float(np.sum(size[o]) * 2), n + 1); uv = np.stack(np.broadcast_arrays((w * len_)[:, None] + g.uniform(0, 40), a0[None] + g.uniform(0, 40)), -1); out = 1 if np.linalg.det(np.eye(3)[[o[0], o[1], ax]]) > 0 else -1
        s.grid(P, kind, uv=uv, col=s.under(cols, dark), smooth=True, flip=out > 0); cap = (.5 - 1.02 / (m + 1)) if size[o].min() < 2.5 * W else 1.
        s.brush(P, cols, min(L, len_ * .42), W, cover, 0, turn, shine, face, paint, lambda u, v: (np.abs(u - .5) < cap) & (True if keep is None else keep(u, v)), -out); return P      # у тонкой доски торец мазками не трогаем: мазок шире него и лёг бы на соседнюю вещь
    def pipe(s, pts, rad, cols, M=None, n=9, kind=0, wob=.045, L=.09, W=.018, cover=1.6, dark=.90, shine=0., face=.06, turn=.05, paint=None):
        """жердь, ветка, ремень, дужка: круглое вдоль линии, толщина дышит. Кольцо, если концы сошлись. Тонкое рисуем двумя линиями, повёрнутыми к зрителю"""
        g = s.g; P = put(pts, M); m = len(P); r = np.broadcast_to(np.asarray(rad, float), (m,)); closed = np.linalg.norm(P[0] - P[-1]) < 1e-6; T = nrm(np.gradient(P, axis=0))
        if closed: T[0] = T[-1] = nrm(P[1] - P[-2])
        U = np.zeros_like(P); u = nrm(np.cross(T[0], (0, 0, 1.) if abs(T[0][2]) < .9 else (1., 0, 0)))
        for i in range(m): u = nrm(u - (u @ T[i]) * T[i]); U[i] = u
        V = np.cross(T, U); t = np.linspace(0, TAU, n + 1); l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; f = g.uniform(0, TAU, 2); q = 0 if closed else l[:, None] * 2.4 / max(r.mean() * 8, .2)
        if closed:
            a = math.atan2(U[-1] @ V[0], U[-1] @ U[0]) * l / l[-1]; U, V = U * np.cos(a)[:, None] - V * np.sin(a)[:, None], V * np.cos(a)[:, None] + U * np.sin(a)[:, None]
        R = (r[:, None] * (1 + wob * (np.sin(2 * t + f[0] + q) + .7 * np.sin(3 * t + f[1] - q))))[..., None]; Q = P[:, None] + R * (np.cos(t)[:, None] * U[:, None] + np.sin(t)[:, None] * V[:, None])
        s.grid(Q, kind, uv=np.stack(np.broadcast_arrays(l[:, None] + g.uniform(0, 40), t[None] * r.mean() + g.uniform(0, 40)), -1), col=s.under(cols, dark), var=.5, smooth=True)
        if r.mean() < W * .62: [s.trail(P, U * k, cols, L * .8, float(r.mean()) * 1.02, 0, shine, .8, float(r.mean())) for k in (-1, 1)]
        else: s.brush(Q, cols, L, min(W, r.mean() * .95), cover, 0, turn, shine, face, paint, out=-1, loop=closed)
        return Q
    def patch(s, pts, cols, M=None, z=0., L=.08, W=.018, cover=2., ang=0., turn=.10, edge=None, dark=.88, shine=0., face=.05, fill=True, paint=None):
        """плоское пятно любой формы: осколок, звезда, фигура на иконе. pts: углы по кругу (x, y), должно быть видно из середины. Мазки в одну сторону, каждый обрезан по краю. edge: цвет обводки, True свой"""
        g = s.g; s.hands(); A = np.asarray(pts, float); B = np.roll(A, -1, 0); c = A.mean(0); n = len(A); cr = np.abs((A - c)[:, 0] * (B - c)[:, 1] - (A - c)[:, 1] * (B - c)[:, 0]); area = cr.sum() / 2; k = max(2, int(round(area * cover / (4 * L * W * .5)))); M = np.eye(4) if M is None else np.asarray(M)
        if fill: s.add([(*c, z), *np.c_[A, np.full(n, z)]], [[0, 1 + i, 1 + (i + 1) % n] for i in range(n)], 0, col=s.under(cols, dark), smooth=False, M=M)
        i = g.choice(n, k, p=cr / cr.sum()); a, b = np.sqrt(g.uniform(0, 1, k))[:, None], g.uniform(0, 1, k)[:, None]; p = c * (1 - a) + (A[i] * (1 - b) + B[i] * b) * a; t = ang + g.normal(0, turn, k); d = np.stack([np.cos(t), np.sin(t)], -1); e = B - A
        def reach(p, d):      # сколько до края в эту сторону
            q = d[:, None, 0] * e[None, :, 1] - d[:, None, 1] * e[None, :, 0]; q = np.where(np.abs(q) < 1e-9, 1e-9, q); w = A[None] - p[:, None]; l = (w[..., 0] * e[None, :, 1] - w[..., 1] * e[None, :, 0]) / q; u = (w[..., 0] * d[:, None, 1] - w[..., 1] * d[:, None, 0]) / q; return np.where((l > 0) & (u >= -1e-6) & (u <= 1 + 1e-6), l, 9.).min(1).clip(0, 9)
        y = np.stack([-d[:, 1], d[:, 0]], -1); up, dn = reach(p, y), reach(p, -y); wide = np.minimum(W * g.uniform(.86, 1.14, k), np.maximum((up + dn) / 2, .001)); p = p + y * (np.maximum(wide - dn, 0) - np.maximum(wide - up, 0))[:, None]; h = L * g.uniform(.84, 1.14, k); f, r = h, h
        for v in (-.7, .7): q = p + y * (wide * v)[:, None]; f, r = np.minimum(f, reach(q, d)), np.minimum(r, reach(q, -d))
        p = p + d * ((f - r) / 2)[:, None]; h = np.maximum((f + r) / 2, .002); ok = h > .15 * L; R = M[:3, :3]; X = np.c_[d, np.zeros(k)] @ R.T; N = np.tile(R[:, 2], (k, 1)); P = put(np.c_[p, np.full(k, z)], M) + N * .003; T = s.tone(cols); v = np.clip((noise(np.c_[p, p[:, :1]], int(g.integers(1 << 30)), .9 / max(math.sqrt(area), .05)) * .8 + g.uniform(-.22, .22, k)) * .5 + .5, 0, .999); C = T[(v * len(T)).astype(int)] * g.uniform(.975, 1.025, k)[:, None]
        if paint is not None: C = paint(p, C)
        s.dabs.append(np.c_[P, g.uniform(0, 1, k), X, h, N, np.minimum(wide, h * .8), C, np.full((k, 3), (1., shine, face))][ok])
        if edge is not None: q = c + (A - c) * (1 - .45 * W / max(math.sqrt(area / math.pi), W)); q = put(np.c_[np.r_[q, q[:1]], np.full(n + 1, z)], M); s.trail(q, np.tile(R[:, 2], (n + 1, 1)), cols if edge is True else edge, L * .6, W * .45, 0, shine, face, .005)
    def slab(s, c, d, r, cols, M=None, wob=.03, n=16, rings=4, L=.045, W=.017, cover=2.2, paint=None, dark=.85, shine=0., side=(1., 0, 0), keep=None):
        """плоский срез: круг с неровным краем. Мазки поперёк, а не по кругу"""
        d = nrm(np.asarray(d, float)); u = nrm(np.cross(np.cross(d, side), d)); w = np.cross(d, u); t = np.linspace(0, TAU, n + 1); f = s.g.uniform(0, TAU, 2); q = np.linspace(0, 1, rings + 1)[:, None]; R = r * q * (1 + wob * (np.sin(2 * t + f[0]) + .6 * np.sin(5 * t + f[1])) * q); P = np.asarray(c, float) + (R * np.cos(t))[..., None] * u + (R * np.sin(t))[..., None] * w; P = put(P, M); s.grid(P, 0, col=s.under(cols, dark), smooth=True); s.brush(P, cols, min(L, r * .6), W, cover, 1, .20, shine, .05, paint, keep, 1, loop=True); return P


# ---------------------------------------------------------------- ткань
def drape(wide, deep, solids, step=.035, at=(0., 0.), turn=0., seed=1, steps=260, rest=9, start=None, full=.5):
    """кусок ткани падает на твёрдое и повисает сам: отсюда складки, волнистый край и свисающие углы. solids: коробки (x0, x1, y0, y1, верх, толщина). full: насколько ткань пышная, на сколько складок собирается у края. Возвращает сетку [a, b, 3] и места её узлов на ткани в метрах"""
    g = np.random.default_rng(seed); a, b = int(round(wide / step)) + 1, int(round(deep / step)) + 1; S = np.stack(np.meshgrid(np.linspace(-wide / 2, wide / 2, a), np.linspace(-deep / 2, deep / 2, b), indexing='ij'), -1); c, s = math.cos(turn), math.sin(turn); top = max(q[4] for q in solids) if start is None else start
    P = np.concatenate([np.stack([S[..., 0] * c - S[..., 1] * s + at[0], S[..., 0] * s + S[..., 1] * c + at[1]], -1), np.full((a, b, 1), top + .012)], -1); P[..., 2] += .010 * noise(S, seed + 5, 1.6) + g.uniform(0, .002, (a, b)); O = P.copy(); wind = np.stack([noise(S, seed + 7 + i, 4.2) for i in (0, 1)], -1) * .00042 * full; hx, hy = wide / (a - 1), deep / (b - 1); pairs = []
    def link(i0, j0, di, dj, stiff):
        # пары одного рода не должны делить узел, поэтому по очереди
        I, J = np.meshgrid(np.arange(max(0, -di), a - max(0, di)), np.arange(max(0, -dj), b - max(0, dj)), indexing='ij'); r = math.hypot(di * hx, dj * hy); k = (I // max(1, abs(di)) if di else J // max(1, abs(dj))) % 2
        for q in (0, 1): m = k == q; pairs.append(((I[m], J[m]), (I[m] + di, J[m] + dj), r, stiff))
    for q in ((1, 0, 1.), (0, 1, 1.), (1, 1, .35), (1, -1, .35), (2, 0, .16), (0, 2, .16)): link(0, 0, *q)
    for it in range(steps):
        v = (P - O) * (.985 if it < steps * .7 else .93); O = P.copy(); P = P + v; P[..., 2] -= .00042; P[..., :2] += wind * (P[..., 2:] < top - .03)
        for _ in range(rest):
            for A, B, r, k in pairs: d = P[B] - P[A]; l = np.linalg.norm(d, axis=-1, keepdims=True); e = d * (.5 * k * (l - r) / np.maximum(l, 1e-6)); P[A] += e; P[B] -= e
        for x0, x1, y0, y1, h, th in solids:
            R = .018; ins = (P[..., 0] > x0 - R) & (P[..., 0] < x1 + R) & (P[..., 1] > y0 - R) & (P[..., 1] < y1 + R) & (P[..., 2] < h + .004)
            D = np.stack([P[..., 0] - (x0 - R), (x1 + R) - P[..., 0], P[..., 1] - (y0 - R), (y1 + R) - P[..., 1], h + .004 - P[..., 2]], -1); w = D.argmin(-1); ins &= P[..., 2] > h - th
            for f, (ax, val) in enumerate(((0, x0 - R), (0, x1 + R), (1, y0 - R), (1, y1 + R), (2, h + .004))): m = ins & (w == f); P[..., ax][m] = val
            m = ins & (w == 4); P[..., :2][m] = O[..., :2][m] + (P[..., :2][m] - O[..., :2][m]) * .25      # на столе ткань почти не скользит
        P[..., 2] = np.maximum(P[..., 2], .01)
    return P, S


def finish(k, col8, occlude, half):
    """упаковать мазки и пятна вещи: цвет, тень от соседних складок и вещей. None, если вещь не рисована мазками"""
    if not getattr(k, 'dabs', None): return None
    D = np.concatenate(k.dabs); ao = occlude(D[:, :3], D[:, 8:11]); q = lambda a: np.round(np.clip(a, -1, 1) * 32767).astype('<i2'); three = lambda a: np.stack([a[:, 0], a[:, 2], -a[:, 1]], -1)
    d = np.c_[q(three(D[:, :3]) / half), q(D[:, 3:4]), q(three(D[:, 4:7])), q(D[:, 7:8]), q(three(D[:, 8:11])), q(D[:, 11:12])]; c = np.c_[col8(D[:, 12:15]), np.round(np.clip(ao, 0, 1) * 255), np.round(D[:, 16] * 7) + 8 * np.round(D[:, 17] * 7), np.zeros((len(D), 3))].astype(np.uint8)
    S = np.array(k.spots) if k.spots else np.zeros((0, 13)); return d, c, np.c_[three(S[:, :3]), S[:, 3:4], three(S[:, 4:7]), S[:, 7:8], three(S[:, 8:11]), S[:, 11:13]].astype('<f4')

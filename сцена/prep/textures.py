"""Бесшовные фактуры: дерево, серое дерево, побелка, краска, штукатурка, торец, солома, шум. И отдельная карта износа."""
from common import *
import cv2
from PIL import Image

S = 1024
V, U = np.meshgrid((np.arange(S) + .5) / S, (np.arange(S) + .5) / S, indexing='ij'); U = U.astype(np.float32); V = V.astype(np.float32)


def noise(u, v, fx, fy, seed):
    """градиентный шум, который повторяется без шва"""
    r = np.random.default_rng(seed); g = r.random((fy, fx)) * 2 * np.pi; gx, gy = np.cos(g).astype(np.float32), np.sin(g).astype(np.float32)
    x, y = u * fx, v * fy; ix, iy = np.floor(x).astype(np.int32), np.floor(y).astype(np.int32); x = x - ix; y = y - iy
    f = lambda t: t * t * t * (t * (t * 6 - 15) + 10)
    c = lambda i, j: gx[(iy + j) % fy, (ix + i) % fx] * (x - i) + gy[(iy + j) % fy, (ix + i) % fx] * (y - j)
    a, b = f(x), f(y); return (c(0, 0) * (1 - a) + c(1, 0) * a) * (1 - b) + (c(0, 1) * (1 - a) + c(1, 1) * a) * b


def fb(fx, fy, o=5, gain=.55, seed=0, u=None, v=None, std=.13):
    u = U if u is None else u; v = V if v is None else v; s = 0; a = 1.
    for i in range(o):
        if fx * 2 ** i > S or fy * 2 ** i > S: break
        s = s + a * noise(u, v, fx * 2 ** i, fy * 2 ** i, seed * 31 + i); a *= gain
    return .5 + (s - s.mean()) / s.std() * std


def ramp(x, stops):
    p = [a for a, _ in stops]; c = np.array([lin(b) if isinstance(b, str) else [b] * 3 for _, b in stops]); return np.stack([np.interp(x, p, c[:, k]) for k in range(3)], -1)


def normal(h, mu, mv):
    """h в метрах, mu и mv: размер плитки в метрах"""
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * mu / S); gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / (2 * mv / S)
    n = np.stack([-gx, -gy, np.ones_like(h)], -1); return n / np.linalg.norm(n, axis=-1, keepdims=True)


def wood(c1, c2, c3, seed, crack=.40, knots=6, dark='#1c130c'):
    r = np.random.default_rng(seed); u, v = U, V + .010 * (fb(3, 3, 3, .5, seed + 1) - .5) * 4; kn = np.zeros_like(U); ring = np.zeros_like(U)
    for _ in range(knots):     # сучки: волокно огибает их
        a, b, q = r.random(), r.random(), r.uniform(.016, .034); du = (U - a + .5) % 1 - .5; dv = (V - b + .5) % 1 - .5; d = np.hypot(du * 2.4 / 1.5, dv * .8) / q
        v = v + np.sign(dv) * .020 * np.exp(-(d / 2.2) ** 2) * (1 - np.exp(-(np.abs(dv) * .8 / q) ** 2)); kn = np.maximum(kn, np.exp(-d ** 4)); ring = ring + np.exp(-(d / 1.7) ** 2) * np.sin(d * 9)
    g = fb(8, 31, 6, .62, seed, u, v, .085) + .04 * ring; fine = fb(16, 256, 2, .5, seed + 2, u, v); cr = np.clip((fb(3, 60, 3, .5, seed + 3, u, v, .085) - (crack - .07)) / .09, 0, 1)
    c = ramp(g + .10 * (fine - .5), [(.28, c1), (.52, c2), (.78, c3)]); c = c * cr[..., None] + lin(dark) * (1 - cr[..., None]); c = c * (1 - .72 * kn[..., None])
    h = .0016 * g + .0030 * cr + .0010 * fine - .0010 * kn; return c, normal(h, 2.4, .8), .86 + .14 * cr


def lime():
    a = fb(3, 3, 5, .6, 41); br = fb(5, 90, 3, .55, 42); sp = fb(64, 64, 3, .6, 43); cr = np.clip((fb(9, 12, 5, .65, 44) - .27) / .03, 0, 1)
    c = ramp(a, [(.3, '#ffffff'), (.75, '#d8cdb6')]) * (.90 + .20 * br)[..., None]; c = np.clip(c * (.93 + .14 * sp)[..., None] * (.80 + .20 * cr)[..., None], 0, 1); return c, normal(.0009 * br + .0009 * sp + .0012 * cr, 2., 2.), .95 + .05 * sp


def paint():
    g = fb(8, 40, 5, .6, 51); fine = fb(16, 256, 2, .5, 52); cr = np.clip((fb(4, 70, 3, .5, 53) - .28) / .05, 0, 1); m = (1 - .42 * g) * (.62 + .38 * cr) * (.94 + .12 * fine) * 1.18
    return np.repeat(np.clip(m, 0, 1)[..., None], 3, 2), normal(.0007 * g + .0016 * cr + .0005 * fine, 2.4, .8), .80 + .4 * (1 - cr)


def plaster():
    a = fb(2, 2, 7, .65, 61); sp = fb(48, 48, 4, .6, 62); st = fb(24, 3, 4, .6, 63); cr = np.clip((fb(6, 6, 6, .68, 64) - .20) / .03, 0, 1)
    c = ramp(a, [(.42, '#ffffff'), (.75, '#ded3bf')]) * (.94 + .12 * sp)[..., None] * (.96 + .08 * st)[..., None] * (.88 + .12 * cr)[..., None]; return np.clip(c, 0, 1), normal(.0018 * sp + .0016 * cr + .003 * a, 2., 2.), np.ones_like(a)


def end():
    x, y = (U - .5) * .3, (V - .5) * .3; d = np.hypot(x, y) * (1 + .10 * (fb(3, 3, 3, .5, 71) - .5) * 4); an = np.arctan2(y, x); w = .60 + .25 * np.sin(d * 420) + .10 * np.sin(d * 1130)
    ck = np.ones_like(U)
    for a, l in ((.4, .11), (2.3, .08), (3.9, .10), (5.2, .06)): e = np.abs((an - a - .25 * np.sin(d * 60) + np.pi) % (2 * np.pi) - np.pi) * d; ck = np.minimum(ck, 1 - (e < .0018 * (1 - d / l)) * (d < l) * .85)
    c = ramp(w, [(0, '#80664b'), (1, '#ffffff')]) * ck[..., None]; return c, normal(.0012 * w + .003 * ck, .3, .3), np.ones_like(U)


def straw():
    """соломенная подстилка: тысячи соломин вдоль ската, внахлёст"""
    q = 2; n = S * q; M = 1.5; r = np.random.default_rng(81); C = np.zeros((n, n, 3), np.float32); C[:] = lin('#33260f'); H = np.zeros((n, n), np.float32); k = n / M
    st = ramp(r.random(9000), [(0, '#e6c67c'), (.35, '#d6b264'), (.6, '#bfa266'), (.85, '#9d9170'), (1, '#f0d593')])
    for i in range(9000):
        x, y, l, a, w = r.random() * M, r.random() * M, r.uniform(.30, .66), r.normal(0, .07), r.uniform(.008, .015); hh = i / 9000; sh = r.uniform(.55, 1.05) * (.45 + .55 * hh)
        for ox in (0, -M, M):
            for oy in (0, -M, M):
                x0, y0 = (x + ox) * k, (y + oy) * k; x1, y1 = x0 + l * k, y0 + a * l * k
                if max(x0, x1) < -30 or min(x0, x1) > n + 30 or max(y0, y1) < -30 or min(y0, y1) > n + 30: continue
                p0, p1 = (int(x0), int(y0)), (int(x1), int(y1)); tk = max(int(w * k), 2); c = st[i] * sh
                cv2.line(C, p0, p1, (c * .62).tolist(), tk); cv2.line(C, p0, p1, c.tolist(), max(tk // 2, 1)); cv2.line(H, p0, p1, hh * .5 + .2, tk); cv2.line(H, p0, p1, hh * .5 + .5, max(tk // 2, 1))
    C = cv2.resize(C, (S, S), interpolation=cv2.INTER_AREA); H = cv2.resize(H, (S, S), interpolation=cv2.INTER_AREA); return C, normal(H * .008, M, M), np.ones((S, S))


def grit():
    a = fb(26, 26, 4, .6, 91); b = fb(4, 4, 4, .6, 92); m = (1 - .35 * a) * (.92 + .16 * b) * 1.12; return np.repeat(np.clip(m, 0, 1)[..., None], 3, 2), normal(.0012 * a, 1., 1.), np.ones_like(a)


def turf():
    """трава сверху: тысячи травинок внахлёст, нижние в тени верхних. R: яркость, G: желтизна, B: высота"""
    q = 2; n = S * q; M = 2.4; k = n / M; r = np.random.default_rng(95); N = 60000; im = np.zeros((n, n, 3), np.float32); im[:] = (.05, .35, 0)
    K = 2600; g = r.integers(0, K, N); az = r.random(N) * 2 * np.pi; rd = .11 * np.sqrt(r.random(N)); x, y = (r.random(K) * M)[g] + rd * np.cos(az + r.normal(0, .8, N)), (r.random(K) * M)[g] + rd * np.sin(az + r.normal(0, .8, N)); h = (.10 + .34 * r.random(N) ** 1.3) * r.uniform(.45, 1.35, K)[g]; ln = h * r.uniform(.25, 1.0, N); hue = np.clip(r.random(N) * .6 + r.random(K)[g] * .4, 0, 1); lm = r.uniform(.62, 1.12, N) * (.86 + .22 * np.cos(az - 2.3)); w = r.uniform(.0022, .0040, N)
    t = np.array([0, .3, .6, .85, 1.]); px = x[:, None] + np.cos(az)[:, None] * ln[:, None] * t ** 1.6; py = y[:, None] + np.sin(az)[:, None] * ln[:, None] * t ** 1.6; z = h[:, None] * (t - .22 * t * t); hw = w[:, None] * (1 - t ** 1.7 * .93); sx, sy = -np.sin(az)[:, None], np.cos(az)[:, None]
    A = np.stack([px - sx * hw, py - sy * hw], -1); B = np.stack([px + sx * hw, py + sy * hw], -1); quad = np.stack([A[:, :-1], B[:, :-1], B[:, 1:], A[:, 1:]], 2).reshape(-1, 4, 2); zm = ((z[:, :-1] + z[:, 1:]) / 2).ravel()
    c = np.stack([(.06 + .94 * sm(.02, .30, zm)) * np.repeat(lm, 4), np.clip(np.repeat(hue, 4) * .75 + .35 * np.tile((t[:-1] + t[1:]) / 2, N) ** 2, 0, 1), np.clip(zm / .36, 0, 1)], -1); o = np.argsort(zm); quad, c = quad[o] * k, c[o].tolist()
    for ox in (0, -n, n):
        for oy in (0, -n, n):
            Q = quad + (ox, oy); ok = (Q.max(1) > 0).all(1) & (Q.min(1) < n).all(1) if (ox or oy) else np.ones(len(Q), bool)
            if ox or oy: LATE.extend((i, Q[i]) for i in np.flatnonzero(ok))
    late = {}; [late.setdefault(i, []).append(p) for i, p in LATE]; fx = 16
    for i in range(len(quad)):
        cv2.fillConvexPoly(im, np.round(quad[i] * fx).astype(np.int32), c[i], cv2.LINE_8, 4)
        for p in late.get(i, ()): cv2.fillConvexPoly(im, np.round(p * fx).astype(np.int32), c[i], cv2.LINE_8, 4)
    im = cv2.resize(im, (S, S), interpolation=cv2.INTER_AREA); im[..., 0] *= .5 / im[..., 0].mean(); return np.clip(im, 0, 1)


LATE = []


def main():
    Image.fromarray(u8(turf())).save(os.path.join(OUT, 'turf.jpg'), quality=88, subsampling=0)
    L = [wood('#5a3b22', '#8f6238', '#b88a55', 11), wood('#574c3f', '#85786a', '#a99e8d', 12, .42, 4, '#1d1915'), lime(), paint(), plaster(), end(), straw(), grit()]
    al = np.concatenate([u8(srgb8(c)) for c, _, _ in L]); nr = np.concatenate([np.dstack([u8(n[..., :2] * .5 + .5), u8(np.clip(r, 0, 1))]) for _, n, r in L])
    Image.fromarray(al).save(os.path.join(OUT, 'mat_a.jpg'), quality=90, subsampling=0); Image.fromarray(nr).save(os.path.join(OUT, 'mat_n.jpg'), quality=92, subsampling=0)
    w = np.dstack([fb(10, 10, 7, .84, 101), fb(18, 18, 6, .7, 102), fb(2, 2, 6, .6, 103)]); Image.fromarray(u8(w)).save(os.path.join(OUT, 'wear.jpg'), quality=93, subsampling=0)
    print('фактуры', [round(os.path.getsize(os.path.join(OUT, f)) / 1e6, 2) for f in ('mat_a.jpg', 'mat_n.jpg', 'wear.jpg')], 'МБ')


if __name__ == '__main__': main()

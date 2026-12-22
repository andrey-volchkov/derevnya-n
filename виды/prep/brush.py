"""Мазки и ткани: повторяющиеся узоры. Пишет data/brush.png, data/daub.png и data/fabric.jpg"""
import sys, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates
OUT = sys.argv[1]; r = np.random.default_rng(5); sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def noise1(n, f, seed):       # гладкий шум по строке
    g = np.random.default_rng(seed).random(f + 3); x = np.linspace(0, f, n); i = x.astype(int); t = x - i; t = t * t * (3 - 2 * t); return g[i] * (1 - t) + g[i + 1] * t
def tile(n, f, seed):         # гладкий шум, который сходится по краям
    g = np.random.default_rng(seed).random((f, f)); x = np.arange(n) / n * f; i = x.astype(int); t = x - i; t = t * t * (3 - 2 * t); j = (i + 1) % f; a = g[i][:, i] * (1 - t) + g[i][:, j] * t; b = g[j][:, i] * (1 - t) + g[j][:, j] * t; return a * (1 - t)[:, None] + b * t[:, None]

# 16 отдельных мазков: R непрозрачность, G высота краски
W, H = 256, 96; atlas = np.zeros((H * 4, W * 4, 3), np.uint8); X, Y = np.meshgrid(np.linspace(-1, 1, W), np.linspace(-1, 1, H))
def mark(k, W=W, H=H, X=X, Y=Y):
    bend = (noise1(W, 3, k * 9 + 1) - .5) * .34 * sm(-1, .2, X[0]); y = Y - bend[None]; row = np.clip(((y + 1.4) / 2.8 * 199), 0, 199)
    fine = (noise1(200, 34, k * 9 + 2) * .6 + noise1(200, 80, k * 9 + 3) * .4); br = map_coordinates(fine, [row], order=1); br = br + (gaussian_filter(np.random.default_rng(k).random((H, W)), (.7, 16)) - .5) * 1.6
    half = (.70 + .16 * (noise1(W, 5, k * 9 + 4) - .5))[None] * np.sqrt(np.clip(1 - np.abs(X) ** 5, 0, 1)); a = sm(-.02, .12, half - np.abs(y) + .30 * (br - .5)); tail = map_coordinates(noise1(200, 16, k * 9 + 5), [row], order=1); a *= sm(-1.0, -.90, X - .10 * tail) * (1 - sm(-.16, .10, X - (.42 + .56 * tail)))
    a *= 1 - sm(.1, 1.1, X) * sm(.62, .38, br) * .95; h = .30 + .62 * br + .30 * np.exp(-((half - np.abs(y) - .06) / .07) ** 2); return np.clip(a, 0, 1), np.clip(h, 0, 1)
for k in range(16): a, h = mark(k); s = np.s_[(k // 4) * H:(k // 4 + 1) * H, (k % 4) * W:(k % 4 + 1) * W]; atlas[s] = np.stack([a, h, a * 0], -1) * 255
Image.fromarray(atlas).save(OUT + '/brush.png')

# ковёр мазков: R тон мазка, G высота краски, B оттенок
n = 1024; D = np.zeros((n, n, 3), np.float32); D[:] = .5; small = [mark(k + 40, 150, 34, *np.meshgrid(np.linspace(-1, 1, 150), np.linspace(-1, 1, 34))) for k in range(24)]
for i in range(3400):
    a, h = small[i % 24]; sc = 1.35 - .6 * i / 3400; ang = r.normal(0, .16); w, hh = int(150 * sc), int(34 * sc); c, s = np.cos(ang), np.sin(ang); R = int(np.hypot(w, hh) / 2) + 1; v, u = np.mgrid[-R:R, -R:R]; q = [(-u * s + v * c) / sc + 17, (u * c + v * s) / sc + 75]; al = map_coordinates(a, q, order=1); he = map_coordinates(h, q, order=1); cx, cy = r.integers(0, n, 2); I = np.ix_((np.arange(-R, R) + cy) % n, (np.arange(-R, R) + cx) % n); D[I] = D[I] * (1 - al[..., None]) + np.stack([np.full(al.shape, r.random()), he, np.full(al.shape, r.random())], -1) * al[..., None]
Image.fromarray(np.clip(D * 255, 0, 255).astype(np.uint8)).save(OUT + '/daub.png')

# ткани 512x512: 0 войлок, 1 вязка, 2 вельвет, 3 холст, 4 глина. RG рельеф, B глубина, A не нужен: тон кладём в B
n = 512
def fibres(m, L, wid, curl, seed, ang=None):
    q = np.random.default_rng(seed); hgt = np.zeros((n, n), np.float32); st = np.arange(L); th = (q.random(m) * 2 * np.pi if ang is None else q.normal(ang, .22, m))[:, None] + np.cumsum(q.normal(0, curl, (m, L)), 1) * .5 + q.normal(0, curl * .35, (m, 1)) * st; x = q.random((m, 1)) * n + np.cumsum(np.cos(th), 1); y = q.random((m, 1)) * n + np.cumsum(np.sin(th), 1); z = q.random((m, 1)) * .75 + .25 * np.sin(np.pi * st / L)
    for dx in range(-wid, wid + 1):
        for dy in range(-wid, wid + 1): np.maximum.at(hgt, ((y.astype(int) + dy) % n, (x.astype(int) + dx) % n), (z - .16 * (dx * dx + dy * dy)).astype(np.float32))
    return gaussian_filter(hgt, .7, mode='wrap')
y, x = np.mgrid[0:n, 0:n] / n; w1, w2 = tile(n, 5, 1) - .5, tile(n, 5, 2) - .5; fz = fibres(2600, 60, 0, .12, 8); fz = fz - gaussian_filter(fz, 4, mode='wrap')
felt = fibres(5200, 130, 1, .10, 3) * .8 + tile(n, 9, 4) * .5
def knit(cx=8, cy=9):
    u = ((x + w1 * .014) * cx) % 1; v = ((y + w2 * .014) * cy) % 1; hh = np.zeros((n, n))
    for dv in (-1, 0, 1):
        for sgn in (-1, 1):
            p, q = (u - .5 - sgn * .235), (v - .5 + dv) * cx / cy; ca, sa = np.cos(.42), np.sin(.42); al = q * ca - sgn * p * sa; ac = p * ca + sgn * q * sa; k = np.clip(1 - (al / .66) ** 2 - (ac / .215) ** 2, 0, 1) ** .5; hh = np.maximum(hh, k * (1 + .13 * np.sin((al * 4.2 + sgn * ac * 5.5) * 2 * np.pi)) + .10 * (v + dv))
    return hh + fz * .5
cord = np.abs(np.sin(np.pi * (y * 9 + w1 * .10))) ** .55 * (.92 + .16 * tile(n, 40, 6)) + fz * .5
def weave(m=26):
    u = (x + w1 * .010) * m; v = (y + w2 * .010) * m; iu, iv = np.floor(u), np.floor(v); fu, fv = u - iu, v - iv; q = np.random.default_rng(3); tu, tv = q.uniform(.72, 1.1, m + 3), q.uniform(.72, 1.1, m + 3); over = (iu + iv) % 2; a = np.sqrt(np.clip(1 - ((fu - .5) / (.47 * tu[iu.astype(int) % m])) ** 2, 0, 1)) * (.55 + .45 * np.where(over > 0, 1, -1) * np.sin(np.pi * fv)); b = np.sqrt(np.clip(1 - ((fv - .5) / (.47 * tv[iv.astype(int) % m])) ** 2, 0, 1)) * (.55 - .45 * np.where(over > 0, 1, -1) * np.sin(np.pi * fu)); return np.maximum(a, b) + fz * .6
clay = tile(n, 6, 7) * 1.5 + tile(n, 13, 8) * .7 + tile(n, 30, 9) * .16; q = np.random.default_rng(12)
for i in range(13):
    cx, cy, rad = q.random(), q.random(), q.uniform(.05, .085); dx = (x - cx + .5) % 1 - .5; dy = (y - cy + .5) % 1 - .5; t = q.random() * 6; e = np.hypot(dx * np.cos(t) + dy * np.sin(t), (dy * np.cos(t) - dx * np.sin(t)) * .72); m = 1 - sm(rad * .7, rad, e); clay += m * (-.22 + .085 * np.sin((np.hypot(dx - .02, dy * .8 + .03) + w1 * .02) * 2 * np.pi * 92))
sheet = []
for hh, k in ((felt, 5.), (knit(), 5.5), (cord, 7.), (weave(), 4.2), (clay, 9.)):
    gx = (np.roll(hh, -1, 1) - np.roll(hh, 1, 1)) * k * .5; gy = (np.roll(hh, -1, 0) - np.roll(hh, 1, 0)) * k * .5; l = 1 / np.sqrt(gx * gx + gy * gy + 1); d = (hh - np.percentile(hh, 1)) / (np.percentile(hh, 99) - np.percentile(hh, 1)); sheet.append(np.stack([.5 - gx * l * .5, .5 - gy * l * .5, d], -1))
Image.fromarray((np.clip(np.concatenate(sheet), 0, 1) * 255).astype(np.uint8)).save(OUT + '/fabric.jpg', quality=93, subsampling=0)

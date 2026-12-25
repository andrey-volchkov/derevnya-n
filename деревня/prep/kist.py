"""Тонкая кисть для режима «Красиво».
    python kist.py ПАПКА_ДАННЫХ
В brush.png сверху шестнадцать обычных мазков (их сделал «Визуал»), снизу скрипт кладёт шестнадцать штампов из мелких мазков той же кистью:
пучки травы, ветки с листьями, солома, длинные листья ивы. Красный: где краска, зелёный: светлее или темнее, синий: теплее или холоднее."""
import os, sys
import cv2, numpy as np

DATA = sys.argv[1]; FILE = os.path.join(DATA, 'brush.png'); old = cv2.imread(FILE)[:384, :, ::-1].astype(np.float32) / 255
CELLS = [old[r * 96:r * 96 + 96, c * 256:c * 256 + 256, :2].copy() for r in range(4) for c in range(4)]
g = np.random.default_rng(1800); N = 512; Y, X = np.mgrid[0:N, 0:N].astype(np.float32) / N      # рисуем вдвое крупнее, потом уменьшаем


class Sheet:
    def __init__(s): s.cov = np.zeros((N, N), np.float32); s.tone = np.full((N, N), .5, np.float32); s.hue = np.full((N, N), .5, np.float32)

    def dab(s, x, y, ang, L, W, bend=0., form=lambda t: np.ones_like(t), tone=.5, hue=.5):
        """мазок от точки (x, y) в сторону ang, длиной L и шириной W в долях клетки"""
        c, q = np.cos(ang), np.sin(ang); a = (X - x) * c + (Y - y) * q; b = -(X - x) * q + (Y - y) * c; t = a / L; w = np.maximum(W * form(np.clip(t, 0, 1)), 1e-4)
        u = (8 + t * 212).astype(np.float32); v = (48 + (b - bend * L * t * t) / w * 68).astype(np.float32); src = CELLS[g.integers(16)]; src = src[::-1] if g.random() < .5 else src
        m = cv2.remap(src, u, v, cv2.INTER_LINEAR, borderValue=0); r = np.clip((m[..., 0] - .25) / .4, 0, 1)
        under = cv2.GaussianBlur(np.roll(r, (3, 2), (0, 1)), (0, 0), 4.) * (1 - r); s.tone *= 1 - .42 * under
        s.tone = s.tone * (1 - r) + tone * (.80 + .40 * m[..., 1]) * r; s.hue = s.hue * (1 - r) + hue * r; s.cov = np.maximum(s.cov, m[..., 0])

    def done(s):
        w = np.clip(s.cov, 0, 1) + 1e-3; fill = lambda a: np.where(s.cov > .3, a, cv2.GaussianBlur(a * w, (0, 0), 9) / cv2.GaussianBlur(w, (0, 0), 9)); e = np.minimum(np.minimum(X, 1 - X), np.minimum(Y, 1 - Y)); s.cov *= np.clip(e * 60, 0, 1)
        return cv2.resize(np.dstack([s.cov, np.clip(fill(s.tone), 0, 1), np.clip(fill(s.hue), 0, 1)]).astype(np.float32), (256, 256), interpolation=cv2.INTER_AREA)


def grass():
    s = Sheet(); n = 11
    for i in g.permutation(n):
        y1 = .06 + .88 * (i + .5) / n + g.uniform(-.03, .03); y0 = .5 + (y1 - .5) * .45; L = g.uniform(.62, .97) * (1 - .35 * abs(y1 - .5)); s.dab(.015, y0, (y1 - y0) * .55, L, g.uniform(.055, .085), (y1 - y0) * g.uniform(.3, .9), lambda t: np.clip(1.12 - t, 0, 1) ** .6, g.uniform(.34, .72), g.random())
    return s.done()


def leaves(n, L, W, turn, lean):
    s = Sheet(); put = []
    while len(put) < n:
        p = g.uniform(.10, .90, 2)
        if all(np.hypot(*(p - q)) > .62 / np.sqrt(n) for q in put) or g.random() < .02: put.append(p)
    for x, y in sorted(put, key=lambda p: g.random()):
        a = g.normal(lean, turn); l = L * g.uniform(.8, 1.25); s.dab(x - np.cos(a) * l / 2, y - np.sin(a) * l / 2, a, l, W * g.uniform(.85, 1.25), g.uniform(-.12, .12), lambda t: (4 * np.clip(t, .02, .98) * (1 - np.clip(t, .02, .98))) ** .55, g.uniform(.32, .74), g.random())
    return s.done()


def straw():
    s = Sheet(); n = 13
    for i in g.permutation(n): y = .05 + .90 * (i + .5) / n + g.uniform(-.02, .02); x = g.uniform(.0, .20); s.dab(x, y, g.normal(0, .035), g.uniform(.72, .99) - x * .6, g.uniform(.075, .115), g.uniform(-.03, .03), lambda t: np.clip(1.25 - t * .6, 0, 1), g.uniform(.34, .70), g.random())
    return s.done()


rows = [[grass() for _ in range(4)], [leaves(17, .27, .125, .75, 0) for _ in range(4)], [straw() for _ in range(4)], [leaves(19, .42, .062, .38, 0) for _ in range(4)]]
new = np.vstack([np.hstack(r) for r in rows]); out = np.vstack([old, new]); cv2.imwrite(FILE, np.round(np.clip(out, 0, 1) * 255).astype(np.uint8)[:, :, ::-1], [cv2.IMWRITE_PNG_COMPRESSION, 9]); print('brush.png', out.shape, os.path.getsize(FILE), 'закрашено', [round(float((np.hstack(r)[..., 0] > .22).mean()), 2) for r in rows])

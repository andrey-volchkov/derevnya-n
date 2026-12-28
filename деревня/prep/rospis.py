"""Росписи церкви 1861 года: рисуются здесь же, простыми формами, и ложатся на стену сеткой сдвинутых точек, поэтому вблизи это мазки, а не картинка.
    rai       райский сад с яблоней над входом: свежая роспись
    loza      лозы с яблоками вокруг окон, во всю стену между пилястрами
    svyatye   три старых святых, выгоревших, с потерями: с этого церковь начинает год
Лица нигде не прописаны, только цвет: так во всей деревне."""
import math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from lib import lin
from assets import mi

UP = 64      # точек рисунка на метр
rgb = lambda c: tuple(int(c[i:i + 2], 16) for i in (1, 3, 5))


class Sheet:
    """лист в метрах: x вправо, z вверх, ноль в нижнем левом углу"""
    def __init__(s, w, h, back, seed=1): s.w, s.h = w, h; s.im = Image.new('RGB', (round(w * UP), round(h * UP)), rgb(back)); s.d = ImageDraw.Draw(s.im); s.g = np.random.default_rng(seed)
    def p(s, x, z): return x * UP, (s.h - z) * UP
    def oval(s, x, z, a, b, c, turn=0.):
        q = np.linspace(0, math.tau, 26); u, v = np.cos(q) * a, np.sin(q) * b; s.d.polygon([s.p(x + i * math.cos(turn) - j * math.sin(turn), z + i * math.sin(turn) + j * math.cos(turn)) for i, j in zip(u, v)], rgb(c))
    def poly(s, pts, c): s.d.polygon([s.p(*q) for q in pts], rgb(c))
    def line(s, pts, w, c):
        s.d.line([s.p(*q) for q in pts], rgb(c), max(1, round(w * UP)), 'curve')
        for q in (pts[0], pts[-1]): s.oval(*q, w / 2, w / 2, c)
    def pick(s, *c): return c[s.g.integers(len(c))]
    def speckle(s, n, colours, a=(.05, .12)):
        """широкие неровные мазки фона"""
        for _ in range(n): r = s.g.uniform(*a); s.oval(s.g.uniform(0, s.w), s.g.uniform(0, s.h), r * 1.9, r, s.pick(*colours), s.g.normal(0, .35))
    def array(s, nx, nz): return np.asarray(s.im.filter(ImageFilter.GaussianBlur(UP / 60)).resize((nx, nz), Image.BOX), float) / 255


def leaves(s, x, z, r, n, tones=('#3f7a48', '#5b9450', '#2f6244', '#7fab58')):
    for _ in range(n): a, q = s.g.uniform(0, math.tau), r * math.sqrt(s.g.random()); s.oval(x + q * math.cos(a), z + q * math.sin(a) * .8, .085, .045, s.pick(*tones), a + s.g.normal(0, .5))


def apples(s, x, z, r, n, gap=.17):
    put = []
    for _ in range(n * 30):
        a, q = s.g.uniform(0, math.tau), r * math.sqrt(s.g.random()); c = (x + q * math.cos(a), z + q * math.sin(a) * .8)
        if len(put) < n and all(math.dist(c, o) > gap for o in put): put.append(c); s.oval(*c, .062, .062, s.pick('#c23a2c', '#d24d33', '#b8322b')); s.oval(c[0] - .02, c[1] + .022, .02, .016, '#f0b08a')


def bird(s, x, z, k, body='#c8642e', wing='#2f5f92', tail='#d9a441'):
    """сидит, хвост вниз. k: в какую сторону смотрит и какого роста"""
    f, m = math.copysign(1, k), abs(k); s.line([(x - f * .06 * m, z), (x - f * .24 * m, z - .20 * m)], .07 * m, tail); s.oval(x, z + .04 * m, .13 * m, .08 * m, body, f * .55); s.oval(x - f * .03 * m, z + .03 * m, .09 * m, .045 * m, wing, f * .35); s.oval(x + f * .10 * m, z + .14 * m, .05 * m, .05 * m, body); s.poly([(x + f * .14 * m, z + .16 * m), (x + f * .21 * m, z + .13 * m), (x + f * .14 * m, z + .115 * m)], '#e8c46a')


def saint(s, x, z, h, robe, cloak, halo='#dcae47', face='#c79a72', beard=None, wing=None):
    """фигура в рост h: крылья, плащ, рубаха, нимб, лицо одним пятном"""
    k = h / 1.7
    if wing:
        for f in (-1, 1): s.poly([(x + f * .16 * k, z + 1.36 * k), (x + f * .50 * k, z + 1.30 * k), (x + f * .46 * k, z + .55 * k), (x + f * .22 * k, z + .72 * k)], wing); s.line([(x + f * .20 * k, z + 1.30 * k), (x + f * .42 * k, z + .66 * k)], .05 * k, '#f3ead2')
    s.oval(x, z + 1.52 * k, .235 * k, .235 * k, halo); s.oval(x, z + 1.52 * k, .185 * k, .185 * k, '#ecca74' if halo == '#dcae47' else halo)
    s.poly([(x - .30 * k, z), (x + .30 * k, z), (x + .25 * k, z + .9 * k), (x + .19 * k, z + 1.34 * k), (x - .19 * k, z + 1.34 * k), (x - .25 * k, z + .9 * k)], robe); s.poly([(x - .30 * k, z + .10 * k), (x - .02 * k, z + .22 * k), (x + .05 * k, z + 1.32 * k), (x - .20 * k, z + 1.35 * k), (x - .29 * k, z + .9 * k)], cloak)
    for u in (-.14, .10, .19): s.line([(x + u * k, z + .06 * k), (x + u * .7 * k, z + .92 * k)], .018 * k, '#f0e2c0' if u == .10 else '#3a2f3a')
    s.line([(x + .16 * k, z + 1.08 * k), (x + .04 * k, z + .98 * k)], .085 * k, robe); s.oval(x + .02 * k, z + .99 * k, .045 * k, .04 * k, face); s.oval(x, z + 1.50 * k, .095 * k, .125 * k, face)
    s.poly([(x - .105 * k, z + 1.52 * k), (x + .105 * k, z + 1.52 * k), (x + .08 * k, z + 1.645 * k), (x - .08 * k, z + 1.645 * k)], '#5a3d2a')
    if beard: s.oval(x, z + 1.39 * k, .075 * k, .085 * k, beard)


SKY = ('#5f94b8', '#6ea2c2', '#558ab0', '#79acc6')
def rai(w=2.44, h=2.85):
    """яблоня посередине, под ней цветы и лань, по бокам два ангела, на ветках птицы"""
    s = Sheet(w, h, SKY[0], 7); s.speckle(260, SKY); m = w / 2; s.oval(m, h * .60, w * .43, h * .33, '#a9cbd0'); s.speckle(0, SKY)
    s.poly([(0, 0), (w, 0), (w, .42), (w * .78, .50), (w * .5, .44), (w * .2, .52), (0, .44)], '#4d8a4c')
    for _ in range(110): s.oval(s.g.uniform(0, w), s.g.uniform(.02, .44), .07, .03, s.pick('#5f9c52', '#3f7a48', '#79ac58'), s.g.normal(1.3, .4))
    for _ in range(34): x, z = s.g.uniform(.05, w - .05), s.g.uniform(.05, .42); s.oval(x, z, .035, .035, s.pick('#f3e8d2', '#d8503a', '#e8c04a', '#e9b6b0'))
    s.line([(m - .02, .34), (m + .03, .85), (m - .02, 1.35)], .17, '#7a5236')
    for a, b in (((-.03, 1.1), (-.55, 1.65)), ((.02, 1.2), (.58, 1.72)), ((-.02, 1.35), (-.22, 2.15)), ((.0, 1.35), (.26, 2.2))): s.line([(m + a[0], a[1]), (m + b[0], b[1])], .09, '#7a5236')
    for x, z, r, n in ((-.50, 1.72, .36, 110), (.52, 1.76, .36, 110), (0, 2.18, .46, 170), (-.30, 2.02, .32, 90), (.32, 2.04, .32, 90), (0, 1.76, .34, 90)): leaves(s, m + x, z, r, n)
    for x, z, r, n in ((-.52, 1.70, .32, 6), (.52, 1.74, .32, 6), (0, 2.18, .42, 9)): apples(s, m + x, z, r, n)
    saint(s, .36, .30, 1.30, '#b23a2e', '#3a6aa0', wing='#e6c57c'); saint(s, w - .36, .30, 1.30, '#3f7a56', '#c8853a', wing='#e6c57c'); bird(s, m - .42, 2.36, 1.1); bird(s, m + .46, 2.38, -1.1, '#2f6f8a', '#c23a2c')
    s.oval(m + .30, .52, .20, .095, '#c08a56', .05); s.line([(m + .44, .56), (m + .50, .76)], .06, '#c08a56'); s.oval(m + .53, .79, .06, .04, '#c08a56', -.3); s.line([(m + .50, .82), (m + .46, .93)], .018, '#7a5236'); s.line([(m + .53, .82), (m + .57, .93)], .018, '#7a5236')      # лань
    b = .075
    for q in ([(0, 0), (w, 0), (w, b), (0, b)], [(0, h - b), (w, h - b), (w, h), (0, h)], [(0, 0), (b, 0), (b, h), (0, h)], [(w - b, 0), (w, 0), (w, h), (w - b, h)]): s.poly(q, '#d9a441')
    return s


def loza(w, h, seed=3, birds=2):
    """две лозы снизу доверху по краям окна, яблоки, цветы, птицы"""
    s = Sheet(w, h, '#ece6d6', seed); s.speckle(int(46 * w * h), ('#ece6d6', '#e6dfcc', '#f1ecdf', '#dfe2dc')); g = s.g
    for f in (0, 1):
        x0 = .17 if f == 0 else w - .17; k = 1 if f == 0 else -1; z = np.linspace(.02, h - .10, int(h / .16)); x = x0 + k * .09 * np.sin(z * 3.1 + seed + f * 2); s.line(list(zip(x, z)), .05, '#54703a')
        for i, (a, b) in enumerate(zip(x, z)):
            for q in range(5): t = g.uniform(0, math.tau); s.oval(a + .11 * math.cos(t), b + .11 * math.sin(t), .085, .042, s.pick('#3f7a48', '#5b9450', '#2f6244', '#86ae5a'), t)
            if i % 4 == 2: c = (a + k * .13, b); s.oval(*c, .068, .068, s.pick('#c23a2c', '#d24d33')); s.oval(c[0] - .02, c[1] + .024, .02, .016, '#f0b08a')
            if i % 4 == 0:
                for q in range(5): s.oval(a + k * .12 + .045 * math.cos(q * 1.257), b + .045 * math.sin(q * 1.257), .03, .03, '#f4e9d6')
                s.oval(a + k * .12, b, .024, .024, '#e0ae3c')
    top = h - .30
    for x in np.linspace(.4, w - .4, max(2, int(w / .34))): leaves(s, x, top + .10 * math.sin(x * 4), .15, 16); apples(s, x, top, .10, 1)
    for i in range(birds): bird(s, .42 if i % 2 == 0 else w - .42, h * (.55 + .22 * i), 1.2 if i % 2 == 0 else -1.2, *(('#c8642e', '#2f5f92', '#d9a441') if i % 2 == 0 else ('#2f6f8a', '#c23a2c', '#e0ae3c')))
    return s


def svyatye(w=2.44, h=2.85, seed=11):
    """старая роспись: краска выгорела, местами осыпалась до штукатурки"""
    s = Sheet(w, h, '#a9b3ac', seed); s.speckle(200, ('#a3b0ae', '#b4b8aa', '#9aa8a8', '#bcbba8')); s.poly([(0, 0), (w, 0), (w, .42), (0, .36)], '#a39a76')
    saint(s, w / 2, .26, 2.12, '#8d5f52', '#66768a', '#c0a566', '#b3977c', '#8f8272'); saint(s, .44, .24, 1.82, '#7d8468', '#94705a', '#b9a06a', '#b09680', '#7a6a5a'); saint(s, w - .44, .24, 1.82, '#6d7888', '#9a7d58', '#b9a06a', '#b09680')
    s.im = Image.blend(s.im, Image.new('RGB', s.im.size, rgb('#c4bba6')), .26); s.d = ImageDraw.Draw(s.im)
    for _ in range(46):      # потери
        x, z, r = s.g.uniform(0, w), s.g.uniform(0, h), s.g.uniform(.03, .13)
        if math.hypot(x - w / 2, z - 2.12) > .42: s.oval(x, z, r * 1.2, r, s.pick('#cfc6b2', '#c8bea8', '#d5cdbb'), s.g.uniform(0, 3)); s.oval(x + r * .7, z - r * .5, r * .7, r * .6, '#cdc4b0')
    return s


def yablonya(w=1.15, h=1.05):
    """маленькая яблоня для ниши над западным входом"""
    s = Sheet(w, h, SKY[0], 5); s.speckle(60, SKY); s.poly([(0, 0), (w, 0), (w, .16), (0, .20)], '#4d8a4c'); s.line([(w / 2, .1), (w / 2, .5)], .09, '#7a5236'); leaves(s, w / 2, .62, .34, 120); apples(s, w / 2, .62, .30, 9, .13); return s


STAR = [(math.cos(k * math.pi / 8) * (1 if k % 2 == 0 else .42), math.sin(k * math.pi / 8) * (1 if k % 2 == 0 else .42)) for k in range(16)]
def stars(mb, M, r, z, h, bulge=.045):
    """золотые звёзды на куполе, рядами вразбежку. r, z, h: те же, что у kamen.dome"""
    at = lambda q: (r * math.cos(q) * (1 + bulge * math.sin(2 * q)) + .035, z + h * math.sin(q))
    for i, (q, n, size) in enumerate(((.16, 12, .27), (.46, 12, .25), (.76, 8, .23), (1.04, 8, .17))):
        a, b = np.array(at(q - .02)), np.array(at(q + .02)); up = (b - a) / np.linalg.norm(b - a); x, y = at(q)
        for k in range(n):
            t = (k + .5 * (i % 2) + .25) * math.tau / n; c, s = math.cos(t), math.sin(t); side, rise = np.array([-s, c, 0]), np.array([up[0] * c, up[0] * s, up[1]]); mid = np.array([x * c, x * s, y]); out = np.cross(side, rise); V = np.array([mid + out * .02] + [mid + side * u * size + rise * v * size for u, v in STAR]); mb.add(V, [[0, 1 + j, 1 + (j + 1) % 16] for j in range(16)], mi['gold'], M=M)


def panel(mb, M, s, x0, z0, step, out=.012, holes=(), pale=0., seed=1):
    """положить лист на стену: левый нижний угол в (x0, z0). holes: [x, z, w, h] проёмы, под которыми сетка не нужна. pale: сколько поверх побелки"""
    nx, nz = max(2, round(s.w / step)), max(2, round(s.h / step)); im = s.array(nx, nz); g = np.random.default_rng(seed); X, Z = np.meshgrid(np.linspace(x0, x0 + s.w, nx), np.linspace(z0 + s.h, z0, nz)); q = g.uniform(-.36, .36, (2, nz, nx)); q[0][:, (0, -1)] = 0; q[1][(0, -1), :] = 0
    if pale: im = im * (1 - pale) + np.array(rgb('#f3f0e8')) / 255 * pale
    V = np.stack([X + q[0] * step, np.full_like(X, -out), Z + q[1] * step], -1).reshape(-1, 3); C = np.array([lin('#%02x%02x%02x' % tuple(int(v * 255) for v in c)) for c in im.reshape(-1, 3)]) * g.uniform(.93, 1.07, (nx * nz, 1)); a = (np.arange(nz - 1)[:, None] * nx + np.arange(nx - 1)).ravel(); F = np.stack([a + nx, a + nx + 1, a + 1, a], -1); mid = V[F].mean(1); keep = np.ones(len(F), bool)
    for x, z, w, h in holes: keep &= ~((np.abs(mid[:, 0] - x) < w / 2 - step) & (mid[:, 2] > z + step) & (mid[:, 2] < z + h - step - w * .3))
    mb.add(V, F[keep], mi['painted'], col=C, smooth=False, M=M)


if __name__ == '__main__':      # посмотреть листы
    import sys
    for n, s in (('yablonya', yablonya()), ('rai', rai()), ('loza', loza(2.3, 6.3)), ('svyatye', svyatye())): s.im.save(f'{sys.argv[1]}/{n}.png')

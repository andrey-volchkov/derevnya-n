"""Каменные постройки: церковь и барская усадьба. Встают на те же места, что заготовки исходника.
Всё собрано из частей, а вид задаётся набором примет, чтобы потом без переделки получить другие исходы решений:
    церковь   VID: 'белёная' (1819 и после побелки, уже пожившая); 1861 год: 'ветхая', 'роспись', 'побелка' (свежая). Дальше сюда же: 'подпорки', 'без креста', 'стены'
    усадьба   VID: 'новая' (до 1885), 'ветхая' (с 1886). Дальше: 'обгорелая', 'пустая'
Оси постройки: x вдоль, y вглубь, z вверх. Стена в своей плоскости всегда смотрит в сторону минус y."""
import math
import numpy as np
from lib import lin, nrm, place
from assets import mi
import rospis

TAU = math.tau; WALL, TRIM, STONE, GREEN, GLASSY = '#ebe8df', '#faf8f2', '#a39a8b', '#3f7d62', '#e6e1d4'
P = mi['painted']


# ---------------------------------------------------------------- мелкие части
def box(mb, M, x0, x1, y0, y1, z0, z1, col, mat=P, **k): mb.box(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), (x1 - x0, y1 - y0, z1 - z0), mat, col=col, M=M, **k)
def side(M, k, hx, hy):
    """плоскость k-й стены прямоугольника: 0 передняя (минус y), дальше против часовой"""
    return M @ place(0, 0, 0, k * math.pi / 2) @ place(0, -(hy if k % 2 == 0 else hx))
def outline(w, h, arched, n=8):
    if not arched: return np.array([(-w / 2, 0), (-w / 2, h), (w / 2, h), (w / 2, 0)])
    a = np.linspace(math.pi, 0, n + 1); return np.r_[[(-w / 2, 0)], np.c_[np.cos(a) * w / 2, h - w / 2 + np.sin(a) * w / 2], [(w / 2, 0)]]


def strip(mb, M, a, b, y0, y1, col, mat=P):
    """лента между двумя линиями в плоскости стены, толщиной от y0 до y1: наличник, архивольт, верх арки"""
    n = len(a); q = lambda p, y: np.c_[p[:, 0], np.full(n, y), p[:, 1]]; V = np.r_[q(a, y0), q(b, y0), q(a, y1), q(b, y1)]; F = []
    for i in range(n - 1): F += [[i, i + 1, n + i + 1, n + i], [2 * n + i + 1, 2 * n + i, 3 * n + i, 3 * n + i + 1], [i + 1, i, 2 * n + i, 2 * n + i + 1], [n + i, n + i + 1, 3 * n + i + 1, 3 * n + i]]
    F += [[0, n, 3 * n, 2 * n], [n - 1, 3 * n - 1, 4 * n - 1, 2 * n - 1]]; mb.add(V, F, mat, col=col, M=M)


def frame(mb, M, w, h, arched, t, out, col=TRIM): strip(mb, M, outline(w, h, arched), outline(w + 2 * t, h + t, arched) + [0, 0], -out, .05, col)


def window(mb, M, x, z, w, h, arched=True, t=.17, out=.13, bars=(2, 3), kind='glass', trim=TRIM, sash=GLASSY, hood=False, key=False):
    """окно: стекло, переплёт, наличник, подоконник. kind: glass, dark без стёкол, boards заколочено"""
    A = M @ place(x, 0, z); p = outline(w, h, arched, 8); mb.poly([tuple(q) for q in p], .05, mi['glass' if kind == 'glass' else 'soot'], M=A)
    if kind != 'dark':
        s = .055; frame(mb, A @ place(0, 0, .02), w - .11, h - .09, arched, .06, .05, sash)
        for i in range(1, bars[0]): u = -w / 2 + w * i / bars[0]; box(mb, A, u - s / 2, u + s / 2, -.06, 0, 0, h - (.02 if not arched else w / 2 * (1 - math.sqrt(max(0, 1 - (2 * u / w) ** 2))) + .02), sash)
        for j in range(1, bars[1] + 1): v = (h - (w / 2 if arched else 0)) * j / (bars[1] if arched else bars[1] + 1); box(mb, A, -w / 2, w / 2, -.055, 0, v - s / 2, v + s / 2, sash)
    if kind == 'boards':
        g = np.random.default_rng(int(abs(x * 91 + z * 7)) + 3)
        for j in range(5): v = h * (j + .5) / 5; mb.box((g.normal(0, .04), -.13, v), (w + .34, .05, h / 5 * .72), mi['grey'], rot=(0, g.normal(0, .06), 0), M=A)
    frame(mb, A, w, h, arched, t, out, trim); box(mb, A, -w / 2 - t - .08, w / 2 + t + .08, -out - .09, .05, -.17, 0, trim)
    if hood: box(mb, A, -w / 2 - t - .10, w / 2 + t + .10, -out - .12, .05, h + t + .10, h + t + .24, trim); box(mb, A, -w / 2 - t, w / 2 + t, -out - .04, .05, h + t, h + t + .10, trim)
    if key: box(mb, A, -.13, .13, -out - .07, .05, h - .04, h + t + .14, trim)


def door(mb, M, x, z, w, h, arched=True, col='#5c4434', t=.2, out=.16, fan=True, trim=TRIM):
    """двустворчатая дверь с филёнками, над ней полукруглое окно"""
    A = M @ place(x, 0, z); mb.poly([tuple(q) for q in outline(w, h, arched)], .06, mi['glass' if fan and arched else 'soot'], M=A); H = h - w / 2 if arched else h
    for s in (-1, 1):
        box(mb, A, min(0, s * w / 2) + .015, max(0, s * w / 2) - .015, -.07, 0, 0, H, col)
        for k in range(3): u = s * w / 4; box(mb, A, u - w * .16, u + w * .16, -.10, 0, H * (.06 + k * .32), H * (.31 + k * .32), '#6c5240')
    if arched:
        box(mb, A, -w / 2, w / 2, -.08, 0, H, H + .07, GLASSY)
        for a in (math.pi * .25, math.pi * .5, math.pi * .75): mb.box((math.cos(a) * w * .24, -.05, H + math.sin(a) * w * .24), (w * .46, .05, .05), P, rot=(0, -a, 0), col=GLASSY, M=A)
    frame(mb, A, w, h, arched, t, out, trim)


def pilaster(mb, M, x, z0, z1, w=.62, out=.2, col=TRIM):
    box(mb, M, x - w / 2, x + w / 2, -out, .05, z0, z1, col); box(mb, M, x - w / 2 - .07, x + w / 2 + .07, -out - .07, .05, z0, z0 + .34, col)
    box(mb, M, x - w / 2 - .06, x + w / 2 + .06, -out - .06, .05, z1 - .34, z1 - .22, col); box(mb, M, x - w / 2 - .11, x + w / 2 + .11, -out - .11, .05, z1 - .14, z1, col)


def column(mb, M, x, y, z0, z1, r, col=TRIM, n=16):
    """тосканская колонна: кверху чуть тоньше и с лёгкой припухлостью"""
    h = z1 - z0; box(mb, M, x - r * 1.45, x + r * 1.45, y - r * 1.45, y + r * 1.45, z0, z0 + r * .45, col); a = z0 + r * .45; b = z1 - r * .95
    t = np.linspace(0, 1, 7); body = [(r * (1 - .17 * q ** 1.8), a + r * .5 + (b - a - r * .5) * q) for q in t]
    mb.lathe([(r * 1.32, a), (r * 1.36, a + r * .16), (r * 1.2, a + r * .34), (r * 1.05, a + r * .42)] + body + [(r * .98, b + .03), (r * .86, b + r * .12), (r * .86, b + r * .3), (r * 1.22, b + r * .55)], n, P, col=col, M=M @ place(x, y)); box(mb, M, x - r * 1.28, x + r * 1.28, y - r * 1.28, y + r * 1.28, z1 - r * .42, z1, col)


def belt(mb, M, hx, hy, z, steps, col=TRIM, dent=None):
    """карниз вокруг прямоугольника: ступени (вынос, высота), под ними сухарики через dent метров"""
    for out, h in steps: box(mb, M, -hx - out, hx + out, -hy - out, hy + out, z, z + h, col); z += h
    if dent:
        out, zd, gap = dent
        for k in range(4):
            A = side(M, k, hx, hy); L = hx if k % 2 == 0 else hy; n = max(2, int(2 * L / gap))
            for i in range(n + 1): u = -L + 2 * L * i / n; box(mb, A, u - gap * .27, u + gap * .27, -out, .02, zd, zd + .17, col)
    return z


def plate(mb, p, col, mat=P): mb.add(p, [list(range(len(p)))], mat, col=col)


def on_slope(a, b, c):
    """плоскость ската: a левый нижний угол, b правый нижний, c точка выше по скату. Снаружи снова минус y"""
    a, b, c = (np.asarray(q, float) for q in (a, b, c)); X = nrm(b - a); Z = c - a; Z = nrm(Z - X * (Z @ X)); K = np.eye(4); K[:3, 0], K[:3, 1], K[:3, 2], K[:3, 3] = X, np.cross(Z, X), Z, a; return K


def blot(mb, M, x, z, a, b, col, seed, out=.015, mat=P, n=19, grow=0.):
    """пятно с рваным краем: облупленная штукатурка, сырость, ржавчина"""
    g = np.random.default_rng(seed); q = np.linspace(0, TAU, n, endpoint=False) + g.uniform(-.1, .1, n); f = g.uniform(0, TAU, 3); r = .80 + .20 * np.sin(2 * q + f[0]) + .15 * np.sin(3 * q + f[1]) + .10 * np.sin(5 * q + f[2]) + g.uniform(-.13, .13, n) + grow; mb.add(np.r_[[(x, -out, z)], np.c_[x + np.cos(q) * r * a, np.full(n, -out), z + np.sin(q) * r * b]], [[0, 1 + i, 1 + (i + 1) % n] for i in range(n)], mat, col=col, M=M)


def bare(mb, M, x, z, a, b, seed):
    """обвалилась штукатурка: светлая кромка, под ней тусклый кирпич рядами"""
    blot(mb, M, x, z, a, b, '#c9bca4', seed, .012, grow=.17); blot(mb, M, x, z, a, b, '#937062', seed, .022); g = np.random.default_rng(seed + 1)
    for v in np.arange(-.55 * b, .56 * b, .15):
        for u in np.arange(-.5 * a, .5 * a, .30):
            if g.random() < .55 and (u / a) ** 2 + (v / b) ** 2 < .28: mb.box((x + u + g.uniform(-.05, .05), -.026, z + v), (.25, .02, .085), P, col=['#a07a69', '#825c50', '#ab8a78', '#8e6a5a'][g.integers(4)], M=M)


def hip(mb, M, hx, hy, z, h, ridge, col, over=.35, seams=.62, rust=0, seed=1):
    """вальмовая железная крыша; ridge половина конька. Фальцы: тонкие рёбра вдоль ската"""
    X, Y = hx + over, hy + over; e = np.array([(-X, -Y, z), (X, -Y, z), (X, Y, z), (-X, Y, z)]); a, b = np.array([-ridge, 0, z + h]), np.array([ridge, 0, z + h]); g = np.random.default_rng(seed)
    w = lambda p: np.asarray(p, float) @ np.asarray(M)[:3, :3].T + np.asarray(M)[:3, 3]
    for pts in ([e[0], e[1], b, a], [e[1], e[2], b], [e[2], e[3], a, b], [e[3], e[0], a]):
        pts = [w(p) for p in pts]; pts = [p for i, p in enumerate(pts) if i == 0 or np.linalg.norm(p - pts[i - 1]) > 1e-6]; plate(mb, pts, col); K = on_slope(pts[0], pts[1], (pts[2] + pts[-1]) / 2); L = np.linalg.norm(pts[1] - pts[0]); top = np.linalg.inv(K) @ np.r_[pts[-1], 1]; top2 = np.linalg.inv(K) @ np.r_[pts[2], 1]
        for i in range(1, int(L / seams)):
            u = i * seams; hh = top[2] * min(1, u / max(top[0], 1e-6), (L - u) / max(L - top2[0], 1e-6))
            if hh > .3: box(mb, K, u - .018, u + .018, -.05, .01, 0, hh, col, var=.3)
        for i in range(rust):
            v = g.uniform(.1, .8); u = g.uniform(top[0] * v + .5, L - (L - top2[0]) * v - .5) if L - (L - top2[0]) * v - .5 > top[0] * v + .5 else L / 2; w_ = g.uniform(.35, .8); blot(mb, K, u, v * top[2], w_, w_ * g.uniform(.9, 1.7), ['#86634b', '#775444', '#93735a'][g.integers(3)], int(g.integers(1e6)), .012)
    for p, q in ((a, b), (e[0], a), (e[1], b), (e[2], b), (e[3], a)):
        if np.linalg.norm(p - q) > .1: mb.tube([p, q], .055, 5, P, col=col, M=M)


def gable(mb, M, hx, hy, z, h, col, over=.3, seams=.62):
    """двускатная крыша, конёк вдоль x"""
    X, Y = hx + over, hy + over; w = lambda p: np.asarray(p, float) @ np.asarray(M)[:3, :3].T + np.asarray(M)[:3, 3]
    for s in (-1, 1):
        q = [w(p) for p in ([(-X, -Y, z), (X, -Y, z), (X, 0, z + h), (-X, 0, z + h)] if s < 0 else [(X, Y, z), (-X, Y, z), (-X, 0, z + h), (X, 0, z + h)])]; plate(mb, q, col); K = on_slope(q[0], q[1], q[3]); H = np.linalg.norm(q[3] - q[0])
        for i in range(1, int(2 * X / seams)): box(mb, K, i * seams - .018, i * seams + .018, -.05, .01, 0, H, col, var=.3)
    mb.tube([(-X, 0, z + h), (X, 0, z + h)], .06, 5, P, col=col, M=M)


def pediment(mb, M, hw, z, h, out, col=TRIM, field=WALL, roof=GREEN, oval=None):
    """фронтон на стене: поле, карниз треугольником, зелёная кромка кровли"""
    mb.poly([(-hw, z), (hw, z), (0, z + h)], out * 2, P, col=field, M=M); t = .24; k = h / hw
    for s in (-1, 1):
        a, b = np.array([s * (hw + .35), z - .02]), np.array([0, z + h + .35 * k - .02]); d = b - a; n = np.array([-d[1], d[0]]) * s / np.hypot(*d); n = n if n[1] > 0 else -n; L = np.array([a, b]); strip(mb, M, L, L + n * t, -out - .22, .1, col); strip(mb, M, L + n * t, L + n * (t + .09), -out - .30, .12, roof)
    box(mb, M, -hw - .35, hw + .35, -out - .24, .1, z - .24, z, col)
    if oval: A = M @ place(0, -out, z + h * .34 - oval / 2); window(mb, A, 0, 0, oval * 1.5, oval * .75, True, .12, .08, (3, 1))


def cross(mb, M, z, h):
    g = mi['gold']; t = .07 * h; mb.box((0, 0, z + h / 2), (t, t, h), g, M=M)
    for q, w, tilt in ((.66, .5, 0), (.84, .26, 0), (.30, .34, .4)): mb.box((0, 0, z + h * q), (w * h, t, t), g, rot=(0, tilt, 0), M=M)
    mb.lathe([(.02, z - .26), (.19, z - .13), (.19, z - .02), (.02, z + .1)], 10, g, M=M)


def dome(mb, M, r, z, h, col=GREEN, ribs=16, n=32, bulge=.045):
    a = np.linspace(0, math.pi / 2 * .93, 11); prof = [(r * math.cos(q) * (1 + bulge * math.sin(2 * q)), z + h * math.sin(q)) for q in a]; mb.lathe(prof, n, P, col=col, M=M)
    for k in range(ribs): g = k * TAU / ribs; mb.tube([((p + .02) * math.cos(g), (p + .02) * math.sin(g), q) for p, q in prof[::2] + prof[-1:]], .045, 4, P, col=col, M=M)
    return prof[-1]


def bell(mb, M, z, r):
    """колокол подвешен за верх в точке z"""
    mb.lathe([(.05 * r, z - .02), (.16 * r, z), (.52 * r, z - .22 * r), (.60 * r, z - .55 * r), (.68 * r, z - 1.05 * r), (.86 * r, z - 1.45 * r), (r, z - 1.72 * r), (.93 * r, z - 1.76 * r), (.80 * r, z - 1.55 * r)], 18, mi['copper'], M=M); mb.cyl((0, 0, z - .8 * r), (0, 0, z - 1.95 * r), .05 * r, .09 * r, 6, mi['iron'], M=M); mb.cyl((0, 0, z), (0, 0, z + .4), .05, .05, 5, mi['iron'], M=M)


def steps(mb, M, hw, z, n, run=.36, col=STONE, low=0.):
    """ступени от стены наружу: верхняя на высоте z, нижняя у земли на высоте low"""
    for i in range(n): box(mb, M, -hw - i * .06, hw + i * .06, -(i + 1) * run, .1, low - .6 if i == n - 1 else low + (z - low) * (n - i - 1) / n - .06, low + (z - low) * (n - i) / n - .012 * (i % 2), col)      # до верха следующей: грань, у которой низ закопан, сборка выбросила бы целиком


def beam(mb, M, x, a, b, w, h, mat):
    """брус в плоскости x от точки a до точки b, обе (y, z) по его середине"""
    d = np.subtract(b, a); mb.box((0, 0, 0), (w, float(np.hypot(*d)), h), mat, rot=(math.atan2(d[1], d[0]), 0, 0), M=M @ place(x, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2))


def porch(mb, M, x, y, z, ground, w=2.4, deep=1.75, stair=1.5, high=2.5):
    """дощатое крыльцо у высокого подклета, до самой земли: стена в плоскости y, пол на высоте z, лестница прямо от двери.
    Ступени закрыты с боков косыми досками, под полом и под лестницей всё зашито тёсом: сбоку ни пилы, ни дыр. ground(x, y): земля в осях M"""
    W, G = mi['wood'], mi['grey']; g = np.random.default_rng(7); y1 = y - deep; L, R_ = x - w / 2, x + w / 2; rise, run = .175, .29
    n = 1
    while z - n * rise > min(ground(x - stair / 2, y1 - n * run), ground(x + stair / 2, y1 - n * run)) + .04 and n < 24: n += 1
    end = y1 - n * run; slope = rise / run; line = lambda q: z - (y1 - q) * slope      # высота носков ступеней над этим местом
    def fence(px, py, qx, qy, top):      # забирка: доски стоймя от верха до земли, с запасом вниз
        k = max(1, round(math.hypot(qx - px, qy - py) / .19)); alongx = abs(qx - px) > abs(qy - py)
        for i in range(k):
            u = (i + .5) / k; a, b = px + (qx - px) * u, py + (qy - py) * u; t = top(b); lo = ground(a, b) - .35
            if t > lo + .1: s = math.hypot(qx - px, qy - py) / k - .012; o = .012 * (i % 2); box(mb, M, *((a - s / 2, a + s / 2, b - .02 - o, b + .02 - o) if alongx else (a - .02 - o, a + .02 + o, b - s / 2, b + s / 2)), lo, t, None, G)
    # помост: пол, обвязка, забирка с трёх сторон, за ней темно
    k = 11
    for i in range(k): box(mb, M, L - .05 + (w + .10) * i / k, L - .05 + (w + .10) * (i + 1) / k - .012, y1 - .07, y + .02, z - .055, z, None, G)
    for s in (L, R_): box(mb, M, s - .05, s + .05, y1, y, z - .24, z - .055, None, W)
    box(mb, M, L - .05, R_ + .05, y1 - .05, y1 + .05, z - .24, z - .055, None, W)
    for s in (L, R_): fence(s, y, s, y1, lambda b: z - .10)
    fence(L, y1, R_, y1, lambda b: z - .10)
    # лестница: проступи между двумя тетивами, под ними та же забирка
    for i in range(1, n + 1): h = z - i * rise; q = y1 - (i - 1) * run; box(mb, M, x - stair / 2, x + stair / 2, q - run - .035, q, h - .05, h, None, G); box(mb, M, x - stair / 2, x + stair / 2, q - .03, q, h - .05, h + rise - .03, None, W)
    for s in (-1, 1):
        a = x + s * (stair / 2 + .035); beam(mb, M, a, (y1 + .02, line(y1) - .10), (end - .12, line(end - .12) - .10), .07, .36, W); fence(a - s * .03, y1, a - s * .03, end, lambda b: line(b) - .16)
        # перила: столбик внизу, поручень, под ним ещё одна жердь
        lo = ground(a, end) - .3; box(mb, M, a - .055, a + .055, end - .06, end + .05, lo, line(end) + 1.02, None, W); box(mb, M, a - .075, a + .075, end - .08, end + .07, line(end) + 1.02, line(end) + 1.07, None, W)
        for up, t in ((.92, .075), (.48, .055)): beam(mb, M, a, (y1, line(y1) + up), (end, line(end) + up), .06, t, W)
        # столбы под навес и перила помоста
        c = (L, R_)[(s + 1) // 2]; box(mb, M, c - .065, c + .065, y1 - .065, y1 + .065, ground(c, y1) - .3, z + high - .42, None, W)
        for up, t in ((.92, .075), (.48, .055)): box(mb, M, c - .03, c + .03, y1, y + .02, z + up - t / 2, z + up + t / 2, None, W)
        if abs(c - a) > .15:
            for up, t in ((.92, .075), (.48, .055)): box(mb, M, min(c, a), max(c, a), y1 - .03, y1 + .03, z + up - t / 2, z + up + t / 2, None, W)
            box(mb, M, a - .05, a + .05, y1 - .05, y1 + .05, z, z + 1.0, None, W)
        beam(mb, M, c, (y + .05, z + high - .02), (y1 - .34, z + high - .50), .09, .12, W)
    box(mb, M, L - .20, R_ + .20, y1 - .05, y1 + .05, z + high - .46, z + high - .34, None, W)
    a = math.atan2(.48, deep + .39); m = 13
    for i in range(m): mb.box((0, 0, 0), ((w + .5) / m - .008, deep + .50 + g.uniform(-.03, .03), .035), G, rot=(a, 0, 0), M=M @ place(L - .25 + (w + .5) * (i + .5) / m, y - deep / 2 - .15, z + high - .16 + .012 * (i % 2)))


def arcade(mb, M, w, zs, top, half, th, col=WALL):
    """стена с настоящим проёмом под аркой: простенки, верх арки, свод. half половина ширины стены, th толщина"""
    a = np.linspace(math.pi, 0, 11); r = w / 2; arc = np.c_[np.cos(a) * r, zs + np.sin(a) * r]; strip(mb, M, arc, np.c_[arc[:, 0], np.full(len(a), top)], 0, th, col)
    return half - r


# ---------------------------------------------------------------- церковь
def tilt(a, z):
    """покосилось на угол a вокруг точки на высоте z"""
    K = np.eye(4); c, s = math.cos(a), math.sin(a); K[0, 0], K[0, 2], K[2, 0], K[2, 2] = c, s, -s, c; K[:3, 3] = (-s * z, 0, z - c * z); return K


# во что перекрашены стены, наличники и кровля: порядок WALL, TRIM, GREEN и забелённая ниша
DYE = {'ветхая': ('#cfc5ae', '#dad1bc', '#64796a', '#c4bba6'), 'роспись': ('#f0ebdf', '#fbf8ee', '#3f7d62', '#6ea2c2'), 'побелка': ('#f5f2ea', '#fffdf7', '#3c8263', '#f1eee6')}


def church(mb, part, M, vid='белёная', low=(0., 0.), more=None):
    """церковь нужного вида. Форма у всех одна, меняются краска, роспись и то, что отвалилось"""
    more = more or (lambda *a: None)
    if vid not in DYE: church_(mb, part, M, vid, low); return more(mb, part, M, vid)
    new = dict(zip((WALL, TRIM, GREEN, '#e2e0d8'), DYE[vid])); add = mb.add; pick = lambda c: new.get(c, c) if isinstance(c, str) else c
    mb.add = lambda *a, **k: add(*map(pick, a), **{n: pick(v) for n, v in k.items()})
    try: church_(mb, part, M, vid, low); more(mb, part, M, vid)
    finally: mb.add = add


def church_(mb, part, M, vid, low):
    """Каменная, 1819 год. Четверик с куполом, трапезная, звонница; алтарь в сторону плюс x. part(вид, матрица) начинает новую часть для границ камеры.
    low: насколько земля у северной и южной двери ниже, чем у входа под звонницей"""
    M = np.asarray(M, float); z0 = 1.05; W2 = 4.9; old, bright, fresh = (vid == q for q in ('ветхая', 'роспись', 'побелка')); rust = 7 if old else 0; g61 = np.random.default_rng(61)
    # ---- четверик: четыре пилястры на стене, фронтон, портик у южной и северной двери
    part('church', M); box(mb, M, -W2 - .16, W2 + .16, -W2 - .16, W2 + .16, -3.2, z0 - .1, STONE); box(mb, M, -W2 - .1, W2 + .1, -W2 - .1, W2 + .1, z0 - .1, z0 + .1, TRIM); box(mb, M, -W2, W2, -W2, W2, z0, 8.6, WALL)
    for k in range(4):
        A = side(M, k, W2, W2); east = k == 1; west = k == 3
        for x in (-4.5, -1.55, 1.55, 4.5): pilaster(mb, A, x, z0 + .1, 7.75, .66)
        if not (east or west):
            for x in (-3.02, 3.02): window(mb, A, x, 2.5, 1.12, 3.1, key=True, kind='boards' if old and k == 0 and x > 0 else 'glass'); window(mb, A, x, 6.35, .72, .72, True, .12, .1, (2, 1))
            door(mb, A, 0, z0, 1.5, 3.5); q = low[0 if k == 2 else 1]; steps(mb, A, 1.5, z0, 5 + round(-q / .21), low=q)
            if vid == 'белёная' or k == 2: window(mb, A, 0, 5.35, 1.0, 1.55, True, key=True, bars=(2, 2))
            else: rospis.panel(mb, A, rospis.rai() if bright else rospis.svyatye(), -1.22, 4.79, .034, .02, pale=.62 if fresh else 0.)      # над южной дверью, её видно с улицы
            if bright:
                for x in (-3.02, 3.02): rospis.panel(mb, A, rospis.loza(2.27, 6.45, 3 if x < 0 else 4), x - 1.135, z0 + .15, .05 if k == 0 else .09, holes=[(x, 2.5, 1.46, 3.27), (x, 6.35, .96, .84)])
        elif east:
            for x in (-3.9, 3.9): window(mb, A, x, 2.9, .62, 2.4, bars=(2, 3))
        pediment(mb, A, 3.75, 9.05, 1.75, .28, oval=.95 if not west else None, **(dict(field='#6ea2c2') if bright else {}))
    belt(mb, M, W2, W2, 7.75, ((.10, .26), (.05, .40), (.20, .14), (.42, .20), (.52, .10)), dent=(.33, 8.24, .46)); hip(mb, M, W2, W2, 8.85, 1.75, .01, GREEN, .45, rust=rust)
    # ---- барабан и купол
    r = 3.25; mb.lathe([(r + .35, 9.0), (r + .35, 10.0), (r + .12, 10.15), (r, 10.2), (r, 12.7), (r + .3, 12.72), (r + .3, 12.95), (r + .36, 13.05), (r + .44, 13.2), (r + .44, 13.3), (r - .1, 13.32)], 32, P, col=WALL, M=M)
    for k in range(8):
        A = M @ place(0, 0, 0, k * TAU / 8 + TAU / 16) @ place(0, -r + .03); window(mb, A, 0, 10.55, .86, 1.8, bars=(2, 2), t=.13, out=.1); B = M @ place(0, 0, 0, k * TAU / 8) @ place(0, -r + .02); column(mb, B, 0, -.13, 10.18, 12.74, .15, n=10)
    p, z = dome(mb, M, r + .22, 13.3, 3.25, '#3f70a8' if bright else GREEN); bright and rospis.stars(mb, M, r + .22, 13.3, 3.25); mb.lathe([(p + .3, z - .12), (p + .22, z + .02), (.62, z + .1), (.62, z + 1.05), (.80, z + 1.12), (.80, z + 1.24), (.3, z + 1.26)], 16, P, col=TRIM, M=M)
    for k in range(4): A = M @ place(0, 0, 0, k * TAU / 4 + TAU / 8) @ place(0, -.60); window(mb, A, 0, z + .28, .28, .6, t=.05, out=.03, bars=(1, 0))
    g = z + 1.24; mb.lathe([(.60, g), (.90, g + .38), (.96, g + .66), (.80, g + 1.05), (.42, g + 1.45), (.16, g + 1.85), (.06, g + 2.3)], 20, mi['gold'], M=M); cross(mb, M @ tilt(.13, g + 2.35) if old else M, g + 2.35, 1.9)
    # ---- алтарь: полукруг с тремя окнами
    part('church', M @ place(W2 + 1.2, 0)); q = np.linspace(-math.pi / 2, math.pi / 2, 15); ring = lambda r_, z_: np.stack([4.75 + r_ * .92 * np.cos(q), r_ * np.sin(q), np.full(len(q), z_)], 1)
    for prof, c in (((3.45, -3.2), (3.45, z0 - .1)), STONE), (((3.45, z0 - .1), (3.38, z0 + .1), (3.28, z0 + .1)), TRIM), (((3.28, z0 + .1), (3.28, 5.7)), WALL), (((3.28, 5.7), (3.40, 5.72), (3.40, 5.95), (3.34, 5.96), (3.34, 6.2), (3.55, 6.22), (3.72, 6.4), (3.78, 6.5), (3.2, 6.52)), TRIM): mb.grid(np.stack([ring(*p_) for p_ in prof], 1), P, col=c, M=M, smooth=len(prof) == 2)
    mb.add(np.r_[ring(3.85, 6.5), [(4.75, 0, 8.05)]], [[i, i + 1, len(q)] for i in range(len(q) - 1)], P, col=GREEN, M=M)
    for a in (-.95, 0, .95): A = M @ place(4.75 + 3.25 * .92 * math.cos(a), 3.25 * math.sin(a), 0, a + math.pi / 2); window(mb, A, 0, 2.45, .95, 2.5, key=True)
    # ---- трапезная
    T = M @ place(-8.3, 0); part('church', T); hx, hy = 3.55, 3.9; box(mb, T, -hx, hx, -hy - .14, hy + .14, -3.2, z0 - .1, STONE); box(mb, T, -hx, hx, -hy - .08, hy + .08, z0 - .1, z0 + .1, TRIM); box(mb, T, -hx, hx, -hy, hy, z0, 5.5, WALL)
    for k in (0, 2):
        A = side(T, k, hx, hy)
        for x in (-2.15, 0, 2.15): window(mb, A, x, 2.3, 1.0, 2.2, key=True)
        for x in (-3.25, -1.08, 1.08, 3.25): pilaster(mb, A, x, z0 + .1, 4.95, .42, .14)
        if bright:
            for i, x in enumerate((-2.165, 0, 2.165)): rospis.panel(mb, A, rospis.loza(1.74, 3.72, 8 + i, birds=1), x - .87, z0 + .15, .05 if k == 0 else .09, holes=[(round(x / 2.165) * 2.15, 2.3, 1.34, 2.37)])
        for out, a, b in ((.10, 4.95, 5.2), (.06, 5.2, 5.45), (.24, 5.45, 5.6), (.40, 5.6, 5.8)): box(mb, A, -hx, hx, -out, .05, a, b, TRIM)
    gable(mb, T, hx - .28, hy, 5.8, 1.75, GREEN, .5)
    # ---- звонница: внизу вход, выше настоящие сквозные арки с колоколами, потом восьмерик и шпиль
    B = M @ place(-14.6, 0); part('church', B); b = 2.95; box(mb, B, -b - .16, b + .16, -b - .16, b + .16, -3.2, z0 - .1, STONE); box(mb, B, -b - .1, b + .1, -b - .1, b + .1, z0 - .1, z0 + .1, TRIM); box(mb, B, -b, b, -b, b, z0, 7.6, WALL)
    for k in range(4):
        A = side(B, k, b, b)
        if k == 1: continue
        for s in (-1, 1): pilaster(mb, A, s * 2.55, z0 + .1, 7.0, .60)
        if k == 3:      # вход с запада: портал, крыльцо на двух колоннах, над ним забелённая ниша
            door(mb, A, 0, z0, 1.7, 3.3, t=.26, out=.2); steps(mb, A @ place(0, -1.75), 2.0, z0, 5); box(mb, A, -2.0, 2.0, -1.85, .1, -1, z0, STONE)
            for s in (-1, 1): column(mb, A, s * 1.6, -1.5, z0, 4.35, .19, n=12)
            box(mb, A, -1.95, 1.95, -1.85, .1, 4.35, 4.75, TRIM); mb.poly([(-2.1, 4.75), (2.1, 4.75), (0, 5.75)], 1.95, P, col=WALL, M=A @ place(0, -.92))
            for s in (-1, 1): L = np.array([(s * 2.25, 4.72), (0, 5.8)]); strip(mb, A, L, L + [0, .13], -2.05, .1, GREEN)
            frame(mb, A @ place(0, 0, 5.85), 1.15, 1.05, True, .14, .1); mb.poly([tuple(q_) for q_ in outline(1.15, 1.05, True) + [0, 5.85]], .04, P, col='#e2e0d8', M=A)
            if bright: rospis.panel(mb, A, rospis.yablonya(), -.575, 5.85, .034, .03); continue
            for i, (x, z, w, h, c) in enumerate(((-.22, 6.25, .24, .3, '#d3d6d2'), (.24, 6.3, .2, .34, '#ddd2c2'), (0, 6.62, .2, .14, '#d9cfae'))): blot(mb, A, x, z, w, h, c, 40 + i, .026)
        else: window(mb, A, 0, 2.6, 1.05, 2.5, key=True); window(mb, A, 0, 5.75, .8, .8, True, .12, .1, (2, 1))
    belt(mb, B, b, b, 7.0, ((.10, .22), (.05, .32), (.22, .14), (.42, .18), (.50, .08)), dent=(.32, 7.36, .44))
    c = 2.45; zf = 7.94; part('church', B); box(mb, B, -c - .62, c + .62, -c - .62, c + .62, zf - .02, zf + .42, WALL); box(mb, B, -c - .68, c + .68, -c - .68, c + .68, zf + .42, zf + .55, TRIM); zs, top = 11.05, 13.0
    for sx in (-1, 1):
        for sy in (-1, 1): box(mb, B, min(sx * c, sx * 1.2), max(sx * c, sx * 1.2), min(sy * c, sy * 1.2), max(sy * c, sy * 1.2), zf + .5, top, WALL)
    for k in range(4):
        A = side(B, k, c, c); arcade(mb, A, 2.4, zs, top, c, 1.1); strip(mb, A, outline(2.4, zs + 1.2 - zf - .5, True) + [0, zf + .5], outline(2.72, zs + 1.36 - zf - .5, True) + [0, zf + .5], -.10, .02, TRIM); box(mb, A, -.14, .14, -.16, .05, zs + 1.12, zs + 1.55, TRIM)
        for x in (-2.72, -1.72, 1.72, 2.72): column(mb, A, x, -.34, zf + .55, 12.5, .165, n=10)      # угловые стоят на обеих сторонах сразу
        box(mb, A, -1.2, 1.2, .12, .20, zf + 1.35, zf + 1.43, '#5a4632')      # перила в проёме
        for x in np.linspace(-1.0, 1.0, 6): box(mb, A, x - .03, x + .03, .13, .19, zf + .5, zf + 1.36, '#5a4632')
    box(mb, B, -c, c, -c, c, top - .12, top, WALL); mb.box((0, 0, 12.25), (.22, 4.2, .22), mi['wood'], M=B); mb.box((0, 0, 12.25), (4.2, .18, .18), mi['wood'], M=B); bell(mb, B, 12.0, .92)
    for x, y, r_ in ((1.45, .1, .36), (-1.45, -.1, .28)):      # шесть новых повесят только в 1908 году
        bell(mb, B @ place(x, y), 12.0, r_)
    belt(mb, B, c, c, 12.5, ((.60, .2), (.55, .3), (.70, .14), (.86, .18), (.94, .08)), dent=(.72, 12.84, .42)); hip(mb, B, c, c, 13.4, .5, .01, GREEN, .84, 1.2, rust=rust // 3)
    r = 1.75; mb.lathe([(r + .16, 13.4), (r + .16, 14.0), (r, 14.05), (r, 16.3), (r + .12, 16.35), (r + .12, 16.5), (r + .34, 16.65), (r + .34, 16.75), (.2, 16.78)], 8, P, col=WALL, M=B @ place(0, 0, 0, TAU / 16), smooth=False)
    for k in range(4): A = B @ place(0, 0, 0, k * TAU / 4) @ place(0, -r * math.cos(TAU / 16) + .02); window(mb, A, 0, 14.35, .72, 1.6, kind='dark', t=.13, out=.1)
    a = np.linspace(0, 1, 9); mb.lathe([((r + .28) * (1 - q) ** .55 * (1 + .25 * math.sin(q * math.pi)) + .42 * q, 16.75 + 1.95 * q) for q in a] + [(.46, 18.72), (.46, 19.2), (.58, 19.25), (.58, 19.35), (.34, 19.4), (.22, 21.8), (.07, 25.2)], 16, P, col=GREEN, M=B); mb.lathe([(.04, 25.1), (.24, 25.4), (.04, 25.7)], 10, mi['gold'], M=B); cross(mb, B, 25.75, 1.7)
    # ---- двенадцать лет после побелки: снизу сыро, местами отстало
    part('church', M); g = np.random.default_rng(5)
    if bright or fresh: return
    if old:      # сорок лет не чинили: потёки из-под карниза и подоконников, штукатурка до кирпича, мох у земли
        for K, hx, hy, ks, top in ((M, W2, W2, (0, 2), 7.7), (T, 3.4, 3.9, (0, 2), 4.9), (B, b, b, (0, 2, 3), 7.0)):
            for k in ks:
                A = side(K, k, hx, hy) @ place(0, -.05 if K is B else 0)
                for _ in range(9): x, h, w = g61.uniform(-hx + .3, hx - .3), g61.uniform(.6, 2.2), g61.uniform(.10, .26); blot(mb, A, x, top - h * .8, w, h, ['#b5ad98', '#a9a48f', '#beb49c'][g61.integers(3)], int(g61.integers(1e6)), .009)
                for _ in range(6): blot(mb, A, g61.uniform(-hx + .4, hx - .4), z0 + g61.uniform(.1, .5), g61.uniform(.5, 1.2), g61.uniform(.25, .6), ['#97a083', '#a3a58c', '#8d957c'][g61.integers(3)], int(g61.integers(1e6)), .010)
        for K, hx, hy, k, x, z, a_, b_ in ((M, W2, W2, 0, -3.1, 1.75, .75, .42), (M, W2, W2, 0, 3.55, 5.95, .52, .32), (M, W2, W2, 0, -2.2, 5.9, .30, .55), (T, 3.4, 3.9, 0, -1.1, 1.7, .62, .46), (T, 3.4, 3.9, 0, 2.7, 3.9, .34, .62), (B, b, b, 0, .9, 4.9, .62, .50), (B, b, b, 3, -1.9, 3.3, .34, .75), (B, b, b, 3, 1.5, 6.4, .50, .30), (M, W2, W2, 2, 2.4, 2.1, .55, .8), (T, 3.4, 3.9, 2, 1.1, 2.2, .5, .7)): bare(mb, side(K, k, hx, hy) @ place(0, -.05 if K is B and z < 5.2 else 0), x, z, a_, b_, int(abs(x) * 100) + 7)
    for K, hx, hy, ks in ((M, W2, W2, (0, 2)), (T, 3.4, 3.9, (0, 2)), (B, b, b, (0, 2, 3))):
        for k in ks:
            A = side(K, k, hx, hy) @ place(0, -.05 if K is B else 0)
            for _ in range(5): blot(mb, A, g.uniform(-hx + .5, hx - .5), z0 + g.uniform(.15, .5), g.uniform(.4, 1.0), g.uniform(.2, .45), ['#d5d3c4', '#c8c9b8', '#dcd6c6'][g.integers(3)], int(g.integers(1e6)), .008)
    for K, hx, hy, k, x, z, a_, b_ in ((M, W2, W2, 0, 3.75, 1.72, .34, .42), (B, b, b, 0, -1.55, 1.8, .42, .5), (B, b, b, 2, 1.6, 1.6, .4, .4)): bare(mb, side(K, k, hx, hy) @ place(0, -.05 if K is B else 0), x, z, a_, b_, int(abs(x) * 100))


def railing(mb, part, path, H, gates=(), tall=1.55):
    """ограда вокруг церкви: белёные столбики под зелёными крышками, низкая стенка, между ними деревянная решётка. gates: на каких звеньях ворота"""
    pts = []
    for i, (p, q) in enumerate(zip(path[:-1], path[1:])):
        n = max(1, round(math.dist(p, q) / 3.7)); pts += [(p[0] + (q[0] - p[0]) * j / n, p[1] + (q[1] - p[1]) * j / n) for j in range(n)]
    pts.append(path[-1])
    for i, (a, b) in enumerate(zip(pts[:-1], pts[1:])):
        L = math.dist(a, b); rz = math.atan2(b[1] - a[1], b[0] - a[0]); za, zb = H(*a), H(*b); z = (za + zb) / 2; K = place((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z, rz); gate = i in gates; k = (zb - za) / L
        if gate:      # каменные ворота с аркой
            G = place(*[(a[j] + b[j]) / 2 for j in (0, 1)], min(za, zb), rz); part('ворота', G)
            for s in (-1, 1): box(mb, G, s * L / 2 - .42, s * L / 2 + .42, -.42, .42, -1, 3.0, WALL); box(mb, G, s * L / 2 - .5, s * L / 2 + .5, -.5, .5, 2.55, 2.7, TRIM)
            arcade(mb, G @ place(0, -.32), L - .84, 2.3, 4.25, L / 2, .64)
            for s in (-1, 1): box(mb, G, min(s * (L / 2 - .43), s * (L / 2 + .42)), max(s * (L / 2 - .43), s * (L / 2 + .42)), -.32, .32, 2.95, 4.25, WALL)
            box(mb, G, -L / 2 - .55, L / 2 + .55, -.5, .5, 4.25, 4.42, TRIM); gable(mb, G, L / 2 + .35, .34, 4.42, .5, GREEN, .22); mb.lathe([(.16, 4.85), (.2, 5.05), (.05, 5.3)], 8, mi['gold'], M=G); cross(mb, G, 5.3, .7); continue
        part('ограда', K); shift = lambda u: k * u
        V = [(u, y, w + shift(u)) for u in (-L / 2, L / 2) for y in (-.17, .17) for w in (-1., .55)]; mb.add(V, [[0, 1, 5, 4], [6, 7, 3, 2], [1, 3, 7, 5]], P, col=WALL, M=K); V = [(u, y, w + shift(u)) for u in (-L / 2, L / 2) for y in (-.23, .23) for w in (.55, .64)]; mb.add(V, [[0, 1, 5, 4], [6, 7, 3, 2], [1, 3, 7, 5], [4, 6, 2, 0]], P, col=TRIM, M=K)
        for w in (.82, 1.28): mb.tube([(-L / 2, 0, w + shift(-L / 2)), (L / 2, 0, w + shift(L / 2))], .035, 4, P, col='#5d6b5c', M=K)
        for u in np.arange(-L / 2 + .42, L / 2 - .3, .26): box(mb, K, u - .028, u + .028, -.022, .022, .62 + shift(u), 1.42 + shift(u), '#5d6b5c')
    for i, p in enumerate(pts[:-1] if math.dist(pts[0], pts[-1]) < .1 else pts):
        if any(i in (g, g + 1) for g in gates): continue
        K = place(*p, H(*p), math.atan2(pts[(i + 1) % len(pts)][1] - p[1], pts[(i + 1) % len(pts)][0] - p[0]) if i < len(pts) - 1 else 0); box(mb, K, -.27, .27, -.27, .27, -1, tall, WALL); box(mb, K, -.35, .35, -.35, .35, tall, tall + .1, TRIM); mb.add([(-.36, -.36, tall + .1), (.36, -.36, tall + .1), (.36, .36, tall + .1), (-.36, .36, tall + .1), (0, 0, tall + .42)], [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4]], P, col=GREEN, M=K)


# ---------------------------------------------------------------- усадьба
def manor(mb, part, M, vid='ветхая'):
    """Дом с колоннами: середина в два этажа, два крыла, спереди портик, сзади терраса в сад. Лицом в сторону минус y"""
    M = np.asarray(M, float); worn = vid == 'ветхая'; OCHRE, ROOF = ('#d9b873', '#54806b') if worn else ('#e3bd6b', '#3f7d62'); f = 1.0; g = np.random.default_rng(12); white = '#efe9db' if worn else TRIM; rust = 5 if worn else 0
    def body(K, hx, hy, top): box(mb, K, -hx - .12, hx + .12, -hy - .12, hy + .12, -2.4, f - .12, STONE); box(mb, K, -hx - .08, hx + .08, -hy - .08, hy + .08, f - .12, f + .06, white); box(mb, K, -hx, hx, -hy, hy, f, top, OCHRE)
    # ---- середина
    X, Y, top = 6.9, 4.9, 8.0; part('manor', M); body(M, X, Y, top); wt = dict(trim=white, sash='#e4ddcd')
    for k in range(4):
        A = side(M, k, X, Y); L = X if k % 2 == 0 else Y
        for x in ((-L + .42, L - .42) if k % 2 else (-X + .42, -3.95 - .45, 3.95 + .45, X - .42)): pilaster(mb, A, x, f + .06, 7.2, .58, .16, white)
        xs = (-5.65, -3.0, 3.0, 5.65) if k == 0 else (-5.65, -3.0, 0, 3.0, 5.65) if k == 2 else (2.6,)
        for x in xs:
            if k == 2 and x == 0: continue      # здесь дверь в сад
            window(mb, A, x, 1.75, 1.12, 2.2, False, .15, .1, (2, 2), hood=True, kind='boards' if worn and (k, x) in ((0, -5.65), (2, 5.65)) else 'glass', **wt)
        for x in xs + ((0,) if k == 0 else ()): window(mb, A, x, 5.35, 1.0, 1.35, False, .13, .08, (2, 1), kind='dark' if worn and (k, x) == (0, 3.0) else 'glass', **wt)
        if k == 0: door(mb, A, 0, f, 1.7, 3.1, True, '#6a5443' if worn else '#6e4c38', trim=white)
        if k == 2: door(mb, A, 0, f, 1.8, 3.1, True, '#cfc6b2', trim=white)
    belt(mb, M, X, Y, 7.2, ((.08, .22), (.04, .34), (.18, .12), (.42, .18), (.50, .08)), white, dent=(.32, 7.58, .5)); hip(mb, M, X, Y, 8.14, 2.05, 2.6, ROOF, .5, .62, rust, 3)
    for x, y in ((-4.3, .9), (4.3, .9)): box(mb, M, x - .42, x + .42, y - .32, y + .32, 8.6, 11.0, '#a8664f'); box(mb, M, x - .5, x + .5, y - .4, y + .4, 11.0, 11.14, white); box(mb, M, x - .3, x + .3, y - .2, y + .2, 11.14, 11.18, '#1a1614')
    # ---- портик: шесть колонн, балкон, фронтон
    O = M @ place(0, -Y); part('manor', O @ place(0, -1.5)); d = 3.0; box(mb, O, -5.15, 5.15, -d - .35, .1, -2.4, f, STONE); cols = np.linspace(-4.55, 4.55, 6)
    for i in range(5): box(mb, O, -4.2, 4.2, -d - .35 - (i + 1) * .36, -d - .3 - i * .36, -2. if i == 4 else f * (3 - i) / 5 - .05, f * (4 - i) / 5, STONE if not worn or i != 2 else '#948a78')
    for s in (-1, 1): box(mb, O, min(s * 4.2, s * 5.15), max(s * 4.2, s * 5.15), -d - 2.3, -d - .3, -2., f - .15, white); mb.lathe([(.1, f - .15), (.32, f - .1), (.18, f + .1), (.16, f + .3), (.46, f + .62), (.52, f + .8), (.40, f + .82), (.3, f + .7)], 12, P, col=white, M=O @ place(s * 4.67, -d - 1.75))
    for x in cols: column(mb, O, x, -d + .1, f, 7.0, .41, white)
    for x in (-4.55, 4.55): pilaster(mb, O, x, f + .06, 7.0, .62, .18, white)
    for a, b, o in ((7.0, 7.34, .0), (7.34, 7.78, -.05), (7.78, 7.92, .14), (7.92, 8.1, .36), (8.1, 8.18, .44)): box(mb, O, -5.0 - o, 5.0 + o, -d - .36 - o, .1, a, b, white)
    F = O @ place(0, -d - .3); mb.poly([(-5.0, 8.18), (5.0, 8.18), (0, 10.35)], d + 2.2, P, col=OCHRE, M=O @ place(0, -(d + .3 - 2.2 + .3) / 2 - .02)); k = 2.17 / 5.0
    for s in (-1, 1): L = np.array([(s * 5.5, 8.14), (0, 8.14 + 5.5 * k)]); strip(mb, F, L, L + [0, .26], -.28, d + 1.9, white); strip(mb, F, L + [0, .26], L + [0, .37], -.36, d + 2.0, ROOF)
    window(mb, F @ place(0, -.03), 0, 8.62, 1.7, .85, True, .13, .09, (3, 1), **wt)
    box(mb, O, -3.6, 3.6, -1.5, .1, 4.55, 4.75, white)      # балкон
    for x in np.arange(-3.5, 3.51, .28): box(mb, O, x - .02, x + .02, -1.46, -1.42, 4.75, 5.6, '#4a5148')
    box(mb, O, -3.58, 3.58, -1.48, -1.40, 5.58, 5.66, '#4a5148')
    for s in (-1, 1): box(mb, O, s * 3.55 - .03, s * 3.55 + .03, -1.46, 0, 5.58, 5.66, '#4a5148'); [box(mb, O, s * 3.55 - .02, s * 3.55 + .02, y - .02, y + .02, 4.75, 5.6, '#4a5148') for y in (-1.1, -.75, -.4)]
    # ---- крылья
    for s in (-1, 1):
        K = M @ place(s * (X + 5.75), .5); part('manor', K); hx, hy = 5.9, 3.95; body(K, hx, hy, 5.5)
        for k in (0, 2, 1 if s > 0 else 3):
            A = side(K, k, hx, hy); L = hx if k % 2 == 0 else hy
            for i, x in enumerate(np.linspace(-L + 1.35, L - 1.35, 4 if k % 2 == 0 else 2)):
                shut = worn and s < 0 and ((k == 0 and i in (0, 1, 3)) or (k == 2 and i in (1, 2))); window(mb, A, x, 1.75, 1.05, 2.1, False, .14, .09, (2, 2), hood=k == 0, kind='boards' if shut else 'dark' if worn and s < 0 and k == 0 else 'glass', **wt)
                if k == 0 and not shut and s > 0:      # ставни, одна повисла на нижней петле
                    for q in (-1, 1): mb.box((x + q * .98, -.07, 2.8), (.56, .05, 2.05), P, col='#6f8f7c', rot=(0, .16 if worn and i == 2 and q > 0 else 0, 0), M=A)
            for x in (-L + .3, L - .3): pilaster(mb, A, x, f + .06, 4.85, .46, .12, white)
        belt(mb, K, hx, hy, 4.85, ((.07, .18), (.03, .26), (.16, .1), (.36, .16), (.42, .07)), white); hip(mb, K, hx, hy, 5.62, 1.75, 2.6, ROOF, .42, .62, rust, 8 + s); box(mb, K, s * 1.2 - .36, s * 1.2 + .36, -.3, .3, 6.4, 8.35, '#a8664f'); box(mb, K, s * 1.2 - .44, s * 1.2 + .44, -.38, .38, 8.35, 8.48, white)
    # ---- терраса в сад: каменный пол, балясины, навес на столбах
    R = M @ place(0, Y, 0, math.pi); part('терраса', R @ place(0, -2.4)); box(mb, R, -7.2, 7.2, -4.8, .1, -2.4, f - .14, STONE); box(mb, R, -7.3, 7.3, -4.9, .1, f - .14, f, '#c9bfae'); steps(mb, R @ place(0, -4.8), 1.7, f, 5)
    def balusters(p, q):
        n = int(math.dist(p, q) / .34); a = math.atan2(q[1] - p[1], q[0] - p[0]); K = R @ place((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, 0, a); L = math.dist(p, q); box(mb, K, -L / 2, L / 2, -.13, .13, f, f + .12, white); box(mb, K, -L / 2, L / 2, -.15, .15, f + .84, f + .98, white)
        for i in range(n):
            if worn and g.random() < .13: continue      # выпавшие
            mb.lathe([(.05, f + .1), (.10, f + .26), (.09, f + .40), (.045, f + .56), (.055, f + .74), (.08, f + .85)], 6, P, col=white, M=K @ place(-L / 2 + (i + .5) * L / n, 0))
    for p, q in (((-7.0, -4.65), (-1.95, -4.65)), ((1.95, -4.65), (7.0, -4.65)), ((-7.0, -4.65), (-7.0, -.2)), ((7.0, -.2), (7.0, -4.65))): balusters(p, q)
    for x in (-7.0, -1.95, 1.95, 7.0): box(mb, R, x - .2, x + .2, -4.85, -4.45, f, f + 1.1, white); box(mb, R, x - .27, x + .27, -4.92, -4.38, f + 1.1, f + 1.2, white)
    for x in (-6.4, -2.2, 2.2, 6.4): box(mb, R, x - .08, x + .08, -3.98, -3.82, f, 4.3, '#d6cdb9')
    box(mb, R, -6.7, 6.7, -4.0, -3.8, 4.3, 4.48, '#d6cdb9'); w = lambda p: (R @ np.r_[p, 1])[:3]; plate(mb, [w(p) for p in ((-6.9, -4.3, 4.42), (6.9, -4.3, 4.42), (6.9, .05, 4.95), (-6.9, .05, 4.95))], ROOF); plate(mb, [w(p) for p in ((6.9, -4.3, 4.40), (-6.9, -4.3, 4.40), (-6.9, .05, 4.93), (6.9, .05, 4.93))], '#b9a988')
    if not worn: return
    # ---- с 1886 года дом не чинят: отвалилась штукатурка, внизу сырость, на краске выгоревшие пятна
    part('manor', M)
    for K, hx, hy, k, x, z, a, b in ((M, X, Y, 0, -5.95, 1.55, .6, .42), (M, X, Y, 0, 4.4, 4.75, .5, .34), (M, X, Y, 3, 1.9, 2.0, 1.1, .8), (M, X, Y, 1, -1.8, 6.2, .9, .5), (M, X, Y, 2, 4.35, 1.7, .6, .55)): bare(mb, side(K, k, hx, hy) @ place(0, -.045 if z < 4.3 else 0), x, z, a, b, int(abs(x) * 71 + k))
    for s, k, x, z, a, b in ((-1, 0, -4.9, 1.65, .75, .5), (-1, 0, .1, 4.35, .8, .32), (-1, 0, 3.0, 1.5, .7, .36), (-1, 3, .2, 3.0, 1.0, 1.1), (1, 0, 5.1, 1.6, .5, .5), (1, 1, -.1, 1.9, .8, .7), (-1, 2, -.1, 2.1, .8, .9)): bare(mb, side(M @ place(s * (X + 5.75), .5), k, 5.9, 3.95), x, z, a, b, int(abs(x) * 83 + s + k * 5))
    for K, hx, hy, ks, H in ((M, X, Y, (0, 1, 2, 3), 6.6), (M @ place(-X - 5.75, .5), 5.9, 3.95, (0, 2, 3), 4.4), (M @ place(X + 5.75, .5), 5.9, 3.95, (0, 1, 2), 4.4)):
        for k in ks:
            A = side(K, k, hx, hy); L = (hx if k % 2 == 0 else hy) - .8
            for _ in range(7): blot(mb, A @ place(0, -.04 if K is M else 0), g.uniform(-L, L), g.uniform(1.4, H), g.uniform(.4, 1.1), g.uniform(.3, .9), ['#e2c88c', '#ccaa66', '#e6d2a2'][g.integers(3)], int(g.integers(1e6)), .008)
            for _ in range(6): blot(mb, A @ place(0, -.04 if K is M else 0), g.uniform(-L, L), f + .3, g.uniform(.4, .9), g.uniform(.2, .4), ['#a99a6b', '#9c9568', '#b8a26c'][g.integers(3)], int(g.integers(1e6)), .010)
    for x, z in ((cols[1], 2.0), (cols[4], 1.6)): O2 = O @ place(x, -d + .1 - .40); blot(mb, O2, 0, z, .2, .5, '#937062', int(z * 10), .012)


def stable(mb, part, M, vid='ветхая'):
    """конюшня: длинная, кирпичная, под железом. Трое ворот под арками, одни открыты; лицом в сторону минус y"""
    M = np.asarray(M, float); part('barn', M); worn = vid == 'ветхая'; hx, hy, top = 9.5, 3.7, 3.9; WL = '#e9e1d0' if worn else WALL; box(mb, M, -hx - .1, hx + .1, -hy - .1, hy + .1, -2.4, .35, STONE); box(mb, M, -hx, hx, -hy, hy, .3, top, WL); A = side(M, 0, hx, hy)
    for x, open_ in ((-5.9, False), (0, True), (5.9, False)):
        G = A @ place(x, 0); mb.poly([tuple(q) for q in outline(2.5, 3.1, True)], .06, mi['soot'], M=G); frame(mb, G, 2.5, 3.1, True, .26, .14, '#b8674b')
        for s in (-1, 1):
            K = G @ place(s * 1.25, -.06, 0, (s * 1.9 if open_ else 0)); V = (lambda a, b: box(mb, K, min(-s * a, -s * b), max(-s * a, -s * b), -.07, 0, .06, 2.0 if open_ else 1.85 + .95 * math.sqrt(max(0, 1 - ((1.25 - (a + b) / 2) / 1.25) ** 2)), None, mi['grey']))
            for i in range(5): V(i * .245 + .01, i * .245 + .235)
            for z in (.5, 1.6): box(mb, K, min(-s * .02, -s * 1.2), max(-s * .02, -s * 1.2), -.12, -.06, z, z + .16, None, mi['wood'])
    for x in (-8.3, -3.0, 3.0, 8.3): window(mb, A, x, 2.1, 1.0, .75, True, .13, .09, (3, 1), trim='#b8674b')
    for k in (1, 3): window(mb, side(M, k, hx, hy), 0, 2.0, 1.0, 1.0, True, .13, .09, (2, 1), trim='#b8674b')
    belt(mb, M, hx, hy, top - .5, ((.08, .16), (.03, .2), (.2, .14), (.34, .12)), WL); hip(mb, M, hx, hy, top + .12, 2.7, 6.2, '#5b7f6d' if worn else GREEN, .5, .62, 7 if worn else 0, 21)
    D = M @ place(0, -hy + .5); box(mb, D, -.95, .95, -.6, 1.6, 4.0, 5.7, WL); mb.poly([(-.7, 4.35), (.7, 4.35), (.7, 5.5), (-.7, 5.5)], .06, mi['grey'], M=D @ place(0, -.62)); mb.poly([(-1.2, 5.65), (1.2, 5.65), (0, 6.5)], 2.5, P, col='#5b7f6d', M=D @ place(0, .45))      # лаз на сеновал
    if worn:
        for k, x, z, a, b in ((0, -3.2, 1.0, .8, .5), (0, 3.4, 1.2, .5, .6), (0, 8.6, .9, .6, .4), (1, 1.6, 1.4, .9, .8), (3, -1.2, 1.2, 1.0, .7), (2, -5, 1.4, 1.3, .8), (2, 3, 1.1, 1.1, .6)): bare(mb, side(M, k, hx, hy), x, z, a, b, int(abs(x) * 57 + k))


def pylons(mb, part, M, vid='ветхая', half=2.5):
    """въезд: два каменных столба с шарами. У ветхой усадьбы одна створка снята и прислонена"""
    M = np.asarray(M, float); worn = vid == 'ветхая'
    for s in (-1, 1):
        K = M @ place(s * half, 0); part('столб', K); box(mb, K, -.62, .62, -.62, .62, -1, .5, STONE); box(mb, K, -.5, .5, -.5, .5, .5, 3.0, '#ebe4d4' if worn else WALL); box(mb, K, -.6, .6, -.6, .6, 2.45, 2.6, TRIM); box(mb, K, -.68, .68, -.68, .68, 3.0, 3.2, TRIM); mb.lathe([(.2, 3.2), (.16, 3.32), (.36, 3.5), (.42, 3.72), (.36, 3.95), (.12, 4.1), (.02, 4.12)], 12, P, col=TRIM, M=K)
        if worn: bare(mb, K @ place(0, -.5), .1 * s, 1.0, .28, .4, 5 + s)
        G = K @ (place(-s * .5, 0, 0, s * 1.25) if not (worn and s > 0) else place(.75, -.35, 0, .1))
        for u in np.arange(.08, 2.0, .2): box(mb, G, min(-s * u, -s * (u + .035)), max(-s * u, -s * (u + .035)), -.02, .02, .12, 1.75 + .5 * u / 2, '#3b423b')
        for z in (.25, 1.6): box(mb, G, min(0, -s * 2.0), max(0, -s * 2.0), -.03, .03, z, z + .06, '#3b423b')

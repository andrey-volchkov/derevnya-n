"""Наряд 1898 года поверх готовых тел (telo.py): кто во что одет, как причёсан. Одежда надута из самого тела и привязана к тем же костям, поэтому не отстаёт.
Для другого года нужен другой такой файл: тела, движения и краска от него не зависят.
Красящиеся вещи сделаны светлыми и серыми: цвет рубахи, юбки, платка и волос задаёт сцена (dye), красная вышивка при этом не меняется."""
import igl
import numpy as np
from scipy.ndimage import distance_transform_edt, gaussian_filter, label, map_coordinates
from scipy.spatial import cKDTree
from dvizh import ALL, AT, BENCH, GRAB, SNATH, YOKE
from lepka import F4, V, bump, cap, ell, grid, hexc, mix, pack, seg, slope, smax, smin, step, unit
from telo import ID, KINDS, NAMES, Body

LINEN, FOLD = hexc('#c9c0b0'), hexc('#8f887f'); RED = hexc('#a83428'); WRAP, CORD = hexc('#c2b498'), hexc('#6d5238'); BAST = hexc('#b58b4e'); SKIN = hexc('#cb9069'); BOOT = hexc('#3a2c26'); WOOD, IRON, BLADE = hexc('#9a7850'), hexc('#4a4540'), hexc('#8d979c')
NONE, TOP, LOW, HAT, HAIR = range(5)      # что красит сцена


class Field:
    """расстояние до сетки, посчитанное в узлах решётки"""
    def __init__(s, v, t, lo, hi, h): s.lo, s.h = V(*lo), h; n = np.ceil((V(*hi) - s.lo) / h).astype(int) + 1; q = np.stack(np.meshgrid(*[np.arange(k) for k in n], indexing='ij'), -1).reshape(-1, 3) * h + s.lo; s.g = igl.signed_distance(q.astype(float), v.astype(float), t.astype(np.int64), sign_type=igl.SIGNED_DISTANCE_TYPE_FAST_WINDING_NUMBER)[0].reshape(n).astype(F4)
    def like(s, g): r = object.__new__(Field); r.lo, r.h, r.g = s.lo, s.h, g; return r
    def soft(s, m): return s.like(gaussian_filter(s.g, m / s.h))
    def shut(s, m):
        """залепить щели и полости уже 2m: ноздри, рот"""
        out, _ = label(s.g > m); out = out == out[0, 0, 0]; return s.like(np.where(out, s.g, np.minimum(s.g, m + s.h * 1.1 - distance_transform_edt(~out) * s.h)).astype(F4))
    def __call__(s, p): return map_coordinates(s.g, ((p - s.lo) / s.h).T, order=1, mode='nearest')


def folds(p, k=1.):
    """мягкий шум складок, вытянутый вниз"""
    q = p * V(1, .38, 1) * k; return (np.sin(q[:, 0] * 41 + 2.1 * np.sin(q[:, 1] * 31) + 1.3) * np.cos(q[:, 2] * 37 + 1.7 * np.sin(q[:, 0] * 23 + q[:, 1] * 17)) + .5 * np.sin(q[:, 0] * 83 - q[:, 2] * 71 + q[:, 1] * 47)) / 1.5
def tatters(a): return np.maximum(np.sin(a * 5 + .7), 0) ** 2 + .7 * np.maximum(np.sin(a * 13 + 2.), 0) ** 3 + .35 * np.sin(a * 29)      # рваный край по кругу
def round_(c, r, y, m=64): t = np.arange(m + 1) / m * 2 * np.pi; return np.stack([c[0] + r * np.sin(t), np.full(m + 1, y), c[2] + r * np.cos(t)], -1)


class Figure:
    def __init__(s, src, who):
        targets, H = KINDS[who]; s.who = who; s.b = b = Body(src, targets, H, curl=1.05); s.H = H; k = s.k = H / 1.72; s.parts = []; s.lines = []; s.trim = RED; s.rng = np.random.default_rng(5); J = s.J = {n: b.j[ID[n]] for n in NAMES}
        s.d0 = Field(b.v, b.t, V(-.64, -.03, -.24) * k, V(.64, 1.80, .44) * k, .010 * k); s.d1 = s.d0.soft(.012 * k); s.d2 = s.d0.soft(.022 * k); s.tree = cKDTree(b.v)
        eye = b.full[14598:14742]; e = s.eye = V(0, eye[:, 1].mean(), eye[:, 2].max()); front = lambda y: b.v[(np.abs(b.v[:, 0]) < .009) & (np.abs(b.v[:, 1] - y) < .005)][:, 2].max(initial=-1); drop = next(d for d in np.arange(.07, .17, .002) if front(e[1] - d) < e[2] - .018 and front(e[1] - d - .004) < e[2] - .018)
        s.S = drop / .120; s.C = (1.72 / H) ** 0 * np.abs(b.v[b.w[:, ID['head']] > .9][:, 0]).max() / .087; s.chin = V(0, e[1] - .118 * s.S, front(e[1] - .108 * s.S)); s.hc = V(0, e[1] + .012 * s.S, e[2] - .092 * s.C)
        c = s.hc; s.hd = Field(b.v, b.t, c + V(-.14, -.26, -.17), c + V(.14, .17, .19), .004).shut(.014); s.hs = s.hd.soft(.006 * s.S); s.hb = s.hd.soft(.016 * s.C); getattr(s, who)()

    def full(s, w): z = np.zeros((len(w), len(ALL))); z[:, :w.shape[1]] = w; return z
    def weights(s, p, smooth=16): d, i = s.tree.query(p, smooth); k = 1 / (d + .004) ** 2; return s.full((s.b.w[i] * (k / k.sum(1, keepdims=True))[..., None]).sum(1))
    def only(s, bone): return lambda p: np.tile(np.eye(len(ALL))[AT[bone]], (len(p), 1))
    def add(s, name, f, lo, hi, h, tone, w, dye=NONE, share=1., drop=None, mesh=None, soft=0):
        """share: во сколько раз больше или меньше треугольников, чем полагается по площади"""
        v, t = mesh or grid(f, lo, hi, h); n = slope(f, v, h * .9)
        if drop is not None: t = t[~drop(v)[t].all(1)]; t, (v, n) = pack(t, v, n)
        s.parts.append(dict(name=name, v=v, n=n, t=t, w=w(v), tone=tone, dye=dye, share=share)); soft and s.relax(s.parts[-1], soft); return s.parts[-1]
    def relax(s, part, times):
        """размыть привязку по соседям, чтобы ткань тянулась ровно"""
        t = part['t']; e = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]); w = part['w']; c = np.bincount(e.ravel(), minlength=len(w)).astype(float)[:, None]
        for _ in range(times): a = np.zeros_like(w); np.add.at(a, e[:, 0], w[e[:, 1]]); np.add.at(a, e[:, 1], w[e[:, 0]]); w = .4 * w + .6 * a / np.maximum(c, 1)
        part['w'] = w / w.sum(1, keepdims=True)
    def line(s, name, pts, wd, col, ln): s.lines.append((name, np.asarray(pts, float), wd, col, ln))
    def cuffs(s, name, at, r=.055):
        for q in 'lr': a, w = s.J['lowerarm_' + q], s.J['hand_' + q]; u = unit(w - a); x = unit(np.cross(u, V(0, 1, 0))); z = np.cross(u, x); t = np.arange(29) / 28 * 2 * np.pi; [s.line(name, w - u * d * s.k + r * s.k * (np.cos(t)[:, None] * x + np.sin(t)[:, None] * z), .0055 * s.k ** .5, s.trim, .018) for d in at]

    # ------------------------------------------------------------ рубаха навыпуск. hem: высота подола в долях роста, belt: подпоясана, full_: просторнее, sleeve: длина рукава, thick: насколько ткань толще рубашечной (шуба, шинель)
    def rubaha(s, hem=.427, belt=True, full_=1., puff=1., sleeve=1., collar=.040, tail=True, tuck=0, trim=True, dye=TOP, thick=0.):
        J, k = s.J, s.k; waist = s.belt = J['spine_01'][1] + .012 * k; hem = s.hem = hem * s.H; neck = J['neck_01'] + V(0, -.012, -.004) * k; bx = np.abs(s.b.v[(np.abs(s.b.v[:, 1] - J['thigh_l'][1]) < .012) & (np.abs(s.b.v[:, 0]) < .24 * k)][:, 0]).max() / k; end = hem if tail else waist - (.045 if tuck else .10) * k
        def f(p):
            y = p[:, 1] / k; out = (.016 + .016 * step(1.36, 1.15, y) * full_ + .010 * bump(p[:, 1:2], (waist + .055 * k,), (.045 * k,)) * (belt or tuck)) * k; arm = np.maximum(seg(p, J['upperarm_l'], J['lowerarm_l'])[1] * (p[:, 0] > 0), seg(p, J['upperarm_r'], J['lowerarm_r'])[1] * (p[:, 0] < 0)); out = out + .006 * arm * k * puff + thick * k
            if tuck: out = .012 * k + (out - .012 * k) * step(tuck, tuck + .055 * k, p[:, 1])      # заправлена: ниже пояса прилегает
            d = s.d2(p) - out; d = d + .011 * k * bump(p[:, 1:2], (waist,), (.017 * k,)) * belt - .0055 * k * folds(p / k) * step(1.40, 1.25, y) * (step(tuck, tuck + .04 * k, p[:, 1]) if tuck else 1)
            for q in 'lr':      # рукав: просторный, собран у запястья
                a, w = J['lowerarm_' + q], J['hand_' + q]; w = a + (w - a) * sleeve; r, h = seg(p, a, w); u = unit(w - a); far = (p - w) @ u; side = (p[:, 0] > 0) == (q == 'l'); d = np.where(side, smin(d, smax(r - ((.058 + .006 * np.sin(h * 3.1) - .020 * step(.72, 1., h)) * puff + .003 * folds(p / k, 1.6) + thick * .7) * k, far + .012 * k, .012 * k), .02 * k), d); d = np.where(side, smax(d, far + .012 * k, .010 * k), d)
            y = p[:, 1]
            if tail:
                g = np.clip((waist - y) / (waist - hem), 0, 1.2); L = (waist - hem) / (.30 * k); e = np.hypot(p[:, 0] / ((bx + thick + .062 * g * L ** .5) * k), (p[:, 2] - .010 * k) / ((.118 + thick + .055 * g * L ** .5) * k)); a = np.arctan2(p[:, 0], p[:, 2]); t = smin((e - 1) * (.135 + .05 * g) * k, s.d2(p) + .3 * step(.29 * k, .36 * k, np.abs(p[:, 0])) - (.020 + thick + .020 * g) * k, .05 * k) - (.006 * np.sin(a * 9 + 1) + .004 * np.sin(a * 17 + 2)) * g * k; t = smax(t, y - waist + .01 * k, .02 * k)
                d = smin(smax(d, waist - .015 * k - y, .015 * k), t, .014 * k if belt else .05 * k); d = smax(d, hem + .008 * k * np.sin(a * 3 + 1) - y, .006 * k)
            else: d = smax(d, end - y, .01)
            if belt: d = d - .007 * k * step(.014 * k, .010 * k, np.abs(y - waist))
            if collar: d = smin(d, cap(p, neck, neck + V(0, collar, .004) * k, .064 * k, .060 * k), .012 * k)
            return smax(d, y - neck[1] - (.038 if collar else .012) * k - .15 * (.02 * k - p[:, 2]).clip(-.05, .05), .005 * k)
        def tone(p, n): return mix(LINEN, FOLD, .62 * step(.0, .95, -folds(p / k)) + .30 * step(.2, -.8, n[:, 1]))
        def w(p):
            # подол едет за бёдрами, как и порты под ним: ноги его не протыкают. Сзади раньше, чтобы сидя он лёг под ноги
            w = s.weights(p); body = np.hypot(p[:, 0], p[:, 2]) < .30 * k; m = (step(waist, waist - .10 * k, p[:, 1]) * body)[:, None]; y = J['thigh_l'][1]; back = step(.02 * k, -.08 * k, p[:, 2]); low = np.zeros_like(w); g = step(y + .05 * k, min(hem + .02 * k, y - .12 * k), p[:, 1]) * (1 - back) + step(y + .09 * k, y - .03 * k, p[:, 1]) * back; side = step(-.10 * k, .10 * k, p[:, 0]); low[:, ID['thigh_l']] = g * side; low[:, ID['thigh_r']] = g * (1 - side); low[:, 0] = 1 - g; return w * (1 - m) + low * m
        s.cloth = f; s.add('рубаха', f, (-.62 * k, end - .03, -.26 * k), (.62 * k, neck[1] + .08, .34 * k), .0068 * k ** .5, tone, w, dye, soft=24)
        if belt:
            for dy in (-.008, 0, .008): s.line('рубаха', round_((0, 0, 0), .2, waist + dy * k, 40), .0052, s.trim * (1.12 if dy > 0 else .92), .045)
            for x, l in ((.085, .17), (.103, .21)): s.line('рубаха', np.array([(x, 0, .16), (x + .012, -l * .5, .19), (x + .006, -l, .20)]) * k + V(0, waist, 0), .0055, s.trim, .035)
        if trim:
            s.line('рубаха', np.array([(.034, neck[1] / k + .03, .10), (.036, neck[1] / k - .148, .16), (.036, neck[1] / k - .268, .17)]) * k, .0070 * k, s.trim, .022)
            if collar: [s.line('рубаха', round_(neck, .068 * k, neck[1] + dy * k, 36), .0062 * k, s.trim * (.95 + .1 * (dy > .01)), .022) for dy in (.006, .020, .032)]
            if tail: [s.line('рубаха', round_((0, 0, .01), .26 * k, hem + dy, 90), .0036, s.trim, .012) for dy in (.016, .027)]
            if sleeve == 1: s.cuffs('рубаха', (.020, .031, .042))

    # ------------------------------------------------------------ порты: tie докуда, в долях голени от колена вниз
    def porty(s, tie=.20, loose=1., dye=LOW, tight=False):
        J, k = s.J, s.k; tie = s.tie = J['calf_l'][1] - tie * (J['calf_l'][1] - J['foot_l'][1])
        def f(p):
            y = p[:, 1]; d = s.d2(p) - (.024 * loose + .008 * bump(p[:, 1:2], (tie + .055 * k,), (.045 * k,)) * (not tight) + .004 * folds(p / k, 1.2)) * k + .012 * k * step(tie + .012 * k, tie - .01 * k, y) + .011 * k * step(s.hem - .01 * k, s.hem + .05 * k, y);      # под подолом рубахи уже
            d = d + .4 * step(.27 * k, .34 * k, np.abs(p[:, 0])); return smax(smax(d, y - s.hem - .16 * k, .01), tie - .02 * k - y, .008)
        def tone(p, n): a = np.arctan2(p[:, 2], np.abs(p[:, 0]) - .13 * k); return mix(mix(FOLD * 1.12, LINEN, .5 * step(.6, .9, np.sin(a * 13))), FOLD * .72, .6 * step(.1, .9, -folds(p / k, 1.2)))
        s.add('порты', f, (-.36 * k, tie - .05, -.20 * k), (.36 * k, s.hem + .20 * k, .24 * k), .0068 * k ** .5, tone, s.weights, dye, drop=lambda v: v[:, 1] > s.hem + .055 * k, soft=10)
    def onuchi(s, top=None, name='онучи'):
        J, k = s.J, s.k; tie = top or s.tie
        def g(p): y = p[:, 1]; d = s.d1(p) - (.013 + .0025 * np.sin(y / k * 150 + np.arctan2(p[:, 2], np.abs(p[:, 0]) - .17 * k))) * k; return smax(smax(d, y - tie - .012 * k, .008), .055 * k - y, .006)
        def wrap(p, n): a = np.arctan2(p[:, 2] - .02, np.abs(p[:, 0]) - .17 * k); return mix(WRAP, FOLD * .92, .7 * step(.1, .95, np.sin(p[:, 1] / k * 150 + a)))
        s.add(name, g, (-.32 * k, .03, -.14 * k), (.32 * k, tie + .04, .18 * k), .0062, wrap, s.weights, soft=6)
        for q in 'lr':
            y = np.linspace(.075 * k, tie - .004, 60); m = ((y - J['foot_' + q][1]) / (J['calf_' + q][1] - J['foot_' + q][1]))[:, None]; c = J['foot_' + q] + (J['calf_' + q] - J['foot_' + q]) * m; c[:, 1] = y
            for sg in (1, -1): t = sg * (y / k - .075) * 26 + .4; s.line(name, c + .075 * k * np.stack([np.sin(t), 0 * t, np.cos(t)], -1), .0042, CORD, .024)
    def feetw(s, p): w = s.weights(p, 24); ok = [ID[a + q] for a in ('foot_', 'ball_') for q in 'lr']; z = np.zeros_like(w); z[:, ok] = w[:, ok]; z[:, ID['foot_l']] += 1e-6 * (p[:, 0] > 0); z[:, ID['foot_r']] += 1e-6 * (p[:, 0] < 0); return z / z.sum(1, keepdims=True)
    def lapti(s):
        J, k = s.J, s.k
        def f(p):
            d = None
            for q in 'lr': a, t = J['foot_' + q], J['ball_' + q]; e = smin(ell(p, V(t[0] / k, .034, t[2] / k + .012) * k, V(.050, .036, .078) * k), ell(p, V(a[0] / k, .040, a[2] / k - .006) * k, V(.040, .046, .062) * k), .05 * k); e = smin(e, s.d2(p) - .010 * k, .02 * k); d = e if d is None else np.where(np.abs(p[:, 0] - a[0]) < .15 * k, np.minimum(d, e), d)
            return smax(smax(d, p[:, 1] - .092 * k + .30 * (p[:, 2] - .02 * k).clip(0, .12), .010), -.006 - p[:, 1], .004)
        def tone(p, n): a = p[:, 0] * 95; b = p[:, 2] * 95; w = np.sin(a + b) * np.sin(a - b); return mix(BAST, BAST * .52, .8 * step(.05, .5, w) + .4 * step(.02, -.004, p[:, 1]))
        s.add('лапти', f, V(-.30, -.02, -.12) * k, V(.30, .12, .28) * k, .0055, tone, s.feetw, soft=6)
    def sapogi(s, top=None):
        """сапоги гармошкой; top: докуда голенище, с низким получаются башмаки"""
        J, k = s.J, s.k; top = top or J['calf_l'][1] - .075 * k
        def f(p):
            y = p[:, 1]; d = s.d1(p) - (.012 + .0035 * np.sin(y / k * 95 + 1.2 * np.sin(p[:, 0] * 30)) * step(.26, .20, y / k) * step(.07, .11, y / k) + .006 * step(.24, .34, y / k)) * k
            for q in 'lr': t = J['ball_' + q]; d = smin(d, ell(p, V(t[0] / k, .036, t[2] / k + .006) * k, V(.046, .036, .078) * k), .03 * k)
            return smax(smax(d, y - top, .006), -.008 - y, .004)
        def tone(p, n): return mix(BOOT, BOOT * 2.1, .45 * step(.35, .95, n[:, 1] * .4 + n[:, 0] * .6 + .3) + .35 * step(.4, 1., np.sin(p[:, 1] / k * 95 + 1.2 * np.sin(p[:, 0] * 30))) * step(.26, .20, p[:, 1] / k))
        s.add('сапоги', f, V(-.32, -.02, -.14) * k, V(.32, .50, .28) * k, .0060, tone, s.weights, soft=5)

    def strips(s, p):
        """привязка к восьми полосам подола по кругу, ниже колен ко второму ряду"""
        y1 = s.b.hem['y'][1]; a = np.arctan2(p[:, 0], p[:, 2]) / (2 * np.pi) * 8 % 8; i = np.floor(a).astype(int) % 8; u = step(0, 1, a - np.floor(a)); low = step(y1 + .07 * s.k, y1 - .07 * s.k, p[:, 1]); r = np.arange(len(p)); z = np.zeros((len(p), len(ALL)))
        for lv, c in ((0, 1 - low), (1, low)):
            for j, q in ((i, 1 - u), ((i + 1) % 8, u)): z[r, AT['hem_a0'] + lv * 8 + j] += c * q
        return z

    # ------------------------------------------------------------ юбка и сарафан: широкий колокол на полосах подола (dvizh.hem), ноги внутри
    def skirt(s, name, top, tone, dye=LOW, grow=0., front=None, bottom=0., share=1., under=None, rag=0.):
        """top: верх; grow: на сколько шире нижней вещи; front: полуширина передника, тогда берём только кусок спереди; under: (полуширина, низ) того, что спрятано под передником, там юбки нет, иначе она просвечивает; rag: на сколько оборван низ"""
        J, k = s.J, s.k; h = s.b.hem; y0, y1, y2 = h['y']; bot = y2 + bottom; P = h['p']; rx = [P[i][2][0] for i in range(3)]; rz = [P[i][0][2] - .01 * k for i in range(3)]; ys = [y2, y1, y0]
        def shell(p):
            y, a = p[:, 1], np.arctan2(p[:, 0], p[:, 2]); g = np.clip((y0 - y) / (y0 - y2), 0, 1.05); A = np.interp(y, ys, rx[::-1]); B = np.interp(y, ys, rz[::-1]); e = np.hypot(p[:, 0] / A, (p[:, 2] - .01 * k) / B); d = (e - 1) * np.minimum(A, B) * .92 - (.010 * np.sin(a * 11 + .6) + .005 * np.sin(a * 23 + 2.)) * k * g ** .8; return d
        def f(p):
            y = p[:, 1]; up = s.d2(p) - .027 * k; t = np.clip((y - y0) / (top - y0), 0, 1.1); up = np.where(top > y0 + .25 * k, smin(up, (np.hypot(p[:, 0] / (rx[0] + (.152 * k - rx[0]) * t), (p[:, 2] - (.01 + .02 * t) * k) / (rz[0] + (.118 * k - rz[0]) * t)) - 1) * .13 * k, .05 * k), up) + .5 * step(.195 * k, .23 * k, np.abs(p[:, 0])); d = np.where(y > y0 + .06 * k, up, shell(p) + 0); m = step(y0 - .02 * k, y0 + .09 * k, y); d = shell(p) * (1 - m) + smin(up, shell(p) + .03 * k, .03 * k) * m; d = d - grow
            if front: d = smax(d, -(d + grow), .002); d = smax(d, np.abs(p[:, 0]) - front * (1 + .25 * np.clip((y0 - y) / (y0 - y2), 0, 1)), .008); d = smax(d, .02 - p[:, 2], .01)
            return smax(smax(d, y - top, .008), bot - y + (rag * k * tatters(np.arctan2(p[:, 0], p[:, 2])) if rag else 0), .005)
        def w(p): z = s.weights(p); g = step(J['thigh_l'][1] + .10 * k, J['thigh_l'][1], p[:, 1])[:, None]; pel = np.zeros_like(z); pel[:, 0] = 1; z = z * (1 - g) + pel * g; m = step(y0 + .08 * k, y0 - .08 * k, p[:, 1])[:, None]; return z * (1 - m) + s.strips(p) * m
        if not front: s.bell = f
        s.add(name, f, (-.40 * k, bot - .02, -.36 * k), (.40 * k, top + .03, .40 * k), (.0060 if front else .0085) * k ** .5, tone, w, dye, share, soft=5, drop=(lambda v: shell(v) < grow * .55) if front else under and (lambda v: (v[:, 2] > 0) & (np.abs(v[:, 0]) < (under[0] - .022 * k) * (1 + .25 * np.clip((y0 - v[:, 1]) / (y0 - y2), 0, 1))) & (v[:, 1] > y2 + under[1] + .03 * k)))

    # ------------------------------------------------------------ вязаная кофта на пуговицах: поверх рубахи и юбки, держится за них же, поэтому не отстаёт
    def kofta(s, low=.485, vee=.150, thick=.011, dye=TOP):
        """low: низ в долях роста; vee: глубина выреза, в нём видна рубаха"""
        k = s.k; J = s.J; n = J['neck_01'][1]; shirt, bell, waist = s.cloth, s.bell, s.belt; low = low * s.H; yv = n - vee * k; under = [q for q in s.parts if q['name'] in ('рубаха', 'юбка')]; open_ = lambda y: .40 * (y - yv).clip(0, 1) + .006 * k * (y > yv)
        far = lambda p, q: (p - J['hand_' + q]) @ unit(J['hand_' + q] - J['lowerarm_' + q])
        def f(p):
            x, y, z = p.T; d = smin(shirt(p), bell(p), .04 * k) - (thick * (.3 + .7 * step(n, n - .08 * k, y)) + .010 * bump(p[:, 1:2], (waist,), (.075 * k,)) + .0025 * folds(p / k, .8)) * k; d = d - .003 * k * (step(.020 * k, .014 * k, np.abs(x)) * (z > 0)) + .004 * k * step(low + .045 * k, low + .035 * k, y)
            d = smax(d, np.where(z > 0, open_(y) - np.abs(x), -9.), .006 * k); d = smax(d, low + .004 * k * np.sin(x / k * 21) - y, .006 * k)
            for q, sg in (('l', 1), ('r', -1)): d = np.where(x * sg > .25 * k, smax(d, far(p, q) + .026 * k, .006 * k), d)
            return smax(d, y - n - .008 * k - .20 * (.02 * k - z).clip(-.05, .05), .008 * k)
        def tone(p, m):
            x, y = p[:, 0] / k, p[:, 1] / k; arm = np.abs(x) > .235; cuff = np.where(x > 0, far(p, 'l'), far(p, 'r')) / k; a = np.where(arm, p[:, 2] / k * 1.3, x + .4 * p[:, 2] / k); b = np.where(arm, cuff, y); c = mix(LINEN * .96, FOLD * .60, .70 * step(.15, .95, np.cos(a * 190)) + .10 * np.sin(b * 60 + 4 * a)); band = np.where(arm, cuff > -.085, y < low / k + .042) | ((np.abs(x) < .019) & (p[:, 2] > 0) & ~arm); return mix(mix(c, mix(LINEN * .80, FOLD * .66, .6 * step(-.2, .8, np.sin(b * 330))), band.astype(F4)), FOLD * .5, .35 * step(.0, -.8, m[:, 1]))
        v0, w0 = (np.concatenate([q[c] for q in under]) for c in 'vw'); tree = cKDTree(v0)
        def w(p): d, i = tree.query(p, 6); c = 1 / (d + .003) ** 2; return (w0[i] * (c / c.sum(1, keepdims=True))[..., None]).sum(1)
        s.add('кофта', f, (-.62 * k, low - .03, -.28 * k), (.62 * k, n + .05 * k, .36 * k), .0066 * k ** .5, tone, w, dye, 1.15, soft=6)
        for q in under:      # спрятанного под кофтой не держим: оно только просвечивает на сгибах
            x, y, z = q['v'].T; keep = y < low + .05 * k if q['name'] == 'юбка' else (y > n - .012 * k) | ((z > 0) & (np.abs(x) < open_(y) + .025 * k) & (y > yv - .02 * k)) | (np.where(x > 0, far(q['v'], 'l'), far(q['v'], 'r')) > -.055 * k) & (np.abs(x) > .25 * k); q['t'], (q['v'], q['n'], q['w']) = pack(q['t'][keep[q['t']].all(1)], q['v'], q['n'], q['w'])
        s.line('кофта', np.array([(-.017, y, .3) for y in np.linspace(low / k + .01, yv / k, 12)]) * k, .0034, FOLD * .42, .022)
        for y in np.linspace(low + .055 * k, yv - .012 * k, 5): s.line('кофта', np.array([(.001, y / k + d, .3) for d in (-.004, .004)]) * k, .0085, hexc('#2e2320'), .013)
        for sg in (1, -1): s.line('кофта', np.array([(sg * x, low / k + .098, .3) for x in np.linspace(.055, .125, 6)]) * k, .0050, FOLD * .45, .018)

    # ------------------------------------------------------------ голое тело: кисти, босые ноги
    def bare(s, name, keep, share, tone=None):
        b = s.b; own = keep(b.v); t = b.t[own[b.t].all(1)]; import trimesh; n = trimesh.Trimesh(b.v, b.t, process=False).vertex_normals; t, (v, n, w) = pack(t, b.v.astype(F4), n.astype(F4), b.w); s.parts.append(dict(name=name, v=v, n=n, t=t, w=s.full(w), share=share, dye=NONE, tone=tone or (lambda p, n: mix(SKIN * .97, SKIN * V(.70, .52, .46), .5 * step(.0, .9, np.sin(p[:, 1] * 130 + p[:, 2] * 90))))))
    def hands(s):
        J = s.J
        def keep(v): own = np.zeros(len(v), bool); [np.logical_or(own, (v - J['hand_' + q]) @ unit(J['hand_' + q] - J['lowerarm_' + q]) > -.040 * s.k, out=own, where=(v[:, 0] * sg > .30 * s.k)) for q, sg in (('l', 1), ('r', -1))]; return own
        s.bare('кисти', keep, 3.2)
    def feet(s, top): s.bare('ноги', lambda v: (v[:, 1] < top) & (np.abs(v[:, 0]) < .32 * s.k), 1.5, lambda p, n: mix(SKIN * V(.92, .90, .88), SKIN * V(.60, .50, .44), (.75 * step(.06, .0, p[:, 1]) + .25 * step(.2, .9, np.sin(p[:, 1] * 60)))))

    # ------------------------------------------------------------ голова: гладкое лицо без глаз и губ, волосы, борода
    def head(s, beard=0., hair=1., bald=False, plait=False, hatted=True, brow=1., long=0., old=0.):
        """beard: 0 нет, 1 короткая, 2 до груди; long: насколько волосы ниже; hatted: под шапкой, макушку не делаем; old: старое лицо, щёки запали, у лба седая прядь"""
        e, c, hc, S, C = s.eye, s.chin, s.hc, s.S, s.C; base = s.J['neck_01'][1] - .035 * s.k
        def skin(p): nose = smax(s.hd(p) - .0005, ell(p, (0, e[1] - .030 * S, e[2] + .012 * S), V(.022, .040, .040) * S), .008 * S); return smin(smin(s.hs(p), s.hb(p) - .003, .008), nose, .010 * S)
        def chinhair(p):
            x = np.abs(p[:, 0]) / S; y = (p[:, 1] - c[1]) / S; line = np.interp(x, [0, .010, .024, .036, .047, .058, .068], [.050, .049, .041, .030, .034, .062, .085]); thick = .0065 + .0075 * bump(np.c_[x, y], (0, .002), (.030, .024)) + .003 * bump(np.c_[x, y], (.012, .044), (.014, .006)); d = s.hs(p) - thick * S; d = smax(d, c[1] - (.030 if beard > 1 else .016) * S - p[:, 1], .006); d = smin(d, ell(p, (0, c[1] - .008 * S, c[2] - .003 * S), V(.043, .037, .033) * S), .030 * S); low = .044
            if beard > 1: q = p.copy(); q[:, 2] -= .30 * (c[1] - p[:, 1]).clip(0, .2); d = smin(d, ell(q, (0, c[1] - .040 * S, c[2] + .006 * S), V(.047, .088, .030) * S), .030 * S); low = .150
            d = smax(d, (y - line) * S, .006); lumps = .0012 * np.sin(x * 260 + y * 60) + (.0022 * np.sin(p[:, 0] * 170 + p[:, 1] * 30) if beard > 1 else 0); return smax(smax(d, hc[2] - .012 * S - p[:, 2], .008), (-low - y) * S, .010) + lumps
        def mop(p):
            a = np.arctan2(p[:, 0], p[:, 2] - hc[2]); fr = step(.0, .05, p[:, 2] - hc[2] - .008); d = s.hb(p) - (.012 + .0018 * np.sin(a * 26)) * C * hair; low = e[1] - (.056 + .03 * long) * S + .052 * S * fr; d = smax(d, low - p[:, 1], .008)
            if plait: face = np.hypot(p[:, 0] / (.060 * S), (p[:, 1] - e[1] + .026 * S) / (.082 * S)) - 1; part = .0030 * C * np.exp(-(p[:, 0] / .004) ** 2) * (p[:, 2] > hc[2] - .02); d = s.hb(p) - (.0085 + .0012 * np.sin(p[:, 1] * 150 + np.abs(p[:, 0]) * 90)) * C + part; return smax(smax(d, -smax(face * .06 * S, .012 * S - p[:, 2] + hc[2], .010), .006), e[1] - .080 * S - p[:, 1], .010)
            if hatted: return smax(d, p[:, 2] - hc[2] - .050 * C, .012)
            if bald: top = e[1] + (.050 - .010 * fr) * S; return smax(smax(d, p[:, 1] - top + .5 * (p[:, 2] - hc[2] + .02).clip(0, .1), .014), p[:, 2] - hc[2] - .040 * C, .012)
            fringe = e[1] + (.050 + .005 * np.sin(p[:, 0] * 90)) * S; return smax(d, smin(fringe - p[:, 1], p[:, 2] - hc[2] - .046 * C, .02), .010)      # под горшок
        far = lambda p: np.full(len(p), 9., F4); bf = chinhair if beard else far; mf = mop if hair else far
        nk = s.J['neck_01']
        neck = lambda p: np.where(p[:, 1] < c[1], np.hypot(p[:, 0], p[:, 2] - nk[2] - .010 * s.k) - .076 * s.k - .6 * (p[:, 1] - nk[1]).clip(0, 1), -1.)      # шея без плеч, они под рубахой
        def f(p): return smin(smin(smax(smax(skin(p), neck(p), .008), base - p[:, 1], .01), bf(p), .003), mf(p), .003)
        def kind(p): a, b, m = skin(p), bf(p), mf(p); return np.where(m < np.minimum(a, b), 2, np.where(b < a, 1, 0))
        def tone(p, n):
            x = np.abs(p[:, 0]) / S; y = (p[:, 1] - e[1]) / S; front = step(.02, .05, p[:, 2] - hc[2]); m = lambda cx, cy, rx, ry: np.exp(-.5 * (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2)) * front; q = np.tile(mix(SKIN, hexc('#dcb092'), .6 * old), (len(p), 1)); q = mix(q, SKIN * V(1.14, 1.12, 1.08), .8 * m(0, -.018, .007, .024) + .35 * m(.030, -.030, .012, .010)); q = mix(q, hexc('#bd6a4c'), .55 * m(.042, -.040, .014, .013) + .40 * m(0, -.046, .010, .008))
            q = mix(q, SKIN * V(.50, .36, .31), (.80 * m(.031, .004, .017, .0115) + .35 * m(.0, .012, .040, .010)).clip(0, .85) * brow); q = mix(q, SKIN * V(.62, .46, .40), .45 * m(.014, -.020, .005, .018) + .4 * m(.0, -.056, .013, .005))
            if not beard: q = mix(q, SKIN * V(.70, .44, .38), .55 * m(0, -.071, .015, .0042)); q = mix(q, SKIN * .78, .5 * m(0, -.086, .012, .005))
            if old: q = mix(q, SKIN * V(.52, .38, .33), old * (.22 * m(.030, .000, .012, .0060) + .50 * m(0, -.071, .018, .0040)).clip(0, .85)); q = mix(q, SKIN * V(.60, .47, .42), old * (.60 * m(.036, -.056, .010, .016) + .55 * m(.021, -.054, .0035, .015) + .30 * m(.0, .030, .030, .0025) + .30 * m(.0, .021, .026, .0025)).clip(0, .8)); q = mix(q, mix(LINEN * 1.10, FOLD, .6 * step(.0, .9, np.sin(p[:, 0] * 300))), old * step(.038, .046, y + .10 * x))
            q = mix(q, SKIN * .66, .6 * step(c[1] + .006, c[1] - .024, p[:, 1]) + (.6 * step(.020, .040, y) if hatted else 0)); g = mix(FOLD * 1.05, FOLD * .62, .65 * step(.0, .9, np.sin(p[:, 0] * 260 + np.sin(p[:, 1] * 70) * 2))); return np.where((kind(p) > 0)[:, None], g, q)
        s.kind = kind; s.add('голова', f, (-.14, min(base, c[1] - .17 * S * (beard > 1)) - .02, hc[2] - .16), (.14, s.H + .03, hc[2] + .21), .0042, tone, lambda p: np.where((kind(p) == 1)[:, None], s.only('head')(p), s.mixw(p)), HAIR, 3.2, (lambda v: v[:, 1] > e[1] + .062 * C) if hatted else None)
    def mixw(s, p): z = np.zeros((len(p), len(ALL))); k = step(s.J['neck_01'][1] + .015 * s.k, s.chin[1] + .005, p[:, 1]); z[:, ID['head']] = k; z[:, ID['neck_01']] = 1 - k; return z

    # ------------------------------------------------------------ на голове
    def shapka(s):
        """валяная шапка с отворотом"""
        e, hc, C = s.eye, s.hc, s.C; y0 = e[1] + .040 * C; tilt = lambda p: p[:, 1] - y0 - .10 * (p[:, 2] - hc[2]) + .05 * p[:, 0]
        def f(p): y = tilt(p); a = np.arctan2(p[:, 0], p[:, 2] - hc[2]); band = smax(s.hb(p) - (.034 + .0030 * np.sin(a * 17 + p[:, 1] * 90) + .002 * np.sin(a * 31 - p[:, 1] * 140)) * C, np.abs(y - .022 * C) - .030 * C, .024 * C); crown = smin(ell(p, (0, y0 + .055 * C, hc[2] - .012 * C), V(.094, .080, .106) * C), ell(p, (.020 * C, y0 + .108 * C, hc[2] - .030 * C), V(.066, .052, .076) * C), .05 * C) + .0035 * folds(p, 1.6); return smin(smax(crown, -y, .01), band, .006)
        def tone(p, n): y = tilt(p); r = np.sin(np.arctan2(p[:, 0], p[:, 2] - hc[2]) * 31 + np.sin(p[:, 1] * 120) * 1.5); c = mix(FOLD * .92, FOLD * .55, .6 * step(.0, .9, -folds(p, 1.6))); return mix(c, mix(LINEN * .92, LINEN * 1.12, .7 * step(-.2, .9, r)), step(.056 * C, .046 * C, y))
        s.furry = lambda p: tilt(p) < .050 * C; s.add('шапка', f, (-.18, y0 - .05, hc[2] - .24), (.18, y0 + .20, hc[2] + .20), .0052, tone, s.only('head'), HAT, 1.6, lambda v: s.hb(v) < .008)
    def kartuz(s):
        """картуз: околыш, мягкий верх набок, козырёк"""
        e, hc, C = s.eye, s.hc, s.C; y0 = e[1] + .046 * C; tilt = lambda p: p[:, 1] - y0 - .06 * (p[:, 2] - hc[2])
        def f(p):
            y = tilt(p); band = smax(s.hb(p) - .018 * C, np.abs(y - .018 * C) - .024 * C, .006); q = p - V(.010 * C, y0 + .062 * C, hc[2] - .004); top = ell(q, (0, 0, 0), V(.116, .034, .130) * C) + .003 * folds(p, 1.4); z = p[:, 2] - hc[2]; peak = smax(np.hypot(p[:, 0] / (.074 * C), (z - .070 * C) / (.076 * C)) * .07 * C - .07 * C, np.abs(p[:, 1] - (y0 + .004 * C - .42 * (z - .085 * C).clip(0, .2) - 2.6 * p[:, 0] ** 2)) - .0042, .004); peak = smax(peak, .070 * C - z, .004); return smin(smin(band, top, .022 * C), peak, .004)
        def tone(p, n): y = tilt(p); z = p[:, 2] - hc[2]; vis = (z > .096 * C) & (y < .016 * C); c = mix(LINEN * .82, FOLD * .72, .6 * step(.0, .9, -folds(p, 1.4)) + .3 * step(.2, -.6, n[:, 1])); c = mix(c, FOLD * .62, step(.046 * C, .040 * C, y)); return np.where(vis[:, None], BOOT * 1.1, c)
        s.furry = lambda p: tilt(p) < .044 * C; s.add('картуз', f, (-.18, y0 - .09, hc[2] - .20), (.18, y0 + .14, hc[2] + .23), .0050, tone, s.only('head'), HAT, 1.8, lambda v: s.hb(v) < .004)
    def platok(s, back=.15, dye=HAT, over=0., tsvet=None):
        """платок: завязан под подбородком, сзади угол на спину; over: насколько толще то, поверх чего он лежит; tsvet: кайма у лица этого цвета"""
        e, c, hc, S, C, k = s.eye, s.chin, s.hc, s.S, s.C, s.k; nk = s.J['neck_01']
        ky = c[1] - .040 * S; z0 = np.linspace(c[2] + .06, hc[2] - .02, 90); wrap_ = lambda p: np.minimum(cap(p, (0, c[1] - .002, hc[2] - .012), (0, nk[1] + .012 * k, nk[2] + .004), .070 * S, .070 * k), s.d2(p) - (.024 + over) * k); on = lambda x, y: V(x, y, z0[np.argmax(wrap_(np.stack([0 * z0 + x, 0 * z0 + y, z0], -1).astype(F4)) < 0)] + .006 * S); kn = on(0, ky); ends = {q: on(q * .034 * S, ky - .062 * S) + V(0, 0, .004 * S) for q in (1, -1)}
        def f(p):
            y, z = p[:, 1], p[:, 2] - hc[2]; d = s.hb(p) - (.014 + .0020 * np.sin(np.arctan2(p[:, 0], z) * 13 + y * 60)) * C; wrap = cap(p, (0, c[1] - .002, hc[2] - .012), (0, nk[1] + .012 * k, nk[2] + .004), .070 * S, .070 * k); d = smin(d, wrap, .035 * S)
            face = np.hypot(p[:, 0] / (.056 * S), (y - (e[1] - .030 * S)) / (.086 * S)) - 1; d = smax(d, -smax(face * .06 * S, .030 * S - z, .012), .008); d = smax(d, nk[1] - .006 * k - y, .010)
            u = np.clip((nk[1] + .05 * k - y) / (back * k + .05 * k), 0, 1); tri = smax(np.abs(p[:, 0]) - .125 * k * (1 - u) ** .8, s.d2(p) - (.034 + over) * k, .008); tri = smax(tri, -(s.d2(p) - (.018 + over) * k), .004); tri = smax(smax(tri, y - nk[1] - .05 * k, .02), p[:, 2] - nk[2] + .012 * k, .01); tri = smax(tri, nk[1] - back * k - y, .006); d = smin(d, tri, .012)
            d = smin(d, ell(p, kn, V(.020, .016, .015) * S), .008)
            for sg in (1, -1): d = smin(d, cap(p, kn, ends[sg], .008 * S, .013 * S), .006)
            return d
        def tone(p, n):
            a = np.arctan2(p[:, 0], p[:, 2] - hc[2]); cloth = mix(LINEN, FOLD * .85, (.6 if tsvet is None else .3) * step(.1, .9, np.sin(a * 13 + p[:, 1] * 60)) + .35 * step(.1, -.8, n[:, 1]))
            if tsvet is None: return cloth
            face = np.hypot(p[:, 0] / (.056 * S), (p[:, 1] - (e[1] - .030 * S)) / (.086 * S)); rim = (face < 1.24) & (p[:, 2] > hc[2] + .02 * S) & (p[:, 1] > c[1] - .01 * S); return np.where(rim[:, None], tsvet, cloth)
        def w(p): z = s.mixw(p); low = step(nk[1] + .045 * k, nk[1] - .02 * k, p[:, 1])[:, None]; b = s.weights(p); hd = step(c[1] - .055 * S, c[1] - .02, p[:, 1])[:, None]; return z * (1 - low) + b * low
        s.add('платок', f, (-.16, nk[1] - back * k - .03, hc[2] - .18), (.16, s.H + .04, hc[2] + .19), .0052, tone, w, dye, 1.8, lambda v: (s.hb(v) < .006) & (v[:, 1] > c[1]), soft=3)
    def kosa(s):
        """коса на спину с лентой"""
        e, hc, S, C, k = s.eye, s.hc, s.S, s.C, s.k; nk = s.J['neck_01']; y1 = nk[1] - .20 * k; back = lambda y: s.b.v[(np.abs(s.b.v[:, 0]) < .02) & (np.abs(s.b.v[:, 1] - y) < .012)][:, 2].min(); ys = np.linspace(e[1] - .03 * S, y1, 7); zs = np.minimum(np.array([back(y) for y in ys]) - .020 * k, np.interp(ys, [y1, nk[1], e[1]], [-.075 * k, -.062 * k, hc[2] - .085 * C])); pts = [V(0, y, z) for y, z in zip(ys, zs)]; from_ = lambda p: path(p, pts, [.022 * C, .024 * C, .022 * C, .020 * C, .018 * C, .015 * C, .010 * C], .01)
        from lepka import path
        def f(p): return from_(p) + .0035 * np.sin(p[:, 1] * 190 + np.abs(p[:, 0]) * 120)
        def tone(p, n): return mix(FOLD * 1.08, FOLD * .60, .7 * step(.0, .9, np.sin(p[:, 1] * 190 + np.abs(p[:, 0]) * 160)))
        def w(p): z = np.zeros((len(p), len(ALL))); h = step(nk[1] - .06 * k, nk[1] + .05 * k, p[:, 1]); z[:, ID['head']] = h; z[:, ID['spine_03']] = 1 - h; return z
        s.add('коса', f, (-.05, y1 - .04, -.18), (.05, e[1] + .02, hc[2]), .0048, tone, w, HAIR, 1.6); q = V(0, y1 + .006, zs[-1])
        def g(p): d = ball_(p, q, .013); [d := smin(d, ell(p, q + V(sg * .022, .004, -.004), (.020, .010, .008)), .006) for sg in (1, -1)]; [d := smin(d, cap(p, q, q + V(sg * .010, -.055, -.004), .005, .008), .004) for sg in (1, -1)]; return d
        from lepka import ball as ball_
        s.add('лента', g, q - V(.06, .08, .04), q + V(.06, .04, .04), .0042, lambda p, n: mix(RED, RED * .7, step(.0, .8, np.sin(p[:, 1] * 160))), s.only('spine_03'), NONE, 1.2)

    # ============================================================ кто во что одет
    def muzhik(s): s.rubaha(); s.porty(); s.onuchi(); s.lapti(); s.hands(); s.head(beard=1); s.shapka()
    def paren(s): s.trim = hexc('#dba53a'); s.rubaha(hem=.452); s.porty(tie=.42, loose=.7, tight=True); s.sapogi(); s.hands(); s.head(beard=0); s.kartuz()
    def starik(s): s.rubaha(hem=.385, full_=1.25); s.porty(tie=.26); s.onuchi(); s.lapti(); s.hands(); s.head(beard=2, bald=True, hatted=False, long=1.2)
    def malchik(s): s.rubaha(hem=.40, full_=1.3, collar=0, trim=False); s.porty(tie=.30, loose=1.15); s.feet(s.tie + .03); s.hands(); s.head(hatted=False, hair=1.3)
    def baba(s):
        k = s.k; s.rubaha(belt=False, puff=1.25, collar=.030, tail=False, tuck=s.J['spine_01'][1] + .020 * k); top = s.belt + .010 * k; cloth = lambda p, n: mix(mix(LINEN * .95, FOLD * .80, .60 * step(.0, .9, np.sin(np.arctan2(p[:, 0], p[:, 2]) * 11 + 2.2))), FOLD * .62, .55 * step(.86, 1., np.sin(np.arctan2(p[:, 0], p[:, 2]) * 24) ** 2) + .35 * step(.86, 1., np.sin(p[:, 1] * 44) ** 2))
        s.skirt('юбка', top, cloth, under=(.135 * k, .17 * k)); y2 = s.b.hem['y'][2]; [s.line('юбка', round_((0, 0, .01), .33 * k, y2 + dy, 110), .0075, c, .030) for dy, c in ((.030, RED), (.058, hexc('#c08a3a')), (.082, RED))]
        s.skirt('передник', top - .004, lambda p, n: mix(hexc('#c79a45'), hexc('#8d6428'), .7 * step(.1, .95, np.sin(p[:, 0] * 75 + 1))), NONE, .017 * k, .135 * k, .17 * k, 1.5); [s.line('передник', np.array([(x, y2 + dy * k, .33 * k) for x in np.linspace(-.20, .20, 20) * k]), .0070, c, .026) for dy, c in ((.195, RED), (.222, hexc('#5a3a2a')), (.248, RED))]; s.line('юбка', round_((0, 0, .01), .2 * k, top - .012 * k, 40), .0075, RED, .040)
        s.onuchi(s.J['calf_l'][1] - .10 * k); s.lapti(); s.hands(); s.head(hair=0, beard=0, hatted=False); s.platok()
    def devochka(s):
        k = s.k; J = s.J; s.rubaha(belt=False, puff=1.15, collar=0, tail=False, trim=False, tuck=J['spine_03'][1] + .040 * k); s.cuffs('рубаха', (.024,), .050); top = J['spine_03'][1] + .035 * k; y2 = s.b.hem['y'][2]; s.skirt('сарафан', top, lambda p, n: mix(LINEN, FOLD * .85, .55 * step(.0, .9, np.sin(np.arctan2(p[:, 0], p[:, 2]) * 11 + 2.2)) + .2 * step(.0, .9, -folds(p, 1.4))), LOW, .004, None, .05 * k)
        [s.line('сарафан', round_((0, 0, .01), .31 * k, y2 + .05 * k + dy, 90), .0060, c, .026) for dy, c in ((.022, RED), (.044, hexc('#c08a3a')))]; s.line('сарафан', round_((0, 0, .02), .17 * k, top - .014, 60), .0055, RED, .026)
        for sg in (1, -1): s.line('рубаха', np.array([(sg * .085, top / k - .01, .17), (sg * .092, J['neck_01'][1] / k - .02, .10), (sg * .088, J['neck_01'][1] / k + .01, .0), (sg * .080, top / k, -.12)]) * k, .0110 * k ** .5, RED, .024)
        s.feet(J['foot_l'][1] + .55 * (J['calf_l'][1] - J['foot_l'][1])); s.hands(); s.head(hatted=False, plait=True); s.kosa()
    def babushka(s):
        """сухая старушка: простой платок с каймой, вязаная шерстяная кофта, под ней светлая рубаха, тёмная юбка, шерстяные чулки и башмаки. Очков нет"""
        k = s.k; J = s.J; s.rubaha(belt=False, puff=1.0, full_=.8, collar=.030, tail=False, trim=False, tuck=J['spine_01'][1] + .020 * k, dye=NONE); cloth = lambda p, n: mix(LINEN * .95, FOLD * .72, .65 * step(.0, .9, np.sin(np.arctan2(p[:, 0], p[:, 2]) * 11 + 2.2)) + .2 * step(.0, .9, -folds(p, 1.4)))
        s.skirt('юбка', s.belt + .010 * k, cloth); s.kofta()
        s.bare('ноги', lambda v: (v[:, 1] < J['calf_l'][1] - .06 * k) & (v[:, 1] > .05 * k) & (np.abs(v[:, 0]) < .32 * k), 1., lambda p, n: mix(FOLD * 1.05, FOLD * .60, .6 * step(-.2, .9, np.sin(p[:, 1] / k * 170)))); s.sapogi(.105 * k)
        s.hands(); s.head(hair=0, hatted=False, old=1.); s.parts[-1]['sharp'] = 1.8; s.platok(back=.17, over=.012, tsvet=hexc('#a89a80'))

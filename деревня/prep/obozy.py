"""Возы, бричка и лошади, которые едут по большой дороге. Одни на все годы: python obozy.py ПАПКА_ВЫХОДА -> obozy.bin
Оси: x вперёд по ходу, y влево, z вверх. У воза ноль на земле посередине между осями, у лошади на земле под серединой туловища.
У каждой точки четыре числа aJ. Первое говорит, что с ней делать: 0 стоит, 1-4 нога (дальше доля трёх сгибов: у туловища, в колене, у копыта),
5 шея, 6 хвост (доля наклона), 7 колесо (дальше место оси и радиус). Движение ног считается здесь же: копыто стоит на земле, пока лошадь проходит над ним."""
import math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.join(HERE, '..', '..', 'сцена', 'prep')]; sys.dont_write_bytecode = True
import numpy as np
import common as K
from common import A, lib, sm, Pack, u8, s8, srgb8, to_three, arrays, occlusion
from legche import lighter
K.OUT = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else os.path.join(HERE, '..', 'public', 'data'); P = A.mi['painted']; TAU = math.tau; lin, nrm, place = lib.lin, lib.nrm, lib.place
FRAMES = 32; WHEEL = lambda x: round((x + 2.5) * 50)
WOODS = ('#8d7a62', '#7c6a55', '#9a8870', '#86735c')


# ---------------------------------------------------------------- лошадь
# суставы: передняя и задняя нога. верх, колено (скакательный), путовый, носок копыта
FORE = np.array([(.46, 1.22), (.52, .50), (.49, .165), (.60, 0.)]); HIND = np.array([(-.58, 1.16), (-.70, .53), (-.645, .165), (-.53, 0.)]); LEGY = (.150, .155)
COAT, MANE = 1, 2


def horse():
    """вылеплена из округлых кусков; мастью красит браузер, здесь только где темнее"""
    b, d, hf, pale = '#ffffff', '#010101', '#3a322b', '#cfc4b8'; c, e = (lambda *a: ('c', *a)), (lambda *a: ('e', *a)); L = []
    L += [c((-.48, 0, 1.12), (.40, 0, 1.10), .275, .265, b), e((-.60, 0, 1.17), (.33, .265, .30), b), e((.50, 0, 1.08), (.27, .215, .31), b), e((-.05, 0, 1.00), (.52, .275, .265), b), c((.42, 0, 1.33), (.02, 0, 1.30), .085, .07, b)]
    L += [c((.56, 0, 1.20), (.98, 0, 1.64), .205, .118, b), c((.58, 0, 1.36), (.96, 0, 1.74), .085, .07, b), c((1.00, 0, 1.70), (1.33, 0, 1.40), .112, .072, b), e((1.09, 0, 1.57), (.13, .072, .115), b), e((1.345, 0, 1.385), (.075, .058, .068), pale)]
    for s in (-1, 1):
        L += [c((.965, s * .06, 1.79), (.985, s * .075, 1.92), .034, .012, b), e((1.12, s * .088, 1.655), (.026, .016, .024), '#0c0a09')]
        y = s * LEGY[0]; q = lambda i: (FORE[i][0], y, FORE[i][1]); L += [c((.48, s * .13, 1.02), (.515, y, .56), .115, .060, b), e(q(1), (.060, .054, .066), b), c(q(1), q(2), .047, .037, b), e(q(2), (.048, .044, .050), b), c(q(2), (.545, y, .085), .040, .043, b), c((.548, y, .075), (.560, y, .030), .050, .062, hf)]
        y = s * LEGY[1]; q = lambda i: (HIND[i][0], y, HIND[i][1]); L += [e((-.56, s * .13, 1.00), (.21, .13, .27), b), c((-.52, s * .15, .86), (-.685, y, .56), .115, .058, b), e(q(1), (.062, .050, .070), b), c(q(1), q(2), .048, .039, b), e(q(2), (.050, .045, .052), b), c(q(2), (-.590, y, .085), .041, .043, b), c((-.586, y, .075), (-.574, y, .030), .050, .062, hf)]
    for t in np.linspace(0, 1, 8): x, z = .57 + .39 * t, 1.43 + .37 * t; L.append(c((x, .02, z), (x - .02, .195 - .075 * t, z - .23 + .07 * t), .046, .026, d))      # грива на одну сторону
    L += [c((1.00, 0, 1.80), (1.11, 0, 1.67), .040, .020, d), c((-.88, 0, 1.30), (-1.03, 0, 1.12), .045, .065, d), c((-1.03, 0, 1.12), (-1.07, 0, .78), .068, .062, d), c((-1.07, 0, .78), (-1.06, 0, .42), .062, .018, d)]
    v, f, col = lib.sdf(L, .021, .034, .08); return v, f, col


def leg_weights(v):
    """какая точка за какой ногой и насколько её тянет каждый сустав"""
    J = np.zeros((len(v), 4)); x, y, z = v.T
    for i, (rest, side) in enumerate(((FORE, 1), (FORE, -1), (HIND, 1), (HIND, -1))):
        kx = np.interp(z, rest[::-1, 1], rest[::-1, 0]); in_ = (y * side > .012) & (z < 1.12) & (np.abs(x - kx) < np.interp(z, [0, .6, .8, 1.12], [.16, .17, .24, .34]))
        w1 = 1 - sm(.70, 1.12, z); w2 = 1 - sm(rest[1][1] - .055, rest[1][1] + .055, z); w3 = 1 - sm(rest[2][1] - .035, rest[2][1] + .045, z); inner = sm(.0, .06, y * side); w1 = np.where(z > .72, w1 * inner, w1); J[in_] = np.c_[np.full(len(v), i + 1), w1, w2, w3][in_]
    free = J[:, 0] == 0; neck = free & (x > .48); J[neck, 0] = 5; J[neck, 1] = sm(.50, .95, x + (z - 1.3) * .5)[neck]; tail = free & (x < -.84) & (z < 1.36); J[tail, 0] = 6; J[tail, 1] = sm(1.30, .50, z)[tail]; return J


def gait(kind):
    """один шаг: углы трёх сгибов у четырёх ног, качание корпуса, шея, хвост. Углы ищем от копыта: оно идёт назад ровно со скоростью лошади. kind: 0 шаг, 1 рысь, 2 галоп"""
    trot = kind > 0; stride, duty, lift, drop = ((1.36, .61, .085, .042), (2.40, .38, .20, .050), (3.50, .27, .27, .055))[kind]; start = ((.25, .75, 0, .5), (0, .5, .5, 0), (.44, .56, .86, 0))[kind]; T = np.zeros((FRAMES, 5, 4)); slip = 0
    ang = lambda a, b: math.atan2(b[0] - a[0], a[1] - b[1])      # от вертикали, вперёд плюс
    for f in range(FRAMES):
        t = f / FRAMES; bob = (.028 if trot else .010) * math.cos(TAU * 2 * (t + (.12 if trot else .06))) - drop; T[f, 4] = (bob, (.03 if trot else .085) * math.sin(TAU * (2 * t + .1)), .12 * math.sin(TAU * t), (.0 if trot else .012) * math.sin(TAU * 2 * t))
        if kind == 2: bob = .048 * math.cos(TAU * (t - .22)) - drop; T[f, 4] = (bob, .11 * math.sin(TAU * (t - .10)), .16 * math.sin(TAU * (t + .1)), .052 * math.sin(TAU * (t - .30)))      # один взмах на скачок, корпус качается с носа на круп
        for i, rest in enumerate((FORE, FORE, HIND, HIND)):
            q = (t + start[i]) % 1; fore = i < 2; reach = stride * duty / 2; mid = rest[3][0] + (.02 if fore else -.02)
            if q < duty: k = q / duty; toe = np.array([mid + reach - 2 * reach * k, 0.]); tilt = -.62 * sm(.62, 1.0, k) if not trot else -.75 * sm(.55, 1.0, k)
            else: k = (q - duty) / (1 - duty); e = k - math.sin(TAU * k) / TAU * .55; toe = np.array([mid - reach + 2 * reach * e, lift * math.sin(math.pi * min(1, k * 1.06)) ** 1.2 if k < .94 else lift * .04 * (1 - k) / .06]); tilt = np.interp(k, [0, .30, .62, .9, 1], [-.62 if not trot else -.75, -1.25 if fore else -1.0, -.55, .10, 0.])
            # носок на месте, пятка поднимается: путовый сустав уходит вверх и вперёд
            back = rest[2] - rest[3]; c, s = math.cos(-tilt), math.sin(-tilt); fet = toe + np.array([back[0] * c + back[1] * s, -back[0] * s + back[1] * c]); top = rest[0] + (0, bob); l1, l2 = np.linalg.norm(rest[1] - rest[0]), np.linalg.norm(rest[2] - rest[1]); D = fet - top; d = np.linalg.norm(D); slip = max(slip, d - (l1 + l2) * .9995 if q < duty else 0); d = min(d, (l1 + l2) * .9995); base = math.atan2(D[0], -D[1])
            bend = math.acos(np.clip((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)); a1 = base + (bend if fore else -bend); knee = top + l1 * np.array([math.sin(a1), -math.cos(a1)]); end = top + d * np.array([math.sin(base), -math.cos(base)]); a2 = ang(knee, end); r1, r2 = ang(rest[0], rest[1]), ang(rest[1], rest[2]); t1 = a1 - r1; t2 = a2 - r2 - t1; T[f, i] = (t1, t2, -tilt - t1 - t2, 0)
    print(('шаг', 'рысь', 'галоп')[kind], f'копыто проскальзывает не больше {slip * 100:.1f} см'); return T, stride


# ---------------------------------------------------------------- телега, бричка, сбруя, поклажа
class Kit(lib.MB):
    """сетка, которая помнит, что делать с каждой точкой и какая у неё краска (своя, цвет дуги)"""
    def __init__(s): super().__init__(); s.J = []; s.now = (0, 0, 0, 0); s.dye = 0; s.D = []
    def add(s, V, *a, **k): super().add(V, *a, **k); s.J.append(np.tile(s.now, (len(V), 1)).astype(float)); s.D.append(np.full(len(V), float(s.dye)))


def bar(k, a, b, r, col, n=6, r1=None): k.cyl(a, b, r, r1, n, P, col=col)
def plank(k, x0, x1, y0, y1, z0, z1, col): k.box(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), (x1 - x0, y1 - y0, z1 - z0), P, col=col)


def wheel(k, x, y, r, col='#7b6852', tyre='#5a534c', spokes=10, hub='#6b5843', w=.055):
    """обод, шина, спицы, ступица. Ось поперёк"""
    k.now = (7, WHEEL(x), round(r * 250), 0); a = np.linspace(0, TAU, 25); ring = lambda q, yy: np.stack([x + q * np.cos(a), np.full(25, y + yy), r + q * np.sin(a)], 1)
    for q0, q1, c, ww in ((r, r - .014, tyre, w * .5), (r - .014, r - .075, col, w * .46)):
        S = [ring(q0, -ww), ring(q0, ww), ring(q1, ww), ring(q1, -ww), ring(q0, -ww)]
        for u, v in zip(S[:-1], S[1:]): k.grid(np.stack([u, v], 1), P, col=c, smooth=False)
    for i in range(spokes): g = TAU * (i + .5) / spokes; bar(k, (x + .05 * math.cos(g), y, r + .05 * math.sin(g)), (x + (r - .06) * math.cos(g), y, r + (r - .06) * math.sin(g)), .019, col, 5, .016)
    bar(k, (x, y - .11, r), (x, y + .11, r), .062, hub, 9); s = math.copysign(1, y); bar(k, (x, y + s * .10, r), (x, y + s * .15, r), .030, '#3d3833', 6); k.now = (0, 0, 0, 0)


def telega(skip=()):
    """skip: какие колёса сняты, номера 0-3"""
    k = Kit(); g = np.random.default_rng(2); W = lambda: WOODS[g.integers(4)]; xf, xr, rf, rr = .86, -.80, .40, .46
    for x, r in ((xf, rf), (xr, rr)):
        for s in (-1, 1):
            if (x == xr) * 2 + (s > 0) not in skip: wheel(k, x, s * .74, r)
        bar(k, (x, -.74, r), (x, .74, r), .045, W(), 6); plank(k, x - .07, x + .07, -.52, .52, r + .03, .67, W())
    for s in (-1, 1): plank(k, -1.42, 1.34, s * .40 - .035, s * .40 + .035, .66, .73, W())
    for y in np.linspace(-.42, .42, 6): plank(k, -1.36 + g.uniform(-.04, .04), 1.28 + g.uniform(-.03, .05), y - .078, y + .078, .73, .755, W())
    for s in (-1, 1):      # борта решёткой, кверху шире
        lean = lambda z: s * (.49 + (z - .74) * .42)
        for z in (.90, 1.14): bar(k, (-1.46, lean(z), z + .02), (1.36, lean(z), z), .026, W())
        for x in np.linspace(-1.30, 1.24, 9): bar(k, (x, lean(.72), .72), (x, lean(1.17), 1.17), .017, W(), 5)
    for x in (-1.34, ): [bar(k, (x, y, .76), (x, y * 1.25, 1.12), .016, W(), 5) for y in np.linspace(-.42, .42, 5)]; bar(k, (x, -.62, 1.13), (x, .62, 1.13), .024, W())
    return k


def brichka():
    k = Kit(); body, line, wh, lea = '#2f4a3a', '#8f7a3c', '#9a7a34', '#2b2624'
    for x, r in ((.94, .42), (-.76, .54)):
        for s in (-1, 1): wheel(k, x, s * .70, r, wh, '#4b4641', 12, '#6d5526', .045)
        bar(k, (x, -.70, r), (x, .70, r), .035, '#4b4641', 6)
        for s in (-1, 1): a = np.linspace(-1, 1, 7); k.tube(np.stack([x + .34 * a, 0 * a + s * .42, r + .07 + .10 * a * a], 1), .020, 5, P, col='#4b4641')      # рессоры
    # кузов: профиль сбоку, выдавленный поперёк, с бортами
    side = [(-1.10, .74), (-1.02, 1.22), (-.52, 1.16), (-.34, .84), (.34, .82), (.50, .94), (.96, .98), (.96, .74), (.52, .62), (-.40, .60)]
    for s in (-1, 1): k.poly(side, .035, P, col=body, M=place(0, s * .46)); k.tube([(x, s * .482, z) for x, z in side[:7]], .014, 5, P, col=line)
    plank(k, -.42, .55, -.45, .45, .60, .64, '#4a4038'); k.poly([(-1.10, .74), (-1.02, 1.22), (-.98, 1.22), (-1.04, .66), (-.42, .60), (-.42, .66)], .90, P, col=body)
    k.box((-.70, 0, .90), (.50, .88, .12), P, col='#6e3a2c'); k.box((-.98, 0, 1.12), (.14, .88, .44), P, col='#6e3a2c', rot=(0, -.16, 0))      # сиденье и спинка
    k.box((.76, 0, 1.08), (.40, .84, .10), P, col='#4a4038'); plank(k, .58, .94, -.40, .40, .72, 1.03, body); k.box((1.18, 0, .72), (.50, .80, .035), P, col='#4a4038'); k.box((1.44, 0, .86), (.04, .86, .32), P, col=lea, rot=(0, .30, 0))      # козлы, подножка, щиток от грязи
    a = np.linspace(-.35, 1.45, 9)      # верх откинут назад гармошкой
    for j, (r0, dx) in enumerate(((.40, -1.10), (.46, -1.16), (.42, -1.24))):
        U = np.stack([np.stack([np.full(9, dx) - r0 * .5 * np.cos(a * .9), np.full(9, y), 1.16 + .20 * np.sin(a) + .02 * j], 1) for y in np.linspace(-.47, .47, 4)], 1); k.grid(U, P, col=lea, smooth=True)
    for s in (-1, 1): k.box((.98, s * .55, 1.08), (.09, .09, .16), P, col='#b9a04c'); bar(k, (.98, s * .46, 1.02), (.98, s * .55, 1.02), .012, '#4b4641', 5)
    return k


LOW = .34      # на сколько настил саней ниже телеги


def sani():
    """розвальни: полозья с загнутым носом, копылья, низкий настил, сзади в стороны расходятся отводы"""
    k = Kit(); g = np.random.default_rng(12); W = lambda: WOODS[g.integers(4)]
    for s in (-1, 1):
        k.tube([(-1.55, s * .44, .075), (-.6, s * .44, .06), (.8, s * .44, .06), (1.22, s * .43, .10), (1.52, s * .42, .28), (1.60, s * .41, .52), (1.52, s * .40, .70)], [.042, .046, .046, .044, .040, .036, .030], 7, P, col=WOODS[1])
        for x in (-1.25, -.62, 0, .62, 1.12): bar(k, (x, s * .44, .08), (x, s * .42, .37), .028, W(), 6)
        k.tube([(-1.45, s * .42, .36), (1.0, s * .42, .36), (1.54, s * .40, .66)], .030, 6, P, col=W())
        k.tube([(1.50, s * .38, .50), (.6, s * .56, .56), (-.6, s * .82, .62), (-1.62, s * 1.02, .68)], [.026, .030, .030, .024], 6, P, col=W())      # отвод
        for x, y in ((.55, .57), (-.45, .79), (-1.35, .97)): bar(k, (x, s * .42, .37), (x - .06, s * y, .57 + .1 * (.6 - x) / 2), .018, W(), 5)
    for x in (-1.25, -.62, 0, .62, 1.12): plank(k, x - .04, x + .04, -.47, .47, .33, .38, W())
    for y in np.linspace(-.40, .40, 6): plank(k, -1.50 + g.uniform(-.05, .05), 1.22 + g.uniform(-.04, .06), y - .072, y + .072, .385, .412, W())
    bar(k, (1.53, -.44, .66), (1.53, .44, .66), .030, W()); k.tube([(-1.60, -.98, .67), (-1.66, 0, .74), (-1.60, .98, .67)], .020, 5, P, col='#8a7355'); return k


def drova():
    """дрова на санях: берёзовые и дубовые поленья вдоль, стянуты верёвкой"""
    k = Kit(); g = np.random.default_rng(14); bark = ('#d8d2c4', '#c9c2b2', '#7a6857', '#6b5a4b')
    for j, (z, half, n) in enumerate(((.86, .44, 6), (1.03, .40, 5), (1.20, .33, 4), (1.36, .22, 3), (1.50, .10, 2))):
        for i in range(n):
            for x0, x1 in ((-1.42, -.22), (-.14, 1.02)):
                y = -half + 2 * half * i / max(1, n - 1) + g.normal(0, .012); r = g.uniform(.072, .092); d = g.normal(0, .02); a, b = np.array([x0 + g.uniform(-.05, .05), y, z]), np.array([x1 + g.uniform(-.05, .05), y + d, z + g.normal(0, .012)]); bar(k, a, b, r, bark[g.integers(4)], 8); u = nrm(b - a)
                for c, q in ((a, -u), (b, u)): bar(k, c, c + q * .006, r * .90, '#c9a878', 8)
    for x in (-.85, .45): k.tube([(x, -.52, .76), (x, -.46, 1.02), (x, -.18, 1.58), (x, .18, 1.60), (x, .47, 1.02), (x, .52, .76)], .016, 5, P, col='#8a7355')
    return k


def straw():
    """охапка соломы на санях, на ней везут тех, кто не идёт"""
    k = Kit(); g = np.random.default_rng(15); col = ('#b8a878', '#a4946a', '#c6b88c', '#968658'); n = 420; p = np.c_[g.uniform(-1.45, 1.05, n), g.uniform(-.50, .50, n), .42 + g.uniform(0, .24, n)]
    k.grid(np.array([[(x, y, .40 + .20 * math.cos(math.pi * y / 1.12) * math.cos(math.pi * (x + .2) / 2.9) ** .5) for y in np.linspace(-.50, .50, 7)] for x in np.linspace(-1.5, 1.1, 9)]), P, col=lin(col[1]), smooth=True)
    tufts(k, list(p), [nrm(np.array([g.normal(), g.normal(), g.uniform(-.1, .35)])) for _ in range(n)], [np.array([0, 0, 1.])] * n, .34, .036, col, g); return k


def lower(k, dz=LOW):
    """та же поклажа на санях: ниже"""
    k.V = [np.asarray(v, float) - (0, 0, dz) for v in k.V]; return k


def harness(rein=(1.42, 1.12), shaft=(1.02, .56)):
    """оглобли, дуга, хомут, седёлка, вожжи. Ноль как у воза, лошадь на HORSE впереди"""
    k = Kit(); h = HORSE; le, lt = '#4a3426', '#6b4c33'
    for s in (-1, 1): k.tube([(shaft[0], s * .46, shaft[1]), (2.1, s * .46, .80), (h + .74, s * .40, 1.04)], [.034, .031, .026], 6, P, col=WOODS[1])
    # дуга гнутая из ствола: толщина и изгиб чуть гуляют, вместо накладок обмотка потемневшей соломой
    bend = lambda a: np.stack([h + .72 + .008 * np.sin(2.3 * a + 1), np.cos(a) * .42 * (1 + .012 * np.sin(5 * a)), 1.02 + np.sin(a) ** .82 * 1.10 * (1 + .008 * np.sin(4 * a + 2))], 1); thick = lambda a: .030 + .012 * np.sin(a) + .0022 * np.sin(9 * a + .7)
    a = np.linspace(0, math.pi, 23); k.dye = 1; k.tube(bend(a), list(thick(a)), 9, P, col='#ffffff'); k.dye = 0
    for t, w, c in ((.62, .075, '#a08450'), (1.55, .10, '#ab8e58'), (2.50, .07, '#967a48')): b = np.linspace(t - w, t + w, 7); k.tube(bend(b), list(thick(b) + np.array([.001, .0075, .006, .009, .0065, .008, .001])), 9, P, col=c)
    a = np.linspace(0, TAU, 17); k.tube(np.stack([h + .66 - .10 * np.cos(a), .255 * np.sin(a), 1.22 + .345 * np.cos(a)], 1), .055, 7, P, col=lt); k.tube(np.stack([h + .72 - .10 * np.cos(a), .275 * np.sin(a), 1.23 + .37 * np.cos(a)], 1), .024, 6, P, col='#8a7355')
    k.box((h + .08, 0, 1.40), (.26, .26, .07), P, col=le); k.tube(np.stack([h + .08 + 0 * a, .287 * np.sin(a), 1.10 + .300 * np.cos(a)], 1), .017, 5, P, col=le)
    a = np.linspace(-1.25, 1.25, 11)      # шлея вокруг крупа
    k.tube(np.stack([h - .50 - .44 * np.cos(a * 1.25), .285 * np.sin(a * 1.25), 1.10 + .03 * np.cos(a)], 1), .015, 5, P, col=le)
    for s in (-1, 1):
        k.tube([(h - .36, s * .285, 1.11), (h + .10, s * .30, 1.13), (h + .60, s * .27, 1.16)], .014, 5, P, col=le)
        q = [(h + 1.27, s * .080, 1.42), (h + .70, s * .33, 1.46), (h + .05, s * .30, 1.36), (h - .85, s * .25, 1.30), (rein[0], s * .10, rein[1])]
        for i in range(4): k.now = (0, 0, 0, 0); k.cyl(q[i], q[i + 1], .009, .009, 4, P, col=le, cap=False); k.J[-1][np.abs(np.concatenate(k.V[-1:])[:, 0] - (h + 1.27)) < .05] = (5, 1, 0, 0)
    # уздечка едет вместе с головой
    k.now = (5, 1, 0, 0); q = np.linspace(0, TAU, 11)
    for c, ax, r in (((h + 1.215, 0, 1.505), (.33, -.30), .105), ((h + 1.035, 0, 1.675), (.33, -.30), .128)): n = nrm(np.array([ax[0], 0, ax[1]])); u = np.array([-n[2], 0, n[0]]); k.tube([np.array(c) + u * r * math.cos(t) + np.array([0, r * .86, 0]) * math.sin(t) for t in q], .011, 5, P, col=le)
    for s in (-1, 1): bar(k, (h + 1.215, s * .092, 1.50), (h + 1.03, s * .112, 1.68), .010, le, 4)
    k.now = (0, 0, 0, 0); return k


def bells():
    k = Kit(); h = HORSE
    k.lathe([(.01, 2.05), (.022, 2.04), (.035, 1.99), (.058, 1.93), (.054, 1.925)], 9, P, col='#c79a45', M=place(h + .72, 0)); g = np.linspace(-.9, .9, 9)
    for t in g: k.lathe([(.004, -.024), (.024, -.010), (.024, .010), (.004, .024)], 6, P, col='#c79a45', M=place(h + .80, .27 * math.sin(t), 1.02 + .20 * (1 - math.cos(t))))
    return k


def tufts(k, p, x, n, L, w, cols, g):
    """торчащие стебли: узкие листки в две грани"""
    for q, a, nn in zip(p, x, n): a = nrm(a); s = nrm(np.cross(a, nn)) * w; l = L * g.uniform(.7, 1.25); c = np.array(lin(cols[g.integers(len(cols))])) * g.uniform(.85, 1.15); k.add([q - s, q + s, q + a * l + s * .5, q + a * l - s * .5], [[0, 1, 2, 3]], P, col=c, smooth=False)


def sheaves():
    """снопы ржи: лежат рядами поперёк и вдоль, колосьями внутрь, сверху прижаты жердью"""
    k = Kit(); g = np.random.default_rng(8); col = ('#c9a055', '#bd9248', '#d6b068', '#b38a4a'); layers = [(.92, .52, 5), (1.20, .60, 5), (1.47, .50, 5), (1.70, .28, 4)]
    for j, (z, half, n) in enumerate(layers):
        for i in range(n):
            for s in (-1, 1):
                x = -1.36 + (i + .5) * (2.02 - .10 * j) / n + .05 * j + g.normal(0, .025); c = np.array([x, s * half * .62, z + g.normal(0, .02)]); d = nrm(np.array([g.normal(0, .12), s, -.10 + g.normal(0, .05)])); u = nrm(np.cross(d, [1, 0, 0])); w = np.cross(d, u); L = half * .62 + .32; a = np.linspace(0, TAU, 10)
                prof = [(-.96, .01), (-.95, .08), (-.80, .15), (-.35, .150), (.05, .118), (.55, .165), (.92, .185), (.98, .13), (1.0, .02)]; R = np.stack([[c + d * t * L * .95 + (u * math.cos(q) + w * math.sin(q)) * r * (1 + .10 * math.sin(q * 5 + i + j)) for q in a] for t, r in prof]); k.grid(R, P, col=lin(col[g.integers(4)]), smooth=True)
                k.tube([c + d * .05 * L + (u * math.cos(q) + w * math.sin(q)) * .125 for q in a[::1]], .016, 4, P, col='#8f6d35')
                m = 12; q = g.uniform(0, TAU, m); t = g.uniform(.5, 1.0, m); rad = [u * math.cos(b) + w * math.sin(b) for b in q]; tufts(k, [c + d * a_ * L + r_ * .16 for a_, r_ in zip(t, rad)], [d + r_ * .28 for r_ in rad], rad, .22, .020, col, g)
    bar(k, (-1.75, .05, 1.90), (.86, -.04, 1.86), .035, WOODS[0], 7); k.tube([(-1.70, .05, 1.88), (-1.55, .02, 1.30), (-1.40, 0, .80)], .012, 4, P, col='#8a7355'); return k


def sacks():
    k = Kit(); g = np.random.default_rng(4); col = ('#b8ab92', '#a89a80', '#c4b89f', '#9d8f78'); put = [(-1.02, -.27, 0), (-1.02, .27, 0), (-.42, -.26, 0), (-.42, .28, 0), (.18, -.27, 0), (.18, .26, 0), (-.74, .02, 1), (-.12, -.04, 1), (-.42, .0, 2)]
    for i, (x, y, l) in enumerate(put):
        # мешок осел под своим весом: снизу плоский, бока в складках от завязки
        a = np.linspace(0, TAU, 21); rz = g.normal(0, .16) + (0 if l < 2 else 1.3); M = place(x, y, .90 + l * .27, rz); f = g.uniform(0, 6, 4); S = np.array([(-.462, .001, .001), (-.455, .05, .035), (-.43, .150, .100), (-.36, .205, .138), (-.22, .246, .156), (-.08, .256, .163), (.06, .254, .165), (.18, .236, .152), (.27, .185, .122), (.33, .110, .082), (.375, .052, .050), (.41, .060, .056), (.455, .092, .074), (.47, .060, .045), (.465, .001, .001)])
        R = np.stack([[(t + .012 * math.sin(2 * q + f[3]), ry * math.cos(q) * (1 + .05 * math.sin(3 * q + f[0] + t * 5) + .10 * sm(.10, .38, t) * math.sin(7 * q + f[1])), max(-.135, rz_ * math.sin(q) * (1 + .06 * math.sin(2 * q + f[1]) + .10 * sm(.10, .38, t) * math.sin(6 * q + f[2]))) - .02 * abs(t)) for q in a] for t, ry, rz_ in S]); T, Q = np.meshgrid(S[:, 0], a, indexing='ij'); tone = 1 - .20 * sm(.0, -1., np.sin(Q)) - .16 * sm(.14, .36, T) * (.5 - .5 * np.sin(7 * Q + f[1])) - .13 * np.exp(-(np.abs(np.cos(Q)) - 1) ** 2 / .0016) + .07 * np.sin(4 * T * 6 + 2 * Q + f[0])      # низ в тени, складки у завязки, шов сбоку
        k.grid(R, P, col=(tone[..., None] * lin(col[g.integers(4)])).reshape(-1, 3), smooth=True, M=M); k.tube([(.382 + .006 * math.sin(2 * q), .056 * math.cos(q), .054 * math.sin(q)) for q in a[::2]], .012, 5, P, col='#6a5a42', M=M)
    return k


def hay():
    """копна сена, шире самой телеги"""
    k = Kit(); g = np.random.default_rng(6); col = ('#a59a55', '#8f8b48', '#b7a766', '#9a8c4c'); th = np.linspace(0, TAU, 25); ph = np.linspace(-.62, math.pi / 2, 10); f = g.uniform(0, 6, 4)
    def at(t, p): r = 1 + .055 * math.sin(3 * t + f[0]) + .05 * math.sin(5 * t + 4 * p + f[1]) + .04 * math.sin(7 * p + 2 * t + f[2]); ex = lambda v, q: math.copysign(abs(v) ** q, v); return np.array([-.42 + 1.28 * r * ex(math.cos(t), .62) * math.cos(p) ** .42, .92 * r * ex(math.sin(t), .7) * math.cos(p) ** .5, 1.28 + .84 * r * (math.sin(p) if p > 0 else math.sin(p))])
    k.grid(np.stack([[at(t, p) for t in th] for p in ph]), P, col=lin(col[1]) * 1.0, smooth=True); n = 520; T, F_ = g.uniform(0, TAU, n), np.arcsin(g.uniform(-.55, .99, n)); p = [at(t, q) for t, q in zip(T, F_)]; out = [nrm(q - np.array([-.42, 0, 1.2])) for q in p]; tufts(k, p, [nrm(np.cross(o, g.normal(0, 1, 3)) + o * .22 - [0, 0, .7]) for o in out], out, .30, .040, col, g)
    bar(k, (-1.85, .05, 2.17), (.90, 0, 2.13), .035, WOODS[2], 7); return k


def basket():
    """пустой воз домой: охапка соломы, короб и кадушка"""
    k = Kit(); g = np.random.default_rng(9); M = place(-.80, .10, .76, .2); k.lathe([(.27, 0), (.33, .34), (.35, .36), (.32, .34), (.25, .05)], 14, P, col='#a88c5c', M=M, sx=1.25); k.lathe([(.20, 0), (.24, .42), (.22, .42), (.18, .04)], 12, P, col='#8a765a', M=place(-.12, -.20, .76))
    for z in (.10, .32): k.lathe([(.215 + z * .06, z), (.225 + z * .06, z + .035)], 12, P, col='#5a4a38', M=place(-.12, -.20, .76))
    n = 150; p = np.c_[g.uniform(-1.2, .5, n), g.uniform(-.40, .40, n), np.full(n, .775)]; tufts(k, p, np.c_[g.normal(0, 1, n), g.normal(0, 1, n), g.uniform(.05, .35, n)], np.tile([0, 0, 1.], (n, 1)), .24, .017, ('#c9ab62', '#b8964c', '#d8bf7e'), g); return k


# ---------------------------------------------------------------- карета наследника, 1837 год. Проезжает один раз (src/proezd.js), четвёркой, вскачь
def orb(k, c, r, col, n=(7, 11)): u, w = np.linspace(-math.pi / 2, math.pi / 2, n[0]), np.linspace(0, TAU, n[1]); k.grid(np.array([[(c[0] + r[0] * math.cos(a) * math.cos(b), c[1] + r[1] * math.cos(a) * math.sin(b), c[2] + r[2] * math.sin(a)) for b in w] for a in u]), P, col=col, smooth=True)


def loft(k, rows, col, n=13): a = np.linspace(0, TAU, n); k.grid(np.array([[(x + rx * math.cos(q), y + ry * math.sin(q), z) for q in a] for x, y, z, rx, ry in rows]), P, col=col, smooth=True)


def kareta():
    """дорожная карета: выгнутый кузов на ремнях, козлы под сукном, кучер в кафтане, сзади сундук. Места лошадей: x 3.75 и 6.45, y ±.56"""
    k = Kit(); g, d, c, iron = '#c9a04a', '#24463f', '#6e2a2a', '#3a3230'
    for x, r in ((-1.45, .78), (1.55, .54)):
        for s in (-1, 1): wheel(k, x, s * .84, r, '#8c2f28', '#4b4641', 14 if r > .6 else 12, '#c9a04a', .060)
        bar(k, (x, -.84, r), (x, .84, r), .050, iron, 7)
    for s in (-1, 1):
        k.tube([(-1.75, s * .36, 1.30), (-1.55, s * .36, .88), (-.6, s * .34, .60), (.8, s * .34, .62), (1.55, s * .30, .72), (1.75, s * .28, 1.02)], .045, 7, P, col=c)
        k.tube([(-1.75, s * .36, 1.30), (-1.2, s * .40, 1.02), (-.75, s * .42, .98)], .022, 5, P, col=iron); k.tube([(1.70, s * .28, 1.04), (1.1, s * .40, .98), (.75, s * .42, .98)], .022, 5, P, col=iron)
    # кузов лодочкой: низ узкий, над поясом стенки прямые; по углам скруглён
    Z = [.86, .92, 1.04, 1.30, 1.55, 1.64, 1.66, 2.36, 2.42]; X0 = [-.46, -.62, -.82, -.98, -1.02, -1.02, -1.02, -.98, -.98]; X1 = [.46, .60, .78, .90, .94, .94, .94, .90, .90]; Y = [.36, .47, .58, .67, .70, .70, .70, .67, .67]
    def ring(z, x0, x1, y, m=.10): cx, cy = (x0 + x1) / 2, 0; hx = (x1 - x0) / 2; q = []; [q.extend([(cx + sx * (hx - m) + m * math.cos(a), sy * (y - m) + m * math.sin(a), z) for a in np.linspace(a0, a0 + math.pi / 2, 4)]) for sx, sy, a0 in ((1, 1, 0), (-1, 1, math.pi / 2), (-1, -1, math.pi), (1, -1, 1.5 * math.pi))]; return q + q[:1]
    O = np.array([ring(*q) for q in zip(Z, X0, X1, Y)]); k.grid(O[:6], P, col=d, smooth=True, flip=True); k.grid(O[5:], P, col='#1d3933', smooth=True, flip=True); k.grid(np.array([[(0, 0, .86)] * O.shape[1], O[0]]), P, col=c, smooth=False)
    k.grid(np.array([ring(z, -1.02 * f - .04, .94 * f + .04, .72 * f + .02, .12) for z, f in ((2.40, 1), (2.46, 1.01), (2.52, .97), (2.60, .80), (2.65, .48), (2.665, .02))]), P, col='#2b2426', smooth=True, flip=True)
    line = lambda z, x0, x1, y, r=.024: k.tube(ring(z, x0, x1, y), r, 6, P, col=g); line(1.62, -1.03, .95, .71); line(2.41, -1.00, .92, .69); line(.98, -.76, .72, .55, .018)
    for s in (-1, 1):
        for x in (-.96, .88): bar(k, (x, s * .68, 1.64), (x * .97, s * .66, 2.42), .026, g, 6); orb(k, (x, s * .66, 2.60), (.045, .045, .075), g, (6, 8))
        for x0, x1, t in ((-.86, -.42, '#7d2f2b'), (-.32, .30, '#18201f'), (.40, .80, '#7d2f2b')):      # окна: в двери тёмное стекло, по бокам шторки
            q = s * .708; k.add([(x0, q, 1.74), (x1, q, 1.74), (x1, q * .975, 2.30), (x0, q * .975, 2.30)], [[0, 1, 2, 3]], P, col=t, smooth=False); k.tube([(x0, q, 1.74), (x1, q, 1.74), (x1, q * .975, 2.30), (x0, q * .975, 2.30), (x0, q, 1.74)], .017, 5, P, col=g)
        for a, b in ((-.30, -.17), (.15, .28)): U = np.stack([[(x, s * (.716 - .012 * h + .012 * math.sin(30 * x)), 2.29 - .53 * h * (1 - .25 * abs(x) / .3)) for x in np.linspace(a, b, 7)] for h in np.linspace(0, 1, 4)]); k.grid(U, P, col='#a8443a', smooth=True)      # в окне двери собранная занавеска
        for x in (-.36, .34): k.tube([(x, s * .605, 1.0), (x, s * .69, 1.32), (x, s * .715, 1.62)], .014, 5, P, col=g)
        orb(k, (-.01, s * .69, 1.34), (.17, .03, .20), g); orb(k, (-.01, s * .712, 1.34), (.12, .03, .145), '#a83c30'); bar(k, (.98, s * .76, 1.92), (.98, s * .76, 2.20), .05, '#d8c07a', 8, .065); bar(k, (.98, s * .76, 2.20), (.98, s * .76, 2.27), .065, iron, 8, .01)
    # козлы под сукном с бахромой, подножка, сзади сундук на ремнях
    k.box((1.42, 0, 1.44), (.62, 1.02, .16), P, col=c, rot=(0, -.08, 0)); a = np.linspace(0, TAU, 25); k.grid(np.array([[(1.42 + .40 * math.cos(t), .62 * math.sin(t), z + .035 * math.sin(6 * t)) for t in a] for z in (1.50, 1.12)]), P, col='#7d2e2a', smooth=True); k.tube([(1.42 + .41 * math.cos(t), .635 * math.sin(t), 1.13 + .035 * math.sin(6 * t)) for t in a], .020, 5, P, col=g)
    k.box((1.92, 0, .92), (.42, .90, .05), P, col='#4a3a2e', rot=(0, -.5, 0)); k.box((-1.55, 0, 1.16), (.52, .84, .07), P, col='#4a3a2e'); k.box((-1.47, 0, 1.46), (.46, .80, .50), P, col='#5b4030')
    for y in (-.24, .24): k.tube([(-1.71, y, 1.20), (-1.715, y, 1.72), (-1.23, y, 1.725)], .018, 5, P, col='#2f2622')
    # кучер: широкий кафтан, кушак, шапка с тульёй; виден пару секунд и издали
    cloth, belt = '#2b3350', '#a83c30'; loft(k, [(1.36, 0, 1.50, .24, .30), (1.36, 0, 1.62, .22, .27), (1.36, 0, 1.80, .175, .225), (1.35, 0, 2.00, .18, .25), (1.35, 0, 2.10, .15, .22), (1.36, 0, 2.17, .07, .08)], cloth); loft(k, [(1.36, 0, 1.76, .186, .236), (1.36, 0, 1.83, .182, .232)], belt)
    for s in (-1, 1):
        k.tube([(1.40, s * .14, 1.56), (1.62, s * .16, 1.60), (1.78, s * .15, 1.50), (1.84, s * .14, 1.20), (1.88, s * .14, 1.02)], [.13, .125, .11, .085, .06], 8, P, col=cloth); orb(k, (1.94, s * .14, .97), (.12, .05, .05), '#1d1a1c')
        k.tube([(1.36, s * .22, 2.05), (1.46, s * .30, 1.84), (1.60, s * .26, 1.74), (1.80, s * .11, 1.78)], [.075, .07, .058, .042], 8, P, col=cloth); orb(k, (1.84, s * .09, 1.785), (.05, .04, .045), '#b98a6a', (5, 7))
        for y in (.05, .12): k.tube([(1.86, s * y, 1.78), (2.9, s * (y + .30), 1.58), (3.80, s * .56 + (.30 if y > .1 else -.30) * s, 1.44)], .009, 4, P, col=iron)
    orb(k, (1.38, 0, 2.29), (.095, .085, .115), '#b98a6a', (7, 9)); orb(k, (1.45, 0, 2.21), (.075, .075, .115), '#6a5138', (6, 8)); k.lathe([(.165, 2.355), (.17, 2.365), (.100, 2.375), (.092, 2.44), (.118, 2.52), (.112, 2.535), (.001, 2.54)], 12, P, col='#1d1a1c', M=place(1.37, 0))
    # дышло и вальки
    bar(k, (1.6, 0, .66), (7.0, 0, .98), .05, '#6b4a34', 7, .035)
    for x in (2.35, 5.05): bar(k, (x, -.62, .80), (x, .62, .80), .035, '#6b4a34', 6)
    return k


def team_harness():
    """упряжь одной лошади из четвёрки: хомут с золотой каймой, седёлка, шлея, постромки назад к вальку, уздечка с алым султаном"""
    k = Kit(); h = HORSE; le, red, g = '#3a2b22', '#8c2f28', '#c9a04a'; a = np.linspace(0, TAU, 19)
    k.tube(np.stack([h + .62 - .10 * np.cos(a), .262 * np.sin(a), 1.21 + .355 * np.cos(a)], 1), .050, 7, P, col=red); k.tube(np.stack([h + .67 - .10 * np.cos(a), .280 * np.sin(a), 1.22 + .375 * np.cos(a)], 1), .018, 5, P, col=g)
    k.box((h + .08, 0, 1.405), (.26, .28, .06), P, col=red); k.tube(np.stack([h + .08 + 0 * a, .290 * np.sin(a), 1.10 + .303 * np.cos(a)], 1), .020, 5, P, col=le); b = np.linspace(-1.25, 1.25, 11); k.tube(np.stack([h - .50 - .44 * np.cos(b * 1.25), .288 * np.sin(b * 1.25), 1.10 + .03 * np.cos(b)], 1), .017, 5, P, col=le)
    for s in (-1, 1):
        k.tube([(h + .60, s * .275, 1.14), (h - .36, s * .295, 1.09), (h - .85, s * .30, .98), (h - 1.38, s * .22, .82)], .016, 5, P, col=le); q = [(h + 1.27, s * .080, 1.42), (h + .70, s * .34, 1.46), (h + .05, s * .30, 1.40)]
        for i in range(2): k.cyl(q[i], q[i + 1], .009, .009, 4, P, col=le, cap=False); k.J[-1][np.abs(np.concatenate(k.V[-1:])[:, 0] - (h + 1.27)) < .05] = (5, 1, 0, 0)
    k.now = (5, 1, 0, 0); q = np.linspace(0, TAU, 11)
    for c, ax, r in (((h + 1.215, 0, 1.505), (.33, -.30), .105), ((h + 1.035, 0, 1.675), (.33, -.30), .128)): n = nrm(np.array([ax[0], 0, ax[1]])); u = np.array([-n[2], 0, n[0]]); k.tube([np.array(c) + u * r * math.cos(t) + np.array([0, r * .86, 0]) * math.sin(t) for t in q], .011, 5, P, col=le)
    for s in (-1, 1): bar(k, (h + 1.215, s * .092, 1.50), (h + 1.03, s * .112, 1.68), .010, le, 4); k.box((h + 1.13, s * .118, 1.665), (.085, .012, .085), P, col=le)
    k.lathe([(.012, 1.80), (.018, 1.86), (.050, 1.93), (.066, 2.03), (.050, 2.14), (.010, 2.22)], 9, P, col='#c2372b', M=place(h + 1.01, 0)); k.now = (0, 0, 0, 0); return k


# ---------------------------------------------------------------- упаковка
HORSE = 3.06; BENDS = [FORE, HIND]


def pack(pk, name, p, n, c, tri, J, dye, solid=None, errs=(0, .012, .035)):
    ao, _ = occlusion(p, n, *(solid or (p, tri)), 64); steps = [tri if not e else lighter(p, n, np.sqrt(np.clip(c, 0, 1)), tri, e) for e in errs]; u = np.unique(np.concatenate([t.ravel() for t in steps])); back = np.zeros(len(p), int); back[u] = np.arange(len(u)); half = float(np.abs(p).max())
    pk.add(name + '.p', np.c_[np.round(to_three(p[u] / half) * 32767), u8(ao[u]) * 128.].astype('<i2'), 4, True); pk.add(name + '.n', np.c_[s8(to_three(n[u])), np.round(dye[u]).astype(np.int8)], 4); pk.add(name + '.c', np.c_[u8(srgb8(c[u])), np.full(len(u), 255, np.uint8)], 4, True); pk.add(name + '.j', np.round(J[u]).astype(np.uint8), 4); pk.add(name + '.i', np.concatenate([back[t] for t in steps]).astype('<u2').ravel(), 1)
    print(f'  {name:9s} точек {len(u):6d}, треугольников {[len(t) for t in steps]}'); return dict(half=round(half, 5), n=[len(t) for t in steps], top=round(float(p[:, 2].max()), 2))


def main():
    pk = Pack(); kinds = {}; lib.R = A.R = np.random.default_rng(1)
    v, f, col = horse(); J = leg_weights(v); dark = col.max(1) < .001; coat = col.min(1) > .9; v = v.astype(float)
    n = np.zeros_like(v); q = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    for i in range(3): np.add.at(n, f[:, i], q)
    n = nrm(n); n = -n if (n * (v - [-.05, 0, 1.0])).sum(1).mean() < 0 else n; c = np.where(coat[:, None] | dark[:, None], 1., col); low = 1 - .55 * (1 - sm(.18, .75, v[:, 2])); c[coat] *= low[coat][:, None]; c[coat & (v[:, 2] < .92) & (v[:, 2] > .70) & (np.abs(v[:, 0]) < .4)] *= 1.12
    J[:, 1:] = np.round(np.clip(J[:, 1:], 0, 1) * 255); kinds['loshad'] = pack(pk, 'loshad', v, n, np.clip(c, 0, 1), f, J, np.where(coat, COAT, np.where(dark, MANE, 0)), errs=(.0035, .012, .034))
    for name, k in dict(telega=telega(), brichka=brichka(), sbruya=harness(), sbruya2=harness((1.02, 1.55), (1.10, .62)), bubency=bells(), snopy=sheaves(), meshki=sacks(), seno=hay(), korob=basket(), sani=sani(), sbruya3=harness((1.30, .78), (1.32, .36)), drova_s=lower(drova()), seno_s=lower(hay()), meshki_s=lower(sacks()), korob_s=lower(basket()), soloma_s=straw(), kareta=kareta(), upryazh=team_harness()).items():
        J, D = np.concatenate(k.J), np.concatenate(k.D); J[:, 1] = np.where(J[:, 0] == 5, J[:, 1] * 255, J[:, 1]); k.A = [np.arange(a, a + len(b), dtype=float) for a, b in zip(np.r_[0, np.cumsum([len(b) for b in k.V])], k.V)]      # номер точки едет вместе с ней сквозь сборку
        m = arrays_kept(k); i = m['var'].astype(int); kinds[name] = pack(pk, name, m['p'], m['n'], m['col'], m['i'], J[i], D[i])
    walk, sw = gait(0); trot, st = gait(1); run, sr = gait(2); pk.add('gait', np.concatenate([walk, trot, run]).astype('<f4').ravel(), 4)
    pk.meta('obozy', dict(kinds=kinds, frames=FRAMES, stride=[sw, st, sr], horse=HORSE, bends=[[[round(float(a), 4) for a in q] for q in L] for L in BENDS], legy=list(LEGY))); pk.save('obozy.bin')


def arrays_kept(k):
    """как arrays, но без слияния точек с разными номерами: номер точки нужен, чтобы найти её сустав"""
    old = K.weld; K.weld = lambda m: m
    try: return arrays(k)
    finally: K.weld = old


if __name__ == '__main__': main()

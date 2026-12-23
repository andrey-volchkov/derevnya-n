"""Трое жителей 1898 года: Гриша Ломакин (21), Дарья (19), мальчишка (7). Фигуры лепятся кодом, сверху ложатся мазки: кожа, черты лица, волосы, складки, вышивка.
    python lyudi.py ПАПКА_ВЫХОДА      пишет lyudi.bin"""
import os, sys
import numpy as np
from concurrent.futures import ProcessPoolExecutor
from lepka import *

BONES = 'pelvis waist chest neck head armL foreL handL armR foreR handR thighL shinL footL thighR shinR footR skirtF skirtB skirtL skirtR prop1 prop2 prop3'.split(); B = {n: i for i, n in enumerate(BONES)}; NB = len(BONES)
CLOTH, SKIN, EYE, HAIR, METAL, WATER = range(6)
LODS = (1050, 380)      # треугольников на человека вдали и совсем вдали

WHO = {
    'grisha': dict(H=1.74, S=1.08, sh=.180, hip=.092, neck=.050, skin='#c58a66', face=dict(jaw=1.04, chin=0., cheek=.9, nose=1.08, lip=.95, brow=1.25, eye=1., open=.92), iris='#5d7480', hair='#6e4a2c', budget=dict(head=1300, hand=230)),
    'darya': dict(H=1.63, S=1.04, sh=.152, hip=.095, neck=.043, skin='#d39c78', face=dict(jaw=.90, chin=.004, cheek=1.05, nose=.88, lip=.98, brow=.55, eye=1.12, open=1.08), iris='#5b4630', hair='#3b271a', budget=dict(head=1300, hand=230)),
    'mal': dict(H=1.21, S=.95, gap=.168, sh=.112, hip=.062, neck=.036, skin='#d49b74', face=dict(jaw=.92, chin=.016, cheek=1.35, nose=.70, lip=.92, brow=.45, eye=1.22, open=1.16), iris='#6f8a96', hair='#d9b878', budget=dict(head=1200, hand=190)),
}


class Man:
    def __init__(s, name):
        w = WHO[name]; s.name = name; s.__dict__.update(w); H, S = s.H, s.S; s.rng = np.random.default_rng(len(name) * 7 + 3); s.hc = V(0, H - .125 * S, .012); nb = s.hc[1] - w.get('gap', .19) * S; s.nb = nb; A = V(.62, -.785, 0); A /= np.linalg.norm(A); s.arm = A
        J = dict(pelvis=(0, .545 * H, 0), waist=(0, .605 * H, 0), chest=(0, nb - .17 * H / 1.72, -.005), neck=(0, nb, -.022), head=(0, s.hc[1] - .085 * S, -.006), handless=(0, 0, 0)); sh = V(s.sh, nb - .028, -.015); el = sh + A * .166 * H; wr = el + A * .148 * H; hip = V(s.hip, .525 * H, 0); kn = V(s.hip + .006, .285 * H, .008); an = V(s.hip + .008, .048 * H, -.018)
        for k, l, f in (('L', 1, V(1, 1, 1)), ('R', -1, V(-1, 1, 1))): J.update({'arm' + k: sh * f, 'fore' + k: el * f, 'hand' + k: wr * f, 'thigh' + k: hip * f, 'shin' + k: kn * f, 'foot' + k: an * f})
        for k in ('skirtF', 'skirtB', 'skirtL', 'skirtR'): J[k] = J['waist']
        for k in ('prop1', 'prop2', 'prop3', 'handless'): J[k] = (0, 0, 0)
        s.J = {k: V(*v) for k, v in J.items()}; s.parts = []; s.D = []; s.belt = .615 * H
        # отрезки костей с толщиной: по ним считается, за какой костью идёт точка
        j = s.J; k = H / 1.72; s.seg = {'pelvis': (j['pelvis'], j['pelvis'] + V(0, .06, 0) * k, .10 * k), 'waist': (j['waist'], j['chest'] - V(0, .04, 0), .10 * k), 'chest': (j['chest'], V(0, nb - .03, -.01), .115 * k), 'neck': (j['neck'], j['head'], .045 * k), 'head': (s.hc - V(0, .05 * S, 0), s.hc + V(0, .05 * S, 0), .08 * S)}
        for q in 'LR': s.seg.update({'arm' + q: (j['arm' + q], j['fore' + q], .045 * k), 'fore' + q: (j['fore' + q], j['hand' + q], .04 * k), 'hand' + q: (j['hand' + q], j['hand' + q] + (j['hand' + q] - j['fore' + q]) * .4, .03 * k), 'thigh' + q: (j['thigh' + q], j['shin' + q], .06 * k), 'shin' + q: (j['shin' + q], j['foot' + q], .045 * k), 'foot' + q: (j['foot' + q], j['foot' + q] + V(0, -.04, .12) * k, .04 * k)})

    # ------------------------------------------------------------ за какой костью идёт точка
    def bind(s, p, names, skirt=None):
        W = np.zeros((len(p), NB), F4)
        for n in names:
            a, b, r = s.seg[n]; d, _ = seg(p, a, b); w = (np.maximum(d - r, 0) + .014) ** -5.
            if n[-1] in 'LR' and n[:4] in ('thig', 'shin', 'foot'): w = w * step(-.02, .02, p[:, 0] * (1 if n[-1] == 'L' else -1))
            W[:, B[n]] = w
        W /= np.maximum(W.sum(1, keepdims=True), 1e-9)
        if skirt:
            y0, y1, m = skirt; t = step(0, 1, (y0 - p[:, 1]) / (y0 - y1)) * m * (p[:, 1] < y0); a = np.arctan2(p[:, 0], p[:, 2]); c, q = np.cos(a), np.sin(a); K = np.zeros_like(W); K[:, B['skirtF']] = np.maximum(c, 0) ** 2; K[:, B['skirtB']] = np.maximum(-c, 0) ** 2; K[:, B['skirtL']] = np.maximum(q, 0) ** 2; K[:, B['skirtR']] = np.maximum(-q, 0) ** 2; K /= K.sum(1, keepdims=True); arm = W[:, [B[k] for k in ('armL', 'foreL', 'handL', 'armR', 'foreR', 'handR')]].sum(1); t = (t * (1 - np.minimum(arm * 2, 1)))[:, None]; W = W * (1 - t) + K * t
        return W

    # ------------------------------------------------------------ деталь: поле -> сетка с краской и костями
    def part(s, f, lo, hi, h, count, tone, bones, mat=CLOTH, skirt=None, tag='', wc=.02, wn=.012):
        v, t = grid(f, lo, hi, h); n = slope(f, v, h * .8); c = np.clip(tone(v, n), 0, 1); full = (v, n, t); t2 = fewer(v, n, c, t, count, wn, wc); t2, (v, n, c) = pack(t2, v, n, c); s.parts.append(dict(v=v, n=n, c=c, t=t2, W=s.bind(v, bones, skirt), m=mat, tag=tag)); full = dict(v=full[0], n=full[1], t=full[2], f=f, bones=bones, skirt=skirt); return full

    def solid(s, v, n, t, c, bone, mat=CLOTH, far=(0, 1, 2)): W = np.zeros((len(v), NB), F4); W[:, B[bone]] = 1; s.parts.append(dict(v=v.astype(F4), n=n.astype(F4), c=np.broadcast_to(np.asarray(c, F4), v.shape).copy(), t=np.asarray(t, np.uint32), W=W, m=mat, tag='prop', far=far))

    # ------------------------------------------------------------ мазки
    def dab(s, p, d, n, ln, wd, c, W, flag=0, ao=1.):
        m = len(p); 
        if not m: return
        f = lambda a: np.broadcast_to(np.asarray(a, F4).reshape(-1) if np.ndim(a) < 2 else a, (m,)).astype(F4); d = d - n * (d * n).sum(-1, keepdims=True); s.D.append(dict(p=p, d=unit(d), n=n, l=f(ln), w=f(wd), c=np.broadcast_to(np.asarray(c, F4), (m, 3)).copy(), W=W, g=np.full(m, flag), ao=f(ao)))

    def cover(s, body, gap, ln, wd, tone, flow, keep=None, flag=0, jit=.10, turnby=.25, lift=0., where=None):
        """покрыть поверхность мазками: gap шаг, ln и wd полдлины и полширины, tone краска, flow куда ведёт кисть"""
        r = s.rng; p, n = scatter(body['v'], body['n'], body['t'], gap, r, keep)
        if not len(p): return
        d = unit(flow(p, n)); d = d + np.cross(n, d) * (r.normal(0, turnby, len(p)))[:, None]; c = np.clip(tone(p, n), 0, 1) * (1 + r.normal(0, jit, (len(p), 1))) * (1 + r.normal(0, jit * .35, (len(p), 3))); k = .75 + .5 * r.random(len(p)); s.dab(p + n * lift, d, n, ln * k, wd * (.75 + .5 * r.random(len(p))), np.clip(c, .01, 1), s.bind(p, body['bones'], body['skirt']), flag)

    def cast(s, f, o, d, far=.4):
        """точка на поверхности: идём из o вдоль d"""
        p = np.asarray(o, F4).reshape(-1, 3).copy(); d = np.broadcast_to(V(*d), p.shape); t = np.zeros(len(p), F4)
        for _ in range(70): t += np.clip(f(p + d * t[:, None]) * .8, -.02, .05)
        q = p + d * t[:, None]; return q, slope(f, q, .0012), t < far

    # ------------------------------------------------------------ голова. Числа в долях взрослой головы, q точка относительно середины между ушами
    def skull(s, q):
        F = s.face; q = q * V(1, 1, 1); a = q.copy(); a[:, 0] = np.abs(a[:, 0]); ch = F['chin']; J = F['jaw']; ck = F['cheek']; no = F['nose']; e = F['eye']; X = a[:, 0]
        d = ell(a, (0, .035, -.014), (.0765, .088, .097)); d = smin(d, ell(a, (0, -.028 + ch * .5, .022), (.060 * J, .082 - ch * .4, .066)), .03); d = smin(d, ell(a, (0, -.092 + ch, .058), (.027 * J, .021, .021)), .028); d = smin(d, cap(a, (.054 * J, -.045 + ch * .6, .0), (.026 * J, -.088 + ch, .046), .014), .024)
        d = smin(d, ball(a, (.041, -.026, .056), .0225 * (.75 + .25 * ck)), .024)
        if ck > 1.2: d = smin(d, ball(a, (.036, -.046, .054), .021), .02)
        d = smin(d, cap(a, (.010, .021, .079), (.047, .023, .058), .0072 + .0022 * F['brow']), .013); d = smax(d, -ell(a, (.0325, .0045, .092), (.0205 * e, .0125 * e, .0165)), .010)
        tip = .1035 - .006 * (1 - no) * 4 * .5; ny = -.034 + (1 - no) * .018; d = smin(d, cap(a, (0, .012, .078), (0, ny + .004, tip - .003), .0066 * no, .0092 * no), .009); d = smin(d, ball(a, (0, ny, tip), .0108 * no), .006); d = smin(d, ell(a, (.0112 * no, ny - .003, tip - .0125), (.0066 * no, .0068 * no, .0095)), .005); d = smax(d, -ell(a, (.0068 * no, ny - .0125, tip - .008), (.0036, .0035, .006)), .003)
        ly = -.0635 + ch * .75; L = F['lip']; d = smin(d, ell(a, (0, ly, .0755), (.027, .019, .0150)), .016); d = smin(d, path(a, [(0, ly + .0048 * L, .0920), (.009, ly + .0056 * L, .0902), (.0200, ly + .0008, .0825)], (.0036 * L, .0040 * L, .0018)), .004); d = smin(d, path(a, [(0, ly - .0060 * L, .0900), (.010, ly - .0054 * L, .0882), (.0185, ly - .001, .0820)], (.0052 * L, .0046 * L, .0018)), .004); d = smax(d, -path(a, [(0, ly, .0962), (.012, ly + .0006, .0935), (.0225, ly + .0004, .0850)], (.0016, .0015, .0012)), .0022); d = smax(d, -ell(a, (0, ly - .0165 * L, .0955), (.013, .0042, .006)), .008)
        # веки: чехол вокруг глаза с миндалевидным разрезом
        c = V(.0318, .0042, .0688); R = .0150 * e; w = a - c; lid = ball(a, c, R + .0021); u = np.clip(np.abs(w[:, 0]) / (.0172 * e), 0, 1); o = F['open']; up = .0071 * o * e * (1 - u ** 2.2) + w[:, 0] * .05; dn = -.0052 * o * e * (1 - u ** 2) + w[:, 0] * .05; hole = np.maximum(np.maximum(w[:, 1] - up, dn - w[:, 1]), np.maximum(np.abs(w[:, 0]) - .0172 * e, .004 - w[:, 2])); d = smin(d, lid, .0045); d = smax(d, -np.maximum(hole, ball(a, c, .026)), .0012); d = np.maximum(d, -np.maximum(ball(a, c, R - .0004), hole - .0025))
        ear = ell(turn(a, (.079, -.004, -.004), 1, -.35), (.0805, -.002, -.008), (.0062, .0300, .0185)); ear = smax(ear, -ell(a, (.089, .002, -.001), (.0055, .017, .0095)), .004); return smin(d, ear, .006)
    def head(s, p): q = (p - s.hc) / s.S; d = s.skull(q) * s.S; n = cap(p, (0, s.hc[1] - .075 * s.S, -.012), (0, s.nb - .05, -.022), s.neck, s.neck * 1.12); return smin(d, n, .018)

    def tan(s, p, n):
        """краска кожи: загар, румянец, тень под бровью и под челюстью"""
        q = (p - s.hc) / s.S; a = q.copy(); a[:, 0] = np.abs(a[:, 0]); ch = s.face['chin']; b = hexc(s.skin); red = hexc('#b9583f') if s.name == 'grisha' else hexc('#d06a55'); c = np.repeat(b[None], len(p), 0); c = mix(c, red, .50 * bump(a, (.043, -.030, .068), (.018, .016, .03))); c = mix(c, red, .42 * bump(a, (0, -.034, .104), (.012, .010, .014))); c = mix(c, red, .55 * bump(a, (.082, -.002, -.008), (.012, .03, .022))); c = mix(c, np.minimum(b * 1.10 + .03, 1), .5 * bump(a, (0, .052, .084), (.03, .018, .03))); c = mix(c, np.minimum(b * 1.12 + .03, 1), .35 * bump(a, (.036, -.016, .078), (.012, .007, .02)))
        c = mix(c, b * V(.66, .56, .58), .60 * bump(a, (.0315, .0145, .076), (.015, .0055, .02))); c = mix(c, b * V(.74, .62, .62), .38 * bump(a, (.031, -.0105, .078), (.014, .0045, .02))); c = mix(c, b * V(.72, .60, .54), .55 * step(-.088 + ch, -.115 + ch, q[:, 1]) * step(.075, .03, q[:, 2])); ly = -.0635 + ch * .75; lip = hexc('#a4483f') if s.name != 'darya' else hexc('#b53f3f'); return mix(c, lip, .8 * step(1.25, .75, np.sqrt((a[:, 0] / .0215) ** 2 + ((q[:, 1] - ly) / (.0098 * s.face['lip'])) ** 2)) * (q[:, 2] > .07))

    def do_head(s, hide=None):
        S, hc = s.S, s.hc; F = s.face; ch = F['chin']; e = F['eye']; body = s.part(s.head, hc - V(.10, .27, .13) * S, hc + V(.10, .135, .125) * S, .0016 * S, s.budget['head'], s.tan, ('chest', 'neck', 'head'), SKIN, tag='head', wn=.02, wc=.03)
        at = lambda q: np.asarray(q, F4) * S + hc; loc = lambda p: (p - hc) / S; o = F['open']; r = s.rng
        def eyes(q): u = np.abs(np.abs(q[:, 0]) - .0318) / (.0185 * e); return (u < 1) & (np.abs(q[:, 1] - .0045) < .0085 * o * e) & (q[:, 2] > .05)
        def keep(p, n): q = loc(p); return ~eyes(q) & (q[:, 1] > -.20) & (~hide(q) if hide else True)
        def flow(p, n):
            q = loc(p); sx = np.sign(q[:, 0]); x = np.abs(q[:, 0]); g = np.stack([sx * (.9 - 1.6 * step(.02, -.09, q[:, 1])), -np.ones(len(p)), .2 * np.ones(len(p))], -1); up = q[:, 1] > .028; g[up] = np.stack([sx[up], -.25 * np.ones(up.sum()), 0 * x[up]], -1); no = (x < .013) & (q[:, 1] < .02) & (q[:, 1] > -.03); g[no] = (0, -1, .5); ring = np.hypot(x - .032, (q[:, 1] - .004) * 1.5) < .026; g[ring] = np.stack([(q[ring, 1] - .004) * 1.5 * sx[ring], -(x[ring] - .032), 0 * x[ring]], -1); return g
        s.cover(body, .0105 * S, .0150 * S, .0068 * S, s.tan, flow, keep, jit=.05, turnby=.22, flag=2)
        near = lambda p, n: keep(p, n) & (loc(p)[:, 2] > .045) & (loc(p)[:, 1] < .035) & (loc(p)[:, 1] > -.105); s.cover(body, .0070 * S, .0085 * S, .0036 * S, s.tan, flow, near, jit=.045, turnby=.25, lift=.0008, flag=2)
        # черты лица: ломаная по координатам лица (x вбок, y вверх), мазок на каждый отрезок
        def line(pts, wd, col, jit=.04, flag=2, both=True, lift=.0016, ext=1.25):
            for sg in ((1, -1) if both else (1,)):
                P = np.asarray(pts, F4) * V(sg, 1); P = np.c_[P, np.full(len(P), .2)]; q, n, ok = s.cast(lambda p: s.skull(p), P, (0, 0, -1)); a, b = q[:-1], q[1:]; m = (a + b) / 2; m, nn, _ = s.cast(lambda p: s.skull(p), np.c_[m[:, :2], np.full(len(m), .2)], (0, 0, -1)); k = len(m); w = np.broadcast_to(np.asarray(wd, F4), (k,)); c = np.asarray(col, F4) * (1 + r.normal(0, jit, (k, 1))); s.dab(at(m + nn * lift), b - a, nn, np.linalg.norm(b - a, axis=1) / 2 * S * ext, w * S, np.clip(c, 0, 1), s.bind(at(m), ('head',)), flag)
        ex, ey = .0318, .0042; b = hexc(s.skin); dark = hexc('#2a1810'); hair = hexc(s.hair); W = .0172 * e; U_ = .0071 * o * e; L_ = .0052 * o * e; ly = -.0635 + ch * .75; Lp = F['lip']; no = F['nose']; ny = -.034 + (1 - no) * .018
        line([(ex - W, ey - .0008), (ex - W * .45, ey + U_ * .86), (ex + W * .20, ey + U_ * 1.05), (ex + W * .70, ey + U_ * .70), (ex + W * .93, ey + U_ * .36)], np.array([.0018, .0024, .0026, .0022]) * (1.15 if s.name == 'darya' else .95), dark)      # ресницы
        line([(ex - W * .8, ey + U_ + .0022), (ex, ey + U_ + .0048), (ex + W * .95, ey + U_ + .0008)], .0014, b * V(.58, .46, .44))      # складка века
        line([(ex - W * .8, ey - L_ * .75), (ex, ey - L_ * 1.25), (ex + W * .85, ey - L_ * .65)], .0011, b * V(.62, .42, .40)); line([(ex - W * .7, ey - L_ - .0040), (ex + W * .2, ey - L_ - .0060), (ex + W, ey - L_ - .0030)], .0018, b * V(.86, .74, .72))
        bc = {'grisha': hexc('#5a3a22'), 'darya': hexc('#33211a'), 'mal': hexc('#a98150')}[s.name]; bw = {'grisha': .0040, 'darya': .0027, 'mal': .0026}[s.name]; by = {'grisha': (.0205, .0265, .0265, .0195), 'darya': (.0282, .0300, .0284, .0212), 'mal': (.0275, .0318, .0312, .0250)}[s.name]
        line([(.0105, by[0]), (.0235, by[1]), (.0385, by[2]), (.0525, by[3])], [bw, bw * 1.05, bw * .72], bc, ext=1.45); line([(.0125, by[0] + .0016), (.030, by[1] + .0016), (.044, by[2] - .0010)], bw * .6, bc * 1.25, jit=.1)
        line([(-.0190, ly + .0010), (-.0085, ly + .0008), (0, ly + .0001), (.0085, ly + .0008), (.0190, ly + .0010)], [.0015, .0017, .0017, .0015], hexc('#4e1d18'), both=False, lift=.0020); lc = {'grisha': hexc('#96493f'), 'darya': hexc('#a8443e'), 'mal': hexc('#b0604e')}[s.name]
        line([(.0008, ly + .0042 * Lp), (.0090, ly + .0056 * Lp), (.0172, ly + .0014)], [.0022 * Lp, .0016 * Lp], lc * .84); line([(-.0125, ly - .0036 * Lp), (0, ly - .0056 * Lp), (.0125, ly - .0036 * Lp)], .0029 * Lp, lc * .98, both=False); line([(-.0060, ly - .0052 * Lp), (.0060, ly - .0052 * Lp)], .0014 * Lp, np.minimum(lc * 1.35 + .10, 1), both=False, lift=.0024); line([(-.010, ly - .0150 * Lp), (.010, ly - .0150 * Lp)], .0024, b * V(.72, .56, .52), both=False)
        line([(.0040 * no, ny - .0105), (.0098 * no, ny - .0095)], .0019, hexc('#4a221a')); line([(.0150 * no, ny + .002), (.0165 * no, ny - .0065)], .0014, b * V(.68, .50, .46)); line([(0, .004), (.0006, -.018), (.0006, ny + .008)], [.0026, .0028], np.minimum(b * 1.13 + .04, 1), both=False); line([(-.0028, ny + .0045), (.0028, ny + .0040)], .0024 * no, np.minimum(b * 1.22 + .10, 1), both=False, lift=.0022)
        line([(.0175, ny + .004), (.0225, ny - .010), (.0245, ly + .004)], .0016, b * V(.80, .64, .60)) if s.name == 'grisha' else None
        if s.name == 'mal': [line([(x, y), (x + .0022, y + .0004)], .0011, b * V(.74, .54, .42), both=False) for x, y in zip(r.uniform(-.045, .045, 22), r.uniform(-.034, -.012, 22)) if abs(x) > .010]      # веснушки
        # глаз: шарик, радужку и зрачок рисует видеокарта, поэтому взгляд можно поворачивать. Веко: мазки, которые вырастают, когда моргает
        R = .0150 * e; u, v = np.meshgrid(np.linspace(-1.25, 1.25, 9), np.linspace(-1.0, 1.0, 7)); n = np.stack([np.sin(u) * np.cos(v), np.sin(v), np.cos(u) * np.cos(v)], -1).reshape(-1, 3); i = np.arange(63).reshape(7, 9); t = np.concatenate([np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:]], -1).reshape(-1, 3), np.stack([i[:-1, :-1], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 3)])
        for sg in (1, -1):
            c = V(.0318 * sg, .0042, .0688); s.solid(at(c + n * R), n, t, hexc(s.iris), 'head', EYE); y = np.linspace(U_ * .75, -L_ * .7, 4); k = len(y); q = np.stack([np.zeros(k), y, np.sqrt(np.maximum((R + .0030) ** 2 - y ** 2, 0))], -1) + c; nn = unit(q - c); s.dab(at(q), np.tile(V(1, 0, 0), (k, 1)), nn, W * S * 1.12, .0030 * S * e, b * V(.90, .80, .76), s.bind(at(q), ('head',)), 1); q = V(0, -L_ * .9, np.sqrt(R * R - L_ ** 2) + .0042)[None] + c; s.dab(at(q), np.tile(V(1, 0, 0), (1, 1)), unit(q - c), W * S * 1.12, .0016 * S, dark, s.bind(at(q), ('head',)), 1)
        return body, at, loc, line

    # ------------------------------------------------------------ кисть руки: ладонь, четыре пальца, большой. curl насколько сжата
    def hand(s, side, curl, col=None):
        k = .98 * s.H / 1.72 * (1.06 if s.name == 'mal' else 1); w0 = s.J['hand' + side]; sg = 1 if side == 'L' else -1; d = s.arm * V(sg, 1, 1); v = V(-d[1] * -sg, 0, 0); v = unit(np.cross(d, V(0, 0, 1)) * sg); w = V(0, 0, 1); M = np.stack([d, v, w]); f = lambda p: (p - w0) @ M.T / k
        F = []; 
        for i, (bw, ln) in enumerate(((.029, .92), (.0098, 1.), (-.0095, .95), (-.0275, .78))):
            a = curl * (.9 + .08 * i) * .45; q = V(.088 - .004 * abs(i - 1), .0, bw); P = [q]
            for l in (.037, .026, .021): q = q + V(np.cos(a), np.sin(a), 0) * l * ln; P.append(q); a += curl
            F.append(P)
        th = [V(.018, .004, .030), V(.050, .016 + .010 * curl, .050 - .010 * curl), V(.080, .026 + .022 * curl, .046 - .022 * curl)]
        def g(p):
            q = f(p); x = ell(q, (.050, .001, .001), (.050, .0165, .042)); x = smin(x, cap(q, (-.02, 0, 0), (.02, 0, 0), .0235, .026), .018); y = None
            for P in F: z = path(q, P, (.0098, .0092, .0085, .0074), .003); y = z if y is None else np.minimum(y, z)
            x = smin(x, y, .007); return smin(x, path(q, th, (.0135, .0112, .0088), .004), .008) * k
        b = hexc(col or s.skin); tone = lambda p, n: mix(b * V(.98, .92, .90), hexc('#b9583f'), .28 * step(.075, .15, f(p)[:, 0])); lo = np.min([w0 - .15 * k, w0 + d * .2 * k - .15 * k], 0); hi = np.max([w0 + .13 * k, w0 + d * .2 * k + .12 * k], 0); body = s.part(g, lo, hi, .0024 * k, s.budget['hand'], tone, ('fore' + side, 'hand' + side) if s.name == 'mal' else ('hand' + side,), SKIN, tag='hand'); s.cover(body, .019 * k, .019 * k, .0062 * k, tone, lambda p, n: np.tile(d, (len(p), 1)), jit=.07, flag=2)

    def ring(s, y, a, b, h, thick, col, n=26, bone='waist', z0=0., tilt=0., far=(0,)):
        """полоса вокруг тела: пояс"""
        if 1 not in far: s.ring(y, a, b, h, thick, col, 10, bone, z0, tilt, (1,))
        u = np.arange(n) / n * 2 * np.pi; P = []; N = []
        for oy, r in ((-h / 2, 0), (-h / 2, 1), (h / 2, 1), (h / 2, 0)): P.append(np.stack([np.sin(u) * (a + thick * r), np.full(n, y + oy) + tilt * np.cos(u), np.cos(u) * (b + thick * r) + z0], -1)); N.append(np.stack([np.sin(u), np.full(n, .0 if r else np.sign(oy)), np.cos(u)], -1))
        i = np.arange(n); j = (i + 1) % n; T = [];
        for k in (range(3) if 0 in far else (1,)): T += [np.stack([i + k * n, j + k * n, j + (k + 1) * n], -1), np.stack([i + k * n, j + (k + 1) * n, i + (k + 1) * n], -1)]
        s.solid(np.concatenate(P), unit(np.concatenate(N)), np.concatenate(T), col, bone, CLOTH, far)

    def tube(s, pts, rx, ry, col, bone, sides=6, up=(0, 0, 1), mat=CLOTH, far=(0,)):
        """труба по точкам с овальным сечением: черенок, коромысло, лезвие, дужка. Вдали грани реже, тонкое пропадает"""
        P = np.asarray(pts, F4); m = len(P)
        if far == (0,):
            for l, most, few in ((1, 6, 4), (2, 4, 3)):
                if l == 2 and max(np.max(rx), np.max(ry)) < .007: continue
                i = np.unique(np.linspace(0, m - 1, min(m, most)).round().astype(int)); g = lambda r: np.broadcast_to(np.asarray(r, F4), (m,))[i]; s.tube(P[i], g(rx), g(ry), col, bone, few, up, mat, (l,))
        T = unit(np.gradient(P, axis=0)); rx = np.broadcast_to(np.asarray(rx, F4), (m,)); ry = np.broadcast_to(np.asarray(ry, F4), (m,)); Y = unit(np.cross(T, np.broadcast_to(V(*up), T.shape))); X = np.cross(Y, T); u = np.arange(sides) / sides * 2 * np.pi; c, q = np.cos(u), np.sin(u); v = P[:, None] + X[:, None] * (rx[:, None] * c)[..., None] + Y[:, None] * (ry[:, None] * q)[..., None]; n = unit(X[:, None] * (c / rx[:, None])[..., None] + Y[:, None] * (q / ry[:, None])[..., None]); i, j = np.meshgrid(np.arange(m - 1), np.arange(sides), indexing='ij'); a = i * sides + j; b = i * sides + (j + 1) % sides; t = np.concatenate([np.stack([a, b, b + sides], -1).reshape(-1, 3), np.stack([a, b + sides, a + sides], -1).reshape(-1, 3)]); v, n = v.reshape(-1, 3), n.reshape(-1, 3); a, b, d = (v[t[:, i]] for i in range(3))
        if ((np.cross(b - a, d - a) * n[t[:, 0]]).sum(1)).mean() < 0: t = t[:, ::-1]
        s.solid(v, n, t, col, bone, mat, far)

    def bucket(s, bone, r0=.105, r1=.135, h=.25, n=14, far=(0,)):
        """ведро: клёпка, два обруча, вода. Ноль у дужки, ведро висит вниз"""
        y0 = -.60; u = np.arange(n) / n * 2 * np.pi; wood, hoop = hexc('#8a6844'), hexc('#4a4038'); rows = [(y0, 0., wood * .5, V(0, -1, 0)), (y0, r0, wood * .8, None), (y0 + .05, r0 + .007, wood, None), (y0 + h, r1, wood * 1.08, None), (y0 + h, r1 - .014, wood * 1.15, V(0, 1, 0)), (y0 + h - .045, r1 - .018, wood * .5, V(0, 1, 0))]; P, N, C_ = [], [], []
        for y, r, c, nn in rows: P.append(np.stack([np.sin(u) * r, np.full(n, y), np.cos(u) * r], -1)); N.append(np.tile(nn, (n, 1)) if nn is not None else np.stack([np.sin(u), np.full(n, -.1), np.cos(u)], -1)); st = 1 + .10 * np.sin(u * 5 + 1); C_.append(np.outer(st, c))
        i = np.arange(n); j = (i + 1) % n; T = np.concatenate([np.concatenate([np.stack([i + k * n, j + k * n, j + (k + 1) * n], -1), np.stack([i + k * n, j + (k + 1) * n, i + (k + 1) * n], -1)]) for k in range(len(rows) - 1)]); s.solid(np.concatenate(P), unit(np.concatenate(N)), T if far != (2,) else T[2 * n:6 * n], np.concatenate(C_), bone, CLOTH, far); w = np.concatenate([np.stack([np.sin(u) * (r1 - .018), np.full(n, y0 + h - .045), np.cos(u) * (r1 - .018)], -1), V(0, y0 + h - .045, 0)[None]]); s.solid(w, np.tile(V(0, 1, 0), (n + 1, 1)), np.stack([i, j, np.full(n, n)], -1), hexc('#6d8790'), bone, WATER, far)
        if far != (0,): return
        s.bucket(bone, r0, r1, h, 8, (1,)); s.bucket(bone, r0, r1, h, 5, (2,))
        for y in (.055, .19):
            rr = r0 + .007 + (r1 - r0 - .007) * (y - .05) / (h - .05); q = np.concatenate([np.stack([np.sin(u) * (rr + .004), np.full(n, y0 + y + o), np.cos(u) * (rr + .004)], -1) for o in (-.010, .010)]); s.solid(q, unit(np.tile(np.stack([np.sin(u), 0 * u, np.cos(u)], -1), (2, 1))), np.concatenate([np.stack([i, j, j + n], -1), np.stack([i, j + n, i + n], -1)]), hoop, bone, METAL, (0,))
        a = np.linspace(0, np.pi, 8); s.tube(np.stack([np.cos(a) * r1, y0 + h + np.sin(a) * .135, 0 * a], -1), .0045, .0045, hoop, bone, 5, (0, 0, 1), METAL); s.tube([(0, y0 + h + .135, 0), (0, -.12, 0), (0, 0, 0)], .006, .006, hexc('#6b5136'), bone, 5, (0, 0, 1))
        m = 30; q = s.rng.random(m) * 2 * np.pi; y = s.rng.random(m) * (h - .06) + .03; rr = r0 + .007 + (r1 - r0) * y / h + .003; p = np.stack([np.sin(q) * rr, y0 + y, np.cos(q) * rr], -1).astype(F4); W = np.zeros((m, NB), F4); W[:, B[bone]] = 1; s.dab(p, np.tile(V(0, 1, 0), (m, 1)), np.stack([np.sin(q), 0 * q, np.cos(q)], -1).astype(F4), .055, .010, wood * (.72 + .5 * s.rng.random((m, 1))), W)

    # ------------------------------------------------------------ собрать, посчитать затенение, упростить для дали
    def finish(s, pk):
        at = 0; P = s.parts; V_ = np.concatenate([q['v'] for q in P]); N = np.concatenate([q['n'] for q in P]); C_ = np.concatenate([q['c'] for q in P]); W = np.concatenate([q['W'] for q in P]); M = np.concatenate([np.full(len(q['v']), q['m']) for q in P]); T = []; prop = np.concatenate([np.full(len(q['v']), q['tag'] == 'prop') for q in P])
        for q in P: T.append(q['t'] + at); at += len(q['v'])
        T = np.concatenate(T).astype(np.uint32); body = ~prop[T].any(1); tri = (V_, T[body]); ao = np.ones(len(V_), F4); ao[~prop] = shade(V_[~prop], N[~prop], tri)
        o = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, o, 1); w /= w.sum(1, keepdims=True); w8 = np.round(w * 255).astype(int); w8[:, 0] += 255 - w8.sum(1); k = s.name; R = 2.
        pk.add(k + '.p', np.c_[np.round(V_ / R * 32767), np.round(ao * 32767)].astype('<i2'), 4, True); pk.add(k + '.n', np.c_[np.round(N * 127), M * 10].astype(np.int8), 4, True); pk.add(k + '.c', np.c_[np.round(np.clip(C_, 0, 1) * 255), np.full(len(C_), 255)].astype(np.uint8), 4, True); pk.add(k + '.b', o.astype(np.uint8), 4); pk.add(k + '.w', w8.astype(np.uint8), 4, True)
        at = np.cumsum([0] + [len(q['v']) for q in P]); held = lambda l: [q['t'] + at[i] for i, q in enumerate(P) if q['tag'] == 'prop' and l in q['far']]      # тело упрощаем само по себе, у вещей для каждой дали своя сетка
        L = [np.concatenate([(tri[1] if not l else fewer(V_, N, C_, tri[1], LODS[l - 1], .03, .06)).astype(np.uint32)] + held(l)) for l in range(3)]
        pk.add(k + '.i', np.concatenate(L).astype('<u2'), 1); D = {a: np.concatenate([d[a] for d in s.D]) for a in 'p d n l w c W g ao'.split()}; m = len(D['p']); o = np.argsort(-D['W'], 1)[:, :2]; w = np.take_along_axis(D['W'], o, 1); w1 = w[:, 1] / w.sum(1); pr = D['W'][:, B['prop1']:].sum(1) > .5; a = np.ones(m, F4); a[~pr] = shade(D['p'][~pr] + D['n'][~pr] * .003, D['n'][~pr], tri, 32); code = o[:, 0] + 32 * o[:, 1] + 1024 * D['g'] + 4096 * np.round(w1 * 255)
        # порядок: сначала крупные нужные издалека. Дальше первых мазков хватает
        c = lin(D['c']) * (.62 + .38 * a[:, None]); tab = np.c_[D['p'], s.rng.random(m), D['d'], D['l'], D['n'], D['w'], c, code].astype('<f4'); face = np.isin(D['g'], (1, 2)); imp = D['l'] * D['w'] * np.where(face, 6, 1) * (.5 + s.rng.random(m)); imp[D['g'] == 1] += 1; tab = tab[np.argsort(-imp)]; pk.add(k + '.d', tab.ravel(), 4)
        cnt = [len(x) for x in L]; print(f"{k}: точек {len(V_)}, треугольников {cnt}, мазков {m}", flush=True); pk.meta(k, dict(half=R, n=cnt, dabs=m, H=s.H, S=s.S, hc=[float(x) for x in s.hc], joints=[[round(float(x), 5) for x in s.J[b]] for b in BONES], arm=[float(x) for x in s.arm], neck=s.neck))


# ================================================================ одежда: общее
def torso(s, wide=1., deep=1., bust=0.):
    H = s.H / 1.72; j = s.J; c = j['chest']; w = j['waist']; sh = j['armL']
    def f(p):
        a = p.copy(); a[:, 0] = np.abs(a[:, 0]); d = ell(a, (0, c[1] + .055 * H, -.006), (.150 * H * wide, .165 * H, .108 * H * deep)); d = smin(d, ell(a, (0, w[1] + .03 * H, .0), (.128 * H * wide, .15 * H, .098 * H * deep)), .05); d = smin(d, cap(a, (.02, s.nb - .012, -.02), sh, .050 * H, .058 * H), .035)
        if bust: d = smin(d, ell(a, (.062 * H, c[1] + .035, .072), (.060, .058, .050)), .035)
        return d
    return f

def tail(p, y0, y1, a0, b0, a1, b1, folds, amp, seed=0., z=0.):
    """подол: овальная труба, книзу шире, со складками"""
    u = np.clip((y0 - p[:, 1]) / (y0 - y1), 0, 1.05); t = np.arctan2(p[:, 0], p[:, 2] - z); g = amp * u * (np.sin(t * folds + seed) + .5 * np.sin(t * (folds * 1.7) + 2 * seed + u * 2)); a = a0 + (a1 - a0) * u ** .8 + g; b = b0 + (b1 - b0) * u ** .8 + g; r = np.sqrt((p[:, 0] / a) ** 2 + ((p[:, 2] - z) / b) ** 2); return smax((r - 1) * np.minimum(a, b) * .85, np.maximum(p[:, 1] - y0, y1 - p[:, 1]), .008)

def sleeve(s, p, r, cuff=1., puff=0.):
    d = None
    for q in 'LR':
        a, b, c = s.J['arm' + q], s.J['fore' + q], s.J['hand' + q]; c = b + (c - b) * cuff; e, h = seg(p, a, b); g, k = seg(p, b, c); wr = .0035 * np.sin(k * 26 + p[:, 2] * 40) * step(.0, .3, k) + .003 * np.sin(h * 20 + p[:, 2] * 30) * step(.5, 1., h); x = smin(e - (r[0] + (r[1] - r[0]) * h) - wr, g - (r[1] + (r[2] - r[1]) * k + puff * np.sin(np.clip(k, 0, 1) * np.pi) ** 1.) - wr, .02); ax = unit(c - b); x = smax(x, (p - c) @ ax, .006); d = x if d is None else np.minimum(d, x)
    return d

along = lambda s: (lambda p, n: limbflow(s, p))
def limbflow(s, p):
    """кисть идёт вдоль руки на рукавах и вниз на теле"""
    g = np.tile(V(0, -1, 0), (len(p), 1)); x = np.abs(p[:, 0]); d, _ = seg(np.c_[x, p[:, 1:]].astype(F4), s.J['armL'] + s.arm * .03, s.J['handL']); k = d < .075; g[k] = s.arm * np.stack([np.sign(p[k, 0]), np.ones(k.sum()), np.ones(k.sum())], -1); return g

def folds(p, k=1.):
    return np.sin(p[:, 1] * 21 * k + np.abs(p[:, 0]) * 38 + p[:, 2] * 17) * .5 + np.sin(p[:, 1] * 9 - p[:, 0] * 55 + 1.3 + p[:, 2] * 31) * .5

def stitch(s, body, where, col, gap, ln, wd, flow, jit=.1, lift=.003): s.cover(body, gap, ln, wd, lambda p, n: np.repeat(hexc(col)[None], len(p), 0), flow, where, jit=jit, turnby=.12, lift=lift)
def sleeve_t(s, p): x = np.c_[np.abs(p[:, 0]), p[:, 1:]].astype(F4); d, k = seg(x, s.J['armL'], s.J['handL']); return k, d


# ================================================================ Гриша: рыжая войлочная шапка, белёная рубаха с красным шитьём, полосатые порты, онучи и лапти, коса и брусок
def grisha():
    s = Man('grisha'); H = 1.; S, hc = s.S, s.hc; J = s.J
    hide = lambda q: (q[:, 1] > .058) | ((q[:, 2] < .03) & (q[:, 1] > .005) & (q[:, 1] > .0 + q[:, 2])); body, at, loc, line = s.do_head(hide)
    # волосы из-под шапки, усы и молодая борода
    hair = hexc(s.hair); L = lambda p: loc(p)
    def fhair(p):
        q = L(p); a = np.c_[np.abs(q[:, 0]), q[:, 1:]].astype(F4); d = ell(a, (0, .030, -.018), (.0845, .096, .104)); d = smax(d, a[:, 2] - .052 + step(.03, .07, q[:, 1]) * .0, .012); d = smax(d, -(q[:, 1] + .045 - .02 * step(.0, .05, q[:, 2])), .012); d = smax(d, -ell(a, (.090, -.010, .012), (.026, .030, .030)), .01); return d * S
    tone = lambda p, n: hair * (1 + .22 * folds(p * 3)[:, None]); hb = s.part(fhair, at((-.1, -.08, -.14)), at((.1, .14, .08)), .0035, 260, tone, ('head',), HAIR); s.cover(hb, .0125, .026, .0058, tone, lambda p, n: np.stack([L(p)[:, 0] * 2, -np.ones(len(p)), .25 * np.sign(L(p)[:, 2])], -1), lambda p, n: L(p)[:, 1] < .075, jit=.16, flag=3, turnby=.18, lift=.002)
    beard = hexc('#7a4c2a')
    def fb(p):
        q = L(p); a = np.c_[np.abs(q[:, 0]), q[:, 1:]].astype(F4); d = s.skull(q) - .0048; k = path(a, [(.071, -.018, .012), (.064, -.052, .022), (.044, -.080, .046), (.0, -.101, .066)], (.011, .017, .021, .024), .02); k = smin(k, path(a, [(.004, -.0525, .094), (.018, -.0560, .086), (.027, -.072, .076)], (.0052, .0062, .010), .008), .006); return smax(d, k, .006) * S
    bt = lambda p, n: mix(beard, hexc('#a06a3a'), .45 * (folds(p * 4) * .5 + .5)); bb = s.part(fb, at((-.085, -.135, -.01)), at((.085, .01, .12)), .0024, 420, bt, ('head',), HAIR, wn=.015)
    fl = lambda p, n: np.stack([L(p)[:, 0] * 5 * np.where(L(p)[:, 1] > -.062, 1, -.4), -np.ones(len(p)), .3 * np.ones(len(p))], -1); s.cover(bb, .0078, .0155, .0030, bt, fl, jit=.20, flag=3, turnby=.22, lift=.0015)
    # шапка: мягкий колпак, край подвёрнут, верх чуть завалился
    hat = hexc('#8a7358')
    def fhat(p):
        q = L(p); q = turn(q, (0, .06, 0), 0, -.10); w = q.copy(); u = np.clip((q[:, 1] - .05) / .13, 0, 1.3); w[:, 0] -= .016 * u ** 2; w[:, 2] += .020 * u ** 2; d = smin(ell(w, (0, .066, -.010), (.0935, .088, .112)), ell(w, (0, .135, -.014), (.064, .048, .074)), .045); d = smax(d, .046 - q[:, 1], .006) + .0028 * np.sin(q[:, 1] * 95 + q[:, 0] * 45) * u; t = np.arctan2(q[:, 0], q[:, 2] + .01); a, b = .0945, .113; r = np.sqrt((q[:, 0] / a) ** 2 + ((q[:, 2] + .01) / b) ** 2); br = np.hypot((r - 1) * .10, (q[:, 1] - .058 - .004 * np.sin(t * 3 + 1)) * .62) - .0135; return smin(d, br, .006) * S
    ht = lambda p, n: mix(hat, hexc('#5b4836'), .55 * (folds(p * 1.6) > .25) + .25 * (np.abs(L(p)[:, 1] - .074) < .006)); hb = s.part(fhat, at((-.13, .02, -.15)), at((.13, .22, .14)), .0036, 520, ht, ('head',), CLOTH); s.cover(hb, .0185, .026, .0105, lambda p, n: mix(hat, hexc('#ab9271'), .55 * s.rng.random(len(p))) * (1 - .22 * (folds(p * 1.6) > .3))[:, None], lambda p, n: np.where(L(p)[:, 1:2] < .078, np.stack([L(p)[:, 2], 0 * n[:, 0], -L(p)[:, 0]], -1), np.stack([.3 + 0 * n[:, 0], np.ones(len(p)), 0 * n[:, 0]], -1)), jit=.09, lift=.002)
    # рубаха
    by = s.belt; ty = .455 * s.H; T = torso(s); 
    def fsh(p):
        d = T(p); d = d + .016 * np.exp(-((p[:, 1] - by) / .022) ** 2) - .010 * np.exp(-((p[:, 1] - by - .06) / .035) ** 2); d = smax(d, by - .02 - p[:, 1], .02); d = smin(d, tail(p, by + .02, ty, .128, .100, .188, .148, 8, .0085, .7), .012); d = smin(d, sleeve(s, p, (.062, .058, .046), .97), .03); d = d + .0028 * folds(p, .8); col = np.maximum(np.abs(np.hypot(p[:, 0], (p[:, 2] + .012) * .95) - .062) - .004, np.abs(p[:, 1] - s.nb - .020) - .024); d = smin(d, col, .010); return smax(d, -cap(p, (0, s.nb - .01, -.012), (0, s.nb + .2, .0), .055), .006)
    white = hexc('#bdb19c'); fold = lambda p: folds(p, .8); st = lambda p, n: mix(white, hexc('#84808a'), .55 * step(.1, .9, -fold(p))); red = hexc('#a8261f')
    arms = ('armL', 'foreL', 'armR', 'foreR'); sh = s.part(fsh, (-.56, ty - .03, -.20), (.56, s.nb + .06, .20), .0062, 1100, lambda p, n: mix(st(p, n), red, .85 * (p[:, 1] > s.nb + .002) * (np.abs(p[:, 0]) < .08)), ('pelvis', 'waist', 'chest', 'neck') + arms, skirt=(by - .02, ty, .9))
    s.cover(sh, .036, .044, .0150, st, along(s), jit=.055); s.cover(sh, .062, .060, .0065, lambda p, n: np.repeat(hexc('#6f6c7c')[None], len(p), 0), along(s), lambda p, n: fold(p) < -.45, jit=.08, lift=.002, turnby=.3); s.cover(sh, .060, .048, .0075, lambda p, n: np.repeat(hexc('#ddd0b8')[None], len(p), 0), along(s), lambda p, n: fold(p) > .5, jit=.04, lift=.002, turnby=.3)
    round_ = lambda p, n: np.cross(n, V(0, 1, 0)); cuff = lambda p, n: np.cross(n, limbflow(s, p)); slab = lambda y, h: (lambda p, n: (np.abs(p[:, 1] - y) < h) & (sleeve_t(s, p)[1] > .09)); stitch(s, sh, slab(ty + .030, .010), '#a8261f', .017, .012, .0050, round_); stitch(s, sh, slab(ty + .052, .006), '#8e1f1b', .021, .006, .0036, lambda p, n: np.stack([.7 + 0 * n[:, 0], np.ones(len(p)), 0 * n[:, 0]], -1)); stitch(s, sh, lambda p, n: (np.abs(sleeve_t(s, p)[0] - .93) < .022) & (sleeve_t(s, p)[1] < .09), '#a8261f', .015, .011, .0050, cuff)
    stitch(s, sh, lambda p, n: (p[:, 1] > s.nb - .004) & (np.abs(p[:, 0]) < .085) & (n[:, 1] < .7), '#a8261f', .014, .011, .0052, round_); stitch(s, sh, lambda p, n: (np.abs(p[:, 0] - .040) < .010) & (p[:, 2] > .02) & (p[:, 1] < s.nb) & (p[:, 1] > s.nb - .20), '#a8261f', .013, .010, .0048, lambda p, n: np.tile(V(0, -1, 0), (len(p), 1)))
    s.ring(by, .121, .094, .038, .010, hexc('#8a2a24')); a = V(.115, by - .02, .058)
    for dx in (0, .022): s.tube([a + V(dx, 0, 0), a + V(dx + .008, -.10, .012), a + V(dx + .012, -.21 - dx, .016)], (.008, .009, .012), .004, hexc('#8a2a24'), 'skirtF' if 0 else 'pelvis', 5)
    # порты, онучи, лапти
    blue = hexc('#46536e'); kY = .245 * s.H
    def flg(p):
        d = ell(p, (0, .53 * s.H, 0), (.125, .10, .095))
        for q in 'LR': h, k, a = J['thigh' + q], J['shin' + q], J['foot' + q]; m = k + (a - k) * .30; d = smin(d, path(p, [h, k, m], (.080, .064, .061), .02), .022)
        return smax(d + .003 * folds(p), kY - .03 - p[:, 1], .01)
    lt = lambda p, n: mix(blue, hexc('#8d93a0'), .55 * (np.sin(np.arctan2(p[:, 2], np.abs(p[:, 0]) - J['thighL'][0]) * 7) > .55)); legs = ('pelvis', 'thighL', 'shinL', 'thighR', 'shinR'); lg = s.part(flg, (-.22, kY - .05, -.14), (.22, .60 * s.H, .14), .007, 420, lt, legs); vis = lambda p, n: p[:, 1] < ty + .10; s.cover(lg, .034, .050, .0125, lambda p, n: np.repeat(blue[None], len(p), 0), lambda p, n: np.tile(V(0, -1, 0), (len(p), 1)), vis, jit=.10, turnby=.08); s.cover(lg, .050, .050, .0042, lambda p, n: np.repeat(hexc('#a7a9ad')[None], len(p), 0), lambda p, n: np.tile(V(0, -1, 0), (len(p), 1)), vis, jit=.06, turnby=.04, lift=.002)
    onu = hexc('#c9bea4'); bast = hexc('#b28a4e')
    def fon(p):
        d = None
        for q in 'LR': k, a = J['shin' + q], J['foot' + q]; m = k + (a - k) * .22; e = cap(p, m, a + V(0, .01, 0), .057, .044) + .003 * np.sin(p[:, 1] * 95 + p[:, 0] * 30); d = e if d is None else np.minimum(d, e)
        return d
    on = s.part(fon, (-.18, .04, -.10), (.18, .42, .10), .006, 240, lambda p, n: np.repeat(onu[None], len(p), 0), ('shinL', 'footL', 'shinR', 'footR')); s.cover(on, .034, .040, .0125, lambda p, n: np.repeat(onu[None], len(p), 0), lambda p, n: np.cross(n, V(.25, 1, 0)), jit=.09)
    for q in 'LR':      # оборы крест-накрест
        k, a = J['shin' + q], J['foot' + q]
        for ph in (0, np.pi):
            u = np.linspace(.30, 1.0, 13); c = k + (a - k) * u[:, None]; an = u * 11 + ph; r = .057 + (.046 - .057) * (u - .22) / .78 + .003; p = c + np.stack([np.sin(an) * r, 0 * u, np.cos(an) * r], -1); m = ((p[1:] + p[:-1]) / 2).astype(F4); n = np.stack([np.sin((an[1:] + an[:-1]) / 2), 0 * m[:, 0], np.cos((an[1:] + an[:-1]) / 2)], -1).astype(F4); s.dab(m, (p[1:] - p[:-1]).astype(F4), n, np.linalg.norm(p[1:] - p[:-1], axis=1) * .62, .0048, hexc('#5e4227'), s.bind(m, ('shin' + q, 'foot' + q)))
    def fla(p):
        d = None
        for q in 'LR': a = J['foot' + q]; e = smin(ell(p, a + V(0, -.042, .070), (.047, .042, .130)), ell(p, a + V(0, -.030, -.020), (.043, .050, .055)), .03); e = smax(e, .004 - p[:, 1], .01); d = e if d is None else np.minimum(d, e)
        return d
    la = s.part(fla, (-.19, -.01, -.13), (.19, .13, .23), .006, 240, lambda p, n: np.repeat(bast[None], len(p), 0), ('footL', 'footR')); w = lambda p: np.sin((p[:, 0] + p[:, 2]) * 170) * np.sin((p[:, 0] - p[:, 2]) * 170); s.cover(la, .019, .017, .0085, lambda p, n: mix(bast * .72, hexc('#d8b678'), 1. * (w(p) > 0)), lambda p, n: np.where((w(p) > 0)[:, None], V(1, 0, 1), V(1, 0, -1)), jit=.10, turnby=.05)
    s.hand('L', 1.25); s.hand('R', 1.15)
    # коса: черенок стоит на земле, лезвие вверху. Брусок в правой руке
    wood = hexc('#9a7a52'); iron = hexc('#7f8791'); s.tube([(0, 0, 0), (.006, .45, 0), (-.004, .9, 0), (0, 1.27, 0)], (.016, .0155, .015, .014), (.016, .0155, .015, .014), wood, 'prop1', 7); u = np.linspace(0, 1, 9); s.tube(np.stack([.03 - .70 * u, 1.235 + .055 * np.sin(u * 2.4) - .10 * u ** 2, 0 * u], -1), np.interp(u, [0, .1, .8, 1], [.003, .004, .0035, .002]), np.interp(u, [0, .12, .7, 1], [.012, .034, .026, .004]), iron, 'prop1', 6, (0, 0, 1), METAL); s.tube([(-.02, 1.205, .0), (.004, 1.20, 0), (.004, 1.255, 0)], .019, .019, hexc('#6a5236'), 'prop1', 6)
    s.tube([(0, 0, -.03), (0, 0, .05), (0, 0, .15)], (.010, .013, .009), (.007, .009, .006), hexc('#77716c'), 'prop2', 6, (1, 0, 0)); return s


# ================================================================ Дарья: красный платок, рубаха с вышитыми рукавами, тёмная клетчатая понёва, передник, коромысло и вёдра
def darya():
    s = Man('darya'); S, hc = s.S, s.hc; J = s.J; k = s.H / 1.72; edge = lambda q: .066 - .42 * np.abs(q[:, 0]) - 6. * q[:, 0] ** 2      # край платка на лбу
    face = lambda q: smax(q[:, 1] - edge(q), (.012 + .30 * (-q[:, 1] - .03).clip(0)) - q[:, 2], .01)      # что открыто: лицо
    hide = lambda q: (q[:, 2] < .004) & (q[:, 1] > -.10) | (q[:, 1] > edge(q) + .006); body, at, loc, line = s.do_head(hide); L = loc; hair = hexc(s.hair)
    # волосы у лба
    r = s.rng; m = 34; x = r.uniform(-.058, .058, m); q = np.stack([x, .066 - .42 * np.abs(x) - 6. * x ** 2 - .001 + r.uniform(-.0035, .003, m), np.full(m, .2)], -1).astype(F4); q, n, ok = s.cast(lambda p: s.skull(p), q, (0, 0, -1)); s.dab(at(q + n * .0022), np.stack([np.sign(x) * 1.0, -.45 - np.abs(x) * 9, -.3 + 0 * x], -1).astype(F4), n, .0125 * S, .0032 * S, hair * (1 + r.normal(0, .2, (m, 1))), s.bind(at(q), ('head',)), 3)
    cl = hexc('#a5231f'); dk = hexc('#6e1518')
    def fk(p):
        q = L(p); a = np.c_[np.abs(q[:, 0]), q[:, 1:]].astype(F4); d = smin(s.skull(q) - .0085, ell(a, (0, .036, -.022), (.0850, .0960, .107)), .012); neck = ell(a, (0, -.075, -.040), (.070, .072, .056)); d = smin(d, neck, .04); d = smax(d, -face(q) * 1. , .004) if 0 else smax(d, -(face(q)), .005)
        d = np.maximum(d, -(s.skull(q) - .001)); knot = ell(a, (0, -.085, -.098), (.024, .020, .018)); ends = path(a, [(.006, -.088, -.105), (.026, -.125, -.118), (.034, -.175, -.110)], (.010, .017, .013), .01); wing = smax(ell(q, (0, -.120, -.085), (.062, .080, .026)), -(q[:, 1] + .20), .01); d = smin(smin(d, knot, .012), smin(ends, wing, .01), .010); return (d + .0022 * np.sin(q[:, 1] * 70 + q[:, 2] * 60 + np.abs(q[:, 0]) * 40) * step(.02, -.05, q[:, 2])) * S
    kt = lambda p, n: mix(cl, dk, .7 * step(.0, .8, -folds(p * 1.5))); kb = s.part(fk, at((-.11, -.22, -.15)), at((.11, .145, .11)), .0030, 760, kt, ('chest', 'neck', 'head'), CLOTH, wn=.015); kf = lambda p, n: np.stack([L(p)[:, 0] * -3, -.4 - 6 * np.abs(L(p)[:, 0]), -np.ones(len(p)) * .9], -1)
    s.cover(kb, .0185, .030, .0095, lambda p, n: mix(kt(p, n), hexc('#d2473a'), .5 * (folds(p * 1.5) > .3)), kf, jit=.08, lift=.0012); s.cover(kb, .032, .0050, .0045, lambda p, n: np.repeat(hexc('#efdcae')[None], len(p), 0), kf, lambda p, n: L(p)[:, 1] > -.17, jit=.05, lift=.0035, turnby=1.); rim = lambda p, n: (np.abs(L(p)[:, 1] - edge(L(p))) < .012) & (L(p)[:, 2] > .02) & (L(p)[:, 1] > .0); s.cover(kb, .0085, .010, .0030, lambda p, n: np.repeat(hexc('#e9c98c')[None], len(p), 0), lambda p, n: np.stack([np.ones(len(p)), -.42 * np.sign(p[:, 0]) - 12 * L(p)[:, 0], 0 * n[:, 0]], -1), rim, jit=.06, lift=.003, turnby=.05)
    # рубаха
    wy = J['waist'][1] + .012; T = torso(s, .90, .92, 1.)
    def fsh(p):
        d = T(p); d = d + .012 * np.exp(-((p[:, 1] - wy) / .03) ** 2); d = smax(d, wy - .06 - p[:, 1], .02); d = smin(d, sleeve(s, p, (.066, .070, .036), .96, .016), .03); d = d + .0030 * folds(p, 1.); g = np.arctan2(p[:, 0], p[:, 2]); d = d + .0022 * np.sin(g * 22) * bump(p[:, 1:2], (s.nb - .03,), (.035,)); return smax(d, -cap(p, (0, s.nb - .012, .002), (0, s.nb + .2, .01), .053), .008)
    white = hexc('#c6baa6'); red = hexc('#b02a22'); st = lambda p, n: mix(white, hexc('#8a8590'), .55 * step(.1, .9, -folds(p))); arms = ('armL', 'foreL', 'armR', 'foreR'); band = lambda p, n: (sleeve_t(s, p)[1] < .10) & (np.abs(sleeve_t(s, p)[0] - .21) < .085)
    sh = s.part(fsh, (-.53, wy - .08, -.19), (.53, s.nb + .05, .19), .0060, 1000, lambda p, n: mix(st(p, n), red, .8 * band(p, n)), ('pelvis', 'waist', 'chest', 'neck') + arms); s.cover(sh, .035, .042, .0145, st, along(s), jit=.05); s.cover(sh, .060, .055, .0060, lambda p, n: np.repeat(hexc('#757182')[None], len(p), 0), along(s), lambda p, n: folds(p) < -.45, jit=.08, lift=.002, turnby=.3); s.cover(sh, .060, .045, .0070, lambda p, n: np.repeat(hexc('#e4d7c0')[None], len(p), 0), along(s), lambda p, n: folds(p) > .5, jit=.04, lift=.002, turnby=.3)
    cuff = lambda p, n: np.cross(n, limbflow(s, p)); stitch(s, sh, band, '#b02a22', .0165, .017, .0070, cuff, lift=.003); stitch(s, sh, lambda p, n: band(p, n) & (np.abs(np.sin(sleeve_t(s, p)[0] * 55)) > .72), '#1f2430', .021, .009, .0035, limb_diag(s), lift=.005); stitch(s, sh, lambda p, n: (sleeve_t(s, p)[1] < .1) & (np.abs(sleeve_t(s, p)[0] - .95) < .020), '#b02a22', .014, .010, .0046, cuff); stitch(s, sh, lambda p, n: (np.hypot(p[:, 0], p[:, 2]) < .098) & (p[:, 1] > s.nb - .035) & (n[:, 1] > -.2), '#b02a22', .014, .010, .0042, lambda p, n: np.cross(n, V(0, 1, 0)))
    # понёва и передник
    y0, y1 = wy + .012, .075 * s.H; wool = hexc('#27304a')
    fsk = lambda p: tail(p, y0, y1, .112, .092, .262, .238, 11, .0135, .4); check = lambda p: ((np.sin(np.arctan2(p[:, 0], p[:, 2]) * 13) > .90) | (np.sin(p[:, 1] * 62) > .90)); hem = lambda p: np.abs(p[:, 1] - y1 - .055) < .028
    sk = s.part(fsk, (-.33, y1 - .02, -.31), (.33, y0 + .02, .31), .0072, 760, lambda p, n: mix(mix(wool, hexc('#8c8f9a'), .35 * check(p)), hexc('#a02a22'), .9 * hem(p)), ('pelvis',), skirt=(y0 - .02, y1 + .25, 1.)); down = lambda p, n: np.stack([p[:, 0] * .25, -np.ones(len(p)), p[:, 2] * .25], -1); front = lambda p: (np.abs(p[:, 0]) < .098 + .05 * (y0 - p[:, 1])) & (p[:, 2] > 0) & (p[:, 1] > y1 + .20); side = lambda p, n: (n[:, 1] > -.5) & ~front(p)
    s.cover(sk, .046, .072, .0185, lambda p, n: mix(np.where(hem(p)[:, None], hexc('#a02a22'), wool), hexc('#4a5676'), .5 * step(.0, .9, np.sin(np.arctan2(p[:, 0], p[:, 2]) * 11 + .4))) , down, side, jit=.11, turnby=.10)
    th = np.linspace(0, 2 * np.pi, 27)[:-1]; ys = np.arange(y1 + .12, y0 - .03, .085); grid_ = []      # клетка: светлые нити поверх шерсти
    def onskirt(t, y, ln, wd, d, col, lift=.004): p0 = np.stack([np.sin(t) * .45, y, np.cos(t) * .45], -1).astype(F4); u = -np.stack([np.sin(t), 0 * t, np.cos(t)], -1).astype(F4); q = p0.copy(); [q.__iadd__(u * np.clip(fsk(q), -.02, .1)[:, None] * .9) for _ in range(40)]; n = slope(fsk, q, .004); keep = ~front(q); q, n = q[keep], n[keep]; s.dab(q + n * lift, d(q, n), n, ln, wd, np.clip(hexc(col) * (1 + r.normal(0, .12, (len(q), 1))), 0, 1), s.bind(q, ('pelvis',), (y0 - .02, y1 + .25, 1.)))
    T_, Y_ = np.meshgrid(th, ys + .04); onskirt(T_.ravel(), Y_.ravel(), .050, .0028, down, '#9a9aa0'); T_, Y_ = np.meshgrid(th + .12, ys); onskirt(T_.ravel(), Y_.ravel(), .036, .0028, lambda p, n: np.cross(n, V(0, 1, 0)), '#a8584a'); T_, Y_ = np.meshgrid(np.linspace(0, 2 * np.pi, 34)[:-1], [y1 + .022, y1 + .088]); onskirt(T_.ravel(), Y_.ravel(), .030, .0048, lambda p, n: np.cross(n, V(0, 1, 0)), '#d8a24a')
    ap = hexc('#c98a34')
    fap = lambda p: smax(fsk(p) - .0150, np.maximum(np.abs(p[:, 0]) - (.095 + .05 * (y0 - p[:, 1])), np.maximum(y1 + .215 - p[:, 1], .0123 - p[:, 2])), .004); at_ = lambda p, n: mix(ap, hexc('#8a4a20'), .5 * step(.2, .9, np.sin(np.arctan2(p[:, 0], p[:, 2]) * 11 + .4 + 3.1))); pa = s.part(fap, (-.17, y1 + .19, -.02), (.17, y0 + .02, .28), .0050, 300, lambda p, n: mix(at_(p, n), red, .85 * (np.abs(p[:, 1] - y1 - .26) < .022)), ('pelvis',), skirt=(y0 - .02, y1 + .25, 1.)); outer = lambda p, n: fsk(p) > .010; q = s.parts[-2]; v = q['v']; hid = (np.abs(v[:, 0]) < .067 + .05 * (y0 - v[:, 1])) & (v[:, 2] > 0) & (v[:, 1] > y1 + .245) & (v[:, 1] < y0 - .03); q['t'] = q['t'][~hid[q['t']].all(1)]; s.cover(pa, .036, .058, .0150, at_, down, outer, jit=.08, turnby=.08)
    for y, c_ in ((y1 + .245, '#b02a22'), (y1 + .268, '#f0e4c8'), (y1 + .291, '#b02a22'), (y1 + .335, '#27304a')): s.cover(pa, .017, .014, .0062, lambda p, n: np.repeat(hexc(c_)[None], len(p), 0), lambda p, n: np.cross(n, V(0, 1, 0)), lambda p, n: outer(p, n) & (np.abs(p[:, 1] - y) < .008), jit=.06, turnby=.04, lift=.003)
    s.ring(wy + .004, .106, .086, .030, .010, hexc('#7c1f22'), bone='pelvis')
    # бусы
    for R0, y, m in ((.070, s.nb - .034, 24), (.082, s.nb - .062, 26)):
        a = np.linspace(-1.75, 1.75, m); q = np.stack([np.sin(a) * R0, y + .050 * (1 - np.cos(a)) * .5, np.cos(a) * R0 + .30], -1).astype(F4); u = V(0, 0, -1); [q.__iadd__(u * np.clip(np.minimum(fsh(q), s.head(q)), -.02, .1)[:, None] * .9) for _ in range(50)]; n = np.tile(V(0, .2, 1), (m, 1)); ok = q[:, 2] > -.03; s.dab(q[ok] + V(0, 0, .006), np.tile(V(1, .6, 0), (ok.sum(), 1)), unit(n[ok]), .0072, .0066, hexc('#c8372c' if y > s.nb - .05 else '#e0a840') * (1 + r.normal(0, .1, (ok.sum(), 1))), s.bind(q[ok], ('chest', 'neck')))
    shoe = hexc('#2e2320')
    def fft(p):
        d = None
        for q in 'LR': a = J['foot' + q]; e = smin(ell(p, a + V(0, -.040, .062), (.040, .038, .112)), cap(p, a + V(0, -.02, -.012), a + V(0, .10, -.006), .040, .043), .03); e = smax(e, .004 - p[:, 1], .01); d = e if d is None else np.minimum(d, e)
        return d
    ft = s.part(fft, (-.17, -.01, -.10), (.17, .24, .20), .006, 200, lambda p, n: mix(shoe, hexc('#a02a22'), .9 * (p[:, 1] > .165)), ('shinL', 'footL', 'shinR', 'footR')); s.cover(ft, .026, .026, .0085, lambda p, n: np.repeat(shoe[None] * 1.4, len(p), 0), lambda p, n: np.tile(V(0, -.3, 1), (len(p), 1)), jit=.2)
    s.hand('L', 1.2); s.hand('R', .75)
    # коромысло: ноль на плечах позади шеи
    u = np.linspace(-1, 1, 15); y = .035 - .105 * np.abs(u) ** 2.2 + .035 * np.exp(-((np.abs(u) - 1) / .06) ** 2); s.tube(np.stack([u * .74, y, -.035 * (1 - u * u) + .03 * u * u], -1), np.interp(np.abs(u), [0, .25, 1], [.024, .020, .013]), np.interp(np.abs(u), [0, .25, 1], [.017, .017, .013]), hexc('#a5804f'), 'prop1', 7, (0, 0, 1)); s.bucket('prop2'); s.bucket('prop3'); return s

def limb_diag(s): return lambda p, n: limbflow(s, p) + np.cross(n, limbflow(s, p)) * np.where(np.sin(p[:, 2] * 140) > 0, 1, -1)[:, None]


# ================================================================ мальчишка: соломенные вихры, веснушки, длинная синяя рубаха, босиком, в руке хворостина
def mal():
    s = Man('mal'); S, hc = s.S, s.hc; J = s.J; body, at, loc, line = s.do_head(lambda q: (q[:, 1] > .062) | ((q[:, 2] < .012) & (q[:, 1] > -.01) & (np.abs(q[:, 0]) < .075))); L = loc; hair = hexc(s.hair); r = s.rng
    fringe = lambda x: .046 + .007 * np.sin(x * 75 + .7) + .10 * np.abs(x)      # нижний край чёлки
    def fh(p):
        q = L(p); a = np.c_[np.abs(q[:, 0]), q[:, 1:]].astype(F4); g = np.sin(q[:, 0] * 95 + 1) * np.cos(q[:, 1] * 60 + q[:, 2] * 40); d = smin(ell(a, (0, .038, -.018), (.0885, .099, .110)), s.skull(q) - .010, .01) + .0030 * g; low = -.050 + (fringe(q[:, 0]) + .050) * step(.012, .045, q[:, 2] + .25 * (np.abs(q[:, 0]) - .06).clip(0)); d = smax(d, low - q[:, 1], .007); d = smax(d, -ell(a, (.098, -.014, .002), (.024, .030, .024)), .010); return d * S
    ht = lambda p, n: mix(hair, hexc('#a67f45'), .75 * step(.0, .8, -folds(p * 3))); hb = s.part(fh, at((-.12, -.08, -.15)), at((.12, .16, .12)), .0032, 520, ht, ('head',), HAIR, wn=.015)
    def hf(p, n): q = L(p) - V(.012, .10, -.050); g = np.stack([q[:, 0], q[:, 1] * .9 - .06, q[:, 2]], -1); return g + .02 * np.sin(p[:, [1, 2, 0]] * 90)
    s.cover(hb, .0112, .027, .0056, lambda p, n: mix(ht(p, n), hexc('#f0d79c'), .5 * (r.random(len(p)) > .55)), hf, jit=.12, flag=3, turnby=.32, lift=.003)
    m = 16; x = np.linspace(-.05, .05, m); q = np.stack([x, fringe(x) + .010, np.full(m, .2)], -1).astype(F4); q, n, _ = s.cast(lambda p: fh(at(p)) / S, q, (0, 0, -1)); s.dab(at(q + n * .002 + V(0, .004, 0)), np.stack([x * 5 + .30, -np.ones(m), .1 + 0 * x], -1).astype(F4), n, .017 * S, .0048 * S, hair * (.85 + .35 * r.random((m, 1))), s.bind(at(q), ('head',)), 3)
    # рубаха до колен
    by = .60 * s.H; ty = .325 * s.H; T = torso(s, .98, 1.02)
    def fsh(p):
        d = T(p); d = d + .009 * np.exp(-((p[:, 1] - by) / .018) ** 2) - .008 * np.exp(-((p[:, 1] - by - .045) / .03) ** 2); d = smax(d, by - .02 - p[:, 1], .02); d = smin(d, tail(p, by + .02, ty, .092, .076, .158, .136, 7, .0085, .3), .012); d = smin(d, sleeve(s, p, (.045, .043, .036), .93), .024) + .0024 * folds(p * 1.35); return smax(d, -cap(p, (0, s.nb - .008, -.006), (0, s.nb + .2, .0), .043), .006)
    blue = hexc('#6f8fa6'); f = lambda p: folds(p * 1.35); st = lambda p, n: mix(blue, hexc('#4a617c'), .7 * step(.0, .9, -f(p))); arms = ('armL', 'foreL', 'armR', 'foreR'); sh = s.part(fsh, (-.42, ty - .02, -.17), (.42, s.nb + .04, .17), .0050, 900, st, ('pelvis', 'waist', 'chest', 'neck') + arms, skirt=(by - .01, ty + .06, 1.)); s.cover(sh, .029, .034, .0118, st, along(s), jit=.07); s.cover(sh, .048, .042, .0052, lambda p, n: np.repeat(hexc('#40536c')[None], len(p), 0), along(s), lambda p, n: f(p) < -.4, jit=.1, lift=.002, turnby=.3); s.cover(sh, .046, .035, .0060, lambda p, n: np.repeat(hexc('#a3bccb')[None], len(p), 0), along(s), lambda p, n: f(p) > .45, jit=.06, lift=.002, turnby=.3)
    stitch(s, sh, lambda p, n: (np.hypot(p[:, 0], p[:, 2]) < .075) & (p[:, 1] > s.nb - .035) & (n[:, 1] > -.2), '#d8c9a4', .012, .009, .0036, lambda p, n: np.cross(n, V(0, 1, 0))); w0 = V(-.085, ty + .11, .13)      # заплата
    s.cover(sh, .017, .018, .0085, lambda p, n: np.repeat(hexc('#8d7a56')[None], len(p), 0), lambda p, n: np.tile(V(1, .2, 0), (len(p), 1)), lambda p, n: (np.abs(p[:, 0] - w0[0]) < .030) & (np.abs(p[:, 1] - w0[1]) < .034) & (p[:, 2] > .02), jit=.09, turnby=.05, lift=.004); s.ring(by, .086, .070, .014, .008, hexc('#b99a62')); 
    skin = hexc('#c58c68')
    def flg(p):
        d = None
        for q in 'LR': h, k, a = J['thigh' + q], J['shin' + q], J['foot' + q]; c = k + (a - k) * .32 + V(0, 0, -.010); e = path(p, [h, k, c, a], (.050, .034, .033, .0215), .014); fo = smin(ell(p, a + V(0, -.030, .045), (.030, .021, .078)), ell(p, a + V(0, -.034, -.008), (.0235, .024, .028)), .02); e = smin(e, fo, .018); e = smax(e, .003 - p[:, 1], .004); d = e if d is None else np.minimum(d, e)
        return d
    lt = lambda p, n: mix(mix(skin, hexc('#8d5a42'), .55 * step(.10, .03, p[:, 1])), hexc('#b9583f'), .30 * bump(p[:, 1:2], (J['shinL'][1],), (.03,))); lg = s.part(flg, (-.13, -.01, -.10), (.13, .56 * s.H, .14), .0045, 420, lt, ('pelvis', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'), SKIN); s.cover(lg, .024, .032, .0085, lt, lambda p, n: np.where(p[:, 1:2] < .05, V(0, -.2, 1), V(0, -1, 0)), lambda p, n: p[:, 1] < ty + .06, jit=.07, flag=0)
    s.hand('L', .55); s.hand('R', 1.2); s.tube([(0, 0, -.10), (.006, 0, .2), (-.01, .012, .5), (.02, .05, .86)], (.0068, .006, .0045, .002), (.0068, .006, .0045, .002), hexc('#7d6240'), 'prop1', 5, (0, 1, 0)); a = np.array([(0, .04, .80), (.05, .07, .88), (-.02, .02, .74), (-.06, .05, .82)], F4); W = np.zeros((4, NB), F4); W[:, B['prop1']] = 1; s.dab(a, np.array([(.5, .3, .8), (.7, .2, .5), (-.8, .2, .5), (-.6, .4, .6)], F4), np.tile(V(0, 1, .2), (4, 1)), .030, .011, hexc('#7f9a48'), W); return s


def make(name): return globals()[name]()
if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True); names = sys.argv[2].split(',') if len(sys.argv) > 2 else list(WHO)
    with ProcessPoolExecutor(3) as ex: men = list(ex.map(make, names))
    pk = Pack(); pk.meta('bones', BONES)
    for m in men: m.finish(pk)
    pk.meta('who', names); pk.save(os.path.join(out, 'lyudi.bin'))

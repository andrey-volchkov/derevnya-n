"""Гриша: рубаха, порты, онучи, лапти, шапка и борода поверх готового тела (telo.py), потом мазки по всей поверхности и запечённая ходьба.
  python персонажи/prep/grisha.py ПАКЕТ_ANNY ПАПКА_GLTF ВЫХОД    даёт lyudi.bin и lyudi.jpg. Одежда раздута из самого тела и привязана к тем же костям, поэтому в шаге не отстаёт."""
import os, sys, time
import igl, trimesh, xatlas
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter, label, map_coordinates
from scipy.spatial import cKDTree
from lepka import F4, V, Pack, bump, cap, ell, fewer, grid, hexc, mix, pack, scatter, seg, shade, slope, smax, smin, step, unit
from telo import BONES, ID, NAMES, Body, Clip, pose, walk

H = 1.72; LODS = (5800, 1600, 440); SCALE = (1., .52, .27); WIDE = 1024
LINEN, FOLD = hexc('#cdbfa4'), hexc('#94887c'); RED = hexc('#a83428'); PORTS, STRIPE = hexc('#4f5f7c'), hexc('#8e97a3'); WRAP, CORD = hexc('#c2b498'), hexc('#6d5238'); BAST = hexc('#b58b4e'); SKIN = hexc('#cb9069'); GINGER = hexc('#a5552a'); BEARD = hexc('#8f5a30')


class Field:
    """расстояние до сетки, посчитанное в узлах решётки. soft: сгладить на столько метров"""
    def __init__(s, v, t, lo, hi, h, soft=0.): s.lo, s.h = V(*lo), h; n = np.ceil((V(*hi) - s.lo) / h).astype(int) + 1; q = np.stack(np.meshgrid(*[np.arange(k) for k in n], indexing='ij'), -1).reshape(-1, 3) * h + s.lo; d = igl.signed_distance(q.astype(float), v.astype(float), t.astype(np.int64), sign_type=igl.SIGNED_DISTANCE_TYPE_FAST_WINDING_NUMBER)[0]; s.g = d.reshape(n).astype(F4); s.g = gaussian_filter(s.g, soft / h) if soft else s.g
    def soft(s, m): r = object.__new__(Field); r.lo, r.h, r.g = s.lo, s.h, gaussian_filter(s.g, m / s.h) if m else s.g; return r
    def shut(s, m):
        """залепить щели и полости уже 2m: ноздри, рот"""
        out, _ = label(s.g > m); out = out == out[0, 0, 0]; r = s.soft(0); r.g = np.where(out, s.g, np.minimum(s.g, m + s.h * 1.1 - distance_transform_edt(~out) * s.h)).astype(F4); return r
    def __call__(s, p): return map_coordinates(s.g, ((p - s.lo) / s.h).T, order=1, mode='nearest')


def folds(p, k=1.):
    """мягкий шум складок, вытянутый вниз"""
    q = p * V(1, .38, 1) * k; return (np.sin(q[:, 0] * 41 + 2.1 * np.sin(q[:, 1] * 31) + 1.3) * np.cos(q[:, 2] * 37 + 1.7 * np.sin(q[:, 0] * 23 + q[:, 1] * 17)) + .5 * np.sin(q[:, 0] * 83 - q[:, 2] * 71 + q[:, 1] * 47)) / 1.5


class Grisha:
    def __init__(s, src, gltf):
        s.b = b = Body(src, {'macrodetails/caucasian-male-young': 1, 'macrodetails/universal-male-young-averagemuscle-averageweight': .75, 'macrodetails/universal-male-young-averagemuscle-minweight': .25}, H, curl=1.05); s.parts = []; s.lines = []; s.rng = np.random.default_rng(5)
        s.d0 = Field(b.v, b.t, (-.62, -.03, -.20), (.62, 1.78, .42), .010); s.d1 = s.d0.soft(.012); s.d2 = s.d0.soft(.022); s.tree = cKDTree(b.v); J = s.J = {n: b.j[ID[n]] for n in NAMES}
        eye = b.full[14598:14742]; s.eye = V(0, eye[:, 1].mean(), eye[:, 2].max()); lo = b.v[(np.abs(b.v[:, 0]) < .01) & (b.v[:, 2] > J['head'][2] + .03) & (b.v[:, 1] > J['neck_01'][1] - .02)]; s.chin = V(0, s.eye[1] - .118, lo[:, 2].max() - .03); s.hc = V(0, s.eye[1] + .012, s.eye[2] - .092)
        s.hd = Field(b.v, b.t, (-.14, 1.36, -.14), (.14, 1.78, .20), .004).shut(.014); s.hs = s.hd.soft(.006); s.hb = s.hd.soft(.016)
        s.shirt(); s.legs(); s.feet(); s.hands(); s.face(); s.hat()

    def weights(s, p, smooth=16):
        d, i = s.tree.query(p, smooth); k = 1 / (d + .004) ** 2; return (s.b.w[i] * (k / k.sum(1, keepdims=True))[..., None]).sum(1)
    def add(s, name, f, lo, hi, h, share, tone, w, drop=None, mesh=None):
        v, t = mesh or grid(f, lo, hi, h); n = slope(f, v, h * .9)
        if drop is not None: t = t[~drop(v)[t].all(1)]; t, (v, n) = pack(t, v, n)
        s.parts.append(dict(name=name, v=v, n=n, t=t, w=w(v), tone=tone, share=share)); return s.parts[-1]
    def relax(s, part, times=14):
        """размыть привязку по соседям, чтобы ткань тянулась ровно"""
        t = part['t']; e = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]); w = part['w']; c = np.bincount(e.ravel(), minlength=len(w)).astype(float)[:, None]
        for _ in range(times): a = np.zeros_like(w); np.add.at(a, e[:, 0], w[e[:, 1]]); np.add.at(a, e[:, 1], w[e[:, 0]]); w = .4 * w + .6 * a / np.maximum(c, 1)
        part['w'] = w / w.sum(1, keepdims=True)

    # ------------------------------------------------------------ рубаха навыпуск, подпоясана
    def shirt(s):
        J = s.J; belt = s.belt = J['spine_01'][1] + .012; hem = s.hem = .735; neck = J['neck_01'] + V(0, -.012, -.004)
        def f(p):
            y = p[:, 1]; out = .016 + .016 * step(1.36, 1.15, y) + .010 * bump(p[:, 1:2], (belt + .055,), (.045,)); arm = np.maximum(seg(p, J['upperarm_l'], J['lowerarm_l'])[1] * (p[:, 0] > 0), seg(p, J['upperarm_r'], J['lowerarm_r'])[1] * (p[:, 0] < 0)); out = out + .006 * arm
            d = s.d2(p) - out; d = d + .011 * bump(p[:, 1:2], (belt,), (.017,)) - .0055 * folds(p) * step(1.40, 1.25, y)
            for q, sg in (('l', 1), ('r', -1)):      # рукав: просторный, собран у запястья
                a, w = J['lowerarm_' + q], J['hand_' + q]; r, h = seg(p, a, w); u = unit(w - a); far = (p - w) @ u; d = smin(d, smax(r - (.058 + .006 * np.sin(h * 3.1) - .020 * step(.72, 1., h)) - .003 * folds(p, 1.6), far + .012, .012), .02); d = smax(d, far + .012, .010)
            k = np.clip((belt - y) / (belt - hem), 0, 1.2); e = np.hypot(p[:, 0] / (.158 + .062 * k), (p[:, 2] - .010) / (.118 + .055 * k)); a = np.arctan2(p[:, 0], p[:, 2]); tail = smin((e - 1) * (.135 + .05 * k), s.d2(p) + .3 * step(.29, .36, np.abs(p[:, 0])) - .020 - .020 * k, .05) - (.006 * np.sin(a * 9 + 1) + .004 * np.sin(a * 17 + 2)) * k; tail = smax(tail, y - belt + .01, .02)
            d = smin(smax(d, belt - .015 - y, .015), tail, .014); d = smax(d, hem + .008 * np.sin(a * 3 + 1) - y, .006)
            d = d - .007 * step(.014, .010, np.abs(y - belt)); collar = cap(p, neck, neck + V(0, .040, .004), .064, .060); d = smin(d, collar, .012); return smax(d, y - neck[1] - .038 - .15 * (.02 - p[:, 2]).clip(-.05, .05), .005)
        def tone(p, n): return mix(LINEN, FOLD, .62 * step(.0, .95, -folds(p)) + .30 * step(.2, -.8, n[:, 1]))
        def w(p):
            # подол висит на тех же бёдрах, что и порты под ним, а посередине поровну на обоих: ноги его не протыкают
            w = s.weights(p); L, R_ = ID['thigh_l'], ID['thigh_r']; body = np.hypot(p[:, 0], p[:, 2]) < .30; k = (step(belt, belt - .10, p[:, 1]) * body)[:, None]; low = np.zeros_like(w); g = step(J['thigh_l'][1] + .05, hem + .02, p[:, 1]); side = step(-.10, .10, p[:, 0]); low[:, L] = g * side; low[:, R_] = g * (1 - side); low[:, ID['pelvis']] = 1 - g; return w * (1 - k) + low * k
        q = s.add('рубаха', f, (-.62, hem - .03, -.24), (.62, neck[1] + .08, .32), .0068, .36, tone, w); s.relax(q, 24); ring = lambda c, r, y, m=64: np.stack([c[0] + r * np.sin(np.arange(m + 1) / m * 2 * np.pi), np.full(m + 1, y), c[2] + r * np.cos(np.arange(m + 1) / m * 2 * np.pi)], -1)
        for dy in (-.008, 0, .008): s.lines.append(('рубаха', ring((0, 0, 0), .2, belt + dy, 40), .0052, RED * (1.12 if dy > 0 else .92), .045))
        for x, k in ((.085, .17), (.103, .21)): s.lines.append(('рубаха', np.array([(x, belt, .16), (x + .012, belt - k * .5, .19), (x + .006, belt - k, .20)]), .0055, RED, .035))
        s.lines.append(('рубаха', np.array([(.034, neck[1] + .03, .10), (.036, 1.32, .16), (.036, 1.20, .17)]), .0070, RED, .022))
        for dy in (.006, .020, .032): s.lines.append(('рубаха', ring(neck, .068, neck[1] + dy, 36), .0062, RED * (.95 + .1 * (dy > .01)), .022))
        for dy in (.016, .027): s.lines.append(('рубаха', ring((0, 0, .01), .26, hem + dy, 90), .0036, RED, .012))
        for q in 'lr': a, w_ = J['lowerarm_' + q], J['hand_' + q]; u = unit(w_ - a); x = unit(np.cross(u, V(0, 1, 0))); z = np.cross(u, x); t = np.arange(29) / 28 * 2 * np.pi; [s.lines.append(('рубаха', w_ - u * k + .055 * (np.cos(t)[:, None] * x + np.sin(t)[:, None] * z), .0055, RED, .018)) for k in (.020, .031, .042)]

    def legs(s):
        J = s.J; tie = s.tie = J['calf_l'][1] - .085
        def f(p): y = p[:, 1]; d = s.d2(p) - .024 - .008 * bump(p[:, 1:2], (tie + .055,), (.045,)) - .004 * folds(p, 1.2) + .012 * step(tie + .012, tie - .01, y); return smax(smax(d, y - .90, .01), tie - .02 - y, .008)
        def tone(p, n): a = np.arctan2(p[:, 2], np.abs(p[:, 0]) - .13); return mix(mix(PORTS, STRIPE, .5 * step(.6, .9, np.sin(a * 13))), PORTS * .60, .6 * step(.1, .9, -folds(p, 1.2)))
        s.relax(s.add('порты', f, (-.34, tie - .05, -.18), (.34, .93, .20), .0068, .15, tone, s.weights, lambda v: v[:, 1] > s.hem + .055), 10)
        def g(p): y = p[:, 1]; d = s.d1(p) - .013 - .0025 * np.sin(y * 150 + np.arctan2(p[:, 2], np.abs(p[:, 0]) - .17) * 1.) ; return smax(smax(d, y - tie - .012, .008), .055 - y, .006)
        def wrap(p, n): a = np.arctan2(p[:, 2] - .02, np.abs(p[:, 0]) - .17); return mix(WRAP, FOLD * .92, .7 * step(.1, .95, np.sin(p[:, 1] * 150 + a)))
        s.relax(s.add('онучи', g, (-.32, .03, -.14), (.32, tie + .04, .18), .0062, .10, wrap, s.weights), 6)
        for q in 'lr':
            y = np.linspace(.075, tie - .004, 60); k = ((y - J['foot_' + q][1]) / (J['calf_' + q][1] - J['foot_' + q][1]))[:, None]; c = J['foot_' + q] + (J['calf_' + q] - J['foot_' + q]) * k; c[:, 1] = y
            for sg in (1, -1): t = sg * (y - .075) * 26 + .4; s.lines.append(('онучи', c + .075 * np.stack([np.sin(t), 0 * t, np.cos(t)], -1), .0042, CORD, .024))
    def feet(s):
        J = s.J
        def f(p):
            d = None
            for q in 'lr': a, t = J['foot_' + q], J['ball_' + q]; e = smin(ell(p, (t[0], .034, t[2] + .012), (.050, .036, .078)), ell(p, (a[0], .040, a[2] - .006), (.040, .046, .062)), .05); e = smin(e, s.d2(p) - .010, .02); d = e if d is None else np.where(np.abs(p[:, 0] - a[0]) < .15, np.minimum(d, e), d)
            return smax(smax(d, p[:, 1] - .092 + .30 * (p[:, 2] - .02).clip(0, .12), .010), -.006 - p[:, 1], .004)
        def tone(p, n): a = p[:, 0] * 95; b = p[:, 2] * 95; w = np.sin(a + b) * np.sin(a - b); return mix(BAST, BAST * .52, .8 * step(.05, .5, w) + .4 * step(.02, -.004, p[:, 1]))
        def w(p): w = s.weights(p, 24); ok = [ID[k + q] for k in ('foot_', 'ball_') for q in 'lr']; z = np.zeros_like(w); z[:, ok] = w[:, ok]; z[:, ID['foot_l']] += 1e-6 * (p[:, 0] > 0); z[:, ID['foot_r']] += 1e-6 * (p[:, 0] < 0); return z / z.sum(1, keepdims=True)
        s.relax(s.add('лапти', f, (-.30, -.02, -.10), (.30, .12, .26), .0055, .07, tone, w), 6)

    # ------------------------------------------------------------ кисти с готового тела как есть
    def hands(s):
        b = s.b; J = s.J; own = np.zeros(len(b.v), bool); [np.logical_or(own, (b.v - J['hand_' + q]) @ unit(J['hand_' + q] - J['lowerarm_' + q]) > -.040, out=own, where=(b.v[:, 0] * sg > .30)) for q, sg in (('l', 1), ('r', -1))]; t = b.t[own[b.t].all(1)]; n = trimesh.Trimesh(b.v, b.t, process=False).vertex_normals; t, (v, n, w) = pack(t, b.v.astype(F4), n.astype(F4), b.w)
        s.parts.append(dict(name='кисти', v=v, n=n, t=t, w=w, share=.13, tone=lambda p, n: mix(SKIN * .97, SKIN * V(.70, .52, .46), .5 * step(.0, .9, np.sin(p[:, 1] * 130 + p[:, 2] * 90)))))

    # ------------------------------------------------------------ голова: гладкое лицо без глаз и губ, волосы под горшок, короткая борода
    def face(s):
        e, c, hc = s.eye, s.chin, s.hc; J_ = s.J['neck_01'][1] - .035; c0 = c[1] + .006
        def skin(p): nose = smax(s.hd(p) - .0005, ell(p, (0, e[1] - .030, e[2] + .012), (.022, .040, .040)), .008); return smin(smin(s.hs(p), s.hb(p) - .003, .008), nose, .010)
        def beard(p):
            x = np.abs(p[:, 0]); y = p[:, 1] - c[1]; line = np.interp(x, [0, .010, .024, .036, .047, .058, .068], [.050, .049, .041, .030, .034, .062, .085]); thick = .0065 + .0075 * bump(np.c_[x, y], (0, .002), (.030, .024)) + .003 * bump(np.c_[x, y], (.012, .044), (.014, .006)); d = s.hs(p) - thick; d = smin(d, ell(p, (0, c[1] - .004, c[2] + .010), (.034, .028, .030)), .022); d = smax(d, y - line, .006); return smax(smax(d, hc[2] - .012 - p[:, 2], .008), -.036 - y, .010) + .0012 * np.sin(p[:, 0] * 260 + p[:, 1] * 60)
        def mop(p): d = s.hb(p) - .012 + .0018 * np.sin(np.arctan2(p[:, 0], p[:, 2]) * 26); low = e[1] - .056 + .052 * step(.0, .05, p[:, 2] - hc[2] - .008); return smax(smax(d, low - p[:, 1], .008), p[:, 2] - hc[2] - .050, .012)
        def f(p): return smax(smin(smin(skin(p), beard(p), .003), mop(p), .003), J_ - p[:, 1], .01)
        def kind(p): a, b, m = skin(p), beard(p), mop(p); return np.where(m < np.minimum(a, b), 2, np.where(b < a, 1, 0))
        def tone(p, n):
            x = np.abs(p[:, 0]); y = p[:, 1] - e[1]; front = step(.02, .05, p[:, 2] - hc[2]); m = lambda cx, cy, rx, ry: np.exp(-.5 * (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2)) * front; q = np.tile(SKIN, (len(p), 1)); q = mix(q, SKIN * V(1.14, 1.12, 1.08), .8 * m(0, -.018, .007, .024) + .35 * m(.030, -.030, .012, .010)); q = mix(q, hexc('#bd6a4c'), .55 * m(.042, -.040, .014, .013) + .40 * m(0, -.046, .010, .008))
            q = mix(q, SKIN * V(.50, .36, .31), (.80 * m(.031, .004, .017, .0115) + .35 * m(.0, .012, .040, .010)).clip(0, .85)); q = mix(q, SKIN * V(.62, .46, .40), .45 * m(.014, -.020, .005, .018) + .4 * m(.0, -.056, .013, .005)); q = mix(q, SKIN * .66, .6 * step(c0, c0 - .03, p[:, 1]) + .6 * step(.020, .040, y))
            hair = mix(BEARD, BEARD * V(.58, .50, .44), .65 * step(.0, .9, np.sin(p[:, 0] * 260 + np.sin(p[:, 1] * 70) * 2))); return np.where((kind(p) > 0)[:, None], hair, q)
        s.kind = kind; s.add('голова', f, (-.13, J_ - .02, -.15), (.13, H + .03, .19), .0042, .23, tone, s.mixw, lambda v: v[:, 1] > e[1] + .062)
    def mixw(s, p): w = np.zeros((len(p), len(NAMES))); k = step(s.J['neck_01'][1] + .015, s.chin[1] + .005, p[:, 1]); w[:, ID['head']] = k; w[:, ID['neck_01']] = 1 - k; return w

    def hat(s):
        e, hc = s.eye, s.hc; y0 = e[1] + .040; tilt = lambda p: p[:, 1] - y0 - .10 * (p[:, 2] - hc[2]) + .05 * p[:, 0]
        def f(p):
            y = tilt(p); a = np.arctan2(p[:, 0], p[:, 2] - hc[2]); band = smax(s.hb(p) - .034 - .0030 * np.sin(a * 17 + p[:, 1] * 90) - .002 * np.sin(a * 31 - p[:, 1] * 140), np.abs(y - .022) - .030, .024); crown = smin(ell(p, (0, y0 + .055, hc[2] - .012), (.094, .080, .106)), ell(p, (.020, y0 + .108, hc[2] - .030), (.066, .052, .076)), .05) + .0035 * folds(p, 1.6); return smin(smax(crown, -y, .01), band, .006)
        def tone(p, n): y = tilt(p); r = np.sin(np.arctan2(p[:, 0], p[:, 2] - hc[2]) * 31 + np.sin(p[:, 1] * 120) * 1.5); c = mix(GINGER * .66, GINGER * V(.42, .36, .36), .6 * step(.0, .9, -folds(p, 1.6))); return mix(c, mix(GINGER * 1.12, hexc('#cf8a48'), .7 * step(-.2, .9, r)), step(.056, .046, y))
        s.furry = lambda p: tilt(p) < .050; s.add('шапка', f, (-.17, y0 - .05, -.18), (.17, y0 + .20, .20), .0052, .09, tone, lambda p: np.eye(len(NAMES))[np.full(len(p), ID['head'])], lambda v: (s.hb(v) < .008))


# ---------------------------------------------------------------- мазки: краска ложится прямо на развёртку, силуэт остаётся чистым
def bristle(u, v, seed): a = np.sin(v * 19 + seed * 40) * .5 + np.sin(v * 43 + seed * 91) * .3 + np.sin(v * 7 + seed * 13) * .4; return step(1.0, .80, np.abs(v) + .06 * a) * step(1.0, .86, np.abs(u) + .16 * np.abs(a) + .05), a
STROKES = {'рубаха': [(.030, .062, .0190), (.020, .042, .0100)], 'порты': [(.022, .050, .0130), (.015, .034, .0075)], 'онучи': [(.015, .026, .0085)], 'лапти': [(.012, .018, .0060)], 'кисти': [(.010, .015, .0055)], 'голова': [(.0085, .0130, .0050), (.0060, .0100, .0032)], 'шапка': [(.0125, .022, .0072)]}
def along(name, p, n, g):
    down = np.tile(V(0, -1, 0), (len(p), 1)); r = np.linalg.norm
    if name == 'рубаха': o = np.where((np.abs(p[:, 0]) > .20)[:, None], np.where(p[:, :1] > 0, g.J['hand_l'] - g.J['upperarm_l'], g.J['hand_r'] - g.J['upperarm_r']), down); return o.astype(F4)
    if name == 'онучи': return np.cross(n, V(0, 1, 0)) + V(0, .45, 0)
    if name == 'лапти': return np.where((np.sin(p[:, :1] * 95 + p[:, 2:] * 95) > 0), V(1, 0, 1), V(1, 0, -1))
    if name == 'кисти': return np.where(p[:, :1] > 0, g.J['hand_l'] - g.J['lowerarm_l'], g.J['hand_r'] - g.J['lowerarm_r']).astype(F4)
    if name == 'голова': x = p[:, 0]; k = g.kind(p)[:, None]; skin = np.where((p[:, 1:2] > g.eye[1] - .008) & (p[:, 1:2] < g.eye[1] + .026), V(1, 0, 0), np.stack([np.sign(x) * .5, -np.ones(len(p)), 0 * x], -1)); return np.where(k > 0, down + np.stack([x * 5, 0 * x, (p[:, 2] - g.hc[2]) * 3], -1), skin)
    if name == 'шапка': band = g.furry(p)[:, None]; return np.where(band, down + n * .3 + V(.5, 0, 0), np.cross(n, V(0, 1, 0)) + V(0, .5, 0))
    return down


def paint(g, P, N, who, rng):
    """цвет каждой точки развёртки: подмалёвок и мазки поверх, в один слой за другим"""
    C = np.zeros_like(P); total = 0; surf = [cKDTree(q['v']) for q in g.parts]
    for k, part in enumerate(g.parts):
        own = np.flatnonzero(who == k); p, n = P[own], N[own]; c = part['tone'](p, n) * .80; tree = cKDTree(p); name = part['name']
        for gap, ln, wd in STROKES[name]:
            q, m = scatter(part['v'], part['n'], part['t'], gap * .72, rng); o = rng.permutation(len(q)); q, m = q[o], m[o]; total += len(q); d = along(name, q, m, g); d = unit(d - m * (d * m).sum(1, keepdims=True)); a = rng.normal(0, .22, len(q))[:, None]; b = np.cross(m, d); d = d * np.cos(a) + b * np.sin(a); b = np.cross(m, d); col = part['tone'](q, m); jit = .04 if name in ('голова', 'кисти') else .075; col = col * (1 + rng.normal(0, jit, (len(q), 1))) * (1 + rng.normal(0, jit * .45, (len(q), 1)) * V(1, .1, -1)); L = ln * rng.uniform(.65, 1.25, len(q)); W = wd * rng.uniform(.7, 1.3, len(q)); near = tree.query_ball_point(q, np.hypot(L, W))
            for i, l in enumerate(near):
                if not l: continue
                l = np.array(l); r = p[l] - q[i]; u, v = r @ d[i] / L[i], r @ b[i] / W[i]; al, h = bristle(u, v, rng.random()); al = al * ((n[l] @ m[i]) > .25) * .93; c[l] += (np.clip(col[i] * (1 + .10 * h[:, None]), 0, 1) - c[l]) * al[:, None]
        # отделка: пояс, вышивка, шнур онучей. Мазки идут один за другим вдоль линии, прижатой к поверхности
        for nm, pts, wd, col, ln in g.lines:
            if nm != name: continue
            pts = np.asarray(pts, float); cum = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]; m = max(2, int(cum[-1] / (ln * 1.15))); at = np.stack([np.interp((np.arange(m) + .5) / m * cum[-1], cum, pts[:, i]) for i in range(3)], -1); nx = np.stack([np.interp((np.arange(m) + .6) / m * cum[-1], cum, pts[:, i]) for i in range(3)], -1); i0 = surf[k].query(at)[1]; q0, m0 = part['v'][i0], part['n'][i0]; total += m
            for a, d, e in zip(q0, nx - at, m0): d = unit(d - e * (d @ e)); b = np.cross(e, d); l = tree.query_ball_point(a, np.hypot(ln, wd)); l = np.array(l, int); r = p[l] - a; al, h = bristle(r @ d / (ln * .72), r @ b / wd, rng.random()); al = al * ((n[l] @ e) > .1); c[l] += (np.clip(col * rng.uniform(.86, 1.12) * (1 + .10 * h[:, None]), 0, 1) - c[l]) * al[:, None]
        C[own] = c
    print('мазков в краске:', total); return np.clip(C, 0, 1)


def bake(g, out):
    """три сетки (вблизи, подальше, вдали) на одной развёртке, краска в картинку"""
    V_, N_, W_, K_ = (np.concatenate([q[k] if k != 'k' else np.full(len(q['v']), i) for i, q in enumerate(g.parts)]) for k in ('v', 'n', 'w', 'k')); at = np.cumsum([0] + [len(q['v']) for q in g.parts]); A = xatlas.Atlas(); mesh = []
    for l, (cnt, sc) in enumerate(zip(LODS, SCALE)):
        T = np.concatenate([fewer(q['v'], q['n'], q['v'] * 0, q['t'], cnt * q['share'], .012 if l < 2 else .03, 0) + a for q, a in zip(g.parts, at)]).astype(np.uint32); T, (v, n, w, k) = pack(T, V_, N_, W_, K_); mesh.append((v, n, w, k, T)); A.add_mesh((v * sc).astype(F4), T, n.astype(F4))
    co, po = xatlas.ChartOptions(), xatlas.PackOptions(); co.max_iterations = 2; co.normal_deviation_weight = 1.2; po.resolution = WIDE; po.padding = 5; po.bilinear = True; lo, hi = 60., 700.
    for _ in range(9):      # подобрать самый мелкий масштаб, при котором всё помещается в один лист
        po.texels_per_unit = (lo + hi) / 2; B = xatlas.Atlas(); [B.add_mesh((m[0] * sc).astype(F4), m[4], m[1].astype(F4)) for m, sc in zip(mesh, SCALE)]; B.generate(co, po)
        if B.atlas_count == 1 and max(B.width, B.height) <= WIDE: lo = po.texels_per_unit; best = B
        else: hi = po.texels_per_unit
    print(f'развёртка {best.width}x{best.height}, точек на метр {lo:.0f}, занято {best.utilization * 100:.0f}%'); P = np.zeros((WIDE, WIDE, 3), F4); N = P.copy(); who = np.full((WIDE, WIDE), -1); L = []
    for l, m in enumerate(mesh):
        r, t, uv = best[l]; uv = uv * V(best.width, best.height) / WIDE; v, n, w, k = (a[r] for a in m[:4]); L.append((v, n, w, k, uv, t)); q = uv[t] * WIDE
        for f in range(len(t)):
            a, b, c = q[f]; x0, y0 = np.floor(q[f].min(0) - 1).astype(int).clip(0); x1, y1 = np.ceil(q[f].max(0) + 1).astype(int).clip(0, WIDE - 1); X, Y = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); D = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
            if abs(D) < 1e-9: continue
            u = ((b[1] - c[1]) * (X + .5 - c[0]) + (c[0] - b[0]) * (Y + .5 - c[1])) / D; z = ((c[1] - a[1]) * (X + .5 - c[0]) + (a[0] - c[0]) * (Y + .5 - c[1])) / D; e = 1 - u - z; tol = 1.0 / max(np.sqrt(abs(D)), 1); ok = (u > -tol) & (z > -tol) & (e > -tol) & ((who[Y, X] < 0) | ((u >= 0) & (z >= 0) & (e >= 0))); B_ = np.stack([u, z, e], -1)[ok]; yy, xx = Y[ok], X[ok]; P[yy, xx] = B_ @ v[t[f]]; N[yy, xx] = B_ @ n[t[f]]; who[yy, xx] = k[t[f, 0]]
    ok = who >= 0; C = paint(g, P[ok], unit(N[ok]), who[ok], g.rng); im = np.zeros((WIDE, WIDE, 3)); im[ok] = C; i = distance_transform_edt(~ok, return_distances=False, return_indices=True); im = im[tuple(i)]; Image.fromarray((im * 255 + .5).astype(np.uint8)).save(out, quality=88, subsampling=0); return L


def main(src, gltf, out):
    t0 = time.time(); os.makedirs(out, exist_ok=True); g = Grisha(src, gltf); print('слеплен', round(time.time() - t0, 1), 'с:', ', '.join(f"{q['name']} {len(q['t'])}" for q in g.parts)); L = bake(g, out + '/lyudi.jpg'); pk = Pack(); clip = os.path.join(gltf, 'AnimationLibrary_Godot_Standard.gltf'); clips = [Clip(clip, k) for k in ('Walk_Loop', 'Walk_Formal_Loop')]; M, speed, ck = walk(g.b, clips, .55, .09, .05, .075); M[..., 1, 3] += .006; tri = (np.concatenate([q['v'] for q in g.parts]), np.concatenate([q['t'] + a for q, a in zip(g.parts, np.cumsum([0] + [len(q['v']) for q in g.parts]))])); at = 0; A = {k: [] for k in 'pnuBwi'}; count = []
    for v, n, w, k, uv, t in L: ao = shade(v, n, tri, 48, .25); o = np.argsort(-w, 1)[:, :4]; x = np.take_along_axis(w, o, 1); x /= x.sum(1, keepdims=True); x8 = np.round(x * 255).astype(int); x8[:, 0] += 255 - x8.sum(1); A['p'].append(np.c_[np.round(v / 2 * 32767), np.round(ao * 32767)].astype('<i2')); A['n'].append(np.c_[np.round(unit(n) * 127), k * 10].astype(np.int8)); A['u'].append(np.round(uv * 65535).astype('<u2')); A['B'].append(o.astype(np.uint8)); A['w'].append(x8.astype(np.uint8)); A['i'].append((t + at).astype('<u2')); at += len(v); count.append(len(t))
    for k, c, norm in (('p', 4, True), ('n', 4, True), ('u', 2, True), ('B', 4, False), ('w', 4, True)): pk.add('grisha.' + k, np.concatenate(A[k]), c, norm)
    pk.add('grisha.i', np.concatenate(A['i']).ravel(), 1); pk.add('grisha.walk', M.astype('<f4').reshape(-1), 4); pk.meta('grisha', dict(half=2., n=count, H=H, frames=len(M), bones=len(NAMES), time=clips[0].time, speed=speed, names=NAMES, joints=[[round(float(x), 4) for x in j] for j in g.b.j], hc=[float(x) for x in g.hc])); pk.meta('who', ['grisha']); pk.save(out + '/lyudi.bin'); print('треугольников', count, 'точек', at, 'скорость', round(speed, 3), 'картинка', os.path.getsize(out + '/lyudi.jpg') // 1000, 'КБ', round(time.time() - t0, 1), 'с'); return g


if __name__ == '__main__': main(*sys.argv[1:4])

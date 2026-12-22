"""Постройки и плетень: геометрия из исходников, три степени подробности, мягкие тени по вершинам, пучки соломы."""
from common import *
from contextlib import contextmanager

I4 = np.eye(4)


@contextmanager
def detail(level):
    """0: вблизи, 1: средний план, 2: вдали. Меняет только число граней у брёвен и жердей."""
    cyl, box, poly, lathe = A.MB.cyl, A.MB.box, A.MB.poly, A.MB.lathe

    def cyl_(s, p0, p1, r0, r1=None, n=10, mat=0, capmat=None, col=None, var=None, M=None, seg=1, wob=0., cap=True):
        l = float(np.linalg.norm(np.asarray(p1, float) - np.asarray(p0, float)))
        if level == 0:
            if n >= 10 and r0 > .09: n = 14
            if r0 > .09 and l > 1.5: seg = max(int(math.ceil(l / .5)), seg)
        elif level == 1: n = min(n, 6); seg = 2 if l > 5 else 1
        else:
            if r0 < .05: return
            n = 5; seg = 1; wob = 0
        cyl(s, p0, p1, r0, r1, n, mat, capmat, col, var, M, seg, wob, cap)

    def box_(s, c, size, *a, **k):
        if level == 2 and np.sort(np.asarray(size, float))[1] < .10: return
        box(s, c, size, *a, **k)

    def poly_(s, pts, th, *a, **k):
        if level == 2 and np.ptp(np.asarray(pts, float), 0).max() < .5: return
        if level >= 1 and len(pts) > 12: pts = list(pts)[::2]
        poly(s, pts, th, *a, **k)
    A.MB.cyl, A.MB.box, A.MB.poly = cyl_, box_, poly_
    try: yield
    finally: A.MB.cyl, A.MB.box, A.MB.poly, A.MB.lathe = cyl, box, poly, lathe


def fix_uv(m):
    """у соломенной крыши фактура в метрах: волокно вдоль ската"""
    nm = np.array(m['names'])[m['mat']]; uv = m['uv'].copy(); t = nm == 'thatch'; uv[t] = np.c_[uv[t, 0], uv[t, 1] * 4]; k = nm == 'skirt'; uv[k] = np.c_[uv[k, 1] * 3, uv[k, 0] * 5]
    e = nm == 'end'; uv[e] = uv[e] / .3 + .5
    m['uv'] = uv; return m


def finish(pk, name, mb, rays=96, extra=None, gz=None, cull=True):
    m = fix_uv(arrays(mb)); op, oi = m['p'], m['i']
    if extra is not None: op = np.concatenate([op, extra[0]]); oi = np.concatenate([oi, extra[1] + len(m['p'])])
    p = m['p'].copy()
    if gz is not None: g = gz(p[:, 0], p[:, 1]); q = p.copy(); q[:, 2] -= g; op2 = op.copy(); op2[:len(p), 2] -= g; ao, free = occlusion(q, m['n'], op2, oi, rays)
    else: ao, free = occlusion(p, m['n'], op, oi, rays)
    if cull:   # чего никто никогда не увидит, выкидываем
        ok = (free[m['i']] > 0).any(1); m['i'] = m['i'][ok]; used = np.unique(m['i']); back = np.zeros(len(p), int); back[used] = np.arange(len(used)); m['i'] = back[m['i']]
        for k in ('p', 'n', 'uv', 'var', 'col', 'mat'): m[k] = m[k][used]
        ao = ao[used]
    pack_mesh(pk, name, m, ao); return m


def quat(X, Y, Z):
    """оси пучка (уже в координатах браузера) -> кватернионы"""
    m = np.stack([X, Y, Z], -1); t = np.stack([1 + m[:, 0, 0] + m[:, 1, 1] + m[:, 2, 2], 1 + m[:, 0, 0] - m[:, 1, 1] - m[:, 2, 2], 1 - m[:, 0, 0] + m[:, 1, 1] - m[:, 2, 2], 1 - m[:, 0, 0] - m[:, 1, 1] + m[:, 2, 2]], 1); k = t.argmax(1); r = np.sqrt(np.maximum(t[np.arange(len(k)), k], 1e-9)) / 2; f = 1 / (4 * r); q = np.zeros((len(k), 4))
    a, b, c = m[:, 2, 1], m[:, 0, 2], m[:, 1, 0]; d, e, g = m[:, 1, 2], m[:, 2, 0], m[:, 0, 1]
    for i, v in enumerate(([(a - d) * f, (b - e) * f, (c - g) * f, r], [r, (c + g) * f, (b + e) * f, (a - d) * f], [(c + g) * f, r, (a + d) * f, (b - e) * f], [(b + e) * f, (a + d) * f, r, (c - g) * f])): q[k == i] = np.stack(v, 1)[k == i]
    return q


def euler_axes(e):
    a, b, c = e.T; ca, sa, cb, sb, cc, sc = np.cos(a), np.sin(a), np.cos(b), np.sin(b), np.cos(c), np.sin(c)
    return np.stack([cc * cb, sc * cb, -sb], 1), np.stack([cc * sb * sa - sc * ca, sc * sb * sa + cc * ca, cb * sa], 1), np.stack([cc * sb * ca + sc * sa, sc * sb * ca - cc * sa, cb * ca], 1)


def take_straw():
    P, E, S = (np.concatenate(A.STRAW[k]) for k in 'prs')
    for k in 'prs': A.STRAW[k].clear()
    return P, E, S


def pack_straw(pk, name, straw, solid, at=(0, 0)):
    """пучки в случайном порядке: вдали можно рисовать только первую часть списка"""
    P, E, S = straw; X, Y, Z = euler_axes(E); o = np.random.default_rng(5).permutation(len(P)); P, X, Y, Z, S = P[o], X[o], Y[o], Z[o], S[o]
    n = Z + X * .15; ao, _ = occlusion(P + Z * .04 + X * .30, n, solid['p'], solid['i'], 48)
    pt = np.clip((fbm((P[:, 0] + at[0]) * .9 + 3, (P[:, 1] + at[1]) * .9 + P[:, 2] * .7, 3, 17) - .50) / .16, 0, 1)
    pk.add(name + '.p', to_three(P).astype('<f4'), 3); pk.add(name + '.q', np.round(np.clip(quat(to_three(X), to_three(Y), to_three(Z)), -1, 1) * 32767).astype('<i2'), 4, True)
    pk.add(name + '.s', np.c_[u8(S / 2), u8(ao), u8(pt), np.random.default_rng(6).integers(0, 256, len(P), np.uint8)], 4, True); print(f'  {name}: пучков соломы {len(P):,d}', flush=True)


def house(pk, name, make, levels=(0, 1, 2), at=(0, 0)):
    for l in levels:
        lib.R = A.R = np.random.default_rng(11)
        for k in 'prs': A.STRAW[k].clear()
        mb = A.MB()
        with detail(l): make(mb, l)
        st = take_straw(); m = finish(pk, f'{name}.{l}', mb, 96 if l == 0 else 48)
        if l == levels[0]: pack_straw(pk, name + '.straw', st, m, at)


def wattle(seed, seg, sides, step):
    """звено плетня; те же колья и прутья, что в исходнике, но с меньшим числом граней"""
    L, H = 2.0, 1.25; r = np.random.default_rng(seed); mb = A.MB(); px = np.linspace(.12, L - .12, 5); g = A.mi['grey']
    for x in px: pts = [(x, 0, -.25), (x + r.normal(0, .01), 0, H * .5), (x + r.normal(0, .03), r.normal(0, .02), H + r.uniform(.12, .42))]; mb.tube(pts, [.036, .032, .024], 7 if seg > 12 else 5, g, var=r.random() * .6 + .2, cap=True, capmat=A.mi['end'])
    for i in range(25):
        z = .05 + i * (H - .05) / 25; ph = i % 2; xs = np.linspace(-.10, L + .10, 21); y = np.zeros(21)
        for k, x in enumerate(px): y += (1 if (k + ph) % 2 else -1) * .052 * np.exp(-((xs - x) / .13) ** 2)
        P = np.stack([xs, y, z + .012 * np.sin(xs * 3 + i) + r.normal(0, .006, 21)], 1); rad = np.linspace(.022, .013, 21)[::r.choice([-1, 1])]; va = r.random()
        if step > 1 and i % step: continue
        q = np.linspace(0, 20, seg).round().astype(int); mb.tube(P[q], rad[q] * (1 if step == 1 else 1.7), sides, g, var=va)
    return mb


def main(part):
    pk = Pack(); lib.R = A.R = np.random.default_rng(11)
    if part == 'izba':
        house(pk, 'izba', lambda m, l: A.izba(m, I4, seed=2, dens=105, detail=2 if l == 0 else 1))
    if part == 'var':
        V = [dict(L=10.5, W=5.2, white=True, paint='ochre', shut='blue'), dict(L=9.6, W=5.0, white=False, paint='cream', shut='ochre', wall2='grey'), dict(L=11, W=5.2, white=True, paint='green', shut=None, wall2='grey'), dict(L=9, W=4.9, white=False, paint='blue', shut='cream')]
        for k, v in enumerate(V): house(pk, f'izba{k + 1}', lambda m, l, v=v, k=k: A.izba(m, I4, **v, seed=20 + k, dens=58, detail=1, win=(-3.6, -1.9, -.2) if k in (1, 3) else (-4, -2.2, -.4), porch=True), (1, 2))
    if part == 'yard':
        house(pk, 'barn', lambda m, l: A.barn(m, I4, seed=5, dens=70)); house(pk, 'barn1', lambda m, l: A.barn(m, I4, L=6.5, W=4.4, seed=40, dens=42), (1, 2)); house(pk, 'stack', lambda m, l: A.stack(m, I4, 2.1, 3.7, 95), (0,))
        for n, f in (('well', A.well), ('cart', A.cart), ('church', lambda m, M: A.church(m, M)), ('mill', lambda m, M: A.mill(m, M, .35))):
            mb = A.MB(); f(mb, I4); finish(pk, n, mb, 64)
        for s in range(3):
            for l, (seg, sd, st) in enumerate(((21, 6, 1), (9, 4, 1), (4, 3, 2))): finish(pk, f'wattle{s}.{l}', wattle(s, seg, sd, st), 64 if l == 0 else 32, cull=False)
    pk.save(f'{part}.bin')


if __name__ == '__main__': main(sys.argv[1])

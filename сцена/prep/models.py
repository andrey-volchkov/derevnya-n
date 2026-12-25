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


def refine(m, op, oi, tol, diff=.2, passes=4):
    """крупные грани, у которых свет в середине не такой, как по углам, делим на четыре"""
    for _ in range(passes):
        p, n, tri = m['p'], m['n'], m['i']; a, b, c = p[tri[:, 0]], p[tri[:, 1]], p[tri[:, 2]]; e = np.stack([np.linalg.norm(a - b, axis=1), np.linalg.norm(b - c, axis=1), np.linalg.norm(c - a, axis=1)], 1).max(1); big = np.flatnonzero(e > tol)
        if not len(big): break
        cen = p[tri[big]].mean(1); nc = lib.nrm(n[tri[big]].mean(1)); _, fc = occlusion(cen, nc, op, oi, 64); vi, inv = np.unique(tri[big], return_inverse=True); _, fv = occlusion(p[vi], n[vi], op, oi, 64); fv = fv[inv.reshape(-1, 3)]
        cut = big[np.abs(fc - fv.mean(1)) > diff]
        if not len(cut): break
        keep = np.ones(len(tri), bool); keep[cut] = False; T = tri[cut]; E = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); E.sort(1); u, ie = np.unique(E, axis=0, return_inverse=True); ie = ie.ravel(); k = len(cut); N = len(p); mid = N + ie.reshape(3, k).T
        for q in ('p', 'n', 'uv', 'var', 'col'): v = (m[q][u[:, 0]] + m[q][u[:, 1]]) / 2; m[q] = np.concatenate([m[q], lib.nrm(v) if q == 'n' else v])
        m['mat'] = np.concatenate([m['mat'], m['mat'][u[:, 0]]]); m['i'] = np.concatenate([tri[keep], np.stack([T[:, 0], mid[:, 0], mid[:, 2]], 1), np.stack([mid[:, 0], T[:, 1], mid[:, 1]], 1), np.stack([mid[:, 2], mid[:, 1], T[:, 2]], 1), mid])
    return m


def finish(pk, name, mb, rays=96, extra=None, cull=True, tol=.45, diff=.2):
    m = fix_uv(arrays(mb)); op, oi = m['p'].copy(), m['i'].copy()
    if extra is not None: op = np.concatenate([op, extra[0]]); oi = np.concatenate([oi, extra[1] + len(m['p'])])
    if cull:   # часть граней в исходнике вывернута внутрь: смотрим из середины грани, с какой стороны открыто небо
        tri = m['i']; w = np.array([(1, 1, 1), (4, 1, 1), (1, 4, 1), (1, 1, 4)], float); w /= w.sum(1, keepdims=True); C = np.einsum('kj,tjx->tkx', w, m['p'][tri]).reshape(-1, 3); nn = np.repeat(lib.nrm(m['n'][tri].mean(1)), 4, 0)
        g1 = occlusion(C, nn, op, oi, 32)[1].reshape(-1, 4).mean(1); g2 = occlusion(C, -nn, op, oi, 32)[1].reshape(-1, 4).mean(1); bad = np.unique(tri[g2 > g1 * 1.6 + .04]); m['n'][bad] *= -1; m['i'] = tri[(g1 > 0) | (g2 > 0)]   # чего никто никогда не увидит, выкидываем
        m = refine(m, op, oi, tol, diff); used = np.unique(m['i']); back = np.zeros(len(m['p']), int); back[used] = np.arange(len(used)); m['i'] = back[m['i']]
        for k in ('p', 'n', 'uv', 'var', 'col', 'mat'): m[k] = m[k][used]
    ao, _ = occlusion(m['p'], m['n'], op, oi, rays); pack_mesh(pk, name, m, ao); return m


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
    pt = np.clip((fbm((P[:, 0] + at[0]) * .34 + 3, (P[:, 1] + at[1]) * .34 + P[:, 2] * .3, 3, 17) - .56) / .20, 0, 1) * (.2 if name.startswith('stack') else 1)
    pk.add(name + '.p', to_three(P).astype('<f4'), 3); pk.add(name + '.q', np.round(np.clip(quat(to_three(X), to_three(Y), to_three(Z)), -1, 1) * 32767).astype('<i2'), 4, True)
    pk.add(name + '.s', np.c_[u8(S / 2), u8(ao), u8(pt), np.random.default_rng(6).integers(0, 256, len(P), np.uint8)], 4, True); print(f'  {name}: пучков соломы {len(P):,d}', flush=True)


def house(pk, name, make, levels=(0, 1, 2), at=(0, 0)):
    for l in levels:
        lib.R = A.R = np.random.default_rng(11)
        for k in 'prs': A.STRAW[k].clear()
        mb = A.MB()
        with detail(l): make(mb, l)
        st = take_straw(); m = finish(pk, f'{name}.{l}', mb, 96 if l == 0 else 48, tol=(.30, .60, .9)[l], diff=(.2, .3, .36)[l])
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


def small(pk):
    """горшки, ульи, бельё на верёвке, придорожный крест, снопы на телеге, суслоны"""
    g = A.mi['grey']; r = np.random.default_rng(8)
    for k in range(4): mb = A.MB(); A.pot(mb, np.diag([1., 1, -1, 1]) @ lib.place(0, 0, -.24), 1., k); finish(pk, f'pot{k}', mb, 48)
    mb = A.MB(); mb.cyl((0, 0, 0), (0, 0, .95), .27, .25, 12, A.mi['wood'], A.mi['end']); mb.lathe([(.44, .92), (.02, 1.42)], 12, A.mi['thatch']); mb.box((.02, -.27, .55), (.12, .03, .05), A.mi['dark']); finish(pk, 'hive', mb, 48)
    mb = A.MB(); dx, dy = 5.2, 1.1; t = np.linspace(0, 1, 12)      # верёвка: от (0, 0) до (5.2, 1.1)
    for px, py in ((0, 0), (dx, dy)): mb.cyl((px, py, -.2), (px, py, 2.1), .05, .04, 7, g)
    mb.tube(np.stack([dx * t, dy * t, 2 - .18 * np.sin(math.pi * t)], 1), .01, 4, g)
    for k, (t0, w_, col, hh) in enumerate(((.05, .20, '#f2ede2', 1.15), (.28, .13, '#b7372c', .8), (.44, .22, '#efe8da', 1.25), (.70, .11, '#35507f', .85), (.84, .12, '#f0eadc', .7))): u, v = np.meshgrid(np.linspace(t0, t0 + w_, 12), np.linspace(0, 1, 10), indexing='ij'); wv = .10 * np.sin(u * 40 + k) * v; mb.grid(np.stack([dx * u - .2 * wv, dy * u + wv, 2 - .18 * np.sin(math.pi * u) - v * hh], -1), A.mi['painted'], col=col)
    finish(pk, 'line', mb, 48, cull=False); mb = A.MB(); mb.box((0, 0, 1.25), (.15, .13, 2.5), g); mb.box((0, 0, 1.75), (1.0, .1, .13), g); mb.box((0, 0, 1.1), (.6, .1, .1), g, rot=(0, .3, 0))
    for sg in (-1, 1): mb.box((sg * .30, 0, 2.42), (.78, .5, .05), g, rot=(0, sg * .62, 0))
    finish(pk, 'cross', mb, 48)
    rye = [lib.lin(c) for c in ('#d9a83f', '#e3b752', '#c9963a', '#efca6a')]
    def tint(o):
        for i, V in enumerate(o.V): z = V[:, 2]; o.C[i] = np.clip(np.outer(.55 + .55 * np.clip(z / 1.1, 0, 1), rye[i % 4]), 0, 1); o.mats[i][:] = A.mi['painted']
        return o
    mb = A.MB(); S = [tint(A.sheaf(i)) for i in range(3)]        # снопы на телеге
    for l in range(3):
        for i in range(6):
            for j in range(3): e = (r.normal(0, .1), math.pi / 2 + r.normal(0, .15), r.normal(0, .25)); X, Y, Z = euler_axes(np.array([e])); T_ = np.eye(4); T_[:3, :3] = np.stack([X[0], Y[0], Z[0]], 1) * r.uniform(.8, 1.); T_[:3, 3] = (-1.1 + .42 * i, -.32 + .32 * j, .85 + .30 * l); mb.merge(S[r.integers(3)], T_)
    finish(pk, 'load', mb, 32, cull=False)
    finish(pk, 'suslon.0', tint(A.suslon(0)), 32, cull=False); # суслон издали: те же семь снопов и восьмой сверху, но каждый из одного гранёного пучка
    mb = A.MB(); E = lambda t, z=0., y=0.: np.array([[math.cos(z) * math.cos(y), -math.sin(z), math.cos(z) * math.sin(y), t[0]], [math.sin(z) * math.cos(y), math.cos(z), math.sin(z) * math.sin(y), t[1]], [-math.sin(y), 0, math.cos(y), t[2]], [0, 0, 0, 1.]])
    for i in range(7): g = i / 7 * 2 * math.pi; mb.lathe([(.17, 0), (.095, .55), (.21, .98), (.25, 1.15)], 6, A.mi['painted'], col=rye[(i * 3) % 4] * (.62 if i % 2 else .80), M=E((.40 * math.cos(g), .40 * math.sin(g), 0), g, -.24))
    mb.lathe([(.53, .60), (.41, .84), (.19, 1.22), (.235, 1.56), (.0, 1.62)], 9, A.mi['painted'], col=rye[1] * .92); finish(pk, 'suslon.2', mb, 32, cull=False)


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
            mb = A.MB(); f(mb, I4); finish(pk, n, mb, 64, tol=.9 if n in ('church', 'mill') else .3, diff=.26)
        for s in range(3):
            for l, (seg, sd, st) in enumerate(((21, 6, 1), (9, 4, 1), (4, 3, 2))): finish(pk, f'wattle{s}.{l}', wattle(s, seg, sd, st), 64 if l == 0 else 32, cull=False)
    if part == 'small': small(pk)
    pk.save(f'{part}.bin')


if __name__ == '__main__': main(sys.argv[1])

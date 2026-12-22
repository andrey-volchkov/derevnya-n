"""Деревья для живописи: стволы, мазки листвы и тёмная сердцевина кроны. Не зависит от года.
    python derevya.py ПАПКА_ВЫХОДА       пишет trees.bin"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); DEST = os.path.abspath(sys.argv[1]); sys.path[:0] = [os.path.join(HERE, '..', '..', 'сцена', 'prep')]; sys.dont_write_bytecode = True
import numpy as np
import common as K
from common import A, lib, Pack, u8, s8, srgb8, to_three, arrays
from trees import crown
from scipy.cluster.vq import kmeans2
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes
K.OUT = DEST
# вид, сколько мазков листвы брать, на сколько сгустков делить сердцевину, её шаг, самая тонкая ветка
KINDS = [('oak', 2, 30000, 26, .42, .05), ('oak', 6, 22000, 20, .42, .06), ('apple', 1, 4000, 9, .17, .03), ('apple', 2, 4000, 9, .17, .03), ('apple', 3, 4000, 9, .17, .03), ('willow', 3, 9000, 15, .28, .045), ('willow', 4, 9000, 15, .28, .045), ('birch', 5, 7000, 13, .30, .035)]


def limbs(wd, rmin):
    """ветки от толстых к тонким: вдали хватает первых"""
    out, L = A.MB(), []
    for i, V in enumerate(wd.V):
        r = np.linalg.norm(V[0] - V[len(V) // 6 // 2 if len(V) > 30 else 2]) / 2
        if r >= rmin: L.append((-r, i))
    for _, i in sorted(L): out.add(wd.V[i], (wd.loops[i] - wd._b[i]).reshape(-1, int(wd.tot[i][0])), A.mi['bark'], wd.UV[i], wd.A[i], wd.C[i], True)
    return out


def normals(V, F):
    N = np.zeros_like(V); f = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    for i in range(3): np.add.at(N, F[:, i], f)
    return lib.nrm(N)


def core(L, k, res, fine):
    """сгустки листьев -> слитые шары: сквозь крону не должно просвечивать. Грубая сердцевина чуть меньше подробной, чтобы вдали не съедала мазки листвы"""
    cen, lab = kmeans2(L, k, seed=3, minit='++'); lo, hi = L.min(0) - 1, L.max(0) + 1; X = np.stack(np.meshgrid(*[np.arange(lo[i], hi[i], res) for i in range(3)], indexing='ij'), -1); D = None; w = .9 * fine * 3
    for i in range(k):
        q = L[lab == i]
        if len(q) < 20: continue
        rad = np.maximum(q.std(0).mean() * .5 + q.std(0) * .5, .1) * 1.6; u = (X - cen[i]) / rad; n = np.linalg.norm(u, axis=-1); d = n * (n - 1) / np.maximum(np.linalg.norm(u / rad, axis=-1), 1e-6)
        if D is None: D = d
        else: h = np.maximum(w - np.abs(D - d), 0) / w; D = np.minimum(D, d) - h * h * w * .25
    v, f, _, _ = marching_cubes(D, -.16 * (res - fine), spacing=(res,) * 3); v = v + lo; f = f[:, ::-1]; n = normals(v, f)
    if np.sum(n * (v - L.mean(0))) < 0: f = f[:, ::-1]; n = -n
    return v, f, n


pk = Pack(); info = {}
for kind, seed, count, k, res, twig in KINDS:
    wd, L = crown(kind, seed); wd._b = np.cumsum([0] + [len(v) for v in wd.V]); nm = f'{kind}{seed}'
    # листья на отшибе не берём: мазок от них висел бы в воздухе
    tr = cKDTree(L['c']); near = tr.query_ball_point(L['c'], .07 * float(np.abs(L['c']).max()), return_length=True, workers=-1); good = np.flatnonzero(near > np.median(near) * .22); o = np.random.default_rng(3).permutation(good)[:count]
    c, u, n, ao, var = (L[q][o] for q in ('c', 'u', 'n', 'ao', 'var')); ps = float(np.abs(L['c']).max()) * 1.001
    m = arrays(limbs(wd, twig)); tone = np.where(m['p'][:, 2] < 2.2, .85, .55)
    pk.add(nm + '.wp', to_three(m['p']).astype('<f4'), 3); pk.add(nm + '.wn', np.c_[s8(to_three(m['n'])), np.zeros(len(m['p']), np.int8)], 4, True); pk.add(nm + '.wa', np.c_[u8(m['var']), u8(tone)], 2, True); pk.add(nm + '.wi', m['i'].astype('<u4' if len(m['p']) > 65535 else '<u2').ravel(), 1)
    pk.add(nm + '.lc', np.c_[np.round(to_three(c) / ps * 32767), np.round(ao * 32767)].astype('<i2'), 4, True); pk.add(nm + '.lu', np.c_[s8(to_three(lib.nrm(u))), s8(var)], 4, True); pk.add(nm + '.ln', np.c_[s8(to_three(n)), np.zeros(len(n), np.int8)], 4, True)
    for tag, res_ in (('b', res), ('f', res * 2.3)): v, f_, bn = core(L['c'], k, res_, res); f = f_ if tag == 'b' else f; pk.add(f'{nm}.{tag}p', to_three(v).astype('<f4'), 3); pk.add(f'{nm}.{tag}n', np.c_[s8(to_three(bn)), np.zeros(len(v), np.int8)], 4, True); pk.add(f'{nm}.{tag}i', f_.astype('<u4' if len(v) > 65535 else '<u2').ravel(), 1)
    q = lambda a, t: float(np.quantile(a, t)); x, y, z = L['c'].T; info[nm] = dict(ps=ps, n=len(c), all=len(L['c']), wood=len(m['i']), core=len(f), far=len(f_), oval=[(q(x, .001) + q(x, .999)) / 2, (q(z, .001) + q(z, .999)) / 2, -(q(y, .001) + q(y, .999)) / 2, max(q(x, .999) - q(x, .001), q(y, .999) - q(y, .001)) / 2, (q(z, .999) - q(z, .001)) / 2]); print(nm, info[nm], flush=True)
pk.meta('kinds', info); pk.save('trees.bin')

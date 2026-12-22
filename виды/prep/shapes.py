"""Формы для видов: люди и гуси из исходников, цельные кроны деревьев, полосы полей. Пишет data/looks.bin"""
import gzip, json, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); SRC, DATA, OUT = sys.argv[1:4]
sys.path[:0] = [os.path.join(HERE, 'stub'), SRC]; sys.dont_write_bytecode = True
import lib, assets as A
from lib import fbm, _h, lin, sdf
from scipy.cluster.vq import kmeans2
from skimage.measure import marching_cubes

T = {'f4': '<f4', 'i1': 'i1', 'u1': 'u1', 'i2': '<i2', 'u2': '<u2', 'u4': '<u4'}
def pack(n):
    b = gzip.open(f'{DATA}/{n}.bin').read(); h = int.from_bytes(b[:4], 'little'); head = json.loads(b[8:8 + h])
    return head, lambda k: np.frombuffer(b, T[head[k]['t']], head[k]['n'] * head[k]['c'], 8 + h + head[k]['o']).reshape(head[k]['n'], head[k]['c'])
out = {}; blob = b''
def put(name, a, t):
    global blob
    a = np.ascontiguousarray(a, T[t]); a = a.reshape(len(a), -1); out[name] = dict(t=t, n=len(a), c=a.shape[1], o=len(blob)); b = a.tobytes(); blob += b + b'\0' * (-len(b) % 4)
def srgb(c): c = np.clip(c, 0, 1); return np.where(c <= .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055)
def three(v): return np.stack([v[..., 0], v[..., 2], -v[..., 1]], -1)
def normals(V, F):
    N = np.zeros_like(V); f = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    for i in range(3): np.add.at(N, F[:, i], f)
    return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)

# ------------------------------------------------ люди, гуси, куры: свои вершины и цвет
V_, F_, C_, W_ = [], [], [], []; base = 0
def add(v, f, c, M, sc=1., tag=0):
    global base
    x, y, rz = M; c_, s_ = np.cos(rz), np.sin(rz); v = v * sc; q = np.stack([v[:, 0] * c_ - v[:, 1] * s_ + x, v[:, 0] * s_ + v[:, 1] * c_ + y, v[:, 2]], 1)
    V_.append(q); F_.append(f + base); C_.append(np.broadcast_to(c, v.shape)); W_.append(np.tile([x, y, tag], (len(v), 1))); base += len(v)
def tube(pts, r, n=6):
    pts = np.asarray(pts, float); t = np.gradient(pts, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); a = np.cross(t, [.31, .87, .38]); a /= np.linalg.norm(a, axis=1, keepdims=True); b = np.cross(t, a); q = np.arange(n) / n * 2 * np.pi
    v = (pts[:, None] + r * (a[:, None] * np.cos(q)[None, :, None] + b[:, None] * np.sin(q)[None, :, None])).reshape(-1, 3); k = len(pts); f = []
    for i in range(k - 1):
        for j in range(n): p, q_ = i * n + j, i * n + (j + 1) % n; f += [(p, q_, p + n), (q_, q_ + n, p + n)]
    return v, np.array(f)
def pail(x, y, z, r=.15, h=.26):
    q = np.arange(12) / 12 * 2 * np.pi; ring = lambda rr, zz: np.stack([x + rr * np.cos(q), y + rr * np.sin(q), np.full(12, zz)], 1); v = np.concatenate([ring(r * .8, z), ring(r, z + h), ring(r * .85, z + h - .03), [[x, y, z + h - .05]]]); f = []
    for a in (0, 12):
        for j in range(12): p, w = a + j, a + (j + 1) % 12; f += [(p, w, p + 12), (w, w + 12, p + 12)]
    f += [(24 + j, 24 + (j + 1) % 12, 36) for j in range(12)]; return v, np.array(f)
RES = .046; P = lambda kd, ps, **k: A.person(kd, pose=ps, res=RES, **k)
folk = [('yoke', 'woman', -5.9, -6.0, .5, dict(c1='#2f3a5e', c3='#b8342a')), ('scythe', 'man', 7.6, -5.4, -.5, dict(c2='#a8392b', c3='#2f3a5e')), ('stand', 'man', 15.7, 1.0, 1.2, dict(c2='#d9d0ba')), ('stand', 'woman', 5.9, -4.4, .9, dict(c1='#7d2a2a', c3='#e2b33c')), ('hug', 'woman', 19.2, 11.4, -1.0, dict(c1='#3b5a45', c3='#e9e2d2')),
        ('stand', 'woman', 13.4, 19.6, .3, dict(c1='#5a2f4a', c3='#f0e8da')), ('stand', 'woman', 12.4, 21.0, .5, dict(c1='#2f3a5e', c3='#c9402f')), ('stand', 'man', 10.9, 26.6, 2.6, dict(c2='#3f5a78', c3='#d9c9a0'))]
for ps, kd, x, y, rz, kw in folk: add(*P(kd, ps, **kw), (x, y, rz))
for x, y, rz, kd in ((.3, -6.3, .4, 'woman'), (1.3, -6.9, -.6, 'man'), (-2.0, -6.2, 1.2, 'woman')): add(*A.person(kd, pose='stand', c1='#8a5a3a' if kd == 'woman' else '#4b4a55', c3='#d9803a', c2='#e6dcc6', res=.062), (x, y, rz), .62)
q = np.linspace(-1, 1, 9); wood = lin('#7a5a3a'); add(*tube(np.stack([q * .78, np.full(9, .04), 1.50 - .10 * q * q], 1), .028), wood, (-5.9, -6.0, .5))
for s in (-1, 1): add(*tube([(s * .76, .04, 1.40), (s * .76, .04, .62)], .012, 4), wood, (-5.9, -6.0, .5)); add(*pail(s * .76, .04, .38), lin('#9a7a52'), (-5.9, -6.0, .5))
add(*tube([(-.05, .28, 2.35), (-.19, -.1, 1.5), (-.28, -.42, .55)], .024), wood, (7.6, -5.4, -.5)); q = np.linspace(0, 1, 7); add(*tube(np.stack([-.05 + .85 * q, .28 + .10 * q, 2.35 - .30 * q * q], 1), .022, 4), lin('#8d9098'), (7.6, -5.4, -.5))
r = np.random.default_rng(4); lib_g = [A.sdf([(p[0], *p[1:]) for p in ()] or [('e', (0, 0, .30), (.25, .145, .155), '#f1ece0'), ('c', (-.18, 0, .35), (-.33, 0, .42), .075, .03, '#f1ece0'), ('c', (.17, 0, .36), (.24 + n, 0, .62 - n), .055, .034, '#f1ece0'), ('e', (.27 + n * 1.2, 0, .665 - n * 1.15), (.055, .04, .04), '#f1ece0'), ('c', (.31 + n * 1.3, 0, .655 - n * 1.2), (.38 + n * 1.4, 0, .64 - n * 1.3), .02, .014, '#dd8a2a'), ('c', (.02, .06, .18), (.02, .06, .02), .018, .016, '#dd8a2a'), ('c', (.02, -.06, .18), (.02, -.06, .02), .018, .016, '#dd8a2a')], .034, .03, .07) for n in (0, .2, .08)]
for i in range(9): x, y = 3.6 + r.normal(0, 1.6), -7.9 + r.normal(0, .8); add(*lib_g[i % 3], (x, y, r.normal(2.6, .5)), 1.15 * r.uniform(.9, 1.1))
V = np.concatenate(V_); F = np.concatenate(F_); W = np.concatenate(W_)
put('folk.p', three(V), 'f4'); put('folk.n', np.round(three(normals(V, F)) * 127), 'i1'); put('folk.c', np.round(srgb(np.concatenate(C_)) * 255), 'u1'); put('folk.at', W[:, :2], 'f4'); put('folk.i', F.ravel(), 'u4'); print('люди', len(V), len(F))

# ------------------------------------------------ цельные кроны: сгустки листьев -> слитые шары
head, arr = pack('plants'); rng = np.random.default_rng(2)
for name, K, res in (('oak2', 26, .40), ('apple1', 9, .15), ('apple2', 9, .15), ('apple3', 9, .15), ('willow3', 15, .26), ('willow4', 15, .24), ('birch5', 13, .28)):
    L = arr(name + '.lc').astype(float) * head[name + '.leaf']['ps'] / 32767; cen, lab = kmeans2(L, K, seed=3, minit='++'); lo, hi = L.min(0) - 1, L.max(0) + 1; ax = [np.arange(lo[i], hi[i], res) for i in range(3)]; X = np.stack(np.meshgrid(*ax, indexing='ij'), -1); D = None; k = .9 * res * 3
    for i in range(K):
        q = L[lab == i]
        if len(q) < 20: continue
        rad = np.maximum(q.std(0).mean() * .5 + q.std(0) * .5, .1) * 1.72; u = (X - cen[i]) / rad; n = np.linalg.norm(u, axis=-1); d = n * (n - 1) / np.maximum(np.linalg.norm(u / rad, axis=-1), 1e-6)
        if D is None: D = d
        else: h = np.maximum(k - np.abs(D - d), 0) / k; D = np.minimum(D, d) - h * h * k * .25
    v, f, _, _ = marching_cubes(D, 0, spacing=(res,) * 3); v = v + lo; f = f[:, ::-1]; n = normals(v, f)
    if np.sum(n * (v - L.mean(0))) < 0: f = f[:, ::-1]; n = -n
    put(f'blob.{name}.p', v, 'f4'); put(f'blob.{name}.n', np.round(n * 127), 'i1'); put(f'blob.{name}.i', f.ravel(), 'u4'); put(f'blob.{name}.c', np.concatenate([cen, np.array([[L[lab == i].std(0).mean() * 1.72] for i in range(K)])], 1), 'f4'); print(name, len(v), len(f))

# ------------------------------------------------ полосы полей: чем засеяно, где край, куда идут ряды
n = 1024; S = 448.; g = (np.arange(n) + .5) / n * S - S / 2; x, y = np.meshgrid(g + 2, g + 8)
q = 150.; wx = x + 30 * (fbm(x * .008, y * .008, 2, 9) - .5); wy = y + 30 * (fbm(x * .008 + 7, y * .008, 2, 9) - .5); ci = np.floor(wx / q).astype(np.int64); cj = np.floor(wy / q).astype(np.int64); a = -.55 + 1.5 * _h(ci, cj, 5); w = 9 + 13 * _h(ci, cj, 6)
u = x * np.cos(a) + y * np.sin(a); kk = np.floor(u / w).astype(np.int64); fr = u / w - kk; names = 11; I = np.minimum((_h(kk, ci * 73 + cj * 131, 77) * names).astype(int), names - 1); e = np.minimum(np.minimum(fr, 1 - fr) * w, np.minimum(np.minimum(wx / q - ci, 1 - wx / q + ci), np.minimum(wy / q - cj, 1 - wy / q + cj)) * q)
order = ['rye', 'stub', 'hemp', 'rye', 'buck', 'fallow', 'oat', 'stub', 'potato', 'clover', 'rye']; ids = dict(rye=0, stub=1, hemp=2, buck=3, fallow=4, oat=5, potato=6, clover=7); I = np.array([ids[o] for o in order])[I]
put('strip', np.stack([I * 32 + 16, np.clip(e * 32, 0, 255), np.clip((a + 1.6) / 3.2 * 255, 0, 255), _h(kk, ci * 7 + cj, 5) * 255], -1).reshape(-1, 4), 'u1'); out['strip_size'] = [n, S]
h = json.dumps(out).encode(); h += b' ' * (-len(h) % 8); gzip.open(OUT, 'wb', 6).write(len(h).to_bytes(4, 'little') + b'\0' * 4 + h + blob); print(os.path.getsize(OUT) // 1024, 'КБ')

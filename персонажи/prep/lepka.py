"""Лепка: тела складываются из мягко слитых простых форм (поле расстояний), потом превращаются в сетку и упрощаются.
Координаты человека: x влево от него, y вверх, z вперёд, метры, ноги на нуле."""
import ctypes as C
import gzip, json, os
import numpy as np
from meshoptimizer import simplifier as S
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes

F4 = np.float32
FP, UP, BP, Z = C.POINTER(C.c_float), C.POINTER(C.c_uint), C.POINTER(C.c_ubyte), C.c_size_t
FN = S.lib.meshopt_simplifyWithAttributes; FN.argtypes = [UP, UP, Z, FP, Z, Z, FP, Z, FP, Z, BP, Z, C.c_float, C.c_uint, FP]; FN.restype = Z


def V(*a): return np.array(a, F4)
def unit(a): return a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-9)
def step(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def mix(a, b, t): t = np.asarray(t)[..., None] if np.ndim(t) and np.ndim(a) + np.ndim(b) > 0 and np.ndim(t) < max(np.ndim(a), np.ndim(b), 2) else t; return a + (b - a) * t
def hexc(h): return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], F4) / 255
def lin(c): c = np.asarray(c, float); return np.where(c <= .04045, c / 12.92, ((np.maximum(c, 0) + .055) / 1.055) ** 2.4)
def bump(p, c, s): q = (p - np.asarray(c, F4)) / np.asarray(s, F4); return np.exp(-.5 * (q * q).sum(-1))


# ---------------------------------------------------------------- простые формы
def ell(p, c, r): q = p - V(*c); r = V(*r) if np.ndim(r) else V(r, r, r); a = np.linalg.norm(q / r, axis=-1); b = np.linalg.norm(q / (r * r), axis=-1); return a * (a - 1) / np.maximum(b, 1e-9)
def ball(p, c, r): return np.linalg.norm(p - V(*c), axis=-1) - r
def seg(p, a, b): a, b = V(*a), V(*b); ba = b - a; h = np.clip(((p - a) @ ba) / (ba @ ba), 0, 1); return np.linalg.norm(p - a - h[:, None] * ba, axis=-1), h
def cap(p, a, b, r, r1=None): d, h = seg(p, a, b); return d - (r + ((r if r1 is None else r1) - r) * h)
def smin(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)
def turn(p, c, ax, a):
    """повернуть точки вокруг оси ax (0 x, 1 y, 2 z) с центром c на угол a"""
    q = p - V(*c); i, j = [(1, 2), (2, 0), (0, 1)][ax]; r = q.copy(); r[:, i] = q[:, i] * np.cos(a) - q[:, j] * np.sin(a); r[:, j] = q[:, i] * np.sin(a) + q[:, j] * np.cos(a); return r + V(*c)
def path(p, pts, rs, k=.004):
    d = None
    for i in range(len(pts) - 1): e = cap(p, pts[i], pts[i + 1], rs[i], rs[i + 1]); d = e if d is None else smin(d, e, k)
    return d


# ---------------------------------------------------------------- поле -> сетка
def grid(f, lo, hi, h, B=8):
    lo, hi = V(*lo), V(*hi); nb = np.ceil((hi - lo) / h / B).astype(int); G = np.empty(nb * B + 1, F4)
    I = np.stack(np.meshgrid(*[np.arange(n) for n in nb], indexing='ij'), -1).reshape(-1, 3); d = np.concatenate([f(q.astype(F4)) for q in np.array_split(lo + (I + .5) * B * h, max(1, len(I) // 200000 + 1))]); near = np.abs(d) < B * h * .87 * 1.35 + .003
    for i, v in zip(I[~near], d[~near]): a = i * B; G[a[0]:a[0] + B + 1, a[1]:a[1] + B + 1, a[2]:a[2] + B + 1] = np.sign(v) * h
    O = np.stack(np.meshgrid(*[np.arange(B + 1)] * 3, indexing='ij'), -1).reshape(-1, 3)
    for part in np.array_split(I[near], max(1, near.sum() // 700)):
        v = f((lo + (part[:, None] * B + O[None]).reshape(-1, 3) * h).astype(F4)).reshape(len(part), B + 1, B + 1, B + 1)
        for i, q in zip(part, v): a = i * B; G[a[0]:a[0] + B + 1, a[1]:a[1] + B + 1, a[2]:a[2] + B + 1] = q
    v, t, _, _ = marching_cubes(G, 0, spacing=(h,) * 3, gradient_direction='ascent'); v = v.astype(F4) + lo
    # где поверхность легла точно в узел сетки, точки двоятся: сшить, иначе дальние сетки не упрощаются
    _, u, i = np.unique(np.round(v / (h * .02)).astype(np.int64), axis=0, return_index=True, return_inverse=True); t = i.reshape(-1)[t].astype(np.uint32); ok = (t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2]); return v[u], t[ok][:, ::-1]


def slope(f, p, e): return unit(np.stack([f(p + V(e, 0, 0)) - f(p - V(e, 0, 0)), f(p + V(0, e, 0)) - f(p - V(0, e, 0)), f(p + V(0, 0, e)) - f(p - V(0, 0, e))], -1)).astype(F4)


def fewer(p, n, c, t, count, wn=.012, wc=.02):
    """упростить до count треугольников, сохраняя нормали и краски"""
    f = lambda a: np.ascontiguousarray(a, 'f4'); p, at, w, i = f(p), f(np.c_[n, c]), f([wn] * 3 + [wc] * 3), np.ascontiguousarray(t, 'u4').ravel(); out = np.zeros(len(i), 'u4'); q = lambda a, k: a.ctypes.data_as(k); e = C.c_float()
    k = FN(q(out, UP), q(i, UP), len(i), q(p, FP), len(p), 12, q(at, FP), 24, q(w, FP), 6, None, int(count) * 3, .08, S.SIMPLIFY_ERROR_ABSOLUTE, C.byref(e)); return out[:k].reshape(-1, 3)


def pack(t, *arrays): u, i = np.unique(t, return_inverse=True); return i.reshape(-1, 3).astype(np.uint32), [a[u] for a in arrays]


# ---------------------------------------------------------------- точки на поверхности для мазков, без сгустков
def scatter(p, n, t, gap, rng, keep=None, most=20000):
    a, b, c = p[t[:, 0]], p[t[:, 1]], p[t[:, 2]]; ar = np.linalg.norm(np.cross(b - a, c - a), axis=1) / 2; m = min(int(ar.sum() / gap ** 2 * 7) + 8, most * 7); i = rng.choice(len(t), m, p=ar / ar.sum()); u = rng.random((m, 2)); f = u.sum(1) > 1; u[f] = 1 - u[f]; w = np.c_[1 - u.sum(1), u]
    P = (np.stack([a[i], b[i], c[i]], 1) * w[..., None]).sum(1); N = unit((np.stack([n[t[i, 0]], n[t[i, 1]], n[t[i, 2]]], 1) * w[..., None]).sum(1))
    if keep is not None: k = keep(P, N); k = rng.random(len(P)) < k if k.dtype != bool else k; P, N = P[k], N[k]
    if not len(P): return P, N
    tree = cKDTree(P); dead = np.zeros(len(P), bool); out = []
    for j in range(len(P)):
        if dead[j]: continue
        out.append(j); dead[tree.query_ball_point(P[j], gap)] = True
    return P[out].astype(F4), N[out].astype(F4)


# ---------------------------------------------------------------- сколько неба видно из точки: складки и подмышки темнее
def shade(p, n, tri, rays=48, far=.30, off=.004):
    import trimesh
    m = trimesh.Trimesh(tri[0], tri[1], process=False); from trimesh.ray.ray_pyembree import RayMeshIntersector; R = RayMeshIntersector(m); k = np.arange(rays) + .5; z = np.sqrt(1 - k / rays); r = np.sqrt(k / rays); a = k * 2.39996; d = np.stack([r * np.cos(a), r * np.sin(a), z], -1)
    t = unit(np.cross(n, np.where(np.abs(n[:, :1]) > .8, V(0, 1, 0), V(1, 0, 0)))); b = np.cross(n, t); D = (d[None, :, :1] * t[:, None] + d[None, :, 1:2] * b[:, None] + d[None, :, 2:] * n[:, None]).reshape(-1, 3); O = np.repeat(p + n * off, rays, 0); loc, ray, _ = R.intersects_location(O, D, multiple_hits=False); dist = np.full(len(O), far); dist[ray] = np.minimum(np.linalg.norm(loc - O[ray], axis=1), far); return (dist / far).reshape(-1, rays).mean(1) ** .8


# ---------------------------------------------------------------- файл того же вида, что у «Движка»: заголовок JSON и массивы подряд, всё сжато
class Pack:
    def __init__(s): s.head = {}; s.blob = []; s.n = 0
    def add(s, name, a, comps, norm=False): a = np.ascontiguousarray(a); b = a.tobytes(); pad = (-len(b)) % 8; s.head[name] = dict(o=s.n, n=int(a.size // comps), c=comps, t=a.dtype.str[1:], norm=norm); s.blob.append(b + b'\0' * pad); s.n += len(b) + pad
    def meta(s, name, v): s.head[name] = v
    def save(s, fn): h = json.dumps(s.head, ensure_ascii=False).encode(); h += b' ' * ((-len(h) - 8) % 8); raw = np.array([len(h), 0], '<u4').tobytes() + h + b''.join(s.blob); open(fn, 'wb').write(gzip.compress(raw, 9, mtime=0)); print(f'{os.path.basename(fn)}: {os.path.getsize(fn) / 1e3:.0f} КБ')

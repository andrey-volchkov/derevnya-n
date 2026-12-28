"""Лучи: что видно из точки, где тень, сколько неба над головой. Поверхность с краской складывается из предметов, у каждого свой номер."""
import numpy as np
from embreex import rtcore_scene as rs
from embreex.mesh_construction import TriangleMesh

nrm = lambda a: a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-9)
f32 = lambda a: np.ascontiguousarray(a, dtype=np.float32)


class Set:
    """весь набор предметов одной сеткой"""
    def __init__(s): s.P, s.N, s.C, s.I, s.K, s.names, s.n = [], [], [], [], [], [], 0

    def add(s, name, p, i, c, n=None):
        p = np.asarray(p, float); i = np.asarray(i, int).reshape(-1, 3); c = np.broadcast_to(np.asarray(c, float), p.shape)
        if n is None:
            f = np.cross(p[i[:, 1]] - p[i[:, 0]], p[i[:, 2]] - p[i[:, 0]]); n = np.zeros_like(p); [np.add.at(n, i[:, k], f) for k in range(3)]; n = nrm(n)
        s.P.append(p); s.N.append(np.asarray(n, float)); s.C.append(c); s.I.append(i + s.n); s.K.append(np.full(len(i), len(s.names))); s.names.append(name); s.n += len(p)

    def build(s):
        s.p, s.nr, s.c, s.i, s.k = (np.concatenate(a) for a in (s.P, s.N, s.C, s.I, s.K)); s.sc = rs.EmbreeScene(); TriangleMesh(s.sc, f32(s.p[s.i])); return s

    def hit(s, O, D):
        """ближайшее попадание: номер предмета (-1 небо), точка, нормаль к зрителю, краска, расстояние"""
        R = s.sc.run(f32(O), f32(D), output=1); ok = R['primID'] >= 0; t = s.i[R['primID'][ok]]; u, v = R['u'][ok][:, None], R['v'][ok][:, None]; mix = lambda a: a[t[:, 0]] * (1 - u - v) + a[t[:, 1]] * u + a[t[:, 2]] * v
        k = np.full(len(D), -1); k[ok] = s.k[R['primID'][ok]]; far = np.full(len(D), 1e9); far[ok] = R['tfar'][ok]; p = np.array(O, float) + D * np.minimum(far, 900.)[:, None]
        n = np.zeros_like(p); n[ok] = nrm(mix(s.nr)); back = (n * D).sum(1) > 0; n[back] *= -1; c = np.zeros_like(p); c[ok] = mix(s.c); return k, p, n, c, far

    def free(s, a, b=None, d=None, far=None):
        """свободен ли путь: из a в b или из a по направлению d"""
        if b is not None: d = b - a; far = np.linalg.norm(d, axis=1); d = d / far[:, None]; far = far - .02
        out = np.empty(len(a), bool)
        for i in range(0, len(a), 1 << 20):
            q = slice(i, i + (1 << 20)); r = s.sc.run(f32(a[q]), f32(d[q]), dists=f32(far[q]) if far is not None else None, query='OCCLUDED'); out[q] = r < 0
        return out


class Eye:
    def __init__(s, at, to, fov, w, h):
        s.at = np.array(at, float); s.f = nrm(np.array(to, float) - s.at); s.r = nrm(np.cross(s.f, [0, 0, 1.])); s.u = np.cross(s.r, s.f); s.k = np.tan(np.radians(fov / 2)); s.w, s.h = w, h

    def rays(s):
        X, Y = np.meshgrid((np.arange(s.w) + .5) / s.w * 2 - 1, 1 - (np.arange(s.h) + .5) / s.h * 2); D = nrm(s.f + s.r * (X * s.k * s.w / s.h)[..., None] + s.u * (Y * s.k)[..., None]).reshape(-1, 3)
        return np.broadcast_to(s.at, D.shape).copy(), D

    def see(s, p):
        """место точки на полотне в точках экрана и глубина"""
        d = p - s.at; z = d @ s.f; q = s.h / 2 / s.k / np.maximum(z, 1e-6); return s.w / 2 + d @ s.r * q, s.h / 2 - d @ s.u * q, z

"""Общее для заготовки: мост к исходникам, разбор сеток, упаковка в один файл для браузера."""
import gzip, json, math, os, sys
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, '..', '..', 'исходники')
OUT = os.path.join(HERE, '..', 'public', 'data')
os.makedirs(OUT, exist_ok=True)
sys.path.insert(0, SRC)
sys.dont_write_bytecode = True

import lib, assets as A          # noqa: E402  (исходники сцены)
from lib import fbm, sm, lin     # noqa: E402,F401

# ---------------------------------------------------------------- материалы
# Каждая вершина несёт: нижний слой (что внутри) и верхний слой (краска, побелка), их цвета,
# запас износа, шероховатость и металл. Браузер рисует все постройки одним материалом.
WOOD, GREY, LIME, GRAIN, PLASTER, END, STRAW, NOISE = range(8)
SOLID = -1.0                     # верхнего слоя нет


def srgb8(c):
    c = np.clip(np.asarray(c, float), 0, 1)
    return np.where(c <= .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055)


# имя: (нижний слой, цвет, верхний слой, цвет, износ 0..1 или SOLID, шероховатость, металл)
MATS = {
    'wood': (WOOD, '#ffffff', 0, '#ffffff', SOLID, .82, 0), 'grey': (GREY, '#ffffff', 0, '#ffffff', SOLID, .86, 0),
    'end': (END, '#b98f5c', 0, '#ffffff', SOLID, .9, 0), 'white': (GREY, '#e0cdb0', LIME, '#efe8d8', .50, .9, 0),
    'dark': (NOISE, '#120d09', 0, '#ffffff', SOLID, .95, 0), 'clay': (PLASTER, '#a98c66', 0, '#ffffff', SOLID, .95, 0),
    'brick': (PLASTER, '#ddd3c0', 0, '#ffffff', SOLID, .9, 0), 'soot': (NOISE, '#1a1614', 0, '#ffffff', SOLID, .95, 0),
    'blue': (GREY, '#efe4d2', GRAIN, '#2f6f9e', .38, .55, 0), 'cream': (GREY, '#efe4d2', GRAIN, '#f0e6cf', .36, .55, 0),
    'ochre': (GREY, '#efe4d2', GRAIN, '#b0632c', .40, .55, 0), 'green': (GREY, '#efe4d2', GRAIN, '#3f7359', .40, .55, 0),
    'glass': (NOISE, '#0b1318', 0, '#ffffff', SOLID, .06, 0), 'painted': (NOISE, None, 0, '#ffffff', SOLID, .85, 0),
    'thatch': (STRAW, '#ffffff', 0, '#ffffff', SOLID, .95, 0), 'skirt': (STRAW, '#e8d8b0', 0, '#ffffff', SOLID, .95, 0),
    'iron': (NOISE, '#4b4540', 0, '#ffffff', SOLID, .5, .6), 'plaster': (PLASTER, '#f2ece0', 0, '#ffffff', SOLID, .9, 0),
    'roofgreen': (NOISE, '#4b7a63', 0, '#ffffff', SOLID, .45, 0), 'gold': (NOISE, '#d9a441', 0, '#ffffff', SOLID, .28, 1),
    'bark': (GREY, '#b09c86', 0, '#ffffff', SOLID, .95, 0), 'char': (GREY, '#2a2320', 0, '#ffffff', SOLID, .95, 0),
    'copper': (NOISE, '#b5652f', 0, '#ffffff', SOLID, .3, .9),
}


def to_three(v):
    """Blender (x, y, z вверх) -> браузер (x, y вверх, z на зрителя)"""
    v = np.asarray(v); return np.stack([v[..., 0], v[..., 2], -v[..., 1]], -1)


def arrays(mb, names=None):
    """MB исходников -> массивы вершин. Плоские грани получают свои вершины, гладкие делят общие."""
    names = names or A.NAMES
    P, N, U, VA, CO, MT, I = [], [], [], [], [], [], []; n = 0; base = 0
    for V, uv, va, col, L, T, mt, smo in zip(mb.V, mb.UV, mb.A, mb.C, mb.loops, mb.tot, mb.mats, mb.smo):
        k = int(T[0]); F = (L - base).reshape(-1, k); base += len(V)
        tri = np.concatenate([F[:, [0, i, i + 1]] for i in range(1, k - 1)]); tm = np.concatenate([mt] * (k - 2)); a, b, c = V[tri[:, 0]], V[tri[:, 1]], V[tri[:, 2]]
        fn = np.cross(b - a, c - a); ok = np.linalg.norm(fn, axis=1) > 1e-10; tri, tm, fn = tri[ok], tm[ok], fn[ok]
        if not len(tri): continue
        if smo[0]:
            # гладкая сетка: нормали складываем по совпадающим точкам, чтобы не было шва
            q = np.round(V, 4); _, inv = np.unique(q, axis=0, return_inverse=True); inv = inv.ravel(); acc = np.zeros((inv.max() + 1, 3))
            for j in range(3): np.add.at(acc, inv[tri[:, j]], fn)
            nn = lib.nrm(acc[inv]); m = np.full(len(V), tm[0]); P.append(V); N.append(nn); U.append(uv); VA.append(va); CO.append(col); MT.append(m); I.append(tri + n); n += len(V)
        else:
            fn = lib.nrm(fn); idx = tri.ravel(); P.append(V[idx]); N.append(np.repeat(fn, 3, 0)); U.append(uv[idx]); VA.append(va[idx]); CO.append(col[idx]); MT.append(np.repeat(tm, 3)); I.append(np.arange(len(idx)).reshape(-1, 3) + n); n += len(idx)
    r = dict(p=np.concatenate(P), n=np.concatenate(N), uv=np.concatenate(U), var=np.concatenate(VA), col=np.concatenate(CO), mat=np.concatenate(MT).astype(int), i=np.concatenate(I), names=names)
    return weld(r)


def weld(m):
    """одинаковые вершины сливаем, лишние выкидываем"""
    key = np.c_[np.round(m['p'], 4), np.round(m['n'], 2), np.round(m['uv'], 4), np.round(m['var'], 3), m['mat']]
    key = np.ascontiguousarray(key.astype(np.float32)); v = key.view(np.dtype((np.void, key.dtype.itemsize * key.shape[1]))).ravel()
    _, first, inv = np.unique(v, return_index=True, return_inverse=True); i = inv.ravel()[m['i']]
    used = np.unique(i); back = np.zeros(len(first), int); back[used] = np.arange(len(used)); s = first[used]
    return dict(p=m['p'][s], n=m['n'][s], uv=m['uv'][s], var=m['var'][s], col=m['col'][s], mat=m['mat'][s], i=back[i], names=m['names'])


# ---------------------------------------------------------------- мягкие тени (сколько неба видит точка)
def sphere_dirs(n, seed=0):
    """косинусное распределение вокруг оси z"""
    i = np.arange(n) + .5; r = np.sqrt(i / n); g = i * 2.399963 + seed; return np.stack([r * np.cos(g), r * np.sin(g), np.sqrt(1 - r * r)], 1)


def occlusion(p, n, occl_p, occl_i, rays=96, eps=.012, bounce=.32, ground=True, two=False):
    """доля света неба в точке; bounce: сколько возвращают соседние стены"""
    from embreex import rtcore_scene as rs
    from embreex.mesh_construction import TriangleMesh
    scene = rs.EmbreeScene(); TriangleMesh(scene, np.ascontiguousarray(occl_p[occl_i], dtype=np.float32))
    D = sphere_dirs(rays); out = np.zeros(len(p)); free = np.zeros(len(p)); n = lib.nrm(n)
    t = np.where(np.abs(n[:, 2:3]) < .9, [[0, 0, 1.]], [[1., 0, 0]]); u = lib.nrm(np.cross(t, n)); w = np.cross(n, u)
    for s in range(0, len(p), 20000):
        q = slice(s, s + 20000); k = len(p[q]); d = (u[q][:, None] * D[None, :, :1] + w[q][:, None] * D[None, :, 1:2] + n[q][:, None] * D[None, :, 2:]).reshape(-1, 3).astype(np.float32)
        o = np.repeat(p[q] + n[q] * eps, rays, 0).astype(np.float32); hit = scene.run(o, d, query='OCCLUDED') >= 0
        val = np.where(hit, bounce, 1.)
        if ground:   # у самой земли темнее: рядом своя тень и трава
            dn = d[:, 2] < -.02; dist = np.where(dn, o[:, 2] / np.maximum(-d[:, 2], 1e-3), 1e3); val = np.where(~hit & dn, .55 + .45 * np.clip(dist / 1.6, 0, 1), val)
        out[q] = val.reshape(k, rays).mean(1); free[q] = (~hit).reshape(k, rays).mean(1)
    return out, free


# ---------------------------------------------------------------- упаковка
class Pack:
    """Один файл: заголовок JSON и массивы подряд, всё сжато gzip."""
    def __init__(s): s.head = {}; s.blob = []; s.n = 0

    def add(s, name, a, comps, norm=False):
        a = np.ascontiguousarray(a); b = a.tobytes(); pad = (-len(b)) % 8
        s.head[name] = dict(o=s.n, n=int(a.size // comps), c=comps, t=a.dtype.str[1:], norm=norm); s.blob.append(b + b'\0' * pad); s.n += len(b) + pad

    def meta(s, name, v): s.head[name] = v

    def save(s, fn):
        h = json.dumps(s.head, ensure_ascii=False).encode(); h += b' ' * ((-len(h) - 8) % 8); raw = np.array([len(h), 0], '<u4').tobytes() + h + b''.join(s.blob)
        with open(os.path.join(OUT, fn), 'wb') as f: f.write(gzip.compress(raw, 9, mtime=0))
        print(f'{fn}: {len(raw)/1e6:.1f} МБ, сжато {os.path.getsize(os.path.join(OUT, fn))/1e6:.2f} МБ', flush=True)


def u8(a): return np.clip(np.round(np.asarray(a, float) * 255), 0, 255).astype(np.uint8)
def s8(a): return np.clip(np.round(np.asarray(a, float) * 127), -127, 127).astype(np.int8)


def pack_mesh(pk, name, m, ao):
    """постройка: положение, нормаль, фактура, два цвета, параметры"""
    nm = m['names']; T = [MATS[x] for x in nm]; k = m['mat']
    lay0 = np.array([t[0] for t in T])[k]; lay1 = np.array([t[2] for t in T])[k]; wear = np.array([t[4] for t in T])[k]; ro = np.array([t[5] for t in T])[k]; me = np.array([t[6] for t in T])[k]
    c0 = np.array([lin(t[1]) if t[1] else (1, 1, 1) for t in T])[k] * np.where(np.array([t[1] is None for t in T])[k][:, None], m['col'], 1); c1 = np.array([lin(t[3]) for t in T])[k]
    # разнобой между брёвнами: как в исходном материале дерева
    wd = np.isin(lay0, (WOOD, GREY)); f = np.where(wd, .72 + .55 * m['var'], 1.); c0 = np.clip(c0 * f[:, None], 0, 1)
    z = m['p'][:, 2]; low = np.where(np.array([x == 'white' for x in nm])[k], (1.1 - z) * .10, 0)
    w = np.where(wear < 0, 0, np.clip(wear + low, .02, 1))
    pk.add(name + '.p', to_three(m['p']).astype('<f4'), 3); pk.add(name + '.n', np.c_[s8(to_three(m['n'])), np.zeros(len(z), np.int8)], 4, True)
    pk.add(name + '.uv', m['uv'].astype('<f4'), 2); pk.add(name + '.c0', np.c_[u8(srgb8(c0)), u8(ao)], 4, True); pk.add(name + '.c1', np.c_[u8(srgb8(c1)), u8(w)], 4, True)
    pk.add(name + '.k', np.c_[lay0.astype(np.uint8), lay1.astype(np.uint8), u8(ro), u8(me)], 4)
    i = m['i'].astype('<u4' if len(z) > 65535 else '<u2').ravel(); pk.add(name + '.i', i, 1)
    print(f'  {name}: {len(i)//3:,d} треугольников, {len(z):,d} вершин', flush=True)

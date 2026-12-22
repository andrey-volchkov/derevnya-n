"""1942 год, грубая проба: печь, обгоревший сруб и куча головешек из исходников. Пишет war.bin
   python prep/war.py ../исходники public/data/war.bin"""
import gzip, json, math, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); SRC, OUT = sys.argv[1:3]
sys.path[:0] = [os.path.join(HERE, '../../виды/prep/stub'), SRC]; sys.dont_write_bytecode = True
import mathutils, types; tess = types.ModuleType('mathutils.geometry'); tess.tessellate_polygon = lambda loops: [(0, i, i + 1) for i in range(1, len(loops[0]) - 1)]; sys.modules['mathutils.geometry'] = tess   # своды печи выпуклые, веера хватает
import lib; import assets as A; lib.Vector = tuple
def turn(a, n, ax): c, s = math.cos(a), math.sin(a); return np.array(dict(X=[[1, 0, 0], [0, c, -s], [0, s, c]], Y=[[c, 0, s], [0, 1, 0], [-s, 0, c]], Z=[[c, -s, 0], [s, c, 0], [0, 0, 1]])[ax])
lib.Matrix = types.SimpleNamespace(Rotation=turn)
from lib import MB, lin
mi = A.mi; out = {}; blob = b''
def put(name, a, t):
    global blob
    a = np.ascontiguousarray(a, t); out[name] = dict(t={'<f4': 'f4', 'i1': 'i1', 'u1': 'u1'}[t], n=len(a), c=a.shape[1], o=len(blob)); b = a.tobytes(); blob += b + b'\0' * (-len(b) % 4)
srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-6) ** (1 / 2.4) - .055)
COL = {mi['brick']: '#d9d1c4', mi['soot']: '#120e0c', mi['char']: '#1d1613'}
def save(name, mb):
    V = np.concatenate(mb.V); L = np.concatenate(mb.loops); N = np.concatenate(mb.tot); m = np.concatenate(mb.mats); va = np.concatenate(mb.A); at = np.concatenate([[0], np.cumsum(N)[:-1]]); T = []; K = []
    for s, n, k in zip(at, N, m):
        for j in range(1, n - 1): T.append((L[s], L[s + j], L[s + j + 1])); K.append(k)
    T = np.array(T); P = V[T]; n = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
    c = np.array([lin(COL.get(k, '#1d1613')) for k in K]) * (.72 + .5 * va[T].mean(1))[:, None]
    if name == 'stove':   # копоть над устьем и у верха трубы
        z = P[..., 2].mean(1); y = P[..., 1].mean(1); s = np.clip(1.2 - np.abs(z - 1.9) * 1.1, 0, 1) * (y < -.7) + np.clip((z - 4.2) / 1.1, 0, 1) * .8; c = c * (1 - np.clip(s, 0, .85))[:, None]
    f = lambda v: np.stack([v[..., 0], v[..., 2], -v[..., 1]], -1)
    put(name + '.p', f(P).reshape(-1, 3), '<f4'); put(name + '.n', np.round(np.repeat(f(n), 3, 0) * 127), 'i1'); put(name + '.c', np.round(np.clip(srgb(np.repeat(c, 3, 0)), 0, 1) * 255), 'u1'); print(name, len(T))
E = np.eye(4); s = MB(); A.stove(s, E); save('stove', s)
r = np.random.default_rng(3); b = MB()   # остатки сруба: как в исходниках, scene.py, state="burnt"
def log(mb, p, q, r0, r1, seg=4): mb.cyl(p, q, r0, r1, 8, mi['char'], M=None, seg=seg, wob=.02)
for i in range(34):
    a = r.choice([0, math.pi / 2]) + r.normal(0, .35); l = r.uniform(1., 4.4); c = np.array([r.uniform(-5.4, 5.4), r.uniform(-2.7, 2.7), .12 + r.random() * .3]); d = np.array([math.cos(a), math.sin(a), r.normal(0, .10)]) * l / 2; log(b, c - d, c + d, .13, r.uniform(.05, .11))
for i in range(5):
    for sx, sy, ex, ey in ((-5.9, -2.7, 5.2 - i * 1.5, -2.7), (-5.75, -2.7, -5.75, 2.6 - i * .8), (5.75, -2.7, 5.75, 1.4 - i * .9)): log(b, (sx, sy, .30 + i * .235), (ex, ey, .30 + i * .235 + r.normal(0, .03)), .13, .08, 5)
for x, y, h in ((-5.75, -2.7, 2.4), (5.75, -2.7, 1.7), (5.75, 2.7, 2.1), (-5.75, 2.7, 1.2)): log(b, (x, y, 0), (x + .12, y, h), .12, .05)
for i in range(5): x = r.uniform(-4.5, 4.5); log(b, (x, -2.6, 1.2), (x + r.normal(0, .8), 1.6, .3 + r.random()), .10, .06)   # упавшие стропила
save('crib', b); h = MB()
for i in range(22): a = r.random() * 3.1; l = r.uniform(1, 3.6); c = np.array([r.uniform(-3., 3.), r.uniform(-2., 2.), .12 + .25 * r.random()]); d = np.array([math.cos(a), math.sin(a), r.normal(0, .16)]) * l / 2; log(h, c - d, c + d, .12, .06, 3)
for x, y in ((-3.1, -2.1), (3., 1.9), (3.1, -2.)): log(h, (x, y, 0), (x + .1, y, .9 + 1.2 * r.random()), .12, .06, 3)
save('heap', h)
j = json.dumps(out).encode(); j += b' ' * (-len(j) % 4); open(OUT, 'wb').write(gzip.compress(len(j).to_bytes(4, 'little') + b'\0' * 4 + j + blob, 9, mtime=0)); print(os.path.getsize(OUT) // 1024, 'КБ')

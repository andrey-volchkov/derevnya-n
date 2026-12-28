"""Деревья: ветки, листья и плоские картинки для дальнего леса. Садовые цветы."""
from common import *
from PIL import Image

LEAF = dict(apple=[(0, '#3a5f22'), (.4, '#4f7a2c'), (.75, '#6f9438'), (1, '#8ca645')], oak=[(0, '#2f5020'), (.45, '#446b28'), (.8, '#5f8433'), (1, '#7d9440')], willow=[(0, '#46602f'), (.5, '#64803f'), (1, '#94a868')])
LEAF['birch'] = LEAF['apple']
KINDS = [('oak', 2), ('apple', 1), ('apple', 2), ('apple', 3), ('willow', 3), ('willow', 4), ('birch', 5), ('oak', 6)]
VIEWS, CELL = 8, 256


def rampc(x, st): c = np.array([lin(b) for _, b in st]); return np.stack([np.interp(x, [a for a, _ in st], c[:, k]) for k in range(3)], -1)


def crown(kind, seed):
    wd, lf, T = A.tree(kind, seed); V = lf.V[0].reshape(-1, 4, 3); var = lf.A[0][::4]; c = V.mean(1); u = (V[:, 2] - V[:, 0]) / 2; v = (V[:, 3] - V[:, 1]) / 2; ctr = T.mean(0); r = c - ctr; ext = np.percentile(np.abs(r), 97, axis=0)
    dep = np.clip(np.linalg.norm(r / ext, axis=1) / 1.25, 0, 1); ao = np.clip((.22 + .78 * dep ** 1.6) * (.80 + .20 * np.clip(r[:, 2] / ext[2], -1, 1)), 0, 1); return wd, dict(c=c, u=u, v=v, var=np.clip(var, 0, 1), ao=ao, n=lib.nrm(r / ext + [0, 0, .25]), quad=V)


def thin(wd, rmin):
    """ветки потоньше выкидываем: среди листьев их не видно"""
    out = A.MB()
    for i in range(len(wd.V)):
        V = wd.V[i]
        if np.linalg.norm(V[0] - V[len(V) // 6 // 2 if len(V) > 30 else 2]) / 2 < rmin: continue
        k = int(wd.tot[i][0]); F = (wd.loops[i] - sum(len(q) for q in wd.V[:i])).reshape(-1, k) if i < 1 else (wd.loops[i] - wd._b[i]).reshape(-1, k); out.add(V, F, A.mi['bark'], wd.UV[i], wd.A[i], wd.C[i], True)
    return out


def impostor(kind, wd, L):
    """восемь видов дерева по кругу: цвет, прозрачность, нормаль"""
    from embreex import rtcore_scene as rs
    from embreex.mesh_construction import TriangleMesh
    w = arrays(wd); q = L['quad']; tri = np.concatenate([w['p'][w['i']], q[:, [0, 1, 2]], q[:, [0, 2, 3]]]).astype(np.float32); nb = len(w['i']); nl = len(q); sc = rs.EmbreeScene(); TriangleMesh(sc, tri)
    bn = w['n'][w['i']].mean(1); col = np.concatenate([np.tile(lin('#57483a'), (nb, 1)), np.tile(rampc(L['var'], LEAF[kind]), (2, 1))]); nor = np.concatenate([bn, np.tile(L['n'], (2, 1))]); ao = np.concatenate([np.full(nb, .5), np.tile(L['ao'], 2)])
    top = tri[..., 2].max(); rad = np.hypot(tri[..., 0], tri[..., 1]).max(); size = max(top + .2, 2 * rad) * 1.02; S = 3; n = CELL * S; el = math.radians(7); outA, outN = [], []
    for k in range(VIEWS):
        a = k / VIEWS * 2 * np.pi; f = np.array([-math.sin(a) * math.cos(el), -math.cos(a) * math.cos(el), -math.sin(el)]); rt = np.array([-math.cos(a), math.sin(a), 0]); up = np.cross(rt, f); g = (np.arange(n) + .5) / n - .5; X, Y = np.meshgrid(g * size, -g * size + size / 2 - .1)
        o = (X[..., None] * rt + Y[..., None] * up - f * 60).reshape(-1, 3).astype(np.float32); d = np.broadcast_to(f, o.shape).astype(np.float32); h = sc.run(o, np.ascontiguousarray(d)); m = h >= 0; C = np.zeros((n * n, 3)); N = np.zeros((n * n, 3)); O = np.zeros(n * n); C[m] = col[h[m]]; N[m] = nor[h[m]]; O[m] = ao[h[m]]
        av = lambda z: z.reshape(CELL, S, CELL, S, -1).mean((1, 3)); al = av(m.astype(float)); i = np.maximum(al, 1e-4); C, N, O = av(C) / i, av(N) / i, av(O[:, None]) / i
        for _ in range(6):    # цвет чуть выпускаем за край, чтобы не было тёмной каймы
            e = al[..., 0] < .02; k_ = np.ones_like(al); s0 = sum(np.roll(np.where(e[..., None], 0, np.dstack([C, N, O])), s, x) for s in (-1, 1) for x in (0, 1)); w0 = sum(np.roll(np.where(e, 0, 1.), s, x) for s in (-1, 1) for x in (0, 1)); g0 = e & (w0 > 0); t = s0 / np.maximum(w0, 1)[..., None]; C[g0], N[g0], O[g0] = t[g0][:, :3], t[g0][:, 3:6], t[g0][:, 6:]; al = np.where(g0[..., None], np.maximum(al, .021), al)
        outA.append(np.dstack([u8(srgb8(C)), u8(np.where(al < .03, 0, al))])); outN.append(np.dstack([u8(to_three(lib.nrm(N)) * .5 + .5), u8(O)]))
    return np.hstack(outA), np.hstack(outN), size


def main():
    pk = Pack(); IA, IN, info = [], [], []
    for kind, seed in KINDS:
        wd, L = crown(kind, seed); wd._b = np.cumsum([0] + [len(v) for v in wd.V]); nm = f'{kind}{seed}'; a, n, size = impostor(kind, wd, L); IA.append(a); IN.append(n)
        if (kind, seed) != ('oak', 6):
            for l, r in ((0, .012), (1, .035 if kind != 'apple' else .02)):
                m = arrays(thin(wd, r)); ao = np.clip(.45 + .4 * (m['p'][:, 2] < 2.2), 0, 1); pack_mesh(pk, f'{nm}.w{l}', m, ao)
            o = np.random.default_rng(3).permutation(len(L['c'])); ps = float(np.abs(L['c']).max()) * 1.001; us = float(max(np.abs(L['u']).max(), np.abs(L['v']).max()) * 1.001)
            pk.add(nm + '.lc', np.round(to_three(L['c'][o]) / ps * 32767).astype('<i2'), 3, True); pk.add(nm + '.lu', s8(to_three(L['u'][o]) / us), 3, True); pk.add(nm + '.lv', s8(to_three(L['v'][o]) / us), 3, True); pk.add(nm + '.ln', s8(to_three(L['n'][o])), 3, True); pk.add(nm + '.la', np.c_[u8(L['var'][o]), u8(L['ao'][o])], 2, True)
            pk.meta(nm + '.leaf', dict(ps=ps, us=us, n=len(o), ramp=[[a_, [round(float(x), 4) for x in lin(b)]] for a_, b in LEAF[kind]])); print(f'  {nm}: листьев {len(o):,d}', flush=True)
        info.append(dict(name=nm, size=round(float(size), 3)))
    pk.meta('impostors', dict(views=VIEWS, cell=CELL, rows=info)); Image.fromarray(np.vstack(IA)).save(os.path.join(OUT, 'trees_a.webp'), quality=88, method=4, exact=True); Image.fromarray(np.vstack(IN)).save(os.path.join(OUT, 'trees_n.webp'), quality=88, method=4, exact=True)
    for k, n in (('sun', 4), ('mallow', 8), ('daisy', 1), ('corn', 1), ('poppy', 1), ('tansy', 1), ('cabbage', 3), ('pumpkin', 2)):
        for s in range(n): m = arrays(A.flower(k, s), ['painted']); pk.add(f'{k}{s}.p', to_three(m['p']).astype('<f4'), 3); pk.add(f'{k}{s}.n', np.c_[s8(to_three(m['n'])), np.zeros(len(m['p']), np.int8)], 4, True); pk.add(f'{k}{s}.c', np.c_[u8(srgb8(m['col'])), np.full(len(m['p']), 255, np.uint8)], 4, True); pk.add(f'{k}{s}.i', m['i'].astype('<u2').ravel(), 1)
    pk.save('plants.bin'); print('картинки деревьев', [round(os.path.getsize(os.path.join(OUT, f)) / 1e6, 2) for f in ('trees_a.webp', 'trees_n.webp')], 'МБ')


if __name__ == '__main__': main()

"""Земля по всему кругу: высоты, цвет, где трава и хлеба, мягкие тени у стен. И расстановка предметов."""
from common import *
import scene as SC
from PIL import Image

W = SC.World('natura', 'live'); C0 = (2., 8.)          # середина двора
MAPS = dict(near=(128., 2048), mid=(832., 2048), far=(6656., 2048))
COVER = dict(near=(128., 1024), mid=(448., 512))
KIND = dict(grass=0, rye=1, oat=2, hemp=3, clover=4, potato=5, buck=6, stub=7, fallow=8)
VAR = [1, 2, 3, 4]
FOOT = [(0, 0, .03, 6.6, 3.6)] + [(x, y, r, 6.2, 3.5) for x, y, r, _ in W.L['houses']] + [(-7.5, 14.5, .06, 4.6, 3.1)]
FENCE = [[(-6.1, -3.5), (-12.6, -4.2), (-21.2, -4.6), (-21.6, 3.4), (-20.6, 12.5), (-12.2, 14.2)], [(-12.6, -4.2), (-12.4, 3.0)], [(6.2, -3.1), (9.3, -2.9)], [(10.9, 1.0), (11.2, 9.0), (9.6, 18.4), (3.0, 19.8), (-3.0, 18.6)]]


def axis(size, n): return (np.arange(n) + .5) / n * size - size / 2


def free(x, y):
    ok = np.ones(x.shape, bool)
    for hx, hy, rz, a, b in FOOT: dx, dy = x - hx, y - hy; u = dx * math.cos(rz) + dy * math.sin(rz); v = -dx * math.sin(rz) + dy * math.cos(rz); ok &= ~((np.abs(u) < a) & (np.abs(v) < b))
    return ok & (np.hypot(x - 7.2, y - 14.8) > 2.0)


def strip(size, n, i0, i1):
    """полоса карты: цвет и маски из исходных формул; строка 0: юг"""
    X, Y = np.meshgrid(C0[0] + axis(size, n), C0[1] + axis(size, n)[i0:i1]); z, C = W.ground(X, Y); m = W.m
    dn = (1 - np.clip(m['dirt'] * 1.25, 0, 1)) * (1 - m['beds']) * (1 - m['ravine'] * .8) * free(X, Y); fld = m['field'] > .5
    k = np.zeros(X.shape, np.uint8)
    for a, b in KIND.items(): k[(m['kind'] == a) & fld & (m['bnd'] > .85) & (m['ravine'] < .2) & (m['road'] > 2.6)] = b
    patch = fbm(X * .5, Y * .5, 3, 88); g = dn * np.where(fld, np.where(m['bnd'] < .6, .9, 0), 1.) * np.clip(.45 + .75 * patch, 0, 1); g = np.where(k > 0, (k < 7) * 1., g); fl = (fbm(X * .3, Y * .3, 3, 99) > .5) & (k == 0)
    return u8(srgb8(C)), u8(g), k, u8(patch), u8(m['dirt']), fl


def ground_ao(rows):
    """тень от построек на земле рядом с ними"""
    P, I, n = [], [], 0; rnd = np.random.default_rng(1)
    for name, mk in (('izba', lambda m: A.izba(m, I4, seed=2, dens=1, detail=1)), ('barn', lambda m: A.barn(m, I4, seed=5, dens=1)), ('stack', lambda m: A.stack(m, I4, 2.1, 3.7, 1)), ('well', lambda m: A.well(m, I4)), ('cart', lambda m: A.cart(m, I4)), ('fence', None)):
        if name == 'fence': b = np.array([(0, -.05, 0), (2, -.05, 0), (2, .05, 1.2), (0, .05, 1.2)]); q = dict(p=b, i=np.array([(0, 1, 2), (0, 2, 3)]))
        else: mb = A.MB(); mk(mb); q = arrays(mb)
        for r in [r for r in rows if r['m'] == name]: P.append(q['p'] @ lib.place(0, 0, 0, r['rz'], r.get('sc', 1))[:3, :3].T + [r['x'], r['y'], 0]); I.append(q['i'] + n); n += len(q['p'])
    n = 400; g = axis(50, n); X, Y = np.meshgrid(C0[0] - 4 + g, C0[1] - 2 + g); p = np.stack([X, Y, np.full_like(X, .03)], -1).reshape(-1, 3); ao, _ = occlusion(p, np.tile([0, 0, 1.], (len(p), 1)), np.concatenate(P), np.concatenate(I), 48, bounce=.25, ground=False); return ao.reshape(n, n)


I4 = np.eye(4)


def layout():
    H = lambda x, y: float(W.height(np.array([float(x)]), np.array([float(y)]))[0]); rows = []; r = np.random.default_rng(12)
    def put(m, x, y, rz=0., sc=1., dz=0., **k): rows.append(dict(m=m, x=round(float(x), 3), y=round(float(y), 3), z=round(H(x, y) + dz, 3), rz=round(float(rz), 4), sc=round(float(sc), 3), **{**dict(с=1898), **k}))
    put('izba', 0, 0, .03); put('barn', -7.5, 14.5, .06); put('stack', 7.2, 14.8); put('well', -9.6, -5.6, .25); put('cart', 14.3, 1.6, 1.78)
    for x, y, rz, k in W.L['houses']: put(f'izba{k + 1}', x, y, rz); put('barn1', x - math.sin(rz) * 7.6 - math.cos(rz) * 3, y + math.cos(rz) * 7.6 - math.sin(rz) * 3, rz + .1)
    put('load', 14.3, 1.6, 1.78); put('line', -12.8, 4.3); put('cross', -19.5, -9.2, .2)
    for x, y in ((-16.5, 8.2), (-14.6, 9.4), (-17.6, 10.6), (-13.6, 7.4)): put('hive', x, y)
    cx, cy, cs, cr = W.L['church']; put('church', cx, cy, cr, cs, -.15)
    for x, y, s, f, a in W.L['mills']: put('mill', x, y, f, s)
    fp = [(p, 1) for p in FENCE]
    for hx, hy, rz, _ in W.L['houses'][:6]:
        c, s = math.cos(rz), math.sin(rz); T = lambda a, b: (hx + a * c - b * s, hy + a * s + b * c); fp += [([T(-5.6, -2.9), T(-9.6, -3.0), T(-9.8, 9.5)], 0), ([T(5.6, -2.6), T(8.2, -2.6), T(8.4, 9.0)], 0)]
    tops = []
    for path, own in fp:
        for (ax, ay), (bx, by) in zip(path[:-1], path[1:]):
            l = math.hypot(bx - ax, by - ay); n = max(int(round(l / 1.96)), 1); a = math.atan2(by - ay, bx - ax)
            for i in range(n):
                x, y = ax + (bx - ax) * i / n, ay + (by - ay) * i / n; z, ze = H(x, y), H(ax + (bx - ax) * (i + 1) / n, ay + (by - ay) * (i + 1) / n)
                rows.append(dict(m='fence', x=round(x, 3), y=round(y, 3), z=round(z, 3), rz=round(a, 4), rx=round(float(r.normal(0, .03)), 4), ry=round(-math.atan2(ze - z, l / n), 4), sx=round(l / n / 1.98, 4), sz=round(float(r.uniform(.94, 1.06)), 3), v=int(r.integers(0, 3)), own=own, с=1898)); tops.append((x + .24 * math.cos(a), y + .24 * math.sin(a), z))
    for k, i in enumerate((0, 2, 3, 6, 8, 23, 25)):
        if i < len(tops): x, y, z = tops[i]; rows.append(dict(m='pot', x=round(x, 3), y=round(y, 3), z=round(z + 1.42, 3), rz=0., sc=1.15, v=k % 4, с=1898))
    # суслоны рядами на жнивье, как в исходной сцене, но по всему кругу
    gx, gy = np.meshgrid(np.arange(-230, 230, 5.2), np.arange(-230, 330, 6.4), indexing='ij'); gx = gx.ravel() + r.normal(0, .25, gx.size); gy = gy.ravel() + r.normal(0, .25, gy.size); gz, _ = W.ground(gx, gy); m = W.m; k = (m['field'] > .8) & (m['kind'] == 'stub') & (np.abs(m['f'] - .5) < .3) & (m['road'] > 3) & free(gx, gy)
    for x, y, z in zip(gx[k], gy[k], gz[k]): rows.append(dict(m='suslon', x=round(float(x), 2), y=round(float(y), 2), z=round(float(z), 2), rz=round(float(r.random() * 6.28), 2), sc=round(float(r.uniform(1., 1.2)), 2), с=1898))
    # деревья: те же места, что в исходной сцене
    r = np.random.default_rng(31)
    def T(kind, seed, x, y, sc=1., rz=None): put(f'{kind}{seed}', x, y, r.random() * math.tau if rz is None else rz, sc, -.05, tree=1)
    T('oak', 2, -15.5, 19.5, 1.15, .4)
    for i, (x, y) in enumerate(((-15.5, 5.6), (-18.6, 7.4), (-10.6, 8.2), (-14.8, 12.4), (-18.9, 11.8), (-9.8, 11.2))): T('apple', 1 + i % 3, x, y, r.uniform(1.15, 1.45))
    for i, (hx, hy, rz, k) in enumerate(W.L['houses']):
        for j in range(3): a = rz + math.pi / 2 + r.uniform(-.9, .9); q = r.uniform(9, 13); T('apple', 1 + (i + j) % 3, hx + q * math.cos(a), hy + q * math.sin(a), r.uniform(1.1, 1.5))
    for x, y, sc in ((28.5, 1.0, 1.1), (19.8, 18.8, 1.2), (3.5, 39, 1.2), (-14, 57, 1.4), (-37, 40, 1.6), (-42, 46, 1.4), (-33, 46, 1.5), (-4, 74, 1.5), (14, 78, 1.4), (30, 42, 1.4)): T('willow', 3 if x > 0 else 4, x, y, sc)
    for a in (.3, 1.4, 2.5, 3.6, 4.4, 5.4): T('birch', 5, cx + 15 * cs * math.cos(a) - 4 * cs, cy + 12 * cs * math.sin(a), .8 * cs ** .5)
    # огород и цветы у стены
    r = np.random.default_rng(77); x0, x1, y0, y1 = W.beds
    for x, y in [(-7.2 - i * .62 + r.normal(0, .12), -4.75 - .012 * i + r.normal(0, .16)) for i in range(21)] + [(11.8 + r.normal(0, .2), 2.2 + i * .8) for i in range(7)]: put('sun', x, y, r.normal(.35, .3), r.uniform(.85, 1.2), v=int(r.integers(0, 4)))
    for x, y in [(-5.7 + i * .21 + r.normal(0, .06), -3.35 + r.normal(0, .13)) for i in range(5)] + [(-3.55 + r.normal(0, .12), -3.35) for _ in range(3)] + [(-1.65 + r.normal(0, .12), -3.35) for _ in range(3)] + [(.45 + i * .16, -3.4 + r.normal(0, .1)) for i in range(6)] + [(4.2 + i * .25, -3.3 + r.normal(0, .1)) for i in range(7)]: put('mallow', x, y, r.normal(.1, .3), r.uniform(.65, 1.), v=int(r.integers(0, 8)))
    for i in range(8):
        for j in range(11):
            x, y = x0 + .5 + i * .95 + r.normal(0, .05), y0 + .45 + j * .55 + r.normal(0, .05); pk = x > x1 - 2.1 and r.random() < .75
            if pk or r.random() < .93: put('pumpkin' if pk else 'cabbage', x, y, r.random() * math.tau, r.uniform(.85, 1.3), .05, v=int(r.integers(0, 2)))
    return rows


def forest():
    """рощи и лес на гребнях: то же правило, что в исходнике, но по всему кругу"""
    r = np.random.default_rng(32); out = []
    for i in range(26): a = r.random() * math.tau; out.append((-62 + 34 * math.cos(a) * r.uniform(.8, 1.3), 212 + 22 * math.sin(a), r.uniform(1.3, 2.), r.random() * math.tau, 6))   # роща за церковью
    while len(out) < 5200:
        n = 20000; d = r.uniform(150, 1500, n); a = r.uniform(0, math.tau, n); x, y = 16 + d * np.sin(a), -30 + d * np.cos(a); k = fbm(x * .006, y * .006, 3, 61) > .60 - .06 * sm(500, 1400, d); k &= np.hypot(x - 2, y - 40) > 120
        for q in np.flatnonzero(k): out.append((x[q], y[q], r.uniform(1.2, 2.1), r.random() * math.tau, 6 if r.random() < .6 else 2))
    P = np.array(out[:5200]); z = W.height(P[:, 0], P[:, 1]) - .3; return np.c_[P[:, 0], z, -P[:, 1], P[:, 2], P[:, 3], P[:, 4]].astype('<f4')


def crops():
    """хлеба вблизи: сплошное тело поля, чтобы между колосьями не просвечивала земля"""
    st = 1.; n = 440; g = (np.arange(n) + .5) * st - n * st / 2; X, Y = np.meshgrid(C0[0] + g, C0[1] + g); z, _ = W.ground(X, Y); m = W.m; fld = m['field'] > .5; HT = dict(rye=1.35, oat=.8, hemp=1.35); k = np.zeros(X.shape, np.uint8); h = np.zeros(X.shape)
    for a, b in HT.items(): q = (m['kind'] == a) & fld & (m['bnd'] > .85) & (m['ravine'] < .2) & (m['road'] > 2.6) & free(X, Y); k[q] = KIND[a]; h[q] = b
    return k, h, n, st


def main():
    from concurrent.futures import ProcessPoolExecutor
    rows = layout()
    with ProcessPoolExecutor(4) as ex:
        ao_ = ex.submit(ground_ao, rows); J = {}
        for g, tab in (('m', MAPS), ('c', COVER)):
            for nm, (size, n) in tab.items():
                if g == 'c' or nm != 'x': k = 8 if n > 1500 else 4; J[g, nm] = [ex.submit(strip, size, n, n * i // k, n * (i + 1) // k) for i in range(k)]
        fr = ex.submit(forest); R = {k: [np.concatenate(q) for q in zip(*[j.result() for j in v])] for k, v in J.items()}; ao = ao_.result(); trees = fr.result()
    import cv2
    big = np.ones((2048, 2048), np.float32); s = 2048 / 128.; n = int(50 * s); x = int((64 - 4 - 25) * s); y = int((64 - 2 - 25) * s); big[y:y + n, x:x + n] = cv2.resize(ao.astype(np.float32), (n, n), interpolation=cv2.INTER_CUBIC)
    for nm in MAPS: Image.fromarray(R['m', nm][0]).save(os.path.join(OUT, f'ground_{nm}.jpg'), quality=88 if nm != 'far' else 84, subsampling=0)
    Image.fromarray(np.dstack([R['m', 'near'][4], u8(big), R['m', 'near'][1]])).save(os.path.join(OUT, 'ground_mask.jpg'), quality=90, subsampling=0)
    pk = Pack()
    for nm in COVER: q = R['c', nm]; pk.add('cover_' + nm, np.dstack([q[1], q[2] * 25, q[3], (q[5] * 255).astype(np.uint8)]), 4)
    for nm, (size, n) in dict(near=(128., 257), mid=(832., 417)).items(): g = np.linspace(-size / 2, size / 2, n); X, Y = np.meshgrid(C0[0] + g, C0[1] + g); pk.add('h_' + nm, W.height(X, Y).astype('<f4'), 1)
    na, nr = 288, 84; th = np.arange(na) / na * math.tau; rb = 64 / np.maximum(np.abs(np.sin(th)), np.abs(np.cos(th))); t = np.linspace(0, 1, nr); Q = (rb * .985)[:, None] * (3300 / (rb * .985)[:, None]) ** t; X = C0[0] + Q * np.sin(th)[:, None]; Y = C0[1] + Q * np.cos(th)[:, None]; pk.add('polar', np.stack([X, W.height(X, Y) - .06 * (t < 1e-6), -Y], -1).astype('<f4'), 3)
    k, h, n, st = crops(); pk.add('crop', k, 1); pk.meta('crop_grid', [n, st]); pk.add('forest', trees, 6); pk.meta('polar_dim', [na, nr]); pk.meta('center', list(C0)); pk.meta('maps', {k: v[0] for k, v in MAPS.items()}); pk.meta('covers', {k: list(v) for k, v in COVER.items()}); pk.meta('heights', dict(near=[128., 257], mid=[832., 417])); pk.meta('road', W.L['road']); pk.meta('rows', rows); pk.save('land.bin'); print('предметов', len(rows), 'карты', [round(os.path.getsize(os.path.join(OUT, f)) / 1e6, 2) for f in ('ground_near.jpg', 'ground_mid.jpg', 'ground_far.jpg', 'ground_mask.jpg')], 'МБ')


if __name__ == '__main__': main()

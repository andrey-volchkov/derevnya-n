"""Краска: три сетки (вблизи, подальше, вдали) на одной развёртке, мазки кладутся в картинку. Работает для любой фигуры или предмета: нужны только parts, lines и rng."""
import numpy as np, xatlas
from PIL import Image
from scipy.ndimage import distance_transform_edt
from scipy.spatial import cKDTree
from lepka import F4, V, fewer, mix, pack, scatter, step, unit

SCALE = (1., .52, .27)      # сколько места в картинке у каждой сетки
# мазки по вещам: шаг, длина, ширина. Второй слой мельче
STROKES = {'рубаха': [(.030, .062, .0190), (.020, .042, .0100)], 'порты': [(.022, .050, .0130), (.015, .034, .0075)], 'юбка': [(.030, .070, .0170), (.022, .046, .0095)], 'передник': [(.022, .052, .0130), (.016, .036, .0075)], 'платок': [(.014, .028, .0085), (.010, .020, .0048)], 'онучи': [(.015, .026, .0085)], 'лапти': [(.012, .018, .0060)], 'сапоги': [(.018, .034, .0105), (.013, .022, .0060)], 'кисти': [(.010, .015, .0055)], 'ноги': [(.014, .024, .0080)], 'голова': [(.0085, .0130, .0050), (.0060, .0100, .0032)], 'шапка': [(.0125, .022, .0072)], 'коса': [(.009, .016, .0048)], 'лента': [(.008, .012, .0048)], 'дерево': [(.020, .050, .0080)], 'железо': [(.016, .034, .0080)], 'обвязка': [(.012, .016, .0070)], 'ведро': [(.022, .046, .0110)], 'дужка': [(.012, .020, .0060)], 'лавка': [(.036, .090, .0140), (.026, .060, .0080)], 'мешок': [(.034, .075, .0180), (.024, .050, .0095)], 'палка': [(.014, .040, .0070)], 'пакля': [(.010, .020, .0055)]}
STROKES['сарафан'] = STROKES['юбка']; STROKES['кофта'] = [(.020, .040, .0100), (.0125, .034, .0052)]; STROKES['лезвие'] = STROKES['железо']; STROKES['земля'] = STROKES['мешок']; STROKES['верёвка'] = STROKES['пакля']; STROKES['картуз'] = STROKES['шапка']; STROKES['кивер'] = STROKES['ворот'] = STROKES['шапка']; STROKES['пола'] = STROKES['юбка']; STROKES['хлеб'] = STROKES['ворот']; STROKES['варежки'] = [(.012, .020, .0068)]; STROKES['мех'] = [(.013, .024, .0070), (.010, .017, .0045)]


def along(name, p, n, g):
    """куда ложится мазок: вдоль ткани, рукава, волос"""
    down = np.tile(V(0, -1, 0), (len(p), 1)); side = np.cross(n, V(0, 1, 0))
    if name in ('рубаха', 'кофта'): return np.where((np.abs(p[:, 0]) > .20 * g.k)[:, None], np.where(p[:, :1] > 0, g.J['hand_l'] - g.J['upperarm_l'], g.J['hand_r'] - g.J['upperarm_r']), down).astype(F4)
    if name in ('юбка', 'сарафан', 'пола'): return down + V(1, 0, 1) * p * .9
    if name == 'платок': return down + np.stack([p[:, 0] * 4, 0 * p[:, 0], (p[:, 2] - g.hc[2]) * 5], -1)
    if name == 'онучи': return side + V(0, .45, 0)
    if name == 'лапти': return np.where((np.sin(p[:, :1] * 95 + p[:, 2:] * 95) > 0), V(1, 0, 1), V(1, 0, -1))
    if name in ('кисти', 'варежки'): return np.where(p[:, :1] > 0, g.J['hand_l'] - g.J['lowerarm_l'], g.J['hand_r'] - g.J['lowerarm_r']).astype(F4)
    if name == 'голова': x = p[:, 0]; k = g.kind(p)[:, None]; skin = np.where((p[:, 1:2] > g.eye[1] - .008) & (p[:, 1:2] < g.eye[1] + .026), V(1, 0, 0), np.stack([np.sign(x) * .5, -np.ones(len(p)), 0 * x], -1)); return np.where(k > 0, down + np.stack([x * 5, 0 * x, (p[:, 2] - g.hc[2]) * 3], -1), skin)
    if name in ('шапка', 'картуз', 'кивер'): band = g.furry(p)[:, None]; return np.where(band, (down + n * .3 + V(.5, 0, 0)) if name == 'шапка' else side, side + V(0, .5, 0))
    if name == 'коса': return down + np.sign(np.sin(p[:, 1:2] * 95)) * V(.8, 0, 0)
    if name in ('дерево', 'железо'): return np.tile(V(0, 0, 1) if g.who == 'ruzhyo' or g.who in ('kosa', 'lopata') and name == 'дерево' else V(1, 0, 0), (len(p), 1))
    if name in ('дужка', 'обвязка', 'пакля'): return side + V(0, .1, 0)
    if name == 'лавка': return np.where((np.abs(n[:, :1]) > .8) | ((p[:, 1:2] < .37) & (np.abs(p[:, :1]) > .5)), V(0, 1, 0), V(1, 0, 0))
    return down
def bristle(u, v, seed): a = np.sin(v * 19 + seed * 40) * .5 + np.sin(v * 43 + seed * 91) * .3 + np.sin(v * 7 + seed * 13) * .4; return step(1.0, .80, np.abs(v) + .06 * a) * step(1.0, .86, np.abs(u) + .16 * np.abs(a) + .05), a


def paint(g, P, N, who):
    """цвет каждой точки развёртки: подмалёвок и мазки поверх, один за другим"""
    C = np.zeros_like(P); rng = g.rng
    for k, part in enumerate(g.parts):
        own = np.flatnonzero(who == k); p, n = P[own], N[own]; c = part['tone'](p, n) * .80; name = part['name']
        if not len(own): continue
        tree = cKDTree(p); flat = cKDTree(part['v'] * V(1, 3, 1))      # линию прижимаем к телу вбок, а не вниз: пояс не сползает
        for gap, ln, wd in STROKES[name]:
            q, m = scatter(part['v'], part['n'], part['t'], gap * .72, rng); o = rng.permutation(len(q)); q, m = q[o], m[o]; d = along(name, q, m, g); d = unit(d - m * (d * m).sum(1, keepdims=True)); a = rng.normal(0, .22 if name not in ('дерево', 'лавка') else .06, len(q))[:, None]; b = np.cross(m, d); d = d * np.cos(a) + b * np.sin(a); b = np.cross(m, d); col = part['tone'](q, m); jit = .04 if name in ('голова', 'кисти', 'ноги') else .075; col = col * (1 + rng.normal(0, jit, (len(q), 1))) * (1 + rng.normal(0, jit * .45, (len(q), 1)) * V(1, .1, -1)); L = ln * rng.uniform(.65, 1.25, len(q)); W = wd * rng.uniform(.7, 1.3, len(q)); near = tree.query_ball_point(q, np.hypot(L, W))
            for i, l in enumerate(near):
                if not l: continue
                l = np.array(l); r = p[l] - q[i]; u, v = r @ d[i] / L[i], r @ b[i] / W[i]; al, h = bristle(u, v, rng.random()); al = al * ((n[l] @ m[i]) > .25) * .93; c[l] += (np.clip(col[i] * (1 + .10 * h[:, None]), 0, 1) - c[l]) * al[:, None]
        # отделка: пояс, вышивка, тесьма, шнур онучей. Мазки идут один за другим вдоль линии, прижатой к поверхности
        for nm, pts, wd, col, ln in g.lines:
            if nm != name: continue
            cum = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]; m = max(2, int(cum[-1] / (ln * 1.15))); on = lambda s: np.stack([np.interp((np.arange(m) + s) / m * cum[-1], cum, pts[:, i]) for i in range(3)], -1); at, nx = on(.5), on(.6); i0 = flat.query(at * V(1, 3, 1))[1]
            for a, d, e in zip(part['v'][i0], nx - at, part['n'][i0]):
                d = unit(d - e * (d @ e)); b = np.cross(e, d); l = np.array(tree.query_ball_point(a, np.hypot(ln, wd)), int)
                if len(l): r = p[l] - a; al, h = bristle(r @ d / (ln * .72), r @ b / wd, rng.random()); al = al * ((n[l] @ e) > .1); c[l] += (np.clip(col * rng.uniform(.86, 1.12) * (1 + .10 * h[:, None]), 0, 1) - c[l]) * al[:, None]
        C[own] = c
    return np.clip(C, 0, 1)


def bake(g, wide, lods):
    """отдаёт сетки [точки, нормали, привязка, вещь, место в картинке 0..1, треугольники] и саму картинку wide x wide"""
    V_, N_, W_ = (np.concatenate([q[k] for q in g.parts]) for k in 'vnw'); K_ = np.concatenate([np.full(len(q['v']), i) for i, q in enumerate(g.parts)]); at = np.cumsum([0] + [len(q['v']) for q in g.parts]); mesh = []; area = np.array([np.linalg.norm(np.cross(q['v'][q['t'][:, 1]] - q['v'][q['t'][:, 0]], q['v'][q['t'][:, 2]] - q['v'][q['t'][:, 0]]), axis=1).sum() * q['share'] for q in g.parts]); area /= area.sum()
    for l, count in enumerate(lods): T = np.concatenate([fewer(q['v'], q['n'], q['v'] * 0, q['t'], max(count * s, 8), .012 if l < 2 else .03, 0) + a for q, s, a in zip(g.parts, area, at)]).astype(np.uint32); T, (v, n, w, k) = pack(T, V_, N_, W_, K_); mesh.append((v, n, w, k, T))
    sharp = np.array([q.get('sharp', 1.) for q in g.parts])[:, None]      # sharp: во сколько раз больше места в картинке этой вещи, чтобы вблизи была чётче
    co, po = xatlas.ChartOptions(), xatlas.PackOptions(); co.max_iterations = 2; co.normal_deviation_weight = 1.2; po.resolution = wide; po.padding = 5; po.bilinear = True; lo, hi, best = 40., 1100., None
    for _ in range(9):      # подобрать самый крупный масштаб, при котором всё помещается в один лист
        po.texels_per_unit = (lo + hi) / 2; B = xatlas.Atlas(); [B.add_mesh((m[0] * sc * sharp[m[3]]).astype(F4), m[4], m[1].astype(F4)) for m, sc in zip(mesh, SCALE)]; B.generate(co, po)
        if B.atlas_count == 1 and max(B.width, B.height) <= wide: lo = po.texels_per_unit; best = B
        else: hi = po.texels_per_unit
    P = np.zeros((wide, wide, 3), F4); N = P.copy(); who = np.full((wide, wide), -1); L = []
    for l, m in enumerate(mesh):
        r, t, uv = best[l]; uv = uv * V(best.width, best.height) / wide; v, n, w, k = (a[r] for a in m[:4]); L.append((v, n, w, k, uv, t)); q = uv[t] * wide
        for f in range(len(t)):
            a, b, c = q[f]; x0, y0 = np.floor(q[f].min(0) - 1).astype(int).clip(0); x1, y1 = np.ceil(q[f].max(0) + 1).astype(int).clip(0, wide - 1); X, Y = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); D = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
            if abs(D) < 1e-9: continue
            u = ((b[1] - c[1]) * (X + .5 - c[0]) + (c[0] - b[0]) * (Y + .5 - c[1])) / D; z = ((c[1] - a[1]) * (X + .5 - c[0]) + (a[0] - c[0]) * (Y + .5 - c[1])) / D; e = 1 - u - z; tol = 1.0 / max(np.sqrt(abs(D)), 1); ok = (u > -tol) & (z > -tol) & (e > -tol) & ((who[Y, X] < 0) | ((u >= 0) & (z >= 0) & (e >= 0))); B_ = np.stack([u, z, e], -1)[ok]; yy, xx = Y[ok], X[ok]; P[yy, xx] = B_ @ v[t[f]]; N[yy, xx] = B_ @ n[t[f]]; who[yy, xx] = k[t[f, 0]]
    ok = who >= 0; im = np.zeros((wide, wide, 3)); im[ok] = paint(g, P[ok], unit(N[ok]), who[ok]); i = distance_transform_edt(~ok, return_distances=False, return_indices=True); im = im[tuple(i)]; print(f'{g.who}: лист {wide}, точек на метр {lo:.0f}, занято {best.utilization * 100:.0f}%, треугольников {[len(m[4]) for m in mesh]}', flush=True); return L, (im * 255 + .5).astype(np.uint8)

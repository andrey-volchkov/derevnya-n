"""Собрать жителей года: тела, наряд, предметы и движения в два файла, lyudi.bin и lyudi.jpg.
python prep/sobrat.py <папка anny> <папка движений glTF> <куда сложить> [кого переделать, остальные берутся из кэша]"""
import os, pickle, sys, time
os.environ.setdefault('OMP_NUM_THREADS', '1')
import numpy as np
from multiprocessing import Pool
from PIL import Image
from dvizh import ALL, BENCH, POZY, Moves
from kraska import bake
from lepka import Pack, V, shade, unit
from naryad import Figure
from telo import KINDS, Body
from veshchi import Thing

SHEET = (2048, 3584); FAR = 48      # картинка на всех; дальше FAR метров человек с предметом не тяжелее 500 треугольников
# кто: место в картинке (x, y, сторона), треугольники трёх сеток, что умеет и с какой походкой
def stand(*names): return {n: dict(kak=n) for n in names}      # застывшие позы: по одному кадру
WHO = {
    'muzhik': ((0, 0, 1024), (5800, 1600, 400), dict(idti={}, kosit={}, sidit=dict(lay=.068, fore=.02), stoit=dict(hands='poyas'), zhdet={}, govorit=dict(hands='poyas'), tolpa={}, fakel={}, zhdet_fakel=dict(torch=True), meshok={}, **stand('fakel_vverh', 'fakel_vpered', 'kulak', 'zovet'))),
    'baba': ((1024, 0, 1024), (5800, 1600, 400), dict(idti=dict(share=.8), voda={}, sidit=dict(lay=.036, fore=.01), stoit=dict(hands='zhivot'), zhdet={}, govorit=dict(hands='zhivot', much=.9), tolpa=dict(share=.6), meshok=dict(share=.7), **stand('zaslon', 'ahnula', 'krestitsya'))),
    'starik': ((0, 1024, 1024), (5800, 1600, 400), dict(idti=dict(pace=.86, nod=.10, tall=-.02, share=.9), sidit=dict(lay=.058, fore=.02), stoit=dict(hands='spina', stoop=.12), zhdet=dict(stoop=.10), govorit=dict(hands='spina', stoop=.10, much=.85), tolpa=dict(share=.7), **stand('krestitsya', 'zaslon', 'kulak'))),
    'paren': ((1024, 1024, 1024), (5800, 1600, 400), dict(idti=dict(share=.35, pace=1.05), kosit={}, bezhit={}, stoit=dict(hands='boki'), zhdet={}, govorit=dict(hands='boki'), tolpa=dict(share=.2), fakel={}, zhdet_fakel=dict(torch=True), meshok={}, **stand('fakel_vverh', 'fakel_vpered', 'krichit', 'kulak', 'zovet'))),
    'devochka': ((0, 2048, 768), (4600, 1300, 380), dict(idti=dict(pace=1.12), bezhit={}, sidit=dict(lay=.02), stoit=dict(hands='vniz'), zhdet={}, **stand('zhmetsya', 'tyanetsya'))),
    'malchik': ((768, 2048, 768), (4600, 1300, 380), dict(idti=dict(pace=1.12, share=.3), bezhit={}, stoit=dict(sway=1.4, look=.7), zhdet={}, **stand('tyanetsya', 'zhmetsya')))}
THINGS = {'voda': ((1536, 2048, 512), (1500, 420, 92)), 'lavka': ((1536, 2560, 512), (440, 150, 40)), 'kosa': ((1280, 2816, 256), (760, 240, 44)), 'fakel': ((0, 2816, 256), (300, 130, 36)), 'meshok': ((0, 3072, 512), (900, 300, 64))}
HOLD = {'kosit': 'kosa', 'voda': 'voda', 'sidit': 'lavka', 'fakel': 'fakel', 'zhdet_fakel': 'fakel', 'meshok': 'meshok', 'fakel_vverh': 'fakel', 'fakel_vpered': 'fakel'}      # при каком занятии какой предмет
SAME = {'zhdet': 'stoit', 'zhdet_fakel': 'stoit', **{n: 'pozy' for n in POZY}}      # то же движение, другие руки: zhdet с опущенными руками, на остановках в пути


def one(job):
    who, src, gltf = job; t0 = time.time(); fig = who in WHO; (_, _, wide), lods = (WHO if fig else THINGS)[who][:2]; g = Figure(src, who) if fig else Thing(who); L, im = bake(g, wide, lods); tri = np.concatenate([q['v'] for q in g.parts]), np.concatenate([q['t'] + a for q, a in zip(g.parts, np.cumsum([0] + [len(q['v']) for q in g.parts]))]); dye = np.array([q['dye'] for q in g.parts]); mesh = []; at = 0
    for v, n, w, k, uv, t in L: ao = shade(v, n, tri, 48, .25); o = np.argsort(-w, 1)[:, :4]; q = np.take_along_axis(w, o, 1); q /= q.sum(1, keepdims=True); b = np.round(q * 255).astype(int); b[:, 0] += 255 - b.sum(1); mesh.append(dict(p=np.c_[np.round(v / 2 * 32767), np.round(ao * 32767)].astype('<i2'), n=np.c_[np.round(unit(n) * 127), dye[k]].astype(np.int8), u=uv, B=o.astype(np.uint8), w=b.astype(np.uint8), i=(t + at).astype('<u2'))); at += len(v)
    r = dict(mesh=mesh, im=im)
    if fig: r.update(H=g.H, joints=g.b.j, hc=g.hc, hem=np.array(g.b.hem['p']))
    print(f'{who}: {time.time() - t0:.0f} с', flush=True); return who, r


def main(src, gltf, out, *again):
    t0 = time.time(); os.makedirs(out + '/kesh', exist_ok=True); names = [*WHO, *THINGS]; keep = lambda n: f'{out}/kesh/{n}.pkl'; todo = [n for n in names if n in again or 'vse' in again or not os.path.exists(keep(n))]
    with Pool(4) as pool:
        for n, r in pool.imap_unordered(one, [(n, src, gltf) for n in todo]): pickle.dump(r, open(keep(n), 'wb'))
    R = {n: pickle.load(open(keep(n), 'rb')) for n in names}; pic = np.zeros((SHEET[1], SHEET[0], 3), np.uint8); pk = Pack(); moves = Moves(gltf); row = 0; table = []; head = {}
    for n in names:
        (x, y, wide), lods = (WHO if n in WHO else THINGS)[n][:2]; r = R[n]; pic[y:y + wide, x:x + wide] = r['im']; sheet = lambda uv: np.round((uv * wide + [x, y]) / SHEET * 65535).astype('<u2')
        for k, c, norm in (('p', 4, True), ('n', 4, False), ('u', 2, True), ('B', 4, False), ('w', 4, True)): pk.add(f'{n}.{k}', np.concatenate([sheet(m[k]) if k == 'u' else m[k] for m in r['mesh']]), c, norm)
        pk.add(n + '.i', np.concatenate([m['i'] for m in r['mesh']]).ravel(), 1); head[n] = dict(n=[len(m['i']) for m in r['mesh']])
        if n not in WHO: continue
        targets, H = KINDS[n]; b = Body(src, targets, H, curl=1.05); acts = {}; own = np.unique(np.concatenate([m['B'][m['w'] > 0] for m in r['mesh']])); idle = np.setdiff1d(np.arange(22, 38), own)      # полосы подола нужны только юбкам
        for act, kw in WHO[n][2].items():
            _, M, T, speed = getattr(moves, SAME.get(act, act))(b, **kw); assert np.abs(M).max() < 4; M = np.round(np.reshape(M, (len(M), -1, 12)) / 4 * 32767).astype('<i2'); M[:, idle] = 0; M[:, 38:] *= act in HOLD; table.append(np.diff(M, axis=0, prepend=M[:1] * 0)); acts[act] = dict(row=row, frames=len(M), time=round(T, 4), speed=round(max(speed, 0), 4), **({'with': HOLD[act]} if act in HOLD else {})); row += len(M)
        head[n].update(H=H, acts=acts, joints=np.round(r['joints'], 4).tolist(), hc=np.round(r['hc'].astype(float), 4).tolist(), hem=np.round(r['hem'].astype(float), 4).tolist(), skirt=n in ('baba', 'devochka'))
    pk.add('dvizh', np.concatenate(table).ravel(), 4); pk.meta('lyudi', dict(half=2., bones=ALL, rows=row, delta=True, reach=4., bench=dict(high=BENCH, long=1.6, deep=.35), who=head)); pk.save(out + '/lyudi.bin'); Image.fromarray(pic).save(out + '/lyudi.jpg', quality=86, subsampling=0, optimize=True)
    print(f"кадров движения {row}, картинка {os.path.getsize(out + '/lyudi.jpg') // 1000} КБ, всего {time.time() - t0:.0f} с")
    for n in WHO: print(n, head[n]['n'], {a: (q['speed'], q['time']) for a, q in head[n]['acts'].items()})


if __name__ == '__main__': main(*sys.argv[1:])

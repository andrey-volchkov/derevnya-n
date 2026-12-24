"""Собрать жителей года: тела, наряд, предметы и движения в два файла, lyudi.bin и lyudi.jpg (1800 год: lyudi-1800.bin и lyudi-1800.jpg).
python prep/sobrat.py <папка anny> <папка движений glTF> <куда сложить> [1800] [кого переделать, остальные берутся из кэша]"""
import os, pickle, sys, time
from types import SimpleNamespace as Bag
os.environ.setdefault('OMP_NUM_THREADS', '1')
import numpy as np
from multiprocessing import Pool
from PIL import Image
from dvizh import ALL, BENCH, POZY, Moves
from kraska import bake
from lepka import Pack, V, shade, unit
import naryad, naryad1800
from telo import KINDS, Body
from veshchi import Thing

SHEET = (2048, 3584); FAR = 48      # картинка на всех; дальше FAR метров человек с предметом не тяжелее 500 треугольников
# кто: место в картинке (x, y, сторона), треугольники трёх сеток, что умеет и с какой походкой
def stand(*names): return {n: dict(kak=n) for n in names}      # застывшие позы: по одному кадру
WHO = {
    'muzhik': ((0, 0, 1024), (5800, 1600, 400), dict(idti={}, kosit={}, sidit=dict(lay=.068, fore=.02), spit={}, stoit=dict(hands='poyas'), zhdet={}, govorit=dict(hands='poyas'), tolpa={}, fakel={}, zhdet_fakel=dict(torch=True), meshok={}, **stand('fakel_vverh', 'fakel_vpered', 'kulak', 'zovet'))),
    'baba': ((1024, 0, 1024), (5800, 1600, 400), dict(idti=dict(share=.8), voda={}, sidit=dict(lay=.036, fore=.01), stoit=dict(hands='zhivot'), zhdet={}, govorit=dict(hands='zhivot', much=.9), tolpa=dict(share=.6), meshok=dict(share=.7), **stand('zaslon', 'ahnula', 'krestitsya'))),
    'starik': ((0, 1024, 1024), (5800, 1600, 400), dict(idti=dict(pace=.86, nod=.10, tall=-.02, share=.9), sidit=dict(lay=.058, fore=.02), stoit=dict(hands='spina', stoop=.12), zhdet=dict(stoop=.10), govorit=dict(hands='spina', stoop=.10, much=.85), tolpa=dict(share=.7), **stand('krestitsya', 'zaslon', 'kulak'))),
    'paren': ((1024, 1024, 1024), (5800, 1600, 400), dict(idti=dict(share=.35, pace=1.05), kosit={}, bezhit={}, stoit=dict(hands='boki'), zhdet={}, govorit=dict(hands='boki'), tolpa=dict(share=.2), fakel={}, zhdet_fakel=dict(torch=True), meshok={}, **stand('fakel_vverh', 'fakel_vpered', 'krichit', 'kulak', 'zovet'))),
    'devochka': ((0, 2048, 768), (4600, 1300, 380), dict(idti=dict(pace=1.12), bezhit={}, sidit=dict(lay=.02), stoit=dict(hands='vniz'), zhdet={}, **stand('zhmetsya', 'tyanetsya'))),
    'malchik': ((768, 2048, 768), (4600, 1300, 380), dict(idti=dict(pace=1.12, share=.3), bezhit={}, stoit=dict(sway=1.4, look=.7), zhdet={}, **stand('tyanetsya', 'zhmetsya')))}
THINGS = {'voda': ((1536, 2048, 512), (1500, 420, 92)), 'lavka': ((1536, 2560, 512), (440, 150, 40)), 'kosa': ((1280, 2816, 256), (760, 240, 44)), 'fakel': ((0, 2816, 256), (300, 130, 36)), 'meshok': ((0, 3072, 512), (900, 300, 64))}
# походки: вторая, третья и четвёртая, кроме обычной. Раздаёт их страница (Folk.walk в lyudi.js), чтобы соседи не шагали одинаково
SHAG = {
    'muzhik': [dict(share=.2, step=.82, track=.04, toe=.20, arms=(.5, .5), spread=.20, sway=1.8, stoop=-.05, nod=.10), dict(share=.6, step=.98, arms=(1.6, 1.), hands='poyas', twist=1.4, nod=.14, stoop=-.13, face=.12), dict(share=.3, step=.90, arms=(.35, .45), spread=.05, stoop=.20, nod=-.03, twist=.5, bob=-.6, tilt=.07)],
    'baba': [dict(share=.9, step=.78, hands='zhivot', twist=.5, sway=.7, nod=.09, stoop=-.09), dict(share=.3, step=.96, arms=(1.6, 1.6), spread=.14, twist=1.5, stoop=.03, nod=.05), dict(share=.7, step=.87, track=.03, toe=.14, arms=(1.2, 1.), hands='bok', sway=1.8, stoop=-.10, nod=.08, face=.15)],
    'starik': [dict(share=.9, step=.78, hands='spina', stoop=.20, nod=.14, twist=.5, track=.02, toe=.15), dict(share=.6, step=.86, track=.05, toe=.22, arms=(.6, .6), spread=.20, sway=1.9, stoop=.05, tilt=.06, nod=.08)],
    'paren': [dict(share=.1, step=1.03, arms=(1.5, 1.5), spread=.18, twist=1.6, stoop=-.14, nod=.12, bob=1.), dict(share=.5, step=.88, arms=(1.1, 1.), hands='bok', sway=1.2, toe=.12, tilt=-.05, face=.15, stoop=-.12, nod=.08), dict(share=.2, step=.95, arms=(.4, .4), spread=.05, stoop=.16, twist=.6, face=-.1)],
    'devochka': [dict(share=.8, step=.95, hands='vniz', stoop=-.04, nod=.03), dict(share=.2, step=1.08, arms=(1.7, 1.7), spread=.16, twist=1.4, bob=1.8, nod=.12, stoop=-.12)],
    'malchik': [dict(share=.1, step=1.10, arms=(1.7, 1.7), spread=.16, twist=1.5, bob=1.8, nod=.12, stoop=-.12), dict(share=.6, step=.96, toe=.15, arms=(.5, 1.), sway=1.3, stoop=.02, face=.25)]}
TORCH = {'muzhik': dict(share=.2, step=.86, track=.03, toe=.16, arms=(.6, 1.), spread=.18, sway=1.5, stoop=-.03, nod=.08, torch=True), 'paren': dict(share=.1, step=1.0, arms=(1.5, 1.), spread=.16, twist=1.2, stoop=-.12, nod=.12, bob=.8, torch=True)}
for n, (_, _, acts) in WHO.items(): acts.update({f'shag_{i + 1}': kw for i, kw in enumerate(SHAG[n])}, **({'fakel_1': TORCH[n]} if n in TORCH else {}))
HOLD = {'kosit': 'kosa', 'voda': 'voda', 'sidit': 'lavka', 'fakel': 'fakel', 'zhdet_fakel': 'fakel', 'meshok': 'meshok', 'fakel_vverh': 'fakel', 'fakel_vpered': 'fakel', 'fakel_1': 'fakel'}      # при каком занятии какой предмет
SAME = {'zhdet': 'stoit', 'zhdet_fakel': 'stoit', 'fakel_1': 'shag', **{f'shag_{i}': 'shag' for i in (1, 2, 3)}, **{n: 'pozy' for n in POZY}, 'lopata': 'shag', 'nesut': 'shag', **{n: 'stoit' for n in ('zhdet_lopata', 'stoit_lopata', 'zhdet_nesut', 'zhdet_voda')}}      # то же движение, другие руки: zhdet с опущенными руками, на остановках в пути


# 1800 год: те же тела и походки, другая одежда и работа. Кто умеет меньше, того так и просили: в толпе с факелами здесь никто не ходит
LOPATA = dict(lopata=dict(share=.4, step=.95, arms=(1.1, 1.), spread=.12, tilt=.03, load='plecho'), zhdet_lopata=dict(load='plecho'), stoit_lopata=dict(load='opora', stoop=.12, look=.6)); NOSHA = dict(nesut=dict(share=.5, step=.85, twist=.4, tilt=.05, spread=.10, bob=-.6, load='nosha'), zhdet_nesut=dict(load='nosha', look=.3, sway=.4))
WHO_1800 = {
    'muzhik': ((0, 0, 1024), (5800, 1600, 400), dict(idti={}, kopat={}, tyanut={}, sidit=dict(lay=.068, fore=.02), spit={}, stoit=dict(hands='poyas'), zhdet={}, govorit=dict(hands='poyas'), tolpa={}, meshok={}, **LOPATA, **NOSHA, pokazyvaet=dict(turn=.70), snimaet={}, bez_shapki={}, udit={}, pahat={}, pravit=dict(lay=.068, fore=.02))),
    'baba': ((1024, 0, 1024), (5800, 1600, 400), dict(idti=dict(share=.8), voda={}, zhdet_voda=dict(load='koromyslo', look=.35), tyanut={}, sidit=dict(lay=.036, fore=.01), stoit=dict(hands='zhivot'), zhdet={}, govorit=dict(hands='zhivot', much=.9), tolpa=dict(share=.6), meshok=dict(share=.7))),
    'starik': ((0, 1024, 1024), (5800, 1600, 400), dict(idti=dict(pace=.86, nod=.10, tall=-.02, share=.9), sidit=dict(lay=.058, fore=.02), stoit=dict(hands='spina', stoop=.12), zhdet=dict(stoop=.10), govorit=dict(hands='spina', stoop=.10, much=.85), tolpa=dict(share=.7), pokazyvaet=dict(stoop=.09), udit={})),
    'paren': ((1024, 1024, 1024), (5800, 1600, 400), dict(idti=dict(share=.35, pace=1.05), kopat={}, bezhit={}, stoit=dict(hands='boki'), zhdet={}, govorit=dict(hands='boki'), tolpa=dict(share=.2), meshok={}, **LOPATA, **NOSHA)),
    'devochka': ((0, 2048, 768), (4600, 1300, 380), dict(idti=dict(pace=1.12), bezhit={}, sidit=dict(lay=.02), lepit={}, stoit=dict(hands='vniz'), zhdet={})),
    'malchik': ((768, 2048, 768), (4600, 1300, 380), dict(idti=dict(pace=1.12, share=.3), bezhit={}, sidit=dict(lay=.02), lepit={}, udit={}, stoit=dict(sway=1.4, look=.7), zhdet={})),
    'kucher': ((0, 2816, 1024), (5800, 1600, 400), dict(idti=dict(share=.6), sidit=dict(lay=.060, fore=.02), stoit=dict(hands='spina'), zhdet={}, pravit=dict(lay=.060, fore=.02)))}
THINGS_1800 = {'voda': ((1536, 2048, 512), (1500, 420, 92)), 'lavka': ((1536, 2560, 256), (440, 150, 40)), 'badya': ((1024, 2816, 512), (1100, 380, 70)), 'meshok': ((1024, 3328, 512), (900, 300, 64)), 'lopata': ((1536, 3328, 256), (760, 240, 50)), 'udochka': ((1792, 2560, 256), (300, 130, 40)), 'soha': ((1536, 2816, 512), (1000, 360, 90)), 'glina': ((1536, 3584, 256), (420, 160, 40))}
for n in ('muzhik', 'baba', 'starik', 'paren', 'devochka', 'malchik'): WHO_1800[n][2].update({f'shag_{i + 1}': kw for i, kw in enumerate(SHAG[n])})
GODA = {
    '1898': Bag(name='lyudi', kesh='kesh', sheet=SHEET, who=WHO, things=THINGS, figure=naryad.Figure, bones=ALL[:41], hold=HOLD, meta={}),
    '1800': Bag(name='lyudi-1800', kesh='kesh-1800', sheet=(2048, 3840), who=WHO_1800, things=THINGS_1800, figure=naryad1800.Figure, bones=ALL, hold={'voda': 'voda', 'sidit': 'lavka', 'meshok': 'meshok', 'kopat': 'lopata', 'lopata': 'lopata', 'zhdet_lopata': 'lopata', 'stoit_lopata': 'lopata', 'zhdet_voda': 'voda', 'tyanut': 'badya', 'udit': 'udochka', 'pahat': 'soha', 'lepit': 'glina'}, meta=dict(god=1800))}


def one(job):
    who, src, gltf, god = job; Y = GODA[god]; t0 = time.time(); fig = who in Y.who; (_, _, wide), lods = (Y.who if fig else Y.things)[who][:2]; g = Y.figure(src, who) if fig else Thing(who); L, im = bake(g, wide, lods); tri = np.concatenate([q['v'] for q in g.parts]), np.concatenate([q['t'] + a for q, a in zip(g.parts, np.cumsum([0] + [len(q['v']) for q in g.parts]))]); dye = np.array([q['dye'] for q in g.parts]); mesh = []; at = 0
    for v, n, w, k, uv, t in L: ao = shade(v, n, tri, 48, .25); o = np.argsort(-w, 1)[:, :4]; q = np.take_along_axis(w, o, 1); q /= q.sum(1, keepdims=True); b = np.round(q * 255).astype(int); b[:, 0] += 255 - b.sum(1); mesh.append(dict(p=np.c_[np.round(v / 2 * 32767), np.round(ao * 32767)].astype('<i2'), n=np.c_[np.round(unit(n) * 127), dye[k]].astype(np.int8), u=uv, B=o.astype(np.uint8), w=b.astype(np.uint8), i=(t + at).astype('<u2'))); at += len(v)
    r = dict(mesh=mesh, im=im)
    if fig: r.update(H=g.H, joints=g.b.j, hc=g.hc, hem=np.array(g.b.hem['p']))
    print(f'{who}: {time.time() - t0:.0f} с', flush=True); return who, r


def main(src, gltf, out, *again):
    t0 = time.time(); god, again = (again[0], again[1:]) if again and again[0] in GODA else ('1898', again); Y = GODA[god]; os.makedirs(f'{out}/{Y.kesh}', exist_ok=True); names = [*Y.who, *Y.things]; keep = lambda n: f'{out}/{Y.kesh}/{n}.pkl'; todo = [n for n in names if n in again or 'vse' in again or not os.path.exists(keep(n))]
    with Pool(4) as pool:
        for n, r in pool.imap_unordered(one, [(n, src, gltf, god) for n in todo]): pickle.dump(r, open(keep(n), 'wb'))
    R = {n: pickle.load(open(keep(n), 'rb')) for n in names}; pic = np.zeros((Y.sheet[1], Y.sheet[0], 3), np.uint8); pk = Pack(); moves = Moves(gltf); row = 0; table = []; head = {}
    for n in names:
        (x, y, wide), lods = (Y.who if n in Y.who else Y.things)[n][:2]; r = R[n]; pic[y:y + wide, x:x + wide] = r['im']; sheet = lambda uv: np.round((uv * wide + [x, y]) / Y.sheet * 65535).astype('<u2')
        for k, c, norm in (('p', 4, True), ('n', 4, False), ('u', 2, True), ('B', 4, False), ('w', 4, True)): pk.add(f'{n}.{k}', np.concatenate([sheet(m[k]) if k == 'u' else m[k] for m in r['mesh']]), c, norm)
        pk.add(n + '.i', np.concatenate([m['i'] for m in r['mesh']]).ravel(), 1); head[n] = dict(n=[len(m['i']) for m in r['mesh']])
        if n not in Y.who: continue
        targets, H = KINDS[n]; b = Body(src, targets, H, curl=1.05); acts = {}; own = np.unique(np.concatenate([m['B'][m['w'] > 0] for m in r['mesh']])); idle = np.setdiff1d(np.arange(22, 38), own)      # полосы подола нужны только юбкам
        for act, kw in Y.who[n][2].items():
            _, M, T, speed = getattr(moves, SAME.get(act, act))(b, **kw); M = M[:, :len(Y.bones)]; assert np.abs(M).max() < 4, act; M = np.round(np.reshape(M, (len(M), -1, 12)) / 4 * 32767).astype('<i2'); M[:, idle] = 0; M[:, 38:41] *= act in Y.hold; table.append(np.diff(M, axis=0, prepend=M[:1] * 0)); acts[act] = dict(row=row, frames=len(M), time=round(T, 4), speed=round(max(speed, 0), 4), **({'with': Y.hold[act]} if act in Y.hold else {})); row += len(M)
        head[n].update(H=H, acts=acts, joints=np.round(r['joints'], 4).tolist(), hc=np.round(r['hc'].astype(float), 4).tolist(), hem=np.round(r['hem'].astype(float), 4).tolist(), skirt=n in ('baba', 'devochka'))
    pk.add('dvizh', np.concatenate(table).ravel(), 4); pk.meta('lyudi', dict(**Y.meta, half=2., bones=Y.bones, rows=row, delta=True, reach=4., bench=dict(high=BENCH, long=1.6, deep=.35), who=head)); pk.save(f'{out}/{Y.name}.bin'); Image.fromarray(pic).save(f'{out}/{Y.name}.jpg', quality=86, subsampling=0, optimize=True)
    print(f"кадров движения {row}, картинка {os.path.getsize(f'{out}/{Y.name}.jpg') // 1000} КБ, всего {time.time() - t0:.0f} с")
    for n in Y.who: print(n, head[n]['n'], {a: (q['speed'], q['time']) for a, q in head[n]['acts'].items()})


if __name__ == '__main__': main(*sys.argv[1:])

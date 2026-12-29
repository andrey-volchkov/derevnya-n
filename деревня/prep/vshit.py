# Вшить правку в старые данные года, не трогая остальное. Нужно годам, которые давно не пересобирали: новая сборка сдвигает в них заборы, кусты и деревья, а под них выставлены кадры.
#   python деревня/prep/vshit.py 1898 СТАРОЕ ДО ПОСЛЕ ВЫХОД
# СТАРОЕ: что лежит на сайте; ДО и ПОСЛЕ: свежие сборки без правки и с ней. Из ПОСЛЕ берутся только постройки, земля и краска, которые отличаются от ДО.
import gzip, json, os, sys
import numpy as np
from PIL import Image

YEAR, OLD, HEAD, NEW, OUT = sys.argv[1:6]; T = dict(i1='i1', u1='u1', i2='<i2', u2='<u2', i4='<i4', u4='<u4', f4='<f4')


def read(p):
    r = gzip.open(os.path.join(p, YEAR + '.bin')).read(); n = int.from_bytes(r[:4], 'little'); h = json.loads(r[8:8 + n]); b = r[8 + n:]
    return {k: v for k, v in h.items() if not (isinstance(v, dict) and 'o' in v)}, {k: (np.frombuffer(b, T[v['t']], v['n'] * v['c'], v['o']).reshape(-1, v['c']), v) for k, v in h.items() if isinstance(v, dict) and 'o' in v}


(am, a), (hm, h), (nm, n) = map(read, (OLD, HEAD, NEW)); same = lambda p, q: p.shape == q.shape and (p == q).all(); GROUND = ('h_near', 'h_far', 'cover_near', 'cover_far')
who = sorted({k.rsplit('.', 1)[0] for k in {**h, **n} if k not in GROUND and not (k in h and k in n and same(h[k][0], n[k][0]))}); print('постройки:', *who)
arr = {}
for k in list(a) + [k for k in n if k not in a]:
    w = k.rsplit('.', 1)[0]
    if k in GROUND: g = a[k][0].copy(); m = (h[k][0] != n[k][0]).any(1); g[m] = n[k][0][m]; arr[k] = (g, a[k][1]); print(k, 'клеток', int(m.sum()))
    elif w in who: arr.update({k: n[k]} if k in n else {})
    elif k in a: arr[k] = a[k]
new = {o['id']: o for o in nm['objects']}; am['objects'] = [new[o['id']] if o['id'] in who else o for o in am['objects']]
gone = [q for q in hm['boxes'] if q not in nm['boxes']]; came = [q for q in nm['boxes'] if q not in hm['boxes']]; box = []
for q in am['boxes']:
    if q not in gone: box.append(q); continue
    r = next((c for c in came if c[0] == q[0] and np.hypot(c[1] - q[1], c[2] - q[2]) < .1), None); print('короб', q[:3], 'на новый' if r else 'убран')
    if r: came.remove(r); box.append(r)
am['boxes'] = box + came; print('новых коробов', len(came)); assert not [k for k in hm if k not in ('boxes', 'objects') and hm[k] != nm[k]], 'правка меняет и другие записи года'
o = 0; head = {}; blob = []
for k, (v, q) in arr.items(): b = v.tobytes(); b += b'\0' * (-len(b) % 4); head[k] = {**q, 'o': o, 'n': len(v)}; blob.append(b); o += len(b)
j = json.dumps({**head, **am}, ensure_ascii=False).encode(); j += b' ' * ((-len(j) - 8) % 8); os.makedirs(OUT, exist_ok=True)
open(os.path.join(OUT, YEAR + '.bin'), 'wb').write(gzip.compress(np.array([len(j), 0], '<u4').tobytes() + j + b''.join(blob), 9, mtime=0))
for w in ('near', 'far'):
    p, q, r = (np.asarray(Image.open(os.path.join(d, f'{YEAR}-{w}.jpg'))).astype(int) for d in (OLD, HEAD, NEW)); m = np.abs(q - r).max(2) > 6
    m = np.asarray(Image.fromarray((m * 255).astype('u1')).resize([s // 8 for s in m.shape[::-1]], Image.BOX).resize(m.shape[::-1], Image.NEAREST)) > 0      # целыми квадратами 8×8, как сжимает сам jpg
    p[m] = r[m]; Image.fromarray(p.astype('u1')).save(os.path.join(OUT, f'{YEAR}-{w}.jpg'), quality=86, subsampling=0); print(w, 'квадратов', int(m.sum()) // 64)

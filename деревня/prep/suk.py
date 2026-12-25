"""Нижний торец толстого сука уходит внутрь ствола на конус. У дерева из «Визуала» он кончался ровным срезом и торчал из развилки: издалека не видно, а под старым дубом камера проходит вплотную.
    python suk.py trees.bin       поправить дуб в готовом файле. После derevya.py запускать один раз"""
import gzip, json, struct, sys
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components


def koren(p, F, thick=.07):
    """p точки, F грани, по три. Возвращает новые точки и сколько суков поправили"""
    p = p.astype(float).copy(); key = np.unique(np.round(p, 4), axis=0, return_inverse=True)[1].ravel(); G = key[F]; n = key.max() + 1; e = np.r_[G[:, [0, 1]], G[:, [1, 2]], G[:, [2, 0]]]; e = e[e[:, 0] != e[:, 1]]; P = np.zeros((n, 3)); P[key] = p
    split = lambda e: connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)), directed=False)[1]; lab = split(e); u, c = np.unique(np.sort(e, 1), axis=0, return_counts=True); rim = u[c == 1]; ring = split(rim); done = 0; ends = {}
    for a in np.unique(rim): ends.setdefault(ring[a], []).append(a)
    ends = [(q, P[q].mean(0), np.linalg.norm(P[q] - P[q].mean(0), axis=1).mean()) for q in ends.values() if len(q) > 4]; trunk = max(ends, key=lambda t: t[2])
    for q, m, r in ends:
        if r < thick or q is trunk[0] or r < max(b for o, _, b in ends if lab[o[0]] == lab[q[0]]) - 1e-6: continue
        body = P[lab == lab[q[0]]]; d = np.linalg.norm(body - m, axis=1); ax = body[d > 1.2 * r][np.argsort(d[d > 1.2 * r])][:12].mean(0) - m; ax /= np.linalg.norm(ax); hit = np.isin(key, q); p[hit] = m + (p[hit] - m) * .3 - ax * r * .7; done += 1
    # сук, который свисает до роста человека, висел бы у самой камеры: убираем
    for l in set(lab) - {lab[trunk[0][0]]}:
        hit = lab[key] == l; q = p[hit]; a = q[q[:, 1].argmin()]
        if a[1] < 1.75 and np.hypot(a[0], a[2]) > 1.2: p[hit] = p[hit][p[hit][:, 1].argmax()]; done += 1
    return p, done


if __name__ == '__main__':
    f = sys.argv[1]; b = bytearray(gzip.decompress(open(f, 'rb').read())); n = struct.unpack('<I', b[:4])[0]; h = json.loads(bytes(b[8:8 + n])); T = dict(f4='<f4', u2='<u2', u4='<u4'); at = lambda k: np.frombuffer(bytes(b), T[h[k]['t']], h[k]['n'] * h[k]['c'], 8 + n + h[k]['o'])
    p = at('oak2.wp').reshape(-1, 3); q, done = koren(p, at('oak2.wi').reshape(-1, 3).astype(int)); s = 8 + n + h['oak2.wp']['o']; b[s:s + p.nbytes] = q.astype('<f4').tobytes(); open(f, 'wb').write(gzip.compress(bytes(b), 9, mtime=0)); print('суков поправлено:', done, 'сдвиг до', round(float(np.linalg.norm(q - p, axis=1).max()), 2))

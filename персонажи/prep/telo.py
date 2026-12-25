"""Готовое тело и готовые движения. Тело: MakeHuman (сетка, сложение, скелет, привязка к костям), взято из пакета anny. Движения: Universal Animation Library, Quaternius.
И то и другое CC0, источники записаны в ../ИСТОЧНИКИ.md. Координаты: x влево от человека, y вверх, z вперёд, метры, ступни на нуле."""
import gzip, json, os
import numpy as np
from lepka import F4, V, unit

# наши кости: имя, родитель, кость ходьбы, кость, по которой видно направление
BONES = [('pelvis', None, 'DEF-hips', None), ('spine_01', 'pelvis', 'DEF-spine.001', None), ('spine_02', 'spine_01', 'DEF-spine.002', None), ('spine_03', 'spine_02', 'DEF-spine.003', None), ('neck_01', 'spine_03', 'DEF-neck', None), ('head', 'neck_01', 'DEF-head', None)]
for a, b in (('l', 'L'), ('r', 'R')): BONES += [('clavicle_' + a, 'spine_03', 'DEF-shoulder.' + b, None), ('upperarm_' + a, 'clavicle_' + a, 'DEF-upper_arm.' + b, 'lowerarm_' + a), ('lowerarm_' + a, 'upperarm_' + a, 'DEF-forearm.' + b, 'hand_' + a), ('hand_' + a, 'lowerarm_' + a, 'DEF-hand.' + b, 'lowerarm_' + a), ('thigh_' + a, 'pelvis', 'DEF-thigh.' + b, 'calf_' + a), ('calf_' + a, 'thigh_' + a, 'DEF-shin.' + b, 'foot_' + a), ('foot_' + a, 'calf_' + a, 'DEF-foot.' + b, None), ('ball_' + a, 'foot_' + a, 'DEF-toe.' + b, None)]
NAMES = [b[0] for b in BONES]; ID = {n: i for i, n in enumerate(NAMES)}; UP = [ID[b[1]] if b[1] else -1 for b in BONES]


def between(a, b):
    """наименьший поворот от направления a к направлению b"""
    a, b = unit(np.asarray(a, float)), unit(np.asarray(b, float)); v = np.cross(a, b); c = a @ b; K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c)
def spin(ax, a): ax = unit(np.asarray(ax, float)); K = np.array([[0, -ax[2], ax[1]], [ax[2], 0, -ax[0]], [-ax[1], ax[0], 0]]); return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K
def mat3(q): x, y, z, w = np.moveaxis(np.asarray(q, float), -1, 0); return np.stack([np.stack([1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], -1), np.stack([2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], -1), np.stack([2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)], -1)], -2)


def grip(wrist, middle, index, pinky):
    """как повёрнута кисть: столбцы вдоль пальцев, из ладони, к указательному"""
    x = unit(middle - wrist); y = unit(np.cross(index - pinky, x)); return np.stack([x, y, np.cross(x, y)], -1)
def blend(A, B, k): U, _, W = np.linalg.svd(A * (1 - k) + B * k); return U @ W


# сложение: из чего смешать тело (MakeHuman) и какого оно роста. Годится для любого года, одежда отдельно
def macro(sex, age, muscle='average', weight='average', k=1.): return {f'macrodetails/caucasian-{sex}-{age}': k, f'macrodetails/universal-{sex}-{age}-{muscle}muscle-{weight}weight': k}
def both(*l):
    d = {}
    for q in l:
        for a, b in q.items(): d[a] = d.get(a, 0) + b
    return d
KINDS = {
    'muzhik': (both(macro('male', 'young', k=.75), {'macrodetails/caucasian-male-young': .25, 'macrodetails/universal-male-young-averagemuscle-minweight': .25}), 1.72),
    'baba': (macro('female', 'young'), 1.60),
    'starik': (both(macro('male', 'old', k=.65), macro('male', 'young', weight='min', k=.35)), 1.65),
    'paren': (both(macro('male', 'young', k=.5), macro('male', 'young', weight='min', k=.38), macro('male', 'child', k=.12)), 1.73),
    'devochka': (macro('female', 'child'), 1.28),
    'malchik': (macro('male', 'child'), 1.20),
    'babushka': (both(macro('female', 'old', 'min', 'min', k=.65), macro('female', 'old', k=.35)), 1.54),
    'kucher': (both(macro('male', 'young', k=.6), macro('male', 'young', weight='max', k=.4)), 1.75),
    'plennyi': (both(macro('male', 'young', weight='min', k=.75), macro('male', 'old', weight='min', k=.25)), 1.68),
    'plennyi_b': (both(macro('male', 'young', weight='min', k=.5), macro('male', 'old', weight='min', k=.5)), 1.63),
    'konvoinyi': (both(macro('male', 'young', k=.6), macro('male', 'old', k=.4)), 1.71)}
KINDS['kiver'] = KINDS['plennyi']      # кивер отдельной вещью, по его голове


class Body:
    """тело в покое (руки чуть в стороны): точки v, грани t, привязка w к костям BONES, суставы j"""
    def __init__(s, src, targets, height, curl=.5):
        d = os.path.join(src, 'anny/data/mpfb2'); v, faces, group, g = [], [], {}, None
        for l in open(d + '/3dobjs/base.obj'):
            if l[:2] == 'v ': v.append([float(x) for x in l.split()[1:4]])
            elif l[:2] == 'g ': g = l.split()[1]; group.setdefault(g, [])
            elif l[:2] == 'f ': f = [int(x.split('/')[0]) - 1 for x in l.split()[1:]]; group[g].append(f)
        v = np.array(v)
        for name, k in targets.items():
            for l in gzip.open(f'{d}/targets/{name}.target.gz', 'rt'):
                if l[0] != '#' and l.strip(): i, x, y, z = l.split(); v[int(i)] += np.array([float(x), float(y), float(z)]) * k
        n = 13380; top = v[:n, 1].max(); low = v[:n, 1].min(); v = (v - [0, low, 0]) * height / (top - low); s.all = v
        rig = json.load(open(d + '/rigs/standard/rig.game_engine.json')); rig = rig.get('bones', rig); W = json.load(open(d + '/rigs/standard/weights.game_engine.json'))['weights']; at = lambda b: v[sorted({i for f in group[rig[b]['head']['cube_name']] for i in f})].mean(0)
        s.j = np.array([at(b) for b in NAMES]); s.t = np.array([[f[a], f[b], f[c]] for f in group['body'] for a, b, c in (((0, 1, 2), (0, 2, 3)) if len(f) == 4 else ((0, 1, 2),))], np.uint32)
        # пальцы сразу чуть согнуты и дальше едут вместе с кистью
        full = {b: np.zeros(len(v)) for b in W}; [full[b].__setitem__(int(i), x) for b, l in W.items() for i, x in l]; s.w = np.zeros((n, len(NAMES))); v = v.copy(); s.hand = {}
        for q in 'lr':
            k = {f: at(f'{f}_01_{q}') for f in ('index', 'middle', 'ring', 'pinky')}; s.hand[q] = grip(at('hand_' + q), k['middle'], k['index'], k['pinky']); palm = s.hand[q][:, 1] * (1 if q == 'r' else -1)
            for f, a in (('index', .45), ('middle', .55), ('ring', .62), ('pinky', .70), ('thumb', .20)):
                P = [at(f'{f}_0{i}_{q}') for i in (1, 2, 3)]; along = unit(P[2] - P[0]); axis = np.cross(along, palm); M = np.eye(4); own = [full[f'{f}_0{i}_{q}'] for i in (1, 2, 3)]; mats = []
                for i in range(3): R = spin(axis, a * curl * (.8, 1.1, .8)[i]); T = np.eye(4); T[:3, :3] = R; T[:3, 3] = P[i] - R @ P[i]; M = M @ T; mats.append(M.copy())
                rest = 1 - sum(own); u = np.c_[s.all, np.ones(len(v))]; new = rest[:, None] * v + sum(o[:, None] * (u @ m.T)[:, :3] for o, m in zip(own, mats)); hit = sum(own) > 0; v[hit] = new[hit]
        s.v = v[:n].copy(); s.full = v
        for b, x in full.items():
            to = b if b in ID else 'pelvis' if b == 'Root' else 'hand_' + b[-1]; s.w[:, ID[to]] += x[:n]
        s.w /= np.maximum(s.w.sum(1, keepdims=True), 1e-9); s.H = height
        # куда смотрят локоть и колено, ладонь, сколько тела под тазом, когда сидит, и кольца подола: у бёдер, у колен, у щиколоток
        s.fold = {'upper': unit(np.array([0, -.15, -1.])), 'thigh': np.array([0., 0., 1.])}; s.palm = {'l': -1, 'r': 1}; k = height / 1.72; s.seat = .098 * k
        turn = np.arange(8) / 8 * 2 * np.pi; hip = s.j[ID['thigh_l']][1]; ys = [hip + .02 * k, s.j[ID['calf_l']][1] + .02 * k, s.j[ID['foot_l']][1] + .05 * k]; ring = lambda y, a, b: np.stack([np.sin(turn) * a * k, np.full(8, y), np.cos(turn) * b * k + .01 * k], -1); s.hem = dict(y=ys, p=[ring(ys[0], .185, .150), ring(ys[1], .240, .215), ring(ys[2], .300, .275)])


class Clip:
    """движение из gltf: повороты костей в мире по кадрам"""
    def __init__(s, path, name, fps=30):
        g = json.load(open(path)); buf = np.fromfile(os.path.join(os.path.dirname(path), g['buffers'][0]['uri']), np.uint8)
        def acc(i): a = g['accessors'][i]; b = g['bufferViews'][a['bufferView']]; n = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]; return np.frombuffer(buf, F4, a['count'] * n, b.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(a['count'], n).astype(float)
        N = g['nodes']; up = {c: i for i, n in enumerate(N) for c in n.get('children', [])}; an = next(a for a in g['animations'] if a['name'] == name); ch = {(c['target']['node'], c['target']['path']): an['samplers'][c['sampler']] for c in an['channels']}; T = max(g['accessors'][x['input']]['max'][0] for x in an['samplers']); s.time = T; s.n = max(2, round(T * fps)); tt = np.arange(s.n) / s.n * T
        def track(i, path, base):
            if (i, path) not in ch: return np.tile(np.asarray(N[i].get(path, base), float), (s.n, 1))
            c = ch[i, path]; x, y = acc(c['input'])[:, 0], acc(c['output']); k = np.clip(np.searchsorted(x, tt, 'right') - 1, 0, len(x) - 2); f = np.clip((tt - x[k]) / np.maximum(x[k + 1] - x[k], 1e-9), 0, 1)[:, None]; a, b = y[k], y[k + 1]
            if path == 'rotation': b = np.where((a * b).sum(1, keepdims=True) < 0, -b, b)
            r = a + (b - a) * f; return unit(r) if path == 'rotation' else r
        cache = {}
        def world(i):
            if i in cache: return cache[i]
            M = np.tile(np.eye(4), (s.n, 1, 1)); M[:, :3, :3] = mat3(track(i, 'rotation', [0, 0, 0, 1])); M[:, :3, 3] = track(i, 'translation', [0, 0, 0]); cache[i] = world(up[i]) @ M if i in up else M; return cache[i]
        by = {n.get('name'): i for i, n in enumerate(N)}; sk = g['skins'][0]; inv = acc(sk['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1); s.rest, s.move = {}, {}
        for j, m in zip(sk['joints'], inv): b = np.linalg.inv(m); b[:3, :3] = unit(b[:3, :3].T).T; s.rest[N[j]['name']] = b; s.move[N[j]['name']] = world(j)


def pose(v, w, M): return np.einsum('vm,mij,vj->vi', w, M, np.c_[v, np.ones(len(v))])

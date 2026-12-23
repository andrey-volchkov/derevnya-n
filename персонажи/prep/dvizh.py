"""Движения на готовом теле (telo.py): готовые записи переносятся на его кости, а руки и ноги, где записи нет, ставятся по точкам.
Каждое движение отдаёт матрицы [кадры, кости, 3, 4] из покоя в мир, время круга и скорость, на которой ступни не скользят (0, если на месте).
Кости: 22 тела, 16 подола, 3 предмета. Год и одежда здесь ни при чём, поэтому движения общие для всех лет."""
import numpy as np
from lepka import step, unit
from telo import BONES, ID, NAMES, UP, Clip, between, blend, grip, spin

HEM = [f'hem_{l}{i}' for l in 'ab' for i in range(8)]; PROPS = ['prop_a', 'prop_b', 'prop_c']; ALL = NAMES + HEM + PROPS; AT = {n: i for i, n in enumerate(ALL)}
SRC = {b[0]: b[2] for b in BONES}; TAU = 2 * np.pi
BENCH = .45; YOKE = .70; SNATH = 1.48; GRAB = (0., .115, .31)      # высота лавки, плечо коромысла, длина косовища, где на нём ручка (для роста 1,72)
def wave(a, k):
    """оставить k плавных волн по кругу движения"""
    f = np.fft.rfft(a, axis=0); f[k + 1:] = 0; return np.fft.irfft(f, len(a), axis=0)
def ortho(R): U, _, W = np.linalg.svd(R); d = np.sign(np.linalg.det(U @ W)); U[..., -1] *= d[..., None]; return U @ W
def frame(x, y): x = unit(x); y = unit(y - x * (x * y).sum(-1, keepdims=True)); return np.stack([x, y, np.cross(x, y)], -1)


class Pose:
    """повороты R [кадры, кости, 3, 3] и места суставов P. Меняем руками, потом собираем матрицы"""
    def __init__(s, body, n): s.b, s.n, s.seat = body, n, None; s.R = np.tile(np.eye(3), (n, len(NAMES), 1, 1)); s.P = np.zeros((n, len(NAMES), 3)); s.P[:, 0] = body.j[0]; s.link()
    def link(s, frm=1):
        J = s.b.j
        for i in range(frm, len(NAMES)): u = UP[i]; s.P[:, i] = s.P[:, u] + np.einsum('nij,j->ni', s.R[:, u], J[i] - J[u])
    def at(s, bone, p): i = ID[bone]; return s.P[:, i] + np.einsum('nij,...j->ni', s.R[:, i], np.asarray(p, float) - s.b.j[i])
    def turn(s, bones, Q):
        """повернуть кости в мире (Q одна на всех или по кадрам), ниже по цепочке надо повернуть отдельно"""
        for b in bones: s.R[:, ID[b]] = Q @ s.R[:, ID[b]]
    def limb(s, a, b, c, to, pole):
        """рука или нога по точке: a корень, b колено или локоть, c конец. pole куда смотрит сгиб. Возвращает, на сколько не дотянулись"""
        J = s.b.j; A, B, C = ID[a], ID[b], ID[c]; l1, l2 = np.linalg.norm(J[B] - J[A]), np.linalg.norm(J[C] - J[B]); d = to - s.P[:, A]; r = np.linalg.norm(d, axis=1); lim = (l1 + l2) * .995; k = np.minimum(r, lim); x = unit(d); y = unit(pole - x * (pole * x).sum(1, keepdims=True)); ca = np.clip((l1 ** 2 + k ** 2 - l2 ** 2) / (2 * l1 * k), -1, 1); el = s.P[:, A] + x * (l1 * ca)[:, None] + y * (l1 * np.sqrt(1 - ca ** 2))[:, None]; end = s.P[:, A] + x * k[:, None]
        # в покое сгиб смотрит туда же: у руки назад и вниз, у ноги вперёд
        u1, u2 = unit(J[B] - J[A]), unit(J[C] - J[B]); rest = s.b.fold[a[:5]]; F1, F2 = frame(u1, rest), frame(u2, rest); w1, w2 = unit(el - s.P[:, A]), unit(end - el); side = y; s.R[:, A] = frame(w1, side - 0 * w1) @ F1.T; s.R[:, B] = frame(w2, side) @ F2.T; s.P[:, B] = el; s.P[:, C] = end; return r - lim
    def hand(s, q, along, palm):
        """кисть: along куда пальцы, palm куда ладонь. Предплечье докручивается на полпути"""
        i, f = ID['hand_' + q], ID['lowerarm_' + q]; G = s.b.hand[q].copy(); G = np.stack([G[:, 0], G[:, 1], G[:, 2]], -1); W = frame(np.broadcast_to(along, (s.n, 3)), np.broadcast_to(palm, (s.n, 3)) * s.b.palm[q]); s.R[:, i] = W @ G.T; el = s.b.j[ID['hand_' + q]] - s.b.j[f]
        for k in range(s.n): m = blend(s.R[k, f], s.R[k, i], .5); s.R[k, f] = between(m @ unit(el), s.R[k, f] @ unit(el)) @ m
    def soles(s):
        out = {}
        for q in 'lr': w = s.b.w[:, [ID['foot_' + q], ID['ball_' + q]]]; k = (w.sum(1) > .9) & (s.b.v[:, 1] < .025 * s.b.H / 1.72); w = w[k] / w[k].sum(1, keepdims=True); out[q] = sum(w[None, :, i, None] * (np.einsum('nij,vj->nvi', s.R[:, ID[b + q]], s.b.v[k] - s.b.j[ID[b + q]]) + s.P[:, None, ID[b + q]]) for i, b in enumerate(('foot_', 'ball_')))
        return out
    def ground(s, waves=4):
        S = s.soles(); low = np.minimum(S['l'][..., 1].min(1), S['r'][..., 1].min(1)); s.P[..., 1] -= wave(low, waves)[:, None]
    def speed(s, time):
        S = s.soles(); v = []; dt = time / s.n
        for q in 'lr': a = S[q]; c = a[..., 1].argmin(1); k = np.arange(s.n); y = a[k, c, 1]; v += list(((a[k, c, 2] - a[(k + 1) % s.n, c, 2]) / dt)[y < .012])
        v = np.array(v); return float(np.median(v)), v
    def out(s, props=()):
        n = s.n; M = np.zeros((n, len(ALL), 3, 4)); M[:, :len(NAMES), :, :3] = s.R; M[:, :len(NAMES), :, 3] = s.P - np.einsum('nmij,mj->nmi', s.R, s.b.j); M[:, len(NAMES):, :, :3] = np.eye(3); M[:, AT['hem_a0']:AT['hem_a0'] + 16] = s.hem()
        for i, (R, P) in enumerate(props): M[:, AT[PROPS[i]], :, :3] = R; M[:, AT[PROPS[i]], :, 3] = P
        return M
    # ------------------------------------------------------------ подол: восемь полос по кругу, каждая висит от бёдер и лежит на той ноге, что ближе
    def hem(s):
        J = s.b.j; h = s.b.hem; n = s.n; k = s.b.H / 1.72; M = np.zeros((n, 16, 3, 4)); pel = s.R[:, 0]; prev = np.stack([s.at('pelvis', h['p'][0][i]) for i in range(8)], 1); down = np.stack([-(s.R[:, ID['thigh_' + q]] @ unit(J[ID['calf_' + q]] - J[ID['thigh_' + q]]))[:, 1] for q in 'lr'], 1); lift = step(.85, .35, down); hang = 1 - lift.mean(1)[:, None]
        for l, (a, b) in enumerate((('thigh_', 'calf_'), ('calf_', 'foot_'))):
            y = h['y'][l + 1]; ring = h['p'][l + 1]; c0 = []; ct = []
            for q in 'lr': A, B = J[ID[a + q]], J[ID[b + q]]; c = A + (B - A) * np.clip((A[1] - y) / (A[1] - B[1]), 0, 1); c0.append(c); ct.append(s.at(a + q, c))
            c0, ct = np.array(c0), np.stack(ct, 1); mid = ct.mean(1); pts = []
            def over(j, o):      # на поднятом бедре ткань лежит сверху, а не висит впереди колена
                if l: return np.tile(o, (n, 1))
                k_ = lift[:, j:j + 1]; up = np.einsum('nij,j->ni', s.R[:, ID[a + 'lr'[j]]], [0, 0, o[2] * .44]) + [o[0], 0, 0]; return o * (1 - k_) + up * k_
            for d in ring:
                u = unit(d * [1, 0, 1]); w = np.exp((ct @ u) * 26 / k); w /= w.sum(1, keepdims=True); p = sum(w[:, j:j + 1] * (ct[:, j] + over(j, d - c0[j])) for j in (0, 1)); far = (mid @ u)[:, None] + .80 * (d @ u); pts.append(p + u * np.maximum(far - (p @ u)[:, None], 0) * hang)      # сама ткань держит колокол, даже когда ноги вместе
            cur = wave(np.stack(pts, 1), 4)
            if s.seat is not None and l == 0: cur[..., 1] = np.maximum(cur[..., 1], s.seat)
            for i in range(8):
                a0, b0 = h['p'][l][i], ring[i]; a1 = prev[:, i]; f = unit(cur[:, i] - a1); t = unit(np.cross([0, 1, 0], [a0[0], 0, a0[2]])); R = frame(f, np.einsum('nij,j->ni', pel, t)) @ frame(b0 - a0, t).T; j = l * 8 + i; M[:, j, :, :3] = R; M[:, j, :, 3] = a1 - np.einsum('nij,j->ni', R, a0); cur[:, i] = a1 + f * np.linalg.norm(b0 - a0)
            prev = cur
        return M


def carry(body, clips, share=.5, arms=.05, nod=0., tall=0., n=None, legs=1.):
    """перенести запись (или смесь двух) на тело: ступни на земле, кисти и предплечья как в записи"""
    c0 = clips[0]; n = c0.n; p = Pose(body, n); J = body.j; head = lambda b: c0.rest[b if '.' in b else SRC[b]][:3, 3]
    for i, (b, _, sb, to) in enumerate(BONES):
        A = np.eye(3); q = b[-1]
        if to and not b.startswith('hand'): A = between(J[ID[to]] - J[i], head(to) - head(b))
        if b.startswith(('hand', 'lowerarm')):      # ладонь смотрит туда же, куда в записи, предплечье докручивается на полпути
            Q = q.upper(); H = grip(head('hand_' + q), *(head(f'DEF-f_{f}.01.{Q}') for f in ('middle', 'index', 'pinky'))) @ body.hand[q].T; A = H if b.startswith('hand') else blend(A, H, .5)
            if b.startswith('lower'): A = between(A @ unit(J[ID[to]] - J[i]), head(to) - head(b)) @ A
        D = [c.move[sb][:, :3, :3] @ c.rest[sb][:3, :3].T for c in clips]; p.R[:, i] = np.array([blend(D[0][f], D[-1][f], share) if len(clips) > 1 else D[0][f] for f in range(n)]) @ A
        if arms and b.split('_')[0] in ('upperarm', 'lowerarm', 'hand'): p.R[:, i] = spin([0, 0, 1], arms if q == 'l' else -arms) @ p.R[:, i]      # руки чуть шире: под рубахой тело толще
        if tall and b.split('_')[0] in ('spine', 'neck', 'head', 'clavicle'): p.R[:, i] = spin([1, 0, 0], -tall) @ p.R[:, i]
        if nod and b in ('neck_01', 'head'): p.R[:, i] = p.R[:, i] @ spin([1, 0, 0], -nod * (.5 if b == 'neck_01' else 1))
    leg = lambda f: sum(np.linalg.norm(f(a) - f(b)) for a, b in (('thigh_l', 'calf_l'), ('calf_l', 'foot_l'))); p.k = leg(lambda b: J[ID[b]]) / leg(head); hip = c0.move[SRC['pelvis']][:, :3, 3] * (1 - share) + clips[-1].move[SRC['pelvis']][:, :3, 3] * share if len(clips) > 1 else c0.move[SRC['pelvis']][:, :3, 3]; p.P[:, 0] = J[0] + (hip - head('pelvis')) * p.k; p.link(); return p


class Moves:
    def __init__(s, gltf): import os; s.path = os.path.join(gltf, 'AnimationLibrary_Godot_Standard.gltf'); s.done = {}
    def clip(s, name, fps=30): return s.done.setdefault((name, fps), Clip(s.path, name, fps))

    # pace: во сколько раз чаще шаг, чем в записи; nod голова выше, tall спина прямее (меньше нуля сутулится)
    def idti(s, body, share=.55, pace=1., arms=.09, nod=.05, tall=.075):
        c = [s.clip('Walk_Loop'), s.clip('Walk_Formal_Loop')]; p = carry(body, c, share, arms, nod, tall); p.ground(); p.P[..., 1] += .006; T = c[0].time / pace; v, _ = p.speed(T); return p, p.out(), T, v

    def bezhit(s, body, pace=1., arms=.08, nod=.06, tall=.16, wide=.58):
        """бег трусцой. wide: какая доля размаха ног и рук остаётся от записи"""
        c = [s.clip('Jog_Fwd_Loop')]; p = carry(body, c, 0, arms, nod, tall)
        for b in NAMES:
            if b.split('_')[0] in ('thigh', 'calf', 'upperarm', 'lowerarm', 'hand', 'pelvis', 'spine'): i = ID[b]; m = ortho(p.R[:, i].mean(0)); p.R[:, i] = np.array([blend(m, r, wide) for r in p.R[:, i]])
        p.link(); S = p.soles(); low = np.minimum(S['l'][..., 1].min(1), S['r'][..., 1].min(1)); p.P[..., 1] -= low.min(); p.P[..., 1] += .006; T = c[0].time / pace; v, _ = p.speed(T); return p, p.out(), T, v

    def sidit(s, body, nod=.02, tall=.02, seat=BENCH, wide=.10, knees=.06, lay=0., fore=0.):
        """на лавке: таз на сиденье, ступни на земле, у маленьких висят. Кисти на коленях, lay: выше на толщину ткани, fore: дальше к колену"""
        c = [s.clip('Sitting_Idle_Loop', 15)]; p = carry(body, c, 0, 0., nod, tall); J = body.j; k = body.H / 1.72; under = body.seat; p.P[:, 0] = np.array([0, seat + under, 0]) + (p.P[:, 0] - p.P[:, 0].mean(0)) * .5; p.link(); hang = J[ID['thigh_l']][1] - J[ID['foot_l']][1]
        for q, sg in (('l', 1), ('r', -1)):
            l1 = np.linalg.norm(J[ID['calf_' + q]] - J[ID['thigh_' + q]]); ank = J[ID['foot_' + q]][1]; reach = np.linalg.norm(J[ID['foot_' + q]] - J[ID['calf_' + q]]); knee = seat + .04 * k + .02; y = max(ank, knee - reach * .985); to = np.array([sg * (wide * k + .02), y, l1 * .97 + (.06 if y <= ank + .001 else .02) * k + (.05 if q == 'l' else -.02) * k]); p.limb('thigh_' + q, 'calf_' + q, 'foot_' + q, np.tile(to, (p.n, 1)), np.tile([sg * knees, .35, 1.], (p.n, 1))); drop = .30 if y > ank + .001 else 0.
            for b in ('foot_', 'ball_'): p.R[:, ID[b + q]] = spin([0, 1, 0], sg * .16) @ spin([1, 0, 0], drop)
        p.link(); knee = {q: p.P[:, ID['calf_' + q]] for q in 'lr'}
        for q, sg in (('l', 1), ('r', -1)):
            K = knee[q]; H = p.P[:, ID['thigh_' + q]]; d = unit(K - H); to = K - d * (.085 - fore) * k + np.array([0, .078 * k + .012 + lay, 0]) + np.array([-sg * .005, 0, 0]); p.limb('upperarm_' + q, 'lowerarm_' + q, 'hand_' + q, to - d * .07 * k + np.array([0, .012, 0]), np.tile([sg * .55, -.55, -.6], (p.n, 1))); p.hand(q, d + np.array([-sg * .15, -.18, 0]), np.array([0, -1., 0]))
        p.seat = seat + .02; p.link(); return p, p.out([(np.eye(3), np.zeros(3))]), c[0].time, 0.

    def voda(s, body, pace=.94, nod=.06, tall=.05):
        """вода на коромысле: коромысло на плечах за шеей, руки держат его спереди, вёдра висят отвесно и чуть качаются"""
        c = [s.clip('Walk_Formal_Loop')]; p = carry(body, c, 0, 0., nod, tall); k = body.H / 1.72; n = p.n
        for b in ('spine_01', 'spine_02', 'spine_03', 'neck_01', 'head', 'clavicle_l', 'clavicle_r'): i = ID[b]; m = ortho(p.R[:, i].mean(0)); p.R[:, i] = np.array([blend(m, r, .35) for r in p.R[:, i]])      # несёт ровно, не расплёскивая
        p.link(); p.ground(); p.P[..., 1] += .006; T = c[0].time / pace; v, _ = p.speed(T); J = body.j; mid = (J[ID['upperarm_l']] + J[ID['upperarm_r']]) / 2; Y0 = p.at('spine_03', mid + np.array([0, .078, -.050]) * k); lie = np.array([blend(np.eye(3), r, .5) for r in p.R[:, ID['spine_03']]]); t = np.arange(n) / n * TAU; on = lambda x, y=0., z=0.: Y0 + np.einsum('nij,j->ni', lie, np.array([x, y, z]))
        for q, sg in (('l', 1), ('r', -1)): h = on(sg * .36 * k, .0, .030); al = np.array([sg * .10, 1., -.12]); p.limb('upperarm_' + q, 'lowerarm_' + q, 'hand_' + q, h - unit(al) * .062 * k, np.tile([sg * .75, -1., .10], (n, 1))); p.hand(q, al, np.array([0, -.1, -1.]))
        p.link(); props = [(lie, Y0)]
        for sg in (1, -1): a = .045 * np.sin(2 * t + .9 + .5 * sg); b = .030 * np.sin(t + .4); props.append((np.array([spin([1, 0, 0], x) @ spin([0, 0, 1], y) for x, y in zip(a, b)]), on(sg * YOKE * k, -.050 * k, .028 * k)))
        return p, p.out([(R * k, P) for R, P in props]), T, v

    def kosit(s, body, time=2.7, fps=20, go=.30):
        """косьба: взмах справа налево у самой земли, возврат поверху, за круг два коротких шага вперёд. Коса жёсткая, руки держатся за неё"""
        n = round(time * fps); p = Pose(body, n); k = body.H / 1.72; J = body.j; u = np.arange(n) / n; swing = np.interp(u, [0, .06, .42, .52, .60, .94, 1.], [1, .97, -.94, -1, -.97, .94, 1]); swing = wave(swing, 5); cut = step(.0, .08, u) * step(.50, .42, u); body_a = .80 * swing + .02; arc = .80 * swing + .40; spinY = lambda a: np.array([spin([0, 1, 0], -x) for x in a]); lean = lambda x: spin([1, 0, 0], x)
        p.P[:, 0] = J[0] + np.stack([-.045 * swing, -.060 + .012 * np.cos(2 * TAU * u), -.05 + 0 * u], -1) * k
        for b, tw, ln in (('pelvis', .32, .13), ('spine_01', .50, .24), ('spine_02', .72, .36), ('spine_03', .92, .46), ('clavicle_l', .95, .46), ('clavicle_r', .95, .46), ('neck_01', .62, .40), ('head', .45, .36)): p.R[:, ID[b]] = spinY(body_a * tw) @ lean(ln)
        p.link()
        for q, sg, ph in (('r', -1, .56), ('l', 1, .06)):      # правая шагает на возврате, левая на взмахе
            w = (u - ph) % 1; sw = .30; z = np.where(w < sw, step(0, sw, w) - .5, .5 - (w - sw) / (1 - sw)) * go; up = np.sin(np.clip(w / sw, 0, 1) * np.pi) ** 2 * .055 * k; a = J[ID['foot_' + q]]; to = np.stack([np.full(n, sg * .185 * k), a[1] + up, a[2] + z + sg * .07 * k], -1); p.limb('thigh_' + q, 'calf_' + q, 'foot_' + q, to, np.tile([sg * .28, 0., 1.], (n, 1)))
            for b in ('foot_', 'ball_'): p.R[:, ID[b + q]] = spin([0, 1, 0], sg * .22)
        p.link(); base = p.P[:, 0] * [1, 0, 1]; T = spinY(body_a * .92); top = base + np.einsum('nij,j->ni', T, np.array([.110, 0, .205]) * k) + np.array([0, .985 * k, 0]); low = .030 + .13 * (1 - cut) * np.sin(np.clip((u - .47) / .53, 0, 1) * np.pi) ** .8; low = wave(low, 6); drop = top[:, 1] - low; flat = np.sqrt((SNATH * k) ** 2 - drop ** 2); out = np.stack([-np.sin(arc), 0 * arc, np.cos(arc)], -1); Z = unit(out * flat[:, None] - np.array([0, 1, 0]) * drop[:, None]); X = np.stack([np.cos(arc), 0 * arc, np.sin(arc)], -1); K = np.stack([X, np.cross(Z, X), Z], -1); on = lambda q: top + np.einsum('nij,j->ni', K, np.array(q) * k)
        hold = {'l': (on([0, .0, .05]), K[..., 2] * .25 + K[..., 0] * -.9, -K[..., 1], [.8, -.7, -.5]), 'r': (on(GRAB), K[..., 0] * 1. + K[..., 2] * .35, -K[..., 1] * .6 - K[..., 2] * .8, [-.8, -.7, -.3])}; s.miss = {}
        for q, (h, al, pa, pole) in hold.items(): s.miss[q] = p.limb('upperarm_' + q, 'lowerarm_' + q, 'hand_' + q, h - unit(al) * .065 * k - unit(pa) * .022 * k, np.einsum('nij,j->ni', T, np.array(pole, float))); p.hand(q, al, pa)
        p.link(); v, _ = p.speed(time); return p, p.out([(K * k, top)]), time, go / time

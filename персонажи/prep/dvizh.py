"""Движения на готовом теле (telo.py): готовые записи переносятся на его кости, а руки и ноги, где записи нет, ставятся по точкам.
Каждое движение отдаёт матрицы [кадры, кости, 3, 4] из покоя в мир, время круга и скорость, на которой ступни не скользят (0, если на месте).
Кости: 22 тела, 16 подола, 3 предмета и шапка, которую можно снять (сама по себе едет за головой). Год и одежда здесь ни при чём, поэтому движения общие для всех лет."""
import numpy as np
from scipy.interpolate import PchipInterpolator
from lepka import step, unit
from telo import BONES, ID, NAMES, UP, Clip, between, blend, grip, spin

HEM = [f'hem_{l}{i}' for l in 'ab' for i in range(8)]; PROPS = ['prop_a', 'prop_b', 'prop_c']; ALL = NAMES + HEM + PROPS + ['hat']; AT = {n: i for i, n in enumerate(ALL)}
SRC = {b[0]: b[2] for b in BONES}; TAU = 2 * np.pi
BENCH = .45; YOKE = .70; SNATH = 1.48; GRAB = (0., .115, .31); FIRE = .58; SPADE = 1.36; WELL = (.58, .80); ROD = 3.0; POLE = (.165, 1.48); CROWN = (-.05, .20, .085)      # высота лавки, плечо коромысла, длина косовища, где на нём ручка, верх факела над кулаком (для роста 1,72), длина лопаты, колодец: сколько от человека до верёвки и высота сруба, длина удочки, жердь на плече: вбок и высота, за какое место шапки берутся (от сустава головы)
def wave(a, k):
    """оставить k плавных волн по кругу движения"""
    f = np.fft.rfft(a, axis=0); f[k + 1:] = 0; return np.fft.irfft(f, len(a), axis=0)
def keys(u, table):
    """плавно через заданные точки по кругу: table строки (доля круга, числа...), без выбросов между ними"""
    q = np.array(table, float); t, v = q[:, 0], q[:, 1:]; return PchipInterpolator(np.r_[t - 1, t, t + 1], np.r_[v, v, v])(u)
def ortho(R): U, _, W = np.linalg.svd(R); d = np.sign(np.linalg.det(U @ W)); U[..., -1] *= d[..., None]; return U @ W
def frame(x, y): x = unit(x); y = unit(y - x * (x * y).sum(-1, keepdims=True)); return np.stack([x, y, np.cross(x, y)], -1)

def swing(m, R, k):
    """отойти от m в сторону R, но в k раз дальше"""
    D = m.T @ R; a = np.arccos(np.clip((np.trace(D) - 1) / 2, -1, 1)); return R if a < 1e-6 else m @ spin([D[2, 1] - D[1, 2], D[0, 2] - D[2, 0], D[1, 0] - D[0, 1]], a * k)


class Pose:
    """повороты R [кадры, кости, 3, 3] и места суставов P. Меняем руками, потом собираем матрицы"""
    def __init__(s, body, n): s.b, s.n, s.seat, s.hat, s.snow = body, n, None, None, False; s.R = np.tile(np.eye(3), (n, len(NAMES), 1, 1)); s.P = np.zeros((n, len(NAMES), 3)); s.P[:, 0] = body.j[0]; s.link()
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
    def grab(s, q, h, d, along, palm, pole):
        """взяться кулаком за палку: h где, d вдоль палки, along и palm куда примерно пальцы и ладонь. Возвращает, на сколько не дотянулся"""
        k = s.b.H / 1.72; full = lambda x: np.broadcast_to(np.asarray(x, float), (s.n, 3)); d = unit(full(d)); al = full(along); al = unit(al - d * (al * d).sum(1, keepdims=True)); pa = unit(np.cross(d, al)); pa = pa * np.sign((pa * full(palm)).sum(1, keepdims=True)); miss = s.limb('upperarm_' + q, 'lowerarm_' + q, 'hand_' + q, h - al * .065 * k - pa * .022 * k, full(pole)); s.hand(q, al, pa); return miss
    def slide(s, q, top, d, lo, hi):
        """где на палке держать вторую руку: как можно дальше от верхнего конца, но чтобы рука дотянулась. Скользит плавно"""
        A = s.P[:, ID['upperarm_' + q]]; J = s.b.j; arm = sum(np.linalg.norm(J[ID[b + q]] - J[ID[a + q]]) for a, b in (('upperarm_', 'lowerarm_'), ('lowerarm_', 'hand_'))) + .045 * s.b.H / 1.72; m = np.linspace(lo, hi, 60); far = np.linalg.norm(top[:, None] + d[:, None] * m[None, :, None] - A[:, None], axis=2) <= arm * .97; best = np.where(far, m, lo).max(1); best = np.min([np.roll(best, i) for i in range(-2, 3)], 0); return np.mean([np.roll(best, i) for i in range(-2, 3)], 0)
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
        n = s.n; M = np.zeros((n, len(ALL), 3, 4)); M[:, :len(NAMES), :, :3] = s.R; M[:, :len(NAMES), :, 3] = s.P - np.einsum('nmij,mj->nmi', s.R, s.b.j); M[:, len(NAMES):, :, :3] = np.eye(3); M[:, AT['hem_a0']:AT['hem_a0'] + 16] = s.hem(); M[:, AT['hat']] = M[:, ID['head']]
        if s.hat is not None: M[:, AT['hat'], :, :3] = s.hat[0]; M[:, AT['hat'], :, 3] = s.hat[1]      # шапка в руке: поворот и сдвиг из покоя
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
                a0, b0 = h['p'][l][i], ring[i]; a1 = prev[:, i]; sh = 1.
                if s.snow: u = unit(b0 * [1, 0, 1]); w = float(step(1., .05, u[2])); sh = 1 - .55 * w; lay = a1 + u * .20 * k; lay[:, 1] = .012; cur[:, i] = cur[:, i] * (1 - w) + lay * w      # сидит на земле: полы сзади и с боков лежат вокруг него
                f = unit(cur[:, i] - a1); t = unit(np.cross([0, 1, 0], [a0[0], 0, a0[2]])); R = frame(f, np.einsum('nij,j->ni', pel, t)); R = (R * [sh, 1, 1] if s.snow else R) @ frame(b0 - a0, t).T; j = l * 8 + i; M[:, j, :, :3] = R; M[:, j, :, 3] = a1 - np.einsum('nij,j->ni', R, a0); cur[:, i] = a1 + f * np.linalg.norm(b0 - a0) * sh
            prev = cur
        return M


def carry(body, clips, share=.5, arms=.05, nod=0., tall=0., n=None, legs=1.):
    """перенести запись (или смесь двух) на тело: ступни на земле, кисти и предплечья как в записи"""
    arms = arms and arms + getattr(body, 'wide', 0.); c0 = clips[0]; n = c0.n; p = Pose(body, n); J = body.j; head = lambda b: c0.rest[b if '.' in b else SRC[b]][:3, 3]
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

    def chitaet(s, body, time=20., fps=9, much=1., stoop=.09, lay=.030):
        """сидит на лавке, руки сложены на коленях, и читает вслух наизусть, строка за строкой: перед строкой вдох и подбородок вверх, на ударных словах кивок, на двух строках правая рука поднимается с колен. much=0: молчит, только дышит и поглядывает"""
        q = s.sidit(body, lay=lay)[0]; n = round(time * fps); p = Pose(body, n); k = body.H / 1.72; u = np.arange(n) / n; t = u * time; X, Y, Z = np.eye(3); many = lambda ax, a: np.array([spin(ax, x) for x in a * np.ones(n)]); near = lambda at, wide: np.exp(-(((t - at + time / 2) % time - time / 2) / wide) ** 2); air = np.sin(TAU * round(time / 3.4) * u)
        for i in range(len(NAMES)): p.R[:, i] = ortho(q.R[:, i].mean(0))
        p.P[:, 0] = q.P[:, 0].mean(0); lines = np.array([0, 2.3, 4.5, 7.2, 9.3, 11.7, 14.2, 16.3, 18.1]) * time / 20; look = [.05, -.10, .16, .20, 0, -.22, -.16, .06, .12]; side = [.02, -.04, .03, .05, 0, -.05, .02, .04, -.02]; ease = lambda v: wave(np.interp(t, np.r_[np.stack([lines - .05, lines + .45], 1).ravel(), time], np.r_[np.stack([np.roll(v, 1), v], 1).ravel(), v[-1]]), 14); turn, tilt = ease(look), ease(side)
        beat = sum(a * near(l + d, .17) for l, gap in zip(lines, np.diff(np.r_[lines, time])) for d, a in ((.55, .055), (.55 + gap * .27, .035), (.55 + gap * .52, .075))) * much; up = sum(near(l + .05, .30) for l in lines) * .055 * much; lean = (.030 * near(lines[3] + .8, 1.3) + .045 * near(lines[6] + 1.2, 1.5)) * much + .012 * np.sin(TAU * u + 1)
        for b, l, tw, b_ in (('spine_01', .5, .05, .2), ('spine_02', .9, .12, .4), ('spine_03', 1.35, .22, .5), ('clavicle_l', 1.35, .22, .5), ('clavicle_r', 1.35, .22, .5), ('neck_01', 1.6, .55, 1.2), ('head', .10, 1., 1.9)): p.turn([b], many(Y, turn * tw) @ many(Z, tilt * tw) @ many(X, stoop * l + lean * min(l, 1.2) + (beat - up) * b_ * .55 + .010 * air * (b in ('spine_02', 'spine_03'))))
        p.link(); at = lambda b: (p.P[:, ID[b + 'l']] + p.P[:, ID[b + 'r']]) / 2; H, K = at('thigh_'), at('calf_'); lap = H + (K - H) * .68 + np.array([0, .070 * k + .012 + lay, 0]); wake = lambda a, b: step(a, a + .8, t) * step(b, b - 1.1, t); g = np.clip(wake(lines[2] + .1, lines[4] + .2) + wake(lines[6], lines[8] - .1), 0, 1) * much; g = wave(g, 12)[:, None]; chest = p.P[:, ID['spine_03']]
        for a, sg in (('l', 1), ('r', -1)):
            h = lap + np.array([sg * .022, 0 if sg > 0 else .027, 0 if sg > 0 else .012]) * k; al = np.tile([-sg * .92, -.10, .38], (n, 1)); pa = np.tile([0, -1., -.12], (n, 1)); pole = np.tile([sg * .38, -.60, -.70], (n, 1))
            if sg < 0: rise = np.stack([0 * t - .135, .125 + .30 * (up - beat) + .012 * np.sin(TAU * 7 * u), 0 * t + .060], -1) * k; h = h + rise * g; al = unit(al * (1 - g) + np.array([.18, .42, .95]) * g); pa = unit(pa * (1 - g) + np.array([.80, .55, -.25]) * g)
            p.limb('upperarm_' + a, 'lowerarm_' + a, 'hand_' + a, h - al * .065 * k - pa * .022 * k, pole); p.hand(a, al, pa)
        p.seat = BENCH + .02; p.link(); return p, p.out([(np.eye(3), np.zeros(3))]), time, 0.
    def molchit(s, body, time=20., fps=3, **kw): return s.chitaet(body, time, fps, 0., **kw)

    def voda(s, body, pace=.94, nod=.06, tall=.05):
        """вода на коромысле: коромысло на плечах за шеей, руки держат его спереди, вёдра висят отвесно и чуть качаются"""
        c = [s.clip('Walk_Formal_Loop')]; p = carry(body, c, 0, 0., nod, tall); k = body.H / 1.72; n = p.n
        for b in ('spine_01', 'spine_02', 'spine_03', 'neck_01', 'head', 'clavicle_l', 'clavicle_r'): i = ID[b]; m = ortho(p.R[:, i].mean(0)); p.R[:, i] = np.array([blend(m, r, .35) for r in p.R[:, i]])      # несёт ровно, не расплёскивая
        p.link(); p.ground(); p.P[..., 1] += .006; T = c[0].time / pace; v, _ = p.speed(T); return p, p.out(s.koromyslo(p)), T, v
    def koromyslo(s, p, swing=1.):
        body = p.b; k = body.H / 1.72; n = p.n; J = body.j; mid = (J[ID['upperarm_l']] + J[ID['upperarm_r']]) / 2; Y0 = p.at('spine_03', mid + np.array([0, .078, -.050]) * k); lie = np.array([blend(np.eye(3), r, .5) for r in p.R[:, ID['spine_03']]]); t = np.arange(n) / n * TAU; on = lambda x, y=0., z=0.: Y0 + np.einsum('nij,j->ni', lie, np.array([x, y, z]))
        for q, sg in (('l', 1), ('r', -1)): h = on(sg * .36 * k, .0, .030); al = np.array([sg * .10, 1., -.12]); p.limb('upperarm_' + q, 'lowerarm_' + q, 'hand_' + q, h - unit(al) * .062 * k, np.tile([sg * .75, -1., .10], (n, 1))); p.hand(q, al, np.array([0, -.1, -1.]))
        p.link(); props = [(lie, Y0)]
        for sg in (1, -1): a = swing * .045 * np.sin(2 * t + .9 + .5 * sg); b = swing * .030 * np.sin(t + .4); props.append((np.array([spin([1, 0, 0], x) @ spin([0, 0, 1], y) for x, y in zip(a, b)]), on(sg * YOKE * k, -.050 * k, .028 * k)))
        return [(R * k, P) for R, P in props]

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

    # ------------------------------------------------------------ на месте. Готовая стойка в записях боевая, ноги враскоряку, поэтому стоим сами: вес с ноги на ногу, дыхание, взгляд по сторонам
    def still(s, body, n, time, hands='', stoop=0., look=.5, sway=1.):
        q = carry(body, [s.clip('Walk_Formal_Loop')], 0, .10, .05, .075); p = Pose(body, n); J = body.j; k = body.H / 1.72; u = np.arange(n) / n; at = lambda x: J[ID[x]]
        for i in range(len(NAMES)): p.R[:, i] = ortho(q.R[:, i].mean(0))
        w = wave(np.clip(1.7 * np.sin(TAU * u + .4), -1, 1), 6) * sway; air = np.sin(TAU * round(time / 3.4) * u); turn = wave(np.interp(u, [0, .10, .17, .36, .44, .60, .68, .84, .92, 1], [0, 0, 1, .9, 0, 0, -.75, -.65, 0, 0]), 9) * look
        X, Y, Z = ([np.eye(3)[i]] for i in range(3)); many = lambda ax, a: np.array([spin(ax[0], x) for x in a * np.ones(n)])
        p.P[:, 0] = J[0] + np.stack([.030 * w, -.013 - .004 * np.abs(w), 0 * u - .012], -1) * k; p.turn(['pelvis'], many(Z, .045 * w) @ many(Y, .05 * w))
        for b, r, t, l in (('spine_01', .01, .04, .5), ('spine_02', -.025, .08, .8), ('spine_03', -.030, .16, 1.), ('clavicle_l', -.030, .16, 1.), ('clavicle_r', -.030, .16, 1.), ('neck_01', -.015, .5, .7), ('head', .02, 1., .35)): p.turn([b], many(Y, turn * t) @ many(Z, r * w) @ many(X, stoop * l + .010 * air * (b.startswith(('spine_02', 'spine_03')))))
        p.link(); feet = {q_: np.array([sg * .098 * k, at('foot_' + q_)[1] + .004, at('foot_' + q_)[2] + sg * .030 * k]) for q_, sg in (('l', 1), ('r', -1))}; room = []
        for q_ in 'lr': d = p.P[:, ID['thigh_' + q_]] - feet[q_]; long = .994 * (np.linalg.norm(at('calf_' + q_) - at('thigh_' + q_)) + np.linalg.norm(at('foot_' + q_) - at('calf_' + q_))); room.append(np.sqrt(long ** 2 - d[:, 0] ** 2 - d[:, 2] ** 2) - d[:, 1])
        p.P[:, 0, 1] += wave(np.minimum(*room), 6) - .002      # нога, на которой стоит, прямая, другая чуть согнута
        p.link(); arm = lambda q_: ['upperarm_' + q_, 'lowerarm_' + q_, 'hand_' + q_]; p.turn(arm('l') + arm('r'), many(Y, turn * .16) @ many(X, stoop * .4)); p.link()
        for q_, sg in (('l', 1), ('r', -1)):
            p.limb('thigh_' + q_, 'calf_' + q_, 'foot_' + q_, np.tile(feet[q_], (n, 1)), np.tile([sg * .22, 0., 1.], (n, 1)))
            for b in ('foot_', 'ball_'): p.R[:, ID[b + q_]] = spin([0, 1, 0], sg * (.20 if sg > 0 else .28))
        p.link(); s.put(p, hands, k); p.link(); return p
    def put(s, p, hands, k):
        """куда деть руки: poyas одна за поясом, zhivot сложены на животе, spina за спиной, boki в боки, bok одна на бедре, vniz сцеплены внизу, rukava рука в рукав, obnyal обхватил себя, ладони под мышками, gorlo обе у ворота, vorot одна у ворота, другая висит, иначе висят"""
        b = p.b; J = b.j; fat = getattr(b, 'fat', 0.); belt = J[ID['spine_01']][1] + .012 * k; chest = p.R[:, ID['spine_03']]; neck = J[ID['neck_01']][1]; v = b.v[np.abs(b.v[:, 0]) < .21 * k]
        def skin(x, y, way): q = v[(np.abs(v[:, 0] - x) < .03 * k) & (np.abs(v[:, 1] - y) < .025 * k)][:, 2]; return q.max() if way > 0 else q.min()
        n = p.n; I = lambda x: np.einsum('nij,j->ni', p.R[:, ID['spine_01']], np.asarray(x, float))
        def hold(q, x, y, z, along, palm, pole): h = p.at('spine_01', [x, y, z]); al, pa = I(along), I(palm); p.limb('upperarm_' + q, 'lowerarm_' + q, 'hand_' + q, h - unit(al) * .065 * k - unit(pa) * .022 * k, I(pole)); p.hand(q, al, pa)
        def hug(q, x, y, off, along, palm, pole): T = lambda a: np.einsum('nij,j->ni', chest, np.asarray(a, float)); h = p.at('spine_03', [x, y, skin(x, y, 1) + off * k + fat]); al, pa = T(along), T(palm); p.limb('upperarm_' + q, 'lowerarm_' + q, 'hand_' + q, h - unit(al) * .065 * k - unit(pa) * .022 * k, T(pole)); p.hand(q, al, pa)
        for q, sg in (('l', 1), ('r', -1)):
            if hands == 'rukava': hug(q, -sg * .035 * k, belt + (.085 if sg > 0 else .075) * k, .050 if sg > 0 else .064, [-sg, -.06, -.04], [0, 0, -1.], [sg, -.85, -.10])
            if hands == 'obnyal': hug(q, -sg * .125 * k, neck - (.185 if sg > 0 else .215) * k, .034 if sg > 0 else .066, [-sg, .16, -.30], [0, 0, -1.], [sg * .7, -1., .15])
            if hands == 'gorlo' or (hands == 'vorot' and q == 'r'): hug(q, sg * .022 * k, neck - (.075 if sg > 0 else .125) * k, .046, [-sg * .55, .85, -.10], [-sg * .3, 0, -1.], [sg * .55, -1., .10])
            if hands == 'poyas' and q == 'r': y = belt + .01 * k; hold(q, -.105 * k, y, skin(-.105 * k, y, 1) + .040 * k + .012 + fat, [.75, -.55, .18], [.25, 0, -1.], [-1., -.35, -.45])
            if hands == 'zhivot': y = belt + (.075 if sg > 0 else .062) * k; hold(q, sg * .030 * k, y, skin(0, y, 1) + (.034 if sg > 0 else .062) * k + .012 + fat, [-sg, -.10, .10], [0, 0, -1.], [sg, -.75, -.25])
            if hands == 'vniz': y = belt - .085 * k; hold(q, sg * .026 * k, y, skin(0, y, 1) + (.055 if sg > 0 else .083) * k + .012 + fat, [-sg * .8, -.75, .05], [0, .1, -1.], [sg, -.5, -.6])
            if hands == 'spina': y = belt - (.02 if sg > 0 else .045) * k; hold(q, sg * .028 * k, y, skin(0, y, -1) - (.036 if sg > 0 else .064) * k - .012 - fat, [-sg, -.12, -.05], [0, 0, -1.], [sg, -.30, -.85])
            if hands == 'boki' or (hands == 'bok' and q == 'r'): y = belt - .01 * k; hold(q, sg * (.172 * k + fat), y, .035 * k, [-sg * .15, -.30, 1.], [-sg, .15, .05], [sg, -.05, -.55])

    def spit(s, body, time=8., fps=4, sink=.075):
        """спит на спине на мягком, головой назад, ногами вперёд по ходу: левая рука под головой, правая на животе, правое колено поднято. Ноль под тазом, на самом верху сена, тело утоплено на sink"""
        n = round(time * fps); q = s.still(body, 60, 10.); p = Pose(body, n); J = body.j; k = body.H / 1.72; u = np.arange(n) / n; air = np.sin(TAU * round(time / 4.) * u); loll = np.sin(TAU * u + .6)
        def lie(b, up, side=0., roll=0.): r = q.R[0, ID[b]]; p.R[:, ID[b]] = [spin([1, 0, 0], x - np.pi / 2) @ spin([0, 1, 0], y) @ spin([0, 0, 1], z) @ r for x, y, z in np.broadcast(up, side, roll)]      # up приподнять над лежащим, side повернуть вокруг хребта, roll склонить к плечу
        for i in NAMES: lie(i, 0.)
        for b, up, side in (('spine_01', .05, .02), ('spine_02', .11 + .012 * air, .04), ('spine_03', .15 + .020 * air, .05), ('clavicle_l', .15 + .020 * air, .05), ('clavicle_r', .15 + .020 * air, .05)): lie(b, up, side)
        lie('neck_01', .34, .22 + .03 * loll, .05); lie('head', .46, .42 + .06 * loll, .10 + .02 * loll); p.P[:, 0] = 0; p.link(); back = (body.w[:, :ID['neck_01']].sum(1) > .9) & (np.abs(body.v[:, 0]) < .16 * k); w = body.w[back]
        low = sum(w[:, i] * (p.P[0, i] + (body.v[back] - J[i]) @ p.R[0, i].T)[:, 1] for i in range(len(NAMES))).min(); p.P[:, 0, 1] = -low - sink; p.link(); at = lambda x: J[ID[x]]; foot = at('foot_l')[1]
        for a, to, pole in (('l', [.20, foot - .055, .80], [.55, 1., 0]), ('r', [-.13, foot - .03, .40], [-.22, 1., .1])): p.limb('thigh_' + a, 'calf_' + a, 'foot_' + a, np.tile(np.array(to) * k, (n, 1)), np.tile(pole, (n, 1)).astype(float))
        for b in ('foot_', 'ball_'): p.R[:, ID[b + 'l']] = spin([0, 1, 0], .55) @ spin([1, 0, 0], -.95); p.R[:, ID[b + 'r']] = spin([0, 1, 0], -.18) @ spin([1, 0, 0], .06)
        p.link(); s.put(p, 'zhivot', k); h = p.at('head', at('head') + np.array([.02, .10, -.105]) * k); al, pa = np.array([-.85, .0, -.35]), np.array([0, 1., .15]); p.limb('upperarm_l', 'lowerarm_l', 'hand_l', h - unit(al) * .075 * k - unit(pa) * .03 * k, np.tile([1., -.05, .25], (n, 1))); p.hand('l', al, pa); p.link(); return p, p.out(), time, 0.

    def stoit(s, body, time=10., fps=6, torch=False, load=None, **kw): p = s.still(body, round(time * fps), time, **kw); return p, p.out([s.torch(p)] if torch else getattr(s, load)(p) if load else ()), time, 0.      # load: что при этом держит (plecho, opora, koromyslo, nosha)

    def govorit(s, body, hands='', stoop=0., much=1., fps=12):
        """полкруга говорит и машет руками, полкруга слушает и кивает: собеседник со сдвигом на полкруга отвечает"""
        c = s.clip('Idle_Talking_Loop', fps); n = c.n * 4; T = c.time * 4; p = s.still(body, n, T, hands, stoop, 0., .7); q = carry(body, [c], 0, .10, .05, .075); u = np.arange(n) / n; f = np.arange(n) % c.n; g = wave(step(.02, .075, u) * step(.505, .45, u), 12) * much; I3 = ID['spine_03']
        rel = lambda b: np.einsum('nji,njk->nik', q.R[:, I3], q.R[:, ID[b]]); nod = (np.exp(-((u - .60) / .016) ** 2) + np.exp(-((u - .645) / .016) ** 2) + .8 * np.exp(-((u - .82) / .020) ** 2)) * .20 - .05 * np.exp(-((u - .73) / .05) ** 2)
        for b in ('head', 'neck_01'): r = rel(b); m = ortho(r.mean(0)); d = np.einsum('nij,kj->nik', r, m); p.R[:, ID[b]] = np.array([p.R[i, I3] @ blend(np.eye(3), d[f[i]], g[i]) @ p.R[i, I3].T @ spin([1, 0, 0], nod[i] * (1 if b == 'head' else .4)) @ p.R[i, ID[b]] for i in range(n)])
        for a in 'lr':
            for b in ('upperarm_', 'lowerarm_', 'hand_'): r = rel(b + a); p.R[:, ID[b + a]] = np.array([blend(p.R[i, ID[b + a]], p.R[i, I3] @ r[f[i]], g[i]) for i in range(n)])
        p.link(); return p, p.out(), T, 0.

    # ------------------------------------------------------------ вместе. Скорость у всех одна, шаг у каждого свой: толпа держится кучей, но идёт не в ногу
    def pack(s, body, v, share, arms, nod, tall): c = [s.clip('Walk_Loop'), s.clip('Walk_Formal_Loop')]; p = carry(body, c, share, arms, nod, tall); p.ground(); p.P[..., 1] += .006; T = c[0].time; v0, _ = p.speed(T); return p, T * v0 / v
    def tolpa(s, body, v=1.15, share=.30): p, T = s.pack(body, v, share, .10, .02, .0); return p, p.out(), T, v

    def shag(s, body, share=.5, step=1., track=0., toe=0., arms=(1., 1.), spread=.10, twist=1., sway=0., bob=0., stoop=0., tilt=0., nod=.04, face=0., hands='', torch=False, load=None, pace=1.):
        """та же ходьба, но своя походка. step длина шага против записи, track насколько шире ставит ноги, toe носки врозь; arms размах левой и правой руки, spread насколько они отставлены; twist как вертит плечами,
        sway как переваливается, bob как пружинит; stoop сутулость, tilt одно плечо ниже; nod голова выше, face повёрнута в сторону; pace чаще или реже шаг; hands куда деты руки (put). Ступня на земле идёт ровно, поэтому не скользит при любом шаге"""
        c = [s.clip('Walk_Loop'), s.clip('Walk_Formal_Loop')]; p = carry(body, c, share, spread, nod, .03); p.ground(); n = p.n; k = body.H / 1.72; J = body.j; T = c[0].time / pace; v0, _ = p.speed(T); S = p.soles(); u = np.arange(n) / n; more = lambda ax, a: np.array([spin(ax, x) for x in a * np.ones(n)]); mid = {}; feet = {}
        for q, sg in (('l', 1), ('r', -1)):
            on = S[q][..., 1].min(1) < .012; long, first = max((next(j for j in range(1, n + 1) if not on[(i + j) % n]), i) for i in range(n) if on[i] and not on[i - 1]); t = (np.arange(n) - first) % n; half = (long - 1) / 2; mid[q] = (first + half) / n; g = -(step - 1) * v0 * T / n; w = np.clip((t - long + 1) / (n - long + 1), 0, 1); air = n - long + 1
            back = g * half * (1 - 2 * w ** 2 * (3 - 2 * w)) + g * air * (w * (1 - w) ** 2 + w ** 2 * (w - 1)); feet[q] = p.P[:, ID['foot_' + q]] + np.stack([np.full(n, sg * track * k), 0 * u, np.where(t < long, g * (t - half), back)], -1)
        for b in NAMES:      # размах: вокруг того, как кость стоит в среднем
            a = b.split('_')[0]; z = {'upperarm': arms, 'lowerarm': arms, 'hand': arms, 'clavicle': (twist, twist), 'spine': (twist, twist)}.get(a)
            if z: i = ID[b]; m = ortho(p.R[:, i].mean(0)); p.R[:, i] = np.array([swing(m, r, z[b[-1] == 'r']) for r in p.R[:, i]])
        lean = np.cos(TAU * (u - mid['l'])); p.P[:, 0] += np.stack([.030 * sway * lean, -.012 * bob * np.cos(2 * TAU * (u - mid['l'])), 0 * u], -1) * k
        for b, w in (('pelvis', .25), ('spine_01', .5), ('spine_02', .8), ('spine_03', 1.), ('clavicle_l', 1.), ('clavicle_r', 1.), ('neck_01', .7), ('head', .30)): p.turn([b], more([0, 0, 1], -.07 * sway * lean * w + tilt * w * (b != 'head')) @ more([1, 0, 0], stoop * w))
        p.turn(['neck_01'], more([0, 1, 0], face * .5)); p.turn(['head'], more([0, 1, 0], face)); [p.turn([b + q for b in ('upperarm_', 'lowerarm_', 'hand_')], more([1, 0, 0], stoop * .35)) for q in 'lr']; p.link(); room = []
        for q in 'lr': d = p.P[:, ID['thigh_' + q]] - feet[q]; long = .992 * (np.linalg.norm(J[ID['calf_' + q]] - J[ID['thigh_' + q]]) + np.linalg.norm(J[ID['foot_' + q]] - J[ID['calf_' + q]])); room.append(np.sqrt(long ** 2 - d[:, 0] ** 2 - d[:, 2] ** 2) - d[:, 1])
        p.P[:, 0, 1] += min(0, np.min(room)) * .8; p.link()
        for q, sg in (('l', 1), ('r', -1)): p.limb('thigh_' + q, 'calf_' + q, 'foot_' + q, feet[q], np.tile([sg * (.10 + toe), 0., 1.], (n, 1))); p.turn(['foot_' + q, 'ball_' + q], spin([0, 1, 0], sg * toe))
        p.link(); s.put(p, hands, k); p.link(); p.ground(); p.P[..., 1] += .006; v, _ = p.speed(T); return p, p.out([s.torch(p)] if torch else getattr(s, load)(p) if load else ())[::2], T, v      # через кадр: между кадрами страница переходит сама

    def fakel(s, body, v=1.15, share=.45):
        p, T = s.pack(body, v, share, .10, .04, .04); return p, p.out([s.torch(p)]), T, v
    def torch(s, p):
        """факел в правой руке, поднят перед плечом"""
        k = p.b.H / 1.72; n = p.n; J = p.b.j; h = p.at('spine_03', J[ID['upperarm_r']] + np.array([-.075, .045, .335]) * k); h = h.mean(0) + (h - h.mean(0)) * .7; t = np.arange(n) / n * TAU
        axis = unit(np.stack([-.10 + .025 * np.sin(t), 1 + 0 * t, .20 + .035 * np.sin(2 * t + .5)], -1)); al = unit(np.array([.12, .22, 1.])); pa = np.array([1., 0., -.05]); p.limb('upperarm_r', 'lowerarm_r', 'hand_r', h - al * .065 * k - unit(pa) * .022 * k, np.tile([-.55, -1., -.15], (n, 1))); p.hand('r', al, pa); p.link(); return frame(np.cross(axis, [0, 0, 1.]), axis) * k, h

    def meshok(s, body, v=.95, share=.5):
        """мешок за правым плечом: спина согнута, правая рука держит завязанную горловину"""
        p, T = s.pack(body, v, share, .10, .24, -.20); k = body.H / 1.72; n = p.n; J = body.j; i = ID['spine_03']; m = ortho(p.R[:, i].mean(0)); lie = np.array([blend(m, r, .6) for r in p.R[:, i]]); g = p.at('spine_03', J[ID['upperarm_r']] + np.array([.035, .055, .105]) * k)
        al = np.einsum('nij,j->ni', lie, [.10, 1., -.35]); pa = np.einsum('nij,j->ni', lie, [.15, -.25, -1.]); p.limb('upperarm_r', 'lowerarm_r', 'hand_r', g - unit(al) * .065 * k - unit(pa) * .022 * k, np.einsum('nij,j->ni', lie, [-.55, -1., .25])); p.hand('r', al, pa); p.link(); return p, p.out([(lie * k, g)]), T, v

    # ------------------------------------------------------------ 1800 год: колодец. Ноль под ногами: у копающего это дно ямы
    def trunk(s, p, lean, twist, tilt=0., look=0., nod=0.):
        """корпус: lean наклон вперёд, twist поворот влево, tilt на бок, look и nod голова отдельно"""
        for b, l, t in (('pelvis', .30, .35), ('spine_01', .50, .52), ('spine_02', .75, .75), ('spine_03', 1., 1.), ('clavicle_l', 1., 1.), ('clavicle_r', 1., 1.), ('neck_01', .85, .90), ('head', .70, .75)):
            h = dict(neck_01=.5, head=1.).get(b, 0); p.R[:, ID[b]] = [spin([0, 1, 0], y * t + h * a) @ spin([0, 0, 1], z * l) @ spin([1, 0, 0], x * l + h * c) for x, y, z, a, c in np.broadcast(lean, twist, tilt, look, nod)]
    def legs(s, p, to, toe=.22, heel=None):
        """ступни в точках to = {'l': ..., 'r': ...}, носки врозь на toe"""
        for q, sg in (('l', 1), ('r', -1)):
            p.limb('thigh_' + q, 'calf_' + q, 'foot_' + q, np.broadcast_to(to[q], (p.n, 3)) + 0., np.tile([sg * (toe + .06), 0., 1.], (p.n, 1)))
            for b in ('foot_', 'ball_'): p.R[:, ID[b + q]] = spin([0, 1, 0], sg * toe)
    def kopat(s, body, time=3.3, fps=18):
        """копает лопатой: воткнул, нажал ногой, отвалил на себя, поднял и бросил землю влево за спину. Ком земли лежит на лопате, потом летит сам (prop_b)"""
        n = round(time * fps); p = Pose(body, n); k = body.H / 1.72; J = body.j; u = np.arange(n) / n; X = lambda *t: keys(u, t)
        top = X((0, -.08, 1.28, .26), (.10, -.06, 1.42, .28), (.17, -.05, 1.20, .33), (.27, -.05, 1.07, .33), (.37, -.13, .98, .04), (.47, -.27, .90, .06), (.57, -.26, .99, .14), (.645, -.12, 1.10, .28), (.71, -.04, 1.16, .30), (.86, -.10, 1.24, .30)) * k
        tip = X((0, .02, .06, .56), (.10, .02, .16, .52), (.17, .02, -.10, .50), (.27, .02, -.26, .48), (.37, .00, -.10, .78), (.47, .04, .40, 1.24), (.57, .42, .90, 1.18), (.645, 1.10, 1.52, .72), (.71, 1.16, 1.44, .50), (.86, .56, .52, 1.08)) * k
        a = X((0, .40, 0, 0, -.01), (.10, .24, .02, 0, 0), (.17, .44, 0, 0, -.03), (.27, .60, 0, 0, -.07), (.37, .72, .02, 0, -.12), (.47, .74, .14, 0, -.12), (.57, .46, .40, .02, -.05), (.645, .20, .66, .06, -.01), (.71, .18, .70, .06, -.01), (.86, .32, .32, .02, -.02)); z = unit(tip - top); flip = X((0, 0), (.57, 0), (.65, 1.0), (.71, 1.45), (.86, .4))[:, 0]
        p.P[:, 0] = J[0] + np.stack([.03 * a[:, 1], a[:, 3] - .035, -.02 - .10 * a[:, 0]], -1) * k; s.trunk(p, a[:, 0], a[:, 1], a[:, 2], nod=.10); p.link(); foot = J[ID['foot_r']][1]
        step_ = X((0, -.17, 0, .02), (.09, -.15, .06, .10), (.165, -.075, .215, .37), (.27, -.075, .055, .36), (.33, -.12, .10, .20), (.40, -.18, 0, .0), (.86, -.18, 0, 0)) * k; step_[:, 1] = np.maximum(step_[:, 1], 0) + foot; s.legs(p, dict(l=[.17 * k, foot, .10 * k], r=step_)); p.link()
        ref = np.array([0, .7, .7]); y = unit(ref - z * (z @ ref)[:, None]); K = np.array([np.stack([np.cross(spin(d, r) @ e, d), spin(d, r) @ e, d], -1) for d, e, r in zip(z, y, flip)]); at = lambda m: top + z * np.reshape(m * k, (-1, 1)); s.miss = {}
        s.miss['r'] = p.grab('r', at(np.full(n, .06)), z, [.5, 0., 1.], [1., -.6, 0.], [-1., -.35, -.7]); s.miss['l'] = p.grab('l', at(p.slide('l', top, z, .20, .66) / k), z, [-.6, .2, 1.], [-.7, .7, 0.], [.9, -.8, -.3]); p.link()
        ride = top + z * (SPADE - .15) * k + K[..., 1] * .035 * k; free = .645; t = (u - free) * time; i0 = round(free * n); v0 = (ride[i0] - ride[i0 - 1]) * n / time; fly = ride[i0] + np.outer(t, v0 * .62 + [0, .9, -.3]) - np.outer(t * t, [0, 4.9, 0]); size = step(.29, .36, u) * step(free + .16, free + .10, u); clod = np.where((u < free)[:, None], ride, fly)
        return p, p.out([(K * k, top), (K * np.maximum(size, 1e-3)[:, None, None] * k, clod)]), time, 0.

    def tyanut(s, body, time=13., fps=12, deep=3.2):
        """тянет бадью из колодца: перехватывает верёвку руками, ставит бадью на край сруба, отдыхает, выливает в сторону и опускает снова. Бадья prop_b, верёвка до неё prop_a, хвост верёвки prop_c"""
        n = round(time * fps); p = Pose(body, n); k = body.H / 1.72; J = body.j; T = np.arange(n) / fps; u = T / time; X = lambda *t: keys(u, [(a / time, *b) for a, *b in t]); far, high = WELL; end = 6.2; one = 1.2; far = far * k
        pull = step(0, .35, T) * step(end + .1, end - .25, T); drop = step(9.9, 10.4, T) * step(13., 12.7, T); beat = np.sin(TAU * T / one)
        a = X((0, .54, 0), (5.9, .54, 0), (6.6, .42, -.18), (7.2, .16, -.22), (7.9, -.04, .10), (8.5, -.03, .30), (8.95, .18, -.25), (9.4, .26, -.46), (9.9, .24, -.30), (10.4, .50, 0), (12.8, .54, 0)); lean = a[:, 0] - .07 * pull * np.cos(2 * TAU * T / one); twist = a[:, 1] + .12 * pull * beat
        p.P[:, 0] = J[0] + np.stack([.012 * beat * pull, -.030 - .015 * pull * np.cos(2 * TAU * T / one), -.02 - .12 * lean], -1) * k; s.trunk(p, lean, twist, nod=X((0, .14), (6, .12), (7.2, .05), (7.9, -.12), (8.6, -.10), (9.2, .12), (12.8, .14))[:, 0]); p.link(); foot = J[ID['foot_l']][1]; s.legs(p, dict(l=[.17 * k, foot, .07 * k], r=[-.17 * k, foot, -.10 * k])); p.link()
        # ручка бадьи: в колодце, над срубом, на краю сруба справа, наклонена, обратно
        speed = (deep + 1.10) / end; y = np.where(T < end, -deep + speed * T, 1.10); y = np.where(T > 10.4, 1.10 - (deep + 1.10) * step(10.4, 13., T), y); side = X((0, 0, 0, 0), (6.2, 0, 0, 0), (6.6, -.08, .20, -.04), (7.0, -.34, .20, -.18), (7.3, -.38, .112, -.21), (8.9, -.38, .112, -.21), (9.15, -.50, .18, -.18), (9.45, -.64, .04, -.14), (9.75, -.52, .18, -.18), (10.1, -.16, .20, -.08), (10.4, 0, 0, 0), (12.9, 0, 0, 0)); tip = X((0, 0), (8.95, 0), (9.38, 1.35), (9.60, 1.35), (9.85, 0), (12.9, 0))[:, 0]; B = np.stack([side[:, 0] * k, (y + side[:, 1]) * k, far + side[:, 2] * k], -1); tilt = np.array([spin([0, 0, 1], x + .05 * np.sin(t * 5) * (T_ < end)) for x, t, T_ in zip(tip, T, T)])
        own = {}      # руки: по очереди вверх вместе с верёвкой, вниз ближе к себе
        for q, ph in (('l', 0.), ('r', .5)):
            w = (np.where(T < 9, T, T - time) / one + ph) % 1; on = w < .54; g = np.where(on, w / .54, 1 - step(0, 1, (w - .54) / .46)); h = np.stack([(.03 if q == 'l' else -.03) + 0 * w, .94 + .44 * g, far / k - np.where(on, 0, .10 * np.sin(np.clip((w - .54) / .46, 0, 1) * np.pi)) - .05 * g], -1) * k; own[q] = h
        slide = np.stack([0 * T, 1.02 + .05 * np.sin(TAU * T / .7), 0 * T + far / k], -1) * k; rest = p.at('spine_01', [.205 * k, J[ID['spine_01']][1] - .06 * k, .07 * k]); w = lambda *t: X(*t)[:, 0][:, None]
        kr = w((0, 0), (5.85, 0), (6.2, 1), (9.95, 1), (10.35, 0), (12.8, 0)); kd = w((0, 0), (9.95, 0), (10.4, 1), (12.35, 1), (12.99, 0)); kl = w((0, 0), (6.5, 0), (7.4, 1), (9.4, 1), (10.2, 0), (12.8, 0))
        R = own['r'] * (1 - kd) + (slide - [.02, .10 * k, 0]) * kd; R = R * (1 - kr) + B * kr; L = own['l'] * (1 - kd) + (slide + [.02, .08 * k, 0]) * kd; L = L * (1 - kl) + rest * kl; up = np.tile([0, 1., 0], (n, 1)); bar = unit(up * (1 - kr) + np.einsum('nij,j->ni', tilt, [1., 0, 0]) * kr * 1.001); s.miss = {}
        s.miss['r'] = p.grab('r', R, bar, unit(np.array([.35, 0., 1.]) * (1 - kr) + np.array([0., -.25, 1.]) * kr), unit(np.array([1., 0, -.3]) * (1 - kr) + np.array([0., -1., -.2]) * kr), [-1., -.8, -.2]); s.miss['l'] = p.grab('l', L, unit(up * (1 - kl) + np.array([.3, .5, -.8]) * kl), unit(np.array([-.35, 0., 1.]) * (1 - kl) + np.array([-.15, -.6, .8]) * kl), unit(np.array([-1., 0, -.3]) * (1 - kl) + np.array([-1., .1, 0]) * kl), [1., -.7, -.35]); p.link()
        # верёвка от верхней руки до ручки; когда бадья снаружи, петля висит от ручки в колодец
        upper = np.maximum(np.maximum(own['l'][:, 1], own['r'][:, 1]) * (1 - kd[:, 0]) + 1.12 * k * kd[:, 0], .2); A = np.stack([0 * T, upper, 0 * T + far], -1); out_ = (T > 6.2) & (T < 10.35); A = np.where(out_[:, None], np.stack([0 * T, 0 * T + .55 * k, 0 * T + far], -1), A); d = B - A; l = np.linalg.norm(d, axis=1); Y = d / l[:, None]; Z = unit(np.array([0, 0, 1.]) - Y * Y[:, 2:]); rope = np.stack([np.cross(Y, Z), Y * l[:, None] / 2, Z], -1)
        return p, p.out([(rope, A), (tilt * k, B), (np.eye(3) * k, np.zeros(3))]), time, 0.

    # ------------------------------------------------------------ 1800 год: что несут и держат. Каждая функция ставит руки и отдаёт предмет, стоять или идти при этом решает stoit или shag
    def plecho(s, p):
        """лопата на правом плече, лезвием назад и вверх"""
        k = p.b.H / 1.72; J = p.b.j; S = p.at('spine_03', J[ID['upperarm_r']] + np.array([.055, .100, -.02]) * k); S = S.mean(0) + (S - S.mean(0)) * .8; H = S + np.array([-.015, -.235, .235]) * k; z = unit(S - H); p.grab('r', H, z, [.15, .8, .6], [1., 0, 0], [-.55, -1., -.15]); p.link(); y = unit(np.cross(z, [1., 0, 0])); return [(np.stack([np.cross(y, z), y, z], -1) * k, H - z * .14 * k)]
    def opora(s, p):
        """стоит, опершись на лопату: лезвие в земле, обе руки на верхнем конце"""
        k = p.b.H / 1.72; low = np.array([.03, -.07, .40]) * k; z = unit(low - np.array([0., 1.28, .27]) * k); top = low - z * SPADE * k; at = lambda m: np.tile(top + z * m * k, (p.n, 1)); p.grab('r', at(.05), z, [1., 0, .25], [0, 0, 1.], [-1., -.6, -.3]); p.grab('l', at(.145), z, [-1., 0, .25], [0, 0, 1.], [1., -.6, -.3]); p.link(); y = unit(np.cross(z, [1., 0, 0])); return [(np.tile(np.stack([np.cross(y, z), y, z], -1) * k, (p.n, 1, 1)), at(0))]
    def na_plecho(s, p):
        """ружьё на правом плече: приклад в ладони, штык назад и вверх"""
        [(R, P)] = s.plecho(p); return [(R, P)]
    def k_noge(s, p):
        """стоит, ружьё прикладом на земле у правой ноги, рука на стволе"""
        k = p.b.H / 1.72; z = unit(np.array([.035, 1., .02])); low = np.array([-.255, .004, .13]) * k; h = np.tile(low + z * 1.02 * k, (p.n, 1)); s.miss = dict(r=p.grab('r', h, z, [.35, .15, 1.], [.8, 0, .1], [-1., -.75, -.55])); p.link(); y = unit(np.cross(z, [1., 0, 0])); return [(np.tile(np.stack([np.cross(y, z), y, z], -1) * k, (p.n, 1, 1)), np.tile(low, (p.n, 1)))]
    def nosha(s, p):
        """жердь на правом плече вместе с другими: сама жердь прямая и ровная, её рисует сцена (POLE: вбок и высота)"""
        k = p.b.H / 1.72; h = np.tile([-POLE[0], POLE[1], .20 * k], (p.n, 1)); s.miss = dict(r=p.grab('r', h, [0, 0, 1.], [.35, 1., 0], [1., 0, 0], [-.7, -1., .25])); p.link(); return ()

    def greetsya(s, body, time=12., fps=9, stoop=.12, lift=.05):
        """греется: дышит в ладони, потом хлопает себя по бокам, всё время переступает с ноги на ногу"""
        n = round(time * fps); p = s.still(body, n, time, stoop=stoop, look=.35, sway=0.); u = np.arange(n) / n; k = body.H / 1.72; J = body.j; at = lambda x: J[ID[x]]; fat = getattr(body, 'fat', 0.)
        beat = np.sin(TAU * 10 * u); up = {'l': np.maximum(beat, 0) ** 1.5, 'r': np.maximum(-beat, 0) ** 1.5}; on = keys(u, [(0, .55), (.10, .4), (.22, 1), (.42, .4), (.50, .9), (.72, 1), (.88, .5)])[:, 0]; feet = {q: p.P[:, ID['foot_' + q]] + np.stack([0 * u, up[q] * on, .15 * (up[q] * on) ** 2], -1) * lift * k for q in 'lr'}
        p.P[:, 0] += np.stack([-.030 * beat * on, .010 * np.abs(beat) * on - .012, 0 * u], -1) * k; blow = keys(u, [(0, 0), (.06, 1), (.42, 1), (.50, 0), (.97, 0)])[:, 0]
        for b, w in (('spine_02', .3), ('spine_03', .6), ('clavicle_l', .6), ('clavicle_r', .6), ('neck_01', 1.1), ('head', 1.6)): p.turn([b], np.array([spin([1, 0, 0], a) for a in .11 * blow * w]))
        p.link()
        for q, sg in (('l', 1), ('r', -1)): p.limb('thigh_' + q, 'calf_' + q, 'foot_' + q, feet[q], np.tile([sg * .22, 0., 1.], (n, 1))); [p.R.__setitem__((slice(None), ID[b + q]), [spin([0, 1, 0], sg * .24) @ spin([1, 0, 0], 6 * lift * x) for x in up[q] * on]) for b in ('foot_', 'ball_')]
        p.link(); v = body.v[np.abs(body.v[:, 0]) < .21 * k]; T = p.R[:, ID['spine_03']]; H = p.R[:, ID['head']]; I = lambda R, a: np.einsum('nij,j->ni', R, np.asarray(a, float)); pat = np.maximum(np.sin(TAU * 12 * u), 0) * (1 - blow); rub = np.sin(TAU * 18 * u) * blow; g = blow[:, None]
        for q, sg in (('l', 1), ('r', -1)):
            x, y = -sg * .125 * k, at('neck_01')[1] - (.185 if sg > 0 else .215) * k; z = v[(np.abs(v[:, 0] - x) < .03 * k) & (np.abs(v[:, 1] - y) < .025 * k)][:, 2].max() + (.034 if sg > 0 else .066) * k + fat
            side = p.at('spine_03', [x, y, z]) + I(T, [sg * .30, .02, 1.]) * (pat * .075 * k)[:, None]; mouth = p.at('head', at('head') + np.array([sg * .030, -.005, .160]) * k) + I(H, [0, 1., 0]) * (rub * sg * .012 * k)[:, None]
            al = unit(I(T, [-sg, .16, -.30]) * (1 - g) + I(H, [-sg * .40, 1., -.10]) * g); pa = unit(I(T, [0, 0, -1.]) * (1 - g) + I(H, [-sg * .75, 0, -.65]) * g); mid = np.sin(np.pi * g) * I(T, [sg * .06, -.02, .05]) * k; h = side * (1 - g) + mouth * g + mid; p.limb('upperarm_' + q, 'lowerarm_' + q, 'hand_' + q, h - al * .065 * k - pa * .022 * k, unit(I(T, [sg * .7, -1., .15]))); p.hand(q, al, pa)
        p.link(); return p, p.out(), time, 0.

    def sneg(s, body, time=9., fps=5, slump=False, sink=.045):
        """сел в снег и сжался: колени к груди, руки вокруг них, голова упала. slump: осел, одна нога вытянута, ладони под мышками. Качается еле-еле, дышит. Ноль на снегу под тазом"""
        n = round(time * fps); q = s.still(body, 60, 10.); p = Pose(body, n); p.R[:] = q.R[:1]; J = body.j; k = body.H / 1.72; u = np.arange(n) / n; a = TAU * u; fat = getattr(body, 'fat', 0.); foot = J[ID['foot_l']][1] - sink * k; rock = .035 * np.sin(2 * a) + .012 * np.sin(4 * a + 1); p.P[:, 0] = [0, body.seat - sink * k, 0]
        if slump: s.trunk(p, .40 + .6 * rock, .10, .09, .16 + .04 * np.sin(a), .52 + .5 * rock)
        else: s.trunk(p, .86 + rock, -.05, .02, -.12, .30 + rock)
        p.link()
        for b, sg, x, z, up in (('l', 1, .13 if slump else .10, .74 if slump else .41, 0.), ('r', -1, .10, .43 if slump else .37, 0.)):
            p.limb('thigh_' + b, 'calf_' + b, 'foot_' + b, np.tile([sg * x * k, foot + .004, z * k], (n, 1)), np.tile([sg * (.35 if slump else .18), 1., .15], (n, 1)))
            for c in ('foot_', 'ball_'): p.R[:, ID[c + b]] = spin([0, 1, 0], sg * .25) @ spin([1, 0, 0], -.55 if slump and sg > 0 else 0.)
        p.link(); s.miss = {}
        if slump: s.put(p, 'obnyal', k)
        else:
            mid = sum(p.P[:, ID['calf_' + b]] * .60 + p.P[:, ID['foot_' + b]] * .40 for b in 'lr') / 2
            for b, sg in (('l', 1), ('r', -1)): al = np.array([-sg, -.10 * sg, .02]); pa = np.array([0, .10, -1.]); h = mid + np.array([-sg * .045 * k, sg * .028 * k, (.075 if sg > 0 else .105) * k + fat]); s.miss[b] = p.limb('upperarm_' + b, 'lowerarm_' + b, 'hand_' + b, h - unit(al) * .065 * k - unit(pa) * .022 * k, np.tile([sg * 1., -.5, -.1], (n, 1))); p.hand(b, al, pa)
        p.seat = .015; p.snow = True; p.link(); return p, p.out(), time, 0.
    def hleb(s, body, time=10., fps=6):
        """стоит и держит перед собой каравай на ладонях"""
        p = s.still(body, round(time * fps), time, look=.35, sway=.6, stoop=.05); k = body.H / 1.72; n = p.n; belt = body.j[ID['spine_01']][1]; v = body.v[(np.abs(body.v[:, 0]) < .05 * k) & (np.abs(body.v[:, 1] - belt - .1 * k) < .05 * k)][:, 2].max(); c = p.at('spine_01', [0, belt + .115 * k, v + .175 * k + getattr(body, 'fat', 0.)]); s.miss = {}
        for b, sg in (('l', 1), ('r', -1)): al = np.array([-sg * .45, .10, 1.]); pa = np.array([-sg * .15, 1., -.05]); s.miss[b] = p.limb('upperarm_' + b, 'lowerarm_' + b, 'hand_' + b, c + np.array([sg * .070, -.052, .0]) * k - unit(al) * .055 * k - unit(pa) * .012 * k, np.tile([sg * .75, -1., -.35], (n, 1))); p.hand(b, al, pa)
        p.link(); return p, p.out([(np.tile(np.eye(3) * k, (n, 1, 1)), c)]), time, 0.
    def lezhit(s, body, what):
        """вещь отдельно от человека, стоит на земле в нуле: kiver или hleb. Самого человека страница при этом не рисует"""
        p = s.still(body, 1, 10.); M = p.out([(np.eye(3), np.array([0, .040, 0]))]); eye = body.full[14598:14742]; C = np.abs(body.v[body.w[:, ID['head']] > .9][:, 0]).max() / .087; low = np.array([0, eye[:, 1].mean() + .052 * C, eye[:, 2].max() - .092 * C]); R = spin([1, 0, 0], .10) @ spin([0, 0, 1], .06)
        if what == 'kiver': M[:, AT['hat'], :, :3] = R; M[:, AT['hat'], :, 3] = [0, .012, 0] - R @ low
        return p, M, 1., 0.

    def pokazyvaet(s, body, time=9., fps=8, stoop=0., turn=.75):
        """рассказывает и показывает рукой вперёд и вправо: поднял, подержал, ткнул ещё раз, опустил"""
        n = round(time * fps); p = s.still(body, n, time, stoop=stoop, look=.25); u = np.arange(n) / n; k = body.H / 1.72; g = keys(u, [(0, 0), (.08, 0), (.20, 1), (.36, .97), (.41, .80), (.47, 1), (.66, .98), (.80, 0)])[:, 0]; look = keys(u, [(0, 0), (.04, 0), (.15, 1), (.52, 1), (.60, .1), (.74, .2), (.80, 0)])[:, 0]; Y = lambda a: np.array([spin([0, 1, 0], x) for x in a])
        for b, w in (('spine_02', .12), ('spine_03', .30), ('clavicle_l', .30), ('clavicle_r', .30), ('neck_01', .55), ('head', .95)): p.turn([b], Y(-turn * w * (look if b in ('neck_01', 'head') else g)))
        p.link(); s.reach(p, 'r', g, p.P[:, ID['upperarm_r']] + unit(np.array([-np.sin(turn), .06, np.cos(turn)])) * .50 * k, [-np.sin(turn), .10, np.cos(turn)], [.55, -1., .2], [-.5, -1., -.1]); p.link(); return p, p.out(), time, 0.
    def reach(s, p, q, g, to, along, palm, pole):
        """рука от того, как висит (g 0), до точки to (g 1): идёт дугой, а не напрямик"""
        A = p.P[:, ID['upperarm_' + q]]; i = ID['hand_' + q]; full = lambda x: np.broadcast_to(np.asarray(x, float), (p.n, 3)); g = np.asarray(g)[:, None]; d0 = p.P[:, i] - A; d1 = full(to) - A; l0, l1 = (np.linalg.norm(d, axis=1, keepdims=True) for d in (d0, d1)); G = p.b.hand[q]; W = p.R[:, i]; sg = 1 if q == 'l' else -1
        al = unit(np.einsum('nij,j->ni', W, G[:, 0]) * (1 - g) + unit(full(along)) * g); pa = unit(np.einsum('nij,j->ni', W, G[:, 1]) * p.b.palm[q] * (1 - g) + unit(full(palm)) * g); out = np.array([sg * .35, 0, .25]) * (g * (1 - g)); p.limb('upperarm_' + q, 'lowerarm_' + q, 'hand_' + q, A + unit(unit(d0) * (1 - g) + unit(d1) * g + out) * (l0 * (1 - g) + l1 * g), unit(np.array([sg * .35, -.1, -1.]) * (1 - g) + unit(full(pole)) * g)); p.hand(q, al, pa)

    def lepit(s, body, time=4., fps=8):
        """ребёнок сидит на земле и мнёт в руках комок глины. Ноль под тазом"""
        n = round(time * fps); q = s.still(body, 60, 10.); p = Pose(body, n); p.R[:] = q.R[:1]; J = body.j; k = body.H / 1.72; u = np.arange(n) / n; a = TAU * u; p.P[:, 0] = [0, body.seat + .012, 0]; s.trunk(p, .26 + .02 * np.sin(2 * a), .03 * np.sin(a), 0., .10 * np.sin(a + 1), .30 + .04 * np.sin(2 * a + 1)); p.link(); foot = J[ID['foot_l']][1]
        for b, sg in (('l', 1), ('r', -1)):
            p.limb('thigh_' + b, 'calf_' + b, 'foot_' + b, np.tile([sg * .15 * k, foot + .004, (.50 if sg > 0 else .43) * k], (n, 1)), np.tile([sg * .75, 1., .1], (n, 1)))
            for c in ('foot_', 'ball_'): p.R[:, ID[c + b]] = spin([0, 1, 0], sg * .45)
        p.link(); c = np.stack([.012 * np.sin(a), .36 + .012 * np.sin(2 * a), .36 + .010 * np.cos(a)], -1) * k; s.miss = {}
        for b, sg in (('l', 1), ('r', -1)): h = c + np.stack([sg * (.050 + .010 * np.sin(2 * a)), .020 * np.sin(2 * a + (sg > 0) * np.pi), 0 * a], -1) * k; al = np.array([-sg * .35, .15, 1.]); pa = np.array([-sg * 1., -.25, .1]); s.miss[b] = p.limb('upperarm_' + b, 'lowerarm_' + b, 'hand_' + b, h - unit(al) * .055 * k - unit(pa) * .02 * k, np.tile([sg * 1., -.8, -.4], (n, 1))); p.hand(b, al, pa)
        p.seat = .03; p.link(); return p, p.out([(np.array([spin([0, 1, 0], .5 * np.sin(x)) @ spin([1, 0, 0], .4 * np.sin(2 * x)) for x in a]), c), (np.eye(3), np.zeros(3))]), time, 0.

    def udit(s, body, time=14., fps=5, low=.35):
        """стоит с удочкой и почти не шевелится, раз за круг чуть поддёрнет. Поплавок впереди, на low ниже ступней: там должна быть вода"""
        n = round(time * fps); p = s.still(body, n, time, look=.18, sway=.7, stoop=.07); k = body.H / 1.72; u = np.arange(n) / n; lift = .10 * keys(u, [(0, 0), (.50, 0), (.55, 1), (.60, .2), (.68, 0)])[:, 0] + .008 * np.sin(TAU * 3 * u); z = np.stack([0 * u + .02, np.sin(.40 + lift), np.cos(.40 + lift)], -1); z = unit(z); h = p.at('spine_01', p.b.j[ID['spine_01']] + np.array([-.13, .02, .27]) * k); s.miss = {}
        s.miss['r'] = p.grab('r', h, z, [.5, 1., 0], [1., 0, 0], [-1., -.7, -.5]); s.miss['l'] = p.grab('l', h + z * .30 * k, z, [-.6, 1., 0], [-1., 0, 0], [1., -.8, -.2]); p.link(); y = unit(np.array([0, 1., 0]) - z * z[:, 1:2]); mid = h + z * (ROD / 2 - .16) * k; tip = h + z * (ROD - .16) * k; tip[:, 1] -= .10 * k; l = tip[:, 1] + low; far = tip * [1, 0, 1] + [0, -low, .10]; far = far * 0 + far.mean(0); Y = tip - far
        return p, p.out([(np.stack([np.cross(y, z), y, z], -1) * k, mid), (np.stack([np.tile([1., 0, 0], (n, 1)), Y / 2, np.tile([0, 0, 1.], (n, 1))], -1), far)]), time, 0.

    def pahat(s, body, v=.80, share=.5):
        """идёт за сохой: налегает на рогач, соху чуть водит из стороны в сторону. Ноль под пахарем, лошадь впереди ставит сцена"""
        p, T = s.pack(body, v, share, .10, .16, -.22); k = body.H / 1.72; n = p.n; t = np.arange(n) / n * TAU; roll = .035 * np.sin(t + .6); R = np.array([spin([0, 0, 1], x) @ spin([0, 1, 0], y) for x, y in zip(roll, .02 * np.sin(t))]); O = np.stack([.02 * np.sin(t), .008 * np.sin(2 * t), 0 * t + 1.60 * k], -1); s.miss = {}
        for q, sg in (('l', 1), ('r', -1)): h = O + np.einsum('nij,j->ni', R, np.array([sg * .24, .90, -1.18]) * k); s.miss[q] = p.grab(q, h, R[:, :, 0], [0, -.15, 1.], [0, -1., 0], [sg * .9, -.35, -.8])
        p.link(); return p, p.out([(R * k, O)]), T, v

    def pravit(s, body, **kw):
        """кучер на козлах: сидит прямо, вожжи в кулаках перед собой. Сиденье на той же высоте, что у sidit"""
        p, _, T, _ = s.sidit(body, **kw); n = p.n; k = body.H / 1.72; t = np.arange(n) / n * TAU; s.miss = {}
        for q, sg in (('l', 1), ('r', -1)): h = p.at('spine_02', body.j[ID['spine_02']] + np.array([sg * .085, -.07, .36]) * k) + np.stack([0 * t, .012 * np.sin(t + sg), .010 * np.cos(t + sg)], -1); s.miss[q] = p.grab(q, h, [-sg * .25, 1., .25], [-sg * .35, 0, 1.], [-sg * 1., 0, 0], [sg * .8, -1., -.4])
        p.link(); return p, p.out(), T, 0.

    # ------------------------------------------------------------ снять шапку: snimaet один раз, конец совпадает с началом bez_shapki
    def shapka(s, p, take, down, left):
        """take рука дошла до шапки, down шапка из-под головы до пояса, left подошла вторая рука (всё от 0 до 1 по кадрам)"""
        b = p.b; J = b.j; k = b.H / 1.72; H = p.R[:, ID['head']]; hold = J[ID['head']] + np.array(CROWN) * k; F = spin([0, 0, 1], -.75) @ spin([1, 0, 0], 1.75); start = p.at('head', hold); end = p.at('spine_01', J[ID['spine_01']] + np.array([-.085, -.01, .285]) * k); d = np.asarray(down)[:, None]; R = np.array([blend(h, F, x) for h, x in zip(H, np.asarray(down))]); G = start * (1 - d) + end * d + np.array([-.10, .10, .26]) * k * (d * (1 - d) * 3)
        p.hat = (R, G - np.einsum('nij,j->ni', R, hold)); on = lambda x: np.einsum('nij,j->ni', R, np.asarray(x, float)); al, pa = on(unit(np.array([.25, .55, -.75]))), on(unit(np.array([.1, -.75, -.6]))); s.reach(p, 'r', take, G - al * .065 * k - pa * .030 * k, al, pa, [-1., -.55, -.25]); side = G + on(np.array([.17, -.10, -.09]) * k); al, pa = unit(np.array([-.55, .1, .85])), unit(np.array([-.8, .3, -.4])); s.reach(p, 'l', left, side - al * .06 * k - pa * .035 * k, al, pa, [1., -.7, -.4]); p.link()
    def bow(s, p, g):
        for b, w in (('spine_03', .05), ('clavicle_l', .05), ('clavicle_r', .05), ('neck_01', .16), ('head', .34)): p.turn([b], np.array([spin([1, 0, 0], w * x) for x in g]))
        p.link()
    def bez_shapki(s, body, time=10., fps=6): p = s.still(body, round(time * fps), time, look=.12); one = np.ones(p.n); s.bow(p, one); s.shapka(p, one, one, one); return p, p.out(), time, 0.
    def snimaet(s, body, time=2.4, fps=15):
        n = round(time * fps); q = s.still(body, 60, 10., look=.12); p = Pose(body, n); p.R[:] = q.R[:1]; p.P[:] = q.P[:1]; u = np.arange(n) / (n - 1); s.bow(p, step(.45, 1., u)); s.shapka(p, step(0, .46, u), step(.50, 1., u), step(.58, 1., u)); return p, p.out(), time, 0.

    # ------------------------------------------------------------ застывшие позы для «ожившей картины»: один кадр, у каждой свой жест
    def pozy(s, body, kak): return s.poza(body, **POZY[kak])
    def poza(s, body, feet=((.10, .03, .2), (-.10, -.03, -.25)), hip=(0, 0, 0), yaw=0., bend=(0, 0, 0), head=(0, 0, 0), l=None, r=None, torch=None):
        """feet: левая и правая ступня (вбок, вперёд, разворот, насколько поднята пятка); hip сдвиг таза, yaw его поворот; bend грудь: вперёд, вбок, вокруг; head: вниз, в сторону, набок;
        l, r: куда тянется кисть от плеча, куда пальцы, куда ладонь, куда локоть (иначе рука висит); torch: куда смотрит палка факела. Мерки для роста 1,72"""
        q = s.still(body, 60, 10.); p = Pose(body, 1); p.R[:] = q.R[:1]; J = body.j; k = body.H / 1.72; at = lambda x: J[ID[x]]; Y = lambda a: spin([0, 1, 0], a); turn = lambda w: Y(yaw + bend[2] * w) @ spin([0, 0, 1], bend[1] * w) @ spin([1, 0, 0], bend[0] * w)
        p.R[:, 0] = turn(.12); [p.R.__setitem__((slice(None), ID[b]), turn(w)) for b, w in (('spine_01', .4), ('spine_02', .75), ('spine_03', 1.), ('clavicle_l', 1.), ('clavicle_r', 1.))]; H = Y(head[1]) @ spin([0, 0, 1], head[2]) @ spin([1, 0, 0], head[0]); p.R[:, ID['head']] = H; p.R[:, ID['neck_01']] = blend(turn(1.), H, .5); to = {}; room = []
        for a, sg, f in (('l', 1, feet[0]), ('r', -1, feet[1])): up = f[3] if len(f) > 3 else 0.; F = Y(f[2]) @ spin([1, 0, 0], up); d = at('foot_' + a) - at('ball_' + a); ball = np.array([f[0] * k, at('ball_' + a)[1] + .004, f[1] * k]) - Y(f[2]) @ (d * [1, 0, 1]); to[a] = (ball + F @ d, F, Y(f[2]))
        p.P[:, 0] = J[0] + np.array(hip) * k * [1, 0, 1]; p.link()
        for a in 'lr': d = p.P[0, ID['thigh_' + a]] - to[a][0]; long = .992 * (np.linalg.norm(at('calf_' + a) - at('thigh_' + a)) + np.linalg.norm(at('foot_' + a) - at('calf_' + a))); room.append(np.sqrt(long ** 2 - d[0] ** 2 - d[2] ** 2) - d[1])
        p.P[:, 0, 1] += min(room) + hip[1] * k; arms = {}
        for a in 'lr':
            for b in ('upperarm_', 'lowerarm_', 'hand_'): p.R[:, ID[b + a]] = turn(.8) @ p.R[0, ID[b + a]]
        p.link()
        for a, sg in (('l', 1), ('r', -1)): p.limb('thigh_' + a, 'calf_' + a, 'foot_' + a, to[a][0][None], (Y(feet[0 if sg > 0 else 1][2] * .8) @ [sg * .05, 0, 1.])[None]); p.R[:, ID['foot_' + a]] = to[a][1]; p.R[:, ID['ball_' + a]] = to[a][2]
        p.link()
        for a, g in (('l', l), ('r', r)):
            if g is None: continue
            t, al, pa, pole = (np.array(x, float) for x in g); h = p.P[:, ID['upperarm_' + a]] + t * k; arms[a] = h; p.limb('upperarm_' + a, 'lowerarm_' + a, 'hand_' + a, h - unit(al) * .065 * k - unit(pa) * .022 * k, pole[None]); p.hand(a, al, pa)
        p.link(); props = []
        if torch is not None: ax = unit(np.array(torch, float))[None]; f = frame(np.cross(ax, [0, 0, 1.]), ax); i = ID['hand_r']; hand = p.P[:, i] + unit(np.array(r[1], float)) * .065 * k + unit(np.array(r[2], float)) * .022 * k; props = [(f * k, hand)]
        return p, p.out(props), 1., 0.
# позы: имя и как встать. Кому какая, записано в sobrat.py
POZY = dict(
    fakel_vverh=dict(feet=((.12, .26, .15), (-.11, -.20, -.55, .35)), hip=(.03, 0, .06), yaw=-.10, bend=(-.10, -.10, .15), head=(-.18, .10, 0), r=((-.10, .43, .20), (.10, .30, 1), (1, 0, -.05), (-.8, .1, -.5)), torch=(-.16, 1, .28), l=((.17, -.40, .14), (.05, -.6, .8), (-1, -.2, 0), (.5, -.2, -1))),
    fakel_vpered=dict(feet=((.13, .40, .10), (-.13, -.34, -.75)), hip=(.02, -.07, .10), yaw=-.25, bend=(.38, 0, .20), head=(.02, .05, 0), r=((.04, -.06, .49), (.05, -.12, 1), (1, .1, 0), (-.5, -1, -.2)), torch=(-.02, .62, 1), l=((.30, -.26, -.20), (.35, -.7, -.35), (-.3, 0, -1), (.6, .2, -1))),
    kulak=dict(feet=((.12, .28, .15), (-.12, -.16, -.6)), hip=(.02, -.02, .07), yaw=-.12, bend=(.16, .06, .16), head=(-.06, .05, .04), r=((-.15, .40, .17), (.10, 1, .22), (.35, -.2, 1), (-1, -.3, -.2)), l=((.16, -.36, .22), (0, -.3, 1), (-1, 0, 0), (.6, -.3, -1))),
    zovet=dict(feet=((.12, .24, .0), (-.12, -.20, -.7)), hip=(.02, 0, .03), yaw=-.35, bend=(.02, .04, -.45), head=(-.04, -1.25, 0), l=((.18, .10, .49), (.2, .15, 1), (-.4, -1, .1), (.6, -1, 0)), r=((-.36, .02, -.10), (-.55, .75, .1), (.2, .1, 1), (-.5, -1, -.4))),
    krichit=dict(feet=((.13, .16, .25), (-.13, -.10, -.4)), hip=(0, -.01, .02), bend=(-.10, 0, .05), head=(-.24, .06, 0), l=((-.125, .085, .235), (-.22, .85, .30), (-1, 0, -.35), (.9, -.7, .1)), r=((.125, .085, .235), (.22, .85, .30), (1, 0, -.35), (-.9, -.7, .1))),
    zaslon=dict(feet=((.10, -.10, .35), (-.11, .10, -.15)), hip=(.02, -.03, -.05), yaw=.15, bend=(-.10, .06, .22), head=(.10, .30, .08), r=((.10, .245, .27), (1, .28, -.12), (.1, .1, 1), (-1, -.15, .3)), l=((-.10, -.13, .20), (-1, .35, .05), (0, .1, -1), (.8, -1, .1))),
    ahnula=dict(feet=((.09, .02, .2), (-.09, -.04, -.2)), hip=(0, -.01, -.02), bend=(.07, 0, 0), head=(.06, -.08, .07), l=((-.095, .125, .175), (-.35, 1, .12), (-.6, .05, -1), (.55, -1, .15)), r=((.105, .115, .185), (.35, 1, .12), (.6, .05, -1), (-.55, -1, .15))),
    krestitsya=dict(feet=((.10, .02, .2), (-.10, -.02, -.25)), hip=(0, -.02, 0), bend=(.20, 0, .04), head=(.24, .06, 0), r=((.150, .19, .205), (.45, 1, -.25), (.2, .2, -1), (-.8, -1, .3)), l=((-.05, -.32, .17), (-1, -.15, .1), (0, 0, -1), (.8, -.6, -.2))),
    tyanetsya=dict(feet=((.06, .03, .1, .55), (-.07, -.02, -.12, .45)), hip=(.02, 0, .03), bend=(.06, -.14, .10), head=(-.20, .15, -.10), l=((.10, -.42, .10), (.3, -.7, .6), (-1, -.3, 0), (.6, -.2, -1)), r=((-.12, -.40, .08), (-.4, -.7, .5), (1, -.3, 0), (-.6, -.2, -1))),
    zhmetsya=dict(feet=((.06, .02, -.05), (-.07, -.02, .05)), hip=(0, -.02, -.01), bend=(.16, 0, -.10), head=(-.04, -.30, .05), l=((-.12, -.07, .165), (-.5, 1, .15), (-.4, 0, -1), (.5, -1, -.1)), r=((.13, -.10, .185), (.5, 1, .15), (.4, 0, -1), (-.5, -1, -.1))))

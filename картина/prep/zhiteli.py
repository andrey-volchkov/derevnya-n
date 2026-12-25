"""Жители «Персонажей» как неподвижные сетки: берём тело, ставим его кости в нужный кадр движения, красим той же картинкой и теми же красками."""
import gzip, json, math
import numpy as np
from PIL import Image

LIN = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)


class People:
    def __init__(s, bin_, jpg):
        b = open(bin_, 'rb').read(); b = gzip.decompress(b) if b[:2] == b'\x1f\x8b' else b; n = int(np.frombuffer(b, '<u4', 1)[0]); s.head = json.loads(b[8:8 + n]); s.b, s.base = b, 8 + n; s.info = s.head['lyudi']
        s.pic = np.asarray(Image.open(jpg).convert('RGB'), float) / 255; m = s.arr('dvizh').astype(np.int16).reshape(-1, len(s.info['bones']) * 12).copy()
        if s.info.get('delta'):      # в файле лежит, на сколько кадр отличается от прошлого
            for h in s.info['who'].values():
                for a in h.get('acts', {}).values(): q = slice(a['row'], a['row'] + a['frames']); m[q] = np.cumsum(m[q].astype(np.int64), 0).astype(np.int16)
        s.move = m.reshape(-1, len(s.info['bones']), 3, 4) * s.info['reach'] / 32767

    def arr(s, k): e = s.head[k]; a = np.frombuffer(s.b, '<' + e['t'], e['n'] * e['c'], s.base + e['o']); return a.reshape(-1, e['c']) if e['c'] > 1 else a

    def pose(s, who, act, hold=0., tall=1., mirror=False, thing=None, dress=None):
        """сетка человека: ноги на нуле, лицом в сторону +z браузера. hold: доля движения от 0 до 1. thing: вещь в руках, у неё те же кости. dress: чем переодеть, см. zima.py.
        Возвращает точки, грани, нормали, краску"""
        A = s.info['who'][who]['acts'][act]; mesh = thing or who; H = s.info['who'][mesh]; f = hold % 1 * A['frames']; f0 = int(f) % A['frames']; M = s.move[A['row'] + f0] * (1 - f % 1) + s.move[A['row'] + (f0 + 1) % A['frames']] * (f % 1)
        nm = lambda a, k: a.astype(float) / {'i2': 32767, 'i1': 127, 'u1': 255, 'u2': 65535, 'f4': 1}[k]; g = lambda q: (s.arr(f'{mesh}.{q}'), s.head[f'{mesh}.{q}']); P, e = g('p'); P = nm(P, e['t']) if e['norm'] else P.astype(float); N, e = g('n'); kind = N[:, 3].astype(int).clip(0, 4); N = N.astype(float)[:, :3]; N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-6)
        B = s.arr(f'{mesh}.B').astype(int); W, e = g('w'); W = nm(W, e['t']) if e['norm'] else W.astype(float); Uv, e = g('u'); Uv = nm(Uv, e['t']) if e['norm'] else Uv.astype(float); I = s.arr(f'{mesh}.i')[:H['n'][0] * 3].reshape(-1, 3).astype(int); used = np.unique(I); back = np.zeros(len(P), int); back[used] = np.arange(len(used)); P, N, kind, B, W, Uv, I = P[used], N[used], kind[used], B[used], W[used], Uv[used], back[I]
        h, w = s.pic.shape[:2]; c = LIN(s.pic[np.clip((Uv[:, 1] * h).astype(int), 0, h - 1), np.clip((Uv[:, 0] * w).astype(int), 0, w - 1)]); q = P[:, :3] * s.info['half']
        if dress and not thing: q, c = dress(q, N, kind, c, B[np.arange(len(B)), W.argmax(1)])
        m = (M[B] * W[:, :, None, None]).sum(1); p = np.einsum('nij,nj->ni', m, np.c_[q, np.ones(len(q))]) * tall; n = np.einsum('nij,nj->ni', m[:, :, :3], N); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-6)
        if mirror: p[:, 0] *= -1; n[:, 0] *= -1; I = I[:, ::-1]
        return p, I, n, np.clip(c, 0, 1)

    def point(s, who, act, bone, q, hold=0., tall=1., mirror=False):
        """точка покоя q, привязанная к кости: конец факела, рот"""
        A = s.info['who'][who]['acts'][act]; M = s.move[A['row'] + int(hold % 1 * A['frames'])][s.info['bones'].index(bone)]; p = (M @ [*q, 1.]) * tall; return p * [-1, 1, 1] if mirror else p


def stand(p, n, at, az):
    """из осей браузера (y вверх, лицом к +z) на карту: x восток, y север, z вверх. az: куда смотрит, градусы от севера по часовой"""
    yaw = math.pi - math.radians(az); s, k = math.sin(yaw), math.cos(yaw); f = lambda a: np.c_[a[:, 0] * k + a[:, 2] * s, -(a[:, 2] * k - a[:, 0] * s), a[:, 1]]; return f(p) + np.asarray(at, float), f(n)

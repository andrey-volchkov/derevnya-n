"""Зимняя одежда поверх летних жителей: тулупы ниже колен, валенки, рукавицы, шали, ушанки и воротники. Сами тела и позы из «Персонажей» не меняются."""
import math
import numpy as np
from scena import LIN, sm

LUM = np.array([.30, .59, .11]); lin = lambda h: LIN(h)
FELT = ('#565049', '#4a4540', '#625a50'); MITT = ('#4d3c2e', '#3c332d', '#5d4c3a')


def coat(who, H, top, low, hat, sash, hair, g):
    """чем переодеть: краски тулупа, порт или юбки, шапки или шали, кушака, волос"""
    boots, mitt = lin(FELT[g.integers(3)]), lin(MITT[g.integers(3)]) if g.random() < .6 else None; top, low, hat, sash, hair = map(lin, (top, low, hat, sash, hair)); woman = who in ('baba', 'devochka'); long_ = g.uniform(.24, .31); f = g.uniform(0, 6, 3)
    def dress(q, N, kind, c, bone):
        q = q.copy(); y = q[:, 1] / H; tone = lambda o: np.clip(c[o] @ LUM / max(np.median(c[o] @ LUM), .02), .45, 1.5)[:, None] if o.any() else 1.; sat = (c.max(1) - c.min(1)) / np.maximum(c.max(1), .01); n = N * [1, .35, 1]; n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-6); fat = np.zeros(len(q)); c = c.copy(); leg = np.isin(bone, (11, 12, 13, 19, 20, 21)); hand = np.isin(bone, (8, 9, 16, 17)); body = kind == 1; skirt = kind == 2
        if woman:
            apron = (kind == 0) & ~leg & ~hand; skirt |= apron; edge = y > .36 + .012 * np.sin(q[:, 0] * 23 + f[0]); over = skirt & edge; under = skirt & ~edge; c[under] = low * np.clip(c[under] @ LUM / .33, .6, 1.4)[:, None]; c[over] = top * np.clip(c[over] @ LUM / .36, .65, 1.35)[:, None]; fat[over] = .042; fat[under] = .012
        elif skirt.any(): c[skirt] = low * tone(skirt)
        belt = body & (sat > .45) & (y > .52) & (y < .61); t = tone(body); c[body] = top * t; c[belt] = sash; fat[body] = .034; fat[belt] = .022
        if not woman:      # подол тулупа вытягиваем вниз и чуть расклешаем
            w, h = .565, y[body].min(); o = body & (y < w); k = (w - y[o]) / (w - h); q[o, 1] = (w - k * (w - long_)) * H; fat[o] += .040 * k; q[o] += n[o] * (.012 * np.sin(np.arctan2(q[o, 2], q[o, 0]) * 7 + f[1]) * k)[:, None]
        o = (kind == 0) & leg; c[o] = boots * np.clip(c[o] @ LUM / max(np.median(c[o] @ LUM), .02), .75, 1.25)[:, None]; fat[o] = .010 + .016 * sm(.03, .10, y[o])
        if mitt is not None: o = (kind == 0) & hand; c[o] = mitt * np.clip(c[o] @ LUM / .22, .7, 1.3)[:, None]; fat[o] = .007
        o = kind == 3; c[o] = hat * tone(o) if o.any() else c[o]; fat[o] = .030 if woman else .014
        o = (kind == 4) & (sat < .34); c[o] = hair * np.clip(c[o] @ LUM / .3, .4, 1.4)[:, None] if o.any() else c[o]
        key = np.unique(np.round(q, 4), axis=0, return_inverse=True)[1].ravel(); n1 = np.zeros((key.max() + 1, 3)); np.add.at(n1, key, n); n1 /= np.maximum(np.linalg.norm(n1, axis=1, keepdims=True), 1e-6); o1 = np.zeros(key.max() + 1); np.maximum.at(o1, key, fat); return q + n1[key] * o1[key][:, None], c      # у двойных точек общий сдвиг, швы не расходятся
    return dress


def ring(R, r, at, tilt, k=18, m=9, wob=0., g=None):
    """мохнатый валик: воротник, опушка шапки"""
    a, b = np.meshgrid(np.arange(k) / k * math.tau, np.arange(m) / m * math.tau, indexing='ij'); rr = r * (1 + wob * (g.normal(size=a.shape) if g is not None else 0)); x, z = (R[0] + rr * np.cos(b)) * np.cos(a), (R[1] + rr * np.cos(b)) * np.sin(a); y = rr * np.sin(b); y, z = y * math.cos(tilt) - z * math.sin(tilt), y * math.sin(tilt) + z * math.cos(tilt); i = np.arange(k * m).reshape(k, m); j = np.roll(i, -1, 0); u = np.roll(i, -1, 1); v = np.roll(j, -1, 1)
    return np.stack([x, y, z], -1).reshape(-1, 3) + at, np.stack([i, v, j, i, u, v], -1).reshape(-1, 3)


def dome(R, at, tilt, k=18, m=7, low=-.25):
    a, b = np.meshgrid(np.arange(k) / k * math.tau, np.linspace(low, math.pi / 2, m), indexing='ij'); p = np.stack([R[0] * np.cos(a) * np.cos(b) ** .8, R[1] * np.sin(b), R[2] * np.sin(a) * np.cos(b) ** .8], -1); y, z = p[..., 1].copy(), p[..., 2].copy(); p[..., 1], p[..., 2] = y * math.cos(tilt) - z * math.sin(tilt), y * math.sin(tilt) + z * math.cos(tilt); i = np.arange(k * m).reshape(k, m)[:, :-1]; j = np.roll(np.arange(k * m).reshape(k, m), -1, 0)[:, :-1]
    return p.reshape(-1, 3) + at, np.stack([i, j + 1, j, i, i + 1, j + 1], -1).reshape(-1, 3)


def extras(P, who, act, hold, tall, mirror, hat, collar, g, bare=False):
    """то, чего нет у летних жителей: воротник у всех, ушанка у старика и мальчика, платок у девочки. Точки в осях браузера"""
    J = dict(zip(P.info['bones'], np.array(P.info['who'][who]['joints']))); H = P.info['who'][who]['H']; k = H / 1.72 if who not in ('malchik', 'devochka') else H / 1.42; A = P.info['who'][who]['acts'][act]; F = P.move[A['row'] + int(hold % 1 * A['frames'])]; out = []
    def add(name, p, i, bone, c):
        M = F[P.info['bones'].index(bone)]; q = (p @ M[:, :3].T + M[:, 3]) * tall; q = q * [-1, 1, 1] if mirror else q; i = i[:, ::-1] if mirror else i; out.append((name, q, i, np.broadcast_to(lin(c), q.shape) * g.uniform(.85, 1.15, (len(q), 1))))
    n = J['neck_01']; add('ворот', *ring((.098 * k, .090 * k), .040 * k, n + [0, .015 * k, .012 * k], .22, wob=.10, g=g), 'spine_03', collar)
    h = J['head'] + [0, .118 * k, .012 * k]
    if who in ('starik', 'malchik') and not bare: add('шапка', *dome((.106 * k, .135 * k, .122 * k), h, -.12), 'head', hat); add('опушка', *ring((.100 * k, .116 * k), .032 * k, h + [0, -.008 * k, 0], -.12, wob=.12, g=g), 'head', collar)
    if who == 'devochka': add('платок', *dome((.118 * k, .140 * k, .118 * k), h - [0, 0, .026 * k], .55, low=-.75), 'head', hat); add('платок', *ring((.092 * k, .088 * k), .048 * k, n + [0, .045 * k, .010 * k], .15, wob=.05, g=g), 'neck_01', hat)
    return out

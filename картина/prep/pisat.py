"""Запись: мазки двумя таблицами по порядку от дальних к ближним, кисть картинкой."""
import json, os
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter1d as b1, gaussian_filter as b2

TOP = 2.2      # самый яркий цвет, который помещается в файл


def brush(fn, n=8, w=256, h=64):
    """восемь отпечатков кисти столбиком: красный сколько краски легло, зелёный её толщина. Щетина оставляет бороздки, конец мазка рваный"""
    g = np.random.default_rng(3); out = np.zeros((n * h, w, 3)); x = np.linspace(0, 1, w)[None]; y = np.linspace(-1, 1, h)[:, None]
    for i in range(n):
        hair = b1(g.normal(size=h), 1.1, mode='nearest'); hair = hair / np.abs(hair).max(); long_ = b2(g.normal(size=(h, w)), (1.0, 26)); long_ /= np.abs(long_).max(); start = .05 + .035 * b1(g.normal(size=h), 2) * 3; end = .90 + .10 * b1(g.normal(size=h), 1.4) * 2.2 - .05 * y[:, 0] ** 2
        edge = 1 - np.abs(y + .10 * np.sin(x * 5 + i) * (1 if i % 2 else -1)) / (.80 + .08 * long_); a = np.clip(edge * 5.5, 0, 1) * np.clip((x - start[:, None]) / .035, 0, 1) * np.clip((end[:, None] - x) / .05, 0, 1); dry = np.clip((x - .55) / .45, 0, 1); a = a * np.clip(1.25 - dry * (1.1 - 1.3 * (hair[:, None] * .5 + .5)) - .25 * (long_ < -.35), 0, 1)
        t = .5 + .30 * hair[:, None] + .24 * long_ + .20 * np.exp(-((np.abs(y) - .66) / .14) ** 2) + .16 * np.exp(-((x - end[:, None] + .05) / .04) ** 2); out[i * h:(i + 1) * h, :, 0] = b2(a, .6); out[i * h:(i + 1) * h, :, 1] = np.clip(t, 0, 1)
    Image.fromarray((out * 255).astype(np.uint8)).save(fn, optimize=True)


def write(out, m, E, fire, extra, cam, S, rng):
    os.makedirs(out, exist_ok=True); n = len(m['z']); far = m['k'] < 0; key = np.log(m['z']) + m['back'] + np.array([.055, .02, .0, -.008])[m['layer']] + np.where(far, 5 + (3 - m['layer']), 0); o = np.argsort(-key, kind='stable'); m = {k: v[o] for k, v in m.items()}
    hue = rng.normal(size=(n, 1)) * np.array([.085, .0, -.085]) + rng.normal(size=(n, 1)) * .085; soft = np.where(m['layer'] == 3, .55, 1.)[:, None]; base = m['base'] * np.exp(hue * soft * 1.25); warm = m['warm'] * np.exp((rng.normal(size=(n, 1)) * np.array([-.02, .10, .16]) + rng.normal(size=(n, 1)) * .07) * soft); enc = lambda c: np.clip(np.round(np.sqrt(np.clip(c / TOP, 0, 1)) * 255), 0, 255).astype(np.uint8)
    side = 1024; rows = -(-n // side); A = np.zeros((rows * side, 4), np.float32); A[:n, :3] = m['p'] - E.at; A[:n, 3] = m['a']; B = np.zeros((rows * side, 4), np.uint8); B[:n, :3] = enc(base); B[:n, 3] = rng.integers(0, 8, n) + 8 * m['layer'].astype(int) + 32 * (rng.random(n) < .5); C = np.zeros((rows * side, 4), np.uint8); C[:n, :3] = enc(warm); C[:n, 3] = m['who']; G = np.zeros((rows * side, 2), np.float32); G[:n, 0] = m['L'] / 2; G[:n, 1] = m['W'] / 2
    head = dict(n=n, side=side, rows=rows, top=TOP, eye=E.at.tolist(), f=E.f.tolist(), r=E.r.tolist(), u=E.u.tolist(), fov=float(np.degrees(np.arctan(E.k)) * 2), wide=E.w / E.h, fire=[[*map(float, np.asarray(f) - E.at), float(w)] for f, w in fire], cam=cam, **extra); h = json.dumps(head, ensure_ascii=False).encode(); h += b' ' * (-(len(h) + 8) % 8)
    raw = np.array([len(h), 0], '<u4').tobytes() + h + A.tobytes() + G.astype(np.float16).tobytes() + B.tobytes() + C.tobytes(); open(os.path.join(out, 'kartina.bin'), 'wb').write(raw); brush(os.path.join(out, 'kist.png')); print('kartina.bin', round(len(raw) / 1e6, 2), 'МБ, мазков', n)

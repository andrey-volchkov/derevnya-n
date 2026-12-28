# Звук перехода 1886 → 1898, заколоченная изба: вечерний ветер и пустой дом, доски срываются, за окном поле в жатву. Собирает его sobrat.py, как и всё остальное.
# Секунды внутри записей сняты с деревня/src/izba.js: izba зовут на 0,5, doska на 20,55, zhatva на 23.
import numpy as np
import sdelat as S
from lib import SR, band, fade, gate, noise, pitch, put, read, slow
from sobrat import AD, BL, esc, one, shodka, stereo, stuki
from god1861 import doska, swell
from god1873 import two
from stranicy import add, far, flat, lay, room, side, skrip, tail, yard


def pusto(x, wet=0.5): return room(x, tail(0.5, 140, 2200, ((0.013, 0.35), (0.027, 0.3), (0.044, 0.2)), 0.4), wet)      # пустая бревенчатая комната


def skripy():
    """Сухое дерево в пустом доме: три разных скрипа, все настоящие."""
    A = lambda k, a, d, q: one(fade(gate(band(pitch(esc(k, a, d), q), 220, 3800), 24), 0.03, 0.2)); return [A('2-91912-A', 2.15, 1.35, 0.82), A('4-128659-A', 0.9, 1.7, 0.85), A('2-91912-A', 0.0, 0.9, 0.75)]


def dom(dur=20.0):
    """Ветер у пустого дома, отставшая доска постукивает о стену. С 9-й секунды мы внутри: ветер остался за стеной, посвистывает в щелях, изредка скрипнет половица или матица. Музыка идёт поверх, поэтому всё тихо."""
    n = int(dur * SR); w = band(flat(two(S.wind(dur))), 180); out = w * swell(n, (0, 0.6), (2.2, 1), (3.9, 1), (6, 0.55), (8.3, 0.5), (9.9, 0), (dur, 0)) * 0.05 + (band(w, 260, 1800, 1) + band(w, 1800, 6000) * 0.5) * swell(n, (0, 0), (8.2, 0), (10.2, 0.6), (18.0, 0.5), (dur, 0.2)) * 0.032
    for f, p, h in ((610, -0.4, 0.31), (790, 0.35, 0.23)): out += side(flat(band(noise(n, 0.2), f * 0.93, f * 1.07, 2)) * slow(n, h) ** 2.5, p) * swell(n, (0, 0.2), (8.5, 0.3), (10.5, 0.8), (17.5, 0.8), (dur, 0.1)) * 0.014
    K = [one(band(pitch(k, 0.8), 260, 3200)) for k in stuki()]
    for i, (t, g) in enumerate(((1.7, 0.10), (1.93, 0.05), (5.1, 0.09), (5.36, 0.04))): add(out, yard(side(K[i % len(K)], 0.35), 0.15), t, g)
    for (t, g, p), c in zip(((11.7, 0.13, -0.5), (14.4, 0.09, 0.55), (17.3, 0.10, 0.1)), skripy()): add(out, pusto(side(c, p), 0.3), t, g)
    return fade(out, 0.8, 1.2)


def gvozd(q=1.0):
    """Ржавый гвоздь выходит из сухой доски: дерево трещит, железо коротко взвизгивает."""
    x = one(fade(band(pitch(esc('4-128659-A', 0.0, 0.46), 1.15 * q), 300, 9000), 0.004, 0.08)); y = one(fade(band(pitch(skrip(1.0)[1], 1.7 * q)[: int(0.3 * SR)], 900, 8000), 0.03, 0.08)); out = np.zeros(int(0.7 * SR)); put(out, x, 0, 1); put(out, y, 0.06, 0.45); put(out, one(fade(band(doska(5)[: int(0.2 * SR)], 400, 7000), 0.001, 0.08)), 0.33, 0.5); return one(out)


def v_travu(q=1.0):
    """Доска плашмя легла в высокую траву: удар мягкий, больше слышно, как примялась трава."""
    m = int(0.7 * SR); u = np.arange(m) / SR; grass = band(noise(m, 0.3), 700, 6000) * np.exp(-u * 6) * np.minimum(1, u / 0.02) * slow(m, 14, 0.35, 1); k = one(band(pitch(stuki()[1], 0.62 * q), 170, 1500)); out = one(grass) * 0.7; put(out, k, 0.005, 0.55); return one(out)


def sryv(dur=2.4):
    """0,15: первый гвоздь. 0,57: второй. Доски качнулись, сорвались и легли в траву на 1,25 и 1,67."""
    out = lay(dur)
    for t, p, g, q in ((0.13, -0.2, 1, 1.0), (0.55, 0.25, 0.7, 1.14)): add(out, pusto(side(gvozd(q), p), 0.2), t, 0.8 * g); add(out, yard(side(v_travu(q), p), 0.1), t + 1.11, 0.5 * g)
    return fade(out, 0.004, 0.35)


def zhnut(dur=9.0):
    """Поле распахивается за две секунды: кузнечики, ветер по ржи, серпы, вдали перекликаются люди. Песни нет: в это время играет музыка зрителя, и в поле пели бы поперёк неё."""
    n = int(dur * SR); up = swell(n, (0, 0.1), (2.2, 1), (6.5, 0.9), (dur, 0.35)); k = stereo(BL + 'summer-night.ogg', 11, dur + 0.2, 900)[:n]; rozh = band(two(S.leaves(dur))[:n], 900, 6500) * slow(n, 0.4, 0.4, 1)[:, None]
    out = flat(k) * up * 0.05 + flat(rozh) * up * 0.03; add(out, far(side(flat(band(shodka(dur - 1), 260, 2600)), (0.5, 0.25)), 2300, 0.7)[: n - SR] * swell(n - SR, (0, 0), (2.5, 1), (dur - 1, 0.6)), 1.0, 0.022)
    F = [one(band(read(AD + f'resource/foraging/leaves_{i:02d}.ogg'), 900, 8000)) for i in (1, 2, 4)]
    for i, t in enumerate((1.3, 2.35, 3.3, 4.4, 5.35, 6.4)): m = int(0.38 * SR); add(out, yard(side(fade(F[i % 3][int(0.1 * SR): int(0.1 * SR) + m], 0.09, 0.2), -0.4 + 0.12 * i), 0.1), t, 0.045 * (1 - 0.08 * i))
    return fade(out, 0.3, 2.2)


MAKE = {'izba': (dom, -30, 88), 'doska': (sryv, -21, 88), 'zhatva': (zhnut, -26, 96)}

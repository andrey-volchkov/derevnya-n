# Звук начала 1800 года и живых страниц после ответов: ровные фоны и реплики к ним. Собирает его sobrat.py, как и всё остальное.
import glob
import numpy as np
import golos as G
import sdelat as S
from lib import SR, band, bed, clean, fade, gate, level, loud, modes, noise, pitch, put, read, rng, slow
from scipy.signal import fftconvolve
from sobrat import AD, BL, IA, creaks, dver, esc, govor, hoe, idut, kashel, one, shodka, sneg, solovey, stereo, stuki, voice, zima

EAR = int(0.00035 * SR)  # звук сбоку приходит в дальнее ухо чуть позже


# ---------------------------------------------------------------- место: сторона, даль, стекло, шахта
def side(x, p):
    """Поставить звук сбоку: -1 слева, 1 справа. p может меняться по ходу."""
    n = len(x); p = np.interp(np.linspace(0, 1, n), np.linspace(0, 1, np.size(p)), np.atleast_1d(p)); a = (p + 1) * np.pi / 4; late = np.roll(x, EAR); late[:EAR] = 0
    return np.stack([x * np.minimum(1, 1 - p) * 0.5 + late * np.maximum(0, p) * 0.5 + x * 0.5, x * np.minimum(1, 1 + p) * 0.5 + late * np.maximum(0, -p) * 0.5 + x * 0.5], 1) * np.stack([np.cos(a), np.sin(a)], 1) * 1.41


def tail(sec, lo, hi, hits=(), dense=1.0):
    """Отзвук места: отдельные отклики hits (секунда, сила) и рассеянный хвост, свой для каждого уха."""
    n = int(sec * SR); t = np.arange(n) / SR; out = []
    for k in range(2):
        h = band(noise(n, 0.4), lo, hi) * np.exp(-t * 6.9 / sec) * np.minimum(1, t / 0.012); h = h / np.sqrt((h ** 2).sum()) * dense
        for d, g in hits: h[min(n - 1, int((d * (1 + 0.04 * k)) * SR))] += g
        out.append(h)
    return out


def room(x, H, wet):
    x = x if x.ndim == 2 else np.stack([x, x], 1); return x + np.stack([fftconvolve(x[:, k], H[k])[: len(x)] for k in (0, 1)], 1) * wet


# под открытым небом хвоста почти нет: с ним каждый шаг звучит выстрелом
def yard(x, wet=0.25): return room(x, tail(0.4, 300, 3500, ((0.031, 0.3), (0.058, 0.2), (0.11, 0.1)), 0.1), wet)
def slope(x, wet=0.5): return room(x, tail(1.1, 250, 2600, ((0.13, 0.45), (0.24, 0.3), (0.42, 0.16)), 0.15), wet)
def far(x, cut=1800, wet=0.8): return room(band(x, 180, cut), tail(1.6, 250, cut, ((0.17, 0.4), (0.31, 0.25), (0.52, 0.15)), 0.7), wet)


def shaft(x, wet=0.9, cut=2600):
    """Глубоко под землёй: узкая труба гудит на своих нотах, верх до нас почти не доходит."""
    x = band(x, 70, cut); y = room(x, tail(0.9, 110, 1500, ((0.018, 0.7), (0.036, 0.6), (0.054, 0.45), (0.072, 0.35), (0.09, 0.25)), 0.5), wet); return y


def glass(x, cut=620):
    """Из-за стекла и бревенчатой стены: остаются низ и середина, рамы чуть гудят."""
    y = band(x, 90, cut, 2); y = y + band(x, 230, 330, 2) * 0.5 + band(x, 1400, 2600, 2) * 0.05; return room(y if y.ndim == 2 else side(y, 0.1), tail(0.35, 120, 700, (), 0.8), 0.45)


def lay(dur): return np.zeros((int(dur * SR), 2))
def add(out, x, t, g=1.0, p=0.0): put(out, x if x.ndim == 2 else side(x, p), t, g)
def even(x, db): return loud(fade(x, 0.02, 0.35), db)
def flat(x): return x / (x.std() + 1e-9)


# ---------------------------------------------------------------- кусочки
def dyh(dur, k=1.03):
    """Тяжёлое дыхание идущего в гору."""
    a = band(esc('1-30709-A'), 320, 7000); b = band(esc('1-30709-B'), 320, 7000); return bed([one(pitch(gate(a, 26), k)), one(pitch(gate(b, 26), k))], dur, 0.5)


def vydoh():
    x = gate(band(esc('5-234335-A'), 160, 5500), 24); i = int(level(x, 120).argmax()); return one(fade(pitch(x[max(0, i - int(0.5 * SR)): i + int(0.9 * SR)], 0.8), 0.15, 0.4))


def plesk(k):
    """Вода качнулась в ведре."""
    x = band(esc(('5-241846-A', '3-164595-A', '3-164592-A')[k % 3]), 220, 5000); i = int(level(x, 40).argmax()); return one(fade(pitch(x[max(0, i - int(0.08 * SR)): i + int(0.5 * SR)], rng.uniform(0.7, 0.85)), 0.05, 0.25))


def kusok(key, k, lo=140, hi=9000, pre=0.05, post=0.28):
    """Один шаг или один хруст из записи, где их много подряд."""
    x = band(esc(key), lo, hi); e = level(x, 30); top = e.max(); I = []
    while e.max() > top * 0.3 and len(I) < 12: i = int(e.argmax()); I.append(i); e[max(0, i - int(0.25 * SR)): i + int(0.25 * SR)] = 0
    I = sorted(i for i in I if pre * SR < i < len(x) - post * SR); i = I[k % len(I)]; return one(fade(x[i - int(pre * SR): i + int(post * SR)], 0.02, 0.12))


def shag(k):
    """Лапоть по утоптанной земле: шорох, крошка под подошвой и совсем немного низа, иначе похоже на сердце."""
    x = band(read(AD + f'resource/gathering/gather_field_{(k % 12) + 1:02d}.ogg'), 250, 6000); i = int(level(x, 25).argmax()); x = one(fade(x[max(0, i - int(0.04 * SR)): i + int(0.2 * SR)], 0.02, 0.12)); y = np.zeros(int(0.34 * SR)); n = int(0.07 * SR); put(y, one(band(noise(n, 0.7), 90, 320) * np.exp(-np.arange(n) / SR * 55)), 0.02, 0.28); put(y, x, 0, 0.5); put(y, band(kusok('4-194981-A', k), 250, 5000), 0, 0.4); return fade(y, 0.03, 0.12)


def skrip(k=0.6): return [one(pitch(c, k)) for c in creaks()]


def stavit():
    """Два ведра на землю: дно, дужка, вода успокаивается."""
    out = lay(3.2)
    for i, (t, p) in enumerate(((0.05, -0.35), (0.55, 0.3))):
        n = int(0.16 * SR); d = band(noise(n, 0.9), 70, 420) * np.exp(-np.arange(n) / SR * 32); add(out, one(d), t, 0.9, p); add(out, one(band(pitch(stuki()[i], 0.55), 90, 1300)), t + 0.01, 0.4, p); add(out, modes([1180, 1910, 2650], [1, 0.5, 0.25], [0.25, 0.18, 0.1], 0.4), t + 0.14, 0.05, p); add(out, plesk(i), t + 0.05, 0.6, p); add(out, plesk(i + 1), t + 0.6, 0.25, p)
    return out


def fonar(k=1.0):
    """Жестяной фонарь качнулся на дужке: короткий скрип туда и обратно, жесть чуть дребезжит."""
    out = np.zeros(int(1.5 * SR))
    for t, a, q, g in ((0.02, 0.6, 1.5, 0.8), (0.75, 2.4, 1.65, 0.55)): put(out, one(fade(band(pitch(esc('4-128659-A', a, 0.8), q * k), 500, 7000), 0.05, 0.15)), t, g); put(out, modes([1730, 2470, 3910], [1, 0.6, 0.4], [0.09, 0.07, 0.05], 0.15), t + 0.12, 0.1 * g)
    return fade(out, 0.02, 0.2)


def zemlya(k, low):
    """Заступ в земле: скребёт и крошит. Без глухого низа, с ним это звучит выстрелом."""
    out = np.zeros(int(1.0 * SR)); put(out, band(pitch(hoe(k), max(0.9, low)), 220), 0, 0.8); put(out, band(kusok('4-117627-A', int(low * 100)), 350, 6500), 0.07, 0.4); put(out, band(kusok('3-94344-A', int(low * 70)), 350, 6500), 0.2, 0.22); return fade(out, 0.004, 0.15)


def kaplya(f=620, g=1.0):
    n = int(0.09 * SR); t = np.arange(n) / SR; return np.sin(2 * np.pi * np.cumsum(f * (1 + 5 * t)) / SR) * np.exp(-t * 45) * g


# ---------------------------------------------------------------- начало, май 1800 года
def f_nachalo(dur=46.0):
    """Перед рассветом посреди улицы: слабый ветер, соловей за огородами, лягушки у пруда, совсем рядом лошадь переступает и вздыхает за плетнём."""
    n = int(dur * SR); w = flat(S.wind(dur)); w = w if w.ndim == 2 else np.stack([w, np.roll(w, 900)], 1); out = w * slow(n, 0.12, 0.45, 1)[:, None] * 0.05; leaf = S.leaves(dur); leaf = leaf if leaf.ndim == 2 else side(leaf, 0.5); add(out, flat(band(leaf, 600)) * slow(n, 0.15, 0.1, 1)[:, None], 0, 0.012)
    for t, a, d, p, g in ((1.5, 20, 12, -0.7, 0.35), (19, 62, 13, -0.65, 0.3), (33.5, 84, 11, -0.75, 0.33)): add(out, far(side(one(solovey(a, d)), p), 5200, 0.6), t, g)
    from sobrat import lyagushki_hor
    add(out, far(side(flat(lyagushki_hor(dur - 0.5)), 0.6), 1500, 0.9), 0, 0.018); add(out, yard(side(voice('3-163727-A', lo=70, hi=900), 0.75)), 13.5, 0.5); add(out, yard(side(voice('5-194899-D', lo=70, hi=700), 0.8)), 38, 0.4)
    H = [one(band(shag(i), 60, 500)) for i in range(6)]; sn = one(vydoh())
    for t, g in ((5.2, 0.35), (5.7, 0.22), (17, 0.3), (28.6, 0.35), (29.4, 0.2), (41, 0.3)): add(out, H[int(t) % 6], t, g * 0.35, -0.45)
    for t in (9.5, 24.5): add(out, band(sn, 100, 1800), t, 0.09, -0.45)
    return out


def n_petuh():
    out = lay(7.5); add(out, far(side(voice('5-233160-A'), -0.6), 2300, 0.7), 0.1, 1); add(out, far(side(voice('3-163288-A', k=0.96), 0.7), 1300, 1.1), 4.0, 0.45); return even(out, -25)


def n_dver():
    """Скрипнула дверь, щеколда, несколько шагов по двору."""
    out = lay(6.5); D = skrip(0.92); add(out, D[0], 0.05, 0.5, 0.35); add(out, D[1], 0.75, 0.35, 0.35); add(out, one(band(pitch(stuki()[0], 0.95), 160, 5000)), 2.05, 0.3, 0.35); t = 2.7
    for i in range(6): add(out, shag(i), t, 0.6 * (1 - i * 0.09), 0.35 - i * 0.12); t += rng.uniform(0.52, 0.6)
    return even(yard(out, 0.35), -25)


def n_zov():
    """Негромкий оклик за плетнём, вполголоса, и ещё раз."""
    a = band(G.skazat(G.DMITRI, 'Вставай!', 1.4, 0.94, 0.12, 0.15), 130, 5200); b = band(G.skazat(G.DMITRI, 'Вставай, пора!', 1.4, 0.94, 0.06, 0.18), 130, 4800); out = lay(6.2); add(out, one(a), 0.05, 0.8, 0.5); add(out, one(b), 2.2, 0.7, 0.5); return even(yard(out, 0.4), -26)


def idet(dur, gap, p, slosh=0.3, breath=0.5, up=0.0):
    """Человек с вёдрами на коромысле: шаг, вода, скрип, дыхание."""
    out = lay(dur); m = int(dur * SR); line = lambda t: np.interp(t / dur, np.linspace(0, 1, len(p)), p); near = lambda t: np.interp(t / dur, [0, 0.55, 1], [0.35, 1, 1]) if up == 0 else 1; t = 0.15; i = 0; K = skrip(0.62)
    while t < dur - 0.5:
        q = line(t); g = near(t); add(out, shag(i), t, 0.55 * g * rng.uniform(0.8, 1.1), q)
        if i % 2: add(out, plesk(int(rng.integers(3))), t + 0.12, slosh * g * rng.uniform(0.5, 1), q + rng.choice([-0.2, 0.2]))
        if i % 2 == 0: add(out, K[(i // 2) % 3], t + 0.05, 0.22 * g * rng.uniform(0.7, 1.1), q)
        t += gap * (1 + rng.normal(0, 0.05)); i += 1
    b = dyh(dur)[:m]; add(out, side(b * np.interp(np.arange(len(b)) / SR / dur, [0, 0.55, 1], [0.3, 1, 1]), p), 0, breath); return out


def n_vedra(dur=18.5):
    """Идёт от пруда в гору, справа налево, всё ближе. Останавливается, ставит вёдра, переводит дух. Вода ещё качнулась, и тихо."""
    out = lay(dur); go = idet(13.4, 0.78, (0.85, 0.5, 0.05, -0.15)); add(out, fade(go, 0.8, 0.25), 0); s = stavit(); add(out, s, 13.6, 0.8); add(out, vydoh(), 14.7, 0.6, -0.15); add(out, vydoh() * 0.6, 16.3, 0.5, -0.15); return even(yard(out, 0.2), -23)


# ---------------------------------------------------------------- колодец посреди деревни, вечер на Петров день
def f_derevnya(dur=44.0):
    """Летний вечер: кузнечики, далёкие голоса у изб, стрижи, корова идёт домой."""
    n = int(dur * SR); g = stereo(BL + 'summer-night.ogg', 2, dur, 1200); m = min(n, len(g)); out = lay(dur); add(out, flat(g[:m]), 0, 0.02); w = flat(S.wind(dur)); w = w if w.ndim == 2 else np.stack([w, w], 1); add(out, w, 0, 0.022); add(out, far(side(flat(shodka(dur - 0.5)), 0.65), 1100, 0.9), 0, 0.012)
    b = stereo(glob.glob(HOMEESC('2-108760-A'))[0], 0, 5, 900); add(out, fade(flat(b), 1, 1.5), 7, 0.010); add(out, fade(flat(b[::-1].copy()), 1, 1.5), 27, 0.008)
    add(out, far(side(voice('4-181955-A', lo=70, under=18), -0.7), 1100, 0.9), 16, 0.35); add(out, far(side(voice('3-144028-A', k=0.9), 0.8), 1300, 1), 33, 0.22); return out


def HOMEESC(k):
    from sobrat import ESC
    return f'{ESC}{k}-*.wav'


def d_zastup():
    """Заступ глубоко внизу: врезался, скребёт, ком падает в бадью. Трижды, с дыханием."""
    out = lay(8.0)
    for i, t in enumerate((0.05, 2.35, 4.6)): add(out, zemlya(('14', '15', '14')[i], 0.95), t, 1, 0.05); add(out, zemlya('17', 1.0), t + 1.05, 0.55, -0.05)
    b = dyh(6.5); add(out, b, 0.6, 0.2); return even(shaft(out, 0.4, 5200), -21)


def d_vorot():
    """Бадью с землёй тянут наверх: верёвка скрипит с каждым перехватом, бадья стукает о край, землю высыпают."""
    out = lay(8.5); K = skrip(0.86); t = 0.05
    for i in range(6): add(out, K[i % 3], t, 0.32 + 0.05 * i, 0.1); add(out, band(dyh(0.9), None, 3000) * 0.9, t + 0.1, 0.22, 0.25); t += 0.88 + rng.normal(0, 0.05)
    deep = shaft(side(pitch(stuki()[1], 0.75), 0), 0.5, 1500); add(out, deep, 1.9, 0.2); add(out, deep, 3.8, 0.3); add(out, one(band(pitch(stuki()[0], 0.85), 140, 4000)), 5.5, 0.6, -0.05)
    n = int(1.5 * SR); e = band(noise(n, 0.5), 350, 4500) * np.exp(-np.arange(n) / SR * 3.2) * np.minimum(1, np.arange(n) / SR / 0.2); add(out, one(e) * (0.4 + 0.6 * slow(n, 14)), 6.1, 0.1, -0.35)
    for i in range(5): add(out, zemlya('14', rng.uniform(0.85, 1)), 6.15 + i * 0.17, 0.1, -0.35)
    return even(yard(out, 0.2), -22)


def d_kamen():
    """Железо по камню: раз, пауза, ещё два. Звенит в трубе."""
    out = lay(5.5)
    for t, g, k in ((0.05, 1, '19'), (1.7, 0.75, '17'), (2.45, 0.9, '19')): add(out, pitch(one(fade(band(read(AD + f'resource/mining/mine_metal_{k}.ogg'), 200, 9000), 0.002, 0.12)), 0.9), t, g, 0.03); add(out, band(zemlya('15', 0.9), None, 3500), t + 0.05, 0.4)
    return even(shaft(out, 0.4, 7000), -21)


def d_voda():
    """Капля. Вторая. Потом вода пошла: заступ ушёл в мокрое, всплеск, и опять капли."""
    out = lay(9.5)
    for t, f in ((0.05, 640), (1.5, 700)): add(out, kaplya(f), t, 0.5, 0.05)
    n = int(4.2 * SR); r = band(esc('3-142349-A', 0, 4.2), 300, 3200); add(out, fade(one(r), 1.2, 1.4) * np.linspace(0.3, 1, len(r)), 2.6, 0.30, -0.1); add(out, zemlya('14', 0.9), 4.3, 0.5); add(out, pitch(one(band(esc('3-164593-A'), 120, 4200)), 0.75), 4.55, 1.0)
    for t, f in ((6.9, 600), (7.7, 660), (8.7, 620)): add(out, kaplya(f), t, 0.22, rng.uniform(-0.2, 0.2))
    return even(shaft(out, 0.6, 4200), -21)


def d_glotok():
    """Запасной конец: первый пробует воду. Зачерпнул, пьёт, выдохнул."""
    out = lay(6.0); add(out, plesk(0), 0.05, 0.6, -0.1); add(out, plesk(1), 0.6, 0.3, -0.1); add(out, one(fade(gate(band(esc('1-87565-A'), 120, 4500), 24), 0.03, 0.2))[: int(3 * SR)], 1.3, 0.5); add(out, vydoh(), 4.3, 0.8); return even(yard(out, 0.2), -24)


# ---------------------------------------------------------------- колодец в овраге, раннее утро, туман
def f_ovrag(dur=44.0):
    """Туман глушит дальнее. Внизу бежит ручей, редкие птицы, капает с веток."""
    n = int(dur * SR); v = stereo(BL + 'boat.ogg', 3, min(dur, 40), 450, 4200); v = np.concatenate([v, v])[:n]; out = lay(dur); w = flat(noise(n, 0.75)); add(out, side(band(w, 380, 1500) * slow(n, 1.6, 0.6, 1), -0.35), 0, 0.007); add(out, flat(v), 0, 0.022)
    for t in np.cumsum(rng.uniform(0.35, 1.5, 48)):
        if t < dur - 0.3: add(out, kaplya(rng.uniform(420, 980)), t, rng.uniform(0.008, 0.03), rng.uniform(-0.9, 0.9))
    th = one(gate(band(esc('2-122616-A'), 1200, 7000), 24))
    for t, p, g in ((3, 0.7, 0.13), (15, 0.75, 0.10), (29, 0.7, 0.12)): add(out, slope(far(side(th, p), 4200, 0.9), 0.6), t, g)
    add(out, far(side(voice('5-194899-D', lo=70, hi=700), 0.5), 600, 1), 22, 0.22); return out


def o_kopayut():
    """Копают мокрую землю вдвоём, чавкает под ногами, один дышит рядом."""
    out = lay(9.0); t = 0.05
    for i in range(6): add(out, zemlya(('14', '15')[i % 2], 0.95 + 0.1 * (i % 2)), t, 0.8, (-0.35, 0.3)[i % 2]); add(out, plesk(i), t + 0.3, 0.3, (-0.35, 0.3)[i % 2]); add(out, zemlya('17', 1.0), t + 0.8, 0.25, (-0.6, 0.55)[i % 2]); t += rng.uniform(1.2, 1.45)
    add(out, dyh(8), 0.3, 0.22, 0.3); return even(slope(out, 0.18), -23)


def o_gora(dur=10.5):
    """В гору с полными вёдрами: дышит тяжело, раз оступился, вода плеснула, коромысло скрипит."""
    out = lay(dur); add(out, fade(idet(dur - 0.3, 0.86, (0.35, 0.1, -0.1), 0.42, 0.55, 1), 0.3, 0.5), 0); add(out, shag(3), 5.5, 0.9, 0.05); add(out, zemlya('11', 0.85), 5.55, 0.35, 0.05); add(out, plesk(0), 5.65, 0.8, -0.2); add(out, plesk(2), 5.8, 0.6, 0.3); return even(slope(out, 0.25), -21)


def o_stavit():
    out = lay(6.5); add(out, stavit(), 0.05, 1); add(out, vydoh(), 1.4, 0.8); add(out, vydoh(), 3.3, 0.45); add(out, band(dyh(2.6), None, 3000), 4.0, 0.12); return even(slope(out, 0.3), -22)


def o_opyat():
    """Запасной конец: постоял, поднял вёдра и пошёл дальше, шаги уходят вверх."""
    out = lay(9.0); add(out, vydoh(), 0.05, 0.7); K = skrip(0.6); add(out, K[0], 1.7, 0.5); add(out, plesk(1), 1.9, 0.4); go = idet(6.3, 0.9, (0, -0.3, -0.6), 0.35, 0.5, 1); u = np.linspace(1, 0.12, len(go))[:, None]; add(out, fade(go * u, 0.2, 1.5), 2.5, 0.9); return even(slope(out, 0.4), -22)


# ---------------------------------------------------------------- декабрь 1812 года: закрыть ворота
def f_vorota(dur=46.0):
    """Метель у ворот: порывы, сухой снег по доскам, где-то хлопает и ноет."""
    n = int(dur * SR); z = flat(zima(dur)); g = slow(n, 0.22, 0.45, 1)[:, None]; out = z * g * 0.09; how = bed([band(esc(k), 160, 1500) for k in ('5-217186-A', '5-217186-B', '5-217186-C')], dur, 1.6); add(out, side(flat(how), -0.5) * g, 0, 0.026)
    dust = np.stack([band(noise(n, 0.2), 3200, 9000) for _ in (0, 1)], 1) * slow(n, 0.9, 0, 1)[:, None] ** 2; add(out, dust / dust.std(), 0, 0.007)
    for t in (9.0, 23.5, 37.0): add(out, skrip(0.5)[int(t) % 3], t, 0.05, 0.6)
    return out


def f_kostry(dur=24.0):
    """Два костра за воротами: треск слева и справа, слышен через щели."""
    out = lay(dur); a = bed([band(esc('5-193473-A'), 200, 6000), band(esc('4-170247-A'), 200, 6000)], dur); b = bed([band(esc('4-170247-B'), 200, 5000), band(esc('5-193473-B'), 200, 5000)], dur); add(out, flat(a), 0, 0.05, -0.55); add(out, flat(b), 0, 0.035, 0.5); return out


def vor(x, wet=0.2): return yard(band(x, 70, 2900), wet)


def v_stuk(n):
    """В ворота. Первый раз колотят несколько рук сразу, второй раз двое, третий раз один, и сил у него уже нет."""
    P = [one(band(pitch(x, 0.62), 60, 2600)) for x in stuki()]; out = lay((5.0, 4.6, 5.2)[n - 1]); boards = skrip(0.55)
    if n == 1:
        for who in range(4):
            t = 0.03 + who * 0.17 + rng.uniform(0, 0.1); p = (-0.4, 0.35, 0.0, -0.15)[who]
            for i in range((6, 5, 7, 4)[who]): add(out, pitch(P[(i + who) % len(P)], rng.uniform(0.85, 1.15)), t, rng.uniform(0.6, 1) * (1 if who != 2 else 0.7), p); t += rng.uniform(0.28, 0.46)
        add(out, boards[0], 1.0, 0.25); add(out, boards[2], 2.3, 0.2)
    elif n == 2:
        for t, p, g in ((0.05, -0.3, 0.8), (0.62, -0.3, 0.65), (1.25, -0.3, 0.6), (1.6, 0.3, 0.5), (2.7, 0.3, 0.45)): add(out, P[int(t * 10) % len(P)], t, g, p)
    else:
        for t, g in ((0.05, 0.5), (1.15, 0.36), (2.75, 0.22)): add(out, pitch(P[0], 0.92), t, g, -0.1)
        n2 = int(1.1 * SR); add(out, one(band(noise(n2, 0.4), 300, 1800) * np.hanning(n2)), 3.3, 0.10, -0.1)  # рука съехала по доске
    return even(vor(out), (-18, -21, -23)[n - 1])


def v_golosa():
    """Голоса за воротами: «Откройте, прошу вас», «Cher ami», и один повторяет «хлеб» по-русски, как умеет."""
    out = lay(10.5); a = G.skazat(G.GILLES, 'Ouvrez… ouvrez, je vous en prie.', 1.45, 0.92, 0, 0.12); b = G.skazat(G.PIERRE, "Cher ami… du pain, pour l'amour de Dieu.", 1.5, 0.9, 0, 0.15); c = G.skazat(G.DENIS, 'Хлиэб, хлиэб, дай хлиэба.', 1.55, 1.04, 0, 0.12)
    add(out, one(a), 0.1, 0.75, -0.35); add(out, one(c), 3.0, 0.95, 0.1); add(out, one(b), 6.6, 0.6, 0.45); add(out, fade(govor(9.5, 3, 0.84, 1200), 0.5, 1.5), 0.3, 0.16, -0.2); add(out, kashel('5-211197-A'), 5.6, 0.6, -0.5); return even(yard(band(out, 90, 2900), 0.2), -23)


def v_ruka():
    """Запасной конец: вместо последнего стука кто-то садится у ворот и тихо кашляет в метели."""
    out = lay(6.5); add(out, skrip(0.55)[1], 0.05, 0.3, -0.1); n = int(1.6 * SR); add(out, one(band(noise(n, 0.5), 200, 1500) * np.hanning(n)), 0.4, 0.35, -0.1); [add(out, pitch(sneg()[i], 0.8), 1.6 + i * 0.35, 0.18, -0.1) for i in range(2)]; add(out, band(kashel('1-63679-A', 0.88), None, 1300), 3.4, 0.8, -0.1); return even(vor(out), -25)


# ---------------------------------------------------------------- пустить в избы: смотрим снаружи, через замёрзшее окно
def f_pustit(dur=46.0):
    """Снаружи у окна: ветер вдоль стены, сухой снег по стеклу, скрип застрехи. Внутри глухо гудит и трещит печь."""
    n = int(dur * SR); z = flat(zima(dur)); out = z * slow(n, 0.16, 0.4, 1)[:, None] * 0.05
    for t in np.cumsum(rng.exponential(0.09, 700)):
        if t < dur - 0.1: m = int(0.006 * SR); add(out, band(rng.normal(size=m + 400), 2500, 9000)[200:200 + m] * np.hanning(m), t, rng.uniform(0.001, 0.006) * (1.5 if np.sin(t * 0.7) > 0 else 0.6), rng.uniform(-0.8, 0.8))
    fire = bed([np.tanh(flat(band(esc(k), 250, 5000)) / 2.5) for k in ('5-193473-A', '4-170247-A', '5-193473-B')], dur); add(out, glass(side(fire, 0.25), 2000), 0, 0.03); hum = band(noise(n, 0.9), 70, 190); add(out, side(flat(hum) * slow(n, 0.5, 0.6, 1), 0.2), 0, 0.012); return out


def p_dver():
    """Дверь в сени, снаружи: скрип, топчутся, отряхивают снег, входят по одному, дверь закрылась, голоса ушли за стену."""
    out = lay(8.5); D = dver(0.72); H = sneg(); add(out, D[0], 0.05, 0.65, 0.5); t = 0.7
    for i in range(9): add(out, pitch(H[i % len(H)], rng.uniform(0.75, 0.95)), t, rng.uniform(0.35, 0.6), 0.55 - 0.03 * i); t += rng.uniform(0.3, 0.55)
    add(out, one(G.skazat(G.GILLES, 'Merci… merci.', 1.4, 0.92, 0, 0.3)), 2.4, 0.38, 0.45); add(out, D[1], 5.0, 0.5, 0.5); add(out, one(band(pitch(stuki()[0], 0.45), 60, 1000)), 5.9, 0.9, 0.5); add(out, glass(fade(govor(2.6, 4, 0.86, 900), 0.3, 1.2)), 5.9, 0.5); return even(yard(out, 0.25), -22)


SONG = [('ma ʃɑ̃ dɛ lɛ mɔʁ tə', [(5, 1), (5, 1), (5, 1), (5, 1), (0, 2), (0, 2)]), ('ʒə ne ply də fø', [(5, 1), (3, 1), (2, 1), (0, 1), (-2, 4)]), ('u vʁə mwa ta pɔʁ tə', [(3, 1), (3, 1), (3, 1), (5, 1), (7, 2), (5, 2)]), ('puʁ la muʁ də djø', [(3, 1), (7, 1), (5, 1), (5, 1), (3, 4)])]


def p_pesnya():
    """«Au clair de la lune», второй куплет: «Свеча моя погасла, огня больше нет. Открой мне дверь, ради бога». Поёт один, вполголоса, к концу подтягивает второй."""
    a = G.spet(G.PIERRE, SONG, 0.6, 0.97, 0.22, rng); b = G.spet(G.GILLES, [(w.replace('̃', ''), n) for w, n in SONG[2:]], 0.6, 0.97, 0.4, rng); out = lay(len(a) / SR + 0.5); add(out, one(a), 0.0, 1, 0.15); add(out, one(b), 16 * 0.6 + 0.04, 0.4, -0.1)
    return even(glass(out, 780), -24)


def p_kashel(n):
    """Кашель за стеклом: сперва двое и тяжело, потом один, потом совсем слабо."""
    out = lay((5.5, 3.6, 3.2)[n - 1]); L = {1: (('1-63679-A', 0.05, 1, 0.2), ('4-155650-A', 2.4, 0.8, -0.1)), 2: (('5-211197-A', 0.05, 1, 0.15),), 3: (('1-63679-A', 0.05, 1, 0.2),)}[n]; [add(out, kashel(k, 0.9), t, g, p) for k, t, g, p in L]; return even(glass(out, (1500, 1200, 900)[n - 1]), (-23, -25, -28)[n - 1])


def p_hrap():
    """Запасной конец: кашля больше нет, изба спит, кто-то ровно храпит."""
    x = one(gate(band(esc('5-233312-A'), 80, 2500), 26)); out = lay(9.0); add(out, x, 0.05, 1, 0.1); add(out, x, 4.3, 0.8, 0.1); return even(glass(out, 700), -29)


# ---------------------------------------------------------------- дать хлеба и проводить
def f_hleb(dur=46.0):
    """Сумерки у дороги: ровный холодный ветер в поле, позёмка, далёкие вороны, собака на краю деревни."""
    n = int(dur * SR); z = flat(zima(dur)); w = flat(S.wind(dur)); w = w if w.ndim == 2 else np.stack([w, w], 1); out = z * slow(n, 0.12, 0.5, 1)[:, None] * 0.045 + band(w, None, 700) * 0.02; add(out, far(side(voice('1-56233-A', lo=350, under=22), -0.7), 2200, 1), 6, 0.10); add(out, far(side(voice('1-75162-A', lo=350), -0.8), 1800, 1), 20, 0.08); add(out, far(side(voice('3-180977-A', k=0.86), 0.8), 1100, 1), 31, 0.14); return out


def h_golosa(dur=15.0):
    """Несколько человек у ворот, негромко: благодарят, переступают по снегу, звякнул котелок."""
    out = lay(dur); add(out, fade(govor(dur, 4, 0.86, 1800), 0.6, 2.5), 0, 0.4, -0.25); add(out, one(G.skazat(G.GILLES, 'Merci… Dieu vous garde.', 1.4, 0.93, 0, 0.2)), 1.2, 0.5, -0.3); add(out, one(G.skazat(G.DENIS, 'Берите, берите. С богом.', 1.35, 0.92, 0, 0.2)), 4.2, 0.5, 0.35); add(out, one(G.skazat(G.PIERRE, 'Merci, mon brave.', 1.45, 0.95, 0, 0.25)), 7.6, 0.45, 0.05); H = sneg()
    for i in range(14): add(out, pitch(H[int(rng.integers(len(H)))], rng.uniform(0.8, 1)), 0.4 + i * 0.95 + rng.uniform(0, 0.5), rng.uniform(0.15, 0.32), rng.uniform(-0.6, 0.6))
    add(out, modes([1320, 2080, 3350], [1, 0.6, 0.3], [0.5, 0.35, 0.2], 0.8), 6.6, 0.07, -0.35); return even(yard(out, 0.15), -25)


def h_idut(dur=21.0):
    """Колонна трогается и уходит по дороге вправо: каждый шаг тише и глуше, под конец его уже не отличить от ветра."""
    go = idut(dur - 0.5, 14, 0.8); n = len(go); u = np.linspace(0, 1, n); near = go * (1 - u) ** 2 + band(go, None, 2200) * 2 * u * (1 - u) + band(go, 150, 700) * u ** 2; x = side(near * (0.03 + 0.97 * (1 - u) ** 1.7), (-0.1, 0.35, 0.6, 0.7)); out = lay(dur); add(out, fade(x, 0.8, 3), 0); add(out, kashel('4-155650-A'), 3.6, 0.9 * out.std() * 6, 0.1); add(out, far(side(kashel('1-63679-A'), 0.6), 1000, 0.9), 10.5, 0.35 * out.std() * 6); return even(yard(out, 0.15), -23)


def h_fonar():
    out = lay(5.5); [add(out, fonar(k), t, g, p) for k, t, g, p in ((1, 0.05, 1, -0.15), (0.97, 1.7, 0.7, 0.0), (1.02, 3.3, 0.4, -0.1))]; return even(yard(out, 0.15), -29)


def h_nazad(dur=11.5):
    """Один возвращается: медленно, с остановками, фонарь поскрипывает. Подошёл, поставил фонарь в снег, и больше ни шага."""
    out = lay(dur); H = sneg(); t = 0.1; P = [(0.0, 0.25), (0.85, 0.3), (1.75, 0.35), (3.4, 0.45), (4.3, 0.55), (5.2, 0.65), (7.0, 0.8), (7.95, 0.95)]
    for i, (a, g) in enumerate(P): s = one(pitch(H[i % len(H)], 0.98)[: int(0.4 * SR)]) * 0.6; put(s, kusok('5-263491-A', i), 0, 0.5); add(out, band(fade(s, 0.01, 0.1), 160, 1600 + 6000 * g), t + a, g, 0.55 - 0.55 * (a / 8))
    for a, g in ((0.4, 0.05), (3.6, 0.08), (7.2, 0.12)): add(out, fonar(rng.uniform(0.95, 1.05)), t + a, g, 0.5 - a / 16)
    n = int(0.5 * SR); add(out, one(band(noise(n, 0.5), 250, 4200) * np.exp(-np.arange(n) / SR * 9) * np.minimum(1, np.arange(n) / 900)), 9.3, 0.4); add(out, modes([1480, 2310, 3620], [1, 0.5, 0.3], [0.35, 0.25, 0.15], 0.6), 9.42, 0.10); add(out, vydoh(), 10.0, 0.28); return even(yard(out, 0.12), -24)


def h_lay():
    """Запасной конец: никто не вернулся. Собаки на краю деревни лают вслед, всё реже, и замолкают."""
    out = lay(11.0); [add(out, far(side(voice(k, k=q), p), 1900, 0.8), t, g) for k, q, p, t, g in (('3-180977-A', 0.86, 0.6, 0.05, 1), ('4-191687-A', 0.88, 0.8, 1.6, 0.6), ('3-180977-A', 0.88, 0.6, 3.6, 0.8), ('3-144028-A', 0.9, 0.4, 6.2, 0.45), ('3-180977-A', 0.85, 0.65, 8.9, 0.3))]; return even(out, -27)


def pero(dur=11.5):
    """Перо по бумаге, настоящая запись. Гул стола и комнаты под ним срезан, долгие остановки вырезаны: фраза проступает за полторы секунды, и в них должен быть скрип."""
    x = clean(band(read(IA + 'WeisigerFile07.mp3', 203, 60), 1100, 9500), 0.12, 1.6)[SR:]; e = level(x, 350); x = x / (e + np.percentile(e, 60) * 0.5) ** 0.6; e = level(x, 350); on = np.flatnonzero(np.diff(np.concatenate([[0], (e > np.percentile(e, 55)).astype(int), [0]])))
    runs = sorted(((b - a, a, b) for a, b in zip(on[::2], on[1::2]) if b - a > 0.7 * SR), reverse=True); out = np.zeros(int(dur * SR)); t = 0.0
    for _, a, b in runs:
        if t < dur: put(out, fade(x[a:b], 0.05, 0.05), t); t += (b - a) / SR - 0.05
    assert t >= dur; return loud(fade(out, 0.03, 0.03), -24)


# имя: (как собрать, громкость фона или None если уже выровнено, кбит/с)
MAKE = {
    'pero': (pero, None, 72),
    # начало, май 1800 года
    'f-nachalo': (f_nachalo, -30, 88), 'n-petuh': (n_petuh, None, 80), 'n-dver': (n_dver, None, 80), 'n-zov': (n_zov, None, 80), 'n-vedra': (n_vedra, None, 96),
    # страницы 1800 года
    'f-derevnya': (f_derevnya, -31, 88), 'd-zastup': (d_zastup, None, 80), 'd-vorot': (d_vorot, None, 80), 'd-kamen': (d_kamen, None, 80), 'd-voda': (d_voda, None, 80), 'd-glotok': (d_glotok, None, 80),
    'f-ovrag': (f_ovrag, -31, 88), 'o-kopayut': (o_kopayut, None, 80), 'o-gora': (o_gora, None, 88), 'o-stavit': (o_stavit, None, 80), 'o-opyat': (o_opyat, None, 80),
    # страницы 1812 года
    'f-vorota': (f_vorota, -27, 88), 'f-kostry': (f_kostry, -30, 80), 'v-stuk-1': (lambda: v_stuk(1), None, 80), 'v-stuk-2': (lambda: v_stuk(2), None, 80), 'v-stuk-3': (lambda: v_stuk(3), None, 80), 'v-golosa': (v_golosa, None, 80), 'v-ruka': (v_ruka, None, 80),
    'f-pustit': (f_pustit, -31, 88), 'p-dver': (p_dver, None, 80), 'p-pesnya': (p_pesnya, None, 80), 'p-kashel-1': (lambda: p_kashel(1), None, 72), 'p-kashel-2': (lambda: p_kashel(2), None, 72), 'p-kashel-3': (lambda: p_kashel(3), None, 72), 'p-hrap': (p_hrap, None, 72),
    'f-hleb': (f_hleb, -31, 88), 'h-golosa': (h_golosa, None, 80), 'h-idut': (h_idut, None, 88), 'h-fonar': (h_fonar, None, 72), 'h-nazad': (h_nazad, None, 80), 'h-lay': (h_lay, None, 72),
}

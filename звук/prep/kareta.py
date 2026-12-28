# Звук фильма 1837 года: целый день ждали, карета пронеслась мимо, вечером дождь смыл побелку. Собирает его sobrat.py, как и всё остальное.
# Секунды внутри записей сняты с планов фильма, деревня/src/filmy.js. Поверх идёт музыка зрителя, поэтому всё негромко.
import numpy as np
import sdelat as S
from lib import SR, band, fade, level, modes, noise, pitch, put, read, rng, slow
from sobrat import IA, creaks, esc, one, stuki, voice
from god1861 import swell
from god1873 import mimo, ruchey, two
from stranicy import add, far, flat, kusok, lay, room, side, tail, yard

LES = '20150405KutscheimWaldbeiRibbeckOsterso1437UhrEXZERPT.mp3'  # конная повозка в лесу у Риббека, Fritz Schlüter


# ---------------------------------------------------------------- карета
def kopyta(dur):
    """Живая упряжка на лесной дороге, снята вплотную. Шла шагом, поэтому пущена быстрее, и пар две, одна поверх другой. Проезд выровнен: приближает и уносит уже mimo."""
    x = band(read(IA + LES, 5.35, 6.4), 140, 9000); x = x / (level(x, 900) ** 0.7 + 1e-6); out = np.zeros(int(dur * SR))
    for q, late, g in ((1.24, 0.0, 1), (1.18, 1.9, 0.7)):
        y = pitch(x, q); y = fade(y, 0.25, 0.25); t = -late
        while t < dur: a = int(max(0, -t) * SR); put(out, y[a:], max(0, t), g); t += len(y) / SR - 0.25
    return one(out)


def bubency(dur, step=0.40):
    """Бубенцы на сбруе вздрагивают с каждым шагом, под дугой колокольчик: он выше тоном и звенит дольше."""
    x = S.jingle(dur, step * 1.0)[: int(dur * SR)]; y = np.zeros(int(dur * SR)); t = 0.1
    while t < dur - 0.9: put(y, modes([1865, 1874, 3960, 5410], [1, 0.7, 0.45, 0.2], [0.8, 0.75, 0.4, 0.25], 0.9), t, rng.uniform(0.5, 1)); t += step * (1 + rng.normal(0, 0.05))
    return one(one(band(x, 900)) + one(y) * 0.35)


def kolesa(dur):
    """Колёса по сухой накатанной дороге: ровный гул, хруст мелкого камня, кузов подрагивает."""
    n = int(dur * SR); low = flat(band(noise(n, 0.8), 70, 420)) * slow(n, 3, 0.55, 1); grit = flat(band(noise(n, 0.25), 1100, 6500)) * slow(n, 7, 0.25, 1); return one(low + grit * 0.35 + one(S.rattle(dur, 11, 240, 1500)[:n]) * 1.2)


def daleko(dur=5.4):
    """Карета на дальнем гребне: сперва одни бубенцы по ветру, потом копыта. На пятой секунде мы уже внутри, и звук обрывается вместе с кадром."""
    n = int(dur * SR); k = swell(n, (0, 0), (0.6, 0.12), (3, 0.5), (5, 1), (dur, 1)); out = far(side(one(band(bubency(dur), 1200, 5200)), (0.35, 0.15)), 5200, 0.5) * k * 0.05
    out += far(side(kopyta(dur) + kolesa(dur) * 0.10, (0.35, 0.15)), 2200, 0.5) * k * swell(n, (0, 0), (1.6, 0.1), (5, 1), (dur, 1)) * 1.1; return fade(out, 0.2, 0.35)


def yashchik(x, wet=0.55): return room(x, tail(0.16, 140, 2600, ((0.006, 0.5), (0.011, 0.4), (0.017, 0.25)), 0.35), wet)      # тесный кузов, обитый сукном


def zanaveska(dur=0.9):
    """Кольца пробежали по пруту, за ними мягко легла ткань."""
    n = int(dur * SR); out = lay(dur); t = 0.05
    while t < 0.42: f = rng.uniform(2900, 4300); add(out, modes([f, f * 1.52], [1, 0.4], [0.05, 0.03], 0.09), t, rng.uniform(0.25, 0.6), -0.4 + 1.6 * t); t += rng.uniform(0.022, 0.05)
    cloth = flat(band(noise(n, 0.35), 500, 4500))[:, None] * swell(n, (0, 0), (0.08, 0.7), (0.38, 1), (0.55, 0.5), (dur, 0)); return out + cloth * 0.10


def vnutri(dur=12.9):
    """Внутри кареты: гул в днище, дребезжит стекло, стонут ремни рессор, бубенцы и копыта глухо, за стенкой. На 8,0 задёрнули занавеску, и дорога стала ещё дальше."""
    n = int(dur * SR); veil = swell(n, (0, 1), (8.0, 1), (8.6, 0.55), (dur, 0.55)); out = lay(dur)
    out += two(flat(band(noise(n, 0.9), 60, 260)) * slow(n, 2.2, 0.5, 1)) * 0.024 + two(flat(band(noise(n, 0.5), 260, 900)) * slow(n, 3.5, 0.3, 1)) * 0.007
    out += side(band(kopyta(dur), 150, 2600), -0.1) * 1.5 * veil ** 0.5 + side(band(bubency(dur), 700, 2600), -0.25) * 0.035 * veil + yashchik(side(one(S.rattle(dur, 9, 190, 800)[:n]), 0.2)) * 0.09
    # стекло в раме: частая мелкая дрожь, гуще на ухабах
    glass = np.zeros(n); t = 0.1
    while t < dur - 0.2: f = rng.uniform(2300, 3300); put(glass, modes([f, f * 1.7], [1, 0.5], [0.03, 0.02], 0.07), t, rng.exponential(0.35)); t += rng.exponential(0.075)
    out += yashchik(side(glass * slow(n, 0.9, 0.15, 1), 0.65)) * 0.03 * veil
    C = [one(band(pitch(c, q), 200, 3000)) for c, q in zip(creaks(), (0.72, 0.8, 0.66))]
    for i, t in enumerate((0.5, 1.9, 3.1, 4.6, 5.7, 7.1, 9.0, 10.3, 11.5)): add(out, yashchik(side(C[i % 3], (-0.5, 0.4, 0.05)[i % 3]), 0.3), t + rng.uniform(-0.1, 0.1), rng.uniform(0.07, 0.13))
    K = [one(band(pitch(k, 0.55), 80, 900)) for k in stuki()]                                             # ухабы
    for i, (t, g) in enumerate(((1.35, 0.2), (3.75, 0.28), (6.3, 0.2), (9.7, 0.18))): add(out, yashchik(side(K[i % len(K)], 0), 0.4), t, g)
    add(out, yashchik(zanaveska(), 0.3), 7.95, 0.30); return fade(out, 0.12, 0.35)


def mimo_nas(dur=9.0):
    """С обочины: налетела, на 1,3 вровень с нами, и уже уносится. К восьмой секунде остаётся один бубенец, потом тихо. За ней оседает пыль и мелкий песок."""
    n = int(dur * SR); v = 9.5; body = kopyta(dur) * 1.7 + kolesa(dur) * 0.09; bell = bubency(dur) * 0.10
    away = swell(n, (0, 1), (2.2, 1), (5.5, 1), (7.4, 0.55), (8.7, 0), (dur, 0)); out = mimo(body, 0, 1.3, v, 4.5) * away + mimo(bell, 0, 1.25, v, 9) * away
    m = int(2.6 * SR); dust = flat(two(np.stack([band(noise(m, 0.25), 1500, 8000) * slow(m, 9, 0.2, 1) for _ in (0, 1)], 1))) * swell(m, (0, 0), (0.25, 1), (0.8, 0.45), (2.6, 0)); add(out, dust, 1.35, 0.022)
    return fade(yard(out, 0.12), 0.05, 0.4)


# ---------------------------------------------------------------- гроза
def grom(dur=5.0):
    """Далёкий гром за полем: не удар, а долгий раскат. Начало сглажено, самый низ срезан, иначе ноутбук хрипит и выходит пушка."""
    n = int(dur * SR); a = flat(band(esc('3-103051-C', 0.6, 4.4), 55, 900)); b = flat(band(pitch(esc('3-103051-A', 1.0, 3.6), 0.9), 90, 600)); x = np.zeros(n); put(x, fade(a, 0.7, 1.6), 0, 1); y = np.zeros(n); put(y, fade(b, 0.9, 1.5), 0.6, 0.6)
    return fade(side(x, -0.35) + side(y, 0.3), 0.3, 1.8)


def kap(k, q=1.0):
    """Капля в лужу: пять настоящих, у каждой свой голос."""
    key, own = (('1-16746-A', 0.9), ('3-156907-A', 1.0), ('3-160119-A', 1.1), ('1-90797-A', 0.9), ('3-164594-A', 1.25))[k % 5]; x = band(esc(key, 0, 2.2), 260, 8000); i = int(level(x, 12).argmax()); return one(fade(pitch(x[max(0, i - int(0.02 * SR)): i + int(0.16 * SR)], own * q), 0.004, 0.09))


def po_solome(k): return one(band(kusok('5-193339-A', k, 500, 7000, 0.006, 0.07), 500, 5200))      # капля в траву или в стреху, глухо
def po_stolu(k):                                                                                  # по доске: стук и крошечный всплеск
    x = one(pitch(stuki()[k % 5], 1.5 + 0.12 * (k % 3))); x = band(x, 350, 4000); put(x, kap(k, 1.5), 0.004, 0.3); return one(x)


def pervye(dur=4.6):
    """Первые капли. На 0,1 одна, крупная, по столу. Потом по листьям и соломе, всё чаще."""
    out = lay(dur); add(out, yard(side(po_stolu(0), 0.05), 0.12), 0.08, 0.55); t = 0.9; i = 1
    while t < dur - 0.2:
        add(out, side((po_stolu if i % 5 == 3 else po_solome)(i), rng.uniform(-0.8, 0.8)), t, rng.uniform(0.18, 0.5)); t += rng.uniform(0.6, 1.4) * np.interp(t, (0.9, dur), (0.75, 0.07)); i += 1
    n = int(dur * SR); add(out, flat(dozhd(dur)) * swell(n, (0, 0), (2.4, 0), (dur, 0.55)), 0, 0.035); return fade(out, 0.004, 0.7)


def dozhd(dur, lo=350, hi=8500):
    """Ровный дождь по траве и соломе: слева один, справа другой, иначе он звучит в точку."""
    out = lay(dur)
    for keys, p in ((('5-193339-A', '4-181286-A'), -0.75), (('4-181286-A', '5-193339-A'), 0.75), (('3-157149-A', '3-157149-A'), 0.0)):
        x = np.zeros(int(dur * SR)); t = -rng.uniform(0, 2); i = 0
        while t < dur: c = band(esc(keys[i % 2]), lo, hi); c = fade(c / c.std(), 1.2, 1.2); a = int(max(0, -t) * SR); put(x, c[a:], max(0, t)); t += len(c) / SR - 1.2; i += 1
        add(out, x, 0, 0.55 if p == 0 else 1, p)
    return out


def liven(dur=14.5):
    """Ливень по соломенным крышам. С третьей секунды по колее побежала вода, со стрехи льёт рядом с нами. К двенадцатой стихает."""
    n = int(dur * SR); k = swell(n, (0, 0.35), (1.4, 0.95), (4, 1), (9.5, 1), (12.3, 0.45), (dur, 0)); out = flat(dozhd(dur)) * k * (0.85 + 0.15 * slow(n, 0.5)[:, None]) * 0.085
    run = flat(two(ruchey(dur)))[:n]; run = np.pad(run, ((0, n - len(run)), (0, 0))); out += side(run.mean(1), 0.3) * swell(n, (0, 0), (2.5, 0.1), (6, 0.9), (11.5, 1), (dur, 0)) * 0.030
    drip = np.zeros(n); t = 1.2
    while t < 12.8: put(drip, kap(int(rng.integers(5)), rng.uniform(0.85, 1.3)), t, rng.uniform(0.15, 0.5)); t += rng.exponential(0.11)
    add(out, side(drip, -0.35), 0, 0.10); return fade(out, 0.5, 1.0)


def posle(dur=8.4):
    """Дождь прошёл. С крыш капает в лужу, всё реже. На 4,6 далеко петух: день кончился, будто ничего и не было."""
    n = int(dur * SR); out = lay(dur); run = flat(two(ruchey(dur)))[:n]; run = np.pad(run, ((0, n - len(run)), (0, 0))); out += run * swell(n, (0, 0.8), (3, 0.35), (dur, 0.1)) * 0.010
    for p, k, q, gap in ((-0.55, 0, 1.0, 0.42), (0.4, 2, 1.15, 0.66), (0.05, 1, 0.85, 0.95)):
        t = rng.uniform(0.02, 0.3)
        while t < dur - 0.3: add(out, yard(side(kap(k + 3 * (rng.random() < 0.3), q * rng.uniform(0.93, 1.08)), p + rng.uniform(-0.08, 0.08)), 0.2), t, rng.uniform(0.14, 0.34)); add(out, side(po_solome(int(t * 7)), p), t, 0.06); t += gap * rng.uniform(0.75, 1.3) * np.interp(t, (0, dur), (0.8, 1.9))
    add(out, far(side(voice('5-233160-A'), 0.5), 2400, 0.85), 4.6, 0.5); return fade(out, 0.5, 1.2)


MAKE = {'kareta-daleko': (daleko, None, 88), 'kareta-vnutri': (vnutri, -22, 88), 'kareta-mimo': (lambda: one(mimo_nas()) * 0.85, None, 96), 'grom': (grom, -25, 80), 'kapli-1': (pervye, None, 88), 'liven': (liven, -23, 96), 'kapli-2': (posle, None, 80)}

# Звук 1873 года, апрель: переход с паровозными гудками, грачи, ручей, три живые страницы. Собирает его sobrat.py, как и всё остальное.
import numpy as np
from scipy.signal import find_peaks
import sdelat as S
from lib import SR, band, bed, fade, gate, level, loud, modes, noise, pitch, put, read, rng, slow
from sobrat import AD, BL, HOME, IA, creaks, esc, gusi, hoe, lyagushki_hor, one, pahar, stereo, stuki, voice, walk
from stranicy import add, even, far, flat, kusok, lay, plesk, room, side, slope, tail, yard
from god1861 import fyrk, shtrih, swell

OS = HOME + '/openttd/opensfx/src/wav/'  # OpenSFX, звуки открытой игры OpenTTD
BRANIK = IA + '0011321steamtrainBranikStationedit.flac'  # паровоз на станции Браник под Прагой, Peter Cusack


def two(x): return x if x.ndim == 2 else np.stack([x, x], 1)


# ---------------------------------------------------------------- переход 1861 → 1873
def voz_uhodit(dur=25.5):
    """Воз уходит от нас по вечерней дороге: копыта, колёса, бубенец, всё тише и глуше. Вокруг вечерние птицы."""
    n = int(dur * SR); C = creaks(); roll = band(noise(n, 0.8), 45, 330); grit = band(noise(n, 0.3), 900, 4200); x = walk(dur, 0.34) + roll / roll.std() * slow(n, 1.5, 0.4, 1) * 0.05 + grit / grit.std() * slow(n, 2.5, 0.2, 1) * 0.010 + S.rattle(dur, 4) * 0.12
    for t in np.arange(0.8, dur - 1.5, 2.4): put(x, C[int(rng.integers(3))], t + rng.normal(0, 0.1), rng.uniform(0.1, 0.2))
    x += S.jingle(dur, 0.68)[:n] * 0.13; k = np.clip(np.arange(n) / SR / 20, 0, 1); near = band(x, None, 9000); mid = band(x, 90, 2200); away = band(x, 140, 900)
    y = near * (1 - k) ** 3 + mid * k * (1 - k) * 2.2 * (1 - k) + away * k ** 2 * 0.35; out = side(y * swell(n, (0, 0.75), (2, 1), (9, 0.55), (17, 0.26), (23, 0.08), (dur, 0))[:, 0], 0.15)
    out = out / np.abs(out).max(); v = stereo(BL + 'birds.ogg', 30, min(dur, 14), 1200, 5200); v = np.concatenate([v, v])[:n]; v = np.pad(v, ((0, n - len(v)), (0, 0))); add(out, far(flat(v), 4200, 0.6)[:n] * swell(n, (0, 0.5), (4, 1), (19, 0.8), (24, 0.1), (dur, 0)), 0, 0.013); return fade(out, 0.3, 1.5)


def svistok(hold, k=0.94):
    """Настоящий паровозный свисток. Ровная середина продлена внахлёст, к концу пар садится и тон чуть сползает."""
    x = one(band(read(OS + 'osfx_04.wav'), 330, 7000)); a = x[int(0.03 * SR): int(0.98 * SR)]; mid = x[int(0.34 * SR): int(0.98 * SR)]; over = int(0.22 * SR); out = a.copy(); w = np.sin(np.linspace(0, np.pi / 2, over))
    while len(out) < hold * SR: out[-over:] = out[-over:] * w[::-1] + mid[:over] * w; out = np.concatenate([out, mid[over:]])
    out = out[: int(hold * SR)]; e = level(out, 90); out = out / (e + e.max() * 0.15); m = len(out); i = np.arange(m); drop = np.cumsum(1 - 0.045 * np.clip((i - m + 0.45 * SR) / (0.45 * SR), 0, 1) ** 2); return one(fade(pitch(np.interp(drop, i, out), k), 0.05, 0.32))


def za_poley(x, cut=1700, wet=0.75): return room(np.pad(band(x, 260, cut), ((0, int(3.2 * SR)), (0, 0))), tail(3.0, 260, 1500, ((0.29, 0.4), (0.61, 0.3), (1.05, 0.2), (1.6, 0.12)), 0.45), wet)


def gudok():
    """Два гудка из-за горизонта, второй длиннее. Первый вступает сразу: под ним обрывается песня."""
    out = lay(10.0); add(out, za_poley(side(svistok(1.0), 0.25)), 0.0, 1); add(out, za_poley(side(svistok(2.7), 0.3)), 1.75, 1); return loud(fade(out, 0.002, 2.5), -20)


def gudok_dalniy():
    out = lay(6.0); add(out, za_poley(side(svistok(0.8, 0.9), 0.55), 950, 1.1), 0.05, 1); return loud(fade(out, 0.02, 2.5), -24)


def sostav(dur=14.0):
    """Состав далеко за полем: пыхтение и стык рельсов еле доходят, нарастают и уходят."""
    n = int(dur * SR); y = band(bed([band(esc('1-119125-A'), 380, 3600)], dur, 1.5), 380, 3600); y = y / (level(y, 900) + 1e-6); out = room(side(y, 0.45), tail(1.4, 200, 900, ((0.23, 0.3), (0.5, 0.2)), 0.5), 0.3)
    return fade(out * swell(n, (0, 0.05), (3.5, 0.8), (6, 1), (9, 0.7), (dur, 0)), 1.2, 3)


def mimo(x, x0=0.0, t0=0.0, v=12.0, d=7.0):
    """Источник едет слева направо мимо нас. x0 его место в метрах на секунде t0, d расстояние до пути. Издалека тише, глуше и сбоку."""
    m = len(x); w = (x0 + v * (np.arange(m) / SR - t0)); r = np.hypot(w, d); near = d / r; p = np.clip(w / r, -1, 1) * 0.8; soft_ = band(x, None, 1600); y = x * near[:] + (soft_ - x) * near * (1 - near) * 0.8
    a = (p + 1) * np.pi / 4; return np.stack([y * np.cos(a), y * np.sin(a)], 1) * 1.2


def pyhi():
    """Отдельные удары пара: паровоз трогается со станции Браник, каждый выхлоп слышен врозь."""
    x = band(read(BRANIK, 99.5, 9), 70, 9000); e = level(band(x, 250, 5000), 30); top = [i for i in find_peaks(e, distance=int(0.17 * SR), prominence=e.max() * 0.15)[0] if 0.07 * SR < i < len(x) - 0.24 * SR]
    return [one(fade(x[i - int(0.07 * SR): i + int(0.24 * SR)], 0.03, 0.14)) for i in top]


def styki():
    """Удары колёс о стык рельсов: самые чистые из записи поезда, пройденной вплотную."""
    x = band(esc('3-136451-A'), 160, 9000); e = level(band(x, 700, 8000), 8); out = []; e = e.copy(); e[: int(0.05 * SR)] = 0; e[-int(0.25 * SR):] = 0
    for _ in range(7): i = int(e.argmax()); out.append(one(fade(x[i - int(0.012 * SR): i + int(0.15 * SR)], 0.004, 0.10))); e[max(0, i - int(0.16 * SR)): i + int(0.16 * SR)] = 0
    return out


def poezd_mimo(dur=14.0):
    """Поезд вплотную, семь метров, слева направо, 12 м/с. За те секунды, что он идёт мимо, вечер становится утром."""
    n = int(dur * SR); out = lay(dur); v = 12.0; loco = 3.4; first = 4.35; last = 9.85; t = np.arange(n) / SR
    # вечер: сверчки, почти пусто
    add(out, flat(stereo(BL + 'summer-night.ogg', 6, 4, 1500, 9000)) * swell(4 * SR, (0, 0.5), (0.5, 1), (1.5, 0.8), (3.2, 0)), 0, 0.022)
    # гудок слева и отзвук по полю
    g = fade(band(read(BRANIK, 80.96, 1.62), 380, 9000), 0.02, 0.16); g = g / np.abs(g).max(); add(out, room(np.pad(side(g, -0.62), ((0, int(1.6 * SR)), (0, 0))), tail(1.5, 400, 3000, ((0.19, 0.25), (0.43, 0.15)), 0.4), 0.35), 1.4, 0.27)
    # рельс поёт раньше, чем придёт поезд
    ring = sum(flat(band(noise(n, 0.1), f * 0.985, f * 1.015)) * a for f, a in ((1870, 1), (2790, 0.7), (4130, 0.45))); add(out, side(ring * swell(n, (0, 0), (1.2, 0), (2.6, 0.5), (3.2, 1), (3.7, 0.25), (9.5, 0.15), (10.4, 0), (dur, 0))[:, 0], -0.1), 0, 0.006)
    # паровоз: выхлопы, четвёртый сильнее, шипит пар, звякают дышла
    P = pyhi(); S_ = styki(); x = np.zeros(n); i = 0
    for q in np.arange(0.9, 7.5, 0.215): put(x, P[i % len(P)], q + rng.normal(0, 0.004), (1.0, 0.72, 0.85, 0.72)[i % 4] * rng.uniform(0.9, 1.05)); put(x, pitch(S_[i % 7], 1.5), q + 0.1, 0.10); i += 1
    par = np.zeros(n); h = flat(band(read(BRANIK, 87.0, 6.0), 300, 13000)); put(par, h * swell(len(h), (0, 0), (1.0, 0.35), (1.5, 1), (2.1, 0.9), (3.2, 0.25), (6.0, 0))[:, 0], 1.9, 0.085)
    x *= swell(n, (0, 0), (0.7, 0), (2.4, 0.8), (3.0, 1), (dur, 1))[:, 0]; add(out, mimo(x * 0.8 + par * 1.25, 0, loco + 0.15, v), 0, 1)
    # тяжёлый гул: растёт под гудком, держится под вагонами, уходит вправо
    low = flat(bed([band(esc('1-54065-A'), 45, 420), band(esc('3-136451-A'), 45, 420)], dur, 1.5)); mid = flat(bed([band(esc('3-136451-A'), 420, 3800), band(esc('1-54065-A'), 420, 3800)], dur, 1.5))
    mid = flat(mid / (level(mid, 40) + 1e-6))  # свои удары записи сгладить, иначе спорят с нашим ритмом
    gap = 1 - 0.45 * np.exp(-((((t - first + 0.275) % 0.55) - 0.275) / 0.06) ** 2) * ((t > first - 0.2) & (t < last + 0.2)); hull = swell(n, (0, 0), (1.3, 0.02), (2.6, 0.25), (3.3, 0.95), (4.2, 1), (9.7, 1), (10.2, 0.5), (10.7, 0.22), (11.3, 0.06), (11.8, 0.012), (12.4, 0), (dur, 0))[:, 0]
    pan = np.interp(t, (0, 2.6, 3.6, 9.4, 10.4, dur), (-0.7, -0.6, 0, 0, 0.7, 0.8)); a = (pan + 1) * np.pi / 4; body = low * 0.072 * (0.6 + 0.4 * gap) + mid * 0.040 * gap * hull; out += (body * hull)[:, None] * np.stack([np.cos(a), np.sin(a)], 1) * 1.3
    # колёса: у сцепки два удара рядом. Стыки рельсов через 10,7 м: один перед нами, остальные по сторонам
    for j, w in enumerate((0.6, -10.1, 11.3, 22.0, 32.7, 43.4)):
        d = np.hypot(w, 7); k = (7 / d) ** (1 if j == 0 else 1.25) * (1 if j == 0 else 0.32)
        for c in range(11):
            for dt, s in ((-0.1, 0.85), (0.1, 1.0)):
                b = S_[int(rng.integers(7))]; b = pitch(b, rng.uniform(0.78, 0.9)); b = b if j == 0 else band(b, 200, 2600 if j < 3 else 1500); add(out, b, first + 0.55 * c + dt + w / v + rng.normal(0, 0.005), 0.36 * s * k * rng.uniform(0.85, 1.1), w / d * 0.8)
    C = creaks()
    for q, p, k in ((5.1, -0.3, 0.07), (7.35, 0.3, 0.05), (8.8, 0.1, 0.06)): add(out, C[int(q) % 3], q, k, p)
    # утро: жаворонок, дальний петух
    z = side(one(band(read(IA + '2312295339.mp3', 17, 3.9), 1900, 9500)), 0.25); add(out, room(z, tail(0.8, 1500, 6000, ((0.2, 0.15),), 0.2), 0.2) * swell(len(z), (0, 0), (0.7, 0.8), (1.4, 1), (len(z) / SR, 1)), 10.1, 0.11)
    add(out, far(side(voice('5-233160-A'), -0.55), 2600, 0.8), 11.45, 0.095); add(out, flat(two(S.wind(4.5))) * swell(int(4.5 * SR), (0, 0), (1.2, 1), (4.5, 1)), 9.5, 0.004)
    out = out / np.abs(out).max() * 1.7; return fade(np.tanh(out) * 0.92, 0.25, 1.1)


# ---------------------------------------------------------------- апрель в деревне
def kra(i):
    GRAI = (('1-39835-A', 1.0), ('2-108766-A', 1.02), ('3-127890-A', 0.98), ('4-173865-A', 1.05), ('4-173865-B', 1.0), ('2-109231-A', 1.0), ('1-56233-A', 1.08)); k, q = GRAI[i % len(GRAI)]; return one(fade(pitch(gate(band(esc(k), 420, 7000), 22), q * rng.uniform(0.95, 1.05)), 0.03, 0.2))


def grachi(dur=24.0):
    """Грачиная колония в голых ветках: десяток птиц сразу, то гуще, то реже."""
    out = lay(dur); t = 0.0; i = 0
    while t < dur - 5.2: add(out, far(side(kra(i), rng.uniform(-0.9, 0.9)), 3800, 0.45), t, rng.uniform(0.25, 1)); t += rng.uniform(0.5, 1.7); i += 1
    return fade(out, 0.4, 0.6)


def ruchey(dur=20.0):
    """Ручей в овраге после снега."""
    x = read(AD + 'ambient/water/river_slow_21.ogg', 1, dur, 2); return fade(band(x, 320, 8000), 0.05, 0.05)


# ---------------------------------------------------------------- пашня, закат в поле
def f_pole(dur=46.0):
    """Поле к вечеру: ветер по стерне, где-то за оградами грачи, далеко лает собака."""
    n = int(dur * SR); out = lay(dur); add(out, flat(two(S.wind(dur))) * slow(n, 0.12, 0.5, 1)[:, None], 0, 0.026)
    add(out, far(flat(grachi(min(dur, 40))), 1500, 0.9), 2, 0.0045); add(out, far(side(voice('3-180977-A', k=0.86), -0.7), 1100, 1), 19, 0.10); return out


def pole_soha():
    """Соха режет землю, лошадь идёт шагом, фыркнула, встали."""
    x = pahar(9.2); out = lay(12.0); n = len(x); add(out, fade(x, 0.15, 0.6), 0.02, 1, -0.1); k = int(8.5 * SR); turf = band(noise(k, 0.55), 260, 3800); add(out, one(turf * slow(k, 1.1, 0.35, 1) ** 1.5), 0.1, 0.07, 0.05)
    for t in np.arange(0.5, 8, 1.25): add(out, pitch(hoe(('11', '13', '15')[int(t) % 3], 0.03), 0.85), t + rng.uniform(0, 0.3), rng.uniform(0.5, 0.75), 0.05)
    add(out, fyrk(0), 9.0, 0.75, -0.3); add(out, one(creaks()[1]), 8.8, 0.10, 0); return even(yard(out, 0.08), -23)


def pole_grachi():
    """Грачи идут за сохой: рядом двое-трое, остальные за ними, к концу снялись и отлетели."""
    out = lay(13.0)
    for i, (t, p, g) in enumerate(((0.05, -0.4, 1), (2.2, 0.5, 0.7), (4.3, -0.1, 0.9), (6.4, 0.7, 0.5))): add(out, yard(side(kra(i), p), 0.12), t, g)
    for i, t in enumerate((1.0, 3.3, 5.6, 7.4)): add(out, far(side(kra(i + 3), (0.8, -0.8)[i % 2]), 2600, 0.7), t, 0.45)
    for i in range(9): m = int(0.075 * SR); add(out, one(band(noise(m * 4, 0.6)[:m] * np.hanning(m), 220, 2400)), 7.9 + i * 0.135, 0.22 * (1 - i * 0.08), -0.2 + i * 0.08)
    return even(out, -25)


def pole_zhavoronok(): return even(room(side(one(fade(band(read(IA + '2312295339.mp3', 17, 11.5), 1900, 9500), 0.6, 2.5)), 0.15), tail(0.8, 1500, 6000, ((0.2, 0.15),), 0.2), 0.2), -26)


# ---------------------------------------------------------------- сады, туманное утро у церкви
def f_prutiki(dur=46.0):
    """Туман, утро: капает с веток, дальние птицы, за туманом колония грачей у церкви."""
    n = int(dur * SR); out = lay(dur); v = stereo(BL + 'birds.ogg', 24, 40, 1100, 4400); v = np.concatenate([v, v])[:n]; add(out, far(flat(v), 3400, 0.8)[:n] * slow(n, 0.1, 0.5, 1)[:, None], 0, 0.013); add(out, band(flat(two(S.wind(dur))), None, 1100), 0, 0.018); add(out, far(flat(grachi(38)), 1700, 0.9), 5, 0.004)
    for t in np.cumsum(rng.uniform(0.5, 2.2, 34)):
        if t < dur - 0.3: m = int(0.05 * SR); u = np.arange(m) / SR; add(out, np.sin(2 * np.pi * np.cumsum(rng.uniform(700, 1500) * (1 + 4 * u)) / SR) * np.exp(-u * 70), t, rng.uniform(0.004, 0.013), rng.uniform(-0.9, 0.9))
    return out


def sad_topor():
    """Вдали рубят старую яблоню: удары с паузой, треск, ветки легли на землю."""
    K = [one(fade(band(read(AD + f'resource/lumbering/lumber_tree_{k}.ogg'), 120, 6000), 0.003, 0.15)) for k in ('06', '09', '11', '02')]; out = lay(13.0); t = 0.05
    for i in range(6): add(out, pitch(K[i % 4], 1.0), t, rng.uniform(0.75, 1), 0.35); t += rng.uniform(0.95, 1.2)
    add(out, one(band(read(AD + 'resource/lumbering/lumber_treeexpire_04.ogg'), 260, 6500)), t + 0.2, 1.0, 0.35); add(out, one(band(read(AD + 'resource/lumbering/lumber_treeexpire_03.ogg'), 260, 6500)), t + 0.9, 0.5, 0.35); m = int(1.3 * SR); add(out, fade(one(band(read(AD + 'resource/foraging/leaves_05.ogg', 0.2, 1.3), 400, 6000)), 0.1, 0.5), t + 1.6, 0.35, 0.3)
    return even(yard(band(out, 240, 5200), 0.15), -23)


def bleet(k, a, d, q=1.0): return one(fade(pitch(gate(band(esc(k, a, d), 260, 7000), 24), q), 0.03, 0.2))


def sad_kozy():
    """Козы обгладывают прутики: щиплют, жуют, одна блеет, другая отвечает подальше, хрустнул прутик."""
    out = lay(7.5); t = 0.05
    for i in range(8):
        x = one(band(read(AD + f'resource/gathering/gather_field_{(i * 7) % 24 + 1:02d}.ogg'), 500, 7500)); p = (-0.35, 0.3)[i % 2]; add(out, fade(x[: int(0.32 * SR)], 0.03, 0.1), t, rng.uniform(0.6, 0.8), p)
        for j in range(2): add(out, fade(band(x[: int(0.12 * SR)], 400, 2600), 0.02, 0.06), t + 0.36 + j * 0.21, 0.4, p)
        t += rng.uniform(0.75, 0.95)
    add(out, bleet('1-57795-A', 0.95, 1.4), 1.6, 1, -0.3); add(out, far(side(bleet('5-198891-A', 3.0, 1.1), 0.6), 2600, 0.5), 4.4, 0.5); add(out, one(band(kusok('4-218304-B', 2), 500)), 3.6, 0.3, 0.3); return even(yard(out, 0.1), -24)


def sad_pchela():
    """Одна пчела: издалека, петля у самого уха, села на цветок и смолкла, перебирает лапками."""
    x = one(band(bed([esc('1-46938-B', 0.4, 2.6), esc('1-46938-A', 0.4, 2.6)], 7.0, 0.7), 140, 7000)); n = len(x); u = np.arange(n) / SR; e = level(x, 350); x = one(x / (e + e.max() * 0.2)); g = np.interp(u, [0, 1.8, 3.0, 3.8, 4.8, 5.6, 6.1, 6.35, 7], [0.02, 0.18, 0.75, 0.4, 0.9, 1, 0.75, 0, 0]); p = np.interp(u, [0, 1.8, 3.0, 4.2, 5.4, 7], [-0.9, -0.6, 0.35, 0.6, 0.1, 0.1])
    out = lay(8.0); a = (p + 1) * np.pi / 4; add(out, np.stack([x * g * np.cos(a), x * g * np.sin(a)], 1), 0, 1)
    for t in (6.75, 7.05): m = int(0.16 * SR); add(out, fade(x[int(5.0 * SR): int(5.0 * SR) + m], 0.04, 0.07), t, 0.16, 0.1)
    return even(out, -25)


# ---------------------------------------------------------------- кирпич, вечер у оврага
def f_pechi(dur=46.0):
    """Вечер над оврагом: ручей внизу, первые лягушки, ветра почти нет."""
    n = int(dur * SR); out = lay(dur); add(out, band(flat(two(S.wind(dur))), None, 1500), 0, 0.016); r = ruchey(20); r = np.concatenate([r[: -SR], r, r])[:n]; add(out, far(flat(r), 3000, 0.4)[:n], 0, 0.010); add(out, far(side(flat(lyagushki_hor(dur + 0.5)), 0.6), 1500, 0.9)[:n] * swell(n, (0, 0.2), (15, 0.5), (30, 1), (dur, 1)), 0, 0.010); add(out, far(side(voice('4-181955-A', lo=70, under=18), 0.8), 1000, 1), 10.5, 0.10); return out


def chavk(k, q=0.7):
    """Босая нога в мокрой глине: вошла, причмокнула."""
    out = np.zeros(int(0.7 * SR)); put(out, band(pitch(plesk(k), q), 150, 2600), 0, 0.8); put(out, band(pitch(kusok('4-117627-A', k), 0.6), 180, 2200), 0.03, 0.55); m = int(0.09 * SR); u = np.arange(m) / m; put(out, one(band(noise(m * 4, 0.5)[:m], 300, 1900) * np.hanning(m) * (0.3 + u)), 0.36, 0.35); return one(out)


def shlep(g=1.0):
    """Ком глины бросили в деревянную форму."""
    m = int(0.2 * SR); u = np.arange(m) / SR; w = band(noise(m * 3, 0.45), 250, 4200)[:m]; out = np.zeros(int(0.5 * SR)); put(out, one(w * np.exp(-u * 34)), 0, 0.7); put(out, one(band(pitch(stuki()[1], 0.8), 260, 1900)), 0.003, 0.3); return one(fade(out, 0.002, 0.15)) * g


def pech_glina():
    out = lay(6.9); t = 0.05
    for i in range(6): add(out, chavk(i, (0.72, 0.64)[i % 2]), t, rng.uniform(0.8, 1.0), (-0.2, 0.05)[i % 2]); t += rng.uniform(0.5, 0.62)
    for t, g in ((3.7, 0.9), (4.9, 1.0)): add(out, shlep(g), t, 0.95, 0.3); add(out, shtrih(0.35, 0.45, 0.3, 3500), t + 0.42, 0.4, 0.3)
    add(out, one(band(pitch(stuki()[2], 0.7), 150, 2200)), 5.95, 0.4, 0.3); return even(yard(out, 0.2), -23)


def pech_gusi():
    """Гуси идут прямо по сырцу: гогочут и шлёпают лапами."""
    out = lay(8.0); add(out, yard(side(one(gusi(18.5, 4.1)), -0.35), 0.15), 0.05, 0.85); add(out, yard(side(one(gusi(43.1, 2.7)), 0.4), 0.2), 4.3, 0.65)
    for i in range(13): add(out, band(pitch(shlep(), 1.7), 500, 5000), 0.9 + i * 0.36 + rng.normal(0, 0.03), rng.uniform(0.08, 0.16), -0.3 + i * 0.05)
    return even(out, -24)


def pech_ogon(dur=14.5):
    """Печь гудит низко и ровно, хворост трещит, один раз подбросили охапку."""
    n = int(dur * SR); hum = band(noise(n, 0.5), 260, 1300); hum = hum / hum.std() * slow(n, 0.7, 0.6, 1); steam = bed([band(esc('5-213802-A'), 170, 1100)], dur, 1.5); fire = [bed([np.tanh(flat(band(esc(k), 400, 8000)) / 8) for k in K], dur) for K in (('1-17565-A', '4-170247-A'), ('4-170247-A', '1-17565-A', '5-193473-B'))]
    out = side(hum * 0.022 + flat(steam) * 0.006, 0); add(out, flat(fire[0]), 0, 0.07, -0.45); add(out, flat(fire[1]), 0, 0.06, 0.45); add(out, one(band(read(AD + 'resource/lumbering/lumber_tree_21.ogg'), 450, 5000)), 6.3, 0.09, 0.1)
    for i in range(5): add(out, one(band(kusok('4-218304-B', i), 400, 7000)), 6.2 + i * 0.22, 0.10, rng.uniform(-0.2, 0.3))
    out = np.tanh(out / out.std() / 7) * 7  # без острых щелчков
    return fade(out * swell(n, (0, 0.15), (1.6, 1), (11.5, 1), (dur, 0)), 0.3, 2)


def kirpich(k):
    """Стук по обожжённому кирпичу: сухой, с коротким звонким призвуком."""
    x = one(band(pitch(stuki()[0], 1.2 * k), 600, 7000)); y = modes(np.array([1250, 2240, 3480]) * k, [1, 0.7, 0.4], [0.07, 0.05, 0.03], 0.16); put(x, y, 0.008, 0.45); return one(x)


def pech_stena():
    """Кладут кирпич: мастерок черпнул раствор, провёл, кирпич лёг, три удара ручкой. Последний кирпич и тишина."""
    out = lay(10.0); t = 0.05
    for r in range(3):
        d = (0.55, 0.5, 0.6)[r]; add(out, shtrih(d, 0.62, 0.3, 7500), t, 0.55, -0.1); add(out, modes([2350, 3620, 5100], [1, 0.6, 0.3], [0.09, 0.07, 0.05], 0.15), t + 0.02, 0.08, -0.1); t += d + 0.12
        b = kirpich(1.0); add(out, b, t, 0.7, 0.1); m = int(0.22 * SR); add(out, one(band(noise(m, 0.35), 500, 4200) * np.hanning(m)), t + 0.02, 0.22, 0.1); t += 0.5
        for i in range(3 - (r == 2)): add(out, kirpich(1.25 - 0.06 * i), t, (0.75, 0.6, 0.5)[i], 0.1); t += 0.27 + rng.normal(0, 0.015)
        t += 0.55
    return even(yard(out, 0.25), -24)


MAKE = {
    # переход и апрель в деревне
    'voz-uhodit': (voz_uhodit, -25, 88), 'gudok': (gudok, None, 80), 'sostav': (sostav, -28, 72), 'poezd-mimo': (poezd_mimo, None, 112), 'gudok-dalniy': (gudok_dalniy, None, 64), 'grachi': (grachi, -23, 88), 'ruchey': (ruchey, -26, 80),
    # три страницы
    'f-pole': (f_pole, -31, 88), 'pole-soha': (pole_soha, None, 88), 'pole-grachi': (pole_grachi, None, 88), 'pole-zhavoronok': (pole_zhavoronok, None, 88),
    'f-prutiki': (f_prutiki, -31, 88), 'sad-topor': (sad_topor, None, 80), 'sad-kozy': (sad_kozy, None, 88), 'sad-pchela': (sad_pchela, None, 80),
    'f-pechi': (f_pechi, -31, 88), 'pech-glina': (pech_glina, None, 88), 'pech-gusi': (pech_gusi, None, 80), 'pech-ogon': (pech_ogon, -24, 88), 'pech-stena': (pech_stena, None, 88),
}

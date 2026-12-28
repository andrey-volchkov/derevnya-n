# Звук 1886 года, октябрь, «Теснота»: огни в окнах, жребий, три ответа, сухая листва, цепы, клин. Собирает его sobrat.py, как и всё остальное.
import numpy as np
import golos as G
import sdelat as S
from lib import SR, band, bed, fade, gate, modes, noise, pitch, put, read, rng, slow
from sobrat import AD, dver, esc, idut, one, sani, shodka, sneg, stuki, voice, zima
from stranicy import add, even, far, flat, glass, kaplya, kusok, lay, room, side, skrip, slope, tail, vydoh, yard, zemlya
from god1861 import doska, swell
from god1873 import grachi, kra, ruchey, two


def veter(dur, cut=None): return band(flat(two(S.wind(dur))), None, cut)
def pes(k, q=0.86): return voice(k, k=q)


# ---------------------------------------------------------------- переход 1873 → 1886, огни в окнах
def vecher(dur=12.0):
    """Деревня укладывается: ворота, корова во дворе, далёкий голос, собака. С каждой секундой пустее."""
    n = int(dur * SR); out = lay(dur); add(out, veter(dur, 2500) * slow(n, 0.15, 0.6, 1)[:, None], 0, 0.02); D = dver(0.72)
    add(out, yard(side(D[0], -0.4), 0.35), 0.1, 0.5); add(out, yard(side(D[1], -0.4), 0.35), 1.2, 0.38); add(out, yard(side(one(band(pitch(stuki()[0], 0.7), 120, 2200)), -0.4), 0.3), 2.3, 0.42)
    add(out, yard(side(band(one(voice('3-163727-A', lo=90)), None, 2600), 0.4), 0.2), 2.7, 0.42); z = one(band(G.skazat(G.DMITRI, 'Домой, домой!', 1.4, 0.94, 0.3, 0.1), 200, 3200)); add(out, far(side(z, -0.7), 1700, 1), 5.2, 0.5)
    add(out, far(side(one(pes('3-180977-A')), 0.75), 1500, 1), 7.4, 0.34); add(out, yard(side(D[2], 0.2), 0.3), 9.3, 0.16); return fade(out * swell(n, (0, 1), (6, 0.9), (dur, 0.45)), 0.3, 2)


def noch(dur=12.0):
    """Ночь над деревней: ветер, одна собака далеко, хлопнула дверь, заплакал и умолк ребёнок за стеной."""
    n = int(dur * SR); out = lay(dur); add(out, veter(dur, 1500) * slow(n, 0.13, 0.4, 1)[:, None], 0, 0.034); add(out, far(side(one(pes('3-144028-A', 0.9)), -0.8), 1200, 1.1), 1.6, 0.42); add(out, yard(side(skrip(0.95)[0], 0.5), 0.3), 4.1, 0.10); add(out, yard(side(one(band(pitch(stuki()[1], 0.75), 200, 2200)), 0.5), 0.2), 5.0, 0.22)
    r = one(voice('4-167077-B', lo=250, hi=3200)); m = min(len(r), int(3.6 * SR)); r = fade(r[:m] * np.interp(np.arange(m) / m, [0, 0.4, 1], [0.7, 1, 0.12]), 0.1, 0.9); add(out, glass(side(r, 0.25), 1300), 6.3, 0.34); return fade(out, 1.0, 2.0)


def petuhi(dur=9.0):
    """Один петух, ему второй, и вдруг со всех сторон."""
    P = [one(voice(k)) for k in ('5-233160-A', '5-200339-A', '3-163288-A', '3-154957-A')]; out = lay(dur); add(out, yard(side(P[0], -0.35), 0.35), 0.05, 0.8); add(out, far(side(P[2], 0.6), 3200, 0.7), 1.9, 0.6)
    for i, t in enumerate(np.sort(np.concatenate([rng.uniform(3.1, 4.6, 5), rng.uniform(4.2, 6.6, 7)]))): add(out, far(side(pitch(P[(i * 3 + 1) % 4], rng.uniform(0.9, 1.12)), rng.uniform(-0.95, 0.95)), rng.uniform(1500, 4200), rng.uniform(0.6, 1)), t, rng.uniform(0.22, 0.62))
    add(out, far(side(one(pes('4-191687-A', 0.95)), 0.3), 2000, 0.8), 5.6, 0.22); return fade(out, 0.02, 1.4)


# ---------------------------------------------------------------- фильм: жребий из шапки
def zhrebiy(dur=7.0):
    """Гул вполголоса стихает, в шапке перебирают деревянные жеребья, один вынули, тишина, вздох."""
    n = int(dur * SR); out = lay(dur); add(out, side(flat(band(shodka(5.0), 150, 1500)) * swell(5 * SR, (0, 0.8), (1.4, 1), (2.6, 0.25), (3.4, 0), (5, 0))[:, 0], (-0.3, 0.3)), 0, 0.05); K = stuki()
    for t in np.concatenate([np.cumsum(rng.uniform(0.06, 0.17, 9)) + 1.9, np.cumsum(rng.uniform(0.07, 0.2, 6)) + 3.25]): k = rng.uniform(0.9, 1.25); add(out, one(band(pitch(K[int(rng.integers(len(K)))], 1.7 * k), 500, 6500)) * 0.6, t, rng.uniform(0.14, 0.34), 0.05); add(out, modes([1150 * k, 1930 * k], [1, 0.5], [0.03, 0.02], 0.08), t, rng.uniform(0.05, 0.1), 0.05)
    m = int(0.35 * SR); add(out, one(band(noise(m, 0.45), 350, 3200) * np.hanning(m)), 4.45, 0.16, 0.05); add(out, vydoh(), 5.35, 0.42, -0.15); return even(yard(out, 0.12), -24)


# ---------------------------------------------------------------- общее для трёх ответов: ветер, осень, зима, весна
def f_tesno(dur=46.0):
    """Подложка всех трёх страниц: ровный ветер на открытом месте, без птиц и без времени года."""
    n = int(dur * SR); return veter(dur, 1900) * slow(n, 0.1, 0.55, 1)[:, None]


def shurshit(dur, many):
    """Сухие листья: ветер гонит их по земле, каждый цепляется и щёлкает."""
    n = int(dur * SR); L = flat(S.leaves(dur)); out = band(L if L.ndim == 2 else two(L), 1200, 5200) * 0.12; F = [flat(band(read(AD + f'resource/foraging/leaves_{k:02d}.ogg'), 700, 9000)) for k in (1, 2, 4, 5, 7)]
    for t in rng.uniform(0, max(0.1, dur - 3), many): f = F[int(rng.integers(5))]; add(out, fade(f[: int(2.6 * SR)], 0.5, 1.1), t, rng.uniform(0.3, 0.75), rng.uniform(-0.8, 0.8))
    return out[:n]


def osen(dur=8.0):
    n = int(dur * SR); g = swell(n, (0, 0.35), (1.8, 1), (3.6, 0.45), (5.4, 0.9), (dur, 0.12)); cold = flat(zima(dur)); out = shurshit(dur, 13) * g * 0.05 + veter(dur, 2600) * g * 0.03 + cold * swell(n, (0, 0), (4.5, 0.1), (7, 0.8), (dur, 0.5)) * 0.028; return fade(out, 0.4, 1.4)


def zamelo(dur=12.0):
    """Метель на двенадцать секунд: налетела, к четвёртой в полную силу, под конец снег лёг, и стало глухо."""
    n = int(dur * SR); z = flat(zima(dur)); up = swell(n, (0, 0.05), (1.5, 0.45), (3.6, 1), (6.4, 1), (9, 0.3), (dur, 0.08)); how = bed([band(esc(k), 160, 1500) for k in ('5-217186-A', '5-217186-B', '5-217186-C')], dur, 1.6); dust = np.stack([band(noise(n, 0.2), 3000, 9000) for _ in (0, 1)], 1) * (0.3 + 0.7 * slow(n, 1.1))[:, None]
    x = flat(z) * up * (0.75 + 0.25 * slow(n, 0.35))[:, None] + side(flat(how), (0.6, -0.6)) * up * 0.45 + dust / dust.std() * up ** 1.4 * 0.16; k = np.clip((np.arange(n) / SR - 6.8) / 3, 0, 1)[:, None]; return fade(x * (1 - k) + band(x, None, 650) * 1.5 * k, 0.6, 1.8)


def kapel(dur=9.0):
    """Капель с крыш, ручей под снегом, первые грачи."""
    n = int(dur * SR); out = lay(dur); add(out, flat(two(ruchey(dur)))[:n] * swell(n, (0, 0.15), (4, 0.7), (dur, 1)), 0, 0.03)
    for p, f, gap in ((-0.6, 820, 0.46), (0.45, 1040, 0.61), (-0.1, 690, 0.83), (0.8, 930, 0.37)):
        t = rng.uniform(0, 0.5)
        while t < dur - 0.2: add(out, kaplya(f * rng.uniform(0.93, 1.08)), t, rng.uniform(0.1, 0.3) * np.interp(t, [0, 2.5], [0.45, 1]), p + rng.uniform(-0.1, 0.1)); add(out, one(band(noise(int(0.02 * SR), 0.3), 1800, 8000)) * np.linspace(1, 0, int(0.02 * SR)), t, rng.uniform(0.02, 0.06), p); t += gap * rng.uniform(0.8, 1.25)
    for i, (t, p, g) in enumerate(((3.2, 0.5, 0.3), (4.9, 0.2, 0.45), (6.1, -0.5, 0.35), (6.9, 0.6, 0.4))): add(out, far(side(kra(i), p), 3800, 0.5), t, g)
    return fade(out, 0.3, 1.3)


# ---------------------------------------------------------------- вырубить рощу
def udary(kk=('01', '05', '09', '14')): return [one(fade(band(read(AD + f'resource/lumbering/lumber_tree_{k}.ogg'), 90, 7500), 0.003, 0.15)) for k in kk]
def les(x, cut=2600, wet=0.18):
    """Мёрзлый лес отвечает одним слабым откликом. Больше отзвука нельзя: топор начинает стрелять."""
    x = band(x, None, cut); y = x.copy(); put(y, band(x, 300, 1500), 0.23, wet); return y


def r_topory(dur=10.0):
    """Три топора вразнобой: ближний мерный, второй чаще, третий еле слышен."""
    K = udary(); out = lay(dur)
    for p, t, gap, g, q, cut in ((-0.15, 0.05, 1.32, 1, 1.0, 3400), (0.55, 0.75, 1.08, 0.5, 1.08, 2300), (-0.75, 1.9, 1.6, 0.26, 0.94, 1500)):
        i = 0
        while t < dur - 1.6: add(out, les(side(pitch(K[i % 4], q * rng.uniform(0.97, 1.03)), p), cut), t, g * rng.uniform(0.75, 1)); t += gap * rng.uniform(0.92, 1.1) + (gap if i % 5 == 4 else 0); i += 1
    return even(out, -25)


def r_derevo(dur=4.4):
    """Затрещало, пошло, прошумело ветками и легло в снег мягко."""
    out = lay(dur); add(out, les(one(band(read(AD + 'resource/lumbering/lumber_treeexpire_04.ogg'), 220, 6000)), 5200, 0.08), 0.05, 0.8); add(out, one(band(pitch(kusok('4-218304-B', 1), 0.7), 250, 6000)), 0.1, 0.4, 0.05); m = int(1.5 * SR); w = band(noise(m, 0.35), 500, 6500) * np.linspace(0, 1, m) ** 2; add(out, one(w) * slow(m, 9, 0.5, 1), 0.9, 0.30, 0.1)
    s = int(1.5 * SR); u = np.arange(s) / SR; add(out, one(band(noise(s, 0.45), 320, 5200) * np.exp(-u * 3.2) * np.minimum(1, u / 0.12) * slow(s, 12, 0.5, 1)), 2.3, 0.42, 0.1)
    for i in range(5): add(out, one(band(kusok('4-218304-B', i + 2), 400, 6000)), 2.35 + i * 0.12, 0.16, rng.uniform(-0.3, 0.4))
    return even(out, -23)


def r_pole(dur=6.5):
    n = int(dur * SR); return fade(band(veter(dur), 260, 6000) * (0.8 + 0.2 * slow(n, 0.3))[:, None], 1.2, 1.8)


# ---------------------------------------------------------------- занять склон оврага
def pila(k, d=0.95): x = band(read(AD + f'resource/construction/con_saw_{k:02d}.ogg'), 260, 6500); return one(fade(x[: int(d * SR)], 0.03, 0.12))


def s_sruby(dur=9.5):
    """Рубят избы над оврагом: топор по бревну, пила туда и обратно, бревно легло в венец."""
    K = udary(); out = lay(dur); t = 0.05
    for i in range(6): add(out, K[i % 4], t, rng.uniform(0.7, 0.95), -0.35); t += rng.uniform(0.62, 0.78) + (0.9 if i == 2 else 0)
    for i in range(5): add(out, pila(1 + i * 2, 0.85), 3.0 + i * 0.82, 0.33, 0.45)
    add(out, one(band(pitch(stuki()[2], 0.6), 110, 1700)), 7.5, 0.7, -0.1); add(out, one(band(pitch(stuki()[0], 0.68), 130, 2200)), 7.95, 0.4, -0.1); return even(slope(band(out, None, 3600), 0.12), -24)


def s_dveri(dur=8.0):
    """Ночь. Кто-то идёт по скрипучему снегу, двери одна за другой, лай."""
    out = lay(dur); H = sneg()
    for i in range(9): add(out, pitch(H[i % len(H)], rng.uniform(0.85, 1)), 0.1 + i * 0.62, 0.42 * (1 - i * 0.05), -0.5 + i * 0.1)
    D = dver(1.0); B = [one(band(pitch(x, 0.7), 160, 1900)) for x in stuki()]
    for i, (t, p, g) in enumerate(((1.0, -0.6, 0.6), (2.6, 0.35, 0.45), (3.9, 0.7, 0.32), (5.0, -0.2, 0.36))): add(out, D[i % 3], t, g, p); add(out, B[i % len(B)], t + 0.95, g * 0.9, p)
    for t, k, p, g in ((3.2, '3-180977-A', 0.6, 0.34), (5.7, '4-191687-A', -0.7, 0.28)): add(out, far(side(one(pes(k)), p), 2200, 0.8), t, g)
    return even(slope(out, 0.25), -25)


def s_osyp(dur=4.5):
    """В полной тишине сыплется земля, прокатился ком, ещё горсть вслед."""
    out = lay(dur); L = [band(read(AD + f'resource/foraging/leaves_{k}.ogg', 0.2, 1.6), 600, 6000) for k in ('11', '09', '08')]
    for i, (t, g) in enumerate(((0.05, 0.3), (0.8, 0.5), (2.2, 0.2))): add(out, fade(one(L[i]), 0.2, 0.7), t, g, -0.2 + i * 0.2)
    for k, q, t, g, p in (('14', 1.0, 0.05, 0.35, -0.2), ('17', 1.1, 0.6, 0.6, -0.1), ('15', 1.0, 1.15, 0.9, 0), ('14', 1.15, 1.6, 0.6, 0.12), ('17', 1.2, 2.0, 0.4, 0.22), ('14', 1.2, 2.35, 0.25, 0.3), ('11', 1.2, 3.0, 0.14, 0)): add(out, zemlya(k, q), t, g, p)
    return even(slope(out, 0.12), -27)


# ---------------------------------------------------------------- отселить за дорогу
def d_sani(dur=9.0):
    """Сани с брёвнами идут по снегу через дорогу, слева направо, брёвна постукивают."""
    x = sani(dur); K = [one(band(pitch(k, 0.8), 150, 2200)) for k in stuki()]
    for t in np.arange(0.7, dur - 0.6, 1.15): put(x, K[int(rng.integers(len(K)))], t + rng.uniform(0, 0.4), rng.uniform(0.1, 0.24))
    n = len(x); near = swell(n, (0, 0.2), (4.2, 1), (5.2, 1), (dur, 0.18))[:, 0]; y = band(x, None, 1600) * (1 - near) + x * near; return even(yard(side(y * (0.2 + 0.8 * near), (-0.8, -0.3, 0.3, 0.8)), 0.1), -24)


def d_stuk(dur=8.0):
    """Стройка далеко в поле: топор и молоток вразнобой, глухо. Ветра внутри нет: вместе с ним удары похожи на выстрелы, его даёт подложка страницы."""
    A = udary(); W = [pitch(doska(i), q) for i, q in ((1, 1), (5, 0.97), (10, 0.9), (1, 0.85))]; out = lay(dur)
    for K, t0, gap, m, q, g, p, cut in ((A, 0.1, 0.86, 4, 1, 0.9, 0.5, 2000), (W, 2.0, 0.44, 4, 1.0, 0.5, 0.65, 2300), (A, 4.3, 0.84, 4, 0.96, 0.8, 0.45, 1900), (W, 5.6, 0.46, 3, 0.97, 0.45, 0.65, 2300)):
        for i in range(m): add(out, yard(band(side(pitch(K[i % 4], q), p), None, cut), 0.15), t0 + i * gap * rng.uniform(0.96, 1.04), g * rng.uniform(0.75, 1))
    return even(out, -27)


def d_petuhi(dur=7.5):
    """Петух в деревне, ему отвечают из-за дороги, оттуда, где раньше было поле."""
    out = lay(dur); add(out, yard(side(one(voice('5-200339-A')), -0.45), 0.3), 0.05, 0.9); add(out, far(side(one(voice('3-154957-A', k=1.05)), 0.75), 2200, 1), 2.8, 0.6); add(out, far(side(one(voice('3-163288-A', k=0.95)), 0.6), 1600, 1), 4.9, 0.32); return even(out, -25)


# ---------------------------------------------------------------- октябрь в деревне
def listva_suhaya(dur=20.0): n = int(dur * SR); return shurshit(dur, 34) * (0.35 + 0.65 * slow(n, 0.18))[:, None]


def cepy(dur, men):
    """Молотят цепами на току: бьют по очереди, ровно, удар мягкий, по соломе."""
    out = lay(dur); K = [one(band(pitch(x, 0.62), 90, 1500)) for x in stuki()]; gap = (0.52, 0.36)[men == 3]; t = 0.05; i = 0
    while t < dur - 0.6:
        m = int(0.2 * SR); w = i % men; g = (1, 0.82, 0.9)[w]; add(out, K[w % len(K)], t, 0.38 * g * rng.uniform(0.88, 1.05), (w - 1) * 0.2); add(out, one(band(noise(m, 0.4), 700, 6000) * np.exp(-np.arange(m) / SR * 20)) * np.minimum(1, np.arange(m) / 260), t, 0.55 * g * rng.uniform(0.7, 1), (w - 1) * 0.2); t += gap * (1 + rng.normal(0, 0.025)); i += 1
    return even(yard(out, 0.12), -25)


def galki(dur=9.0):
    """Галочья стая у колокольни: выше и короче вороны, переговариваются на лету."""
    out = lay(dur); t = 0.05; i = 0
    while t < dur - 1.2: x = pitch(kra(i), 1.75); add(out, far(side(one(fade(x[: int(0.24 * SR)], 0.02, 0.09)), rng.uniform(-0.7, 0.7)), 5200, 0.35), t, rng.uniform(0.3, 1)); t += rng.choice([0.16, 0.24, 0.7, 1.1]) * rng.uniform(0.8, 1.2); i += 1
    return even(out, -23)


MAKE = {
    # переход и фильм
    'vecher': (vecher, -24, 88), 'noch': (noch, -31, 88), 'petuhi': (petuhi, -23, 88), 'zhrebiy': (zhrebiy, None, 88),
    # три ответа
    'f-tesno': (f_tesno, -35, 72), 'osen': (osen, -25, 96), 'zamelo': (zamelo, -23, 96), 'kapel': (kapel, -25, 88),
    'r-topory': (r_topory, None, 80), 'r-derevo': (r_derevo, None, 88), 'r-pole': (r_pole, -29, 80),
    's-sruby': (s_sruby, None, 80), 's-dveri': (s_dveri, None, 88), 's-osyp': (s_osyp, None, 80),
    'd-sani': (d_sani, None, 88), 'd-stuk': (d_stuk, None, 72), 'd-petuhi': (d_petuhi, None, 80),
    # октябрь в деревне
    'listva-suhaya': (listva_suhaya, -24, 96), 'cepy-1': (lambda: cepy(9.0, 3), None, 72), 'cepy-2': (lambda: cepy(12.0, 2), None, 72), 'galki': (galki, None, 80),
}

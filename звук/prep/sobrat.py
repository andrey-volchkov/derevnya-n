# Собирает все звуки (август 1898, май 1800 и декабрь 1812 года) в папку ../sounds. Запуск: python sobrat.py [имя звука ...]
# Нужны ffmpeg, numpy, scipy и копии открытых собраний (адреса и условия в ../ИСТОЧНИКИ.md).
import glob
import os
import sys
import numpy as np
from lib import SR, band, bed, clean, fade, gate, level, loud, modes, noise, pitch, put, read, rng, save, slow
from scipy.signal import fftconvolve
import sdelat as S

HOME = os.environ.get('ZVUK_SRC', '/home/user')
ESC = HOME + '/karolpiczak/esc-50/audio/'
AD = HOME + '/0ad/0ad/binaries/data/mods/public/audio/'
BL = HOME + '/rafaelmardojai/blanket/data/resources/sounds/'
IA = HOME + '/archive.org/'  # файлы с archive.org, адреса в ../ИСТОЧНИКИ.md
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'sounds')


def esc(key, a=0.0, d=None): return read(glob.glob(f'{ESC}{key}-*.wav')[0], a, d)
def one(x): return x / np.abs(x).max()


def voice(key, a=0.0, d=None, lo=120, hi=None, under=24, k=1.0, db=-20.0, tail=0.25):
    """Одиночный голос: вырезать, убрать гул снизу и шум вокруг, выровнять."""
    x = gate(band(esc(key, a, d), lo, hi), under); e = np.abs(x) > np.abs(x).max() * 0.012; w = np.flatnonzero(e)
    x = x[max(0, w[0] - int(0.03 * SR)): w[-1] + int(0.1 * SR)]; return loud(fade(pitch(x, k) if k != 1 else x, 0.015, tail), db)


def creaks(): return [one(fade(gate(band(esc('1-51805-' + k, a, 0.9), 250), 26), 0.03, 0.15)) for k, a in (('A', 1.7), ('B', 2.2), ('E', 0.8))]


def hoofs():
    x = band(read(AD + 'ambient/building/amb_port_21.ogg', 16.2, 2.9), 90)
    return [one(fade(x[int((t - 0.02) * SR):int((t + 0.26) * SR)], 0.006, 0.1)) for t in (0.205, 0.54, 0.872, 1.205, 1.55)]


def walk(dur, gap, trot=False):
    H = hoofs(); out = np.zeros(int(dur * SR)); t = 0.05; i = 0
    while t < dur - 0.4:
        put(out, pitch(H[(i * 2 + int(rng.integers(2))) % 5], rng.uniform(0.94, 1.05)), t, (1 if i % 2 == 0 else 0.75) * rng.uniform(0.8, 1.1))
        if trot: put(out, H[(i + 1) % 5], t + 0.028, 0.5)
        t += gap * (1 + rng.normal(0, 0.03)); i += 1
    return out


def voz(dur=16.0):
    """Гружёный воз шагом: копыта настоящие, гул колёс, стук кузова и скрип оси добавлены."""
    n = int(dur * SR); C = creaks(); roll = band(noise(n, 0.8), 45, 330); roll = roll / roll.std() * slow(n, 1.5, 0.4, 1); grit = band(noise(n, 0.3), 900, 4200); grit = grit / grit.std() * slow(n, 2.5, 0.2, 1)
    out = walk(dur, 0.32) + roll * 0.05 + grit * 0.010 + S.rattle(dur, 4) * 0.12; t = 0.7
    while t < dur - 1.2: put(out, C[int(rng.integers(3))], t, rng.uniform(0.10, 0.2)); t += 2.32 * (1 + rng.normal(0, 0.03))
    return out


def brichka(dur=12.0):
    n = int(dur * SR); roll = band(noise(n, 0.7), 70, 480); roll = roll / roll.std() * slow(n, 2.4, 0.4, 1)
    return walk(dur, 0.36, True) * 0.9 + roll * 0.05 + S.rattle(dur, 7, 260, 1300) * 0.08 + S.jingle(dur, 0.72) * 0.16


def kolokol():
    """Удар снят с настоящих часов на колокольне и опущен ниже. Хвост чуть продлён его же тонами: длинный гул издали похож на гудок поезда."""
    x = pitch(esc('5-219044-A', 1.52, 3.45), 0.68); dur = 8.0; out = np.zeros(int(dur * SR)); put(out, fade(x, 0.001, 2.2), 0)
    f = np.array([525, 678, 1147, 1710]) * 0.68; T = S.modes(f, [1, 0.8, 0.5, 0.25], [6, 4.5, 3.2, 2], dur, detune=0.8)
    k = np.minimum(1, np.arange(len(out)) / (1.6 * SR)); a = int(1.8 * SR); b = int(2.4 * SR); g = np.std(out[a:b]) / np.std(T[a:b])
    return fade(out + T[: len(out)] * k * g * 0.6, 0.002, 3)


def kuznica(dur):
    M = {k: fade(one(read(AD + f'resource/mining/mine_metal_{k}.ogg')), 0.002, 0.1) for k in ('01', '19', '17', '18')}; out = np.zeros(int(dur * SR)); t = 0.05
    while t < dur - 1.5:
        put(out, band(M['19' if rng.random() < 0.5 else '17'], None, 2600), t, rng.uniform(0.85, 1.1)); put(out, pitch(M['01'], 0.93), t + 0.47 + rng.normal(0, 0.02), rng.uniform(0.35, 0.5))
        if rng.random() < 0.45: put(out, pitch(M['18'], 0.95), t + 0.68 + rng.normal(0, 0.015), 0.2)
        t += 1.04 + rng.normal(0, 0.04)
    return fade(out, 0.005, 0.5)


def stuki():
    x = esc('5-251426-A'); e = np.abs(x); P = []
    while e.max() > 0.35 and len(P) < 5: i = int(e.argmax()); P.append(one(fade(x[max(0, i - 400): i + int(0.2 * SR)], 0.003, 0.1))); e[max(0, i - 6000): i + 9000] = 0
    return P


def kolodec():
    """Журавль скрипит, ведро шлёпается, потом льют воду."""
    C = creaks(); out = np.zeros(int(9.5 * SR)); put(out, pitch(C[0], 0.85), 0.05, 0.45); put(out, pitch(C[1], 0.8), 1.3, 0.45); put(out, one(esc('3-164593-A')), 2.7, 0.7); put(out, pitch(C[2], 0.82), 4.1, 0.45); put(out, one(fade(gate(band(esc('3-142349-A', 0, 3.4), 200), 26), 0.1, 0.5)), 5.7, 0.6); return fade(out, 0.02, 0.4)


def gusi(a, d): return loud(fade(gate(band(read(IA + 'LS114536.mp3', a, d), 260), 30), 0.03, 0.3))


def pesnya(a, d):
    """Хор с пластинки 1907 года. Поют далеко в поле, поэтому низ и верх срезаны, а хрип пластинки убран, сколько можно."""
    return loud(fade(band(clean(read(IA + 'Travkin_Folk_Chorus-Growing_Up-1907.wav', a, d)), 190, 4000), 0.4, 1.2))


def trezvon():
    """Настоящий звон православной церкви. Гул города под ним срезан."""
    return fade(band(read(IA + 'AMBRlgnOrthodoxChurchBellsRingingAVedeneevStCatherineSPb.mp3', 22.95, 27), 330), 0.02, 5)


def stereo(path, a, d, lo=None, hi=None): return fade(band(read(path, a, d, 2), lo, hi), 0.05, 0.05)
def spread(x, ms=17): d = int(SR * ms / 1000); return np.stack([x, np.roll(x, d)], 1)


# ---------------------------------------------------------------- май 1800 года
def solovey(a, d): return loud(fade(gate(band(read(IA + 'brechtngaleplanetram.mp3', a, d), 1100, 10000), 30), 0.05, 0.4))


def kukushka(n):
    """Кукушка сделана кодом: два свиста, 622 и 515 герц, как у живой. Свободной чистой записи не нашлось."""
    out = np.zeros(int((1.32 * n + 0.6) * SR))
    for i in range(n):
        for t, f, d, g in ((0, 622, 0.24, 1), (0.34, 515, 0.36, 0.85)):
            m = int(d * SR); u = np.arange(m) / SR; k = 1 + 0.035 * np.exp(-u * 45) - 0.02 * (u / d) ** 2; ph = 2 * np.pi * np.cumsum(f * k * rng.uniform(0.995, 1.005)) / SR
            put(out, fade((np.sin(ph) + 0.10 * np.sin(2 * ph + 0.4) + 0.035 * np.sin(3 * ph)) * (1 + 0.05 * band(noise(m, 1), 8, 60)) + band(noise(m, 0.4), f * 0.8, f * 1.7) * 0.05, 0.045, 0.11), 0.05 + 1.32 * i + t + rng.normal(0, 0.012), g * rng.uniform(0.9, 1))
    far = out.copy(); [put(out, band(far, 300, 1100), d, a) for d, a in ((0.09, 0.2), (0.17, 0.15), (0.29, 0.1), (0.46, 0.06))]; return loud(fade(out, 0.02, 0.3))


def lyagushki_hor(dur=24):
    """Хор у воды: шесть разных лягушек вперемешку, каждая со своей громкостью."""
    out = np.zeros(int(dur * SR)); F = [one(fade(gate(band(esc(k), 350, 6500), 20), 0.08, 0.3)) for k in ('1-18755-A', '1-31836-A', '2-32515-A', '2-32834-A', '2-52085-A', '3-102908-A')]
    for i, f in enumerate(F):
        t = i * 0.7
        while t < dur - 5: put(out, pitch(f, rng.uniform(0.93, 1.06)), t, (0.7, 0.5, 0.6, 0.45, 0.6, 0.3)[i] * rng.uniform(0.6, 1)); t += 4.6 + rng.uniform(0, 3.5)
    return fade(out, 0.5, 0.8)


def malyj():
    """Колокол маленькой деревянной церкви: тот же удар, что у большого, но выше и короче."""
    x = pitch(esc('5-219044-A', 1.52, 3.45), 1.22); dur = 4.2; out = np.zeros(int(dur * SR)); put(out, fade(x, 0.001, 1.4), 0)
    T = S.modes(np.array([525, 678, 1147, 1710]) * 1.22, [1, 0.7, 0.45, 0.2], [3.2, 2.6, 1.8, 1.1], dur, detune=1.1); k = np.minimum(1, np.arange(len(out)) / (0.9 * SR))
    a = int(1.0 * SR); b = int(1.5 * SR); return fade(out + T[: len(out)] * k * np.std(out[a:b]) / np.std(T[a:b]) * 0.55, 0.002, 1.5)


def hoe(k, soft=0.004): return one(fade(band(read(AD + f'resource/farming/hoe_{k}.ogg'), 90, 7000), soft, 0.06))


def pahar(dur=18.0):
    """Лошадь шагом по мягкой земле, лемех рвёт дёрн, скрипит хомут. Копыта и земля настоящие, шорох пласта добавлен."""
    n = int(dur * SR); C = creaks(); H = [one(band(h, 60, 520)) for h in hoofs()]; out = np.zeros(n); t = 0.1; i = 0
    while t < dur - 0.6: put(out, pitch(H[(i * 2) % 5], rng.uniform(0.7, 0.8)), t, (0.75 if i % 2 else 1) * rng.uniform(0.75, 1)); t += 0.52 * (1 + rng.normal(0, 0.05)); i += 1
    turf = band(noise(n, 0.7), 160, 2600); out += turf / turf.std() * slow(n, 1.6, 0.25, 1) * 0.02; t = 0.4
    while t < dur - 1.6: put(out, pitch(hoe(('11', '13', '15')[int(rng.integers(3))]), rng.uniform(0.75, 0.95)), t, rng.uniform(0.25, 0.45)); t += rng.uniform(0.9, 1.7)
    t = 1.2
    while t < dur - 1.2: put(out, pitch(C[int(rng.integers(3))], 1.15), t, rng.uniform(0.05, 0.11)); t += rng.uniform(1.6, 3.2)
    return fade(out, 0.4, 0.4)


def zastup(k, low=0.9):
    """Заступ режет дёрн, потом ком ложится рядом. Только настоящая земля: добавленный глухой удар звучал как взрыв."""
    out = np.zeros(int(2.3 * SR)); put(out, pitch(hoe(k, 0.05), low), 0.02, 0.9); put(out, band(pitch(hoe('14', 0.05), low * 0.8), None, 3500), 1.25, 0.4); return loud(fade(out, 0.004, 0.3), -23)


def shodka(dur=20.0):
    """Гул сходки. Много мужских голосов и несколько женских сразу, на древних языках, поэтому слов не разобрать."""
    P = [p for p in sorted(glob.glob(AD + 'voice/*/civ/civ_*male_*.ogg')) if not any(w in p for w in ('attack', 'fight', 'march', 'heal'))]; M = [p for p in P if 'female' not in p]; W = [p for p in P if 'female' in p]
    out = np.zeros(int(dur * SR))
    for v in range(15):  # пятнадцать человек, каждый говорит со своими паузами
        t = rng.uniform(0, 2.5); k = rng.uniform(0.84, 0.97); g = rng.uniform(0.35, 1); src = W if v % 5 == 4 else M
        while t < dur - 2.5: x = fade(band(read(src[int(rng.integers(len(src)))]), 130, 2600), 0.03, 0.08); x = pitch(x / (level(x, 60).max() + 1e-9), k); put(out, x, t, g); t += len(x) / SR + rng.uniform(0.05, 1.8)
    wet = np.zeros(len(out)); [put(wet, band(out, 200, 1700), d, a) for d, a in ((0.023, 0.5), (0.061, 0.4), (0.107, 0.28), (0.17, 0.16))]
    return fade(band(out, None, 2300) * 0.7 + wet, 0.6, 0.8)


def vedro(ovrag):
    """Ведро: стукнуло о сруб, шлёпнулось в воду, подняли, льётся. В овраге короче и с откликом от склонов."""
    out = np.zeros(int((6.5 if ovrag else 8.5) * SR)); K = stuki(); C = creaks(); pour = one(fade(gate(band(esc('3-142349-A', 0, 2.6), 250), 26), 0.1, 0.5)); t = 0.05
    if not ovrag: put(out, pitch(C[0], 0.85), 0.05, 0.4); t = 1.4
    put(out, pitch(K[0], 0.9), t, 0.5); put(out, pitch(K[1 % len(K)], 0.8), t + 0.45, 0.35); put(out, one(esc('3-164593-A')), t + 1.0, 0.75)
    if not ovrag: put(out, pitch(C[2], 0.82), t + 2.5, 0.4)
    put(out, pour, len(out) / SR - 3.0, 0.55); dry = out.copy()
    for d, a in ((0.13, 0.42), (0.24, 0.3), (0.41, 0.18), (0.63, 0.1)) if ovrag else ((0.012, 0.35), (0.026, 0.25)): put(out, band(dry, 180, 3000), d, a)
    return fade(out, 0.02, 0.4)


# ---------------------------------------------------------------- декабрь 1812 года
def peaks(x, n, a=0.1, d=0.42, gap=0.45):
    """Самые громкие места записи, вырезанные по одному: шаги, удары."""
    e = level(x, 30).copy(); P = []
    while len(P) < n and e.max() > 0: i = int(e.argmax()); P.append(one(fade(x[max(0, i - int(a * SR)): i + int(d * SR)], 0.02, 0.15))); e[max(0, i - int(gap * SR)): i + int(gap * SR)] = 0
    return P


def sneg(): return [p for k in ('3-94343-A', '4-117627-A', '4-218304-B', '5-243025-A', '5-244310-A') for p in peaks(band(esc(k), 250, 7500), 4)]


def zima(dur=28.0):
    """Зимний ветер: ниже и острее летнего, без травы, с тихим свистом в щелях."""
    n = int(dur * SR); g = slow(n, 0.16, 0.3, 1); L = []
    for _ in range(2):
        air = band(noise(n, 0.65), 140, 900, 1); dust = band(noise(n, 0.25), 2200, 6500, 1); w = band(noise(n, 0.4), 430, 520, 2) * slow(n, 0.3) + band(noise(n, 0.4), 640, 730, 2) * slow(n, 0.23)
        L.append(air / air.std() * g + dust / dust.std() * g ** 3 * 0.07 + w / w.std() * g ** 2 * 0.22)
    return np.stack(L, 1)


def perehod(dur=30.0):
    """Ветер на высоте для перехода 1800 → 1812: тихий и тёплый, к середине крепчает, с двадцатой секунды ровная зима."""
    n = int(dur * SR); t = np.arange(n) / SR; up = np.clip(t / 20, 0, 1) ** 1.6; soft = S.wind(dur); z = zima(dur); soft = soft / soft.std(); z = z / z.std()
    return fade(soft * (0.28 * (1 - up))[:, None] + z * (0.12 + 0.88 * up)[:, None] * np.minimum(1, t / 3)[:, None], 1.0, 2.5)


def pushka(k, cut, low, dur=6.5):
    """Дальний выстрел: удар грома без верха и густой раскат после него. Чем меньше cut, тем дальше. Ниже 45 Гц срезано: ноутбук это не играет, только хрипит."""
    x = band(pitch(band(esc(k), 45), low), 45, cut); i = int(level(x, 60).argmax()); x = one(fade(x[max(0, i - int(0.1 * SR)):][: int(2.2 * SR)], 0.02, 1.5)); out = np.zeros(int(dur * SR)); put(out, x, 0.02)
    n = int(4.5 * SR); u = np.arange(n) / SR; tail = band(noise(n, 0.5), 50, cut * 0.8) * np.exp(-u * 1.1) * np.minimum(1, u / 0.25) * slow(n, 2.2, 0.35, 1)
    roll = fftconvolve(x, tail)[: len(out) - int(0.1 * SR)]; put(out, one(roll), 0.1, 0.55); return loud(fade(out, 0.01, 2), -20)


def raskat(dur=14.0):
    out = np.zeros(int(dur * SR)); B = [pushka('2-39945-A', 520, 0.8), pushka('1-24524-A', 400, 0.75), pushka('3-103051-C', 460, 0.85)]; t = 0.0
    while t < dur - 5: put(out, B[int(rng.integers(3))], t, 0.35 + 0.65 * np.sin(np.pi * min(1, (t + 1.5) / (dur - 3)))); t += rng.uniform(0.45, 1.5)
    return fade(out, 0.3, 4)


def idut(dur, people, lean=1.0):
    """Люди идут по мёрзлому снегу не в ногу, у каждого свой шаг. lean меньше единицы: бредут."""
    H = sneg(); out = np.zeros(int(dur * SR))
    for _ in range(people):
        t = rng.uniform(0, 1); g = rng.uniform(0.25, 1); k = rng.uniform(0.82, 1.12); gap = rng.uniform(0.56, 0.72) / lean
        while t < dur - 0.7: put(out, pitch(H[int(rng.integers(len(H)))], k), t, g * rng.uniform(0.7, 1)); t += gap * (1 + rng.normal(0, 0.09))
    return out


def kashel(k, low=0.92):
    x = gate(band(esc(k), 110, 5200), 26); w = np.flatnonzero(np.abs(x) > np.abs(x).max() * 0.02); x = x[max(0, w[0] - 900): w[-1] + 4000]; return loud(fade(pitch(x[: int(2.6 * SR)], low), 0.01, 0.25))


def govor(dur, people, low, hush=1700):
    """Чужая усталая речь вполголоса. Голоса те же, что в сходке, но мужские, медленнее и глуше."""
    P = [p for p in sorted(glob.glob(AD + 'voice/latin/civ/civ_male_*.ogg')) if not any(w in p for w in ('attack', 'fight', 'march'))]; out = np.zeros(int(dur * SR))
    for _ in range(people):
        t = rng.uniform(0.3, 3); k = low * rng.uniform(0.95, 1.05); g = rng.uniform(0.4, 1)
        while t < dur - 3: x = fade(band(read(P[int(rng.integers(len(P)))]), 120, hush), 0.03, 0.1); x = pitch(x / (level(x, 60).max() + 1e-9), k); put(out, x, t, g); t += len(x) / SR + rng.uniform(1.2, 4)
    return out


def plennye(dur=26.0):
    out = idut(dur, 14, 0.82) * 0.5 + govor(dur, 3, 0.82) * 0.3
    for i, k in enumerate(('1-63679-A', '4-155650-A', '5-211197-A', '3-142604-A')): put(out, kashel(k), 2.5 + i * 5.6 + rng.uniform(0, 2), rng.uniform(1.5, 2.6))
    return fade(out, 0.8, 0.8)


def sani(dur=16.0):
    """Сани: копыта глухо по снегу, полозья шипят и повизгивают на морозе, один бубенец."""
    n = int(dur * SR); H = [one(band(h, 60, 700)) for h in hoofs()]; out = np.zeros(n); hiss = band(noise(n, 0.35), 900, 5200); out += hiss / hiss.std() * slow(n, 1.1, 0.35, 1) * 0.05; t = 0.05; i = 0
    while t < dur - 0.6: put(out, pitch(H[(i * 2) % 5], rng.uniform(0.8, 0.92)), t, rng.uniform(0.35, 0.55)); t += 0.4 * (1 + rng.normal(0, 0.04)); i += 1
    C = creaks(); t = 1.0
    while t < dur - 1.2: put(out, band(pitch(C[int(rng.integers(3))], 1.5), 900), t, rng.uniform(0.06, 0.14)); t += rng.uniform(1.4, 3)
    return out + S.jingle(dur, 0.8) * 0.05


def topor(hits):
    """Колют дрова: удар, полено разлетается, пауза."""
    K = [one(fade(band(read(AD + f'resource/lumbering/lumber_tree_{k}.ogg'), 90), 0.003, 0.15)) for k in ('01', '05', '09', '14')]; out = np.zeros(int((hits * 1.9 + 1) * SR)); t = 0.05
    for i in range(hits): put(out, K[int(rng.integers(4))], t, rng.uniform(0.8, 1)); t += rng.uniform(1.5, 2.1)
    return fade(out, 0.003, 0.3)


def dver(k=0.8): return [one(pitch(c, k)) for c in creaks()]
def stuk(low, cut=1400): return [one(band(pitch(x, low), 60, cut)) for x in stuki()]


def pustit(dur=15.0):
    """Пустили в избы: скрипят двери одна за другой, отряхивают ноги, двери закрываются, внутри бормочут и трещит печь."""
    out = np.zeros(int(dur * SR)); D = dver(); B = stuk(0.62); put(out, D[0], 0.2, 0.6); put(out, idut(6, 9, 0.9) * 0.45, 0.6); H = sneg()
    for i, t in enumerate((2.6, 2.95, 3.9, 4.2)): put(out, pitch(H[i], 0.75), t, 0.8); put(out, B[i % len(B)], t, 0.22)
    put(out, D[1], 3.2, 0.45); put(out, D[2], 5.6, 0.5); put(out, B[0], 6.7, 0.8); put(out, B[1 % len(B)], 7.7, 0.6)
    put(out, fade(govor(7.5, 5, 0.86, 650), 1, 1.5) * 0.6, 7.2); fire = band(np.concatenate([esc('1-17808-A'), esc('1-46272-A')]), 300, 4500); put(out, fade(fire / fire.std(), 1.5, 2) * 0.05, 5.8); put(out, kashel('5-208761-A'), 9.6, 0.9); return fade(out, 0.03, 1.2)


def hleb(dur=14.0):
    """Дали хлеба и проводили: торопливый гул, шаги, потом колонна трогается и уходит, кашель всё дальше."""
    n = int(dur * SR); out = np.zeros(n); put(out, fade(govor(7, 7, 0.88, 2000), 0.4, 1.8) * 0.55, 0); put(out, idut(4, 4) * 0.3, 0.3); go = idut(9.5, 14, 0.85); m = len(go); away = np.linspace(1, 0.12, m) ** 1.3; mix = np.linspace(0, 1, m)
    put(out, fade((go * (1 - mix) + band(go, None, 900) * mix) * away, 1.5, 1.5) * 0.6, 4.3); put(out, kashel('2-123896-A'), 6.2, 1.4); put(out, band(kashel('4-155650-A'), None, 1100), 10.6, 0.6); return fade(out, 0.05, 1)


def vorota(dur=14.0):
    """Закрыли ворота: створки скрипят и сходятся, засов, потом только ветер и шаги, которые уходят."""
    out = np.zeros(int(dur * SR)); D = dver(0.72); B = stuk(0.45, 900); put(out, D[0], 0.1, 0.8); put(out, D[1], 1.5, 0.75); put(out, B[0], 3.0, 1.1); put(out, B[1 % len(B)], 3.35, 0.6); put(out, stuk(0.7)[0], 4.4, 0.7)
    go = band(idut(8.5, 12, 0.72), None, 1500) * np.linspace(1, 0.1, int(8.5 * SR)); put(out, fade(go, 1, 1.5) * 0.5, 5); put(out, band(kashel('1-63679-A'), None, 1300), 7.4, 0.8); w = zima(dur).mean(1); put(out, w / w.std() * 0.045 * np.linspace(0.3, 1, len(w)), 0); return fade(out, 0.03, 1.5)


# имя: (как собрать, громкость фона или None если уже выровнено, кбит/с)
MAKE = {
    'veter': (lambda: S.wind(26), -24, 80),
    'listva': (lambda: S.leaves(22), -24, 96),
    'kuznechiki': (lambda: stereo(BL + 'summer-night.ogg', 4, 32, 900), -24, 96),
    'pticy': (lambda: stereo(BL + 'birds.ogg', 20, 44, 350), -24, 96),
    'voda': (lambda: stereo(BL + 'boat.ogg', 3, 32, 380, 7000), -24, 80),
    'muhi': (lambda: bed([fade(band(esc('1-46938-A'), 140), 0.01, 0.01), fade(band(esc('1-46938-B'), 140), 0.01, 0.01)], 14), -24, 56),
    'melnica': (lambda: S.mill(20, creaks()), -22, 72),
    'voz': (voz, -20, 80), 'brichka': (brichka, -20, 88),
    'petuh-1': (lambda: voice('5-233160-A'), None, 80), 'petuh-2': (lambda: voice('5-200339-A'), None, 80), 'petuh-3': (lambda: voice('3-163288-A'), None, 80), 'petuh-4': (lambda: voice('3-154957-A'), None, 80),
    'kury-1': (lambda: voice('3-187549-B', lo=250, under=30), None, 80), 'kury-2': (lambda: voice('4-200330-A', lo=250, under=30), None, 80), 'kury-3': (lambda: voice('3-187549-A', lo=250, under=30), None, 80),
    'korova-1': (lambda: voice('3-163727-A', lo=70), None, 72), 'korova-2': (lambda: voice('4-181955-A', lo=70, under=18), None, 72), 'korova-3': (lambda: voice('5-194899-D', lo=70), None, 72),
    'ovcy-1': (lambda: voice('5-200329-A', lo=220, under=20), None, 72), 'ovcy-2': (lambda: voice('5-200329-B', lo=220, under=20), None, 72), 'ovcy-3': (lambda: voice('5-200329-C', lo=220, under=20), None, 72),
    'svinya-1': (lambda: voice('3-257858-A', lo=80), None, 72), 'svinya-2': (lambda: voice('4-147240-A', lo=80), None, 72),
    'sobaka-1': (lambda: voice('3-180977-A', k=0.86), None, 72), 'sobaka-2': (lambda: voice('3-144028-A', k=0.9), None, 72), 'sobaka-3': (lambda: voice('4-191687-A', k=0.88), None, 72),
    'sobaka-4': (lambda: voice('2-122104-A', under=20), None, 72), 'sobaka-5': (lambda: voice('2-122104-B', k=0.92, under=20), None, 72), 'sobaka-6': (lambda: voice('3-155312-A', k=0.9), None, 72), 'sobaka-7': (lambda: voice('4-207124-A', k=0.94), None, 72), 'sobaka-8': (lambda: voice('1-59513-A', k=0.88), None, 72),
    'utki-1': (lambda: voice('4-99193-B', 0.7, 1.7, lo=200, under=34), None, 72), 'utki-2': (lambda: voice('4-99193-A', 1.2, 1.6, lo=200, under=34), None, 72),
    'lyagushki': (lambda: voice('5-237499-A', lo=250, under=28), None, 72),
    'vorony-1': (lambda: voice('1-56233-A', lo=350, under=22), None, 72), 'vorony-2': (lambda: voice('4-188287-A', lo=350), None, 72), 'vorony-3': (lambda: voice('1-75162-A', lo=350), None, 72),
    'loshad-1': (lambda: loud(fade(band(read(AD + 'interface/select/building/sel_stable.ogg'), 200), 0.02, 0.3)), None, 72), 'loshad-2': (lambda: loud(fade(band(read(AD + 'ambient/building/amb_farm_10.ogg', 9.2, 2.2), 250), 0.05, 0.4)), None, 72),
    'rebenok': (lambda: voice('4-167077-B', lo=250, hi=3200), None, 64),
    'gusi-1': (lambda: gusi(18.5, 4.1), None, 72), 'gusi-2': (lambda: gusi(22.6, 2.6), None, 72), 'gusi-3': (lambda: gusi(2.0, 3.3), None, 72), 'gusi-4': (lambda: gusi(43.1, 2.7), None, 72),
    'pesnya-1': (lambda: pesnya(73.3, 36.8), None, 64), 'pesnya-2': (lambda: pesnya(110.2, 36.8), None, 64),
    'kolokol': (kolokol, -20, 96), 'trezvon': (trezvon, -22, 88), 'kuznica-1': (lambda: kuznica(8.5), -20, 80), 'kuznica-2': (lambda: kuznica(12), -20, 80),
    'kolodec': (kolodec, -20, 72), 'valek-1': (lambda: S.beater(7, 0.78, stuki(), one(esc('3-164594-A'))), -20, 72), 'valek-2': (lambda: S.beater(11, 0.74, stuki(), one(esc('5-241846-A', 0, 2))), -20, 72),
    # май 1800 года
    'solovey-1': (lambda: solovey(20, 12), None, 80), 'solovey-2': (lambda: solovey(62, 13), None, 80), 'solovey-3': (lambda: solovey(84, 14), None, 80),
    'kukushka-1': (lambda: kukushka(7), None, 64), 'kukushka-2': (lambda: kukushka(4), None, 64), 'kukushka-3': (lambda: kukushka(11), None, 64),
    'zhavoronok': (lambda: fade(band(read(IA + '2312295339.mp3', 4, 44), 1700, 10000), 0.5, 0.5), -24, 80), 'lyagushki-hor': (lyagushki_hor, -22, 80),
    'kolokol-malyj': (malyj, -20, 88), 'pahar': (pahar, -20, 80),
    'zastup-1': (lambda: zastup('14'), None, 72), 'zastup-2': (lambda: zastup('15', 0.95), None, 72), 'zastup-3': (lambda: zastup('14', 0.78), None, 72),
    'shodka': (shodka, -22, 80), 'vedro-derevnya': (lambda: vedro(False), -20, 72), 'vedro-ovrag': (lambda: vedro(True), -20, 72),
    # декабрь 1812 года
    'veter-zima': (zima, -27, 88), 'perehod': (perehod, -29, 88),
    'pushka-1': (lambda: pushka('2-39945-A', 950, 0.9), None, 64), 'pushka-2': (lambda: pushka('1-24524-A', 650, 0.8), None, 64), 'pushka-3': (lambda: pushka('1-115521-A', 480, 0.75), None, 64), 'pushka-4': (lambda: pushka('2-39443-B', 360, 0.68), None, 64), 'raskat': (raskat, -20, 72),
    'plennye': (plennye, -21, 88), 'sani': (sani, -21, 80), 'sneg': (lambda: fade(idut(12, 2), 0.2, 0.3), -22, 72), 'topor-1': (lambda: topor(3), -20, 72), 'topor-2': (lambda: topor(5), -20, 72),
    'kashel-1': (lambda: kashel('1-63679-A'), None, 72), 'kashel-2': (lambda: kashel('4-155650-A'), None, 72), 'kashel-3': (lambda: kashel('5-211197-A'), None, 72), 'kashel-4': (lambda: kashel('3-142604-A'), None, 72),
    'pustit': (pustit, -20, 88), 'hleb': (hleb, -20, 88), 'vorota': (vorota, -17, 88),
}

if __name__ == '__main__':
    from stranicy import MAKE as MORE  # начало и живые страницы
    from god1861 import MAKE as Y1861  # май 1861 года
    from god1873 import MAKE as Y1873  # апрель 1873 года
    from god1886 import MAKE as Y1886  # октябрь 1886 года
    from prazdnik import MAKE as FEST  # праздник, август 1898 года
    from izba import MAKE as DOM  # пустая изба, переход 1886 → 1898
    from kareta import MAKE as FILM  # карета и дождь, фильм 1837 года
    from monolog import MAKE as SAID  # монолог, 1898 год
    ALL = {**MAKE, **MORE, **Y1861, **Y1873, **Y1886, **FEST, **DOM, **FILM, **SAID}
    for name in sys.argv[1:] or ALL:
        make, db, kb = ALL[name]; x = make(); x = x if db is None else loud(x, db); save(x, f'{OUT}/{name}.mp3', kb); print(f'{name:12s} {len(x) / SR:5.1f} с')

# Собирает все звуки (август 1898 и май 1800 года) в папку ../sounds. Запуск: python sobrat.py [имя звука ...]
# Нужны ffmpeg, numpy, scipy и копии открытых собраний (адреса и условия в ../ИСТОЧНИКИ.md).
import glob
import os
import sys
import numpy as np
from lib import SR, band, bed, clean, fade, gate, level, loud, modes, noise, pitch, put, read, rng, save, slow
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
}

if __name__ == '__main__':
    for name in sys.argv[1:] or MAKE:
        make, db, kb = MAKE[name]; x = make(); x = x if db is None else loud(x, db); save(x, f'{OUT}/{name}.mp3', kb); print(f'{name:12s} {len(x) / SR:5.1f} с')

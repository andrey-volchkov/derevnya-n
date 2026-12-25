# Звук 1861 года, май: переход журавли, метель, сад, пчёлы, три живые страницы. Собирает его sobrat.py, как и всё остальное.
import numpy as np
import golos as G
import sdelat as S
from lib import SR, band, bed, clean, fade, gate, level, loud, modes, noise, pitch, put, read, rng, slow
from sobrat import AD, BL, IA, creaks, dver, esc, govor, hoofs, kolokol, lyagushki_hor, one, solovey, stereo, stuki, voice, zima
from stranicy import add, even, far, flat, lay, plesk, room, shag, side, tail, yard

MEN = (G.DENIS, G.DMITRI)


def swell(n, *P):
    """Громкость по точкам (секунда, сила), переходы мягкие."""
    t, g = zip(*P); return np.interp(np.arange(n) / SR, t, g)[:, None] ** 1.5


def church(x, wet=0.5): return room(x, tail(2.6, 160, 3200, ((0.041, 0.4), (0.067, 0.35), (0.12, 0.25), (0.19, 0.18)), 0.9), wet)


# ---------------------------------------------------------------- переход 1837 → 1861
def zhuravli(dur=15.0):
    """Клин журавлей, настоящая запись: издалека, над головой и дальше. Дорога и люди под ней срезаны."""
    x = one(gate(band(read(IA + 'craneswatcherstraffced0506.mp3', 149.5, dur), 750, 6500), 17, 1.2)); n = len(x); u = np.arange(n) / SR; near = np.exp(-((u - 7.0) / 3.0) ** 2); y = side(x, (-0.75, -0.45, 0.0, 0.5, 0.8))
    out = room(band(y, None, 1700) * (1 - near)[:, None] * 0.9 + y * near[:, None], tail(1.5, 500, 2500, ((0.21, 0.3), (0.43, 0.2)), 0.6), 0.35); return fade(out * swell(n, (0, 0.1), (3, 0.3), (6.5, 1), (8, 1), (12, 0.35), (dur, 0.05)), 0.8, 2.5)


def metel(dur=18.5):
    """Ветер крепчает, вьюга, стихает. Счёт от 9-й секунды перехода: полная сила с 17-й по 21-ю, к 25-й почти ничего."""
    n = int(dur * SR); z = flat(zima(dur)); up = swell(n, (0, 0.06), (4, 0.35), (8, 1), (12, 1), (15, 0.3), (16.5, 0.1), (dur, 0.0)); how = bed([band(esc(k), 160, 1500) for k in ('5-217186-A', '5-217186-B', '5-217186-C')], dur, 1.6)
    dust = np.stack([band(noise(n, 0.2), 3000, 9000) for _ in (0, 1)], 1) * (0.3 + 0.7 * slow(n, 1.1))[:, None]; soft = S.wind(dur); soft = soft if soft.ndim == 2 else np.stack([soft, soft], 1)
    return fade(flat(z) * up * (0.75 + 0.25 * slow(n, 0.35))[:, None] + side(flat(how), (-0.6, 0.6)) * up * 0.45 + dust / dust.std() * up ** 1.4 * 0.16 + flat(soft) * swell(n, (0, 0.4), (6, 0.1), (13, 0.1), (16, 0.35), (dur, 0.0)) * 0.5, 0.8, 2)


def roy(dur, k=1.0): return bed([fade(pitch(band(esc('1-73585-A'), 150, 7000), q * k), 0.01, 0.01) for q in (1.0, 0.94, 1.05)], dur, 1.4)


def mimo(k, p, q):
    """Одна пчела пролетает мимо уха."""
    x = one(band(esc(k, 0.4, 2.6), 130, 7000)); u = np.linspace(-1, 1, len(x)); return side(fade(x * np.exp(-(u * 2.2) ** 2), 0.3, 0.5), np.linspace(p, q, 6))


def sad(dur=21.0):
    """Метель оказалась садом: пчёлы у самого лица, с пятой секунды птицы и листва, к концу отходит и отдаёт место деревне."""
    n = int(dur * SR); out = lay(dur); b = flat(roy(dur)); c = flat(roy(dur, 1.04)); L = np.stack([b, np.roll(c, 7000)], 1); add(out, L * swell(n, (0, 0.05), (1.5, 0.9), (6, 0.8), (10, 0.45), (15, 0.3), (dur, 0)), 0, 0.13)
    for k, t, p, q, g in (('1-46938-B', 0.3, -0.9, 0.7, 0.7), ('1-46938-A', 2.6, 0.9, -0.6, 0.6), ('1-46938-B', 5.6, 0.2, 1.0, 0.45), ('1-46938-A', 9.5, -0.9, -0.1, 0.3)): add(out, mimo(k, p, q), t, g)
    v = stereo(BL + 'birds.ogg', 22, min(dur, 20), 700); m = min(n, len(v)); w = np.zeros((n, 2)); w[:m] = flat(v[:m]); add(out, w * swell(n, (0, 0), (4.6, 0), (6.5, 0.9), (15, 0.7), (dur, 0)), 0, 0.16); leaf = S.leaves(dur); leaf = leaf if leaf.ndim == 2 else side(leaf, 0.2); add(out, flat(leaf) * swell(n, (0, 0), (4, 0.2), (8, 0.6), (dur, 0)), 0, 0.05)
    add(out, side(one(solovey(20, 9)), -0.5), 6.2, 0.28); return fade(out, 0.3, 4)


# ---------------------------------------------------------------- май в деревне
def pchely(dur=18.0): return fade(roy(dur) + sum_flies(dur) * 0.5, 0.3, 0.3)


def sum_flies(dur):
    out = np.zeros(int(dur * SR))
    for t in np.arange(0.8, dur - 3, 3.1): x = one(band(esc(('1-46938-B', '1-46938-A')[int(t) % 2], 0.3, 2.4), 140, 6000)); put(out, fade(x * np.hanning(len(x)) ** 2, 0.1, 0.1), t + rng.uniform(0, 1), rng.uniform(0.15, 0.4) * 0.4)
    return out


# ---------------------------------------------------------------- расписать церковь, вечер
def f_rospis(dur=44.0):
    """Тёплый вечер у церкви: ветер в листве, птицы в саду, вдали соловей, корова идёт домой."""
    n = int(dur * SR); out = lay(dur); w = S.wind(dur); w = w if w.ndim == 2 else np.stack([w, w], 1); add(out, flat(w), 0, 0.013); leaf = S.leaves(dur); leaf = leaf if leaf.ndim == 2 else side(leaf, 0.4); add(out, flat(leaf) * slow(n, 0.15, 0.2, 1)[:, None], 0, 0.014)
    v = stereo(BL + 'birds.ogg', 22, 40, 900, 5000); v = np.concatenate([v, v])[:n]; add(out, flat(v), 0, 0.010)
    add(out, far(side(one(solovey(84, 14)), 0.75), 4200, 0.8), 26, 0.12); add(out, far(side(voice('4-181955-A', lo=70, under=18), -0.7), 1100, 0.9), 13, 0.28); return out


def doska(k): return one(band(read(AD + f'resource/construction/con_wood_{k:02d}.ogg'), 110, 8000))


def r_molotok():
    """Сколачивают леса: гвоздь входит в три-четыре удара, последний ниже. Двое, один дальше."""
    out = lay(8.8)
    for t0, p, g, far_, N in ((0.05, -0.25, 1, 0, 4), (3.1, -0.2, 0.95, 0, 3), (5.7, -0.25, 1, 0, 4), (1.6, 0.5, 0.45, 1, 3), (4.7, 0.5, 0.4, 1, 3)):
        t = t0
        for i in range(N): x = pitch(doska((1, 5, 1, 10)[i % 4]), (1.02, 0.97, 0.93, 0.85)[i]); add(out, band(x, None, 2500) if far_ else x, t, g * (0.75 + 0.08 * i), p); t += 0.42 + rng.normal(0, 0.025)
    return even(yard(out, 0.3), -22)


PEN = []


def shtrih(d, k=0.6, wet=0.0, hi=7000):
    """Мазок: настоящий скрип пера по бумаге, опущенный ниже. k меньше: шире щётка. wet: сколько мокрого."""
    if not PEN: x = clean(band(read(IA + 'WeisigerFile07.mp3', 203, 60), 900, 9500), 0.12, 1.6); e = level(x, 300); PEN.append(x / (e + np.percentile(e, 60) * 0.5) ** 0.7)
    m = int((d * k + 0.05) * SR); a = int(rng.integers(SR, len(PEN[0]) - m - SR)); x = pitch(PEN[0][a: a + m], k)[: int(d * SR)]; n = len(x); u = np.arange(n) / n; x = one(band(x, 250, hi) * np.sin(np.pi * u ** 0.75) ** 0.7)
    if wet: x = x + one(band(esc('3-142349-A', 0.8, d + 0.1), 500, 5000)[:n]) * wet * np.sin(np.pi * u)
    return fade(x, 0.03, 0.08)


HUM = [('mu mu mu mu mu', [(7, 1), (7, 1), (7, 1), (7, 1), (5, 2)]), ('mu mu mu mu', [(3, 1), (3, 1), (2, 2), (0, 2)]), ('mu mu mu mu mu', [(7, 1), (7, 1), (10, 1), (7, 1), (5, 1.6)]), ('mu mu mu mu', [(3, 1), (3, 1), (2, 2), (0, 3)])]


def r_kist():
    """Скребут кистью по стене, и человек тихо мычит под нос «Во поле берёза стояла»."""
    h = G.spet(G.DMITRI, HUM, 0.46, 0.97, 0.2, rng); out = lay(max(12.5, len(h) / SR + 0.8)); add(out, one(band(h, 100, 3800, 1)), 0.7, 0.42, 0.15); t = 0.05
    while t < len(out) / SR - 1.2: d = rng.uniform(0.45, 0.8); add(out, shtrih(d), t, rng.uniform(0.4, 0.6), -0.15 + rng.uniform(-0.1, 0.1)); t += d + (rng.uniform(0.08, 0.2) if rng.random() < 0.75 else rng.uniform(0.7, 1.1))
    return even(yard(out, 0.35), -24)


def r_golosa():
    """Внизу собрались посмотреть. Слов почти не разобрать, только «ишь ты»."""
    out = lay(9.0); add(out, fade(govor(8.5, 4, 0.94, 1500), 0.5, 1.6), 0.1, 0.35, 0.4)
    for who, text, t, g, p, low in ((G.DMITRI, 'Ишь ты!', 1.0, 0.75, 0.3, 0.95), (G.DENIS, 'Ишь ты… яблоня.', 3.6, 0.6, 0.55, 0.9)): add(out, one(band(G.skazat(who, text, 1.35, low, 0.05, 0.12), 130, 3600)), t, g, p)
    return even(yard(out, 0.5), -25)


def r_kolokol():
    """Один удар большого колокола прямо над головой, долго стихает."""
    x = kolokol(); out = lay(10.5); add(out, x, 0.05, 1, 0.05); low = band(pitch(x, 0.5), 60, 900); add(out, fade(low[: int(9.5 * SR)], 0.004, 5), 0.05, 0.25, -0.05); return loud(fade(room(out, tail(1.8, 200, 2500, ((0.09, 0.3), (0.17, 0.2), (0.33, 0.12)), 0.5), 0.35), 0.003, 3.5), -23)


def r_lesa():
    """Запасной конец: мастер положил кисть в ведро, спустился по лесам и ушёл, доски поскрипывают."""
    out = lay(10.0); add(out, plesk(1), 0.05, 0.45, -0.1); add(out, one(band(pitch(stuki()[1], 0.9), 200, 5000)), 0.35, 0.25, -0.1); K = [band(pitch(c, 0.95), 500) for c in creaks()]
    for i in range(6): t = 1.5 + i * 0.72 + rng.normal(0, 0.04); add(out, one(band(pitch(doska((13, 15)[i % 2]), 0.72), 90, 2600)), t, 0.4, 0.1); add(out, K[i % 3], t + 0.08, 0.08, 0.1)
    for i in range(7): add(out, shag(i), 6.0 + i * 0.52, 0.6 * (1 - i * 0.12), 0.1 + i * 0.1)
    return even(yard(out, 0.1), -26)


# ---------------------------------------------------------------- побелить и открыть школу, синие сумерки
def f_shkola(dur=44.0):
    """Сумерки в мае: лягушки у пруда, соловей за оврагом, ветер почти лёг, где-то закрывают двор."""
    n = int(dur * SR); out = lay(dur); w = S.wind(dur); w = w if w.ndim == 2 else np.stack([w, w], 1); add(out, flat(w) * slow(n, 0.12, 0.4, 1)[:, None], 0, 0.028); add(out, far(side(flat(lyagushki_hor(dur - 0.5)), 0.6), 1600, 0.9), 0, 0.018)
    for t, a, d, p, g in ((3, 62, 13, -0.7, 0.2), (24, 20, 12, -0.65, 0.2)): add(out, far(side(one(solovey(a, d)), p), 4800, 0.7), t, g)
    add(out, far(side(voice('3-180977-A', k=0.86), 0.8), 1200, 1), 18, 0.14); return out


def k_pobelka():
    """Щётку макают в ведро с мелом, лишнее стекает, и широко водят по стене."""
    out = lay(11.0); t = 0.05
    for r in range(2):
        add(out, band(plesk(r), 300), t, 0.4, 0.3); add(out, band(plesk(r + 1), 300), t + 0.4, 0.25, 0.3); add(out, modes([610, 940, 1490], [1, 0.6, 0.3], [0.16, 0.12, 0.08], 0.3), t + 0.75, 0.07, 0.3); t += 1.3
        for i in range(4): d = rng.uniform(0.62, 0.85); add(out, shtrih(d, 0.42, 0.35, 5200), t, 0.8 * rng.uniform(0.85, 1.1), (-0.3, 0.05)[i % 2]); t += d + rng.uniform(0.08, 0.16)
        t += 0.35
    return even(yard(out, 0.25), -23)


def k_topor():
    """Рубят сруб: топор входит в бревно, щепа, потом бревно ложится в паз и его осаживают обухом."""
    K = [one(fade(band(read(AD + f'resource/lumbering/lumber_tree_{k}.ogg'), 110, 7500), 0.003, 0.15)) for k in ('01', '05', '09', '14')]; out = lay(11.0); t = 0.05
    for i in range(6): add(out, pitch(K[i % 4], 1.05), t, rng.uniform(0.7, 1), -0.2); t += rng.uniform(0.72, 0.9)
    add(out, one(pitch(creaks()[1], 0.5)), 5.4, 0.3, 0.1); add(out, one(band(pitch(doska(5), 0.5), 80, 1800)), 6.6, 0.8, 0.1)
    for i in range(3): add(out, pitch(doska((1, 10, 1)[i]), 0.72), 7.7 + i * 0.68, 0.8, 0.1)
    return even(yard(out, 0.45), -23)


def hor(text, kids=8, scale=1.35):
    """Дети хором: одна речь, пересчитанная на восемь голосов. Каждый со своей высотой и чуть не в лад."""
    import pyworld as pw
    from scipy.signal import resample_poly
    out = lay(4.5); end = 0
    for who in MEN:
        x, sr, _ = G.raw(who, text, scale); f, t = pw.harvest(x, sr, f0_floor=60, f0_ceil=420, frame_period=G.FRAME); sp = pw.cheaptrick(x, f, t, sr); ap = pw.d4c(x, f, t, sr); on = f > 0; m = np.exp(np.log(f[on]).mean())
        for i in range(kids // 2): q = f.copy(); q[on] = rng.uniform(255, 325) * (f[on] / m) ** 0.75 * (1 + 0.012 * np.sin(2 * np.pi * rng.uniform(3, 5) * t[on] + rng.uniform(0, 6))); y = pw.synthesize(q, G.bend(sp, rng.uniform(1.2, 1.32)), ap + (1 - ap) * 0.12, sr, G.FRAME); y = one(fade(resample_poly(y, SR, sr), 0.01, 0.06)); add(out, pitch(y, rng.uniform(0.992, 1.008)), 0.05 + abs(rng.normal(0, 0.022)), rng.uniform(0.5, 1), rng.uniform(-0.45, 0.45)); end = max(end, len(y) / SR)
    return out[: int(min(4.4, end + 0.25) * SR)], end


SLOGI = ('Буки, аз, ба.', 'Веди, аз, ва.', 'Глаголь, аз, га.', 'Добро, аз, да.')


def za_stenoy(x): return room(band(x, 160, 2600, 1), tail(0.4, 150, 1500, ((0.021, 0.25), (0.04, 0.2)), 0.4), 0.3)


def k_deti():
    """За стеной хором читают по складам, как учили тогда: «буки, аз, ба», «веди, аз, ва»."""
    out = lay(14.0); t = 0.05
    for s in SLOGI: x, d = hor(s); add(out, x, t, 1); t += d + 0.42
    return even(za_stenoy(out[: int((t + 0.3) * SR)]), -23)


def k_dver():
    """Хор стих. Скрипнула дверь, кто-то маленький сбежал с крыльца."""
    D = dver(1.05); out = lay(5.5); add(out, D[0], 0.05, 0.7, 0.25); add(out, D[1], 0.8, 0.45, 0.25); add(out, fade(one(band(pitch(stuki()[0], 1.0), 250, 3000)), 0.012, 0.1), 1.75, 0.12, 0.25)
    for i in range(8): add(out, pitch(shag(i), 1.18), 1.95 + i * 0.27 + rng.normal(0, 0.015), 0.5 * (1 - i * 0.1), 0.2 - i * 0.1)
    return even(yard(out, 0.12), -24)


def k_odin():
    """Запасной конец: хор стих, а один дочитывает сам, медленно, с запинкой."""
    out = lay(7.0); t = 0.05
    for s, gap in (('Добро…', 0.55), ('аз…', 0.9), ('да.', 0)): x, d = hor(s, 2, 1.45); add(out, x[:, :1].repeat(2, 1), t, 1); t += d + gap
    return even(za_stenoy(out[: int((t + 0.6) * SR)]), -25)


# ---------------------------------------------------------------- раздать деньги на лошадей, рассвет в тумане
def f_loshadi(dur=44.0):
    """Рассвет, туман: дальнее глухо, первые птицы, капает с веток, далеко отвечает петух."""
    n = int(dur * SR); out = lay(dur); v = stereo(BL + 'birds.ogg', 22, 40, 1100, 4200); v = np.concatenate([v, v])[:n]; add(out, far(flat(v), 3200, 0.8) * slow(n, 0.1, 0.5, 1)[:, None], 0, 0.013); w = S.wind(dur); w = w if w.ndim == 2 else np.stack([w, w], 1); add(out, band(flat(w), None, 900), 0, 0.020)
    for t in np.cumsum(rng.uniform(0.6, 2.4, 30)):
        if t < dur - 0.3: m = int(0.05 * SR); u = np.arange(m) / SR; add(out, np.sin(2 * np.pi * np.cumsum(rng.uniform(700, 1500) * (1 + 4 * u)) / SR) * np.exp(-u * 70), t, rng.uniform(0.004, 0.014), rng.uniform(-0.9, 0.9))
    for k, t, p, g in (('5-233160-A', 8, 0.7, 0.10), ('3-163288-A', 27, -0.75, 0.08)): add(out, far(side(voice(k), p), 1300, 1.1), t, g)
    return out


def fyrk(k):
    """Лошадь фыркнула, переступила: записи из игры как есть."""
    return one(fade(band(read(AD + f"actor/fauna/animal/horse_{('idle1', 'select3', 'idle3')[k % 3]}.ogg"), 130, 6500), 0.02, 0.25))


def l_pasutsya():
    """Две лошади в тумане: щиплют траву, жуют, фыркнула одна, потом дальняя."""
    out = lay(9.5); t = 0.3
    for i in range(9): x = one(band(read(AD + f'resource/gathering/gather_field_{(i * 5) % 24 + 1:02d}.ogg'), 350, 7000)); add(out, fade(x[: int(0.45 * SR)], 0.05, 0.12), t, rng.uniform(0.22, 0.38), (-0.35, 0.45)[i % 3 == 2]); [add(out, fade(band(x[: int(0.16 * SR)], 300, 2200), 0.03, 0.08), t + 0.5 + j * 0.3, 0.12, (-0.35, 0.45)[i % 3 == 2]) for j in range(1)]; t += rng.uniform(0.85, 1.05)
    add(out, fyrk(0), 1.9, 0.9, -0.35); add(out, fyrk(2), 6.0, 0.45, 0.5); H = [one(band(h, 60, 480)) for h in hoofs()]; add(out, H[0], 4.4, 0.35, -0.3); add(out, H[2], 4.75, 0.25, -0.3); add(out, side(band(read(IA + 'LnenAlterPostwegPferdestall.mp3', 54, 2.2), 180, 6000) * 2, 0.4), 7.0, 0.5); return even(yard(out, 0.08), -24)


def moneta(f=3900):
    """Серебряный рубль о другой: короткий чистый звон из нескольких тонов."""
    f = f * rng.uniform(0.93, 1.07); x = modes(f * np.array([1, 1.37, 1.83, 2.2]), [1, 0.8, 0.6, 0.4], [0.2, 0.15, 0.12, 0.08], 0.35); n = int(0.004 * SR); x[:n] += band(rng.normal(size=n + 600), 2500, 12000)[300:300 + n] * np.hanning(n) * 2.5; return one(x)


def l_monety():
    """Отсчитывают в ладонь: рубль за рублём, потом горсть сжали."""
    out = lay(6.0); t = 0.05
    for i in range(6): add(out, moneta(), t, rng.uniform(0.55, 0.9), 0.1); add(out, moneta(4600), t + rng.uniform(0.035, 0.06), 0.3, 0.1); t += rng.uniform(0.5, 0.66) + (0.35 if i == 3 else 0)
    for i in range(7): add(out, moneta(rng.uniform(3400, 5200)), t + 0.35 + abs(rng.normal(0, 0.13)), rng.uniform(0.15, 0.45), rng.uniform(-0.05, 0.25))
    add(out, one(band(read(AD + 'interface/select/building/sel_forge.ogg'), 900)), t + 0.3, 0.25, 0.1); return even(yard(out, 0.2), -26)


def l_kopyta(dur=11.5):
    """Лошадь ведут в поводу по мягкой дороге: идёт мимо и уходит, рядом шаги человека, звякает удило."""
    out = lay(dur); H = hoofs(); line = lambda t: np.interp(t, [0, 4.5, dur], [-0.6, 0.0, 0.75]); near = lambda t: np.interp(t, [0, 4, 6, dur], [0.45, 1, 1, 0.12]); t = 0.1; i = 0
    while t < dur - 0.6: add(out, pitch(H[(i * 2) % 5], rng.uniform(0.95, 1.0)), t, near(t) * (1 if i % 2 == 0 else 0.7) * rng.uniform(0.8, 1), line(t)); t += 0.36 * (1 + rng.normal(0, 0.04)); i += 1
    for j in range(16): add(out, shag(j), 0.25 + j * 0.66, 0.1 * near(j * 0.66), line(j * 0.66) + 0.12)
    for t in (1.4, 3.9, 6.6): add(out, S.jingle(1.2, 0.6)[: int(1.2 * SR)], t, 0.03 * near(t), line(t))
    add(out, one(band(G.skazat(G.DENIS, 'Но, пошла.', 1.35, 0.92, 0.05, 0.15), 130, 3800)), 0.7, 0.5, -0.4); add(out, fyrk(0), 5.0, 0.4, 0.1); return even(yard(out, 0.05), -26)


def l_shtukaturka():
    """Пустая церковь: посыпался песок, оторвался кусок штукатурки, рассыпался по полу, крошки ещё катятся, эхо под сводом."""
    from stranicy import kusok
    out = lay(8.5); s = band(read(AD + 'resource/foraging/leaves_11.ogg', 0.3, 1.1), 1200, 9000); add(out, one(s) * np.linspace(0.2, 1, len(s)), 0.05, 0.18, 0.2)
    for i in range(16): add(out, fade(pitch(band(kusok(('4-117627-A', '4-218304-B', '3-94344-A')[i % 3], i), 280, 7500), rng.uniform(0.8, 1.15)), 0.03, 0.12), 1.0 + abs(rng.normal(0, 0.28)), rng.uniform(0.3, 0.9) * (1 if i < 9 else 0.5), rng.uniform(-0.1, 0.4))
    for t in 1.7 + np.sort(rng.exponential(0.8, 20)):
        if t < 5.5: add(out, fade(band(pitch(doska(int(rng.integers(1, 16))), rng.uniform(1.8, 2.6)), 900), 0.001, 0.05), t, rng.uniform(0.03, 0.12), rng.uniform(-0.4, 0.6))
    return even(church(out, 0.14), -24)


def l_venik():
    """Метут веником пустой пол: шесть неспешных взмахов, крошка сыплется, потом тихо."""
    out = lay(10.0); t = 0.05
    for i in range(6):
        d = rng.uniform(0.6, 0.75); x = shtrih(d, 0.55, 0, 9000) * 0.9; y = one(band(read(AD + f'resource/foraging/leaves_{(1, 4, 7)[i % 3]:02d}.ogg', 0.4, d), 700, 9000)); put(x, fade(y, 0.15, 0.25), 0, 0.45); add(out, x, t, (1, 0.95, 0.9, 0.9, 0.75, 0.6)[i], (0.25, -0.1)[i % 2])
        for _ in range(5): m = int(0.012 * SR); add(out, band(rng.normal(size=m + 800), 1800, 8000)[400:400 + m] * np.hanning(m), t + d * rng.uniform(0.6, 1.1), 0.12, rng.uniform(-0.3, 0.3))
        t += d + rng.uniform(0.5, 0.65) + (0.5 if i == 3 else 0)
    return even(church(out, 0.10), -25)


def l_rzhet():
    """Запасной конец: лошадь заржала у ворот, из тумана ей отвечает другая."""
    a = one(band(read(AD + 'interface/select/building/sel_stable.ogg'), 200)); b = one(band(read(AD + 'actor/fauna/animal/horse_attack3.ogg'), 250)); out = lay(7.5); add(out, yard(side(fade(a, 0.02, 0.3), -0.3), 0.12), 0.05, 1); add(out, far(side(fade(pitch(b, 0.92), 0.02, 0.3), 0.7), 1500, 1), 2.6, 0.5); add(out, fyrk(2), 5.3, 0.35, -0.3); return even(out, -24)


MAKE = {
    # переход и май в деревне
    'zhuravli': (zhuravli, -23, 96), 'metel': (metel, -23, 96), 'sad': (sad, -25, 96), 'pchely': (pchely, -24, 72),
    # три страницы
    'f-rospis': (f_rospis, -31, 88), 'r-molotok': (r_molotok, None, 80), 'r-kist': (r_kist, None, 88), 'r-golosa': (r_golosa, None, 80), 'r-kolokol': (r_kolokol, None, 96), 'r-lesa': (r_lesa, None, 80),
    'f-shkola': (f_shkola, -31, 88), 'k-pobelka': (k_pobelka, None, 88), 'k-topor': (k_topor, None, 80), 'k-deti': (k_deti, None, 80), 'k-dver': (k_dver, None, 80), 'k-odin': (k_odin, None, 72),
    'f-loshadi': (f_loshadi, -31, 88), 'l-pasutsya': (l_pasutsya, None, 88), 'l-monety': (l_monety, None, 80), 'l-kopyta': (l_kopyta, None, 88), 'l-shtukaturka': (l_shtukaturka, None, 88), 'l-venik': (l_venik, None, 88), 'l-rzhet': (l_rzhet, None, 80),
}

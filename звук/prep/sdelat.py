# Звуки, которых нет в открытых записях или которые там грязные: ветер, листва, мельница, бубенцы, стук кузова, валёк.
import numpy as np
from lib import SR, band, fade, modes, noise, pitch, put, rng, slow


def wind(dur):
    """Ровный ветер в траве: без низкого гула, иначе он похож на далёкий взрыв."""
    n = int(dur * SR); gust = slow(n, 0.11, 0.45, 1); out = []
    for _ in range(2):
        air = band(noise(n, 0.55), 170, 1300, 1); grass = band(noise(n, 0.3), 1800, 7000, 1); out.append(air / air.std() * gust + grass / grass.std() * gust ** 2.5 * 0.22)
    return np.stack(out, 1)


def leaves(dur):
    n = int(dur * SR); gust = slow(n, 0.22, 0.12, 1) ** 1.6; out = []
    for _ in range(2):
        x = band(noise(n, 0.35), 1300, 9000) * gust
        # шелест: много мелких касаний листьев, а не ровное шипение
        tick = np.zeros(n); at = np.flatnonzero(rng.random(n) < 260 / SR * gust); tick[at] = rng.exponential(1, len(at)) * rng.choice([-1, 1], len(at))
        k = np.exp(-np.arange(int(0.012 * SR)) / (0.0025 * SR)); tick = band(np.convolve(tick, k)[:n], 1500, 9500)
        out.append(0.55 * x / x.std() + 0.8 * tick / tick.std())
    return np.stack(out, 1)


def rattle(dur, rate, lo=170, hi=950):
    """Деревянный кузов постукивает на колдобинах."""
    out = np.zeros(int(dur * SR)); t = 0.0
    while t < dur - 0.2:
        f = rng.uniform(lo, hi); put(out, modes([f, f * 1.62, f * 2.4], [1, 0.5, 0.25], [0.075, 0.05, 0.03], 0.15), t, rng.exponential(0.5)); t += rng.exponential(1 / rate)
    return out


def jingle(dur, stride):
    out = np.zeros(int(dur * SR)); t = 0.0; small = rng.uniform(2700, 4600, 9)
    while t < dur - 0.6:
        for _ in range(int(rng.integers(3, 7))): f = rng.choice(small); put(out, modes([f, f * 1.51, f * 2.17], [1, 0.4, 0.2], [0.22, 0.14, 0.08], 0.35), max(0, t + abs(rng.normal(0, 0.035))), rng.uniform(0.15, 0.5))
        if rng.random() < 0.5: put(out, modes([1480, 1489, 2960, 4230], [1, 0.8, 0.5, 0.25], [1.4, 1.3, 0.7, 0.4], 1.6), t + rng.uniform(0, 0.1), rng.uniform(0.25, 0.6))
        t += stride / 2 * (1 + rng.normal(0, 0.03))
    return out


def mill(dur, creaks):
    """Ветряная мельница: взмах крыла примерно раз в полторы секунды, стонет вал. Крыло слышно как мягкий вздох ветра."""
    n = int(dur * SR); t = np.arange(n) / SR; ph = np.cumsum(0.68 * (1 + 0.08 * (slow(n, 0.2) - 0.5))) / SR; blade = (0.5 + 0.5 * np.cos(2 * np.pi * ph)) ** 2
    sw = band(noise(n, 0.45), 380, 2600, 1); out = sw / sw.std() * (0.12 + blade) * 0.16; u = 0.8
    while u < dur - 2.5: put(out, pitch(creaks[int(rng.integers(len(creaks)))], rng.uniform(0.62, 0.8)), u, rng.uniform(0.3, 0.55)); u += 2.94 * (1 + rng.normal(0, 0.05))
    return out


def beater(hits, gap, knocks, splash):
    """Бабы бьют бельё вальком на мостках, потом полощут. Удар по дереву настоящий, сверху мокрый шлепок."""
    out = np.zeros(int((hits * gap + 3.6) * SR)); t = 0.05; n = int(0.16 * SR); u = np.arange(n) / SR
    for _ in range(hits):
        k = band(pitch(knocks[int(rng.integers(len(knocks)))], rng.uniform(0.8, 0.95)), 320) * 0.7; wet = band(noise(n * 3, 0.25), 600, 6500)[:n]; wet = wet / wet.std() * np.exp(-u * rng.uniform(26, 38)) * 0.3
        put(out, k, t, rng.uniform(0.6, 1)); put(out, wet, t + 0.004); t += gap * (1 + rng.normal(0, 0.09))
    put(out, splash, t + 0.3, 0.6); put(out, splash, t + 1.3, 0.4); return fade(out, 0.004, 0.6)

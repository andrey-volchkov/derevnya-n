# Общие инструменты: взять кусок записи, почистить, сложить, записать в mp3.
import os
import subprocess
import numpy as np
from scipy.ndimage import uniform_filter1d
from scipy.signal import butter, sosfiltfilt, fftconvolve, istft, resample_poly, stft

SR = 44100
rng = np.random.default_rng(1898)


def read(path, start=0.0, dur=None, ch=1):
    cmd = ['ffmpeg', '-v', 'error', '-ss', str(start), '-i', path] + (['-t', str(dur)] if dur else []) + ['-ac', str(ch), '-ar', str(SR), '-f', 'f32le', '-']
    x = np.frombuffer(subprocess.run(cmd, capture_output=True, check=True).stdout, np.float32).astype(np.float64)
    return x if ch == 1 else x.reshape(-1, ch)


def band(x, lo=None, hi=None, order=2):
    if lo: x = sosfiltfilt(butter(order, lo, 'high', fs=SR, output='sos'), x, axis=0)
    if hi: x = sosfiltfilt(butter(order, min(hi, SR / 2 - 100), 'low', fs=SR, output='sos'), x, axis=0)
    return x


def level(x, ms=20):
    n = int(SR * ms / 1000); m = x if x.ndim == 1 else x.mean(1)
    return np.sqrt(np.maximum(fftconvolve(m ** 2, np.ones(n) / n, 'same'), 1e-14))


def gate(x, under=22, soft=1.6):
    """Всё, что тише пика больше чем на under дБ, плавно уводим вниз: уходит шум чужой улицы вокруг одиночного голоса."""
    e = level(x, 40); t = e.max() * 10 ** (-under / 20); g = np.minimum(1, (e / t) ** soft)
    k = int(SR * 0.05); g = fftconvolve(g, np.hanning(k) / np.hanning(k).sum(), 'same')
    return x * np.clip(g, 0, 1)


def clean(x, floor=0.4, over=1.2):
    """Старая пластинка: срезать щелчки и приглушить ровное шипение. Сильнее нельзя: голоса начинают звенеть."""
    h = np.abs(band(x, 2500)); near = fftconvolve(h, np.ones(1323) / 1323, 'same') + 1e-9; bad = fftconvolve((h > near * 7).astype(float), np.ones(45), 'same') > 0.5
    x = x.copy(); i = np.arange(len(x)); x[bad] = np.interp(i[bad], i[~bad], x[~bad])
    f, t, Z = stft(x, SR, nperseg=2048, noverlap=1536); m = np.abs(Z); hiss = np.percentile(m[:, m.mean(0) > 0], 12, axis=1)[:, None] * over; g = np.maximum(floor, 1 - (hiss / (m + 1e-12)) ** 2)
    g = uniform_filter1d(uniform_filter1d(g, 3, axis=0), 5, axis=1); return istft(Z * g, SR, nperseg=2048, noverlap=1536)[1][: len(x)]


def fade(x, a=0.02, b=0.08):
    x = x.copy(); n = min(int(a * SR), len(x) // 2); m = min(int(b * SR), len(x) // 2)
    w = np.ones(len(x)); w[:n] = np.sin(np.linspace(0, np.pi / 2, n)) ** 2; w[len(x) - m:] = np.cos(np.linspace(0, np.pi / 2, m)) ** 2
    return x * (w if x.ndim == 1 else w[:, None])


def loud(x, db=-20.0, peak=-1.5):
    """Одинаковая громкость: по звучащей части записи, тишина между звуками не считается."""
    e = level(x, 50); r = np.sqrt(np.mean(e[e > e.max() * 0.1] ** 2)); x = x * 10 ** (db / 20) / r
    p = np.abs(x).max(); lim = 10 ** (peak / 20)
    return x if p <= lim else np.tanh(x / lim * 0.9) * lim / np.tanh(0.9 * p / lim) if p < lim * 1.6 else x * lim / p


def put(out, x, t, g=1.0):
    a = int(t * SR); b = min(len(out), a + len(x))
    if b > a >= 0: out[a:b] += x[:b - a] * g


def pitch(x, k):
    """Выше и короче при k > 1, как на пластинке."""
    q = int(round(1000 * k)); return resample_poly(x, 1000, q)


def bed(clips, length, over=1.2):
    """Длинный ровный фон из коротких кусков внахлёст."""
    out = np.zeros(int(length * SR)); t = 0.0; i = 0; n = int(over * SR)
    while t < length:
        c = clips[i % len(clips)]; c = np.roll(c, 0)[: len(c)]; w = np.ones(len(c)); w[:n] = np.sin(np.linspace(0, np.pi / 2, n)); w[-n:] = np.cos(np.linspace(0, np.pi / 2, n))
        put(out, c * w, t); t += len(c) / SR - over; i += 1
    return out


def noise(n, tilt=0.5):
    """Шум с наклоном: 0 белый, 0.5 розовый, 1 тёмный."""
    f = np.fft.rfftfreq(n, 1 / SR); f[0] = f[1]; s = (rng.normal(size=len(f)) + 1j * rng.normal(size=len(f))) * f ** -tilt
    x = np.fft.irfft(s, n); return x / x.std()


def slow(n, hz, lo=0.0, hi=1.0):
    """Медленная случайная волна между lo и hi: порывы, качание."""
    k = max(4, int(n / SR * hz * 2) + 4); p = rng.random(k); x = np.interp(np.linspace(0, k - 1, n), np.arange(k), p)
    m = int(SR / hz / 2); x = fftconvolve(np.pad(x, m, mode='edge'), np.hanning(m) / np.hanning(m).sum(), 'same')[m:-m]
    x = (x - x.min()) / (np.ptp(x) + 1e-9); return lo + (hi - lo) * x


def modes(freqs, amps, decays, dur, detune=0.0, phase=True):
    """Звон: сумма затухающих тонов. detune в герцах даёт биение, живое «дыхание» колокола."""
    t = np.arange(int(dur * SR)) / SR; x = np.zeros(len(t))
    for f, a, d in zip(freqs, amps, decays):
        for s in ((-1, 1) if detune else (0,)):
            x += a * np.exp(-t * 6.91 / d) * np.sin(2 * np.pi * (f + s * detune * (0.4 + 0.6 * rng.random())) * t + (rng.random() * 6.28 if phase else 0))
    n = int(0.0015 * SR); x[:n] *= np.linspace(0, 1, n); return x


def save(x, path, kbps):
    os.makedirs(os.path.dirname(path), exist_ok=True); ch = 1 if x.ndim == 1 else x.shape[1]
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', str(ch), '-i', '-', '-c:a', 'libmp3lame', '-b:a', f'{kbps}k', path], input=x.astype(np.float32).tobytes(), check=True)

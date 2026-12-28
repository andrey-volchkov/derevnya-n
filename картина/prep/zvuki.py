"""Звуки картины: python zvuki.py ПАПКА_ВЫХОДА. Треск огня из записи ezwa (soundbible.com/1543-Fireplace.html, общественное достояние, взята из пакета blanket в Ubuntu), ветер, собаки и лошади берутся из git-ветки сферы «Звук»."""
import os, subprocess, sys
import numpy as np
from scipy.signal import butter, sosfilt

SR = 44100; WRAP = .25      # по краям файла запас: mp3 добавляет тишину в начало, поэтому петля крутится внутри, а не по краям
FROM = 'origin/claude/project-thread-asailk'; HERE = os.path.dirname(os.path.abspath(__file__)); band = lambda x, a, b, n=2: sosfilt(butter(n, [a, b], 'band', fs=SR, output='sos'), x)


def fire(g, crackle, shift):
    """факелы: треск из живой записи камина, под ним низкое дыхание пламени, оно сделано кодом"""
    n = len(crackle) - SR; m = len(crackle); t = np.arange(m) / SR; slow = lambda f, k: np.interp(t * f, np.arange(int(m / SR * f) + 3), g.normal(size=int(m / SR * f) + 3)) * k; x = np.roll(loop(crackle, n), int(shift * SR))
    level = np.sqrt(np.convolve(x ** 2, np.ones(2205) / 2205, 'same') + 1e-9); x = x * np.clip(.055 / level, .4, 9) ** .25; x = np.tanh(x / np.percentile(np.abs(x), 99.95) * .8) * .5
    roar = band(g.normal(size=m), 45, 260) * np.exp(slow(3.1, .55) + slow(.7, .35)); flap = band(g.normal(size=m), 180, 900) * np.exp(slow(7.3, .85) + slow(1.1, .4)); return x + loop(roar / roar.std() * .010 + flap / flap.std() * .004, n)


def loop(x, n):
    """петля без шва: конец перетекает в начало"""
    f = min(SR, len(x) - n); k = np.linspace(0, np.pi / 2, f); y = x[:n].copy(); y[:f] = y[:f] * np.sin(k) + x[n:n + f] * np.cos(k); return y


def decode(path, ch, data=None): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ar', str(SR), '-ac', str(ch), '-'], input=data, capture_output=True, check=True).stdout, '<f4').reshape(-1, ch).astype(float)


def save(name, x, out, rate='96k', wrap=True):
    x = np.atleast_2d(x.T).T; w = int(WRAP * SR); x = np.concatenate([x[-w:], x, x[:w]]) if wrap else x; x = np.clip(x, -1, 1)
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', str(x.shape[1]), '-i', '-', '-b:a', rate, os.path.join(out, name + '.mp3')], input=x.astype('<f4').tobytes(), check=True); print(f'{name}: {len(x) / SR:.1f} с, наибольшая громкость {np.abs(x).max():.2f}, средняя {20 * np.log10(x.std()):.0f} дБ')


def main(out):
    os.makedirs(out, exist_ok=True); c = decode(os.path.join(HERE, 'ishod', 'fireplace.ogg'), 1)[:, 0]; [save(f'ogon-{i + 1}', fire(np.random.default_rng(1905 + i), c, 11.3 * i), out) for i in range(2)]; take = lambda k: subprocess.run(['git', '-C', HERE, 'show', f'{FROM}:звук/sounds/{k}.mp3'], capture_output=True, check=True).stdout
    x = decode('-', 2, take('veter'))[2000:-3000]; save('veter', np.c_[loop(x[:, 0], len(x) - SR), loop(x[:, 1], len(x) - SR)], out)
    for k in ('sobaka-1', 'sobaka-4', 'sobaka-6', 'loshad-1', 'loshad-2'): open(os.path.join(out, k + '.mp3'), 'wb').write(take(k))


if __name__ == '__main__': main(os.path.abspath(sys.argv[1]))

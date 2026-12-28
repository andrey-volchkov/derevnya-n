# Голоса, которых нет в записях: французский солдат, оклик по-русски, тихая песня. Говорят открытые голоса Piper, поёт голос, пересчитанный на ноты мелодии.
# Нужны пакеты piper-tts, onnx, pyworld и сами голоса (адреса и условия в ../ИСТОЧНИКИ.md): папка ZVUK_GOLOSA. Один раз: python -m piper.patch_voice_with_alignment <голос>.onnx
import os
import warnings
import numpy as np
from lib import SR, fade
from scipy.signal import resample_poly
warnings.filterwarnings('ignore')
HOME = os.environ.get('ZVUK_GOLOSA', '/tmp/w/tts'); VOICE = {}
PIERRE, GILLES, DENIS, DMITRI = ('fr_FR-upmc-medium', 1), ('fr_FR-gilles-low', None), ('ru_RU-denis-medium', None), ('ru_RU-dmitri-medium', None)
FRAME = 5.0  # мс


def raw(who, text, scale=1.2, phones=None):
    """Сказать text (или готовые звуки phones). Возвращает запись, частоту и длину каждого звука в отсчётах."""
    from piper import PiperVoice
    from piper.config import SynthesisConfig
    n, sid = who; v = VOICE.get(n) or VOICE.setdefault(n, PiperVoice.load(f'{HOME}/vits-piper-{n}/{n}.onnx')); P = [list(phones)] if phones else v.phonemize(text); X = []; L = []
    for p in P:
        ids = v.phonemes_to_ids(p); r = v.phoneme_ids_to_audio(ids, SynthesisConfig(speaker_id=sid, length_scale=scale, noise_scale=0.5, noise_w_scale=0.4), include_alignments=True)
        x, a = r if isinstance(r, tuple) else (r, None); X.append(np.asarray(x, float)); L.append((p, ids, a))
    return np.concatenate(X), v.config.sample_rate, L


def skazat(who, text, scale=1.2, low=1.0, call=0.0, breath=0.0, tune=1.0):
    """Речь. low: ниже и крупнее голос; call: конец фразы тянется вниз, как в оклике; breath: сколько придыхания, 1 это шёпот; tune: размах интонации."""
    import pyworld as pw
    x, sr, _ = raw(who, text, scale); f, t = pw.harvest(x, sr, f0_floor=60, f0_ceil=420, frame_period=FRAME); sp = pw.cheaptrick(x, f, t, sr); ap = pw.d4c(x, f, t, sr); on = f > 0
    if on.any(): m = np.exp(np.log(f[on]).mean()); f[on] = m * (f[on] / m) ** tune * low * (1 + call * np.interp(np.linspace(0, 1, len(f))[on], [0, 0.25, 1], [0, 0.6, -0.4]))
    y = pw.synthesize(f, bend(sp, low ** 0.35), ap + (1 - ap) * breath, sr, FRAME); return fade(resample_poly(y, SR, sr), 0.01, 0.06)


def bend(sp, k):
    """Сдвинуть тембр: k меньше единицы делает голос грубее."""
    n = sp.shape[1]; i = np.arange(n); j = np.minimum(i / k, n - 1); a = j.astype(int); b = np.minimum(a + 1, n - 1); w = j - a; return np.ascontiguousarray(np.exp(np.log(sp[:, a]) * (1 - w) + np.log(sp[:, b]) * w))


VOWELS = set('aeiouyøœəɛɔɑɐ')


def spet(who, lines, beat=0.6, low=1.0, breath=0.12, rng=None):
    """Спеть. lines: [(слоги звуками через пробел, [(нота в полутонах от ля 110 Гц, доли), ...])]. Гласная попадает на ноту, согласные берут время у прошлой ноты."""
    import pyworld as pw
    rng = rng or np.random.default_rng(1812); total = sum(b for _, N in lines for _, b in N) * beat + 1.5; out = np.zeros(int(total * SR)); at = 0.35
    for words, N in lines:
        syl = words.split(); assert len(syl) == len(N), (words, len(N)); P = []; who_syl = []
        for k, s in enumerate(syl): P += list(s); who_syl += [k] * len(s)
        x, sr, L = raw(who, None, 1.5, P + ['.']); p, ids, dur = L[0]; dur = np.asarray(dur, float) / sr;
        edge = np.concatenate([[0], np.cumsum(dur)]); pos = [2 + 2 * i for i in range(len(P))]  # звуки идут через один: начало, пустышка, звук, пустышка, ...
        start = [edge[i] for i in pos]; stop = start[1:] + [edge[pos[-1] + 2]]
        f, t = pw.harvest(x, sr, f0_floor=60, f0_ceil=420, frame_period=FRAME); sp = pw.cheaptrick(x, f, t, sr); ap = pw.d4c(x, f, t, sr)
        # опорные точки: время в пении -> время в речи
        T = []; S = []; note = at; F = []
        for k, (h, b) in enumerate(N):
            I = [i for i, q in enumerate(who_syl) if q == k]; v = next(i for i in I if P[i] in VOWELS); on = start[v]; first = start[I[0]]; T += [note - (on - first) * 0.9]; S += [first]
            coda = [i for i in I if i > v and P[i] not in VOWELS and P[i] not in '̃ː']; end = start[coda[0]] if coda else stop[I[-1]]; tail = (stop[I[-1]] - end) if coda else 0
            nxt = (start[next((i for i, q in enumerate(who_syl) if q == k + 1 and P[i] in VOWELS))] - start[next(i for i, q in enumerate(who_syl) if q == k + 1)]) * 0.9 if k + 1 < len(N) else 0.12
            T += [note, note + (end - on) * 0.35, max(note + (end - on) * 0.4, note + b * beat - nxt - tail)]; S += [on, on + (end - on) * 0.35, on + (end - on) * 0.8]; F.append((note, 110 * 2 ** (h / 12) * low, b * beat)); note += b * beat
        T.append(T[-1] + 0.22); S.append(stop[-1]); T = np.maximum.accumulate(np.array(T) + np.arange(len(T)) * 1e-4); S = np.maximum.accumulate(np.array(S)); a = T[0]; u = np.arange(a, T[-1], FRAME / 1000); s = np.interp(u, T, S) / (FRAME / 1000)
        i = np.clip(s.astype(int), 0, len(sp) - 1); j = np.minimum(i + 1, len(sp) - 1); w = (s - i)[:, None]; sp2 = np.exp(np.log(sp[i]) * (1 - w) + np.log(sp[j]) * w); ap2 = ap[i] * (1 - w) + ap[j] * w; voiced = f[i] > 0
        g = np.interp(u, [q[0] for q in F], np.arange(len(F))); k = np.clip(np.searchsorted([q[0] - 0.05 for q in F], u, 'right') - 1, 0, len(F) - 1); tgt = np.log([F[q][1] for q in k]); y = np.empty(len(u)); y[0] = tgt[0] - 0.05
        for q in range(1, len(u)): y[q] = y[q - 1] + (tgt[q] - y[q - 1]) * 0.13  # голос подъезжает к ноте
        since = u - np.array([F[q][0] for q in k]); wob = np.sin(2 * np.pi * 5.1 * u + rng.uniform(0, 6)) * 0.007 * np.clip((since - 0.35) / 0.4, 0, 1); drift = np.interp(u, np.arange(a, T[-1] + 1, 0.4), rng.normal(0, 0.006, len(np.arange(a, T[-1] + 1, 0.4)))); f2 = np.where(voiced, np.exp(y + wob + drift), 0.0)
        z = pw.synthesize(f2, bend(np.ascontiguousarray(sp2), low ** 0.3), np.ascontiguousarray(np.clip(ap2 + (1 - ap2) * breath, 0, 1)), sr, FRAME); z = fade(resample_poly(z, SR, sr), 0.03, 0.25); m = max(0, int(a * SR)); n = min(len(out) - m, len(z)); out[m:m + n] += z[:n]; at = note
    return out

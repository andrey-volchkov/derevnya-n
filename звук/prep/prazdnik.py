# Звук праздника 1898 года: дети плещутся в пруду днём, вечером на том берегу костёр и хоровод. Собирает его sobrat.py, как и всё остальное.
import numpy as np
from lib import SR, band, bed, clean, fade, gate, level, pitch, put, read, rng, slow
from sobrat import IA, esc, one
from stranicy import far, flat, yard


def mono(x): return x.mean(1) if x.ndim == 2 else x


def gulyanie():
    """Хоровод за водой: два других куплета с пластинки 1907 года, чуть выше и быстрее, чем их поют днём в поле. Через пруд доходит середина голосов и отзвук."""
    x = band(clean(read(IA + 'Travkin_Folk_Chorus-Growing_Up-1907.wav', 3.0, 70.3), 0.35), 230, 3600); x = pitch(x, 1.1); return fade(band(mono(far(x, 3200, 0.35)), 220, 3400)[: len(x)], 1.2, 1.2)


def koster(dur=22.0):
    """Большой костёр: ровный гул пламени и сучья, которые трещат вразнобой. До него метров сорок, поэтому острых щелчков нет."""
    burn = flat(bed([band(esc('5-186924-A'), 120, 5000), band(esc('4-181563-A'), 120, 5000)], dur)); n = len(burn); burn = burn * (0.7 + 0.3 * slow(n, 0.6)); crack = [flat(bed([np.tanh(flat(band(esc(k), 500, 7000)) / 6) for k in K], dur)) for K in (('5-193473-A', '5-193473-B'), ('4-170247-A', '1-17565-A', '5-193473-B'))]
    return fade(np.tanh((burn * 0.6 + crack[0] + crack[1] * 0.6) / 5), 1.2, 1.2)


def plyuh(k):
    """Кто-то прыгнул в воду или брызнул."""
    x = band(esc(('5-241846-A', '3-164595-A', '3-164592-A')[k % 3]), 300, 6000); i = int(level(x, 40).argmax()); return one(fade(pitch(x[max(0, i - int(0.05 * SR)): i + int(0.7 * SR)], rng.uniform(0.6, 0.8)), 0.02, 0.4))


def deti(dur=20.0):
    """Ребятишки в воде, шагов за сорок: слышно крик, смех и плеск, а слов не разобрать. Два куска одной записи внахлёст, моторка вырезана."""
    P = IA + 'westmountmunicipalpool270609.mp3'; a = bed([band(read(P, 5.0, 17.5), 450, 2800), band(read(P, 38.0, 9.5), 450, 2800)], dur, 2.0); b = np.roll(bed([band(read(P, 11.5, 12.0), 500, 2600), band(read(P, 0.3, 11.0), 500, 2600)], dur, 2.0), int(3.7 * SR))
    out = flat(a) + flat(b) * 0.7
    for i, t in enumerate((1.6, 5.9, 6.4, 11.2, 15.0, 15.6)): put(out, plyuh(i), t, rng.uniform(1.6, 2.8))
    return fade(mono(yard(np.tanh(out / 5), 0.45))[: int(dur * SR)], 1.2, 1.2)


def smeh(dur=26.0):
    """Смех у костра, с того берега: взрывы общего смеха, между ними смеются по одному. Записи разных людей, вблизи они слишком чистые, поэтому через отзвук открытого места."""
    n = int(dur * SR); out = np.zeros(n + 3 * SR); one_ = lambda k, a=0.0, d=None: one(gate(band(esc(k, a, d), 220, 4200), 26))
    # [секунда, чья запись, насколько громко, чуть выше или ниже голос]
    for t, k, g, up in ((0.6, '1-30039-A', 1.0, 1.0), (3.9, '3-152912-A', 0.55, 0.97), (6.2, '3-119459-A', 0.55, 1.0), (8.6, '1-30043-A', 0.9, 1.03), (12.1, '1-72695-A', 0.5, 1.0), (13.0, '5-263775-A', 0.45, 0.96), (16.4, '3-152997-A', 0.55, 1.02), (17.6, '1-30039-A', 0.7, 0.94), (21.0, '3-118487-A', 0.45, 1.0), (22.2, '1-30043-A', 0.75, 0.96)): put(out, fade(pitch(one_(k), up), 0.04, 0.4), t, g)
    return fade(mono(far(out, 2600, 0.6))[:n], 0.8, 1.6)


MAKE = {'smeh': (smeh, -24, 80), 'gulyanie': (gulyanie, -20, 88), 'koster': (koster, -22, 80), 'deti': (deti, -22, 80)}

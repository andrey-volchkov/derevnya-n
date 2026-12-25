# Монолог Чатского, домашняя запись, которую прислал Андрей. Сам файл лежит вне репозитория: папка zapisi рядом с собраниями, имя monolog.m4a.
import numpy as np
from lib import SR, band, fade, level, read
from sobrat import HOME

START, END = 4.52, 117.98  # до и после монолога говорят другие люди, их слова не берём


def tone(x, points):
    """Плавная правка тембра: точки (герцы, децибелы)."""
    f = np.fft.rfftfreq(len(x), 1 / SR); h, d = zip(*points); return np.fft.irfft(np.fft.rfft(x) * 10 ** (np.interp(np.log(np.maximum(f, 20)), np.log(h), d) / 20), len(x))


def chitaet():
    """Шум телефон уже убрал сам, поэтому здесь чистить почти нечего: голос глухой. Возвращаем согласные, снимаем гул снизу, тихие фразы чуть подтягиваем к громким. Паузы, вздохи и темп не тронуты."""
    x = band(read(HOME + '/zapisi/monolog.m4a', START, END - START), 95); x = tone(x, ((20, 0), (180, -1.5), (350, -3), (700, 0), (1500, 4), (2600, 8), (4200, 10), (6500, 7), (10000, 2), (16000, -6), (22050, -12)))
    e = level(x, 1400); m = np.median(e[e > e.max() * 0.1]); x = x * np.clip((m / np.maximum(e, m * 0.15)) ** 0.45, 0.7, 1.7)
    s = band(x, 5000); q = level(s, 12); t = np.percentile(q, 97); x = x - s * (1 - np.minimum(1, t / np.maximum(q, 1e-9)))  # свистящие не режут ухо
    return fade(x, 0.05, 0.25)


MAKE = {'chitaet': (chitaet, -20, 80)}

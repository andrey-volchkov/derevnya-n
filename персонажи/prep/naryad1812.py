"""Наряд зимы 1812 года: овчинные полушубки, стариков тулуп, треухи, тёплые шали крест-накрест, варежки, лапти с толстыми онучами. Поверх тех же тел, на основе 1800 года (naryad1800.py).
Отдельно с большой дороги: пленный француз в кивере и рваной шинели, второй под одеялом, и конвойный в серой шинели с ружьём."""
import numpy as np
from scipy.spatial import cKDTree
from lepka import F4, V, cap, ell, hexc, mix, smax, smin, step, unit
from naryad import CORD, FOLD, HAT, IRON, LINEN, NONE, RED, TOP, WRAP, folds, round_, tatters
from naryad1800 import GOLD, MADDER, OCHRE, Figure as Base

WOOL, WOOL2 = hexc('#d8cbb2'), hexc('#9b8c76'); FELT = hexc('#40362f'); BRASS = hexc('#d0a03c'); HIDE = hexc('#8f6a45'); GREY = hexc('#8c8880')


class Figure(Base):
    # ------------------------------------------------------------ верхняя одежда: та же рубаха, только толще, запахнута налево. Длинная ниже пояса сделана как юбка, на полосах подола, иначе полы рвутся на шаге
    def shuba(s, hem, thick=.014, puff=1.10, full_=1.2, sash=MADDER, long=False, rag=0., cloth=None, wide=0.):
        """hem: низ в долях роста; long: до щиколоток; sash: кушак, None без него; rag: на сколько оборван низ; cloth: своя ткань вместо гладкой"""
        k = s.k; J = s.J; waist = J['spine_01'][1] + .020 * k; common = dict(full_=full_, puff=puff, collar=0, trim=False, thick=thick)
        if long: s.rubaha(belt=False, tail=False, tuck=waist, **common)
        else: s.rubaha(hem=hem, **common)
        part = s.parts[-1]; plain = part['tone']; s.lines = [q for q in s.lines if q[0] != 'рубаха']; coat = s.cloth; s.coat = [part]
        hide = cloth or (lambda p, n: mix(plain(p, n), FOLD * .80, .28 + .25 * step(.2, .9, np.sin(p[:, 0] / k * 23 + 2 * np.sin(p[:, 1] / k * 19)))))
        part['tone'] = hide
        if long:
            y2 = s.b.hem['y'][2]; s.hem = hem * s.H; s.skirt('пола', waist + .012 * k, hide, TOP, thick * k * .5 + wide * k, bottom=s.hem - y2, rag=rag); s.coat.append(s.parts[-1])
        if sash is not None:
            at = waist + (-.004 if long else 0) * k; nm = 'пола' if long else 'рубаха'
            for dy in np.linspace(-.024, .020, 5): s.line(nm, round_((0, 0, 0), .2, at + dy * k, 40), .0075, sash * (1. + 5 * dy), .045)
            s.line(nm, np.array([(-.10, 0, .16), (-.112, -.10, .19), (-.108, -.22, .22)]) * k + V(0, at, 0), .0130, sash, .035)
    def over(s, *parts):
        """привязка как у вещи, поверх которой лежит эта: тогда они не расходятся"""
        parts = parts or s.coat; v = np.concatenate([q['v'] for q in parts]); w = np.concatenate([q['w'] for q in parts]); tree = cKDTree(v)
        def f(p): d, i = tree.query(p, 6); c = 1 / (d + .003) ** 2; return (w[i] * (c / c.sum(1, keepdims=True))[..., None]).sum(1)
        return f
    def meh(s, collar=.030, cuffs=True, edge=True, hem=True, tone=None):
        """овчина мехом наружу по краю: ворот валиком, пола, низ, обшлага"""
        k = s.k; J = s.J; n = J['neck_01']; coat = s.cloth; waist = s.belt; low = s.hem; short = len(s.coat) == 1; end = low if short else waist
        def fuzz(p): return (.0030 * np.sin(p[:, 0] * 210 + 3 * np.sin(p[:, 1] * 90)) * np.sin(p[:, 1] * 190 + p[:, 2] * 160) + .0020 * np.sin(p[:, 2] * 330 + p[:, 0] * 270)) * k ** .5
        def f(p):
            x, y, z = p.T; r = np.full(len(p), 9., F4); body = np.abs(x) < .27 * k; ex = np.interp(y, [low, waist, n[1]], [.070 * k, .046 * k, .012 * k])
            if edge: r = np.minimum(r, np.where(z > 0, np.abs(x - ex) - .021 * k, 9.) + 9 * ~body)
            if hem and short: r = np.minimum(r, np.abs(y - low - .016 * k) - .022 * k + 9 * (np.abs(x) > .40 * k))
            if cuffs:
                for q, sg in (('l', 1), ('r', -1)): a, h = J['lowerarm_' + q], J['hand_' + q]; r = np.minimum(r, np.where(x * sg > .25 * k, np.abs((p - h) @ unit(h - a) + .032 * k) - .022 * k, 9.))
            d = smax(coat(p) - .009 * k - fuzz(p), r, .010 * k)
            if collar: e = np.hypot(np.hypot(x / 1.10, z - n[2] - .012 * k) - .072 * k, (y - n[1] - .012 * k - .12 * (n[2] - z)) / 1.25) - collar * k - fuzz(p); d = smin(d, e, .016 * k)
            return smax(d, end - .012 * k - y, .006)
        def wool(p, m): r = np.sin(p[:, 0] * 170 + 2 * np.sin(p[:, 1] * 60)) * np.sin(p[:, 1] * 150 + p[:, 2] * 140); return mix(WOOL, WOOL2, .65 * step(-.1, .9, r) + .25 * step(.1, -.8, m[:, 1]))
        low_ = min(end, J['hand_l'][1] - .10 * k); s.add('мех', f, (-.62 * k, low_ - .04, -.26 * k), (.62 * k, n[1] + .09 * k, .34 * k), .0062 * k ** .5, tone or wool, s.over(), NONE, 1.5, lambda v: (coat(v) < .001 * k) & (v[:, 1] < n[1] - .03 * k))
    def varezhki(s, col, col2=None):
        k = s.k; J = s.J
        def f(p):
            d = np.full(len(p), 9., F4)
            for q, sg in (('l', 1), ('r', -1)): a, h = J['lowerarm_' + q], J['hand_' + q]; u = unit(h - a); far = (p - h) @ u; e = smax(s.d1(p) - (.009 + .006 * step(.01, -.05, far / k)) * k, -far - .052 * k, .006 * k); d = np.where(p[:, 0] * sg > .25 * k, e, d)
            return d
        c = np.array([J['hand_l'], J['hand_r']]); lo, hi = c.min(0) - V(.12, .26, .12) * k, c.max(0) + V(.12, .10, .16) * k; b = col * .62 if col2 is None else col2
        def tone(p, n): h = np.where(p[:, :1] > 0, J['hand_l'], J['hand_r']); return mix(col, b, (.75 if col2 is not None else .5) * step(.1, .8, np.sin(np.linalg.norm(p - h, axis=1) / k * (150 if col2 is not None else 90))))
        s.add('варежки', f, lo, hi, .0055 * k ** .5, tone, s.weights, NONE, 1.5, soft=2)
    def teplo(s, tie=.10):
        """порты с начёсом, толстые онучи до колена и лапти"""
        s.porty(tie=tie, loose=1.25); s.onuchi(); s.lapti()
    def tryapki(s):
        """ноги, обмотанные тряпьём и верёвкой: сапог под ними уже нет"""
        J, k = s.J, s.k; top = J['calf_l'][1] - .10 * k
        def f(p):
            y = p[:, 1]; lump = (.006 * np.sin(p[:, 2] / k * 60 + 1) * np.sin(p[:, 0] / k * 70) + .004 * np.sin(y / k * 110 + p[:, 0] / k * 40)) * k; d = s.d1(p) - (.015 + .012 * step(.22, .08, y / k)) * k - lump
            for q in 'lr': t, a = J['ball_' + q], J['foot_' + q]; e = ell(p, V(t[0] / k, .044, t[2] / k + .004) * k, V(.062, .050, .092) * k); e = smin(e, ell(p, V(a[0] / k, .055, a[2] / k - .006) * k, V(.052, .062, .070) * k), .05 * k) - lump; d = np.where((p[:, 0] > 0) == (q == 'l'), smin(d, e, .03 * k), d)
            return smax(smax(d, y - top, .008), -.006 - y, .004)
        def tone(p, n): a = np.arctan2(p[:, 2] - .02, np.abs(p[:, 0]) - .17 * k); return mix(mix(WRAP * .92, FOLD * .62, .75 * step(-.1, .95, np.sin(p[:, 1] / k * 120 + 1.6 * a + 2 * np.sin(p[:, 2] / k * 30)))), WOOL2 * .55, .5 * step(.05, .0, p[:, 1]))
        def w(p): z = s.weights(p, 24); m = step(.13 * k, .08 * k, p[:, 1])[:, None]; return z * (1 - m) + s.feetw(p) * m
        s.add('онучи', f, V(-.33, -.02, -.15) * k, V(.33, .56, .30) * k, .0062, tone, w, soft=5)
        for q in 'lr':
            y = np.linspace(.11 * k, top - .02 * k, 50); m = ((y - J['foot_' + q][1]) / (J['calf_' + q][1] - J['foot_' + q][1]))[:, None]; c = J['foot_' + q] + (J['calf_' + q] - J['foot_' + q]) * m; c[:, 1] = y; t = (y / k) * 20; s.line('онучи', c + .09 * k * np.stack([np.sin(t), 0 * t, np.cos(t)], -1), .0048, CORD, .026)

    # ------------------------------------------------------------ на плечах
    def shal(s, front, back, reach=.25, edge=0., thick=.016, open_=0., tone=None, dye=HAT, share=1.4, knot=False):
        """шаль или одеяло на плечах: front и back, на сколько спускается спереди и сзади; reach, докуда по руке; edge, рваный край; open_, распахнута спереди"""
        k = s.k; n = s.J['neck_01']; coat = s.cloth
        def f(p):
            x, y, z = p.T; a = np.abs(x) / k; side = step(-.03 * k, .03 * k, z); L = front * side + back * (1 - side); low = n[1] - (.07 + L * np.clip(1 - a / (reach * 1.25), 0, 1)) * k + edge * k * tatters(np.arctan2(x, z) * 1.3); d = smax(coat(p) - (thick + .003 * folds(p / k, 1.1)) * k, low - y, .008 * k); d = smax(d, (a - reach) * k, .012 * k)
            if open_: d = smax(d, np.where(z > 0, (open_ * np.clip((n[1] + .02 * k - y) / (front * k), 0, 1.3) - a) * k, -9.), .008 * k)
            return d
        cloth = tone or (lambda p, m: mix(LINEN, FOLD * .80, .6 * step(.0, .9, np.sin((np.abs(p[:, 0]) * .8 + p[:, 1]) / k * 60)) + .3 * step(.1, -.8, m[:, 1])))
        s.add('платок', f, V(-.45, 0, -.27) * k + V(0, n[1] - (back + .16) * k, 0), V(.45, 0, .30) * k + V(0, n[1] + .06 * k, 0), .0062 * k ** .5, cloth, s.over(), dye, share, lambda v: coat(v) < (thick - .010) * k)
    def krest(s, dye=HAT):
        """концы шали крест-накрест на груди и узлом на спине, как кутают детей"""
        k = s.k; n = s.J['neck_01'][1]; y1 = s.belt; coat = s.cloth; w0, slope_ = .080 * k, (.165 * k) / (n - y1)
        def f(p):
            x, y, z = p.T; t = n + .02 * k - y; r = np.full(len(p), 9., F4)
            for sg in (1, -1): r = np.minimum(r, np.abs(x * sg - w0 + slope_ * t) - .046 * k)
            r = np.maximum(r, y1 - .035 * k - y); return smax(coat(p) - (.016 + .003 * np.sin(x / k * 90 + y / k * 60)) * k, r, .010 * k)
        def tone(p, m): return mix(LINEN, FOLD * .80, .6 * step(.0, .9, np.sin((p[:, 0] + p[:, 1]) / k * 70)) + .3 * step(.1, -.8, m[:, 1]))
        s.add('платок', f, V(-.24, 0, -.24) * k + V(0, y1 - .06 * k, 0), V(.24, 0, .28) * k + V(0, n + .05 * k, 0), .0058 * k ** .5, tone, s.over(), dye, 1.5, lambda v: coat(v) < .005 * k)

    # ------------------------------------------------------------ на голове
    def treuh(s, tall=1., big=0., fur=(WOOL2 * 1.02, WOOL2 * .52)):
        """треух: суконный верх, меховой отворот, уши опущены. На своей кости (hat), её можно снять. big: на сколько велик"""
        e, hc, C, S = s.eye, s.hc, s.C, s.S; y0 = e[1] + (.042 - .3 * big) * C; tilt = lambda p: p[:, 1] - y0 - .10 * (p[:, 2] - hc[2]) + .04 * p[:, 0]
        def f(p):
            x, z = p[:, 0], p[:, 2] - hc[2]; y = tilt(p); a = np.arctan2(x, z); fuzz = (.0032 * np.sin(a * 19 + p[:, 1] * 110) + .0022 * np.sin(a * 37 - p[:, 1] * 170)) * C; hb = s.hb(p) - (big + fuzz)
            band = smax(hb - .050 * C, np.abs(y - .030 * C) - .040 * C, .030 * C); crown = smax(ell(p, (.004, y0 + .058 * C * tall, hc[2] - .010 * C), V(.102 + big, .092 * tall + big, .116 + big) * C) + .003 * folds(p, 1.5), -y, .01); d = smin(band, crown, .010)
            ear = smax(smax(hb - .032 * C, np.hypot(z + .010 * C, np.maximum(-y - .055 * S, 0)) - .046 * C, .014 * C), .045 * C - np.abs(x), .01); ear = smax(ear, y - .02 * C, .01); nape = smax(smax(hb - .020 * C, z + .035 * C, .014 * C), -y - .080 * S, .014 * C); nape = smax(nape, y - .02 * C, .01); return smin(smin(d, ear, .012), nape, .012)
        def tone(p, n): y = tilt(p); a = np.arctan2(p[:, 0], p[:, 2] - hc[2]); r = np.sin(a * 33 + np.sin(p[:, 1] * 130) * 1.6); c = mix(FOLD * 1.05, FOLD * .66, .6 * step(.0, .9, -folds(p, 1.6))); return mix(c, mix(fur[0], fur[1], .75 * step(-.3, .9, r)), step(.066 * C, .056 * C, y))
        s.furry = lambda p: tilt(p) < .060 * C; s.add('шапка', f, (-.20, y0 - .13, hc[2] - .25), (.20, y0 + (.17 + .10 * (tall - 1) + big) * C + .03, hc[2] + .22), .0054, tone, s.only('hat'), HAT, 1.5, lambda v: s.hb(v) < .007)
    def kiver(s):
        """французский кивер: чёрный войлок, козырёк, медная бляха, набок и помят. Отдельная вещь: у одного на голове, потом на снежной бабе или на снегу"""
        e, hc, C = s.eye, s.hc, s.C; y0 = e[1] + .056 * C; h = .165 * C; tilt = lambda p: p[:, 1] - y0 + .10 * (p[:, 2] - hc[2]) - .10 * p[:, 0]
        def f(p):
            x, z = p[:, 0], p[:, 2] - hc[2]; y = tilt(p); t = np.clip(y / h, 0, 1); a = np.arctan2(x, z); dent = .010 * C * np.exp(-((a - 1.1) / .5) ** 2 - ((t - .62) / .22) ** 2); r = np.hypot(x / .97, z / 1.08) - (.104 + .020 * t ** 1.5) * C + dent; d = smax(r, np.abs(y - h / 2) - h / 2, .006); d = smin(d, smax(r - .004 * C, np.minimum(np.abs(y - h + .012 * C), np.abs(y - .010 * C)) - .010 * C, .003), .002)
            q = z - .090 * C; peak = smax((np.hypot(x / (.080 * C), q / (.062 * C)) - 1) * .06 * C, np.abs(y + .30 * (z - .095 * C).clip(0, .2) + 2.2 * x ** 2) - .0044, .004); return smin(d, smax(peak, .080 * C - z, .004), .004)
        def tone(p, n):
            x, z = p[:, 0], p[:, 2] - hc[2]; y = tilt(p) / h; c = mix(FELT * 1.15, FELT * .55, .6 * step(.0, .9, -folds(p, 1.6))); c = mix(c, FELT * 1.7, .5 * step(.86, .95, y)); plate = (z > .05) & (np.hypot(x / (.036 * C), (y - .40) / .21) < 1); c = np.where(plate[:, None], mix(BRASS, BRASS * .5, .7 * step(.1, .9, np.sin(np.arctan2(x, y - .40) * 9))), c); cock = (z > .05) & (np.hypot(x / (.015 * C), (y - .86) / .09) < 1); return np.where(cock[:, None], np.where((np.hypot(x / (.008 * C), (y - .86) / .05) < 1)[:, None], hexc('#35508c'), hexc('#b03a30')), c)
        s.furry = lambda p: tilt(p) > .9 * h; s.add('кивер', f, (-.17, y0 - .06, hc[2] - .19), (.17, y0 + h + .05, hc[2] + .21), .0050, tone, s.only('hat'), NONE, 1.8, lambda v: s.hb(v) < .010)
    def furazhka(s):
        """солдатская фуражная шапка без козырька: серое сукно, жёлтый околыш внутренней стражи"""
        e, hc, C = s.eye, s.hc, s.C; y0 = e[1] + .046 * C; tilt = lambda p: p[:, 1] - y0 - .05 * (p[:, 2] - hc[2]) - .10 * p[:, 0]
        def f(p): y = tilt(p); band = smax(s.hb(p) - .022 * C, np.abs(y - .020 * C) - .028 * C, .006); return smin(band, ell(p - V(.012 * C, y0 + .070 * C, hc[2] - .004), (0, 0, 0), V(.122, .036, .134) * C) + .003 * folds(p, 1.4), .020 * C)
        def tone(p, n): y = tilt(p); return np.where(((y < .044 * C) & (y > .000))[:, None], mix(GOLD * .92, OCHRE * .85, .5 * step(.0, .9, np.sin(p[:, 0] * 90))), mix(GREY, GREY * .62, .6 * step(.0, .9, -folds(p, 1.4)) + .3 * step(.2, -.6, n[:, 1])))
        s.furry = lambda p: tilt(p) < .044 * C; s.add('кивер', f, (-.18, y0 - .06, hc[2] - .20), (.18, y0 + .15, hc[2] + .20), .0050, tone, s.only('head'), NONE, 1.6, lambda v: s.hb(v) < .006)

    # ============================================================ кто во что одет
    def muzhik(s): s.shuba(.375); s.meh(); s.teplo(); s.varezhki(HIDE); s.head(beard=2, hatted=False, long=.4); s.treuh()
    def paren(s): s.shuba(.415, .006, 1.05, 1.1, sash=OCHRE * .8); s.meh(collar=.024, edge=False, hem=False, tone=lambda p, n: mix(FOLD * .95, FOLD * .55, .6 * step(-.1, .9, np.sin(p[:, 0] * 150) * np.sin(p[:, 1] * 140 + p[:, 2] * 120)))); s.teplo(.16); s.varezhki(GREY, RED * .9); s.head(beard=0, hatted=False, hair=1.2, long=.5); s.kolpak(.135)
    def starik(s): s.shuba(.150, .020, 1.25, 1.3, sash=None, long=True, wide=.012); s.meh(collar=.044); s.fur_front(); s.onuchi(s.J['calf_l'][1] - .06 * s.k); s.lapti(); s.varezhki(HIDE * .8); s.head(beard=2, hatted=False, long=1.); s.treuh(1.22, fur=(WOOL * .95, WOOL2 * .8))
    def malchik(s): s.shuba(.300, .016, 1.25, 1.35, sash=CORD * 1.2); s.meh(collar=.030); s.teplo(.12); s.varezhki(RED * .85, LINEN); s.head(hatted=False, hair=1.1); s.treuh(1.05, .010)
    def baba(s):
        k = s.k; s.shuba(.400, .010, 1.10, 1.15, sash=MADDER); s.meh(collar=0, edge=True); top = s.belt - .03 * k
        def poneva(p, n): a = np.arctan2(p[:, 0], p[:, 2]); c = mix(hexc('#5d5a72'), hexc('#3c3a50'), .55 * step(.0, .9, np.sin(a * 11 + 2.2))); return mix(c, hexc('#a8483a'), .8 * np.maximum(step(.90, 1., np.sin(a * 13) ** 2), step(.90, 1., np.sin(p[:, 1] / k * 27) ** 2)))
        y0 = s.b.hem['y'][0]; s.skirt('юбка', y0 - .02 * k, poneva, NONE, -.012 * k, bottom=.030 * k); y2 = s.b.hem['y'][2] + .030 * k; [s.line('юбка', round_((0, 0, .01), .33 * k, y2 + dy, 110), .0085, c, .030) for dy, c in ((.026, RED), (.052, OCHRE))]
        s.onuchi(s.J['calf_l'][1] - .10 * k); s.lapti(); s.varezhki(LINEN * 1.02, RED); s.head(hair=0, beard=0, hatted=False); s.shal(.24, .32); s.platok(back=.10)
    def devochka(s):
        k = s.k; s.shuba(.160, .012, 1.25, 1.2, sash=None, long=True); s.krest(); s.onuchi(s.J['calf_l'][1] - .06 * k); s.lapti(); s.varezhki(GREY * 1.2, MADDER); s.head(hair=0, hatted=False); s.platok(back=.12)
    def fur_front(s):
        """меховой край вдоль полы и по низу длинного тулупа"""
        k = s.k; pola = s.coat[1]; tree = cKDTree(pola['v']); top = s.belt; y2 = s.hem
        for x0 in (.052, .066, .080): s.line('пола', np.array([(x0 + .030 * t, top + (y2 - top) * t, .33) for t in np.linspace(.03, 1, 14)]) * V(k, 1, k), .0105, WOOL * .98, .026)
        for dy in (.012, .030): s.line('пола', round_((0, 0, .01), .34 * k, y2 + dy * k, 100), .0105, WOOL * .98, .028)
    def shinel(s, collar, brass):
        """пуговицы в ряд, стоячий ворот"""
        k = s.k; n = s.J['neck_01']; w = s.belt
        for sg in (1, -1):
            for t in np.linspace(0, 1, 6): c = V(sg * (.050 + .016 * (1 - t)), n[1] / k - .055 - (n[1] - w) / k * .80 * t, .22) * k; s.line('рубаха', np.array([c - V(.006, 0, 0), c + V(.006, 0, 0)]), .0085, brass, .012)
        def f(p): x, y, z = p.T; r = np.hypot(x / 1.05, z - n[2] - .014 * k); return smax(np.abs(r - (.078 + .10 * (y - n[1])) * k) - .009 * k, np.abs(y - n[1] - .026 * k - .10 * (n[2] - z)) - .042 * k, .006)
        s.add('ворот', f, V(-.13, 0, -.12) * k + V(0, n[1] - .04 * k, n[2]), V(.13, 0, .15) * k + V(0, n[1] + .10 * k, n[2]), .0052, lambda p, m: mix(collar, collar * .6, .6 * step(.0, .9, -folds(p, 1.5))), s.over(), NONE, 1.3)
    def plennyi(s):
        k = s.k; s.shuba(.215, .008, 1.05, 1.15, sash=CORD, long=True, rag=.055); s.shinel(hexc('#a84a3c'), BRASS); w = s.belt; n = s.J['neck_01'][1]
        for c, r in ((V(.10, w + .13 * k, .2 * k), .030), (V(-.12, w - .30 * k, .26 * k), .036), (V(.16, w - .42 * k, .22 * k), .030)): nm = 'рубаха' if c[1] > w else 'пола'; [s.line(nm, np.array([c + V(-r * k, dy * k, 0), c + V(r * k, dy * k, 0)]), .0100, col, .020) for dy, col in ((-.018, FOLD * .55), (0, WRAP * .75), (.018, FOLD * .60))]      # заплаты
        s.porty(tie=.30); s.tryapki(); s.varezhki(WRAP * .85, FOLD * .6); s.head(beard=1, hatted=False, hair=1., long=.8, brow=1.15); s.platok(back=.09)
    def plennyi_b(s):
        k = s.k; s.shuba(.300, .004, 1., 1.05, sash=None, long=True, rag=.075)
        def blanket(p, m): y = p[:, 1] / k; band = step(.80, .95, np.sin(y * 42 + 1.)); return mix(mix(LINEN * .92, FOLD * .72, .5 * step(.0, .9, -folds(p / k, 1.2)) + .3 * step(.1, -.8, m[:, 1])), FOLD * .50, .7 * band)
        s.porty(tie=.30); s.tryapki(); s.varezhki(WRAP * .8, FOLD * .55); s.head(beard=1, hatted=False, hair=1.1, long=1.2, brow=1.15); s.shal(.36, .48, .37, .045, .020, .10, tone=blanket, share=1.2); s.platok(back=.14); s.parts[-1]['tone'] = blanket
    def konvoinyi(s):
        k = s.k; s.shuba(.190, .010, 1.05, 1.15, sash=None, long=True, cloth=lambda p, n: mix(GREY * 1.12, GREY * .66, .62 * step(.0, .95, -folds(p / k)) + .25 * step(.2, -.8, n[:, 1]))); s.shinel(OCHRE, BRASS); w = s.belt; n = s.J['neck_01'][1]
        for z in (.2, -.2):      # белый ремень через левое плечо
            for off in (-.012, 0, .012): s.line('рубаха', np.array([(.085 - .21 * t + off, n / k - .01 - (n - w) / k * t, z) for t in np.linspace(0, 1, 8)]) * k, .0090, LINEN * 1.18, .032)
        [s.line('пола', round_((0, 0, 0), .2, w + dy * k, 40), .0075, hexc('#6a5038'), .045) for dy in (-.012, .002)]; s.sapogi(); s.varezhki(GREY * .9); s.head(beard=0, hatted=True, long=.2, brow=1.1); s.furazhka()

"""Наряд 1800 года, крепостная деревня: всё домотканое. Длинные рубахи без ворота, лапти, войлочные колпаки, у баб понёва, белая намётка и кичка, старик в зипуне, дети в одних рубашках.
Отдельно ливрейный кучер. Тела, движения и краска те же, что у 1898 года (naryad.py), здесь только то, что отличается."""
import numpy as np
from lepka import V, ell, hexc, mix, smax, smin, step
from naryad import FOLD, HAT, LINEN, NONE, RED, TOP, Figure as Base, folds, round_

MADDER, OCHRE, GOLD = hexc('#9c3f2e'), hexc('#b98a44'), hexc('#d9a93c')


class Figure(Base):
    # ------------------------------------------------------------ рубаха без ворота: прямой разрез на груди, узкая красная тесьма
    def sorochka(s, hem, full_=1.15, puff=1.05, trim=True, **more):
        k = s.k; s.trim = MADDER; s.rubaha(hem=hem, full_=full_, puff=puff, collar=0, trim=False, **more); n = s.J['neck_01'][1] / k
        if trim: s.line('рубаха', np.array([(0, n - .02, .12), (0, n - .09, .15), (0, n - .17, .17)]) * k, .0060 * k, FOLD * .55, .020); s.line('рубаха', round_(s.J['neck_01'] + V(0, 0, .01), .075 * k, s.J['neck_01'][1] - .012 * k, 36), .0062 * k, MADDER, .022); s.cuffs('рубаха', (.022,))

    # ------------------------------------------------------------ зипун и ливрея: рубаха подлиннее из толстой ткани, запахнута налево
    def kaftan(s, hem, edge, sash, livery=False):
        k = s.k; J = s.J; s.rubaha(hem=hem, full_=1.35, puff=1.12 if not livery else .95, collar=.034 if livery else .016, trim=False); part = s.parts[-1]; cloth = part['tone']; n = J['neck_01'][1] / k; w = s.belt / k; h = s.hem / k; s.lines = [q for q in s.lines if q[0] != 'рубаха']
        part['tone'] = lambda p, m: mix(cloth(p, m), FOLD * .80, .35)
        for x0, x1, y0, y1 in ((.012, .055, n - .02, w + .01), (.055, .075, w - .02, h + .01)): s.line('рубаха', np.array([(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, .20) for t in np.linspace(0, 1, 9)]) * k, .0105 * k if livery else .0075 * k, edge, .030)
        for dy in np.linspace(-.022, .022, 5): s.line('рубаха', round_((0, 0, 0), .2, s.belt + dy * k, 40), .0070, sash * (1. + 4 * dy), .045)
        s.line('рубаха', np.array([(-.10, 0, .16), (-.112, -.10, .19), (-.108, -.22, .20)]) * k + V(0, s.belt, 0), .0130, sash, .035)
        if livery:
            for dy in (.010, .024): s.line('рубаха', round_(V(0, 0, .01), .27 * k, s.hem + dy * k, 90), .0065, edge, .020)
            s.line('рубаха', round_(J['neck_01'], .070 * k, J['neck_01'][1] + .020 * k, 36), .0100 * k, edge, .022); s.trim = edge; s.cuffs('рубаха', (.030, .046, .100), .060)
            for y in np.linspace(n - .10, w + .06, 5): s.line('рубаха', np.array([(x, y, .20) for x in np.linspace(-.075, .075, 7)]) * k, .0055 * k, edge, .024)      # петлицы

    # ------------------------------------------------------------ на голове
    def kolpak(s, tall=.150):
        """войлочный колпак: высокий, сужается кверху, край подвёрнут. Сидит на своей кости (hat), поэтому его можно снять, волосы под ним настоящие"""
        e, hc, C = s.eye, s.hc, s.C; y0 = e[1] + .050 * C; tilt = lambda p: p[:, 1] - y0 + .16 * (p[:, 2] - hc[2]) + .03 * p[:, 0]
        def f(p):
            y = tilt(p); t = np.clip(y / (tall * C), 0, 1.1); a = np.arctan2(p[:, 0], p[:, 2] - hc[2]); R = (.109 - .040 * t + .003 * np.sin(a * 3 + 1) * t) * C; z = p[:, 2] - hc[2] + .004 * C + .020 * C * t; cone = (np.hypot(p[:, 0] / R, z / (R * 1.13)) - 1) * R * .95 + .003 * folds(p, 1.3); cone = smax(smax(cone, y - tall * C, .030 * C), -y - .012 * C, .008)
            brim = smax((np.hypot(p[:, 0] / (.118 * C), z / (.133 * C)) - 1) * .115 * C, np.abs(y - .002 * C + .004 * C * np.sin(a * 2)) - .013 * C, .012 * C); return smin(cone, brim, .008)
        def tone(p, n): y = tilt(p); return mix(mix(LINEN * .98, FOLD * .78, .55 * step(.0, .9, -folds(p, 1.3)) + .25 * step(.2, -.7, n[:, 1])), FOLD * .60, .55 * step(.024 * C, .014 * C, y) * step(.008 * C, .016 * C, y))
        s.furry = lambda p: tilt(p) < .016 * C; s.add('шапка', f, (-.18, y0 - .06, hc[2] - .24), (.18, y0 + (tall + .05) * C, hc[2] + .22), .0052, tone, s.only('hat'), HAT, 1.6, lambda v: (s.hb(v) < .010) & (tilt(v) < .01))
    def kichka(s):
        """кичка с сорокой: твёрдый налобник приподнят надо лбом, по краю тесьма. Под ней белая намётка (platok)"""
        e, hc, C = s.eye, s.hc, s.C; y0 = e[1] + .046 * C; tilt = lambda p: p[:, 1] - y0 - .20 * (p[:, 2] - hc[2])
        def f(p):
            y = tilt(p); band = smax(s.hb(p) - .025 * C, -.010 * C - y, .010 * C); z = p[:, 2] - hc[2] - .058 * C; q = np.abs(p[:, 0]); top = (.098 + .30 * q - 4.2 * np.maximum(q / C - .052, 0) ** 2 * 6) * C; board = smax(smax((np.hypot(p[:, 0] / (.092 * C), (z + .30 * (y - .05 * C)) / (.030 * C)) - 1) * .030 * C, y - top, .010 * C), -y, .008); return smin(band, board, .022 * C)
        def tone(p, n): y = tilt(p); r = np.sin(p[:, 0] * 210) * np.sin(p[:, 1] * 210); c = mix(LINEN * .96, FOLD * .80, .55 * step(.1, .8, r)); return np.where(((y < .014 * C) & (p[:, 2] > hc[2] - .02))[:, None], mix(GOLD, OCHRE * .7, step(.0, .8, np.sin(p[:, 0] * 260))), c)
        s.furry = lambda p: tilt(p) < .014 * C; s.add('шапка', f, (-.18, y0 - .06, hc[2] - .20), (.18, y0 + .20, hc[2] + .22), .0050, tone, s.only('head'), HAT, 1.5, lambda v: s.hb(v) < .012)
    def treugolka(s):
        """треуголка с золотым галуном"""
        e, hc, C = s.eye, s.hc, s.C; y0 = e[1] + .052 * C; tilt = lambda p: p[:, 1] - y0 - .04 * (p[:, 2] - hc[2])
        def shape(p): a = np.arctan2(p[:, 0], p[:, 2] - hc[2]); u = .5 + .5 * np.cos(3 * a); y = tilt(p); r = np.hypot(p[:, 0], p[:, 2] - hc[2]); return y, r, (.112 + .078 * u ** 1.6) * C, (.080 - .022 * u) * C
        def f(p):
            y, r, R, h = shape(p); crown = smax(ell(p, (0, y0 + .010 * C, hc[2] - .004), V(.096, .078, .110) * C), -y - .004, .006); wall = smax(np.abs(r - R * (.86 + .14 * np.clip(y / h, 0, 1))) - .0060, np.maximum(y - h, -y), .005); floor_ = smax(np.abs(y - .002) - .0060, r - R * .88, .004); return smin(crown, smin(wall, floor_, .012), .010)
        def tone(p, n): y, r, R, h = shape(p); rim = (y > h - .013 * C) & (r > R * .80); return np.where(rim[:, None], mix(GOLD, OCHRE, .5 * step(.0, .8, np.sin(np.arctan2(p[:, 0], p[:, 2] - hc[2]) * 60))), mix(LINEN * .60, FOLD * .55, .6 * step(.0, .9, -folds(p, 1.4))))
        s.furry = lambda p: tilt(p) > .02 * C; s.add('шапка', f, (-.24, y0 - .05, hc[2] - .24), (.24, y0 + .13, hc[2] + .24), .0050, tone, s.only('head'), HAT, 1.7, lambda v: s.hb(v) < .008)

    # ============================================================ кто во что одет
    def muzhik(s): s.sorochka(.372, 1.2); s.porty(); s.onuchi(); s.lapti(); s.hands(); s.head(beard=2, hatted=False, long=.5); s.kolpak()
    def paren(s): s.sorochka(.405); s.porty(tie=.24); s.onuchi(); s.lapti(); s.hands(); s.head(beard=0, hatted=False, hair=1.25, long=.35)
    def starik(s): s.kaftan(.325, FOLD * .55, MADDER * .9); s.porty(tie=.26); s.onuchi(); s.lapti(); s.hands(); s.head(beard=2, bald=True, hatted=False, long=1.2)
    def malchik(s): s.sorochka(.335, 1.35, 1.1, trim=False); s.feet(s.hem + .10 * s.k); s.hands(); s.head(hatted=False, hair=1.3)
    def baba(s):
        k = s.k; J = s.J; s.trim = MADDER; s.rubaha(belt=False, puff=1.38, collar=0, tail=False, trim=False, tuck=J['spine_01'][1] + .020 * k); part = s.parts[-1]; linen = part['tone']; top = s.belt + .010 * k
        def sleeve(p, n):      # красные полики на плечах и полоса над локтем
            x = np.abs(p[:, 0]) / k; q = (((x > .165) & (x < .245)) | ((x > .300) & (x < .322))) & (p[:, 1] > s.belt + .13 * k); return np.where(q[:, None], mix(RED, MADDER * .72, .7 * step(.0, .6, np.sin(p[:, 0] / k * 260) * np.sin(p[:, 2] / k * 190 + p[:, 1] / k * 90))), linen(p, n))
        part['tone'] = sleeve; s.cuffs('рубаха', (.022, .036)); s.line('рубаха', round_(J['neck_01'] + V(0, 0, .01), .075 * k, J['neck_01'][1] - .012 * k, 36), .0065 * k, MADDER, .022)
        def poneva(p, n):      # крупная клетка
            a = np.arctan2(p[:, 0], p[:, 2]); c = mix(FOLD * .92, FOLD * .60, .55 * step(.0, .9, np.sin(a * 11 + 2.2))); return mix(c, LINEN * 1.15, .75 * np.maximum(step(.90, 1., np.sin(a * 13) ** 2), step(.90, 1., np.sin(p[:, 1] / k * 27) ** 2)))
        s.skirt('юбка', top, poneva, under=(.125 * k, .10 * k), bottom=.045 * k); y2 = s.b.hem['y'][2] + .045 * k; [s.line('юбка', round_((0, 0, .01), .33 * k, y2 + dy, 110), .0085, c, .030) for dy, c in ((.026, RED), (.050, MADDER), (.074, OCHRE))]
        s.skirt('передник', top - .004, lambda p, n: mix(LINEN * 1.10, FOLD * 1.10, .55 * step(.1, .95, np.sin(p[:, 0] * 75 + 1))), NONE, .017 * k, .125 * k, .10 * k, 1.5); y2 = s.b.hem['y'][2]; [s.line('передник', np.array([(x, y2 + dy * k, .33 * k) for x in np.linspace(-.20, .20, 20) * k]), .0085, c, .026) for dy, c in ((.128, RED), (.150, MADDER), (.200, RED), (.262, MADDER))]
        [s.line('юбка', round_((0, 0, .01), .2 * k, top - dy * k, 40), .0080, c, .040) for dy, c in ((.006, RED), (.020, OCHRE))]; s.onuchi(J['calf_l'][1] - .10 * k); s.lapti(); s.hands(); s.head(hair=0, beard=0, hatted=False); s.platok(back=.24, dye=NONE); s.kichka()
    def devochka(s):
        """одна длинная рубашка с пояском, на голове тесьма"""
        k = s.k; J = s.J; s.trim = MADDER; waist = J['spine_01'][1] + .02 * k; s.rubaha(belt=False, full_=1.1, puff=1.15, collar=0, tail=False, trim=False, tuck=waist); y2 = s.b.hem['y'][2]
        s.skirt('сарафан', waist + .012 * k, lambda p, n: mix(LINEN, FOLD, .62 * step(.0, .95, np.sin(np.arctan2(p[:, 0], p[:, 2]) * 9 + 2.2)) + .2 * step(.0, .9, -folds(p, 1.4))), TOP, .003, None, .10 * k)
        s.line('сарафан', round_((0, 0, .01), .31 * k, y2 + .10 * k + .022, 90), .0065, MADDER, .026); [s.line('сарафан', round_((0, 0, .02), .17 * k, waist + dy * k, 60), .0062, RED, .030) for dy in (.000, -.012)]; s.line('сарафан', np.array([(.07, 0, .16), (.082, -.09, .19), (.078, -.18, .20)]) * k + V(0, waist, 0), .0060, RED, .030)
        s.feet(J['foot_l'][1] + .62 * (J['calf_l'][1] - J['foot_l'][1])); s.hands(); s.head(hatted=False, plait=True); s.kosa(); e = s.eye; s.line('голова', round_(s.hc, .10, e[1] + .062 * s.S, 48), .0062, RED, .018)
    def kucher(s): s.kaftan(.300, GOLD, GOLD * V(.95, .80, .62), livery=True); s.porty(tie=.42, loose=.7, tight=True); s.sapogi(); s.hands(); s.head(beard=0, hatted=False, hair=1.2, long=.6); s.treugolka()

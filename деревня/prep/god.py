"""Деревня одного года для браузера.
    python god.py ГОД ПАПКА_КАРТЫ СПИСОК ПАПКА_ВЫХОДА
Расстановка целиком из исходников сферы «Деревня» (plan98.py, postroiki.py, village.py), здесь она только разбирается на предметы:
каждая постройка привязана к строке списка схемы/постройки.json. Пишет ГОД.bin: постройки, люди, скотина, деревья, плетни, вода, рельеф.
1886-й меняется после ответа сам, за одну зиму (src/pora.js), поэтому у него есть ещё три сборки, только то, что добавит ответ:
    python god.py 1886 ПАПКА_КАРТЫ СПИСОК ПАПКА_ВЫХОДА --otvet роща|склон|дорога
пишут 1886-roshcha.bin, 1886-sklon.bin, 1886-doroga.bin и к ним землю под снегом и весной. Обычная сборка 1886-го кладёт дальнюю землю для зимы и весны."""
import json, math, os, sys
YEAR, MAP, LIST, DEST = int(sys.argv[1]), os.path.abspath(sys.argv[2]), os.path.abspath(sys.argv[3]), os.path.abspath(sys.argv[4])
HERE = os.path.dirname(os.path.abspath(__file__)); os.environ['YEAR'] = str(YEAR); os.makedirs(DEST, exist_ok=True)
sys.path[:0] = [os.path.join(HERE, '..', '..', 'сцена', 'prep'), MAP]; sys.dont_write_bytecode = True
import numpy as np
import common as K
from common import A, lib, fbm, sm, Pack, u8, s8, srgb8, to_three, arrays, occlusion
from models import detail, euler_axes, quat
import village as V
ANSWER = sys.argv[sys.argv.index('--otvet') + 1] if '--otvet' in sys.argv else None
if YEAR == 1886: import otvet1886 as OT; OT.ready(V, ANSWER)
# Тёсовая крыша в исходнике поставлена как соломенная, толстая: доски тонкие, и между ними и верхним бревном оставалось полметра воздуха. Кладём вдоль длинных стен ещё одно бревно и опускаем скаты на него
def seat(old):
    def roof(mb, M, L, W, z0, h, over=.65, dens=60, seed=0, **kw):
        if V.ROOF[0] != 'plank': return old(mb, M, L, W, z0, h, over=over, dens=dens, seed=seed, **kw)
        M = np.asarray(M); a, b = L / 2 + over, W / 2 + over; k = h / b; z = z0 - k * over; sl, an = math.hypot(b, h), math.atan2(h, b); X = lambda q: [[1, 0, 0], [0, math.cos(q), -math.sin(q)], [0, math.sin(q), math.cos(q)]]
        st = V.R.bit_generator.state; [mb.cyl((-L / 2 - .17, q * W / 2, z0 - .1), (L / 2 + .17, q * W / 2, z0 - .1), .125, .115, 7, V.mi['grey'], V.mi['end'], M=M) for q in (-1, 1)]; V.R.bit_generator.state = st     # случайные числа те же, остальная деревня не сдвигается
        for sg in (-1, 1):
            n = int(2 * a / .24); R = np.eye(4); R[:3, :3] = X(-sg * an)
            for i in range(n): T = R.copy(); T[:3, 3] = -a + 2 * a * (i + .5) / n, sg * b / 2, z + h / 2; mb.box((0, 0, .06 + .03 * (i % 2)), (2 * a / n * .97, sl + .15 + V.R.normal(0, .05), .05), V.mi['grey'], M=M @ T)
            mb.poly([(-W / 2, z0 - .1), (W / 2, z0 - .1), (0, z0 + k * W / 2)], .1, V.mi['wood'], M=M @ lib.place(sg * (L / 2 - .05), 0, 0, math.pi / 2))
        mb.box((0, 0, z + h + .08), (2 * a + .1, .3, .12), V.mi['wood'], M=M)
    return roof
V.roof = V.A0.thatch = seat(V.roof)
V.CO['забор'] = None      # жердей к дубу нет ни в одном году: вместе с общей историей ушёл и забор между братьями
from legche import STEPS, lighter
from models import refine
import barskoe, parad
K.OUT = DEST; P, L = V.P, V.LST; STONE = barskoe.Stone(V, YEAR)      # каменная церковь и усадьба: строим сами, в исходнике они набросаны коробками

# ---------------------------------------------------------------- краски месяца: чем заменить цвета исходника
# Правило для всех лет, пока крыши соломенные: трава и склоны не жёлтые, иначе с высоты крыши в них теряются.
# grass: трава двух тонов, низина, глина в овраге. turf: какую долю оврага затянуло травой. Поля: рожь, залежь или жнивьё, конопля, гречиха, пар, овёс, картошка, клевер
MONTH = {1800: 'май', 1812: 'декабрь', 1861: 'май', 1873: 'апрель', 1886: 'октябрь'}.get(YEAR, 'август'); WINTER = MONTH == 'декабрь'; STONE.look = MONTH
PAINTS = {
    # май: озимая рожь зелёная, овёс взошёл, конопля и гречиха только посеяны
    'май': dict(grass=('#547d33', '#76984b', '#478038', '#6a5142'), turf=.85, crops=dict(rye='#4f8549', stub='#749052', hemp='#66593d', buck='#725a42', fallow='#46362b', oat='#7c8c56', potato='#669660', clover='#6b9750')),
    # апрель, пахота: чёрная земля полосами и яркая озимь между ними, трава только пошла, в ней ещё прошлогодняя
    'апрель': dict(grass=('#5c7a37', '#7f8a4c', '#4d7a3c', '#6a5142'), turf=.7, crops=dict(rye='#4f8a45', stub='#7d7552', hemp='#3f2f26', buck='#46342a', fallow='#6f7a4a', oat='#3a2b23', potato='#4a382d', clover='#5f8a49')),
    # август, жатва: несжатая рожь густого золота, как на картинке «5 натура 1898», жнивьё бурое, а не соломенное
    'август': dict(grass=('#527434', '#75874a', '#4d7436', '#7a5e47'), turf=.6, crops=dict(rye='#b3935a', stub='#a08767', hemp='#4c7436', buck='#c9a59b', fallow='#3a2c23', oat='#a2a266', potato='#557a3e', clover='#6d8a4d')),
    # октябрь: всё убрано. Пашня поднята под зиму, жнивьё серо-бурое, одна озимь яркая. Трава блёклая, но не жёлтая: жёлтые только крыши
    'октябрь': dict(grass=('#5a6e3a', '#7d7a50', '#50693c', '#6c5342'), turf=.6, crops=dict(rye='#5a8f4a', stub='#87755f', hemp='#4a3a30', buck='#7a5f50', fallow='#3a2d26', oat='#8a7a64', potato='#4d3d32', clover='#647a4a')),
    # декабрь: сами поля и трава под снегом, цвет видно только там, где его сдуло. Снег кладёт frost()
    'декабрь': dict(grass=('#7d7458', '#948868', '#6f6a50', '#7a5e47'), turf=.6, crops=dict(rye='#6f7350', stub='#a08a62', hemp='#8a7a58', buck='#6b5946', fallow='#4a3a2e', oat='#a08a62', potato='#5c4a3a', clover='#7c7552')),
}
new = {}; old_lin = V.lin; V.lin = lambda c: old_lin(new.get(c, c))


def season(month):
    """краски этого месяца: дальше земля красится ими"""
    global PAINT, WINTER
    PAINT = PAINTS[month]; WINTER = month == 'декабрь'; new.update(zip(('#5d7431', '#8d8a44', '#56732f', '#b98a54'), PAINT['grass'])); V.CROPS.update(PAINT['crops'])


season(MONTH)
KIND = dict(rye=1, oat=2, hemp=3, clover=4, potato=5, buck=6, stub=7, fallow=8); BED, WATER = 9, 10
CX, CY, SIZE = -15., 20., 512.; FAR = 3584.                       # подробный квадрат вокруг деревни и дальняя земля
TINTS = ['std', 'new', 'old', 'moss']
A.NAMES[:] = V.A0.NAMES
K.MATS.update(thatch_new=(K.STRAW, '#ffffff', 0, '#ffffff', K.SOLID, .95, 0), thatch_old=(K.STRAW, '#a8a59f', 0, '#ffffff', K.SOLID, .95, 0), thatch_moss=(K.STRAW, '#9fae78', 0, '#ffffff', K.SOLID, .95, 0))
GRAIN = {K.WOOD: 1, K.GREY: 1, K.END: 2, K.STRAW: 3, K.PLASTER: 5}      # чем покрыта грань: дерево, торец, солома, стекло 4, обмазка, крашеное дерево 6
AVG = np.array([(.239, .110, .037), (.198, .158, .121), (.848, .816, .750), (.902,) * 3, (.914, .891, .849), (.683, .650, .623), (.383, .274, .104), (.922,) * 3])   # средние цвета фактур, как в живописи


# ---------------------------------------------------------------- запись сборки: что построено, каким вызовом и где стоит
class Stop(Exception): pass


NOW = [None]; CALLS = []; SOLID, STRAW, FIG, FENCE = [], [], [], []


class Rec(lib.MB):
    def __init__(s): super().__init__(); s.tag = []
    def add(s, *a, **k): super().add(*a, **k); s.tag.append(NOW[0])
    def merge(s, o, M=None): n = len(s.V); super().merge(o, M); s.tag += [NOW[0]] * (len(s.V) - n)


def named(kind, f):
    def g(mb, M, *a, **k):
        if NOW[0] is not None: return f(mb, M, *a, **k)
        NOW[0] = len(CALLS); CALLS.append((kind, np.asarray(M, float)))
        try: return f(mb, M, *a, **k)
        finally: NOW[0] = None
    return g


def tagged(kind, f):
    def g(mb, path, *a, **k):
        q = np.asarray(path, float).mean(0); NOW[0] = len(CALLS); CALLS.append((kind, lib.place(q[0], q[1])))
        try: return f(mb, path, *a, **k)
        finally: NOW[0] = None
    return g


def labelled(kind, f, **fix):
    seen = {}
    def g(*a, **k): key = repr((a, sorted(k.items()))); seen[key] = seen.get(key) or (kind + str(len(seen)), f(*a, **{**k, **fix})); return seen[key]
    return g


# Чего в этом году ещё нет, но после ответа появится: страница прячет эти тела, пока не понадобятся (village.js, show).
# Имя через черту: что/какое. У «церкви» всегда стоит одно из трёх, «школы» сначала нет
LATER = {}


def later(loc):
    """школа 1862 года: простая изба за церковью, строка «школа-0» в списке. В 1873-м она стоит, только если зритель в 1861-м открыл школу, поэтому тоже отдельное тело, а строку из списка убираем (NOWROWS)"""
    K_ = barskoe.kamen
    M = loc['at'](*P.SCHOOL, .2) @ K_.place(0, 0, .9); B = loc['B']; NOW[0] = None; LATER[len(CALLS)] = 'школа/изба'
    # своё крыльцо и лавка у избы рассчитаны на ровную землю: на подклете они висели бы в воздухе. Лавку (y = -.62) пропускаем, крыльцо ниже своё
    B.box = lambda c, *a, **k: None if abs(c[1] + .62) < 1e-6 else Rec.box(B, c, *a, **k)
    try: V.izba(B, M, L=11.6, W=5.8, rows=13, white=False, win=(-4.5, -2.8, -1.1, .6), door=3.9, roofh=3.3, side_win=True, paint='cream', shut=None, dens=60, seed=220, detail=2, wall2='wood', porch=False)
    finally: del B.box
    # склон под ней падает на восток: каменный подклет, а от двери дощатое крыльцо с лестницей до земли
    NOW[0] = len(CALLS) - 1; K_.box(B, M, -6.0, 6.0, -3.1, 3.1, -3.4, .02, '#a89c86'); K_.box(B, M, -6.08, 6.08, -3.18, 3.18, -.16, .06, '#b9ae98')
    for i, (x, y, z, w) in enumerate(((-3.2, -3.1, -.7, .9), (-.6, -3.1, -.9, 1.1), (1.9, -3.1, -1.2, .8), (5.2, -3.1, -1.5, 1.0), (4.4, 3.1, -1.4, 1.2), (.8, 3.1, -.8, .9))): K_.box(B, M, x - w / 2, x + w / 2, y - .035, y + .035, z - .16, z + .16, ('#978b76', '#b5a992')[i % 2])
    def ground(x, y): p = M @ (x, y, 0, 1); return float(loc['H'](p[0], p[1])) - M[2, 3]
    K_.porch(B, M, 3.9, -3.0, .36, ground); NOW[0] = None


def build(level):
    """вся сборка исходника; останавливаем её перед травой, дальше браузер рисует сам"""
    lib.R = A.R = V.R = np.random.default_rng(11); CALLS.clear(); STRAW.clear(); FIG.clear(); FENCE.clear(); NOW[0] = None
    for k in 'prs': A.STRAW[k].clear()
    n = [0]; true_ground = V.Big.ground
    def ground(s, x, y):
        n[0] += 1
        if n[0] > 1: raise Stop
        return np.zeros(x.shape), np.zeros(x.shape + (3,))
    keep = {k: getattr(V, k) for k in ('izba', 'barn', 'shed', 'cellar', 'stack', 'well', 'cart', 'church', 'mill', 'manor', 'stove', 'verst', 'poles', 'scatter', 'add_sdf', 'tree', 'apples', '_thatch', 'person', 'horse', 'cow', 'sheep', 'goose', 'hen', 'MB')}; build_, straw_, sdf_ = lib.MB.build, V.A0.add_straw, A.sdf
    for k in ('izba', 'barn', 'shed', 'cellar', 'stack', 'well', 'cart', 'church', 'mill', 'manor', 'stove', 'verst'): setattr(V, k, named(k, keep[k]))
    # церковь, барский дом и конюшня исходника собираются впустую: так остальная деревня остаётся прежней до последней жерди
    skip = lambda f, when: lambda mb, *a, **k: f(lib.MB() if when(k) else mb, *a, **k)
    if STONE.church: V.church = skip(keep['church'], lambda k: True)
    if STONE.manor: V.manor = skip(keep['manor'], lambda k: True); V.barn = (lambda f: lambda mb, M, *a, **k: keep['barn'](lib.MB(), M, *a, **k) if k.get('seed') == 210 else f(mb, M, *a, **k))(V.barn)
    # школа 1873 и 1886 годов зависит от ответа 1861-го: ту, что в исходнике, собираем впустую, настоящую поставит later()
    if YEAR in (1873, 1886): V.izba = skip(V.izba, lambda k: k.get('seed') == 220 and k.get('dens') == 30)
    # возы на большой дороге едут сами (src/obozy.js), стоит только воз во дворе
    if YEAR in MOVING: V.cart = (lambda f: lambda mb, M, *a, **k: f(mb, M, *a, **k) if math.hypot(M[0, 3] - 14.3, M[1, 3] - 1.6) < 2 else keep['cart'](lib.MB(), M, *a, **k))(V.cart)
    V.poles = tagged('poles', keep['poles']); V.MB = Rec; lib.MB.build = lambda s, *a, **k: s; V.Big.ground = ground
    # скаты в исходнике выпуклые и на рёбрах расходятся, между ними чёрная щель: сшиваем соседние скаты полосой соломы
    def hipped(mb, M, L_, W_, z0, h, dens=60, **k):
        seen = []; grid = mb.grid; mb.grid = lambda P, *a, **q: (seen.append(P), grid(P, *a, **q))[1]
        try: out = keep['_thatch'](mb, M, L_, W_, z0, h, dens=46 if L_ > 5 else 40, **k)
        finally: del mb.grid
        for i in range(4):
            a, b = seen[i * 2][-1], seen[(i * 2 + 2) % 8][0]; c = (a + b) / 2; mb.grid(np.stack([a, c + lib.nrm(c * [1, 1, 0] + [0, 0, .8]) * .05, b], 1), A.mi['thatch'], np.stack(np.broadcast_arrays(np.linspace(0, 4, len(a))[:, None], np.arange(3)[None] * .1), -1), var=.5, M=M)
        return out
    V._thatch = hipped
    V.scatter = lambda name, p, r, s, o, i: FENCE.append((np.asarray(p, float), np.asarray(r, float), np.asarray(s, float))) if name == 'wattle' else None
    V.A0.add_straw = lambda p, X, N, s: (straw_(p, X, N, s), STRAW.append((NOW[0], p, X, N, s, TINTS.index(V.TINT[0]))))
    # фигуры грубее: в живописи они занимают несколько мазков
    A.sdf = V.sdf = lib.sdf = lambda p, res=.02, k=.03, pad=.08: sdf_(p, res * 1.9, max(k, res * 1.2), max(pad, res * 3))
    for k in ('horse', 'cow', 'sheep', 'goose', 'hen'): setattr(V, k, labelled(k, keep[k]))
    V.person = labelled('man', keep['person']); V.person = (lambda f: lambda kind='woman', **k: f(kind, **{**k, 'res': .019}))(V.person)      # лицо и шапка должны читаться
    V.add_sdf = lambda mb, fig, M, mat='painted', sc=1.: None if YEAR in MOVING and fig[0][:5] == 'horse' and P.near(M[0, 3], M[1, 3], P.dense(P.BIG))[0] < 5 else FIG.append((fig, np.asarray(M, float), sc)); V.tree = lambda *a: (Rec(), Rec(), None); V.apples = lambda *a, **k: Rec()
    try:
        with detail(level): V.build((0., 10., 0.), 0., 60., grid=(0., 2., 0., 2., 1.))
    except Stop as e:
        t = e.__traceback__
        while t.tb_frame.f_code.co_name != 'build' or 'TR' not in t.tb_frame.f_locals: t = t.tb_next
        if YEAR in (1861, 1873, 1886): later(t.tb_frame.f_locals)
        return dict(t.tb_frame.f_locals), list(CALLS), list(STRAW), list(FIG), list(FENCE)
    finally:
        for k, f in keep.items(): setattr(V, k, f)
        lib.MB.build, V.A0.add_straw, A.sdf, V.sdf, lib.sdf, V.Big.ground = build_, straw_, sdf_, sdf_, sdf_, true_ground
    raise RuntimeError('сборка не дошла до травы')


# ---------------------------------------------------------------- чья это постройка
ROWS = json.load(open(LIST, encoding='utf-8')); assert ROWS == json.loads(json.dumps(L.rows())), 'список построек в main и на карте разошлись'
NOWROWS = [r for r in ROWS if r['обычно'] and (r['с'] or 0) <= YEAR and (r['по'] is None or YEAR <= r['по']) and r['место'] != 'забор']      # пока выбора в сцене нет, стоит обычный путь. Забора между братьями больше нет: общую историю Андрей убрал 24 декабря 2026
MOVING = {1800, 1812, 1837, 1861, 1873, 1886, 1898}      # годы, где по дороге едут настоящие возы
SMALL = {'двор': 34, 'усадьба': 44, 'церковь': 22, 'кладбище': 20, 'мост': 13, 'роща': 0}


def needed(kind, M):
    """колодцы у пустых мест не ставим: на лужайке он по списку, остальные только рядом с дворами этого года"""
    if kind != 'well': return True
    if YEAR < 1813: return False      # где копать первый колодец, решает зритель в 1800 году (РЕШЕНИЯ-1800.md): в 1812-м, 1837-м и 1861-м его ставит страница, src/pamyat.js
    x, y = M[0, 3], M[1, 3]
    if math.hypot(x - P.MIDWELL[0], y - P.MIDWELL[1]) < 3: return YEAR > 1861 and any(r['место'] == 'колодец' for r in NOWROWS)
    return any(r['вид'] != 'общая' and math.hypot(r['x'] - x, r['y'] - y) < 38 for r in NOWROWS)


def grove():
    """рощи из списка: деревья внутри пятна, гуще к середине"""
    out = {}
    for r in NOWROWS:
        if r['место'] != 'роща': continue
        g = np.random.default_rng(1000 + int(r['x'])); a, b = r['размер']; put = []
        while len(put) < 46:
            u, v = g.uniform(-1, 1, 2); q = math.hypot(u, v); x, y = r['x'] + u * a, r['y'] + v * b
            if q > 1 or any(math.hypot(x - c, y - d) < 5.2 for c, d in put) or W.lane(np.array([x]), np.array([y]))[0][0] < 5: continue
            put.append((x, y)); k = ('oak', 6) if g.random() < .5 else ('birch', 5) if g.random() < .7 else ('oak', 2); out.setdefault(k, []).append((x, y, float(W.height(np.array([x]), np.array([y]))[0]) - .1, g.uniform(.8, 1.3) if k[0] != 'birch' else g.uniform(.8, 1.15), g.random() * math.tau))
    return out


def logs(B, at):
    """деревянная церковь в исходнике из гладких коробок: одеваем её в брёвна, добавляем окна и дверь"""
    mi, (cx, cy, cs, cr) = V.mi, W.L['church']; M = at(cx, cy, cr, cs, -.15); g = np.random.default_rng(4)
    for w, l, h, u in ((6.5, 7., 5.5, 0), (4.2, 5., 3.6, -5.6), (3.6, 3.6, 7.5, -10)):
        for i in range(int(h / .31)):
            z = .16 + i * .31; e = .28
            for s in (-1, 1): B.cyl((u - l / 2 - e, s * w / 2, z), (u + l / 2 + e, s * w / 2, z), .175, .165, 7, mi['grey'], mi['end'], var=g.random(), M=M); B.cyl((u + s * l / 2, -w / 2 - e, z + .1), (u + s * l / 2, w / 2 + e, z + .1), .175, .165, 7, mi['grey'], mi['end'], var=g.random(), M=M)
    for u, y, z in [(q, s * 3.42, 3.1) for q in (-1.7, 1.7) for s in (-1, 1)] + [(-5.6, s * 2.27, 2.2) for s in (-1, 1)] + [(-10, s * 1.97, 6.2) for s in (-1, 1)]: B.box((u, y, z), (.95, .10, 1.45), mi['white'], M=M); B.box((u, y * 1.012, z), (.66, .12, 1.14), mi['soot'], M=M)
    B.box((-11.97, 0, 1.25), (.10, 1.5, 2.3), mi['white'], M=M); B.box((-12.0, 0, 1.2), (.12, 1.15, 2.05), mi['painted'], col='#6d3a22', M=M)


def owner(kind, x, y):
    """строка списка, к которой относится предмет; None, если это общая мелочь вроде колодца"""
    if kind in ('well', 'verst', 'cart'): return None
    best = min((r for r in NOWROWS if SMALL.get(r['место'], 1)), key=lambda r: math.hypot(r['x'] - x, r['y'] - y) / (SMALL.get(r['место'], 26))); d = math.hypot(best['x'] - x, best['y'] - y)
    return best['id'] if d < SMALL.get(best['место'], 26) else None


def take(B, idx):
    start = np.r_[0, np.cumsum([len(v) for v in B.V])]; m = lib.MB()
    for i in idx: m.V.append(B.V[i]); m.UV.append(B.UV[i]); m.A.append(B.A[i]); m.C.append(B.C[i]); m.loops.append(B.loops[i] - start[i] + m.n); m.tot.append(B.tot[i]); m.mats.append(B.mats[i]); m.smo.append(B.smo[i]); m.n += len(B.V[i])
    return m


def paint(m):
    """один цвет на вершину: средний цвет фактуры на краску, брёвна разного тона"""
    T = [K.MATS[x] for x in m['names']]; k = m['mat']; a = lambda i: np.array([t[i] for t in T])[k]; l0, l1, wear = a(0), a(2), a(4)
    c0 = np.array([lib.lin(t[1]) if t[1] else (1, 1, 1) for t in T])[k] * np.where(np.array([t[1] is None for t in T])[k][:, None], m['col'], 1); c1 = np.array([lib.lin(t[3]) for t in T])[k]
    wood = np.isin(l0, (K.WOOD, K.GREY)); f = np.where(wood, .66 + .68 * m['var'], 1.); C = np.clip(np.where((wear >= 0)[:, None], AVG[l1] * c1, AVG[l0] * c0 * f[:, None]), 0, 1); return m['dress'](m, C) if 'dress' in m else C


def grain(m):
    t = [(x, K.MATS[x]) for x in m['names']]; return np.array([4 if x == 'glass' else 6 if q[4] >= 0 else GRAIN.get(q[0], 0) for x, q in t])[m['mat']]


SPOTS = np.array([(.8, .1, .1), (.1, .8, .1), (.1, .1, .8), (.46, .46, .08), (.46, .08, .46), (.08, .46, .46), (.62, .19, .19), (.19, .62, .19), (.19, .19, .62)])


def open_sky(p, n, tri):
    """сколько неба видно с каждой стороны грани. Если середина закрыта, смотрим ещё из девяти точек: у длинного бревна середина бывает за окном, а края на виду"""
    look = lambda c, n, rays: np.stack([occlusion(c, s * n, p, tri, rays)[1] for s in (1, -1)]); g = look(p[tri].mean(1), n, 24); lost = np.where(g.max(0) <= 0)[0]
    for w in SPOTS:
        if len(lost): g[:, lost] = np.maximum(g[:, lost], look(np.einsum('j,ijk->ik', w, p[tri[lost]]), n[lost], 24)); lost = lost[g[:, lost].max(0) <= 0]
    return g


def pack_solid(pk, name, m, base, rays, stone=False):
    if stone: m = dict(m, p=m['p'] - base); m = refine(m, m['p'].copy(), m['i'].copy(), 1.6, .12, 3); m['p'] = m['p'] + base      # у больших гладких стен тень считается не только по углам
    p = m['p'] - base; ao, _ = occlusion(p, m['n'], p, m['i'], rays); tri = m['i']
    # вывернутые грани и грани, которых никто не увидит
    g1, g2 = open_sky(p, lib.nrm(m['n'][tri].mean(1)), tri); bad = np.unique(tri[g2 > g1 * 1.6 + .04]); m['n'][bad] *= -1; tri = tri[(g1 > 0) | (g2 > 0)]
    if len(bad): ao[bad] = occlusion(p[bad], m['n'][bad], p, tri, rays)[0]
    u = np.unique(tri); back = np.zeros(len(p), int); back[u] = np.arange(len(u)); tri = back[tri]; p = p[u]; lo, hi = p.min(0), p.max(0); half = np.maximum((hi - lo) / 2, .01).max(); mid = (hi + lo) / 2
    pk.add(name + '.p', np.c_[np.round(to_three((p - mid) / half) * 32767), grain(m)[u] * 1000].astype('<i2'), 4, True); pk.add(name + '.u', np.round(m['uv'][u] * 500).astype('<i2'), 2); pk.add(name + '.n', np.c_[s8(to_three(m['n'][u])), np.zeros(len(p), np.int8)], 4, True); pk.add(name + '.c', np.c_[u8(srgb8(paint(m)[u])), u8(ao[u])], 4, True)
    # три списка граней подряд: вблизи, подальше, издали
    steps = [tri] + [lighter(p, m['n'][u], np.sqrt(paint(m)[u]), tri, e) for e in STEPS]; steps = [t if len(t) else tri[:1] for t in steps]
    pk.add(name + '.i', np.concatenate(steps).astype('<u4' if len(p) > 65535 else '<u2').ravel(), 1); return dict(mid=[round(float(v), 4) for v in to_three(mid)], half=round(float(half), 5), n=[len(t) for t in steps])


def boxes(B, calls, own, only=None):
    """объёмы построек для камеры: прямоугольник в осях самой постройки"""
    out = []; by = {}
    for i, t in enumerate(B.tag): by.setdefault(t, []).append(i)
    for t, idx in by.items():
        if t is None or own[t] == 'нет' or calls[t][0] in ('poles', 'cart') or ('/' in own[t] and own[t] != only and own[t] != 'церковь/ветхая') or (only and own[t] != only): continue
        M = calls[t][1]; Q = np.concatenate([B.V[i] for i in idx]); s = np.linalg.norm(M[:3, 0]); q = (Q - M[:3, 3]) @ (M[:3, :3] / s); lo, hi = q.min(0), q.max(0); c = M[:3, :3] / s @ ((lo + hi) / 2) + M[:3, 3]
        out.append([calls[t][0], *[round(float(v), 2) for v in (c[0], c[1], M[2, 3] + lo[2], M[2, 3] + hi[2], (hi[0] - lo[0]) / 2, (hi[1] - lo[1]) / 2, math.atan2(M[1, 0], M[0, 0]))]])
    return out


# ---------------------------------------------------------------- земля
W = None; FREE = None; WEEDS = []; HERD = []


def axis(size, n): return (np.arange(n) + .5) / n * size - size / 2


def frost(X, Y, C, m, patch, ang):
    """снег: белый с голубыми впадинами, на дорогах и дворах утоптан и испачкан, на пашне из-под него видны гребни борозд, крутая глина голая, на пруду лёд"""
    lin = lambda c: np.array(old_lin(c)); n = fbm(X * .09, Y * .09, 4, 61)[..., None]; q = fbm(X * 1.3, Y * 1.3, 3, 62)[..., None]; e = lambda k: m[k][..., None]
    S = lin('#e3e9f1') * n + lin('#ccd8e8') * (1 - n); S = S * (.93 + .14 * q)
    # пашня и жнивьё: полосы земли, где снег тоньше
    row = (.5 + .5 * np.sin((X * np.cos(m['ang']) + Y * np.sin(m['ang'])) * math.tau / 1.1))[..., None]; bare = e('field') * (.10 + .34 * sm(.46, .66, n)) * row * (.5 + .7 * q); S = S * (1 - bare) + C * bare
    # овраг: на крутизне снег не держится
    a = e('ravine') * sm(.52, .64, patch[..., None]) * .62; S = S * (1 - a) + C * a
    # дороги и дворы: укатанный снег, навоз и сено по колее
    t = np.clip(e('dirt') * 1.1, 0, 1) * (.62 + .38 * q); pack = lin('#c9bda9') * q + lin('#a8957a') * (1 - q); S = S * (1 - t * .78) + pack * t * .78
    d = np.clip(e('dirt') * 1.3 - .3, 0, 1) * sm(.55, .72, fbm(X * .8, Y * .8, 3, 63)[..., None]) * .5; S = S * (1 - d) + lin('#7d6547') * d
    # лёд: тёмный, местами заметён
    k = sm(.40, .62, fbm(X * .055 + 3, Y * .11, 4, 64))[..., None] * .86; ice = lin('#7d95a9') * (.85 + .3 * q); S = np.where(e('wet') > .5, ice * (1 - k) + lin('#dfe7f0') * k, S); return np.clip(S, 0, 1)


def strip(size, n, i0, i1, month=MONTH):
    """полоса карты, строка 0 на юге: цвет и что растёт (густота, вид, рост; дальше у травы вытоптанность, а на пашне и грядках направление борозды)"""
    season(month); X, Y = np.meshgrid(CX + axis(size, n), CY + axis(size, n)[i0:i1]); z, C = W.ground(X, Y); m = W.m; f = FREE(X.ravel(), Y.ravel()).reshape(X.shape); fld = m['field'] > .5
    patch = fbm(X * .5, Y * .5, 3, 88)
    # склоны оврага наполовину затянуло травой, голая глина остаётся пятнами
    turf = m['ravine'] * sm(.36, .56, patch) * PAINT['turf']; C = C * (1 - turf[..., None]) + V.lin('#37683b') * (.62 + .6 * patch[..., None]) * turf[..., None]
    g = (1 - np.clip(m['dirt'] * 1.25, 0, 1)) * (1 - m['beds']) * (1 - m['ravine'] * .8 + turf * .8) * (1 - m['wet']) * f; k = np.zeros(X.shape, np.uint8)
    for a, b in KIND.items(): k[(m['kind'] == a) & fld & (m['bnd'] > .85) & (m['ravine'] < .2) & (m['road'] > 2.6)] = b
    lush = np.zeros(X.shape)
    for _, sx, sy, q in WEEDS: lush = np.maximum(lush, 1 - sm(q * .5, q, np.hypot(X - sx, Y - sy)))
    worn = (1 - sm(5, 26, m['road'])) * (np.hypot(X - 4, Y - 20) > 45); h = (.65 + .9 * patch + 1.1 * lush) * (1 - .42 * worn * (1 - lush))
    g = g * np.where(fld, np.where(m['bnd'] < .6, .9, 0), 1.) * np.clip(.45 + .75 * patch, 0, 1); k[(m['beds'] > .5) & f] = BED; k[m['wet'] > .5] = WATER; g[k > 0] = 1
    last = np.clip(m['dirt'], 0, 1); ang = m['ang'] + math.pi / 2 + np.zeros(X.shape)
    for cx, cy, rz, hu, hv, _ in W.beds_: ang[np.hypot(X - cx, Y - cy) < math.hypot(hu, hv) + 1] = rz + math.pi / 2
    last = np.where(k > 0, ang % math.pi / math.pi, last)
    # под рощей не пашут
    for r in NOWROWS:
        if r['место'] != 'роща': continue
        a, b = r['размер']; w = 1 - sm(1.0, 1.22, np.hypot((X - r['x']) / a, (Y - r['y']) / b) + (patch - .5) * .5); t = w[..., None]; C = C * (1 - t) + V.lin('#55702c') * (.62 + .6 * patch[..., None]) * t; in_ = w > .5; k[in_] = 0; g[in_] = np.clip(.5 + .7 * patch, 0, 1)[in_]; h[in_] = (.6 + .7 * patch)[in_]; last[in_] = .15
    # под стадом луг, а не озимь
    if HERD:
        d = np.min([np.hypot(X - x, Y - y) for x, y in HERD], 0); w = (1 - sm(7, 11, d + (patch - .5) * 7)) * (m['field'] > .02); t = w[..., None]; n1 = fbm(X * .22, Y * .22, 5, 41)[..., None]
        C = C * (1 - t) + (V.lin('#5d7431') * (1 - n1) + V.lin('#8d8a44') * n1) * (.72 + .5 * patch[..., None]) * t; in_ = w > .5; k[in_] = 0; g[in_] = np.clip(.55 + .6 * patch, 0, 1)[in_]; h[in_] = (.5 + .5 * patch)[in_]; last[in_] = .1
    # из-под снега торчит бурьян, и то местами
    if WINTER and ANSWER == 'роща': m['dirt'] = np.maximum(m['dirt'], OT.felled(X, Y, patch))
    if WINTER: C = frost(X, Y, C, m, patch, ang); g = np.where(k > 0, g, g * (.18 + .5 * sm(.56, .74, patch))) * (1 - np.clip(m['dirt'] * 1.4, 0, 1)); k[(k == BED) | (k == WATER)] = 0; g = np.where(m['wet'] > .5, 0, g)
    return u8(srgb8(C)), np.dstack([u8(g), k * 16, u8(h / 2.65), u8(last)])


def forest():
    """рощи и лес на гребнях: правило исходника, по всему кругу"""
    r = np.random.default_rng(32); n = 60000; d = r.uniform(230, 1650, n); a = r.uniform(0, math.tau, n); x, y = 16 + d * np.sin(a), -30 + d * np.cos(a); k = fbm(x * .006, y * .006, 3, 61) > .60 - .06 * sm(500, 1400, d); rd, _ = W.lane(x, y); bd, _ = V.pd(x, y, P.BIG, 40)
    k &= (rd > 25) & (bd > 22) & (np.hypot(x - P.MANOR[0], y - P.MANOR[1]) > 95) & (np.maximum(np.abs(x - 0), np.abs(y - 30)) > 205); x, y = x[k][:5200], y[k][:5200]; return np.c_[x, W.height(x, y) - .3, -y, r.uniform(1.2, 2.1, len(x))].astype('<f4')


def strips(ex, list_): return {q: [ex.submit(strip, q[0], q[1], q[1] * i // 16, q[1] * (i + 1) // 16, q[2]) for i in range(16)] for q in list_}


def jpg(C, name):
    from PIL import Image
    Image.fromarray(C).save(os.path.join(DEST, f'{YEAR}-{name}.jpg'), quality=86, subsampling=0)


def half(c):
    """что растёт, вдвое мельче картинки: густоту и рост усредняем, вид берём как есть"""
    q = c.reshape(1024, 2, 1024, 2, 4); m = q.mean((1, 3)).round().astype(np.uint8); m[..., 1] = q[:, 0, :, 0, 1]; m[..., 0] = np.where(m[..., 1] > 0, 255, m[..., 0]); m[..., 3] = np.where(m[..., 1] > 0, q[:, 0, :, 0, 3], m[..., 3]); return m


def extra(loc, calls, straw, figs, fence):
    """только то, что добавит ответ зрителя: дворы целиком и земля под ними. Остальная деревня стоит из обычной сборки, поэтому рельеф и чужие участки обязаны совпасть (otvet1886.py)"""
    from concurrent.futures import ProcessPoolExecutor
    global NOWROWS
    B = loc['B']; pk = Pack(); names = [h[0] for h in OT.HUTS.get(ANSWER, [])]; objs = []; box = []; key = OT.FILE[ANSWER]
    HERD.extend((M[0, 3], M[1, 3]) for (nm, _), M, _ in figs if nm[:3] in ('cow', 'she')); WEEDS.extend(q for q in loc['STUFF'] if q[0] == 'weeds')
    if ANSWER == 'роща': NOWROWS = [r for r in NOWROWS if r['место'] != 'роща']
    mine = lambda x, y, gap=1.2: next((n for n in names if float(V.US.inside(W.farm[n]['poly'], x, y)) > -gap), None)
    own = {t: mine(M[0, 3], M[1, 3]) or 'нет' for t, (_, M) in enumerate(calls)}; who = [own[t] if t is not None else mine(*B.V[i][:, :2].mean(0)) for i, t in enumerate(B.tag)]
    for n in names:
        h = next(h for h in W.Y if h['id'] == n); at = np.array([h['x'], h['y'], loc['H'](h['x'], h['y'])], float); idx = [i for i, w in enumerate(who) if w == n]; id_ = f'{key}/{n}'; o = dict(id=id_, at=[round(float(v), 3) for v in to_three(at)]); objs.append(o)
        o['solid'] = pack_solid(pk, id_, arrays(take(B, idx)), at, 40); thatch(pk, id_, o, at, [s for s in straw if s[0] is not None and own[s[0]] == n], lambda: arrays(take(B, idx)))
        box += [[*b, n] for b in boxes(B, calls, own, n)]; print(' ', id_, o['solid']['n'], o.get('straw', {}).get('n', 0), flush=True)
    F = [q for q in zip(*fence[0])] if fence and names else []; F = [(p, r, s) for p, r, s in F if mine(p[0], p[1], .2)]
    pk.meta('fence', [[round(float(v), 3) for v in (*p, r[2], r[1], s[0] * 1.98)] for p, r, s in F]); trees = {}
    for (k, s), T in loc['TR'].items(): trees.setdefault(f'{k}{5 if k == "birch" else s}', []).extend([round(float(v), 2) for v in t] for t in T if names and mine(t[0], t[1], 0))
    pk.meta('trees', {k: v for k, v in trees.items() if v}); pk.meta('smoke', [[*[round(float(v), 2) for v in s], mine(s[0], s[1])] for s in loc['SMOKE'] if names and mine(s[0], s[1])]); pk.meta('beds', [[round(float(v), 2) for v in b[:5]] + [b[5]] for b in loc['BEDS'] if names and mine(b[0], b[1])]); pk.meta('objects', objs); pk.meta('boxes', box); pk.meta('year', YEAR); pk.meta('answer', ANSWER)
    with ProcessPoolExecutor(4) as ex: R = {k: [np.concatenate(q) for q in zip(*[j.result() for j in v])] for k, v in strips(ex, [(SIZE, 2048, 'декабрь'), (SIZE, 2048, 'апрель')]).items()}
    jpg(R[SIZE, 2048, 'декабрь'][0], key + '-zima'); jpg(R[SIZE, 2048, 'апрель'][0], key + '-vesna'); pk.add('cover_near', half(R[SIZE, 2048, 'апрель'][1]), 4); pk.save(f'{YEAR}-{key}.bin'); print('плетень', len(F), 'деревьев', {k: len(v) for k, v in pk.head['trees'].items()})


def thatch(pk, key, o, at, S, sol, dress=None):
    """солома на крышах: пучок за пучком"""
    if not S: return
    p, X, N, s, tn = (np.concatenate(q) for q in zip(*[(a, b, c, d, np.full(len(a), t)) for _, a, b, c, d, t in S]))
    if dress: tn, ok = dress(p, N, tn); p, X, N, s, tn = (q[ok] for q in (p, X, N, s, tn))
    e = lib.euler_from_axes(lib.nrm(X), lib.nrm(np.cross(N, X)), lib.nrm(np.cross(X, np.cross(N, X)))); X, Y, Z = euler_axes(e); o_ = np.random.default_rng(5).permutation(len(p)); p, X, Y, Z, s, tn = (q[o_] for q in (p, X, Y, Z, s, tn))
    sol = sol(); ao, _ = occlusion(p - at + Z * .04 + X * .3, Z + X * .15, sol['p'] - at, sol['i'], 32); q = p - at; lo, hi = q.min(0), q.max(0); mid, half = (lo + hi) / 2, (hi - lo).max() / 2
    pk.add(key + '.sp', np.c_[np.round(to_three((q - mid) / half) * 32767), np.round(s * 8000)].astype('<i2'), 4, True); pk.add(key + '.sq', np.round(np.clip(quat(to_three(X), to_three(Y), to_three(Z)), -1, 1) * 127).astype('i1'), 4, True); pk.add(key + '.ss', np.c_[u8(ao), (tn * 60).astype(np.uint8), np.random.default_rng(6).integers(0, 256, (len(p), 2), np.uint8)], 4, True); o['straw'] = dict(mid=[round(float(v), 4) for v in to_three(mid)], half=round(float(half), 5), n=len(p))


def main():
    global W, FREE
    from concurrent.futures import ProcessPoolExecutor
    loc, calls, straw, figs, fence = build(1); B = loc['B']; W, FREE = loc['W'], STONE.free(loc['free']); known = {}
    def part(owner_): return lambda kind, M: (NOW.__setitem__(0, len(calls)), known.__setitem__(len(calls), owner_), calls.append((kind, np.asarray(M, float))))
    if ANSWER: return extra(loc, calls, straw, figs, fence)
    STONE.build(B, part, W); NOW[0] = None; STONE.trees(loc['TR'], loc['H']); WEEDS.extend(STONE.weeds); WEEDS.extend(q for q in loc['STUFF'] if q[0] == 'weeds'); pk = Pack()
    if any(r['id'] == 'церковь-1' for r in NOWROWS): logs(B, loc['at'])
    base = {r['id']: np.array([r['x'], r['y'], loc['H'](r['x'], r['y'])], float) for r in NOWROWS}; looks = [i for i in dict.fromkeys([*known.values(), *LATER.values()]) if '/' in i]; base.update({i: base['церковь-2'] if i[0] == 'ц' else np.array([*P.SCHOOL, loc['H'](*P.SCHOOL)], float) for i in looks})
    # ---- постройки: каждая кучка граней получает хозяина из списка
    who = []; own = {}
    for t, (kind, M) in enumerate(calls): own[t] = known.get(t) or LATER.get(t) or (owner(kind, M[0, 3], M[1, 3]) if needed(kind, M) else 'нет')
    if YEAR in (1873, 1886): own.update({t: 'нет' for t, (kind, M) in enumerate(calls) if t not in LATER and kind == 'izba' and math.hypot(M[0, 3] - P.SCHOOL[0], M[1, 3] - P.SCHOOL[1]) < 1}); loc['SMOKE'] = [q for q in loc['SMOKE'] if math.hypot(q[0] - P.SCHOOL[0], q[1] - P.SCHOOL[1]) > 6]
    for i, t in enumerate(B.tag): q = B.V[i].mean(0); who.append(own[t] if t is not None else owner('misc', q[0], q[1]))
    SHOW = parad.Parad(P, B, calls, own) if YEAR == 1837 else None      # 1837: побелено только то, что видно с дороги
    if SHOW: pk.meta('parad', SHOW.meta())
    if '-v' in sys.argv: print({k: sum(1 for t, c in enumerate(calls) if (own[t], c[0]) == k) for k in sorted({(own[t], c[0]) for t, c in enumerate(calls)}, key=str)})
    # общая мелочь (колодцы, возы, снопы) разбросана по всей деревне: делим её на квадраты, чтобы дальние рисовались проще
    square = lambda x, y: f'общее {math.floor(x / 45)} {math.floor(y / 45)}'; own = {t: v or square(calls[t][1][0, 3], calls[t][1][1, 3]) for t, v in own.items()}
    who = [w or (own[t] if t is not None else square(*B.V[i][:, :2].mean(0))) for i, (w, t) in enumerate(zip(who, B.tag))]; rest = sorted({w for w in who if w.startswith('общее')} | {own[s[0]] for s in straw if s[0] is not None and own[s[0]].startswith('общее')}); base.update({k: np.zeros(3) for k in rest})
    objs = []
    for id_ in [r['id'] for r in NOWROWS] + looks + rest:
        idx = [i for i, w in enumerate(who) if w == id_]; o = dict(id=id_, at=[round(float(v), 3) for v in to_three(base[id_])]); key = id_; objs.append(o)
        if idx:
            m = arrays(take(B, idx))
            if SHOW and SHOW.mine(id_): m['dress'] = lambda m, C, id_=id_: SHOW.dress(id_, m, C)
            o['solid'] = pack_solid(pk, key, m, base[id_], 40, id_ in STONE.ids)
        thatch(pk, key, o, base[id_], [s for s in straw if s[0] is not None and own[s[0]] == id_], lambda: arrays(take(B, idx)), (lambda p, N, tn: SHOW.straw(id_, p, N, tn)) if SHOW else None)
        print(f"  {key:12s} треугольников {str(o.get('solid', {}).get('n', 0)):22s}, пучков {o.get('straw', {}).get('n', 0):6d}", flush=True)
    # ---- люди и скотина: одна сетка на вид, места отдельно
    kinds = {}
    for (nm, vfc), M, sc in figs:
        if nm not in kinds:
            kinds[nm] = []
            for tag, (v, f, c) in (('', vfc), ('.far', coarse(*vfc, .115 if nm[:3] in ('hor', 'cow') else .085 if nm[:3] in ('man', 'she') else .055))): m = lib.nrm(vert_normals(v, f)); q = f'fig.{nm}{tag}'; pk.add(q + '.p', to_three(v).astype('<f4'), 3); pk.add(q + '.n', np.c_[s8(to_three(m)), np.zeros(len(v), np.int8)], 4, True); pk.add(q + '.c', np.c_[u8(srgb8(c)), np.full(len(v), 255, np.uint8)], 4, True); pk.add(q + '.i', f.astype('<u2').ravel(), 1)
        kinds[nm].append([round(float(v), 3) for v in (M[0, 3], M[1, 3], M[2, 3], math.atan2(M[1, 0], M[0, 0]), sc)])
    # зимой скотина и гуси в хлеву, на дворе только лошади и куры
    if WINTER: kinds = {nm: q for nm, q in kinds.items() if nm[:3] not in ('cow', 'she', 'goo')}
    HERD.extend((q[0], q[1]) for nm, L_ in kinds.items() if nm[:3] in ('cow', 'she') for q in L_)
    # ---- плетни, деревья, дым, вода
    wood = grove()
    if YEAR == 1886: pk.meta('grove', {f'{k}{5 if k == "birch" else s}': [[round(float(v), 2) for v in t] for t in T] for (k, s), T in wood.items()})      # её могут вырубить, поэтому она отдельно
    else:
        for k, T in wood.items(): loc['TR'].setdefault(k, []).extend(T)
    fp, fr, fs = fence[0] if fence else (np.zeros((0, 3)), np.zeros((0, 3)), np.zeros((0, 3))); pk.meta('fence', np.round(np.c_[fp, fr[:, 2], fr[:, 1], fs[:, 0] * 1.98], 3).tolist())
    trees = {}
    for (k, s), T in loc['TR'].items(): trees.setdefault(f'{k}{5 if k == "birch" else s}', []).extend([round(float(v), 2) for v in t] for t in T if np.hypot(t[0] - CX, t[1] - CY) < 330)
    # к 1861-му дички у оврага разрослись: на карте это молодые прутики, а здесь кроны почти сходятся
    if YEAR == 1861:
        g = np.random.default_rng(1861)
        for T in (T for k, T in trees.items() if k[:5] == 'apple'):
            for t in T:
                if t[3] < 1: t[0], t[1], t[3] = round(t[0] + g.uniform(-.35, .35), 2), round(t[1] + g.uniform(-.35, .35), 2), round(g.uniform(.95, 1.28), 2)
    pk.meta('trees', trees)
    pk.meta('smoke', [[round(float(v), 2) for v in s] for s in loc['SMOKE']]); pk.meta('objects', objs); pk.meta('figures', kinds); pk.meta('boxes', boxes(B, calls, own)); pk.meta('later', {i: boxes(B, calls, own, i)[0] for i in LATER.values()}); pk.meta('beds', [[round(float(v), 2) for v in b[:5]] + [b[5]] for b in loc['BEDS']]); pk.meta('year', YEAR); pk.meta('camera', json.load(open(os.path.join(MAP, 'camera.json')))); pk.meta('water', P.WATER); pk.meta('oak', list(P.OAK)); pk.meta('road', [[round(float(v), 2) for v in q] for q in P.dense(P.BIG)])
    gy = np.arange(-150, -30, 2.) + 1; gx = np.arange(-172, 100, 1.); X, Y = np.meshgrid(gx, gy); bs = V.pd(X, Y, P.BIG, 300)[1]; side = np.sign(V.pd(np.array([0.]), np.array([-86.]), P.BIG, 300)[1][0]); ok = (np.sign(bs) == side) & (W.height(X, Y) < P.WATER + .3); pk.meta('pond', [[float(y - 1), float(y + 1), float(gx[a].min() - 1), float(gx[a].max() + 1)] for y, a in zip(gy, ok) if a.any()])
    # ---- рельеф и карты
    g = np.arange(513.) - 256; X, Y = np.meshgrid(CX + g, CY + g); g2 = np.linspace(-FAR / 2, FAR / 2, 257); X2, Y2 = np.meshgrid(CX + g2, CY + g2)
    with ProcessPoolExecutor(4) as ex:
        zn = [ex.submit(W.height, X[i::8], Y[i::8]) for i in range(8)]; zf = ex.submit(W.height, X2, Y2); tr = ex.submit(forest)
        J = strips(ex, [(SIZE, 2048, MONTH), (FAR, 2048, MONTH), *([(FAR, 2048, 'декабрь'), (FAR, 2048, 'апрель')] if YEAR == 1886 else [])]); R = {k: [np.concatenate(q) for q in zip(*[j.result() for j in v])] for k, v in J.items()}
        Z = np.zeros((513, 513))
        for i in range(8): Z[i::8] = zn[i].result()
        pk.add('h_near', np.round(Z * 100).astype('<i2'), 1); pk.add('h_far', np.round(zf.result() * 50).astype('<i2'), 1); pk.add('forest', tr.result(), 4)
    for nm, s in (('near', SIZE), ('far', FAR)): C, c = R[s, 2048, MONTH]; jpg(C, nm); pk.add('cover_' + nm, half(c), 4)
    if YEAR == 1886: jpg(R[FAR, 2048, 'декабрь'][0], 'zima-far'); jpg(R[FAR, 2048, 'апрель'][0], 'vesna-far')
    pk.meta('land', dict(cx=CX, cy=CY, size=SIZE, far=FAR)); pk.save(f'{YEAR}.bin')
    if '--rows' in sys.argv: json.dump(ROWS, open(os.path.join(DEST, 'postroiki.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print('плетень', len(fp), 'деревьев', {k: len(v) for k, v in pk.head['trees'].items()}, 'фигур', len(figs), 'дымов', len(loc['SMOKE']))


def coarse(v, f, c, g):
    """та же фигура для вида издалека: точки в одной клетке слипаются"""
    _, k = np.unique(np.round(v / g).astype(int), axis=0, return_inverse=True); k = k.ravel(); n = np.bincount(k)[:, None]; mean = lambda a: np.stack([np.bincount(k, a[:, i]) for i in range(a.shape[1])], 1) / n; f = k[f]; f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])]
    return mean(v), f[np.unique(np.sort(f, 1), axis=0, return_index=True)[1]], mean(c)


def vert_normals(v, f):
    n = np.zeros_like(v); c = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    for i in range(3): np.add.at(n, f[:, i], c)
    return n


if __name__ == '__main__': main()

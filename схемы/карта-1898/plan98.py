"""План деревни N от картинки «5 натура 1898». Метры, x на восток, y на север, ноль под первой избой.
Всё, что видно на картинке, стоит на своих местах (scene.LAY["natura"]), остальное добавлено вокруг."""
import math
import numpy as np

T0 = [(-60, -17), (-15, -12.2), (0, -9.6), (10, -5), (14.5, 4), (14, 15), (9.5, 28), (2, 44), (-6, 62), (-10, 82), (-6, 110), (10, 160)]  # колея с картинки
LANES = {
    "T0": T0,
    "LW": [(-60, -17), (-84, -27), (-108, -22), (-130, -8), (-146, 16), (-176, 58), (-215, 96)],             # за овраг
    "LE": [(12.6, -2), (22, -14), (40, -18), (57, -11), (74, -19), (90, -31), (101, -36)],                    # к большой дороге
    "LN": [(57, -11), (62, 12), (53, 36), (59, 58), (52, 80), (30, 102), (8, 113), (-5, 108)],                # задворки, вверх к церкви
    "LS": [(3, -9), (9, -24), (2, -38), (5, -53)],                                                            # к воде
    "LM": [(10, 160), (18, 186), (4, 203), (-30, 197)],                                                       # к усадьбе
}
BIG = [(236, 460), (206, 320), (178, 205), (146, 112), (125, 40), (112, 0), (101, -38), (86, -78), (66, -114), (52, -150), (38, -215), (20, -310), (-14, -460)]
ALLEY = [(172, 190), (120, 212), (60, 212), (4, 203)]
VALLEY = [(-330, -60), (-210, -82), (-130, -92), (-60, -84), (0, -87), (50, -86), (86, -78), (130, -72), (200, -84), (330, -120)]
RAVINE = [(-60, -74), (-63, -50), (-53, -26), (-44, -5), (-34, 18), (-30, 34), (-37, 52), (-46, 70)]          # к 1898 году
RAV1950 = [(-46, 70), (-51, 78), (-50, 88)]                                                                  # докуда дойдёт к 1950-му
GARDEN = (-62, 6, 11, 12)                                                                                      # сад у оврага: держит склон
FENCE = [(10.4, 18.0), (3, 19.4), (-3, 19.5), (-14.3, 19.5)]                                                    # забор к дубу на картинке 1898 года; в деревне по годам его нет
OAK = (-15.5, 19.5); CHURCH = (-24, 101); MANOR = (-62, 196); MILLS = [(-66, 84), (-88, 108)]
CEM = (-52, 127, 15, 11); SCHOOL = (-25, 134); INN = (121, -22); SMITHY = (116, -47); BRIDGE = (-53.5, -16.6)
WATER = -5.5
EHILL = (88, 62, 34, 5.5)

# дворы с картинки: x, y, поворот
OLD = [(0, 0, .03), (24, 9.5, -1.75), (22.4, 27, -1.95), (-1.5, 29, 1.2), (17, 45, -2.2), (-9, 47, 1.1), (9.5, 63, -2.0), (-19, 66, 1.2), (5, 84, -1.7)]
# крыши и сараи дворов с картинки: соседи не должны повторяться
OLDROOF = {   # x, y: (крыша, сарай: вид, длина, крыша сарая)
    (24, 9.5): (dict(tint="new", hip=.25), ("barn", 7.5, dict(tint="old", hip=.9))),
    (22.4, 27): ("shingle", ("shed", 4.6, dict(tint="old"))),
    (-1.5, 29): (None, ("barn", 6.5, dict(tint="old"))),
    (17, 45): ("plank", ("barn", 5.0, dict(tint="moss", hip=.3))),
    (-9, 47): (dict(tint="old", hip=.7), ("barn", 6.5, None)),
    (9.5, 63): (dict(tint="moss", hip=1.35, hh=1.18), None),
    (-19, 66): (dict(tint="new", hip=.95), ("barn", 5.4, "plank")),
    (5, 84): ("#5c7f6e", ("barn", 4.6, "plank")),                              # дом священника
}
# середина между двумя улицами: вместо домов сад, огороды и выгон с колодцем
MIDDLE = [("orchard", 32, 66, .35, 8, 9, 10), ("potato", 36, 41, -.25, 6, 5, 0), ("orchard", 35, 22, .1, 6, 6, 5), ("cabbage", 27, 87, .5, 5, 4.5, 0)]
MIDWELL = (33.6, 57)      # здесь колодец стоит в готовой сцене; поляна вокруг прежней точки (30, 53) тоже свободна
MIDDLE73 = [("orchard", 31, 70, .35, 8, 5.5, 10)] + MIDDLE[1:]      # с 1873-го сад посередине кончается, не доходя до колодца
# пока деревня мала, на пустых местах общие и дальние огороды за плетнём; последнее число: до какого года
MIDDLE0 = [("cabbage", -.4, 31, .5, 2.8, 4.2, 1837), ("hemp", 48.2, 27, .1, 2., 5, 1860), ("cabbage", 50, 54.5, -.05, 2.6, 6, 1860), ("hemp", 45.5, 74, .3, 3.4, 6.5, 1860)]
SHORE = [(5, -51), (20, -48.5), (34, -48), (45, -41.5)]      # тропа берегом
GREEN = [[(-23, -12.5), (-20.5, -2), (-18.5, 12), (-16.5, 17)], [(-17.5, 21), (-30, 31), (-46, 41), (-66, 48)], [(-9.5, 26.5), (-14, 23)]]      # к дубу и мимо него в рощу: пока овраг короткий
# новые: имя, x, y, улица, как повёрнут (0 лицом, 1 торцом влево, -1 торцом вправо), достаток, двор, что вокруг
NEW = [
    ("в1", 36, -5, "LE", 0, "mid", "L", "cabbage orchard2 stack"),
    ("в2", 44, -28, "LE", 1, "poor", "none", "potato weeds"),
    ("в3", 72, 1, "LE", 0, "rich", "U", "orchard6 bees cabbage flowers"),
    ("в4", 64.5, -30, "LE", 0, "old", "shed", "hemp log"),
    ("в5", 90, -13, "LE", -1, "mid", "line", "sun potato stack stack"),
    ("з1", 74, 22, "LN", 1, "mid", "apart", "orchard4 potato"),
    ("з3", 68, 40, "LN", 0, "old", "none", "weeds potato"),
    ("з4", 45, 51, "LN", 1, "mid", "L", "cabbage laundry stack"),
    ("з5", 75, 63, "LN", 0, "rich", "U", "orchard7 bees sun"),
    ("з6", 44, 74, "LN", -1, "mid", "line", "potato hemp"),
    ("з7", 68, 88, "LN", 0, "mid", "apart", "cabbage stack orchard2"),
    ("з8", 41, 107, "LN", 0, "poor", "none", "potato log"),
    ("з9", 23, 118, "LN", 1, "empty", "none", "weeds"),
    ("н1", 32, -42, "LS", 0, "mid", "L", "cabbage sun"),
    ("н2", -9, -29.5, "LS", 0, "mid", "apart", "potato laundry orchard2"),
    ("н3", -26, -39, "LS", 1, "poor", "shed", "net hemp"),
    ("н4", 56, -46, "LE", -1, "old", "shed", "weeds log"),
    ("о1", -86, -8, "LW", 0, "mid", "L", "cabbage stack"),
    ("о2", -79, -45, "LW", 0, "mavr", "none", "cabbage log"),
    ("о3", -109, -2, "LW", -1, "old", "shed", "hemp log"),
    ("о4", -121, -46, "LW", 0, "rich", "U", "orchard5 sun bees"),
    ("о5", -126, 18, "LW", 1, "mid", "apart", "potato stack"),
    ("о6", -152, -6, "LW", 0, "poor", "shed", "weeds potato"),
    ("о7", -140, 37, "LW", 0, "mid", "line", "cabbage laundry"),
    ("д1", 143, 52, "BIG", 0, "mid", "line", "sun potato stack"),
    ("о8", -172, 78, "LW", 0, "poor", "shed", "hemp log weeds"),
    ("ц1", 18, 137, "T0", 0, "mid", "L", "orchard3 potato"),
    ("ц2", -12, 150, "T0", 1, "poor", "shed", "hemp"),
    ("ц3", 27, 160, "T0", 0, "mid", "apart", "cabbage stack stack"),
    ("п1", 86, -124, "BIG", 0, "mid", "L", "cabbage sun stack"),
    ("п2", 36.5, -141, "BIG", 1, "old", "shed", "orchard2 potato"),
    # старое гнездо деревни: эти дворы стоят тесно у колеи и пруда с 1800 года, к 1884-му хозяева разошлись на место просторнее
    ("н5", -24, -23.5, "T0", 0, "mid", "L", "laundry"),
    ("н6", 18, -28, "LS", 0, "old", "shed", "log"),
    ("н7", -11, -47, "LS", 1, "poor", "shed", "net"),
    ("в6", 51, 4, "LE", 0, "mid", "apart", "bees"),
    ("к10", -28, 81.5, "T0", 0, "old", "shed", "flowers"),
]


ROOFS = {
    "в1": (dict(tint="std", hip=1.3, hh=1.2), dict(tint="old")), "в2": (dict(tint="moss", hip=.7, sag=.5), None), "в3": (dict(tint="new", hip=.8), "plank"), "в4": (dict(tint="old", hip=.5, sag=.55), dict(tint="moss")),
    "в5": ("shingle", dict(tint="new")), "з1": (dict(tint="new", hip=.3), dict(tint="old")), "з3": (dict(tint="moss", hip=.6, sag=.5), None), "з4": (dict(tint="old", hip=1.2, hh=1.1), "plank"), "з5": ("#6d3b2c", dict(tint="std")),
    "з6": ("plank", dict(tint="new")), "з7": ("shingle", dict(tint="old")), "з8": (dict(tint="old", hip=.6, sag=.5), None), "з9": (dict(tint="moss", hip=.7, sag=.6), None),
    "н1": (dict(tint="new", hip=.9), "plank"), "н2": (dict(tint="std", hip=.3), dict(tint="old")), "н3": (dict(tint="moss", hip=.8, sag=.5), None), "н4": (dict(tint="old", hip=.4, sag=.5), dict(tint="std")),
    "о1": ("shingle", dict(tint="std")), "о2": (dict(tint="new", hip=.9), None), "о3": (dict(tint="old", hip=.6, sag=.5), None), "о4": ("#6d3b2c", dict(tint="new")), "о5": (dict(tint="std", hip=1.2), dict(tint="old")), "о6": (dict(tint="moss", hip=.6, sag=.5), None), "о7": ("plank", dict(tint="std")), "о8": (dict(tint="old", hip=.7, sag=.5), None),
    "ц1": (dict(tint="new", hip=.9), dict(tint="old")), "ц2": (dict(tint="moss", hip=.7, sag=.5), None), "ц3": ("shingle", dict(tint="new")), "д1": ("plank", dict(tint="old")), "п1": (dict(tint="std", hip=.3), "plank"), "п2": (dict(tint="old", hip=.7, sag=.5), None),
    "н5": (dict(tint="new", hip=.5), dict(tint="old")), "н6": (dict(tint="std", hip=1.25, hh=1.12), dict(tint="moss")), "н7": (dict(tint="old", hip=.35, sag=.5), None), "в6": (dict(tint="std", hip=.35), dict(tint="new")), "к10": (dict(tint="moss", hip=1.1), dict(tint="old")),
}


def dense(P, n=10):
    P = np.asarray(P, float); q = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); C = []
    for i in range(1, len(q) - 2):
        for t in np.linspace(0, 1, n + 1)[:-1]: C.append(.5 * ((2 * q[i]) + (-q[i - 1] + q[i + 1]) * t + (2 * q[i - 1] - 5 * q[i] + 4 * q[i + 1] - q[i + 2]) * t * t + (-q[i - 1] + 3 * q[i] - 3 * q[i + 1] + q[i + 2]) * t ** 3))
    C.append(P[-1]); return np.array(C)


def near(x, y, P):
    C = dense(P) if len(P) < 40 else P; a, b = C[:-1], C[1:]; v = b - a; t = np.clip(((x - a[:, 0]) * v[:, 0] + (y - a[:, 1]) * v[:, 1]) / (v ** 2).sum(1), 0, 1); q = a + v * t[:, None]; d = np.hypot(q[:, 0] - x, q[:, 1] - y); i = d.argmin(); return d[i], q[i]


def yards():
    r = np.random.default_rng(98); out = []
    for i, (x, y, rz) in enumerate(OLD): out.append(dict(id=f"к{i + 1}", x=x, y=y, rz=rz, kind="old98", plan="", ex="", old=True))
    ways = dict(LANES, BIG=BIG)
    for nm, x, y, ln, turn, kind, plan, ex in NEW:
        d, q = near(x, y, ways[ln]); rz = math.atan2(q[0] - x, -(q[1] - y)) + turn * math.pi / 2 + r.uniform(-.28, .28)
        out.append(dict(id=nm, x=x, y=y, rz=rz, kind=kind, plan=plan, ex=ex, lane=ln, turn=turn, d=d, gate=tuple(q), old=False))
    return out


if __name__ == "__main__":
    Y = yards(); print(len(Y), "дворов")
    H = [(y["id"], y["x"], y["y"]) for y in Y] + [("церковь", *CHURCH), ("двор постоялый", *INN), ("кузница", *SMITHY)]
    for i, a in enumerate(H):
        dd = sorted((math.hypot(a[1] - b[1], a[2] - b[2]), b[0]) for j, b in enumerate(H) if j != i)[0]
        wl = min(near(a[1], a[2], p)[0] for p in LANES.values()); wb = near(a[1], a[2], BIG)[0]; wr = near(a[1], a[2], RAVINE)[0]; wv = near(a[1], a[2], VALLEY)[0]
        cx, cy = a[1] - 18.5, a[2] + 32; az = math.degrees(math.atan2(cx, cy)); fr = "В КАДРЕ" if -57 < az < 7.5 else ""
        flag = "!!" if dd[0] < 15 or wl < 5.5 or wb < 14 or wr < 13 or wv < 30 else ""
        print(f"{a[0]:15s} сосед {dd[0]:5.1f} ({dd[1]}) улица {wl:5.1f} тракт {wb:5.0f} овраг {wr:5.0f} лог {wv:5.0f} {fr} {flag}")

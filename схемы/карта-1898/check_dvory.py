"""Проверка участков одного года: YEAR=1800 python check_dvory.py. Без аргумента обходит все остановки"""
import os, sys, math, itertools, subprocess
if "YEAR" not in os.environ:
    from concurrent.futures import ThreadPoolExecutor
    import plan98, postroiki as L
    run = lambda y: subprocess.run([sys.executable, __file__], env=dict(os.environ, YEAR=str(y)), capture_output=True, text=True)
    with ThreadPoolExecutor(4) as ex: R = list(ex.map(run, sorted(L.STOPS + [1944])))
    for q in R: print(q.stdout.strip() or q.stderr[-600:])
    sys.exit(any(q.returncode for q in R))
import numpy as np
import village as V
P, U, W = V.P, V.US, V.Big(); bad = []; low = []; rect = lambda x, y, a, hu, hv, n=5: [(x + u * math.cos(a) - v * math.sin(a), y + u * math.sin(a) + v * math.cos(a)) for u in np.linspace(-hu, hu, n) for v in np.linspace(-hv, hv, n)]
off = lambda path, C: float(V.pd(*np.array(C).T, path, 60)[0].min()); ln = lambda C: min(off(p, C) for p in P.LANES.values())      # сколько метров до линии
# избы и сараи с картинки: у них своя расстановка
pic = {}
for hx, hy, rz, k in W.L["houses"]:
    i = V.OLDXY[(hx, hy)]; b = P.OLDROOF[(hx, hy)][1]
    if i not in W.farm: pic[i] = [(hx, hy, rz, 5.8, 3.)] + ([(hx - math.sin(rz) * 7.6 - math.cos(rz) * 3, hy + math.cos(rz) * 7.6 - math.sin(rz) * 3, rz + .1, b[1] / 2, 2.)] if b else [])
if "к1" in V.PIC: pic["к1"] = [(0, 0, .03, 6, 3), (-7.5, 14.5, .06, 4, 3)]
base = {"постоялый": [(*P.INN, 0, 9, 9)], "церковь": [(*P.CHURCH, 0, 11, 11)], "дуб": [(*P.OAK, 0, 2, 2)]}
B = {**{i: F["box"] for i, F in W.farm.items()}, **pic, **base}
for (i, a), (j, b) in itertools.combinations(B.items(), 2):
    for p, q in itertools.product(a, b):
        if math.hypot(p[0] - q[0], p[1] - q[1]) < 26 and U.hit(p, q): bad.append(f"{i} и {j} стоят друг на друге")
for i, F in W.farm.items():
    h = next(h for h in W.Y if h["id"] == i); hut = F["box"][0]
    if min(float(U.inside(F["poly"], *c)) for c in rect(*hut)) < -.2: bad.append(f"{i}: изба вылезла за плетень")
    for n, b in enumerate(F["box"]):
        C = rect(*b)
        if ln(C) < 1.9: bad.append(f"{i}: на улице {'изба' if not n else 'постройка'}")
        if off(P.BIG, C) < 9: bad.append(f"{i}: на большой дороге")
        if off(V.RAV, C) < 7: bad.append(f"{i}: в овраге")
        low.append((i, C))
    for b in F["beds"]:
        if any(U.hit(b[:5], q) for q in F["box"][1:]): bad.append(f"{i}: грядка под постройкой")
A = np.array([C for _, C in low]) if low else np.zeros((0, 25, 2)); Z = W.height(A[..., 0].ravel(), A[..., 1].ravel()).reshape(A.shape[:2]) if low else A[..., 0]
bad += [f"{i}: в воде" for (i, _), z in zip(low, Z) if z.min() < P.WATER + .25]
for m in W.mid:
    if any(U.hit(m[1:6], q) for v in B.values() for q in v): bad.append(f"дальний огород {m[1:3]} под постройкой")
    if ln(rect(*m[1:4], m[4] + .9, m[5] + .9)) < 1.9: bad.append(f"дальний огород {m[1:3]} на улице")
# от дуба видно хату у оврага, обвал и лужайку
for name, t in (("хата о2", (-79, -45)), ("обвал в овраге", (-61, -44)), ("лужайка", (-20, -1))):
    for k in np.linspace(.08, .93, 90):
        c = (P.OAK[0] + (t[0] - P.OAK[0]) * k, P.OAK[1] + (t[1] - P.OAK[1]) * k)
        hit = [i for i, v in B.items() if i not in ("о2", "дуб") and any(U.hit((*c, 0, .3, .3), q) for q in v)]
        if hit: bad.append(f"вид от дуба на «{name}» закрывает {hit[0]}"); break
# места, которые занимают варианты решений: участки не должны их съедать
for r in V.LST.V:
    if (r["с"] or 0) > V.YR or (r["по"] or 1950) < V.YR or r["место"] in ("к8", "посадки") or r["место"][:4] in ("сады", "цер", "роща") or r["место"] in ("церковь", "усадьба", "колокол"): continue
    for i, F in W.farm.items():
        if max(float(U.inside(F["poly"], *q)) for q in [(r["x"], r["y"])] + list(r.get("линия") or [])) > (-4 if r["вид"] != "общая" else 0): bad.append(f"вариант {r['id']} на участке {i}")
near = sorted((min(math.dist((a["x"], a["y"]), (b["x"], b["y"])) for b in W.Y if b is not a)) for a in W.Y) if len(W.Y) > 1 else [0]
gap = [min([float(-U.inside(F["poly"], *c)) for c in (G["poly"] + [((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) for a, b in zip(G["poly"], G["poly"][1:] + G["poly"][:1])]) for j, F in W.farm.items() if j != i] or [99]) for i, G in W.farm.items()]
print(V.YR, f"дворов {len(W.Y)}, участков {len(W.farm)}, до соседа в среднем {np.mean(near):.0f} м, участки ближе 4 м к соседнему: {sum(g < 4 for g in gap)},", "замечаний нет" if not bad else "ЗАМЕЧАНИЯ: " + "; ".join(sorted(set(bad))))
sys.exit(bool(bad))

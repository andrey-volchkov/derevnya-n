"""Быстрый план участков без сборки: plany.py ГОД выход.jpg [x0 x1 y0 y1]"""
import sys, os, math
os.environ["YEAR"] = sys.argv[1]
import numpy as np, cv2
import village as V
P, U = V.P, V.US; W = V.Big(); x0, x1, y0, y1 = map(float, sys.argv[3:7]) if len(sys.argv) > 6 else (-70, 105, -65, 105); K = 8.
q = lambda p: np.int32([((x - x0) * K, (y1 - y) * K) for x, y in p]); img = np.full((int((y1 - y0) * K), int((x1 - x0) * K), 3), (120, 170, 140), np.uint8)
X, Y = np.meshgrid(np.arange(x0, x1, 1.), np.arange(y1, y0, -1.)); m = (W.raw(X, Y) < P.WATER).astype(np.uint8); m = cv2.resize(m, img.shape[1::-1]); img[m > 0] = (120, 80, 40)
for p in P.LANES.values(): cv2.polylines(img, [q(P.dense(p))], False, (90, 130, 170), 22, cv2.LINE_AA)
cv2.polylines(img, [q(P.dense(P.BIG))], False, (90, 130, 170), 80); cv2.polylines(img, [q(P.dense(V.RAV))], False, (70, 110, 160), 90)
rect = lambda x, y, a, hu, hv: [(x + u * math.cos(a) - v * math.sin(a), y + u * math.sin(a) + v * math.cos(a)) for u, v in ((-hu, -hv), (hu, -hv), (hu, hv), (-hu, hv))]
for i, F in W.farm.items():
    cv2.fillPoly(img, [q(F["poly"])], (110, 185, 150)); cv2.fillPoly(img, [q(F["yard"])], (120, 150, 175)) if len(F["yard"]) > 2 else None
    for b in F["beds"]: cv2.fillPoly(img, [q(rect(*b[:5]))], (40, 55, 75))
    for p in F["paths"]: cv2.polylines(img, [q(p)], False, (120, 160, 195), 8)
    for p in F["fence"]: cv2.polylines(img, [q(p)], False, (30, 50, 90), 3)
    for p in F["poles"]: cv2.polylines(img, [q(p)], False, (150, 170, 190), 2)
    for s in F["serv"]: cv2.fillPoly(img, [q(rect(*s["at"], s["rz"], s["L"] / 2, s["W"] / 2))], (90, 130, 160))
    for x, y, R, _ in F["stacks"]: cv2.circle(img, q([(x, y)])[0].tolist(), int(R * K), (90, 210, 230), -1)
    for x, y, k in F["trees"]: cv2.circle(img, q([(x, y)])[0].tolist(), 16, (70, 140, 60) if k == "willow" else (210, 200, 240), 3)
    if F["logs"]: cv2.fillPoly(img, [q(rect(*F["logs"][:3], F["logs"][3] / 2, .5))], (60, 100, 150))
for m_ in W.mid: cv2.fillPoly(img, [q(rect(*m_[1:6]))], (40, 55, 75)); cv2.polylines(img, [q(rect(*m_[1:4], m_[4] + 1, m_[5] + 1))], True, (30, 50, 90), 3)
for h in W.Y: hu, hv = h.get("hut") or U.HUT.get(h["kind"], (6, 3.2)); cv2.fillPoly(img, [q(rect(h["x"], h["y"], h["rz"], hu, hv))], (90, 200, 225)); cv2.putText(img, {"к": "k", "в": "v", "н": "n", "з": "z", "о": "o", "ц": "c", "п": "p", "д": "d"}[h["id"][0]] + h["id"][1:], (q([(h["x"], h["y"])])[0] - (14, -6)).tolist(), 0, .7, (0, 0, 0), 2, cv2.LINE_AA)
for x, y, r in ((*P.OAK, 5), (*P.CHURCH, 8), (*P.INN, 10), (*P.MIDWELL, 1.5)): cv2.circle(img, q([(x, y)])[0].tolist(), int(r * K), (40, 40, 160), 3)
cv2.imwrite(sys.argv[2], cv2.resize(img, None, fx=.8, fy=.8, interpolation=cv2.INTER_AREA), [1, 85]); print(len(W.farm), "участков из", len(W.Y), "без:", [h["id"] for h in W.Y if h["id"] not in W.farm], "| плетень м", round(sum(math.dist(*p[:2]) for F in W.farm.values() for p in F["fence"])), "| служб", sum(len(F["serv"]) for F in W.farm.values()), "стогов", sum(len(F["stacks"]) for F in W.farm.values()), "грядок", sum(len(F["beds"]) for F in W.farm.values()), "| площадь", {i: round(U.area(F["poly"])) for i, F in W.farm.items()})

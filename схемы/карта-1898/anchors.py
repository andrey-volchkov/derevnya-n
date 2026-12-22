"""Где на кадре с высоты стоит каждая постройка: x, y в долях кадра"""
import os; os.environ["YEAR"] = "1898"
import json, numpy as np, village as V, postroiki as L
from campick import proj
g = V.Big(); cam = ((220, -240, 120), -38, -21.7, 42); out = {}
items = {i: xy for i, xy in L.XY.items()}; items.update({c[0]: (c[2], c[3]) for c in L.C})
tall = {"церковь": 9, "мельница1": 6, "мельница2": 6, "дуб": 6, "усадьба": 5}
for k, (x, y) in items.items():
    z = float(g.height(np.array([float(x)]), np.array([float(y)]))[0]); z = max(z, -5) if k not in ("мост",) else 0
    X, Yy, _ = proj(cam, x, y, z + tall.get(k, 2.5)); out[k] = [round(X / 1600, 4), round(Yy / 900, 4)]
json.dump(out, open("anchors.json", "w"), ensure_ascii=False); bad = {k: v for k, v in out.items() if not (.01 < v[0] < .99 and .02 < v[1] < .98)}; print(len(out), "вне кадра:", bad)

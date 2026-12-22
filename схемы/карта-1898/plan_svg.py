"""Схема сверху: настоящий вид сверху из сцены плюс подписи по координатам из plan98.py"""
import json, base64, math, numpy as np, cv2
import plan98 as P
from post import load, srgb, sm, fbm
X0, X1, Y0, Y1 = -215, 195, -195, 250; W, H = 1640, 1780; k = W / (X1 - X0)
im, z, N = load("F_plan"); im = cv2.resize(im, (W, H), interpolation=cv2.INTER_AREA) if im.shape[1] != W else im; z = cv2.resize(z, (W, H), interpolation=cv2.INTER_NEAREST)
yy, xx = np.mgrid[0:H, 0:W]; wx, wy = X0 + (xx + .5) / k, Y1 - (yy + .5) / k
wm = cv2.GaussianBlur(((np.abs(z - 405.5) < .03) & (wx < 95) & (wy < -35) & (wy > -150)).astype(np.float32), (0, 0), 1.0); dep = cv2.GaussianBlur(wm, (0, 0), 26)
l = im @ np.array([.21, .72, .07]); im = l[..., None] + (im - l[..., None]) * 1.02; im = np.clip(im, 0, 1) ** .80 * 1.06
blue = srgb("#6ba3b8") * (1 - dep[..., None]) + srgb("#2f6a8c") * dep[..., None]; blue = blue * (.94 + .12 * fbm(wx * .1, wy * .25, 3, 5))[..., None]; im = im * (1 - wm[..., None] * .86) + blue * wm[..., None] * .86
cv2.imwrite("plan_base.jpg", (np.clip(im, 0, 1)[..., ::-1] * 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 92])
p = lambda x, y: ((x - X0) * k, (Y1 - y) * k); out = []
def path(pts, st): out.append('<path d="M' + "L".join("%.1f %.1f" % p(*q) for q in pts) + f'" style="{st}"/>')
def text(x, y, s, cls="t", a="middle", rot=0):
    u, v = p(x, y); out.append(f'<text class="{cls}" x="{u:.1f}" y="{v:.1f}" text-anchor="{a}"' + (f' transform="rotate({rot} {u:.1f} {v:.1f})"' if rot else "") + f'>{s}</text>')
def box(x, y, a, b, rz=0): c, s = math.cos(rz), math.sin(rz); path([(x + u * c - v * s, y + u * s + v * c) for u, v in ((-a, -b), (a, -b), (a, b), (-a, b), (-a, -b))], "fill:none;stroke:#fff;stroke-width:9;stroke-linejoin:round;opacity:.8"); path([(x + u * c - v * s, y + u * s + v * c) for u, v in ((-a, -b), (a, -b), (a, b), (-a, b), (-a, -b))], "fill:none;stroke:#c4231b;stroke-width:5;stroke-linejoin:round")
# граница камеры: оболочка дворов, церкви, усадьбы, дальнего берега
from itertools import product
Q = [(h["x"], h["y"]) for h in P.yards()] + [P.INN, P.CHURCH, P.MANOR, P.MILLS[1], (12, -158), (86, -124)]
C = np.array([(x + 24 * math.cos(a), y + 24 * math.sin(a)) for x, y in Q for a in np.linspace(0, 6.28, 25)], np.float32); hull = cv2.convexHull(C)[:, 0]
edge = [tuple(map(float, q)) for q in hull]
path(edge + [edge[0]], "fill:none;stroke:#fff;stroke-width:7;opacity:.55"); path(edge + [edge[0]], "fill:none;stroke:#1b3f94;stroke-width:3.5")
rv = P.dense(P.RAV1950); path([tuple(q) for q in rv], "fill:none;stroke:#fff;stroke-width:9;opacity:.7;stroke-dasharray:14 11"); path([tuple(q) for q in rv], "fill:none;stroke:#8a3b12;stroke-width:5;stroke-dasharray:14 11")
box(0, 1, 8, 5.5, .03); box(-1.5, 29, 6.8, 4.6, 1.2); o = next(h for h in P.yards() if h["id"] == "о1"); box(o["x"], o["y"], 7, 5, o["rz"]); m = next(h for h in P.yards() if h["id"] == "о2"); box(m["x"], m["y"], 6, 4.6, m["rz"])
PTS = [(1, 12, -158, 9), (2, 18.5, -32, -25), (3, 74, -112, 1), (4, -29.5, 8, 50), (5, -15, 88, 157)]
for n, x, y, az in PTS:
    u, v = p(x, y); a = math.radians(az); f = [(u + 62 * math.sin(a + d), v - 62 * math.cos(a + d)) for d in np.linspace(-.5, .5, 9)]; out.append(f'<path d="M{u:.1f} {v:.1f}L' + "L".join("%.1f %.1f" % q for q in f) + 'Z" style="fill:#1b3f94;opacity:.42"/>')
    out.append(f'<circle cx="{u:.1f}" cy="{v:.1f}" r="19" style="fill:#1b3f94;stroke:#fff;stroke-width:4"/><text class="n" x="{u:.1f}" y="{v + 9:.1f}" text-anchor="middle">{n}</text>')
text(-46, 101, "Церковь", "b", "end"); text(-94, 93, "Мельницы", "b", "end"); text(-62, 176, "Усадьба", "b"); text(-52, 141, "Кладбище"); text(-20, 23.5, "Старый дуб", "t", "end"); text(-51.5, 53, "Овраг", "i", rot=72)
text(-62, -88, "Пруд", "i big"); text(134, -8, "Постоялый двор", "b", "middle"); text(124, -56, "Кузница", "t", "start"); text(-60, -25.5, "Мост", "t", "middle")
text(158, 106, "Большая дорога", "i", rot=-69); text(173, 236, "на Орёл", "t", "end"); text(12, -190, "на Курск", "t", "end"); text(-7, 121, "Площадь", "t", "end") if False else None
text(16, -12.5, "", "r"); text(21, -9.5, "Жердевы", "r", "start"); text(-94, 7, "Бровины", "r", "end"); text(-62, 5, "Сад Бровиных", "t"); text(-79, -57, "Маврины", "r"); text(-139, 60, "Поля", "i"); text(108, 160, "Поля", "i"); text(60, 220, "Липовая аллея", "t")
u, v = p(-207, -186); out.append(f'<path d="M{u} {v}h{50 * k}" style="stroke:#fff;stroke-width:9"/><path d="M{u} {v}h{50 * k}" style="stroke:#1f2413;stroke-width:4"/><text class="t" x="{u}" y="{v - 12}">50 м</text>')
b64 = lambda f: base64.b64encode(open(f, "rb").read()).decode(); F = "/home/user/plan/site/fonts/"
face = "".join(f'@font-face{{font-family:P{w};src:url(data:font/woff2;base64,{b64(F + n + "-cyrillic.woff2")});unicode-range:U+0400-04FF}}@font-face{{font-family:P{w};src:url(data:font/woff2;base64,{b64(F + n + "-latin.woff2")});unicode-range:U+0000-00FF}}' for w, n in (("t", "pts"), ("b", "ptsb"), ("i", "ptsi")))
open("plan.html", "w").write(f'<meta charset=utf-8><style>{face}body{{margin:0}}text{{paint-order:stroke;stroke:#fffaf0;stroke-width:7;stroke-linejoin:round;fill:#1f2413}}.t{{font:27px Pt}}.b{{font:32px Pb}}.i{{font:32px Pi;fill:#23465c}}.big{{font-size:44px}}.r{{font:33px Pb;fill:#b3221b}}.n{{font:26px Pb;fill:#fff;stroke:none}}</style><svg width="{W}" height="{H}" viewBox="0 0 {W} {H}"><image href="data:image/jpeg;base64,{b64("plan_base.jpg")}" width="{W}" height="{H}"/>{"".join(out)}</svg>')
json.dump(dict(edge=[[round(a, 1), round(b, 1)] for a, b in edge], points=PTS), open("camera.json", "w"))

"""Небо, дымка, дым из труб и цвет для любого ракурса: те же приёмы, что в post.py."""
import sys, json, math, functools
import post as Q
from post import *
name, out = sys.argv[1:3]; J = json.load(open(name + ".json")); c = J["cam"]; W0 = 1920
r0, p0 = Q.rays, Q.project
Q.rays = functools.partial(r0, pitch=c["pitch"], az=c["az"], lens=c["lens"]); Q.project = functools.partial(p0, loc=tuple(c["loc"]), pitch=c["pitch"], az=c["az"], lens=c["lens"])
def sky2(W, H, mode="natura"):   # облака в честной перспективе, чтобы не тянулись полосами вверху кадра
    a, e = Q.rays(W, H); el = np.degrees(e); az = np.degrees(a); t = sm(-1, 13, el)[..., None]; c0, c1, c2 = srgb("#f6e3c4"), srgb("#cfdbe0"), srgb("#86aecb")
    B = np.where(t < .4, c0 + (c1 - c0) * (t / .4), c1 + (c2 - c1) * ((t - .4) / .6)); glow = np.exp(-((az + 60) / 40) ** 2) * np.exp(-np.maximum(el, 0) / 7.); B = B + (srgb("#ffe2a8") - B) * (glow * .55)[..., None]
    r = 1 / (np.sin(np.maximum(e, 0)) + .13); U, V = r * np.sin(a) * 1.25 + 4, r * np.cos(a) * 1.25 + 9; dens = lambda u, v: fbm(u, v, 6, 5, .52); D = dens(U, V); D2 = dens(U - .10, V - .06)
    al = sm(.50, .66, D) * sm(-.5, 2., el); lit = np.clip(.62 + (D - D2) * 5., 0, 1)[..., None]; cl = srgb("#b9b8bf") * (1 - lit) + srgb("#fff6e4") * lit; return B * (1 - al[..., None]) + cl * al[..., None]
if name != "kartinka": Q.sky = sky2
im, z, N = load("F_" + name); H, W = z.shape; S = Q.sky(W, H, "natura"); far = (z > 1e6).astype(np.float32); m = cv2.GaussianBlur(far, (0, 0), .7 * W / 1920)[..., None]
d = np.minimum(z, 4000.); h = 1 - np.exp(-np.maximum(d - 55, 0) / 780); a, e = Q.rays(W, H); hz = srgb("#e9dcc6"); h = np.where(far > .5, 0, h); im = im * (1 - h[..., None] * .86) + hz * h[..., None] * .86; im = im * (1 - m) + S * m
F = c["lens"] / 36 * W; X, Y = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32)); col = srgb("#e9e4dc")
for i, p in enumerate(J["smoke"]):
    v = np.asarray(p, float) - c["loc"]; az = math.radians(c["az"]); fw = v[0] * math.sin(az) + v[1] * math.cos(az)
    if fw < 6: continue
    x0, y0, dd = Q.project(p, W, H); s = F / dd; hh = 7. * s
    if not (-hh < x0 < W + hh and -50 < y0 < H + hh) or hh < 4: continue
    t = np.clip((y0 - Y) / hh, 0, 1); mk = (Y < y0) & (Y > y0 - hh) & (np.abs(X - x0) < 2.2 * hh); cx = x0 + hh * (.10 * t + .95 * t ** 1.7) + s * .35 * np.sin(t * 7 + i * 2) * t; w = s * (.20 + 1.55 * t ** .9); u = (X - cx) / w
    al = np.zeros((H, W), np.float32); nz = fbm(u[mk] * 1.1 + i * 9, t[mk] * 7.5 - i * 3, 4, 3 + i); al[mk] = np.exp(-u[mk] ** 2 * 1.3) * (1 - t[mk]) ** 1.25 * sm(.25, .7, nz) * .55 * sm(0, .05, t[mk]); al *= (z > dd - 3); im = im * (1 - al[..., None]) + col * al[..., None]
g = np.exp(-(((np.degrees(a) + 90) / 40) ** 2)) * np.exp(-np.maximum(e + .02, 0) / .16); im = im + (srgb("#ffd890") * (g * .14)[..., None])
dull = {"god1933": .82, "god1942": .8, "god1943": .5}.get(name)
if dull: lum = (im @ np.array([.21, .72, .07], np.float32))[..., None]; im = (lum + (im - lum) * dull) * np.array([.96, .97, 1.], np.float32) * (.86 + .14 * dull)
save(grade(im.astype(np.float32), 1.10, 1.06, .025, .18), out)

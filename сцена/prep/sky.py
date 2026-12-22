"""Свет: таблица цвета (как в Blender), рассеянный свет неба, само небо по всему кругу."""
from common import *
import subprocess, tempfile
from PIL import Image

SUN_AZ, SUN_EL = 230., 22.       # азимут и высота солнца, как в исходном свете
LUT, LO, HI = 33, -12., 5.


def blender_part(tmp):
    """отдельный запуск Blender: таблица цвета и карта света неба из исходного light.py"""
    import bpy
    s = bpy.context.scene; bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s['zfloor'] = 0.; bpy.ops.wm.save_as_mainfile(filepath=tmp + '/e.blend')
    t = open(os.path.join(SRC, 'light.py'), encoding='utf-8').read().replace("sys.path.insert(0,'.')", 'pass')
    a = "c.sensor_width=36"; assert t.count(a) == 1; t = t.replace(a, "c.sensor_width=36; c.type='PANO'; c.panorama_type='EQUIRECTANGULAR'"); a = "sun(rot,el,4.6 if"; assert t.count(a) == 1; t = t.replace(a, "sun(rot,el,0*4.6 if")
    sys.argv = ['light.py', tmp + '/e.blend', 'natura', 'live', tmp + '/env', '512', '256', '64', json.dumps(dict(cam=dict(loc=(0, 0, 0), az=0, pitch=0)))]
    exec(compile(t, 'light.py', 'exec'), {'__name__': '__main__'})
    s = bpy.context.scene; x = 2 ** (LO + (HI - LO) * np.arange(LUT) / (LUT - 1)); b, g, r = np.meshgrid(x, x, x, indexing='ij'); px = np.stack([r, g, b, np.ones_like(r)], -1).reshape(-1, 4).astype(np.float32)
    im = bpy.data.images.new('lut', LUT * LUT, LUT, float_buffer=True); im.colorspace_settings.name = 'Linear Rec.709'; im.pixels.foreach_set(px.ravel()); im.update()
    st = s.render.image_settings
    try: st.media_type = 'IMAGE'
    except Exception: pass
    st.file_format = 'PNG'; st.color_depth = '16'; st.color_mode = 'RGB'; im.save_render(tmp + '/lut.png', scene=s)


def grade(im, con=1.10, sat=1.06, warm=.025):
    """та же обработка, что в исходном post.py, без виньетки и зерна"""
    l = im @ np.array([.2126, .7152, .0722]); im = l[..., None] + (im - l[..., None]) * sat; im = (im - .45) * con + .45; hi = sm(.4, .95, l)[..., None]
    return np.clip(im + np.array([warm, warm * .35, -warm * .8]) * hi + np.array([-warm * .5, 0, warm * .7]) * (1 - hi) * .8, 0, 1)


def sh9(env, ground):
    """свет неба -> 9 коэффициентов на канал; нижняя половина: отражённый свет земли"""
    H, W, _ = env.shape; el = np.pi / 2 - (np.arange(H) + .5) / H * np.pi; az = ((np.arange(W) + .5) / W - .5) * 2 * np.pi; E, Z = np.meshgrid(el, az, indexing='ij'); dw = np.cos(E) * (np.pi / H) * (2 * np.pi / W)
    d = to_three(np.stack([np.sin(Z) * np.cos(E), np.cos(Z) * np.cos(E), np.sin(E)], -1)); L = np.where((E > 0)[..., None], env, ground); x, y, z = d[..., 0], d[..., 1], d[..., 2]
    Y = np.stack([np.full_like(x, .282095), .488603 * y, .488603 * z, .488603 * x, 1.092548 * x * y, 1.092548 * y * z, .315392 * (3 * z * z - 1), 1.092548 * x * z, .546274 * (x * x - y * y)])
    A_ = np.array([np.pi] + [2.094395] * 3 + [.785398] * 5); c = np.einsum('khw,hwc,hw->kc', Y, L, dw) * A_[:, None]; up = (L * (np.sin(np.maximum(E, 0)) * dw)[..., None]).sum((0, 1)); return c, up


# порядок множителей совпадает с тем, что читает браузер: 1, y, z, x, xy, yz, 3zz-1, xz, xx-yy
def sky(W, H, r0, r1):
    c = lambda h: np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]); v = (np.arange(r0, r1) + .5) / H; el = (-3 + 93 * v ** 1.6)[:, None] * np.ones((1, W)); az = ((np.arange(W) + .5) / W * 360 - 180)[None] * np.ones((r1 - r0, 1))   # 0: север, вправо восток
    ds = (az - SUN_AZ + 540) % 360 - 180; t = sm(-1, 13, el)[..., None]; c0, c1, c2, c3 = c('#f6e3c4'), c('#d3dee1'), c('#94b7cf'), c('#6f9bbf'); B = np.where(t < .4, c0 + (c1 - c0) * (t / .4), c1 + (c2 - c1) * ((t - .4) / .6)); B = B + (c3 - B) * (sm(12, 60, el) * .8)[..., None]
    glow = .50 * np.exp(-(ds / 82) ** 2) * np.exp(-np.maximum(el, 0) / 8.) + .55 * np.exp(-(ds / 34) ** 2) * np.exp(-np.maximum(el, 0) / 22.); B = B + (c('#ffe2a8') - B) * np.clip(glow, 0, .92)[..., None]
    core = np.exp(-np.hypot(ds * np.cos(np.radians(el)), el - SUN_EL) / 7.); B = B + (c('#fff4d8') - B) * np.clip(core * 1.05, 0, 1)[..., None]
    a, e = np.radians(az), np.radians(np.maximum(el, -.4)); q = np.cos(e) / (np.sin(e) + .20); X, Y = q * np.sin(a), q * np.cos(a); sa = math.radians(SUN_AZ); k = 1.35
    den = lambda x, y: fbm(x * k + 40 + 1.1 * (fbm(x * .7 + 9, y * .7, 3, 77) - .5), y * k + 40, 7, 5, .50); D = den(X, Y); D2 = den(X + .11 * math.sin(sa), Y + .11 * math.cos(sa))
    al = sm(.50, .665, D) ** .85 * sm(-.4, 2.2, el) * (1 - .35 * sm(45, 85, el)); near = np.exp(-(ds / 50) ** 2); lit = np.clip(.62 + (D - D2) * 4.0 + .25 * near * (1 - sm(.58, .72, D)), 0, 1)[..., None]
    C = c('#b9b8bf') * (1 - lit) + c('#fff6e4') * lit; C = C + (c('#ffe9bd') - C) * (near * .35)[..., None]; return B * (1 - al[..., None]) + C * al[..., None]


def draw():
    from concurrent.futures import ProcessPoolExecutor
    W, H, n = 8192, 1536, 16
    with ProcessPoolExecutor(4) as ex: img = np.concatenate([a.result() for a in [ex.submit(sky, W, H, H * i // n, H * (i + 1) // n) for i in range(n)]])
    Image.fromarray(u8(grade(img)[::-1])).save(os.path.join(OUT, 'sky.webp'), quality=90, method=4); print('небо', os.path.getsize(os.path.join(OUT, 'sky.webp')) / 1e6, 'МБ')


def light():
    import OpenEXR, cv2
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run([sys.executable, __file__, 'blender', tmp], check=True, stdout=subprocess.DEVNULL)
        lut = cv2.imread(tmp + '/lut.png', cv2.IMREAD_UNCHANGED)[..., ::-1] / 65535.; lut = grade(lut[::-1].reshape(-1, 3)); f = OpenEXR.File(tmp + '/env.exr', separate_channels=True); ch = {}
        for p in f.parts: ch.update({k: v.pixels for k, v in p.channels.items()})
        env = np.stack([next(v for k, v in ch.items() if k.endswith('Combined.' + x)) for x in 'RGB'], -1).astype(float)
    sun = 4.6 * np.array([1, .80, .56]); e0, up = sh9(env, np.zeros(3)); g = np.array([.105, .118, .045]) * (sun * math.sin(math.radians(SUN_EL)) + up) / np.pi; c, _ = sh9(env, g)
    pk = Pack(); pk.add('lut', np.c_[np.round(lut * 65535), np.full(len(lut), 65535)].astype('<u2'), 4, True); a, e = math.radians(SUN_AZ), math.radians(SUN_EL); d = to_three(np.array([math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e)]))
    pk.meta('light', dict(lut=LUT, lo=LO, hi=HI, sh=c.round(5).tolist(), sun=sun.round(4).tolist(), dir=d.round(5).tolist(), up=up.round(4).tolist())); pk.save('light.bin'); print('свет неба сверху', up.round(2), 'солнце', sun.round(2))


if __name__ == '__main__':
    if len(sys.argv) > 2: blender_part(sys.argv[2])
    elif sys.argv[1:] == ['sky']: draw()
    else: light(); draw()

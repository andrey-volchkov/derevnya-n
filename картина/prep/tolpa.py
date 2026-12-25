"""Кто стоит в кадре. Тела и позы из «Персонажей», зимняя одежда из zima.py. Место: сколько метров от ворот к нам и вправо, поворот: куда смотрит относительно ворот (плюс это вправо)."""
import os, subprocess, tempfile
import numpy as np
import scena as Q, zima as Z, sani
from zhiteli import People, stand

GATE_AZ = 261      # с дороги на ворота, градусы от севера по часовой
TOP = {'овчина': '#7d6448', 'армяк': '#675f56', 'тёмный': '#4b423e', 'бурый': '#61493a', 'рыжий': '#7c5538', 'сизый': '#50535c'}
FUR = ('#8d7c66', '#5d5046', '#9c8b72'); CAP = ('#46382c', '#5c5044', '#38322e'); SHAWL = {'серый': '#97908a', 'красный': '#8a4236', 'синий': '#565f7c', 'бурый': '#75604c', 'белый': '#bdb4a6'}; SKIRT = ('#4a3a3c', '#3c3f4c', '#5a3c3c'); HAIR = ('#5a4030', '#7a5236', '#463428')
# тип, поза, от ворот, вправо, доворот, верх, шаль у женщин, что ещё
CROWD = [
    ('paren', 'fakel_vpered', 1.5, 1.15, -20, 'сизый', {'mirror': True}), ('muzhik', 'fakel_vverh', 2.5, -1.35, 12, 'тёмный', {}), ('muzhik', 'kulak', 2.7, 1.75, -8, 'армяк', {'mirror': True}), ('muzhik', 'tolpa', 3.3, -.35, 4, 'бурый', {'hold': .62}),
    ('paren', 'zovet', 4.5, .75, -4, 'овчина', {}), ('muzhik', 'tolpa', 4.4, -2.7, 14, 'армяк', {'hold': .12}), ('starik', 'zaslon', 4.0, 2.9, -34, 'тёмный', {'mirror': True}), ('paren', 'krichit', 5.3, -.75, 6, 'тёмный', {}),
    ('baba', 'ahnula', 5.6, 2.35, -58, 'бурый', 'серый', {}), ('muzhik', 'fakel', 5.9, -3.55, 24, 'овчина', {'hold': .32}), ('starik', 'krestitsya', 6.7, 1.05, -72, 'армяк', {'bare': True}), ('muzhik', 'stoit', 6.6, 4.0, -62, 'рыжий', {}), ('baba', 'krestitsya', 7.4, -2.0, 38, 'тёмный', 'белый', {}),
    ('paren', 'fakel_vverh', 8.3, 2.55, -14, 'бурый', {'mirror': True}), ('malchik', 'tyanetsya', 8.0, -.55, 8, 'рыжий', {}), ('baba', 'zaslon', 8.9, .55, -22, 'армяк', 'красный', {}), ('devochka', 'zhmetsya', 9.25, -.02, 20, 'сизый', 'серый', {}),
    ('muzhik', 'fakel_vverh', 9.3, -3.35, 10, 'овчина', {'tall': 1.03}), ('starik', 'stoit', 10.4, -4.75, 30, 'сизый', {}), ('muzhik', 'zhdet', 10.9, 2.5, -10, 'тёмный', {'tall': 1.04}),
    ('baba', 'ahnula', 6.7, -4.85, 104, 'овчина', 'синий', {}), ('baba', 'stoit', 5.7, -4.95, 60, 'тёмный', 'бурый', {'hold': .6}), ('paren', 'zhdet_fakel', 3.1, -5.6, 40, 'армяк', {'hold': .3}), ('muzhik', 'zhdet', 4.0, 5.0, 70, 'бурый', {'hold': .4}), ('paren', 'fakel', 1.9, 3.6, -30, 'рыжий', {'hold': .8, 'mirror': True})]


def data():
    """готовые фигуры лежат на сайте в папке lyudi/data, берём их оттуда же, из git-ветки gh-pages"""
    d = os.path.join(tempfile.gettempdir(), 'lyudi-dlya-kartiny'); os.makedirs(d, exist_ok=True)
    for f in ('lyudi.bin', 'lyudi.jpg'): open(os.path.join(d, f), 'wb').write(subprocess.run(['git', '-C', Q.HERE, 'show', 'origin/gh-pages:lyudi/data/' + f], capture_output=True, check=True).stdout)
    return People(os.path.join(d, 'lyudi.bin'), os.path.join(d, 'lyudi.jpg'))


def crowd():
    """сетки людей, огни факелов и пар изо рта"""
    P = data(); folk, fire, breath = [], [], []
    for j, (who, act, u, v, turn, top, *more) in enumerate(CROWD):
        g = np.random.default_rng(300 + j); o = dict(more[-1]); woman = who in ('baba', 'devochka'); shawl = more[0] if woman else None; hold, tall, mirror = o.get('hold', 0.), o.get('tall', g.uniform(.96, 1.03)), o.get('mirror', False); hat = SHAWL[shawl] if woman else CAP[g.integers(3)]; H = P.info['who'][who]['H']
        x, y = Q.place(u, v); at = (x, y, float(Q.ground(x, y)) - .02); az = GATE_AZ + turn; mine = dict(hold=hold, tall=tall, mirror=mirror); name = f'{who} {j}'; dress = Z.coat(who, H, TOP[top], SKIRT[g.integers(3)] if woman else '#4a4650', hat, ('#7c3a2c', '#6d5a3c', '#3c3430')[g.integers(3)], '#857d72' if who == 'starik' else HAIR[g.integers(3)], g)
        p, i, n, c = P.pose(who, act, dress=dress, **mine); q, _ = stand(p, n, at, az); parts = [(q, i, c)]
        for _, p, i, c in Z.extras(P, who, act, hold, tall, mirror, hat, FUR[g.integers(3)], g, o.get('bare', False)): q, _ = stand(p, p, at, az); parts.append((q, i, c))
        if P.info['who'][who]['acts'][act].get('with') == 'fakel': p, i, n, c = P.pose(who, act, thing='fakel', **mine); q, _ = stand(p, n, at, az); parts.append((q, i, c)); tip, _ = stand(P.point(who, act, 'prop_a', (0, .50, 0), **mine)[None], np.zeros((1, 3)), at, az); fire.append((tuple(tip[0]), float(g.uniform(.95, 1.2))))
        k = np.r_[0, np.cumsum([len(a[0]) for a in parts])]; folk.append((name, np.concatenate([a[0] for a in parts]), np.concatenate([a[1] + s for a, s in zip(parts, k)]), np.concatenate([a[2] for a in parts]), None))
        J = dict(zip(P.info['bones'], P.info['who'][who]['joints'])); mouth = np.array(J['head']) + [0, .035 * H / 1.7, .115 * H / 1.7]; a, b = (stand(P.point(who, act, 'head', mouth + [0, -.02 * k, k], **mine)[None], np.zeros((1, 3)), at, az)[0][0] for k in (0, 1)); breath.append((a, (b - a) / np.linalg.norm(b - a)))
    folk += [(name, p, i, c, n) for name, p, i, c, n in sani.team(*Q.place(4.9, 9.7), GATE_AZ - 84)]; return folk, fire, breath

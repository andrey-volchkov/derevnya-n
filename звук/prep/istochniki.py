# Список, откуда взят каждый звук: пишет ../istochniki.json (для страницы) и ../ИСТОЧНИКИ.md. Авторов берёт из файла LICENSE собрания ESC-50.
import json
import os
import re
from sobrat import HOME, MAKE as YEARS, __file__ as src
from stranicy import MAKE as PAGES
from god1861 import MAKE as Y1861
from god1873 import MAKE as Y1873
from god1886 import MAKE as Y1886
from prazdnik import MAKE as FEST
from izba import MAKE as DOM
from kareta import MAKE as FILM
from monolog import MAKE as SAID
PAGES = {**PAGES, **Y1861, **Y1873, **Y1886, **FEST, **DOM, **FILM, **SAID}
MAKE = {**YEARS, **PAGES}; here = os.path.dirname(os.path.abspath(src)); code = open(src).read() + '\n\n\n' + open(here + '/stranicy.py').read() + '\n\n\n' + open(here + '/god1861.py').read() + '\n\n\n' + open(here + '/god1873.py').read() + '\n\n\n' + open(here + '/god1886.py').read() + '\n\n\n' + open(here + '/prazdnik.py').read() + '\n\n\n' + open(here + '/izba.py').read() + '\n\n\n' + open(here + '/kareta.py').read() + '\n\n\n' + open(here + '/monolog.py').read(); lic = {}
for l in open(HOME + '/karolpiczak/esc-50/LICENSE', encoding='utf-8', errors='replace'):
    m = re.match(r'^- \[(.*?)\.ogg\]: clip derived from (.*) \(http\S+?/sounds/(\d+)/\) by (.*) \[(.*)\]', l)
    if m: lic[m[1]] = (m[4], m[3], m[5])
FN = {n: code[code.index(f'def {n}('):].split('\n\n\n')[0] for n in ('creaks', 'hoofs', 'walk', 'voz', 'brichka', 'kolokol', 'kuznica', 'stuki', 'kolodec', 'lyagushki_hor', 'malyj', 'hoe', 'pahar', 'zastup', 'shodka', 'vedro', 'sneg', 'raskat', 'idut', 'govor', 'plennye', 'sani', 'topor', 'dver', 'stuk', 'pustit', 'hleb', 'vorota') + tuple(re.findall(r'^def (\w+)\(', open(here + '/stranicy.py').read() + '\n' + open(here + '/god1861.py').read() + '\n' + open(here + '/god1873.py').read() + '\n\n\n' + open(here + '/god1886.py').read() + '\n\n\n' + open(here + '/prazdnik.py').read() + '\n\n\n' + open(here + '/izba.py').read() + '\n\n\n' + open(here + '/kareta.py').read(), re.M))}; FN['creaks'] += ''.join(f"'1-51805-{k}'" for k in 'ABE')
def text(t, seen=()): return t + ''.join(text(FN[n], seen + (n,)) for n in FN if n not in seen and re.search(rf'\b{n}\b', t))
made = {'veter', 'listva', 'melnica', 'voz', 'brichka', 'valek-1', 'valek-2', 'pahar', 'kukushka-1', 'kukushka-2', 'kukushka-3', 'veter-zima', 'perehod', 'sani'}
glued = {'kolokol', 'kuznica-1', 'kuznica-2', 'kolodec', 'kolokol-malyj', 'lyagushki-hor', 'shodka', 'vedro-derevnya', 'vedro-ovrag', 'zastup-1', 'zastup-2', 'zastup-3', 'raskat', 'plennye', 'sneg', 'topor-1', 'topor-2', 'pustit', 'hleb', 'vorota'} | {k for k in PAGES if k not in ('f-tesno', 'osen', 'zamelo', 'r-pole', 'listva-suhaya', 'd-sani', 'pole-zhavoronok', 'ruchey', 'voz-uhodit', 'f-pole', 'f-prutiki', 'f-pechi', 'pero', 'chitaet', 'zhuravli', 'pchely', 'metel', 'f-rospis', 'f-shkola', 'f-loshadi', 'f-nachalo', 'f-pustit', 'f-vorota', 'f-hleb', 'p-pesnya')}
made |= {'f-tesno', 'osen', 'zamelo', 'r-pole', 'listva-suhaya', 'd-sani', 'voz-uhodit', 'f-pole', 'f-prutiki', 'f-pechi', 'metel', 'f-rospis', 'f-shkola', 'f-loshadi', 'f-nachalo', 'f-pustit', 'f-vorota', 'f-hleb'}
rows = []
for name in MAKE:
    line = re.search(rf"'{re.escape(name)}': \((.*?), (?:None|-?\d+), \d+\)", code)[1]; t = text(line); s = []
    for k in dict.fromkeys(re.findall(r"'(\d-\d+-[A-Z])'", t)):
        by, num, li = lic[k]; q = (by, f'https://freesound.org/s/{num}/', {'CC0': 'CC0', 'CC-BY': 'CC BY 3.0'}[li])
        if q not in s: s.append(q)
    if 'AD +' in t: s.append(('Wildfire Games, игра 0 A.D.', 'https://www.wildfiregames.com/', 'CC BY-SA 3.0'))
    if 'G.PIERRE' in t: s.append(('голос Piper «upmc» (Pierre, записи UPMC)', 'https://github.com/marytts/upmc-pierre-data', 'CC BY-SA 4.0'))
    if 'G.GILLES' in t: s.append(('голос Piper «gilles»', 'https://www.kaggle.com/datasets/bryanpark/french-single-speaker-speech-dataset', 'CC0'))
    if 'G.DENIS' in t or 'G.DMITRI' in t or 'hor(' in t: s.append(('голоса Piper «denis» и «dmitri» (NabuCasa)', 'https://github.com/NabuCasa/voice-datasets', 'CC0'))
    if 'OS +' in t: s.append(('eliasheuninck, обработка Wuzzy, собрание OpenSFX', 'https://freesound.org/s/170464/', 'CC BY 3.0'))
    if 'summer-night' in t: s.append(('Lisa Redfern', 'https://soundbible.com/2083-Crickets-Chirping-At-Night.html', 'общественное достояние'))
    if 'birds.ogg' in t: s.append(('kvgarlic', 'https://freesound.org/s/156826/', 'CC0'))
    if 'boat.ogg' in t: s.append(('Falcet', 'https://freesound.org/s/439365/', 'CC0'))
    if 'gusi(' in t: s.append(('david m', 'https://archive.org/details/aporee_34333_39465', 'CC BY 3.0'))
    if 'pesnya(' in t or 'Travkin' in t: s.append(('Народный хор Травкина, «Уродилась», Петербург, 1907', 'https://archive.org/details/TravkinFolkChorus-TwoRussianFolkSongs', 'общественное достояние по давности'))
    if 'westmount' in t: s.append(('Eric Boivin, Montreal Sound Map', 'https://archive.org/details/aporee_4071_5429', 'CC BY-SA 3.0'))
    if 'solovey(' in t: s.append(('Peter Cusack', 'https://archive.org/details/aporee_13422_15670', 'общественное достояние'))
    if 'WeisigerFile07' in t or 'shtrih(' in t: s.append(('emily.weisiger', 'https://archive.org/details/aporee_16612_19563', 'общественное достояние'))
    if 'craneswatcher' in t: s.append(('Peter Cusack', 'https://archive.org/details/aporee_25271_29307', 'общественное достояние'))
    if 'LnenAlter' in t: s.append(('Frank Schulte', 'https://archive.org/details/aporee_6574_8131', 'CC BY-SA 3.0'))
    if name == 'chitaet': s.append(('домашняя запись, прислал Андрей и разрешил выложить', 'https://ru.wikisource.org/wiki/Горе_от_ума_%28Грибоедов%29', 'только для этого проекта'))
    if 'LES' in t: s.append(('Fritz Schlüter', 'https://archive.org/details/aporee_29057_33452', 'CC BY 3.0'))
    if 'BRANIK' in t: s.append(('Peter Cusack', 'https://archive.org/details/aporee_58159_66684', 'общественное достояние'))
    if '2312295339' in t: s.append(('david m', 'https://archive.org/details/aporee_61664_72008', 'CC BY 3.0'))
    if 'trezvon' in t: s.append(('Albert Vedeneev', 'https://archive.org/details/aporee_74230_86868', 'общественное достояние'))
    rows.append({'file': name, 'made': name in made, 'from': s})
json.dump(rows, open(here + '/../istochniki.json', 'w'), ensure_ascii=False, indent=1)
md = ['# Откуда звуки', '', 'Файл пишет `prep/istochniki.py`. Записи обрезаны, очищены и выровнены по громкости.', '', '- CC0 и общественное достояние: можно всё, имя автора указывать не обязательно.', '- [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/): можно всё, но автора надо назвать.', '- [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/): автора надо назвать, а переделанный звук отдавать на тех же условиях. Поэтому файлы с такой пометкой в папке `sounds` тоже идут под CC BY-SA 3.0.', '', 'Записи с freesound взяты из собрания [ESC-50](https://github.com/karolpiczak/ESC-50) и программы [Blanket](https://github.com/rafaelmardojai/blanket). Само собрание ESC-50 закрыто для продажи, но условия каждой записи у него указаны отдельно, и взяты только те, что с CC0 и CC BY.', '', '| Файл | Как сделан | Источник и условия |', '|---|---|---|']
for r in rows: md.append(f"| `{r['file']}` | {('поёт программа: мелодия и слова народные, XVIII век') if r['file'] == 'p-pesnya' else ('сделан кодом, внутри куски записей' if r['from'] else 'сделан кодом') if r['made'] else 'собран из записей' if r['file'] in glued else 'запись'} | {'; '.join(f'[{b}]({u}), {l}' for b, u, l in r['from']) or 'своё'} |")
open(here + '/../ИСТОЧНИКИ.md', 'w').write('\n'.join(md) + '\n')

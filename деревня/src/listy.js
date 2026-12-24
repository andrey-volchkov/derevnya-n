// Живые страницы по годам и ответам: кадр, свет, что где стоит и что рассказано. Показывает их stranica.js.
// Лист это функция от { app, story, page, plain }, plain: обычный вечер этого года. Возвращает:
//   cam, at     откуда и куда смотрим, по две точки: от первой ко второй камера едва ползёт. [x, y, метров над землёй] или [x, y, высота, true]. lens: угол, меньше: ближе
//   moods       свет: готовые числа, как в nebo.plain. Первый стоит с начала, к остальным переходит фраза с пометкой mood за sec секунд
//   fires       до четырёх огней (ogon.js), числа или функция от секунды
//   focus       до скольких метров чётко, с каких самый крупный мазок и насколько он крупнее. nook: тёмный угол под слова [середина x и y от левого низа, радиус, сила]
//   box, tall   где слова на широком и на высоком экране: слева, сверху, ширина, высота, доли
//   words       фразы: say слова, cues звуки до неё [секунда, имя, номер] (секунда меньше нуля: ещё под конец прошлой фразы; вместо имени можно дело z => z.bed(...)), lag через сколько секунд она проступает, stay сколько её читать, on дело в её начале
//   set, live   дела по одному за кадр, пока видно одно небо; что меняется, когда картина оживает. out: путь камеры к итогу
// Тексты: голос человека, который это пересказывает. Имён нет, выводов нет, странные мелочи важнее красивых слов.
import { U, V, smooth } from './core.js'
import { frost } from './ogon.js'
import { Track, azimuth } from './led.js'

// небо: четырнадцать красок вечера этого года, помноженные на свет. even: насколько они сведены к одной, в метель облаков почти не видно
const tint = (list, [r, g, b], { shine = 1, even = 0 } = {}) => { const use = list.filter((c, i) => i !== 5); const mean = [0, 1, 2].map(k => use.reduce((s, c) => s + c[k], 0) / use.length); return list.map((c, i) => i === 5 ? c.map(x => x * shine) : [r, g, b].map((m, k) => (c[k] + (mean[k] - c[k]) * even) * m)) }
/** по фразам: on(p, [1, 1, .5]) число для той фразы, что идёт сейчас */
const on = (p, list) => list[Math.min(Math.max(p.i, 0), list.length - 1)]
const flat = ([x, y, z]) => V(x, z, -y)

// ---------------------------------------------------------------- свет 1812 года: ночь, темень под утро, синий рассвет, сумерки
const NIGHT = plain => ({ ...plain, uSunC: [0.030, 0.050, 0.105], uSkyC: [0.030, 0.046, 0.100], uLowC: [0.018, 0.024, 0.046], uHazeA: [0.020, 0.030, 0.062], uHazeB: [0.026, 0.036, 0.070], uHaze: [14, 95, 0.96], uLamp: 0, uFall: 0.9, uShade: 1, sky: tint(plain.sky, [0.040, 0.075, 0.150], { shine: 0, even: 0.7 }) })
const PITCH = plain => ({ ...NIGHT(plain), uSunC: [0.004, 0.006, 0.013], uSkyC: [0.005, 0.008, 0.018], uLowC: [0.003, 0.004, 0.008], uHazeA: [0.004, 0.006, 0.013], uHazeB: [0.005, 0.007, 0.014], sky: tint(plain.sky, [0.006, 0.011, 0.022], { shine: 0, even: 0.7 }) })
const DAWN = plain => ({ ...plain, uSunC: [0.10, 0.09, 0.10], uSkyC: [0.155, 0.200, 0.310], uLowC: [0.080, 0.092, 0.130], uHazeA: [0.200, 0.245, 0.350], uHazeB: [0.330, 0.300, 0.350], uHaze: [22, 130, 0.92], uLamp: 0, uFall: 0.22, uShade: 1, sky: tint(plain.sky, [0.42, 0.60, 0.86], { shine: 0, even: 0.35 }) })
const DUSK = plain => ({ ...plain, uSunC: [0.045, 0.060, 0.105], uSkyC: [0.075, 0.108, 0.200], uLowC: [0.040, 0.050, 0.086], uHazeA: [0.070, 0.098, 0.172], uHazeB: [0.090, 0.112, 0.180], uHaze: [16, 85, 0.95], uLamp: 0, uFall: 1, uShade: 1, sky: tint(plain.sky, [0.110, 0.210, 0.360], { shine: 0, even: 0.5 }) })

// ---------------------------------------------------------------- свет 1800 года: закат против солнца, раннее утро в тумане
const SUNSET = plain => ({ ...plain, uSunC: [3.4, 1.12, 0.26], uSkyC: [0.066, 0.074, 0.145], uLowC: [0.046, 0.038, 0.046], uHazeA: [0.080, 0.060, 0.085], uHazeB: [0.95, 0.33, 0.085], uHaze: [6, 70, 0.94], uShade: 1, sky: tint(plain.sky, [0.52, 0.48, 0.55], { shine: 1 }) })
const MORNING = (plain, z) => ({ ...plain, uSunC: [2.3, 1.32, 0.72], uSkyC: [0.20, 0.27, 0.46], uLowC: [0.080, 0.085, 0.11], uHazeA: [0.40, 0.42, 0.55], uHazeB: [1.0, 0.72, 0.52], uHaze: [14, 120, 0.92], uShade: 1, uMist: [z, 1.9, 0.085], sky: tint(plain.sky, [0.52, 1.08, 1.95], { shine: 0.9, even: 0.4 }) })

export const LEAVES = {
  1800: {
    'posredi': ({ app, story, page, plain }) => {
      // против низкого солнца: ведро на свежем срубе, рядом брошены заступы, за срубом стоят те, кто пьёт
      const C = [33.6, 57]; const men = [[0, [29.6, 58.0], 84, 'stoit_lopata'], [1, [29.6, 55.4], 60, 'stoit_lopata'], [3, [30.9, 54.6], 40, 'govorit'], [4, [28.4, 56.6], 82, 'stoit'], [5, [31.7, 53.9], 30, 'govorit']]
      return {
        sound: 'str-derevnya', after: 'posredi', cam: [[35.75, 58.0, 1.42], [35.55, 57.9, 1.42]], at: [[30.5, 56.0, 1.36], [30.5, 56.0, 1.36]], lens: 38, focus: [3.2, 8, 3.2], box: [0.05, 0.10, 0.40, 0.80], nook: [0.22, 0.6, 0.62, 0.5],
        moods: [SUNSET(plain)],
        set: [() => { story.men.forEach(m => { m.gone = true }); for (const [i, at, az, stand] of men) story.place(story.men[i], i, at, az, stand); page.thing('vedro_polnoe', 33.86, 57.70, 30, { up: 1.04 }); page.thing('kucha', 32.2, 54.6, 40, { size: 0.55, up: -0.1 }); page.thing('lopata', 32.75, 55.15, 40, { up: 0.12 }); page.thing('lopata', 32.3, 55.5, 160, { up: 0.1 }) }],
        live: () => story.settle('posredi')[0](),
        words: [
          { cues: [[0.4, 'd-zastup']], lag: 5.2, say: 'Рыть начали на другой же день, прямо посреди улицы. Куры ходили вокруг ямы и всем мешали.' },
          { cues: [[-3.5, 'd-vorot']], lag: 4.4, say: 'Сверху шла сухая земля, за ней глина, такая, что заступ отдирали вдвоём. Спускали вниз самого лёгкого, на верёвке.' },
          { cues: [[-0.5, 'd-kamen']], lag: 3.8, say: 'На восьмой сажени упёрлись в камень. Сверху кричали: ну что там? Он отвечал, что темно.' },
          { cues: [[-1, 'd-voda']], lag: 6.4, say: 'А раз под вечер крикнул, чтоб тащили скорее: стоит по колено.' },
          { lag: 5.0, stay: 6, say: 'Вода была мутная и ледяная, от неё ломило зубы. Пили всей улицей, по кругу, из одного ведра.' }
        ],
        out: { sec: 8, cam: [[38.8, 55.2, 3.2]], at: [[32.5, 56.5, 1.6]] }
      }
    },
    'ovrag': ({ app, story, page, plain }) => {
      // со дна оврага вверх: вёдра и коромысло у самых глаз, за ними в тумане сруб, ступеньки уходят в гору, наверху уже солнце
      const low = app.land.height(-44, 7); const top = story.climb(8.9); const up = story.climb(10)
      return {
        sound: 'str-ovrag', after: 'ovrag', cam: [[-47.6, -13.0, 0.72], [-47.4, -12.7, 0.72]], at: [[-39.9, -2.0, low + 2.3, true], [-39.9, -2.0, low + 2.3, true]], lens: 42, focus: [3.6, 9, 2.6], box: [0.05, 0.09, 0.40, 0.70], nook: [0.22, 0.72, 0.6, 0.4],
        moods: [MORNING(plain, low)],
        set: [() => { story.men.forEach(m => { m.gone = true }); story.place(story.men[4], 4, top, azimuth(top, up), 'zhdet_voda'); page.thing('vedro_polnoe', -45.6, -10.5, 30, { up: 0.02, size: 1.15 }); page.thing('vedro_polnoe', -44.95, -10.15, 70, { up: 0.02, size: 1.15 }); page.thing('koromyslo', -45.75, -9.9, 30, { up: 0.04, size: 1.2 }) }],
        live: () => story.settle('ovrag')[0](),
        words: [
          { cues: [[0.4, 'o-kopayut']], lag: 6.0, say: 'В овраге управились за три дня: вода там стояла близко, только копни.' },
          { lag: 2.4, say: 'Мужики хвалились, что сберегли деревне целое лето. Бабы молчали, потому что носить воду не мужикам.' },
          { cues: [[-2.5, 'o-gora']], lag: 6.0, say: 'Сорок саженей в гору, и ни одного ровного места. Поставишь вёдра отдышаться, а они норовят уехать обратно.' },
          { cues: [[-1, 'o-stavit']], lag: 4.6, say: 'Дети лепили там свистульки из красной глины и приходили домой рыжие по уши.' },
          { lag: 5.0, stay: 6, say: 'За лето тропу выбили такую, что зимой её и под снегом ногой находишь.' }
        ],
        out: { sec: 8, cam: [[-46.0, -12.4, 2.4]], at: [[-40.6, -1.4, -3.4, true]] }
      }
    }
  },
  1812: {
    'закрыть': ({ story, plain }) => {
      // трое стоят у самых ворот, остальные у костров. К полуночи костры прогорают, и в темноте остаются одни бугры
      const knock = { 0: { at: [82.0, -20.0], az: 262, stand: 'stoit' }, 3: { at: [82.6, -21.7], az: 285, stand: 'stoit' }, 10: { at: [84.6, -18.6], az: 250, stand: 'greetsya' } }
      const men = yes => { story.twelve.forEach((m, i) => story.put(m, story.cast[i], yes ? knock[i] || story.cast[i] : null)); for (const q of story.pool.bugorok) q.mesh.visible = !yes }
      const heat = p => p.soft('жар', on(p, [1, 0.92, 0.55, 0.0, 0]), p.i === 3 ? 7 : 5); const fire = (at, power, flame, halo, glow) => (t, p) => { const k = heat(p); return { at, power: k < 0.02 ? 0 : power * k, flame: flame * Math.sqrt(k), halo: halo * (0.5 + 0.5 * k), glow: glow * k } }
      return {
        sound: 'str-vorota', cam: [[73.9, -20.3, 1.05], [74.8, -20.3, 1.1]], at: [[88, -18.3, 1.8], [88, -18.3, 1.8]], lens: 40, focus: [7.5, 16, 4.5], box: [0.055, 0.13, 0.40, 0.74], nook: [0.24, 0.55, 0.62, 0.55],
        moods: [NIGHT(plain), PITCH(plain), DAWN(plain)], fires: [fire([100.4, -17.6, 1.0], 78, 1.9, 9, 0.42), fire([98.9, -24.2, 1.0], 62, 1.6, 8, 0.38)],
        set: [() => { men(true); U.uGate.value.set(80, 21, 0, 1) }], live: () => { men(false); U.uGate.value.w = 0 }, done: () => { U.uGate.value.w = 0 },
        words: [
          { cues: [[0.2, 'v-stuk', 1]], lag: 3.2, say: 'Ворота заложили жердью. Ломиться никто и не стал: постучали негромко, будто соседи за солью.' },
          { cues: [[-3.5, 'v-golosa'], [0, z => z.bed(0, 26, 'v-kostry')]], lag: 4.2, say: 'Что говорили, никто не понимал. Только один выучил дорогой наше слово и всё повторял: хлеба, хлеба.' },
          { cues: [[-0.5, 'v-stuk', 2]], lag: 3.2, say: 'В избах легли рано, огня не зажигали. Лежали и слушали. Кто-то сказал, что мороз к утру отпустит.' },
          { cues: [[0.6, 'v-stuk', 3]], lag: 4.4, mood: 1, sec: 9, stay: 2.4, say: 'За полночь стучать перестали.' },
          { leaf: true, lag: 5.0, mood: 2, sec: 9, on: p => men(false), shot: { cam: [[99.3, -22.0, 0.95], [99.0, -21.8, 0.95]], at: [[90, -17.2, 1.1], [90, -17.2, 1.1]], lens: 34, focus: [5, 12, 2.6] }, say: 'Мороз не отпустил. Утром ворота еле открыли, столько намело. У дороги тоже намело, только не ровно.' },
          { lag: 5.0, stay: 5.5, say: 'Хоронили в апреле, как оттаяла земля. Рыли всей деревней, управились до обеда.' }
        ],
        out: { sec: 8, cam: [[103, -25.6, 2.4]], at: [[90, -19.6, 0.9]] }
      }
    },
    'пустить': ({ app, story, page, plain }) => {
      // окно крайней избы: середина стекла, вдоль стены и внутрь
      const W = [69.805, -0.22, 2.265]; const IN = [0.622, 0.784]; const LEFT = [-0.784, 0.622]; const at = (deep, left, h) => [W[0] + IN[0] * deep + LEFT[0] * left, W[1] + IN[1] * deep + LEFT[1] * left, h, true]
      const FLOOR = 1.02; const sit = (deep, left, stand, turn = 0, up = 0) => { const [x, y] = at(deep, left); return { at: [x, y], az: 38.4 + turn, stand, lift: FLOOR + up - app.land.height(x, -y) } }; const [near, last] = [NIGHT(plain), PITCH(plain)]; const night = { ...near, uFall: 0.45 }; const deep = { ...last, uFall: 0.6, uSkyC: [0.014, 0.022, 0.050], uSunC: [0.012, 0.020, 0.044] }; const early = { ...DAWN(plain), uFall: 0.12 }; let glass, ice; let alone = false      // к смерти хозяина огонь на миг гаснет, и у печи остаётся один
      const gone = list => { for (const i of list) story.twelve[i].gone = true }
      return {
        sound: 'str-pustit', cam: [at(-1.55, 0.50, 1.92), at(-1.34, 0.42, 1.94)], at: [at(0, 0.36, 2.16), at(0, 0.31, 2.17)], lens: 40, focus: [1.9, 4.2, 3.2], box: [0.05, 0.10, 0.40, 0.82], nook: [0.20, 0.5, 0.6, 0.45],
        moods: [night, deep, { ...night, uFall: 0.7 }], fires: [(t, p) => { const k = p.soft('жар', on(p, [1, 1, 0.80, 0.42, alone ? 0.30 : 0, 0.62]), p.i === 4 ? 1.6 : 5); if (p.i > 3 && !alone && k < 0.06) { alone = true; gone([4, 8]) } return { at: [...at(3.05, -0.72).slice(0, 2), FLOOR + 0.86], lamp: [-IN[0] * 0.42, -IN[1] * 0.42, 0.02], power: 1.75 * k, color: [1, 0.36 + 0.09 * k, 0.09 + 0.05 * k], flame: 0.44 * Math.sqrt(k), halo: 1.3, glow: 0.30 * k } }],
        set: [() => { page.thing('komnata', ...at(0.16, 0).slice(0, 2), 51.6, { z: FLOOR }); glass = app.view.window(flat(W), V(IN[0], 0, -IN[1]), 0.39, 0.495); U.uWall.value.set(W[0], W[2], -W[1], 1); U.uWallN.value.set(IN[0], -IN[1], 0.39, 0.49); ice = frost(app.scene, flat(at(-0.02, 0, W[2])), V(0.784, 0, 0.622), [0.80, 1.0], [0, 0.03, 0.31, 0.37]) },
          () => { [[4, sit(1.45, -0.10, 'sneg', -16, 0.56)], [7, sit(1.95, -0.98, 'greetsya', 14, -0.12)], [8, sit(1.40, -1.04, 'sneg_1', 10, 0.02)]].forEach(([i, q]) => story.put(story.twelve[i], story.cast[i], q)) }],
        keep: true, step: p => { ice.u.uGrow.value = p.soft('мороз', on(p, [0, 0, 0.04, 0.28, 0.42, 0.10]), 7) }, done: () => { glass(); ice.gone(); U.uWall.value.w = 0; gone([4, 7, 8]) },
        words: [
          { cues: [[0.2, 'p-dver']], lag: 4.6, say: 'Развели по избам, кому двоих, кому троих. Хозяину крайней достались трое: он первый отпер, с него и начали.' },
          { say: 'Ели молча, ложку держали чудно, в кулаке. Потом отогрелись и заснули сидя, и всю ночь с их шинелей капало на пол.' },
          { cues: [[-4.5, 'p-pesnya']], lag: 4.8, say: 'А один не спал и пел. Тихо, себе под нос, слов не разобрать. Дети на печи лежали и слушали до первых петухов.' },
          { cues: [[-1.5, 'p-kashel', 1], [1.6, 'p-kashel', 2]], lag: 3.6, mood: 1, sec: 6, say: 'На Крещение в деревню пришла горячка. Хозяин слёг первым, и его положили к той же печке, где они спали.' },
          { cues: [[0.2, 'p-kashel', 3]], lag: 3.6, say: 'Доски на гроб были готовые: он с осени берёг их на пол.' },
          { lag: 5.2, stay: 7.5, mood: 2, sec: 6, say: 'Весной одиннадцать ушли. А тот, что пел, остался: осмотрел у вдовы печку, покачал головой и пошёл месить глину.' }
        ],
        out: { sec: 9, cam: [at(-4.4, 0.7, 2.15), [64.6, -8.6, 2.5]], at: [at(0, 0.3, 2.1), [68.0, -2.0, 1.9, true]] }
      }
    },
    'проводить': ({ app, story, page, plain }) => {
      // въездной столб с гвоздём перед самыми глазами, за ним внизу большая дорога, по ней уходят с фонарём
      const way = new Track([[105.6, -22.5], [104, -28.3], [102.0, -34.8], [100.2, -40.4], [96.1, -52.5], [91.4, -65.2], [85.8, -78.4], [79.4, -90.4], [71.9, -103], [63.5, -117]]); const q = V(); const r = V(); const NAIL = [80.02, -18.262]; let lamp
      // строй: первый с фонарём, остальные по двое и по одному, где глубже снег, там гуськом
      const file = Array.from({ length: 12 }, (_, i) => ({ back: i * 1.55 + (i * 5 % 3) * 0.5, side: (i * 7 % 5 - 2) * 0.34, pace: 1 })); const put = (m, d, side, dt, pace) => { way.at(d, q); way.at(d + 0.6, r); const dx = r.x - q.x; const dz = r.z - q.z; const l = Math.hypot(dx, dz) || 1; m.pos.set(q.x - dz / l * side, 0, q.z + dx / l * side); m.face = Math.PI - Math.atan2(dx, -dz) * 1; m.go = 1; m.trod = (m.trod || 0) + pace * dt }
      let d = 41; let back = 58; const light = { x: 0, y: 0, z: 0 }
      return {
        sound: 'str-hleb', cam: [[80.30, -16.50, 1.98], [80.33, -16.66, 1.98]], at: [[91.8, -58, 0.9, true]], aim: p => [p.soft('взгляд', p.soft('цель', on(p, [91.8, 91.8, 93, 99.5, 101, 88.6]), 3), 3.4), -58, 0.9, true], lens: 33, focus: [4.5, 20, 2.6], box: [0.05, 0.09, 0.42, 0.62], nook: [0.24, 0.74, 0.62, 0.45],
        moods: [DUSK(plain), NIGHT(plain), DAWN(plain)],
        fires: [(t, p) => { const gust = 0.5 + 0.5 * Math.sin(t * 0.55 + 1.2) * Math.sin(t * 0.23) + 0.25 * Math.sin(t * 1.7); const veil = p.i < 2 ? 1 : p.i === 2 ? smooth(0.18, 0.45, gust) : 1; const k = p.soft('фонарь', p.i > 3 ? 0 : veil, p.i > 3 ? 3 : 1.1); return { at: [light.x, light.y, light.z], power: 15 * k, flame: 0.16, halo: 2.6, glow: 0.8 * k, calm: 0.05, color: [1, 0.55, 0.20] } }],
        set: [() => { story.twelve.forEach((m, i) => story.put(m, story.cast[i], { at: [104, -28], az: 170, stand: 'stoit' })); page.thing('gvozd', ...NAIL, 90, { up: 2.0 }); lamp = page.thing('fonar', NAIL[0], NAIL[1] + 0.074, 90, { up: 2.005 - 0.42 }); lamp.mesh.visible = false }],
        step: (p, dt) => {
          if (p.phase === 'уход') return; const lone = p.i >= 3; if (!lone) d += 0.62 * dt; else back -= Math.max(0, Math.sin(p.T * 0.62)) * 1.5 * dt; story.twelve.forEach((m, i) => { const f = file[i]; if (lone && i) { m.gone = true; return } put(m, lone ? back : d - f.back, lone ? 0.6 : f.side, dt, lone ? 0.5 : 0.62); if (lone) m.face += Math.PI }); const m = story.twelve[0]; if (p.i > 4) m.gone = true
          light.x = m.pos.x; light.y = -m.pos.z; light.z = app.land.height(m.pos.x, m.pos.z) + 0.95
        },
        done: () => { for (const [i, m] of story.twelve.entries()) story.put(m, story.cast[i], story.answer?.twelve?.[i]) },
        words: [
          { cues: [[0.2, 'h-golosa']], lag: 5, say: 'Хлеба собрали по избам, кто сколько дал. Кто-то вынес луковицу, кто-то рукавицу, одну: вторую впотьмах не нашли.' },
          { say: 'Дали и фонарь, с возвратом. Старик так и сказал, с возвратом, и рукой показал, на какой гвоздь потом повесить.' },
          { cues: [[-3, 'h-idut']], lag: 3.6, say: 'До Курска сорок вёрст. С тракта их было видно долго: огонёк пропадёт за метелью и опять вылезет, уже дальше.' },
          { cues: [[-4.5, 'h-fonar'], [0.4, 'h-nazad']], lag: 5.0, mood: 1, sec: 5, stay: 4.4, on: p => { p.v['фонарь'] = 0 }, say: 'Потом он повернул обратно. Шёл медленно и подолгу стоял.' },
          { leaf: true, lag: 4.6, mood: 2, sec: 9, say: 'Утром нашли у самых ворот: сидел на обочине, будто передохнуть присел. Фонарь был погашен, чтобы масло зря не горело.' },
          { lag: 5.6, stay: 4.5, on: () => { lamp.mesh.visible = true }, say: 'Фонарь повесили обратно на гвоздь.' }
        ],
        out: { sec: 9, cam: [[85, -8, 3.6], [96, -2.6, 3.6]], at: [[97.6, -16, 0.8], [98.0, -18, 0.7]] }
      }
    }
  }
}

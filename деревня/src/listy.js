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
import { frost, frosted } from './ogon.js'
import { Track } from './led.js'
import { HILL73, ROWS73 } from './pamyat.js'
import { PAGES86 } from './listy86.js'

// небо: четырнадцать красок вечера этого года, помноженные на свет. even: насколько они сведены к одной, в метель облаков почти не видно
export const tint = (list, [r, g, b], { shine = 1, even = 0 } = {}) => { const use = list.filter((c, i) => i !== 5); const mean = [0, 1, 2].map(k => use.reduce((s, c) => s + c[k], 0) / use.length); return list.map((c, i) => i === 5 ? c.map(x => x * shine) : [r, g, b].map((m, k) => (c[k] + (mean[k] - c[k]) * even) * m)) }
/** по фразам: on(p, [1, 1, .5]) число для той фразы, что идёт сейчас */
const on = (p, list) => list[Math.min(Math.max(p.i, 0), list.length - 1)]
const flat = ([x, y, z]) => V(x, z, -y)

// музыка после ответа вступает ещё на странице, когда люди замолчали, и идёт дальше. Второй раз не начнётся
const grief = app => app.chant?.('in', undefined, `posle-${app.year}`)

// ---------------------------------------------------------------- свет 1812 года: ночь, темень под утро, синий рассвет, сумерки
const NIGHT = plain => ({ ...plain, uSunC: [0.030, 0.050, 0.105], uSkyC: [0.030, 0.046, 0.100], uLowC: [0.018, 0.024, 0.046], uHazeA: [0.020, 0.030, 0.062], uHazeB: [0.026, 0.036, 0.070], uHaze: [14, 95, 0.96], uLamp: 0, uFall: 0.9, uShade: 1, sky: tint(plain.sky, [0.040, 0.075, 0.150], { shine: 0, even: 0.7 }) })
const PITCH = plain => ({ ...NIGHT(plain), uSunC: [0.004, 0.006, 0.013], uSkyC: [0.005, 0.008, 0.018], uLowC: [0.003, 0.004, 0.008], uHazeA: [0.004, 0.006, 0.013], uHazeB: [0.005, 0.007, 0.014], sky: tint(plain.sky, [0.006, 0.011, 0.022], { shine: 0, even: 0.7 }) })
const DAWN = plain => ({ ...plain, uSunC: [0.10, 0.09, 0.10], uSkyC: [0.155, 0.200, 0.310], uLowC: [0.080, 0.092, 0.130], uHazeA: [0.200, 0.245, 0.350], uHazeB: [0.330, 0.300, 0.350], uHaze: [22, 130, 0.92], uLamp: 0, uFall: 0.22, uShade: 1, sky: tint(plain.sky, [0.42, 0.60, 0.86], { shine: 0, even: 0.35 }) })
const DUSK = plain => ({ ...plain, uSunC: [0.045, 0.060, 0.105], uSkyC: [0.075, 0.108, 0.200], uLowC: [0.040, 0.050, 0.086], uHazeA: [0.070, 0.098, 0.172], uHazeB: [0.090, 0.112, 0.180], uHaze: [16, 85, 0.95], uLamp: 0, uFall: 1, uShade: 1, sky: tint(plain.sky, [0.110, 0.210, 0.360], { shine: 0, even: 0.5 }) })

// ---------------------------------------------------------------- свет 1800 года: закат против солнца, раннее утро в тумане
const SUNSET = plain => ({ ...plain, uSunC: [3.4, 1.12, 0.26], uSkyC: [0.066, 0.074, 0.145], uLowC: [0.046, 0.038, 0.046], uHazeA: [0.080, 0.060, 0.085], uHazeB: [0.95, 0.33, 0.085], uHaze: [6, 70, 0.94], uShade: 1, sky: tint(plain.sky, [0.52, 0.48, 0.55], { shine: 1 }) })
const MORNING = (plain, z) => ({ ...plain, uSunC: [2.3, 1.32, 0.72], uSkyC: [0.20, 0.27, 0.46], uLowC: [0.080, 0.085, 0.11], uHazeA: [0.40, 0.42, 0.55], uHazeB: [1.0, 0.72, 0.52], uHaze: [14, 120, 0.92], uShade: 1, uMist: [z, 1.7, 0.045], sky: tint(plain.sky, [0.52, 1.08, 1.95], { shine: 0.9, even: 0.4 }) })

// ---------------------------------------------------------------- свет 1861 года: золотой закат, синий майский вечер, туман на рассвете и полутьма внутри церкви
const GILT = plain => ({ ...SUNSET(plain), uSunC: [3.5, 1.42, 0.42], uSkyC: [0.080, 0.088, 0.170], uHazeB: [0.85, 0.36, 0.13], uHaze: [10, 90, 0.92], uFall: 0.02 })
const BLUE = plain => ({ ...plain, uSunC: [0.13, 0.12, 0.19], uSkyC: [0.125, 0.175, 0.350], uLowC: [0.060, 0.074, 0.130], uHazeA: [0.115, 0.160, 0.300], uHazeB: [0.330, 0.250, 0.330], uHaze: [30, 260, 0.84], uLamp: 1, uFall: 0.02, uShade: 1, sky: tint(plain.sky, [0.16, 0.34, 0.74], { shine: 0, even: 0.6 }) })
const DEEP = plain => ({ ...BLUE(plain), uSunC: [0.075, 0.085, 0.16], uSkyC: [0.085, 0.130, 0.290], uLowC: [0.040, 0.055, 0.105], uHazeA: [0.070, 0.110, 0.240], uHazeB: [0.200, 0.180, 0.300], sky: tint(plain.sky, [0.095, 0.24, 0.60], { shine: 0, even: 0.6 }) })
const MILK = (plain, z) => ({ ...MORNING(plain, z), uSunC: [1.9, 1.22, 0.78], uSkyC: [0.22, 0.28, 0.44], uHaze: [12, 130, 0.86], uMist: [z, 3.2, 0.032], uFall: 0.015 })
const VAULT = plain => ({ ...plain, uSunC: [0, 0, 0], uSkyC: [0.050, 0.066, 0.115], uLowC: [0.030, 0.027, 0.030], uHazeA: [0.012, 0.010, 0.014], uHazeB: [0.012, 0.010, 0.014], uHaze: [3.5, 16, 0.86], uLamp: 0, uFall: 0, uShade: 1, uMist: [0, 1, 0], sky: tint(plain.sky, [0.01, 0.01, 0.015], { shine: 0, even: 1 }) })
// южная стена церкви: пол, середина стены на полу и поворот. Леса стоят вдоль неё, wall(вправо, от стены) точка на настиле
const FLOOR61 = 15.9; const DOOR = [-24.6, 96.1]; const wall = (x, y) => [DOOR[0] + x * 0.9928 - y * 0.1197, DOOR[1] - x * 0.1197 - y * 0.9928]

// needs: чьи программы для видеокарты готовить заранее
export const LEAVES = {
  1800: {
    'posredi': ({ app, story, page, plain }) => {
      // издалека, через улицу: весь журавль на закатном небе, вокруг сруба те, кто пришёл пить. Вблизи ведро висело без верёвки, а люди выходили кривыми
      return {
        sound: 'str-derevnya', after: 'posredi', cam: [[43.2, 39.3, 2.05], [42.0, 41.1, 1.9]], at: [[32.4, 57.0, 2.9], [32.3, 57.0, 2.9]], lens: 36, focus: [9, 26, 1.7], box: [0.05, 0.10, 0.38, 0.80], nook: [0.20, 0.42, 0.62, 0.62],
        moods: [SUNSET(plain)],
        words: [
          { cues: [[0.4, 'd-zastup']], lag: 2.5, say: 'Рыть начали на другой же день, прямо посреди улицы. Куры ходили вокруг ямы и всем мешали.' },
          { cues: [[-3.5, 'd-vorot']], lag: 2.1, say: 'Сверху шла сухая земля, за ней глина. Спускали вниз самого лёгкого, на верёвке.' },
          { cues: [[-0.5, 'd-kamen']], lag: 1.8, say: 'На восьмой сажени упёрлись в камень. Сверху кричали: ну что там? Он отвечал, что темно.' },
          { leaf: true, cues: [[-1, 'd-voda']], lag: 3.1, say: 'А раз под вечер крикнул, чтоб тащили скорее: стоит по колено.' },
          { lag: 2.4, stay: 4.3, say: 'Вода была мутная и ледяная. Пили всей улицей, по кругу, из одного ведра.' }
        ],
        out: { sec: 8 }
      }
    },
    'ovrag': ({ app, story, page, plain }) => {
      // сверху, от мостков: внизу в овраге колодец, по ступенькам в гору несут воду, а деревня вон где
      const low = app.land.height(-44, 7);
      return {
        sound: 'str-ovrag', after: 'ovrag', cam: [[-58.4, -22.4, 6.2], [-56.6, -20.2, 5.7]], at: [[-34, 2, 0, true], [-34.4, 1.6, -0.2, true]], lens: 40, focus: [14, 60, 1], box: [0.05, 0.09, 0.40, 0.70], nook: [0.20, 0.72, 0.76, 0.64],
        moods: [MORNING(plain, low)],
        words: [
          { cues: [[0.4, 'o-kopayut']], lag: 2.9, say: 'В овраге управились за три дня: вода там стояла близко, только копни.' },
          { lag: 1.2, say: 'Мужики хвалились, что сберегли целое лето. Бабы молчали: носить воду не мужикам.' },
          { cues: [[-2.5, 'o-gora']], lag: 2.9, say: 'Сорок саженей в гору, и ни одного ровного места. Поставишь вёдра отдышаться, а они норовят уехать обратно.' },
          { leaf: true, cues: [[-1, 'o-stavit']], lag: 2.2, say: 'Дети лепили там свистульки из красной глины и приходили домой рыжие по уши.' },
          { lag: 2.4, stay: 4.3, say: 'За лето тропу выбили такую, что зимой её и под снегом ногой находишь.' }
        ],
        out: { sec: 8 }
      }
    }
  },
  1812: {
    needs: app => [app.view.holed(), frosted()],
    'закрыть': ({ story, plain }) => {
      // трое стоят у самых ворот, остальные у костров. К полуночи костры прогорают, и в темноте остаются одни бугры
      const knock = { 0: { at: [82.0, -20.0], az: 262, stand: 'stoit' }, 3: { at: [82.6, -21.7], az: 285, stand: 'stoit' }, 10: { at: [84.6, -18.6], az: 250, stand: 'greetsya' } }
      const men = yes => { story.twelve.forEach((m, i) => story.put(m, story.cast[i], yes ? knock[i] || story.cast[i] : null)); for (const q of story.pool.bugorok) q.mesh.visible = !yes }
      const heat = p => p.soft('жар', on(p, [1, 0.92, 0.55, 0.0, 0]), p.i === 3 ? 7 : 5); const fire = (at, power, flame, halo, glow) => (t, p) => { const k = heat(p); return { at, power: k < 0.02 ? 0 : power * k, flame: flame * Math.sqrt(k), halo: halo * (0.5 + 0.5 * k), glow: glow * k } }
      return {
        sound: 'str-vorota', cam: [[57.2, -22.6, 2.4], [59.6, -23.6, 2.1]], at: [[86, -18.2, 3.2], [86, -18.2, 3.1]], lens: 35, focus: [14, 40, 1.8], box: [0.055, 0.13, 0.40, 0.74], nook: [0.24, 0.55, 0.62, 0.55],
        moods: [NIGHT(plain), PITCH(plain), DAWN(plain)], fires: [fire([100.4, -17.6, 1.0], 78, 1.9, 9, 0.42), fire([98.9, -24.2, 1.0], 62, 1.6, 8, 0.38)],
        set: [() => { men(true); U.uGate.value.set(80, 21, 0, 1) }], live: () => { men(false); U.uGate.value.w = 0 }, done: () => { U.uGate.value.w = 0 },
        words: [
          { cues: [[0.2, 'v-stuk', 1]], lag: 1.5, say: 'Ворота заложили жердью. Ломиться никто и не стал: постучали негромко, будто соседи за солью.' },
          { cues: [[-3.5, 'v-golosa'], [0, z => z.bed(0, 26, 'v-kostry')]], lag: 2, say: 'Что говорили, никто не понимал. Только один выучил дорогой наше слово и всё повторял: хлеба, хлеба.' },
          { cues: [[-0.5, 'v-stuk', 2]], lag: 1.5, say: 'В избах легли рано, огня не зажигали. Кто-то сказал, что мороз к утру отпустит.' },
          { cues: [[0.6, 'v-stuk', 3]], lag: 2.1, mood: 1, sec: 9, stay: 1.8, say: 'За полночь стучать перестали.' },
          { leaf: true, cues: [[0.3, () => grief(story.app)]], lag: 2.4, mood: 2, sec: 9, on: p => men(false), shot: { cam: [[99.3, -22.0, 0.95], [99.0, -21.8, 0.95]], at: [[90, -17.2, 1.1], [90, -17.2, 1.1]], lens: 34, focus: [5, 12, 2.6] }, say: 'Мороз не отпустил. Утром ворота еле открыли, столько намело. У дороги тоже намело, только не ровно.' },
          { lag: 2.4, stay: 4, say: 'Хоронили в апреле, как оттаяла земля. Рыли всей деревней, управились до обеда.' }
        ],
        out: { sec: 8, cam: [[103, -25.6, 2.4]], at: [[90, -19.6, 0.9]] }
      }
    },
    'пустить': ({ app, story, page, plain }) => {
      // окно крайней избы: середина стекла, вдоль стены и внутрь
      const W = [69.805, -0.22, 2.265]; const IN = [0.622, 0.784]; const LEFT = [-0.784, 0.622]; const at = (deep, left, h) => [W[0] + IN[0] * deep + LEFT[0] * left, W[1] + IN[1] * deep + LEFT[1] * left, h, true]
      const FLOOR = 1.02; const sit = (deep, left, stand, turn = 0, up = 0) => { const [x, y] = at(deep, left); return { at: [x, y], az: 38.4 + turn, stand, lift: FLOOR + up - app.land.height(x, -y) } }; const [near, last] = [NIGHT(plain), PITCH(plain)]; const night = { ...near, uFall: 0.45 }; const deep = { ...last, uFall: 0.6, uSkyC: [0.014, 0.022, 0.050], uSunC: [0.012, 0.020, 0.044] }; const early = { ...DAWN(plain), uFall: 0.12 }; let glass, ice, room; let alone = false      // к смерти хозяина огонь на миг гаснет, и у печи остаётся один
      const gone = list => { for (const i of list) story.twelve[i].gone = true }
      return {
        sound: 'str-pustit', cam: [at(-1.55, 0.50, 1.92), at(-1.34, 0.42, 1.94)], at: [at(0, 0.36, 2.16), at(0, 0.31, 2.17)], lens: 40, focus: [1.9, 4.2, 3.2], box: [0.05, 0.10, 0.40, 0.82], nook: [0.20, 0.5, 0.6, 0.45],
        moods: [night, deep, { ...night, uFall: 0.7 }], fires: [(t, p) => { const k = p.soft('жар', on(p, [1, 1, 0.80, 0.42, alone ? 0.30 : 0, 0.62]), p.i === 4 ? 1.6 : 5); if (p.i > 3 && !alone && k < 0.06) { alone = true; gone([4, 8]) } return { at: [...at(3.05, -0.72).slice(0, 2), FLOOR + 0.86], lamp: [-IN[0] * 0.42, -IN[1] * 0.42, 0.02], power: 1.75 * k, color: [1, 0.36 + 0.09 * k, 0.09 + 0.05 * k], flame: 0.44 * Math.sqrt(k), halo: 1.3, glow: 0.30 * k } }],
        set: [() => { room = page.thing('komnata', ...at(0.16, 0).slice(0, 2), 51.6, { z: FLOOR }); glass = app.view.window(flat(W), V(IN[0], 0, -IN[1]), 0.39, 0.495); U.uWall.value.set(W[0], W[2], -W[1], 1); U.uWallN.value.set(IN[0], -IN[1], 0.39, 0.49); ice = frost(app.scene, flat(at(-0.02, 0, W[2])), V(0.784, 0, 0.622), [0.80, 1.0], [0, 0.03, 0.31, 0.37]) },
          () => { [[4, sit(1.45, -0.10, 'sneg', -16, 0.56)], [7, sit(1.95, -0.98, 'greetsya', 14, -0.12)], [8, sit(1.40, -1.04, 'sneg_1', 10, 0.02)]].forEach(([i, q]) => story.put(story.twelve[i], story.cast[i], q)) }],
        keep: true, step: p => { ice.u.uGrow.value = p.soft('мороз', on(p, [0, 0, 0.04, 0.28, 0.42, 0.10]), 7) }, done: () => { glass(); ice.gone(); room.hide(); U.uWall.value.w = 0; gone([4, 7, 8]) },
        words: [
          { cues: [[0.2, 'p-dver']], lag: 2.2, say: 'Развели по избам. Хозяину крайней достались трое: он первый отпер, с него и начали.' },
          { say: 'Ели молча, ложку держали чудно, в кулаке. Потом заснули сидя, и всю ночь с их шинелей капало на пол.' },
          { cues: [[-4.5, 'p-pesnya']], lag: 2.3, say: 'А один не спал и пел, тихо, себе под нос. Дети на печи слушали до первых петухов.' },
          { cues: [[-1.5, 'p-kashel', 1], [1.6, 'p-kashel', 2]], lag: 1.7, mood: 1, sec: 6, say: 'На Крещение в деревню пришла горячка. Хозяин слёг первым, и его положили к той же печке, где они спали.' },
          { cues: [[0.2, 'p-kashel', 3], [3.2, () => grief(app)]], lag: 1.7, say: 'Доски на гроб были готовые: он с осени берёг их на пол.' },
          { cues: [[0, () => grief(app)]], lag: 2.5, stay: 5.4, mood: 2, sec: 6, say: 'Весной одиннадцать ушли. А тот, что пел, остался: осмотрел у вдовы печку, покачал головой и пошёл месить глину.' }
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
        set: [() => { story.twelve.forEach((m, i) => story.put(m, story.cast[i], { at: [104, -28], az: 170, stand: 'stoit' })); page.thing('gvozd', ...NAIL, 90, { up: 2.0 }); lamp = page.thing('fonar', NAIL[0], NAIL[1] + 0.074, 90, { up: 2.005 - 0.42, air: true }); lamp.mesh.visible = false }],
        step: (p, dt) => {
          if (p.phase === 'уход') return; const lone = p.i >= 3; if (!lone) d += 0.62 * dt; else back -= Math.max(0, Math.sin(p.T * 0.62)) * 1.5 * dt; story.twelve.forEach((m, i) => { const f = file[i]; if (lone && i) { m.gone = true; return } put(m, lone ? back : d - f.back, lone ? 0.6 : f.side, dt, lone ? 0.5 : 0.62); if (lone) m.face += Math.PI }); const m = story.twelve[0]; if (p.i > 4) m.gone = true
          light.x = m.pos.x; light.y = -m.pos.z; light.z = app.land.height(m.pos.x, m.pos.z) + 0.95
        },
        done: () => { for (const [i, m] of story.twelve.entries()) story.put(m, story.cast[i], story.answer?.twelve?.[i]) },
        words: [
          { cues: [[0.2, 'h-golosa']], lag: 2.4, say: 'Хлеба собрали по избам, кто сколько дал. Кто-то вынес луковицу, кто-то рукавицу, одну: вторую впотьмах не нашли.' },
          { say: 'Дали и фонарь, с возвратом. Старик рукой показал, на какой гвоздь потом повесить.' },
          { cues: [[-3, 'h-idut']], lag: 1.7, say: 'До Курска сорок вёрст. Видно их было долго: огонёк пропадёт за метелью и опять вылезет, уже дальше.' },
          { cues: [[-4.5, 'h-fonar'], [0.4, 'h-nazad']], lag: 2.4, mood: 1, sec: 5, stay: 3.2, on: p => { p.v['фонарь'] = 0 }, say: 'Потом он повернул обратно. Шёл медленно и подолгу стоял.' },
          { leaf: true, cues: [[0.3, () => grief(app)]], lag: 2.2, mood: 2, sec: 9, say: 'Утром нашли у самых ворот: сидел на обочине, будто передохнуть присел. Фонарь был погашен, чтобы масло зря не горело.' },
          { lag: 2.7, stay: 3.2, on: () => { lamp.mesh.visible = true }, say: 'Фонарь повесили обратно на гвоздь.' }
        ],
        out: { sec: 9, cam: [[85, -8, 3.6], [96, -2.6, 3.6]], at: [[97.6, -16, 0.8], [98.0, -18, 0.7]] }
      }
    }
  },
  1861: {
    'роспись': ({ app, story, page, plain }) => {
      // закат, леса у южной стены, на переднем плане стол богомаза. Потом леса сняли, и у ограды стоят приезжие, задрав головы
      const up = (x, y) => { const [a, b] = wall(x, y); return { at: [a, b], az: 4, lift: FLOOR61 + 4.34 - app.land.height(a, -b) } }; let lesa, table
      return { high: [30, 25, 2], down: 6.2,
        sound: 'str-rospis', cam: [[-31.4, 88.5, 1.34], [-31.1, 88.8, 1.34]], at: [[-26.4, 96, 19.0, true], [-26.2, 96, 19.1, true]], lens: 54, focus: [3.0, 20, 1.4], box: [0.05, 0.10, 0.36, 0.76], nook: [0.20, 0.66, 0.72, 0.88],
        moods: [GILT(plain)],
        set: [() => { lesa = page.thing('lesa', ...DOOR, -6.9, { z: FLOOR61 }); table = page.thing('kraski', -30.0, 89.75, 52) }, () => { const [a, b, ...rest] = story.later; for (const m of rest) m.gone = true; story.put(a, { act: 'pokazyvaet' }, { ...up(-0.95, 0.95) }); story.put(b, { act: 'stoit' }, { ...up(1.55, 1.15), az: 340 }) }],
        words: [
          { cues: [[0.4, 'r-molotok']], lag: 2.4, say: 'Богомазов наняли в Курске, троих. Всё лето они жили в сторожке и ели за шестерых.' },
          { cues: [[1.4, 'r-kist']], lag: 1.3, say: 'Райский сад писали с наших яблонь: других они не видали.' },
          { lag: 1.8, say: 'А лица брали, какие под рукой. У крайнего ангела нос кузнеца, и кузнец стал чаще ходить к обедне.' },
          { leaf: true, cues: [[-0.6, 'r-golosa']], lag: 2.6, on: () => { lesa.hide(); table.hide(); story.crowd() }, shot: { cam: [[-28.0, 88.7, 1.5], [-27.7, 88.9, 1.5]], at: [[-24.8, 96, 19.2, true], [-24.7, 96, 19.5, true]], lens: 50, focus: [6, 26, 1.2] }, say: 'Из соседних сёл приезжали смотреть. Стояли, задрав головы, и шапки у них падали.' },
          { cues: [[6.4, 'r-kolokol']], lag: 2.6, stay: 6, say: 'Теперь её видно с большой дороги. Ямщики придерживают лошадей, даже пьяные.' }
        ],
        out: { sec: 8 }
      }
    },
    'побелка': ({ app, story, page, plain }) => {
      // синий вечер: белёная стена, под мелом ещё видны святые, внизу ушат. Потом новая школа, в окнах свет
      const up = (x, y) => { const [a, b] = wall(x, y); return { at: [a, b], az: 4, lift: FLOOR61 + 4.34 - app.land.height(a, -b) } }; const TABLE = [-7.6, 121.9]; const LIGHT = [-7.657, 121.494]; const top = app.land.height(TABLE[0], -TABLE[1]) + 0.5; let lesa, tub      // фонарь стоит на лавке, поэтому и высоту берёт у неё: земля под ним самим на ладонь выше, и он висел в воздухе
      return { high: [30, 25, 2], down: 6.2,
        sound: 'str-shkola', cam: [[-31.4, 88.5, 1.34], [-31.1, 88.8, 1.34]], at: [[-26.4, 96, 19.0, true], [-26.2, 96, 19.1, true]], lens: 54, focus: [3.0, 20, 1.4], box: [0.05, 0.10, 0.36, 0.76], nook: [0.18, 0.55, 0.62, 0.5],
        moods: [{ ...BLUE(plain), uLamp: 0.12, uHazeB: [0.42, 0.30, 0.36] }, { ...DEEP(plain), uSkyC: [0.060, 0.094, 0.215], uLowC: [0.026, 0.037, 0.076] }], fires: [(t, p) => { const k = p.i < 2 ? 0 : 1; return { at: [...LIGHT, top + 0.115], power: 1.15 * k, soft: 0.09, reach: 0.62, board: [0.14, 0.26], flame: 0.075 * k, halo: 0.8 * k, glow: 0.5 * k, calm: 0.05, color: [1, 0.58, 0.22] } }],
        set: [() => { lesa = page.thing('lesa', ...DOOR, -6.9, { z: FLOOR61 }); tub = page.thing('mel', -28.7, 91.0, 40); page.thing('bukvari', ...TABLE, 172); page.thing('fonar', ...LIGHT, 20, { z: top, size: 0.9 }) }, () => { const [a, ...rest] = story.later; for (const m of rest) m.gone = true; story.put(a, { act: 'pokazyvaet' }, { ...up(1.35, 0.95), az: 350 }) }],
        words: [
          { cues: [[0.4, 'k-pobelka']], lag: 2.2, say: 'Мелу ушло двадцать вёдер. Белили всем миром, за три дня.' },
          { lag: 1.5, say: 'Святые проступали. Закрасят, а наутро опять глядят сквозь белое. Пришлось пройти второй раз.' },
          { leaf: true, cues: [[-0.8, 'k-topor']], lag: 2.8, mood: 1, sec: 0, on: () => { lesa.hide(); tub.hide(); story.crowd() }, shot: { cam: [[-5.45, 121.4, 1.32], [-5.80, 121.5, 1.30]], at: [[-24, 125.4, 13.6, true], [-24, 125.6, 13.6, true]], lens: 48, focus: [5, 30, 1.3] }, say: 'На то, что осталось, купили сруб, печь и двенадцать букварей. На двадцать шесть человек.' },
          { cues: [[-1.6, 'k-deti']], lag: 1.8, say: 'Первую зиму учил отставной солдат. Читал он сам по складам и потому никого не торопил.' },
          { cues: [[0.2, 'k-dver']], lag: 3.0, stay: 5, say: 'А про тех, кто остался под мелом, забыли.' }
        ],
        out: { sec: 8 }
      }
    },
    'раздать': ({ app, story, page, plain }) => {
      // рассвет, туман по улице, на жерди новая сбруя, за ней лошади. Потом церковь внутри: на полу кусок неба, у алтаря свечи
      const low = app.land.height(12, -34); const CENTRE = [-25.19, 101.14]; const Z = FLOOR61 + 1.12; const inside = (x, y, h) => [CENTRE[0] + x * 0.9928 + y * 0.1197, CENTRE[1] - x * 0.1197 + y * 0.9928, Z + h, true]
      const candle = (y, seed) => (t, p) => { const k = p.i < 3 ? 0 : 1; const [a, b, z] = inside(3.55, y, 1.2); return { at: [a, b, z], power: 3.4 * k, flame: 0.20 * k, halo: 1.5 * k, glow: 0.34 * k, calm: 0.06 + seed * 0.01, color: [1, 0.56, 0.20] } }
      let fence, floor
      return {
        sound: 'str-loshadi', cam: [[15.6, 23.4, 1.5], [15.4, 23.9, 1.5]], at: [[-8.6, 62, 11.6, true], [-8.6, 62, 11.8, true]], lens: 42, focus: [3.4, 20, 1.6], box: [0.05, 0.08, 0.38, 0.74], nook: [0.18, 0.62, 0.62, 0.55],
        moods: [MILK(plain, low), VAULT(plain)], fires: [candle(-1.25, 0), candle(1.35, 1), (t, p) => { const [a, b, z] = inside(-0.9, 0.5, 2.6); return { at: [a, b, z], power: p.i < 3 ? 0 : 5.2, flame: 0, halo: 0, glow: 0, calm: 0, color: [0.62, 0.80, 1] } }],
        set: [() => { fence = page.thing('homut', 14.5, 25.5, 122); floor = page.thing('nebo_upalo', ...CENTRE, -6.9, { z: Z }); floor.mesh.visible = false }],
        words: [
          { cues: [[0.2, 'l-pasutsya'], [2.6, 'l-monety']], lag: 2.4, say: 'Делили два вечера, чуть не подрались. Вышло по четырнадцать рублей на двор.' },
          { lag: 1.4, say: 'Кто складывался с соседом, кто продавал корову, но к осени на каждом дворе стояла лошадь.' },
          { cues: [[-2.6, 'l-kopyta']], lag: 1.6, say: 'Девять привели за один день. Дети бегали встречать и каждой дали имя.' },
          { leaf: true, cues: [[0.3, 'l-shtukaturka']], lag: 3.4, mood: 1, sec: 0, on: () => { fence.hide(); floor.mesh.visible = true }, shot: { cam: [inside(-1.95, -0.62, 0.92), inside(-1.86, -0.58, 0.90)], at: [inside(0.9, 0.18, 0.42), inside(0.9, 0.18, 0.42)], lens: 44, focus: [2.6, 6.5, 2.2] }, say: 'А в августе, за обедней, с потолка упал кусок неба. Синий, с золотой звездой.' },
          { leaf: true, cues: [[-0.4, 'l-venik']], lag: 3.0, stay: 5, mood: 0, sec: 0, on: () => { floor.hide(); story.crowd() }, shot: { cam: [[15.8, 22.4, 2.7], [15.6, 22.9, 2.7]], at: [[-7.6, 64, 12.2, true], [-7.6, 64, 12.5, true]], lens: 40, focus: [9, 40, 1.2] }, say: 'Его вымели, и служба пошла дальше.' }
        ],
        out: { sec: 8 }
      }
    }
  },
  1873: {
    'пашня': ({ story, page, plain }) => {
      // закат над деревней: соха в борозде, на рукояти узелок, поодаль грачи. Потом поле полосами
      let near = []
      return {
        sound: 'str-pole', cam: [[97.2, 59.4, 1.12], [96.9, 59.2, 1.10]], at: [[60, 33, 2.6], [60, 33, 2.9]], lens: 42, focus: [4.5, 26, 1.5], box: [0.05, 0.08, 0.38, 0.76], nook: [0.18, 0.55, 0.66, 0.62],
        moods: [GILT(plain)],
        set: [() => { near = [page.thing('soha_v_borozde', 94.2, 58.2, -54)] }, () => near.push(...[[90.6, 55.4, 200, 1.1], [88.9, 56.3, 160, 1.05], [87.0, 52.6, 20, 1.1]].map(([x, y, deg, size]) => page.thing('grach', x, y, deg, { size })))],
        words: [
          { cues: [[0.3, 'pole-soha']], lag: 2.2, say: 'Решили не мудрить. Землю поделили по едокам, и вышло по одиннадцать полосок на двор, все в разных концах.' },
          { lag: 1.4, say: 'Борона на такой полоске не разворачивалась. Межу каждый год понемногу подпахивали, и каждый год из-за неё ругались.' },
          { cues: [[-1.0, 'pole-grachi']], lag: 1.6, say: 'Грачи ходили за сохой по чужому и по своему. Им было всё равно.' },
          { leaf: true, lag: 2.6, on: () => { for (const q of near) q.hide(); story.crowd() }, shot: { cam: [[126, 101, 8.6], [125, 100.2, 8.6]], at: [[58, 26, 1.5], [58, 26, 1.7]], lens: 38, focus: [14, 90, 1.2] }, say: 'Зато хлеб был свой. К июню озимь поднималась такая, что в ней терялись телята.' },
          { cues: [[3.0, 'pole-zhavoronok']], lag: 2.6, stay: 6, say: 'Про каждую полоску помнили, чья она. Даже дети.' }
        ],
        out: { sec: 8 }
      }
    },
    'сады': ({ app, story, page, plain }) => {
      // раннее утро на косогоре за церковью: прутики на колышках. Потом первый цветок
      const low = app.land.height(-24, -140) - 1; let near
      return {
        sound: 'str-prutiki', cam: [[-42.4, 164.6, 1.25], [-42.2, 164.3, 1.25]], at: [[-27, 118, 21, true], [-27, 118, 21.4, true]], lens: 40, focus: [2.8, 26, 1.4], box: [0.05, 0.08, 0.38, 0.76], nook: [0.18, 0.62, 0.62, 0.5],
        moods: [MORNING(plain, low)], soil: [[-41.2, 162.0, 0.5, 0.5, 0, 0.7]],
        set: [() => { near = page.thing('prutik', -41.2, 162.0, 40) }, ...[...HILL73, ...ROWS73].map(([x, y, deg]) => () => page.thing('prutiki', x, y, deg, { lay: 0.9 }))],
        words: [
          { cues: [[0.3, 'sad-topor']], lag: 2.4, say: 'Половину барского сада как раз вырубили на дрова. Садовник отдавал ветки даром, охапками.' },
          { lag: 1.4, say: 'Воткнули по всему косогору и у каждой избы, подвязали тряпками от старых рубах. С дороги казалось, что деревня сушит бельё.' },
          { cues: [[-1.2, 'sad-kozy']], lag: 1.6, say: 'Первые годы яблок не было, были козы. Обгрызенное втыкали заново.' },
          { leaf: true, cues: [[0.4, 'sad-pchela']], lag: 2.8, on: () => { near.hide(); page.thing('prutik_tsvet', -41.2, 162.0, 78.4); story.crowd() }, shot: { cam: [[-41.47, 162.84, 1.52], [-41.46, 162.82, 1.52]], at: [[-41.16, 162.25, 1.47], [-41.16, 162.25, 1.475]], lens: 34, focus: [0.9, 8, 1.6] }, say: 'На шестую весну на одном прутике вышел цветок. Смотреть ходили всей улицей.' },
          { lag: 2.6, stay: 6, say: 'Лет через двадцать крыш с большой дороги не стало видно, одни яблони. Чужой проедет и не заметит, что тут деревня.' }
        ],
        out: { sec: 8 }
      }
    },
    'кирпич': ({ app, story, page, plain }) => {
      // вечер у оврага: сырец сохнет на земле, на одном кирпиче гусиный след. Потом печи горят над оврагом, потом первая красная стена
      const KILNS = [[-73, -29.5, 82], [-81, -38.5, 100]]; const mouth = (x, y, deg, m) => { const a = deg * Math.PI / 180; const v = -2.2; return [x + m * Math.cos(a) - v * Math.sin(a), y + m * Math.sin(a) + v * Math.cos(a)] }
      const glow = (i, m, seed) => (t, p) => { const k = p.soft('жар' + seed, p.i === 2 || p.i === 3 ? 1 : 0, 0.1) * (0.9 + 0.1 * Math.sin(t * 2.1 + seed)); const [x, y] = mouth(...KILNS[i], m); return { at: [x, y, app.land.height(x, -y) + 0.45], power: 7 * k, flame: 0.42 * k, halo: 2.4 * k, glow: 0.55 * k, color: [1, 0.44, 0.13] } }
      let near = []
      return {
        sound: 'str-pechi', cam: [[-67.9, -33.6, 0.92], [-68.0, -33.64, 0.90]], at: [[-74.4, -36.2, -0.75], [-74.4, -36.2, -0.70]], lens: 42, focus: [2.6, 20, 1.5], box: [0.05, 0.08, 0.38, 0.76], nook: [0.18, 0.62, 0.62, 0.5],
        moods: [GILT(plain), DEEP(plain), GILT(plain)], fires: [glow(0, -1.25, 1), glow(0, 1.25, 2), glow(1, -1.25, 3), glow(1, 1.25, 4)],
        soil: [[-69.6, -34.4, 1.8, 1.3, 1.92, 0.95, '88,78,66'], [-73, -29.5, 5.4, 4.4, 1.43, 0.8, '92,80,68'], [-81, -38.5, 5.4, 4.4, 1.74, 0.8, '92,80,68'], [-33, -20.6, 3.6, 2.4, -0.84, 0.7], [-38.2, -21.6, 1, 0.7, 0, 0.6]],
        set: [() => { near = [page.thing('syrec_lapa', -69.6, -34.4, 110, { up: 0.17 })] }, ...[[-74.4, -38.6, 20], [-77.2, -36.4, 24], [-79.6, -41, 14]].map(([x, y, deg]) => () => near.push(page.thing('kletka', x, y, deg)))],
        words: [
          { cues: [[0.3, 'pech-glina']], lag: 2.2, say: 'Про глину в овраге знали с тех пор, как рыли там колодец. Семьдесят лет лепили из неё печки и свистульки.' },
          { leaf: true, cues: [[-1.0, 'pech-gusi']], lag: 1.9, shot: { cam: [[-69.06, -34.02, 0.70], [-69.08, -34.03, 0.685]], at: [[-69.46, -34.27, 0.27], [-69.46, -34.27, 0.27]], lens: 38, focus: [0.9, 6, 1.6] }, say: 'Сырой кирпич сушили прямо на лугу, и по нему ходили все кому не лень. До сих пор попадаются кирпичи с гусиной лапой.' },
          { leaf: true, mood: 1, sec: 0, cues: [[-0.4, 'pech-ogon']], lag: 2.8, on: () => { for (const q of near) q.hide(); for (const [x, y, deg] of KILNS) page.thing('pech_kirpich', x, y, deg); page.thing('kletka', -70, -37, 60); page.smoke(KILNS.flatMap(([x, y]) => [[x + 2.6, y - 0.6, 4.6], [x + 2.2, y + 1.4, 4.4]]), 2.4) }, shot: { cam: [[-47.4, -31, 1.7], [-47.8, -31, 1.7]], at: [[-74, -30.4, 3.6], [-74, -30.4, 3.8]], lens: 40, focus: [14, 60, 1.2] }, say: 'Первая печь вышла комом: из тысячи кирпичей целых девять. Ими потом подпирали двери.' },
          { lag: 1.6, say: 'Топить надо трое суток без перерыва. Сначала жгли хворост, потом взялись за рощу.' },
          { leaf: true, mood: 2, sec: 0, cues: [[1.6, 'pech-stena']], lag: 3.0, stay: 6, on: () => { page.thing('stena_krasnaya', -33, -20.6, -48); page.thing('kirpichi', -38.2, -21.6, 20) }, shot: { cam: [[-43.6, -26.2, 1.55], [-43.4, -26.1, 1.55]], at: [[-33.6, -19.6, 2.3], [-33.6, -19.6, 2.4]], lens: 42, focus: [6, 26, 1.4] }, say: 'На другой год в деревне стояла первая красная стена. Хозяин по вечерам выходил её потрогать, пока тёплая.' }
        ],
        out: { sec: 8 }
      }
    }
  },
  // файлы зовут друг друга по кругу, поэтому берём страницы в минуту, когда спросили, а не при загрузке
  get 1886 () { return PAGES86 }
}

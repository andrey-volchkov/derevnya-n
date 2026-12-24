// Живые страницы по годам и ответам: кадр, свет, что где стоит и что рассказано. Показывает их stranica.js.
// Лист это функция от { app, story, page, plain }, plain: обычный вечер этого года. Возвращает:
//   cam, at     откуда и куда смотрим, по две точки: от первой ко второй камера едва ползёт. [x, y, метров над землёй] или [x, y, высота, true]. lens: угол, меньше: ближе
//   moods       свет: готовые числа, как в nebo.plain. Первый стоит с начала, к остальным переходит фраза с пометкой mood за sec секунд
//   fires       до четырёх огней (ogon.js), числа или функция от секунды
//   focus       до скольких метров чётко, с каких самый крупный мазок и насколько он крупнее. nook: тёмный угол под слова [середина x и y от левого низа, радиус, сила]
//   box, tall   где слова на широком и на высоком экране: слева, сверху, ширина, высота, доли
//   words       фразы: say слова, cues звуки до неё [секунда, имя, номер], lag через сколько секунд она проступает, stay сколько её читать, on дело в её начале
//   set, live   дела по одному за кадр, пока видно одно небо; что меняется, когда картина оживает. out: путь камеры к итогу
// Тексты: голос человека, который это пересказывает. Имён нет, выводов нет, странные мелочи важнее красивых слов.
import { U, V, smooth } from './core.js'
import { frost } from './ogon.js'

const tint = (list, [r, g, b], { shine = 1 } = {}) => list.map((c, i) => i === 5 ? c.map(x => x * shine) : [c[0] * r, c[1] * g, c[2] * b])
const fade = (t, a, b) => 1 - smooth(a, b, t)

// ---------------------------------------------------------------- 1812, ворота закрыли
const NIGHT = plain => ({ ...plain, uSunC: [0.030, 0.050, 0.105], uSkyC: [0.030, 0.046, 0.100], uLowC: [0.018, 0.024, 0.046], uHazeA: [0.020, 0.030, 0.062], uHazeB: [0.026, 0.036, 0.070], uHaze: [14, 95, 0.96], uLamp: 0, uFall: 0.9, uShade: 1, sky: tint(plain.sky, [0.075, 0.11, 0.21], { shine: 0 }) })

export const LEAVES = {
  1812: {
    'закрыть': ({ story, plain }) => {
      const night = NIGHT(plain); // трое стоят у самых ворот, остальные у костров
      const knock = { 0: { at: [82.0, -20.0], az: 262, stand: 'stoit' }, 3: { at: [82.6, -21.7], az: 285, stand: 'stoit' }, 10: { at: [84.6, -18.6], az: 250, stand: 'greetsya' } }
      const men = on => { story.twelve.forEach((m, i) => story.put(m, story.cast[i], on ? knock[i] || story.cast[i] : null)); for (const q of story.pool.bugorok) q.mesh.visible = !on }
      return {
        sound: 'str-vorota', cam: [[73.9, -20.3, 1.05], [74.8, -20.3, 1.1]], at: [[88, -18.3, 1.8], [88, -18.3, 1.8]], lens: 40, focus: [7.5, 16, 4.5], box: [0.055, 0.13, 0.40, 0.74], nook: [0.24, 0.55, 0.62, 0.55],
        moods: [night], fires: [{ at: [100.4, -17.6, 1.0], power: 120, flame: 1.9, halo: 9, glow: 0.42 }, { at: [98.9, -24.2, 1.0], power: 90, flame: 1.6, halo: 8, glow: 0.38 }],
        set: [() => { men(true); U.uGate.value.set(80, 21, 0, 1) }], live: () => { men(false); U.uGate.value.w = 0 },
        words: [{ say: 'Заложили жердью и ещё сани подтащили, хотя ломиться никто не стал.' }]
      }
    },
    'пустить': ({ app, story, page, plain }) => {
      // окно крайней избы: середина стекла, вдоль стены и внутрь
      const W = [69.805, -0.22, 2.265]; const IN = [0.622, 0.784]; const LEFT = [-0.784, 0.622]; const at = (deep, left, h) => [W[0] + IN[0] * deep + LEFT[0] * left, W[1] + IN[1] * deep + LEFT[1] * left, h, true]
      const FLOOR = 1.02; const sit = (deep, left, stand, turn = 0) => { const [x, y] = at(deep, left); return { at: [x, y], az: 38.4 + turn, stand, lift: FLOOR - app.land.height(x, -y) } }; const night = { ...NIGHT(plain), uFall: 0.5 }; let glass, ice
      return {
        sound: 'str-pustit', cam: [at(-1.62, 0.62, 2.30), at(-1.46, 0.52, 2.28)], at: [at(0, 0.42, 2.24), at(0, 0.38, 2.22)], lens: 40, focus: [1.9, 4.2, 3.2], box: [0.05, 0.10, 0.42, 0.82], nook: [0.20, 0.5, 0.6, 0.35],
        moods: [night], fires: [{ at: [...at(3.05, -0.72).slice(0, 2), FLOOR + 0.86], power: 5.2, flame: 0.42, halo: 1.6, glow: 0.35 }],
        set: [() => { page.thing('komnata', ...at(0.16, 0).slice(0, 2), 51.6, { z: FLOOR }); glass = app.view.window(V(W[0], W[2], -W[1]), 0.72); ice = frost(app.scene, V(...(([x, y, z]) => [x, z, -y])(at(-0.02, 0, W[2]))), V(0.784, 0, 0.622), [0.80, 1.0], [-0.02, -0.06, 0.24, 0.34]) },
          () => { [[4, sit(1.75, 0.10, 'sneg')], [7, sit(2.05, -0.75, 'greetsya', 10)], [8, sit(1.55, 0.95, 'sneg_1', -14)]].forEach(([i, q]) => story.put(story.twelve[i], story.cast[i], q)) }],
        live: () => {}, done: () => { glass(); ice.gone(); for (const i of [4, 7, 8]) story.twelve[i].gone = true },
        words: [{ say: 'Развели по избам, кому двоих, кому троих. Хозяину крайней достались трое: он первый отпер, с него и начали.' }]
      }
    }
  }
}

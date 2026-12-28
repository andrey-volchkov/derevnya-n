// Живые страницы 1886 года: деревня меняется сама. Камера почти стоит, перед ней проходят осень, метель, зима, распутица и весна (pora.js), а новое появляется там, где его прячут темнота и снег.
// Время на странице одно число s: 0 октябрь, 1 ночь и первый снег, 2 зима, 3 оттепель, 4 весна. Фраза говорит, до какого s и за сколько секунд дойти (go), дела привязаны к s, а не к фразам: если зритель пропускает, они всё равно случатся по порядку.
// Остальной формат тот же, что в listy.js.
import { U, smooth } from './core.js'
import { Ogni } from './ogni.js'
import { tint } from './listy.js'
import { zakat } from './years.js'

// ---------------------------------------------------------------- свет года
const lum = c => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]
/** небо одного цвета: от прежнего остаётся только рисунок облаков, wide: насколько он виден. Тучи в метель и в оттепель, иначе они остаются закатными */
export const cast = (list, rgb, wide = 0.4) => { const use = list.filter((c, i) => i !== 5); const mean = use.reduce((s, c) => s + lum(c), 0) / use.length; return list.map((c, i) => i === 5 ? [0, 0, 0] : rgb.map(q => q * (1 + (lum(c) / mean - 1) * wide))) }
const both = (a, b, k) => a.map((c, i) => c.map((q, j) => q + (b[i][j] - q) * k)); const day = () => zakat(1886).air.day
const GOLD = p => ({ ...p, uSunC: [3.7, 1.75, 0.64], uSkyC: [0.150, 0.165, 0.300], uLowC: [0.100, 0.082, 0.090], uHazeA: [0.24, 0.20, 0.29], uHazeB: [1.02, 0.50, 0.20], uHaze: [22, 260, 0.90], uLamp: 0, uShade: 1, uMist: [0, 1, 0], sky: tint(p.sky, [0.74, 0.70, 0.86], { shine: 1 }) })
export const LATE = p => ({ ...GOLD(p), uSunC: [0.62, 0.24, 0.20], uSkyC: [0.120, 0.150, 0.300], uLowC: [0.062, 0.066, 0.115], uHazeA: [0.135, 0.150, 0.270], uHazeB: [0.62, 0.30, 0.25], uHaze: [22, 240, 0.90], sky: tint(p.sky, [0.36, 0.40, 0.70], { shine: 0.12, even: 0.3 }) })
export const DARK = (p, far = 230) => ({ ...p, uSunC: [0.055, 0.075, 0.150], uSkyC: [0.058, 0.090, 0.200], uLowC: [0.028, 0.040, 0.080], uHazeA: [0.050, 0.080, 0.175], uHazeB: [0.085, 0.100, 0.195], uHaze: [far < 200 ? 6 : 22, far, 0.90], uLamp: 0, uShade: 1, uMist: [0, 1, 0], sky: tint(p.sky, [0.065, 0.150, 0.390], { shine: 0, even: 0.55 }) })
// совсем темно: видны одни окна
export const COAL = p => { const d = DARK(p, 70); const k = 0.22; for (const n of ['uSunC', 'uSkyC', 'uLowC', 'uHazeA', 'uHazeB']) d[n] = d[n].map(x => x * k); return { ...d, sky: d.sky.map(c => c.map(x => x * k)) } }
// метель: чем ближе вторая из чисел uHaze, тем меньше видно
const STORM = (p, far = 46) => ({ ...DARK(p), uSunC: [0.060, 0.075, 0.125], uSkyC: [0.150, 0.195, 0.320], uLowC: [0.085, 0.105, 0.165], uHazeA: [0.140, 0.180, 0.290], uHazeB: [0.165, 0.195, 0.290], uHaze: [5, far, 0.985], sky: cast(p.sky, [0.150, 0.190, 0.300]) })
const GREY = (p, far = 60) => ({ ...STORM(p, far), uSunC: [0.16, 0.15, 0.18], uSkyC: [0.300, 0.360, 0.500], uLowC: [0.190, 0.215, 0.290], uHazeA: [0.340, 0.390, 0.520], uHazeB: [0.450, 0.440, 0.530], sky: cast(p.sky, [0.390, 0.430, 0.550]) })
const FROST = p => ({ ...p, uSunC: [2.7, 1.62, 0.92], uSkyC: [0.28, 0.38, 0.68], uLowC: [0.20, 0.24, 0.36], uHazeA: [0.42, 0.49, 0.70], uHazeB: [1.10, 0.76, 0.56], uHaze: [46, 420, 0.92], uLamp: 0, uShade: 0.8, uMist: [0, 1, 0], sky: both(tint(day(), [0.90, 0.95, 1.04], { shine: 1 }), p.sky, 0.10) })
const THAW = (p, far = 90) => ({ ...p, uSunC: [0.72, 0.62, 0.54], uSkyC: [0.300, 0.340, 0.430], uLowC: [0.200, 0.200, 0.215], uHazeA: [0.420, 0.440, 0.500], uHazeB: [0.660, 0.580, 0.530], uHaze: [9, far, 0.95], uLamp: 0, uShade: 0.8, uMist: [0, 1, 0], sky: cast(day(), [0.520, 0.530, 0.580], 0.3) })
export const SPRING86 = p => ({ ...p, uSunC: [3.6, 2.30, 1.16], uSkyC: [0.34, 0.44, 0.82], uLowC: [0.28, 0.24, 0.19], uHazeA: [0.52, 0.53, 0.70], uHazeB: [1.18, 0.84, 0.57], uHaze: [70, 640, 0.92], uLamp: 0, uFall: 0, uShade: 0.62, uMist: [0, 1, 0], sky: both(day(), p.sky, 0.18) })
// путь света на весь год. near: докуда видно в самую метель, gap: между двумя метелями, night: в темноте, dark: до какого s она стоит
const year = (p, { near = 40, gap = 95, thaw = 90, night = 230, dark = 1.02, coal = false } = {}) => [[0, GOLD(p)], [0.34, GOLD(p)], [0.66, LATE(p)], ...(coal ? [[0.90, COAL(p)], [1.01, COAL(p)]] : [[0.90, DARK(p, night)]]), [dark, DARK(p, night)], [dark + 0.09, STORM(p, near)], [Math.max(1.20, dark + 0.12), STORM(p, near)], [1.27, STORM(p, gap)], [1.33, GREY(p, gap)], [1.42, GREY(p, near * 0.8)], [1.54, GREY(p, near)], [1.80, FROST(p)], [2.20, FROST(p)], [2.62, THAW(p, thaw * 1.8)], [2.95, THAW(p, thaw * 0.55)], [3.35, THAW(p, thaw * 0.8)], [4, SPRING86(p)]]

// ---------------------------------------------------------------- общее для трёх страниц
const seed = i => { const x = Math.sin(i * 127.1 + 31.7) * 43758.5453; return x - Math.floor(x) }
/** events: [[s, дело]]; light(ogni, s, dt): свои огни у новых дворов; words: фразы с go: [s, секунд] */
const leaf = ({ app, story, page, plain }, { events = [], lights, light, keen = {}, ...o }) => {
  let pora = null; let ogni = null; const left = events.slice().sort((a, b) => a[0] - b[0]); let quick = false; const own = new Map()
  const lamp = (h, k, dt) => { const was = own.get(h) || 0; const now = was + (k - was) * (1 - Math.exp(-dt * 3.4)); own.set(h, now); ogni.light(h, now < 0.004 ? 0 : now) }
  return {
    ...o, plain: SPRING86(plain), moods: [GOLD(plain)], sky: year(plain, keen), lens: o.lens ?? 42, focus: o.focus || [30, 150, 0.9],
    set: [() => { ogni = story.ogni = new Ogni(app.view, { size: 2.0, least: 6, force: 1.2 }) }], ready: p => { pora = p },
    words: o.words.map(({ go: [s, sec], ...q }) => ({ ...q, on: () => { if (!quick) pora.go(s, sec) } })),
    // «Пропустить»: год пролетает за три секунды, слова уходят, и только потом картина оживает
    hold (p) { if (pora.s > 3.985) return false; if (!quick) { quick = true; p.i = o.words.length; p.t = 0; p.pen(false); p.ending = U.uTime.value; pora.go(4, 3) } return true },
    step (p, dt) {
      pora.step(dt); const { s } = pora; while (left.length && s >= left[0][0]) left.shift()[1](pora, ogni, p); if (quick && p.phase !== 'уход') p.ink.show(p.i, 1 - smooth(0, 0.7, U.uTime.value - p.ending))
      // окна старых дворов: зажигаются вразнобой в сумерки, утром гаснут
      if (ogni) { ogni.lamps.forEach((h, i) => lamp(h, s > 0.62 + 0.26 * seed(i) && s < 1.34 + 0.26 * seed(i + 40) && !/церковь/.test(h.id) ? 0.62 + 0.38 * seed(i + 9) : 0, dt)); light?.(pora, (h, k) => lamp(h, k, dt), p); ogni.step() }
      if (p.phase !== 'уход') { app.nebo.wear(pora.mood); p.mood = pora.mood } U.uFall.value = pora.fall
    },
    live () { app.rig.extra((pora.pack.head.boxes || []).map(b => b.slice(1, 8))) }
  }
}
const empty = [0.92, (pora, ogni, p) => { p.app.view.empty = true }]
const shade = (name, skip, wide) => [0.96, (pora, ogni, p) => { pora.shade(name, o => skip?.(pora, o), p.story.pause, wide).catch(e => console.error(e)) }]
/** дым из трубы: сначала тонкий, потом как у всех */
const puff = (y, k) => { if (y?.smoke) y.smoke.material.uniforms.uPuff.value = k }

export const PAGES86 = {
  'роща': o => {
    const { page } = o; let wood = []; const stumps = []
    // роща редеет в две метели: сначала та половина, что ближе к полю, потом остальное
    const cut = (pora, from, to) => { let n = 0; const all = pora.trees.filter(t => t.q.grove); for (const t of all) for (let i = 0; i < t.live.length; i++) { const k = seed(n++ * 3 + 5); if (k >= from && k < to) t.live[i] = 0 } }
    const waves = Array.from({ length: 6 }, (_, i) => [1.12 + 0.013 * i, pora => cut(pora, i * 0.085, (i + 1) * 0.085)]); const rest = Array.from({ length: 7 }, (_, i) => [1.40 + 0.018 * i, pora => cut(pora, 0.51 + i * 0.07, i === 6 ? 2 : 0.51 + (i + 1) * 0.07)])
    const PNI = [[-66, 47, 1.25], [-70, 58, 1.1], [-75, 43, 1.15], [-79, 52, 1.35], [-83, 63, 1.05], [-88, 47, 1.2], [-93, 56, 1.15], [-98, 44, 1.1], [-72, 66, 1.0], [-103, 60, 1.2]]
    return leaf(o, {
      sound: 'str-roshcha', cam: [[-40, 14, 12], [-41.4, 15.4, 11.6]], at: [[-92, 58, 8], [-92, 58, 6.6]], box: [0.05, 0.07, 0.38, 0.60], nook: [0.16, 0.82, 0.60, 0.52], keen: { near: 30, gap: 88 },
      events: [empty, shade('роща', (pora, q) => pora.trees.some(t => t.q.grove && Object.values(t.q.dark).flat().includes(q))), ...waves, ...rest,
        [1.52, () => { o.story.fell(true); stumps.push(...PNI.map(([x, y, size], i) => page.thing('pen', x, y, i * 71 % 360, { size: size * 1.35 }))) }], [1.50, () => { wood = [page.thing('brevna', -64, 41, 24, { size: 1.25, lay: 0.9 }), page.thing('brevna', -72.5, 52, 8, { size: 1.3, lay: 0.9 }), page.thing('drovni', -60, 49, -30, { size: 1.15, lay: 0.9 })] }],
        [2.98, () => { for (const q of wood) q.hide(); stumps.forEach((q, i) => { if (i !== 3) q.hide() }) }]],
      words: [
        { cues: [[0.3, 'osen']], lag: 2.0, go: [0.55, 7.5], say: 'Роща стояла тут ещё при дедах. За грибами в неё ходили прямо в лаптях на босу ногу.' },
        { cues: [[-1.0, 'metel'], [1.6, 'r-topory']], lag: 1.8, go: [1.29, 7.5], say: 'Начали с первым снегом. За метелью было не видно, кто пилит, только слышно.' },
        { leaf: true, cues: [[-0.6, 'r-derevo']], lag: 3.0, go: [2.05, 7], say: 'К Рождеству из крайних изб стало видно дальний лес. Раньше глядели в берёзы.' },
        { cues: [[0.2, 'kapel']], lag: 1.6, go: [3.2, 7], say: 'Пни корчевали до самой Пасхи. Один дубовый так и не взяли, пашут вокруг него.' },
        { leaf: true, cues: [[1.0, 'r-pole']], lag: 2.8, stay: 6, go: [4, 6], say: 'Земля вышла добрая. Только ветер с поля гуляет теперь прямо по дворам.' }
      ], out: { sec: 7 }
    })
  },
  'склон': o => {
    // темнота, и в ней по одному загораются новые окна над оврагом. Утром видно, что под ними
    let lit = null
    return leaf(o, {
      sound: 'str-sklon', cam: [[-30, -8, 11], [-31, -5.4, 10.8]], at: [[-44, 50, 5], [-44, 50, 5]], box: [0.05, 0.07, 0.38, 0.60], nook: [0.16, 0.82, 0.60, 0.52], keen: { near: 46, gap: 130, night: 90, dark: 1.10, coal: true },
      events: [empty, [0.93, (pora, ogni) => { lit = ['с2', 'с1', 'с3'].map((id, i) => ({ h: ogni.add(pora.stand(id)), t: -0.4 - i * 1.8 })) }], shade('склон')],
      light (pora, lamp, p) { for (const q of lit || []) { q.t += p.dt; lamp(q.h, q.t > 0 && pora.s < 1.62 ? 1 : 0) } puff(pora.yards.get('с1'), smooth(1.55, 1.95, pora.s)); puff(pora.yards.get('с3'), smooth(1.6, 2.0, pora.s)) },
      words: [
        { cues: [[0.3, 'osen']], lag: 2.0, go: [0.6, 7.5], say: 'Место на склоне никто не хотел: боком стоит. Отдали тем, кому не хватило.' },
        { cues: [[-0.8, 's-sruby'], [4.6, 's-dveri']], lag: 1.6, go: [1.04, 7.5], say: 'Строились до темноты. В деревне считали по огням, кто уже перебрался.' },
        { leaf: true, cues: [[-1.0, 'metel']], lag: 3.4, go: [2.05, 9], say: 'В первую зиму сани от крыльца уезжали в овраг сами, без лошади.' },
        { cues: [[0.2, 'kapel'], [4.4, z => z.bed?.(0, 1.5)], [6.0, 's-osyp']], lag: 1.6, stay: 3.6, go: [3.2, 7], say: 'Весной под крайней избой треснула земля. Заложили хворостом и забыли.' },
        { leaf: true, lag: 1.6, stay: 6, go: [4, 6], say: 'Зато вода рядом и своя крыша. А трещину каждый год закладывают заново.' }
      ], out: { sec: 7 }
    })
  },
  'дорога': o => {
    // пустое поле за дорогой: между двумя метелями один дым, после второй целая улица
    let lit = []; const YARDS = [['д5', 1.40], ['д3', 1.44], ['д4', 1.47], ['д6', 1.50]]
    return leaf(o, {
      sound: 'str-doroga', cam: [[120, -4, 14.5], [121.4, -1.4, 14]], at: [[152, 60, 0], [152, 60, 0]], box: [0.05, 0.07, 0.38, 0.60], nook: [0.16, 0.82, 0.60, 0.52], keen: { near: 26, gap: 130 },
      events: [empty, [1.15, (pora, ogni) => { lit = [{ id: 'д2', h: ogni.add(pora.stand('д2')) }] }], shade('дорога', null, 60), ...YARDS.map(([id, s]) => [s, (pora, ogni) => { lit.push({ id, h: ogni.add(pora.stand(id)) }) }])],
      light (pora, lamp) { const { s } = pora; for (const q of lit) lamp(q.h, s < 1.60 ? 1 : 0); puff(pora.yards.get('д2'), smooth(1.16, 1.26, s)); ['д3', 'д5', 'д6'].forEach((id, i) => puff(pora.yards.get(id), smooth(1.62 + i * 0.07, 1.95 + i * 0.07, s))) },
      words: [
        { cues: [[0.3, 'osen']], lag: 2.0, go: [0.6, 7.5], say: 'За большой дорогой жить не собирались: поле, ветер и до воды полверсты.' },
        { cues: [[-1.0, 'metel'], [3.0, 'd-stuk']], lag: 2.0, go: [1.31, 7.5], say: 'Первый двор поставили до снега. Всю зиму с улицы смотрели, идёт ли там дым.' },
        { leaf: true, cues: [[0.0, 'd-sani']], lag: 3.4, go: [2.05, 8], say: 'К Крещению дымов стало уже четыре. Ходили туда в гости, с палкой от собак.' },
        { cues: [[0.2, 'kapel']], lag: 1.6, go: [3.2, 7], say: 'Весной дорогу развезло, и две недели к ним было не перейти. Кричали через неё.' },
        { leaf: true, cues: [[0.6, 'd-petuhi']], lag: 2.4, stay: 6, go: [4, 6], say: 'Землю дали хорошую, без камня. А кто бы ни ехал по дороге, первым стучит к ним.' }
      ], out: { sec: 7 }
    })
  }
}

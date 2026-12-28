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
// путь света на весь год. late: до какого s тянутся сумерки, dark: до какого стоит ночь, night: докуда видно в темноте.
// white: две белые стены метели, [с какого s, до какого]. В них на hide метров не видно ничего, и всё, что меняется в деревне, меняется там; gap: докуда видно между ними, thaw: в оттепель
const year = (p, { white: [[a, b], [c, d]] = [[1.14, 1.21], [1.44, 1.54]], hide = 40, gap = 95, thaw = 90, night = 230, late = 0.66, dark = 1.02, coal = false } = {}) => [[0, GOLD(p)], [0.34, GOLD(p)], [late, LATE(p)], ...(coal ? [[0.90, COAL(p)], [1.01, COAL(p)]] : dark > 0.95 ? [[0.90, DARK(p, night)]] : []), [dark, DARK(p, night)], [a, STORM(p, hide)], [b, STORM(p, hide)], [(b * 2 + c) / 3, GREY(p, gap)], [(b + c * 2) / 3, GREY(p, gap)], [c, GREY(p, hide)], [d, GREY(p, hide)], [1.88, FROST(p)], [2.20, FROST(p)], [2.62, THAW(p, thaw * 1.8)], [2.95, THAW(p, thaw * 0.55)], [3.35, THAW(p, thaw * 0.8)], [4, SPRING86(p)]]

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
    // Рощу валят у зрителя на глазах, но никто не ходит: в синих сумерках у костра ложатся первые деревья, метель закрывает всё, а за ней половина рощи, брёвна и пни. Потом то же ещё раз, и к морозу холм голый.
    const { page, app } = o; let now = 0; const falls = []; const stumps = []; const wood = []; const FAR = 64
    const all = pora => pora.trees.filter(t => t.q.grove).flatMap(t => t.q.list.map(([x, y, , size], i) => ({ t, i, x, y, size, far: Math.hypot(x + 40, y - 14) }))).sort((a, b) => a.far - b.far)
    const find = (pora, x, y) => all(pora).reduce((a, b) => Math.hypot(a.x - x, a.y - y) < Math.hypot(b.x - x, b.y - y) ? a : b)
    const stump = ({ t, x, y, size, far }) => { const q = page.thing('pen', x, y, x * 77 % 360, { size: size * (t.q.k === 'oak' ? 1.75 : 1.15) }); if (far > FAR) q.g.setDrawRange(q.from[1], q.I.n[1] * 3); stumps.push(q); return q }
    // дерево пошло: сначала медленно, потом всё быстрее, ложится по склону и чуть отскакивает на ветках
    const fell = (s, x, y, deg) => [s, pora => { const w = find(pora, x, y); const a = deg * Math.PI / 180; const { land } = app; const L = 7 * w.size; const slope = Math.atan((land.height(w.x, -w.y) - land.height(w.x + Math.cos(a) * L, -w.y - Math.sin(a) * L)) / L); stump(w); falls.push({ w, a, to: Math.PI / 2 + slope - 0.07, t: 0 }) }]
    const tilt = t => { const u = t / 2.7; if (u < 1) return 0.012 * smooth(0, 0.3, u) + 0.988 * u ** 3.4; const k = (u - 1) * 2.7; return 1 - 0.045 * Math.abs(Math.sin(k * 6)) * Math.exp(-k * 3.2) }
    const lay = dt => { falls.forEach((f, i) => { f.t += dt; const p = f.w.t.q.leaf.list.find(q => q.id === f.w.i).p; U.uFell.value[i].set(p.x, p.z, f.a, f.to * tilt(f.t)) }); U.uFells.value = falls.length }
    // метель стоит стеной: поваленное увозят, на месте деревьев остаются пни, у края растут штабели
    const clear = (pora, n) => { falls.length = 0; lay(0); all(pora).slice(0, n).forEach(w => { if (w.t.live[w.i]) { w.t.live[w.i] = 0; if (!stumps.some(q => Math.hypot(q.mesh.matrix.elements[12] - w.x, q.mesh.matrix.elements[14] + w.y) < 0.5)) stump(w) } }) }
    const pile = (...a) => wood.push(page.thing(...a))
    const fire = (x, y, k) => () => ({ at: [x, y, app.land.height(x, -y) + 0.15], power: 34 * k(now), flame: 1.0 * Math.sqrt(k(now)), halo: 5.5, glow: 0.42 * k(now), color: [1, 0.46, 0.13] })
    return leaf(o, {
      sound: 'str-roshcha', cam: [[-40, 14, 11.4], [-42.5, 17, 14]], at: [[-90, 57, 8], [-92, 58, 5]], box: [0.05, 0.07, 0.38, 0.60], nook: [0.16, 0.82, 0.60, 0.52], keen: { white: [[1.18, 1.25], [1.54, 1.61]], hide: 8, gap: 120, late: 0.72, dark: 1.06 },
      fires: [fire(-66.2, 47.6, s => smooth(0.66, 0.84, s) * (1 - smooth(1.13, 1.20, s))), fire(-84, 53.5, s => 0.8 * smooth(1.27, 1.33, s) * (1 - smooth(1.48, 1.55, s)))],
      events: [empty, fell(0.80, -69.2, 44.5, -138), fell(0.88, -62.3, 45.2, -25), fell(0.96, -78.9, 40.7, -120), fell(1.03, -60.1, 54.3, 30),
        [1.215, pora => { clear(pora, 25); pile('brevna', -64, 41, 24, { size: 1.25, lay: 0.9 }); pile('kozly', -69.5, 42.5, 60, { size: 1.3, lay: 0.6 }); pile('brevna', -76, 46.5, 68, { size: 1.15, lay: 0.9 }) }], shade('роща', (pora, q) => pora.trees.some(t => t.q.grove && Object.values(t.q.dark).flat().includes(q))),
        fell(1.34, -93.1, 53.1, -128), fell(1.39, -82.3, 69.9, -30), fell(1.44, -86.9, 61.3, -110),
        [1.575, pora => { clear(pora, 99); o.story.fell(true); pile('brevna', -73, 54, -24, { size: 1.2, lay: 0.9 }); pile('brevna', -89, 51, 100, { size: 1.15, lay: 0.9 }); pile('drovni', -59.5, 48.5, -30, { size: 1.15, lay: 0.9 }) }],
        // к весне штабели увезли, пни выкорчевали, остался один дубовый
        [2.98, () => { for (const q of wood) q.hide(); const [x, y] = [-62.3, 45.2]; for (const q of stumps) if (Math.hypot(q.mesh.matrix.elements[12] - x, q.mesh.matrix.elements[14] + y) > 0.5) q.hide() }]],
      light: (pora, lamp, p) => { now = pora.s; if (falls.length) lay(p.dt) },
      words: [
        { cues: [[0.3, 'osen']], lag: 2.0, go: [0.62, 7], say: 'Роща стояла тут ещё при дедах. За грибами в неё ходили прямо в лаптях на босу ногу.' },
        { cues: [[0.2, 'r-topory'], [3.2, 'r-derevo'], [6.7, 'metel']], lag: 1.8, stay: 7.6, go: [1.26, 11], say: 'Начали с первым снегом. За метелью было не видно, кто пилит, только слышно.' },
        { leaf: true, cues: [[2.0, 'r-derevo']], lag: 7.2, stay: 4.4, go: [2.05, 14], say: 'К Рождеству из крайних изб стало видно дальний лес. Раньше глядели в берёзы.' },
        { cues: [[0.2, 'kapel']], lag: 1.6, go: [3.2, 7], say: 'Пни корчевали до самой Пасхи. Один дубовый так и не взяли, пашут вокруг него.' },
        { leaf: true, cues: [[1.0, 'r-pole']], lag: 2.8, stay: 6, go: [4, 6], say: 'Земля вышла добрая. Только ветер с поля гуляет теперь прямо по дворам.' }
      ], out: { sec: 7 }
    })
  },
  'склон': o => {
    // темнота, и в ней по одному загораются новые окна над оврагом. Утром видно, что под ними
    let lit = null
    return leaf(o, {
      sound: 'str-sklon', cam: [[-30, -8, 11], [-31, -5.4, 10.8]], at: [[-44, 50, 5], [-44, 50, 5]], box: [0.05, 0.07, 0.38, 0.60], nook: [0.16, 0.82, 0.60, 0.52], keen: { white: [[1.19, 1.25], [1.44, 1.54]], hide: 42, gap: 130, night: 90, dark: 1.10, coal: true },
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
    // пустое поле за дорогой: за первой метелью один дым, за второй целая улица. Дома встают, пока не видно ни зги, а потом проступают: сначала огонь, за ним изба
    let lit = []; const YARDS = [['д5', 1.45], ['д3', 1.462], ['д4', 1.474], ['д6', 1.486]]
    return leaf(o, {
      sound: 'str-doroga', cam: [[120, -4, 14.5], [121.4, -1.4, 14]], at: [[152, 60, 0], [152, 60, 0]], box: [0.05, 0.07, 0.38, 0.60], nook: [0.16, 0.82, 0.60, 0.52], keen: { white: [[1.12, 1.19], [1.43, 1.51]], hide: 9, gap: 130 },
      events: [empty, [1.15, (pora, ogni) => { lit = [{ id: 'д2', h: ogni.add(pora.stand('д2')) }] }], shade('дорога', null, 60), ...YARDS.map(([id, s]) => [s, (pora, ogni) => { lit.push({ id, h: ogni.add(pora.stand(id)) }) }])],
      light (pora, lamp) { const { s } = pora; for (const q of lit) lamp(q.h, s < 1.70 ? 1 : 0); puff(pora.yards.get('д2'), smooth(1.22, 1.32, s)); ['д3', 'д5', 'д6'].forEach((id, i) => puff(pora.yards.get(id), smooth(1.66 + i * 0.07, 1.95 + i * 0.07, s))) },
      words: [
        { cues: [[0.3, 'osen']], lag: 2.0, go: [0.6, 7.5], say: 'За большой дорогой жить не собирались: поле, ветер и до воды полверсты.' },
        { cues: [[-1.0, 'metel'], [3.0, 'd-stuk']], lag: 2.0, stay: 5.4, go: [1.33, 9.5], say: 'Первый двор поставили до снега. Всю зиму с улицы смотрели, идёт ли там дым.' },
        { leaf: true, cues: [[2.0, 'd-sani']], lag: 5.6, stay: 4.0, go: [2.05, 11], say: 'К Крещению дымов стало уже четыре. Ходили туда в гости, с палкой от собак.' },
        { cues: [[0.2, 'kapel']], lag: 1.6, go: [3.2, 7], say: 'Весной дорогу развезло, и две недели к ним было не перейти. Кричали через неё.' },
        { leaf: true, cues: [[0.6, 'd-petuhi']], lag: 2.4, stay: 6, go: [4, 6], say: 'Землю дали хорошую, без камня. А кто бы ни ехал по дороге, первым стучит к ним.' }
      ], out: { sec: 7 }
    })
  }
}

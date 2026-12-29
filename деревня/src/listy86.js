// Живые страницы 1886 года: год проходит на одной вещи. Камера уходит к пню с топором, верстовому столбу или ведру на скамейке, перед ней осень, метель, зима и оттепель (pora.js, zima.js), а потом отходит от вещи и поднимает взгляд: вокруг уже весна, и деревня другая.
// Саму перемену не показываем нигде: Андрей замечал её и в темноте, и в метели (29 декабря 2026). Поэтому пока вещь в кадре, ничего из того, что меняется, в кадр попадать не должно.
// Время на странице одно число s: 0 октябрь, 1 ночь и первый снег, 2 зима, 3 оттепель, 4 весна. Фраза говорит, до какого s и за сколько секунд дойти (go), дела привязаны к s, а не к фразам: если зритель пропускает, они всё равно случатся по порядку.
// Остальной формат тот же, что в listy.js.
import { U, V, clamp, smooth } from './core.js'
import { PAGE } from './village.js'
import { Ogni } from './ogni.js'
import { Luzha, Pokrov, Voda, samples, track } from './zima.js'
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
// зимняя ночь без метели: снег чуть светится, избы не видны, только их окна
const NIGHT = p => { const d = DARK(p, 60); const k = 0.42; for (const n of ['uSunC', 'uSkyC', 'uLowC', 'uHazeA', 'uHazeB']) d[n] = d[n].map(x => x * k); return { ...d, sky: d.sky.map(c => c.map(x => x * k)) } }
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
const glide = x => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10) }
/** снег на самой вещи: ложится чуть позже, чем на землю, и тает раньше. hold: до какого s держится */
const pile = (s, from = 1.06, full = 1.72, hold = 2.5, bare = 3.25) => smooth(from, full, s) * (1 - smooth(hold, bare, s))
/** снег на земле вокруг вещи: ровным ходом, без разгона посередине */
const even = (a, b, x) => { const u = clamp((x - a) / (b - a)); return 0.65 * u + 0.35 * u * u * (3 - 2 * u) }; const bed = s => even(1.02, 1.70, s) * (1 - even(2.58, 3.56, s))
/** вещи страницы, которым нужна своя уборка (stranica.js, tidy), той же записью, что page.thing */
const keep = (page, q) => { page.things.push(Object.assign(q, { home: { remove () {} }, veil: { meshes: [] }, hide: q.hide || (() => {}) })); return q }
/** где год идёт медленнее: [с какого s, уже в полную силу, до какого, кончилось, насколько]. Снег ложится секунд семь и тает секунд пять, быстрее смотрится перемоткой */
const LULL = [[1.04, 1.16, 1.52, 1.64, 0.50], [2.66, 2.80, 3.30, 3.45, 0.38]]; const pace = (s, list) => list.reduce((k, [a, b, c, d, q]) => k * (1 - q * smooth(a, b, s) * (1 - smooth(c, d, s))), 1)
const APRIL = 3.9; const OPEN = 8.5       // с какого s камера отходит от вещи и за сколько секунд

/** shots: стоянки камеры [откуда, куда, объектив], высоты от земли, последняя уже весной; k(s): между какими ближними стоянками камера, пока идёт год. build(page): расставить вещи (по нескольку за кадр, между ними yield), вернуть { step(s, dt, t, open) }
 *  events: [[s, дело]]; light(lamp, s): огни новых дворов; words: фразы с go: [s, секунд]; near: до скольких метров вблизи всё чётко; white: когда под словами снег, по нему чернила тёмные */
const leaf = ({ app, story, page, plain }, { events = [], light, keen = {}, sky, shots, k = () => 0, build, near = 4, lamps = {}, white = [1.44, 1.64, 2.70, 2.92], lull = [], ...o }) => {
  let pora = null; let ogni = null; let path = null; let made = null; let open = 0; let t = 0; const left = events.slice().sort((a, b) => a[0] - b[0]); let quick = false; let wrote = null; const own = new Map()
  const lamp = (h, k, dt) => { const was = own.get(h) || 0; const now = was + (k - was) * (1 - Math.exp(-dt * 3.4)); own.set(h, now); ogni.light(h, now < 0.004 ? 0 : now) }; const mix = (a, b, k) => a + (b - a) * k
  return {
    ...o, plain: SPRING86(plain), moods: [GOLD(plain)], sky: sky?.(plain) || year(plain, keen), lens: shots[0][2], cam: [shots[0][0]], at: [shots[0][1]], focus: [near, near + 9, 1.1], box: o.box || [0.05, 0.07, 0.38, 0.60], nook: o.nook || [0.16, 0.82, 0.60, 0.52],
    set: [() => { ogni = story.ogni = new Ogni(app.view, { size: 2.0, least: 6, force: 1.2, ...lamps }) }, function * () { made = yield * build(page); made.step(0, 0, 0, 0) }], ready: p => { pora = p },
    words: o.words.map(({ go: [s, sec], ...q }) => ({ ...q, on: () => { if (!quick) pora.go(s, sec) } })),
    way () { path ??= track(shots.map(([p, q, f]) => [page.spot(p), page.spot(q), f])); const near = Math.min(k(pora?.s || 0), shots.length - 2); return path(near + (shots.length - 1 - near) * glide(open)) },
    // «Пропустить»: год пролетает за три секунды, слова уходят, камера отходит от вещи, и только потом картина оживает
    hold (p) { if (open >= 1) return false; if (!quick && p.cut) { quick = true; wrote = [PAGE.uInk.value.x, PAGE.uInk.value.z]; p.i = o.words.length; p.t = 0; p.pen(false); p.ending = U.uTime.value; pora.go(4, 3) } return true },
    step (p, dt) {
      t += dt; pora.step(quick ? dt : dt * pace(pora.s, [...LULL, ...lull])); const { s } = pora; while (left.length && s >= left[0][0]) left.shift()[1](pora, ogni, p); if (quick && p.phase !== 'уход') { const k = 1 - smooth(0, 0.7, U.uTime.value - p.ending); p.ink.show(k > 0 ? wrote[0] : 0, k * wrote[1]) }
      if (s > APRIL && open < 1) { open = Math.min(1, open + dt / (quick ? 4.5 : OPEN)); const g = glide(open); p.o.focus = [mix(near, 30, g), mix(near + 9, 150, g), mix(1.1, 0.9, g)] }
      made?.step(s, dt, t, open)
      // окна старых дворов: зажигаются вразнобой в сумерки, утром гаснут
      if (ogni) { ogni.lamps.forEach((h, i) => lamp(h, s > 0.62 + 0.26 * seed(i) && s < 1.34 + 0.26 * seed(i + 40) && !/церковь/.test(h.id) ? 0.62 + 0.38 * seed(i + 9) : 0, dt)); light?.(pora, (h, k) => lamp(h, k, dt), p); ogni.step() }
      p.shadeInk(Math.max(smooth(white[0], white[1], s) * (1 - smooth(white[2], white[3], s)), smooth(0.45, 0.75, open)))
      if (p.phase !== 'уход') { app.nebo.wear(pora.mood); p.mood = pora.mood } U.uFall.value = pora.fall
    },
    live () { app.rig.extra((pora.pack.head.boxes || []).map(b => b.slice(1, 8))) }
  }
}
const empty = [0.92, (pora, ogni, p) => { p.app.view.empty = true }]
const shade = (name, skip, wide) => [0.96, (pora, ogni, p) => { pora.shade(name, o => skip?.(pora, o), p.story.pause, wide).catch(e => console.error(e)) }]
/** дым из трубы: сначала тонкий, потом как у всех */
const puff = (y, k) => { if (y?.smoke) y.smoke.material.uniforms.uPuff.value = k }
const UP = V(0, 1, 0)

export const PAGES86 = {
  needs: () => samples(),
  'роща': o => {
    // Пень с топором у края рощи. Осенью на нём тень от крон, ночью отсвет чужого костра и стук топоров, потом снег. К апрелю тени нет: солнце светит прямо на пень. Камера поднимает взгляд, а рощи нет, одно поле до самых мельниц
    const { app, page } = o; const [X, Y] = [-95.2, 41.4]; const TURN = 10; let s = 0
    return leaf(o, {
      sound: 'str-roshcha', shots: [[[-95.45, 39.15, 1.98], [-95.62, 41.32, 0.25], 37], [[-95.25, 39.35, 1.86], [-95.54, 41.32, 0.30], 37], [[-97.0, 33.6, 1.75], [-78, 75, 3.4], 40]], k: s => glide(s / 3.6), near: 4, keen: { late: 0.70, dark: 1.06, gap: 60 },
      fires: [() => ({ at: [-98.4, 43.7, app.land.height(-98.4, -43.7) + 0.5], power: 30 * smooth(0.62, 0.86, s) * (1 - smooth(1.12, 1.24, s)), flame: 0, halo: 0, glow: 0, color: [1, 0.46, 0.13] })],
      * build () {
        const pen = page.thing('pen_duba', X, Y, TURN, { shade: [[-0.33, 0, 0], [0.33, 0, 0], [0.33, 0, 0.46], [-0.33, 0, 0.46], [0, -0.33, 0], [0, 0.33, 0], [0, 0.33, 0.46], [0, -0.33, 0.46]] }); page.thing('topor_v_pne', X, Y, TURN); yield; const leaves = page.thing('listya_duba', X, Y, 0, { lay: 1 }); const cap = page.thing('sneg_pen', X, Y, TURN); const rim = page.thing('sneg_topor', X, Y, TURN); yield
        const snow = keep(page, new Pokrov(app, { at: [X, Y], r: 8, deep: 0.17, drifts: [[0.55, 0.25, 0.20, 0.75, 0.5], [-0.5, -0.1, 0.10, 0.45], [2.2, 1.2, 0.12, 1.3, 0.6], [-1.6, 1.9, 0.10, 1.1, 0.6]], stem: [0.33, 0.52], seed: 3 })); yield * snow.fill()
        return { step (now) { s = now; const k = pile(s); cap.mesh.visible = k > 0.01; if (k > 0.01) cap.stand(X, Y, TURN, { size: 0.94 + 0.06 * k, tall: k, up: 0.455 }); rim.mesh.visible = k > 0.02; if (k > 0.02) rim.stand(X, Y, TURN, { up: -0.034 * (1 - smooth(0, 0.6, k)) }); snow.lie(bed(s)); if (s > 1.75) leaves.hide(); pen.far(app.camera.position) } }
      },
      events: [empty, shade('роща', (pora, q) => pora.trees.some(t => t.q.grove && Object.values(t.q.dark).flat().includes(q))), [1.24, pora => { for (const t of pora.trees) if (t.q.grove) t.live.fill(0); o.story.fell(true) }]],
      words: [
        { cues: [[0.3, 'osen']], lag: 2.0, go: [0.62, 7], say: 'Роща стояла тут ещё при дедах. За грибами в неё ходили прямо в лаптях на босу ногу.' },
        { cues: [[0.2, 'r-topory'], [3.2, 'r-derevo'], [6.7, 'metel']], lag: 1.8, stay: 6.4, go: [1.30, 10], say: 'Валить начали с первым снегом. Из крайних изб было не видно, только слышно.' },
        { leaf: true, cues: [[2.0, 'r-derevo'], [10.4, 'kapel']], lag: 6.2, stay: 4.0, go: [3.2, 15], say: 'Один топор забыли в пне и всю зиму про него спорили.' },
        { leaf: true, cues: [[4.6, 'r-pole']], lag: 11.6, stay: 5.2, go: [4, 6], say: 'К севу распахали всё, а этот пень так и не взяли. И ветер с поля гуляет теперь прямо по дворам.' }
      ], out: { sec: 6 }
    })
  },
  'склон': o => {
    // Скамейка с полным ведром. Падает лист, вода темнеет, и на доску ложится свет чужого окна: рядом уже живут. Зимой в ведре лёд, а весной земля трескается, и скамейка кренится, вода в ведре стоит косо
    const { app, page } = o; const { land } = app; const [X, Y] = [-52.7, 22.7]; let lit = null; let s = 0; const e = 0.8; const gx = land.height(X + e, -Y) - land.height(X - e, -Y); const gy = land.height(X, -(Y + e)) - land.height(X, -(Y - e)); const DEG = Math.atan2(-gy, -gx) * 180 / Math.PI - 90; const a = DEG * Math.PI / 180
    const F = V(Math.cos(a), 0, -Math.sin(a)); const L = V(-Math.sin(a), 0, -Math.cos(a)); const FOOT = V(X, land.height(X, -Y), -Y); const BUCKET = 0.16; const WATER = 0.243
    return leaf(o, {
      sound: 'str-sklon', box: [0.67, 0.11, 0.28, 0.60], nook: [0.84, 0.80, 0.56, 0.52], shots: [[[-54.25, 21.70, 1.72], [-52.88, 22.63, 0.50], 38], [[-54.10, 21.80, 1.60], [-52.88, 22.60, 0.52], 38], [[-57.4, 18.2, 1.8], [-43.4, 36, 3.5], 40]], k: s => glide(s / 3.6), near: 4, keen: { late: 0.62, dark: 1.06, night: 90, gap: 70 },
      fires: [() => ({ at: [-51.4, 25.6, land.height(-51.4, -25.6) + 1.35], power: 9 * smooth(0.90, 0.97, s) * (1 - smooth(1.70, 1.90, s)), flame: 0, halo: 0, glow: 0, calm: 0.03, color: [1, 0.56, 0.20] })],
      * build () {
        const names = ['lavka', 'vedro_na_lavke', 'sneg_lavka', 'sneg_vedro', 'sneg_obod', 'sosulki', 'list_v_vode', 'shchel']; const all = []; for (const n of names) { all.push(page.thing(n, X, Y, DEG, n === 'lavka' ? { shade: [[-0.68, -0.16, 0.45], [0.68, -0.16, 0.45], [0.68, 0.16, 0.45], [-0.68, 0.16, 0.45], [BUCKET - 0.17, 0, 0.45], [BUCKET + 0.17, 0, 0.45], [BUCKET + 0.17, 0, 0.75], [BUCKET - 0.17, 0, 0.75]] } : {})); yield } const [bench, tub, on, inn, rim, ice, one, crack] = all
        const water = keep(page, new Voda(app, 0.150)); const snow = keep(page, new Pokrov(app, { at: [X, Y], r: 8, deep: 0.18, drifts: [[0.2, 0.9, 0.16, 1.4, 0.7], [-1.9, 0.6, 0.10, 1.2, 0.7], [1.6, -1.5, 0.24, 1.9, 1.3]], seed: 8 })); yield * snow.fill(); let landed = false; const l = V(0, 0, 0); const u = V(0, 0, 0); const at = (x, z) => FOOT.clone().addScaledVector(F, x).addScaledVector(u, z); const up = land.height(X + L.x * -0.62, -(Y) + L.z * -0.62)
        const slope = V((land.height(X - 1, -Y) - land.height(X + 1, -Y)) / 2, 1, (land.height(X, -Y - 1) - land.height(X, -Y + 1)) / 2).normalize(); const cf = F.clone().addScaledVector(slope, -F.dot(slope)).normalize(); const cl = V(0, 0, 0).crossVectors(slope, cf)
        return { step (now, dt, t) {
          s = now; const sink = smooth(3.02, 3.44, s); const tip = 0.125 * sink * (1 + 0.10 * Math.sin(sink * 9) * (1 - sink)); l.copy(L).multiplyScalar(Math.cos(tip)).addScaledVector(UP, -Math.sin(tip)); u.copy(UP).multiplyScalar(Math.cos(tip)).addScaledVector(L, Math.sin(tip)); FOOT.y = land.height(X, -Y) - 0.045 * sink
          bench.pose(at(0, 0), F, l, u); const b = at(BUCKET, 0.461); tub.pose(b, F, l, u); const w = b.clone().addScaledVector(u, WATER); water.put(w); const k = pile(s); const show = (q, k, p, size = 1) => { q.mesh.visible = k > 0.01; if (k > 0.01) q.pose(p, F, l, u, size, k) }
          show(on, k, at(0, 0.459)); show(inn, pile(s, 1.10, 1.72, 2.45, 3.05), w, 0.97); show(rim, pile(s, 1.04, 1.4, 2.4, 2.9), at(BUCKET, 0.461 + 0.287)); show(ice, smooth(2.30, 2.72, s) * (1 - smooth(3.02, 3.36, s)), at(0, 0.408)); water.u.uIce.value = smooth(0.97, 1.16, s) * (1 - smooth(2.86, 3.22, s)); snow.lie(bed(s))
          // один лист слетает в ведро, по воде идут круги
          const f = clamp((t - 0.8) / 3.0); if (f >= 1 && !landed) { landed = true; water.drop(0.28, -0.22) } one.mesh.visible = s < 1.35; const d = 1 - f; const turn = 2.2 + d * 5 + (landed ? 0.05 * (t - 3.8) : 0); const roll = d * Math.sin(d * 13) * 0.9; const q = w.clone().add(V(0.042 + d * (0.55 + 0.30 * Math.sin(d * 11)), 0.003 + d * 1.25, -0.033 - d * 0.35)); const lf = V(Math.cos(turn), roll * 0.6, Math.sin(turn)).normalize(); const lu = V(roll, 1, roll * 0.4).normalize(); lu.addScaledVector(lf, -lu.dot(lf)).normalize(); one.pose(q, lf, V(0, 0, 0).crossVectors(lu, lf), lu)
          const c = smooth(2.86, 3.36, s); crack.mesh.visible = c > 0.01; if (c > 0.01) crack.pose(V(X, up, -Y).addScaledVector(L, -0.62), cf.clone().multiplyScalar(0.35 + 0.65 * c), cl.clone().multiplyScalar(0.05 + 0.95 * c), slope)
        } }
      },
      events: [empty, [0.93, (pora, ogni) => { lit = ['с2', 'с1', 'с3'].map((id, i) => ({ h: ogni.add(pora.stand(id)), t: -0.4 - i * 1.8 })) }], shade('склон'), [2.2, () => { land.trample(X - L.x * 0.62, Y + L.z * 0.62, 2.0, 0.10, a, 0); land.crops.needsUpdate = true }]],
      light (pora, lamp, p) { for (const q of lit || []) { q.t += p.dt; lamp(q.h, q.t > 0 && pora.s < 1.62 ? 1 : 0) } puff(pora.yards.get('с1'), smooth(1.55, 1.95, pora.s)); puff(pora.yards.get('с3'), smooth(1.6, 2.0, pora.s)) },
      words: [
        { cues: [[0.3, 'osen']], lag: 2.0, go: [0.6, 7.5], say: 'Место на склоне никто не хотел: боком стоит. Отдали тем, кому не хватило.' },
        { cues: [[-0.8, 's-sruby'], [4.6, 's-dveri']], lag: 1.6, stay: 4.2, go: [1.26, 9], say: 'Строились до темноты. В деревне считали по огням, кто уже перебрался.' },
        { leaf: true, cues: [[-1.0, 'metel']], lag: 7.4, stay: 3.6, go: [2.5, 9.5], say: 'В первую зиму сани от крыльца уезжали в овраг сами, без лошади.' },
        { leaf: true, cues: [[0.2, 'kapel'], [3.0, z => z.bed?.(0, 1.5)], [4.2, 's-osyp']], lag: 5.6, stay: 3.6, go: [3.6, 7], say: 'Весной под крайней избой треснула земля. Заложили хворостом и забыли.' },
        { leaf: true, lag: 9.6, stay: 4.6, go: [4, 2.5], say: 'Зато вода рядом и своя крыша. Трещину каждый год закладывают заново.' }
      ], out: { sec: 6 }
    })
  },
  'дорога': o => {
    // Верстовой столб у большой дороги, за ним пустое поле. В метель там загорается одно окно, к Крещению домов с огнём уже четыре, а сами избы в темноте не видны. К утру камера опускает взгляд к подножию, там снег сходит в лужу; потом поднимает, а за дорогой улица
    const { app, page } = o; const { land } = app; const [X, Y] = [130.6, 87]; const TURN = 214; const lit = []; const YARDS = ['д4', 'д5', 'д3', 'д2', 'д6']; const AT = [1.06, 1.36, 1.42, 1.47, 1.45]; let s = 0; let sled = -1
    return leaf(o, {
      sound: 'str-doroga', box: [0.05, 0.07, 0.31, 0.60], shots: [[[129.50, 89.75, 1.42], [133.35, 86.20, 1.24], 49], [[129.59, 89.62, 1.42], [133.44, 86.07, 1.22], 49], [[129.55, 89.35, 1.45], [131.35, 87.45, 0.10], 44], [[127.3, 92.4, 1.8], [158.8, 62.6, 3.0], 40]], k: s => s < 1.5 ? glide(s / 1.5) : 1 + glide((s - 1.50) / 0.34), near: 4.5, white: [1.66, 1.82, 2.70, 2.92], lull: [[1.50, 1.55, 1.86, 1.98, 0.62]], lamps: { round: 0.75, pull: 6, least: 9 },
      sky: p => [[0, GOLD(p)], [0.34, GOLD(p)], [0.66, LATE(p)], [0.90, COAL(p)], [1.02, COAL(p)], [1.13, STORM(p, 22)], [1.24, STORM(p, 22)], [1.36, NIGHT(p)], [1.56, NIGHT(p)], [1.92, FROST(p)], [2.20, FROST(p)], [2.62, THAW(p, 160)], [2.95, THAW(p, 60)], [3.35, THAW(p, 90)], [4, SPRING86(p)]],
      fires: [() => { const u = clamp(sled); const [x, y] = [122.6 + 11 * u, 85.5 + 10.5 * u]; return { at: [x, y, land.height(x, -y) + 1.25], power: sled > 0 && sled < 1 ? 9 * Math.sin(Math.PI * u) ** 1.5 : 0, flame: 0, halo: 0, glow: 0, calm: 0.06, color: [1, 0.55, 0.18] } }],
      * build () {
        const post = page.thing('stolb', X, Y, TURN, { shade: [[-0.12, 0, 0], [0.12, 0, 0], [0.12, 0, 2.35], [-0.12, 0, 2.35], [-0.31, -0.13, 1.33], [0.31, -0.13, 1.33], [0.31, -0.13, 1.71], [-0.31, -0.13, 1.71]] }); yield; const cap = page.thing('sneg_stolb', X, Y, TURN); const side = page.thing('nalip', X, Y, TURN); yield; const a = TURN * Math.PI / 180
        const snow = keep(page, new Pokrov(app, { at: [X, Y], r: 8, deep: 0.20, drifts: [[-0.15, 0.1, 0.24, 0.8, 0.42], [1.9, -1.2, 0.14, 1.6, 0.6], [-1.4, 1.6, 0.08, 1.2, 0.6]], wind: -0.9, stem: [0.115, 2.2], seed: 5 })); yield * snow.fill(); const pools = [[[132.9, 86.2], 1.6, 0.55, 100, 3], [[134.5, 84.2], 1.4, 0.45, 96, 8], [[133.0, 89.8], 1.5, 0.5, 98, 5]].map(([at, a, b, deg, seed]) => keep(page, new Luzha(app, { at, a, b, deg, seed })))
        return { step (now, dt) {
          s = now; post.far(app.camera.position); const k = pile(s, 1.04, 1.5); cap.mesh.visible = k > 0.02; if (k > 0.02) cap.stand(X, Y, TURN, { up: -0.10 * (1 - k) }); const w = pile(s, 1.08, 1.4, 2.35, 2.75); side.mesh.visible = w > 0.02; if (w > 0.02) side.stand(X - 0.06 * (1 - w) * Math.cos(a), Y - 0.06 * (1 - w) * Math.sin(a), TURN)
          snow.lie(bed(s)); for (const q of pools) q.wet(smooth(2.70, 3.30, s) * (1 - 0.25 * smooth(3.4, 4, s))); if (sled >= 0 && sled < 1) sled += dt / 7
        } }
      },
      events: [empty, [0.97, (pora, ogni) => { YARDS.forEach((id, i) => lit.push({ id, from: AT[i], h: ogni.add(pora.stand(id)) })) }], shade('дорога', null, 60), [1.385, () => { sled = 0.001 }]],
      light (pora, lamp) { const { s } = pora; for (const q of lit) lamp(q.h, s > q.from && s < 1.80 ? 1 : 0); ['д2', 'д3', 'д5', 'д6'].forEach((id, i) => puff(pora.yards.get(id), smooth(1.66 + i * 0.07, 1.95 + i * 0.07, s))) },
      words: [
        { cues: [[0.3, 'osen']], lag: 2.0, go: [0.6, 7.5], say: 'За большой дорогой жить не собирались: поле, ветер и до воды полверсты.' },
        { cues: [[-1.0, 'metel'], [3.0, 'd-stuk']], lag: 2.0, stay: 5.4, go: [1.27, 9.5], say: 'Первый двор поставили до снега. Всю зиму с улицы смотрели, горит ли там огонь.' },
        { leaf: true, cues: [[2.0, 'd-sani']], lag: 4.6, stay: 4.4, go: [1.50, 7], say: 'К Крещению огней стало уже четыре. Ходили туда в гости, с палкой от собак.' },
        { leaf: true, cues: [[8.2, 'kapel']], lag: 9.4, stay: 3.4, go: [3.5, 9.5], say: 'Весной дорогу развезло, и две недели к ним было не перейти. Кричали через неё.' },
        { leaf: true, cues: [[4.6, 'd-petuhi']], lag: 9.6, stay: 5, go: [4, 3], say: 'Землю дали хорошую, без камня. А кто бы ни ехал по дороге, первым стучит к ним.' }
      ], out: { sec: 6 }
    })
  }
}

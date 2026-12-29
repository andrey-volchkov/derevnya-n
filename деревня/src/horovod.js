// Хоровод перед грозой: последний кадр 1898 года и всего XIX века. Просил Андрей 29 декабря 2026: единый кадр с одного места, знойный летний вечер, гулянье, а далеко на фоне надвигается туча. Музыку выбрал он же: Рахманинов, «Остров мёртвых».
// Один план на две минуты, без склеек. Камера еле плывёт над прудом. Сначала слышен только праздник, на SONG почти незаметно вступает запись, на SEAM она переходит к своему нарастанию, на TOP вершина, на OFF музыка кончилась. Гроза так и не начинается: в этой тишине и остаёмся.
// Ничего поверх экрана: темнеет оттого, что туча дошла до солнца. Кто в кругу, ничего не замечает.
//   const h = new Horovod(app, fest); await h.go()      // fest это люди и костёр (prazdnik.js). go кончается, когда кадр доигран или его пропустили
//   h.step(dt)      // каждый кадр, после камеры. После конца тоже: туча стоит, костёр горит, вдали поблёскивает
//   h.gone()        // вернуть обычный вечер: зовут, когда деревни в кадре нет
import { U, V, clamp, smooth, sunDir } from './core.js'
import { SUNSET } from './years.js'

// ---------------------------------------------------------------- время кадра, секунды. Сдвинули SONG: всё, что под музыкой, едет вместе с ней
const SONG = 20; const SEAM = SONG + 28; const TOP = SEAM + 57.1; const OFF = TOP + 8.5; const END = OFF + 7
const MELT = 2.6      // сколько тает прежняя картина
export const PIECE = 'groza-1898'; const DANCE = 'posle-1898'

// ---------------------------------------------------------------- камера: метры карты [на восток, на север, вверх], угол объектива
const FROM = { at: [22, -108, -3.6], to: [-14, -30, 4], lens: 32 }; const TO = { at: [13.4, -96.6, -3.2], to: [-13.5, -31, 3.4], lens: 26.5 }
export const VIEW = { name: 'Пруд', at: FROM.at.slice(0, 2), z: FROM.at[2], to: FROM.to.slice(0, 2), rise: 0, move: [0, 0, 0] }

// ---------------------------------------------------------------- ход света и грозы: [секунда, значение], между точками плавно
const track = list => t => { const i = list.findIndex(q => q[0] > t); if (i < 0) return list.at(-1)[1]; if (!i) return list[0][1]; const [a, b] = [list[i - 1], list[i]]; return a[1] + (b[1] - a[1]) * smooth(a[0], b[0], t) }
const DARK = track([[26, 0], [72, 0.30], [TOP - 6, 0.80], [OFF, 1]])                 // 0 золотой закат, 1 предгрозовые сумерки
const HIGH = track([[0, 0.135], [SONG, 0.155], [SEAM, 0.205], [82, 0.30], [TOP, 0.45], [END, 0.49]])      // высота тучи над горизонтом, радианы
const WIDE = track([[0, 0.26], [SEAM, 0.40], [82, 0.70], [TOP, 1.25], [END, 1.40]])      // её полуширина
const SIDE = track([[0, -0.06], [SEAM, -0.10], [TOP, -0.30], [END, -0.34]])              // где её середина: от севера вправо, радианы. Растёт из-за церкви, в сторону солнца
const GILT = track([[0, 1], [60, 0.95], [TOP - 14, 0.35], [TOP, 0.05]])               // насколько верх тучи ещё освещён закатом
const RAIN = track([[SEAM, 0], [90, 0.8], [TOP, 1]]); const FIRE = track([[0, 0.34], [50, 0.52], [TOP, 1]])
const WIND = track([[TOP - 16, 0], [TOP - 2, 1], [OFF, 0.55], [END, 0.4]])
const PACE = track([[0, 1.12], [SONG, 1.05], [SEAM, 0.92], [TOP, 0.80]])
// звук праздника: сначала он один, потом музыка его закрывает, на вершине танец видно, а не слышно
const VOICE = track([[0, 0], [2.5, 1], [SONG + 6, 1], [SEAM + 6, 0.55], [TOP - 14, 0.10], [TOP - 4, 0], [OFF, 0], [OFF + 5, 0.20]])
const CRICKETS = track([[0, 1], [SEAM, 0.7], [TOP - 10, 0.15], [TOP, 0], [END, 0.05]]); const REST = track([[SONG, 1], [SEAM + 10, 0.4], [TOP - 14, 0]]); const BREATH = track([[TOP - 18, 0.8], [TOP - 2, 2.1], [END, 1.5]])
// зарницы в самой туче: [секунда, от середины тучи вбок, сила, через сколько дойдёт гром, насколько он громкий; ноль: не слышно]. Первый гром ложится ровно на шов музыки
const BOLTS = [[SEAM - 5.2, 0.05, 0.40, 5.2, 0.5], [SEAM + 13, -0.10, 0.45, 0, 0], [SEAM + 25, 0.12, 0.60, 4.6, 0.6], [TOP - 22, -0.16, 0.65, 0, 0], [TOP - 13, 0.06, 0.8, 4.2, 0.8], [TOP - 5.5, -0.22, 0.9, 0, 0], [TOP - 0.2, -0.04, 1.3, 3.4, 1], [OFF + 1.6, 0.14, 0.7, 4.4, 0.75]]
const COLD = [0.26, 0.42, 0.95]; const LATER = [15, 27]
const pulse = (t, a, up, down) => t < a ? 0 : (t < a + up ? (t - a) / up : Math.exp(-(t - a - up) / down))

// предгрозовой свет, теми же именами, что в nebo.js: сине-серый, у самого горизонта последняя щель заката
const EVE = SUNSET.eve.map((c, i) => c.map(x => x * 0.80)); EVE[1] = [1.10, 0.29, 0.07]; EVE[3] = [0.20, 0.11, 0.14]; EVE[5] = [0.10, 0.04, 0.03]
const STORM = { uSunC: [0.05, 0.035, 0.04], uSkyC: [0.125, 0.165, 0.33], uLowC: [0.055, 0.065, 0.12], uHazeA: [0.050, 0.070, 0.135], uHazeB: [0.13, 0.095, 0.115], uMist: [-3.4, 2.2, 0.006], uHaze: [70, 520, 0.80], uLamp: 0.6, uFall: 0, uShade: 0.8, sky: EVE }
const back = V(0, 0, 0); const LINE = 'На Успенье гуляла вся деревня'

export class Horovod {
  constructor (app, fest) { this.app = app; this.fest = fest; this.on = false; this.live = false; this.t = 0; this.age = 0; this.bolts = []; this.bolt = null }
  /** занят ли экран: пока идёт кадр, кнопок нет, только «Пропустить» (app.playing) */
  hurry () {}

  go () {
    const { app, fest } = this; const { nebo, kadry, rig } = app; this.t = 0; this.age = 0; this.off = 0; this.on = this.live = true; this.bolts = BOLTS.slice(); this.owed = []; this.sung = false; this.next = END + LATER[0]; this.calm = U.uCalm.value
    // прежняя картина тает, под ней уже другой день: солнце ещё не село
    app.draw(); kadry.keep(MELT, 0.02); nebo.mood = STORM; EVE.forEach((c, i) => U.uSkyE.value[i].set(...c)); this.light(0); this.plain ??= rig.own; const land = app.land; VIEW.rise = FROM.to[2] - land.height(FROM.to[0], -FROM.to[1]); rig.own = { ...this.plain, prud: VIEW }; kadry.key = null; rig.jump('prud'); kadry.clear(); rig.lock = true
    fest.light(true); document.body.classList.add('film'); app.choice.say(''); this.dance(); this.step(0); return new Promise(done => { this.done = done })
  }
  /** свет сам: nebo.step его не трогает, потому что evening стоит там же */
  light (k) { const { nebo } = this.app; nebo.sky(k); nebo.light(k); nebo.evening = k }

  skip () { if (!this.on) return; const { app } = this; app.draw(); app.kadry.keep(1.6); this.t = END; this.bolts = []; this.owed = []; app.tune?.fading?.(1.5); app.tune?.now?.key === PIECE ? app.tune.out(3) : app.chant?.('out', 2); this.sung = true; this.finish() }
  finish () {
    if (!this.on) return; this.on = false; const { app } = this; const { rig, land } = app; document.body.classList.remove('film'); rig.lock = false
    // кадр остаётся на месте: та же точка, тот же угол, дальше как любой кадр года
    const [x, y, z] = TO.at; const [a, b, h] = TO.to; const near = Math.tan(app.wide * Math.PI / 360) / Math.tan(TO.lens * Math.PI / 360); const view = { name: 'Пруд', at: [x, y], z, to: [a, b], rise: h - land.height(a, -b), near, move: [-0.5, 0.05, 0.8], sec: 46 }
    rig.own = { ...this.plain, prud: view }; app.lens(app.wide); rig.put(V(x, z, -y), V(a, h, -b), view); app.kadry.key = 'prud'; app.kadry.mark?.('prud'); app.kadry.clear(); this.done?.()
  }
  /** деревня снова обычная. Небо и свет дальше ведёт тот, кто позвал */
  gone () {
    if (!this.live) return; const { app } = this; const { nebo } = app; if (this.on) { this.on = false; document.body.classList.remove('film'); app.rig.lock = false } this.live = false; app.rig.own = this.plain; this.plain = null; this.fest.light(false); app.tune?.fading?.(1); if (app.tune?.now?.key === PIECE) app.tune.out(2)
    U.uTucha.value.z = 0; U.uFlash.value.z = 0; U.uBolt.value.set(1, 1, 1, 5.5); U.uCalm.value = this.calm; nebo.mood = null; const k = nebo.ground; const s = nebo.k; nebo.wear(k > 0.5 ? nebo.plain() : nebo.bright()); SUNSET.eve.forEach((c, i) => U.uSkyE.value[i].set(...c)); nebo.ground = nebo.k = -1; nebo.light(k); nebo.sky(s)
  }

  // ---------------------------------------------------------------- каждый кадр
  step (dt) {
    if (!this.live) return; const { app, fest } = this; const { tune } = app; const was = this.t; this.age += dt
    if (this.on) {
      // запись идёт по своим часам: картинка подстраивается под неё, а не наоборот
      const n = tune?.now; const at = n?.key === PIECE && !n.trial && tune.at(n) > 0.2 ? SONG + tune.at(n) : null; this.t += dt + (at === null ? 0 : clamp((at - this.t) * dt * 1.5, -0.5 * dt, 2 * dt))
      if (was < 3.2 && this.t >= 3.2) app.choice.say(LINE); if (was < 10 && this.t >= 10) app.choice.say('')
      if (!this.sung && this.t >= SONG) { this.sung = true; this.music() } this.camera(); if (this.t >= END) { this.t = END; this.finish() }
    }
    const { t } = this; if (this.on || dt === 0 || this.last !== t) { const k = DARK(t); if (k !== app.nebo.k) this.light(k) } this.last = t
    fest.k = FIRE(t); fest.pace = PACE(t); fest.breeze.value = WIND(t) * (0.75 + 0.25 * Math.sin(this.age * 0.9) * Math.sin(this.age * 0.37 + 1)); Object.assign(fest.voice, { song: this.his && t < OFF ? 0 : VOICE(t), crickets: CRICKETS(t), rest: REST(t), wind: BREATH(t) })
    U.uCalm.value = this.calm * (1 - 0.65 * WIND(t));
    // камера ушла в небо, назад к вопросу: туча расходится, пока её не видно
    if (app.nebo.on && !this.on) { this.off += (1 - this.off) * (1 - Math.exp(-dt * 0.9)); U.uSkyE.value.forEach((c, i) => c.lerp(back.set(...SUNSET.eve[i]), 1 - Math.exp(-dt * 0.9))) }
    this.cloud(t); this.shoot(dt)
  }
  camera () {
    const { app } = this; const { camera } = app; const T = END + 1.5; const x = clamp((this.t + 1.5) / T); const k = x < 0.12 ? x * x / 0.24 / 0.88 : x > 0.88 ? 1 - (1 - x) * (1 - x) / 0.24 / 0.88 : (x - 0.06) / 0.88; const mix = (a, b) => a.map((q, i) => q + (b[i] - q) * k)
    const p = mix(FROM.at, TO.at); const a = mix(FROM.to, TO.to); const bob = 0.05 * Math.sin(this.age * 0.5) + 0.02 * Math.sin(this.age * 0.83); app.lens(FROM.lens + (TO.lens - FROM.lens) * k); camera.position.set(p[0], p[2] + bob, -p[1]); camera.up.set(0, 1, 0); camera.lookAt(a[0], a[2] + bob * 0.4, -a[1]); camera.updateMatrixWorld()
  }
  // туча: место, высота, ширина, отсвет заката; низ, дождь, её собственное время
  cloud (t) { const w = this.age + 0.25 * t; U.uTucha.value.set(SIDE(t), HIGH(t) * (1 - this.off), WIDE(t), GILT(t)); U.uTuchaB.value.set(0.060 + 0.030 * smooth(SEAM, TOP, t), RAIN(t), w, 0.075 * (1 - 0.55 * smooth(TOP - 4, END, t))); this.app.view.heaven() }
  // своя плясовая зрителя вместо нашей: двух хороводов сразу не надо
  dance () { this.his = !!this.app.chant?.('in', undefined, DANCE) }
  /** звук включили уже посреди кадра */
  heard () { if (this.on && this.t < SONG) this.dance() }
  music () { const { app } = this; const { tune } = app; if (tune?.has(PIECE) && app.zvuk?.on) app.chant('in', undefined, PIECE); else if (tune?.now?.key === DANCE) tune.out(TOP - SONG - 6) }

  // вспышки внутри тучи и дальний гром. После конца кадра изредка тоже
  shoot (dt) {
    const { app, t } = this; const f = U.uFlash.value; if (this.on) while (this.bolts.length && t >= this.bolts[0][0]) { const [, side, force, late, loud] = this.bolts.shift(); this.strike(side, force); if (loud) this.owed.push([late, loud]) }
    else if ((this.next -= dt) < END) { this.next = END + LATER[0] + (LATER[1] - LATER[0]) * Math.random(); this.strike(0.5 * (Math.random() - 0.5), 0.4 + 0.4 * Math.random()); if (Math.random() < 0.5) this.owed.push([4 + 2 * Math.random(), 0.4 + 0.3 * Math.random()]) }
    for (const q of this.owed) if ((q[0] -= dt) <= 0 && !q.done) { q.done = true; const s = app.zvuk?.list.find(z => z.id === 'grom'); if (s) { s.gain.gain.value = s.gainTo * q[1]; app.zvuk.once('grom') } } this.owed = this.owed.filter(q => !q.done)
    const b = this.bolt; if (!b) return; b.t += dt; f.set(SIDE(t) + b.side, HIGH(t) * 0.45, b.t > 1.8 ? 0 : b.k * (0.6 * pulse(b.t, 0, 0.05, 0.08) + pulse(b.t, 0.17, 0.04, 0.13) + 0.4 * pulse(b.t, 0.50, 0.05, 0.25)), 0.030); if (b.t > 1.8) this.bolt = null
  }
  strike (side, k) { this.bolt = { t: 0, side: side * WIDE(this.t), k }; U.uBolt.value.set(...COLD, 7) }
}
export { SONG, SEAM, TOP, OFF, END }

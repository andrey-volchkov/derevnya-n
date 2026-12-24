// Переход через небо: камера запрокидывается вверх, мазки неба плывут и теплеют от дня к закату, а когда она опускается, внизу уже другое время. Выбрал Андрей 24 декабря 2026.
//   const way = app.nebo.go({ to: [откуда, куда], ear: [x, y], swap: [f, f], cues: [[секунда, f]], evening: 1 })
//   await way.seen      // камера почти встала: пора показать строку
//   await way.done      // встала, дальше ею управляет зритель
// free: точку выбрали сами, стены её не сдвигают; lens: каким станет угол объектива; mood: свет вместо обычного вечера (plain)
// to: чем кончается движение, как в rig.fly, метры карты. swap: подмена деревни, по одному делу за кадр; зовём, только когда в кадре одно небо. ear: откуда слышно, пока деревни не видно. evening: каким станет свет.
// Небо зависит только от направления взгляда, поэтому, пока видно его одно, камеру можно переставить куда угодно, и стыка не будет.
import { T, U, V, clamp, smooth } from './core.js'
import { look } from './years.js'

const UP = 3; const HOLD = 1.5; const DOWN = 4.9; export const LENGTH = UP + HOLD + DOWN      // секунды: вверх, в небе, вниз
const EARLY = 1.1                                 // за сколько секунд до конца звать seen
const RAD = Math.PI / 180; const LIFT = 7; const DRIFT = 0.5      // на сколько метров камера всплывает, пока запрокидывается; на сколько уплывает небо, радианы
const HIGH = [[9, 21], [5, 21], [12, 17], [2, 19], [0, 15], [0, 10], [0, 6]]      // откуда спускаемся: метров позади последнего места и над ним. Берём первое, откуда путь свободен
// из a в b за время T, скорости на концах заданы: ни толчка, ни остановки на стыке
export const slide = (a, va, b, vb, len, t) => { const u = clamp(t / len); const u3 = u * u * u; const u4 = u3 * u; const u5 = u4 * u; return a * (1 - 10 * u3 + 15 * u4 - 6 * u5) + va * len * (u - 6 * u3 + 8 * u4 - 3 * u5) + b * (10 * u3 - 15 * u4 + 6 * u5) + vb * len * (-4 * u3 + 7 * u4 - 3 * u5) }
export const ease = u => slide(0, 0, 1, 0, 1, u); export const way = (az, el, v) => v.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)); const v = V(0, 0, 0)

/** туман внутри деревни: 0 обычный воздух, 1 земли не видно, одно небо. Поверх экрана ничего не кладём: так решил Андрей 24 декабря 2026. air: воздух года, как в years.js */
export const mist = (air, k) => U.uHaze.value.set(air.x * (1 - k), air.y * 0.0004 ** k, air.z + (1 - air.z) * Math.min(1, k * 3))

export class Nebo {
  constructor (app) {
    this.app = app; this.on = false; this.ear = null; this.renew()
  }
  /** деревня другого года: у неё свой свет */
  renew () {
    this.evening = 0; this.k = 0; this.ground = 0; U.uEve.value = 0; this.air = U.uHaze.value.clone(); this.shade = U.uShade.value; this.low = U.uLowC.value.clone(); this.mood = null; U.uMist.value.z = 0
    this.dusk = look(app.year).dusk; this.day = Object.fromEntries(Object.keys(this.dusk).filter(n => n !== 'lamp').map(n => [n, U[n].value.clone()]))
  }

  // ---------------------------------------------------------------- свет: 0 как задумано в years.js, 1 закат
  // Обычный вечер готовыми числами, теми же именами, что у U; sky: четырнадцать красок неба. Живая страница (stranica.js) приносит вместо него свой свет: ночь, рассвет в тумане
  plain () { const { air, fall = 0 } = look(this.app.year); return { uLowC: this.low.toArray(), uMist: [0, 1, 0], ...Object.fromEntries(Object.entries(this.day).map(([n, c]) => [n, c.toArray().map((x, i) => x * this.dusk[n][i])])), uHaze: this.air.toArray(), uLamp: this.dusk.lamp || 0, uFall: fall, uShade: this.shade, sky: air.eve } }
  /** обычный день этого года, тем же набором чисел */
  bright () { const { air, fall = 0 } = look(this.app.year); return { uLowC: this.low.toArray(), uMist: [0, 1, 0], ...Object.fromEntries(Object.entries(this.day).map(([n, c]) => [n, c.toArray()])), uHaze: this.air.toArray(), uLamp: 0, uFall: fall, uShade: this.shade, sky: air.day } }
  /** надеть такой свет сразу целиком */
  wear (m) { for (const n in m) { if (n === 'sky') m.sky.forEach((c, i) => U.uSkyE.value[i].set(...c)); else if (typeof m[n] === 'number') U[n].value = m[n]; else U[n].value.set(...m[n]) } this.app.view.heaven() }
  sky (k) { if (k === this.k) return; this.k = U.uEve.value = k; this.app.view.heaven() }
  /** свет на самой деревне. Тени стоят, меняется цвет */
  light (k) { if (k === this.ground) return; this.ground = k; const s = smooth(0, 1, k); if (this.mood) { const m = this.mood; for (const n in this.day) U[n].value.copy(this.day[n]).lerp(v.set(...m[n]), s); if (!this.day.uLowC) U.uLowC.value.copy(this.low).lerp(v.set(...m.uLowC), s); U.uMist.value.set(m.uMist[0], m.uMist[1], m.uMist[2] * s); mist(this.air, 0); U.uHaze.value.lerp(v.set(...m.uHaze), s); const { fall = 0 } = look(this.app.year); U.uFall.value = fall + (m.uFall - fall) * s; U.uLamp.value = m.uLamp * s; U.uShade.value = this.shade + (m.uShade - this.shade) * s; return } for (const n in this.day) { const [r, g, b] = this.dusk[n]; U[n].value.copy(this.day[n]).multiply(v.set(1 + (r - 1) * s, 1 + (g - 1) * s, 1 + (b - 1) * s)) } U.uLamp.value = (this.dusk.lamp || 0) * s }

  // ---------------------------------------------------------------- движение
  go (o) {
    const { app } = this; const { rig, camera } = app; const d = camera.getWorldDirection(V(0, 0, 0)); rig.glide = null; const [[x, y, z], [a, b, c]] = o.to; const end = V(x, z, -y); const at = V(a, c, -b); if (!o.free) rig.solve(end); if (o.mood) { this.mood = o.mood; o.mood.sky.forEach((c, i) => U.uSkyE.value[i].set(...c)) } this.lens0 = app.angle; const e = at.clone().sub(end).normalize()
    const half = camera.fov * RAD / 2; const az0 = Math.atan2(d.x, -d.z); const az1 = Math.atan2(e.x, -e.z)
    Object.assign(this, { on: true, o, t: 0, rate: o.pace || 1, end, at, from: camera.position.clone(), el0: Math.asin(d.y), el1: Math.asin(e.y), az0, turn: Math.atan2(Math.sin(az1 - az0), Math.cos(az1 - az0)), top: clamp(half + 31 * RAD, 51 * RAD, 70 * RAD), k0: this.k, g0: this.ground, ran: U.uDrift.value, jobs: (o.swap || []).slice(), cues: (o.cues || []).slice(), swapped: false, above: null })
    this.back = [d.clone().multiplyScalar(30).add(this.from), this.from.clone()]; this.ear = o.ear ? [camera.position.x, -camera.position.z, 30, 0] : null; app.view.nebo(true); document.body.classList.add('up')
    this.length = app.calm ? 1.6 : LENGTH; const seen = new Promise(done => { this.seen = done }); return { seen, done: new Promise(done => { this.done = done }) }
  }

  // откуда спускаться: позади и выше последнего места, чтобы на пути не было ни крон, ни крыш
  descent () {
    const { rig } = this.app; const { end } = this; const e = way(this.az0 + this.turn, 0, V(0, 0, 0)); const p = V(0, 0, 0); const clear = o => { for (let s = 0; s < 1; s += 0.04) { p.copy(end).addScaledVector(o, 1 - s); if (rig.sdf(p.x, p.y, p.z) < 0.1 || p.y < rig.floor(p.x, p.z) - 0.05) return false } return true }
    for (const [back, up] of HIGH) { const o = e.clone().multiplyScalar(-back).setY(up); if (clear(o)) return o } return V(0, 0, 0)
  }

  move (dt) {
    const { app, t: was } = this; const { rig, camera } = app; const L = this.length; this.t = Math.min(this.t + dt * this.rate, L); const t = this.t; const { o } = this
    while (this.cues.length && this.cues[0][0] <= t) this.cues.shift()[1]()
    if (app.calm) return this.fade(t, L)
    const mid = UP + HOLD * 0.35; const el = t < UP ? slide(this.el0, 0, this.top, 0.03, UP, t) : t < UP + HOLD ? slide(this.top, 0.03, this.top, -0.05, HOLD, t - UP) : slide(this.top, -0.05, this.el1, 0, DOWN - 0.35, t - UP - HOLD)
    const az = this.az0 + this.turn * ease((t - 0.2) / (L - 0.6))
    // подмена: деревни в кадре нет, по одному делу за кадр
    if (t > mid && !this.above) this.above = this.descent(); else if (t > mid && this.jobs.length) this.jobs.shift()(); if (t > mid && !this.jobs.length && !this.swapped) this.swapped = true
    if (!this.above) camera.position.copy(this.from).setY(this.from.y + LIFT * ease(t / UP)); else camera.position.copy(this.end).addScaledVector(this.above, 1 - ease(((t - UP - HOLD * 0.7) / (DOWN + HOLD * 0.3)) ** 0.92 || 0))
    if (o.lens) app.lens(this.lens0 + (o.lens - this.lens0) * smooth(UP, L - 1, t))
    rig.pos.copy(camera.position); camera.up.set(0, 1, 0); camera.lookAt(way(az, el, v).add(camera.position)); camera.updateMatrixWorld()
    // свет внизу меняется вместе с небом: им же освещён снег, который летит у самых глаз. Раньше свет менялся разом, и хлопья чернели на ещё светлом небе
    const eve = o.evening ?? 1; const dusk = smooth(0.9, UP + HOLD + DOWN * 0.36, t); this.sky(this.k0 + (eve - this.k0) * dusk); this.light(this.g0 + (eve - this.g0) * dusk); U.uDrift.value = this.ran + DRIFT * ease((t - 0.3) / (L - 0.3))
    // слушаем над самым местом: чем выше взгляд, тем дальше и глуше. К концу слышно оттуда, где камера
    if (this.ear) { const near = smooth(0, 1, t); const home = smooth(L - 2.6, L - 0.4, t); const p = camera.position; const h = 12 + 24 * smooth(0.6, UP, t) * (1 - smooth(UP + HOLD * 0.6, UP + HOLD + DOWN * 0.45, t)); const mix = (a, b, c) => { const q = a + (b - a) * near; return q + (c - q) * home }; this.ear = [mix(this.from.x, o.ear[0], p.x), mix(-this.from.z, o.ear[1], -p.z), mix(30, h, p.y - app.land.height(p.x, p.z)), az / RAD] }
    if (was < L - EARLY && t >= L - EARLY) this.seen(); if (t >= L) this.finish()
  }

  // у кого в системе выключены движения: камера никуда не едет, деревня уходит в туман и выходит из него
  fade (t, L) { const { app } = this; mist(this.air, 1 - Math.abs(t / L * 2 - 1)); if (t > L / 2 && !this.swapped) { this.swapped = true; for (const f of this.jobs) f(); this.jobs = []; this.light(this.o.evening ?? 1); this.sky(this.o.evening ?? 1); app.rig.put(this.end, this.at); this.seen() } if (t >= L) this.finish() }

  finish () { const { app } = this; this.on = false; this.ear = null; this.evening = this.o.evening ?? 1; if (!this.mood) mist(this.air, 0); app.view.nebo(false); document.body.classList.remove('up'); app.rig.put(this.end, this.at); this.done() }
  /** зритель торопит: досматриваем быстрее */
  hurry (k = 1.8) { if (this.on) this.rate = Math.max(this.rate, k) }
  /** зритель вышел: камера сама доезжает до ближайшего своего места */
  stop () { if (!this.on) return; const { app } = this; const { rig, camera } = app; this.on = false; if (this.above && !this.swapped) { for (const f of this.jobs) f(); this.jobs = []; this.swapped = true; this.light(this.o.evening ?? 1) } this.ear = null; mist(this.air, 0); app.view.nebo(false); document.body.classList.remove('up'); this.evening = this.swapped ? this.o.evening ?? 1 : this.k0 > 0.5 ? 1 : 0; const d = camera.getWorldDirection(V(0, 0, 0)); rig.pos.copy(camera.position); rig.put(rig.pos.clone(), d.multiplyScalar(30).add(rig.pos)); const [p, t] = this.above ? [this.end, this.at] : [this.back[1], this.back[0]]; rig.ride(p.clone(), t.clone(), app.calm, null, 3) }

  /** каждый кадр: вне перехода свет сам доходит до evening, к вечеру медленно, обратно быстрее */
  step (dt) { if (this.on) return; for (const [k, f] of [[this.k, 'sky'], [this.ground, 'light']]) if (k !== this.evening) this[f](clamp(this.evening, k - dt / 2.5, k + dt / 6)) }
}

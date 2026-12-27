// Проба перехода 1861 → 1873, четырнадцать секунд, отдельной ссылкой: ?god=1861&proba=poezd. Сам 1873 год и его переход (chugunka.js) она не трогает.
// Вечер, мы стоим у насыпи, за полем деревня. Гудок, земля дрожит, мимо идёт поезд. Деревня видна в просветах между вагонами, и с каждым просветом там светлее. Прошёл последний вагон: утро 1873 года.
// Прежний год сменяется новым, пока весь кадр закрыт тремя глухими вагонами, поэтому рисуется всегда одна деревня.
import { U, V, clamp, dressed, garb, smooth, sunDir, twin, wear } from './core.js'
import { coat, paint, Sign } from './kraska.js'
import { BLIND, LONG, Train } from './poezd.js'
import { look } from './years.js'
import { Zvuk } from '../../звук/zvuk.js'

const RAD = Math.PI / 180; const NEXT = 1873
// Место: где стоим (карта, метры), куда смотрим от севера по часовой, насколько вверх, угол объектива. TURN: насколько рельсы повёрнуты к взгляду, OFF: сколько до середины пути, RISE: рельсы над землёй, EYE: глаза над рельсами
const SPOT = [186, -130]; const AZ = 310.5; const PITCH = 3.2; const LENS = 40; const TURN = 13; const OFF = 7.1; const RISE = 1.15; const EYE = 1.55
// Секунды: гудок; буфер паровоза прямо перед нами; год в небе; конец
const BLOW = 1.4; const HERE = 3.4; const PACE = 15; const SIGN = 10.4; export const END = 14
const SWAP = HERE + BLIND / PACE; const GONE = HERE + LONG / PACE

// поздний вечер: солнце село за деревней, в окнах огни
const EVE = {
  uSunC: [0.30, 0.13, 0.10], uSkyC: [0.150, 0.170, 0.42], uLowC: [0.075, 0.062, 0.085], uHazeA: [0.135, 0.110, 0.215], uHazeB: [0.74, 0.26, 0.15], uHaze: [60, 520, 0.90],
  sky: [[0.221, 0.115, 0.172], [0.943, 0.295, 0.107], [0.061, 0.07, 0.164], [0.344, 0.139, 0.148], [0.011, 0.022, 0.074], [0.656, 0.246, 0.098], [0.041, 0.041, 0.102], [0.164, 0.107, 0.18], [0.697, 0.23, 0.123], [0.107, 0.082, 0.156], [0.426, 0.164, 0.139], [0.03, 0.031, 0.082], [0.139, 0.09, 0.156], [0.508, 0.189, 0.123]]
}
// раннее утро: низкий розовый свет, холодная синева сверху
const MORN = {
  uSunC: [3.55, 2.30, 1.22], uSkyC: [0.42, 0.50, 0.92], uLowC: [0.31, 0.25, 0.20], uHazeA: [0.66, 0.60, 0.74], uHazeB: [1.42, 0.98, 0.66], uHaze: [90, 800, 0.88],
  sky: [[0.98, 0.76, 0.66], [1.55, 1.02, 0.56], [0.40, 0.58, 0.76], [0.92, 0.80, 0.68], [0.12, 0.31, 0.56], [1, 0.66, 0.34], [0.46, 0.42, 0.62], [1.32, 1.00, 0.86], [1.60, 1.12, 0.70], [1.02, 0.84, 0.78], [1.16, 0.88, 0.72], [0.48, 0.54, 0.76], [1.30, 1.04, 0.92], [1.42, 1.08, 0.86]]
}
const NAMES = Object.keys(EVE).filter(n => n !== 'sky')
// чем светлеет сам поезд и насыпь: от вечера к утру, краски экрана
const TINT = { uLit: [[0.62, 0.50, 0.62], [1.25, 1.05, 0.92]], uRim: [[0.62, 0.36, 0.34], [0.98, 0.86, 0.76]], uBed: [[0.155, 0.125, 0.155], [0.50, 0.43, 0.36]], uSmoke: [[0.23, 0.18, 0.24], [0.74, 0.68, 0.70]], uSteam: [[0.46, 0.36, 0.42], [0.93, 0.88, 0.85]], uWeedC: [[0.34, 0.27, 0.36], [0.92, 0.84, 0.70]] }
const v = V(0, 0, 0); const aim = V(0, 0, 0)

export class Proba {
  constructor (app) {
    this.app = app; this.t = 0; this.age = 0; this.play = false; this.face = look(NEXT); const { land, rig } = app; const at = (az, el = 0) => sunDir(az, el)
    const ground = land.height(SPOT[0], -SPOT[1]); this.eye = V(SPOT[0], ground + RISE + EYE, -SPOT[1]); this.dir = at(AZ, PITCH); this.over = at(AZ + TURN); this.along = at(AZ + TURN + 90); rig.glide = null; document.body.classList.add('up', 'leap', 'proba')
    this.train = new Train(); const { u } = this.train; u.uAlong.value.copy(this.along); u.uOver.value.copy(this.over); u.uO.value.copy(this.eye).addScaledVector(this.over, OFF).setY(ground + RISE); u.uPace.value = PACE; u.uWeed.value.set(-OFF + 1.75, 0.26)
    app.lens(LENS); this.look(0); app.both = this; app.leap.on = true; app.leap.run = this
  }
  /** второй год собирается сразу, пока висит заставка: в самой пробе ждать нечего */
  async build () {
    const { app } = this; this.old = { view: app.view, garb: garb(), folk: app.folk, teams: app.teams }; wear(twin(this.old.garb)); this.old.garb = twin(this.old.garb); await app.load(NEXT); let done = false; const work = app.turn(NEXT, () => true, true).finally(() => { done = true }); while (!done) { app.breathe(); await new Promise(f => setTimeout(f, 0)) } await work
    this.now = { view: app.view, garb: twin(garb()) }; for (const n of ['uSail', 'uDrift']) this.now.garb[n] = this.old.garb[n]; for (const y of [this.old, this.now]) { y.view.size(app.renderer.domElement.width, app.renderer.domElement.height) }
    this.sign = new Sign(app, NEXT, this.face.line, this.face.cream); this.sign.u.uLit.value = 0; const h = this.sign.mesh.geometry.attributes.position; const F = V(0, 0, 0).copy(this.dir).setY(0).normalize(); const all = 2000 * Math.tan(app.camera.fov * RAD / 2); for (let i = 0; i < 4; i++) h.setXYZ(i, h.getX(i) - F.z * all * SKY[0], h.getY(i) + all * SKY[1], h.getZ(i) + F.x * all * SKY[0]); h.needsUpdate = true
    this.air(SWAP + 0.1); this.draw(); this.air(0); this.draw()      // оба года и поезд рисуем по разу под заставкой: первая встреча видеокарты с ними не должна прийтись на самый поезд
  }
  size (w, h) { this.w = w; this.h = h; this.train.size(w, h); this.old?.view.size(w, h) }
  hurry () {}
  go () { this.t = 0; this.last = performance.now(); this.play = true; this.cues = [[0, 'poezd-mimo']]; this.sign.u.uLit.value = 0; this.sign.u.uGo.value = 0 }

  move (dt) {
    dt = Math.min(dt, 0.05); this.age += dt; if (this.play) { const now = performance.now(); this.t = Math.min(END, this.t + Math.min((now - this.last) / 1000, 0.5)); this.last = now /* по настоящим часам: запись поезда идёт одним куском, картинка не должна от неё отстать */; while (this.cues.length && this.t >= this.cues[0][0]) this.app.zvuk?.once(this.cues.shift()[1]); if (this.t >= END) { this.play = false; this.ended?.() } }
    const { t } = this; this.look(t); this.air(t); const { u } = this.sign; u.uLit.value = smooth(SIGN, SIGN + 1.5, t); u.uGo.value = 0.3 * (1 - smooth(SIGN, SIGN + 1.8, t)); return true
  }
  /** камера на месте, но от поезда её трясёт: сначала чуть, под паровозом сильнее всего */
  look (t) {
    const { camera } = this.app; const a = this.age; const k = 0.10 * smooth(BLOW + 0.6, HERE - 0.4, t) + 0.9 * smooth(HERE - 0.8, HERE + 0.1, t) * (1 - 0.55 * smooth(HERE + 0.9, HERE + 1.8, t)) * (1 - smooth(GONE - 0.5, GONE + 0.9, t)); const j = (f, s) => Math.sin(a * f + s) * 0.6 + Math.sin(a * f * 1.71 + s * 2.3) * 0.4
    camera.position.copy(this.eye).add(v.set(0.012 * j(61, 1) * k + 0.02 * Math.sin(a * 0.5), 0.020 * j(73, 2) * k + 0.012 * Math.sin(a * 0.7), 0.012 * j(67, 4) * k)); aim.copy(this.dir); aim.x += 0.0016 * j(57, 3) * k; aim.y += 0.0026 * j(69, 5) * k; camera.up.set(0, 1, 0); camera.lookAt(aim.add(camera.position)); camera.updateMatrixWorld(); this.app.rig.pos.copy(camera.position)
  }
  /** насколько рассвело: с первым просветом чуть, к последнему вагону почти совсем */
  dawn (t) { return 0.82 * clamp((t - HERE - 0.9) / (GONE - HERE - 0.9)) ** 0.9 + 0.18 * smooth(GONE - 0.4, GONE + 2.6, t) }
  air (t) {
    if (!this.now) return; const k = this.k = this.dawn(t); const year = this.year = t < SWAP ? this.old : this.now
    dressed(year.garb, () => { for (const n of NAMES) U[n].value.set(...EVE[n]).lerp(v.set(...MORN[n]), k); for (const s of [U.uSkyD, U.uSkyE]) s.value.forEach((q, i) => q.set(...EVE.sky[i]).lerp(v.set(...MORN.sky[i]), k)); U.uDawn.value.copy(sunDir(AZ + 8 - 66 * smooth(0.15, 0.9, k), 3 + 12 * k)); U.uLamp.value = 1 - smooth(0.25, 0.7, k); U.uFall.value = 0; U.uMist.value.set(this.eye.y - RISE - EYE - 1, 3.2, 0.0009 * smooth(0.2, 0.8, k), 0); if (this.k0 !== k || this.y0 !== year) year.view.heaven(); this.k0 = k; this.y0 = year })
    const { u } = this.train; for (const [n, [a, b]] of Object.entries(TINT)) u[n].value.set(...a).lerp(v.set(...b), k); u.uFront.value = (t - HERE) * PACE; u.uDust.value = 0.19; u.uWind.value = 0.25 * smooth(HERE - 1, HERE - 0.1, t) + 0.75 * smooth(HERE - 0.15, HERE + 0.25, t) * (1 - smooth(GONE - 0.1, GONE + 1.4, t)); u.uGlow.value.set(6.8, 0.55 * (0.8 + 0.2 * Math.sin(this.age * 23)) * (1 - 0.5 * k), 1 - 0.6 * k, 0)
  }
  draw () { const { app, year } = this; const { camera, renderer } = app; if (!year) return app.view.draw(); if (!this.w) this.size(renderer.domElement.width, renderer.domElement.height); dressed(year.garb, () => { year.view.oil(this.train.run(renderer, camera, year.view.shoot())) }) }
}
const SKY = [0, 0.19]

/** страница пробы: одно слово посреди неба, после показа то же слово, чтобы посмотреть ещё раз */
export function stage (app) {
  let sound = null      // у пробы свой список звуков, в нём одна запись (звук/poezd.json)
  const b = document.createElement('button'); b.type = 'button'; b.id = 'probaGo'; coat(b, 'Смотреть'); document.body.append(b); const p = app.proba
  // слово закрашивается, пока грузится звук
  b.onclick = async () => { b.disabled = true; if (!sound) { sound = app.zvuk = new Zvuk('zvuk/'); await sound.start('poezd', f => paint(b, f)).catch(e => { console.warn('Звука поезда нет:', e.message); app.zvuk = null }) } paint(b, null); b.disabled = false; b.hidden = true; p.go() }; p.ended = () => { coat(b, 'Ещё раз'); b.classList.add('again'); b.hidden = false }
}

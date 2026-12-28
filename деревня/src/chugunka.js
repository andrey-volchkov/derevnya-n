// Чугунка: из мая 1861 года в апрель 1873-го. Мимо нас проходит поезд, и пока он идёт, вечер становится утром через двенадцать лет.
// Солнце садится. Бричка уходит по большой дороге, рояль бьёт, как далёкий колокол, а мы отъезжаем от деревни через низину и садимся в траву. Снизу в кадр входят рельсы. На последний удар рояля гудок, земля дрожит, вступает оркестр, и в семи метрах от нас
// идёт поезд. Деревня видна в просветах между вагонами, и с каждым просветом там светлее. Музыка идёт поверх поезда дальше, под год в небе. Последний вагон прошёл: утро, в небе год. Отсюда же начинается фильм года (filmy.js): камера поднимается над рельсами и летит к деревне.
// Прежний год сменяется новым, пока весь кадр закрыт тремя глухими вагонами, поэтому рисуется всегда одна деревня. Поезд и насыпь рисует poezd.js поверх готовой картины. В самой деревне их нет: оттуда видно один дым за полями (dym.js).
//   PAIRS['1861-1873'] = { by: 'poezd' } в perehod.js
import { T, U, V, clamp, dressed, garb, programs, smooth, sunDir, twin, wear } from './core.js'
import { Sign } from './kraska.js'
import { ease, slide, way } from './nebo.js'
import { BLIND, LONG, Nasyp, Train } from './poezd.js'
import { look } from './years.js'

const RAD = Math.PI / 180; const SONG = '1861-1873'
// Где встаём (карта, метры) и куда смотрим: на север от запада, чуть вверх. TURN: насколько рельсы повёрнуты к взгляду, OFF: сколько до середины пути, RISE: рельсы над землёй, EYE: глаза над рельсами
const SPOT = [186, -130]; const AZ = 310.5; const PITCH = 3.2; const TURN = 13; const OFF = 7.1; const RISE = 1.15; const EYE = 1.55; const LENS = 40
/** откуда смотрит камера в конце перехода и в начале фильма года */
export const NASYP = [[...SPOT, 3.18, true], [186 - 75.92, -130 + 64.84, 8.76, true]]
// Отъезд: сколько метров от насыпи до большой дороги, на сколько он выгибается влево, чтобы не задеть деревьев, и на сколько выше глаз начинается
const BACK = 98; const BEND = 9; const LIFT = 7.5
// Секунды перехода. NEAR: встали над дорогой, пора собирать новый год; RAILS: насыпь уже рисуется, хотя ещё не видна; STAND: сели в траву; CUE: пошла запись поезда, дальше всё по его часам
const NEAR = 6; const RAILS = 14; const STAND = 21.6; const CUE = 23.8
// Секунды поезда, от начала записи (звук/1873.json, poezd-mimo): гудок; паровоз прямо перед нами; год в небе; утро стало днём; конец. PACE: метров в секунду. SWAP: в кадре одни глухие вагоны, меняем год. GONE: прошёл последний
const BLOW = 1.4; const HERE = 3.4; const PACE = 15; const SIGN = 10.4; const DAY = [11.6, 16.8]; const MELT = 14.8; const END = 17.2
const SWAP = HERE + BLIND / PACE; const GONE = HERE + LONG / PACE
const CART = [96, -51]; const LEAVES = 9.4               // где бричка в эту секунду: перед камерой, едет по дороге слева направо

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
const SKY = 0.19         // год выше обычного места, в долях полукадра: под ним церковь

/** поезд и насыпь на своём месте, в утренних красках */
function rails (app) {
  const train = new Train(); const { u } = train; const over = sunDir(AZ + TURN, 0); u.uAlong.value.copy(sunDir(AZ + TURN + 90, 0)); u.uOver.value.copy(over); u.uO.value.copy(app.kino.spot(NASYP[0])).addScaledVector(over, OFF); u.uO.value.y -= EYE; u.uPace.value = PACE; u.uWeed.value.set(-OFF + 1.75, 0.26); for (const [n, [, b]] of Object.entries(TINT)) u[n].value.set(...b)
  train.ready = programs(app.renderer, [train.mesh], app.scene, app.camera).catch(() => {}); return train
}
let kept = null
/** насыпь для первого плана фильма, если перехода не было и страницу открыли сразу на этом годе. early: только собрать, пока камера ещё в небе */
export const lay = (app, early) => { if (app.both) return; kept ??= rails(app); if (!early) { app.both = new Nasyp(app, kept); kept = null } }

export class Chugunka {
  constructor (app, year) {
    const { rig, camera } = app; this.app = app; this.year = year; this.face = look(year); this.t = 0; this.s = -1; this.age = 0; this.rate = 1; this.place = null
    // прежний год с этой минуты рисуется в своём свете, новый собирается рядом
    this.old = { view: app.view, garb: garb(), teams: app.teams }; const { air } = look(app.year); this.eve = air.eve; this.sky0 = air.day.map((c, i) => c.map((x, j) => x + (air.eve[i][j] - x) * app.nebo.k)); wear(twin(this.old.garb)); this.base = twin(this.old.garb)
    this.eye = app.kino.spot(NASYP[0]); this.dir = sunDir(AZ, PITCH); this.floor = this.eye.y - RISE - EYE
    const p = this.path(1); const to = this.sight(1).multiplyScalar(60).add(p); this.turn0 = angles(camera.getWorldDirection(V(0, 0, 0))); this.turn1 = angles(this.sight(1)); this.lens0 = app.angle || LENS; rig.glide = null; rig.ride(p, to, false); this.ride = rig.glide.at; rig.glide = null; app.kino.back()
    this.train = rails(app); this.train.ready.then(() => { this.painted = true })
    app.both = this; document.body.classList.add('up', 'leap'); app.music?.(year, 'in'); app.sound?.turn(year)
  }
  hurry () { this.rate = 1.6 }

  move (dt) {
    // тяжёлый кадр не должен превращаться в рывок: до поезда камера идёт ровно, пусть и медленнее, и понемногу догоняет музыку
    dt = Math.min(dt, 0.05); this.age += dt
    if (this.s < 0) {
      const song = this.song(); const was = this.t; const t = this.t = was + dt * this.rate * (1 + clamp(((song?.at ?? was) - was) * 0.2, 0, 0.25)); if (was < NEAR && t >= NEAR) this.build()
      // первый кадр нового года тяжёлый: видеокарта получает десятки картинок и предметов. Рисуем его заранее и под прежним, пока сидим в траве, иначе он дёрнет поезд на полпути
      if (!this.primed && this.here && t >= STAND) { this.primed = true; this.app.view.draw() }
      // гудок в записи поезда обязан попасть ровно на удар рояля (mark в muzyka.js), поэтому пускаем её по часам музыки. Торопят или не готов новый год: музыка нас не ждёт
      if (t >= STAND + 0.3 && this.here && this.painted && (song && this.rate === 1 ? song.left <= BLOW + 0.06 : t >= CUE) && (this.play('poezd-mimo') || t > CUE + 4)) { this.s = 0; this.last = this.app.meter.last }
    } else {
      // запись поезда идёт одним куском, и картинка идёт по тем же настоящим часам: по времени самого кадра, а не по минуте, когда до него дошли руки, иначе шаг поезда дрожит
      const now = this.app.meter.last; const s = this.s = Math.min(END, this.s + clamp((now - this.last) / 1000, 0, 0.5)); this.last = now
      if (!this.new && s >= SWAP) this.swap(); if (this.old && s >= SIGN + 0.6) { this.old.view.gone(); this.old = null; this.app.tidy?.() }
    }
    const { t, s } = this; this.look(t, s); this.cart(t); this.air(t, s); this.write(s); if (!this.said && t >= 0.6) this.said = this.play('voz') || t > 3
    if (s < END) return true; this.finish(); return false
  }
  /** true: зазвучало или звук выключен; false: запись ещё в пути */
  play (id) { const { zvuk } = this.app; return !zvuk?.on || zvuk.once(id) }
  /** музыка перехода, если она звучит: сколько уже прошло и сколько до удара под гудок */
  song () { const { tune } = this.app; const n = tune?.now; if (n?.key !== SONG || n.ends !== Infinity) return null; const at = tune.at(); return { at, left: n.p.mark - at } }

  // ---------------------------------------------------------------- взгляд
  /** путь отъезда: k = 1 над большой дорогой, 0 у насыпи. Вниз сходим под самый конец, тогда рельсы сами входят в кадр снизу */
  path (k) { const d = BACK * k; const p = this.eye.clone().addScaledVector(v.copy(this.dir).setY(0).normalize(), d); const side = -BEND * Math.sin(Math.PI * k); p.x += -v.z * side; p.z += v.x * side; p.y += LIFT * (1 - Math.exp(-d / 17)); return p }
  sight (k) { return sunDir(AZ + 3 * k, PITCH - 8 * smooth(0.1, 0.8, k)) }
  look (t, s) {
    const { app } = this; const { camera } = app; const a = this.age; const idle = smooth(NEAR, NEAR + 2, t) * (1 - smooth(END - 2.5, END - 0.2, s))
    if (t < NEAR) { const k = t / NEAR; camera.position.copy(this.ride(k)); const e = ease(clamp(k * 1.06)); const [a0, e0] = this.turn0; const [a1, e1] = this.turn1; way(a0 + Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0)) * e, e0 + (e1 - e0) * e, aim).multiplyScalar(60).add(camera.position); app.lens(this.lens0 + (LENS - this.lens0) * ease(k)) } else { const k = 1 - slide(0, 0, 1, 0, 1, clamp((t - NEAR) / (STAND - NEAR))); camera.position.copy(this.path(k)); aim.copy(camera.position).addScaledVector(this.sight(k), 60); app.lens(LENS) }
    // от поезда нас трясёт: сначала чуть, под паровозом сильнее всего
    const k = s < 0 ? 0 : 0.10 * smooth(BLOW + 0.6, HERE - 0.4, s) + 0.9 * smooth(HERE - 0.8, HERE + 0.1, s) * (1 - 0.55 * smooth(HERE + 0.9, HERE + 1.8, s)) * (1 - smooth(GONE - 0.5, GONE + 0.9, s)); const j = (f, o) => Math.sin(a * f + o) * 0.6 + Math.sin(a * f * 1.71 + o * 2.3) * 0.4
    camera.position.add(v.set(0.012 * j(61, 1) * k + 0.02 * Math.sin(a * 0.5) * idle, 0.020 * j(73, 2) * k + 0.012 * Math.sin(a * 0.7) * idle, 0.012 * j(67, 4) * k)); aim.x += 0.096 * j(57, 3) * k; aim.y += 0.156 * j(69, 5) * k; camera.up.set(0, 1, 0); camera.lookAt(aim); camera.updateMatrixWorld(); app.rig.pos.copy(camera.position); this.rails = t >= RAILS && this.painted
  }
  /** бричка, которая ходит по дороге в 1861-м, проезжает перед нами и уходит вправо. Переставляем её, пока не видно: за кадром или точкой вдали */
  cart (t) {
    const { teams } = this.old || {}; if (this.sent || !teams || t < 3.4 || t > LEAVES + 2) return; const b = teams.teams.find(o => o.fast); if (!b) { this.sent = true; return } if (b.seen && b.d < 170) return
    this.sent = true; const { line } = teams; let best = 0; let near = 1e9; for (let i = 0; i < line.long; i += 1) { line.at(i, v); const d = Math.hypot(v.x - CART[0], -v.z - CART[1]); if (d < near) { near = d; best = i } } b.to = -1; b.from = line.long - best - b.pace * (U.uTime.value + LEAVES - t)
  }

  // ---------------------------------------------------------------- воздух
  /** насколько рассвело: с первым просветом чуть, к последнему вагону почти совсем */
  dawn (s) { return 0.82 * clamp((s - HERE - 0.9) / (GONE - HERE - 0.9)) ** 0.9 + 0.18 * smooth(GONE - 0.4, GONE + 2.6, s) }
  air (t, s) {
    const { app, base, eve } = this; const k = this.dawn(s); const tone = (n, out) => out.set(...EVE[n]).lerp(v.set(...MORN[n]), k); const sky = (i, out) => out.set(...EVE.sky[i]).lerp(v.set(...MORN.sky[i]), k); const sun = () => sunDir(AZ + 8 - 66 * smooth(0.15, 0.9, k), 3 + 12 * k)
    if (!this.new) {
      // май 1861-го: сперва его обычный закат, потом солнце садится совсем и в избах зажигают огни
      const a = smooth(0.4, 8, t); const b = smooth(7, STAND - 1, t); dressed(this.old.garb, () => {
        for (const n of NAMES) U[n].value.copy(base[n]).lerp(tone(n, w), (a * 0.4 + b * 0.6)); for (const u of [U.uSkyD, U.uSkyE]) u.value.forEach((q, i) => q.set(...this.sky0[i]).lerp(v.set(...eve[i]), a).lerp(sky(i, w), b))
        U.uDawn.value.copy(base.uDawn).lerp(sun(), smooth(0.4, STAND - 1, t)).normalize(); U.uEve.value = base.uEve * (1 - b); U.uFall.value = base.uFall * (1 - smooth(NEAR, 20, t)); U.uLamp.value = s < 0 ? Math.max(base.uLamp, smooth(12, STAND, t)) : 1 - smooth(0.25, 0.7, k); if (this.k0 !== k || t < STAND) this.old.view.heaven()
      })
    } else {
      // апрель 1873-го: утро, которое к концу становится обычным днём этого года
      const d = smooth(...DAY, s); const { day } = this; const { air } = this.face; for (const n of NAMES) U[n].value.copy(tone(n, w)).lerp(day[n], d); for (const u of [U.uSkyD, U.uSkyE]) u.value.forEach((q, i) => q.copy(sky(i, w)).lerp(v.set(...air.day[i]), d))
      U.uDawn.value.copy(sun()).lerp(U.uSun.value, d).normalize(); U.uLamp.value = (1 - smooth(0.25, 0.7, k)) * (1 - d) + day.uLamp * d; const [z, h, m] = this.face.mist || [this.floor - 1, 3.2, 0]; U.uMist.value.set(this.floor - 1 + (z + 1 - this.floor) * d, 3.2 + (h - 3.2) * d, 0.0009 * smooth(0.2, 0.8, k) * (1 - d) + m * d, 0); app.view.heaven()
    }
    this.k0 = k; const { u } = this.train; for (const [n, [a, b]] of Object.entries(TINT)) u[n].value.set(...a).lerp(v.set(...b), k); u.uFront.value = s < 0 ? -400 : (s - HERE) * PACE; u.uShut.value = clamp(this.app.meter.ms * 0.0008, 1 / 68, 1 / 22); u.uDust.value = 0.19; u.uWind.value = 0.25 * smooth(HERE - 1, HERE - 0.1, s) + 0.75 * smooth(HERE - 0.15, HERE + 0.25, s) * (1 - smooth(GONE - 0.1, GONE + 1.4, s)); u.uGlow.value.set(6.8, 0.55 * (0.8 + 0.2 * Math.sin(this.age * 23)) * (1 - 0.5 * k), 1 - 0.6 * k, 0)
  }

  // ---------------------------------------------------------------- новый год
  build () {
    const { app } = this; const fail = e => { console.error(e); location.search = '?god=' + this.year }; app.load(this.year).then(() => app.turn(this.year, () => true, true)).then(() => {
      app.kino.ready(); if (app.teams) app.teams.hush = true
      // год вешаем в небо там, где он понадобится: на минуту ставим камеру к насыпи, кадра между этим нет
      const { camera } = app; const p = camera.position.clone(); const q = camera.quaternion.clone(); camera.position.copy(this.eye); camera.lookAt(aim.copy(this.eye).add(this.dir)); this.sign = new Sign(app, this.year, this.face.line || 'Деревня N', this.face.cream); camera.position.copy(p); camera.quaternion.copy(q); camera.updateMatrixWorld()
      this.sign.u.uLit.value = 0; const h = this.sign.mesh.geometry.attributes.position; for (let i = 0; i < 4; i++) h.setY(i, h.getY(i) + 2000 * Math.tan(LENS * RAD / 2) * SKY); h.needsUpdate = true; return programs(app.renderer, [this.sign.mesh], app.scene, camera)
    }).then(() => {
      this.here = true
    }).catch(fail)
  }
  swap () { this.new = true; this.day = twin(garb()); for (const n of ['uSail', 'uDrift']) { const a = this.old.garb[n]; if (a?.copy) U[n].value.copy(a); else if (a !== undefined) U[n].value = a } }
  size (w, h) { this.w = w; this.h = h; this.train.size(w, h); if (this.old && this.old.view !== this.app.view) this.old.view.size(w, h) }
  draw () {
    const { app, old } = this; const { camera, renderer } = app; if (!this.w) this.size(renderer.domElement.width, renderer.domElement.height); const paint = view => { if (this.rails) view.oil(this.train.run(renderer, camera, view.shoot())); else view.draw() }
    if (this.new) paint(app.view); else dressed(old.garb, () => paint(old.view))
  }

  // год встаёт в утреннем небе и тает, когда камера вот-вот тронется
  write (s) { if (!this.sign) return; const { u } = this.sign; u.uLit.value = smooth(SIGN, SIGN + 1.5, s); u.uGo.value = Math.max(0.3 * (1 - smooth(SIGN, SIGN + 1.8, s)), clamp((s - MELT) / (END - 0.2 - MELT))) }
  finish () { const { app } = this; this.sign?.gone(); U.uMist.value.set(...(this.face.mist || [0, 1, 0]), 0); U.uDawn.value.copy(U.uSun.value); U.uSkyE.value.forEach((q, i) => q.set(...this.face.air.eve[i])); app.view.heaven(); app.lens(LENS); app.rig.put(...NASYP.map(p => app.kino.spot(p))); app.both = new Nasyp(app, this.train); document.body.classList.remove('up', 'leap') }
}
const angles = d => [Math.atan2(d.x, -d.z), Math.asin(d.y)]
const v = V(0, 0, 0); const w = V(0, 0, 0); const aim = V(0, 0, 0)

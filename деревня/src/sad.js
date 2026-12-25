// Журавли, метель и сад: из августа 1837 года в май 1861-го. Приём выбрал Андрей 24 декабря 2026: клин проходит над головой, взгляд поднимается следом, небо сереет и сыплет снег,
// снег густеет до белого, а из белого камера выходит вплотную к ветке в цвету. Снежинки те же самые, только стали лепестками (uPetal в strokes.js).
// Поверх экрана ничего не лежит: белое это туман внутри деревни (uMist), он закрывает и небо. Пока он стоит, прежняя деревня меняется на новую, а камера переставляется к саду.
//   PAIRS['1837-1861'] = { by: 'sad' } в perehod.js
import { T, U, V, clamp, dressed, garb, programs, smooth, twin, wear } from './core.js'
import { Sign } from './kraska.js'
import { ease, slide, way } from './nebo.js'
import { Klin, Vetka } from './vetka.js'
import { PAGE } from './village.js'
import { look } from './years.js'

const RAD = Math.PI / 180
// Секунды. NEAR: встали на улице; OVER: вожак над головой; SNOW: крыши побелели, пока в кадре одно небо; DOWN: взгляд пошёл вниз; WHITE: кругом белое, здесь ждём новый год; BUD: ветка у самых глаз; OPEN: отходим и поднимаемся над садом; STAY: встали; END: год растаял
const NEAR = 4.4; const OVER = 12.2; const SNOW = 13.3; const DOWN = 14; const WHITE = 20.2; const BUD = 23.6; const OPEN = 26.4; const STAY = 36.2; const END = 38.6
const STREET = [12.5, -13.5, 2.1]; const AZ = -9; const EL = 7; const UP = 63; const HIGH = 24      // откуда смотрим на клин: место на улице, куда, на сколько поднимаем взгляд и до чего он опускается в метели, градусы
const FLY = { from: -13, high: 25, side: 2.5, pace: 14.2, late: 52, near: 30 }       // откуда летят (градусы), на какой высоте, насколько правее нас, метров в секунду, насколько отстал последний и до скольких метров догнал
const TREE = [-71.1, -3.7]; const LOOK = 40 * RAD; const TILT = 8 * RAD               // яблоня, перед которой висит ветка, и откуда на неё смотрим
const EYE = [4.9, 2.3]; const TALL = 1.95; const FAR = 1.8; const TELE = 21          // насколько не дошли до ствола и насколько он правее, высота над землёй, до ветки; угол объектива
export const GARDEN = [[-84, -22, 13, true], [-20, 50, 8, true]]                     // последнее место: сад, за ним деревня и церковь. Отсюда же начинается фильм года (filmy.js)

// белое изнутри метели: свет ровный, туман серо-голубой, хлопья светлее него
const BLANK = { uSunC: [1.5, 1.52, 1.6], uSkyC: [1.10, 1.16, 1.28], uLowC: [0.80, 0.84, 0.92], uHazeA: [0.80, 0.90, 1.08], uHazeB: [0.90, 0.96, 1.06] }
const GREY = [[0.50, 0.55, 0.63], [0.62, 0.65, 0.70], [0.44, 0.50, 0.59], [0.54, 0.58, 0.64], [0.30, 0.36, 0.46], [0.30, 0.28, 0.26], [0.36, 0.41, 0.50], [0.56, 0.61, 0.70], [0.66, 0.70, 0.76], [0.52, 0.57, 0.65], [0.58, 0.62, 0.68], [0.33, 0.38, 0.47], [0.50, 0.55, 0.64], [0.62, 0.66, 0.73]]
const DEW = { uHazeA: [0.60, 0.56, 0.74], uHazeB: [1.02, 0.80, 0.78] }      // сад ещё в тумане: сиреневом, чтобы белое на нём было видно
const FULL = GREY.map(q => q.map((x, i) => x * 0.14 + [0.86, 0.95, 1.10][i] * 0.88))      // то же небо, когда всё забелило
const CALM = V(0.4, -1.15, 0.2); const STORM = V(6.4, -2.0, 3.0); const SOFT = V(0.35, -0.42, 0.16)      // ветер: первый снег, метель, сад; метров в секунду
const line = (list, t) => { if (t <= list[0][0]) return list[0][1]; for (let i = 1; i < list.length; i++) if (t < list[i][0]) { const [a, x] = list[i - 1]; const [b, y] = list[i]; return x + (y - x) * smooth(a, b, t) } return list[list.length - 1][1] }
// густота тумана: логарифм, потому что глаз видит разы, а не метры
const FOG = [[9, -9.2], [13, -6.2], [15.6, -3.6], [18.6, -1.75], [21.4, -1.75], [23.6, -2.45], [26.4, -3.0], [30.5, -5.6], [34.4, -9.2]]

export class Sad {
  constructor (app, year) {
    const { rig, camera, land } = app; this.app = app; this.year = year; this.face = look(year); this.t = 0; this.age = 0; this.rate = 1; this.place = null
    // прежний год с этой минуты рисуется в своём свете, новый собирается рядом
    this.old = { view: app.view, scene: app.scene, garb: garb() }; const { air } = look(app.year); this.sky0 = air.day.map((c, i) => c.map((x, j) => x + (air.eve[i][j] - x) * app.nebo.k)); this.cover0 = [...air.cover]; wear(twin(this.old.garb)); this.base = twin(this.old.garb)
    const on = ([x, y, h, flat]) => V(x, flat ? h : land.height(x, -y) + h, -y); this.on = on; const d = camera.getWorldDirection(V(0, 0, 0)); this.az0 = Math.atan2(d.x, -d.z); this.el0 = Math.asin(d.y); this.lens0 = app.angle || 40
    const p = on(STREET); this.street = p; rig.glide = null; rig.ride(p, way(AZ * RAD, EL * RAD, V(0, 0, 0)).multiplyScalar(30).add(p), false); this.ride = rig.glide.at; rig.glide = null; app.kino.back(); app.kino.clear({ p: () => p })
    this.klin = new Klin(app.scene); this.klin.show(false); programs(app.renderer, [this.klin.mesh], app.scene, camera); app.both = this; document.body.classList.add('up', 'leap'); app.music?.(year, 'in'); app.sound?.turn(year)
  }
  hurry () { this.rate = 1.6 }

  move (dt) {
    // тяжёлый кадр не должен превращаться в рывок: камера идёт ровно, пусть и медленнее
    dt = Math.min(dt, 0.05) * this.rate; const was = this.t; let t = was + dt; this.age += dt; if (was < NEAR && t >= NEAR) this.build(); if (t > WHITE && !this.here) t = Math.max(was, WHITE); if (!this.new && this.here && t >= WHITE) this.swap(); this.t = t = Math.min(t, END)
    if (this.new) this.garden(t); else this.sky(t); this.air(t); this.voice(t); const { camera, rig } = this.app; rig.pos.copy(camera.position); camera.updateMatrixWorld()
    if (t < END) return true; this.finish(); return false
  }
  see (az, el) { const { camera } = this.app; camera.up.set(0, 1, 0); camera.lookAt(way(az, el, v).add(camera.position)) }

  // ---------------------------------------------------------------- старая деревня: клин и первый снег
  sky (t) {
    const { camera } = this.app; const near = Math.min(t, NEAR); const turn = Math.atan2(Math.sin(AZ * RAD - this.az0), Math.cos(AZ * RAD - this.az0)); camera.position.copy(this.ride(near / NEAR));
    // взгляд ведут журавли; дрожит чуть-чуть, как у человека, который задрал голову
    const hand = smooth(NEAR, NEAR + 2, t); const el = t < 5.8 ? this.el0 + (EL * RAD - this.el0) * ease(clamp(t / 4.4)) : t < DOWN ? slide(EL * RAD, 0, UP * RAD, 0, 7.7, t - 5.8) : slide(UP * RAD, 0, HIGH * RAD, 0, 4.2, t - DOWN); const az = this.az0 + turn * ease(clamp(t / 4.4))
    this.see(az + 0.006 * Math.sin(this.age * 0.62) * hand, el + 0.005 * Math.sin(this.age * 0.85) * hand); this.app.lens(this.lens0 + (40 - this.lens0) * ease(clamp(t / 4.4)) - (40 - 26) * smooth(WHITE - 3.4, WHITE, t))
    // клин: вожак над нами в OVER
    const back = FLY.from * RAD; const far = FLY.pace * (OVER - t); const on = t > 2.4 && far > -90; this.klin.show(on); if (on) { const p = v2.copy(this.street); p.x += Math.sin(back) * far + Math.cos(back) * FLY.side; p.z += -Math.cos(back) * far + Math.sin(back) * FLY.side; p.y += FLY.high; this.klin.set(p, FLY.from + 180, FLY.late + (FLY.near - FLY.late) * smooth(5, 16, t)) }
  }
  /** подменить деревню и встать у сада: в кадре один белый туман, поэтому стыка не видно. Летящее не дёргается: узор хлопьев сдвигаем вместе с камерой */
  swap () {
    const { app } = this; const { camera, land } = app; this.new = true; const [x, y] = TREE; const { eye } = this; this.start = eye.clone().addScaledVector(way(LOOK, 0, v), -2.2)
    U.uJump.value.add(this.start).sub(camera.position); this.klin.gone(); this.klin = null; app.kino.back(); this.old.view.gone(); this.old = null; app.tidy?.(); app.scene.add(this.branch.mesh)
    const [end, at] = GARDEN.map(this.on); this.end = end; this.at = at; const d = at.clone().sub(end).normalize(); this.az2 = Math.atan2(d.x, -d.z); this.el2 = Math.asin(d.y); const back = way(LOOK, 0, V(0, 0, 0)).multiplyScalar(-1); this.path = new T.CubicBezierCurve3(eye.clone(), eye.clone().addScaledVector(back, 5).add(V(0, 0.6, 0)), end.clone().addScaledVector(back, -7).add(V(0, -5.5, 0)), end.clone())
  }

  // ---------------------------------------------------------------- новая: ветка, сад, деревня
  garden (t) {
    const { app } = this; const { camera } = app; const k = clamp((t - OPEN) / (STAY - OPEN)); const slow = 1 - smooth(BUD, STAY, t)
    if (t < OPEN) { camera.position.copy(this.start).lerp(this.eye, slide(0, 0.22, 1, 0, 1, clamp((t - WHITE) / (BUD - WHITE)))); camera.position.x += 0.014 * Math.sin(this.age * 0.5) * smooth(BUD - 1, BUD + 1, t); camera.position.y += 0.010 * Math.sin(this.age * 0.66) * smooth(BUD - 1, BUD + 1, t); this.last = camera.position.clone() } else this.path.getPoint(slide(0, 0, 1, 0, 1, k), camera.position).addScaledVector(v.copy(this.last).sub(this.eye), 1 - smooth(0, 0.2, k))
    const u = ease(k); const drop = (HIGH * RAD - TILT) * (1 - ease(clamp((t - WHITE) / (BUD - WHITE)))); app.lens(TELE + 5 * (1 - smooth(WHITE, BUD, t)) + (40 - TELE) * smooth(0, 0.62, k)); this.see(LOOK + (this.az2 - LOOK) * u + 0.004 * Math.sin(this.age * 0.6) * slow, drop + TILT * (1 - u) + this.el2 * u + 0.003 * Math.sin(this.age * 0.8) * slow)
    PAGE.uFocus.value.set(FAR + 0.7, FAR + 4.5, 1.3 * smooth(WHITE + 1, BUD, t) * (1 - smooth(0.02, 0.42, k)), 1); this.branch.set({ sway: 1 + 2.2 * (1 - smooth(WHITE, 25, t)), veil: 1 - smooth(WHITE + 0.5, WHITE + 3, t), deep: 4.6 * smooth(0.03, 0.24, k) }); if (k > 0.26 && this.branch.mesh.visible) this.branch.show(false); this.write(t)
  }

  // ---------------------------------------------------------------- воздух: краски, снег, лепестки, ветер
  air (t) {
    const { app } = this; const fog = Math.exp(line(FOG, t)); const white = this.new ? 1 : smooth(14.6, 18.4, t); const paint = (from, k, sky) => { for (const n in BLANK) U[n].value.copy(from[n]).lerp(v.set(...BLANK[n]), k); for (const u of [U.uSkyD, U.uSkyE]) u.value.forEach((q, i) => q.set(...sky[i]).lerp(v.set(...GREY[i]).lerp(v2.set(...FULL[i]), white), k)) }
    if (!this.new) {
      dressed(this.old.garb, () => { const k = smooth(7.6, 13.6, t); paint(this.base, k, this.sky0); U.uCover.value.set(this.cover0[0] + (0.24 - this.cover0[0]) * k, this.cover0[1] + (0.24 - this.cover0[1]) * k); U.uShade.value = this.base.uShade + (1 - this.base.uShade) * k; U.uFall.value = line([[9.6, 0], [12, 0.06], [14.5, 0.4], [18, 2.4]], t); U.uSnow.value = t > SNOW ? 1 : 0; U.uDrift.value = this.base.uDrift + 0.35 * smooth(5, 18, t) * (t / 18); if (t < 19.5) this.old.view.heaven() })
    } else {
      const k = 1 - smooth(WHITE + 0.6, 26.2, t); this.day ??= { ...twin(garb()), sky: look(this.year).air.day }; paint(this.day, k, this.day.sky); const dew = smooth(WHITE + 1, 24, t) * (1 - smooth(27, 31.5, t)); for (const n in DEW) U[n].value.lerp(v.set(...DEW[n]), dew); U.uShade.value = this.day.uShade + (1 - this.day.uShade) * k; U.uCover.value.copy(this.day.uCover).addScalar(0.1 * k); U.uPetal.value = smooth(WHITE + 0.4, 24.2, t); U.uFall.value = line([[WHITE, 2.4], [22.6, 0.8], [26, 0.34], [33, 0.12], [END, this.face.fall]], t); app.view.heaven()
    }
    U.uMist.value.set(0, 1e4, t < 8.8 || t > 34.6 ? 0 : fog); const w = (app.wind ??= V(0, 0, 0)); w.copy(CALM).lerp(STORM, smooth(13.5, 18.5, t)).lerp(SOFT, smooth(WHITE + 0.3, 24, t)); U.uGust.value.copy(w).multiplyScalar(smooth(13.5, 17, t) * (1 - smooth(WHITE + 0.6, 22.4, t)))
  }
  /** звук: крик клина, вьюга, пчёлы и птицы, три записи внахлёст (звук/README.md) */
  voice (t) { const { zvuk } = this.app; if (!zvuk) return; this.cues ??= [[3, 'zhuravli'], [9, 'metel'], [22, 'sad']]; while (this.cues.length && t >= this.cues[0][0]) zvuk.once(this.cues.shift()[1]) }

  // ---------------------------------------------------------------- новый год собирается, пока смотрим в небо
  build () { const { app } = this; const fail = e => { console.error(e); location.search = '?god=' + this.year }; app.load(this.year).then(() => app.turn(this.year, () => true, true)).then(() => { app.kino.ready(); const [x, y] = TREE; const [back, side] = EYE; const eye = this.eye = V(x - Math.sin(LOOK) * back - Math.cos(LOOK) * side, 0, -y + Math.cos(LOOK) * back - Math.sin(LOOK) * side); eye.y = app.land.height(eye.x, eye.z) + TALL; return Vetka.make(eye, LOOK, TILT, FAR, 1.3) }).then(b => { this.branch = b; return programs(app.renderer, [b.mesh], app.scene, app.camera) }).then(() => { this.here = true }).catch(fail) }
  size (w, h) { this.w = w; this.h = h; if (this.old && this.old.view !== this.app.view) this.old.view.size(w, h) }
  draw () { const { app, old } = this; if (!this.w) this.size(app.renderer.domElement.width, app.renderer.domElement.height); if (old) dressed(old.garb, () => old.view.draw()); else app.view.draw() }

  // год встаёт в чистом небе над деревней и тает
  write (t) {
    if (t > OPEN && !this.down) { this.down = true; this.app.music?.(this.year, 'down') }      // романс разворачивается, когда раскрылся сад, и отсюда стихает
    if (t < 28.6) return
    if (!this.sign) { const { camera } = this.app; const p = camera.position.clone(); const q = camera.quaternion.clone(); const f = this.app.angle; camera.position.copy(this.end); camera.lookAt(this.at); this.app.lens(40); this.sign = new Sign(this.app, this.year, this.face.line || 'Деревня N', this.face.cream); this.app.lens(f); camera.position.copy(p); camera.quaternion.copy(q)
      // выше и правее обычного: там чистое небо, а посередине год закрыли бы деревья и крыши
      const all = 2000 * Math.tan(20 * RAD); const h = this.sign.mesh.geometry.attributes.position; for (let i = 0; i < 4; i++) h.setXYZ(i, h.getX(i) + Math.cos(this.az2) * all * 0.16, h.getY(i) + all * 0.205, h.getZ(i) + Math.sin(this.az2) * all * 0.16); h.needsUpdate = true }
    const { u } = this.sign; const go = clamp((t - 35.4) / (END - 35.4)); u.uLit.value = smooth(29.2, 32.6, t); u.uGo.value = Math.max(0.3 * (1 - smooth(29.4, 33, t)), go)
  }
  finish () { const { app } = this; app.both = null; app.wind = null; U.uGust.value.set(0, 0, 0); PAGE.uFocus.value.set(0, 1, 0, 1); this.sign?.gone(); this.branch?.gone(); U.uMist.value.set(0, 1, 0); U.uPetal.value = this.face.petal || 0; U.uSkyE.value.forEach((q, i) => q.set(...this.face.air.eve[i])); app.view.heaven(); app.lens(40); app.rig.put(this.end, this.at); document.body.classList.remove('up', 'leap') }
}
const v = V(0, 0, 0); const v2 = V(0, 0, 0)

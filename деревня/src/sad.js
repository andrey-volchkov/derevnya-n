// Журавли, метель и сад: из августа 1837 года в май 1861-го. Приём выбрал Андрей 24 декабря 2026, а 25-го попросил переделать: снег превращался в лепестки, но самого перехода видно не было, его прятал белый туман.
// Теперь глаз всё время держится за одну вещь. Клин проходит над головой, взгляд идёт следом в серое небо и опускается уже на яблоневую ветку. С неё не уходим до самого сада: лист желтеет, его срывает метель,
// ветку облепляет снег, потом стихает, теплеет, и снег на ней оседает, а из-под него на тех же местах раскрываются цветы (vetka.js). За веткой из дымки проступают сад и майская деревня, и камера отходит.
// Годы меняются позади ветки, когда за ней одна метель. В сад переставляем камеру раньше, пока в кадре только небо и журавли. Поверх экрана ничего не лежит: метель это туман внутри деревни (uMist), у самых глаз его нет (uClear).
//   PAIRS['1837-1861'] = { by: 'sad' } в perehod.js
import { T, U, V, clamp, dressed, garb, programs, smooth, twin, wear } from './core.js'
import { Sign } from './kraska.js'
import { ease, slide, way } from './nebo.js'
import { Klin, Vetka } from './vetka.js'
import { PAGE } from './village.js'
import { look } from './years.js'

const RAD = Math.PI / 180
// Секунды. NEAR: встали на улице; OVER: вожак над головой; JUMP: в кадре одно небо, переставляем камеру к саду; REST: взгляд опустился на ветку; TEAR: ветер рвёт лист; SWAP: за веткой одна метель, меняем год (не готов, метёт дальше);
// THAW: снег на ветке пошёл таять; OPEN: ветка в цвету, отходим и поднимаемся над садом; STAY: встали; END: год растаял
const NEAR = 4.4; const OVER = 10.2; const JUMP = 10.9; const REST = 15.2; const TEAR = 15.6; const SWAP = 20.4; const THAW = 22.4; const OPEN = 28.4; const STAY = 37.8; const END = 40.2
const STREET = [12.5, -13.5, 2.1]; const AZ = -9; const EL = 7; const UP = 63      // откуда смотрим на клин: место на улице, куда, на сколько поднимаем взгляд, градусы
const FLY = { from: -13, high: 25, side: 2.5, pace: 14.2, late: 52, near: 30 }       // откуда летят (градусы), на какой высоте, насколько правее нас, метров в секунду, насколько отстал последний и до скольких метров догнал
const SPOT = [-84, -15]; const LOOK = 40 * RAD; const TILT = 8 * RAD      // где стоим у ветки и куда смотрим: за ней церковь и дички у оврага, а через двадцать четыре года на их месте сад. Кадр один и тот же, поэтому видно, что прошло время. Сама яблоня за краем кадра
const TALL = 1.95; const FAR = 1.8; const TELE = 21; const NEARER = 0.4      // высота глаз над землёй, до ветки метров; угол объектива; на сколько метров подходим к ветке за всю зиму
export const GARDEN = [[-84, -22, 13, true], [-20, 50, 8, true]]                     // последнее место: сад, за ним деревня и церковь. Отсюда же начинается фильм года (filmy.js)

// метель: свет ровный, туман серо-синий, темнее снега, иначе снег на ветке в нём пропадёт
const STORMY = { uSunC: [0.62, 0.65, 0.74], uSkyC: [1.24, 1.36, 1.58], uLowC: [0.62, 0.71, 0.88], uHazeA: [0.24, 0.31, 0.43], uHazeB: [0.33, 0.39, 0.50] }
const GREY = [[0.50, 0.55, 0.63], [0.62, 0.65, 0.70], [0.44, 0.50, 0.59], [0.54, 0.58, 0.64], [0.30, 0.36, 0.46], [0.30, 0.28, 0.26], [0.36, 0.41, 0.50], [0.56, 0.61, 0.70], [0.66, 0.70, 0.76], [0.52, 0.57, 0.65], [0.58, 0.62, 0.68], [0.33, 0.38, 0.47], [0.50, 0.55, 0.64], [0.62, 0.66, 0.73]]
const DEW = { uHazeA: [0.54, 0.50, 0.68], uHazeB: [0.96, 0.72, 0.68] }      // сад ещё в тумане: сиреневом, чтобы белое на нём было видно
const CAST = V(-0.62, 0.74, 0.30).normalize()      // откуда светит в метели: у двух лет солнце стоит по-разному, а ветка одна
const CALM = V(0.4, -1.15, 0.2); const STORM = V(6.4, -2.0, 3.0); const SOFT = V(0.35, -0.42, 0.16)      // ветер: первый снег, метель, сад; метров в секунду
const line = (list, t) => { if (t <= list[0][0]) return list[0][1]; for (let i = 1; i < list.length; i++) if (t < list[i][0]) { const [a, x] = list[i - 1]; const [b, y] = list[i]; return x + (y - x) * smooth(a, b, t) } return list[list.length - 1][1] }
// густота тумана: логарифм, потому что глаз видит разы, а не метры
const FOG = [[8.4, -9.2], [12.5, -5.4], [15.4, -4.4], [17.4, -2.2], [19.4, 0.4], [21.4, 0.4], [24.6, -2.0], [27.4, -3.2], [31.5, -5.4], [35.6, -9.2]]; const CLEAR = 3

export class Sad {
  constructor (app, year) {
    const { rig, camera, land } = app; this.app = app; this.year = year; this.face = look(year); this.t = 0; this.age = 0; this.rate = 1; this.place = null
    // прежний год с этой минуты рисуется в своём свете, новый собирается рядом
    this.old = { view: app.view, scene: app.scene, garb: garb() }; const { air } = look(app.year); this.sky0 = air.day.map((c, i) => c.map((x, j) => x + (air.eve[i][j] - x) * app.nebo.k)); this.cover0 = [...air.cover]; wear(twin(this.old.garb)); this.base = twin(this.old.garb)
    const on = ([x, y, h, flat]) => V(x, flat ? h : land.height(x, -y) + h, -y); this.on = on; const d = camera.getWorldDirection(V(0, 0, 0)); this.az0 = Math.atan2(d.x, -d.z); this.el0 = Math.asin(d.y); this.lens0 = app.angle || 40
    const p = on(STREET); this.street = p.clone(); rig.glide = null; rig.ride(p, way(AZ * RAD, EL * RAD, V(0, 0, 0)).multiplyScalar(30).add(p), false); this.ride = rig.glide.at; rig.glide = null; app.kino.back(); app.kino.clear({ p: () => p })
    const eye = this.eye = V(SPOT[0], land.height(SPOT[0], -SPOT[1]) + TALL, -SPOT[1])
    // ветку лепим сразу, по пучку за кадр: к минуте, когда опустится взгляд, она уже висит в прежнем году
    Vetka.make(eye, LOOK, TILT, FAR, 1.3).then(async b => { b.show(false); this.old.scene.add(b.mesh); await programs(app.renderer, [b.mesh], this.old.scene, camera); this.branch = b }).catch(e => { console.error(e); location.search = '?god=' + this.year })
    this.klin = new Klin(app.scene); this.klin.show(false); programs(app.renderer, [this.klin.mesh], app.scene, camera); app.both = this; document.body.classList.add('up', 'leap'); app.music?.(year, 'in'); app.sound?.turn(year)
  }
  hurry () { this.rate = 1.6 }

  move (dt) {
    // тяжёлый кадр не должен превращаться в рывок: камера идёт ровно, пусть и медленнее
    dt = Math.min(dt, 0.05) * this.rate; const was = this.t; let t = was + dt; this.age += dt; if (was < NEAR && t >= NEAR) this.build(); if (t > JUMP && !this.branch) t = Math.max(was, JUMP); if (t > SWAP && !this.here) t = Math.max(was, SWAP); if (!this.sited && this.branch && t >= JUMP) this.jump(); if (!this.new && this.here && t >= SWAP) this.swap(); this.t = t = Math.min(t, END)
    if (!this.sited) this.sky(t); else if (t < OPEN) this.stand(t); else this.rise(t); if (this.klin) this.cranes(t); this.air(t); if (this.branch) this.age_(t); this.write(t); this.voice(t); const { camera, rig } = this.app; rig.pos.copy(camera.position); camera.updateMatrixWorld()
    if (t < END) return true; this.finish(); return false
  }
  see (az, el) { const { camera } = this.app; camera.up.set(0, 1, 0); camera.lookAt(way(az, el, v).add(camera.position)) }

  // ---------------------------------------------------------------- взгляд
  /** улица 1837 года, взгляд ведут журавли; дрожит чуть-чуть, как у человека, который задрал голову */
  sky (t) {
    const { camera } = this.app; const near = Math.min(t, NEAR); const turn = Math.atan2(Math.sin(AZ * RAD - this.az0), Math.cos(AZ * RAD - this.az0)); camera.position.copy(this.ride(near / NEAR))
    const el = t < 5 ? this.el0 + (EL * RAD - this.el0) * ease(clamp(t / 4.4)) : slide(EL * RAD, 0, UP * RAD, 0, JUMP - 5.2, t - 5); const az = this.az0 + turn * ease(clamp(t / 4.4)); this.hand(az, el, smooth(NEAR, NEAR + 2, t)); this.app.lens(this.lens0 + (40 - this.lens0) * ease(clamp(t / 4.4)))
  }
  hand (az, el, k = 1) { this.see(az + 0.006 * Math.sin(this.age * 0.62) * k, el + 0.005 * Math.sin(this.age * 0.85) * k) }
  /** клин: вожак над нами в OVER */
  cranes (t) { const back = FLY.from * RAD; const far = FLY.pace * (OVER - t); const on = t > 1.2 && far > -90; this.klin.show(on); if (on) { const p = v2.copy(this.street); p.x += Math.sin(back) * far + Math.cos(back) * FLY.side; p.z += -Math.cos(back) * far + Math.sin(back) * FLY.side; p.y += FLY.high; this.klin.set(p, FLY.from + 180, FLY.late + (FLY.near - FLY.late) * smooth(4, 13, t)) } }
  /** переставить камеру к саду: в кадре одно небо, а оно зависит только от взгляда. Журавлей и хлопья переносим вместе с собой */
  jump () {
    const { app } = this; this.sited = true; const d = this.place_(JUMP).sub(app.camera.position); U.uJump.value.add(d); this.street.add(d); app.kino.back(); this.branch.show(true)
    const [end, at] = GARDEN.map(this.on); this.end = end; this.at = at; const f = at.clone().sub(end).normalize(); this.az2 = Math.atan2(f.x, -f.z); this.el2 = Math.asin(f.y); const { eye } = this; const back = way(LOOK, 0, V(0, 0, 0)).multiplyScalar(-1); this.path = new T.CubicBezierCurve3(eye.clone(), eye.clone().addScaledVector(back, 1.2).add(V(0, 4, 0)), end.clone().add(V(0, -4.5, 0)), end.clone())
  }
  place_ (t) { return V(0, 0, 0).copy(this.eye).addScaledVector(way(LOOK, 0, v), -NEARER * (1 - ease(clamp((t - JUMP) / (OPEN - JUMP))))) }
  /** у ветки: взгляд опускается на неё и остаётся, камера почти стоит */
  stand (t) {
    const { app } = this; const { camera } = app; const k = smooth(REST - 1, REST + 1, t); const wind = 1 + 0.8 * this.gale(t); camera.position.copy(this.place_(t)); camera.position.x += 0.014 * Math.sin(this.age * 0.5) * k; camera.position.y += 0.010 * Math.sin(this.age * 0.66) * k * wind; this.last = camera.position.clone()
    const u = slide(0, 0, 1, 0, 1, clamp((t - JUMP) / (REST - JUMP))); app.lens(40 + (TELE - 40) * u); this.hand((AZ + (LOOK / RAD - AZ) * u) * RAD, UP * RAD + (TILT - UP * RAD) * u, 1 - 0.3 * k); PAGE.uFocus.value.set(FAR + 0.7, FAR + 4.5, 1.3 * smooth(JUMP + 1.6, REST, t), 1)
  }
  /** сад раскрывается: поднимаемся над веткой, она сама уходит за нижний край */
  rise (t) {
    const { app } = this; const { camera } = app; const k = clamp((t - OPEN) / (STAY - OPEN)); const u = ease(k); const slow = 1 - u; this.path.getPoint(slide(0, 0, 1, 0, 1, k), camera.position).addScaledVector(v.copy(this.last).sub(this.eye), 1 - smooth(0, 0.2, k)); app.lens(TELE + (40 - TELE) * smooth(0, 0.62, k))
    this.hand(LOOK + (this.az2 - LOOK) * u, TILT * (1 - u) + this.el2 * u, 0.7 * slow); PAGE.uFocus.value.set(FAR + 0.7, FAR + 4.5, 1.3 * (1 - smooth(0.02, 0.42, k)), 1)
  }

  // ---------------------------------------------------------------- ветка: лист, снег, цвет
  gale (t) { return smooth(14.8, 17.2, t) * (1 - smooth(SWAP + 0.4, THAW + 0.4, t)) }
  age_ (t) {
    const g = this.gale(t); const k = clamp((t - OPEN) / (STAY - OPEN)); this.branch.set({ gold: smooth(12, 16.4, t), tear: Math.max(0, t - TEAR), snow: clamp((t - 16.2) / 4), thaw: 1.1 * clamp((t - THAW) / (OPEN - 0.2 - THAW)), sway: 1 + 0.9 * g, shake: g }); if (k > 0.5) this.branch.show(false)
  }

  // ---------------------------------------------------------------- год
  /** подменить деревню за веткой: там одна метель, поэтому стыка не видно */
  swap () { const { app } = this; this.new = true; app.scene.add(this.branch.mesh); this.klin?.gone(); this.klin = null; this.old.view.gone(); this.old = null; app.tidy?.() }

  // ---------------------------------------------------------------- воздух: краски, снег, лепестки, ветер
  air (t) {
    const { app } = this; const paint = (from, k, sky) => { for (const n in STORMY) U[n].value.copy(from[n]).lerp(v.set(...STORMY[n]), k); for (const u of [U.uSkyD, U.uSkyE]) u.value.forEach((q, i) => q.set(...sky[i]).lerp(v.set(...GREY[i]), k)) }; const cast = (from, k) => { for (const n of ['uSun', 'uDawn']) U[n].value.copy(from[n]).lerp(CAST, k).normalize() }
    if (!this.new) {
      dressed(this.old.garb, () => { const k = smooth(6, 12.6, t); paint(this.base, k, this.sky0); cast(this.base, smooth(JUMP, SWAP - 1, t)); U.uCover.value.set(this.cover0[0] + (0.24 - this.cover0[0]) * k, this.cover0[1] + (0.24 - this.cover0[1]) * k); U.uShade.value = this.base.uShade + (1 - this.base.uShade) * k; U.uFall.value = line([[8.2, 0], [10.6, 0.05], [13.6, 0.14], [16, 0.6], [18.4, 2.4]], t); U.uDrift.value = this.base.uDrift + 0.35 * smooth(4, 16, t) * (t / 16); if (t < 19.4) this.old.view.heaven() })
    } else {
      const k = 1 - smooth(THAW, OPEN + 0.6, t); this.day ??= { ...twin(garb()), sky: look(this.year).air.day }; paint(this.day, k, this.day.sky); cast(this.day, k); const dew = smooth(THAW - 0.6, THAW + 3, t) * (1 - smooth(OPEN + 0.6, OPEN + 5.2, t)); for (const n in DEW) U[n].value.lerp(v.set(...DEW[n]), dew); U.uShade.value = this.day.uShade + (1 - this.day.uShade) * k; U.uCover.value.copy(this.day.uCover).addScalar(0.1 * k); U.uPetal.value = smooth(THAW + 1.4, OPEN, t); U.uFall.value = line([[SWAP, 2.4], [THAW + 0.6, 0.6], [OPEN - 1, 0.24], [35, 0.12], [END, this.face.fall]], t); app.view.heaven()
    }
    U.uClear.value = CLEAR; U.uMist.value.set(0, 1e4, t < FOG[0][0] || t > 35.6 ? 0 : Math.exp(line(FOG, t)), 0); const w = (app.wind ??= V(0, 0, 0)); w.copy(CALM).lerp(STORM, smooth(14.8, 17.6, t)).lerp(SOFT, smooth(SWAP + 0.2, THAW + 1.4, t)); U.uGust.value.copy(w).multiplyScalar(this.gale(t))
  }
  /** звук: крик клина, вьюга, пчёлы и птицы, три записи внахлёст (звук/README.md) */
  voice (t) { const { zvuk } = this.app; if (!zvuk) return; this.cues ??= [[3, 'zhuravli'], [8, 'metel'], [21.4, 'sad']]; while (this.cues.length && t >= this.cues[0][0]) zvuk.once(this.cues.shift()[1]) }

  // ---------------------------------------------------------------- новый год собирается, пока смотрим в небо
  build () { const { app } = this; const fail = e => { console.error(e); location.search = '?god=' + this.year }; app.load(this.year).then(() => app.turn(this.year, () => true, true)).then(() => { app.kino.ready(); this.here = true }).catch(fail) }
  size (w, h) { this.w = w; this.h = h; if (this.old && this.old.view !== this.app.view) this.old.view.size(w, h) }
  draw () { const { app, old } = this; if (!this.w) this.size(app.renderer.domElement.width, app.renderer.domElement.height); if (old) dressed(old.garb, () => old.view.draw()); else app.view.draw() }

  // год встаёт в чистом небе над деревней и тает
  write (t) {
    if (t > OPEN && !this.down) { this.down = true; this.app.music?.(this.year, 'down') }      // романс разворачивается, когда раскрылся сад, и отсюда стихает
    if (t < 30.2) return
    if (!this.sign) { const { camera } = this.app; const p = camera.position.clone(); const q = camera.quaternion.clone(); const f = this.app.angle; camera.position.copy(this.end); camera.lookAt(this.at); this.app.lens(40); this.sign = new Sign(this.app, this.year, this.face.line || 'Деревня N', this.face.cream); this.app.lens(f); camera.position.copy(p); camera.quaternion.copy(q)
      // выше и правее обычного: там чистое небо, а посередине год закрыли бы деревья и крыши
      const all = 2000 * Math.tan(20 * RAD); const h = this.sign.mesh.geometry.attributes.position; for (let i = 0; i < 4; i++) h.setXYZ(i, h.getX(i) + Math.cos(this.az2) * all * 0.16, h.getY(i) + all * 0.205, h.getZ(i) + Math.sin(this.az2) * all * 0.16); h.needsUpdate = true }
    const { u } = this.sign; const go = clamp((t - 37) / (END - 37)); u.uLit.value = smooth(30.8, 34.2, t); u.uGo.value = Math.max(0.3 * (1 - smooth(31, 34.6, t)), go)
  }
  finish () { const { app } = this; app.both = null; app.wind = null; U.uGust.value.set(0, 0, 0); PAGE.uFocus.value.set(0, 1, 0, 1); this.sign?.gone(); this.branch?.gone(); U.uMist.value.set(0, 1, 0, 0); U.uClear.value = 0; U.uPetal.value = this.face.petal || 0; U.uSkyE.value.forEach((q, i) => q.set(...this.face.air.eve[i])); app.view.heaven(); app.lens(40); app.rig.put(this.end, this.at); document.body.classList.remove('up', 'leap') }
}
const v = V(0, 0, 0); const v2 = V(0, 0, 0)

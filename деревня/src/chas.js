// Час и воздух года: солнце на небе, свет сквозь листву и солому, сияние, лучи и общий тон, а к вечеру огни в окнах. Просил Андрей 28 декабря 2026: у каждого года свой свет, чтобы год узнавался сразу.
// Цвет солнца, неба и дымки год хранит там же, где всегда (light, air, dusk в years.js), их ведёт nebo.js. Здесь только то, чего у обычного года нет: поле kino. Нет его у года: картина в точности прежняя.
//   app.chas = new Chas(app); app.chas.renew()      // пришёл другой год
//   app.chas.step(dt)      // каждый кадр: день, вечер после ответа, уход в другой год
// kino: disc сила круга солнца на небе, pale насколько он белый; back: как просвечивают листва, трава и солома против солнца; over: насколько больше обычного закрыто тучами; halo: сияние воздуха вокруг солнца, четвёртое: насколько оно узкое;
// glow, cut сияние вокруг светлого и с какой яркости; rays, ray лучи и их цвет; clear: дымка (как haze), пока задан вопрос, иначе дальние места тонут в закатном воздухе; olive: насколько зелень уходит в оливу; sat сочность; tone, deep, cold, warm общий тон, глубина и краска теней и света. eve: что из этого другое вечером, sink: на сколько градусов село солнце, ogni: в избах загораются окна
import { U, V, programs, smooth, sunDir } from './core.js'
import { Ogni } from './ogni.js'
import { KINO } from './siyanie.js'
import { Solnce } from './solnce.js'
import { blend } from './stranica.js'
import { look } from './years.js'

const NET = { disc: 0, pale: 1, back: 0, over: 0, damp: 0, halo: [0, 0, 0, 20], glow: 0, rays: 0, olive: 0, sat: 1, tone: 0, deep: 0, cut: 0.72, cold: [1, 1, 1], warm: [1, 1, 1], ray: [1, 1, 1], sink: 0 }
const own = (q, base) => Object.fromEntries(Object.keys(NET).map(n => [n, q[n] ?? base[n]]))
const COME = 6; const GO = 3; const LAMPS = { size: 1.7, least: 5, force: 1.05, round: 0.35, pull: 3, tone: [1, 0.50, 0.18] }      // за сколько секунд свет года проступает после перехода и уходит перед ним
const seed = i => { const x = Math.sin(i * 91.7 + 17.3) * 43758.5453; return x - Math.floor(x) }

export class Chas {
  constructor (app) { this.app = app; this.view = document.querySelector('#view'); this.idle = 0; this.w = 0; this.renew() }
  /** деревня другого года. Переход между годами приводит её свет не спеша */
  renew () {
    const { app } = this; const f = this.face = look(app.year); this.on = !!f.kino; this.here = !!app.leap?.on; this.k = this.here ? 0 : 1; this.was = ''; this.ogni = this.homes = null; this.orb = null; this.dark = 0
    if (!this.on) { if (this.worn) this.wear(NET); this.worn = null; return } this.day = own({ damp: f.mist ? 1 : 0, ...f.kino }, NET); this.eve = own(f.kino.eve || {}, this.day); if (this.day.disc) this.orb = new Solnce(app.scene)
  }
  wear (m) { this.worn = m; U.uThru.value = m.back; U.uMurk.value = m.over; U.uMoist.value = m.damp; U.uAura.value.set(...m.halo); KINO.uKino.value.set(m.glow, m.rays, m.olive, m.sat); KINO.uTone.value.set(m.tone, m.deep); KINO.uCold.value.set(...m.cold); KINO.uWarm.value.set(...m.warm); KINO.uGlowC.value.set(...m.ray); KINO.uCut.value = m.cut }

  step (dt) {
    if (!this.on) return; const { app, face } = this; const leap = app.leap?.on; if (!leap) this.here = false; const out = leap && !this.here; if (out) this.k = Math.max(0, this.k - dt / GO); else if (!leap || app.leap.run.fell !== false) this.k = Math.min(1, this.k + dt / COME)
    const e = smooth(0, 1, app.nebo.ground); const now = `${this.k} ${e}`; if (now !== this.was) { this.was = now; const m = blend(NET, blend(this.day, this.eve, e), smooth(0, 1, this.k)); this.wear(m); this.low = m.sink; if (!leap) { U.uDawn.value.copy(sunDir(face.sun[0], face.sun[1] - this.eve.sink * e)); app.view.heaven() } this.power = m.disc * (1 - smooth(0.1, 0.75, e)) }
    const g = U.uGloom.value; if (this.face.kino.clear && !leap && !app.nebo.on && !app.nebo.mood && (g > 0.001 || this.thin)) { this.thin = g > 0.001; U.uHaze.value.copy(app.nebo.air).lerp(V(...this.face.kino.clear), g) }
    this.orb?.aim(U.uDawn.value, this.power, this.day.pale); this.lamps(dt, e)
  }

  // ---------------------------------------------------------------- огни. Дома загораются не разом: одни ещё с неба, другие уже на глазах
  /** зажечь заранее всё, что нужно видеокарте, пока зритель думает над ответом */
  async ready () { if (!this.on || !this.face.kino.eve?.ogni || this.ogni) return; const { app } = this; this.ogni = new Ogni(app.view, LAMPS); this.homes = this.ogni.houses.filter(h => !/церковь/.test(h.id)).map((h, i) => ({ h, k: 0, on: 0.4 + 11 * seed(i + 3), most: 0.62 + 0.38 * seed(i * 3 + 1) })); await programs(app.renderer, this.ogni.meshes, app.scene, app.camera) }
  lamps (dt, e) {
    if (e > 0.02 && !this.ogni) this.ready().catch(q => console.error(q)); if (!this.homes) return; this.dark = e > 0.7 ? this.dark + dt : 0
    for (const q of this.homes) { const to = this.dark >= q.on ? q.most : 0; if (q.k === to) continue; q.k = Math.abs(q.k - to) < 0.004 ? to : q.k + (to - q.k) * (1 - Math.exp(-dt * (to ? 1.9 : 3))); this.ogni.light(q.h, q.k) } this.ogni.step()
  }

  // ---------------------------------------------------------------- пока зритель ничего не трогает, камера чуть плывёт, не дальше семидесяти сантиметров в каждую сторону
  sway (dt) {
    if (!this.on) return; const { app } = this; const { rig } = app; const busy = rig.glide || rig.keys.size || app.choice.on || this.view.classList.contains('held') || document.body.classList.contains('asking') || document.body.classList.contains('entry'); this.idle = busy ? 0 : this.idle + dt; if (app.calm) return
    const k = smooth(1.5, 5, this.idle); this.w += dt * 0.16 * k; rig.goal.yaw += Math.min(0.03, 0.7 / rig.dist) * Math.cos(this.w) * dt * 0.16 * k
  }
}

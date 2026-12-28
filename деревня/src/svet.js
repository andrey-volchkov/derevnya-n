// Проба «кино»: час, погода и воздух, в которых стоит та же деревня. Дома, земля и люди не меняются, меняется только то, как на них падает свет.
//   app.svet = new Svet(app); await app.svet.set('zakat')      // сразу
//   app.svet.go('tuman'); app.svet.step(dt)      // не спеша: солнце гаснет, переходит на новое место вместе с небом и загорается снова
// Час это обычный набор чисел из core.js (U) плюс солнце, круг солнца на небе, краски неба и обработка картины (KINO).
import { U, V, smooth, sunDir } from './core.js'
import { coat } from './kraska.js'
import { KINO } from './siyanie.js'
import { Solnce } from './solnce.js'
import { blend } from './stranica.js'
import { look } from './years.js'

// ---------------------------------------------------------------- часы. Небо: четырнадцать красок в том же порядке, что в years.js
const SKY = {
  zakat: [[0.52, 0.30, 0.27], [1.65, 0.66, 0.20], [0.27, 0.22, 0.29], [0.95, 0.46, 0.24], [0.07, 0.12, 0.24], [0.85, 0.32, 0.09], [0.20, 0.15, 0.24], [0.70, 0.36, 0.27], [1.60, 0.66, 0.24], [0.52, 0.30, 0.28], [1.25, 0.54, 0.24], [0.15, 0.13, 0.23], [0.60, 0.33, 0.27], [1.25, 0.54, 0.24]],
  tuman: [[0.36, 0.42, 0.53], [1.02, 0.72, 0.50], [0.25, 0.36, 0.50], [0.68, 0.58, 0.52], [0.10, 0.20, 0.36], [0.55, 0.34, 0.18], [0.27, 0.31, 0.43], [0.50, 0.50, 0.56], [1.15, 0.80, 0.56], [0.48, 0.48, 0.55], [0.90, 0.70, 0.58], [0.18, 0.25, 0.38], [0.46, 0.47, 0.54], [0.82, 0.66, 0.56]],
  groza: [[0.30, 0.34, 0.38], [0.44, 0.46, 0.44], [0.13, 0.165, 0.215], [0.17, 0.20, 0.245], [0.05, 0.07, 0.105], [0.05, 0.05, 0.04], [0.06, 0.08, 0.115], [0.155, 0.19, 0.24], [0.28, 0.30, 0.33], [0.14, 0.17, 0.215], [0.18, 0.21, 0.25], [0.04, 0.054, 0.08], [0.105, 0.135, 0.175], [0.15, 0.18, 0.215]],
  ogni: [[0.060, 0.115, 0.24], [0.42, 0.25, 0.20], [0.034, 0.078, 0.195], [0.085, 0.115, 0.225], [0.010, 0.028, 0.090], [0.11, 0.055, 0.035], [0.024, 0.045, 0.112], [0.045, 0.072, 0.160], [0.105, 0.105, 0.180], [0.042, 0.072, 0.165], [0.085, 0.092, 0.175], [0.013, 0.030, 0.088], [0.032, 0.058, 0.140], [0.065, 0.078, 0.160]]
}
// storm: вдали беззвучно вспыхивает за тучами. sun: азимут и высота; disc: сила круга на небе и насколько он белый; back: как просвечивают листва, трава и солома против солнца; over: насколько больше обычного закрыто тучами; halo: сияние воздуха вокруг солнца
export const HOURS = {
  zakat: {
    name: 'Закат', sun: [311, 6], disc: [1, 0.30], sky: SKY.zakat, cover: [0.02, 0.02], back: 0.75, over: 0, halo: [0.62, 0.24, 0.06, 26],
    u: { uSunC: [4.9, 2.05, 0.62], uSkyC: [0.25, 0.27, 0.52], uLowC: [0.17, 0.12, 0.12], uHazeA: [0.21, 0.18, 0.28], uHazeB: [0.84, 0.38, 0.17], uHaze: [38, 380, 0.90], uShade: 0.30, uMist: [-3.2, 2.6, 0.030], uLamp: 0 },
    kino: { glow: 0.40, rays: 0.55, olive: 0.60, sat: 1, tone: 1, deep: 0.30, cold: [0.90, 0.92, 1.12], warm: [1.05, 1, 0.92], ray: [1, 0.60, 0.26] }
  },
  tuman: {
    name: 'Утренний туман', sun: [52, 7], disc: [0.75, 0.85], sky: SKY.tuman, cover: [0.02, 0], back: 0.55, over: 0, halo: [0.34, 0.21, 0.11, 18],
    u: { uSunC: [3.9, 2.35, 1.25], uSkyC: [0.24, 0.34, 0.60], uLowC: [0.12, 0.13, 0.17], uHazeA: [0.27, 0.35, 0.47], uHazeB: [0.72, 0.52, 0.38], uHaze: [45, 330, 0.92], uShade: 0.55, uMist: [-3.0, 3.6, 0.056], uLamp: 0 },
    kino: { glow: 0.40, rays: 0.50, olive: 0.60, sat: 0.92, tone: 1, deep: 0.35, cold: [0.88, 0.98, 1.10], warm: [1.05, 1, 0.94], ray: [1, 0.78, 0.54] }
  },
  groza: {
    name: 'Перед грозой', sun: [244, 11], disc: [0, 1], sky: SKY.groza, cover: [0.16, 0.16], back: 0.2, over: 0.085, halo: [0, 0, 0, 20], storm: 1,
    u: { uSunC: [4.0, 2.25, 1.10], uSkyC: [0.17, 0.24, 0.37], uLowC: [0.13, 0.13, 0.13], uHazeA: [0.12, 0.16, 0.22], uHazeB: [0.20, 0.23, 0.26], uHaze: [60, 380, 0.94], uShade: 0.02, uMist: [0, 1, 0], uLamp: 0 },
    kino: { glow: 0.35, rays: 0, olive: 0.95, sat: 0.84, tone: 1, deep: 0.32, cold: [0.90, 0.99, 1.08], warm: [1.05, 0.98, 0.93], ray: [1, 1, 1] }
  },
  ogni: {
    name: 'Огни в окнах', sun: [311, 6], disc: [0, 0], sky: SKY.ogni, cover: [0.03, 0.02], back: 0, over: 0, halo: [0.10, 0.045, 0.025, 8],
    u: { uSunC: [0.02, 0.015, 0.02], uSkyC: [0.088, 0.160, 0.385], uLowC: [0.045, 0.06, 0.12], uHazeA: [0.050, 0.085, 0.185], uHazeB: [0.115, 0.115, 0.205], uHaze: [35, 330, 0.92], uShade: 1, uMist: [-3.0, 2.6, 0.030], uLamp: 1 },
    kino: { glow: 2.3, cut: 0.9, rays: 0, olive: 0.35, sat: 0.95, tone: 1, deep: 0.30, cold: [0.92, 0.98, 1.10], warm: [1.12, 1, 0.84], ray: [1, 1, 1] }
  }
}


// ---------------------------------------------------------------- откуда смотреть: ниже и длиннее объективом, чем обычно. at и to на карте, h и rise: высота над землёй камеры и того, на что она смотрит
export const LENS = 32
export const KADRY = {
  ulica: { name: 'Улица', at: [27, -20], h: 2.2, to: [10, 30], rise: 4.6 },
  dvor: { name: 'Двор', at: [36.4, -21.2], h: 2.4, to: [9, 32], rise: 5 },
  prud: { name: 'Пруд', at: [-6, -165], h: 11, to: [30, -48], rise: 5 },
  holm: { name: 'Церковь', at: [60, 60], h: 4, to: [-20, 100], rise: 8 },
  usadba: { name: 'Усадьба', at: [-29, 162], h: 7, to: [-60, 196], rise: 3.6 },
  verh: { name: 'С высоты', at: [-60, -116], h: 60, to: [6, -2], rise: 12 }
}

// ---------------------------------------------------------------- свет из окон падает на землю: по-настоящему светят окна четырёх ближних стен (fires в core.js), остальные только горят
const GLASS = 4; const BRIGHTEST = 4
/** стены с окнами: где середина стёкол, куда они смотрят и сколько там стекла */
export function windows (scene) {
  const list = []; const a = V(0, 0, 0); const b = V(0, 0, 0); const c = V(0, 0, 0); const n = V(0, 0, 0)
  scene.traverse(m => {
    const g = m.geometry; if (!m.isMesh || m.renderOrder !== 10 || !g.index || !g.attributes.aN) return; const p = g.attributes.position; const from = list.length; const mid = V(0, 0, 0).applyMatrix4(m.matrix)
    for (let i = g.drawRange.start, end = Math.min(g.index.count, g.drawRange.start + g.drawRange.count); i < end; i += 3) {
      const [i0, i1, i2] = [0, 1, 2].map(k => g.index.getX(i + k)); if (Math.round(p.getW(i0) * 32.767) !== GLASS) continue; a.fromBufferAttribute(p, i0).applyMatrix4(m.matrix); b.fromBufferAttribute(p, i1).applyMatrix4(m.matrix); c.fromBufferAttribute(p, i2).applyMatrix4(m.matrix); n.crossVectors(b.clone().sub(a), c.clone().sub(a)); const s = n.length() / 2; if (s < 1e-4 || Math.abs(n.y) > s) continue
      a.add(b).add(c).divideScalar(3); n.y = 0; n.normalize(); if (n.x * (a.x - mid.x) + n.z * (a.z - mid.z) < 0) n.negate(); let w = null; for (let k = from; k < list.length; k++) if (list[k].out.dot(n) > 0.8 && Math.abs(list[k].out.dot(a) - list[k].out.dot(list[k].at)) < 0.8) { w = list[k]; break } if (!w) list.push(w = { at: a.clone(), out: n.clone(), s: 0 }); w.at.multiplyScalar(w.s).addScaledVector(a, s).divideScalar(w.s + s); w.s += s
    }
  })
  return list.filter(w => w.s > 0.2)
}
class Okna {
  constructor (app) { this.app = app; this.list = null; this.slots = Array.from({ length: BRIGHTEST }, () => ({ w: null, k: 0 })) }
  step (dt, power) {
    if (power < 0.01) { if (this.lit) { U.uFires.value = 0; this.lit = false } return } this.list ??= windows(this.app.scene); this.lit = true; const eye = this.app.camera.position; const f = this.app.camera.getWorldDirection(V(0, 0, 0)); const d = V(0, 0, 0)
    // ближние из тех, что в кадре и повёрнуты к зрителю или вбок
    const best = this.list.map(w => { d.subVectors(w.at, eye); const l = d.length(); const ahead = d.dot(f) / l; const face = -d.dot(w.out) / l; return [l * (ahead > 0.86 ? 1 : 4) * (face > -0.3 ? 1 : 2.2), w] }).sort((p, q) => p[0] - q[0]).slice(0, BRIGHTEST).map(q => q[1])
    for (const s of this.slots) if (!best.includes(s.w)) { s.k = Math.max(0, s.k - dt / 0.7); if (!s.k) s.w = best.find(w => !this.slots.some(q => q.w === w)) || null } else s.k = Math.min(1, s.k + dt / 0.7)
    this.slots.forEach((s, i) => { const F = U.uFireP.value[i]; if (!s.w) { F.w = 0; return } const { at, out } = s.w; F.set(at.x + out.x * 2.2, at.y, at.z + out.z * 2.2, 8 * Math.min(1.6, Math.sqrt(s.w.s / 1.5)) * s.k * power); U.uFireC.value[i].set(1, 0.52, 0.17); U.uFireK.value[i].set(3, 1 / 40, 0, 0) }); U.uFires.value = BRIGHTEST
  }
}

// ---------------------------------------------------------------- сам переключатель
const NONE = [0, 0, 0]; const TURN = [1.3, 2.4]      // сколько секунд солнце гаснет и сколько загорается
const flat = m => ({ ...m.u, sky: m.sky, cover: m.cover, back: m.back, over: m.over, halo: m.halo, damp: m.damp ?? (m.u.uMist[2] ? 1 : 0), storm: m.storm || 0, glow: m.kino.glow, rays: m.kino.rays, olive: m.kino.olive, sat: m.kino.sat, tone: m.kino.tone, deep: m.kino.deep, cut: m.kino.cut ?? 0.72, cold: m.kino.cold, warm: m.kino.warm, ray: m.kino.ray })
export class Svet {
  constructor (app) { this.app = app; this.disc = new Solnce(app.scene); this.lamps = new Okna(app); this.view = document.querySelector('#view'); this.now = null; this.trip = null; this.t = 0; this.idle = 0 }
  /** как сейчас на сайте: числа года из years.js, обработки нет */
  plain () { const f = look(this.app.year); const L = f.light; return { sun: f.sun, disc: [0, 1], sky: f.air.day, cover: f.air.cover, back: 0, over: 0, halo: [0, 0, 0, 20], u: { uSunC: L.sun, uSkyC: L.sky, uLowC: L.low, uHazeA: L.hazeFar, uHazeB: L.hazeSun, uHaze: L.haze, uShade: L.shade, uMist: [0, 1, 0], uLamp: 0 }, kino: { glow: 0, rays: 0, olive: 0, sat: 1, tone: 0, deep: 0, cold: [1, 1, 1], warm: [1, 1, 1], ray: [1, 1, 1] } } }
  of (key) { return HOURS[key] || this.plain() }
  /** надеть числа. Солнце и тень отдельно */
  wear (m) {
    this.worn = m; for (const n in m) if (U[n]) { if (typeof m[n] === 'number') U[n].value = m[n]; else U[n].value.set(...m[n]) } m.sky.forEach((c, i) => U.uSkyD.value[i].set(...c)); U.uCover.value.set(...m.cover); U.uBack.value = m.back; U.uOver.value = m.over; U.uDamp.value = m.damp; U.uHalo.value.set(...m.halo)
    KINO.uKino.value.set(m.glow, m.rays, m.olive, m.sat); KINO.uTone.value.set(m.tone, m.deep); KINO.uCold.value.set(...m.cold); KINO.uWarm.value.set(...m.warm); KINO.uGlowC.value.set(...m.ray); KINO.uCut.value = m.cut; this.app.view.heaven()
  }
  sun (az, el, power, pale) { this.at = [az, el]; U.uDawn.value.copy(sunDir(az, el)); this.disc.set(az, el, power, pale) }
  async set (key) { const m = this.of(key); this.now = key; U.uSun.value.copy(sunDir(...m.sun)); this.sun(...m.sun, ...m.disc); this.orb = m.disc; this.wear(flat(m)); await this.app.view.reshade(); this.lamps.step(9, U.uLamp.value) }
  /** перейти к другому часу, не останавливая картину. pause: отдать кадр, пока считается новая тень */
  go (key, pause) {
    if (this.trip || key === this.now) return false; const m = this.of(key); const a = this.worn; const b = flat(m); const mid = blend(a, b, 0.5); Object.assign(mid, { uSunC: NONE, halo: [0, 0, 0, b.halo[3]], back: 0, rays: 0 }); const da = ((m.sun[0] - this.at[0] + 540) % 360) - 180
    U.uFlash.value.z = 0; this.next = undefined; this.now = key; this.trip = { t: 0, m, a, b, mid, from: this.at, da, orb: this.orb, shade: 0, pause }; return true
  }
  step (dt) {
    this.t += dt; const q = this.trip; this.lamps.step(dt, U.uLamp.value)
    if (q) {
      if (q.t < TURN[0]) { q.t = Math.min(TURN[0], q.t + dt); const k = smooth(0, TURN[0], q.t); this.wear(blend(q.a, q.mid, k)); this.sun(q.from[0] + q.da * 0.5 * k * k, q.from[1] + (q.m.sun[1] - q.from[1]) * k * 0.5, q.orb[0] * (1 - k), q.orb[1]) } else if (q.shade === 0) { q.shade = 1; U.uSun.value.copy(sunDir(...q.m.sun)); this.app.view.reshade(q.pause).then(() => { q.shade = 2 }) } else if (q.shade === 2) {
        q.t += dt; const k = smooth(0, TURN[1], q.t - TURN[0]); const e = 1 - (1 - k) * (1 - k); this.wear(blend(q.mid, q.b, k)); this.sun(q.from[0] + q.da * (0.5 + 0.5 * e), q.from[1] + (q.m.sun[1] - q.from[1]) * (0.5 + 0.5 * k), q.m.disc[0] * k, q.m.disc[1]); if (k >= 1) { this.orb = q.m.disc; this.trip = null }
      }
    } else if (this.worn.storm) this.flash()
    this.sway(dt)
  }
  // зарница: раз в семь-пятнадцать секунд, двумя толчками, далеко за тучами
  flash () { const F = U.uFlash.value; if (this.next === undefined || this.t > this.next + 1.4) { this.next = this.t + 7 + 8 * Math.random(); F.set(this.at[0] * Math.PI / 180 + Math.PI + (Math.random() - 0.5) * 1.6, 0.06, 0, 0.10) } const t = this.t - this.next; const was = F.z; F.z = t < 0 ? 0 : 0.55 * (Math.exp(-((t - 0.10) ** 2) / 0.003) + 0.8 * Math.exp(-((t - 0.38) ** 2) / 0.02)); if (F.z < 0.004) F.z = 0; if (F.z || was) this.app.view.heaven() }
  // пока зритель ничего не трогает, камера чуть плывёт, не дальше семидесяти сантиметров в каждую сторону
  sway (dt) { const { rig, calm } = this.app; this.idle = rig.glide || rig.keys.size || this.view.classList.contains('held') ? 0 : this.idle + dt; if (calm) return; const k = smooth(1.5, 5, this.idle); this.w = (this.w || 0) + dt * 0.16 * k; rig.goal.yaw += Math.min(0.03, 0.7 / rig.dist) * Math.cos(this.w) * dt * 0.16 * k }
}

/** кнопки часов на месте списка лет */
export function hours (app, nav, back) {
  document.body.classList.add('svet'); nav.setAttribute('aria-label', 'Какой свет над деревней'); const list = [['', 'Как сейчас'], ...Object.entries(HOURS).map(([k, h]) => [k, h.name])]; const mark = () => nav.querySelectorAll('button').forEach(b => { if (b.dataset.hour === (HOURS[app.svet.now] ? app.svet.now : '')) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current') })
  nav.replaceChildren(...list.map(([key, name]) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.hour = key; coat(b, name); b.onclick = () => { if (app.svet.go(key, back)) { mark(); const at = new URLSearchParams(location.search); at.set('svet', key); history.replaceState(null, '', '?' + at) } }; return b })); mark()
}

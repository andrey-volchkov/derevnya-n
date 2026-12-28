// Огни в окнах: из апреля 1873 года в октябрь 1886-го. Вечереет, камера над прудом понемногу поднимается, в избах одно за другим загораются окна, и все они есть ещё и в воде.
// Когда совсем темно и видны одни огни, год сменяется: у изб, которые стоят и там и там, свет не гаснет, снесённые гаснут раньше сами. А потом загораются новые: между старыми, на холме, за дорогой, всё чаще, и деревня становится тесной ещё до того, как её видно.
// Лучину и сальную свечу сменяет керосин, поэтому к концу ночи свет в окнах белее и ярче. Над огнями звёзды и год. Поют петухи, над прудом туман, и в утреннем свете видно, сколько теперь изб.
// Держится только на том, что есть при любых ответах: избы, пруд, холм. Черноты поверх кадра нет: ночь это свет самой сцены (listy86.js, те же вечер и темнота, что на страницах года).
//   PAIRS['1873-1886'] = { by: 'ogni' } в perehod.js
import { T, U, V, dressed, garb, mat, programs, smooth, still, sunDir, twin, wear } from './core.js'
import { Sign } from './kraska.js'
import { ease, way } from './nebo.js'
import { Ogni } from './ogni.js'
import { blend } from './stranica.js'
import { LATE } from './listy86.js'
import { look } from './years.js'

// Секунды. NEAR: камера встала над прудом, пора собирать новый год; SWAP: темно, меняем год; NEW: загорается первое новое окно; LAST: последнее; COCK: петухи; END: утро
const NEAR = 6.5; const SWAP = 15.2; const NEW = 16; const LAST = 25.5; const COCK = 27; const END = 38
// камера: [секунда, откуда, куда], метры карты и высота над водой. Отсюда, с END, начинается фильм года (filmy.js)
const WAY = [[NEAR, [2, -124, 3.5], [6, 0, 11]], [21, [0, -147, 19], [21, 0, 28]], [END, [-4, -168, 25], [6, 0, 7]]]
/** где стоит камера в конце перехода */
export const PRUD86 = [[...WAY[2][1], true], [...WAY[2][2], true]]
const LENS = 42; const STARS = 420; const LAMPS = { size: 3.0, least: 7, force: 1.35, round: 0.8, pull: 6, tone: [1, 0.44, 0.13] }
const MOONS = [30, 13, 17]      // луна: азимут, на какой высоте вышла и куда поднимется, градусы

const NAMES = ['uSunC', 'uSkyC', 'uLowC', 'uHazeA', 'uHazeB']
// Небо (порядок красок в strokes.js, SKY): у горизонта в стороне от луны и под ней, выше то же, над головой, сияние, облака: тень, свет в стороне и у луны
const dome = (low, lowM, mid, midM, top, glow, shade, light, lightM) => [low, lowM, mid, midM, top, glow, shade, light, lightM, light, lightM, shade, light, lightM].map((c, i) => i === 9 || i === 10 ? c.map(x => x * 0.8) : c)
const dim = (m, k, far) => { const q = { ...m, sky: m.sky.map((c, i) => c.map(x => x * (i === 5 ? 0 : k))) }; for (const n of NAMES) q[n] = m[n].map(x => x * k); if (far) q.uHaze = far; return q }
// синие сумерки, лунная ночь, луна за облаком
const DUSK = p => ({ ...p, uSunC: [0.16, 0.13, 0.20], uSkyC: [0.095, 0.130, 0.280], uLowC: [0.046, 0.056, 0.115], uHazeA: [0.100, 0.125, 0.260], uHazeB: [0.210, 0.200, 0.330], uHaze: [40, 400, 0.88], uLamp: 0, uShade: 1, uMist: [0, 1, 0], sky: dome([0.190, 0.185, 0.340], [0.300, 0.250, 0.380], [0.115, 0.140, 0.320], [0.170, 0.180, 0.360], [0.045, 0.070, 0.200], [0.10, 0.10, 0.13], [0.085, 0.095, 0.220], [0.170, 0.165, 0.320], [0.270, 0.230, 0.360]) })
const MOON = p => ({ ...DUSK(p), uSunC: [0.095, 0.140, 0.260], uSkyC: [0.044, 0.074, 0.172], uLowC: [0.024, 0.036, 0.074], uHazeA: [0.040, 0.068, 0.155], uHazeB: [0.120, 0.170, 0.290], sky: dome([0.036, 0.064, 0.150], [0.105, 0.160, 0.275], [0.017, 0.036, 0.104], [0.046, 0.082, 0.190], [0.006, 0.014, 0.052], [0.20, 0.27, 0.38], [0.013, 0.022, 0.058], [0.030, 0.050, 0.110], [0.165, 0.215, 0.300]) })
const COVER = p => dim(MOON(p), 0.26, [30, 260, 0.90])
// утро: у пруда молоко, наверху холодная синева, потом розовеет
const DAWN = p => ({ ...p, uSunC: [0.22, 0.20, 0.26], uSkyC: [0.140, 0.200, 0.380], uLowC: [0.070, 0.090, 0.160], uHazeA: [0.200, 0.270, 0.460], uHazeB: [0.560, 0.430, 0.470], uHaze: [60, 520, 0.80], uLamp: 0, uShade: 1, uMist: [-7, 5, 0.030], sky: dome([0.34, 0.38, 0.58], [1.05, 0.62, 0.40], [0.17, 0.27, 0.54], [0.52, 0.45, 0.56], [0.06, 0.12, 0.34], [0.46, 0.25, 0.12], [0.15, 0.19, 0.38], [0.30, 0.31, 0.50], [1.00, 0.58, 0.46]) })
const ROSE = p => ({ ...DAWN(p), uSunC: [2.5, 1.42, 0.82], uSkyC: [0.290, 0.350, 0.620], uLowC: [0.190, 0.175, 0.200], uHazeA: [0.420, 0.440, 0.620], uHazeB: [1.10, 0.78, 0.62], uHaze: [60, 520, 0.86], uMist: [-7, 5, 0.018], sky: dome([0.80, 0.72, 0.78], [1.40, 0.96, 0.66], [0.48, 0.60, 0.88], [0.92, 0.80, 0.78], [0.22, 0.36, 0.72], [0.60, 0.40, 0.24], [0.44, 0.46, 0.66], [0.86, 0.76, 0.82], [1.40, 1.02, 0.80]) })

// звёзды и луна. Избы, холм и деревья их закрывают, в пруду они тоже есть
const SKY_AT = 'vec3 X = normalize(cross(vec3(0., 1., 0.), d)), Y = cross(d, X); vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * (d + (X * vQ.x + Y * vQ.y) * r), 1.); gl_Position = p.xyww; gl_Position.z *= .99999;'
const STAR_V = `in vec4 iS; uniform float uOn; out vec2 vQ; out vec3 vT; void main() { int v = gl_VertexID; vQ = vec2(v == 1 || v == 2 ? 1. : -1., v > 1 ? 1. : -1.); vec3 d = iS.xyz; float r = .0016 + .0030 * iS.w * iS.w; ${SKY_AT} vT = mix(vec3(.62, .74, 1.), vec3(1., .86, .66), fract(iS.w * 7.3)) * uOn * (.30 + 1.1 * iS.w) * smoothstep(.05, .30, d.y) * (.78 + .22 * sin(uTime * (1.3 + 3. * iS.w) + iS.w * 60.)); }`
const STAR_F = 'in vec2 vQ; in vec3 vT; out vec4 o; void main() { float d = length(vQ); if (d > 1.) discard; o = vec4(vT * (1. - d) * (1. - d * .4), 0.); }'
const MOON_V = `uniform vec4 uMoon; out vec2 vQ; void main() { int v = gl_VertexID; vQ = vec2(v == 1 || v == 2 ? 1. : -1., v > 1 ? 1. : -1.); vec3 d = uMoon.xyz; float r = .26; ${SKY_AT} }`
const MOON_F = 'uniform vec4 uMoon; in vec2 vQ; out vec4 o; void main() { float d = length(vQ); if (d > 1.) discard; float disc = smoothstep(.074, .064, d), spot = texture(uDaub, vQ * 3.1 + .3).g; o = vec4((vec3(.92, .84, .62) * disc * (.62 + .44 * spot) + vec3(.40, .48, .60) * (.34 * exp(-d * d * 60.) + .13 * pow(1. - d, 2.4))) * uMoon.w, 0.); }'
const ADD = { depthWrite: false, transparent: true, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor }
class Night {
  constructor () {
    const quad = () => { const g = new T.InstancedBufferGeometry(); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('position', new T.BufferAttribute(new Float32Array(12), 3)); return g }; const g = quad(); const a = new Float32Array(STARS * 4); let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647
    for (let i = 0; i < STARS; i++) { const az = -1.1 + 2.5 * rnd(); const el = 0.05 + 0.75 * rnd(); way(az, el, v); a.set([v.x, v.y, v.z, rnd() ** 2.6], i * 4) } g.setAttribute('iS', new T.InstancedBufferAttribute(a, 4)); g.instanceCount = STARS; const one = quad(); one.instanceCount = 1
    this.on = { value: 0 }; this.moon = { value: new T.Vector4(0, 1, 0, 0) }; const ms = this.ms = [mat(STAR_V, STAR_F, { uniforms: { uOn: this.on }, ...ADD }), mat(MOON_V, MOON_F, { uniforms: { uMoon: this.moon }, ...ADD })]; this.sky = [still(g, ms[0], 87), still(one, ms[1], 88)]; this.pond = [still(g, ms[0], 87), still(one, ms[1], 88)]
  }
  into (view) { view.scene.add(...this.sky); view.glass.add(...this.pond) }
  gone () { for (const m of [...this.sky, ...this.pond]) { m.removeFromParent(); m.geometry.dispose() } for (const m of this.ms) m.dispose() }
}
const seed = i => { const x = Math.sin(i * 91.7 + 17.3) * 43758.5453; return x - Math.floor(x) }
const v = V(0, 0, 0); const aim = V(0, 0, 0)

export class Vecher {
  constructor (app, year) {
    const { rig } = app; this.app = app; this.year = year; this.face = look(year); this.t = 0; this.age = 0; this.rate = 1; this.place = null; this.cues = [[0.6, 'vecher'], [13, 'noch'], [COCK, 'petuhi']]
    // прежний год рисуется в своём свете, новый собирается рядом
    this.old = { view: app.view, garb: garb(), folk: app.folk }; const { air } = look(app.year); const sky = air.day.map((c, i) => c.map((x, j) => x + (U.uSkyE.value[i].toArray()[j] - x) * app.nebo.k)); wear(twin(this.old.garb)); const base = this.base = twin(this.old.garb)
    this.now = { ...Object.fromEntries(NAMES.map(n => [n, base[n].toArray()])), uHaze: base.uHaze.toArray(), uShade: base.uShade, uLamp: base.uLamp, uMist: [0, 1, 0], sky }
    const plain = { ...this.now, sky: air.eve }; this.first = [[0, this.now], [4.6, { ...LATE(plain), uHaze: [40, 420, 0.90] }], [7.6, DUSK(plain)], [10.6, MOON(plain)], [12.2, MOON(plain)], [14.2, COVER(plain)], [99, COVER(plain)]]; this.cover = U.uCover.value.toArray(); this.dawn0 = U.uDawn.value.clone()
    const [from, to] = this.at(NEAR); this.lens0 = app.angle || 40; this.turn0 = app.camera.getWorldDirection(V(0, 0, 0)); rig.glide = null; rig.ride(from.clone(), to.clone(), false); this.ride = rig.glide.at; rig.glide = null; app.kino.back()
    this.lights(this.old, new Ogni(app.view, LAMPS), 4.6, 12.4); this.night = new Night(); this.night.into(app.view)
    app.both = this; document.body.classList.add('up', 'leap'); app.music?.(year, 'in'); app.sound?.turn(year); app.zvuk?.scene('perehod')
  }
  hurry () { this.rate = 1.6 }

  /** какой дом когда загорится: каждому своя секунда. Церковь ночью тёмная */
  lights (o, ogni, from, to) { o.ogni = ogni; o.homes = ogni.houses.filter(h => !/церковь/.test(h.id)).map((h, i) => ({ h, k: 0, on: from + (to - from) * seed(i + from), most: 0.66 + 0.34 * seed(i * 3 + 1) })) }

  move (dt) {
    dt = Math.min(dt, 0.05); this.age += dt; const was = this.t; let t = was + dt * this.rate; if (was < NEAR && t >= NEAR) this.build(); if (!this.here && t > SWAP) t = Math.max(was, SWAP); this.t = t = Math.min(t, END)
    if (this.here && !this.new && t >= SWAP) this.swap(); if (this.old && this.new && t > SWAP + 1.5) { this.old.view.gone(); this.old = null; this.app.tidy?.() }
    while (this.cues.length && t >= this.cues[0][0]) { const { zvuk } = this.app; if (zvuk?.on && zvuk.once(this.cues[0][1]) === false && t < this.cues[0][0] + 3) break; this.cues.shift() } if (!this.sung && t >= COCK) { this.sung = true; this.app.music?.(this.year, 'down') }
    this.look(t); this.air(t); this.glow(t, dt); this.write(t); if (t < END) return true; this.finish(); return false
  }

  // ---------------------------------------------------------------- взгляд
  at (t) { let i = 0; while (i < WAY.length - 2 && t > WAY[i + 1][0]) i++; const [a, p0, a0] = WAY[i]; const [b, p1, a1] = WAY[i + 1]; const u = (t - a) / (b - a); const [q0, q3] = [WAY[Math.max(i - 1, 0)], WAY[Math.min(i + 2, WAY.length - 1)]]; const go = (n, j) => { const [x, y] = [WAY[i][n][j], WAY[i + 1][n][j]]; const s0 = i ? (y - q0[n][j]) / (b - q0[0]) * (b - a) : 0; const s1 = i < WAY.length - 2 ? (q3[n][j] - x) / (q3[0] - a) * (b - a) : 0; const u2 = u * u; const u3 = u2 * u; return x * (2 * u3 - 3 * u2 + 1) + s0 * (u3 - 2 * u2 + u) + y * (3 * u2 - 2 * u3) + s1 * (u3 - u2) }; return [1, 2].map(n => V(go(n, 0), go(n, 2), -go(n, 1))) }
  look (t) {
    const { app, age } = this; const { camera } = app
    if (t < NEAR) { const k = t / NEAR; camera.position.copy(this.ride(k)); const to = this.at(NEAR)[1].sub(this.at(NEAR)[0]).normalize(); const [a0, e0] = angles(this.turn0); const [a1, e1] = angles(to); const e = ease(Math.min(1, k * 1.04)); way(a0 + Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0)) * e, e0 + (e1 - e0) * e, aim).multiplyScalar(60).add(camera.position); app.lens(this.lens0 + (LENS - this.lens0) * e) } else { const [p, q] = this.at(t); camera.position.copy(p); aim.copy(q); app.lens(LENS) }
    // пока ждём новый год, камера чуть дышит, а не стоит колом
    const idle = smooth(NEAR, NEAR + 2, t) * (1 - smooth(END - 3, END, t)); camera.position.x += 0.10 * Math.sin(age * 0.43) * idle; camera.position.y += 0.05 * Math.sin(age * 0.61) * idle; camera.up.set(0, 1, 0); camera.lookAt(aim); camera.updateMatrixWorld(); app.rig.pos.copy(camera.position)
  }

  // ---------------------------------------------------------------- воздух
  tone (path, t) { let i = 0; while (i < path.length - 2 && t > path[i + 1][0]) i++; const [a, A] = path[i]; const [b, B] = path[i + 1]; return blend(A, B, smooth(a, b, t)) }
  put (m) { for (const n of NAMES) U[n].value.set(...m[n]); U.uHaze.value.set(...m.uHaze); U.uMist.value.set(...m.uMist, 0); U.uShade.value = m.uShade; U.uLamp.value = m.uLamp; for (const u of [U.uSkyD, U.uSkyE]) u.value.forEach((q, i) => q.set(...m.sky[i])) }
  air (t) {
    // луна встаёт в сумерках, перед сменой года уходит за облако и выходит уже над новой деревней
    const { app, night } = this; const up = smooth(7.4, 10.4, t) * (1 - smooth(COCK - 0.6, COCK + 2.4, t)); const veil = smooth(12, 14, t) * (1 - smooth(SWAP + 2.2, SWAP + 5.4, t)); const rise = sunDir(MOONS[0], MOONS[1] + (MOONS[2] - MOONS[1]) * smooth(7, COCK, t)); night.moon.value.set(rise.x, rise.y, rise.z, up * (1 - veil)); night.on.value = smooth(8.2, 11.5, t) * (1 - 0.35 * veil) * (1 - smooth(COCK - 0.5, COCK + 2.8, t)); const cloud = 0.14 * veil
    if (!this.new) { dressed(this.old.garb, () => { this.put(this.tone(this.first, t)); U.uDawn.value.copy(this.dawn0).lerp(rise, smooth(4.6, 8.6, t)).normalize(); U.uCover.value.set(this.cover[0] - 0.05 * smooth(2, 9, t) + cloud, this.cover[1]); U.uEve.value = this.base.uEve * (1 - smooth(0, 5, t)); U.uFall.value = this.base.uFall * (1 - smooth(1, 6, t)); this.old.view.heaven() }); if (t > 9) this.old.view.empty = true; return }
    // к утру светлеет справа, а к концу солнце стоит уже у нас за спиной, там, где весь этот год
    const e = smooth(COCK + 4, END, t); this.put(this.tone(this.last, t)); U.uDawn.value.copy(rise).lerp(sunDir(62, 2), smooth(COCK, COCK + 3, t)).normalize(); if (e > 0) U.uDawn.value.copy(sunDir(62 + 187 * e, 2 + 12 * e)); const c = this.day.uCover.toArray(); U.uCover.value.set(this.cover[0] + (c[0] - this.cover[0]) * smooth(SWAP, END, t) - 0.05 * (1 - smooth(COCK, END, t)) + cloud, c[1]); U.uEve.value = 0; U.uFall.value = (this.face.fall || 0) * smooth(END - 6, END, t); app.view.empty = t < COCK + 1.5; app.view.heaven()
  }

  // ---------------------------------------------------------------- огни
  glow (t, dt) {
    for (const o of [this.old, this.new && this.fresh]) {
      if (!o?.homes) continue; for (const q of o.homes) { const to = t >= q.on && t < (q.off ?? 99) ? q.most : 0; if (Math.abs(q.k - to) < 0.003) q.k = to; else q.k += (to - q.k) * (1 - Math.exp(-dt * (to ? 2.6 : 1.7))); o.ogni.light(q.h, q.k) } o.ogni.step()
    }
    if (this.fresh && this.new) this.fresh.ogni.u.uTone.value.set(1, 0.44 + 0.18 * smooth(NEW, LAST, t), 0.13 + 0.15 * smooth(NEW, LAST, t))
  }
  /** что будет с каждым домом: старый и новый стоят на одном месте, значит, свет не гаснет. Новые зажигаем от старых к краям, всё чаще */
  pair () {
    const mate = (q, list) => list.some(p => Math.hypot(p.h.at.x - q.h.at.x, p.h.at.z - q.h.at.z) < 4); const { old, fresh } = this; const was = old.homes; const now = fresh.homes; for (const q of was) if (!mate(q, now)) q.off = 12.9 + 1.4 * seed(q.h.at.x)
    const news = now.filter(q => !mate(q, was)); for (const q of now) if (!news.includes(q)) { q.on = 0; q.k = q.most } const far = q => Math.min(...was.map(p => Math.hypot(p.h.at.x - q.h.at.x, p.h.at.z - q.h.at.z))); news.sort((a, b) => far(a) - far(b)).forEach((q, i) => { q.on = NEW + (LAST - NEW) * ((i + 0.5) / news.length) ** 0.72 }); now.forEach((q, i) => { q.off = COCK + 1.2 + 4.6 * seed(i + 77) }); this.count = [was.length, now.length, news.length]
  }

  // ---------------------------------------------------------------- новый год
  build () {
    const { app } = this; app.load(this.year).then(() => app.turn(this.year, () => true, true)).then(() => {
      app.kino.ready(); if (app.teams) app.teams.hush = true; this.fresh = {}; this.lights(this.fresh, new Ogni(app.view, LAMPS), 0, 1); this.pair()
      // год вешаем туда, где камера будет, когда он проступит, и повыше: строка под ним не должна уйти за холм
      const { camera } = app; const p = camera.position.clone(); const q = camera.quaternion.clone(); const [e, a] = this.at(21); a.y += 11; camera.position.copy(e); camera.lookAt(a); this.sign = new Sign(app, this.year, this.face.line || 'Деревня N', true); camera.position.copy(p); camera.quaternion.copy(q); camera.updateMatrixWorld(); this.sign.u.uLit.value = 0
      return programs(app.renderer, [this.sign.mesh, ...this.night.sky, ...this.fresh.ogni.meshes], app.scene, camera)
    }).then(() => { const { view } = app; view.empty = true; this.day = twin(garb()); this.here = true }).catch(e => { console.error(e); location.search = '?god=' + this.year })
  }
  swap () {
    const { app, day, face } = this; this.new = true; const end = { ...Object.fromEntries(NAMES.map(n => [n, day[n].toArray()])), uHaze: day.uHaze.toArray(), uShade: day.uShade, uLamp: day.uLamp, uMist: [-7, 5, 0], sky: face.air.day }; const plain = { ...end, sky: face.air.eve }; const night = { ...MOON(plain), uMist: [-7, 5, 0] }
    this.last = [[SWAP, COVER(plain)], [SWAP + 1.8, COVER(plain)], [SWAP + 5.4, night], [COCK - 1, { ...night, uMist: [-7, 5, 0.006] }], [COCK + 3, DAWN(plain)], [COCK + 6.6, ROSE(plain)], [END - 0.2, end], [99, end]]
    for (const n of ['uSail', 'uDrift']) { const a = this.old.garb[n]; if (a?.copy) U[n].value.copy(a); else U[n].value = a } this.night.into(app.view)
  }
  size (w, h) { this.w = w; this.h = h; if (this.old && this.old.view !== this.app.view) this.old.view.size(w, h) }
  draw () { const { app, old } = this; if (this.here && !this.primed) { this.primed = true; app.view.draw() } if (this.new) app.view.draw(); else dressed(old.garb, () => old.view.draw()) }

  /** год тает уже в утреннем небе, поэтому и мазки, на которые он расходится, утренние */
  write (t) { if (!this.sign || this.signed) return; const { u } = this.sign; if (t > COCK && !this.pale) { this.pale = true; u.uSky.value.set(0.78, 0.73, 0.81) } u.uLit.value = smooth(17.6, 20.2, t); const go = smooth(COCK + 1.4, COCK + 5.4, t); u.uGo.value = Math.max(0.3 * (1 - smooth(17.6, 21, t)), go); if (go >= 1) { this.signed = true; this.sign.gone() } }
  finish () {
    const { app } = this; this.fresh.ogni.gone(); this.night.gone(); if (!this.signed) this.sign?.gone(); app.both = null; app.view.empty = false; if (app.teams) app.teams.hush = false; for (const k in this.day) { const a = this.day[k]; if (['uSail', 'uDrift'].includes(k)) continue; if (Array.isArray(a)) U[k].value.forEach((q, i) => q.copy(a[i])); else if (a?.copy && !a.isTexture) U[k].value.copy(a); else U[k].value = a }
    U.uMist.value.set(0, 1, 0, 0); U.uDawn.value.copy(U.uSun.value); U.uFall.value = this.face.fall || 0; app.nebo.renew(); app.view.heaven(); app.lens(LENS); app.rig.put(...PRUD86.map(p => app.kino.spot(p))); document.body.classList.remove('up', 'leap')
  }
}
const angles = d => [Math.atan2(d.x, -d.z), Math.asin(d.y)]

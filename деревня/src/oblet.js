// Облёт дуба: в 1812 году камера подходит к старому дубу, ствол проходит через весь кадр, и слева из-за него выходит уже лето 1837-го. Приём выбрал Андрей 24 декабря 2026.
// Обе деревни стоят рядом в памяти и рисуются в одном кадре: справа от ствола зима, слева лето. Стык лежит на коре и вместе с ней идёт по экрану. Поверх экрана ничего не кладём.
//   PAIRS['1812-1837'] = { by: 'dub' } в perehod.js
import { Pass, T, U, V, clamp, dressed, garb, smooth, target, twin, wear } from './core.js'
import { Sign } from './kraska.js'
import { ease, slide, way } from './nebo.js'
import { look } from './years.js'

const RAD = Math.PI / 180
export const OAK = [-15.5, 19.5]                  // старый дуб стоит во всех годах
const LEAN = V(0.0875, 1, 0.1).normalize()        // куда наклонён ствол
const BARK = 13 * RAD                             // сколько занимает половина ствола, когда камера рядом
// Секунды. NEAR: доехали до дуба, стоим почти на месте, пока собирается новый год; GO: пошли к стволу; IN: ствол закрыл левый край; OUT: ствол ушёл за правый; STAY: камера встала на улице; END: год растаял в небе
const NEAR = 4.6; const GO = 9; const IN = 14; const OUT = 19.5; const STAY = 27.5; const END = 29.6
const FAR = [-29.5, 8, 4.2]; const R = 2.5; const LOW = 1.55      // откуда смотрим на весь дуб; на каком расстоянии от ствола обходим и на какой высоте над землёй
const TURN = [235, 305]; const SPIN = 12          // с какой стороны света заходим и с какой выходим, градусы; с какой скоростью выходим
const STREET = [[6, 8, 5], [14, 50, 6.2]]         // последнее место: с перекрёстка вдоль нарядной улицы, вдали церковь

// что по какую сторону ствола. lat: на сколько метров взгляд проходит правее его середины, up: на какой высоте
const SEAM = /* glsl */`uniform sampler2D uA, uAd, uB, uBd; uniform mat4 uInv; uniform vec3 uFoot, uLean; uniform float uAt;
void main() { vec4 h = uInv * vec4(vUv * 2. - 1., 1., 1.); vec3 d = normalize(h.xyz / h.w - uEye), w = uEye - uFoot, n = cross(d, uLean); float lat = dot(w, n) / length(n), b = dot(d, uLean), up = (dot(uLean, w) - b * dot(d, w)) / max(1. - b * b, 1e-4);
  // край стыка рваный и идёт вдоль волокон коры
  lat += (vn(vec2(lat * 7., up * 1.1)) - .5) * .30 + (vn(vec2(lat * 31. + 5., up * 3.7)) - .5) * .12; float m = smoothstep(-.012, .012, lat - uAt);
  o = mix(textureLod(uB, vUv, 0.), textureLod(uA, vUv, 0.), m); gl_FragDepth = m > .5 ? textureLod(uAd, vUv, 0.).r : textureLod(uBd, vUv, 0.).r; }`

class Seam {
  constructor (foot) { this.foot = foot; this.pass = new Pass(SEAM, { uA: { value: null }, uAd: { value: null }, uB: { value: null }, uBd: { value: null }, uInv: { value: new T.Matrix4() }, uFoot: { value: foot }, uLean: { value: LEAN }, uAt: { value: 0 } }); Object.assign(this.pass.m, { depthTest: true, depthWrite: true, depthFunc: T.AlwaysDepth }); this.rt = null }
  size (w, h) { this.gone(); this.rt = target(w, h, 0) }
  gone () { this.rt?.depthTexture.dispose(); this.rt?.dispose(); this.rt = null }
  /** какая часть ширины кадра нужна каждому году: [где начинается зима, где кончается лето], от 0 до 1 */
  split (camera, at) {
    const y = Math.tan(camera.fov * RAD / 2); const x = y * camera.aspect; const w = camera.position.clone().sub(this.foot); let from = 1; let to = 0
    for (const j of [-1, 0, 1]) for (let i = 0; i <= 64; i++) { const d = V((i / 32 - 1) * x, j * y, -1).applyQuaternion(camera.quaternion).normalize(); const n = d.cross(LEAN); const lat = w.dot(n) / n.length() - at; if (lat > -0.26) from = Math.min(from, (i - 1) / 64); if (lat < 0.26) to = Math.max(to, (i + 1) / 64) }
    return [clamp(from), clamp(to)]
  }
  run (renderer, camera, a, b, at) { const u = this.pass.u; u.uA.value = a.texture; u.uAd.value = a.depthTexture; u.uB.value = b.texture; u.uBd.value = b.depthTexture; u.uAt.value = at; u.uInv.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse); this.pass.run(renderer, this.rt); return this.rt }
}

export class Oblet {
  constructor (app, year) {
    const { rig, camera } = app; this.app = app; this.year = year; this.face = look(year); this.t = 0; this.age = 0; this.rate = 1; this.view = app.view; this.place = null
    const [x, y] = OAK; const { land } = app; this.foot = V(x, land.height(x, -y), -y); this.low = q => land.height(q.x, q.z) + LOW
    // к дубу: дугой над крышами, как обычный переезд
    const d = camera.getWorldDirection(V(0, 0, 0)); this.az0 = Math.atan2(d.x, -d.z); this.el0 = Math.asin(d.y); const far = V(FAR[0], land.height(FAR[0], -FAR[1]) + FAR[2], -FAR[1]); rig.glide = null; rig.ride(far, this.foot, false); this.ride = rig.glide.at; rig.glide = null; this.far = far.clone()
    const f = far.clone().sub(this.foot); this.r0 = this.r = Math.hypot(f.x, f.z); this.v = 0; this.b0 = Math.atan2(f.x, -f.z); if (this.b0 < 0) this.b0 += 2 * Math.PI
    // улица
    const [p, at] = STREET.map(([a, b, c]) => V(a, c, -b)); this.end = p; this.at = at
    app.both = this; document.body.classList.add('up', 'leap'); app.music?.(year, 'in'); app.sound?.turn(year)
  }
  hurry () { this.rate = 1.6 }

  move (dt) {
    // тяжёлый кадр не должен превращаться в рывок: камера идёт ровно, пусть и медленнее
    dt = Math.min(dt, 0.05) * this.rate; const was = this.t; let t = was + dt; this.age += dt; if (was < NEAR - 1.2 && t >= NEAR - 1.2) this.build(); if (t > GO && !this.here) t = Math.max(was, GO); this.t = t = Math.min(t, END); if (was < OUT && t >= OUT) this.leave()
    if (t < NEAR) this.go(t); else if (t < OUT) this.round(t, dt); else this.street(t); this.write(t); const { camera, rig } = this.app; rig.pos.copy(camera.position); camera.updateMatrixWorld()
    if (t < END) return true; this.finish(); return false
  }
  see (az, el) { const { camera } = this.app; camera.up.set(0, 1, 0); camera.lookAt(way(az, el, v).add(camera.position)) }

  // ---------------------------------------------------------------- движение
  go (t) {
    const { camera } = this.app; const az1 = this.b0 - Math.PI; const turn = Math.atan2(Math.sin(az1 - this.az0), Math.cos(az1 - this.az0)); const k = ease(clamp(t / (NEAR - 0.5))); camera.position.copy(this.ride(t / NEAR)); this.see(this.az0 + turn * k, this.el0 + (4 * RAD - this.el0) * k)
  }
  // вокруг дуба: b сторона света от него до камеры, r расстояние, rel насколько ствол левее (меньше нуля) или правее середины кадра
  side () { const { camera } = this.app; return Math.atan(Math.tan(camera.fov * RAD / 2) * camera.aspect) }
  turn (t) {
    const half = this.side(); const a = -half - 2 * RAD; const z = half + BARK + 5 * RAD; const b = slide(this.b0, 0, TURN[1] * RAD, SPIN * RAD, OUT - GO - 2.5, Math.max(0, t - GO - 2.5)); const rel = t < IN ? slide(0, 0, a, 0, IN - GO - 0.6, Math.max(0, t - GO - 0.6)) : slide(a, 0, z, 17 * RAD, OUT - IN, t - IN); return [b, rel, b - Math.PI - rel]
  }
  round (t, dt) {
    const { camera } = this.app
    if (t <= GO) { this.v += (0.42 * clamp((this.r - this.r0 + 5) / 3) - this.v) * Math.min(1, dt * 1.2); this.r -= this.v * dt; this.r1 = this.r; this.t1 = t } const r = t <= GO ? this.r : slide(this.r1, -this.v, R, 0, IN - 0.4 - this.t1, t - this.t1); const [b, , az] = this.turn(t); const near = smooth(this.r0 - 1, 6, r)
    const p = camera.position.set(this.foot.x + r * Math.sin(b), 0, this.foot.z - r * Math.cos(b)); p.y = this.far.y + (this.low(p) - this.far.y) * near; const hand = smooth(NEAR, NEAR + 2, t) * (1 - smooth(GO, GO + 3, t)); this.see(az + 0.006 * Math.sin(this.age * 0.6) * hand, (4 - 5 * near) * RAD + 0.004 * Math.sin(this.age * 0.83) * hand)
  }
  leave () {
    // из-за дуба вокруг кроны, над пустым двором и к улице; скорость и поворот на стыке те же, что были у ствола
    const e = 0.01; const place = t => { const [b, , az] = this.turn(t); return [V(this.foot.x + R * Math.sin(b), 0, this.foot.z - R * Math.cos(b)), az] }; const [p0, a0] = place(OUT); const [q, a1] = place(OUT - e); p0.y = this.low(p0); q.y = p0.y; const dir = p0.clone().sub(q); const speed = dir.length() / e; dir.normalize(); this.app.rig.solve(this.end)
    this.path = new T.CubicBezierCurve3(p0, p0.clone().addScaledVector(dir, 6.5), V(9, 0, -25), this.end.clone()); this.path.v2.y = this.end.y; this.path.v1.y = p0.y; this.s0 = speed / (3 * 6.5); this.az1 = a0; this.w1 = (a0 - a1) / e; const d = this.at.clone().sub(this.end).normalize(); const az = Math.atan2(d.x, -d.z); this.az2 = a0 + Math.atan2(Math.sin(az - a0), Math.cos(az - a0)); this.el2 = Math.asin(d.y)
    this.app.music?.(this.year, 'down'); this.old.view.gone(); this.old = null; this.seam.gone(); this.seam.pass.m.dispose(); this.app.tidy?.()
  }
  street (t) { const T1 = STAY - OUT; const u = clamp(slide(0, this.s0, 1, 0, T1, t - OUT)); this.path.getPoint(u, this.app.camera.position); this.see(slide(this.az1, this.w1, this.az2, 0, T1, t - OUT), -1 * RAD + (this.el2 + RAD) * ease(clamp((t - OUT) / T1))) }

  // ---------------------------------------------------------------- новый год собирается, пока камера смотрит на дуб; старый при этом рисуется в своём свете
  build () {
    const { app } = this; const fail = e => { console.error(e); location.search = '?god=' + this.year }
    app.load(this.year).then(() => { this.old = { view: app.view, garb: garb() }; wear(twin(this.old.garb)); return app.turn(this.year, () => true, true) }).then(() => { this.seam = new Seam(this.foot); this.seam.size(this.w, this.h); app.kino.ready(); this.here = true }).catch(fail)
  }
  size (w, h) { this.w = w; this.h = h; if (this.old && this.old.view !== this.app.view) this.old.view.size(w, h); if (this.here && this.old) this.seam.size(w, h) }
  draw () {
    const { app, old, t } = this; const { camera, renderer } = app; if (!this.w) this.size(renderer.domElement.width, renderer.domElement.height); if (!old) return app.view.draw(); if (!this.here || t < IN) return dressed(old.garb, () => old.view.draw())
    const edge = this.turn(t)[1] - this.side(); const at = -0.3 + 0.6 * smooth(IN + 0.6, OUT - 1.4, t) + 0.8 * smooth(-12 * RAD, -8 * RAD, edge);      // правый край ствола ушёл из кадра: зимы больше нет и в развилке
    const [from, to] = this.seam.split(camera, at); if (to <= 0) return dressed(old.garb, () => old.view.draw()); if (from >= 1) return app.view.draw()
    let a; dressed(old.garb, () => { a = old.view.shoot(from, 1) }); const b = app.view.shoot(0, to); app.view.oil(this.seam.run(renderer, camera, a, b, at))
  }

  // год встаёт в летнем небе над улицей и тает
  write (t) {
    if (t < OUT + 1.5) return
    if (!this.sign) { const { camera } = this.app; const p = camera.position.clone(); const q = camera.quaternion.clone(); camera.position.copy(this.end); camera.lookAt(this.at); this.sign = new Sign(this.app, this.year, this.face.line || 'Деревня N', this.face.cream); camera.position.copy(p); camera.quaternion.copy(q)
      // правее, выше и мельче обычного: там чистое небо, посередине год закрывают крыши; проступает, когда камера уже миновала ближнюю избу
      const h = this.sign.mesh.geometry.attributes.position; const d = this.at.clone().sub(this.end).setY(0).normalize(); const wide = 2000 * Math.tan(camera.fov * RAD / 2) * camera.aspect; const side = Math.min(420, Math.max(0, wide / 2 - this.sign.high * 0.9)); const less = 0.86; const high = this.sign.high; const at = [0, 1].map(k => [h.getX(k), h.getZ(k)]); const mid = [(at[0][0] + at[1][0]) / 2, (at[0][1] + at[1][1]) / 2]; for (let i = 0; i < 4; i++) h.setXYZ(i, mid[0] + (h.getX(i) - mid[0]) * less - d.z * side, h.getY(i) + 142 + (i < 2 ? high * (1 - less) : 0), mid[1] + (h.getZ(i) - mid[1]) * less + d.x * side); h.needsUpdate = true
    }
    const { u } = this.sign; const go = clamp((t - 27.4) / (END - 27.4)); u.uLit.value = smooth(OUT + 3.4, OUT + 5.4, t); u.uGo.value = Math.max(0.3 * (1 - smooth(OUT + 3.6, OUT + 5.8, t)), go)
  }
  finish () { const { app } = this; app.both = null; this.sign?.gone(); app.rig.put(this.end, this.at); document.body.classList.remove('up', 'leap') }
}
const v = V(0, 0, 0)

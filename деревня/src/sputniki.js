// Спутники неба: что видно, пока камера смотрит вверх между ответом и его последствиями (nebo.js). Андрей, 28 декабря 2026: «к концу века надоедает этот переход», «далеко от этого не отходить, просто как-то разнообразить».
// Поэтому дорога через небо прежняя, а у каждого года в ней своё:
//   1800  облака загораются закатом, как и было: здесь зритель видит это впервые
//   1812  взгляд поднимается невысоко, навстречу метели, и возвращается раньше
//   1861  с колокольни снимается стая голубей, камера ведёт её через небо
//   1873  взгляд не уходит к зениту, а идёт низко вдоль облаков к садящемуся солнцу
//   1898  закат догорает, проступают звёзды и остаются на вечер
// В 1886-м неба нет вовсе (listy86.js), в 1837-м нет вопроса.
import { T, U, V, clamp, mat, rng, smooth, still } from './core.js'

/** up, hold, down: секунды вверх, в небе, вниз; top: на сколько градусов поднять взгляд; to: через какую сторону света пройти, градусы от севера ('sun': через солнце); snow: насколько густо метёт; flock: откуда снимается стая [x, y, высота]; stars: сила звёзд; clear: насколько к ночи расходятся облака */
export const MANNER = {
  1812: { up: 2.3, hold: 0.9, down: 4.1, top: 42, snow: 1.35 },
  1861: { up: 2.9, hold: 2.0, flock: [-13, 86, 19] },
  1873: { up: 2.8, hold: 1.6, top: 25, to: 'sun' },
  1898: { up: 2.6, hold: 2.3, top: 50, stars: 1, clear: -0.17 }
}

// ---------------------------------------------------------------- стая голубей
// Птица: x вперёд, y вверх, z вправо, метры. aM: какое крыло (-1, 0, 1). Туловище и два крыла из двух частей, маховые концом назад
const BIRD = (() => {
  const p = []; const n = []; const m = []; const tone = []; const tri = (a, b, c, s, t) => { const u = V(...b).sub(V(...a)); const w = V(...c).sub(V(...a)); const q = u.cross(w).normalize(); for (const v of [a, b, c]) { p.push(...v); n.push(q.x, q.y, q.z); m.push(s); tone.push(t) } }
  const ring = [[0.17, 0.020], [0.10, 0.050], [-0.02, 0.062], [-0.13, 0.036], [-0.19, 0.012]]; const at = (i, k) => { const [x, r] = ring[i]; const a = k * Math.PI / 3; return [x, r * Math.sin(a), r * Math.cos(a)] }
  for (let i = 0; i < 4; i++) for (let k = 0; k < 6; k++) { const [a, b, c, d] = [at(i, k), at(i, k + 1), at(i + 1, k), at(i + 1, k + 1)]; tri(a, b, c, 0, i ? 0 : 1); tri(b, d, c, 0, i ? 0 : 1) }
  tri([-0.16, 0, 0.018], [-0.16, 0, -0.018], [-0.32, 0.004, 0.075], 0, 1); tri([-0.16, 0, -0.018], [-0.32, 0.004, -0.075], [-0.32, 0.004, 0.075], 0, 1)
  for (const s of [-1, 1]) { const w = (x, z) => [x, 0.018, z * s]; tri(w(0.09, 0.03), w(0.12, 0.17), w(-0.08, 0.17), s, 0); tri(w(0.09, 0.03), w(-0.08, 0.17), w(-0.09, 0.03), s, 0); tri(w(0.12, 0.17), w(0.02, 0.36), w(-0.08, 0.17), s, 1); tri(w(0.02, 0.36), w(-0.09, 0.30), w(-0.08, 0.17), s, 1) }
  return [p, n, m, tone]
})()
const BIRD_V = /* glsl */`in vec3 position, aN; in vec2 aM; in vec4 iAt, iGo, iC; out vec3 vP, vN, vC;
void main() { vec3 p = position, n = aN, F = normalize(iGo.xyz), S = normalize(cross(F, vec3(0., 1., 0.))), O = cross(S, F); float k = iGo.w; vec3 s = S * cos(k) - O * sin(k); O = O * cos(k) + S * sin(k); S = s;
  if (aM.x != 0.) { float z = abs(p.z), i = min(z, .17), o = max(z - .17, 0.), a = iAt.w, b = a * 1.35 - .12; p.y += i * sin(a) + o * sin(b); p.z = aM.x * (i * cos(a) + o * cos(b)); float t = (z > .17 ? b : a) * aM.x; n = vec3(n.x, n.y * cos(t) - n.z * sin(t), n.y * sin(t) + n.z * cos(t)); }
  vP = uEye + iAt.xyz + (F * p.x + O * p.y + S * p.z) * 1.12; vN = normalize(F * n.x + O * n.y + S * n.z); vC = iC.rgb * mix(1., iC.w, aM.y); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`
// снизу крыло просвечивает: против неба птица не чёрная
const BIRD_F = /* glsl */`in vec3 vP, vN, vC; out vec4 o; void main() { vec3 n = normalize(vN), E = normalize(uEye - vP); if (dot(n, E) < 0.) n = -n; vec3 c = vC * (uSunC * (.62 * sat(dot(n, uSun)) + .30 * sat(-dot(n, uSun))) + mix(uLowC, uSkyC, n.y * .5 + .5) * 1.1); o = vec4(toS(curve(c)), 1.); }`
const COATS = [[0.72, 0.70, 0.66, 0.92], [0.72, 0.70, 0.66, 0.92], [0.66, 0.64, 0.62, 0.55], [0.20, 0.24, 0.31, 0.45], [0.24, 0.27, 0.33, 0.50], [0.40, 0.22, 0.14, 0.70]]
const N = 54; const TAU = 6.2832; const p0 = V(0, 0, 0); const p1 = V(0, 0, 0); const p2 = V(0, 0, 0); const q = V(0, 0, 0)

class Staya {
  /** lead(t, v): где середина стаи относительно глаз в секунду t */
  constructor (scene, lead) {
    const [p, n, m, tone] = BIRD; const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(p), 3)); g.setAttribute('aN', new T.BufferAttribute(new Float32Array(n), 3)); g.setAttribute('aM', new T.BufferAttribute(new Float32Array(m.flatMap((s, i) => [s, tone[i]])), 2))
    const r = rng(1861); this.lead = lead; this.birds = Array.from({ length: N }, () => ({ late: 1.1 * r() ** 1.4, a: r() * TAU, b: r() * TAU, c: r() * TAU, far: 0.35 + 0.65 * Math.sqrt(r()), v: 0.8 + 0.4 * r(), beat: 7.4 + 1.8 * r() }))
    this.at = new T.InstancedBufferAttribute(new Float32Array(N * 4), 4); this.go = new T.InstancedBufferAttribute(new Float32Array(N * 4), 4); for (const x of [this.at, this.go]) x.setUsage(T.DynamicDrawUsage); g.setAttribute('iAt', this.at); g.setAttribute('iGo', this.go)
    g.setAttribute('iC', new T.InstancedBufferAttribute(new Float32Array(this.birds.flatMap(() => { const c = COATS[Math.floor(r() * COATS.length)]; const k = 0.88 + 0.24 * r(); return [c[0] * k, c[1] * k, c[2] * k, c[3]] })), 4)); g.instanceCount = N; this.mesh = still(g, mat(BIRD_V, BIRD_F), 86); scene.add(this.mesh)
  }
  /** вся стая разом сворачивает и растягивается, каждый держит своё место внутри и чуть опаздывает */
  where (b, t, out) { const s = t - b.late; this.lead(s, out); const wide = 0.55 + 0.45 * smooth(0.4, 3.2, s); const R = 5.2 * b.far * wide; const w = 0.62 * b.v; return out.add(q.set(R * Math.sin(w * s + b.a) + 1.1 * Math.sin(1.7 * s + b.c), 0.50 * R * Math.sin(0.83 * w * s + b.b) + 0.6 * Math.sin(1.3 * s + b.a), R * Math.cos(0.91 * w * s + b.c))) }
  step (t) {
    this.birds.forEach((b, i) => {
      this.where(b, t, p0); this.where(b, t - 0.06, p1); this.where(b, t + 0.06, p2); const d = p2.clone().sub(p1); const ahead = this.where(b, t + 0.5, V(0, 0, 0)).sub(p0); const flat = Math.hypot(d.x, d.z) * Math.hypot(ahead.x, ahead.z) || 1; const bank = clamp((d.x * ahead.z - d.z * ahead.x) / flat * 1.3, -0.9, 0.9)
      // машут рывками, между ними скользят, подняв крылья
      const rest = smooth(0.55, 0.85, Math.sin(t * 0.8 * b.v + b.c)); const flap = 0.12 + 0.85 * Math.sin(t * b.beat * TAU * 0.62 + b.a); this.at.setXYZW(i, p0.x, p0.y, p0.z, flap * (1 - rest) + 0.38 * rest); d.normalize(); this.go.setXYZW(i, d.x, d.y, d.z, bank)
    }); this.at.needsUpdate = this.go.needsUpdate = true
  }
  gone () { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose() }
}

// ---------------------------------------------------------------- звёзды: зажигаются по одной, там, где между облаками темно. Самые яркие первыми
const STARS = 1500
const STAR_V = /* glsl */`in vec4 iS; uniform float uOn; out vec2 vQ; out vec3 vT; void main() { int v = gl_VertexID; vQ = vec2(v == 1 || v == 2 ? 1. : -1., v > 1 ? 1. : -1.); vec3 d = iS.xyz; float r = .0016 + .0036 * iS.w * iS.w;
  vec3 X = normalize(cross(vec3(0., 1., 0.), d)), Y = cross(d, X); vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * (d + (X * vQ.x + Y * vQ.y) * r), 1.); gl_Position = p.xyww; gl_Position.z *= .99998;
  float dark = 1. - smoothstep(.22, .44, dot(dome(d), vec3(.3, .55, .15))), on = smoothstep(.75 * (1. - iS.w), .75 * (1. - iS.w) + .25, uOn); vT = mix(vec3(.62, .74, 1.), vec3(1., .86, .66), fract(iS.w * 7.3)) * on * dark * (.42 + 1.25 * iS.w) * smoothstep(.04, .30, d.y) * (.80 + .20 * sin(uTime * (1.3 + 3. * iS.w) + iS.w * 60.)); }`
const STAR_F = 'in vec2 vQ; in vec3 vT; out vec4 o; void main() { float d = length(vQ); if (d > 1.) discard; o = vec4(vT * (1. - d) * (1. - d * .4), 0.); }'
const ADD = { depthWrite: false, transparent: true, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor }
class Zvyozdy {
  constructor (view) {
    const r = rng(98); const a = new Float32Array(STARS * 4); for (let i = 0; i < STARS; i++) { const az = r() * TAU; const y = 0.03 + 0.95 * r(); const c = Math.sqrt(1 - y * y); a.set([Math.sin(az) * c, y, -Math.cos(az) * c, r() ** 1.7], i * 4) }
    const g = new T.InstancedBufferGeometry(); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('position', new T.BufferAttribute(new Float32Array(12), 3)); g.setAttribute('iS', new T.InstancedBufferAttribute(a, 4)); g.instanceCount = STARS
    this.on = { value: 0 }; const m = mat(STAR_V, STAR_F, { uniforms: { uOn: this.on }, ...ADD }); this.list = [still(g, m, 87), still(g, m, 87)]; view.scene.add(this.list[0]); view.glass.add(this.list[1]); this.set(0)
  }
  set (k) { this.on.value = k; for (const m of this.list) m.visible = k > 0.003 }
  gone () { for (const m of this.list) m.removeFromParent(); this.list[0].geometry.dispose(); this.list[0].material.dispose() }
}

// ---------------------------------------------------------------- всё вместе: nebo.js зовёт go, потом step каждый кадр
const STORM = V(5.2, -2.2, 2.4)
export class Sputniki {
  constructor (app) { this.app = app; this.flock = null; this.stars = null; this.k = 0 }
  /** back: год тот же, вернуть ему облака. Когда пришёл другой год, у него уже свои */
  gone (back = false) { if (back) this.star(0); this.flock?.gone(); this.stars?.gone(); this.flock = this.stars = null; this.k = 0; this.calm() }
  calm () { if (this.wind) { this.wind = false; this.app.wind = null; U.uGust.value.set(0, 0, 0) } }

  /** n: само движение (nebo.js), m: строка из MANNER */
  go (n, m) {
    this.n = n; this.m = m; const { app } = this; this.flock?.gone(); this.flock = null
    if (m.stars && !this.stars) { this.stars = new Zvyozdy(app.view); this.cover = U.uCover.value.y }
    if (m.flock) {
      const [x, y, h] = m.flock; const nest = V(x, app.land.height(x, -y) + h, -y).sub(n.from); const L = n.length; const [t1, t2] = [n.up + n.hold * 0.6, L]
      // сначала стая у колокольни, потом в кадре, ходит по нему из стороны в сторону. Когда взгляд опускается, она остаётся в небе и уходит
      this.flock = new Staya(app.view.scene, (t, v) => { const [az, el] = n.gaze(clamp(t, 0, L)); const out = smooth(t1, t2, t); const [, e1] = n.gaze(t1); const a = az + 0.17 * Math.sin(t * 0.95 - 0.6) + 0.30 * out; const e = Math.max(el, el + (e1 - el) * out) + 0.10 * Math.sin(t * 1.25 + 0.8); const d = 17 + 3 * Math.sin(t * 0.7) + 40 * out * out; v.set(Math.sin(a) * Math.cos(e) * d, Math.sin(e) * d, -Math.cos(a) * Math.cos(e) * d); return v.lerp(nest, 1 - smooth(-0.9, 2.3, t)) })
    }
  }
  /** t: секунда движения, eve: каким станет вечер (0 назад, в день) */
  step (t, eve) {
    const { m, n } = this; const L = n.length
    if (this.flock) { this.flock.step(t); if (t >= L) { this.flock.gone(); this.flock = null } }
    if (m.stars) this.star(eve ? Math.max(this.k, m.stars * smooth(n.up * 0.9, n.up + n.hold + n.down * 0.55, t)) : this.k * (1 - smooth(0.2, 2, t)))
    if (m.snow) { const k = smooth(0.2, n.up, t) * (1 - smooth(n.up + n.hold + n.down * 0.25, L, t)); U.uFall.value += (m.snow - U.uFall.value) * k; if (!this.wind) { this.wind = true; this.app.wind = V(0, 0, 0) } this.app.wind.set(0.55, -1.25, 0.3).lerp(STORM, k); U.uGust.value.copy(STORM).multiplyScalar(k); if (t >= L) this.calm() }
  }
  star (k) { if (!this.stars || k === this.k) return; this.k = k; this.stars.set(k); U.uCover.value.y = this.cover + (this.m.clear || 0) * k; this.app.view.heaven() }
  /** вне движения звёзды гаснут вместе с вечером */
  rest (k) { if (this.stars && this.k > k) this.star(Math.max(0, k)) }
}

// Гроза вокруг последнего хоровода (horovod.js): молнии, стая, лодка без гребца, дым над погасшим костром, первый дождь.
// Всё, как и праздник, ставится по секунде кадра. Метры карты: x на восток, y на север.
//   const g = new Groza(app); g.light(true); g.step(t, age, { wind, smoke, rain, bolt })   // bolt: [номер молнии, сила] или null
import { T, U, V, clamp, mat, programs, quads, rng, smooth, still, table } from './core.js'
import { Liven } from './liven.js'
import { PARAD } from './pobelka.js'
import { Piece, Veil } from './podvizh.js'
import { smoke } from './strokes.js'
import { SOLID_F } from './village.js'

const GLOW = { depthWrite: false, transparent: true, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor }
const NUMBER = 'int dabId() { return gl_VertexID >> 2; } vec2 dabCorner() { int k = gl_VertexID & 3; return vec2(k == 1 || k == 2 ? 1. : -1., k > 1 ? 1. : -1.); }\n'

// ---------------------------------------------------------------- молния: ломаная от тучи до земли с отростками. Каждый отрезок рисуется дважды: сияние и сама нить
const FAR = 760; const LINKS = 208      // метров до неё; отрезков в одной молнии
const BOLT_V = NUMBER + /* glsl */`uniform sampler2D uSet; uniform vec4 uForce; out vec2 vQ; out vec2 vK; void main() {
  int i = dabId(), s = i >> 1, row = int(uForce.x); bool thin = (i & 1) == 1; vec2 c = dabCorner(); vec4 A = texelFetch(uSet, ivec2(s * 2, row), 0), B = texelFetch(uSet, ivec2(s * 2 + 1, row), 0); vQ = c; vK = vec2(uForce.y * B.w, thin ? 1. : 0.); if (uForce.y < .004 || A.w <= 0.) { gl_Position = vec4(2., 2., 2., 1.); return; }
  vec3 D = normalize(B.xyz - A.xyz), M = mix(A.xyz, B.xyz, c.x * .5 + .5), E = normalize(uEye - M), X = normalize(cross(D, E)); float d = distance(M, uEye), w = max(A.w * (thin ? 1. : 15.), uPx * d * (thin ? 1.1 : 7.)); gl_Position = projectionMatrix * viewMatrix * vec4(M + D * c.x * w * .4 + X * c.y * w, 1.); }`
const BOLT_F = 'in vec2 vQ; in vec2 vK; out vec4 o; void main() { float a = 1. - abs(vQ.y); if (vK.y > .5) o = vec4(vec3(1.25, 1.22, 1.35) * vK.x * smoothstep(0., .55, a), 0.); else o = vec4(vec3(.16, .20, .42) * vK.x * a * a * smoothstep(1., .5, abs(vQ.x)), 0.); }'

// три молнии: куда бьёт (азимут от севера вправо, радианы), с какой высоты, насколько косо
const STRIKES = [{ az: -0.74, high: 0.76, lean: -0.12, seed: 7 }, { az: -0.26, high: 0.82, lean: 0.15, seed: 23 }, { az: -0.52, high: 0.92, lean: 0.07, seed: 40 }]
function draw () {
  const a = new Float32Array(STRIKES.length * LINKS * 8); STRIKES.forEach(({ az, high, lean, seed }, row) => {
    const r = rng(seed); let at = row * LINKS * 8; const dir = [Math.sin(az), Math.cos(az)]; const side = [dir[1], -dir[0]]
    const put = (p, q, w, k) => { const P = ([u, h]) => [dir[0] * FAR + side[0] * u, h, -(dir[1] * FAR + side[1] * u)]; if (at < (row + 1) * LINKS * 8) { a.set([...P(p), w, ...P(q), k], at); at += 8 } }
    const crack = (p, q, deep, rough) => { let L = [p, q]; for (let i = 0; i < deep; i++) { const M = []; for (let j = 0; j < L.length - 1; j++) { const [u, v] = [L[j], L[j + 1]]; const dx = v[0] - u[0]; const dy = v[1] - u[1]; const k = 0.5 + 0.24 * (r() - 0.5); const s = rough * (r() - 0.5) * 2; M.push(u, [u[0] + dx * k - dy * s, u[1] + dy * k + dx * s * 0.5]) } M.push(L.at(-1)); L = M; rough *= 0.86 } return L }
    const H = FAR * high; const trunk = crack([-lean * FAR, H], [0, -14], 6, 0.15); for (let i = 0; i < trunk.length - 1; i++) put(trunk[i], trunk[i + 1], 1.15, 1)
    for (let b = 0; b < 8; b++) { const i = 5 + Math.floor(r() * 44); const p = trunk[i]; const s = r() < 0.5 ? -1 : 1; const l = H * (0.14 + 0.22 * r()) * (1 - i / 90); const q = [p[0] + s * l * (0.5 + 0.6 * r()), p[1] - l]; const L = crack(p, q, 4, 0.17); for (let j = 0; j < L.length - 1; j++) put(L[j], L[j + 1], 0.75 * (1 - j / 18), 0.62 * (1 - j / 17)) }
  }); return table(a, LINKS * 2)
}

// ---------------------------------------------------------------- стая: первый гром поднял галок с церкви и с ветел, уходят низко над лугом к последнему свету
const FLOCK = 46; const RISE = 42.2
const BIRD_V = NUMBER + /* glsl */`uniform float uFly; out vec4 vC; void main() { int i = dabId(), n = i >> 1; float side = (i & 1) == 0 ? 1. : -1.; vec2 c = dabCorner(); vec3 r = h13(float(n) * 1.71 + 2.3), z = h13(float(n) * 2.93 + 7.1); float t = uFly - 1.9 * r.x * r.x; if (uFly < 0. || t < 0. || uFly > 30.) { gl_Position = vec4(2., 2., 2., 1.); return; }
  // взлёт рывком, потом круг и прочь
  float v = 7.6 + 2.2 * z.x, go = v * (t - 1.2 * (1. - exp(-t / 1.2))); vec3 O = vec3(mix(-24., 6., r.y), 0., mix(12., 34., r.z)); if (n % 3 == 0) O = vec3(-24. + 9. * (r.y - .5), 9., -92. + 6. * (r.z - .5)); vec3 D = normalize(vec3(-.93, 0., .10 + .30 * (z.y - .5)));
  float turn = 2.4 * exp(-t * .30) * sin(t * .55 + z.z * 2.); vec3 F = normalize(D + vec3(D.z, 0., -D.x) * turn * .6), P = O + D * go + vec3(D.z, 0., -D.x) * (6. * sin(t * .55 + z.z * 2.) * exp(-t * .12)) + vec3(0., 4.5 + (7. + 9. * z.y) * (1. - exp(-t * .42)) + .7 * sin(t * 1.7 + r.x * 6.), 0.);
  float beat = (n % 3 == 0 ? 8.6 : 11.) + 3. * r.z, a = .15 + .80 * sin(uTime * beat + r.x * 40.) * (.55 + .45 * sin(t * .9 + z.x * 9.)); vec3 S = normalize(cross(F, vec3(0., 1., 0.))) * side, W = S * cos(a) + vec3(0., 1., 0.) * sin(a); float u = c.x * .5 + .5, big = .66 + .16 * r.y;
  P += W * u * big * 1.05 + F * (c.y * big * .34 * (1. - .72 * u) - u * u * big * .22); vec3 dark = vec3(.018, .016, .022) + uSkyC * .06; vC = vec4(toS(curve(mix(dark, haze(dark, P), .5))), 1.); gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.); }`
const FLAT_F = 'in vec4 vC; out vec4 o; void main() { o = vC; }'

// лодку оторвало от мостков, её сносит мимо нас: [секунда, x, y, куда носом, градусы от востока против солнца]
const DRIFT = [[0, 18, -66, 168], [40, 13, -68.5, 172], [64, 4.5, -70.6, 186], [88, -9.5, -69.4, 204], [112, -21.5, -67.4, 200], [130, -30.5, -65.4, 192], [150, -37, -63.8, 176], [175, -40, -63, 170]]
const curve = (list, t, k) => { let i = list.findIndex(q => q[0] > t); if (i < 0) return list.at(-1)[k]; if (!i) return list[0][k]; const p = j => list[clamp(j, 0, list.length - 1)]; const [a, b] = [list[i - 1], list[i]]; const h = b[0] - a[0]; const u = (t - a[0]) / h; const m = j => { const [l, r] = [p(j - 1), p(j + 1)]; return j <= 0 || j >= list.length - 1 ? 0 : (r[k] - l[k]) / (r[0] - l[0]) }; const [ma, mb] = [m(i - 1) * h, m(i) * h]; const uu = u * u; const uv = uu * u; return (2 * uv - 3 * uu + 1) * a[k] + (uv - 2 * uu + u) * ma + (3 * uu - 2 * uv) * b[k] + (uv - uu) * mb }
export { curve, STRIKES }

export class Groza {
  constructor (app, [fx, fy]) {
    this.app = app; const { land, view, scene } = app; const h = land.height(fx, -fy); this.force = { value: new T.Vector4(0, 0, 0, 0) }; this.fly = { value: -1 }
    const bolt = mat(BOLT_V, BOLT_F, { ...GLOW, uniforms: { uSet: { value: draw() }, uForce: this.force } }); const bird = mat(BIRD_V, FLAT_F, { uniforms: { uFly: this.fly } }); const bq = quads(LINKS * 2); const fq = quads(FLOCK * 2)
    this.dym = smoke([[fx, fy, h + 0.4], [fx + 0.2, fy, h + 0.5]], 1.15); this.puff = this.dym.material.uniforms.uPuff; this.veil = new Veil(land, SOLID_F); this.lodka = new Piece(app.goods, 'lodka', this.veil, null, true); this.boat = this.veil.meshes; const G = view.paint?.G || {}; this.liven = new Liven(G, [V(0, -60, 0), V(1, -60, 0)], 0.1)
    this.own = [still(bq, bolt, 7), still(fq, bird, 70), this.dym]; this.wet = [still(bq, bolt, 7), still(fq, bird, 70)]; scene.add(...this.own, ...this.boat, this.liven.rain, this.liven.splash); 
    // та же лодка в воде
    const m = this.lodka.mesh.material.clone(); m.defines = { MIRROR: 1 }; m.uniforms = this.lodka.mesh.material.uniforms; this.under = still(this.lodka.g, m, 14); view.glass.add(...this.wet, this.under); this.light(false)
  }
  async ready () { const { app } = this; if (this.warm) return; this.warm = true; await programs(app.renderer, [...this.own, ...this.boat, this.liven.rain, this.liven.splash], app.scene, app.camera) }
  light (on) { this.on = on; for (const m of [...this.own, ...this.wet]) m.visible = on; this.puff.value = 0; this.force.value.y = 0; this.fly.value = -1; this.under.visible = on; if (!on) { this.lodka.hide(); if (this.rained) { PARAD.uLiven.value.x = 0; this.rained = false } this.liven.rain.visible = this.liven.splash.visible = false } }

  step (t, age, { smoke, rain, wind, bolt }) {
    if (!this.on) return; const { land } = this.app; this.puff.value = smoke; this.dym.visible = smoke > 0.01; this.fly.value = t - RISE; const flying = t > RISE && t < RISE + 30; this.own[1].visible = this.wet[1].visible = flying
    const lit = !!bolt && bolt[1] > 0.004; this.own[0].visible = this.wet[0].visible = lit; if (lit) { const { x, z } = this.app.camera.position; this.force.value.set(bolt[0], bolt[1], x, z) }
    const [x, y, deg] = [1, 2, 3].map(k => curve(DRIFT, t, k)); const a = deg * Math.PI / 180; const [c, s] = [Math.cos(a), Math.sin(a)]; const roll = (0.018 + 0.05 * wind) * Math.sin(age * 1.25); const pitch = (0.008 + 0.022 * wind) * Math.sin(age * 0.9 + 1)
    const f = V(c, pitch, -s).normalize(); const up = V(0, 1, 0).addScaledVector(V(-s, 0, -c), roll).normalize(); const l = up.clone().cross(f).normalize(); this.lodka.pose(V(x, land.water + 0.02 * Math.sin(age * 0.8) * (1 + wind), -y), f, l, up); this.lodka.far(this.app.camera.position); this.under.matrix.copy(this.lodka.mesh.matrix); this.under.matrixWorldNeedsUpdate = true
    if (rain > 0.004 || this.rained) { this.rained = true; PARAD.uLiven.value.x = rain; this.liven.step(age, 0) }
  }
}

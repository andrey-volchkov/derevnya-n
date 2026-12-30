// Приметы далёкой грозы вокруг последнего хоровода (horovod.js): ласточки над самой водой, галки, которые снялись с крыш, пустая лодка, круги от первых капель.
// Самой грозы здесь нет: туча и зарницы в ней рисуются вместе с небом (strokes.js, heaven).
// Всё, как и праздник, ставится по секунде кадра. Метры карты: x на восток, y на север.
//   const g = new Groza(app); g.light(true); g.step(t, age, { wind, rain, drop })   // drop: сколько секунд прошло с последней ноты
import { T, U, V, clamp, mat, programs, quads, still } from './core.js'
import { kamysh } from './bereg.js'
import { Liven } from './liven.js'
import { PARAD } from './pobelka.js'
import { Piece, Veil } from './podvizh.js'
import { SOLID_F } from './village.js'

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

// ---------------------------------------------------------------- стая: галки молча снялись с церкви и с ветел и уходят прочь от тучи. Людям ещё ничего не видно
const FLOCK = 46; const RISE = 36.6
const BIRD_V = NUMBER + /* glsl */`uniform float uFly; out vec4 vC; void main() { int i = dabId(), n = i >> 1; float side = (i & 1) == 0 ? 1. : -1.; vec2 c = dabCorner(); vec3 r = h13(float(n) * 1.71 + 2.3), z = h13(float(n) * 2.93 + 7.1); float t = uFly - 1.9 * r.x * r.x; if (uFly < 0. || t < 0. || uFly > 30.) { gl_Position = vec4(2., 2., 2., 1.); return; }
  // взлёт рывком, потом круг и прочь
  float v = 7.6 + 2.2 * z.x, go = v * (t - 1.2 * (1. - exp(-t / 1.2))); vec3 O = vec3(mix(-24., 6., r.y), 0., mix(12., 34., r.z)); if (n % 3 == 0) O = vec3(-24. + 9. * (r.y - .5), 9., -92. + 6. * (r.z - .5)); vec3 D = normalize(vec3(-.93, 0., .10 + .30 * (z.y - .5)));
  float turn = 2.4 * exp(-t * .30) * sin(t * .55 + z.z * 2.); vec3 F = normalize(D + vec3(D.z, 0., -D.x) * turn * .6), P = O + D * go + vec3(D.z, 0., -D.x) * (6. * sin(t * .55 + z.z * 2.) * exp(-t * .12)) + vec3(0., 4.5 + (7. + 9. * z.y) * (1. - exp(-t * .42)) + .7 * sin(t * 1.7 + r.x * 6.), 0.);
  float beat = (n % 3 == 0 ? 8.6 : 11.) + 3. * r.z, a = .15 + .80 * sin(uTime * beat + r.x * 40.) * (.55 + .45 * sin(t * .9 + z.x * 9.)); vec3 S = normalize(cross(F, vec3(0., 1., 0.))) * side, W = S * cos(a) + vec3(0., 1., 0.) * sin(a); float u = c.x * .5 + .5, big = .66 + .16 * r.y;
  P += W * u * big * 1.05 + F * (c.y * big * .34 * (1. - .72 * u) - u * u * big * .22); vec3 dark = vec3(.018, .016, .022) + uSkyC * .06; vC = vec4(toS(curve(mix(dark, haze(dark, P), .5))), 1.); gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.); }`
const FLAT_F = 'in vec4 vC; out vec4 o; void main() { o = vC; }'

// ласточки стелются над самой водой: примета, что будет дождь. Прилетают, чертят над прудом и уносятся
const SWIFTS = 7
const SWIFT_V = NUMBER + /* glsl */`uniform float uLow; out vec4 vC; vec3 way(float t, vec3 r, vec3 z) { float a = t * (.62 + .20 * z.x) * (z.z > .5 ? 1. : -1.) + r.z * 6.28, in_ = exp(-max(t - 3. * r.y, 0.) * .55), off = max(t - 33. - 9. * z.y, 0.); return vec3(-2. + 9. * r.x + (9. + 4. * r.y) * sin(a), -5.26 + .75 * pow(.5 + .5 * sin(a * 1.7 + z.y * 6.), 2.) + .12 * r.x, 69.5 + 3.5 * r.y + (3. + 2. * z.x) * sin(2. * a + z.y * 2.)) + vec3(46., 7., -10.) * (z.z > .5 ? 1. : -1.) * vec3(1., z.z > .5 ? 1. : -1., 1.) * in_ + vec3(-1.4, .55, -.5) * pow(off, 1.7); }
void main() { int i = dabId(), n = i >> 3, k = i & 7; float side = (k & 1) == 0 ? 1. : -1.; vec2 c = dabCorner(); vec3 r = h13(float(n) * 1.93 + 6.7), z = h13(float(n) * 3.37 + 1.9); if (uLow < 0. || uLow > 56.) { gl_Position = vec4(2., 2., 2., 1.); return; }
  vec3 P = way(uLow, r, z), A = way(uLow + .06, r, z), B = way(uLow - .06, r, z), F = normalize(A - B), acc = (A + B - 2. * P) / .0036, S = normalize(cross(F, vec3(0., 1., 0.))), Y = vec3(0., 1., 0.); float bank = clamp(dot(acc, S) * .10, -1.1, 1.1), flap = smoothstep(.1, .5, sin(uLow * 1.9 + z.x * 9.)), a = .12 + flap * .70 * sin(uTime * 34. + r.x * 40.), u = c.x * .5 + .5, v = c.y, pale = 0.; vec3 S2 = S * cos(bank) + Y * sin(bank), Y2 = Y * cos(bank) - S * sin(bank), W = S2 * side * cos(a) + Y2 * sin(a), O = S2 * side * cos(a * 1.4) + Y2 * sin(a * 1.4), up = normalize(cross(normalize(uEye - P), F)); if (up.y < 0.) up = -up;
  // тельце из двух частей, крыло серпом из двух, хвост вилкой
  vec3 q = k < 2 ? (k == 0 ? F * mix(.085, .01, u) + up * v * mix(.007, .021, u) : F * mix(.01, -.085, u) + up * v * mix(.021, .006, u)) : k < 4 ? W * mix(.010, .082, u) + F * (mix(.012, .040, u) + v * mix(.026, .021, u)) : k < 6 ? W * .082 + O * u * .115 + F * (mix(.040, -.075, u * u * .55 + u * .45) + v * mix(.021, .002, u)) : -F * mix(.07, .165, u) + S2 * side * (mix(.004, .034, u) + v * mix(.007, .0015, u)); if (k < 2) pale = smoothstep(.2, -.8, v); if (k > 5) pale = 0.;
  P += q * 1.12; vec3 tone = mix(vec3(.030, .027, .034), vec3(.42, .30, .22) * (uSkyC + .35 * uSunC * cloud(P.xz)) * .55, pale); vC = vec4(toS(curve(mix(tone, haze(tone, P), .5))), 1.); gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.); }`
const LOW = 15      // на какой секунде кадра появляются

// лодка без гребца, её медленно сносит от мостков, мимо уток: [секунда, x, y, куда носом, градусы от востока против солнца]
const DRIFT = [[0, -10, -63.4, 172], [36, -9.9, -63.8, 170], [70, -9.6, -65.6, 160], [96, -9.3, -67.4, 150], [125, -9, -69, 143], [170, -8.8, -70.2, 140]]
// камыш, который входит в картину с боков, когда камера отошла: [x, y, сколько стеблей, разброс]
const SIDES = [[12.3, -105.7, 70, 0.75], [11.6, -106.4, 50, 0.7], [16.5, -105.2, 46, 0.45]]
// первые капли на воде перед глазами: [через сколько секунд после последней ноты, x, y, сила]
const DROPS = [[0, 14.0, -104.1, 1], [2.6, 10.6, -99.4, 0.75], [3.45, 14.9, -102.6, 0.7], [4.1, 12.0, -103.4, 0.7], [4.75, 9.0, -97.4, 0.6], [5.35, 13.4, -98.6, 0.6]]
const curve = (list, t, k) => { let i = list.findIndex(q => q[0] > t); if (i < 0) return list.at(-1)[k]; if (!i) return list[0][k]; const p = j => list[clamp(j, 0, list.length - 1)]; const [a, b] = [list[i - 1], list[i]]; const h = b[0] - a[0]; const u = (t - a[0]) / h; const m = j => { const [l, r] = [p(j - 1), p(j + 1)]; return j <= 0 || j >= list.length - 1 ? 0 : (r[k] - l[k]) / (r[0] - l[0]) }; const [ma, mb] = [m(i - 1) * h, m(i) * h]; const uu = u * u; const uv = uu * u; return (2 * uv - 3 * uu + 1) * a[k] + (uv - 2 * uu + u) * ma + (3 * uu - 2 * uv) * b[k] + (uv - uu) * mb }
export { curve }

export class Groza {
  constructor (app) {
    this.app = app; const { land, view, scene } = app; this.fly = { value: -1 }; this.low = { value: -1 }; const bird = mat(BIRD_V, FLAT_F, { uniforms: { uFly: this.fly } }); const swift = mat(SWIFT_V, FLAT_F, { uniforms: { uLow: this.low } }); const fq = quads(FLOCK * 2); const lq = quads(SWIFTS * 8)
    this.veil = new Veil(land, SOLID_F); this.lodka = new Piece(app.goods, 'lodka', this.veil, null, true); this.boat = this.veil.meshes; const G = view.paint?.G || {}; this.liven = new Liven(G, [V(0, -60, 0), V(1, -60, 0)], 0.1)
    this.birds = [still(fq, bird, 70), still(fq, bird, 70)]; this.swifts = [still(lq, swift, 70), still(lq, swift, 70)]; this.reeds = kamysh(land, SIDES); scene.add(...this.reeds, this.birds[0], this.swifts[0], ...this.boat, this.liven.rain, this.liven.splash)
    // то же самое в воде
    const m = this.lodka.mesh.material.clone(); m.defines = { MIRROR: 1 }; m.uniforms = this.lodka.mesh.material.uniforms; this.under = still(this.lodka.g, m, 14); const wet = this.reeds.map(q => still(q.geometry, q.material, 27)); this.reeds.push(...wet); view.glass.add(this.birds[1], this.swifts[1], this.under, ...wet); this.light(false)
  }
  async ready () { const { app } = this; if (this.warm) return; this.warm = true; await programs(app.renderer, [this.birds[0], this.swifts[0], ...this.reeds, ...this.boat, this.liven.rain, this.liven.splash], app.scene, app.camera) }
  light (on) { this.on = on; for (const m of [...this.birds, ...this.swifts, ...this.reeds]) m.visible = on; this.low.value = this.fly.value = -1; this.under.visible = on; for (const q of U.uKrugi.value) q.w = 0; if (!on) { this.lodka.hide(); if (this.rained) { PARAD.uLiven.value.x = 0; this.rained = false } this.liven.rain.visible = this.liven.splash.visible = false } }

  /** drop: сколько секунд прошло с последней ноты, тогда падает первая капля */
  step (t, age, { rain, wind, drop }) {
    if (!this.on) return; const { land } = this.app; this.low.value = t - LOW; for (const b of this.swifts) b.visible = t > LOW && t < LOW + 56; this.fly.value = t - RISE; const flying = t > RISE && t < RISE + 30; for (const b of this.birds) b.visible = flying
    // круги: каждый живёт семь секунд, потом на его месте или рядом падает следующая капля
    U.uKrugi.value.forEach((q, i) => { const [late, x, y, k] = DROPS[i]; const w = drop - late; if (w < 0 || this.app.nebo.on) { q.w = 0; return } const n = Math.floor(w / 7); const a = w - n * 7; const far = n ? 2.6 : 0; q.set(x + far * Math.sin(n * 4.7 + i * 2.1), -(y + far * Math.cos(n * 3.1 + i * 1.3)), a, k * (n ? 0.8 : 1)) })
    const [x, y, deg] = [1, 2, 3].map(k => curve(DRIFT, t, k)); const a = deg * Math.PI / 180; const [c, s] = [Math.cos(a), Math.sin(a)]; const roll = (0.014 + 0.05 * wind) * Math.sin(age * 1.25); const pitch = (0.006 + 0.022 * wind) * Math.sin(age * 0.9 + 1)
    const f = V(c, pitch, -s).normalize(); const up = V(0, 1, 0).addScaledVector(V(-s, 0, -c), roll).normalize(); const l = up.clone().cross(f).normalize(); this.lodka.pose(V(x, land.water + 0.02 * Math.sin(age * 0.8) * (1 + wind), -y), f, l, up); this.lodka.far(this.app.camera.position); this.under.matrix.copy(this.lodka.mesh.matrix); this.under.matrixWorldNeedsUpdate = true
    if (rain > 0.004 || this.rained) { this.rained = true; PARAD.uLiven.value.x = rain; this.liven.step(age, 0) }
  }
}

// Огни в окнах: у каждого дома свой свет, их можно зажигать и гасить по одному. Вокруг окна сияние, под ним на земле отсвет, в пруду то и другое отражается.
// Нужны переходу 1873 → 1886 (vecher.js) и страницам 1886 года (listy.js).
//   const ogni = new Ogni(app.view)                 // окна всех домов этого года
//   ogni.add(yard)                                  // ещё один двор, который принёс ответ (village.js, bring)
//   ogni.houses                                     // [{ id, at, panes, lamp, k }], at: середина дома, метры браузера
//   ogni.light(house, 0.7); ogni.step()             // зажечь дом вполсилы; каждый кадр: отдать числа видеокарте
//   { round: 0.6, pull: 6 }                        // издали: свет виден и у тех изб, что стоят к нам глухой стеной
//   ogni.gone()                                     // убрать, стёкла снова слушаются общего вечера (uLamp)
import { T, U, V, mat, still } from './core.js'

const MOST = 420            // самое большое число окон
// Две картинки на окно. На земле пятно вытянуто от стены. gl_Position.z подтянут к зрителю, иначе сияние резала бы своя же стена
const OGNI_V = /* glsl */`in vec4 iA, iN; in float iK; uniform float uSize, uLeast, uForce, uRound, uPull; uniform vec3 uTone; out vec2 vQ; out vec3 vT; out float vS;
void main() { int v = gl_VertexID; vQ = vec2(v == 1 || v == 2 ? 1. : -1., v > 1 ? 1. : -1.); vS = iN.w; vT = vec3(0.); if (iK < .004) { gl_Position = vec4(2., 2., 2., 1.); return; }
  vec3 N = vec3(iN.x, 0., iN.y), A = iA.xyz, E = uEye - A; float d = length(E); E /= d; float shake = .93 + .07 * sin(uTime * (1.7 + 2.3 * iA.w) + iA.w * 40.), keep = haze(vec3(1.), A).r - haze(vec3(0.), A).r; vec3 P; float k = iK * uForce * shake * pow(sat(keep), .55), pull;
  if (iN.w < .5) { float r = max(uSize, uLeast * uPx * d); vec3 X = normalize(cross(vec3(0., 1., 0.), E)), Y = cross(E, X); P = A + N * .15 + (X * vQ.x + Y * vQ.y) * r; k *= mix(smoothstep(-.15, .55, dot(N, E)), 1., uRound) * (.72 + .28 * smoothstep(20., 90., d)); pull = min(uPull, d * .2); }
  else { P = vec3(A.x, iN.z + .22, A.z) + N * (1.9 + 1.9 * vQ.y) + vec3(-N.z, 0., N.x) * vQ.x * (1.5 + .8 * vQ.y); k *= .30 * smoothstep(-.6, .1, dot(N, E)); pull = min(1.6, d * .2); }
  vT = uTone * k; gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.); vec4 near = projectionMatrix * viewMatrix * vec4(P + E * pull, 1.); gl_Position.z = near.z / near.w * gl_Position.w; }`
const OGNI_F = /* glsl */`in vec2 vQ; in vec3 vT; in float vS; out vec4 o; void main() { float d = length(vQ); if (d > 1.) discard; float a = vS < .5 ? .34 * pow(1. - d, 2.6) + .95 * exp(-d * d * 46.) : pow(1. - d, 1.4) * (.7 + .6 * texture(uDaub, vQ * .4).g); o = vec4(vT * a, 0.); }`
const GLOW = { depthWrite: false, transparent: true, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor }

export class Ogni {
  constructor (view, { size = 1.9, least = 7, force = 1, tone = [1, 0.50, 0.17], round = 0.10, pull = 1.2 } = {}) {
    this.view = view; this.n = 0; this.houses = []; this.u = { uSize: { value: size }, uLeast: { value: least }, uForce: { value: force }, uRound: { value: round }, uPull: { value: pull }, uTone: { value: new T.Vector3(...tone) } }
    const g = this.g = new T.InstancedBufferGeometry(); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('position', new T.BufferAttribute(new Float32Array(12), 3)); const set = (name, n) => { const a = new T.InstancedBufferAttribute(new Float32Array(MOST * 2 * n), n); a.setUsage(T.DynamicDrawUsage); g.setAttribute(name, a); return a }; this.A = set('iA', 4); this.N = set('iN', 4); this.K = set('iK', 1); g.instanceCount = 0
    this.m = mat(OGNI_V, OGNI_F, { uniforms: this.u, ...GLOW }); this.meshes = [still(g, this.m, 89), still(g, this.m, 89)]; view.scene.add(this.meshes[0]); view.glass.add(this.meshes[1]); this.lamps = view.lamps(); for (const h of this.lamps) this.add(h)
  }
  add (h) {
    const { land } = this.view; h.from = this.n; h.k = 0; for (const { at, n } of h.panes) { if (this.n + 2 > MOST * 2) break; const s = (Math.sin(at.x * 12.9 + at.z * 78.2) * 43758.5) % 1; for (const kind of [0, 1]) { this.A.setXYZW(this.n, at.x, at.y, at.z, Math.abs(s)); this.N.setXYZW(this.n, n.x, n.z, land.height(at.x + n.x * 2, at.z + n.z * 2), kind); this.K.setX(this.n++, 0) } } h.to = this.n; this.g.instanceCount = this.n; this.A.needsUpdate = this.N.needsUpdate = this.K.needsUpdate = true; this.houses.push(h); return h
  }
  light (h, k) { if (h.k === k) return; h.k = k; h.lamp.value = k; for (let i = h.from; i < h.to; i++) this.K.setX(i, k); this.fresh = true }
  step () { if (this.fresh) { this.K.needsUpdate = true; this.fresh = false } }
  gone () { for (const m of this.meshes) m.removeFromParent(); this.g.dispose(); this.m.dispose(); for (const h of this.lamps) h.out() }
}

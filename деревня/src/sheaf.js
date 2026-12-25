// Снопы: мазки соломы, перехваченные поясом. Один набор мазков на все, место и наклон у каждого свои. Тень считаем так же, как у людей: полоской по земле.
import { DAB_F, DAB_V, LAY, T, U, col, mat, quads, still } from './core.js'

const MOST = 8; const DABS = 230; const BELT = 16; const EARS = 90; const LONG = 1.25      // снопов; мазков на сноп, из них пояс и колосья; высота снопа обычного роста, метры
const SHEAF_V = DAB_V + /* glsl */`uniform vec4 uPut[${MOST}], uUp[${MOST}]; uniform vec3 uStalk[4], uBelt[2];
void main() {
  int i = dabId(), t = gl_InstanceID; vec4 P = uPut[t], U0 = uUp[t]; if (P.w <= 0.) { none(); return; } vec3 up = normalize(U0.xyz), a = normalize(cross(up, abs(up.z) > .9 ? vec3(1., 0., 0.) : vec3(0., 0., 1.))), b = cross(up, a), r = h13(float(i) * 1.37 + float(t) * 41.), z = h13(float(i) * .731 + float(t) * 17. + 5.);
  // h от 0 у комля до 1 у колосьев, перехват на 0.42
  bool belt = i >= ${DABS - BELT}, ear = !belt && i >= ${DABS - BELT - EARS}; float w = belt ? (float(i - ${DABS - BELT}) + .5) / ${BELT}. : r.x, ang = w * 6.2832, h = belt ? .42 : ear ? .76 + .22 * r.y : .05 + .70 * r.y, d = h - .42, R = .115 + (d < 0. ? .62 * d * d : .60 * d * d) + (ear ? .06 * r.z : 0.), k = belt ? 1.08 : ear ? .30 + .75 * sqrt(z.x) : .84 + .2 * z.x;
  vec3 out1 = a * cos(ang) + b * sin(ang), A = P.xyz + (up * h * ${LONG} + out1 * R * k * ${LONG}) * P.w, X, N = normalize(out1 + up * (ear ? .5 : .08)); float len, wid; vec3 c;
  if (belt) { X = normalize(cross(up, out1)); len = .075; wid = .036; c = mix(uBelt[0], uBelt[1], z.y); if (U0.w < .5) c = uStalk[2] * .8; }
  else { float lean = d * .72; X = normalize(up + out1 * (lean + (ear ? .30 * z.y : 0.)) + (z.zxy - .5) * (ear ? .40 : .12)); len = ear ? .115 + .05 * z.z : .17; wid = ear ? .023 : .019; c = mix(uStalk[int(z.y * 2.99)], uStalk[3], ear ? .60 : .12 * z.x); }
  float vis = sunAt(A + N * .16) * cloud(A.xz); vC = vec4(paint(c, normalize(N + vec3(0., .25, 0.)), vis, belt ? .95 : mix(.5, 1., sat(k * 1.1 - .15)), mix(vec2(.5), r.yz, .8), A), 0.); put(dabCorner(), A, X, N, len * P.w, wid * P.w, .55, .05, r.z, vec3(0.)); }`
// тень: от точки под комлем до точки, куда падает тень колосьев
const SHADE_V = /* glsl */`uniform vec4 uA[${MOST}], uB[${MOST}]; out vec2 vQ; out vec3 vP; void main() { int t = gl_InstanceID, k = gl_VertexID & 3; vec4 A = uA[t], B = uB[t]; if (A.w <= 0.) { gl_Position = vec4(2., 2., 2., 1.); vQ = vec2(0.); vP = vec3(0.); return; } vec2 q = vec2(k == 1 || k == 2 ? 1. : 0., k > 1 ? 1. : -1.); vec3 D = B.xyz - A.xyz; float L = max(length(D.xz), .01); vec3 F = D / L, S = vec3(-F.z, 0., F.x), P = A.xyz + F * mix(-.25 * A.w, L + .15 * A.w, q.x) + S * q.y * .42 * A.w; P.y += .03; vQ = q; vP = P;
  vec3 E = uEye - P; float d = length(E); vec4 near = projectionMatrix * viewMatrix * vec4(P + E / d * min(clamp(.13 / max(E.y / d, .03), .3, 2.2), d * .3), 1.); gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.); gl_Position.z = near.z / near.w * gl_Position.w; }`
const SHADE_F = /* glsl */`in vec2 vQ; in vec3 vP; out vec4 o; void main() { vec3 k = texture(uDaub, vP.xz / 1.1).rgb; float d = vQ.x - .42, w = .34 + 1.35 * d * d + (k.r - .5) * .22, sh = (1. - smoothstep(w - .10, w + .10, abs(vQ.y))) * smoothstep(0., .05, vQ.x) * (1. - smoothstep(.90, 1., vQ.x + (k.b - .5) * .12)); sh *= sunSoft(vP + vec3(0., .12, 0.), .1) * cloud(vP.xz); o = vec4(mix(vec3(1.), vec3(.50, .56, .74), sh * .9), 1.); }`

export class Sheaves {
  constructor (land) {
    this.land = land; const list = (w = 0) => Array.from({ length: MOST }, () => new T.Vector4(0, 1, 0, w)); this.at = list(); this.up = list(); this.a = list(); this.b = list(); const uniforms = { uPut: { value: this.at }, uUp: { value: this.up }, uStalk: { value: ['#dcae58', '#c2934a', '#a07a3c', '#f4d88c'].map(col) }, uBelt: { value: ['#d23026', '#a5211d'].map(col) } }
    this.mesh = still(quads(DABS, 0, MOST), mat(SHEAF_V, DAB_F, { ...LAY, uniforms }), 63.5)
    this.shade = still(quads(1, 0, MOST), mat(SHADE_V, SHADE_F, { uniforms: { uA: { value: this.a }, uB: { value: this.b } }, depthWrite: false, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.ZeroFactor, blendDst: T.SrcColorFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor }), 62); this.meshes = [this.shade, this.mesh]; this.show()
  }
  show () { const on = this.at.some(a => a.w > 0); for (const m of this.meshes) m.visible = on }
  // куда падает тень точки: идём по лучу вниз, пока не встретим землю
  fall (x, y, z, out) { const S = U.uSun.value; let k = Math.max(0, y - this.land.height(x, z)) / S.y; for (let i = 0; i < 5; i++) k += (y - S.y * k - this.land.height(x - S.x * k, z - S.z * k)) / S.y * 0.7; const px = x - S.x * k; const pz = z - S.z * k; return out.set(px, this.land.height(px, pz), pz, 1) }
  /** size 0: снопа нет, 1: обычный; tied: с красной перевязью; p: где комель, up: куда смотрят колосья */
  set (i, p, up, size = 1, tied = false) { this.at[i].set(p.x, p.y, p.z, size); this.up[i].set(up.x, up.y, up.z, tied ? 1 : 0); const l = LONG * size / Math.hypot(up.x, up.y, up.z); this.fall(p.x, p.y, p.z, this.a[i]).w = size; this.fall(p.x + up.x * l, p.y + up.y * l, p.z + up.z * l, this.b[i]); this.show() }
  clear () { for (const a of [...this.at, ...this.a]) a.w = 0; this.show() }
}
export { LONG }

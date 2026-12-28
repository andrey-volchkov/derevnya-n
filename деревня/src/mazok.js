// Крупный мазок (проба «vid=mazok»): кадр переписан так, как пишет художник. Мазок идёт вдоль формы, вдали и в тени он широкий и общий, а в том месте, куда смотрим, мелкий.
// Четыре прохода: куда течёт форма (половина экрана), сгладить, щетина вдоль течения, сам мазок. Щетина привязана к предметам, а не к экрану, иначе при движении камеры картина плыла бы под стеклом
import { Pass, T, U, target } from './core.js'

const FLOW = 'uniform sampler2D uImg; uniform vec2 uStep; float l(vec2 d) { vec3 c = textureLod(uImg, vUv + d * uStep, 0.).rgb; return dot(c, vec3(.35, .5, .15)); } void main() { float a = l(vec2(-1., -1.)), b = l(vec2(0., -1.)), c = l(vec2(1., -1.)), d = l(vec2(-1., 0.)), e = l(vec2(1., 0.)), f = l(vec2(-1., 1.)), g = l(vec2(0., 1.)), h = l(vec2(1., 1.)); vec2 q = vec2(c + 2. * e + h - a - 2. * d - f, f + 2. * g + h - a - 2. * b - c) * .25; o = vec4(sqrt(sat(q.x * q.x * 4.)), sqrt(sat(q.y * q.y * 4.)), q.x * q.y * 2. + .5, 1.); }'
const SOFT = 'uniform sampler2D uImg; uniform vec2 uStep; void main() { vec4 s = vec4(0.); float w = 0.; for (int i = -6; i <= 6; i++) { float k = exp(-float(i * i) / 14.); vec4 c = textureLod(uImg, vUv + uStep * float(i), 0.); c.rg *= c.rg; s += c * k; w += k; } s /= w; o = vec4(sqrt(s.rg), s.b, 1.); }'
const TURN = `uniform sampler2D uFlow; vec4 flow(vec2 u) { vec4 t = textureLod(uFlow, u, 0.); float E = t.r * t.r * .25, G = t.g * t.g * .25, F = (t.b - .5) * .5, d = sqrt((E - G) * (E - G) + 4. * F * F), l1 = (E + G + d) * .5, l2 = (E + G - d) * .5; vec2 v = vec2(l1 - E, -F); v = length(v) > 1e-6 ? normalize(v) : vec2(1., 0.); if (d < 2e-5) v = vec2(.94, .34); return vec4(v, l1 + l2 > 1e-7 ? (l1 - l2) / (l1 + l2) : 0., l1); }
`
const REACH = `uniform sampler2D uDep; uniform mat4 uInv; uniform vec4 uNear; vec3 spot(vec2 u, out float z) { z = textureLod(uDep, u, 0.).r; vec4 h = uInv * vec4(vec3(u, z) * 2. - 1., 1.); return h.xyz / h.w; }
`
// щетина: шум на самих предметах, протянутый вдоль течения
const HAIR = TURN + REACH + `uniform vec2 uRes; float grain(vec2 u) { float z; vec3 P = spot(u, z), d = P - uEye; float l = length(d); if (z > .99998) { d /= l; return vn(vec2(atan(d.x, -d.z), asin(d.y)) * 300.); } float k = log2(max(l, .5) / 9.), f = floor(k), s = 26. * exp2(-f); vec2 q = vec2(P.x * .8 - P.z * .6, P.y * 1.1 + (P.z * .8 + P.x * .6) * .7); return mix(vn(q * s), vn(q * s * .5 + 7.), smoothstep(0., 1., k - f)); }
void main() { vec2 e = 1.6 / uRes; float s = 0., w = 0.; for (int g = -1; g <= 1; g += 2) { vec2 u = vUv, v = flow(vUv).xy * float(g); for (int i = 0; i < 9; i++) { float k = 1. - float(i) / 10.; s += grain(u) * k; w += k; u += v * e; vec2 n = flow(u).xy; v = dot(n, v) < 0. ? -n : n; } } o = vec4(vec3(s / w), 1.); }`
const BRUSH = TURN + REACH + `uniform sampler2D uImg, uHair; uniform vec2 uRes; uniform vec4 uBig;
void main() { float z; vec3 P = spot(vUv, z); float d = distance(P, uEye), sc = uRes.y / 1080.; vec4 t = flow(vUv); vec3 m = textureLod(uImg, vUv, 0.).rgb; float lum = dot(m, vec3(.3, .59, .11));
  // насколько крупен мазок: мелкий там, где фокус, крупный вдали, у самых ног, в небе и в тени
  float off = z > .99998 ? 1. : max(smoothstep(uNear.y, uNear.z, d), 1. - smoothstep(uNear.x * .4, uNear.x, d)); float dark = 1. - smoothstep(.05, .32, lum); float R = mix(uBig.x, uBig.y, max(off, dark * .8)) * sc * (1. - .35 * smoothstep(.002, .03, t.w) * (1. - off));
  float a = 1. + 1.1 * t.z; vec2 X = t.xy, Y = vec2(-X.y, X.x); mat2 M = mat2(X * a, Y / a); vec3 S[8]; vec3 Q[8]; float W[8]; for (int k = 0; k < 8; k++) { S[k] = vec3(0.); Q[k] = vec3(0.); W[k] = 0.; }
  // восемь секторов вокруг точки: берём самые ровные. Край формы остаётся, внутри всё сливается в один мазок
  for (int i = 0; i < 6; i++) { float r = (float(i) + .6) / 6.; int n = 8 + i * 4; for (int j = 0; j < 32; j++) { if (j >= n) break; float f = (float(j) + .5 * float(i & 1)) / float(n) * 6.2831853; vec2 p = vec2(cos(f), sin(f)) * r; vec3 c = textureLod(uImg, vUv + M * p * R / uRes, 0.).rgb; float g = exp(-1.6 * r * r); float s = f / .78539816; for (int k = 0; k < 2; k++) { int b = (int(floor(s)) + k) & 7; float w = g * (k == 0 ? 1. - fract(s) : fract(s)) + g * .05; S[b] += c * w; Q[b] += c * c * w; W[b] += w; } } }
  vec3 c = vec3(0.); float all = 0.; for (int k = 0; k < 8; k++) { vec3 a = S[k] / W[k], v = abs(Q[k] / W[k] - a * a); float w = 1. / (1. + pow(90. * sqrt(v.r + v.g + v.b), 7.)); c += a * w; all += w; } c /= all;
  float h = textureLod(uHair, vUv, 0.).r - .5; vec2 e = Y * 1.2 / uRes; float rim = textureLod(uHair, vUv + e, 0.).r - textureLod(uHair, vUv - e, 0.).r; float k = uBig.z * mix(.55, 1., max(off, dark)); c *= 1. + k * (h * .9 + rim * 1.3); c += (c - lum) * h * uBig.w; o = vec4(c, 1.); }`

export class Mazok {
  /** near: ближе чего мазок крупнеет, до какого расстояния мелкий, откуда самый крупный. big: мелкий и крупный мазок в точках экрана 1080, сила щетины, насколько мазки пестрят */
  constructor ({ near = [6, 40, 160], big = [5, 15, 0.5, 0.5] } = {}) {
    const u = () => ({ uImg: { value: null }, uStep: { value: new T.Vector2() } }); this.near = { value: new T.Vector4(...near, 0) }; this.big = { value: new T.Vector4(...big) }; this.look = { uFlow: { value: null }, uDep: { value: null }, uInv: { value: new T.Matrix4() }, uNear: this.near, uRes: { value: new T.Vector2() } }
    this.flow = new Pass(FLOW, u()); this.soft = new Pass(SOFT, u()); this.hair = new Pass(HAIR, this.look); this.brush = new Pass(BRUSH, { ...this.look, uImg: { value: null }, uHair: { value: null }, uBig: this.big }); this.t = null
  }
  run (renderer, src, inv) {
    const { width: w, height: h } = src; if (!this.t || this.t[3].width !== w || this.t[3].height !== h) { this.drop(); const a = Math.ceil(w / 2); const b = Math.ceil(h / 2); this.t = [target(a, b, 0, false), target(a, b, 0, false), target(Math.ceil(w * 0.75), Math.ceil(h * 0.75), 0, false), target(w, h, 0, false)] }
    const [f, g, q, out] = this.t; const L = this.look; L.uInv.value.copy(inv); L.uDep.value = src.depthTexture; L.uRes.value.set(w, h)
    this.flow.u.uImg.value = src.texture; this.flow.u.uStep.value.set(1.5 / w, 1.5 / h); this.flow.run(renderer, f); this.soft.u.uImg.value = f.texture; this.soft.u.uStep.value.set(1.2 / f.width, 0); this.soft.run(renderer, g); this.soft.u.uImg.value = g.texture; this.soft.u.uStep.value.set(0, 1.2 / f.height); this.soft.run(renderer, f)
    L.uFlow.value = f.texture; this.hair.run(renderer, q); this.brush.u.uImg.value = src.texture; this.brush.u.uHair.value = q.texture; this.brush.run(renderer, out); return { texture: out.texture, depthTexture: src.depthTexture, width: w, height: h }
  }
  drop () { for (const t of this.t || []) t.dispose(); this.t = null }
}

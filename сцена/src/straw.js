// Солома: крыша и стог сложены из пучков, пучок из отдельных соломин. Чем дальше, тем меньше соломин и тем они шире.
import * as T from 'three'
import { material } from './light.js'
import { data } from './load.js'

const FULL = 26; const KINDS = 64

// случайные размеры соломин: столько же и так же, как в исходном пучке
function strawTable () {
  let s = 12345; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 }; const gs = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(2 * Math.PI * rnd())
  const a = new Float32Array(FULL * 2 * KINDS * 4)
  for (let k = 0; k < KINDS; k++) for (let i = 0; i < FULL; i++) { const o = (k * FULL * 2 + i * 2) * 4; a[o] = gs() * .085; a[o + 1] = gs() * .016; a[o + 2] = .72 * (.7 + .4 * rnd()); a[o + 3] = gs() * .06; a[o + 4] = .03 + gs() * .05; a[o + 5] = .7 + .6 * rnd(); a[o + 6] = gs() * .55; a[o + 7] = rnd() }
  return data(a, FULL * 2, KINDS, T.RGBAFormat, T.FloatType)
}

const VERT = /* glsl */`
in vec3 position; in vec3 iP; in vec4 iQ, iS; uniform sampler2D uStraw; uniform vec3 uRamp[5]; uniform vec2 uWide;
out vec3 vP, vN; out vec4 vA; flat out vec3 vC;
vec3 rot(vec4 q, vec3 v) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
void main() {
  int kind = int(iS.w * 255. + .5), i = int(position.z); vec4 a = texelFetch(uStraw, ivec2(i * 2, kind & 63), 0), b = texelFetch(uStraw, ivec2(i * 2 + 1, kind & 63), 0); if (kind > 127) { a.x = -a.x; a.w = -a.w; }
  float sc = iS.x * 2., t = position.x, x = t * a.z; vec4 q = normalize(iQ); vec3 X = rot(q, vec3(1., 0., 0.)), Y = rot(q, vec3(0., 1., 0.)), Z = rot(q, vec3(0., 0., 1.));
  mat3 M = mat3(modelMatrix); vec3 c = X * x + Y * (a.x * uWide.y + a.w * x) + Z * (a.y + b.x * x - .05 * x * x); vec3 P = (modelMatrix * vec4(iP + c * sc, 1.)).xyz;
  float w = .0062 * b.y * sc * uWide.x; w = max(w, uPx * distance(P, uEye) * .55); float ro = b.z; vec3 side = Y * cos(ro) + Z * sin(ro); P += M * side * (w * position.y);
  gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.); vP = P;
#ifndef DEPTH
  ro *= 1. - .55 * smoothstep(14., 60., distance(P, uEye)); vN = normalize(M * (Z * cos(ro) - Y * sin(ro) + X * .12));      // издали соломины светятся ровнее
  // цвет: общий на пучок, лёгкий разнобой между соломинами, корни темнее, местами солома посерела
  float r = fract(iS.w * 7.31 + iP.x * 3.7 + iP.z * 5.1), h = r * 4.; int j = min(int(h), 3); vec3 col = mix(uRamp[j], uRamp[j + 1], h - float(j)); col = mix(col, vec3(.2747, .2542, .1878), iS.z * .55) * (.86 + .28 * b.w); vC = col;
  float over = smoothstep(-.035, .03, a.y + b.x * x); vA = vec4(t, iS.y * mix(.42, 1., smoothstep(0., .75, t)) * mix(.55, 1., over), over, 1.);
#endif
}`

const FRAG = /* glsl */`
in vec3 vP, vN; in vec4 vA; flat in vec3 vC; out vec4 o;
void main() {
  vec3 V = normalize(uEye - vP), N = normalize(vN); N = dot(N, V) < 0. ? -N : N; float nl = dot(N, uSunDir), vis = sunSoft(vP, N * .4);
  vec3 col = mix(vC, vec3(.0116, .0152, .0052), (1. - smoothstep(0., .5, vA.x)) * .42);
  float fr = smoothstep(14., 60., distance(vP, uEye)), dp = mix(mix(.50, 1., smoothstep(0., .62, vA.x)) * mix(.70, 1., vA.z), .97, .62 * fr); vec3 E = uSunCol * (vis * dp * (max(nl, 0.) * 1.50 + max(-nl, 0.) * .42 + .10)) + (max(skyLight(N), 0.) * .70 + max(skyLight(-N), 0.) * .30) * (vA.y * vA.y * mix(.36, .62, fr));
  vec3 H = normalize(V + uSunDir); float g = pow(max(dot(N, H), 0.), 24.) * .05;
  o = vec4(air(tone(col * E / PI + uSunCol * (g * vis)), vP), 1.);
}`

let table = null; const cache = new Map()
export function strawMaterial (n, spread = 1, tint = 1) {
  const key = n + '/' + spread + '/' + tint; if (cache.has(key)) return cache.get(key); table = table || strawTable()
  const ramp = [[.791, .565, .202], [.672, .445, .127], [.521, .361, .133], [.337, .279, .162], [.871, .651, .291]].map(c => new T.Vector3(c[0] * 1.42 * tint, c[1] * 1.24 * tint, c[2] * 1.08 * tint))
  const m = material(VERT, FRAG, { uniforms: { uStraw: { value: table }, uRamp: { value: ramp }, uWide: { value: new T.Vector2(Math.pow(FULL / n, .72), spread) } } }); cache.set(key, m); return m
}

// n соломин в пучке, seg отрезков на соломину
function clump (n, seg) {
  const p = []; const idx = []
  for (let i = 0; i < n; i++) { const b = p.length / 3; for (let s = 0; s <= seg; s++) p.push(s / seg, -1, i, s / seg, 1, i); for (let s = 0; s < seg; s++) idx.push(b + s * 2, b + s * 2 + 1, b + s * 2 + 2, b + s * 2 + 1, b + s * 2 + 3, b + s * 2 + 2) }
  return { p: new T.BufferAttribute(new Float32Array(p), 3), i: new T.BufferAttribute(new Uint16Array(idx), 1) }
}

// share: какую часть пучков рисуем
export function strawGeometry (pk, name, { n, seg, share }) {
  const key = `${name}/${n}/${seg}/${share}`; if (cache.has(key)) return cache.get(key)
  const at = name + '/attr'; if (!cache.has(at)) cache.set(at, { p: pk.inst(name + '.p'), q: pk.inst(name + '.q'), s: pk.inst(name + '.s') })
  const A = cache.get(at); const c = clump(n, seg); const g = new T.InstancedBufferGeometry(); g.setAttribute('position', c.p); g.setIndex(c.i); g.setAttribute('iP', A.p); g.setAttribute('iQ', A.q); g.setAttribute('iS', A.s)
  g.instanceCount = Math.ceil(A.p.count * share); const b = new T.Box3().setFromBufferAttribute(A.p); g.boundingBox = b; g.boundingSphere = b.getBoundingSphere(new T.Sphere()); g.boundingSphere.radius += .9; cache.set(key, g); return g
}

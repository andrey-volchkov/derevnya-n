// Деревья: ветки, листья поштучно, а вдали плоские картинки с восьми сторон. Цветы и огород.
import * as T from 'three'
import { material } from './light.js'

const LEAF_V = /* glsl */`
in vec3 position; in vec3 iC, iU, iV, iN; in vec2 iA; uniform vec4 uLeaf; uniform vec3 uRamp[4]; uniform vec4 uStops; uniform vec3 uTint; out vec3 vC;
void main() {
  vec3 c = iC * uLeaf.x, u = iU * uLeaf.y * uLeaf.z, v = iV * uLeaf.y * uLeaf.z; mat3 M = mat3(modelMatrix); vec4 C = modelMatrix * vec4(c, 1.); float ph = dot(C.xyz, vec3(.7, .4, .9));
  vec3 sway = vec3(.6, .15, .8) * (sin(uTime * 1.3 + ph * .35) * .035 + sin(uTime * 3.1 + ph * 2.7) * .012) * (uWind * clamp(c.y * .25, 0., 1.5));
  vec3 P = C.xyz + M * (u * position.x + v * position.y + normalize(cross(u, v)) * (position.z * length(v))) + sway; gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.);
#ifndef DEPTH
  vec3 V = normalize(uEye - P), nl = normalize(M * cross(iU, iV)), nc = normalize(M * iN); nl = dot(nl, nc) < 0. ? -nl : nl; nl = normalize(nl - M * v / max(length(v), 1e-4) * (position.y * abs(position.z) * 2.6)); vec3 N = normalize(nl + nc * .55); float s = dot(N, V) < 0. ? -1. : 1.; float d = dot(N, uSunDir) * s; float vis = sunAt(C.xyz + nc * .10);
  float x = clamp(iA.x, 0., 1.); vec3 col = x < uStops.y ? mix(uRamp[0], uRamp[1], x / uStops.y) : x < uStops.z ? mix(uRamp[1], uRamp[2], (x - uStops.y) / (uStops.z - uStops.y)) : mix(uRamp[2], uRamp[3], (x - uStops.z) / (1. - uStops.z)); col *= uTint;
  vec3 E = uSunCol * (vis * (max(d, 0.) * .58 + max(-d, 0.) * .42)) + (max(skyLight(N * s), 0.) * .58 + max(skyLight(-N * s), 0.) * .42) * (iA.y * .95 + .05); vec3 H = normalize(V + uSunDir); float g = pow(max(dot(N * s, H), 0.), 10.) * .035;
  vC = air(tone(col * E / PI + uSunCol * (g * vis)), P);
#endif
}`
const FLAT_F = 'in vec3 vC; out vec4 o; void main() { o = vec4(vC, 1.); }'

const quad = { p: new T.BufferAttribute(new Float32Array([-1, 0, 0, 0, -1, 0, 1, 0, 0, 0, 1, 0]), 3), i: new T.BufferAttribute(new Uint16Array([0, 1, 2, 0, 2, 3]), 1) }
// вблизи лист настоящей формы, с заломом по жилке
const leaf6 = { p: new T.BufferAttribute(new Float32Array([-1, 0, 0, -0.42, -0.66, 0.16, -0.42, 0.66, 0.16, 0.30, -0.74, 0.16, 0.30, 0.74, 0.16, 1.08, 0, -0.10]), 3), i: new T.BufferAttribute(new Uint16Array([0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4]), 1) }
const cache = new Map()

export function leafMaterial (pk, name, grow) {
  const key = name + '/m/' + grow; if (cache.has(key)) return cache.get(key); const L = pk.head[name + '.leaf']; const r = L.ramp.length === 3 ? [L.ramp[0], L.ramp[1], [(L.ramp[1][0] + 1) / 2, L.ramp[1][1].map((x, i) => (x + L.ramp[2][1][i]) / 2)], L.ramp[2]] : L.ramp
  const m = material(LEAF_V, FLAT_F, { uniforms: { uLeaf: { value: new T.Vector4(L.ps, L.us, grow, 0) }, uRamp: { value: r.map(x => new T.Vector3(...x[1])) }, uStops: { value: new T.Vector4(...r.map(x => x[0])) }, uTint: { value: /^willow/.test(name) ? new T.Vector3(.80, .78, .74) : new T.Vector3(.80, .72, .84) } } }); cache.set(key, m); return m
}

export function leafGeometry (pk, name, share, fine = false) {
  const key = name + '/g/' + share + fine; const Q = fine ? leaf6 : quad; if (cache.has(key)) return cache.get(key); const at = name + '/a'; if (!cache.has(at)) cache.set(at, { iC: pk.inst(name + '.lc'), iU: pk.inst(name + '.lu'), iV: pk.inst(name + '.lv'), iN: pk.inst(name + '.ln'), iA: pk.inst(name + '.la') })
  const g = new T.InstancedBufferGeometry(); g.setAttribute('position', Q.p); g.setIndex(Q.i); for (const [k, a] of Object.entries(cache.get(at))) g.setAttribute(k, a)
  const L = pk.head[name + '.leaf']; g.instanceCount = Math.ceil(L.n * share); const h = pk.head.impostors.rows.find(r => r.name === name).size; g.boundingSphere = new T.Sphere(new T.Vector3(0, h * .5, 0), h * .62); g.boundingBox = new T.Box3(new T.Vector3(-h * .55, 0, -h * .55), new T.Vector3(h * .55, h, h * .55)); cache.set(key, g); return g
}

// ---------------------------------------------------------------- картинки дальних деревьев
const FAR_V = /* glsl */`
in vec3 position; in vec4 iP; in vec2 iR; uniform float uSize[8]; out vec2 vUv; out vec3 vP; flat out vec3 vK; flat out vec2 vY;
void main() {
  int row = int(iR.y + .5); float s = uSize[row] * iP.w; vec3 b = iP.xyz, d = uEye - b; float l = max(length(d.xz), .01); vec2 e = d.xz / l; vec3 rt = vec3(e.y, 0., -e.x);
  vec3 P = b + rt * (position.x * s) + vec3(0., (position.y + .5) * s - .1 * iP.w, 0.); vP = P; vUv = vec2(position.x + .5, .5 - position.y); gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.);
  float c = cos(iR.x), n = sin(iR.x); vec2 q = vec2(e.x * c - e.y * n, e.x * n + e.y * c); float a = atan(q.x, -q.y) / (2. * PI) * 8.; a = a < 0. ? a + 8. : a; vK = vec3(floor(a), fract(a), float(row)); vY = vec2(c, n);
}`
const FAR_F = /* glsl */`
in vec2 vUv; in vec3 vP; flat in vec3 vK; flat in vec2 vY; out vec4 o; uniform sampler2D uTa, uTn; uniform float uRows;
void main() {
  vec2 u = clamp(vUv, .012, .988), g = vec2(1. / 8., 1. / uRows), dx = dFdx(vUv) * g, dy = dFdy(vUv) * g; vec2 a = (vec2(vK.x, vK.z) + u) * g, b = (vec2(mod(vK.x + 1., 8.), vK.z) + u) * g; float f = smoothstep(.25, .75, vK.y);
  vec4 ca = textureGrad(uTa, a, dx, dy), cb = textureGrad(uTa, b, dx, dy); float al = mix(ca.a, cb.a, f); if (al < .08) discard; vec2 gr = (vUv + vK.xz * .37) * 3.1; float lf = texture(uWear, gr).r; al *= .55 + .9 * lf; vec3 col = toLin(mix(ca.rgb, cb.rgb, f)) * (.16 + .98 * lf) * vec3(.94, .92, .90); vec4 n4 = mix(textureGrad(uTn, a, dx, dy), textureGrad(uTn, b, dx, dy), f); vec3 n = normalize(n4.xyz * 2. - 1. + 1e-4);
  n = vec3(n.x * vY.x + n.z * vY.y, n.y, -n.x * vY.y + n.z * vY.x); float d = dot(n, uSunDir), ao = n4.w; vec3 E = uSunCol * (max(d * .40 + .20, 0.) * smoothstep(.20, .85, ao)) + max(skyLight(n), 0.) * (ao * .80);
  o = vec4(air(tone(col * E / PI), vP), clamp((al - .42) / max(fwidth(al), .02) + .5, 0., 1.)); if (o.a < .02) discard;
}`

export function farTrees (pk, texA, texN, capacity) {
  const I = pk.head.impostors; const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3])
  const p = new T.InstancedBufferAttribute(new Float32Array(capacity * 4), 4); const r = new T.InstancedBufferAttribute(new Float32Array(capacity * 2), 2); g.setAttribute('iP', p); g.setAttribute('iR', r); g.instanceCount = 0
  const size = I.rows.map(x => x.size); while (size.length < 8) size.push(1)
  const m = material(FAR_V, FAR_F, { uniforms: { uTa: { value: texA }, uTn: { value: texN }, uRows: { value: I.rows.length }, uSize: { value: size } }, alphaToCoverage: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.ZeroFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor }); const mesh = new T.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 60; mesh.userData.noShadow = true
  const row = Object.fromEntries(I.rows.map((x, i) => [x.name, i])); let n = 0
  return { mesh, row, size, reset (k = 0) { n = k }, put (x, y, z, sc, yaw, kind) { if (n >= capacity) return; p.setXYZW(n, x, y, z, sc); r.setXY(n, yaw, kind); n++ }, commit () { g.instanceCount = n; p.needsUpdate = r.needsUpdate = true }, get count () { return n } }
}

// ---------------------------------------------------------------- цветы, капуста, тыквы
const PLANT_V = /* glsl */`
in vec3 position; in vec4 aN, aC; in mat4 instanceMatrix; out vec3 vC;
void main() {
  mat4 M = modelMatrix * instanceMatrix; vec4 w = M * vec4(position, 1.); float ph = M[3].x * 1.7 + M[3].z * 2.3; w.xz += vec2(.8, .6) * (sin(uTime * 1.7 + ph) * .018 * uWind * position.y * position.y); gl_Position = projectionMatrix * viewMatrix * w;
#ifndef DEPTH
  vec3 N = normalize(mat3(M) * aN.xyz), V = normalize(uEye - w.xyz); float s = dot(N, V) < 0. ? -1. : 1., d = dot(N, uSunDir) * s, vis = sunAt(w.xyz + N * .02); vec3 col = toLin(aC.rgb); float ao = mix(.45, 1., smoothstep(0., .7, position.y));
  vec3 E = uSunCol * (vis * (max(d, 0.) * .62 + max(-d, 0.) * .38)) + (max(skyLight(N * s), 0.) * .62 + max(skyLight(-N * s), 0.) * .38) * ao; vC = air(tone(col * E / PI), w.xyz);
#endif
}`
let plantM = null
export const plantMaterial = () => (plantM = plantM || material(PLANT_V, FLAT_F))
export function plantGeometry (pk, name) { const g = new T.BufferGeometry(); g.setAttribute('position', pk.attr(name + '.p')); g.setAttribute('aN', pk.attr(name + '.n')); g.setAttribute('aC', pk.attr(name + '.c')); g.setIndex(pk.attr(name + '.i')); g.computeBoundingSphere(); g.computeBoundingBox(); return g }

// яблоки: по 130 на дерево, висят среди листьев, форма и три цвета из исходника
export function appleGeometry (pk, name) {
  const key = name + '/яблоки'; if (cache.has(key)) return cache.get(key); const C = pk.arr(name + '.lc'); const F = pk.arr(name + '.ln'); const n = C.length / 3; const k = pk.head[name + '.leaf'].ps / 32767; const S = 7
  const ring = [[0, -0.045], [0.034, -0.03], [0.047, 0], [0.038, 0.034], [0, 0.038]]; const colors = [[179, 38, 28], [207, 74, 42], [216, 165, 58]]; const p = []; const nn = []; const c = []; const idx = []; let s = name.charCodeAt(name.length - 1) * 977; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 }
  for (let a = 0; a < 130; a++) {
    const i = Math.floor(rnd() * n) * 3; const o = [0, 1, 2].map(j => C[i + j] * k + F[i + j] / 127 * 0.05); o[1] -= 0.07; const col = colors[Math.floor(rnd() * 3)]; const b = p.length / 3
    for (const [r, y] of ring) for (let j = 0; j < S; j++) { const u = j / S * 2 * Math.PI; p.push(o[0] + r * Math.cos(u), o[1] + y, o[2] + r * Math.sin(u)); const l = Math.hypot(r, y) || 1; nn.push(Math.round(r * Math.cos(u) / l * 127), Math.round(y / l * 127), Math.round(r * Math.sin(u) / l * 127), 0); c.push(...col, 255) }
    for (let q = 0; q < ring.length - 1; q++) for (let j = 0; j < S; j++) { const A = b + q * S + j; const B = b + q * S + (j + 1) % S; if (q > 0) idx.push(A, A + S, B); if (q < ring.length - 2) idx.push(B, A + S, B + S) }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(p), 3)); g.setAttribute('aN', new T.BufferAttribute(new Int8Array(nn), 4, true)); g.setAttribute('aC', new T.BufferAttribute(new Uint8Array(c), 4, true)); g.setIndex(new T.BufferAttribute(new Uint16Array(idx), 1)); g.computeBoundingSphere(); g.computeBoundingBox(); cache.set(key, g); return g
}

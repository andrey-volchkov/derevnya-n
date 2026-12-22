// Земля по всему кругу: рельеф, цвет полей, дорога, мягкие тени у стен.
import * as T from 'three'
import { material } from './light.js'
import { data, tex } from './load.js'

export const CX = 2; export const CY = 8          // середина карт (в метрах исходной сцены: x вправо, y на север)
export const ZONE = { value: new T.Vector4(0, 0, 1, 0) }   // «сорок дворов»: где поля уступают место выгону

const VERT = /* glsl */`
in vec3 position, normal; out vec3 vP, vN;
void main() { vP = position; vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`

const FRAG = /* glsl */`
in vec3 vP, vN; out vec4 o;
#ifdef TURF
in float vH;
#endif
uniform sampler2D uGn, uGm, uGf, uGk; uniform vec4 uZone; uniform float uCarpet;
void main() {
  vec2 b = vec2(vP.x, -vP.z) - vec2(${CX}., ${CY}.); float en = max(abs(b.x), abs(b.y)), wn = 1. - smoothstep(57., 63., en), wm = 1. - smoothstep(392., 414., en), d = distance(vP, uEye);
  vec3 c = texture(uGf, b / 6656. + .5).rgb; if (wm > 0.) c = mix(c, texture(uGm, b / 832. + .5).rgb, wm); vec3 k = vec3(0., 1., .75); if (wn > 0.) { vec2 u = b / 128. + .5; c = mix(c, texture(uGn, u).rgb, wn); k = mix(k, texture(uGk, u).rgb, wn); }
  vec2 p = vP.xz; vec3 w1 = texture(uWear, p * .43).rgb, w2 = texture(uWear, p * 1.31 + .37).rgb, w3 = texture(uWear, p * .041).rgb, w4 = texture(uWear, p * 4.7).rgb;
  float zone = uZone.w * (1. - smoothstep(uZone.z * .86, uZone.z, distance(vP.xz, uZone.xy))) * smoothstep(34., 44., en); c = mix(c, mix(vec3(.108, .174, .031), vec3(.266, .254, .058), w3.r) * (.72 + .5 * w1.g), zone); k.b = mix(k.b, .8, zone);
  float g = .5 * (w1.r + w2.g), g2 = w4.g; c = mix(c, c * vec3(.147, .122, .095), g * .75) * (.72 + .7 * g2);
  // под густой травой земли не видно: вместо неё нижний ярус самой травы, темнее верхушек
  float lush = smoothstep(.02, .15, k.b) * max(wn, zone), near = 1. - smoothstep(14., 80., d); vec3 ga = mix(vec3(.150, .222, .040), vec3(.330, .300, .080), smoothstep(.46, .64, texture(uWear, p * .021).b) * .62) * (.62 + .55 * w1.r) * (.80 + .4 * w4.r); c = mix(c, ga * mix(.86, .50, near), lush * uCarpet);
#ifdef TURF
  c = ga * mix(.92, .55, near) * mix(.26, 1., vH);
#endif
  vec3 N = normalize(vN); float bs = .55 * (1. - smoothstep(10., 60., d)) * (1. - k.b * .7); N = normalize(N + vec3(dFdx(1.), 0., 0.) + vec3((w2.r - .5) + (w4.r - .5) * .8, 0., (w2.b - .5) + (w4.b - .5) * .8) * bs);
  float nl = max(dot(N, uSunDir), 0.); vec3 E = uSunCol * (nl * sunSoft(vP, vec3(0., 1., 0.))) + max(skyLight(N), 0.) * k.g;
  o = vec4(air(tone(c * E / PI), vP), 1.);
}`

const TURF_V = /* glsl */`
in vec3 position; in float aH; out vec3 vP, vN; out float vH;
void main() { float k = smoothstep(7., 24., distance(position, uEye)); vP = position + vec3(0., aH * mix(.0, 1., k) - .02, 0.); vH = mix(1., smoothstep(0., .22, aH), k); vN = vec3(0., 1., 0.); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`
const CROP_V = /* glsl */`
in vec3 position; in vec2 aK; out vec3 vP; out float vH; flat out int vK;
void main() { vP = position; vH = aK.y; vK = int(aK.x + .5); gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`
const CROP_F = /* glsl */`
in vec3 vP; in float vH; flat in int vK; out vec4 o; uniform vec4 uZone;
void main() {
  if (uZone.w > .5 && distance(vP.xz, uZone.xy) < uZone.z * .96) discard;
  float d = distance(vP, uEye); vec3 w1 = texture(uWear, vP.xz * .31).rgb, w2 = texture(uWear, vP.xz * 1.7 + vP.y * .8).rgb, w4 = texture(uWear, vec2(vP.x + vP.z, vP.y * .12) * 3.1).rgb;
  vec3 a = vK == 1 ? vec3(.64, .315, .030) : vK == 2 ? vec3(.52, .49, .17) : vec3(.062, .148, .034), b = vK == 1 ? vec3(.83, .455, .052) : vK == 2 ? vec3(.68, .62, .27) : vec3(.105, .215, .050);
  vec3 c = mix(a, b, clamp(w1.g * .7 + w2.r * .8 - .25, 0., 1.)) * (.62 + .76 * w4.r) * mix(.30, 1., smoothstep(0., .95, vH)); float vis = sunSoft(vP + vec3(0., .25, 0.), vec3(0., 1., 0.));
  vec3 E = uSunCol * (.50 * vis) + skyLight(vec3(0., 1., 0.)) * .80; o = vec4(air(tone(c * E / PI), vP), 1.);
}`

export class Land {
  constructor (pk, maps) {
    const H = pk.head.heights; this.n = H.near[1]; this.s = H.near[0]; this.hn = pk.arr('h_near'); this.nm = H.mid[1]; this.sm = H.mid[0]; this.hm = pk.arr('h_mid'); this.pk = pk
    const n = this.n; const p = []; const idx = []; const hf = this.s / 2; const st = this.s / (n - 1)
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) p.push(CX - hf + i * st, this.hn[j * n + i], -(CY - hf + j * st))
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; idx.push(a, a + 1, a + n + 1, a, a + n + 1, a + n) }
    const base = p.length / 3; const [na, nr] = pk.head.polar_dim; const q = pk.arr('polar'); for (let i = 0; i < q.length; i++) p.push(q[i])
    for (let a = 0; a < na; a++) for (let j = 0; j < nr - 1; j++) { const A = base + a * nr + j; const B = base + ((a + 1) % na) * nr + j; idx.push(A, B, B + 1, A, B + 1, A + 1) }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(p), 3)); g.setIndex(new T.BufferAttribute(new Uint32Array(idx), 1)); g.computeVertexNormals()
    const N = g.attributes.normal; for (let i = 0; i < N.count; i++) if (N.getY(i) < 0) N.setXYZ(i, -N.getX(i), -N.getY(i), -N.getZ(i))
    const o = { srgb: true, wrap: T.ClampToEdgeWrapping }; this.uniforms = { uGn: { value: tex(maps.near, o) }, uGm: { value: tex(maps.mid, o) }, uGf: { value: tex(maps.far, { ...o, wrap: T.MirroredRepeatWrapping }) }, uGk: { value: tex(maps.mask, { wrap: T.ClampToEdgeWrapping }) }, uZone: ZONE, uCarpet: { value: 1 } }
    this.mesh = new T.Mesh(g, material(VERT, FRAG, { uniforms: this.uniforms })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 50
  }

  grid (a, n, size, x, y) {
    const f = (n - 1) / size; let u = (x - CX + size / 2) * f; let v = (y - CY + size / 2) * f; u = Math.min(Math.max(u, 0), n - 1.001); v = Math.min(Math.max(v, 0), n - 1.001); const i = Math.floor(u); const j = Math.floor(v); u -= i; v -= j; const k = j * n + i
    return (a[k] * (1 - u) + a[k + 1] * u) * (1 - v) + (a[k + n] * (1 - u) + a[k + n + 1] * u) * v
  }

  // высота земли; z браузера: на юг
  height (x, z) { const y = -z; return Math.max(Math.abs(x - CX), Math.abs(y - CY)) < this.s / 2 - 0.5 ? this.grid(this.hn, this.n, this.s, x, y) : this.grid(this.hm, this.nm, this.sm, x, y) }

  // Дёрн: нижний ярус травы вокруг двора. Поднимается над тропой, вплотную к камере опускается, там хватает самих травинок.
  turf () {
    const c = this.pk.arr('cover_near'); const st = .25; const R = 60; const n = R * 2 / st; const C = 40; const group = new T.Group(); const N = n + 1; const rel = new Float32Array(N * N)
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const u = Math.floor((i * st - R + 64) / 128 * 1024); const v = Math.floor((j * st - R + 64) / 128 * 1024); const o = (v * 1024 + u) * 4; const g = c[o + 1] === 0 ? Math.min(1, c[o] / 255 * 5) : 0; rel[j * N + i] = g > .25 ? .17 * (.65 + .9 * c[o + 2] / 255) * Math.min(1, (g - .25) * 2) * (.8 + .4 * Math.abs(Math.sin(i * 12.9898 + j * 78.233) * 43758.5453 % 1)) : 0 }
    const mat = material(TURF_V, FRAG, { uniforms: this.uniforms, defines: { TURF: 1 } })
    for (let cj = 0; cj < n; cj += C) for (let ci = 0; ci < n; ci += C) {
      const p = []; const a = []; const idx = []; const id = new Map(); const vert = (i, j) => { const key = j * N + i; let q = id.get(key); if (q === undefined) { q = p.length / 3; const x = CX - R + i * st; const y = CY - R + j * st; p.push(x, this.height(x, -y), -y); a.push(rel[key]); id.set(key, q) } return q }
      for (let j = cj; j < cj + C; j++) for (let i = ci; i < ci + C; i++) { const k = j * N + i; const s = (rel[k] > 0) + (rel[k + 1] > 0) + (rel[k + N] > 0) + (rel[k + N + 1] > 0); if (!s) continue; const A = vert(i, j); const B = vert(i + 1, j); const D = vert(i + 1, j + 1); const E = vert(i, j + 1); if (Math.abs(rel[k] - rel[k + N + 1]) < Math.abs(rel[k + 1] - rel[k + N])) idx.push(A, B, D, A, D, E); else idx.push(A, B, E, B, D, E) }
      if (!idx.length) continue; const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(p), 3)); g.setAttribute('aH', new T.BufferAttribute(new Float32Array(a), 1)); g.setIndex(new T.BufferAttribute(new Uint16Array(idx), 1)); g.computeBoundingSphere()
      const m = new T.Mesh(g, mat); m.renderOrder = 46; m.matrixAutoUpdate = false; m.userData.noShadow = true; group.add(m)
    }
    return group
  }

  // Тело хлебов: поверхность чуть ниже колосьев, к краю поля спускается до земли. Из неё торчат сами колосья.
  crops () {
    const [n, st] = this.pk.head.crop_grid; const k = this.pk.arr('crop'); const half = n * st / 2; const H = [0, 1.35, 0.8, 1.35]; const group = new T.Group(); const C = 55
    const at = (i, j) => i < 0 || j < 0 || i >= n || j >= n ? 0 : k[j * n + i]; const mat = material(CROP_V, CROP_F, { uniforms: { uZone: ZONE } })
    for (let cj = 0; cj < n; cj += C) for (let ci = 0; ci < n; ci += C) {
      const p = []; const a = []; const idx = []; const id = new Map(); const vert = (i, j, kind) => {
        const key = (j * (n + 1) + i) * 4 + kind; if (id.has(key)) return id.get(key); const x = CX - half + i * st; const y = CY - half + j * st; const full = at(i, j) === kind && at(i - 1, j) === kind && at(i, j - 1) === kind && at(i - 1, j - 1) === kind; let sum = 0; for (let b = -2; b < 2; b++) for (let c = -2; c < 2; c++) if (at(i + c, j + b) === kind) sum++
        const h = full ? Math.min(1, Math.max(0, (sum / 16 - .55) / .35)) : 0; const q = p.length / 3; p.push(x, this.height(x, -y) + .02 + h * H[kind] * (.80 + .05 * Math.sin(i * 1.7 + j * 2.3)), -y); a.push(kind, h); id.set(key, q); return q
      }
      for (let j = cj; j < cj + C; j++) for (let i = ci; i < ci + C; i++) { const v = at(i, j); if (!v) continue; const A = vert(i, j, v); const B = vert(i + 1, j, v); const D = vert(i + 1, j + 1, v); const E = vert(i, j + 1, v); if ((i + j) & 1) idx.push(A, B, D, A, D, E); else idx.push(A, B, E, B, D, E) }
      if (!idx.length) continue; const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(p), 3)); g.setAttribute('aK', new T.BufferAttribute(new Float32Array(a), 2)); g.setIndex(p.length / 3 > 65535 ? new T.BufferAttribute(new Uint32Array(idx), 1) : new T.BufferAttribute(new Uint16Array(idx), 1)); g.computeBoundingSphere()
      const m = new T.Mesh(g, mat); m.renderOrder = 45; m.matrixAutoUpdate = false; group.add(m)
    }
    return group
  }

  textures (linear) { const f = linear ? T.LinearFilter : T.NearestFilter; return { uHn: { value: data(this.hn, this.n, this.n, T.RedFormat, T.FloatType, f) }, uHm: { value: data(this.hm, this.nm, this.nm, T.RedFormat, T.FloatType, f) } } }
}
